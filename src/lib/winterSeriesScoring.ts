import {
  Attempt,
  AttemptStatus,
  Boulder,
  CompWallScorecardItem,
  CompWallStanding,
  Profile
} from '../types';
import { assignCompetitionRanks, getCompNumber } from './domainUtils';

/**
 * Big Rock Winter Boulder Series 2026/27 Scoring (3 / 2 / 1 / 0 — with Zones):
 * - Flash (1st try top, status === 'flashed'): 3 points
 * - Top (2+ tries top, status === 'sent'): 2 points
 * - Zone (zone reached without top, status === 'attempted'): 1 point
 * - Unattempted / no zone or top: 0 points
 */
export const WINTER_SERIES_POINTS_CONFIG = {
  flash: 3,
  top: 2,
  zone: 1,
  none: 0
};

export function getWinterProblemPoints(status?: AttemptStatus | null): number {
  if (!status) return 0;
  if (status === 'flashed') return WINTER_SERIES_POINTS_CONFIG.flash;
  if (status === 'sent') return WINTER_SERIES_POINTS_CONFIG.top;
  if (status === 'attempted') return WINTER_SERIES_POINTS_CONFIG.zone;
  return 0;
}

function compareWinterRoundStandings(a: CompWallStanding, b: CompWallStanding): number {
  if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
  if (b.topsCount !== a.topsCount) return b.topsCount - a.topsCount;
  if (b.flashesCount !== a.flashesCount) return b.flashesCount - a.flashesCount;
  if (b.zonesCount !== a.zonesCount) return b.zonesCount - a.zonesCount;
  return a.attemptsOnTops - b.attemptsOnTops;
}

function areWinterRoundStandingsTied(a: CompWallStanding, b: CompWallStanding): boolean {
  return (
    a.totalPoints === b.totalPoints &&
    a.topsCount === b.topsCount &&
    a.flashesCount === b.flashesCount &&
    a.zonesCount === b.zonesCount &&
    a.attemptsOnTops === b.attemptsOnTops
  );
}

/**
 * Computes crew standings for a Winter Series round (3 / 2 / 1 / 0 scoring with Zones).
 * Ranked by:
 * 1st: Total Points (DESC)
 * 2nd: Total Tops (DESC)
 * 3rd: Total Flashes (DESC)
 * 4th: Total Zones (DESC)
 * 5th: Fewest Attempts on Tops (ASC)
 */
