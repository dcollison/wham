import {
  Attempt,
  Boulder,
  Grade,
  Gym,
  GymArea,
  HOLD_COLORS,
  Profile,
  normalizeHoldColor
} from '../types';
import {
  MS_PER_DAY,
  formatMonthKey,
  formatMonthLabels,
  getGradeIndex,
  indexById,
  isEffectiveFlash,
  isSendStatus,
  isUntriedStatus
} from './domainUtils';
import {
  ClimberEloArc,
  computeClimberEloArc
} from './ratingEngine';
import {
  calculateBoulderCompPoints,
  computeGymCompLeaderboard
} from './compScoring';

export const METERS_PER_BOULDER = 4.5;

export const VERTICAL_LANDMARKS = [
  { id: 'big_ben', name: 'Big Ben', heightMeters: 96 },
  { id: 'shard', name: 'The Shard', heightMeters: 310 },
  { id: 'burj_khalifa', name: 'Burj Khalifa', heightMeters: 828 },
  { id: 'ben_nevis', name: 'Ben Nevis', heightMeters: 1345 },
  { id: 'everest', name: 'Mount Everest', heightMeters: 8849 }
] as const;

export type TimeOfDayBucket = 'morning' | 'lunch' | 'evening' | 'late_night';

export interface WrappedYearInNumbers {
  totalSends: number;
  totalFlashes: number;
  totalTries: number;
  totalAttemptsLogged: number;
  uniqueBouldersSent: number;
  sessionDaysCount: number;
  longestWeeklyStreak: number;
  firstDateKey: string | null;
  lastDateKey: string | null;
  activeSpanLabel: string | null;
  activeClimbersCount: number;
}

export interface CrewClimberEloArcEntry {
  climber: Profile;
  arc: ClimberEloArc;
}

export interface WrappedPeakForm {
  individualArc: ClimberEloArc | null;
  crewLeader: CrewClimberEloArcEntry | null;
  biggestClimber: CrewClimberEloArcEntry | null;
  avgPeakElo: number | null;
  crewArcs: CrewClimberEloArcEntry[];
}

export interface GradeHighlight {
  grade: Grade;
  count: number;
  boulder: Boulder;
  areaName: string;
  gymName: string;
  loggedAt?: string;
  climber?: Profile;
}

export interface BreakthroughGradeItem {
  grade: Grade;
  dateKey: string;
  boulder: Boulder;
  areaName: string;
  gymName: string;
  isFlash: boolean;
  climber?: Profile;
}

export interface WrappedGradeProgression {
  hardestSend: GradeHighlight | null;
  hardestFlash: GradeHighlight | null;
  baselineMaxGrade: Grade | null;
  breakthroughGrades: BreakthroughGradeItem[];
}

export interface SessionParticipantSummary {
  climber: Profile;
  sends: number;
  flashes: number;
  compPoints: number;
}

export interface WrappedBiggestSession {
  dateKey: string;
  gymId: string;
  gymName: string;
  sendsCount: number;
  flashesCount: number;
  triesCount: number;
  compPoints: number;
  hardestGrade: Grade | null;
  areasVisited: string[];
  participants: SessionParticipantSummary[];
}

export interface WrappedMonthSummary {
  monthKey: string;
  label: string;
  shortLabel: string;
  points: number;
  tops: number;
  flashes: number;
  rank: number | null;
  isCurrent: boolean;
  champion: Profile | null;
}

export interface CrewCrownTallyEntry {
  climber: Profile;
  crowns: number;
  podiums: number;
  totalPoints: number;
}

export interface CurrentMonthStanding {
  monthKey: string;
  label: string;
  points: number;
  rank: number | null;
  leader: Profile | null;
}

export interface WrappedMonthlyComp {
  crowns: number;
  podiums: number;
  totalCompPoints: number;
  monthsActive: number;
  bestMonth: WrappedMonthSummary | null;
  monthlyHistory: WrappedMonthSummary[];
  crownTally: CrewCrownTallyEntry[];
  currentMonthStanding: CurrentMonthStanding | null;
}

export interface HoldColorStat {
  color: string;
  hex: string;
  sends: number;
  flashes: number;
  attempted: number;
  totalTries: number;
  triesOnSends: number;
  sendSharePct: number;
  sendRatePct: number;
  avgTries: number;
  avgTriesOnSend: number;
}

export interface WrappedHoldColorDna {
  signature: HoldColorStat | null;
  kryptonite: HoldColorStat | null;
  breakdown: HoldColorStat[];
  tagline: string | null;
  kryptoniteTagline: string | null;
}

export interface GymVisitStat {
  gymId: string;
  gymName: string;
  visitDays: number;
  visitSharePct: number;
  sends: number;
  attempts: number;
}

export interface AreaVisitStat {
  areaId: string;
  areaName: string;
  gymName: string;
  sends: number;
  attempts: number;
  tries: number;
  visitDays: number;
}

export interface WrappedHomeTurf {
  topGym: GymVisitStat | null;
  gymSplit: GymVisitStat[];
  topArea: AreaVisitStat | null;
  topAreas: AreaVisitStat[];
}

export interface WeekdayStat {
  dayIndex: number; // 0 = Mon .. 6 = Sun
  name: string;
  shortName: string;
  sessions: number;
  sends: number;
  sharePct: number;
}

export interface TimeBucketStat {
  bucket: TimeOfDayBucket;
  label: string;
  title: string;
  subtitle: string;
  rangeLabel: string;
  sessions: number;
  sharePct: number;
}

export interface WrappedSessionRhythm {
  favouriteDay: WeekdayStat | null;
  weekdayBreakdown: WeekdayStat[];
  timeOfDayVibe: TimeBucketStat | null;
  timeBuckets: TimeBucketStat[];
  timedSessionsCount: number;
  rhythmHeadline: string | null;
}

export interface WrappedFlashVsGrinder {
  totalSends: number;
  flashes: number;
  quickSends: number;
  grinderSends: number;
  multiTrySends: number;
  flashPct: number;
  quickSendPct: number;
  grinderPct: number;
  multiTryPct: number;
  avgAttemptsPerSend: number;
  sendConversionPct: number;
  archetype: string;
  archetypeSubtitle: string;
}

export interface NemesisEntry {
  boulder: Boulder;
  attemptCount: number;
  gymName: string;
  areaName: string;
  loggedAt?: string;
  climber?: Profile;
}

export interface CrewCombinedNemesisEntry {
  boulder: Boulder;
  totalTries: number;
  climbersSent: number;
  gymName: string;
  areaName: string;
}

export interface HeartbreakerEntry {
  boulder: Boulder;
  attemptCount: number;
  isArchived: boolean;
  gymName: string;
  areaName: string;
  loggedAt?: string;
  climber?: Profile;
  climbersTriedCount: number;
  wasCompletelyUnsentByCrew: boolean;
}

export interface WrappedNemesisAndHeartbreaker {
  nemesis: NemesisEntry | null;
  crewCombinedNemesis: CrewCombinedNemesisEntry | null;
  heartbreaker: HeartbreakerEntry | null;
}

export interface VerticalLandmarkComparison {
  id: string;
  name: string;
  heightMeters: number;
  multiple: number;
  pct: number;
  displayLabel: string;
}

export interface WrappedVerticalHeight {
  metersPerBoulder: number;
  totalSends: number;
  totalMeters: number;
  shardMultiple: number;
  burjMultiple: number;
  benNevisPct: number;
  everestPct: number;
  landmarks: VerticalLandmarkComparison[];
  headlineComparison: string;
}

export interface TwinMatch {
  climber: Profile;
  sharedBouldersSent: number;
  boulderOverlapPct: number;
  sharedSessionDays: number;
  otherTotalSends: number;
}

export interface CrewDuoMatch {
  climberA: Profile;
  climberB: Profile;
  sharedBouldersSent: number;
  sharedSessionDays: number;
}

export interface CrewPopularBoulder {
  boulder: Boulder;
  climbersSent: Profile[];
  areaName: string;
  gymName: string;
}

