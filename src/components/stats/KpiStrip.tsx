import React from 'react';
import { CheckCircle2, Flame, Target, Zap } from 'lucide-react';
import { ClimberStatsData } from '../../lib/statsEngine';

interface KpiStripProps {
  viewMode: 'my' | 'group';
  activeStats: ClimberStatsData;
  activeColor: string;
}

export const KpiStrip: React.FC<KpiStripProps> = React.memo(
  ({ viewMode, activeStats, activeColor }) => {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Hardest Send */}
        <div className="ds-card p-3.5 sm:p-4 flex flex-col justify-between min-w-0">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            {viewMode === 'group' ? 'Crew Top Grade' : 'Hardest Send'}
          </span>
          <div className="flex items-center gap-2 mt-2">
            <span
              className="font-mono tabular-nums text-2xl sm:text-3xl font-bold leading-none"
              style={{ color: activeColor }}
            >
              {activeStats.hardestSend || '—'}
            </span>
            <Flame className="w-5 h-5 shrink-0" style={{ color: activeColor }} />
          </div>
        </div>

        {/* Total Sends */}
        <div className="ds-card p-3.5 sm:p-4 flex flex-col justify-between min-w-0">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            {viewMode === 'group' ? 'Total Crew Sends' : 'Total Sends'}
          </span>
          <div className="flex items-center gap-2 mt-2">
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-bold leading-none text-emerald-400">
              {activeStats.totalSends.toLocaleString()}
            </span>
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          </div>
          {viewMode !== 'group' && (
            <span className="text-[11px] text-slate-400 mt-1.5 font-mono tabular-nums truncate">
              {activeStats.sendRate}% send efficiency
            </span>
          )}
        </div>

        {/* Flashes */}
        <div className="ds-card p-3.5 sm:p-4 flex flex-col justify-between min-w-0">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            {viewMode === 'group' ? 'Crew Flashes' : 'Total Flashes'}
          </span>
          <div className="flex items-center gap-2 mt-2">
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-bold leading-none text-amber-400">
              {activeStats.totalFlashes.toLocaleString()}
            </span>
            <Zap className="w-5 h-5 text-amber-400 fill-amber-400 shrink-0" />
          </div>
          <span className="text-[11px] text-slate-400 mt-1.5 font-mono tabular-nums truncate">
            {activeStats.flashRate}% flash rate
          </span>
        </div>

        {/* Avg Attempts */}
        <div className="ds-card p-3.5 sm:p-4 flex flex-col justify-between min-w-0">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider truncate">
            Avg Tries / Send
          </span>
          <div className="flex items-center gap-2 mt-2">
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-bold leading-none text-sky-400">
              {activeStats.averageAttemptsOnSend}
            </span>
            <Target className="w-5 h-5 text-sky-400 shrink-0" />
          </div>
        </div>
      </div>
    );
  }
);

KpiStrip.displayName = 'KpiStrip';
