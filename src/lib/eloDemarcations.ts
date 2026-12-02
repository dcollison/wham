import { Attempt, Boulder, Grade } from '../types';
import { getGradeIndex } from './domainUtils';

/**
 * Base Elo anchor for each V-grade.
 * Scaled so that:
 * - V3 is ~1,350 (the median regular gym climber)
 * - V4 is ~1,500 (solid seasoned gym regular)
 * - V8+ reaches ~2,100 (head routesetter / local crusher)
 * - V17 reaches ~2,950 (Will Bosi / world peak, matching Magnus Carlsen's chess ceiling)
 */
export const GRADE_ELO_BASE: Record<Grade, number> = {
  VB: 750,
  V0: 900,
  V1: 1050,
  V2: 1200,
  V3: 1350,
  V4: 1500,
  V5: 1650,
  V6: 1800,
  V7: 1950,
  V8: 2100,
  V9: 2250,
  'V10+': 2400
};

/**
 * Weights for top 15 sends in descending order of difficulty.
 * Gives higher weight to breakthrough sends while requiring depth across the pyramid.
 * Sum = 1.00
 */
export const TOP_15_WEIGHTS = [
  0.12, 0.10, 0.09, // Peak breakthrough sends (31%)
  0.08, 0.08, 0.07, 0.07, // Upper consolidation sends (30%)
  0.06, 0.06, 0.05, 0.05, // Bread & butter circuit sends (22%)
  0.05, 0.04, 0.04, 0.04 // Base volume sends (17%)
];

export const TOP_10_WEIGHTS = TOP_15_WEIGHTS.slice(0, 10);

/**
 * Bonus Elo awarded on each send based on attempt efficiency.
 */
export function getAttemptBonus(status: string, attemptCount: number): number {
  if (status === 'flashed' || attemptCount === 1) {
    return 40; // Flash bonus (+40 Elo)
  }
  if (attemptCount === 2) {
    return 20; // 2nd try send (+20 Elo)
  }
  if (attemptCount === 3) {
    return 10; // 3rd try send (+10 Elo)
  }
  return 0; // Standard working project send
}

export interface ScorecardSendItem {
  boulder: Boulder;
  attempt: Attempt;
  grade: Grade;
  holdColour: string;
  isFlash: boolean;
  attemptCount: number;
  sendElo: number;
  loggedAt: string;
  daysAgo: number;
  daysRemaining: number; // Days left before expiring from 60-day window
}

export interface EloDemarcation {
  id: string;
  minElo: number;
  maxElo: number; // Infinity for the top tier
  title: string;
  gradeEquivalent: string;
  shortGrade: string;
  subGradeDescription: string;
  tagline: string;
}

/**
 * Official Wham Elo Level Demarcations.
 * Calibrated around community benchmarks so that:
 * - 1,450 – 1,550 = Solid V4 Climber
 * - Clear 100-pt progression milestones from V0 to V10+
 */
