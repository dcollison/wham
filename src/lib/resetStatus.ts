import { Boulder } from '../types';
import { MS_PER_DAY, parseLocalDateMs } from './domainUtils';

/**
 * Reset status helper functions.
 * Gym boulders/areas typically get reset on a 6-8 week cycle.
 * Boulders/areas 6 weeks (42 days) or older are flagged as "due for reset" / "reset soon".
 */
export const RESET_THRESHOLD_DAYS = 42; // 6 weeks (42 days)

export interface ResetAgeInfo {
  ageDays: number;
  weeksOld: number;
  isDueForReset: boolean;
  formattedAge: string;
}

const EMPTY_RESET_AGE_INFO: ResetAgeInfo = {
  ageDays: 0,
  weeksOld: 0,
  isDueForReset: false,
  formattedAge: ''
};

function buildResetAgeInfo(ageDays: number): ResetAgeInfo {
  const weeksOld = Math.floor(ageDays / 7);
  return {
    ageDays,
    weeksOld,
    isDueForReset: ageDays >= RESET_THRESHOLD_DAYS,
    formattedAge: weeksOld >= 1 ? `${weeksOld}w` : `${ageDays}d`
  };
}

/**
 * Safely computes the age in days and weeks from a date_added string (YYYY-MM-DD or ISO).
 */
export function getBoulderAgeInfo(dateAddedStr?: string | null, nowMs: number = Date.now()): ResetAgeInfo {
  const addedMs = parseLocalDateMs(dateAddedStr, false);
  if (Number.isNaN(addedMs)) {
    return { ...EMPTY_RESET_AGE_INFO };
  }
  const ageDays = Math.floor(Math.max(0, nowMs - addedMs) / MS_PER_DAY);
  return buildResetAgeInfo(ageDays);
}

/**
 * Computes reset information for an entire gym area based on its active (non-archived) boulders.
 * The area age is defined by the oldest active boulder in the current set.
 */
export function getAreaResetInfo(areaId: string, boulders: Boulder[], nowMs: number = Date.now()): ResetAgeInfo {
  let hasActive = false;
  let maxAgeDays = 0;

  for (let i = 0; i < boulders.length; i++) {
    const b = boulders[i];
    if (b.area_id !== areaId || b.is_archived) continue;
    hasActive = true;
    const addedMs = parseLocalDateMs(b.date_added, false);
    if (!Number.isNaN(addedMs)) {
      const ageDays = Math.floor(Math.max(0, nowMs - addedMs) / MS_PER_DAY);
      if (ageDays > maxAgeDays) maxAgeDays = ageDays;
    }
  }

  return hasActive ? buildResetAgeInfo(maxAgeDays) : { ...EMPTY_RESET_AGE_INFO };
}

/**
 * Single-pass O(B) batch computation of ResetAgeInfo keyed by area_id for all areas
 * that have at least one active (non-archived) boulder.
 */
export function computeAreaResetInfoMap(
  boulders: Boulder[],
  nowMs: number = Date.now()
): Map<string, ResetAgeInfo> {
  const maxAgeByArea = new Map<string, number>();

  for (let i = 0; i < boulders.length; i++) {
    const b = boulders[i];
    if (b.is_archived) continue;
    const addedMs = parseLocalDateMs(b.date_added, false);
    const ageDays = Number.isNaN(addedMs) ? 0 : Math.floor(Math.max(0, nowMs - addedMs) / MS_PER_DAY);
    const prev = maxAgeByArea.get(b.area_id);
    if (prev === undefined || ageDays > prev) {
      maxAgeByArea.set(b.area_id, ageDays);
    }
  }

  const result = new Map<string, ResetAgeInfo>();
  for (const [areaId, maxAgeDays] of maxAgeByArea.entries()) {
    result.set(areaId, buildResetAgeInfo(maxAgeDays));
  }
  return result;
}
