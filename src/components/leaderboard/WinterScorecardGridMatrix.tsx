import React from 'react';
import { Check, Clock, Loader2, Zap } from 'lucide-react';
import { AttemptStatus, Boulder, Profile } from '../../types';
import { WINTER_SERIES_POINTS_CONFIG } from '../../lib/winterSeries';
import { ClimberAvatar } from '../ClimberAvatar';

export type WinterScoreFilter =
  | 'all'
  | 'points_left'
  | 'untried'
  | 'zones'
  | 'topped'
  | 'crew_beat_me';

export type WinterSheetLayout = 'list' | 'grid' | 'matrix';

export interface WinterCrewBoulderScore {
  climber: Profile;
  points: number;
  status: AttemptStatus | 'untried';
}

export interface WinterScorecardItem {
  boulder: Boulder;
  compNum: number;
  myPoints: number;
  myStatus: AttemptStatus | 'untried';
  crewScores: WinterCrewBoulderScore[];
  bestOtherPoints: number;
  crewBeatMe: boolean;
}

/**
 * Tap-to-cycle progression shared by the 5x5 Grid and Crew Matrix:
 * untried -> flashed (3) -> sent (2) -> attempted (1) -> attempted (toggles off / clears)
 */
export function getNextWinterCycleStatus(
  currentStatus: AttemptStatus | 'untried'
): AttemptStatus {
  if (currentStatus === 'untried') return 'flashed';
  if (currentStatus === 'flashed') return 'sent';
  if (currentStatus === 'sent') return 'attempted';
  return 'attempted';
}

const FLASH_PTS = WINTER_SERIES_POINTS_CONFIG.flash;
const TOP_PTS = WINTER_SERIES_POINTS_CONFIG.top;
const ZONE_PTS = WINTER_SERIES_POINTS_CONFIG.zone;

interface WinterScorecardGridProps {
  items: WinterScorecardItem[];
  activeClimberId: string;
  pendingKey: string | null;
  onToggleScore: (boulder: Boulder, targetStatus: AttemptStatus, forUserId?: string) => void;
}

