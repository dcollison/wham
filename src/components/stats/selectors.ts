import {
  Attempt,
  Boulder,
  ClimberColorConfig,
  Grade,
  GRADES,
  Gym,
  GymArea,
  Profile,
  getClimberColor
} from '../../types';
import {
  getAttemptDateKey,
  getGradeIndex,
  indexById,
  isEffectiveFlash,
  isFlashStatus,
  isSendStatus
} from '../../lib/domainUtils';
import { ClimberStatsData, GradeStatsMap } from '../../lib/statsEngine';
import { ClimberRating, ELO_DEMARCATIONS, EloDemarcation } from '../../lib/ratingEngine';

export interface AreaBreakdownItem {
  area: GymArea;
  gym?: Gym;
  total: number;
  sent: number;
  remaining: number;
  pct: number;
}

export interface GymAreaGroup {
  gym: Gym | undefined;
  gymName: string;
  items: AreaBreakdownItem[];
  totalSent: number;
  totalBoulders: number;
  pct: number;
}

export interface EfficiencyMetrics {
  totalSents: number;
  flashCount: number;
  quickSendCount: number;
  projectSendCount: number;
  flashPct: number;
  quickSendPct: number;
  projectSendPct: number;
}

export interface GradePyramidRow {
  grade: Grade;
  flashes: number;
  regularSends: number;
  totalSends: number;
  attempted: number;
  widthPct: number;
  flashSharePct: number;
  regularSharePct: number;
  sendRatePct: number;
}

export interface GradePyramidData {
  rows: GradePyramidRow[];
  baseVolume: number;
  maxSendsAnyGrade: number;
}

export interface GradeConversionRow {
  grade: Grade;
  sent: number;
  flashed: number;
  attempted: number;
  sendPct: number;
  flashPct: number;
}

export interface TimelineSessionSend {
  attempt: Attempt;
  boulder: Boulder;
  climber?: Profile;
}

export interface TimelineSession {
  date: string;
  shortDateLabel: string;
  fullDateLabel: string;
  totalAttempts: number;
  totalSends: number;
  totalFlashes: number;
  sessionMaxGrade: Grade | null;
  sessionMaxIdx: number;
  allTimeMaxGrade: Grade | null;
  cumulativeSends: number;
  sendsList: TimelineSessionSend[];
}

export interface ClimberTimelinePoint {
  date: string;
  sends: number;
  flashes: number;
  sessionMaxGrade: Grade | null;
  sessionMaxIdx: number;
  cumulativeSends: number;
}

export interface ClimberTimelineSeries {
  climber: Profile;
  color: string;
  points: ClimberTimelinePoint[];
}

export interface TimelineData {
  sortedDates: string[];
  sessions: TimelineSession[];
  recentSessions: TimelineSession[];
  climberSeries: ClimberTimelineSeries[];
  minGradeIdx: number;
  maxGradeIdx: number;
  maxVolume: number;
  maxCumulative: number;
  groupMaxCumulative: number;
}

export interface DemarcationClimberChip {
  userId: string;
  displayName: string;
  elo: number;
  colorHex: string;
}

export interface GroupDemarcationRow {
  demarcation: EloDemarcation;
  climbersInTier: DemarcationClimberChip[];
  hasClimbers: boolean;
  allCrewCleared: boolean;
  isAboveCrew: boolean;
  closestClimber: ClimberRating | null;
  ptsNeeded: number;
}

export interface IndividualDemarcationRow {
  demarcation: EloDemarcation;
  isCurrent: boolean;
  isPeakTier: boolean;
  isAchieved: boolean;
  ptsNeeded: number;
  needsDepthOnly: boolean;
  depthNeeded: number;
}

export function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const day = parseInt(parts[2], 10);
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
      const d = new Date(year, month - 1, day);
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      }
    }
  }
  return dateStr;
}

export function formatFullDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const day = parseInt(parts[2], 10);
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
      const d = new Date(year, month - 1, day);
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
      }
    }
  }
  return dateStr;
}

