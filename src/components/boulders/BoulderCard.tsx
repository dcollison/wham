import React, { useState, useMemo, useCallback } from 'react';
import {
  Boulder,
  Attempt,
  Profile,
  AdjacentBoulderRef,
  getHoldCardStyle,
  LogAttemptParams
} from '../../types';
import { HoldBadge } from './HoldBadge';
import { HoldSwatch } from './HoldSwatch';
import { ClimberStatusPills } from './ClimberStatusPills';
import { BoulderQuickActions } from './list/BoulderQuickActions';
import { MessageSquare, Camera, FileText } from 'lucide-react';
import {
  calcBoulderReviewSummary,
  GRADE_OPINION_CONFIG,
  REVIEW_RATING_CONFIG,
  BoulderReviewSummary
} from '../../lib/reviews';
import { isWinterSeriesBoulder } from '../../lib/winterSeries';

const EMPTY_REVIEW_SUMMARY: BoulderReviewSummary = calcBoulderReviewSummary([]);

export interface BoulderCardProps {
  boulder: Boulder;
  attempts: Attempt[];
  /** Optional O(1) pre-resolved attempt for `currentUserId` from `attemptsByBoulderUser`. */
  currentUserAttempt?: Attempt;
  climbers: Profile[];
  currentUserId?: string;
  commentCount: number;
  reviewSummary?: BoulderReviewSummary;
  areaName?: string;
  onQuickLog: (boulder: Boulder, targetUserId?: string) => void;
  onOpenDetails: (boulder: Boulder) => void;
  onLogAttempt?: (params: LogAttemptParams) => Promise<void>;
}

function areAdjacentRefsEqual(
  a?: AdjacentBoulderRef | null,
  b?: AdjacentBoulderRef | null
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.hold_colour === b.hold_colour &&
    a.grade === b.grade &&
    a.is_comp === b.is_comp &&
    a.comp_number === b.comp_number
  );
}

function areBouldersCardEqual(a: Boulder, b: Boulder): boolean {
  if (a === b) return true;
  return (
    a.id === b.id &&
    a.area_id === b.area_id &&
    a.gym_id === b.gym_id &&
    a.hold_colour === b.hold_colour &&
    a.grade === b.grade &&
    a.position_order === b.position_order &&
    a.display_order === b.display_order &&
    a.is_comp === b.is_comp &&
    a.comp_number === b.comp_number &&
    a.image_url === b.image_url &&
    a.notes === b.notes &&
    a.is_archived === b.is_archived &&
    a.date_added === b.date_added &&
    areAdjacentRefsEqual(a.adjacent_prev, b.adjacent_prev) &&
    areAdjacentRefsEqual(a.adjacent_next, b.adjacent_next)
  );
}

