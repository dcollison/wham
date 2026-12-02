import React from 'react';
import { Target, Users } from 'lucide-react';
import { CompWallStanding } from '../../types';
import {
  WINTER_SERIES_POINTS_CONFIG,
  WinterSeriesRoundWithStatus
} from '../../lib/winterSeries';
import { ClimberAvatar } from '../ClimberAvatar';
import { RankBadge } from './StandingRow';
import { WinterScoreFilter } from './WinterScorecardGridMatrix';

export interface WinterRoundStandingsProps {
  currentRound: WinterSeriesRoundWithStatus;
  roundStandings: CompWallStanding[];
  activeClimberId?: string;
  activeClimberStanding: CompWallStanding | null;
  untriedNumbers: number[];
  zoneNumbers: number[];
  onSelectClimber: (climberId: string) => void;
  onSelectFilter: (filter: WinterScoreFilter) => void;
}

const FLASH_PTS = WINTER_SERIES_POINTS_CONFIG.flash;
const ZONE_UPGRADE_PTS = WINTER_SERIES_POINTS_CONFIG.top - WINTER_SERIES_POINTS_CONFIG.zone;

export const WinterRoundStandings: React.FC<WinterRoundStandingsProps> = React.memo(
  ({
    currentRound,
    roundStandings,
    activeClimberId,
    activeClimberStanding,
    untriedNumbers,
    zoneNumbers,
    onSelectClimber,
    onSelectFilter
  }) => {
    const maxBoulders = currentRound.boulderCount;
    const maxRoundPoints = maxBoulders * FLASH_PTS;
    const leaderPoints = roundStandings[0]?.totalPoints || 0;

    return (
      <>
        {/* Crew Comparison & Round Standings */}
        <div className="ds-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400 shrink-0" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-white font-mono tabular-nums">
                Round {currentRound.roundNumber} Standings
              </h3>
            </div>
            <span className="text-xs text-slate-400">Tap a climber to switch sheet</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {roundStandings.map((standing, idx) => {
              const isSelectedClimber = standing.climber.id === activeClimberId;
              const pointsBehind = leaderPoints - standing.totalPoints;
              const topsOnlyCount = standing.topsCount - standing.flashesCount;
              const flashPct = maxBoulders > 0 ? (standing.flashesCount / maxBoulders) * 100 : 0;
              const topPct = maxBoulders > 0 ? (topsOnlyCount / maxBoulders) * 100 : 0;
              const zonePct = maxBoulders > 0 ? (standing.zonesCount / maxBoulders) * 100 : 0;

              return (
                <button
                  key={standing.climber.id}
                  type="button"
                  onClick={() => onSelectClimber(standing.climber.id)}
                  aria-pressed={isSelectedClimber}
                  className={`text-left p-3 rounded-xl border transition-colors motion-reduce:transition-none relative overflow-hidden active-press ${
                    isSelectedClimber
                      ? 'bg-surface-elevated border-amber-500/60 shadow-md'
                      : 'bg-carbon border-white/[0.08] hover:border-white/[0.16]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <RankBadge
                        rank={standing.rank}
                        hasPoints={standing.totalPoints > 0}
                        shape="rounded"
                        size="sm"
                      />
                      <ClimberAvatar profile={standing.climber} size="sm" />
                      <div className="min-w-0">
                        <span className="text-sm font-bold text-white truncate block">
                          {standing.climber.display_name}
                        </span>
                        <div className="text-[11px] font-mono tabular-nums text-slate-400 flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="text-amber-300 font-bold">
                            {standing.flashesCount}F
                          </span>
                          <span>·</span>
                          <span className="text-emerald-300 font-bold">{topsOnlyCount}T</span>
                          <span>·</span>
                          <span className="text-sky-300 font-bold">{standing.zonesCount}Z</span>
                          <span>·</span>
                          <span className="text-slate-400">{standing.unattemptedCount} left</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="text-base font-black text-amber-400 leading-none">
                        {standing.totalPoints}
                        <span className="text-[11px] font-normal text-slate-400">
                          /{maxRoundPoints}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {idx === 0 && standing.totalPoints > 0 ? (
                          <span className="text-emerald-400 font-bold font-sans">Leader</span>
                        ) : pointsBehind > 0 ? (
                          <span>
                            -{pointsBehind} pt{pointsBehind === 1 ? '' : 's'}
                          </span>
                        ) : (
                          <span className="font-sans">Tied</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Stacked progress bar */}
                  <div className="w-full h-1.5 bg-surface-elevated rounded-full overflow-hidden flex mt-2.5">
                    {flashPct > 0 && (
                      <div
                        style={{ width: `${flashPct}%` }}
                        className="bg-amber-400 h-full transition-all duration-300 motion-reduce:transition-none"
                        title={`${standing.flashesCount} Flashes`}
                      />
                    )}
                    {topPct > 0 && (
                      <div
                        style={{ width: `${topPct}%` }}
                        className="bg-emerald-400 h-full transition-all duration-300 motion-reduce:transition-none"
                        title={`${topsOnlyCount} Tops`}
                      />
                    )}
                    {zonePct > 0 && (
                      <div
                        style={{ width: `${zonePct}%` }}
                        className="bg-sky-400 h-full transition-all duration-300 motion-reduce:transition-none"
                        title={`${standing.zonesCount} Zones`}
                      />
                    )}
                  </div>

                  {/* Available points & ceiling */}
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 font-mono tabular-nums">
                    <span>
                      Avail:{' '}
                      <strong className="text-emerald-300">+{standing.pointsUpForGrabs} pts</strong>
                    </span>
                    <span>
                      Max:{' '}
                      <strong className="text-slate-200">
                        {standing.maxPossiblePoints}/{maxRoundPoints}
                      </strong>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Remaining Points Tactical Card for Active Climber */}
        {activeClimberStanding && (
          <div className="ds-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-400 shrink-0" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-white truncate">
                {activeClimberStanding.climber.display_name}&apos;s Remaining Points
              </h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-carbon border border-white/[0.08] rounded-xl p-3">
                <div className="text-[11px] font-semibold text-slate-400">Available</div>
                <div className="text-lg font-black font-mono tabular-nums text-emerald-400 mt-1">
                  +{activeClimberStanding.pointsUpForGrabs}{' '}
                  <span className="text-xs font-sans font-normal text-slate-400">pts</span>
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                  {activeClimberStanding.unattemptedCount}×{FLASH_PTS} +{' '}
                  {activeClimberStanding.zonesCount}×{ZONE_UPGRADE_PTS}
                </div>
              </div>

              <div className="bg-carbon border border-white/[0.08] rounded-xl p-3">
                <div className="text-[11px] font-semibold text-slate-400">Max Ceiling</div>
                <div className="text-lg font-black font-mono tabular-nums text-white mt-1">
                  {activeClimberStanding.maxPossiblePoints}{' '}
                  <span className="text-xs font-normal text-slate-400">/ {maxRoundPoints}</span>
                </div>
              </div>

              <div className="bg-carbon border border-white/[0.08] rounded-xl p-3">
                <div className="text-[11px] font-semibold text-slate-400">Untried</div>
                <div className="text-lg font-black font-mono tabular-nums text-amber-300 mt-1">
                  {activeClimberStanding.unattemptedCount}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                  +{activeClimberStanding.unattemptedCount * FLASH_PTS} pts max
                </div>
              </div>

              <div className="bg-carbon border border-white/[0.08] rounded-xl p-3">
                <div className="text-[11px] font-semibold text-slate-400">Zone Upgrades</div>
                <div className="text-lg font-black font-mono tabular-nums text-sky-300 mt-1">
                  {activeClimberStanding.zonesCount}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                  +{activeClimberStanding.zonesCount * ZONE_UPGRADE_PTS} pts on top
                </div>
              </div>
            </div>

            {(untriedNumbers.length > 0 || zoneNumbers.length > 0) && (
              <div className="bg-carbon border border-white/[0.07] rounded-xl p-3 space-y-2.5">
                {untriedNumbers.length > 0 && (
                  <div className="flex items-start gap-2 text-xs">
                    <span className="font-semibold text-slate-300 shrink-0 mt-1 font-mono tabular-nums">
                      Untried ({untriedNumbers.length}):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {untriedNumbers.map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => onSelectFilter('untried')}
                          className="min-h-[32px] px-2 py-1 rounded-md bg-surface-elevated hover:bg-surface-high text-slate-200 font-mono tabular-nums text-[11px] font-bold border border-white/[0.08] active-press"
                        >
                          #{num}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {zoneNumbers.length > 0 && (
                  <div className="flex items-start gap-2 text-xs">
                    <span className="font-semibold text-sky-300 shrink-0 mt-1 font-mono tabular-nums">
                      Zone (+{ZONE_UPGRADE_PTS} pt):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {zoneNumbers.map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => onSelectFilter('zones')}
                          className="min-h-[32px] px-2 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 font-mono tabular-nums text-[11px] font-bold border border-sky-500/30 active-press"
                        >
                          #{num}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </>
    );
  }
);
WinterRoundStandings.displayName = 'WinterRoundStandings';
