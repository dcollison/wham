import React from 'react';
import { Scale, Star } from 'lucide-react';
import { BoulderReview, GradeOpinion, Profile, ReviewRating } from '../../../types';
import {
  BoulderReviewSummary,
  GRADE_OPINION_CONFIG,
  normalizeGradeOpinion,
  normalizeRating,
  REVIEW_RATING_CONFIG,
  REVIEW_RATING_LIST
} from '../../../lib/reviews';
import { ClimberAvatar } from '../../ClimberAvatar';
import { BoulderReviewPicker } from '../BoulderReviewPicker';

export interface BoulderReviewsSectionProps {
  boulderReviews: BoulderReview[];
  reviewSummary: BoulderReviewSummary;
  userReview?: BoulderReview;
  currentUserId?: string;
  climbersById: Map<string, Profile>;
  climbers: Profile[];
  isSavingReview: boolean;
  onRatingChange: (rating: ReviewRating | null) => void;
  onGradeOpinionChange: (gradeOpinion: GradeOpinion | null) => void;
  onClearReview: () => void;
}

export const BoulderReviewsSection: React.FC<BoulderReviewsSectionProps> = ({
  boulderReviews,
  reviewSummary,
  userReview,
  currentUserId,
  climbersById,
  climbers,
  isSavingReview,
  onRatingChange,
  onGradeOpinionChange,
  onClearReview
}) => {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between px-1">
        <h3 className="ds-label flex items-center gap-1.5">
          <Star className="w-3.5 h-3.5 text-amber-400" />
          <span className="tabular-nums">Crew Reviews ({boulderReviews.length})</span>
        </h3>
        {reviewSummary.positivePercentage !== null && (
          <span className="text-xs font-mono font-bold text-emerald-300 tabular-nums">
            {reviewSummary.positivePercentage}% Good
          </span>
        )}
      </div>

      <div className="ds-well rounded-xl p-3 flex flex-col gap-3">
        {/* Consensus Highlights Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="p-2.5 rounded-lg bg-carbon border border-white/[0.07] flex items-center gap-3">
            {reviewSummary.consensusGrade ? (
              (() => {
                const gradeCfg = GRADE_OPINION_CONFIG[reviewSummary.consensusGrade];
                const GradeIcon = gradeCfg.icon;
                return (
                  <div
                    className={`w-8 h-8 rounded flex items-center justify-center border shrink-0 ${gradeCfg.badgeBg} ${gradeCfg.badgeBorder} ${gradeCfg.badgeText}`}
                  >
                    <GradeIcon className="w-4 h-4" />
                  </div>
                );
              })()
            ) : (
              <div className="w-8 h-8 rounded flex items-center justify-center border border-white/[0.08] bg-surface text-slate-400 shrink-0">
                <Scale className="w-4 h-4" />
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Grade Consensus
              </span>
              <span className="text-xs font-bold text-slate-200">
                {reviewSummary.consensusGrade ? (
                  <span className={GRADE_OPINION_CONFIG[reviewSummary.consensusGrade].activeText}>
                    {GRADE_OPINION_CONFIG[reviewSummary.consensusGrade].label}
                    <span className="text-slate-400 font-mono tabular-nums text-[11px] font-normal ml-1">
                      ({reviewSummary.consensusCount}/{reviewSummary.totalGradeOpinions})
                    </span>
                  </span>
                ) : (
                  <span className="text-slate-400 font-normal">Pending votes</span>
                )}
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-carbon border border-white/[0.07] flex items-center justify-around">
            {REVIEW_RATING_LIST.map((r) => {
              const count = reviewSummary.ratingCounts[r.value];
              return (
                <div key={r.value} className="flex flex-col items-center gap-0.5">
                  <span
                    className={`text-sm font-mono font-black select-none ${
                      count > 0 ? r.activeText : 'text-slate-400'
                    }`}
                  >
                    {r.kaomoji}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">{r.shortLabel}</span>
                  <span
                    className={`text-xs font-mono tabular-nums font-bold ${
                      count > 0 ? r.activeText : 'text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive Quick Vote for current user */}
        {currentUserId && (
          <div className="bg-carbon rounded-lg p-3 border border-white/[0.07]">
            <BoulderReviewPicker
              rating={userReview?.rating}
              gradeOpinion={userReview?.grade_opinion}
              onRatingChange={onRatingChange}
              onGradeOpinionChange={onGradeOpinionChange}
              onClear={onClearReview}
              title={isSavingReview ? 'Saving Review...' : 'Your Review'}
              clearLabel="Clear"
              size="sm"
              showHeaders={false}
              disabled={isSavingReview}
            />
          </div>
        )}

        {/* Individual crew review tags */}
        {boulderReviews.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {boulderReviews.map((rev) => {
              const author =
                climbersById.get(rev.user_id) ||
                climbers.find((c) => c.id === rev.user_id) ||
                rev.profile;
              const normR = normalizeRating(rev.rating);
              const normG = normalizeGradeOpinion(rev.grade_opinion);
              const ratingCfg = normR ? REVIEW_RATING_CONFIG[normR] : null;
              const gradeCfg = normG ? GRADE_OPINION_CONFIG[normG] : null;
              const GradeIcon = gradeCfg?.icon;

              return (
                <div
                  key={rev.id}
                  className="p-2.5 rounded-lg bg-carbon border border-white/[0.06] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ClimberAvatar profile={author} size="xs" />
                    <span className="font-bold text-slate-200 truncate">
                      {author?.display_name || 'Climber'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                    {ratingCfg && (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${ratingCfg.badgeBg} ${ratingCfg.badgeBorder} ${ratingCfg.badgeText}`}
                      >
                        <span className="font-mono font-bold">{ratingCfg.kaomoji}</span>
                        <span>{ratingCfg.label}</span>
                      </span>
                    )}
                    {gradeCfg && GradeIcon && (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${gradeCfg.badgeBg} ${gradeCfg.badgeBorder} ${gradeCfg.badgeText}`}
                      >
                        <GradeIcon className="w-3 h-3" />
                        <span>{gradeCfg.label}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