export const WinterScorecardGrid: React.FC<WinterScorecardGridProps> = React.memo(
  ({ items, activeClimberId, pendingKey, onToggleScore }) => {
    return (
      <div className="space-y-3 pt-1">
        <div className="text-xs text-slate-400 font-mono tabular-nums">
          Tap to cycle: <strong className="text-amber-300">Flash ({FLASH_PTS})</strong> →{' '}
          <strong className="text-emerald-300">Top ({TOP_PTS})</strong> →{' '}
          <strong className="text-sky-300">Zone ({ZONE_PTS})</strong> → Clear
        </div>

        {items.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            No boulders match this filter.
          </div>
        ) : (
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {items.map((item) => {
              const { boulder, compNum, myStatus, myPoints } = item;
              const isItemPending = pendingKey === `${boulder.id}:${activeClimberId}`;

              return (
                <button
                  key={boulder.id}
                  type="button"
                  disabled={isItemPending}
                  onClick={() => onToggleScore(boulder, getNextWinterCycleStatus(myStatus))}
                  className={`min-h-[56px] p-2 rounded-lg border font-mono tabular-nums flex flex-col items-center justify-center gap-1 transition-colors motion-reduce:transition-none active-press disabled:opacity-60 ${
                    myPoints === FLASH_PTS
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-sm animate-pop'
                      : myPoints === TOP_PTS
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-sm animate-pop'
                      : myPoints === ZONE_PTS
                      ? 'bg-sky-500/20 border-sky-400 text-sky-300 shadow-sm animate-pop'
                      : 'bg-carbon border-white/[0.08] text-slate-300 hover:border-white/[0.16]'
                  }`}
                >
                  <span className="text-xs font-black text-white">#{compNum}</span>
                  <span className="text-[11px] font-bold inline-flex items-center gap-0.5">
                    {isItemPending ? (
                      <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none" />
                    ) : myPoints === FLASH_PTS ? (
                      <>
                        <Zap className="w-3 h-3 fill-current" />
                        <span>{FLASH_PTS}pt</span>
                      </>
                    ) : myPoints === TOP_PTS ? (
                      <>
                        <Check className="w-3 h-3 stroke-[2.5]" />
                        <span>{TOP_PTS}pt</span>
                      </>
                    ) : myPoints === ZONE_PTS ? (
                      <>
                        <Clock className="w-3 h-3 stroke-[2.5]" />
                        <span>{ZONE_PTS}pt</span>
                      </>
                    ) : (
                      <span>0pt</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }
);
WinterScorecardGrid.displayName = 'WinterScorecardGrid';

interface WinterScorecardMatrixProps {
  items: WinterScorecardItem[];
  climbers: Profile[];
  pendingKey: string | null;
  onToggleScore: (boulder: Boulder, targetStatus: AttemptStatus, forUserId?: string) => void;
  onSelectBoulder?: (boulder: Boulder) => void;
}

export const WinterScorecardMatrix: React.FC<WinterScorecardMatrixProps> = React.memo(
  ({ items, climbers, pendingKey, onToggleScore, onSelectBoulder }) => {
    return (
      <div className="space-y-2 pt-1">
        <div className="text-xs text-slate-400 font-mono tabular-nums">
          Tap cell to cycle: <strong className="text-amber-300">Flash ({FLASH_PTS})</strong> →{' '}
          <strong className="text-emerald-300">Top ({TOP_PTS})</strong> →{' '}
          <strong className="text-sky-300">Zone ({ZONE_PTS})</strong> → Clear
        </div>

        {items.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            No boulders match this filter.
          </div>
        ) : (
          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-slate-300">
                  <th className="py-2 px-2 sticky left-0 bg-surface z-10">Boulder</th>
                  {climbers.map((c) => (
                    <th key={c.id} className="py-2 px-1.5 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <ClimberAvatar profile={c} size="xs" />
                        <span className="font-bold text-white text-[11px] truncate max-w-[64px]">
                          {c.display_name}
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {items.map((item) => (
                  <tr key={item.boulder.id} className="hover:bg-carbon/40">
                    <td className="py-1 px-2 font-mono tabular-nums font-black text-white sticky left-0 bg-surface z-10">
                      <button
                        type="button"
                        onClick={() => onSelectBoulder?.(item.boulder)}
                        className="min-h-[44px] min-w-[36px] inline-flex items-center hover:text-amber-400 transition-colors motion-reduce:transition-none"
                      >
                        #{item.compNum}
                      </button>
                    </td>
                    {item.crewScores.map((cs) => {
                      const isCellPending = pendingKey === `${item.boulder.id}:${cs.climber.id}`;

                      return (
                        <td key={cs.climber.id} className="py-1 px-1 text-center">
                          <button
                            type="button"
                            disabled={isCellPending}
                            onClick={() =>
                              onToggleScore(
                                item.boulder,
                                getNextWinterCycleStatus(cs.status),
                                cs.climber.id
                              )
                            }
                            className="w-full min-h-[44px] min-w-[44px] py-1 rounded-lg hover:bg-surface-elevated transition-colors motion-reduce:transition-none active-press disabled:opacity-60 flex items-center justify-center"
                            title={`Cycle score for ${cs.climber.display_name} on #${item.compNum}`}
                          >
                            {isCellPending ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none text-amber-400" />
                            ) : cs.points === FLASH_PTS ? (
                              <span className="inline-flex items-center justify-center gap-0.5 px-2 py-1 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono tabular-nums font-black text-[11px]">
                                <Zap className="w-2.5 h-2.5 fill-current" />
                                <span>{FLASH_PTS}</span>
                              </span>
                            ) : cs.points === TOP_PTS ? (
                              <span className="inline-flex items-center justify-center gap-0.5 px-2 py-1 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono tabular-nums font-black text-[11px]">
                                <Check className="w-2.5 h-2.5 stroke-[2.5]" />
                                <span>{TOP_PTS}</span>
                              </span>
                            ) : cs.points === ZONE_PTS ? (
                              <span className="inline-flex items-center justify-center gap-0.5 px-2 py-1 rounded-md bg-sky-500/20 text-sky-300 border border-sky-500/40 font-mono tabular-nums font-black text-[11px]">
                                <Clock className="w-2.5 h-2.5 stroke-[2.5]" />
                                <span>{ZONE_PTS}</span>
                              </span>
                            ) : (
                              <span className="text-slate-400 font-mono hover:text-white">–</span>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }
);
WinterScorecardMatrix.displayName = 'WinterScorecardMatrix';
