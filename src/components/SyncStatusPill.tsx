import React, { useEffect, useRef, useState } from 'react';
import { CloudOff, RefreshCw, WifiOff } from 'lucide-react';
import type { PendingSyncStatus } from '../lib/pendingSync';

export interface SyncStatusPillProps {
  status: PendingSyncStatus;
  onRetry: () => void | Promise<void>;
}

const ONLINE_GRACE_MS = 750;
const SYNCED_TOAST_MS = 3200;

const SyncStatusPillComponent: React.FC<SyncStatusPillProps> = ({ status, onRetry }) => {
  const {
    pendingCount,
    hasRetryFailures,
    isFlushing,
    isOnline,
    lastSyncedAt,
    lastSyncedCount
  } = status;

  const [isQueuedVisible, setIsQueuedVisible] = useState<boolean>(
    () => pendingCount > 0 && (!isOnline || hasRetryFailures || isFlushing)
  );
  const [showSynced, setShowSynced] = useState<boolean>(false);

  const hasShownQueuedRef = useRef<boolean>(isQueuedVisible);
  const lastHandledSyncedAtRef = useRef<number | null>(lastSyncedAt);
  const syncedTimerRef = useRef<number | null>(null);

  const clearSyncedTimer = () => {
    if (syncedTimerRef.current !== null) {
      window.clearTimeout(syncedTimerRef.current);
      syncedTimerRef.current = null;
    }
  };

  // Cleanup dismiss timer on unmount
  useEffect(() => () => clearSyncedTimer(), []);

  // Grace period avoids flicker on fast (<750ms) online taps, while showing immediately offline or on failure
  useEffect(() => {
    if (pendingCount <= 0) {
      setIsQueuedVisible(false);
      return;
    }

    if (!isOnline || hasRetryFailures || isFlushing || hasShownQueuedRef.current) {
      clearSyncedTimer();
      hasShownQueuedRef.current = true;
      setIsQueuedVisible(true);
      setShowSynced(false);
      return;
    }

    const timer = window.setTimeout(() => {
      clearSyncedTimer();
      hasShownQueuedRef.current = true;
      setIsQueuedVisible(true);
      setShowSynced(false);
    }, ONLINE_GRACE_MS);

    return () => window.clearTimeout(timer);
  }, [pendingCount, isOnline, hasRetryFailures, isFlushing]);

  // Transition queued pill -> "Synced ✓" once queue drains to 0.
  // Timer lives in a ref so subsequent fast (<750ms) online taps cannot cancel auto-dismiss.
  useEffect(() => {
    if (
      pendingCount === 0 &&
      lastSyncedAt !== null &&
      lastSyncedAt !== lastHandledSyncedAtRef.current
    ) {
      lastHandledSyncedAtRef.current = lastSyncedAt;
      if (hasShownQueuedRef.current) {
        hasShownQueuedRef.current = false;
        clearSyncedTimer();
        setShowSynced(true);
        syncedTimerRef.current = window.setTimeout(() => {
          syncedTimerRef.current = null;
          setShowSynced(false);
        }, SYNCED_TOAST_MS);
      }
    }
  }, [pendingCount, lastSyncedAt]);

  if (pendingCount > 0 && isQueuedVisible) {
    return (
      <div className="flex items-center justify-center" role="status" aria-live="polite">
        <button
          type="button"
          onClick={() => void onRetry()}
          disabled={isFlushing}
          className="w-full min-h-[38px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-full bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/35 text-amber-200 text-xs font-semibold transition-colors active-press disabled:opacity-80"
          title={
            isFlushing
              ? 'Syncing queued changes to Supabase'
              : 'Tap to retry syncing queued offline changes to Supabase'
          }
        >
          <span className="flex items-center gap-2 min-w-0">
            {isFlushing ? (
              <RefreshCw
                className="w-3.5 h-3.5 text-amber-400 animate-spin motion-reduce:animate-none shrink-0"
                aria-hidden="true"
              />
            ) : !isOnline ? (
              <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            ) : (
              <CloudOff className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">
              {isFlushing ? (
                <>
                  Syncing{' '}
                  <span className="font-mono tabular-nums font-bold text-amber-100">
                    {pendingCount}
                  </span>
                  …
                </>
              ) : (
                <>
                  <span className="font-mono tabular-nums font-bold text-amber-100">
                    {pendingCount}
                  </span>{' '}
                  queued offline
                </>
              )}
            </span>
          </span>

          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 rounded-full shrink-0">
            <RefreshCw
              className={`w-3 h-3 ${isFlushing ? 'animate-spin motion-reduce:animate-none' : ''}`}
              aria-hidden="true"
            />
            <span>{isFlushing ? 'Syncing' : 'Retry'}</span>
          </span>
        </button>
      </div>
    );
  }

  if (showSynced) {
    return (
      <div
        className="flex items-center justify-center animate-in fade-in duration-150"
        role="status"
        aria-live="polite"
      >
        <div className="w-full min-h-[36px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold">
          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
          <span>
            Synced
            {lastSyncedCount > 1 ? (
              <>
                {' '}
                <span className="font-mono tabular-nums">({lastSyncedCount})</span>
              </>
            ) : null}{' '}
            ✓
          </span>
        </div>
      </div>
    );
  }

  return null;
};

export const SyncStatusPill = React.memo(SyncStatusPillComponent);
