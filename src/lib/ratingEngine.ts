import { Boulder, Attempt, Profile, Grade } from '../types';
import {
  MS_PER_DAY,
  groupAttemptsByUser,
  indexById,
  isEffectiveFlash,
  isSendStatus
} from './domainUtils';
import {
  ELO_DEMARCATIONS,
  EloDemarcation,
  GRADE_ELO_BASE,
  ScorecardSendItem,
  TOP_10_WEIGHTS,
  TOP_15_WEIGHTS,
  calculateClimberPercentile,
  getAttemptBonus,
  getClimberTitleFromElo,
  getDemarcationProgress,
  getLevelDemarcation,
  getNextLevelDemarcation,
  getRequiredPyramidDepth,
  hasPyramidDepthForDemarcation
} from './eloDemarcations';

export {
  ELO_DEMARCATIONS,
  GRADE_ELO_BASE,
  TOP_10_WEIGHTS,
  TOP_15_WEIGHTS,
  calculateClimberPercentile,
  getAttemptBonus,
  getClimberTitleFromElo,
  getDemarcationProgress,
  getLevelDemarcation,
  getNextLevelDemarcation,
  getRequiredPyramidDepth,
  hasPyramidDepthForDemarcation
};
export type { EloDemarcation, ScorecardSendItem };

export interface ClimberRating {
  userId: string;
  profile?: Profile;
  elo: number;
  rawElo?: number; // Uncapped tournament score before pyramid depth gating
  title: string;
  gradeEquivalent: string;
  subGradeDescription: string;
  percentile: number; // Estimated % of regular boulderers they climb better than
  topPercentile: number; // Estimated top % of regular boulderers (e.g. 26.6% -> Top 26.6%)
  isProvisional: boolean; // True if fewer than 6 sends in last 60 days
  sendsCount: number; // Number of sends in last 60 days (up to 15 used)
  totalSendsInWindow: number;
  topSends: ScorecardSendItem[];
  hardestSendGrade: Grade | null;
  formStatus: 'peak' | 'active' | 'calibrating' | 'dormant';
  // Level Demarcations
  currentLevel: EloDemarcation;
  nextLevel: EloDemarcation | null;
  pointsToNextLevel: number;
  levelProgress: number; // 0 to 100 percentage
  depthNeededForNextLevel?: number; // Sends needed at nextLevel grade to prove pyramid depth
  // All-Time Peak Elo (highest rolling 60-day window rating across full send history)
  peakElo: number | null; // Highest rolling 60-day Elo ever achieved (null if 0 valid non-comp sends ever)
  peakRawElo?: number; // Uncapped tournament score at peak if peak was capped by pyramid depth
  peakDate: string | null; // ISO timestamp when peakElo was first achieved (null if peakElo is null)
  peakLevel: EloDemarcation | null; // Qualified demarcation tier at peak (null if peakElo is null)
  peakTitle: string | null; // Level title at peak (null if peakElo is null)
  peakGradeEquivalent: string | null; // Grade equivalent at peak, e.g. 'V4' or 'V4+' (null if peakElo is null)
  peakIsProvisional: boolean; // True if the peak 60-day window had fewer than 6 sends
  peakSendsCount: number; // Number of top sends (up to 15) in the peak 60-day window (0 if no sends ever)
  isAtPeak: boolean; // True if climber has active sends and current elo >= peakElo
  eloDropFromPeak: number; // Points below peakElo (0 when at peak, dormant above peak, or no sends ever)
}

export interface EloArcPoint {
  dateKey: string; // YYYY-MM-DD
  timestamp: string; // ISO string
  elo: number;
  isPeak: boolean;
  isProvisional: boolean;
}

export interface ClimberEloArc {
  userId: string;
  startElo: number | null;
  startDate: string | null;
  peakElo: number | null;
  peakRawElo?: number;
  peakDate: string | null;
  peakTitle: string | null;
  peakGradeEquivalent: string | null;
  peakPercentile: number | null;
  peakTopPercentile: number | null;
  peakIsProvisional: boolean;
  currentElo: number;
  eloGainFromStartToPeak: number;
  isAtPeak: boolean;
  points: EloArcPoint[];
}

