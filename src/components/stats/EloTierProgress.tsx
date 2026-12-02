import React from 'react';
import { ChevronDown, ChevronUp, Globe, Milestone } from 'lucide-react';
import { ClimberRating } from '../../lib/ratingEngine';

interface EloTierProgressProps {
  rating: ClimberRating;
  showDemarcations: boolean;
  onToggleDemarcations: () => void;
  demarcationsSlot?: React.ReactNode;
}

export const EloTierProgress: React.FC<EloTierProgressProps> = React.memo(
  ({ rating, showDemarcations, onToggleDemarcations, demarcationsSlot }) => {
    const progressPct = Math.min(100, Math.max(3, rating.levelProgress));
    const percentilePct = Math.min(100, Math.max(3, rating.percentile));
    const needsDepthCoaching = Boolean(
      rating.nextLevel && rating.depthNeededForNextLevel && rating.pointsToNextLevel <= 1
    );

    return (
      <div className="space-y-4">
        {/* NEXT LEVEL PROGRESS */}
        <div className="p-3.5 rounded-xl bg-carbon border border-white/[0.07] space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-white truncate">
              {rating.nextLevel ? `Next: ${rating.nextLevel.title}` : 'Apex Tier (Max Level)'}
            </span>

            {rating.nextLevel && (
              <span className="font-mono tabular-nums text-xs font-bold text-amber-400 shrink-0">
                {needsDepthCoaching && rating.depthNeededForNextLevel
                  ? `${rating.depthNeededForNextLevel} ${
                      rating.depthNeededForNextLevel === 1 ? 'send' : 'sends'
                    } at ${rating.nextLevel.shortGrade}+ to unlock`
                  : `${rating.pointsToNextLevel.toLocaleString()} pts to ${rating.nextLevel.shortGrade}`}
              </span>
            )}
          </div>

          {/* Progress Bar with Demarcation Bounds */}
          <div className="space-y-1.5">
            <div className="relative w-full h-2.5 bg-surface-high rounded-full overflow-hidden p-0.5 border border-white/[0.06]">
              <div
                className="h-full rounded-full transition-all duration-500 motion-reduce:transition-none bg-amber-400"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 gap-2 flex-wrap">
              <span>
                {rating.currentLevel.shortGrade} ({rating.currentLevel.minElo.toLocaleString()})
              </span>
              <span className="font-semibold text-slate-200">
                {rating.elo.toLocaleString()} pts ({Math.round(rating.levelProgress)}%)
                {rating.rawElo !== undefined && (
                  <span
                    className="text-[10px] text-amber-300 font-normal ml-1"
                    title="Raw tournament score before pyramid depth gating"
                  >
                    (raw {rating.rawElo.toLocaleString()})
                  </span>
                )}
              </span>
              <span>
                {rating.nextLevel
                  ? `${rating.nextLevel.shortGrade} (${rating.nextLevel.minElo.toLocaleString()})`
                  : '∞'}
              </span>
            </div>
          </div>

          {/* View Demarcations toggle button (>=44px tap target) */}
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={onToggleDemarcations}
              aria-expanded={showDemarcations}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -mr-2 text-[11px] font-semibold text-slate-300 hover:text-amber-300 transition-colors active-press"
            >
              <Milestone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{showDemarcations ? 'Hide Demarcations' : 'View All Demarcations'}</span>
              {showDemarcations ? (
                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>
          </div>
        </div>

        {/* EXPANDABLE: LEVEL DEMARCATIONS REFERENCE TABLE */}
        {showDemarcations && demarcationsSlot}

        {/* Global Percentile Bar */}
        <div className="space-y-2 p-3.5 rounded-xl bg-carbon border border-white/[0.07]">
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5 min-w-0">
              <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="truncate">Regular Climber Tier</span>
            </span>
            <span className="font-mono tabular-nums font-bold text-amber-400 shrink-0">
              Top {rating.topPercentile}%
            </span>
          </div>

          {/* Progress meter */}
          <div className="relative w-full h-2.5 bg-surface-high rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500 motion-reduce:transition-none bg-emerald-400"
              style={{ width: `${percentilePct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 font-mono tabular-nums gap-1">
            <span>Top 99%</span>
            <span>Top 50% (V3)</span>
            <span>Top 5%</span>
          </div>
        </div>
      </div>
    );
  }
);

EloTierProgress.displayName = 'EloTierProgress';
