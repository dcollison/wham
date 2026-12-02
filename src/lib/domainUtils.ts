import { Attempt, AttemptStatus, Boulder, Grade, GRADES } from '../types';

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * O(1) lookup map from Grade string to its canonical ordinal index (0 = VB, 11 = V10+).
 */
export const GRADE_INDEX_MAP: ReadonlyMap<Grade, number> = new Map(
  GRADES.map((grade, index) => [grade, index])
);

const UPPER_GRADE_MAP: ReadonlyMap<string, Grade> = new Map(
  GRADES.map((grade) => [grade.toUpperCase(), grade])
);

/**
 * Returns the canonical index of a grade in O(1), or -1 if unknown.
 */
export function getGradeIndex(grade: Grade | string | null | undefined): number {
  if (!grade) return -1;
  return GRADE_INDEX_MAP.get(grade as Grade) ?? -1;
}

/**
 * Normalizes a raw grade string (trim + case-insensitive) into a valid Grade, or null.
 */
export function normalizeGrade(raw: string | null | undefined): Grade | null {
  if (!raw) return null;
  const key = raw.trim().toUpperCase();
  return UPPER_GRADE_MAP.get(key) ?? null;
}

/**
 * Compares two grades in ascending order (a < b => negative).
 */
export function compareGrades(a: Grade, b: Grade): number {
  return getGradeIndex(a) - getGradeIndex(b);
}

/**
 * Returns the harder of two grades (null-safe).
 */
export function getHarderGrade(a: Grade | null, b: Grade | null): Grade | null {
  if (!a) return b;
  if (!b) return a;
  return getGradeIndex(b) > getGradeIndex(a) ? b : a;
}

/**
 * True if status represents a completed top ('sent' or 'flashed').
 */
export function isSendStatus(status?: AttemptStatus | string | null): boolean {
  return status === 'sent' || status === 'flashed';
}

/**
 * True if status is explicitly 'flashed'.
 */
export function isFlashStatus(status?: AttemptStatus | string | null): boolean {
  return status === 'flashed';
}

/**
 * True if status is missing or 'untried'.
 */
export function isUntriedStatus(status?: AttemptStatus | string | null): boolean {
  return !status || status === 'untried';
}

/**
 * True if a send qualifies as a flash (status === 'flashed', or status === 'sent' on 1 try).
 */
export function isEffectiveFlash(
  status?: AttemptStatus | string | null,
  attemptCount?: number
): boolean {
  return status === 'flashed' || (status === 'sent' && attemptCount === 1);
}

/**
 * Resolves the numbered problem identifier for a comp boulder.
 */
export function getCompNumber(boulder: Pick<Boulder, 'comp_number' | 'position_order'>): number {
  return boulder.comp_number ?? Math.round(boulder.position_order);
}

/**
 * Formats a calendar year + 1-based month into 'YYYY-MM'.
 */
export function formatMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/**
 * Parses a 'YYYY-MM' key into { year, month }, or returns null if malformed.
 */
export function parseMonthKey(key: string): { year: number; month: number } | null {
  const [yStr, mStr] = key.split('-');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null;
  }
  return { year, month };
}

/**
 * Returns local calendar month start/end timestamps (inclusive).
 */
export function getMonthDateBounds(year: number, month: number): { startMs: number; endMs: number } {
  return {
    startMs: new Date(year, month - 1, 1, 0, 0, 0, 0).getTime(),
    endMs: new Date(year, month, 0, 23, 59, 59, 999).getTime()
  };
}

/**
 * Formats full and short US-English month labels (e.g. 'September 2026' / 'Sep 2026').
 */
export function formatMonthLabels(year: number, month: number): { label: string; shortLabel: string } {
  const dateObj = new Date(year, month - 1, 1);
  return {
    label: dateObj.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
    shortLabel: dateObj.toLocaleString('en-US', { month: 'short', year: 'numeric' })
  };
}

/**
 * Returns whole days remaining in the given date's calendar month.
 */
export function getDaysRemainingInMonth(now: Date = new Date()): number {
  const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Math.max(0, lastDayOfMonth - now.getDate());
}

/**
 * Safely parses a 'YYYY-MM-DD' or ISO date string into local midnight (or 23:59:59.999) ms.
 */
