import type { Attempt, Boulder, BoulderReview, Comment, Gym, GymArea } from '../../types';
import { groupAttemptsByBoulder, groupBy, indexById } from '../../lib/domainUtils';
import { isWinterSeriesAreaId } from '../../lib/winterSeries';
import type { GymIndexes } from './types';

export const EMPTY_BOULDERS: Boulder[] = [];
export const EMPTY_AREAS: GymArea[] = [];
export const EMPTY_ATTEMPTS: Attempt[] = [];
export const EMPTY_COMMENTS: Comment[] = [];
export const EMPTY_REVIEWS: BoulderReview[] = [];

export function makeAttemptUserKey(boulderId: string, userId: string): string {
  return `${boulderId}:${userId}`;
}

function compareBouldersClockwise(a: Boulder, b: Boulder): number {
  return a.position_order - b.position_order || (a.comp_number ?? 0) - (b.comp_number ?? 0);
}

export function buildAreaIndexes(areas: readonly GymArea[]): {
  areasById: Map<string, GymArea>;
  areasByGym: Map<string, GymArea[]>;
} {
  const areasById = indexById(areas);
  const areasByGym = groupBy(areas, (a) => a.gym_id);
  for (const bucket of areasByGym.values()) {
    bucket.sort((a, b) => a.sort_order - b.sort_order);
  }
  return { areasById, areasByGym };
}

export function buildBoulderIndexes(boulders: readonly Boulder[]): {
  bouldersById: Map<string, Boulder>;
  bouldersByArea: Map<string, Boulder[]>;
  displayOrderByBoulderId: Map<string, number>;
} {
  const bouldersByArea = groupBy(boulders, (b) => b.area_id);
  const displayOrderByBoulderId = new Map<string, number>();
  const bouldersById = new Map<string, Boulder>();

  for (const bucket of bouldersByArea.values()) {
    bucket.sort(compareBouldersClockwise);
    let activeOrder = 0;
    for (let i = 0; i < bucket.length; i++) {
      const b = bucket[i];
      if (!b.is_archived) {
        activeOrder += 1;
        displayOrderByBoulderId.set(b.id, activeOrder);
        // Enrich bouldersById with clockwise 1-based display_order so modals and feeds
        // always show the exact same climb # as the wall card list.
        bouldersById.set(b.id, b.display_order === activeOrder ? b : { ...b, display_order: activeOrder });
      } else {
        bouldersById.set(b.id, b);
      }
    }
  }

  return { bouldersById, bouldersByArea, displayOrderByBoulderId };
}

export function buildAttemptIndexes(attempts: readonly Attempt[]): {
  attemptsByBoulder: Map<string, Attempt[]>;
  attemptsByBoulderUser: Map<string, Attempt>;
} {
  const attemptsByBoulder = groupAttemptsByBoulder(attempts);
  const attemptsByBoulderUser = new Map<string, Attempt>();
  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    attemptsByBoulderUser.set(makeAttemptUserKey(attempt.boulder_id, attempt.user_id), attempt);
  }
  return { attemptsByBoulder, attemptsByBoulderUser };
}

export function buildCommentIndexes(comments: readonly Comment[]): Map<string, Comment[]> {
  return groupBy(comments, (c) => c.boulder_id);
}

export function buildReviewIndexes(reviews: readonly BoulderReview[]): Map<string, BoulderReview[]> {
  return groupBy(reviews, (r) => r.boulder_id);
}

/**
 * Builds O(1) lookup Maps for boulders, areas, attempts, comments, and reviews.
 * - `bouldersByArea` buckets are pre-sorted clockwise by `position_order` (then `comp_number`).
 * - `areasByGym` buckets are pre-sorted by `sort_order`.
 */
export function buildGymIndexes(params: {
  areas: readonly GymArea[];
  boulders: readonly Boulder[];
  attempts: readonly Attempt[];
  comments: readonly Comment[];
  reviews: readonly BoulderReview[];
}): GymIndexes {
  const { areas, boulders, attempts, comments, reviews } = params;

  return {
    ...buildBoulderIndexes(boulders),
    ...buildAreaIndexes(areas),
    ...buildAttemptIndexes(attempts),
    commentsByBoulder: buildCommentIndexes(comments),
    reviewsByBoulder: buildReviewIndexes(reviews)
  };
}

