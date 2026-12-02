import React from 'react';
import {
  ChevronRight,
  Feather,
  Flame,
  MessageSquareHeart,
  Scale,
  Sparkles
} from 'lucide-react';
import { Boulder } from '../../types';
import { ReviewAnalyticsStats } from '../../lib/reviews';
import { HoldBadge } from '../boulders/HoldBadge';

interface ReviewAnalyticsSectionProps {
  reviewStats: ReviewAnalyticsStats;
  viewMode: 'my' | 'group';
  climberName: string;
  activeColor: string;
  areaNameMap: ReadonlyMap<string, string>;
  onSelectBoulder?: (boulder: Boulder) => void;
}

const QUALITY_CARDS = [
  {
    key: 'good' as const,
    kaomoji: '(•‿•)',
    label: 'Good',
    cardClass: 'bg-emerald-950/20 border-emerald-500/25',
    kaomojiClass: 'text-emerald-400',
    labelClass: 'text-emerald-300',
    barClass: 'bg-emerald-400'
  },
  {
    key: 'ok' as const,
    kaomoji: '(•_•)',
    label: 'Okay',
    cardClass: 'bg-surface-elevated/60 border-white/[0.08]',
    kaomojiClass: 'text-slate-300',
    labelClass: 'text-slate-300',
    barClass: 'bg-slate-400'
  },
  {
    key: 'rough' as const,
    kaomoji: '(>_<)',
    label: 'Rough',
    cardClass: 'bg-rose-950/20 border-rose-500/25',
    kaomojiClass: 'text-rose-400',
    labelClass: 'text-rose-300',
    barClass: 'bg-rose-400'
  }
] as const;

const GRADE_OPINION_CARDS = [
  {
    key: 'soft' as const,
    icon: Feather,
    label: 'Soft',
    cardClass: 'bg-teal-950/20 border-teal-500/25',
    iconClass: 'text-teal-400',
    labelClass: 'text-teal-300',
    barClass: 'bg-teal-400'
  },
  {
    key: 'fair' as const,
    icon: Scale,
    label: 'Fair',
    cardClass: 'bg-sky-950/20 border-sky-500/25',
    iconClass: 'text-sky-400',
    labelClass: 'text-sky-300',
    barClass: 'bg-sky-400'
  },
  {
    key: 'hard' as const,
    icon: Flame,
    label: 'Hard',
    cardClass: 'bg-amber-950/20 border-amber-500/25',
    iconClass: 'text-amber-400',
    labelClass: 'text-amber-300',
    barClass: 'bg-amber-400'
  }
] as const;

interface SpotlightCardProps {
  boulder: Boulder;
  areaLabel: string;
  header: React.ReactNode;
  footerText: string;
  borderHoverClass: string;
  chevronHoverClass: string;
  footerColorClass: string;
  onSelect?: (boulder: Boulder) => void;
}

const SpotlightCard: React.FC<SpotlightCardProps> = ({
  boulder,
  areaLabel,
  header,
  footerText,
  borderHoverClass,
  chevronHoverClass,
  footerColorClass,
  onSelect
}) => (
  <button
    type="button"
    onClick={() => onSelect?.(boulder)}
    disabled={!onSelect}
    className={`p-3 rounded-xl bg-surface-elevated/40 hover:bg-surface-elevated/70 border border-white/[0.06] ${borderHoverClass} transition-colors text-left flex flex-col justify-between gap-2.5 group min-w-0 active-press`}
  >
    <div className="flex items-center justify-between gap-2">
      {header}
      <ChevronRight
        className={`w-3.5 h-3.5 text-slate-400 ${chevronHoverClass} transition-colors shrink-0`}
      />
    </div>
    <div className="flex items-center gap-2 min-w-0">
      <HoldBadge
        color={boulder.hold_colour}
        grade={boulder.grade}
        isComp={boulder.is_comp}
        compNumber={boulder.comp_number}
        size="sm"
      />
      <span className="text-xs text-slate-300 truncate font-medium">{areaLabel}</span>
    </div>
    <span className={`text-[11px] font-mono tabular-nums ${footerColorClass} font-bold`}>
      {footerText}
    </span>
  </button>
);

