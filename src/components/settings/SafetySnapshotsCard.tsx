import React, { useState } from 'react';
import { LocalSnapshotMeta } from '../../lib/backup';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useAuthState } from '../../context/AuthContext';
import { ConfirmDialog } from './ConfirmDialog';
import { History, RotateCcw, Cloud, Smartphone, Trash2, RefreshCw, Loader2 } from 'lucide-react';

interface SafetySnapshotsCardProps {
  snapshots: LocalSnapshotMeta[];
  onCreateSnapshot: () => void | Promise<void>;
  onRestoreSnapshot: (snapId: string, timestamp: string) => Promise<void>;
  onSyncToCloud?: () => Promise<{ syncedCount: number; error?: string }>;
  onDeleteSnapshot?: (snapId: string) => Promise<void>;
  onFeedback: (type: 'success' | 'error', message: string) => void;
}

export const SafetySnapshotsCard: React.FC<SafetySnapshotsCardProps> = ({
  snapshots,
  onCreateSnapshot,
  onRestoreSnapshot,
  onSyncToCloud,
  onDeleteSnapshot,
  onFeedback
}) => {
  const { climbersById } = useAuthState();
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteSnap, setPendingDeleteSnap] = useState<LocalSnapshotMeta | null>(null);

  const cloudCount = snapshots.filter((s) => s.is_cloud).length;
  const localOnlyCount = snapshots.length - cloudCount;

  const handleCreate = async () => {
    if (isCreating) return;
    setIsCreating(true);
    try {
      await onCreateSnapshot();
      onFeedback(
        'success',
        isSupabaseConfigured
          ? 'Snapshot saved locally & synced to cloud'
          : 'Local safety snapshot saved'
      );
    } catch (e: unknown) {
      onFeedback('error', e instanceof Error ? e.message : 'Failed to create snapshot');
    } finally {
      setIsCreating(false);
    }
  };

  const handleSync = async () => {
    if (!onSyncToCloud || isSyncing) return;
    setIsSyncing(true);
    try {
      const res = await onSyncToCloud();
      if (res.error) onFeedback('error', res.error);
      else onFeedback('success', `Synced ${res.syncedCount} snapshot(s) to cloud`);
    } catch (e: unknown) {
      onFeedback('error', e instanceof Error ? e.message : 'Failed to sync to cloud');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRestore = async (snapId: string, timestamp: string) => {
    if (restoringId) return;
    setRestoringId(snapId);
    try {
      await onRestoreSnapshot(snapId, timestamp);
    } finally {
      setRestoringId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!onDeleteSnapshot || !pendingDeleteSnap) return;
    const snapId = pendingDeleteSnap.id;
    setDeletingId(snapId);
    try {
      await onDeleteSnapshot(snapId);
      onFeedback('success', 'Snapshot deleted');
    } catch (e: unknown) {
      onFeedback('error', e instanceof Error ? e.message : 'Failed to delete snapshot');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="p-3.5 rounded-xl bg-carbon border border-white/[0.07] flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex flex-col min-w-0">
          <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Safety Snapshots &amp; Rollbacks</span>
          </span>
          <span className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
            {isSupabaseConfigured
              ? `${cloudCount} cloud synced · ${localOnlyCount} local`
              : 'Local device backups (offline mode)'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {isSupabaseConfigured && localOnlyCount > 0 && onSyncToCloud && (
            <button
              type="button"
              onClick={handleSync}
              disabled={isSyncing}
              title="Sync local snapshots to Supabase cloud"
              className="min-h-[44px] text-xs font-bold px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 flex items-center gap-1.5 transition-colors disabled:opacity-50 font-mono tabular-nums active-press"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>Sync ({localOnlyCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCreate}
            disabled={isCreating}
            className="min-h-[44px] text-xs font-bold px-3.5 py-2 rounded-xl bg-surface-elevated hover:bg-surface-high text-slate-200 hover:text-white border border-white/[0.08] transition-colors flex items-center gap-1.5 disabled:opacity-50 active-press"
          >
            {isCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isCreating ? 'Saving…' : '+ Save Snapshot'}</span>
          </button>
        </div>
      </div>

      {snapshots.length === 0 ? (
        <p className="text-xs text-slate-400 py-3 text-center">No snapshots saved yet.</p>
      ) : (
        <div className="flex flex-col gap-2 pt-1 max-h-72 overflow-y-auto pr-1">
          {snapshots.map((snap, idx) => {
            const creator = snap.created_by ? climbersById.get(snap.created_by) : undefined;
            const isRestoring = restoringId === snap.id;
            const isDeleting = deletingId === snap.id;

            return (
              <div
                key={snap.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl bg-surface border border-white/[0.07] text-xs gap-2.5"
              >
                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-200 text-xs truncate">
                      {snap.reason || (idx === 0 ? 'Latest Snapshot' : 'Previous Snapshot')}
                    </span>
                    {snap.is_cloud ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-400">
                        <Cloud className="w-3 h-3" />
                        <span>Cloud</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                        <Smartphone className="w-3 h-3" />
                        <span>Local</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400 tabular-nums mt-0.5 flex-wrap">
                    <span>
                      {new Date(snap.timestamp).toLocaleString([], {
                        dateStyle: 'short',
                        timeStyle: 'short'
                      })}
                    </span>
                    <span>·</span>
                    <span>
                      {snap.boulderCount} climbs, {snap.attemptCount} logs
                    </span>
                    {creator && (
                      <>
                        <span>·</span>
                        <span className="font-sans text-slate-300">by {creator.display_name}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={Boolean(restoringId) || isDeleting}
                    onClick={() => handleRestore(snap.id, snap.timestamp)}
                    className="min-h-[44px] flex-1 sm:flex-none px-3 py-2 rounded-xl text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 active-press transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {isRestoring ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5" />
                    )}
                    <span>{isRestoring ? 'Restoring…' : 'Rollback'}</span>
                  </button>

                  {onDeleteSnapshot && (
                    <button
                      type="button"
                      disabled={isDeleting || isRestoring}
                      onClick={() => setPendingDeleteSnap(snap)}
                      aria-label={`Delete snapshot ${snap.reason || ''}`}
                      title="Delete snapshot"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteSnap)}
        onClose={() => setPendingDeleteSnap(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Safety Snapshot"
        description={
          pendingDeleteSnap
            ? `Permanently delete snapshot "${pendingDeleteSnap.reason || 'Safety Snapshot'}"? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Snapshot"
        tone="danger"
        isLoading={Boolean(deletingId)}
      />
    </div>
  );
};
