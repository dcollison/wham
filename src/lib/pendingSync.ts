import {
  STORAGE_KEYS,
  getStorageJson,
  setStorageJson,
  type PendingAttempt,
  type PendingDelete,
  type PendingReview
} from './storage';

export const PENDING_QUEUE_CHANGED_EVENT = 'wham_pending_queue_changed';

export interface PendingSyncSummary {
  attemptsCount: number;
  reviewsCount: number;
  deletesCount: number;
  totalCount: number;
  hasRetryFailures: boolean;
}

export interface PendingSyncStatus {
  pendingCount: number;
  pendingAttemptsCount: number;
  hasRetryFailures: boolean;
  isFlushing: boolean;
  isOnline: boolean;
  lastSyncedAt: number | null;
  lastSyncedCount: number;
}

export interface PendingQueueChangeDetail {
  syncedDelta: number;
}

export function notifyPendingQueueChanged(syncedDelta = 0): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    const event =
      typeof CustomEvent === 'function'
        ? new CustomEvent<PendingQueueChangeDetail>(PENDING_QUEUE_CHANGED_EVENT, {
            detail: { syncedDelta }
          })
        : new Event(PENDING_QUEUE_CHANGED_EVENT);
    window.dispatchEvent(event);
  }
}

export function getPendingSyncSummary(): PendingSyncSummary {
  const attempts = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
  const reviews = getStorageJson<PendingReview[]>(STORAGE_KEYS.PENDING_REVIEWS, []);
  const deletes = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);
  const hasRetryFailures =
    attempts.some((a) => (a.retry_count ?? 0) > 0) ||
    reviews.some((r) => (r.retry_count ?? 0) > 0);

  return {
    attemptsCount: attempts.length,
    reviewsCount: reviews.length,
    deletesCount: deletes.length,
    totalCount: attempts.length + reviews.length + deletes.length,
    hasRetryFailures
  };
}

export function enqueuePendingAttempt(item: PendingAttempt): void {
  const existing = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
  const filtered = existing.filter(
    (p) => !(p.boulder_id === item.boulder_id && p.user_id === item.user_id)
  );
  setStorageJson(STORAGE_KEYS.PENDING_ATTEMPTS, [...filtered, item]);
  notifyPendingQueueChanged();
}

export function clearPendingAttemptsFor(boulderId: string, userId: string): void {
  const existing = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
  const next = existing.filter((p) => !(p.boulder_id === boulderId && p.user_id === userId));
  if (next.length !== existing.length) {
    setStorageJson(STORAGE_KEYS.PENDING_ATTEMPTS, next);
    notifyPendingQueueChanged();
  }
}

/**
 * Removes a pending attempt ONLY if its `logged_at` matches the version that succeeded,
 * preserving any newer tap logged for the same boulder+user while this request was in flight.
 */
export function removeMatchingPendingAttempt(
  boulderId: string,
  userId: string,
  loggedAt: string
): boolean {
  const existing = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
  const next = existing.filter(
    (p) => !(p.boulder_id === boulderId && p.user_id === userId && p.logged_at === loggedAt)
  );
  if (next.length === existing.length) return false;
  setStorageJson(STORAGE_KEYS.PENDING_ATTEMPTS, next);
  notifyPendingQueueChanged(1);
  return true;
}

export function bumpPendingAttemptRetry(
  boulderId: string,
  userId: string,
  loggedAt: string
): void {
  const existing = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
  let changed = false;
  const next = existing.map((p) => {
    if (p.boulder_id === boulderId && p.user_id === userId && p.logged_at === loggedAt) {
      changed = true;
      return { ...p, retry_count: (p.retry_count ?? 0) + 1 };
    }
    return p;
  });
  if (changed) {
    setStorageJson(STORAGE_KEYS.PENDING_ATTEMPTS, next);
    notifyPendingQueueChanged();
  }
}

export function enqueuePendingReview(item: PendingReview): void {
  const existing = getStorageJson<PendingReview[]>(STORAGE_KEYS.PENDING_REVIEWS, []);
  const filtered = existing.filter(
    (r) => !(r.boulder_id === item.boulder_id && r.user_id === item.user_id)
  );
  setStorageJson(STORAGE_KEYS.PENDING_REVIEWS, [...filtered, item]);
  notifyPendingQueueChanged();
}

export function clearPendingReviewsFor(boulderId: string, userId: string): void {
  const existing = getStorageJson<PendingReview[]>(STORAGE_KEYS.PENDING_REVIEWS, []);
  const next = existing.filter((r) => !(r.boulder_id === boulderId && r.user_id === userId));
  if (next.length !== existing.length) {
    setStorageJson(STORAGE_KEYS.PENDING_REVIEWS, next);
    notifyPendingQueueChanged();
  }
}

export function removeMatchingPendingReview(
  boulderId: string,
  userId: string,
  updatedAt: string
): boolean {
  const existing = getStorageJson<PendingReview[]>(STORAGE_KEYS.PENDING_REVIEWS, []);
  const next = existing.filter(
    (r) => !(r.boulder_id === boulderId && r.user_id === userId && r.updated_at === updatedAt)
  );
  if (next.length === existing.length) return false;
  setStorageJson(STORAGE_KEYS.PENDING_REVIEWS, next);
  notifyPendingQueueChanged(1);
  return true;
}

export function bumpPendingReviewRetry(
  boulderId: string,
  userId: string,
  updatedAt: string
): void {
  const existing = getStorageJson<PendingReview[]>(STORAGE_KEYS.PENDING_REVIEWS, []);
  let changed = false;
  const next = existing.map((r) => {
    if (r.boulder_id === boulderId && r.user_id === userId && r.updated_at === updatedAt) {
      changed = true;
      return { ...r, retry_count: (r.retry_count ?? 0) + 1 };
    }
    return r;
  });
  if (changed) {
    setStorageJson(STORAGE_KEYS.PENDING_REVIEWS, next);
    notifyPendingQueueChanged();
  }
}

export function enqueuePendingDelete(item: PendingDelete): void {
  const existing = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);
  const filtered = existing.filter(
    (d) => !(d.type === item.type && d.boulder_id === item.boulder_id && d.user_id === item.user_id)
  );
  setStorageJson(STORAGE_KEYS.PENDING_DELETES, [...filtered, item]);
  notifyPendingQueueChanged();
}

export function clearPendingDeletesFor(
  type: PendingDelete['type'],
  boulderId: string,
  userId: string
): void {
  const existing = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);
  const next = existing.filter(
    (d) => !(d.type === type && d.boulder_id === boulderId && d.user_id === userId)
  );
  if (next.length !== existing.length) {
    setStorageJson(STORAGE_KEYS.PENDING_DELETES, next);
    notifyPendingQueueChanged();
  }
}

export function removeMatchingPendingDelete(
  type: PendingDelete['type'],
  boulderId: string,
  userId: string,
  timestamp?: number
): boolean {
  const existing = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);
  const next = existing.filter((d) => {
    if (d.type !== type || d.boulder_id !== boulderId || d.user_id !== userId) return true;
    if (timestamp !== undefined && d.timestamp !== timestamp) return true;
    return false;
  });
  if (next.length === existing.length) return false;
  setStorageJson(STORAGE_KEYS.PENDING_DELETES, next);
  notifyPendingQueueChanged(1);
  return true;
}
