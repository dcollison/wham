import type { Attempt, AttemptStatus, Boulder, Grade, Gym, GymArea } from '../types';
import {
  getGradeIndex,
  groupAttemptsByBoulder,
  indexById,
  isSendStatus
} from './domainUtils';
import { computeClimberRating, type ClimberRating, type EloDemarcation } from './ratingEngine';
import {
  computeAreaResetInfoMap,
  getBoulderAgeInfo,
  type ResetAgeInfo
} from './resetStatus';
import { isWinterSeriesAreaId } from './winterSeries';

/** Minimum number of OTHER crewmates who sent a climb to trigger peer-pressure target. */
export const CREW_PRESSURE_MIN_SENDS = 2;

/** Walls 8+ weeks (56 days) old surface active projects as "Last Chance Before Reset". */
export const LAST_CHANCE_THRESHOLD_DAYS = 56;

export interface SmartTargetBoulder {
  boulder: Boulder;
  areaId: string;
  areaName: string;
  gymId: string;
  gymName: string;
  displayOrder: number;
  crewSendCount: number;
  crewSenders: string[];
  userStatus: AttemptStatus | 'untried';
  userAttempts: number;
  wallAgeDays: number;
  wallWeeksOld: number;
}

export interface EloUnlockTarget {
  rating: ClimberRating;
  currentLevel: EloDemarcation;
  nextLevel: EloDemarcation;
  targetMinGrade: Grade;
  /** Upper feasible grade bound for wall suggestions & Filter handoff (exact target grade when available, else at most +1). */
  targetMaxGrade: Grade;
  targetGradeLabel: string;
  depthNeeded: number;
  pointsNeeded: number;
  isDepthGated: boolean;
  headline: string;
  wallSummary: string;
  matchingGymId: string | null;
  matchingGymName: string | null;
  totalMatchingInGym: number;
  totalMatchingAllGyms: number;
  suggestedClimbs: SmartTargetBoulder[];
  allMatchingClimbs: SmartTargetBoulder[];
}

/**
 * Returns distinct user IDs (excluding `excludeUserId`) who topped the boulder.
 */
export function getDistinctCrewSenders(
  attemptsForBoulder: readonly Attempt[],
  excludeUserId?: string
): string[] {
  const senders = new Set<string>();
  for (let i = 0; i < attemptsForBoulder.length; i++) {
    const a = attemptsForBoulder[i];
    if (!isSendStatus(a.status)) continue;
    if (excludeUserId && a.user_id === excludeUserId) continue;
    senders.add(a.user_id);
  }
  return Array.from(senders);
}

/**
 * True when an active boulder has been sent by at least `minCrewSends` (default 2)
 * other crewmates and NOT topped yet by `userId`.
 */
export function isCrewSentUnsent(
  boulder: Pick<Boulder, 'is_archived'>,
  userId: string | undefined,
  attemptsForBoulder: readonly Attempt[],
  minCrewSends: number = CREW_PRESSURE_MIN_SENDS
): boolean {
  if (boulder.is_archived || !userId) return false;
  let crewSenders: Set<string> | null = null;
  for (let i = 0; i < attemptsForBoulder.length; i++) {
    const a = attemptsForBoulder[i];
    if (!isSendStatus(a.status)) continue;
    if (a.user_id === userId) return false;
    if (!crewSenders) crewSenders = new Set<string>();
    crewSenders.add(a.user_id);
  }
  return (crewSenders?.size ?? 0) >= minCrewSends;
}

/**
 * Resolves the wall age (in days/weeks) for a boulder, preferring the sector's
 * oldest active climb age (since walls reset per sector) and falling back to boulder age.
 */
export function getWallAgeForBoulder(
  boulder: Pick<Boulder, 'area_id' | 'date_added'>,
  areaResetInfoMap?: ReadonlyMap<string, ResetAgeInfo>,
  nowMs: number = Date.now()
): ResetAgeInfo {
  const areaInfo = areaResetInfoMap?.get(boulder.area_id);
  if (areaInfo) return areaInfo;
  return getBoulderAgeInfo(boulder.date_added, nowMs);
}

/**
 * True when an active boulder is an active project (`status === 'attempted'`)
 * on a wall 8+ weeks (56+ days) old.
 */
