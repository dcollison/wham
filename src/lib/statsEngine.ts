import { Boulder, Attempt, Profile, Grade, GRADES } from '../types';
import {
  getAttemptDateKey,
  getGradeIndex,
  indexById,
  isFlashStatus,
  isSendStatus
} from './domainUtils';

export interface GradeStat {
  sent: number;
  flashed: number;
  attempted: number;
  totalAttemptsSum: number;
}

export type GradeStatsMap = Record<Grade, GradeStat>;

export interface ClimberStatsData {
  userId: string;
  totalSends: number;
  totalFlashes: number;
  totalAttempted: number;
  flashRate: number;
  flashOfSendsRate: number;
  sendRate: number;
  averageAttemptsOnSend: string;
  maxProjectFight: number;
  distinctColorsCount: number;
  sessionDaysCount: number;
  hardestSend: Grade | null;
  perGrade: GradeStatsMap;
  sentActiveCount: number;
  uniqueBouldersTopped: number;
  pyramidPoints: number;
}

export interface AccoladeItem {
  id: string;
  title: string;
  subtitle: string;
  climber: Profile;
  value: string;
}

export function createEmptyPerGrade(): GradeStatsMap {
  const acc = {} as GradeStatsMap;
  for (let i = 0; i < GRADES.length; i++) {
    acc[GRADES[i]] = { sent: 0, flashed: 0, attempted: 0, totalAttemptsSum: 0 };
  }
  return acc;
}

/**
 * Single-pass O(A + B) stats aggregator shared by personal and group views.
 */
function aggregateStats(
  userId: string,
  filteredAttempts: Attempt[],
  filteredBoulders: Boulder[],
  activeGymBoulders: Boulder[],
  filterUserId: string | null,
  countUniqueBoulders: boolean
): ClimberStatsData {
  const boulderMap = indexById(filteredBoulders);
  const perGrade = createEmptyPerGrade();
  const distinctColors = new Set<string>();
  const sessionDays = new Set<string>();
  const sentBoulderIds = new Set<string>();

  let totalAttempted = 0;
  let totalSends = 0;
  let totalFlashes = 0;
  let totalAttemptsOnSend = 0;
  let maxProjectFight = 0;
  let hardestSend: Grade | null = null;
  let maxGradeIndex = -1;
  let pyramidPoints = 0;

  for (let i = 0; i < filteredAttempts.length; i++) {
    const a = filteredAttempts[i];
    if (filterUserId !== null && a.user_id !== filterUserId) continue;

    totalAttempted += 1;

    const dateKey = getAttemptDateKey(a.logged_at);
    if (dateKey) sessionDays.add(dateKey);

    const boulder = boulderMap.get(a.boulder_id);
    const isFlash = isFlashStatus(a.status);
    const isSend = isSendStatus(a.status);

    if (boulder) {
      const gradeStat = perGrade[boulder.grade];
      if (gradeStat) {
        gradeStat.attempted += 1;
        if (isFlash) {
          gradeStat.flashed += 1;
          gradeStat.sent += 1;
          gradeStat.totalAttemptsSum += 1;
        } else if (a.status === 'sent') {
          gradeStat.sent += 1;
          gradeStat.totalAttemptsSum += a.attempt_count;
        }
      }
    }

    if (isSend) {
      totalSends += 1;
      if (isFlash) totalFlashes += 1;
      totalAttemptsOnSend += a.attempt_count;
      if (a.attempt_count > maxProjectFight) {
        maxProjectFight = a.attempt_count;
      }
      sentBoulderIds.add(a.boulder_id);

      if (boulder) {
        const gradeIdx = getGradeIndex(boulder.grade);
        if (gradeIdx > maxGradeIndex) {
          maxGradeIndex = gradeIdx;
          hardestSend = boulder.grade;
        }
        pyramidPoints += Math.max(gradeIdx, 0) + 1;
        if (boulder.hold_colour) {
          distinctColors.add(boulder.hold_colour);
        }
      }
    }
  }

  let sentActiveCount = 0;
  for (let i = 0; i < activeGymBoulders.length; i++) {
    if (sentBoulderIds.has(activeGymBoulders[i].id)) {
      sentActiveCount += 1;
    }
  }

  const flashRate = totalAttempted > 0 ? Math.round((totalFlashes / totalAttempted) * 100) : 0;
  const sendRate = totalAttempted > 0 ? Math.round((totalSends / totalAttempted) * 100) : 0;
  const flashOfSendsRate = totalSends > 0 ? Math.round((totalFlashes / totalSends) * 100) : 0;
  const averageAttemptsOnSend = totalSends > 0 ? (totalAttemptsOnSend / totalSends).toFixed(1) : '0';

  return {
    userId,
    totalSends,
    totalFlashes,
    totalAttempted,
    flashRate,
    flashOfSendsRate,
    sendRate,
    averageAttemptsOnSend,
    maxProjectFight,
    distinctColorsCount: distinctColors.size,
    sessionDaysCount: sessionDays.size,
    hardestSend,
    perGrade,
    sentActiveCount,
    uniqueBouldersTopped: countUniqueBoulders ? sentBoulderIds.size : totalSends,
    pyramidPoints
  };
}

