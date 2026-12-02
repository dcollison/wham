import {
  Boulder,
  Attempt,
  Comment,
  Profile,
  Gym,
  GymArea,
  FeatureRequest,
  BoulderReview,
  ClimberCustomization
} from '../types';
import { STORAGE_KEYS, getStorageJson, setStorageJson } from './storage';

export interface WhamBackupData {
  version: 1;
  appName: 'Wham';
  exportedAt: string;
  gyms: Gym[];
  areas: GymArea[];
  boulders: Boulder[];
  attempts: Attempt[];
  comments: Comment[];
  profiles: Profile[];
  boulderReviews?: BoulderReview[];
  featureRequests?: FeatureRequest[];
  climberCustomizations?: Record<string, ClimberCustomization>;
  sendsProps?: Record<string, string[]>;
}

export interface BackupSummary {
  exportedAt: string;
  boulderCount: number;
  attemptCount: number;
  commentCount: number;
  climberCount: number;
  gymCount: number;
  areaCount: number;
  reviewCount?: number;
}

export interface LocalSnapshotMeta {
  id: string;
  timestamp: string;
  boulderCount: number;
  attemptCount: number;
  climberCount: number;
  reason?: string;
  is_cloud?: boolean;
  created_by?: string | null;
}

interface StoredLocalSnapshot extends LocalSnapshotMeta {
  data: WhamBackupData;
}

const MAX_SNAPSHOTS = 10;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeObjectArray<T>(value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is T => isPlainObject(item));
}

function sanitizeSendsProps(value: unknown): Record<string, string[]> {
  if (!isPlainObject(value)) return {};
  const result: Record<string, string[]> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (Array.isArray(entry)) {
      result[key] = entry.filter((id): id is string => typeof id === 'string');
    }
  }
  return result;
}

function sanitizeClimberCustomizations(value: unknown): Record<string, ClimberCustomization> {
  if (!isPlainObject(value)) return {};
  const result: Record<string, ClimberCustomization> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (isPlainObject(entry)) {
      result[key] = entry as ClimberCustomization;
    }
  }
  return result;
}

