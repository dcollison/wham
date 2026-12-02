import { LucideIcon, Feather, Scale, Flame } from 'lucide-react';
import { Boulder, BoulderReview, ReviewRating, GradeOpinion } from '../types';

export interface BoulderReviewSummary {
  totalReviews: number;
  ratingCounts: Record<ReviewRating, number>;
  gradeOpinionCounts: Record<GradeOpinion, number>;
  totalRatings: number;
  totalGradeOpinions: number;
  positivePercentage: number | null; // good / totalRatings * 100
  dominantRating: ReviewRating | null;
  dominantKaomoji: string | null;
  consensusGrade: GradeOpinion | null;
  consensusCount: number;
  consensusPercentage: number | null;
}

export interface ReviewRatingConfig {
  value: ReviewRating;
  label: string;
  shortLabel: string;
  kaomoji: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
}

export const REVIEW_RATING_CONFIG: Record<ReviewRating, ReviewRatingConfig> = {
  good: {
    value: 'good',
    label: 'Good',
    shortLabel: 'Good',
    kaomoji: '(•‿•)',
    activeBg: 'bg-emerald-500/20',
    activeBorder: 'border-emerald-500',
    activeText: 'text-emerald-400',
    badgeBg: 'bg-emerald-500/15',
    badgeBorder: 'border-emerald-500/30',
    badgeText: 'text-emerald-400'
  },
  ok: {
    value: 'ok',
    label: 'Okay',
    shortLabel: 'Okay',
    kaomoji: '(•_•)',
    activeBg: 'bg-surface-high',
    activeBorder: 'border-white/[0.25]',
    activeText: 'text-slate-200',
    badgeBg: 'bg-surface-elevated',
    badgeBorder: 'border-white/[0.1]',
    badgeText: 'text-slate-300'
  },
  rough: {
    value: 'rough',
    label: 'Rough',
    shortLabel: 'Rough',
    kaomoji: '(>_<)',
    activeBg: 'bg-rose-500/20',
    activeBorder: 'border-rose-500',
    activeText: 'text-rose-400',
    badgeBg: 'bg-rose-500/15',
    badgeBorder: 'border-rose-500/30',
    badgeText: 'text-rose-400'
  }
};

export const REVIEW_RATING_LIST: ReviewRatingConfig[] = [
  REVIEW_RATING_CONFIG.good,
  REVIEW_RATING_CONFIG.ok,
  REVIEW_RATING_CONFIG.rough
];

// Backward-compatibility aliases
export const SMILEY_CONFIG = REVIEW_RATING_CONFIG;
export const SMILEY_LIST = REVIEW_RATING_LIST;

export interface GradeOpinionConfig {
  value: GradeOpinion;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  activeBg: string;
  activeBorder: string;
  activeText: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  description: string;
}

export const GRADE_OPINION_CONFIG: Record<GradeOpinion, GradeOpinionConfig> = {
  soft: {
    value: 'soft',
    label: 'Soft',
    shortLabel: 'Soft',
    icon: Feather,
    activeBg: 'bg-teal-500/20',
    activeBorder: 'border-teal-400',
    activeText: 'text-teal-300',
    badgeBg: 'bg-teal-500/15',
    badgeBorder: 'border-teal-500/35',
    badgeText: 'text-teal-300',
    description: 'Feels easier than the grade'
  },
  fair: {
    value: 'fair',
    label: 'Fair',
    shortLabel: 'Fair',
    icon: Scale,
    activeBg: 'bg-sky-500/20',
    activeBorder: 'border-sky-400',
    activeText: 'text-sky-300',
    badgeBg: 'bg-sky-500/15',
    badgeBorder: 'border-sky-500/35',
    badgeText: 'text-sky-300',
    description: 'Accurate for the grade'
  },
  hard: {
    value: 'hard',
    label: 'Hard',
    shortLabel: 'Hard',
    icon: Flame,
    activeBg: 'bg-amber-500/20',
    activeBorder: 'border-amber-400',
    activeText: 'text-amber-300',
    badgeBg: 'bg-amber-500/15',
    badgeBorder: 'border-amber-500/35',
    badgeText: 'text-amber-300',
    description: 'Feels harder than the grade'
  }
};

export const GRADE_OPINION_LIST: GradeOpinionConfig[] = [
  GRADE_OPINION_CONFIG.soft,
  GRADE_OPINION_CONFIG.fair,
  GRADE_OPINION_CONFIG.hard
];

export function normalizeRating(raw?: string | null): ReviewRating | null {
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (lower === 'good' || lower === 'love' || lower === 'like') return 'good';
  if (lower === 'ok' || lower === 'okay' || lower === 'meh') return 'ok';
  if (lower === 'rough' || lower === 'dislike') return 'rough';
  return null;
}

export function normalizeGradeOpinion(raw?: string | null): GradeOpinion | null {
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (lower === 'soft') return 'soft';
  if (lower === 'fair') return 'fair';
  if (lower === 'hard' || lower === 'sandbagged') return 'hard';
  return null;
}