const WINDOW_DAYS = 60;
const WINDOW_MS = WINDOW_DAYS * MS_PER_DAY;
const TOP_SEND_LIMIT = TOP_15_WEIGHTS.length;

// Precomputed cumulative sums of TOP_15_WEIGHTS[0..k-1] for O(1) normalization
const WEIGHT_PREFIX_SUMS: number[] = [0];
for (let i = 0; i < TOP_15_WEIGHTS.length; i++) {
  WEIGHT_PREFIX_SUMS.push(WEIGHT_PREFIX_SUMS[i] + TOP_15_WEIGHTS[i]);
}

interface CompactSend {
  boulder: Boulder;
  attempt: Attempt;
  grade: Grade;
  sendElo: number;
  sendTime: number;
  loggedAt: string;
}

interface WindowScoreResult {
  elo: number;
  rawElo: number | undefined;
  top15: CompactSend[];
  isProvisional: boolean;
}

interface PeakSummary {
  peakElo: number | null;
  peakRawElo?: number;
  peakDate: string | null;
  peakLevel: EloDemarcation | null;
  peakTitle: string | null;
  peakGradeEquivalent: string | null;
  peakIsProvisional: boolean;
  peakSendsCount: number;
}

const EMPTY_PEAK_SUMMARY: PeakSummary = {
  peakElo: null,
  peakRawElo: undefined,
  peakDate: null,
  peakLevel: null,
  peakTitle: null,
  peakGradeEquivalent: null,
  peakIsProvisional: false,
  peakSendsCount: 0
};

/**
 * Scores an already descending-sorted window send list using Top-15 weighted
 * averaging and consistent pyramid depth gating.
 */
function scoreSortedWindowDesc(sortedDesc: readonly CompactSend[]): WindowScoreResult {
  if (sortedDesc.length === 0) {
    const qualifiedDemarcation = getLevelDemarcation(1000, []);
    const cappedElo =
      qualifiedDemarcation.maxElo !== Infinity && 1000 >= qualifiedDemarcation.maxElo
        ? qualifiedDemarcation.maxElo - 1
        : 1000;
    return {
      elo: cappedElo,
      rawElo: 1000 > cappedElo ? 1000 : undefined,
      top15: [],
      isProvisional: true
    };
  }

  const count = Math.min(TOP_SEND_LIMIT, sortedDesc.length);
  const top15 = sortedDesc.slice(0, count);
  const isProvisional = count < 6;
  const weightSum = WEIGHT_PREFIX_SUMS[count];

  let weightedScore = 0;
  for (let i = 0; i < count; i++) {
    weightedScore += top15[i].sendElo * (TOP_15_WEIGHTS[i] / weightSum);
  }

  let calculatedElo = Math.round(weightedScore);
  const uncappedElo = calculatedElo;
  const qualifiedDemarcation = getLevelDemarcation(calculatedElo, top15);
  if (qualifiedDemarcation.maxElo !== Infinity && calculatedElo >= qualifiedDemarcation.maxElo) {
    calculatedElo = qualifiedDemarcation.maxElo - 1;
  }

  return {
    elo: calculatedElo,
    rawElo: uncappedElo > calculatedElo ? uncappedElo : undefined,
    top15,
    isProvisional
  };
}

/**
 * Binary-search insertion into a descending-by-sendElo active window array.
 */
function insertDescending(arr: CompactSend[], item: CompactSend): void {
  let lo = 0;
  let hi = arr.length;
  const target = item.sendElo;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid].sendElo >= target) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  arr.splice(lo, 0, item);
}

/**
 * Binary-search removal of an exact CompactSend entry from a descending active window array.
 */
function removeDescending(arr: CompactSend[], item: CompactSend): void {
  let lo = 0;
  let hi = arr.length;
  const target = item.sendElo;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid].sendElo > target) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  for (let i = lo; i < arr.length && arr[i].sendElo === target; i++) {
    if (arr[i] === item) {
      arr.splice(i, 1);
      return;
    }
  }
}