export function isLastChanceProject(
  boulder: Pick<Boulder, 'area_id' | 'date_added' | 'is_archived'>,
  userAttempt: Pick<Attempt, 'status'> | undefined,
  areaResetInfoMap?: ReadonlyMap<string, ResetAgeInfo>,
  nowMs: number = Date.now()
): boolean {
  if (boulder.is_archived) return false;
  if (!userAttempt || userAttempt.status !== 'attempted') return false;
  const ageInfo = getWallAgeForBoulder(boulder, areaResetInfoMap, nowMs);
  return ageInfo.ageDays >= LAST_CHANCE_THRESHOLD_DAYS;
}

function buildFallbackDisplayOrderMap(boulders: readonly Boulder[]): Map<string, number> {
  const byArea = new Map<string, Boulder[]>();
  for (let i = 0; i < boulders.length; i++) {
    const b = boulders[i];
    if (b.is_archived) continue;
    const list = byArea.get(b.area_id);
    if (list) list.push(b);
    else byArea.set(b.area_id, [b]);
  }
  const map = new Map<string, number>();
  for (const list of byArea.values()) {
    list.sort(
      (a, b) => a.position_order - b.position_order || (a.comp_number ?? 0) - (b.comp_number ?? 0)
    );
    for (let i = 0; i < list.length; i++) {
      map.set(list[i].id, i + 1);
    }
  }
  return map;
}

function resolveUserAttemptForBoulder(
  attemptsForBoulder: readonly Attempt[],
  userId: string
): Attempt | undefined {
  let best: Attempt | undefined;
  for (let i = 0; i < attemptsForBoulder.length; i++) {
    const a = attemptsForBoulder[i];
    if (a.user_id !== userId) continue;
    if (!best) {
      best = a;
    } else if (isSendStatus(a.status) && !isSendStatus(best.status)) {
      best = a;
    } else if (a.status === 'attempted' && (best.status as string) === 'untried') {
      best = a;
    }
  }
  return best;
}

function buildSmartTargetItem(params: {
  boulder: Boulder;
  userId: string;
  userAttempt?: Attempt;
  attemptsForBoulder: readonly Attempt[];
  areasById: ReadonlyMap<string, GymArea>;
  gymsById: ReadonlyMap<string, Gym>;
  displayOrderByBoulderId: ReadonlyMap<string, number>;
  areaResetInfoMap: ReadonlyMap<string, ResetAgeInfo>;
  nowMs: number;
}): SmartTargetBoulder {
  const {
    boulder,
    userId,
    userAttempt,
    attemptsForBoulder,
    areasById,
    gymsById,
    displayOrderByBoulderId,
    areaResetInfoMap,
    nowMs
  } = params;

  const area = areasById.get(boulder.area_id);
  const gym = gymsById.get(boulder.gym_id);
  const crewSenders = getDistinctCrewSenders(attemptsForBoulder, userId);
  const wallAge = getWallAgeForBoulder(boulder, areaResetInfoMap, nowMs);
  const displayOrder =
    boulder.comp_number ??
    displayOrderByBoulderId.get(boulder.id) ??
    boulder.display_order ??
    Math.round(boulder.position_order);

  const normalizedStatus: AttemptStatus | 'untried' =
    userAttempt && (userAttempt.status as string) !== 'untried' ? userAttempt.status : 'untried';

  return {
    boulder,
    areaId: boulder.area_id,
    areaName: area?.name || 'Wall Sector',
    gymId: boulder.gym_id,
    gymName: gym?.name || 'Gym',
    displayOrder,
    crewSendCount: crewSenders.length,
    crewSenders,
    userStatus: normalizedStatus,
    userAttempts: normalizedStatus === 'untried' ? 0 : userAttempt?.attempt_count ?? 0,
    wallAgeDays: wallAge.ageDays,
    wallWeeksOld: wallAge.weeksOld
  };
}

export interface ComputeEloUnlockTargetParams {
  userId?: string;
  attempts: readonly Attempt[];
  boulders: readonly Boulder[];
  areas: readonly GymArea[];
  gyms: readonly Gym[];
  currentGymId?: string | null;
  rating?: ClimberRating;
  attemptsByBoulder?: ReadonlyMap<string, Attempt[]>;
  displayOrderByBoulderId?: ReadonlyMap<string, number>;
  areaResetInfoMap?: ReadonlyMap<string, ResetAgeInfo>;
  now?: Date;
}

/**
 * Connects Wham's Elo tier & pyramid-depth coaching directly to real unsent active
 * non-comp climbs currently set on the wall.
 */
