import React from 'react';
import { Award, ChevronDown, ChevronUp, Crown, Milestone, TrendingUp } from 'lucide-react';
import { Profile, getClimberColor } from '../../types';
import { ClimberRating } from '../../lib/ratingEngine';
import { ClimberAvatar } from '../ClimberAvatar';
import { EloFormBadge } from './EloPeakCard';
import { formatPeakDate } from './selectors';

interface EloCrewLeaderboardProps {
  crewRatings: readonly ClimberRating[];
  climbersById: ReadonlyMap<string, Profile>;
  showDemarcations: boolean;
  onToggleDemarcations: () => void;
  onSelectClimber: (climberId: string) => void;
  demarcationsSlot?: React.ReactNode;
}

export const EloCrewLeaderboard: React.FC<EloCrewLeaderboardProps> = React.memo(
  ({
    crewRatings,
    climbersById,
    showDemarcations,
    onToggleDemarcations,
    onSelectClimber,
    demarcationsSlot
  }) => {
    if (crewRatings.length === 0) {
      return (
        <div className="p-6 text-center text-xs text-slate-400 bg-carbon rounded-xl border border-white/[0.07]">
          No climbers in crew yet. Add climbers in Settings to compare 60-day Elo standings.
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <div className="text-xs text-slate-400 font-semibold px-1">
          Current 60-Day Crew Rankings &amp; Level Status
        </div>

        <div className="space-y-2">
          {crewRatings.map((rating, index) => {
            const climber = rating.profile || climbersById.get(rating.userId);
            if (!climber) return null;
            const color = getClimberColor(climber, index);
            const isFirst = index === 0;
            const needsDepthOnly = Boolean(
              rating.nextLevel && rating.depthNeededForNextLevel && rating.pointsToNextLevel <= 1
            );

            return (
              <button
                key={rating.userId}
                type="button"
                onClick={() => onSelectClimber(rating.userId)}
                className={`w-full text-left flex items-center justify-between gap-2.5 p-3 sm:p-3.5 rounded-xl border transition-colors hover:bg-surface-elevated active-press ${
                  isFirst
                    ? 'bg-amber-950/15 border-amber-500/30'
                    : 'bg-carbon border-white/[0.07] hover:border-white/[0.14]'
                }`}
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <span
                    className={`font-mono tabular-nums font-bold text-sm w-6 text-center shrink-0 ${
                      isFirst ? 'text-amber-400' : 'text-slate-400'
                    }`}
                  >
                    #{index + 1}
                  </span>

                  <ClimberAvatar profile={climber} size="md" />

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-white text-xs truncate">
                        {climber.display_name}
                      </span>
                      {isFirst && (
                        <Crown className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span
                        className="text-[10px] font-mono tabular-nums font-bold px-1.5 py-0.5 rounded-md shrink-0"
                        style={{ backgroundColor: `${color.hex}25`, color: color.hex }}
                      >
                        {rating.gradeEquivalent}
                      </span>
                      <span className="text-[11px] text-slate-300 truncate">{rating.title}</span>
                    </div>

                    {rating.nextLevel && (
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-[11px] font-mono tabular-nums font-semibold text-amber-400 flex items-center gap-1">
                          <TrendingUp className="w-3 h-3 shrink-0" />
                          <span>
                            {needsDepthOnly && rating.depthNeededForNextLevel
                              ? `${rating.depthNeededForNextLevel} ${
                                  rating.depthNeededForNextLevel === 1 ? 'send' : 'sends'
                                } to ${rating.nextLevel.shortGrade}`
                              : `${rating.pointsToNextLevel} pts to ${rating.nextLevel.shortGrade}`}
                          </span>
                        </span>
                        <div className="w-14 sm:w-16 h-1.5 bg-surface-high rounded-full overflow-hidden border border-white/[0.06] shrink-0">
                          <div
                            className="h-full bg-amber-400 rounded-full transition-all duration-500 motion-reduce:transition-none"
                            style={{ width: `${Math.min(100, Math.max(5, rating.levelProgress))}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div className="font-mono tabular-nums font-bold text-sm text-slate-100">
                      {rating.elo.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      Top {rating.topPercentile}%
                    </div>
                    {rating.peakElo !== null && (
                      <div
                        className={`text-[10px] font-mono tabular-nums font-semibold mt-0.5 ${
                          rating.isAtPeak ? 'text-emerald-400' : 'text-amber-300/90'
                        }`}
                        title={
                          rating.peakDate
                            ? `All-Time Peak: ${rating.peakElo.toLocaleString()} pts (${
                                rating.peakTitle || rating.peakGradeEquivalent
                              }) on ${formatPeakDate(rating.peakDate)}`
                            : undefined
                        }
                      >
                        {rating.isAtPeak ? (
                          <span className="inline-flex items-center justify-end gap-1">
                            <Award className="w-2.5 h-2.5 shrink-0" />
                            <span>At Peak</span>
                          </span>
                        ) : (
                          <>
                            Peak {rating.peakElo.toLocaleString()}
                            {rating.peakLevel?.shortGrade && (
                              <span className="hidden sm:inline text-slate-400">
                                {' '}
                                · {rating.peakLevel.shortGrade}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="hidden sm:block">
                    <EloFormBadge status={rating.formStatus} sendsCount={rating.sendsCount} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Toggle Level Demarcations Table in Crew View (>=44px tap target) */}
        <button
          type="button"
          onClick={onToggleDemarcations}
          aria-expanded={showDemarcations}
          className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-surface-elevated hover:bg-surface-high border border-white/[0.06] text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition-colors active-press"
        >
          <Milestone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{showDemarcations ? 'Hide Demarcations' : 'View All Demarcations'}</span>
          {showDemarcations ? (
            <ChevronUp className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          )}
        </button>

        {showDemarcations && demarcationsSlot}
      </div>
    );
  }
);

EloCrewLeaderboard.displayName = 'EloCrewLeaderboard';