/**
 * Evaluates all rolling 60-day windows across the climber's chronological send history
 * (at every send timestamp, every 60-day expiration boundary <= referenceTime, and referenceTime)
 * while maintaining the active window in descending sendElo order to avoid repeated O(W log W) sorts.
 */
function computeHistoricalPeakElo(
  sortedSendsAsc: CompactSend[],
  referenceTime: number
): PeakSummary {
  if (sortedSendsAsc.length === 0) {
    return { ...EMPTY_PEAK_SUMMARY };
  }

  const eventTimes: number[] = [referenceTime];
  for (let i = 0; i < sortedSendsAsc.length; i++) {
    const sendTime = sortedSendsAsc[i].sendTime;
    eventTimes.push(sendTime);
    const expiryTime = sendTime + WINDOW_MS + 1;
    if (expiryTime <= referenceTime) {
      eventTimes.push(expiryTime);
    }
  }
  eventTimes.sort((a, b) => a - b);

  const activeDesc: CompactSend[] = [];
  let left = 0;
  let right = 0;
  let prevLeft = -1;
  let prevRight = -1;
  let prevTime = NaN;

  let best: { time: number; score: WindowScoreResult } | null = null;

  for (let i = 0; i < eventTimes.length; i++) {
    const t = eventTimes[i];
    if (t === prevTime) continue;
    prevTime = t;

    while (right < sortedSendsAsc.length && sortedSendsAsc[right].sendTime <= t) {
      insertDescending(activeDesc, sortedSendsAsc[right]);
      right++;
    }
    const windowCutoff = t - WINDOW_MS;
    while (left < right && sortedSendsAsc[left].sendTime < windowCutoff) {
      removeDescending(activeDesc, sortedSendsAsc[left]);
      left++;
    }

    if (left === prevLeft && right === prevRight) continue;
    prevLeft = left;
    prevRight = right;
    if (activeDesc.length === 0) continue;

    const score = scoreSortedWindowDesc(activeDesc);

    // Strict '>' preserves the earliest date the peak Elo was first reached,
    // except when solidifying an identical provisional peak into an established (6+ send) one.
    if (
      best === null ||
      score.elo > best.score.elo ||
      (score.elo === best.score.elo && best.score.isProvisional && !score.isProvisional)
    ) {
      best = { time: t, score };
    }
  }

  if (!best) {
    return { ...EMPTY_PEAK_SUMMARY };
  }

  const peakMeta = getClimberTitleFromElo(best.score.elo, best.score.top15, best.score.rawElo);

  return {
    peakElo: best.score.elo,
    peakRawElo: best.score.rawElo,
    peakDate: new Date(best.time).toISOString(),
    peakLevel: peakMeta.levelDemarcation,
    peakTitle: peakMeta.title,
    peakGradeEquivalent: peakMeta.gradeEquivalent,
    peakIsProvisional: best.score.isProvisional,
    peakSendsCount: best.score.top15.length
  };
}

