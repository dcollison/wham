import React from 'react';
import { Award, Check, Milestone } from 'lucide-react';
import { GroupDemarcationRow, IndividualDemarcationRow } from './selectors';

interface EloDemarcationsTableProps {
  mode: 'my' | 'group';
  groupRows?: readonly GroupDemarcationRow[];
  individualRows?: readonly IndividualDemarcationRow[];
  currentElo?: number;
  peakElo?: number | null;
  onSelectClimber?: (climberId: string) => void;
}

export const EloDemarcationsTable: React.FC<EloDemarcationsTableProps> = React.memo(
  ({ mode, groupRows = [], individualRows = [], currentElo = 0, peakElo = null, onSelectClimber }) => {
    return (
      <div className="p-3.5 sm:p-4 rounded-xl bg-surface-elevated border border-amber-500/25 space-y-3 animate-in fade-in duration-200">
        <div>
          <div className="flex items-center gap-2">
            <Milestone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              {mode === 'group' ? 'Crew Levels' : 'Level Demarcations'}
            </h4>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
            100-pt steps (Solid V4 = 1,450 – 1,550 pts)
          </p>
        </div>

        <div className="space-y-1.5 pt-1">
          {mode === 'group'
            ? groupRows.map((row) => {
                const { demarcation, climbersInTier, hasClimbers, allCrewCleared, isAboveCrew, closestClimber, ptsNeeded } = row;
                const needsDepthOnly = Boolean(
                  closestClimber &&
                    closestClimber.nextLevel?.id === demarcation.id &&
                    closestClimber.depthNeededForNextLevel &&
                    closestClimber.pointsToNextLevel <= 1
                );

                return (
                  <div
                    key={demarcation.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between p-2.5 rounded-lg border transition-colors gap-2 ${
                      hasClimbers
                        ? 'bg-amber-950/20 border-amber-500/40'
                        : allCrewCleared
                        ? 'bg-carbon/60 border-white/[0.05]'
                        : 'bg-carbon border-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-11 h-7 rounded-md font-mono tabular-nums font-bold text-xs flex items-center justify-center shrink-0 border ${
                          hasClimbers
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                            : 'bg-surface-high text-slate-200 border-white/[0.08]'
                        }`}
                      >
                        {demarcation.shortGrade}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-xs font-bold ${hasClimbers ? 'text-amber-200' : 'text-white'}`}>
                            {demarcation.title}
                          </span>
                          <span className="text-[11px] text-slate-400">{demarcation.tagline}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {demarcation.subGradeDescription}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-1.5 sm:pt-0 border-t sm:border-t-0 border-white/[0.04] flex-wrap">
                      <div className="font-mono tabular-nums text-xs font-bold text-slate-200">
                        {demarcation.minElo.toLocaleString()} –{' '}
                        {demarcation.maxElo === Infinity ? '∞' : demarcation.maxElo.toLocaleString()}{' '}
                        <span className="text-[10px] font-sans text-slate-400 font-normal">pts</span>
                      </div>

                      {hasClimbers ? (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {climbersInTier.map((chip) => (
                            <button
                              key={chip.userId}
                              type="button"
                              onClick={() => onSelectClimber?.(chip.userId)}
                              className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-transform active-press"
                              style={{
                                backgroundColor: `${chip.colorHex}20`,
                                borderColor: `${chip.colorHex}50`,
                                color: chip.colorHex
                              }}
                              title={`View ${chip.displayName}'s detailed scorecard`}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: chip.colorHex }}
                              />
                              <span className="max-w-[96px] truncate">{chip.displayName}</span>
                              <span className="font-mono tabular-nums text-slate-200">
                                ({chip.elo.toLocaleString()})
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : allCrewCleared ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                          <Check className="w-3 h-3 stroke-[2.5]" />
                          All cleared
                        </span>
                      ) : isAboveCrew && closestClimber ? (
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-amber-300">
                          {needsDepthOnly && closestClimber.depthNeededForNextLevel
                            ? `${closestClimber.depthNeededForNextLevel} ${
                                closestClimber.depthNeededForNextLevel === 1 ? 'send' : 'sends'
                              } to unlock`
                            : `+${ptsNeeded.toLocaleString()} pts to unlock`}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Unoccupied</span>
                      )}
                    </div>
                  </div>
                );
              })
            : individualRows.map((row) => {
                const { demarcation, isCurrent, isPeakTier, isAchieved, ptsNeeded, needsDepthOnly, depthNeeded } = row;

                return (
                  <div
                    key={demarcation.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between p-2.5 rounded-lg border transition-colors gap-2 ${
                      isCurrent
                        ? 'bg-amber-950/25 border-amber-500/50'
                        : isPeakTier
                        ? 'bg-sky-950/20 border-sky-500/35'
                        : isAchieved
                        ? 'bg-carbon/60 border-white/[0.05]'
                        : 'bg-carbon border-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-11 h-7 rounded-md font-mono tabular-nums font-bold text-xs flex items-center justify-center shrink-0 border ${
                          isCurrent
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                            : isPeakTier
                            ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                            : 'bg-surface-high text-slate-200 border-white/[0.08]'
                        }`}
                      >
                        {demarcation.shortGrade}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-xs font-bold ${isCurrent ? 'text-amber-200' : 'text-white'}`}>
                            {demarcation.title}
                          </span>
                          <span className="text-[11px] text-slate-400">{demarcation.tagline}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {demarcation.subGradeDescription}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-1.5 sm:pt-0 border-t sm:border-t-0 border-white/[0.04] flex-wrap">
                      <div className="font-mono tabular-nums text-xs font-bold text-slate-200">
                        {demarcation.minElo.toLocaleString()} –{' '}
                        {demarcation.maxElo === Infinity ? '∞' : demarcation.maxElo.toLocaleString()}{' '}
                        <span className="text-[10px] font-sans text-slate-400 font-normal">pts</span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {isPeakTier && !isCurrent && peakElo !== null && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30 font-mono tabular-nums">
                            <Award className="w-3 h-3 shrink-0" />
                            Peak ({peakElo.toLocaleString()})
                          </span>
                        )}

                        {isCurrent ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono tabular-nums">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                            Current ({currentElo.toLocaleString()} pts)
                          </span>
                        ) : isAchieved ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                            <Check className="w-3 h-3 stroke-[2.5]" />
                            Achieved
                          </span>
                        ) : needsDepthOnly ? (
                          <span className="font-mono tabular-nums text-[11px] font-semibold text-amber-300">
                            {depthNeeded} {depthNeeded === 1 ? 'send' : 'sends'} needed
                          </span>
                        ) : (
                          <span className="font-mono tabular-nums text-[11px] font-semibold text-amber-300">
                            +{ptsNeeded.toLocaleString()} pts needed
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
        </div>
      </div>
    );
  }
);

EloDemarcationsTable.displayName = 'EloDemarcationsTable';
