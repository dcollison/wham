import React from 'react';
import { Award, Calendar, ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import { CompMonthInfo } from '../../lib/compScoring';

export interface MonthSelectorProps {
  selectedPeriod: string;
  currentMonthKey: string;
  availableMonths: CompMonthInfo[];
  monthInfo?: CompMonthInfo;
  activeBouldersCount: number;
  onSelectPeriod: (period: string) => void;
}

export const MonthSelector: React.FC<MonthSelectorProps> = React.memo(
  ({
    selectedPeriod,
    currentMonthKey,
    availableMonths,
    monthInfo,
    activeBouldersCount,
    onSelectPeriod
  }) => {
    const isActiveSet = selectedPeriod === 'active_set';
    const currentMonthIndex = availableMonths.findIndex((m) => m.key === selectedPeriod);
    const hasPrevMonth =
      currentMonthIndex !== -1 && currentMonthIndex < availableMonths.length - 1;
    const hasNextMonth = currentMonthIndex > 0;

    return (
      <div className="flex flex-col gap-3 ds-card p-3.5 sm:p-4 shadow-xs">
        {/* Mode Switcher: Monthly Comp vs Active Wall Set */}
        <div
          className="grid grid-cols-2 gap-1.5 p-1 bg-carbon border border-white/[0.08] rounded-full w-full"
          role="tablist"
          aria-label="Leaderboard period mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isActiveSet}
            onClick={() => onSelectPeriod(currentMonthKey)}
            className={`min-h-[44px] py-2 px-3 sm:px-4 rounded-full text-xs font-bold transition-colors motion-reduce:transition-none flex items-center justify-center gap-1.5 active-press ${
              !isActiveSet
                ? 'bg-amber-400 text-slate-950 font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Monthly Comp</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={isActiveSet}
            onClick={() => onSelectPeriod('active_set')}
            className={`min-h-[44px] py-2 px-3 sm:px-4 rounded-full text-xs font-bold transition-colors motion-reduce:transition-none flex items-center justify-center gap-1.5 active-press ${
              isActiveSet
                ? 'bg-amber-400 text-slate-950 font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Active Wall Set</span>
          </button>
        </div>

        {/* Monthly Stepper or Active Wall Summary */}
        {!isActiveSet ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/[0.06]">
            <div className="flex items-center gap-0.5 bg-carbon border border-white/[0.08] rounded-full p-0.5 max-w-full min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (hasPrevMonth) {
                    onSelectPeriod(availableMonths[currentMonthIndex + 1].key);
                  }
                }}
                disabled={!hasPrevMonth}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-surface-high disabled:opacity-30 disabled:pointer-events-none transition-colors motion-reduce:transition-none shrink-0"
                aria-label="Previous month"
                title="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                value={selectedPeriod}
                onChange={(e) => onSelectPeriod(e.target.value)}
                aria-label="Select competition month"
                className="min-h-[44px] bg-transparent text-xs font-bold font-mono tabular-nums text-white py-1 px-1.5 sm:px-2 focus:outline-none cursor-pointer truncate max-w-[140px] sm:max-w-none"
              >
                {availableMonths.map((m) => (
                  <option key={m.key} value={m.key} className="bg-surface text-white">
                    {m.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  if (hasNextMonth) {
                    onSelectPeriod(availableMonths[currentMonthIndex - 1].key);
                  }
                }}
                disabled={!hasNextMonth}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-surface-high disabled:opacity-30 disabled:pointer-events-none transition-colors motion-reduce:transition-none shrink-0"
                aria-label="Next month"
                title="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {monthInfo?.isCurrent ? (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 shrink-0 font-mono tabular-nums">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>Live • {monthInfo.daysRemaining ?? 0}d left</span>
              </span>
            ) : (
              <span className="flex items-center gap-1 text-xs font-semibold text-amber-300 shrink-0">
                <Award className="w-3.5 h-3.5 text-amber-400" />
                <span>Finalized</span>
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400 px-1 pt-2 border-t border-white/[0.06]">
            <span className="min-w-0">Points from all problems on active walls</span>
            <span className="font-mono tabular-nums font-bold text-slate-200 shrink-0">
              {activeBouldersCount} active
            </span>
          </div>
        )}
      </div>
    );
  }
);
MonthSelector.displayName = 'MonthSelector';