export function computeEloUnlockTarget(
  params: ComputeEloUnlockTargetParams
): EloUnlockTarget | null {
  const {
    userId,
    attempts,
    boulders,
    areas,
    gyms,
    currentGymId,
    now = new Date()
  } = params;

  if (!userId) return null;

  const rating =
    params.rating ??
    computeClimberRating(userId, attempts as Attempt[], boulders as Boulder[], undefined, now);

  if (!rating.nextLevel) return null;

  const nextLevel = rating.nextLevel;
  const resolvedGradeIdx = getGradeIndex(nextLevel.gradeEquivalent);
  const targetMinGrade: Grade =
    resolvedGradeIdx >= 0 ? (nextLevel.gradeEquivalent as Grade) : 'V10+';
  const minGradeIdx = getGradeIndex(targetMinGrade);
  const targetGradeLabel = targetMinGrade.endsWith('+') ? targetMinGrade : `${targetMinGrade}+`;

  const depthNeeded = rating.depthNeededForNextLevel ?? 0;
  const pointsNeeded = rating.pointsToNextLevel;
  const isDepthGated =
    rating.sendsCount > 0 &&
    depthNeeded > 0 &&
    (pointsNeeded <= 1 || (rating.rawElo !== undefined && rating.rawElo >= nextLevel.minElo));

  let headline: string;
  if (rating.sendsCount === 0) {
    headline =
      depthNeeded <= 1
        ? `Log your first ${targetGradeLabel} send toward ${nextLevel.title}`
        : `Log ${depthNeeded} ${targetGradeLabel} sends toward ${nextLevel.title}`;
  } else if (isDepthGated) {
    headline =
      depthNeeded === 1
        ? `1 more ${targetGradeLabel} unlocks ${nextLevel.title}`
        : `${depthNeeded} more ${targetGradeLabel} sends unlock ${nextLevel.title}`;
  } else if (depthNeeded > 0) {
    headline = `${depthNeeded} more ${targetGradeLabel} (+${pointsNeeded.toLocaleString()} pts) for ${nextLevel.title}`;
  } else {
    headline = `+${pointsNeeded.toLocaleString()} pts unlocks ${nextLevel.title}`;
  }

  const areasById = indexById(areas);
  const gymsById = indexById(gyms);
  const attemptsByBoulder = params.attemptsByBoulder ?? groupAttemptsByBoulder(attempts);
  const displayOrderByBoulderId =
    params.displayOrderByBoulderId ?? buildFallbackDisplayOrderMap(boulders);
  const nowMs = now.getTime();
  const areaResetInfoMap =
    params.areaResetInfoMap ?? computeAreaResetInfoMap(boulders as Boulder[], nowMs);

  const exactMatches: SmartTargetBoulder[] = [];
  const stretchMatches: SmartTargetBoulder[] = [];

  for (let i = 0; i < boulders.length; i++) {
    const b = boulders[i];
    if (b.is_archived || b.is_comp) continue;
    const area = areasById.get(b.area_id);
    if (area?.is_comp_wall || isWinterSeriesAreaId(b.area_id)) continue;

    const gradeIdx = getGradeIndex(b.grade);
    // Keep targets realistic: prefer exact target grade (e.g. V4 for Solid V4),
    // and only fall back to +1 grade (e.g. V5) if zero unsent target-grade climbs exist.
    // Never suggest +2 or harder climbs (V6/V7/V8+ for a V4 unlock).
    if (gradeIdx < minGradeIdx || gradeIdx > minGradeIdx + 1) continue;

    const bAttempts = attemptsByBoulder.get(b.id) ?? [];
    const userAttempt = resolveUserAttemptForBoulder(bAttempts, userId);
    if (userAttempt && isSendStatus(userAttempt.status)) continue;

    const item = buildSmartTargetItem({
      boulder: b,
      userId,
      userAttempt,
      attemptsForBoulder: bAttempts,
      areasById,
      gymsById,
      displayOrderByBoulderId,
      areaResetInfoMap,
      nowMs
    });

    if (gradeIdx === minGradeIdx) {
      exactMatches.push(item);
    } else {
      stretchMatches.push(item);
    }
  }

  const sortTargets = (list: SmartTargetBoulder[]): SmartTargetBoulder[] =>
    list.sort((a, b) => {
      // 1. Closest to target grade first (exact target grade always ahead of +1 fallback)
      const aGradeDiff = getGradeIndex(a.boulder.grade) - minGradeIdx;
      const bGradeDiff = getGradeIndex(b.boulder.grade) - minGradeIdx;
      if (aGradeDiff !== bGradeDiff) return aGradeDiff - bGradeDiff;

      // 2. Active projects first (closest to sending)
      const aProj = a.userStatus === 'attempted' ? 1 : 0;
      const bProj = b.userStatus === 'attempted' ? 1 : 0;
      if (bProj !== aProj) return bProj - aProj;

      // 3. More crew sends first (proven beta available)
      if (b.crewSendCount !== a.crewSendCount) return b.crewSendCount - a.crewSendCount;

      // 4. Area sort order, then clockwise display order
      const aAreaSort = areasById.get(a.areaId)?.sort_order ?? 999;
      const bAreaSort = areasById.get(b.areaId)?.sort_order ?? 999;
      if (aAreaSort !== bAreaSort) return aAreaSort - bAreaSort;

      return a.displayOrder - b.displayOrder;
    });

  // Prefer exact target grade whenever any unsent climbs exist at that grade;
  // only fall back to +1 grade (never +2+) when zero unsent climbs exist at targetMinGrade.
  const pickBestGym = (pool: readonly SmartTargetBoulder[]): string | null => {
    if (currentGymId && pool.some((m) => m.gymId === currentGymId)) {
      return currentGymId;
    }
    if (pool.length === 0) return null;
    const countsByGym = new Map<string, number>();
    for (let i = 0; i < pool.length; i++) {
      const gId = pool[i].gymId;
      countsByGym.set(gId, (countsByGym.get(gId) ?? 0) + 1);
    }
    let bestGym: string | null = null;
    let bestCount = -1;
    for (const [gId, count] of countsByGym.entries()) {
      if (count > bestCount) {
        bestCount = count;
        bestGym = gId;
      }
    }
    return bestGym;
  };

  const activePool = exactMatches.length > 0 ? exactMatches : stretchMatches;
  const matchingGymId = pickBestGym(activePool);
  const gymMatches = matchingGymId
    ? sortTargets(activePool.filter((m) => m.gymId === matchingGymId))
    : [];
  const allSorted = sortTargets([...activePool]);
  const matchingGymName = matchingGymId ? gymsById.get(matchingGymId)?.name ?? null : null;

  const targetMaxGrade: Grade =
    gymMatches.length > 0
      ? gymMatches[gymMatches.length - 1].boulder.grade
      : targetMinGrade;

  let wallSummary: string;
  if (gymMatches.length === 0) {
    wallSummary = `No unsent ${targetGradeLabel} currently set`;
  } else {
    const firstGrade = gymMatches[0].boulder.grade;
    const allSameGrade = gymMatches.every((m) => m.boulder.grade === firstGrade);
    const gradePhrase =
      allSameGrade && !firstGrade.endsWith('+')
        ? gymMatches.length === 1
          ? firstGrade
          : `${firstGrade}s`
        : targetGradeLabel;
    wallSummary = matchingGymName
      ? `${gymMatches.length} unsent ${gradePhrase} at ${matchingGymName}`
      : `${gymMatches.length} unsent ${gradePhrase} on the wall`;
  }

  return {
    rating,
    currentLevel: rating.currentLevel,
    nextLevel,
    targetMinGrade,
    targetMaxGrade,
    targetGradeLabel,
    depthNeeded,
    pointsNeeded,
    isDepthGated,
    headline,
    wallSummary,
    matchingGymId,
    matchingGymName,
    totalMatchingInGym: gymMatches.length,
    totalMatchingAllGyms: allSorted.length,
    suggestedClimbs: gymMatches,
    allMatchingClimbs: allSorted
  };
}

