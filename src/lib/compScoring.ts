import { Boulder, Attempt, Profile, Gym, Grade } from '../types';
import {
  areCompStandingsTiedBase,
  assignCompetitionRanks,
  compareCompStandingsBase,
  formatMonthKey,
  formatMonthLabels,
  getDaysRemainingInMonth,
  getGradeIndex,
  getMonthDateBounds,
  groupAttemptsByMonth,
  indexById,
  isEffectiveFlash,
  isSendStatus
} from './domainUtils';

/**
 * Standard bouldering competition base point values per grade.
 * Scales intuitively with difficulty.
 */
export const GRADE_BASE_POINTS: Record<Grade, number> = {
  VB: 50,
  V0: 100,
  V1: 200,
  V2: 300,
  V3: 400,
  V4: 500,
  V5: 600,
  V6: 700,
  V7: 800,
  V8: 900,
  V9: 1000,
  'V10+': 1200
};

/**
 * Flash bonus multiplier: +25% bonus points on first-try sends
 */
export const FLASH_BONUS_MULTIPLIER = 0.25;

export interface BoulderCompResult {
  boulder: Boulder;
  grade: Grade;
  basePoints: number;
  flashBonus: number;
  totalPoints: number;
  isFlash: boolean;
  attemptsCount: number;
  loggedAt?: string;
}

export interface ClimberCompStanding {
  climber: Profile;
  rank: number;
  totalPoints: number;
  basePoints: number;
  flashBonusPoints: number;
  topsCount: number;
  flashesCount: number;
  attemptsOnTops: number;
  hardestSend: Grade | null;
  pointsPercentage: number; // % of total available points in this gym
  completionPercentage: number; // % of total active boulders topped
  toppedBoulders: BoulderCompResult[];
}

export interface CompMonthInfo {
  key: string; // '2026-09'
  year: number;
  month: number; // 1-12
  label: string; // 'September 2026'
  shortLabel: string; // 'Sep 2026'
  isCurrent: boolean;
  daysRemaining?: number;
}

export interface GymCompLeaderboardData {
  gymId: string;
  gymName: string;
  activeBouldersCount: number;
  totalPossiblePoints: number; // Maximum possible points if all active boulders are flashed
  totalBasePoints: number; // Maximum base points if all active boulders are topped
  standings: ClimberCompStanding[];
  monthInfo?: CompMonthInfo;
  isMonthly: boolean;
}

export interface MonthlyHallOfFameEntry {
  month: CompMonthInfo;
  champion: ClimberCompStanding | null;
  runnersUp: ClimberCompStanding[];
  totalTops: number;
  totalParticipants: number;
}

function buildCompMonthInfo(
  year: number,
  month: number,
  currentMonth: CompMonthInfo,
  keyOverride?: string
): CompMonthInfo {
  const key = keyOverride ?? formatMonthKey(year, month);
  const isCurrent = key === currentMonth.key;
  const { label, shortLabel } = formatMonthLabels(year, month);
  return {
    key,
    year,
    month,
    label,
    shortLabel,
    isCurrent,
    daysRemaining: isCurrent ? currentMonth.daysRemaining : undefined
  };
}

/**
 * Get info for the current calendar month
 */
export function getCurrentCompMonth(): CompMonthInfo {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const { label, shortLabel } = formatMonthLabels(year, month);

  return {
    key: formatMonthKey(year, month),
    year,
    month,
    label,
    shortLabel,
    isCurrent: true,
    daysRemaining: getDaysRemainingInMonth(now)
  };
}

/**
 * Extract all distinct calendar months containing attempts, ordered newest first.
 * Always includes the current month.
 */
export function getAvailableCompMonths(attempts: Attempt[]): CompMonthInfo[] {
  const current = getCurrentCompMonth();
  const monthMap = new Map<string, { year: number; month: number }>();
  monthMap.set(current.key, { year: current.year, month: current.month });

  for (let i = 0; i < attempts.length; i++) {
    const loggedAt = attempts[i].logged_at;
    if (!loggedAt) continue;
    const d = new Date(loggedAt);
    if (Number.isNaN(d.getTime())) continue;
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const key = formatMonthKey(year, month);
    if (!monthMap.has(key)) {
      monthMap.set(key, { year, month });
    }
  }

  const sortedKeys = Array.from(monthMap.keys()).sort().reverse();
  return sortedKeys.map((key) => {
    const { year, month } = monthMap.get(key)!;
    return buildCompMonthInfo(year, month, current, key);
  });
}

/**
 * Calculate comp points for a single boulder send.
 */
export function calculateBoulderCompPoints(
  grade: Grade,
  isFlash: boolean
): { basePoints: number; flashBonus: number; totalPoints: number } {
  const basePoints = GRADE_BASE_POINTS[grade] ?? 100;
  const flashBonus = isFlash ? Math.round(basePoints * FLASH_BONUS_MULTIPLIER) : 0;
  return {
    basePoints,
    flashBonus,
    totalPoints: basePoints + flashBonus
  };
}

