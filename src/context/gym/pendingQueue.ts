import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  supabase,
  isSupabaseConfigured,
  isDemoRequested,
  withTimeout
} from '../../lib/supabase';
import {
  STORAGE_KEYS,
  getStorageJson,
  type PendingAttempt,
  type PendingDelete,
  type PendingReview
} from '../../lib/storage';
import {
  PENDING_QUEUE_CHANGED_EVENT,
  bumpPendingAttemptRetry,
  bumpPendingReviewRetry,
  getPendingSyncSummary,
  removeMatchingPendingAttempt,
  removeMatchingPendingDelete,
  removeMatchingPendingReview,
  type PendingQueueChangeDetail,
  type PendingSyncStatus,
  type PendingSyncSummary
} from '../../lib/pendingSync';
import { isWinterSeriesBoulderId } from '../../lib/winterSeries';
import { ensureWinterBoulderInSupabase } from './hydration';
import type { GymStateRef } from './types';

interface UsePendingQueueFlushParams {
  isDemoMode: boolean;
  isNetworkGated: boolean;
  stateRef: GymStateRef;
}

export interface PendingQueueController {
  flushPendingQueue: (force?: boolean) => Promise<void>;
  pendingSyncStatus: PendingSyncStatus;
}

/**
 * Manages the offline mutation retry queue for attempts, reviews, and deletes.
 * Automatically flushes when returning online and every 30s if queued items exist,
 * and exposes live reactive sync status + manual retry for the header pill.
 */