function collectUserCompactSends(
  userId: string,
  userAttempts: readonly Attempt[],
  boulderMap: ReadonlyMap<string, Boulder>,
  referenceTime: number
): { allUserSends: CompactSend[]; currentWindowSends: CompactSend[] } {
  const cutoffTime = referenceTime - WINDOW_MS;

  // Deduplicate by boulder across all valid non-comp sends <= referenceTime (parse each date once)
  const bestByBoulder = new Map<
    string,
    { boulder: Boulder; attempt: Attempt; sendTime: number; dateStr: string }
  >();

  for (let i = 0; i < userAttempts.length; i++) {
    const a = userAttempts[i];
    if (a.user_id !== userId || !isSendStatus(a.status)) continue;

    const b = boulderMap.get(a.boulder_id);
    if (!b || b.is_comp) continue;

    const dateStr = a.logged_at || b.date_added;
    if (!dateStr) continue;
    const sendTime = new Date(dateStr).getTime();
    if (Number.isNaN(sendTime) || sendTime > referenceTime) continue;

    const existing = bestByBoulder.get(b.id);
    if (!existing) {
      bestByBoulder.set(b.id, { boulder: b, attempt: a, sendTime, dateStr });
    } else {
      const isExistingFlash = isEffectiveFlash(existing.attempt.status, existing.attempt.attempt_count);
      const isNewFlash = isEffectiveFlash(a.status, a.attempt_count);
      if ((isNewFlash && !isExistingFlash) || a.attempt_count < existing.attempt.attempt_count) {
        bestByBoulder.set(b.id, { boulder: b, attempt: a, sendTime, dateStr });
      }
    }
  }

  const allUserSends: CompactSend[] = [];
  const currentWindowSends: CompactSend[] = [];

  bestByBoulder.forEach(({ boulder, attempt, sendTime, dateStr }) => {
    const grade = boulder.grade;
    const baseElo = GRADE_ELO_BASE[grade] ?? 1000;
    const bonus = getAttemptBonus(attempt.status, attempt.attempt_count);
    const entry: CompactSend = {
      boulder,
      attempt,
      grade,
      sendElo: baseElo + bonus,
      sendTime,
      loggedAt: dateStr
    };
    allUserSends.push(entry);
    if (sendTime >= cutoffTime) {
      currentWindowSends.push(entry);
    }
  });

  allUserSends.sort((a, b) => a.sendTime - b.sendTime);
  currentWindowSends.sort((a, b) => b.sendElo - a.sendElo);
  return { allUserSends, currentWindowSends };
}

/**
 * Internal fast-path that operates on pre-indexed boulders and user-scoped attempts.
 */
function computeClimberRatingIndexed(
  userId: string,
  userAttempts: readonly Attempt[],
  boulderMap: ReadonlyMap<string, Boulder>,
  profile?: Profile,
  referenceDate: Date = new Date()
): ClimberRating {
  const referenceTime = Number.isNaN(referenceDate.getTime()) ? Date.now() : referenceDate.getTime();
  const { allUserSends, currentWindowSends } = collectUserCompactSends(
    userId,
    userAttempts,
    boulderMap,
    referenceTime
  );

  // Score current 60-day window
  const currentScore = scoreSortedWindowDesc(currentWindowSends);
  const calculatedElo = currentScore.elo;
  const uncappedElo = currentScore.rawElo ?? calculatedElo;
  const totalSendsInWindow = currentWindowSends.length;

  const top15: ScorecardSendItem[] = currentScore.top15.map((s) => {
    const daysAgo = Math.max(0, Math.floor((referenceTime - s.sendTime) / MS_PER_DAY));
    const daysRemaining = Math.max(0, WINDOW_DAYS - daysAgo);
    return {
      boulder: s.boulder,
      attempt: s.attempt,
      grade: s.grade,
      holdColour: s.boulder.hold_colour,
      isFlash: isEffectiveFlash(s.attempt.status, s.attempt.attempt_count),
      attemptCount: s.attempt.attempt_count,
      sendElo: s.sendElo,
      loggedAt: s.loggedAt,
      daysAgo,
      daysRemaining
    };
  });

  const { title, gradeEquivalent, subGradeDescription } = getClimberTitleFromElo(
    calculatedElo,
    top15,
    uncappedElo
  );
  const { currentLevel, nextLevel, pointsToNextLevel, levelProgress, depthNeededForNextLevel } =
    getDemarcationProgress(calculatedElo, top15);
  const percentile = calculateClimberPercentile(uncappedElo > calculatedElo ? uncappedElo : calculatedElo);
  const topPercentile = Math.max(0.1, Math.round((100 - percentile) * 10) / 10);

  let formStatus: ClimberRating['formStatus'] = 'dormant';
  if (top15.length >= 12) {
    formStatus = 'peak';
  } else if (top15.length >= 7) {
    formStatus = 'active';
  } else if (top15.length > 0) {
    formStatus = 'calibrating';
  }

  const hardestSendGrade = top15.length > 0 ? top15[0].grade : null;

  // Historical Peak Elo across rolling 60-day windows
  const peak = computeHistoricalPeakElo(allUserSends, referenceTime);
  const isAtPeak = totalSendsInWindow > 0 && peak.peakElo !== null && calculatedElo >= peak.peakElo;
  const eloDropFromPeak = peak.peakElo !== null ? Math.max(0, peak.peakElo - calculatedElo) : 0;

  return {
    userId,
    profile,
    elo: calculatedElo,
    rawElo: currentScore.rawElo,
    title,
    gradeEquivalent,
    subGradeDescription,
    percentile,
    topPercentile,
    isProvisional: currentScore.isProvisional,
    sendsCount: top15.length,
    totalSendsInWindow,
    topSends: top15,
    hardestSendGrade,
    formStatus,
    currentLevel,
    nextLevel,
    pointsToNextLevel,
    levelProgress,
    depthNeededForNextLevel,
    peakElo: peak.peakElo,
    peakRawElo: peak.peakRawElo,
    peakDate: peak.peakDate,
    peakLevel: peak.peakLevel,
    peakTitle: peak.peakTitle,
    peakGradeEquivalent: peak.peakGradeEquivalent,
    peakIsProvisional: peak.peakIsProvisional,
    peakSendsCount: peak.peakSendsCount,
    isAtPeak,
    eloDropFromPeak
  };
}

