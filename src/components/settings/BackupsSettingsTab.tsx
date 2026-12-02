import React, { useState, useCallback } from 'react';
import {
  ShieldCheck,
  Download,
  Upload,
  Check,
  AlertCircle,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { Boulder, Attempt, Profile } from '../../types';
import { LocalSnapshotMeta } from '../../lib/backup';
import { SafetySnapshotsCard } from './SafetySnapshotsCard';

interface BackupsSettingsTabProps {
  boulders: Boulder[];
  attempts: Attempt[];
  snapshots: LocalSnapshotMeta[];
  climbers?: Profile[];
  onExportBackup: () => void;
  onRestoreSnapshot: (snapId: string, timestamp: string) => Promise<void>;
  onCreateSnapshot: () => void | Promise<void>;
  onSyncToCloud?: () => Promise<{ syncedCount: number; error?: string }>;
  onDeleteSnapshot?: (snapId: string) => Promise<void>;
  onFileSelected: (e: React.ChangeEvent<HTMLInputElement>) => void | Promise<void>;
  fileInputRef: React.RefObject<HTMLInputElement>;
}

export const BackupsSettingsTab: React.FC<BackupsSettingsTabProps> = ({
  boulders,
  attempts,
  snapshots,
  climbers: _climbers = [],
  onExportBackup,
  onRestoreSnapshot,
  onCreateSnapshot,
  onSyncToCloud,
  onDeleteSnapshot,
  onFileSelected,
  fileInputRef
}) => {
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showFeedback = useCallback((type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 3500);
  }, []);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setIsImporting(true);
    try {
      await Promise.resolve(onFileSelected(e));
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-150">
      <div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <label className="ds-label">Data Backup &amp; Safety Net</label>
        </div>
        <p className="text-[11px] text-slate-400 mt-0.5">
          Download read-only backups anytime, create rolling safety snapshots, or roll back safely.
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 animate-in fade-in ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* SECTION 1: SAFE READ-ONLY EXPORT */}
      <div className="p-4 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/25 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 shrink-0">
              <Download className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-white block">Export Backup File</span>
              <span className="text-[11px] font-mono tabular-nums text-slate-300">
                {boulders.length} climbs · {attempts.length} logs
              </span>
            </div>
          </div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 shrink-0">
            Safe · Read-Only
          </span>
        </div>

        <p className="text-[11px] text-slate-400 leading-relaxed">
          Downloads a complete <code className="font-mono text-slate-300">.json</code> copy of climbs, attempts, crew profiles, beta notes, and ideas. Never modifies your app data.
        </p>

        <button
          type="button"
          onClick={onExportBackup}
          className="min-h-[44px] w-full sm:w-auto sm:self-start px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-colors active-press"
        >
          <Download className="w-4 h-4 stroke-[2.5]" />
          <span>Download Backup .json</span>
        </button>
      </div>

      {/* SECTION 2: CROSS-DEVICE CLOUD SAFETY SNAPSHOTS */}
      <SafetySnapshotsCard
        snapshots={snapshots}
        onCreateSnapshot={onCreateSnapshot}
        onRestoreSnapshot={onRestoreSnapshot}
        onSyncToCloud={onSyncToCloud}
        onDeleteSnapshot={onDeleteSnapshot}
        onFeedback={showFeedback}
      />

      {/* SECTION 3: DESTRUCTIVE RESTORE FROM BACKUP FILE */}
      <div className="p-4 rounded-xl bg-rose-500/[0.06] border border-rose-500/25 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-rose-500/15 text-rose-400 shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-white block">Restore from Backup File</span>
              <span className="text-[11px] text-rose-300/90">
                Replaces current climbs, logs, and crew data
              </span>
            </div>
          </div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/35 text-rose-300 shrink-0">
            Destructive · Overwrites
          </span>
        </div>

        <p className="text-[11px] text-slate-400 leading-relaxed">
          Select a previously exported Wham <code className="font-mono text-slate-300">.json</code> file. You will review its contents and explicitly confirm before anything is overwritten.
        </p>

        <button
          type="button"
          disabled={isImporting}
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[44px] w-full sm:w-auto sm:self-start px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 font-bold text-xs flex items-center justify-center gap-2 transition-colors active-press disabled:opacity-50"
        >
          {isImporting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Upload className="w-4 h-4" />
          )}
          <span>{isImporting ? 'Reading file…' : 'Choose Backup .json to Restore'}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleImportFile}
          className="hidden"
        />
      </div>
    </div>
  );
};