function toSafeTimestampMs(iso: string): number {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Creates a comprehensive backup payload from current application data.
 */
export function createBackupPayload(params: {
  gyms: Gym[];
  areas: GymArea[];
  boulders: Boulder[];
  attempts: Attempt[];
  comments: Comment[];
  profiles: Profile[];
  boulderReviews?: BoulderReview[];
  featureRequests?: FeatureRequest[];
}): WhamBackupData {
  const rawCustomizations = getStorageJson<unknown>(STORAGE_KEYS.CLIMBER_CUSTOMIZATIONS, {});
  const climberCustomizations = sanitizeClimberCustomizations(rawCustomizations);

  return {
    version: 1,
    appName: 'Wham',
    exportedAt: new Date().toISOString(),
    gyms: params.gyms,
    areas: params.areas,
    boulders: params.boulders,
    attempts: params.attempts,
    comments: params.comments,
    profiles: params.profiles,
    boulderReviews: params.boulderReviews || [],
    featureRequests: params.featureRequests || [],
    climberCustomizations
  };
}

/**
 * Downloads a backup payload as a JSON file.
 */
export function downloadBackupFile(backup: WhamBackupData): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    throw new Error('Backup file download is only available in a browser environment.');
  }

  const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `wham-backup-${dateStr}.json`;
  const jsonStr = JSON.stringify(backup, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';

  try {
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    if (anchor.parentNode) {
      anchor.parentNode.removeChild(anchor);
    }
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
}

/**
 * Parses and validates a backup JSON string.
 */
export function validateAndParseBackup(jsonStr: string): {
  valid: boolean;
  data?: WhamBackupData;
  summary?: BackupSummary;
  error?: string;
} {
  if (typeof jsonStr !== 'string' || jsonStr.trim().length === 0) {
    return { valid: false, error: 'Backup file is empty.' };
  }

  try {
    const parsed: unknown = JSON.parse(jsonStr);

    if (!isPlainObject(parsed)) {
      return { valid: false, error: 'Invalid file format: content is not a JSON object.' };
    }

    if (parsed.version !== undefined && parsed.version !== 1) {
      return {
        valid: false,
        error: `Unsupported Wham backup version: ${String(parsed.version)}.`
      };
    }

    if (parsed.appName !== undefined && parsed.appName !== 'Wham') {
      return {
        valid: false,
        error: `Invalid backup source: expected "Wham", got "${String(parsed.appName)}".`
      };
    }

    // Check minimum required arrays
    if (!Array.isArray(parsed.boulders) && !Array.isArray(parsed.attempts)) {
      return {
        valid: false,
        error: 'Invalid Wham backup: missing boulders or attempts data.'
      };
    }

    const boulders = sanitizeObjectArray<Boulder>(parsed.boulders);
    const attempts = sanitizeObjectArray<Attempt>(parsed.attempts);
    const comments = sanitizeObjectArray<Comment>(parsed.comments);
    const profiles = sanitizeObjectArray<Profile>(parsed.profiles);
    const gyms = sanitizeObjectArray<Gym>(parsed.gyms);
    const areas = sanitizeObjectArray<GymArea>(parsed.areas);
    const boulderReviews = sanitizeObjectArray<BoulderReview>(parsed.boulderReviews);
    const featureRequests = sanitizeObjectArray<FeatureRequest>(parsed.featureRequests);

    const exportedAt =
      typeof parsed.exportedAt === 'string' && parsed.exportedAt.trim().length > 0
        ? parsed.exportedAt
        : new Date().toISOString();

    const data: WhamBackupData = {
      version: 1,
      appName: 'Wham',
      exportedAt,
      gyms,
      areas,
      boulders,
      attempts,
      comments,
      profiles,
      boulderReviews,
      featureRequests,
      climberCustomizations: sanitizeClimberCustomizations(parsed.climberCustomizations),
      sendsProps: sanitizeSendsProps(parsed.sendsProps)
    };

    const summary: BackupSummary = {
      exportedAt: data.exportedAt,
      boulderCount: boulders.length,
      attemptCount: attempts.length,
      commentCount: comments.length,
      climberCount: profiles.length,
      gymCount: gyms.length,
      areaCount: areas.length,
      reviewCount: boulderReviews.length
    };

    return { valid: true, data, summary };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to parse JSON file.';
    return { valid: false, error: message };
  }
}

function readStoredSnapshots(): StoredLocalSnapshot[] {
  const raw = getStorageJson<unknown[]>(STORAGE_KEYS.LOCAL_SNAPSHOTS, []);
  return raw.filter(
    (item): item is StoredLocalSnapshot =>
      isPlainObject(item) && typeof item.id === 'string' && item.id.length > 0
  );
}

/**
 * Saves a rolling local snapshot into localStorage as an automatic safety net.
 * Progressively trims older snapshots if localStorage quota is tight.
 */
export function saveLocalSnapshot(
  backup: WhamBackupData,
  reason: string = 'Automatic safety net',
  options?: {
    id?: string;
    timestamp?: string;
    is_cloud?: boolean;
    created_by?: string | null;
  }
): string {
  const snapshotId = options?.id || `snap_${Date.now()}`;
  const newEntry: StoredLocalSnapshot = {
    id: snapshotId,
    timestamp: options?.timestamp || new Date().toISOString(),
    boulderCount: backup.boulders.length,
    attemptCount: backup.attempts.length,
    climberCount: backup.profiles.length,
    reason,
    is_cloud: options?.is_cloud ?? false,
    created_by: options?.created_by ?? null,
    data: backup
  };

  let list = readStoredSnapshots().filter((item) => item.id !== snapshotId);
  list.unshift(newEntry);
  if (list.length > MAX_SNAPSHOTS) {
    list = list.slice(0, MAX_SNAPSHOTS);
  }

  // Attempt write; if quota is tight, evict oldest entries until it fits or only the latest remains
  while (list.length > 0) {
    if (setStorageJson(STORAGE_KEYS.LOCAL_SNAPSHOTS, list)) {
      return snapshotId;
    }
    if (list.length === 1) {
      break;
    }
    list = list.slice(0, list.length - 1);
  }

  console.warn('Failed to save local rolling snapshot (localStorage quota may be full).');
  return snapshotId;
}

/**
 * Retrieves metadata for all stored rolling snapshots.
 */
export function getLocalSnapshotsMeta(): LocalSnapshotMeta[] {
  const list = readStoredSnapshots();
  return list.map((item) => ({
    id: item.id,
    timestamp: item.timestamp,
    boulderCount: item.boulderCount ?? item.data?.boulders?.length ?? 0,
    attemptCount: item.attemptCount ?? item.data?.attempts?.length ?? 0,
    climberCount: item.climberCount ?? item.data?.profiles?.length ?? 0,
    reason: item.reason,
    is_cloud: Boolean(item.is_cloud),
    created_by: item.created_by ?? null
  }));
}

/**
 * Retrieves the full data for a specific local snapshot.
 */
export function getLocalSnapshotData(snapshotId: string): WhamBackupData | null {
  if (!snapshotId) return null;
  const list = readStoredSnapshots();
  const match = list.find((item) => item.id === snapshotId);
  return match && isPlainObject(match.data) ? match.data : null;
}

/**
 * Merges local and cloud snapshot metadata, deduplicating by ID and sorting newest first.
 */
export function mergeSnapshotMetas(
  localMetas: LocalSnapshotMeta[],
  cloudMetas: LocalSnapshotMeta[]
): LocalSnapshotMeta[] {
  const map = new Map<string, LocalSnapshotMeta>();

  for (const s of localMetas) {
    if (!s?.id) continue;
    map.set(s.id, { ...s, is_cloud: Boolean(s.is_cloud) });
  }

  for (const c of cloudMetas) {
    if (!c?.id) continue;
    const existing = map.get(c.id);
    if (existing) {
      map.set(c.id, {
        ...existing,
        ...c,
        is_cloud: true,
        created_by: c.created_by || existing.created_by
      });
    } else {
      map.set(c.id, {
        ...c,
        is_cloud: true
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => toSafeTimestampMs(b.timestamp) - toSafeTimestampMs(a.timestamp)
  );
}