function areAttemptsListEqual(a: Attempt[], b: Attempt[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function areReviewSummariesEqual(
  a?: BoulderReviewSummary,
  b?: BoulderReviewSummary
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.dominantRating === b.dominantRating &&
    a.consensusGrade === b.consensusGrade &&
    a.totalReviews === b.totalReviews
  );
}

/**
 * Custom comparator prevents untouched cards from re-rendering when another boulder's
 * attempt updates (since `computeOrderedActiveBoulders` & `groupAttemptsByBoulder` rebuild
 * wrapper objects/bucket arrays on every attempt mutation).
 */
function areBoulderCardPropsEqual(prev: BoulderCardProps, next: BoulderCardProps): boolean {
  return (
    prev.currentUserId === next.currentUserId &&
    prev.commentCount === next.commentCount &&
    prev.areaName === next.areaName &&
    prev.climbers === next.climbers &&
    prev.currentUserAttempt === next.currentUserAttempt &&
    prev.onQuickLog === next.onQuickLog &&
    prev.onOpenDetails === next.onOpenDetails &&
    prev.onLogAttempt === next.onLogAttempt &&
    areBouldersCardEqual(prev.boulder, next.boulder) &&
    areAttemptsListEqual(prev.attempts, next.attempts) &&
    areReviewSummariesEqual(prev.reviewSummary, next.reviewSummary)
  );
}

const BoulderCardComponent: React.FC<BoulderCardProps> = ({
  boulder,
  attempts,
  currentUserAttempt,
  climbers,
  currentUserId,
  commentCount,
  reviewSummary: propReviewSummary,
  onQuickLog,
  onOpenDetails,
  onLogAttempt
}) => {
  const [isLoggingInstant, setIsLoggingInstant] = useState<'inc' | 'send' | 'top' | null>(null);

  const reviewSummary = propReviewSummary ?? EMPTY_REVIEW_SUMMARY;
  const isWinter = isWinterSeriesBoulder(boulder);

  // Prefer O(1) pre-resolved attempt from `attemptsByBoulderUser`; fall back to local scan
  const rawUserAttempt =
    currentUserAttempt !== undefined
      ? currentUserAttempt
      : currentUserId
      ? attempts.find((a) => a.user_id === currentUserId)
      : undefined;

  const userAttempt =
    rawUserAttempt && (rawUserAttempt.status as string) !== 'untried' ? rawUserAttempt : undefined;

  const cardStyle = useMemo(() => getHoldCardStyle(boulder.hold_colour), [boulder.hold_colour]);

  let borderClass = 'border-white/[0.07] hover:border-white/[0.14] surface-card';
  if (userAttempt?.status === 'flashed') {
    borderClass = 'border-amber-400/45 hover:border-amber-400/65';
  } else if (userAttempt?.status === 'sent') {
    borderClass = 'border-emerald-400/40 hover:border-emerald-400/60';
  } else if (userAttempt?.status === 'attempted') {
    borderClass = 'border-sky-400/40 hover:border-sky-400/60';
  }

  // Referentially stable callback so ClimberStatusPills memo stays effective
  const handleClimberClick = useCallback(
    (climberId: string) => {
      onQuickLog(boulder, climberId);
    },
    [boulder, onQuickLog]
  );

  // 1-Tap Quick "+" Increment: adds 1 attempt (falls off without sending)
  const handleQuickIncrement = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!currentUserId || isLoggingInstant || !onLogAttempt) return;
      setIsLoggingInstant('inc');
      try {
        const nextCount = userAttempt ? userAttempt.attempt_count + 1 : 1;
        await onLogAttempt({
          boulderId: boulder.id,
          status: 'attempted',
          attemptCount: nextCount,
          loggedAt: new Date().toISOString(),
          userId: currentUserId
        });
      } finally {
        setIsLoggingInstant(null);
      }
    },
    [boulder.id, currentUserId, isLoggingInstant, onLogAttempt, userAttempt]
  );

  // 1-Tap Quick Send: untried -> Flash (1 try); projecting -> Sent (tries + 1)
  const handleQuickSend = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!currentUserId || isLoggingInstant || !onLogAttempt) return;
      setIsLoggingInstant('send');
      try {
        await onLogAttempt({
          boulderId: boulder.id,
          status: userAttempt ? 'sent' : 'flashed',
          attemptCount: userAttempt ? userAttempt.attempt_count + 1 : 1,
          loggedAt: new Date().toISOString(),
          userId: currentUserId
        });
      } finally {
        setIsLoggingInstant(null);
      }
    },
    [boulder.id, currentUserId, isLoggingInstant, onLogAttempt, userAttempt]
  );

  // 1-Tap Winter Series Top (2 pts)
  const handleWinterTop = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!currentUserId || isLoggingInstant || !onLogAttempt) return;
      setIsLoggingInstant('top');
      try {
        await onLogAttempt({
          boulderId: boulder.id,
          status: 'sent',
          attemptCount: 2,
          loggedAt: new Date().toISOString(),
          userId: currentUserId
        });
      } finally {
        setIsLoggingInstant(null);
      }
    },
    [boulder.id, currentUserId, isLoggingInstant, onLogAttempt]
  );

  const displayNum =
    boulder.comp_number ?? boulder.display_order ?? Math.round(boulder.position_order);

  return (
    <div
      onClick={() => onQuickLog(boulder)}
      className={`group relative bg-surface hover:bg-surface-elevated border rounded-3xl pl-5 pr-4 py-4 sm:pl-6 sm:pr-5 sm:py-5 transition-[border-color,background-color] duration-150 cursor-pointer flex flex-col gap-3 overflow-hidden boulder-card-deferred ${borderClass}`}
    >
      {/* Left colored accent bar */}
      <div
        className="absolute left-0 top-0 bottom-0 w-[4px] z-10"
        style={{ background: cardStyle.accentBarBackground }}
        aria-hidden="true"
      />

      {/* TIER 1: Order #, Hold Badge, and Direct Action Strip */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`font-mono text-xs font-bold px-2.5 py-1 rounded-full border shrink-0 tabular-nums ${
              boulder.is_comp && boulder.comp_number != null
                ? 'text-amber-300 bg-amber-500/15 border-amber-500/30'
                : 'text-slate-300 bg-surface border-white/[0.08]'
            }`}
          >
            #{displayNum}
          </span>
          <HoldBadge
            color={boulder.hold_colour}
            grade={boulder.grade}
            isComp={boulder.is_comp}
            compNumber={boulder.comp_number}
            showGrade={!boulder.is_comp || boulder.comp_number == null}
            size="md"
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          <BoulderQuickActions
            boulder={boulder}
            userAttempt={userAttempt}
            currentUserId={currentUserId}
            isWinter={isWinter}
            isLoggingInstant={isLoggingInstant}
            onQuickLog={onQuickLog}
            onQuickIncrement={handleQuickIncrement}
            onQuickSend={handleQuickSend}
            onWinterTop={handleWinterTop}
          />
        </div>
      </div>

      {/* TIER 2: Spatial Cues & Metadata Subline */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-slate-400">
        {/* Clockwise Spatial Sequence Indicators */}
        <div className="flex items-center gap-1.5 text-xs min-w-0 bg-carbon/70 border border-white/[0.06] px-2.5 py-1 rounded-full">
          {boulder.adjacent_prev ? (
            <span className="inline-flex items-center gap-1.5 text-slate-300 truncate max-w-[120px] sm:max-w-[160px]">
              <span className="text-slate-400" aria-hidden="true">
                ←
              </span>
              <HoldSwatch color={boulder.adjacent_prev.hold_colour} size="xs" />
              <span className="text-slate-200 font-semibold font-mono tabular-nums text-[11px]">
                {boulder.adjacent_prev.comp_number != null
                  ? `#${boulder.adjacent_prev.comp_number}`
                  : boulder.adjacent_prev.grade}
              </span>
            </span>
          ) : (
            <span className="text-slate-400 text-[11px]">Start</span>
          )}

          <span className="text-slate-400" aria-hidden="true">
            •
          </span>

          {boulder.adjacent_next ? (
            <span className="inline-flex items-center gap-1.5 text-slate-300 truncate max-w-[120px] sm:max-w-[160px]">
              <span className="text-slate-200 font-semibold font-mono tabular-nums text-[11px]">
                {boulder.adjacent_next.comp_number != null
                  ? `#${boulder.adjacent_next.comp_number}`
                  : boulder.adjacent_next.grade}
              </span>
              <HoldSwatch color={boulder.adjacent_next.hold_colour} size="xs" />
              <span className="text-slate-400" aria-hidden="true">
                →
              </span>
            </span>
          ) : (
            <span className="text-slate-400 text-[11px]">End</span>
          )}
        </div>

        {/* Right side: Review Kaomojis, Beta Note, Photo & Comments */}
        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          {reviewSummary.dominantRating && (() => {
            const ratingCfg = REVIEW_RATING_CONFIG[reviewSummary.dominantRating];
            return (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${ratingCfg.badgeBg} ${ratingCfg.badgeBorder} ${ratingCfg.badgeText}`}
                title={`Climb rating: ${ratingCfg.label}`}
              >
                <span>{ratingCfg.kaomoji}</span>
                <span>{ratingCfg.shortLabel}</span>
              </span>
            );
          })()}

          {reviewSummary.consensusGrade && (() => {
            const gradeCfg = GRADE_OPINION_CONFIG[reviewSummary.consensusGrade];
            const GradeIcon = gradeCfg.icon;
            return (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${gradeCfg.badgeBg} ${gradeCfg.badgeBorder} ${gradeCfg.badgeText}`}
                title={`Grade consensus: ${gradeCfg.label}`}
              >
                <GradeIcon className="w-3 h-3" aria-hidden="true" />
                <span>{gradeCfg.shortLabel}</span>
              </span>
            );
          })()}

          {boulder.image_url && (
            <button
              type="button"
              onClick={() => onOpenDetails(boulder)}
              aria-label="View climb photo"
              className="relative p-1.5 before:content-[''] before:absolute before:-inset-2 rounded-full text-slate-400 hover:text-white hover:bg-surface-high transition-colors active-press"
              title="Climb has photo - Tap to view"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          )}

          {boulder.notes && (
            <button
              type="button"
              onClick={() => onOpenDetails(boulder)}
              aria-label="View climb beta notes"
              className="relative p-1.5 before:content-[''] before:absolute before:-inset-2 rounded-full text-slate-400 hover:text-amber-300 hover:bg-surface-high transition-colors active-press"
              title="Climb has beta notes - Tap to view"
            >
              <FileText className="w-3.5 h-3.5" />
            </button>
          )}

          {commentCount > 0 && (
            <button
              type="button"
              onClick={() => onOpenDetails(boulder)}
              aria-label={`View ${commentCount} beta comments`}
              className="relative before:content-[''] before:absolute before:-inset-y-2 before:-inset-x-1 inline-flex items-center gap-1 text-[11px] font-mono tabular-nums font-medium text-slate-300 hover:text-white px-1.5 py-1 rounded-full hover:bg-surface-high transition-colors active-press"
              title={`${commentCount} beta comments - Tap to view`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>{commentCount}</span>
            </button>
          )}
        </div>
      </div>

      {/* TIER 3: Crew Status Strip */}
      <div className="border-t border-white/[0.05] pt-2.5 mt-0.5">
        <ClimberStatusPills
          climbers={climbers}
          attempts={attempts}
          currentUserId={currentUserId}
          size="sm"
          isWinterSeries={isWinter}
          onClimberClick={handleClimberClick}
        />
      </div>
    </div>
  );
};

export const BoulderCard = React.memo(BoulderCardComponent, areBoulderCardPropsEqual);