export function formatPeakDate(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  const d = dateOnlyMatch
    ? new Date(Number(dateOnlyMatch[1]), Number(dateOnlyMatch[2]) - 1, Number(dateOnlyMatch[3]))
    : new Date(isoDate);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

/**
 * Filters boulders by selected gym and excludes ungraded comp wall climbs.
 */
export function filterStatsBoulders(
  boulders: readonly Boulder[],
  selectedGymId: string,
  areasById: ReadonlyMap<string, GymArea>
): Boulder[] {
  const result: Boulder[] = [];
  for (let i = 0; i < boulders.length; i++) {
    const b = boulders[i];
    if (selectedGymId !== 'all' && b.gym_id !== selectedGymId) continue;
    if (b.is_comp || areasById.get(b.area_id)?.is_comp_wall) continue;
    result.push(b);
  }
  return result;
}

/**
 * Builds a Set of boulder IDs topped by the selected climber (or by any crew member in group mode).
 * O(A) single pass.
 */
export function buildSentBoulderIdSet(
  filteredAttempts: readonly Attempt[],
  viewMode: 'my' | 'group',
  targetUserId?: string
): Set<string> {
  const sentIds = new Set<string>();
  for (let i = 0; i < filteredAttempts.length; i++) {
    const a = filteredAttempts[i];
    if (!isSendStatus(a.status)) continue;
    if (viewMode === 'my' && a.user_id !== targetUserId) continue;
    sentIds.add(a.boulder_id);
  }
  return sentIds;
}

/**
 * Counts how many active gym boulders are in `sentBoulderIds`. O(B) single pass.
 */
export function countSentActiveBoulders(
  activeGymBoulders: readonly Boulder[],
  sentBoulderIds: ReadonlySet<string>
): number {
  let count = 0;
  for (let i = 0; i < activeGymBoulders.length; i++) {
    if (sentBoulderIds.has(activeGymBoulders[i].id)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Computes sector completion breakdown in O(B + Areas log Areas).
 */
export function computeAreaBreakdown(
  areas: readonly GymArea[],
  gyms: readonly Gym[],
  selectedGymId: string,
  activeGymBoulders: readonly Boulder[],
  sentBoulderIds: ReadonlySet<string>
): AreaBreakdownItem[] {
  const gymsById = indexById(gyms);

  // Single pass over active boulders to count total and sent per area
  const countsByArea = new Map<string, { total: number; sent: number }>();
  for (let i = 0; i < activeGymBoulders.length; i++) {
    const b = activeGymBoulders[i];
    let entry = countsByArea.get(b.area_id);
    if (!entry) {
      entry = { total: 0, sent: 0 };
      countsByArea.set(b.area_id, entry);
    }
    entry.total += 1;
    if (sentBoulderIds.has(b.id)) {
      entry.sent += 1;
    }
  }

  const relevantAreas = areas.filter(
    (a) => (selectedGymId === 'all' || a.gym_id === selectedGymId) && (countsByArea.get(a.id)?.total ?? 0) > 0
  );

  relevantAreas.sort((a, b) => {
    if (a.gym_id !== b.gym_id) {
      const gymA = gymsById.get(a.gym_id)?.name || '';
      const gymB = gymsById.get(b.gym_id)?.name || '';
      return gymA.localeCompare(gymB);
    }
    return a.sort_order - b.sort_order;
  });

  return relevantAreas.map((area) => {
    const counts = countsByArea.get(area.id) ?? { total: 0, sent: 0 };
    const pct = counts.total > 0 ? Math.round((counts.sent / counts.total) * 100) : 0;
    return {
      area,
      gym: gymsById.get(area.gym_id),
      total: counts.total,
      sent: counts.sent,
      remaining: counts.total - counts.sent,
      pct
    };
  });
}

/**
 * Groups area breakdown items by gym with precomputed gym totals and builds area name lookup map.
 */
export function buildGymCoverageSummary(
  areaBreakdown: readonly AreaBreakdownItem[],
  gyms: readonly Gym[]
): { gymGroups: GymAreaGroup[]; areaNameMap: Map<string, string> } {
  const gymsById = indexById(gyms);
  const groupMap = new Map<string, GymAreaGroup>();
  const areaNameMap = new Map<string, string>();

  for (let i = 0; i < areaBreakdown.length; i++) {
    const item = areaBreakdown[i];
    const gymId = item.area.gym_id || 'unknown';
    const matchedGym = item.gym || gymsById.get(gymId);
    const gymName = matchedGym?.name || 'Gym';
    const areaLabel = matchedGym?.name ? `${matchedGym.name} • ${item.area.name}` : item.area.name;
    areaNameMap.set(item.area.id, areaLabel);

    let group = groupMap.get(gymId);
    if (!group) {
      group = {
        gym: matchedGym,
        gymName,
        items: [],
        totalSent: 0,
        totalBoulders: 0,
        pct: 0
      };
      groupMap.set(gymId, group);
    }
    group.items.push(item);
    group.totalSent += item.sent;
    group.totalBoulders += item.total;
  }

  const gymGroups = Array.from(groupMap.values());
  for (let i = 0; i < gymGroups.length; i++) {
    const g = gymGroups[i];
    g.pct = g.totalBoulders > 0 ? Math.round((g.totalSent / g.totalBoulders) * 100) : 0;
  }

  return { gymGroups, areaNameMap };
}

/**
 * Single-pass O(A) attempt efficiency aggregator:
 * Flashes (1 try) vs Quick Sends (2-3 tries) vs Project Battles (4+ tries).
 */
export function computeEfficiencyMetrics(
  filteredAttempts: readonly Attempt[],
  viewMode: 'my' | 'group',
  targetUserId?: string | null
): EfficiencyMetrics {
  let totalSents = 0;
  let flashCount = 0;
  let quickSendCount = 0;
  let projectSendCount = 0;

  for (let i = 0; i < filteredAttempts.length; i++) {
    const a = filteredAttempts[i];
    if (viewMode === 'my' && targetUserId && a.user_id !== targetUserId) continue;
    if (!isSendStatus(a.status)) continue;

    totalSents += 1;
    if (isEffectiveFlash(a.status, a.attempt_count)) {
      flashCount += 1;
    } else if (a.attempt_count >= 2 && a.attempt_count <= 3) {
      quickSendCount += 1;
    } else if (a.attempt_count >= 4) {
      projectSendCount += 1;
    }
  }

  const flashPct = totalSents > 0 ? Math.round((flashCount / totalSents) * 100) : 0;
  const quickSendPct = totalSents > 0 ? Math.round((quickSendCount / totalSents) * 100) : 0;
  const projectSendPct = totalSents > 0 ? Math.max(0, 100 - flashPct - quickSendPct) : 0;

  return {
    totalSents,
    flashCount,
    quickSendCount,
    projectSendCount,
    flashPct,
    quickSendPct,
    projectSendPct
  };
}

/**
 * Builds Grade Pyramid rows (descending grade order) and base volume metrics.
 */
export function computeGradePyramidData(perGrade: GradeStatsMap): GradePyramidData {
  let maxSendsAnyGrade = 1;
  for (let i = 0; i < GRADES.length; i++) {
    const sent = perGrade[GRADES[i]]?.sent ?? 0;
    if (sent > maxSendsAnyGrade) maxSendsAnyGrade = sent;
  }

  const baseVolume =
    (perGrade['V0']?.sent || 0) +
    (perGrade['V1']?.sent || 0) +
    (perGrade['V2']?.sent || 0) +
    (perGrade['V3']?.sent || 0);

  const rows: GradePyramidRow[] = [];
  for (let i = GRADES.length - 1; i >= 0; i--) {
    const grade = GRADES[i];
    const data = perGrade[grade];
    if (!data || (data.sent === 0 && data.attempted === 0)) continue;

    const flashes = data.flashed;
    const regularSends = Math.max(0, data.sent - data.flashed);
    const totalSends = data.sent;
    const widthPct = Math.max(
      Math.round((totalSends / maxSendsAnyGrade) * 100),
      totalSends > 0 ? 14 : 6
    );
    const flashSharePct = totalSends > 0 ? (flashes / totalSends) * 100 : 0;
    const regularSharePct = totalSends > 0 ? (regularSends / totalSends) * 100 : 0;
    const sendRatePct = data.attempted > 0 ? Math.round((totalSends / data.attempted) * 100) : 0;

    rows.push({
      grade,
      flashes,
      regularSends,
      totalSends,
      attempted: data.attempted,
      widthPct,
      flashSharePct,
      regularSharePct,
      sendRatePct
    });
  }

  return { rows, baseVolume, maxSendsAnyGrade };
}

/**
 * Builds precomputed Send % and Flash % conversion rows sorted ascending or descending.
 */
export function computeGradeConversionRows(
  perGrade: GradeStatsMap,
  sortOrder: 'asc' | 'desc'
): GradeConversionRow[] {
  const rows: GradeConversionRow[] = [];
  for (let i = 0; i < GRADES.length; i++) {
    const grade = GRADES[i];
    const data = perGrade[grade];
    if (!data || data.attempted === 0) continue;

    rows.push({
      grade,
      sent: data.sent,
      flashed: data.flashed,
      attempted: data.attempted,
      sendPct: Math.round((data.sent / data.attempted) * 100),
      flashPct: Math.round((data.flashed / data.attempted) * 100)
    });
  }

  return sortOrder === 'asc' ? rows : rows.reverse();
}

/**
 * Builds session timeline series for Max Grade, Cumulative Sends, and Session Volume charts,
 * plus the 4 most recent sessions for the activity log.
 */
export function computeTimelineData(
  filteredAttempts: readonly Attempt[],
  allBoulders: readonly Boulder[],
  climbers: readonly Profile[],
  viewMode: 'my' | 'group',
  targetUserId: string | undefined,
  activeColor: string
): TimelineData {
  const boulderMap = indexById(allBoulders);
  const climberMap = indexById(climbers);
  const dateMap = new Map<string, Attempt[]>();

  for (let i = 0; i < filteredAttempts.length; i++) {
    const a = filteredAttempts[i];
    if (viewMode === 'my' && targetUserId && a.user_id !== targetUserId) continue;
    const dateKey = getAttemptDateKey(a.logged_at);
    if (!dateKey) continue;

    let bucket = dateMap.get(dateKey);
    if (!bucket) {
      bucket = [];
      dateMap.set(dateKey, bucket);
    }
    bucket.push(a);
  }

  const sortedDates = Array.from(dateMap.keys()).sort();
  let runningCumulative = 0;
  let allTimeHighGradeIdx = -1;
  let minValidGradeIdx = Infinity;
  let maxValidGradeIdx = -1;
  let maxVolume = 1;

  // For group view, also index per-date-per-climber in a single pass
  const groupPerDateClimber =
    viewMode === 'group' ? new Map<string, Map<string, Attempt[]>>() : null;

  const sessions: TimelineSession[] = sortedDates.map((dateStr) => {
    const dayAttempts = dateMap.get(dateStr) || [];
    const sendsList: TimelineSessionSend[] = [];
    let totalSends = 0;
    let totalFlashes = 0;
    let sessionMaxGrade: Grade | null = null;
    let sessionMaxIdx = -1;

    let climberDateBucket: Map<string, Attempt[]> | undefined;
    if (groupPerDateClimber) {
      climberDateBucket = new Map<string, Attempt[]>();
      groupPerDateClimber.set(dateStr, climberDateBucket);
    }

    for (let i = 0; i < dayAttempts.length; i++) {
      const a = dayAttempts[i];
      if (climberDateBucket) {
        let userList = climberDateBucket.get(a.user_id);
        if (!userList) {
          userList = [];
          climberDateBucket.set(a.user_id, userList);
        }
        userList.push(a);
      }

      if (!isSendStatus(a.status)) continue;
      totalSends += 1;
      if (isFlashStatus(a.status)) totalFlashes += 1;

      const boulder = boulderMap.get(a.boulder_id);
      if (boulder) {
        const gIdx = getGradeIndex(boulder.grade);
        if (gIdx > sessionMaxIdx) {
          sessionMaxIdx = gIdx;
          sessionMaxGrade = boulder.grade;
        }
        sendsList.push({
          attempt: a,
          boulder,
          climber: climberMap.get(a.user_id)
        });
      }
    }

    if (sessionMaxIdx >= 0) {
      if (sessionMaxIdx < minValidGradeIdx) minValidGradeIdx = sessionMaxIdx;
      if (sessionMaxIdx > maxValidGradeIdx) maxValidGradeIdx = sessionMaxIdx;
      if (sessionMaxIdx > allTimeHighGradeIdx) allTimeHighGradeIdx = sessionMaxIdx;
    }

    runningCumulative += totalSends;
    if (totalSends > maxVolume) maxVolume = totalSends;

    return {
      date: dateStr,
      shortDateLabel: formatShortDate(dateStr),
      fullDateLabel: formatFullDate(dateStr),
      totalAttempts: dayAttempts.length,
      totalSends,
      totalFlashes,
      sessionMaxGrade,
      sessionMaxIdx,
      allTimeMaxGrade: allTimeHighGradeIdx >= 0 ? GRADES[allTimeHighGradeIdx] : null,
      cumulativeSends: runningCumulative,
      sendsList
    };
  });

  let groupMaxCumulative = 1;
  const climberSeries: ClimberTimelineSeries[] =
    viewMode === 'group' && groupPerDateClimber
      ? climbers.map((c, idx) => {
          let climberCumul = 0;
          const color = c.accent_color || getClimberColor(c, idx).hex || activeColor;

          const points: ClimberTimelinePoint[] = sortedDates.map((dateStr) => {
            const userDayAttempts = groupPerDateClimber.get(dateStr)?.get(c.id) || [];
            let sends = 0;
            let flashes = 0;
            let dayMaxGrade: Grade | null = null;
            let dayMaxIdx = -1;

            for (let i = 0; i < userDayAttempts.length; i++) {
              const a = userDayAttempts[i];
              if (!isSendStatus(a.status)) continue;
              sends += 1;
              if (isFlashStatus(a.status)) flashes += 1;
              const b = boulderMap.get(a.boulder_id);
              if (b) {
                const gIdx = getGradeIndex(b.grade);
                if (gIdx > dayMaxIdx) {
                  dayMaxIdx = gIdx;
                  dayMaxGrade = b.grade;
                }
              }
            }

            climberCumul += sends;
            return {
              date: dateStr,
              sends,
              flashes,
              sessionMaxGrade: dayMaxGrade,
              sessionMaxIdx: dayMaxIdx,
              cumulativeSends: climberCumul
            };
          });

          if (climberCumul > groupMaxCumulative) {
            groupMaxCumulative = climberCumul;
          }

          return { climber: c, color, points };
        })
      : [];

  const hasValidGrades = maxValidGradeIdx >= 0;
  const minGradeIdx = hasValidGrades ? Math.max(0, minValidGradeIdx - 1) : 0;
  const maxGradeIdx = hasValidGrades ? Math.max(minGradeIdx + 3, maxValidGradeIdx) : 5;
  const maxCumulative = Math.max(runningCumulative, 1);

  const recentSessions = sessions.slice(-4).reverse();

  return {
    sortedDates,
    sessions,
    recentSessions,
    climberSeries,
    minGradeIdx,
    maxGradeIdx,
    maxVolume,
    maxCumulative,
    groupMaxCumulative
  };
}

/**
 * Precomputes crew Elo demarcation rows in O(C + Demarcations) without repeated scans in JSX.
 */
export function computeGroupDemarcationRows(
  crewRatings: readonly ClimberRating[],
  climbers: readonly Profile[]
): GroupDemarcationRow[] {
  const climberIndexMap = new Map<string, { profile: Profile; color: ClimberColorConfig }>();
  for (let i = 0; i < climbers.length; i++) {
    const c = climbers[i];
    climberIndexMap.set(c.id, { profile: c, color: getClimberColor(c, i) });
  }

  const byTierId = new Map<string, DemarcationClimberChip[]>();
  let minCrewElo = Infinity;
  let maxCrewElo = -Infinity;
  let topClimber: ClimberRating | null = null;

  for (let i = 0; i < crewRatings.length; i++) {
    const r = crewRatings[i];
    if (r.elo < minCrewElo) minCrewElo = r.elo;
    if (r.elo > maxCrewElo) {
      maxCrewElo = r.elo;
      topClimber = r;
    }

    const meta = climberIndexMap.get(r.userId);
    const chip: DemarcationClimberChip = {
      userId: r.userId,
      displayName: r.profile?.display_name || meta?.profile.display_name || 'Climber',
      elo: r.elo,
      colorHex: meta?.color.hex || '#f59e0b'
    };

    const list = byTierId.get(r.currentLevel.id);
    if (list) {
      list.push(chip);
    } else {
      byTierId.set(r.currentLevel.id, [chip]);
    }
  }

  const hasCrew = crewRatings.length > 0;

  return ELO_DEMARCATIONS.map((demarcation) => {
    const climbersInTier = byTierId.get(demarcation.id) ?? [];
    const hasClimbers = climbersInTier.length > 0;
    const allCrewCleared = hasCrew && minCrewElo >= demarcation.maxElo;
    const isAboveCrew = hasCrew && maxCrewElo < demarcation.minElo;
    const closestClimber = isAboveCrew ? topClimber : null;
    const ptsNeeded = closestClimber ? Math.max(0, demarcation.minElo - closestClimber.elo) : 0;

    return {
      demarcation,
      climbersInTier,
      hasClimbers,
      allCrewCleared,
      isAboveCrew,
      closestClimber,
      ptsNeeded
    };
  });
}

/**
 * Precomputes individual Elo demarcation rows.
 */
export function computeIndividualDemarcationRows(
  activeRating: ClimberRating
): IndividualDemarcationRow[] {
  return ELO_DEMARCATIONS.map((demarcation) => {
    const isCurrent = activeRating.currentLevel.id === demarcation.id;
    const isPeakTier = activeRating.peakLevel?.id === demarcation.id && activeRating.peakElo !== null;
    const isAchieved = activeRating.elo >= demarcation.maxElo;
    const ptsNeeded = Math.max(0, demarcation.minElo - activeRating.elo);
    const depthNeeded = activeRating.depthNeededForNextLevel ?? 0;
    const needsDepthOnly =
      demarcation.id === activeRating.nextLevel?.id &&
      depthNeeded > 0 &&
      activeRating.pointsToNextLevel <= 1;

    return {
      demarcation,
      isCurrent,
      isPeakTier,
      isAchieved,
      ptsNeeded,
      needsDepthOnly,
      depthNeeded
    };
  });
}

export type ActiveStatsSummary = ClimberStatsData;
