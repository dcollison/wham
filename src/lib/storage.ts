import type { AttemptStatus } from '../types';

/**
 * Consolidated LocalStorage Key Names and Typed Storage Helpers for Wham.
 * Resilient to SSR, private browsing SecurityError, QuotaExceededError, and corrupted JSON.
 */

export const STORAGE_KEYS = {
  GYMS: 'wham_gyms',
  AREAS: 'wham_areas',
  BOULDERS: 'wham_boulders',
  ATTEMPTS: 'wham_attempts',
  COMMENTS: 'wham_comments',
  ACTIVE_GYM: 'wham_active_gym_id',
  ACTIVE_PROFILE: 'wham_active_profile_id',
  PASSCODE_UNLOCKED: 'wham_passcode_unlocked',
  SHOW_ACCOLADES: 'wham_show_accolades',
  SNAPSHOTS_META: 'wham_snapshots_meta',
  LAST_VIEWED_FEED: 'wham_last_viewed_feed_time',
  FEATURE_REQUESTS: 'wham_feature_requests',
  REVIEWS: 'wham_boulder_reviews',
  PENDING_ATTEMPTS: 'wham_pending_attempts',
  PENDING_REVIEWS: 'wham_pending_reviews',
  PENDING_DELETES: 'wham_pending_deletes',
  LOCAL_SNAPSHOTS: 'wham_local_snapshots',
  AUTO_PRUNE_PHOTOS: 'wham_auto_prune_photos',
  CLIMBER_CUSTOMIZATIONS: 'wham_climber_customizations',
  SMART_TARGETS_COLLAPSED: 'wham_smart_targets_collapsed'
} as const;

export interface PendingAttempt {
  id: string;
  boulder_id: string;
  user_id: string;
  status: AttemptStatus;
  attempt_count: number;
  logged_at: string;
  timestamp: number;
  retry_count: number;
}

export interface PendingReview {
  boulder_id: string;
  user_id: string;
  rating: string | null;
  grade_opinion: string | null;
  comment?: string | null;
  updated_at: string;
  timestamp: number;
  retry_count: number;
}

export interface PendingDelete {
  type: 'attempt' | 'review';
  boulder_id: string;
  user_id: string;
  timestamp: number;
}

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS] | string;

function getSafeStorage(): Storage | null {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return null;
    }
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function isStorageAvailable(): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    const testKey = '__wham_storage_probe__';
    storage.setItem(testKey, '1');
    storage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { name?: string; code?: number };
  return (
    candidate.name === 'QuotaExceededError' ||
    candidate.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    candidate.code === 22 ||
    candidate.code === 1014
  );
}

export function getStorageJson<T>(
  key: StorageKey,
  fallback: T,
  validator?: (value: unknown) => value is T
): T {
  const storage = getSafeStorage();
  if (!storage) return fallback;

  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch (err) {
    console.warn(`Error accessing localStorage key "${key}":`, err);
    return fallback;
  }

  if (raw === null || raw.trim() === '') {
    return fallback;
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    if (validator && !validator(parsed)) {
      console.warn(`Unexpected JSON shape in localStorage key "${key}", using fallback.`);
      return fallback;
    }

    if (Array.isArray(fallback) && !Array.isArray(parsed)) {
      console.warn(`Expected array in localStorage key "${key}", using fallback.`);
      return fallback;
    }

    return parsed as T;
  } catch (err) {
    console.warn(`Corrupted JSON in localStorage key "${key}", using fallback:`, err);
    return fallback;
  }
}

export function setStorageJson<T>(key: StorageKey, value: T): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;

  let serialized: string;
  try {
    serialized = JSON.stringify(value);
  } catch (err) {
    console.warn(`Error serializing JSON for localStorage key "${key}":`, err);
    return false;
  }

  try {
    storage.setItem(key, serialized);
    return true;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      console.warn(`localStorage quota exceeded while writing key "${key}".`);
    } else {
      console.warn(`Error setting localStorage key "${key}":`, err);
    }
    return false;
  }
}

export function getStorageString(key: StorageKey, fallback = ''): string {
  const storage = getSafeStorage();
  if (!storage) return fallback;

  try {
    return storage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function setStorageString(key: StorageKey, value: string): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;

  try {
    storage.setItem(key, value);
    return true;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      console.warn(`localStorage quota exceeded while writing string key "${key}".`);
    } else {
      console.warn(`Error setting string for localStorage key "${key}":`, err);
    }
    return false;
  }
}

export function removeStorageItem(key: StorageKey): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;

  try {
    storage.removeItem(key);
    return true;
  } catch (err) {
    console.warn(`Error removing localStorage key "${key}":`, err);
    return false;
  }
}