export function parseLocalDateMs(dateStr?: string | null, endOfDay: boolean = false): number {
  if (!dateStr) return NaN;
  const parts = dateStr.split('T')[0].split('-').map(Number);
  if (parts.length === 3 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1]) && !Number.isNaN(parts[2])) {
    return endOfDay
      ? new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999).getTime()
      : new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0).getTime();
  }
  return new Date(dateStr).getTime();
}

/**
 * Extracts the YYYY-MM-DD date key from an attempt's logged_at timestamp.
 */
export function getAttemptDateKey(loggedAt?: string | null): string | null {
  if (!loggedAt) return null;
  const datePart = loggedAt.split('T')[0];
  return datePart || null;
}

/**
 * Extracts the local calendar 'YYYY-MM' month key from a logged_at timestamp, or null if invalid.
 */
export function getAttemptMonthKey(loggedAt?: string | null): string | null {
  if (!loggedAt) return null;
  const d = new Date(loggedAt);
  if (Number.isNaN(d.getTime())) return null;
  return formatMonthKey(d.getFullYear(), d.getMonth() + 1);
}

/**
 * Builds an O(1) lookup Map keyed by item.id in a single pass.
 */
export function indexById<T extends { id: string }>(items: readonly T[]): Map<string, T> {
  const map = new Map<string, T>();
  for (let i = 0; i < items.length; i++) {
    map.set(items[i].id, items[i]);
  }
  return map;
}

/**
 * Groups items into a Map by key in a single O(N) pass.
 */
export function groupBy<T, K>(items: readonly T[], keyFn: (item: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const key = keyFn(item);
    const bucket = map.get(key);
    if (bucket) {
      bucket.push(item);
    } else {
      map.set(key, [item]);
    }
  }
  return map;
}

/**
 * Groups attempts by user_id in a single O(N) pass.
 */
export function groupAttemptsByUser(attempts: readonly Attempt[]): Map<string, Attempt[]> {
  return groupBy(attempts, (a) => a.user_id);
}

/**
 * Groups attempts by boulder_id in a single O(N) pass.
 */
export function groupAttemptsByBoulder(attempts: readonly Attempt[]): Map<string, Attempt[]> {
  return groupBy(attempts, (a) => a.boulder_id);
}

/**
 * Groups attempts by local calendar month key ('YYYY-MM') in a single O(N) pass.
 * Attempts without a valid logged_at timestamp are omitted.
 */
export function groupAttemptsByMonth(attempts: readonly Attempt[]): Map<string, Attempt[]> {
  const map = new Map<string, Attempt[]>();
  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    const key = getAttemptMonthKey(attempt.logged_at);
    if (!key) continue;
    const bucket = map.get(key);
    if (bucket) {
      bucket.push(attempt);
    } else {
      map.set(key, [attempt]);
    }
  }
  return map;
}

export interface CompStandingSortMetrics {
  totalPoints: number;
  topsCount: number;
  flashesCount: number;
  attemptsOnTops: number;
}

/**
 * Standard Wham competition tie-breaker comparator:
 * 1st Total Points (DESC) -> 2nd Tops (DESC) -> 3rd Flashes (DESC) -> 4th Fewest Attempts on Tops (ASC).
 */
export function compareCompStandingsBase(
  a: CompStandingSortMetrics,
  b: CompStandingSortMetrics
): number {
  if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
  if (b.topsCount !== a.topsCount) return b.topsCount - a.topsCount;
  if (b.flashesCount !== a.flashesCount) return b.flashesCount - a.flashesCount;
  return a.attemptsOnTops - b.attemptsOnTops;
}

/**
 * True if two competition standings are exactly tied on all base tie-breaker metrics.
 */
export function areCompStandingsTiedBase(
  a: CompStandingSortMetrics,
  b: CompStandingSortMetrics
): boolean {
  return (
    a.totalPoints === b.totalPoints &&
    a.topsCount === b.topsCount &&
    a.flashesCount === b.flashesCount &&
    a.attemptsOnTops === b.attemptsOnTops
  );
}

/**
 * Assigns standard competition ranks (1, 1, 3, ...) in-place on an already-sorted standings array.
 */
export function assignCompetitionRanks<T extends { rank: number }>(
  sortedItems: T[],
  isTied: (prev: T, curr: T) => boolean
): T[] {
  let currentRank = 1;
  for (let i = 0; i < sortedItems.length; i++) {
    if (i > 0 && !isTied(sortedItems[i - 1], sortedItems[i])) {
      currentRank = i + 1;
    }
    sortedItems[i].rank = currentRank;
  }
  return sortedItems;
}