export const ELO_DEMARCATIONS: EloDemarcation[] = [
  {
    id: 'vb',
    minElo: 0,
    maxElo: 1000,
    title: 'Base Builder',
    gradeEquivalent: 'VB',
    shortGrade: 'VB',
    subGradeDescription: 'Learning the fundamentals & footwork',
    tagline: 'Foundation'
  },
  {
    id: 'v0',
    minElo: 1000,
    maxElo: 1150,
    title: 'Solid V0 Climber',
    gradeEquivalent: 'V0',
    shortGrade: 'V0',
    subGradeDescription: 'Dialling in core gym movement',
    tagline: 'Intro'
  },
  {
    id: 'v1',
    minElo: 1150,
    maxElo: 1250,
    title: 'Solid V1 Climber',
    gradeEquivalent: 'V1',
    shortGrade: 'V1',
    subGradeDescription: 'Building body tension & flow',
    tagline: 'Developing'
  },
  {
    id: 'v2',
    minElo: 1250,
    maxElo: 1350,
    title: 'Solid V2 Climber',
    gradeEquivalent: 'V2',
    shortGrade: 'V2',
    subGradeDescription: 'Reliable on dynamic moves & crimps',
    tagline: 'Intermediate'
  },
  {
    id: 'v3',
    minElo: 1350,
    maxElo: 1450,
    title: 'Solid V3 Climber',
    gradeEquivalent: 'V3',
    shortGrade: 'V3',
    subGradeDescription: 'Consistent tickrate across V3 circuits',
    tagline: 'Gym Regular'
  },
  {
    id: 'v4',
    minElo: 1450,
    maxElo: 1550,
    title: 'Solid V4 Climber',
    gradeEquivalent: 'V4',
    shortGrade: 'V4',
    subGradeDescription: 'Solid tickrate across V4 circuits, projecting V5',
    tagline: 'Seasoned Regular'
  },
  {
    id: 'v5',
    minElo: 1550,
    maxElo: 1650,
    title: 'Solid V5 Climber',
    gradeEquivalent: 'V5',
    shortGrade: 'V5',
    subGradeDescription: 'Consistent on steep boards & technical beta',
    tagline: 'Strong Regular'
  },
  {
    id: 'v6',
    minElo: 1650,
    maxElo: 1750,
    title: 'Solid V6 Climber',
    gradeEquivalent: 'V6',
    shortGrade: 'V6',
    subGradeDescription: 'Unlocking difficult micro-crimps & power moves',
    tagline: 'Advanced'
  },
  {
    id: 'v7',
    minElo: 1750,
    maxElo: 1850,
    title: 'Solid V7 Climber',
    gradeEquivalent: 'V7',
    shortGrade: 'V7',
    subGradeDescription: 'High finger strength & high-angle board proficiency',
    tagline: 'High Advanced'
  },
  {
    id: 'v8',
    minElo: 1850,
    maxElo: 1950,
    title: 'Solid V8 Climber',
    gradeEquivalent: 'V8',
    shortGrade: 'V8',
    subGradeDescription: 'Local crusher benchmark; sends hardest sets with ease',
    tagline: 'Local Crusher'
  },
  {
    id: 'v9',
    minElo: 1950,
    maxElo: 2050,
    title: 'Solid V9 Climber',
    gradeEquivalent: 'V9',
    shortGrade: 'V9',
    subGradeDescription: 'Routesetter & competition-tier execution',
    tagline: 'Elite'
  },
  {
    id: 'v10_plus',
    minElo: 2050,
    maxElo: 2200,
    title: 'Solid V10+ Crusher',
    gradeEquivalent: 'V10+',
    shortGrade: 'V10+',
    subGradeDescription: 'National competition finalist territory',
    tagline: 'Master'
  },
  {
    id: 'apex',
    minElo: 2200,
    maxElo: Infinity,
    title: 'Apex World Class',
    gradeEquivalent: 'V12+',
    shortGrade: 'Apex',
    subGradeDescription: 'World cup & international peak performance',
    tagline: 'Legend'
  }
];

const V10_PLUS_GRADE_INDEX = getGradeIndex('V10+');

const DEMARCATION_INDEX_MAP: ReadonlyMap<string, number> = new Map(
  ELO_DEMARCATIONS.map((d, idx) => [d.id, idx])
);

const DEMARCATION_MIN_GRADE_INDEX: ReadonlyMap<string, number> = new Map(
  ELO_DEMARCATIONS.map((d) => {
    const idx = getGradeIndex(d.gradeEquivalent);
    return [d.id, idx >= 0 ? idx : V10_PLUS_GRADE_INDEX];
  })
);

function getDemarcationMinGradeIndex(demarcation: EloDemarcation): number {
  const cached = DEMARCATION_MIN_GRADE_INDEX.get(demarcation.id);
  if (cached !== undefined) return cached;
  const idx = getGradeIndex(demarcation.gradeEquivalent);
  return idx >= 0 ? idx : V10_PLUS_GRADE_INDEX;
}

/**
 * Minimum number of sends at or above grade required in the active scorecard
 * to demonstrate consistent pyramid volume and depth for that level demarcation.
 */