export const ReviewAnalyticsSection: React.FC<ReviewAnalyticsSectionProps> = React.memo(
  ({ reviewStats, viewMode, climberName, activeColor, areaNameMap, onSelectBoulder }) => {
    const hasStandouts =
      reviewStats.topCrowdPleasers.length > 0 ||
      reviewStats.topSpicyBoulders.length > 0 ||
      reviewStats.topSoftBoulders.length > 0 ||
      reviewStats.topRoughBoulders.length > 0;

    return (
      <div className="stats-section-deferred ds-card p-4 sm:p-5 flex flex-col gap-5 shadow-xs">
        {/* Section Header */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: `${activeColor}15`,
                borderColor: `${activeColor}30`,
                color: activeColor
              }}
            >
              <MessageSquareHeart className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-white truncate">
              Reviews &amp; Grade Consensus
            </h3>
          </div>

          {reviewStats.totalGradeOpinions >= 2 ? (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-surface-elevated border border-white/[0.08] text-xs font-semibold font-mono tabular-nums">
              {reviewStats.tendency === 'tough' && (
                <>
                  <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-amber-300 text-[11px]">{reviewStats.tendencyLabel}</span>
                </>
              )}
              {reviewStats.tendency === 'generous' && (
                <>
                  <Feather className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                  <span className="text-teal-300 text-[11px]">{reviewStats.tendencyLabel}</span>
                </>
              )}
              {reviewStats.tendency === 'spot-on' && (
                <>
                  <Scale className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="text-sky-300 text-[11px]">{reviewStats.tendencyLabel}</span>
                </>
              )}
              {reviewStats.tendency === 'balanced' && (
                <>
                  <Scale className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="text-slate-300 text-[11px]">{reviewStats.tendencyLabel}</span>
                </>
              )}
            </div>
          ) : (
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              <strong className="text-slate-200">{reviewStats.totalReviews}</strong> logged
            </span>
          )}
        </div>

        {/* Content or Empty State */}
        {reviewStats.totalReviews === 0 ? (
          <div className="p-6 rounded-xl bg-surface-elevated/40 border border-white/[0.06] text-center flex flex-col items-center gap-2">
            <div className="flex items-center gap-3 text-base font-black text-slate-400">
              <span className="text-emerald-400">(•‿•)</span>
              <span className="text-slate-400">(•_•)</span>
              <span className="text-rose-400">(&gt;_&lt;)</span>
            </div>
            <p className="text-xs font-semibold text-slate-300">
              {viewMode === 'my'
                ? `No reviews logged yet by ${climberName}`
                : 'No climb reviews logged yet'}
            </p>
            <p className="text-[11px] text-slate-400 max-w-sm">
              Log sends or inspect any boulder card to rate its quality and calibrate whether the
              grade feels soft, fair, or hard.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Climb Quality */}
              <div className="p-3.5 rounded-xl bg-surface-elevated/40 border border-white/[0.06] flex flex-col justify-between gap-3 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Climb Quality
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    {reviewStats.positivePercentage !== null
                      ? `${reviewStats.positivePercentage}% positive`
                      : `${reviewStats.totalRatings} ratings`}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {QUALITY_CARDS.map((card) => (
                    <div
                      key={card.key}
                      className={`p-2.5 rounded-lg border flex flex-col items-center justify-center text-center min-w-0 ${card.cardClass}`}
                    >
                      <span className={`text-sm sm:text-base font-black leading-tight ${card.kaomojiClass}`}>
                        {card.kaomoji}
                      </span>
                      <span className={`text-[10px] font-bold mt-1 uppercase tracking-wider ${card.labelClass}`}>
                        {card.label}
                      </span>
                      <span className="font-mono tabular-nums text-xs font-black text-white mt-0.5">
                        {reviewStats.ratingCounts[card.key]}
                      </span>
                      <span className="text-[10px] font-mono tabular-nums text-slate-400">
                        {reviewStats.ratingPercentages[card.key]}%
                      </span>
                    </div>
                  ))}
                </div>

                <div className="w-full h-2 bg-surface-high rounded-full overflow-hidden flex">
                  {QUALITY_CARDS.map((card) => (
                    <div
                      key={card.key}
                      className={`h-full transition-all duration-500 motion-reduce:transition-none ${card.barClass}`}
                      style={{ width: `${reviewStats.ratingPercentages[card.key]}%` }}
                      title={`${card.label}: ${reviewStats.ratingPercentages[card.key]}%`}
                    />
                  ))}
                </div>
              </div>

              {/* Grade Consensus */}
              <div className="p-3.5 rounded-xl bg-surface-elevated/40 border border-white/[0.06] flex flex-col justify-between gap-3 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Grade Consensus
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    <strong className="text-slate-200">{reviewStats.totalGradeOpinions}</strong> votes
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {GRADE_OPINION_CARDS.map(({ key, icon: Icon, label, cardClass, iconClass, labelClass }) => (
                    <div
                      key={key}
                      className={`p-2.5 rounded-lg border flex flex-col items-center justify-center text-center min-w-0 ${cardClass}`}
                    >
                      <Icon className={`w-4 h-4 mb-0.5 ${iconClass}`} />
                      <span className={`text-[10px] font-bold mt-1 uppercase tracking-wider ${labelClass}`}>
                        {label}
                      </span>
                      <span className="font-mono tabular-nums text-xs font-black text-white mt-0.5">
                        {reviewStats.gradeOpinionCounts[key]}
                      </span>
                      <span className="text-[10px] font-mono tabular-nums text-slate-400">
                        {reviewStats.gradePercentages[key]}%
                      </span>
                    </div>
                  ))}
                </div>

                <div className="w-full h-2 bg-surface-high rounded-full overflow-hidden flex">
                  {GRADE_OPINION_CARDS.map((card) => (
                    <div
                      key={card.key}
                      className={`h-full transition-all duration-500 motion-reduce:transition-none ${card.barClass}`}
                      style={{ width: `${reviewStats.gradePercentages[card.key]}%` }}
                      title={`${card.label}: ${reviewStats.gradePercentages[card.key]}%`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Spotlight Notable Boulders */}
            {hasStandouts && (
              <div className="pt-2 flex flex-col gap-2.5">
                <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Consensus Standouts</span>
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {reviewStats.topCrowdPleasers[0] && (
                    <SpotlightCard
                      boulder={reviewStats.topCrowdPleasers[0].boulder}
                      areaLabel={areaNameMap.get(reviewStats.topCrowdPleasers[0].boulder.area_id) || 'Wall'}
                      header={
                        <span className="text-[11px] font-semibold text-emerald-300 truncate">
                          (•‿•) Crowd Pleaser
                        </span>
                      }
                      footerText={`${reviewStats.topCrowdPleasers[0].goodCount} good ${
                        reviewStats.topCrowdPleasers[0].goodCount === 1 ? 'rating' : 'ratings'
                      }`}
                      borderHoverClass="hover:border-emerald-500/40"
                      chevronHoverClass="group-hover:text-emerald-400"
                      footerColorClass="text-emerald-400"
                      onSelect={onSelectBoulder}
                    />
                  )}

                  {reviewStats.topSpicyBoulders[0] && (
                    <SpotlightCard
                      boulder={reviewStats.topSpicyBoulders[0].boulder}
                      areaLabel={areaNameMap.get(reviewStats.topSpicyBoulders[0].boulder.area_id) || 'Wall'}
                      header={
                        <span className="text-[11px] font-semibold text-amber-300 flex items-center gap-1 truncate">
                          <Flame className="w-3 h-3 text-amber-400 shrink-0" />
                          <span className="truncate">Spiciest Grade</span>
                        </span>
                      }
                      footerText={`${reviewStats.topSpicyBoulders[0].hardCount} voted Hard`}
                      borderHoverClass="hover:border-amber-500/40"
                      chevronHoverClass="group-hover:text-amber-400"
                      footerColorClass="text-amber-400"
                      onSelect={onSelectBoulder}
                    />
                  )}

                  {reviewStats.topSoftBoulders[0] && (
                    <SpotlightCard
                      boulder={reviewStats.topSoftBoulders[0].boulder}
                      areaLabel={areaNameMap.get(reviewStats.topSoftBoulders[0].boulder.area_id) || 'Wall'}
                      header={
                        <span className="text-[11px] font-semibold text-teal-300 flex items-center gap-1 truncate">
                          <Feather className="w-3 h-3 text-teal-400 shrink-0" />
                          <span className="truncate">Softest Tick</span>
                        </span>
                      }
                      footerText={`${reviewStats.topSoftBoulders[0].softCount} voted Soft`}
                      borderHoverClass="hover:border-teal-500/40"
                      chevronHoverClass="group-hover:text-teal-400"
                      footerColorClass="text-teal-400"
                      onSelect={onSelectBoulder}
                    />
                  )}

                  {reviewStats.topRoughBoulders[0] ? (
                    <SpotlightCard
                      boulder={reviewStats.topRoughBoulders[0].boulder}
                      areaLabel={areaNameMap.get(reviewStats.topRoughBoulders[0].boulder.area_id) || 'Wall'}
                      header={
                        <span className="text-[11px] font-semibold text-rose-300 truncate">
                          (&gt;_&lt;) Rough &amp; Sharp
                        </span>
                      }
                      footerText={`${reviewStats.topRoughBoulders[0].roughCount} rough ${
                        reviewStats.topRoughBoulders[0].roughCount === 1 ? 'vote' : 'votes'
                      }`}
                      borderHoverClass="hover:border-rose-500/40"
                      chevronHoverClass="group-hover:text-rose-400"
                      footerColorClass="text-rose-400"
                      onSelect={onSelectBoulder}
                    />
                  ) : reviewStats.topCrowdPleasers[1] ? (
                    <SpotlightCard
                      boulder={reviewStats.topCrowdPleasers[1].boulder}
                      areaLabel={areaNameMap.get(reviewStats.topCrowdPleasers[1].boulder.area_id) || 'Wall'}
                      header={
                        <span className="text-[11px] font-semibold text-emerald-300 truncate">
                          (•‿•) Highly Rated
                        </span>
                      }
                      footerText={`${reviewStats.topCrowdPleasers[1].goodCount} good ratings`}
                      borderHoverClass="hover:border-emerald-500/40"
                      chevronHoverClass="group-hover:text-emerald-400"
                      footerColorClass="text-emerald-400"
                      onSelect={onSelectBoulder}
                    />
                  ) : null}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);

ReviewAnalyticsSection.displayName = 'ReviewAnalyticsSection';
