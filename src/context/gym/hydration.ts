import { supabase, isDemoRequested } from '../../lib/supabase';
import {
  normalizeHoldColor,
  type Attempt,
  type AttemptStatus,
  type Boulder,
  type BoulderReview,
  type Comment,
  type FeatureRequest,
  type GradeOpinion,
  type Gym,
  type GymArea,
  type Profile,
  type SmileyRating
} from '../../types';
import {
  STORAGE_KEYS,
  getStorageJson,
  setStorageJson,
  type PendingAttempt,
  type PendingDelete,
  type PendingReview
} from '../../lib/storage';
import {
  buildWinterSeriesAreas,
  buildWinterSeriesBoulders,
  isWinterSeriesBoulderId,
  mergeWinterSeriesAreas,
  mergeWinterSeriesBoulders
} from '../../lib/winterSeries';
import type { GymStateSetters } from './types';

export type SeedDataModule = typeof import('../../lib/seedData');

let seedDataPromise: Promise<SeedDataModule> | null = null;

/**
 * Dynamically lazy-loads `src/lib/seedData.ts` (~4,000 LOC).
 * ONLY invoked in offline/demo mode or cold-cache offline fallback so online
 * production sessions never download the seed bundle.
 */
export function loadSeedData(): Promise<SeedDataModule> {
  if (!seedDataPromise) {
    seedDataPromise = import('../../lib/seedData');
  }
  return seedDataPromise;
}

export const normalizeBoulder = (boulder: Boulder): Boulder => {
  const normalizedColour = normalizeHoldColor(boulder.hold_colour);
  return normalizedColour === boulder.hold_colour
    ? boulder
    : { ...boulder, hold_colour: normalizedColour };
};

export const normalizeBoulders = (list: Boulder[]): Boulder[] => list.map(normalizeBoulder);

/**
 * Strips redundant nested `profile` objects before persisting attempts to localStorage,
 * cutting cache size & synchronous JSON.stringify cost nearly in half (profiles are
 * re-attached in O(1) from `climbersById` in memory).
 */
export function stripAttemptProfiles(attempts: readonly Attempt[]): Attempt[] {
  const stripped = new Array<Attempt>(attempts.length);
  for (let i = 0; i < attempts.length; i++) {
    const a = attempts[i];
    if (a.profile !== undefined) {
      const { profile: _ignored, ...rest } = a;
      stripped[i] = rest;
    } else {
      stripped[i] = a;
    }
  }
  return stripped;
}

export function persistAttemptsCache(attempts: readonly Attempt[]): void {
  setStorageJson(STORAGE_KEYS.ATTEMPTS, stripAttemptProfiles(attempts));
}

export function cleanFeatureRequests(
  requests: FeatureRequest[],
  seedFeatureRequests?: readonly FeatureRequest[]
): FeatureRequest[] {
  const cleaned = requests
    .map((r) => {
      const lower = r.title?.toLowerCase() || '';
      if (
        lower === 'save and next buttons' ||
        lower === 'boulder review system' ||
        lower.includes('storage tab says 0 photos') ||
        lower.includes('backups not synced')
      ) {
        return { ...r, status: 'shipped' as const };
      }
      return r;
    })
    .filter((r) => !['req-001', 'req-002', 'req-003'].includes(r.id));

  if (!seedFeatureRequests || seedFeatureRequests.length === 0) {
    return cleaned;
  }

  const existingIds = new Set(cleaned.map((r) => r.id));
  const missing = seedFeatureRequests.filter((r) => !existingIds.has(r.id));
  return [...cleaned, ...missing];
}

function isOldMonolithicAttemptDates(cached: Attempt[]): boolean {
  const firstDate = cached[0]?.logged_at;
  return (
    cached.length > 50 &&
    firstDate === '2026-09-10T19:00:00Z' &&
    cached.every((a) => a.logged_at === firstDate)
  );
}

// Synchronous cache readers for zero-flicker initial state (never import seedData)
export function readInitialGyms(): Gym[] {
  return getStorageJson<Gym[]>(STORAGE_KEYS.GYMS, []);
}

