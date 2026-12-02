import { Boulder, Attempt, Profile, AttemptStatus, CompWallStanding, CompWallScorecardItem } from '../types';
import {
  areCompStandingsTiedBase,
  assignCompetitionRanks,
  compareCompStandingsBase,
  getCompNumber,
  isEffectiveFlash,
  isSendStatus,
  isUntriedStatus
} from './domainUtils';

/**
 * Standard UK / Festival Climbing Comp Scoring (10 / 7 / 4 — no zones):
 * - Flashed (1st try send): 10 points
 * - Sent on 2nd try: 7 points
 * - Sent on 3+ tries: 4 points
 * - Untried or projecting (attempted): 0 points
 */
export const COMP_POINTS_CONFIG = {
  flash: 10,
  secondTry: 7,
  multiTry: 4
};

/**
 * Calculate the points awarded for a standard comp wall climb attempt (no zones).
 */
export function getCompProblemPoints(status?: AttemptStatus | null, attemptCount: number = 0): number {
  if (isUntriedStatus(status) || status === 'attempted') return 0;
  if (status === 'flashed' || attemptCount <= 1) return COMP_POINTS_CONFIG.flash;
  if (attemptCount === 2) return COMP_POINTS_CONFIG.secondTry;
  return COMP_POINTS_CONFIG.multiTry;
}

/**
 * Computes crew standings for an active comp wall (10 / 7 / 4 scoring, no zones).
 * Ranked by:
 * 1st: Total Points (DESC)
 * 2nd: Total Tops (DESC)
 * 3rd: Total Flashes (DESC)
 * 4th: Attempts on Tops (ASC)
 */
export function computeCompWallStandings(
  compBoulders: Boulder[],
  attempts: Attempt[],
  climbers: Profile[],
  includeArchived: boolean = false
): CompWallStanding[] {
  const activeBoulders = includeArchived ? compBoulders : compBoulders.filter((b) => !b.is_archived);
  const boulderIds = new Set<string>();
  for (let i = 0; i < activeBoulders.length; i++) {
    boulderIds.add(activeBoulders[i].id);
  }

  // Single O(A) pass: deduplicate best attempt per (userId, boulderId)
  const bestByUser = new Map<string, Map<string, Attempt>>();
  for (let i = 0; i < attempts.length; i++) {
    const att = attempts[i];
    if (!boulderIds.has(att.boulder_id) || isUntriedStatus(att.status)) continue;

    let userMap = bestByUser.get(att.user_id);
    if (!userMap) {
      userMap = new Map<string, Attempt>();
      bestByUser.set(att.user_id, userMap);
    }

    const existing = userMap.get(att.boulder_id);
    if (!existing) {
      userMap.set(att.boulder_id, att);
    } else {
      const newPts = getCompProblemPoints(att.status, att.attempt_count);
      const oldPts = getCompProblemPoints(existing.status, existing.attempt_count);
      if (
        newPts > oldPts ||
        (newPts === oldPts && (att.attempt_count || 1) < (existing.attempt_count || 1))
      ) {
        userMap.set(att.boulder_id, att);
      }
    }
  }

  const standings: CompWallStanding[] = climbers.map((climber) => {
    const bestAttemptByBoulder = bestByUser.get(climber.id);
    let totalPoints = 0;
    let topsCount = 0;
    let flashesCount = 0;
    const zonesCount = 0;
    let unattemptedCount = 0;
    let projectingCount = 0;
    let attemptsOnTops = 0;
    let highestTopNumber: number | null = null;
    const completedBoulders: CompWallStanding['completedBoulders'] = [];

    for (let i = 0; i < activeBoulders.length; i++) {
      const boulder = activeBoulders[i];
      const attempt = bestAttemptByBoulder?.get(boulder.id);
      const num = getCompNumber(boulder);

      if (attempt && isSendStatus(attempt.status)) {
        const tries = attempt.attempt_count || 1;
        const isFlash = isEffectiveFlash(attempt.status, tries);
        const pts = getCompProblemPoints(attempt.status, tries);

        totalPoints += pts;
        topsCount += 1;
        if (isFlash) flashesCount += 1;
        attemptsOnTops += tries;

        if (highestTopNumber === null || num > highestTopNumber) {
          highestTopNumber = num;
        }

        completedBoulders.push({
          boulderId: boulder.id,
          compNumber: num,
          points: pts,
          status: attempt.status,
          isFlash,
          isTop: true,
          isZone: false,
          attempts: tries
        });
      } else if (attempt && attempt.status === 'attempted') {
        projectingCount += 1;
      } else {
        unattemptedCount += 1;
      }
    }

    const pointsUpForGrabs =
      unattemptedCount * COMP_POINTS_CONFIG.flash +
      projectingCount * COMP_POINTS_CONFIG.secondTry;
    const maxPossiblePoints = totalPoints + pointsUpForGrabs;
    const bouldersLeftToScore = unattemptedCount + projectingCount;

    return {
      climber,
      rank: 1,
      totalPoints,
      topsCount,
      flashesCount,
      zonesCount,
      unattemptedCount,
      pointsUpForGrabs,
      maxPossiblePoints,
      bouldersLeftToScore,
      attemptsOnTops,
      highestTopNumber,
      completedBoulders
    };
  });

  standings.sort(compareCompStandingsBase);
  assignCompetitionRanks(standings, areCompStandingsTiedBase);
  return standings;
}

/**
 * Computes full scorecard grid items for active comp boulders (#1 through #N) in O(A + B log B).
 */
export function computeCompWallScorecard(
  compBoulders: Boulder[],
  attempts: Attempt[],
  includeArchived: boolean = false
): CompWallScorecardItem[] {
  const activeBoulders = (includeArchived ? [...compBoulders] : compBoulders.filter((b) => !b.is_archived))
    .sort((a, b) => getCompNumber(a) - getCompNumber(b));

  const boulderIds = new Set<string>();
  for (let i = 0; i < activeBoulders.length; i++) {
    boulderIds.add(activeBoulders[i].id);
  }

  // Single O(A) pass: group best attempt per (boulderId, userId)
  const attemptsByBoulder = new Map<
    string,
    Record<string, { status: AttemptStatus; attemptCount: number; points: number }>
  >();

  for (let i = 0; i < attempts.length; i++) {
    const att = attempts[i];
    if (!boulderIds.has(att.boulder_id) || isUntriedStatus(att.status)) continue;

    let userAttempts = attemptsByBoulder.get(att.boulder_id);
    if (!userAttempts) {
      userAttempts = {};
      attemptsByBoulder.set(att.boulder_id, userAttempts);
    }

    const pts = getCompProblemPoints(att.status, att.attempt_count);
    const existing = userAttempts[att.user_id];
    if (
      !existing ||
      pts > existing.points ||
      (pts === existing.points && (att.attempt_count || 1) < (existing.attemptCount || 1))
    ) {
      userAttempts[att.user_id] = {
        status: att.status,
        attemptCount: att.attempt_count,
        points: pts
      };
    }
  }

  return activeBoulders.map((boulder) => ({
    boulder,
    compNumber: getCompNumber(boulder),
    userAttempts: attemptsByBoulder.get(boulder.id) ?? {}
  }));
}
