import React from 'react';
import { HardDrive, RefreshCw } from 'lucide-react';

export function formatStorageBytes(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

interface StorageQuotaCardProps {
  isSupabaseConfigured: boolean;
  isQueryingBucket: boolean;
  onRefresh: () => void;
  totalUsedBytes: number;
  percentUsed: number;
  totalPhotosCount: number;
  totalWallPhotosCount: number;
  activeClimbPhotosCount: number;
  archivedClimbPhotosCount: number;
}

export const StorageQuotaCard: React.FC<StorageQuotaCardProps> = React.memo(
  ({
    isSupabaseConfigured,
    isQueryingBucket,
    onRefresh,
    totalUsedBytes,
    percentUsed,
    totalPhotosCount,
    totalWallPhotosCount,
    activeClimbPhotosCount,
    archivedClimbPhotosCount
  }) => {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <HardDrive className="w-4 h-4 text-sky-400 shrink-0" />
            <label className="ds-label truncate">Photo Storage &amp; Quota</label>
          </div>
          {isSupabaseConfigured && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isQueryingBucket}
              title="Refresh live storage metrics from Supabase bucket"
              aria-label="Refresh live storage metrics"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface-elevated hover:bg-surface-high text-slate-300 hover:text-white transition-colors border border-white/[0.08] disabled:opacity-50 active-press shrink-0"
            >
              <RefreshCw
                className={`w-4 h-4 ${isQueryingBucket ? 'animate-spin text-sky-400' : ''}`}
              />
            </button>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-carbon border border-white/[0.07] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-slate-200">Supabase Storage</span>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                ~{formatStorageBytes(totalUsedBytes)} used of 1.0 GB limit
              </span>
            </div>
            <span className="font-mono tabular-nums text-xs font-bold text-sky-300 shrink-0">
              {percentUsed < 0.1 ? '<0.1%' : `${percentUsed.toFixed(1)}%`}
            </span>
          </div>

          <div
            className="w-full h-2 bg-surface-high rounded-full overflow-hidden flex"
            role="progressbar"
            aria-valuenow={Math.round(percentUsed)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Storage quota used"
          >
            <div
              className="h-full bg-sky-400 transition-all duration-500 rounded-full"
              style={{ width: `${Math.max(percentUsed, 1.5)}%` }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <div className="p-2.5 rounded-lg bg-surface border border-white/[0.07] text-center">
              <span className="text-[10px] text-slate-400 block truncate">Total</span>
              <span className="text-sm font-bold font-mono tabular-nums text-white">
                {totalPhotosCount}
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-surface border border-white/[0.07] text-center">
              <span className="text-[10px] text-slate-400 block truncate">Wall Photos</span>
              <span className="text-sm font-bold font-mono tabular-nums text-sky-400">
                {totalWallPhotosCount}
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-surface border border-white/[0.07] text-center">
              <span className="text-[10px] text-slate-400 block truncate">Active Climbs</span>
              <span className="text-sm font-bold font-mono tabular-nums text-emerald-400">
                {activeClimbPhotosCount}
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-surface border border-white/[0.07] text-center">
              <span className="text-[10px] text-slate-400 block truncate">Archived</span>
              <span className="text-sm font-bold font-mono tabular-nums text-amber-400">
                {archivedClimbPhotosCount}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

StorageQuotaCard.displayName = 'StorageQuotaCard';