export interface ComputeSmartListParams {
  userId?: string;
  boulders: readonly Boulder[];
  areas: readonly GymArea[];
  gyms: readonly Gym[];
  attempts?: readonly Attempt[];
  attemptsByBoulder?: ReadonlyMap<string, Attempt[]>;
  displayOrderByBoulderId?: ReadonlyMap<string, number>;
  areaResetInfoMap?: ReadonlyMap<string, ResetAgeInfo>;
  currentGymId?: string | null;
  minCrewSends?: number;
  nowMs?: number;
}

/**
 * Returns active climbs sent by 2+ crewmates that `userId` hasn't topped yet,
 * prioritized by current gym, crew send count, active projects, and clockwise order.
 */
export function computeCrewSentUnsentTargets(
  params: ComputeSmartListParams
): SmartTargetBoulder[] {
  const {
    userId,
    boulders,
    areas,
    gyms,
    currentGymId,
    minCrewSends = CREW_PRESSURE_MIN_SENDS,
    nowMs = Date.now()
  } = params;

  if (!userId) return [];

  const areasById = indexById(areas);
  const gymsById = indexById(gyms);
  const attemptsByBoulder =
    params.attemptsByBoulder ?? groupAttemptsByBoulder(params.attempts ?? []);
  const displayOrderByBoulderId =
    params.displayOrderByBoulderId ?? buildFallbackDisplayOrderMap(boulders);
  const areaResetInfoMap =
    params.areaResetInfoMap ?? computeAreaResetInfoMap(boulders as Boulder[], nowMs);

  const results: SmartTargetBoulder[] = [];
  for (let i = 0; i < boulders.length; i++) {
    const b = boulders[i];
    if (b.is_archived) continue;
    const bAttempts = attemptsByBoulder.get(b.id) ?? [];
    if (!isCrewSentUnsent(b, userId, bAttempts, minCrewSends)) continue;

    const userAttempt = resolveUserAttemptForBoulder(bAttempts, userId);
    results.push(
      buildSmartTargetItem({
        boulder: b,
        userId,
        userAttempt,
        attemptsForBoulder: bAttempts,
        areasById,
        gymsById,
        displayOrderByBoulderId,
        areaResetInfoMap,
        nowMs
      })
    );
  }

  return results.sort((a, b) => {
    if (currentGymId) {
      const aInGym = a.gymId === currentGymId ? 1 : 0;
      const bInGym = b.gymId === currentGymId ? 1 : 0;
      if (bInGym !== aInGym) return bInGym - aInGym;
    }
    if (b.crewSendCount !== a.crewSendCount) return b.crewSendCount - a.crewSendCount;
    const aProj = a.userStatus === 'attempted' ? 1 : 0;
    const bProj = b.userStatus === 'attempted' ? 1 : 0;
    if (bProj !== aProj) return bProj - aProj;
    return a.displayOrder - b.displayOrder;
  });
}