export interface WrappedClimbingTwin {
  topTwin: TwinMatch | null;
  allMatches: TwinMatch[];
  inseparableDuo: CrewDuoMatch | null;
  fullCrewSessionDays: number;
  crewThresholdForFullSession: number;
  mostPopularBoulder: CrewPopularBoulder | null;
}

export interface WrappedData {
  mode: 'individual' | 'crew';
  climber: Profile | null;
  hasActivity: boolean;
  yearInNumbers: WrappedYearInNumbers;
  peakForm: WrappedPeakForm;
  gradeProgression: WrappedGradeProgression;
  biggestSession: WrappedBiggestSession | null;
  monthlyComp: WrappedMonthlyComp;
  holdColorDna: WrappedHoldColorDna;
  homeTurf: WrappedHomeTurf;
  sessionRhythm: WrappedSessionRhythm;
  flashVsGrinder: WrappedFlashVsGrinder;
  nemesisAndHeartbreaker: WrappedNemesisAndHeartbreaker;
  verticalHeight: WrappedVerticalHeight;
  climbingTwin: WrappedClimbingTwin;
}

export interface ComputeWrappedInput {
  boulders: Boulder[];
  attempts: Attempt[];
  climbers: Profile[];
  gyms: Gym[];
  areas: GymArea[];
  mode: 'individual' | 'crew';
  userId?: string;
  referenceDate?: Date;
}

const WEEKDAY_META: ReadonlyArray<{ name: string; shortName: string }> = [
  { name: 'Monday', shortName: 'Mon' },
  { name: 'Tuesday', shortName: 'Tue' },
  { name: 'Wednesday', shortName: 'Wed' },
  { name: 'Thursday', shortName: 'Thu' },
  { name: 'Friday', shortName: 'Fri' },
  { name: 'Saturday', shortName: 'Sat' },
  { name: 'Sunday', shortName: 'Sun' }
];

const TIME_BUCKET_META: Record<
  TimeOfDayBucket,
  { label: string; title: string; subtitle: string; rangeLabel: string; shortDescriptor: string }
> = {
  morning: {
    label: 'Morning',
    title: 'Morning Crusher',
    subtitle: 'Early chalk, fresh skin, empty mats',
    rangeLabel: '5am – 12pm',
    shortDescriptor: 'Morning Crusher'
  },
  lunch: {
    label: 'Midday',
    title: 'Lunch Lapper',
    subtitle: 'Midday laps & sneaky daytime sends',
    rangeLabel: '12pm – 5pm',
    shortDescriptor: 'Lunch Lapper'
  },
  evening: {
    label: 'Evening',
    title: 'After-Work Night Owl',
    subtitle: 'Peak-hour post-work burns with the crew',
    rangeLabel: '5pm – 9pm',
    shortDescriptor: 'Night Regular'
  },
  late_night: {
    label: 'Late',
    title: 'Late Night Owl',
    subtitle: 'Closing-time projects under the gym lights',
    rangeLabel: '9pm – 5am',
    shortDescriptor: 'Late Night Owl'
  }
};

const TIME_BUCKET_ORDER: readonly TimeOfDayBucket[] = ['morning', 'lunch', 'evening', 'late_night'];

interface ParsedAttemptTime {
  date: Date;
  ms: number;
  dateKey: string;
  weekdayIndex: number; // 0 = Mon .. 6 = Sun
  hour: number | null;
  hasTime: boolean;
}

function formatLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseAttemptTimestamp(raw?: string | null): ParsedAttemptTime | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const d = new Date(year, month - 1, day, 12, 0, 0, 0);
    if (Number.isNaN(d.getTime())) return null;
    return {
      date: d,
      ms: d.getTime(),
      dateKey: `${dateOnlyMatch[1]}-${dateOnlyMatch[2]}-${dateOnlyMatch[3]}`,
      weekdayIndex: (d.getDay() + 6) % 7,
      hour: null,
      hasTime: false
    };
  }

  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return null;

  return {
    date: d,
    ms: d.getTime(),
    dateKey: formatLocalDateKey(d),
    weekdayIndex: (d.getDay() + 6) % 7,
    hour: d.getHours(),
    hasTime: true
  };
}

export function classifyTimeOfDayHour(hour: number): TimeOfDayBucket {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  if (normalized >= 5 && normalized < 12) return 'morning';
  if (normalized >= 12 && normalized < 17) return 'lunch';
  if (normalized >= 17 && normalized < 21) return 'evening';
  return 'late_night';
}

/**
 * Computes the longest streak of consecutive Monday-anchored calendar weeks
 * containing at least one climbing session day. Immune to DST & year boundaries.
 */
export function computeLongestWeeklyStreak(dateKeys: Iterable<string>): number {
  const weekIndices = new Set<number>();

  for (const key of dateKeys) {
    const parts = key.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) continue;
    const utcMs = Date.UTC(parts[0], parts[1] - 1, parts[2]);
    const dow = (new Date(utcMs).getUTCDay() + 6) % 7; // Mon = 0 .. Sun = 6
    const mondayUtcMs = utcMs - dow * MS_PER_DAY;
    const weekIdx = Math.round(mondayUtcMs / (7 * MS_PER_DAY));
    weekIndices.add(weekIdx);
  }

  if (weekIndices.size === 0) return 0;

  const sorted = Array.from(weekIndices).sort((a, b) => a - b);
  let best = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return best;
}

export function computeVerticalHeight(totalSends: number): WrappedVerticalHeight {
  const safeSends = Math.max(0, Math.floor(totalSends));
  const totalMeters = Math.round(safeSends * METERS_PER_BOULDER * 10) / 10;

  const shardMultiple = Math.round((totalMeters / 310) * 100) / 100;
  const burjMultiple = Math.round((totalMeters / 828) * 100) / 100;
  const benNevisPct = Math.round((totalMeters / 1345) * 1000) / 10;
  const everestPct = Math.round((totalMeters / 8849) * 1000) / 10;

  const landmarks: VerticalLandmarkComparison[] = VERTICAL_LANDMARKS.map((lm) => {
    const multiple = Math.round((totalMeters / lm.heightMeters) * 100) / 100;
    const pct = Math.round((totalMeters / lm.heightMeters) * 1000) / 10;
    let displayLabel: string;
    if (multiple >= 1) {
      displayLabel = `${multiple >= 10 ? multiple.toFixed(0) : multiple.toFixed(1)}×`;
    } else if (pct >= 1) {
      displayLabel = `${pct >= 10 ? Math.round(pct) : pct.toFixed(1)}%`;
    } else {
      displayLabel = `${pct.toFixed(1)}%`;
    }
    return {
      id: lm.id,
      name: lm.name,
      heightMeters: lm.heightMeters,
      multiple,
      pct,
      displayLabel
    };
  });

  const metersLabel = Number.isInteger(totalMeters) ? `${totalMeters}m` : `${totalMeters.toFixed(1)}m`;
  const everestDisplay = everestPct >= 10 ? `${Math.round(everestPct)}%` : `${everestPct.toFixed(1)}%`;

  let headlineComparison: string;
  if (safeSends === 0) {
    headlineComparison = 'Log your first send to start scaling landmarks.';
  } else {
    headlineComparison = `~${metersLabel} climbed — ${shardMultiple.toFixed(1)}× The Shard · ${burjMultiple.toFixed(2)}× Burj Khalifa · ${everestDisplay} of Everest`;
  }

  return {
    metersPerBoulder: METERS_PER_BOULDER,
    totalSends: safeSends,
    totalMeters,
    shardMultiple,
    burjMultiple,
    benNevisPct,
    everestPct,
    landmarks,
    headlineComparison
  };
}

function formatDateSpanLabel(firstDateKey: string | null, lastDateKey: string | null): string | null {
  if (!firstDateKey || !lastDateKey) return null;
  const parseMonthYear = (key: string) => {
    const [y, m] = key.split('-').map(Number);
    if (!Number.isFinite(y) || !Number.isFinite(m)) return null;
    const d = new Date(y, m - 1, 1);
    return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  };
  const startLabel = parseMonthYear(firstDateKey);
  const endLabel = parseMonthYear(lastDateKey);
  if (!startLabel || !endLabel) return null;
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}