export function readInitialAreas(): GymArea[] {
  const cached = getStorageJson<GymArea[] | null>(STORAGE_KEYS.AREAS, null);
  if (cached && Array.isArray(cached) && cached.length > 0) {
    const hasNumberedBondAreas = cached.some((a) => /^\d+:/.test(a.name));
    if (!hasNumberedBondAreas) {
      return mergeWinterSeriesAreas(cached);
    }
  }
  return [];
}

export function readInitialBoulders(): Boulder[] {
  if (isDemoRequested()) return [];
  const cached = getStorageJson<Boulder[] | null>(STORAGE_KEYS.BOULDERS, null);
  if (cached && Array.isArray(cached) && cached.length > 0) {
    return normalizeBoulders(mergeWinterSeriesBoulders(cached));
  }
  return [];
}

const EMPTY_PROFILES_MAP: ReadonlyMap<string, Profile> = new Map();

export function readInitialAttempts(): Attempt[] {
  const cached = getStorageJson<Attempt[] | null>(STORAGE_KEYS.ATTEMPTS, null);
  const base =
    cached && Array.isArray(cached) && cached.length > 0 && !isOldMonolithicAttemptDates(cached)
      ? cached
      : [];
  if (isDemoRequested()) return base;
  const pendingAttempts = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
  const pendingDeletes = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);
  if (pendingAttempts.length === 0 && !pendingDeletes.some((d) => d.type === 'attempt')) {
    return base;
  }
  return mergeRemoteAttemptsWithPending(base, EMPTY_PROFILES_MAP);
}

export function readInitialComments(): Comment[] {
  const cached = getStorageJson<Comment[] | null>(STORAGE_KEYS.COMMENTS, null);
  if (cached && Array.isArray(cached)) {
    return cached.filter((c) => !c.id.startsWith('e0000000-0000-0000-0000-'));
  }
  return [];
}

export function readInitialFeatureRequests(): FeatureRequest[] {
  const cached = getStorageJson<FeatureRequest[] | null>(STORAGE_KEYS.FEATURE_REQUESTS, null);
  if (cached && Array.isArray(cached) && cached.length > 0) {
    return cleanFeatureRequests(cached);
  }
  return [];
}

export function readInitialReviews(): BoulderReview[] {
  const cached = getStorageJson<BoulderReview[] | null>(STORAGE_KEYS.REVIEWS, null);
  const base = cached && Array.isArray(cached) && cached.length > 0 ? cached : [];
  if (isDemoRequested()) return base;
  const pendingReviews = getStorageJson<PendingReview[]>(STORAGE_KEYS.PENDING_REVIEWS, []);
  const pendingDeletes = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);
  if (pendingReviews.length === 0 && !pendingDeletes.some((d) => d.type === 'review')) {
    return base;
  }
  return mergeRemoteReviewsWithPending(base, EMPTY_PROFILES_MAP);
}

/**
 * Hydrates state from dynamically imported `seedData` when running in offline/demo mode
 * (or when cold-booting without Supabase connectivity).
 */