/**
 * Computes a climber's tournament-style Elo rating over a rolling 60-day window,
 * along with their historical all-time Peak Elo across past 60-day windows.
 */
export function computeClimberRating(
  userId: string,
  attempts: Attempt[],
  boulders: Boulder[],
  profile?: Profile,
  referenceDate: Date = new Date()
): ClimberRating {
  const boulderMap = indexById(boulders);
  return computeClimberRatingIndexed(userId, attempts, boulderMap, profile, referenceDate);
}

/**
 * Computes rankings and ratings for all climbers in the crew in a single O(A + B) pre-index pass.
 */
export function computeCrewRatings(
  climbers: Profile[],
  attempts: Attempt[],
  boulders: Boulder[],
  referenceDate: Date = new Date()
): ClimberRating[] {
  const boulderMap = indexById(boulders);
  const attemptsByUser = groupAttemptsByUser(attempts);
  const ratings = climbers.map((c) =>
    computeClimberRatingIndexed(c.id, attemptsByUser.get(c.id) ?? [], boulderMap, c, referenceDate)
  );
  return ratings.sort((a, b) => b.elo - a.elo);
}

function toLocalDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getSendLocalDateKey(loggedAt: string, sendTime: number): string {
  const trimmed = loggedAt.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  return toLocalDateKey(sendTime);
}

/**
 * Computes a climber's chronological rolling 60-day Elo arc from first send session
 * through their historical peak (matching `computeClimberRating` peakElo identically).
 */
