import React from 'react';
import { Trash2, Sparkles, Loader2 } from 'lucide-react';
import { formatStorageBytes } from './StorageQuotaCard';

interface PhotoPruneCardProps {
  pruningDays: number;
  onChangePruningDays: (days: number) => void;
  archivedCount: number;
  archivedUsedBytes: number;
  matchingCount: number;
  matchingBytesEstimate: number;
  isPruning: boolean;
  onRequestPrune: () => void;
  autoPruneEnabled: boolean;
  onToggleAutoPrune: () => void;
}

const PRUNE_OPTIONS = [
  { days: 0, label: 'All Archived' },
  { days: 30, label: '> 30 Days' },
  { days: 60, label: '> 60 Days' }
] as const;

export const PhotoPruneCard: React.FC<PhotoPruneCardProps> = React.memo(
  ({
    pruningDays,
    onChangePruningDays,
    archivedCount,
    archivedUsedBytes,
    matchingCount,
    matchingBytesEstimate,
    isPruning,
    onRequestPrune,
    autoPruneEnabled,
    onToggleAutoPrune
  }) => {
    return (
      <div className="p-3.5 rounded-xl bg-carbon border border-white/[0.07] flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-slate-200">Prune Old Archived Photos</h4>
            <p className="text-[11px] text-slate-400">
              Free storage by removing photos from archived resets. Grades, ticklists, and beta stay intact.
            </p>
          </div>
          {archivedCount > 0 && (
            <span className="text-[11px] font-mono tabular-nums font-semibold text-amber-400 shrink-0">
              ~{formatStorageBytes(archivedUsedBytes)}
            </span>
          )}
        </div>

        {/* Filter Selection */}
        <div className="grid grid-cols-3 gap-1.5">
          {PRUNE_OPTIONS.map(({ days, label }) => {
            const isSelected = pruningDays === days;
            return (
              <button
                key={days}
                type="button"
                onClick={() => onChangePruningDays(days)}
                aria-pressed={isSelected}
                className={`min-h-[44px] py-2 px-2 rounded-xl text-xs font-bold font-mono tabular-nums transition-colors border active-press ${
                  isSelected
                    ? 'bg-surface-high text-white border-amber-400/60'
                    : 'bg-surface border-white/[0.07] text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Destructive Prune Action */}
        <button
          type="button"
          onClick={onRequestPrune}
          disabled={isPruning || matchingCount === 0}
          className="min-h-[44px] w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center gap-2 active-press transition-colors font-mono tabular-nums"
        >
          {isPruning ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Trash2 className="w-4 h-4" />
          )}
          <span>
            {isPruning
              ? 'Pruning photos…'
              : matchingCount === 0
              ? 'No matching archived photos'
              : `Prune ${matchingCount} ${matchingCount === 1 ? 'photo' : 'photos'} (~${formatStorageBytes(
                  matchingBytesEstimate
                )})`}
          </span>
        </button>

        {/* Auto-Prune Toggle */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.07]">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="text-xs text-slate-300 font-medium truncate">
              Auto-prune photos on reset
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoPruneEnabled}
            aria-label="Auto-prune photos on wall reset"
            onClick={onToggleAutoPrune}
            className="min-w-[44px] min-h-[44px] -mr-1.5 flex items-center justify-center shrink-0"
          >
            <span
              className={`w-10 h-6 rounded-full transition-colors relative block ${
                autoPruneEnabled ? 'bg-sky-500' : 'bg-surface-high border border-white/[0.12]'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 left-1 block ${
                  autoPruneEnabled ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        </div>
      </div>
    );
  }
);

PhotoPruneCard.displayName = 'PhotoPruneCard';