export function getRequiredPyramidDepth(demarcationId: string): number {
  switch (demarcationId) {
    case 'vb':
      return 0; // Base builder entry tier
    case 'v0':
      return 1; // 1 send needed to establish gym baseline
    case 'v1':
      return 2; // 2 sends to confirm out of intro
    default:
      // For V2 through V10+ and Apex: requires consistent pyramid depth
      // of at least 3 sends at or above that grade.
      return 3;
  }
}

function countSendsAtOrAbove(
  topSends: readonly Pick<ScorecardSendItem, 'grade'>[],
  minGradeIdx: number
): number {
  let count = 0;
  for (let i = 0; i < topSends.length; i++) {
    if (getGradeIndex(topSends[i].grade) >= minGradeIdx) {
      count += 1;
    }
  }
  return count;
}

/**
 * Checks if a climber has demonstrated consistent pyramid volume and depth
 * for a given level demarcation.
 */
export function hasPyramidDepthForDemarcation(
  demarcation: EloDemarcation,
  topSends?: Pick<ScorecardSendItem, 'grade'>[]
): boolean {
  if (topSends === undefined) return true;
  const requiredCount = getRequiredPyramidDepth(demarcation.id);
  if (requiredCount === 0) return true;
  return countSendsAtOrAbove(topSends, getDemarcationMinGradeIndex(demarcation)) >= requiredCount;
}

function findNominalDemarcationIndex(safeElo: number): number {
  for (let i = 0; i < ELO_DEMARCATIONS.length; i++) {
    const d = ELO_DEMARCATIONS[i];
    if (d.maxElo === Infinity ? safeElo >= d.minElo : safeElo >= d.minElo && safeElo < d.maxElo) {
      return i;
    }
  }
  return 0;
}

/**
 * Finds the level demarcation corresponding to a given Elo rating,
 * gated by consistent pyramid volume and depth when top sends are provided.
 */
export function getLevelDemarcation(
  elo: number,
  topSends?: Pick<ScorecardSendItem, 'grade'>[]
): EloDemarcation {
  const safeElo = Number.isFinite(elo) ? Math.max(0, elo) : 1000;
  const nominalIndex = findNominalDemarcationIndex(safeElo);
  const nominal = ELO_DEMARCATIONS[nominalIndex];

  if (topSends === undefined || hasPyramidDepthForDemarcation(nominal, topSends)) {
    return nominal;
  }

  for (let i = nominalIndex - 1; i >= 0; i--) {
    const lowerTier = ELO_DEMARCATIONS[i];
    if (hasPyramidDepthForDemarcation(lowerTier, topSends)) {
      return lowerTier;
    }
  }

  return ELO_DEMARCATIONS[0];
}

/**
 * Gets the next level demarcation above the current rating (or null if max tier),
 * taking into account pyramid depth.
 */
export function getNextLevelDemarcation(
  elo: number,
  topSends?: Pick<ScorecardSendItem, 'grade'>[]
): EloDemarcation | null {
  const current = getLevelDemarcation(elo, topSends);
  const currentIndex = DEMARCATION_INDEX_MAP.get(current.id) ?? -1;
  if (currentIndex >= 0 && currentIndex < ELO_DEMARCATIONS.length - 1) {
    return ELO_DEMARCATIONS[currentIndex + 1];
  }
  return null;
}

/**
 * Computes exact progress metrics toward the next level demarcation.
 */