export function computeClimberEloArc(
  userId: string,
  attempts: Attempt[],
  boulders: Boulder[],
  referenceDate: Date = new Date()
): ClimberEloArc {
  const referenceTime = Number.isNaN(referenceDate.getTime()) ? Date.now() : referenceDate.getTime();
  const boulderMap = indexById(boulders);
  const { allUserSends, currentWindowSends } = collectUserCompactSends(
    userId,
    attempts,
    boulderMap,
    referenceTime
  );

  const currentScore = scoreSortedWindowDesc(currentWindowSends);
  if (allUserSends.length === 0) {
    return {
      userId,
      startElo: null,
      startDate: null,
      peakElo: null,
      peakRawElo: undefined,
      peakDate: null,
      peakTitle: null,
      peakGradeEquivalent: null,
      peakPercentile: null,
      peakTopPercentile: null,
      peakIsProvisional: false,
      currentElo: currentScore.elo,
      eloGainFromStartToPeak: 0,
      isAtPeak: false,
      points: []
    };
  }

  const peak = computeHistoricalPeakElo(allUserSends, referenceTime);

  // Sample rolling 60-day Elo at the end of each distinct local session day
  const sessionEndByDate = new Map<string, number>();
  const dateKeyBySendTime = new Map<number, string>();
  for (let i = 0; i < allUserSends.length; i++) {
    const s = allUserSends[i];
    const dateKey = getSendLocalDateKey(s.loggedAt, s.sendTime);
    dateKeyBySendTime.set(s.sendTime, dateKey);
    const prevTime = sessionEndByDate.get(dateKey);
    if (prevTime === undefined || s.sendTime > prevTime) {
      sessionEndByDate.set(dateKey, s.sendTime);
    }
  }
  const sessionEndTimes = Array.from(sessionEndByDate.entries())
    .map(([dateKey, time]) => ({ dateKey, time }))
    .sort((a, b) => a.time - b.time || a.dateKey.localeCompare(b.dateKey));

  const activeDesc: CompactSend[] = [];
  let left = 0;
  let right = 0;
  const points: EloArcPoint[] = [];

  for (let i = 0; i < sessionEndTimes.length; i++) {
    const { dateKey, time } = sessionEndTimes[i];
    while (right < allUserSends.length && allUserSends[right].sendTime <= time) {
      insertDescending(activeDesc, allUserSends[right]);
      right++;
    }
    const windowCutoff = time - WINDOW_MS;
    while (left < right && allUserSends[left].sendTime < windowCutoff) {
      removeDescending(activeDesc, allUserSends[left]);
      left++;
    }
    if (activeDesc.length === 0) continue;
    const score = scoreSortedWindowDesc(activeDesc);
    points.push({
      dateKey,
      timestamp: new Date(time).toISOString(),
      elo: score.elo,
      isPeak: false,
      isProvisional: score.isProvisional
    });
  }

  // Ensure exact peak point from computeHistoricalPeakElo is represented & marked
  if (peak.peakElo !== null && peak.peakDate) {
    const peakTime = new Date(peak.peakDate).getTime();
    const peakDateKey = dateKeyBySendTime.get(peakTime) ?? toLocalDateKey(peakTime);
    const matchedIdx = points.findIndex(
      (p) => p.dateKey === peakDateKey || p.timestamp === peak.peakDate
    );
    if (matchedIdx >= 0) {
      if (peak.peakElo > points[matchedIdx].elo) {
        points[matchedIdx] = {
          ...points[matchedIdx],
          elo: peak.peakElo,
          isProvisional: peak.peakIsProvisional
        };
      }
      points[matchedIdx].isPeak = true;
    } else {
      const peakPoint: EloArcPoint = {
        dateKey: peakDateKey,
        timestamp: peak.peakDate,
        elo: peak.peakElo,
        isPeak: true,
        isProvisional: peak.peakIsProvisional
      };
      const insertAt = points.findIndex((p) => new Date(p.timestamp).getTime() > peakTime);
      if (insertAt === -1) {
        points.push(peakPoint);
      } else {
        points.splice(insertAt, 0, peakPoint);
      }
    }
  }

  const startElo = points.length > 0 ? points[0].elo : peak.peakElo;
  const startDate = points.length > 0 ? points[0].timestamp : peak.peakDate;
  const peakScoreForPercentile =
    peak.peakRawElo !== undefined && peak.peakElo !== null && peak.peakRawElo > peak.peakElo
      ? peak.peakRawElo
      : peak.peakElo;
  const peakPercentile =
    peakScoreForPercentile !== null ? calculateClimberPercentile(peakScoreForPercentile) : null;
  const peakTopPercentile =
    peakPercentile !== null ? Math.max(0.1, Math.round((100 - peakPercentile) * 10) / 10) : null;

  const isAtPeak =
    currentWindowSends.length > 0 && peak.peakElo !== null && currentScore.elo >= peak.peakElo;

  return {
    userId,
    startElo,
    startDate,
    peakElo: peak.peakElo,
    peakRawElo: peak.peakRawElo,
    peakDate: peak.peakDate,
    peakTitle: peak.peakTitle,
    peakGradeEquivalent: peak.peakGradeEquivalent,
    peakPercentile,
    peakTopPercentile,
    peakIsProvisional: peak.peakIsProvisional,
    currentElo: currentScore.elo,
    eloGainFromStartToPeak:
      peak.peakElo !== null && startElo !== null ? Math.max(0, peak.peakElo - startElo) : 0,
    isAtPeak,
    points
  };
}