const RATING_PRIORITY_ORDER: readonly ReviewRating[] = ['good', 'ok', 'rough'];
const GRADE_OPINION_PRIORITY_ORDER: readonly GradeOpinion[] = ['hard', 'soft', 'fair'];

export function calcBoulderReviewSummary(reviews: BoulderReview[]): BoulderReviewSummary {
  const ratingCounts: Record<ReviewRating, number> = { good: 0, ok: 0, rough: 0 };
  const gradeOpinionCounts: Record<GradeOpinion, number> = { soft: 0, fair: 0, hard: 0 };

  let totalRatings = 0;
  let totalGradeOpinions = 0;

  for (let i = 0; i < reviews.length; i++) {
    const r = reviews[i];
    const normRating = normalizeRating(r.rating);
    if (normRating) {
      ratingCounts[normRating]++;
      totalRatings++;
    }
    const normGrade = normalizeGradeOpinion(r.grade_opinion);
    if (normGrade) {
      gradeOpinionCounts[normGrade]++;
      totalGradeOpinions++;
    }
  }

  const positivePercentage = totalRatings > 0 ? Math.round((ratingCounts.good / totalRatings) * 100) : null;

  let dominantRating: ReviewRating | null = null;
  let maxRatingCount = 0;
  for (const key of RATING_PRIORITY_ORDER) {
    if (ratingCounts[key] > maxRatingCount) {
      maxRatingCount = ratingCounts[key];
      dominantRating = key;
    }
  }

  let consensusGrade: GradeOpinion | null = null;
  let consensusCount = 0;
  for (const key of GRADE_OPINION_PRIORITY_ORDER) {
    if (gradeOpinionCounts[key] > consensusCount) {
      consensusCount = gradeOpinionCounts[key];
      consensusGrade = key;
    }
  }

  const consensusPercentage =
    totalGradeOpinions > 0 && consensusGrade
      ? Math.round((consensusCount / totalGradeOpinions) * 100)
      : null;

  return {
    totalReviews: reviews.length,
    ratingCounts,
    gradeOpinionCounts,
    totalRatings,
    totalGradeOpinions,
    positivePercentage,
    dominantRating,
    dominantKaomoji: dominantRating ? REVIEW_RATING_CONFIG[dominantRating].kaomoji : null,
    consensusGrade,
    consensusCount,
    consensusPercentage
  };
}

export interface ReviewAnalyticsStats {
  totalReviews: number;
  totalRatings: number;
  totalGradeOpinions: number;
  ratingCounts: Record<ReviewRating, number>;
  gradeOpinionCounts: Record<GradeOpinion, number>;
  ratingPercentages: Record<ReviewRating, number>;
  gradePercentages: Record<GradeOpinion, number>;
  positivePercentage: number | null;
  tendency: 'tough' | 'generous' | 'spot-on' | 'balanced' | 'pending';
  tendencyLabel: string;
  topCrowdPleasers: Array<{ boulder: Boulder; goodCount: number; totalReviews: number }>;
  topSpicyBoulders: Array<{ boulder: Boulder; hardCount: number; totalVotes: number }>;
  topSoftBoulders: Array<{ boulder: Boulder; softCount: number; totalVotes: number }>;
  topRoughBoulders: Array<{ boulder: Boulder; roughCount: number; totalReviews: number }>;
}

interface BoulderReviewAccumulator {
  goodCount: number;
  roughCount: number;
  softCount: number;
  hardCount: number;
  totalReviews: number;
  totalGradeVotes: number;
}