export function getDemarcationProgress(
  elo: number,
  topSends?: Pick<ScorecardSendItem, 'grade'>[]
): {
  currentLevel: EloDemarcation;
  nextLevel: EloDemarcation | null;
  pointsToNextLevel: number;
  levelProgress: number;
  depthNeededForNextLevel?: number;
} {
  const safeElo = Number.isFinite(elo) ? Math.max(0, elo) : 1000;
  const currentLevel = getLevelDemarcation(safeElo, topSends);
  const currentIndex = DEMARCATION_INDEX_MAP.get(currentLevel.id) ?? -1;
  const nextLevel =
    currentIndex >= 0 && currentIndex < ELO_DEMARCATIONS.length - 1
      ? ELO_DEMARCATIONS[currentIndex + 1]
      : null;

  if (!nextLevel || currentLevel.maxElo === Infinity) {
    return {
      currentLevel,
      nextLevel: null,
      pointsToNextLevel: 0,
      levelProgress: 100
    };
  }

  const range = currentLevel.maxElo - currentLevel.minElo;
  const progressRaw = range > 0 ? ((safeElo - currentLevel.minElo) / range) * 100 : 0;
  const levelProgress = Math.min(100, Math.max(0, Math.round(progressRaw * 10) / 10));
  const pointsToNextLevel = Math.max(0, currentLevel.maxElo - safeElo);

  let depthNeededForNextLevel: number | undefined;
  if (topSends) {
    const required = getRequiredPyramidDepth(nextLevel.id);
    const existing = countSendsAtOrAbove(topSends, getDemarcationMinGradeIndex(nextLevel));
    depthNeededForNextLevel = Math.max(0, required - existing);
  }

  return {
    currentLevel,
    nextLevel,
    pointsToNextLevel,
    levelProgress,
    depthNeededForNextLevel
  };
}

/**
 * Translates an Elo number into an intuitive bouldering title and bracket,
 * taking into account pyramid depth when available.
 */
export function getClimberTitleFromElo(
  elo: number,
  topSends?: Pick<ScorecardSendItem, 'grade'>[],
  rawElo?: number
): {
  title: string;
  gradeEquivalent: string;
  subGradeDescription: string;
  levelDemarcation: EloDemarcation;
} {
  const safeElo = Number.isFinite(elo) ? Math.max(0, elo) : 1000;
  const demarcation = getLevelDemarcation(safeElo, topSends);

  let subGradeDescription = demarcation.subGradeDescription;
  let gradeEquivalent = demarcation.gradeEquivalent;

  if (demarcation.maxElo !== Infinity && demarcation.maxElo - demarcation.minElo >= 100) {
    const range = demarcation.maxElo - demarcation.minElo;
    const progress = (safeElo - demarcation.minElo) / range;

    if (progress >= 0.7 && (!topSends || topSends.length > 0)) {
      gradeEquivalent =
        demarcation.gradeEquivalent.endsWith('+') || demarcation.id === 'vb'
          ? demarcation.gradeEquivalent
          : `${demarcation.gradeEquivalent}+`;

      const currentIndex = DEMARCATION_INDEX_MAP.get(demarcation.id) ?? -1;
      const nextTier =
        currentIndex >= 0 && currentIndex < ELO_DEMARCATIONS.length - 1
          ? ELO_DEMARCATIONS[currentIndex + 1]
          : null;
      const isPointsQualifiedForNext =
        (rawElo !== undefined && nextTier && rawElo >= nextTier.minElo) ||
        safeElo >= demarcation.maxElo - 1;

      if (topSends && nextTier && isPointsQualifiedForNext && !hasPyramidDepthForDemarcation(nextTier, topSends)) {
        subGradeDescription = `High flash confidence on ${demarcation.gradeEquivalent}, projecting ${nextTier.gradeEquivalent} (needs pyramid depth at ${nextTier.gradeEquivalent})`;
      } else {
        subGradeDescription = `High flash confidence on ${demarcation.gradeEquivalent}, projecting the next level`;
      }
    } else if (progress <= 0.25 || (topSends && topSends.length === 0)) {
      subGradeDescription = demarcation.subGradeDescription;
    }
  }

  return {
    title: demarcation.title,
    gradeEquivalent,
    subGradeDescription,
    levelDemarcation: demarcation
  };
}

/**
 * Calculates estimated percentile of regular gym climbers (climbs >= 1x / week)
 * using a cumulative normal distribution model.
 */
export function calculateClimberPercentile(elo: number): number {
  const mean = 1350;
  const stdDev = 240;
  const z = (elo - mean) / stdDev;

  // Abramowitz and Stegun numerical approximation for normal CDF
  const t = 1.0 / (1.0 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const prob =
    d *
    t *
    (0.31938153 +
      t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));

  const percentile = z > 0 ? (1.0 - prob) * 100 : prob * 100;
  return Math.min(99.9, Math.max(1.0, Math.round(percentile * 10) / 10));
}