/**
 * Surfaces active projects (`status === 'attempted'`) on walls 8+ weeks (56+ days) old,
 * sorted with current gym & oldest walls (soonest reset) first.
 */
export function computeLastChanceProjects(
  params: ComputeSmartListParams
): SmartTargetBoulder[] {
  const { userId, boulders, areas, gyms, currentGymId, nowMs = Date.now() } = params;
  if (!userId) return [];

  const areasById = indexById(areas);
  const gymsById = indexById(gyms);
  const attemptsByBoulder =
    params.attemptsByBoulder ?? groupAttemptsByBoulder(params.attempts ?? []);
  const displayOrderByBoulderId =
    params.displayOrderByBoulderId ?? buildFallbackDisplayOrderMap(boulders);
  const areaResetInfoMap =
    params.areaResetInfoMap ?? computeAreaResetInfoMap(boulders as Boulder[], nowMs);

  const results: SmartTargetBoulder[] = [];
  for (let i = 0; i < boulders.length; i++) {
    const b = boulders[i];
    if (b.is_archived) continue;
    const bAttempts = attemptsByBoulder.get(b.id) ?? [];
    const userAttempt = resolveUserAttemptForBoulder(bAttempts, userId);
    if (!isLastChanceProject(b, userAttempt, areaResetInfoMap, nowMs)) continue;

    results.push(
      buildSmartTargetItem({
        boulder: b,
        userId,
        userAttempt,
        attemptsForBoulder: bAttempts,
        areasById,
        gymsById,
        displayOrderByBoulderId,
        areaResetInfoMap,
        nowMs
      })
    );
  }

  return results.sort((a, b) => {
    if (currentGymId) {
      const aInGym = a.gymId === currentGymId ? 1 : 0;
      const bInGym = b.gymId === currentGymId ? 1 : 0;
      if (bInGym !== aInGym) return bInGym - aInGym;
    }
    if (b.wallAgeDays !== a.wallAgeDays) return b.wallAgeDays - a.wallAgeDays;
    if (b.userAttempts !== a.userAttempts) return b.userAttempts - a.userAttempts;
    return getGradeIndex(b.boulder.grade) - getGradeIndex(a.boulder.grade) || a.displayOrder - b.displayOrder;
  });
}