export function computeClimberStats(
  userId: string,
  filteredAttempts: Attempt[],
  filteredBoulders: Boulder[],
  activeGymBoulders: Boulder[]
): ClimberStatsData {
  return aggregateStats(userId, filteredAttempts, filteredBoulders, activeGymBoulders, userId, false);
}

export function computeGroupStats(
  filteredAttempts: Attempt[],
  filteredBoulders: Boulder[],
  activeGymBoulders: Boulder[]
): ClimberStatsData {
  return aggregateStats('group', filteredAttempts, filteredBoulders, activeGymBoulders, null, true);
}

export interface ClimberStatsEntry extends ClimberStatsData {
  profile: Profile;
  color: { hex: string; bg: string; text: string; border: string; ring: string; badgeBg: string; name: string };
}

interface AccoladeDefinition {
  id: string;
  title: string;
  subtitle: string;
  score: (c: ClimberStatsEntry) => number;
  formatValue: (c: ClimberStatsEntry) => string;
  minThreshold: (c: ClimberStatsEntry) => boolean;
}

const ACCOLADE_DEFINITIONS: readonly AccoladeDefinition[] = [
  {
    id: 'apex-crusher',
    title: 'Apex Crusher',
    subtitle: 'Hardest grade topped',
    score: (c) => (c.hardestSend ? getGradeIndex(c.hardestSend) * 100 + c.totalSends : -1),
    formatValue: (c) => `${c.hardestSend || 'V0'} Top Grade`,
    minThreshold: (c) => Boolean(c.hardestSend)
  },
  {
    id: 'flash-artist',
    title: 'Flash Artist',
    subtitle: 'First-try on-sight rate',
    score: (c) => (c.totalSends >= 2 ? c.flashOfSendsRate * 10 + c.totalFlashes : c.totalFlashes * 5),
    formatValue: (c) => `${c.flashOfSendsRate}% (${c.totalFlashes} flashes)`,
    minThreshold: (c) => c.totalFlashes > 0
  },
  {
    id: 'project-battler',
    title: 'Project Battler',
    subtitle: 'Tenacity & grit on a send',
    score: (c) => (c.maxProjectFight > 1 ? c.maxProjectFight * 10 + c.totalAttempted : c.totalAttempted),
    formatValue: (c) => (c.maxProjectFight > 1 ? `${c.maxProjectFight} tries fight` : `${c.totalAttempted} tries`),
    minThreshold: (c) => c.totalAttempted > 0
  },
  {
    id: 'circuit-explorer',
    title: 'Circuit Explorer',
    subtitle: 'Hold variety across gym',
    score: (c) => c.distinctColorsCount * 10 + c.totalSends,
    formatValue: (c) => `${c.distinctColorsCount} circuits sent`,
    minThreshold: (c) => c.distinctColorsCount > 0
  },
  {
    id: 'the-sniper',
    title: 'The Sniper',
    subtitle: 'Clean send efficiency',
    score: (c) => (c.totalSends >= 2 ? Math.round((10 - Math.min(parseFloat(c.averageAttemptsOnSend), 9)) * 100) : 0),
    formatValue: (c) => `${c.averageAttemptsOnSend} tries/send`,
    minThreshold: (c) => c.totalSends >= 2
  },
  {
    id: 'session-devotee',
    title: 'Session Devotee',
    subtitle: 'Consistency on the mats',
    score: (c) => c.sessionDaysCount * 10 + c.totalSends,
    formatValue: (c) => `${c.sessionDaysCount} session days`,
    minThreshold: (c) => c.sessionDaysCount > 0
  }
];

export function computeAccolades(climberStatsList: ClimberStatsEntry[]): AccoladeItem[] {
  if (climberStatsList.length === 0) return [];

  const activeClimbers = climberStatsList.filter((c) => c.totalAttempted > 0);
  if (activeClimbers.length === 0) return [];

  const assignmentCounts = new Map<string, number>();
  const results: AccoladeItem[] = [];

  for (let d = 0; d < ACCOLADE_DEFINITIONS.length; d++) {
    const def = ACCOLADE_DEFINITIONS[d];
    let minAssignments = Infinity;
    const eligible: ClimberStatsEntry[] = [];

    for (let i = 0; i < activeClimbers.length; i++) {
      const climber = activeClimbers[i];
      if (!def.minThreshold(climber)) continue;
      eligible.push(climber);
      const count = assignmentCounts.get(climber.userId) ?? 0;
      if (count < minAssignments) minAssignments = count;
    }

    if (eligible.length === 0) continue;

    let winner: ClimberStatsEntry | null = null;
    let bestScore = -Infinity;

    for (let i = 0; i < eligible.length; i++) {
      const climber = eligible[i];
      if ((assignmentCounts.get(climber.userId) ?? 0) !== minAssignments) continue;
      const s = def.score(climber);
      if (winner === null || s > bestScore) {
        winner = climber;
        bestScore = s;
      }
    }

    if (winner && bestScore >= 0) {
      assignmentCounts.set(winner.userId, (assignmentCounts.get(winner.userId) ?? 0) + 1);
      results.push({
        id: def.id,
        title: def.title,
        subtitle: def.subtitle,
        climber: winner.profile,
        value: def.formatValue(winner)
      });
    }
  }

  return results;
}
