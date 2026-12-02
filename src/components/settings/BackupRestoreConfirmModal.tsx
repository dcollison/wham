import React, { useEffect, useState } from 'react';
import { BackupSummary } from '../../lib/backup';
import { ModalShell } from '../ui';
import { ShieldAlert, AlertTriangle, Loader2, ArrowRight, RotateCcw } from 'lucide-react';

interface BackupRestoreConfirmModalProps {
  isOpen: boolean;
  summary: BackupSummary | null;
  fileName?: string;
  currentCounts: {
    boulders: number;
    attempts: number;
    climbers: number;
  };
  onClose: () => void;
  onConfirmRestore: () => Promise<void>;
}

export const BackupRestoreConfirmModal: React.FC<BackupRestoreConfirmModalProps> = ({
  isOpen,
  summary,
  fileName,
  currentCounts,
  onClose,
  onConfirmRestore
}) => {
  const [acknowledged, setAcknowledged] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAcknowledged(false);
      setIsRestoring(false);
    }
  }, [isOpen]);

  const handleConfirm = async () => {
    if (!acknowledged || isRestoring) return;
    setIsRestoring(true);
    try {
      await onConfirmRestore();
      onClose();
    } finally {
      setIsRestoring(false);
    }
  };

  const formattedDate = summary?.exportedAt
    ? new Date(summary.exportedAt).toLocaleString([], {
        dateStyle: 'medium',
        timeStyle: 'short'
      })
    : 'Unknown date';

  return (
    <ModalShell
      isOpen={isOpen && Boolean(summary)}
      onClose={() => {
        if (!isRestoring) onClose();
      }}
      title="Overwrite with Backup"
      subtitle={fileName ? fileName : `Exported ${formattedDate}`}
      headerIcon={
        <div className="p-2 rounded-lg bg-rose-500/15 text-rose-400">
          <ShieldAlert className="w-4 h-4" />
        </div>
      }
      size="md"
      placement="responsive"
      closeOnBackdrop={!isRestoring}
      closeOnEscape={!isRestoring}
      bodyClassName="p-4 sm:p-5"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
          <button
            type="button"
            disabled={isRestoring}
            onClick={onClose}
            className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!acknowledged || isRestoring}
            onClick={handleConfirm}
            className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold bg-rose-500 hover:bg-rose-400 text-white flex items-center justify-center gap-1.5 transition-colors active-press disabled:opacity-40 disabled:pointer-events-none"
          >
            {isRestoring ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Restoring…</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4" />
                <span>Overwrite &amp; Restore</span>
              </>
            )}
          </button>
        </div>
      }
    >
      {summary && (
        <div className="flex flex-col gap-3.5">
          {/* Warning banner */}
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-200 leading-relaxed">
              <strong className="font-bold text-rose-100">Destructive action:</strong> Restoring this file will overwrite current climbs, logs, and profiles. An automatic safety snapshot of your current state will be saved first.
            </div>
          </div>

          {/* Data Comparison */}
          <div className="p-3.5 rounded-xl bg-carbon border border-white/[0.08] flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-bold uppercase tracking-wider text-slate-300">Backup Preview</span>
              <span className="font-mono tabular-nums">{formattedDate}</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-lg bg-surface border border-white/[0.07]">
                <span className="text-[10px] text-slate-400 block">Climbs</span>
                <div className="flex items-center gap-1 mt-0.5 font-mono tabular-nums text-xs">
                  <span className="text-slate-400">{currentCounts.boulders}</span>
                  <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                  <span className="font-bold text-white">{summary.boulderCount}</span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-surface border border-white/[0.07]">
                <span className="text-[10px] text-slate-400 block">Logs</span>
                <div className="flex items-center gap-1 mt-0.5 font-mono tabular-nums text-xs">
                  <span className="text-slate-400">{currentCounts.attempts}</span>
                  <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                  <span className="font-bold text-white">{summary.attemptCount}</span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-surface border border-white/[0.07]">
                <span className="text-[10px] text-slate-400 block">Crew</span>
                <div className="flex items-center gap-1 mt-0.5 font-mono tabular-nums text-xs">
                  <span className="text-slate-400">{currentCounts.climbers}</span>
                  <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                  <span className="font-bold text-white">{summary.climberCount}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 pt-1 border-t border-white/[0.06]">
              <span>{summary.gymCount} gyms · {summary.areaCount} areas</span>
              <span>
                {summary.commentCount} notes
                {typeof summary.reviewCount === 'number' ? ` · ${summary.reviewCount} reviews` : ''}
              </span>
            </div>
          </div>

          {/* Explicit Acknowledgement Checkbox */}
          <label className="min-h-[44px] flex items-start gap-2.5 p-3 rounded-xl bg-surface-elevated border border-white/[0.1] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              disabled={isRestoring}
              className="mt-0.5 h-4 w-4 rounded border-rose-400/50 bg-carbon accent-rose-500 shrink-0"
            />
            <span className="text-xs font-semibold text-slate-200 leading-snug">
              I understand this will replace current ticklists and logs with this backup file.
            </span>
          </label>
        </div>
      )}
    </ModalShell>
  );
};
