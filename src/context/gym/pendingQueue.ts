import { useCallback, useEffect, useRef } from 'react';
import {
  supabase,
  isSupabaseConfigured,
  isDemoRequested,
  withTimeout
} from '../../lib/supabase';
import {
  STORAGE_KEYS,
  getStorageJson,
  setStorageJson,
  type PendingAttempt,
  type PendingDelete,
  type PendingReview
} from '../../lib/storage';
import { isWinterSeriesBoulderId } from '../../lib/winterSeries';
import { ensureWinterBoulderInSupabase } from './hydration';
import type { GymStateRef } from './types';

interface UsePendingQueueFlushParams {
  isDemoMode: boolean;
  isNetworkGated: boolean;
  stateRef: GymStateRef;
}

/**
 * Manages the offline mutation retry queue for attempts, reviews, and deletes.
 * Automatically flushes when returning online and every 30s if queued items exist.
 */
export function usePendingQueueFlush({
  isDemoMode,
  isNetworkGated,
  stateRef
}: UsePendingQueueFlushParams): () => Promise<void> {
  const isFlushingRef = useRef(false);

  const flushPendingQueue = useCallback(async () => {
    if (isFlushingRef.current) return;
    if (isNetworkGated || !isSupabaseConfigured || !supabase || isDemoMode || isDemoRequested()) {
      return;
    }
    if (typeof window !== 'undefined' && !navigator.onLine) return;

    const client = supabase;
    isFlushingRef.current = true;
    try {
      // 1. Pending deletes first
      const pendingDeletes = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);
      if (pendingDeletes.length > 0) {
        const remainingDeletes: PendingDelete[] = [];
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
            if (error) remainingDeletes.push(item);
          } catch {
            remainingDeletes.push(item);
          }
        }
        setStorageJson(STORAGE_KEYS.PENDING_DELETES, remainingDeletes);
      }

      // 2. Pending attempts
      const pendingAttempts = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
      if (pendingAttempts.length > 0) {
        const remainingAttempts: PendingAttempt[] = [];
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
            if (error) {
              console.warn('Pending attempt sync error:', error.message);
              remainingAttempts.push({ ...item, retry_count: item.retry_count + 1 });
            }
          } catch {
            remainingAttempts.push({ ...item, retry_count: item.retry_count + 1 });
          }
        }
        setStorageJson(STORAGE_KEYS.PENDING_ATTEMPTS, remainingAttempts);
      }

      // 3. Pending reviews
      const pendingReviews = getStorageJson<PendingReview[]>(STORAGE_KEYS.PENDING_REVIEWS, []);
      if (pendingReviews.length > 0) {
        const remainingReviews: PendingReview[] = [];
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
            if (error) {
              remainingReviews.push({ ...item, retry_count: item.retry_count + 1 });
            }
          } catch {
            remainingReviews.push({ ...item, retry_count: item.retry_count + 1 });
          }
        }
        setStorageJson(STORAGE_KEYS.PENDING_REVIEWS, remainingReviews);
      }
    } finally {
      isFlushingRef.current = false;
    }
  }, [isDemoMode, isNetworkGated, stateRef]);

  useEffect(() => {
    if (isNetworkGated) return;
    const handleOnline = () => {
      void flushPendingQueue();
    };
    window.addEventListener('online', handleOnline);
    const interval = setInterval(() => {
      const pendingAttempts = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
      const pendingReviews = getStorageJson<PendingReview[]>(STORAGE_KEYS.PENDING_REVIEWS, []);
      const pendingDeletes = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);
      if (pendingAttempts.length > 0 || pendingReviews.length > 0 || pendingDeletes.length > 0) {
        void flushPendingQueue();
      }
    }, 30000);
    return () => {
      window.removeEventListener('online', handleOnline);
      clearInterval(interval);
    };
  }, [isNetworkGated, flushPendingQueue]);

  return flushPendingQueue;
}
