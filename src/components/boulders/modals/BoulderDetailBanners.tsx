import React from 'react';
import { AlertTriangle, Archive, Check, Loader2, Pencil, Trash2 } from 'lucide-react';
import { Boulder } from '../../../types';

export interface BoulderDetailBannersProps {
  boulder: Boulder;
  resolvedAreaName?: string;
  actionError: string | null;
  moveSuccessMessage: string | null;
  isConfirmingDelete: boolean;
  isDeleting: boolean;
  isArchiving: boolean;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onRestoreArchived: () => void;
  onStartEdit: () => void;
}

export const BoulderDetailBanners: React.FC<BoulderDetailBannersProps> = ({
  boulder,
  resolvedAreaName,
  actionError,
  moveSuccessMessage,
  isConfirmingDelete,
  isDeleting,
  isArchiving,
  onCancelDelete,
  onConfirmDelete,
  onRestoreArchived,
  onStartEdit
}) => {
  return (
    <>
      {actionError && (
        <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/50 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {isConfirmingDelete && (
        <div className="p-4 rounded-xl bg-rose-950/80 border border-rose-500/70 text-rose-200 flex flex-col gap-3 animate-in fade-in zoom-in-95">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-rose-900 text-rose-200 shrink-0">
              <AlertTriangle className="w-5 h-5 text-rose-300" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-bold text-white font-mono tabular-nums">
                Delete climb #{boulder.display_order ?? Math.round(boulder.position_order)}?
              </h4>
              <p className="text-xs text-rose-200 mt-1 leading-relaxed">
                Permanently removes{' '}
                <span className="font-bold text-white">
                  {boulder.hold_colour} {boulder.grade}
                </span>{' '}
                including all logged attempts, flashes, and beta comments. This cannot be undone.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-rose-800/60">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onCancelDelete}
              className="min-h-[44px] px-4 py-2 rounded-full bg-surface-elevated hover:bg-surface-high text-slate-200 text-xs font-semibold active-press transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={onConfirmDelete}
              className="min-h-[44px] px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs active-press transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {isDeleting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>{isDeleting ? 'Deleting...' : 'Delete Permanently'}</span>
            </button>
          </div>
        </div>
      )}

      {moveSuccessMessage && (
        <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-700/60 text-emerald-200 text-xs font-medium flex items-center gap-2 animate-in fade-in duration-150">
          <Check className="w-4 h-4 text-emerald-400 stroke-[2.5] shrink-0" />
          <span>{moveSuccessMessage}</span>
        </div>
      )}

      {boulder.is_archived && (
        <div className="bg-rose-950/40 border border-rose-800/60 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-rose-900/60 text-rose-300 shrink-0 border border-rose-700/50">
              <Archive className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-rose-200">This climb is archived</p>
              <p className="text-[11px] text-rose-200/90 leading-tight">
                Reset from <span className="font-semibold text-white">{resolvedAreaName}</span>.
                Move it to another sector via Edit Climb.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <button
              type="button"
              disabled={isArchiving}
              onClick={onRestoreArchived}
              className="min-h-[40px] px-3 py-1.5 rounded-full bg-carbon hover:bg-surface-high text-slate-200 border border-white/[0.1] text-xs font-semibold active-press transition-all inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {isArchiving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isArchiving ? 'Restoring...' : 'Restore'}</span>
            </button>
            <button
              type="button"
              onClick={onStartEdit}
              className="min-h-[40px] px-3 py-1.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs active-press transition-all flex items-center gap-1.5"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit / Move</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