export function computeWinterRoundStandings(
  compBoulders: Boulder[],
  attempts: Attempt[],
  climbers: Profile[],
  includeArchived: boolean = true
): CompWallStanding[] {
  const activeBoulders = includeArchived ? compBoulders : compBoulders.filter((b) => !b.is_archived);
  const boulderIds = new Set<string>();
  for (let i = 0; i < activeBoulders.length; i++) {
    boulderIds.add(activeBoulders[i].id);
  }

  // Single O(A) pass: deduplicate highest-scoring attempt per (userId, boulderId)
  const bestByUser = new Map<string, Map<string, Attempt>>();
  for (let i = 0; i < attempts.length; i++) {
    const att = attempts[i];
    if (!boulderIds.has(att.boulder_id)) continue;
    const newPts = getWinterProblemPoints(att.status);
    if (newPts <= 0) continue;

    let userMap = bestByUser.get(att.user_id);
    if (!userMap) {
      userMap = new Map<string, Attempt>();
      bestByUser.set(att.user_id, userMap);
    }

    const existing = userMap.get(att.boulder_id);
    if (!existing) {
      userMap.set(att.boulder_id, att);
    } else {
      const oldPts = getWinterProblemPoints(existing.status);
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
    let zonesCount = 0;
    let unattemptedCount = 0;
    let attemptsOnTops = 0;
    let highestTopNumber: number | null = null;
    const completedBoulders: CompWallStanding['completedBoulders'] = [];

    for (let i = 0; i < activeBoulders.length; i++) {
      const boulder = activeBoulders[i];
      const attempt = bestAttemptByBoulder?.get(boulder.id);
      const num = getCompNumber(boulder);

      if (attempt) {
        const pts = getWinterProblemPoints(attempt.status);
        const tries = attempt.attempt_count || 1;
        const isFlash = attempt.status === 'flashed';
        const isTop = isFlash || attempt.status === 'sent';
        const isZone = attempt.status === 'attempted';

        totalPoints += pts;
        if (isFlash) {
          flashesCount += 1;
          topsCount += 1;
          attemptsOnTops += 1;
        } else if (attempt.status === 'sent') {
          topsCount += 1;
          attemptsOnTops += Math.max(2, tries);
        } else if (isZone) {
          zonesCount += 1;
        }

        if (isTop && (highestTopNumber === null || num > highestTopNumber)) {
          highestTopNumber = num;
        }

        completedBoulders.push({
          boulderId: boulder.id,
          compNumber: num,
          points: pts,
          status: attempt.status,
          isFlash,
          isTop,
          isZone,
          attempts: tries
        });
      } else {
        unattemptedCount += 1;
      }
    }

    // Untried boulders can still yield up to 3 pts (Flash); Zone-only boulders (1 pt) can be topped for 2 pts (+1 pt gain)
    const pointsUpForGrabs =
      unattemptedCount * WINTER_SERIES_POINTS_CONFIG.flash +
      zonesCount * (WINTER_SERIES_POINTS_CONFIG.top - WINTER_SERIES_POINTS_CONFIG.zone);
    const maxPossiblePoints = totalPoints + pointsUpForGrabs;
    const bouldersLeftToScore = unattemptedCount + zonesCount;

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

  standings.sort(compareWinterRoundStandings);
  assignCompetitionRanks(standings, areWinterRoundStandingsTied);
  return standings;
}

/**
 * Computes full scorecard grid items for Winter Series boulders (#1 through #25) in O(A + B log B).
 */
export function computeWinterRoundScorecard(
  compBoulders: Boulder[],
  attempts: Attempt[],
  includeArchived: boolean = true
): CompWallScorecardItem[] {
  const activeBoulders = (includeArchived ? [...compBoulders] : compBoulders.filter((b) => !b.is_archived))
    .sort((a, b) => getCompNumber(a) - getCompNumber(b));

  const boulderIds = new Set<string>();
  for (let i = 0; i < activeBoulders.length; i++) {
    boulderIds.add(activeBoulders[i].id);
  }

  // Single O(A) pass: group best scoring attempt per (boulderId, userId)
  const attemptsByBoulder = new Map<
    string,
    Record<string, { status: AttemptStatus; attemptCount: number; points: number }>
  >();

  for (let i = 0; i < attempts.length; i++) {
    const att = attempts[i];
    if (!boulderIds.has(att.boulder_id)) continue;
    const pts = getWinterProblemPoints(att.status);
    if (pts <= 0) continue;

    let userAttempts = attemptsByBoulder.get(att.boulder_id);
    if (!userAttempts) {
      userAttempts = {};
      attemptsByBoulder.set(att.boulder_id, userAttempts);
    }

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

export interface WinterSeriesOverallStanding {
  climber: Profile;
  rank: number;
  totalPoints: number;
  topsCount: number;
  flashesCount: number;
  zonesCount: number;
  unattemptedCount: number;
  pointsUpForGrabs: number;
  maxPossiblePoints: number;
  bouldersLeftToScore: number;
  roundScores: Record<number, {
    points: number;
    flashes: number;
    tops: number;
    zones: number;
    untried: number;
    pointsUpForGrabs: number;
  }>;
}

export interface WinterRoundScoringInput {
  roundNumber: number;
  boulderCount: number;
  isAvailable: boolean;
  boulders: Boulder[];
}

/**
 * Aggregates overall Winter Series standings across rounds using single-pass attempt
 * partitioning and O(1) per-climber lookup Maps.
 */
export function computeWinterSeriesOverallStandingsFromRounds(
  roundInputs: readonly WinterRoundScoringInput[],
  attempts: Attempt[],
  climbers: Profile[]
): WinterSeriesOverallStanding[] {
  // Partition attempts by round in one O(A) pass via boulderId -> roundNumber map
  const roundByBoulderId = new Map<string, number>();
  const attemptsByRound = new Map<number, Attempt[]>();
  for (let r = 0; r < roundInputs.length; r++) {
    const input = roundInputs[r];
    attemptsByRound.set(input.roundNumber, []);
    for (let i = 0; i < input.boulders.length; i++) {
      roundByBoulderId.set(input.boulders[i].id, input.roundNumber);
    }
  }

  for (let i = 0; i < attempts.length; i++) {
    const att = attempts[i];
    const roundNum = roundByBoulderId.get(att.boulder_id);
    if (roundNum !== undefined) {
      attemptsByRound.get(roundNum)!.push(att);
    }
  }

  // Compute each round's standings and index by climber.id for O(1) lookup
  const standingsByRound = new Map<number, Map<string, CompWallStanding>>();
  for (let r = 0; r < roundInputs.length; r++) {
    const input = roundInputs[r];
    const roundStandings = computeWinterRoundStandings(
      input.boulders,
      attemptsByRound.get(input.roundNumber) ?? [],
      climbers,
      true
    );
    const byClimber = new Map<string, CompWallStanding>();
    for (let i = 0; i < roundStandings.length; i++) {
      byClimber.set(roundStandings[i].climber.id, roundStandings[i]);
    }
    standingsByRound.set(input.roundNumber, byClimber);
  }

  const overall: WinterSeriesOverallStanding[] = climbers.map((climber) => {
    let totalPoints = 0;
    let topsCount = 0;
    let flashesCount = 0;
    let zonesCount = 0;
    let unattemptedCount = 0;
    let pointsUpForGrabs = 0;
    let bouldersLeftToScore = 0;
    const roundScores: WinterSeriesOverallStanding['roundScores'] = {};

    for (let r = 0; r < roundInputs.length; r++) {
      const input = roundInputs[r];
      const cs = standingsByRound.get(input.roundNumber)?.get(climber.id);
      const pts = cs?.totalPoints || 0;
      const flashes = cs?.flashesCount || 0;
      const tops = cs?.topsCount || 0;
      const zones = cs?.zonesCount || 0;
      const untried = cs?.unattemptedCount ?? input.boulderCount;
      const upForGrabs =
        cs?.pointsUpForGrabs ?? input.boulderCount * WINTER_SERIES_POINTS_CONFIG.flash;

      roundScores[input.roundNumber] = {
        points: pts,
        flashes,
        tops,
        zones,
        untried,
        pointsUpForGrabs: upForGrabs
      };

      if (input.isAvailable) {
        totalPoints += pts;
        topsCount += tops;
        flashesCount += flashes;
        zonesCount += zones;
        unattemptedCount += untried;
        pointsUpForGrabs += upForGrabs;
        bouldersLeftToScore += untried + zones;
      }
    }

    return {
      climber,
      rank: 1,
      totalPoints,
      topsCount,
      flashesCount,
      zonesCount,
      unattemptedCount,
      pointsUpForGrabs,
      maxPossiblePoints: totalPoints + pointsUpForGrabs,
      bouldersLeftToScore,
      roundScores
    };
  });

  overall.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.topsCount !== a.topsCount) return b.topsCount - a.topsCount;
    if (b.flashesCount !== a.flashesCount) return b.flashesCount - a.flashesCount;
    return b.zonesCount - a.zonesCount;
  });

  assignCompetitionRanks(
    overall,
    (prev, curr) =>
      prev.totalPoints === curr.totalPoints &&
      prev.topsCount === curr.topsCount &&
      prev.flashesCount === curr.flashesCount &&
      prev.zonesCount === curr.zonesCount
  );

  return overall;
}