export async function hydrateOfflineSeedData(
  setters: GymStateSetters,
  isMounted: () => boolean
): Promise<void> {
  const demoForced = isDemoRequested();
  const seed = await loadSeedData();
  if (!isMounted()) return;

  const cachedGyms = getStorageJson<Gym[] | null>(STORAGE_KEYS.GYMS, null);
  const nextGyms =
    !demoForced && cachedGyms && cachedGyms.length > 0 ? cachedGyms : seed.INITIAL_GYMS;
  setters.setGyms(nextGyms);

  const cachedAreas = getStorageJson<GymArea[] | null>(STORAGE_KEYS.AREAS, null);
  const hasValidCachedAreas =
    !demoForced &&
    Array.isArray(cachedAreas) &&
    cachedAreas.length >= seed.INITIAL_AREAS.length &&
    !cachedAreas.some((a) => /^\d+:/.test(a.name));
  const nextAreas = mergeWinterSeriesAreas(
    hasValidCachedAreas ? cachedAreas : seed.INITIAL_AREAS
  );
  setters.setAreas(nextAreas);

  const cachedBoulders = getStorageJson<Boulder[] | null>(STORAGE_KEYS.BOULDERS, null);
  const nextBoulders =
    !demoForced && Array.isArray(cachedBoulders) && cachedBoulders.length > 0
      ? normalizeBoulders(mergeWinterSeriesBoulders(cachedBoulders))
      : normalizeBoulders(mergeWinterSeriesBoulders(seed.INITIAL_BOULDERS));
  setters.setBoulders(nextBoulders);

  const cachedAttempts = getStorageJson<Attempt[] | null>(STORAGE_KEYS.ATTEMPTS, null);
  const hasValidCachedAttempts =
    !demoForced &&
    Array.isArray(cachedAttempts) &&
    cachedAttempts.length > 0 &&
    !isOldMonolithicAttemptDates(cachedAttempts);
  setters.setAttempts(hasValidCachedAttempts ? cachedAttempts : seed.INITIAL_ATTEMPTS);

  const cachedComments = getStorageJson<Comment[] | null>(STORAGE_KEYS.COMMENTS, null);
  const nextComments =
    !demoForced && Array.isArray(cachedComments)
      ? cachedComments.filter((c) => !c.id.startsWith('e0000000-0000-0000-0000-'))
      : seed.INITIAL_COMMENTS;
  setters.setComments(nextComments);

  const cachedRequests = getStorageJson<FeatureRequest[] | null>(
    STORAGE_KEYS.FEATURE_REQUESTS,
    null
  );
  const nextRequests =
    !demoForced && Array.isArray(cachedRequests) && cachedRequests.length > 0
      ? cleanFeatureRequests(cachedRequests, seed.INITIAL_FEATURE_REQUESTS)
      : seed.INITIAL_FEATURE_REQUESTS;
  setters.setFeatureRequests(nextRequests);

  const cachedReviews = getStorageJson<BoulderReview[] | null>(STORAGE_KEYS.REVIEWS, null);
  const nextReviews =
    !demoForced && Array.isArray(cachedReviews) && cachedReviews.length > 0
      ? cachedReviews
      : seed.INITIAL_REVIEWS;
  setters.setReviews(nextReviews);

  if (!demoForced) {
    setStorageJson(STORAGE_KEYS.GYMS, nextGyms);
    setStorageJson(STORAGE_KEYS.AREAS, nextAreas);
    setStorageJson(STORAGE_KEYS.BOULDERS, nextBoulders);
  }
}

export function mergeRemoteAttemptsWithPending(
  remoteAttempts: Attempt[],
  climbersById: ReadonlyMap<string, Profile>
): Attempt[] {
  const pendingAttempts = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
  const pendingDeletes = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);

  const deleteKeys = new Set<string>();
  for (let i = 0; i < pendingDeletes.length; i++) {
    const d = pendingDeletes[i];
    if (d.type === 'attempt') {
      deleteKeys.add(`${d.boulder_id}:${d.user_id}`);
    }
  }

  const pendingKeys = new Set<string>();
  for (let i = 0; i < pendingAttempts.length; i++) {
    const p = pendingAttempts[i];
    pendingKeys.add(`${p.boulder_id}:${p.user_id}`);
  }

  const merged: Attempt[] = [];
  for (let i = 0; i < remoteAttempts.length; i++) {
    const remote = remoteAttempts[i];
    const key = `${remote.boulder_id}:${remote.user_id}`;
    if (deleteKeys.has(key) || pendingKeys.has(key)) continue;
    const climber = climbersById.get(remote.user_id);
    merged.push(climber ? { ...remote, profile: climber } : remote);
  }

  for (let i = 0; i < pendingAttempts.length; i++) {
    const pending = pendingAttempts[i];
    const climber = climbersById.get(pending.user_id);
    merged.push({
      id: pending.id,
      boulder_id: pending.boulder_id,
      user_id: pending.user_id,
      status: pending.status as AttemptStatus,
      attempt_count: pending.attempt_count,
      logged_at: pending.logged_at,
      profile: climber || undefined
    });
  }

  return merged;
}

