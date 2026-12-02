import React from 'react';
import { MapPin } from 'lucide-react';
import { GymAreaGroup } from './selectors';

interface GymCoverageSectionProps {
  viewMode: 'my' | 'group';
  activeColor: string;
  completionPct: number;
  sentActiveCount: number;
  totalActiveCount: number;
  selectedGymName: string | null;
  gymGroups: readonly GymAreaGroup[];
}

const DONUT_CIRCUMFERENCE = 251.2;

export const GymCoverageSection: React.FC<GymCoverageSectionProps> = React.memo(
  ({
    viewMode,
    activeColor,
    completionPct,
    sentActiveCount,
    totalActiveCount,
    selectedGymName,
    gymGroups
  }) => {
    const remainingCount = Math.max(0, totalActiveCount - sentActiveCount);
    const strokeDashoffset = DONUT_CIRCUMFERENCE - (DONUT_CIRCUMFERENCE * completionPct) / 100;

    return (
      <div className="stats-section-deferred grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Donut Chart: Gym Topped Percentage */}
        <div className="ds-card p-4 sm:p-5 flex flex-col items-center justify-between gap-4 min-w-0">
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {viewMode === 'group' ? 'Crew Gym Coverage' : 'Gym Completion Rate'}
            </span>
          </div>

          <div className="relative flex items-center justify-center">
            <svg
              className="w-36 h-36 -rotate-90 transform"
              viewBox="0 0 100 100"
              role="img"
              aria-label={`${completionPct}% completion, ${sentActiveCount} of ${totalActiveCount} active climbs`}
            >
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="transparent"
                stroke="var(--color-surface-high)"
                strokeWidth="10"
              />
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="transparent"
                stroke={activeColor}
                strokeWidth="10"
                strokeDasharray={DONUT_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out motion-reduce:transition-none"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="font-mono tabular-nums text-2xl font-bold leading-none text-white">
                {completionPct}%
              </span>
              <span className="font-mono tabular-nums text-[11px] font-medium text-slate-400 mt-1">
                {sentActiveCount} / {totalActiveCount}
              </span>
            </div>
          </div>

          <p className="text-center text-xs text-slate-400">
            {totalActiveCount === 0 ? (
              'No active problems on the wall yet'
            ) : viewMode === 'group' ? (
              <>
                <span className="font-mono tabular-nums text-slate-200 font-semibold">
                  {sentActiveCount}
                </span>{' '}
                of{' '}
                <span className="font-mono tabular-nums text-slate-200 font-semibold">
                  {totalActiveCount}
                </span>{' '}
                active climbs topped by the crew (
                <span className="font-mono tabular-nums">{remainingCount}</span> unclimbed)
              </>
            ) : (
              <>
                <span className="font-mono tabular-nums text-slate-200 font-semibold">
                  {remainingCount}
                </span>{' '}
                active climbs left across {selectedGymName || 'all gyms'}
              </>
            )}
          </p>
        </div>

        {/* Breakdown of Active Climbs Remaining Per Area */}
        <div className="md:col-span-2 ds-card p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {viewMode === 'group' ? 'Crew Area Coverage' : 'Area Completion & Remaining Climbs'}
            </span>
            <span className="text-[11px] font-mono tabular-nums font-bold" style={{ color: activeColor }}>
              {selectedGymName
                ? `${selectedGymName} Sectors`
                : `${gymGroups.length} ${gymGroups.length === 1 ? 'Gym' : 'Gyms'} • All Sectors`}
            </span>
          </div>

          {gymGroups.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 bg-surface-elevated/40 rounded-xl border border-white/[0.06] space-y-1">
              <p className="font-semibold text-slate-300">No active wall sectors</p>
              <p className="text-[11px] text-slate-400">
                Add active boulders to a gym sector to track area completion progress.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {gymGroups.map((group, groupIdx) => (
                <div key={group.gym?.id || groupIdx} className="space-y-3">
                  {/* Gym Section Header */}
                  <div className="flex items-center justify-between gap-2 pt-2 first:pt-0 pb-1.5 border-b border-white/[0.08] flex-wrap">
                    <div className="flex items-center gap-1.5 text-amber-300 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="text-xs font-bold uppercase tracking-wider truncate">
                        {group.gymName}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                      <strong className="text-slate-200">{group.items.length}</strong>{' '}
                      {group.items.length === 1 ? 'sector' : 'sectors'} •{' '}
                      <strong className="text-emerald-400">{group.totalSent}</strong>/
                      {group.totalBoulders} ({group.pct}%)
                    </span>
                  </div>

                  {/* Sectors inside this Gym */}
                  <div className="space-y-3 pl-0.5">
                    {group.items.map((item) => (
                      <div key={item.area.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-medium text-slate-200 truncate">
                            {item.area.name}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                            <strong className="text-emerald-400">{item.sent}</strong> / {item.total}{' '}
                            {viewMode === 'group' ? 'topped' : 'sent'} ({item.remaining} left)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-surface-high rounded-full overflow-hidden flex">
                          <div
                            className="h-full rounded-full transition-all duration-500 motion-reduce:transition-none"
                            style={{ width: `${item.pct}%`, backgroundColor: activeColor }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }
);

GymCoverageSection.displayName = 'GymCoverageSection';