/**
 * Computes the clockwise-ordered active (or all, when `showArchived`) boulders
 * for the current area (or across all non-Winter-Series areas in the current gym),
 * enriched with 1-based `display_order` and `adjacent_prev` / `adjacent_next` links.
 */
export function computeOrderedActiveBoulders(params: {
  currentGym: Gym | null;
  currentArea: GymArea | null;
  showArchived: boolean;
  boulders: readonly Boulder[];
  bouldersByArea: ReadonlyMap<string, Boulder[]>;
  areasByGym: ReadonlyMap<string, GymArea[]>;
}): Boulder[] {
  const { currentGym, currentArea, showArchived, boulders, bouldersByArea, areasByGym } = params;
  if (!currentGym) return EMPTY_BOULDERS;

  const ordered: Boulder[] = [];

  if (currentArea) {
    const areaBucket = bouldersByArea.get(currentArea.id) ?? EMPTY_BOULDERS;
    for (let i = 0; i < areaBucket.length; i++) {
      const b = areaBucket[i];
      if (b.gym_id === currentGym.id && (showArchived || !b.is_archived)) {
        ordered.push(b);
      }
    }
  } else {
    const gymAreas = areasByGym.get(currentGym.id) ?? EMPTY_AREAS;
    const seenAreaIds = new Set<string>();

    for (let aIdx = 0; aIdx < gymAreas.length; aIdx++) {
      const area = gymAreas[aIdx];
      seenAreaIds.add(area.id);
      if (isWinterSeriesAreaId(area.id)) continue;
      const areaBucket = bouldersByArea.get(area.id);
      if (!areaBucket) continue;
      for (let i = 0; i < areaBucket.length; i++) {
        const b = areaBucket[i];
        if (b.gym_id === currentGym.id && (showArchived || !b.is_archived)) {
          ordered.push(b);
        }
      }
    }

    // Fallback: include any gym boulders whose area_id isn't in `areas` (e.g., partial cache)
    const orphanBoulders: Boulder[] = [];
    for (let i = 0; i < boulders.length; i++) {
      const b = boulders[i];
      if (
        b.gym_id === currentGym.id &&
        !seenAreaIds.has(b.area_id) &&
        !isWinterSeriesAreaId(b.area_id) &&
        (showArchived || !b.is_archived)
      ) {
        orphanBoulders.push(b);
      }
    }
    if (orphanBoulders.length > 0) {
      orphanBoulders.sort(compareBouldersClockwise);
      ordered.push(...orphanBoulders);
    }
  }

  // Enrich with sequential 1-based order within each area and same-area adjacent links
  const areaCounters = new Map<string, number>();
  return ordered.map((boulder, index) => {
    const currentAreaCount = (areaCounters.get(boulder.area_id) || 0) + 1;
    areaCounters.set(boulder.area_id, currentAreaCount);

    const prevBoulder =
      index > 0 && ordered[index - 1].area_id === boulder.area_id ? ordered[index - 1] : null;
    const nextBoulder =
      index < ordered.length - 1 && ordered[index + 1].area_id === boulder.area_id
        ? ordered[index + 1]
        : null;

    return {
      ...boulder,
      display_order: currentAreaCount,
      adjacent_prev: prevBoulder
        ? {
            hold_colour: prevBoulder.hold_colour,
            grade: prevBoulder.grade,
            is_comp: prevBoulder.is_comp,
            comp_number: prevBoulder.comp_number
          }
        : null,
      adjacent_next: nextBoulder
        ? {
            hold_colour: nextBoulder.hold_colour,
            grade: nextBoulder.grade,
            is_comp: nextBoulder.is_comp,
            comp_number: nextBoulder.comp_number
          }
        : null
    };
  });
}
