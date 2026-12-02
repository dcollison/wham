import React from 'react';
import { Layers, Target, Zap } from 'lucide-react';
import { EfficiencyMetrics, GradePyramidData } from './selectors';

interface GradePyramidSectionProps {
  pyramidData: GradePyramidData;
  pyramidPoints: number;
  efficiencyMetrics: EfficiencyMetrics;
}

export const GradePyramidSection: React.FC<GradePyramidSectionProps> = React.memo(
  ({ pyramidData, pyramidPoints, efficiencyMetrics }) => {
    const { rows, baseVolume } = pyramidData;

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Graph 1: Grade Pyramid */}
        <div className="stats-section-deferred lg:col-span-7 ds-card p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-400 shrink-0" />
              <h3 className="text-sm font-bold text-white">Grade Pyramid</h3>
            </div>

            <div className="flex items-center gap-2.5 text-xs">
              <span className="flex items-center gap-1 text-amber-300 font-semibold text-[11px]">
                <span className="w-2 h-2 rounded-full bg-amber-400" /> Flash
              </span>
              <span className="flex items-center gap-1 text-emerald-300 font-semibold text-[11px]">
                <span className="w-2 h-2 rounded-full bg-emerald-400" /> Send
              </span>
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="py-8 px-4 text-center rounded-xl bg-surface-elevated/40 border border-white/[0.06] space-y-1">
              <p className="text-xs font-semibold text-slate-300">No boulder sends yet</p>
              <p className="text-[11px] text-slate-400">
                Log sends to build your grade pyramid and track base volume.
              </p>
            </div>
          ) : (
            <div className="space-y-2 py-1">
              {rows.map((row) => (
                <div key={row.grade} className="flex items-center gap-2">
                  <span className="w-9 font-mono tabular-nums text-xs font-black text-slate-200 text-right shrink-0">
                    {row.grade}
                  </span>

                  <div className="flex-1 min-w-0 flex items-center">
                    <div
                      className="h-7 rounded-lg flex overflow-hidden shadow-xs transition-all duration-500 motion-reduce:transition-none"
                      style={{ width: `${row.widthPct}%`, minWidth: '40px' }}
                    >
                      {row.flashes > 0 && (
                        <div
                          className="bg-amber-400 h-full flex items-center justify-center text-[10px] font-mono font-black text-slate-950 transition-all motion-reduce:transition-none gap-0.5 tabular-nums px-1"
                          style={{ width: `${row.flashSharePct}%` }}
                          title={`Flashed: ${row.flashes}`}
                        >
                          <span>{row.flashes}</span>
                          <Zap className="w-2.5 h-2.5 fill-current shrink-0" />
                        </div>
                      )}
                      {row.regularSends > 0 && (
                        <div
                          className="bg-emerald-400 h-full flex items-center justify-center text-[10px] font-mono font-black text-slate-950 transition-all motion-reduce:transition-none tabular-nums px-1"
                          style={{ width: `${row.regularSharePct}%` }}
                          title={`Sent: ${row.regularSends}`}
                        >
                          {row.regularSends}
                        </div>
                      )}
                      {row.totalSends === 0 && (
                        <div className="w-full bg-surface-elevated text-slate-400 flex items-center justify-center text-[10px] font-mono tabular-nums px-1">
                          {row.attempted}&nbsp;tries
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="w-[72px] text-right shrink-0 font-mono tabular-nums flex flex-col items-end justify-center">
                    <span className="text-xs text-slate-200 font-bold">
                      {row.totalSends} {row.totalSends === 1 ? 'top' : 'tops'}
                    </span>
                    {row.attempted > 0 && (
                      <span className="text-[10px] text-emerald-400 font-medium">
                        {row.sendRatePct}% send
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2 text-xs text-slate-400 flex-wrap">
            <span>
              Base:{' '}
              <strong className="font-mono tabular-nums text-white">{baseVolume}</strong> climbs
              (V0–V3)
            </span>
            <span className="font-mono tabular-nums text-amber-300 font-bold">
              {pyramidPoints.toLocaleString()} pts
            </span>
          </div>
        </div>

        {/* Graph 2: Attempt Efficiency */}
        <div className="stats-section-deferred lg:col-span-5 ds-card p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-400 shrink-0" />
              <h3 className="text-sm font-bold text-white">Attempt Efficiency</h3>
            </div>
            {efficiencyMetrics.totalSents > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {efficiencyMetrics.totalSents} sends
              </span>
            )}
          </div>

          {efficiencyMetrics.totalSents === 0 ? (
            <div className="py-8 px-4 text-center rounded-xl bg-surface-elevated/40 border border-white/[0.06] space-y-1">
              <p className="text-xs font-semibold text-slate-300">No send efficiency data yet</p>
              <p className="text-[11px] text-slate-400">
                Send climbs to see your flash, quick-send, and project-battle split.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Segmented Distribution Bar */}
              <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-surface-elevated p-0.5 gap-0.5 border border-white/[0.06]">
                {efficiencyMetrics.flashPct > 0 && (
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-500 motion-reduce:transition-none"
                    style={{ width: `${efficiencyMetrics.flashPct}%` }}
                    title={`Flash (1 Try): ${efficiencyMetrics.flashCount} (${efficiencyMetrics.flashPct}%)`}
                  />
                )}
                {efficiencyMetrics.quickSendPct > 0 && (
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all duration-500 motion-reduce:transition-none"
                    style={{ width: `${efficiencyMetrics.quickSendPct}%` }}
                    title={`Quick Send (2-3 Tries): ${efficiencyMetrics.quickSendCount} (${efficiencyMetrics.quickSendPct}%)`}
                  />
                )}
                {efficiencyMetrics.projectSendPct > 0 && (
                  <div
                    className="h-full rounded-full bg-sky-400 transition-all duration-500 motion-reduce:transition-none"
                    style={{ width: `${efficiencyMetrics.projectSendPct}%` }}
                    title={`Project (4+ Tries): ${efficiencyMetrics.projectSendCount} (${efficiencyMetrics.projectSendPct}%)`}
                  />
                )}
              </div>

              {/* 3 Metrics Cards */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-surface-elevated/70 border border-white/[0.06] rounded-lg p-2.5 min-w-0">
                  <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block truncate">
                    Flash
                  </span>
                  <span className="font-mono tabular-nums text-base font-black text-white block mt-0.5">
                    {efficiencyMetrics.flashCount}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-400">
                    {efficiencyMetrics.flashPct}%
                  </span>
                </div>

                <div className="bg-surface-elevated/70 border border-white/[0.06] rounded-lg p-2.5 min-w-0">
                  <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block truncate">
                    2–3 Tries
                  </span>
                  <span className="font-mono tabular-nums text-base font-black text-white block mt-0.5">
                    {efficiencyMetrics.quickSendCount}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-400">
                    {efficiencyMetrics.quickSendPct}%
                  </span>
                </div>

                <div className="bg-surface-elevated/70 border border-white/[0.06] rounded-lg p-2.5 min-w-0">
                  <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider block truncate">
                    4+ Tries
                  </span>
                  <span className="font-mono tabular-nums text-base font-black text-white block mt-0.5">
                    {efficiencyMetrics.projectSendCount}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-400">
                    {efficiencyMetrics.projectSendPct}%
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
);

GradePyramidSection.displayName = 'GradePyramidSection';