export function computeReviewAnalytics(
  allReviews: BoulderReview[],
  allBoulders: Boulder[],
  filterClimberId?: string | null
): ReviewAnalyticsStats {
  const ratingCounts: Record<ReviewRating, number> = { good: 0, ok: 0, rough: 0 };
  const gradeOpinionCounts: Record<GradeOpinion, number> = { soft: 0, fair: 0, hard: 0 };
  const boulderStatsMap = new Map<string, BoulderReviewAccumulator>();

  let scopedReviewCount = 0;
  let totalRatings = 0;
  let totalGradeOpinions = 0;

  // Single O(R) pass computes both scoped climber stats and gym-wide boulder spotlight stats
  for (let i = 0; i < allReviews.length; i++) {
    const r = allReviews[i];
    const normRating = normalizeRating(r.rating);
    const normGrade = normalizeGradeOpinion(r.grade_opinion);

    if (!filterClimberId || r.user_id === filterClimberId) {
      scopedReviewCount++;
      if (normRating) {
        ratingCounts[normRating]++;
        totalRatings++;
      }
      if (normGrade) {
        gradeOpinionCounts[normGrade]++;
        totalGradeOpinions++;
      }
    }

    let stat = boulderStatsMap.get(r.boulder_id);
    if (!stat) {
      stat = {
        goodCount: 0,
        roughCount: 0,
        softCount: 0,
        hardCount: 0,
        totalReviews: 0,
        totalGradeVotes: 0
      };
      boulderStatsMap.set(r.boulder_id, stat);
    }
    stat.totalReviews++;
    if (normRating === 'good') stat.goodCount++;
    else if (normRating === 'rough') stat.roughCount++;

    if (normGrade) {
      stat.totalGradeVotes++;
      if (normGrade === 'soft') stat.softCount++;
      else if (normGrade === 'hard') stat.hardCount++;
    }
  }

  const ratingPercentages: Record<ReviewRating, number> = {
    good: totalRatings > 0 ? Math.round((ratingCounts.good / totalRatings) * 100) : 0,
    ok: totalRatings > 0 ? Math.round((ratingCounts.ok / totalRatings) * 100) : 0,
    rough: totalRatings > 0 ? Math.round((ratingCounts.rough / totalRatings) * 100) : 0
  };

  const gradePercentages: Record<GradeOpinion, number> = {
    soft: totalGradeOpinions > 0 ? Math.round((gradeOpinionCounts.soft / totalGradeOpinions) * 100) : 0,
    fair: totalGradeOpinions > 0 ? Math.round((gradeOpinionCounts.fair / totalGradeOpinions) * 100) : 0,
    hard: totalGradeOpinions > 0 ? Math.round((gradeOpinionCounts.hard / totalGradeOpinions) * 100) : 0
  };

  const positivePercentage = totalRatings > 0 ? ratingPercentages.good : null;

  let tendency: ReviewAnalyticsStats['tendency'] = 'pending';
  let tendencyLabel = 'Need more votes';

  if (totalGradeOpinions >= 2) {
    const hardRatio = gradeOpinionCounts.hard / totalGradeOpinions;
    const softRatio = gradeOpinionCounts.soft / totalGradeOpinions;
    const fairRatio = gradeOpinionCounts.fair / totalGradeOpinions;

    if (hardRatio >= 0.45 && gradeOpinionCounts.hard > gradeOpinionCounts.soft) {
      tendency = 'tough';
      tendencyLabel = `Tough Grader (${gradePercentages.hard}% Hard)`;
    } else if (softRatio >= 0.45 && gradeOpinionCounts.soft > gradeOpinionCounts.hard) {
      tendency = 'generous';
      tendencyLabel = `Generous Touch (${gradePercentages.soft}% Soft)`;
    } else if (fairRatio >= 0.5) {
      tendency = 'spot-on';
      tendencyLabel = `Spot-On Judge (${gradePercentages.fair}% Fair)`;
    } else {
      tendency = 'balanced';
      tendencyLabel = 'Balanced Consensus';
    }
  }

  const activeBouldersMap = new Map<string, Boulder>();
  for (let i = 0; i < allBoulders.length; i++) {
    const b = allBoulders[i];
    if (!b.is_archived) activeBouldersMap.set(b.id, b);
  }

  const topCrowdPleasers: ReviewAnalyticsStats['topCrowdPleasers'] = [];
  const topSpicyBoulders: ReviewAnalyticsStats['topSpicyBoulders'] = [];
  const topSoftBoulders: ReviewAnalyticsStats['topSoftBoulders'] = [];
  const topRoughBoulders: ReviewAnalyticsStats['topRoughBoulders'] = [];

  for (const [boulderId, stats] of boulderStatsMap.entries()) {
    const boulder = activeBouldersMap.get(boulderId);
    if (!boulder) continue;

    if (stats.goodCount > 0) {
      topCrowdPleasers.push({ boulder, goodCount: stats.goodCount, totalReviews: stats.totalReviews });
    }
    if (stats.hardCount > 0) {
      topSpicyBoulders.push({ boulder, hardCount: stats.hardCount, totalVotes: stats.totalGradeVotes });
    }
    if (stats.softCount > 0) {
      topSoftBoulders.push({ boulder, softCount: stats.softCount, totalVotes: stats.totalGradeVotes });
    }
    if (stats.roughCount > 0) {
      topRoughBoulders.push({ boulder, roughCount: stats.roughCount, totalReviews: stats.totalReviews });
    }
  }

  topCrowdPleasers.sort((a, b) => b.goodCount - a.goodCount || b.totalReviews - a.totalReviews);
  topSpicyBoulders.sort((a, b) => b.hardCount - a.hardCount || b.totalVotes - a.totalVotes);
  topSoftBoulders.sort((a, b) => b.softCount - a.softCount || b.totalVotes - a.totalVotes);
  topRoughBoulders.sort((a, b) => b.roughCount - a.roughCount || b.totalReviews - a.totalReviews);

  return {
    totalReviews: scopedReviewCount,
    totalRatings,
    totalGradeOpinions,
    ratingCounts,
    gradeOpinionCounts,
    ratingPercentages,
    gradePercentages,
    positivePercentage,
    tendency,
    tendencyLabel,
    topCrowdPleasers: topCrowdPleasers.slice(0, 3),
    topSpicyBoulders: topSpicyBoulders.slice(0, 3),
    topSoftBoulders: topSoftBoulders.slice(0, 3),
    topRoughBoulders: topRoughBoulders.slice(0, 3)
  };
}
