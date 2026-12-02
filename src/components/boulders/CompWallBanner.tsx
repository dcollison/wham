import React, { useState, useMemo } from 'react';
import { GymArea, Boulder, Attempt, Profile } from '../../types';
import { useAuthState } from '../../context/AuthContext';
import { ClimberAvatar } from '../ClimberAvatar';
import { HoldSwatch } from './HoldSwatch';
import { computeCompWallStandings, computeCompWallScorecard } from '../../lib/compWallScoring';
import {
  isWinterSeriesAreaId,
  computeWinterRoundStandings,
  computeWinterRoundScorecard
} from '../../lib/winterSeries';
import { Trophy, ChevronDown, ChevronUp, Zap, Check, Clock, Award } from 'lucide-react';

export interface CompWallBannerProps {
  area: GymArea;
  compBoulders: Boulder[];
  attempts: Attempt[];
  climbers: Profile[];
  currentUserId?: string;
  onQuickLog: (boulder: Boulder, targetUserId?: string) => void;
  onOpenDetails: (boulder: Boulder) => void;
}

const CompWallBannerComponent: React.FC<CompWallBannerProps> = ({
  area,
  compBoulders,
  attempts,
  climbers,
  currentUserId,
  onQuickLog,
  onOpenDetails
}) => {
  const [isMatrixOpen, setIsMatrixOpen] = useState<boolean>(false);
  const { climbersById } = useAuthState();
  const isWinterArea = isWinterSeriesAreaId(area.id);

  const activeCompBoulders = useMemo(() => {
    return compBoulders
      .filter((b) => !b.is_archived)
      .sort((a, b) => {
        const numA = a.comp_number ?? Math.round(a.position_order);
        const numB = b.comp_number ?? Math.round(b.position_order);
        return numA - numB;
      });
  }, [compBoulders]);

  const standings = useMemo(() => {
    return isWinterArea
      ? computeWinterRoundStandings(activeCompBoulders, attempts, climbers, false)
      : computeCompWallStandings(activeCompBoulders, attempts, climbers, false);
  }, [activeCompBoulders, attempts, climbers, isWinterArea]);

  // Only compute full problem scorecard matrix when expanded
  const scorecard = useMemo(() => {
    if (!isMatrixOpen) return [];
    return isWinterArea
      ? computeWinterRoundScorecard(activeCompBoulders, attempts, false)
      : computeCompWallScorecard(activeCompBoulders, attempts, false);
  }, [isMatrixOpen, activeCompBoulders, attempts, isWinterArea]);

  const activeUser = currentUserId
    ? climbersById.get(currentUserId) ?? climbers.find((c) => c.id === currentUserId)
    : undefined;
  const activeColor = activeUser?.accent_color || '#F59E0B';

  if (activeCompBoulders.length === 0) {
    return null;
  }

  const leader = standings[0];
  const hasAnySends = leader && leader.totalPoints > 0;

  return (
    <div
      style={{
        borderColor: `${activeColor}45`
      }}
      className="bg-surface border rounded-3xl overflow-hidden transition-colors shadow-md"
    >
      {/* Top Banner Header */}
      <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            style={{ backgroundColor: activeColor }}
            className="w-9 h-9 rounded-lg text-black flex items-center justify-center font-black shrink-0 shadow-sm"
          >
            <Trophy className="w-5 h-5 text-slate-950 stroke-[2.5]" aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <span className="text-sm font-extrabold text-white tracking-tight block truncate">
              {area.name} Comp
            </span>

            <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2 truncate">
              <span className="font-mono tabular-nums shrink-0">
                {activeCompBoulders.length} problems
              </span>
              {hasAnySends && leader && (
                <>
                  <span className="text-slate-400 shrink-0">•</span>
                  <span className="truncate text-slate-300">
                    <strong className="text-amber-300">{leader.climber.display_name}</strong>{' '}
                    leading (<span className="font-mono tabular-nums">{leader.totalPoints}</span>{' '}
                    pts)
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Scorecard Matrix Toggle Button */}
        <button
          type="button"
          onClick={() => setIsMatrixOpen((prev) => !prev)}
          aria-expanded={isMatrixOpen}
          className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-elevated hover:bg-surface-high text-slate-200 border border-white/[0.1] text-xs font-semibold active-press transition-colors shrink-0 shadow-xs"
        >
          <span>Matrix</span>
          {isMatrixOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Podium Grid */}
      <div className="px-3 pb-3 sm:px-4 sm:pb-4 border-t border-white/[0.06] pt-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {standings.map((standing) => {
            const isMe = standing.climber.id === currentUserId;

            return (
              <div
                key={standing.climber.id}
                className={`p-2.5 rounded-lg border flex flex-col gap-1.5 transition-colors ${
                  isMe
                    ? 'bg-surface-elevated border-amber-500/40 shadow-xs'
                    : 'bg-carbon/70 border-white/[0.07]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-mono tabular-nums text-slate-300 shrink-0 select-none">
                      #{standing.rank}
                    </span>
                    <ClimberAvatar profile={standing.climber} size="xs" />
                    <span className="text-xs font-bold text-slate-100 truncate">
                      {standing.climber.display_name}
                    </span>
                  </div>
                </div>

                <div className="flex items-baseline justify-between gap-1 pt-0.5">
                  <span className="font-mono text-base font-black text-amber-300 tabular-nums shrink-0">
                    {standing.totalPoints}{' '}
                    <span className="text-[10px] font-sans font-normal text-slate-400">pts</span>
                  </span>
                  {isWinterArea ? (
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums truncate">
                      {standing.flashesCount}F • {standing.topsCount - standing.flashesCount}T •{' '}
                      {standing.zonesCount}Z
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums truncate">
                      {standing.topsCount}T • {standing.flashesCount}F
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expandable Scorecard Matrix Grid */}
      {isMatrixOpen && (
        <div className="border-t border-white/[0.08] bg-carbon/80 p-3 sm:p-4 flex flex-col gap-3 animate-fadeIn motion-reduce:animate-none">
          <div className="flex items-center justify-between gap-2">
            <span className="ds-label flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <span>Problem Scorecard</span>
            </span>
            <span className="text-xs text-slate-400">Tap cell to log</span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-white/[0.08]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface border-b border-white/[0.08] text-slate-300 text-xs">
                  <th className="py-2.5 px-3 font-mono font-semibold text-slate-200">#</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-200">Hold</th>
                  {climbers.map((climber) => (
                    <th key={climber.id} className="py-2.5 px-2 text-center font-semibold">
                      <div className="flex items-center justify-center gap-1">
                        <ClimberAvatar profile={climber} size="xs" />
                        <span className="truncate max-w-[65px] hidden sm:inline">
                          {climber.display_name}
                        </span>
                      </div>
                    </th>
                  ))}
                  <th className="py-2.5 px-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {scorecard.map((item) => (
                  <tr
                    key={item.boulder.id}
                    className="hover:bg-surface/60 transition-colors"
                  >
                    {/* Comp Number */}
                    <td className="py-2 px-3 font-mono tabular-nums font-bold text-amber-400 whitespace-nowrap">
                      #{item.compNumber}
                    </td>

                    {/* Hold Colour */}
                    <td className="py-2 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <HoldSwatch color={item.boulder.hold_colour} size="sm" />
                        <span className="text-slate-200 text-xs font-medium">
                          {item.boulder.hold_colour}
                        </span>
                      </div>
                    </td>

                    {/* Climber Attempts */}
                    {climbers.map((climber) => {
                      const att = item.userAttempts[climber.id];
                      const isFlash = att?.status === 'flashed';
                      const isSent = att?.status === 'sent';
                      const isAttempted = att?.status === 'attempted';

                      return (
                        <td key={climber.id} className="p-0.5 text-center">
                          <button
                            type="button"
                            onClick={() => onQuickLog(item.boulder, climber.id)}
                            className="w-full min-w-[44px] min-h-[44px] px-1.5 rounded-lg flex items-center justify-center hover:bg-surface-elevated transition-colors active-press"
                            title={`Log attempt on #${item.compNumber} for ${climber.display_name}`}
                            aria-label={`Log attempt on #${item.compNumber} for ${climber.display_name}`}
                          >
                            {isFlash ? (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md font-mono tabular-nums font-bold text-[11px] bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                <Zap className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                                <span>{isWinterArea ? '3' : '10'}</span>
                              </span>
                            ) : isSent ? (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md font-mono tabular-nums font-bold text-[11px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                <Check className="w-2.5 h-2.5 stroke-[2.5]" aria-hidden="true" />
                                <span>{isWinterArea ? '2' : att.points}</span>
                              </span>
                            ) : isAttempted ? (
                              isWinterArea ? (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-mono tabular-nums font-bold text-[10px] bg-sky-500/15 text-sky-300 border border-sky-500/30">
                                  <span>Z·1</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-mono tabular-nums text-[10px] bg-sky-500/15 text-sky-300 border border-sky-500/30">
                                  <Clock className="w-2.5 h-2.5 stroke-[2.5]" aria-hidden="true" />
                                  <span>{att.attemptCount}t</span>
                                </span>
                              )
                            ) : (
                              <span className="text-slate-400 font-mono text-[11px]">–</span>
                            )}
                          </button>
                        </td>
                      );
                    })}

                    {/* View Details */}
                    <td className="py-1 px-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenDetails(item.boulder)}
                        className="min-h-[44px] min-w-[44px] text-xs font-semibold text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-surface-high transition-colors active-press"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export const CompWallBanner = React.memo(CompWallBannerComponent);