export function usePendingQueueFlush({
  isDemoMode,
  isNetworkGated,
  stateRef
}: UsePendingQueueFlushParams): PendingQueueController {
  const isFlushingRef = useRef(false);
  const [isFlushing, setIsFlushing] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [summary, setSummary] = useState<PendingSyncSummary>(() => getPendingSyncSummary());
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [lastSyncedCount, setLastSyncedCount] = useState<number>(0);

  const syncedBatchCountRef = useRef<number>(0);

  const refreshSummary = useCallback((syncedDelta = 0) => {
    const next = getPendingSyncSummary();
    if (syncedDelta > 0) {
      syncedBatchCountRef.current += syncedDelta;
    }
    if (next.totalCount === 0 && syncedBatchCountRef.current > 0) {
      const drainedCount = syncedBatchCountRef.current;
      syncedBatchCountRef.current = 0;
      setLastSyncedAt(Date.now());
      setLastSyncedCount(drainedCount);
    }
    setSummary((prev) =>
      prev.attemptsCount === next.attemptsCount &&
      prev.reviewsCount === next.reviewsCount &&
      prev.deletesCount === next.deletesCount &&
      prev.totalCount === next.totalCount &&
      prev.hasRetryFailures === next.hasRetryFailures
        ? prev
        : next
    );
  }, []);

  const flushPendingQueue = useCallback(
    async (force = false) => {
      if (isFlushingRef.current) return;
      if (isNetworkGated || !isSupabaseConfigured || !supabase || isDemoMode || isDemoRequested()) {
        return;
      }
      if (!force && typeof window !== 'undefined' && !navigator.onLine) return;

      const initialSummary = getPendingSyncSummary();
      if (initialSummary.totalCount === 0) {
        refreshSummary();
        return;
      }

      const client = supabase;
      isFlushingRef.current = true;
      setIsFlushing(true);
      let anySucceeded = false;

      try {
        // 1. Pending deletes first (atomic per-item removal preserves concurrent taps)
        const pendingDeletes = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);
        for (const item of pendingDeletes) {
          try {
            const table = item.type === 'attempt' ? 'attempts' : 'boulder_reviews';
            const { error } = await withTimeout(
              client
                .from(table)
                .delete()
                .match({ boulder_id: item.boulder_id, user_id: item.user_id }),
              6000,
              `Sync delete ${item.type} timed out`
            );
            if (!error) {
              anySucceeded = true;
              removeMatchingPendingDelete(item.type, item.boulder_id, item.user_id, item.timestamp);
            }
          } catch {
            // Leave queued for next retry
          }
        }

        // 2. Pending attempts
        const pendingAttempts = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
        for (const item of pendingAttempts) {
          const payload = {
            boulder_id: item.boulder_id,
            user_id: item.user_id,
            status: item.status,
            attempt_count: item.attempt_count,
            logged_at: item.logged_at
          };
          try {
            let { error } = await withTimeout(
              client.from('attempts').upsert(payload, { onConflict: 'boulder_id,user_id' }),
              6000,
              'Sync attempt timed out'
            );
            if (error && isWinterSeriesBoulderId(item.boulder_id)) {
              const { bouldersById, areasById } = stateRef.current.indexes;
              await ensureWinterBoulderInSupabase(item.boulder_id, bouldersById, areasById);
              const retryRes = await withTimeout(
                client.from('attempts').upsert(payload, { onConflict: 'boulder_id,user_id' }),
                6000,
                'Retry sync attempt timed out'
              );
              error = retryRes.error;
            }
            if (!error) {
              anySucceeded = true;
              removeMatchingPendingAttempt(item.boulder_id, item.user_id, item.logged_at);
            } else {
              console.warn('Pending attempt sync error:', error.message);
              bumpPendingAttemptRetry(item.boulder_id, item.user_id, item.logged_at);
            }
          } catch {
            bumpPendingAttemptRetry(item.boulder_id, item.user_id, item.logged_at);
          }
        }

        // 3. Pending reviews
        const pendingReviews = getStorageJson<PendingReview[]>(STORAGE_KEYS.PENDING_REVIEWS, []);
        for (const item of pendingReviews) {
          const payload = {
            boulder_id: item.boulder_id,
            user_id: item.user_id,
            rating: item.rating,
            grade_opinion: item.grade_opinion,
            comment: item.comment,
            updated_at: item.updated_at
          };
          try {
            let { error } = await withTimeout(
              client.from('boulder_reviews').upsert(payload, { onConflict: 'boulder_id,user_id' }),
              6000,
              'Sync review timed out'
            );
            if (error && isWinterSeriesBoulderId(item.boulder_id)) {
              const { bouldersById, areasById } = stateRef.current.indexes;
              await ensureWinterBoulderInSupabase(item.boulder_id, bouldersById, areasById);
              const retryRes = await withTimeout(
                client
                  .from('boulder_reviews')
                  .upsert(payload, { onConflict: 'boulder_id,user_id' }),
                6000,
                'Retry sync review timed out'
              );
              error = retryRes.error;
            }
            if (!error) {
              anySucceeded = true;
              removeMatchingPendingReview(item.boulder_id, item.user_id, item.updated_at);
            } else {
              bumpPendingReviewRetry(item.boulder_id, item.user_id, item.updated_at);
            }
          } catch {
            bumpPendingReviewRetry(item.boulder_id, item.user_id, item.updated_at);
          }
        }
      } finally {
        if (anySucceeded) {
          setIsOnline(true);
        }
        isFlushingRef.current = false;
        setIsFlushing(false);
        refreshSummary();
      }
    },
    [isDemoMode, isNetworkGated, stateRef, refreshSummary]
  );

  // Reactive queue & network status listeners
  useEffect(() => {
    refreshSummary();

    const handleQueueChanged = (e: Event) => {
      const detail = (e as CustomEvent<PendingQueueChangeDetail>).detail;
      const syncedDelta =
        detail && typeof detail.syncedDelta === 'number' ? detail.syncedDelta : 0;
      refreshSummary(syncedDelta);
    };
    const handleStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === STORAGE_KEYS.PENDING_ATTEMPTS ||
        e.key === STORAGE_KEYS.PENDING_REVIEWS ||
        e.key === STORAGE_KEYS.PENDING_DELETES
      ) {
        refreshSummary();
      }
    };
    const handleOnline = () => {
      setIsOnline(true);
      if (!isNetworkGated) {
        void flushPendingQueue();
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !isNetworkGated && navigator.onLine) {
        setIsOnline(true);
        const current = getPendingSyncSummary();
        if (current.totalCount > 0) {
          void flushPendingQueue();
        }
      }
    };

    window.addEventListener(PENDING_QUEUE_CHANGED_EVENT, handleQueueChanged);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const interval = setInterval(() => {
      if (isNetworkGated) return;
      const current = getPendingSyncSummary();
      if (current.totalCount > 0) {
        void flushPendingQueue();
      }
    }, 30000);

    return () => {
      window.removeEventListener(PENDING_QUEUE_CHANGED_EVENT, handleQueueChanged);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(interval);
    };
  }, [isNetworkGated, flushPendingQueue, refreshSummary]);

  const canSyncRemote = !isDemoMode && isSupabaseConfigured;

  const pendingSyncStatus = useMemo<PendingSyncStatus>(
    () => ({
      pendingCount: canSyncRemote ? summary.totalCount : 0,
      pendingAttemptsCount: canSyncRemote ? summary.attemptsCount : 0,
      hasRetryFailures: canSyncRemote ? summary.hasRetryFailures : false,
      isFlushing,
      isOnline,
      lastSyncedAt,
      lastSyncedCount
    }),
    [canSyncRemote, summary, isFlushing, isOnline, lastSyncedAt, lastSyncedCount]
  );

  return { flushPendingQueue, pendingSyncStatus };
}