interface GymBoulderIndex {
  gymName: string;
  gymBoulderMap: Map<string, Boulder>;
  nonArchivedGymBoulders: Boulder[];
}

function buildGymBoulderIndex(gymId: string, gyms: Gym[], boulders: Boulder[]): GymBoulderIndex {
  const gymObj = gyms.find((g) => g.id === gymId);
  const gymName = gymId === 'all' ? 'All Gyms' : (gymObj?.name || 'Current Gym');

  const gymBoulderMap = new Map<string, Boulder>();
  const nonArchivedGymBoulders: Boulder[] = [];

  for (let i = 0; i < boulders.length; i++) {
    const b = boulders[i];
    if ((gymId !== 'all' && b.gym_id !== gymId) || b.is_comp) continue;
    gymBoulderMap.set(b.id, b);
    if (!b.is_archived) {
      nonArchivedGymBoulders.push(b);
    }
  }

  return { gymName, gymBoulderMap, nonArchivedGymBoulders };
}

/**
 * Core O(A + B + C log C) leaderboard computation operating on pre-indexed gym boulders
 * and pre-scoped attempts.
 */
function computeLeaderboardFromScopedData(
  gymId: string,
  index: GymBoulderIndex,
  attemptsToScore: Attempt[],
  climbers: Profile[],
  isMonthly: boolean,
  monthInfo: CompMonthInfo | undefined
): GymCompLeaderboardData {
  // 1. Resolve in-scope boulders
  let activeBoulders: Boulder[];
  if (!isMonthly) {
    activeBoulders = index.nonArchivedGymBoulders;
  } else {
    const monthBoulderIds = new Set<string>();
    if (monthInfo?.isCurrent) {
      for (let i = 0; i < index.nonArchivedGymBoulders.length; i++) {
        monthBoulderIds.add(index.nonArchivedGymBoulders[i].id);
      }
    }
    for (let i = 0; i < attemptsToScore.length; i++) {
      const a = attemptsToScore[i];
      if (isSendStatus(a.status) && index.gymBoulderMap.has(a.boulder_id)) {
        monthBoulderIds.add(a.boulder_id);
      }
    }
    activeBoulders = [];
    for (const id of monthBoulderIds) {
      const b = index.gymBoulderMap.get(id);
      if (b) activeBoulders.push(b);
    }
  }

  const activeBoulderMap = indexById(activeBoulders);

  // 2. Compute maximum available points in this set
  let totalBasePoints = 0;
  let totalPossiblePoints = 0;
  for (let i = 0; i < activeBoulders.length; i++) {
    const { basePoints, totalPoints } = calculateBoulderCompPoints(activeBoulders[i].grade, true);
    totalBasePoints += basePoints;
    totalPossiblePoints += totalPoints;
  }

  // 3. Single O(A) pass: group best send attempt per (userId, boulderId)
  const bestByUser = new Map<string, Map<string, Attempt>>();
  for (let i = 0; i < attemptsToScore.length; i++) {
    const a = attemptsToScore[i];
    if (!isSendStatus(a.status) || !activeBoulderMap.has(a.boulder_id)) continue;

    let userMap = bestByUser.get(a.user_id);
    if (!userMap) {
      userMap = new Map<string, Attempt>();
      bestByUser.set(a.user_id, userMap);
    }

    const existing = userMap.get(a.boulder_id);
    if (!existing) {
      userMap.set(a.boulder_id, a);
    } else if (
      (a.status === 'flashed' && existing.status !== 'flashed') ||
      (a.status === existing.status && a.attempt_count > 0 && a.attempt_count < existing.attempt_count)
    ) {
      userMap.set(a.boulder_id, a);
    }
  }

  // 4. Score each climber in O(climber sends)
  const standings: ClimberCompStanding[] = climbers.map((climber) => {
    const bestAttemptPerBoulder = bestByUser.get(climber.id);
    const toppedBoulders: BoulderCompResult[] = [];
    let climberTotalPoints = 0;
    let climberBasePoints = 0;
    let climberFlashBonus = 0;
    let climberFlashesCount = 0;
    let attemptsOnTops = 0;
    let hardestSend: Grade | null = null;
    let hardestSendIdx = -1;

    if (bestAttemptPerBoulder) {
      bestAttemptPerBoulder.forEach((attempt, boulderId) => {
        const boulder = activeBoulderMap.get(boulderId);
        if (!boulder) return;

        const isFlash = isEffectiveFlash(attempt.status, attempt.attempt_count);
        const { basePoints, flashBonus, totalPoints } = calculateBoulderCompPoints(
          boulder.grade,
          isFlash
        );

        climberTotalPoints += totalPoints;
        climberBasePoints += basePoints;
        climberFlashBonus += flashBonus;
        attemptsOnTops += Math.max(attempt.attempt_count, 1);

        if (isFlash) climberFlashesCount += 1;

        const gIdx = getGradeIndex(boulder.grade);
        if (gIdx > hardestSendIdx) {
          hardestSendIdx = gIdx;
          hardestSend = boulder.grade;
        }

        toppedBoulders.push({
          boulder,
          grade: boulder.grade,
          basePoints,
          flashBonus,
          totalPoints,
          isFlash,
          attemptsCount: attempt.attempt_count,
          loggedAt: attempt.logged_at
        });
      });
    }

    toppedBoulders.sort((a, b) => {
      const gDiff = getGradeIndex(b.grade) - getGradeIndex(a.grade);
      if (gDiff !== 0) return gDiff;
      if (a.isFlash !== b.isFlash) return a.isFlash ? -1 : 1;
      return b.totalPoints - a.totalPoints;
    });

    const topsCount = toppedBoulders.length;
    const completionPercentage =
      activeBoulders.length > 0 ? Math.round((topsCount / activeBoulders.length) * 100) : 0;
    const pointsPercentage =
      totalPossiblePoints > 0 ? Math.round((climberTotalPoints / totalPossiblePoints) * 100) : 0;

    return {
      climber,
      rank: 1,
      totalPoints: climberTotalPoints,
      basePoints: climberBasePoints,
      flashBonusPoints: climberFlashBonus,
      topsCount,
      flashesCount: climberFlashesCount,
      attemptsOnTops,
      hardestSend,
      pointsPercentage,
      completionPercentage,
      toppedBoulders
    };
  });

  // 5. Sort standings and assign ranks (supporting ties)
  standings.sort(compareCompStandingsBase);
  assignCompetitionRanks(standings, areCompStandingsTiedBase);

  return {
    gymId,
    gymName: index.gymName,
    activeBouldersCount: activeBoulders.length,
    totalPossiblePoints,
    totalBasePoints,
    standings,
    monthInfo,
    isMonthly
  };
}