function safeTryCount(attempt: Attempt): number {
  const n = Number(attempt.attempt_count);
  if (!Number.isFinite(n) || n <= 0) return 1;
  return Math.floor(n);
}

interface EnrichedAttempt {
  attempt: Attempt;
  boulder: Boulder;
  climber?: Profile;
  parsedTime: ParsedAttemptTime | null;
  isSend: boolean;
  isFlash: boolean;
  tries: number;
  normalizedColor: string;
  gymName: string;
  areaName: string;
}

/**
 * Deduplicates attempts per (user_id, boulder_id) defensively, preferring send > attempted,
 * flash > multi-try send, and higher attempt_count on unresolved projects.
 */
function deduplicateAttempts(attempts: readonly Attempt[]): Attempt[] {
  const byKey = new Map<string, Attempt>();
  for (let i = 0; i < attempts.length; i++) {
    const a = attempts[i];
    if (isUntriedStatus(a.status)) continue;
    const key = `${a.user_id}::${a.boulder_id}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, a);
      continue;
    }
    const existingSend = isSendStatus(existing.status);
    const newSend = isSendStatus(a.status);
    if (newSend && !existingSend) {
      byKey.set(key, a);
    } else if (newSend && existingSend) {
      const existingFlash = isEffectiveFlash(existing.status, existing.attempt_count);
      const newFlash = isEffectiveFlash(a.status, a.attempt_count);
      if ((newFlash && !existingFlash) || safeTryCount(a) < safeTryCount(existing)) {
        byKey.set(key, a);
      }
    } else if (!newSend && !existingSend && safeTryCount(a) > safeTryCount(existing)) {
      byKey.set(key, a);
    }
  }
  return Array.from(byKey.values());
}

/**
 * Computes the complete Wham Wrapped payload (all 12 sections) for either an individual climber
 * or the entire crew across all recorded Wham history.
 */
export function computeWrappedData(input: ComputeWrappedInput): WrappedData {
  const { boulders, attempts, climbers, gyms, areas, mode, userId, referenceDate = new Date() } = input;

  const areasById = indexById(areas);
  const gymsById = indexById(gyms);
  const climbersById = indexById(climbers);

  // Exclude ungraded comp wall boulders (matching StatsDashboard, ratingEngine & compScoring)
  const validBoulders: Boulder[] = [];
  const validBouldersById = new Map<string, Boulder>();
  for (let i = 0; i < boulders.length; i++) {
    const b = boulders[i];
    if (b.is_comp || areasById.get(b.area_id)?.is_comp_wall) continue;
    validBoulders.push(b);
    validBouldersById.set(b.id, b);
  }

  const dedupedAttempts = deduplicateAttempts(attempts).filter((a) => validBouldersById.has(a.boulder_id));

  const targetClimber =
    mode === 'individual'
      ? (userId ? climbersById.get(userId) : undefined) || climbers[0] || null
      : null;
  const targetUserId = mode === 'individual' ? targetClimber?.id ?? userId ?? '' : null;

  // Build enriched attempts across the whole crew (needed for Climbing Twin even in individual mode)
  const allEnriched: EnrichedAttempt[] = [];
  for (let i = 0; i < dedupedAttempts.length; i++) {
    const attempt = dedupedAttempts[i];
    const boulder = validBouldersById.get(attempt.boulder_id);
    if (!boulder) continue;
    const isSend = isSendStatus(attempt.status);
    const isFlash = isSend && isEffectiveFlash(attempt.status, attempt.attempt_count);
    const tries = isFlash ? 1 : safeTryCount(attempt);
    const parsedTime = parseAttemptTimestamp(attempt.logged_at || boulder.date_added);

    allEnriched.push({
      attempt,
      boulder,
      climber: climbersById.get(attempt.user_id),
      parsedTime,
      isSend,
      isFlash,
      tries,
      normalizedColor: normalizeHoldColor(boulder.hold_colour),
      gymName: gymsById.get(boulder.gym_id)?.name || 'Gym',
      areaName: areasById.get(boulder.area_id)?.name || 'Wall'
    });
  }

  const scoped =
    mode === 'individual'
      ? allEnriched.filter((e) => e.attempt.user_id === targetUserId)
      : allEnriched;

  const hasActivity = scoped.length > 0;

  // =========================================================================
  // 1. YOUR YEAR IN NUMBERS
  // =========================================================================
  let totalSends = 0;
  let totalFlashes = 0;
  let totalTries = 0;
  const uniqueBouldersSentSet = new Set<string>();
  const sessionDateKeys = new Set<string>();
  const activeClimberIds = new Set<string>();

  for (let i = 0; i < scoped.length; i++) {
    const e = scoped[i];
    totalTries += e.tries;
    activeClimberIds.add(e.attempt.user_id);
    if (e.parsedTime) {
      sessionDateKeys.add(e.parsedTime.dateKey);
    }
    if (e.isSend) {
      totalSends += 1;
      uniqueBouldersSentSet.add(e.boulder.id);
      if (e.isFlash) totalFlashes += 1;
    }
  }

  const sortedDateKeys = Array.from(sessionDateKeys).sort();
  const firstDateKey = sortedDateKeys[0] ?? null;
  const lastDateKey = sortedDateKeys[sortedDateKeys.length - 1] ?? null;
  const longestWeeklyStreak = computeLongestWeeklyStreak(sortedDateKeys);

  const yearInNumbers: WrappedYearInNumbers = {
    totalSends,
    totalFlashes,
    totalTries,
    totalAttemptsLogged: scoped.length,
    uniqueBouldersSent: uniqueBouldersSentSet.size,
    sessionDaysCount: sessionDateKeys.size,
    longestWeeklyStreak,
    firstDateKey,
    lastDateKey,
    activeSpanLabel: formatDateSpanLabel(firstDateKey, lastDateKey),
    activeClimbersCount: activeClimberIds.size
  };

  // =========================================================================
  // 2. PEAK FORM & ELO ARC
  // =========================================================================
  let peakForm: WrappedPeakForm;
  if (mode === 'individual') {
    const arc = targetUserId
      ? computeClimberEloArc(targetUserId, dedupedAttempts, validBoulders, referenceDate)
      : null;
    peakForm = {
      individualArc: arc,
      crewLeader: null,
      biggestClimber: null,
      avgPeakElo: arc?.peakElo ?? null,
      crewArcs: []
    };
  } else {
    const crewArcs: CrewClimberEloArcEntry[] = climbers
      .map((c) => ({
        climber: c,
        arc: computeClimberEloArc(c.id, dedupedAttempts, validBoulders, referenceDate)
      }))
      .filter((entry) => entry.arc.peakElo !== null)
      .sort((a, b) => (b.arc.peakElo ?? 0) - (a.arc.peakElo ?? 0));

    const crewLeader = crewArcs[0] ?? null;
    const biggestClimber =
      crewArcs.length > 0
        ? [...crewArcs].sort((a, b) => {
            if (b.arc.eloGainFromStartToPeak !== a.arc.eloGainFromStartToPeak) {
              return b.arc.eloGainFromStartToPeak - a.arc.eloGainFromStartToPeak;
            }
            return (b.arc.peakElo ?? 0) - (a.arc.peakElo ?? 0);
          })[0]
        : null;
    const avgPeakElo =
      crewArcs.length > 0
        ? Math.round(
            crewArcs.reduce((sum, entry) => sum + (entry.arc.peakElo ?? 0), 0) / crewArcs.length
          )
        : null;

    peakForm = {
      individualArc: null,
      crewLeader,
      biggestClimber,
      avgPeakElo,
      crewArcs
    };
  }

  // =========================================================================
  // 3. HARDEST SEND & BREAKTHROUGH GRADE
  // =========================================================================
  const scopedSends = scoped.filter((e) => e.isSend);
  const scopedSendsChrono = [...scopedSends].sort((a, b) => {
    const msA = a.parsedTime?.ms ?? Number.MAX_SAFE_INTEGER;
    const msB = b.parsedTime?.ms ?? Number.MAX_SAFE_INTEGER;
    if (msA !== msB) return msA - msB;
    return getGradeIndex(a.boulder.grade) - getGradeIndex(b.boulder.grade);
  });

  let maxSendGradeIdx = -1;
  let maxFlashGradeIdx = -1;
  for (let i = 0; i < scopedSends.length; i++) {
    const e = scopedSends[i];
    const gIdx = getGradeIndex(e.boulder.grade);
    if (gIdx > maxSendGradeIdx) maxSendGradeIdx = gIdx;
    if (e.isFlash && gIdx > maxFlashGradeIdx) maxFlashGradeIdx = gIdx;
  }

  let hardestSend: GradeHighlight | null = null;
  if (maxSendGradeIdx >= 0) {
    const atMax = scopedSendsChrono.filter((e) => getGradeIndex(e.boulder.grade) === maxSendGradeIdx);
    const exemplar = atMax[0];
    hardestSend = {
      grade: exemplar.boulder.grade,
      count: atMax.length,
      boulder: exemplar.boulder,
      areaName: exemplar.areaName,
      gymName: exemplar.gymName,
      loggedAt: exemplar.attempt.logged_at,
      climber: exemplar.climber
    };
  }

  let hardestFlash: GradeHighlight | null = null;
  if (maxFlashGradeIdx >= 0) {
    const atMaxFlash = scopedSendsChrono.filter(
      (e) => e.isFlash && getGradeIndex(e.boulder.grade) === maxFlashGradeIdx
    );
    const exemplar = atMaxFlash[0];
    hardestFlash = {
      grade: exemplar.boulder.grade,
      count: atMaxFlash.length,
      boulder: exemplar.boulder,
      areaName: exemplar.areaName,
      gymName: exemplar.gymName,
      loggedAt: exemplar.attempt.logged_at,
      climber: exemplar.climber
    };
  }

  // Chronological breakthrough detection: baseline is max grade topped on first send session day
  let baselineMaxGrade: Grade | null = null;
  const breakthroughGrades: BreakthroughGradeItem[] = [];
  const datedSends = scopedSendsChrono.filter((e) => e.parsedTime !== null);
  if (datedSends.length > 0) {
    const firstSendDateKey = datedSends[0].parsedTime!.dateKey;
    let runningMaxIdx = -1;

    for (let i = 0; i < datedSends.length; i++) {
      const e = datedSends[i];
      if (e.parsedTime!.dateKey !== firstSendDateKey) break;
      const gIdx = getGradeIndex(e.boulder.grade);
      if (gIdx > runningMaxIdx) {
        runningMaxIdx = gIdx;
        baselineMaxGrade = e.boulder.grade;
      }
    }

    for (let i = 0; i < datedSends.length; i++) {
      const e = datedSends[i];
      const dateKey = e.parsedTime!.dateKey;
      if (dateKey === firstSendDateKey) continue;
      const gIdx = getGradeIndex(e.boulder.grade);
      if (gIdx > runningMaxIdx) {
        runningMaxIdx = gIdx;
        breakthroughGrades.push({
          grade: e.boulder.grade,
          dateKey,
          boulder: e.boulder,
          areaName: e.areaName,
          gymName: e.gymName,
          isFlash: e.isFlash,
          climber: e.climber
        });
      }
    }
  }

  const gradeProgression: WrappedGradeProgression = {
    hardestSend,
    hardestFlash,
    baselineMaxGrade,
    breakthroughGrades
  };

  // =========================================================================
  // 4. BIGGEST SINGLE SESSION
  // =========================================================================
  interface SessionBucket {
    dateKey: string;
    gymId: string;
    gymName: string;
    sendsCount: number;
    flashesCount: number;
    triesCount: number;
    compPoints: number;
    hardestGradeIdx: number;
    hardestGrade: Grade | null;
    areasVisited: Set<string>;
    participants: Map<string, SessionParticipantSummary>;
  }

  const sessionMap = new Map<string, SessionBucket>();
  for (let i = 0; i < scoped.length; i++) {
    const e = scoped[i];
    if (!e.parsedTime) continue;
    const dateKey = e.parsedTime.dateKey;
    const gymId = e.boulder.gym_id;
    const bucketKey = `${dateKey}::${gymId}`;

    let bucket = sessionMap.get(bucketKey);
    if (!bucket) {
      bucket = {
        dateKey,
        gymId,
        gymName: e.gymName,
        sendsCount: 0,
        flashesCount: 0,
        triesCount: 0,
        compPoints: 0,
        hardestGradeIdx: -1,
        hardestGrade: null,
        areasVisited: new Set<string>(),
        participants: new Map<string, SessionParticipantSummary>()
      };
      sessionMap.set(bucketKey, bucket);
    }

    bucket.triesCount += e.tries;
    bucket.areasVisited.add(e.areaName);

    let participant = bucket.participants.get(e.attempt.user_id);
    if (!participant && e.climber) {
      participant = { climber: e.climber, sends: 0, flashes: 0, compPoints: 0 };
      bucket.participants.set(e.attempt.user_id, participant);
    }

    if (e.isSend) {
      bucket.sendsCount += 1;
      if (e.isFlash) bucket.flashesCount += 1;
      const pts = calculateBoulderCompPoints(e.boulder.grade, e.isFlash).totalPoints;
      bucket.compPoints += pts;

      const gIdx = getGradeIndex(e.boulder.grade);
      if (gIdx > bucket.hardestGradeIdx) {
        bucket.hardestGradeIdx = gIdx;
        bucket.hardestGrade = e.boulder.grade;
      }

      if (participant) {
        participant.sends += 1;
        if (e.isFlash) participant.flashes += 1;
        participant.compPoints += pts;
      }
    }
  }

  let biggestSession: WrappedBiggestSession | null = null;
  if (sessionMap.size > 0) {
    const sortedSessions = Array.from(sessionMap.values()).sort((a, b) => {
      if (b.sendsCount !== a.sendsCount) return b.sendsCount - a.sendsCount;
      if (b.compPoints !== a.compPoints) return b.compPoints - a.compPoints;
      if (b.flashesCount !== a.flashesCount) return b.flashesCount - a.flashesCount;
      if (b.triesCount !== a.triesCount) return b.triesCount - a.triesCount;
      return b.dateKey.localeCompare(a.dateKey);
    });
    const top = sortedSessions[0];
    biggestSession = {
      dateKey: top.dateKey,
      gymId: top.gymId,
      gymName: top.gymName,
      sendsCount: top.sendsCount,
      flashesCount: top.flashesCount,
      triesCount: top.triesCount,
      compPoints: top.compPoints,
      hardestGrade: top.hardestGrade,
      areasVisited: Array.from(top.areasVisited),
      participants: Array.from(top.participants.values()).sort(
        (a, b) => b.compPoints - a.compPoints || b.sends - a.sends
      )
    };
  }

  // =========================================================================
  // 5. MONTHLY COMP & PODIUMS
  // =========================================================================
  const safeRefDate = Number.isNaN(referenceDate.getTime()) ? new Date() : referenceDate;
  const currentMonthKey = formatMonthKey(safeRefDate.getFullYear(), safeRefDate.getMonth() + 1);
  const monthMetaMap = new Map<string, { year: number; month: number }>();
  for (let i = 0; i < dedupedAttempts.length; i++) {
    const loggedAt = dedupedAttempts[i].logged_at;
    if (!loggedAt) continue;
    const d = new Date(loggedAt);
    if (Number.isNaN(d.getTime())) continue;
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const key = formatMonthKey(year, month);
    if (key > currentMonthKey) continue;
    if (!monthMetaMap.has(key)) {
      monthMetaMap.set(key, { year, month });
    }
  }
  const chronoMonths = Array.from(monthMetaMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, { year, month }]) => {
      const { label, shortLabel } = formatMonthLabels(year, month);
      return {
        key,
        year,
        month,
        label,
        shortLabel,
        isCurrent: key === currentMonthKey
      };
    });

  let crowns = 0;
  let podiums = 0;
  let totalCompPoints = 0;
  const monthlyHistory: WrappedMonthSummary[] = [];
  let currentMonthStanding: CurrentMonthStanding | null = null;
  const crownTallyMap = new Map<string, CrewCrownTallyEntry>();
  for (let i = 0; i < climbers.length; i++) {
    crownTallyMap.set(climbers[i].id, {
      climber: climbers[i],
      crowns: 0,
      podiums: 0,
      totalPoints: 0
    });
  }

  for (let i = 0; i < chronoMonths.length; i++) {
    const month = chronoMonths[i];
    const lb = computeGymCompLeaderboard('all', gyms, validBoulders, dedupedAttempts, climbers, month.key);
    const activeStandings = lb.standings.filter((s) => s.totalPoints > 0);
    const isFinalizedMonth = !month.isCurrent;

    // Update crew crown tally (points across all months, finalized crowns/podiums on completed months only)
    for (let j = 0; j < activeStandings.length; j++) {
      const s = activeStandings[j];
      const tally = crownTallyMap.get(s.climber.id);
      if (tally) {
        tally.totalPoints += s.totalPoints;
        if (isFinalizedMonth) {
          if (s.rank === 1) tally.crowns += 1;
          if (s.rank <= 3) tally.podiums += 1;
        }
      }
    }

    const champion = activeStandings[0]?.climber ?? null;

    if (mode === 'individual') {
      const mine = lb.standings.find((s) => s.climber.id === targetUserId);
      if (mine && mine.totalPoints > 0) {
        totalCompPoints += mine.totalPoints;
        if (isFinalizedMonth) {
          if (mine.rank === 1) crowns += 1;
          if (mine.rank <= 3) podiums += 1;
        } else {
          currentMonthStanding = {
            monthKey: month.key,
            label: month.label,
            points: mine.totalPoints,
            rank: mine.rank,
            leader: champion
          };
        }
        monthlyHistory.push({
          monthKey: month.key,
          label: month.label,
          shortLabel: month.shortLabel,
          points: mine.totalPoints,
          tops: mine.topsCount,
          flashes: mine.flashesCount,
          rank: mine.rank,
          isCurrent: month.isCurrent,
          champion
        });
      }
    } else {
      const monthCrewPoints = activeStandings.reduce((sum, s) => sum + s.totalPoints, 0);
      const monthCrewTops = activeStandings.reduce((sum, s) => sum + s.topsCount, 0);
      const monthCrewFlashes = activeStandings.reduce((sum, s) => sum + s.flashesCount, 0);
      if (monthCrewPoints > 0) {
        totalCompPoints += monthCrewPoints;
        if (isFinalizedMonth) {
          crowns += 1; // completed monthly comps contested
        } else {
          currentMonthStanding = {
            monthKey: month.key,
            label: month.label,
            points: monthCrewPoints,
            rank: null,
            leader: champion
          };
        }
        monthlyHistory.push({
          monthKey: month.key,
          label: month.label,
          shortLabel: month.shortLabel,
          points: monthCrewPoints,
          tops: monthCrewTops,
          flashes: monthCrewFlashes,
          rank: null,
          isCurrent: month.isCurrent,
          champion
        });
      }
    }
  }

  const bestMonth =
    monthlyHistory.length > 0
      ? [...monthlyHistory].sort((a, b) => {
          if (b.points !== a.points) return b.points - a.points;
          if (b.tops !== a.tops) return b.tops - a.tops;
          return b.monthKey.localeCompare(a.monthKey);
        })[0]
      : null;

  const crownTally = Array.from(crownTallyMap.values())
    .filter((t) => t.totalPoints > 0)
    .sort((a, b) => {
      if (b.crowns !== a.crowns) return b.crowns - a.crowns;
      if (b.podiums !== a.podiums) return b.podiums - a.podiums;
      return b.totalPoints - a.totalPoints;
    });

  const monthlyComp: WrappedMonthlyComp = {
    crowns,
    podiums,
    totalCompPoints,
    monthsActive: monthlyHistory.length,
    bestMonth,
    monthlyHistory,
    crownTally,
    currentMonthStanding
  };

  // =========================================================================
  // 6. SIGNATURE HOLD COLOUR & KRYPTONITE COLOUR
  // =========================================================================
  const colorAgg = new Map<
    string,
    { sends: number; flashes: number; attempted: number; totalTries: number; triesOnSends: number }
  >();

  for (let i = 0; i < scoped.length; i++) {
    const e = scoped[i];
    let entry = colorAgg.get(e.normalizedColor);
    if (!entry) {
      entry = { sends: 0, flashes: 0, attempted: 0, totalTries: 0, triesOnSends: 0 };
      colorAgg.set(e.normalizedColor, entry);
    }
    entry.attempted += 1;
    entry.totalTries += e.tries;
    if (e.isSend) {
      entry.sends += 1;
      entry.triesOnSends += e.tries;
      if (e.isFlash) entry.flashes += 1;
    }
  }

  const colorStats: HoldColorStat[] = Array.from(colorAgg.entries()).map(([color, agg]) => ({
    color,
    hex: HOLD_COLORS[color]?.hex || '#64748B',
    sends: agg.sends,
    flashes: agg.flashes,
    attempted: agg.attempted,
    totalTries: agg.totalTries,
    triesOnSends: agg.triesOnSends,
    sendSharePct: totalSends > 0 ? Math.round((agg.sends / totalSends) * 100) : 0,
    sendRatePct: agg.attempted > 0 ? Math.round((agg.sends / agg.attempted) * 100) : 0,
    avgTries: agg.attempted > 0 ? Math.round((agg.totalTries / agg.attempted) * 10) / 10 : 0,
    avgTriesOnSend: agg.sends > 0 ? Math.round((agg.triesOnSends / agg.sends) * 10) / 10 : 0
  }));

  colorStats.sort((a, b) => {
    if (b.sends !== a.sends) return b.sends - a.sends;
    if (b.flashes !== a.flashes) return b.flashes - a.flashes;
    if (b.attempted !== a.attempted) return b.attempted - a.attempted;
    return a.color.localeCompare(b.color);
  });

  const signature = colorStats.find((c) => c.sends > 0) ?? null;

  let kryptonite: HoldColorStat | null = null;
  // Exclude signature color and any 100%-flashed (1.0 avg try) colors that caused zero struggle
  const nonSignature = colorStats.filter(
    (c) => c.color !== signature?.color && c.attempted > 0 && (c.sendRatePct < 100 || c.avgTries > 1)
  );
  if (nonSignature.length > 0) {
    // Prefer colors with a meaningful sample size (>= 3 attempts, then >= 2, then >= 1)
    const sample3 = nonSignature.filter((c) => c.attempted >= 3);
    const sample2 = nonSignature.filter((c) => c.attempted >= 2);
    const pool = sample3.length > 0 ? sample3 : sample2.length > 0 ? sample2 : nonSignature;

    kryptonite = [...pool].sort((a, b) => {
      if (a.sendRatePct !== b.sendRatePct) return a.sendRatePct - b.sendRatePct;
      if (b.avgTries !== a.avgTries) return b.avgTries - a.avgTries;
      return b.attempted - a.attempted;
    })[0];
  }

  const signatureTagline = signature
    ? mode === 'crew'
      ? `The crew was practically married to ${signature.color} holds — ${signature.sendSharePct}% of all sends.`
      : `You were practically married to ${signature.color} holds — ${signature.sendSharePct}% of your sends.`
    : null;

  const kryptoniteTagline = kryptonite
    ? kryptonite.sendRatePct < 100
      ? `${kryptonite.sendRatePct}% send rate across ${kryptonite.attempted} climbs (${kryptonite.avgTries.toFixed(1)} avg tries).`
      : `100% sent, but made ${mode === 'crew' ? 'the crew' : 'you'} fight hardest at ${kryptonite.avgTries.toFixed(1)} avg tries.`
    : null;

  const holdColorDna: WrappedHoldColorDna = {
    signature,
    kryptonite,
    breakdown: colorStats,
    tagline: signatureTagline,
    kryptoniteTagline
  };

  // =========================================================================
  // 7. HOME TURF (GYM & SECTOR)
  // =========================================================================
  const gymAgg = new Map<string, { gymName: string; days: Set<string>; sends: number; attempts: number }>();
  const areaAgg = new Map<
    string,
    { areaName: string; gymName: string; days: Set<string>; sends: number; attempts: number; tries: number }
  >();

  for (let i = 0; i < scoped.length; i++) {
    const e = scoped[i];
    let gEntry = gymAgg.get(e.boulder.gym_id);
    if (!gEntry) {
      gEntry = { gymName: e.gymName, days: new Set<string>(), sends: 0, attempts: 0 };
      gymAgg.set(e.boulder.gym_id, gEntry);
    }
    gEntry.attempts += 1;
    if (e.isSend) gEntry.sends += 1;
    if (e.parsedTime) gEntry.days.add(e.parsedTime.dateKey);

    let aEntry = areaAgg.get(e.boulder.area_id);
    if (!aEntry) {
      aEntry = {
        areaName: e.areaName,
        gymName: e.gymName,
        days: new Set<string>(),
        sends: 0,
        attempts: 0,
        tries: 0
      };
      areaAgg.set(e.boulder.area_id, aEntry);
    }
    aEntry.attempts += 1;
    aEntry.tries += e.tries;
    if (e.isSend) aEntry.sends += 1;
    if (e.parsedTime) aEntry.days.add(e.parsedTime.dateKey);
  }

  const totalGymVisitDays = Array.from(gymAgg.values()).reduce((sum, g) => sum + g.days.size, 0);
  const totalGymAttempts = Array.from(gymAgg.values()).reduce((sum, g) => sum + g.attempts, 0);
  const gymSplit: GymVisitStat[] = Array.from(gymAgg.entries())
    .map(([gymId, g]) => ({
      gymId,
      gymName: g.gymName,
      visitDays: g.days.size,
      visitSharePct:
        totalGymVisitDays > 0
          ? Math.round((g.days.size / totalGymVisitDays) * 100)
          : totalGymAttempts > 0
          ? Math.round((g.attempts / totalGymAttempts) * 100)
          : 0,
      sends: g.sends,
      attempts: g.attempts
    }))
    .sort((a, b) => {
      if (b.visitDays !== a.visitDays) return b.visitDays - a.visitDays;
      if (b.attempts !== a.attempts) return b.attempts - a.attempts;
      return b.sends - a.sends;
    });

  const topAreasAll: AreaVisitStat[] = Array.from(areaAgg.entries())
    .map(([areaId, a]) => ({
      areaId,
      areaName: a.areaName,
      gymName: a.gymName,
      sends: a.sends,
      attempts: a.attempts,
      tries: a.tries,
      visitDays: a.days.size
    }))
    .sort((a, b) => {
      if (b.tries !== a.tries) return b.tries - a.tries;
      if (b.attempts !== a.attempts) return b.attempts - a.attempts;
      return b.sends - a.sends;
    });

  const homeTurf: WrappedHomeTurf = {
    topGym: gymSplit[0] ?? null,
    gymSplit,
    topArea: topAreasAll[0] ?? null,
    topAreas: topAreasAll.slice(0, 4)
  };

  // =========================================================================
  // 8. SESSION RHYTHM (DAY OF WEEK & TIME-OF-DAY VIBE)
  // =========================================================================
  const weekdayDays: Array<Set<string>> = Array.from({ length: 7 }, () => new Set<string>());
  const weekdaySends: number[] = Array(7).fill(0);
  const sessionHoursByDate = new Map<string, number[]>();

  for (let i = 0; i < scoped.length; i++) {
    const e = scoped[i];
    if (!e.parsedTime) continue;
    const wd = e.parsedTime.weekdayIndex;
    weekdayDays[wd].add(e.parsedTime.dateKey);
    if (e.isSend) weekdaySends[wd] += 1;

    if (e.parsedTime.hasTime && e.parsedTime.hour !== null) {
      let hours = sessionHoursByDate.get(e.parsedTime.dateKey);
      if (!hours) {
        hours = [];
        sessionHoursByDate.set(e.parsedTime.dateKey, hours);
      }
      hours.push(e.parsedTime.hour);
    }
  }

  const totalWeekdaySessions = weekdayDays.reduce((sum, s) => sum + s.size, 0);
  const weekdayBreakdown: WeekdayStat[] = WEEKDAY_META.map((meta, idx) => ({
    dayIndex: idx,
    name: meta.name,
    shortName: meta.shortName,
    sessions: weekdayDays[idx].size,
    sends: weekdaySends[idx],
    sharePct: totalWeekdaySessions > 0 ? Math.round((weekdayDays[idx].size / totalWeekdaySessions) * 100) : 0
  }));

  const favouriteDay =
    totalWeekdaySessions > 0
      ? [...weekdayBreakdown].sort((a, b) => {
          if (b.sessions !== a.sessions) return b.sessions - a.sessions;
          if (b.sends !== a.sends) return b.sends - a.sends;
          return a.dayIndex - b.dayIndex;
        })[0]
      : null;

  // Classify each timed session day by its majority/median hour bucket
  const bucketCounts: Record<TimeOfDayBucket, number> = {
    morning: 0,
    lunch: 0,
    evening: 0,
    late_night: 0
  };
  let timedSessionsCount = 0;

  sessionHoursByDate.forEach((hours) => {
    if (hours.length === 0) return;
    timedSessionsCount += 1;
    // Pick the most frequent bucket for this session day (prevents circular mean wrap bugs near midnight)
    const dayBucketCounts: Record<TimeOfDayBucket, number> = {
      morning: 0,
      lunch: 0,
      evening: 0,
      late_night: 0
    };
    for (let i = 0; i < hours.length; i++) {
      dayBucketCounts[classifyTimeOfDayHour(hours[i])] += 1;
    }
    let topBucket: TimeOfDayBucket = 'evening';
    let topCount = -1;
    for (let i = 0; i < TIME_BUCKET_ORDER.length; i++) {
      const b = TIME_BUCKET_ORDER[i];
      if (dayBucketCounts[b] > topCount) {
        topCount = dayBucketCounts[b];
        topBucket = b;
      }
    }
    bucketCounts[topBucket] += 1;
  });

  const timeBuckets: TimeBucketStat[] = TIME_BUCKET_ORDER.map((bucket) => {
    const meta = TIME_BUCKET_META[bucket];
    const sessions = bucketCounts[bucket];
    return {
      bucket,
      label: meta.label,
      title: meta.title,
      subtitle: meta.subtitle,
      rangeLabel: meta.rangeLabel,
      sessions,
      sharePct: timedSessionsCount > 0 ? Math.round((sessions / timedSessionsCount) * 100) : 0
    };
  });

  const timeOfDayVibe =
    timedSessionsCount > 0
      ? [...timeBuckets].sort((a, b) => b.sessions - a.sessions)[0]
      : null;

  const rhythmHeadline = favouriteDay
    ? timeOfDayVibe
      ? `${favouriteDay.name} ${TIME_BUCKET_META[timeOfDayVibe.bucket].shortDescriptor}`
      : `${favouriteDay.name} Regular`
    : null;

  const sessionRhythm: WrappedSessionRhythm = {
    favouriteDay,
    weekdayBreakdown,
    timeOfDayVibe,
    timeBuckets,
    timedSessionsCount,
    rhythmHeadline
  };

  // =========================================================================
  // 9. FLASH VS. GRINDER SPLIT
  // =========================================================================
  let quickSends = 0;
  let grinderSends = 0;
  let triesOnAllSends = 0;

  for (let i = 0; i < scopedSends.length; i++) {
    const e = scopedSends[i];
    triesOnAllSends += e.tries;
    if (!e.isFlash) {
      if (e.tries <= 3) {
        quickSends += 1;
      } else {
        grinderSends += 1;
      }
    }
  }

  const multiTrySends = Math.max(0, totalSends - totalFlashes);
  const flashPct = totalSends > 0 ? Math.round((totalFlashes / totalSends) * 100) : 0;
  const quickSendPct = totalSends > 0 ? Math.round((quickSends / totalSends) * 100) : 0;
  const grinderPct = totalSends > 0 ? Math.max(0, 100 - flashPct - quickSendPct) : 0;
  const multiTryPct = totalSends > 0 ? 100 - flashPct : 0;
  const avgAttemptsPerSend =
    totalSends > 0 ? Math.round((triesOnAllSends / totalSends) * 10) / 10 : 0;
  const sendConversionPct =
    scoped.length > 0 ? Math.round((totalSends / scoped.length) * 100) : 0;

  let archetype = 'Fresh Chalk';
  let archetypeSubtitle = 'Log a few sends to reveal your style split.';
  if (totalSends > 0) {
    if (flashPct >= 65) {
      archetype = 'Certified Flash Sniper';
      archetypeSubtitle = 'Reads the beta once, tops it clean on go one.';
    } else if (flashPct >= 45) {
      archetype = 'Clean & Clinical';
      archetypeSubtitle = 'Sharp on-sight game with steady quick-send composure.';
    } else if (grinderPct >= 25 || avgAttemptsPerSend >= 2.8) {
      archetype = 'Certified Grinder';
      archetypeSubtitle = 'Refuses to walk away from a project until the top is matched.';
    } else {
      archetype = 'Balanced Tactician';
      archetypeSubtitle = 'Mixes clean flashes with gritty multi-try breakthroughs.';
    }
  }

  const flashVsGrinder: WrappedFlashVsGrinder = {
    totalSends,
    flashes: totalFlashes,
    quickSends,
    grinderSends,
    multiTrySends,
    flashPct,
    quickSendPct,
    grinderPct,
    multiTryPct,
    avgAttemptsPerSend,
    sendConversionPct,
    archetype,
    archetypeSubtitle
  };

  // =========================================================================
  // 10. THE ULTIMATE NEMESIS & HEARTBREAKER (3.10)
  // =========================================================================
  const multiTrySentEntries = scopedSends.filter((e) => e.tries >= 2);
  let nemesis: NemesisEntry | null = null;
  if (multiTrySentEntries.length > 0) {
    const topNemesis = [...multiTrySentEntries].sort((a, b) => {
      if (b.tries !== a.tries) return b.tries - a.tries;
      const gDiff = getGradeIndex(b.boulder.grade) - getGradeIndex(a.boulder.grade);
      if (gDiff !== 0) return gDiff;
      return (b.parsedTime?.ms ?? 0) - (a.parsedTime?.ms ?? 0);
    })[0];

    nemesis = {
      boulder: topNemesis.boulder,
      attemptCount: topNemesis.tries,
      gymName: topNemesis.gymName,
      areaName: topNemesis.areaName,
      loggedAt: topNemesis.attempt.logged_at,
      climber: topNemesis.climber
    };
  }

  // Crew combined nemesis: boulder that absorbed the most total crew tries among sent boulders
  // (must have involved actual struggle, not just everyone flashing on try #1)
  let crewCombinedNemesis: CrewCombinedNemesisEntry | null = null;
  if (mode === 'crew') {
    const byBoulder = new Map<
      string,
      {
        boulder: Boulder;
        totalTries: number;
        climbersSent: number;
        maxSingleTries: number;
        hasFailedAttempt: boolean;
        gymName: string;
        areaName: string;
      }
    >();
    for (let i = 0; i < scoped.length; i++) {
      const e = scoped[i];
      let item = byBoulder.get(e.boulder.id);
      if (!item) {
        item = {
          boulder: e.boulder,
          totalTries: 0,
          climbersSent: 0,
          maxSingleTries: 0,
          hasFailedAttempt: false,
          gymName: e.gymName,
          areaName: e.areaName
        };
        byBoulder.set(e.boulder.id, item);
      }
      item.totalTries += e.tries;
      if (e.tries > item.maxSingleTries) item.maxSingleTries = e.tries;
      if (e.isSend) {
        item.climbersSent += 1;
      } else {
        item.hasFailedAttempt = true;
      }
    }
    const candidates = Array.from(byBoulder.values()).filter(
      (x) => x.climbersSent > 0 && x.totalTries >= 4 && (x.maxSingleTries >= 2 || x.hasFailedAttempt)
    );
    if (candidates.length > 0) {
      candidates.sort((a, b) => {
        if (b.totalTries !== a.totalTries) return b.totalTries - a.totalTries;
        return getGradeIndex(b.boulder.grade) - getGradeIndex(a.boulder.grade);
      });
      const top = candidates[0];
      crewCombinedNemesis = {
        boulder: top.boulder,
        totalTries: top.totalTries,
        climbersSent: top.climbersSent,
        gymName: top.gymName,
        areaName: top.areaName
      };
    }
  }

  // Heartbreaker: most-attempted unsent boulder (archived preferred on ties)
  let heartbreaker: HeartbreakerEntry | null = null;
  if (mode === 'individual') {
    const unsent = scoped.filter((e) => !e.isSend);
    if (unsent.length > 0) {
      const topHeartbreaker = [...unsent].sort((a, b) => {
        if (b.tries !== a.tries) return b.tries - a.tries;
        if (a.boulder.is_archived !== b.boulder.is_archived) {
          return a.boulder.is_archived ? -1 : 1;
        }
        return getGradeIndex(b.boulder.grade) - getGradeIndex(a.boulder.grade);
      })[0];

      heartbreaker = {
        boulder: topHeartbreaker.boulder,
        attemptCount: topHeartbreaker.tries,
        isArchived: Boolean(topHeartbreaker.boulder.is_archived),
        gymName: topHeartbreaker.gymName,
        areaName: topHeartbreaker.areaName,
        loggedAt: topHeartbreaker.attempt.logged_at,
        climber: topHeartbreaker.climber,
        climbersTriedCount: 1,
        wasCompletelyUnsentByCrew: true
      };
    }
  } else {
    // Crew heartbreaker: boulder attempted by crew with 0 crew sends (or most combined failed tries)
    const unsentByBoulder = new Map<
      string,
      {
        boulder: Boulder;
        failedTries: number;
        climbersTried: Set<string>;
        anySent: boolean;
        gymName: string;
        areaName: string;
        latestLoggedAt?: string;
        latestMs: number;
      }
    >();
    for (let i = 0; i < scoped.length; i++) {
      const e = scoped[i];
      let item = unsentByBoulder.get(e.boulder.id);
      if (!item) {
        item = {
          boulder: e.boulder,
          failedTries: 0,
          climbersTried: new Set<string>(),
          anySent: false,
          gymName: e.gymName,
          areaName: e.areaName,
          latestLoggedAt: e.attempt.logged_at,
          latestMs: e.parsedTime?.ms ?? 0
        };
        unsentByBoulder.set(e.boulder.id, item);
      }
      if ((e.parsedTime?.ms ?? 0) > item.latestMs && e.attempt.logged_at) {
        item.latestMs = e.parsedTime?.ms ?? 0;
        item.latestLoggedAt = e.attempt.logged_at;
      }
      if (e.isSend) {
        item.anySent = true;
      } else {
        item.failedTries += e.tries;
        item.climbersTried.add(e.attempt.user_id);
      }
    }

    const completelyUnsent = Array.from(unsentByBoulder.values()).filter(
      (x) => !x.anySent && x.failedTries > 0
    );
    const anyFailed = Array.from(unsentByBoulder.values()).filter((x) => x.failedTries > 0);
    const pool = completelyUnsent.length > 0 ? completelyUnsent : anyFailed;
    if (pool.length > 0) {
      pool.sort((a, b) => {
        if (b.failedTries !== a.failedTries) return b.failedTries - a.failedTries;
        if (a.boulder.is_archived !== b.boulder.is_archived) {
          return a.boulder.is_archived ? -1 : 1;
        }
        return getGradeIndex(b.boulder.grade) - getGradeIndex(a.boulder.grade);
      });
      const top = pool[0];
      heartbreaker = {
        boulder: top.boulder,
        attemptCount: top.failedTries,
        isArchived: Boolean(top.boulder.is_archived),
        gymName: top.gymName,
        areaName: top.areaName,
        loggedAt: top.latestLoggedAt,
        climbersTriedCount: top.climbersTried.size,
        wasCompletelyUnsentByCrew: !top.anySent
      };
    }
  }

  const nemesisAndHeartbreaker: WrappedNemesisAndHeartbreaker = {
    nemesis,
    crewCombinedNemesis,
    heartbreaker
  };

  // =========================================================================
  // 11. VERTICAL HEIGHT CLIMBED (3.11)
  // =========================================================================
  const verticalHeight = computeVerticalHeight(totalSends);

  // =========================================================================
  // 12. YOUR CLIMBING TWIN / CREW DYNAMICS (4.17)
  // =========================================================================
  const sentBouldersByUser = new Map<string, Set<string>>();
  const sessionDaysByUser = new Map<string, Set<string>>();
  const climbersBySentBoulder = new Map<string, Set<string>>();
  const climbersByDate = new Map<string, Set<string>>();

  for (let i = 0; i < allEnriched.length; i++) {
    const e = allEnriched[i];
    const uid = e.attempt.user_id;

    if (e.parsedTime) {
      let userDays = sessionDaysByUser.get(uid);
      if (!userDays) {
        userDays = new Set<string>();
        sessionDaysByUser.set(uid, userDays);
      }
      userDays.add(e.parsedTime.dateKey);

      let dateUsers = climbersByDate.get(e.parsedTime.dateKey);
      if (!dateUsers) {
        dateUsers = new Set<string>();
        climbersByDate.set(e.parsedTime.dateKey, dateUsers);
      }
      dateUsers.add(uid);
    }

    if (e.isSend) {
      let userSent = sentBouldersByUser.get(uid);
      if (!userSent) {
        userSent = new Set<string>();
        sentBouldersByUser.set(uid, userSent);
      }
      userSent.add(e.boulder.id);

      let boulderUsers = climbersBySentBoulder.get(e.boulder.id);
      if (!boulderUsers) {
        boulderUsers = new Set<string>();
        climbersBySentBoulder.set(e.boulder.id, boulderUsers);
      }
      boulderUsers.add(uid);
    }
  }

  const countIntersection = (a?: Set<string>, b?: Set<string>): number => {
    if (!a || !b || a.size === 0 || b.size === 0) return 0;
    const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
    let count = 0;
    smaller.forEach((item) => {
      if (larger.has(item)) count += 1;
    });
    return count;
  };

  let topTwin: TwinMatch | null = null;
  const allMatches: TwinMatch[] = [];
  let inseparableDuo: CrewDuoMatch | null = null;
  let fullCrewSessionDays = 0;
  const crewThresholdForFullSession = Math.max(
    climbers.filter((c) => sessionDaysByUser.has(c.id)).length,
    2
  );
  let mostPopularBoulder: CrewPopularBoulder | null = null;

  if (mode === 'individual' && targetUserId) {
    const mySent = sentBouldersByUser.get(targetUserId) ?? new Set<string>();
    const myDays = sessionDaysByUser.get(targetUserId) ?? new Set<string>();

    for (let i = 0; i < climbers.length; i++) {
      const other = climbers[i];
      if (other.id === targetUserId) continue;
      const otherSent = sentBouldersByUser.get(other.id) ?? new Set<string>();
      const otherDays = sessionDaysByUser.get(other.id) ?? new Set<string>();
      const sharedBouldersSent = countIntersection(mySent, otherSent);
      const sharedSessionDays = countIntersection(myDays, otherDays);
      if (sharedBouldersSent === 0 && sharedSessionDays === 0) continue;

      const boulderOverlapPct =
        mySent.size > 0 ? Math.round((sharedBouldersSent / mySent.size) * 100) : 0;

      allMatches.push({
        climber: other,
        sharedBouldersSent,
        boulderOverlapPct,
        sharedSessionDays,
        otherTotalSends: otherSent.size
      });
    }

    allMatches.sort((a, b) => {
      if (b.sharedBouldersSent !== a.sharedBouldersSent) {
        return b.sharedBouldersSent - a.sharedBouldersSent;
      }
      if (b.sharedSessionDays !== a.sharedSessionDays) {
        return b.sharedSessionDays - a.sharedSessionDays;
      }
      return b.otherTotalSends - a.otherTotalSends;
    });

    topTwin = allMatches[0] ?? null;
  } else {
    // Crew mode: find the inseparable duo across all pairs
    let bestDuo: CrewDuoMatch | null = null;
    for (let i = 0; i < climbers.length; i++) {
      for (let j = i + 1; j < climbers.length; j++) {
        const a = climbers[i];
        const b = climbers[j];
        const sharedBouldersSent = countIntersection(
          sentBouldersByUser.get(a.id),
          sentBouldersByUser.get(b.id)
        );
        const sharedSessionDays = countIntersection(
          sessionDaysByUser.get(a.id),
          sessionDaysByUser.get(b.id)
        );
        if (sharedBouldersSent === 0 && sharedSessionDays === 0) continue;
        if (
          !bestDuo ||
          sharedBouldersSent > bestDuo.sharedBouldersSent ||
          (sharedBouldersSent === bestDuo.sharedBouldersSent &&
            sharedSessionDays > bestDuo.sharedSessionDays)
        ) {
          bestDuo = {
            climberA: a,
            climberB: b,
            sharedBouldersSent,
            sharedSessionDays
          };
        }
      }
    }
    inseparableDuo = bestDuo;

    // Count days when full active crew showed up together
    climbersByDate.forEach((userSet) => {
      if (userSet.size >= crewThresholdForFullSession) {
        fullCrewSessionDays += 1;
      }
    });

    // Find most popular crew boulder (most distinct climbers sent, tie-break by highest grade)
    let bestBoulderId: string | null = null;
    let bestSentCount = 0;
    let bestGradeIdx = -1;
    climbersBySentBoulder.forEach((userSet, boulderId) => {
      const b = validBouldersById.get(boulderId);
      if (!b) return;
      const gIdx = getGradeIndex(b.grade);
      if (
        userSet.size > bestSentCount ||
        (userSet.size === bestSentCount && gIdx > bestGradeIdx)
      ) {
        bestSentCount = userSet.size;
        bestGradeIdx = gIdx;
        bestBoulderId = boulderId;
      }
    });

    if (bestBoulderId && bestSentCount >= 2) {
      const boulder = validBouldersById.get(bestBoulderId)!;
      const sentIds = climbersBySentBoulder.get(bestBoulderId)!;
      const climbersSent = climbers.filter((c) => sentIds.has(c.id));
      mostPopularBoulder = {
        boulder,
        climbersSent,
        areaName: areasById.get(boulder.area_id)?.name || 'Wall',
        gymName: gymsById.get(boulder.gym_id)?.name || 'Gym'
      };
    }
  }

  const climbingTwin: WrappedClimbingTwin = {
    topTwin,
    allMatches,
    inseparableDuo,
    fullCrewSessionDays,
    crewThresholdForFullSession,
    mostPopularBoulder
  };

  return {
    mode,
    climber: targetClimber,
    hasActivity,
    yearInNumbers,
    peakForm,
    gradeProgression,
    biggestSession,
    monthlyComp,
    holdColorDna,
    homeTurf,
    sessionRhythm,
    flashVsGrinder,
    nemesisAndHeartbreaker,
    verticalHeight,
    climbingTwin
  };
}