export function mergeRemoteReviewsWithPending(
  remoteReviews: BoulderReview[],
  climbersById: ReadonlyMap<string, Profile>
): BoulderReview[] {
  const pendingReviews = getStorageJson<PendingReview[]>(STORAGE_KEYS.PENDING_REVIEWS, []);
  const pendingDeletes = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);

  const deleteKeys = new Set<string>();
  for (let i = 0; i < pendingDeletes.length; i++) {
    const d = pendingDeletes[i];
    if (d.type === 'review') {
      deleteKeys.add(`${d.boulder_id}:${d.user_id}`);
    }
  }

  const pendingKeys = new Set<string>();
  for (let i = 0; i < pendingReviews.length; i++) {
    const p = pendingReviews[i];
    pendingKeys.add(`${p.boulder_id}:${p.user_id}`);
  }

  const merged: BoulderReview[] = [];
  for (let i = 0; i < remoteReviews.length; i++) {
    const remote = remoteReviews[i];
    const key = `${remote.boulder_id}:${remote.user_id}`;
    if (deleteKeys.has(key) || pendingKeys.has(key)) continue;
    merged.push(remote);
  }

  for (let i = 0; i < pendingReviews.length; i++) {
    const pending = pendingReviews[i];
    const author = climbersById.get(pending.user_id);
    merged.push({
      id: `rev-${pending.timestamp}`,
      boulder_id: pending.boulder_id,
      user_id: pending.user_id,
      rating: pending.rating as SmileyRating | null,
      grade_opinion: pending.grade_opinion as GradeOpinion | null,
      comment: pending.comment || null,
      created_at: pending.updated_at,
      updated_at: pending.updated_at,
      profile: author || undefined
    });
  }

  return merged;
}

/**
 * Seeds Winter Series areas BEFORE boulders sequentially with schema fallback
 * (handles remote schemas that have not migrated `is_comp_wall` / `is_comp` / `comp_number`).
 */
export async function ensureWinterSeriesInSupabase(
  areasToSeed: GymArea[],
  bouldersToSeed: Boulder[]
): Promise<void> {
  if (!supabase) return;

  if (areasToSeed.length > 0) {
    const cleanAreas = areasToSeed.map((a) => ({
      id: a.id,
      gym_id: a.gym_id,
      name: a.name,
      sort_order: a.sort_order,
      is_comp_wall: true
    }));
    const { error: areaErr } = await supabase
      .from('gym_areas')
      .upsert(cleanAreas, { onConflict: 'id' });
    if (areaErr) {
      const minimalAreas = areasToSeed.map((a) => ({
        id: a.id,
        gym_id: a.gym_id,
        name: a.name,
        sort_order: a.sort_order
      }));
      await supabase.from('gym_areas').upsert(minimalAreas, { onConflict: 'id' });
    }
  }

  if (bouldersToSeed.length > 0) {
    const fullPayload = bouldersToSeed.map((b) => ({
      id: b.id,
      gym_id: b.gym_id,
      area_id: b.area_id,
      hold_colour: b.hold_colour,
      grade: b.grade,
      position_order: b.position_order,
      notes: b.notes,
      image_url: b.image_url,
      date_added: b.date_added,
      is_archived: b.is_archived,
      is_comp: b.is_comp ?? true,
      comp_number: b.comp_number
    }));
    const { error: boulderErr } = await supabase
      .from('boulders')
      .upsert(fullPayload, { onConflict: 'id' });
    if (boulderErr) {
      const minimalBoulders = bouldersToSeed.map((b) => ({
        id: b.id,
        gym_id: b.gym_id,
        area_id: b.area_id,
        hold_colour: b.hold_colour,
        grade: b.grade,
        position_order: b.position_order,
        notes: b.notes,
        image_url: b.image_url,
        date_added: b.date_added,
        is_archived: b.is_archived
      }));
      await supabase.from('boulders').upsert(minimalBoulders, { onConflict: 'id' });
    }
  }
}

export async function ensureWinterBoulderInSupabase(
  boulderId: string,
  bouldersById: ReadonlyMap<string, Boulder>,
  areasById: ReadonlyMap<string, GymArea>,
  overrideBoulder?: Boulder
): Promise<void> {
  if (!isWinterSeriesBoulderId(boulderId)) return;

  const targetBoulder =
    overrideBoulder ||
    bouldersById.get(boulderId) ||
    getStorageJson<Boulder[]>(STORAGE_KEYS.BOULDERS, []).find((b) => b.id === boulderId) ||
    buildWinterSeriesBoulders().find((b) => b.id === boulderId);
  if (!targetBoulder) return;

  const targetArea =
    areasById.get(targetBoulder.area_id) ||
    buildWinterSeriesAreas().find((a) => a.id === targetBoulder.area_id);

  await ensureWinterSeriesInSupabase(targetArea ? [targetArea] : [], [targetBoulder]);
}