/**
 * Compute competition leaderboard standings for a gym or across all gyms.
 * Supports:
 * - 'current': Current active monthly competition (default)
 * - 'YYYY-MM': Specific past or active month competition (e.g. '2026-08')
 * - 'active_set': All active (non-archived) boulders currently set in the gym
 */
export function computeGymCompLeaderboard(
  gymId: string,
  gyms: Gym[],
  boulders: Boulder[],
  attempts: Attempt[],
  climbers: Profile[],
  monthKey: string = 'current'
): GymCompLeaderboardData {
  const index = buildGymBoulderIndex(gymId, gyms, boulders);
  const isMonthly = monthKey !== 'active_set';

  if (!isMonthly) {
    return computeLeaderboardFromScopedData(gymId, index, attempts, climbers, false, undefined);
  }

  const currentMonth = getCurrentCompMonth();
  const targetKey = monthKey === 'current' ? currentMonth.key : monthKey;
  const [yStr, mStr] = targetKey.split('-');
  const year = parseInt(yStr, 10) || currentMonth.year;
  const month = parseInt(mStr, 10) || currentMonth.month;
  const monthInfo = buildCompMonthInfo(year, month, currentMonth, targetKey);

  const { startMs, endMs } = getMonthDateBounds(year, month);
  const attemptsToScore: Attempt[] = [];
  for (let i = 0; i < attempts.length; i++) {
    const a = attempts[i];
    if (!a.logged_at) continue;
    const ms = new Date(a.logged_at).getTime();
    if (ms >= startMs && ms <= endMs) {
      attemptsToScore.push(a);
    }
  }

  return computeLeaderboardFromScopedData(gymId, index, attemptsToScore, climbers, true, monthInfo);
}

/**
 * Compute the historical Hall of Fame across all months in O(B + A + M * C log C).
 */
export function computeMonthlyHallOfFame(
  gymId: string,
  gyms: Gym[],
  boulders: Boulder[],
  attempts: Attempt[],
  climbers: Profile[]
): MonthlyHallOfFameEntry[] {
  const allMonths = getAvailableCompMonths(attempts);
  const index = buildGymBoulderIndex(gymId, gyms, boulders);
  const attemptsByMonth = groupAttemptsByMonth(attempts);

  return allMonths.map((month) => {
    const monthAttempts = attemptsByMonth.get(month.key) ?? [];
    const data = computeLeaderboardFromScopedData(
      gymId,
      index,
      monthAttempts,
      climbers,
      true,
      month
    );
    const activeParticipants = data.standings.filter((s) => s.totalPoints > 0);
    const champion = activeParticipants[0] || null;
    const runnersUp = activeParticipants.slice(1, 3);
    const totalTops = activeParticipants.reduce((sum, s) => sum + s.topsCount, 0);

    return {
      month,
      champion,
      runnersUp,
      totalTops,
      totalParticipants: activeParticipants.length
    };
  });
}
