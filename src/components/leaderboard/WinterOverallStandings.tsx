import React, { useMemo } from 'react';
import { Trophy } from 'lucide-react';
import { Attempt, Boulder, Profile } from '../../types';
import {
  WINTER_SERIES_POINTS_CONFIG,
  WINTER_SERIES_ROUNDS,
  computeWinterSeriesOverallStandings
} from '../../lib/winterSeries';
import { LeaderboardPodium, PodiumEntry } from './LeaderboardPodium';
import { StandingRow } from './StandingRow';

export interface WinterOverallStandingsProps {
  boulders: Boulder[];
  attempts: Attempt[];
  climbers: Profile[];
  currentUserId?: string;
  onSelectRound: (roundNumber: number) => void;
}

const TOTAL_SERIES_MAX_POINTS =
  WINTER_SERIES_ROUNDS.reduce((sum, round) => sum + round.boulderCount, 0) *
  WINTER_SERIES_POINTS_CONFIG.flash;

export const WinterOverallStandings: React.FC<WinterOverallStandingsProps> = React.memo(
  ({ boulders, attempts, climbers, currentUserId, onSelectRound }) => {
    const overallStandings = useMemo(
      () => computeWinterSeriesOverallStandings(boulders, attempts, climbers),
      [boulders, attempts, climbers]
    );

    const hasAnyPoints = useMemo(
      () => overallStandings.some((entry) => entry.totalPoints > 0),
      [overallStandings]
    );

    const podiumEntries = useMemo<PodiumEntry[]>(() => {
      if (!hasAnyPoints) return [];
      return overallStandings.slice(0, 3).map((entry, idx) => {
        const topsOnly = entry.topsCount - entry.flashesCount;
        return {
          climber: entry.climber,
          rank: entry.rank,
          points: entry.totalPoints,
          pointsUnit: `/ ${TOTAL_SERIES_MAX_POINTS} pts`,
          metrics:
            idx === 0
              ? [
                  { label: 'Flashes', value: entry.flashesCount, valueClassName: 'text-amber-300' },
                  { label: 'Tops', value: topsOnly, valueClassName: 'text-emerald-300' },
                  { label: 'Zones', value: entry.zonesCount, valueClassName: 'text-sky-300' }
                ]
              : [
                  { label: 'Flashes', value: entry.flashesCount, valueClassName: 'text-amber-300' },
                  { label: 'Tops', value: topsOnly, valueClassName: 'text-emerald-300' }
                ]
        };
      });
    }, [overallStandings, hasAnyPoints]);

    const leaderPts = overallStandings[0]?.totalPoints || 0;

    return (
      <div className="space-y-4">
        {podiumEntries.length > 0 && <LeaderboardPodium entries={podiumEntries} />}

        <div className="ds-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2 font-mono tabular-nums">
              <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Overall Standings (Max {TOTAL_SERIES_MAX_POINTS} pts)</span>
            </h3>
          </div>

          <div className="space-y-3">
            {overallStandings.map((entry, idx) => {
              const diff = leaderPts - entry.totalPoints;
              const topsOnly = entry.topsCount - entry.flashesCount;
              const isMe = entry.climber.id === currentUserId;

              return (
                <StandingRow
                  key={entry.climber.id}
                  rank={entry.rank}
                  climber={entry.climber}
                  hasPoints={entry.totalPoints > 0}
                  rankShape="rounded"
                  avatarSize="sm"
                  isCurrentUser={isMe}
                  isLeaderHighlight={idx === 0 && entry.totalPoints > 0}
                  points={entry.totalPoints}
                  pointsSuffix="pts"
                  pointsColorClass="text-amber-400"
                  pointsSublabel={
                    idx > 0 && diff > 0
                      ? `-${diff} pt${diff === 1 ? '' : 's'} behind #1`
                      : entry.pointsUpForGrabs > 0
                      ? `+${entry.pointsUpForGrabs} avail`
                      : undefined
                  }
                  subtitle={
                    <span className="inline-flex items-center gap-1.5 flex-wrap">
                      <span className="text-amber-300">{entry.flashesCount}F</span>
                      <span>•</span>
                      <span className="text-emerald-300">{topsOnly}T</span>
                      <span>•</span>
                      <span className="text-sky-300">{entry.zonesCount}Z</span>
                    </span>
                  }
                >
                  {/* Per-round breakdown: 2 cols on 360px mobile, 4 cols on sm+ */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-3 pb-3 sm:px-3.5 sm:pb-3.5">
                    {WINTER_SERIES_ROUNDS.map((rMeta) => {
                      const rs = entry.roundScores[rMeta.roundNumber];
                      const roundMaxPts = rMeta.boulderCount * WINTER_SERIES_POINTS_CONFIG.flash;
                      return (
                        <button
                          key={rMeta.roundNumber}
                          type="button"
                          onClick={() => onSelectRound(rMeta.roundNumber)}
                          className="min-h-[44px] bg-surface hover:bg-surface-elevated border border-white/[0.08] rounded-lg px-2.5 py-2 text-left transition-colors motion-reduce:transition-none active-press"
                        >
                          <div className="text-[10px] text-slate-400 font-mono tabular-nums truncate">
                            R{rMeta.roundNumber} ({rMeta.gymName})
                          </div>
                          <div className="text-xs font-black font-mono tabular-nums text-white mt-0.5">
                            {rs?.points || 0}{' '}
                            <span className="text-[10px] font-normal text-slate-400">
                              / {roundMaxPts}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </StandingRow>
              );
            })}
          </div>
        </div>
      </div>
    );
  }
);
WinterOverallStandings.displayName = 'WinterOverallStandings';
