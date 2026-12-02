import React from 'react';
import { ArrowUpDown, CheckCircle2, Percent, Zap } from 'lucide-react';
import { GradeConversionRow } from './selectors';

interface GradeConversionSectionProps {
  rows: readonly GradeConversionRow[];
  sortOrder: 'asc' | 'desc';
  onToggleSortOrder: () => void;
}

export const GradeConversionSection: React.FC<GradeConversionSectionProps> = React.memo(
  ({ rows, sortOrder, onToggleSortOrder }) => {
    return (
      <div className="stats-section-deferred ds-card p-4 sm:p-5 flex flex-col gap-4 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
              <Percent className="w-4 h-4 stroke-[2.5]" />
            </div>
            <h3 className="text-sm font-bold text-white truncate">
              Send &amp; Flash % per Grade
            </h3>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {rows.length > 1 && (
              <button
                type="button"
                onClick={onToggleSortOrder}
                className="flex items-center gap-1.5 min-h-[44px] text-[11px] font-semibold px-3.5 py-2 rounded-full bg-surface-elevated hover:bg-surface-high border border-white/[0.08] text-slate-300 hover:text-white transition-colors active-press"
                title={`Sort ${sortOrder === 'asc' ? 'Lowest to Highest' : 'Highest to Lowest'}`}
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{sortOrder === 'asc' ? 'V0 → Hardest' : 'Hardest → V0'}</span>
              </button>
            )}

            <div className="flex items-center gap-2.5 text-xs bg-surface-elevated border border-white/[0.08] px-3 py-1.5 rounded-full">
              <span className="flex items-center gap-1.5 text-emerald-300 font-semibold text-[11px]">
                <span className="w-2 h-2 rounded-full bg-emerald-400" /> Send %
              </span>
              <span className="flex items-center gap-1.5 text-amber-300 font-semibold text-[11px]">
                <span className="w-2 h-2 rounded-full bg-amber-400" /> Flash %
              </span>
            </div>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400 bg-surface-elevated/40 rounded-xl border border-white/[0.06] space-y-1">
            <p className="font-semibold text-slate-300">No grade attempts logged yet</p>
            <p className="text-[11px] text-slate-400">
              Try or send boulders to calculate per-grade send and flash conversion rates.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rows.map((row) => (
              <div
                key={row.grade}
                className="p-3.5 rounded-xl bg-surface-elevated/40 border border-white/[0.06] flex flex-col justify-between gap-3 hover:border-white/[0.12] transition-colors min-w-0"
              >
                {/* Top row: Grade pill & Attempts count */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono tabular-nums text-xs font-black text-white px-2.5 py-1 rounded-md bg-surface border border-white/[0.08] shrink-0">
                    {row.grade}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    <strong className="text-emerald-400">{row.sent}</strong>/{row.attempted} topped •{' '}
                    <strong className="text-amber-400">{row.flashed}</strong> flashed
                  </span>
                </div>

                {/* Dual Progress Bars: Send % & Flash % */}
                <div className="space-y-2">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300 font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span>Send %</span>
                      </span>
                      <span className="font-mono tabular-nums font-bold text-emerald-400">
                        {row.sendPct}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-surface rounded-full overflow-hidden border border-white/[0.04]">
                      <div
                        className="h-full bg-emerald-400 rounded-full transition-all duration-500 motion-reduce:transition-none"
                        style={{ width: `${row.sendPct}%` }}
                        title={`Send Rate: ${row.sendPct}% (${row.sent}/${row.attempted} topped)`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300 font-medium flex items-center gap-1">
                        <Zap className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                        <span>Flash %</span>
                      </span>
                      <span className="font-mono tabular-nums font-bold text-amber-400">
                        {row.flashPct}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-surface rounded-full overflow-hidden border border-white/[0.04]">
                      <div
                        className="h-full bg-amber-400 rounded-full transition-all duration-500 motion-reduce:transition-none"
                        style={{ width: `${row.flashPct}%` }}
                        title={`Flash Rate: ${row.flashPct}% (${row.flashed}/${row.attempted} flashed)`}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
);

GradeConversionSection.displayName = 'GradeConversionSection';
