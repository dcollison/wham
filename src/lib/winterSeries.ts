import { Attempt, Boulder, GymArea, HOLD_COLORS, Profile } from '../types';
import { MS_PER_DAY, getCompNumber, indexById, parseLocalDateMs } from './domainUtils';
import {
  WINTER_SERIES_POINTS_CONFIG,
  WinterSeriesOverallStanding,
  computeWinterRoundScorecard,
  computeWinterRoundStandings,
  computeWinterSeriesOverallStandingsFromRounds,
  getWinterProblemPoints
} from './winterSeriesScoring';

export {
  WINTER_SERIES_POINTS_CONFIG,
  computeWinterRoundScorecard,
  computeWinterRoundStandings,
  getWinterProblemPoints
};
export type { WinterSeriesOverallStanding };

export const WINTER_SERIES_FORM_URL =
  'https://forms.cloud.microsoft/pages/responsepage.aspx?id=jc7DhGPfuUG56XXC1_s5htRFwAzcQYhNm5hG2bwZBlFUNjJMVDZKWEY1QkE3TFNSWlVJN1BVRFBJWS4u&origin=QRCode&qrcodeorigin=presentation&route=shorturl';

export const BOND_GYM_ID = 'b0000000-0000-0000-0000-000000000001';
export const HUB_GYM_ID = 'b0000000-0000-0000-0000-000000000002';

export interface WinterSeriesRound {
  roundNumber: 1 | 2 | 3 | 4;
  id: string;
  areaId: string;
  gymId: string;
  gymName: 'Bond' | 'Hub';
  name: string;
  fullName: string;
  areaName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  dateRangeLabel: string;
  shortDateLabel: string;
  boulderCount: number;
}

export type WinterRoundStatus = 'active' | 'completed' | 'upcoming';

export interface WinterSeriesRoundWithStatus extends WinterSeriesRound {
  status: WinterRoundStatus;
  isAvailable: boolean;
  daysRemaining?: number;
  daysUntilStart?: number;
}

export const WINTER_SERIES_ROUNDS: WinterSeriesRound[] = [
  {
    roundNumber: 1,
    id: 'wbs-2627-r1',
    areaId: 'c0000000-0000-0000-0000-000000000101',
    gymId: BOND_GYM_ID,
    gymName: 'Bond',
    name: 'Round 1',
    fullName: 'Round 1 • Bond',
    areaName: 'Winter Series R1',
    startDate: '2026-11-09',
    endDate: '2026-11-29',
    dateRangeLabel: '9 Nov – 29 Nov 2026',
    shortDateLabel: '9–29 Nov',
    boulderCount: 25
  },
  {
    roundNumber: 2,
    id: 'wbs-2627-r2',
    areaId: 'c0000000-0000-0000-0000-000000000102',
    gymId: HUB_GYM_ID,
    gymName: 'Hub',
    name: 'Round 2',
    fullName: 'Round 2 • Hub',
    areaName: 'Winter Series R2',
    startDate: '2026-11-30',
    endDate: '2026-12-20',
    dateRangeLabel: '30 Nov – 20 Dec 2026',
    shortDateLabel: '30 Nov–20 Dec',
    boulderCount: 25
  },
  {
    roundNumber: 3,
    id: 'wbs-2627-r3',
    areaId: 'c0000000-0000-0000-0000-000000000103',
    gymId: BOND_GYM_ID,
    gymName: 'Bond',
    name: 'Round 3',
    fullName: 'Round 3 • Bond',
    areaName: 'Winter Series R3',
    startDate: '2027-01-04',
    endDate: '2027-01-24',
    dateRangeLabel: '4 Jan – 24 Jan 2027',
    shortDateLabel: '4–24 Jan',
    boulderCount: 25
  },
  {
    roundNumber: 4,
    id: 'wbs-2627-r4',
    areaId: 'c0000000-0000-0000-0000-000000000104',
    gymId: HUB_GYM_ID,
    gymName: 'Hub',
    name: 'Round 4',
    fullName: 'Round 4 • Hub',
    areaName: 'Winter Series R4',
    startDate: '2027-01-25',
    endDate: '2027-02-14',
    dateRangeLabel: '25 Jan – 14 Feb 2027',
    shortDateLabel: '25 Jan–14 Feb',
    boulderCount: 25
  }
];

export const WINTER_SERIES_AREA_IDS = new Set(WINTER_SERIES_ROUNDS.map((r) => r.areaId));

const WINTER_SERIES_ROUND_BY_AREA_ID: ReadonlyMap<string, WinterSeriesRound> = new Map(
  WINTER_SERIES_ROUNDS.map((r) => [r.areaId, r])
);

export function isWinterSeriesAreaId(areaId?: string | null): boolean {
  return Boolean(areaId && WINTER_SERIES_AREA_IDS.has(areaId));
}

export function getWinterRoundBoulderId(roundNumber: number, compNumber: number): string {
  const rHex = String(roundNumber).padStart(4, '0');
  const bHex = String(compNumber).padStart(12, '0');
  return `d0000000-0000-0000-${rHex}-${bHex}`;
}

export function isWinterSeriesBoulderId(boulderId?: string | null): boolean {
  if (!boulderId) return false;
  return /^d0000000-0000-0000-000[1-4]-0000000000(0[1-9]|1[0-9]|2[0-5])$/i.test(boulderId);
}

export function isWinterSeriesBoulder(
  boulder?: Pick<Boulder, 'id' | 'area_id'> | null
): boolean {
  if (!boulder) return false;
  return isWinterSeriesBoulderId(boulder.id) || isWinterSeriesAreaId(boulder.area_id);
}

export function getWinterRoundStatus(
  round: WinterSeriesRound,
  now: Date = new Date()
): WinterSeriesRoundWithStatus {
  const startMs = parseLocalDateMs(round.startDate, false);
  const endMs = parseLocalDateMs(round.endDate, true);
  const nowMs = now.getTime();

  if (nowMs >= startMs && nowMs <= endMs) {
    const diffDays = Math.max(0, Math.ceil((endMs - nowMs) / MS_PER_DAY));
    return {
      ...round,
      status: 'active',
      isAvailable: true,
      daysRemaining: diffDays
    };
  }

  if (nowMs > endMs) {
    return {
      ...round,
      status: 'completed',
      isAvailable: true
    };
  }

  const daysUntilStart = Math.max(1, Math.ceil((startMs - nowMs) / MS_PER_DAY));
  return {
    ...round,
    status: 'upcoming',
    isAvailable: false,
    daysUntilStart
  };
}

export function getWinterRoundsWithStatus(
  attempts: Attempt[] = [],
  now: Date = new Date()
): WinterSeriesRoundWithStatus[] {
  const attemptBoulderIds = new Set<string>();
  for (let i = 0; i < attempts.length; i++) {
    attemptBoulderIds.add(attempts[i].boulder_id);
  }

  const rounds = WINTER_SERIES_ROUNDS.map((round) => {
    const info = getWinterRoundStatus(round, now);
    let hasAttempts = false;
    if (!info.isAvailable) {
      for (let i = 1; i <= round.boulderCount; i++) {
        if (attemptBoulderIds.has(getWinterRoundBoulderId(round.roundNumber, i))) {
          hasAttempts = true;
          break;
        }
      }
    }
    return {
      ...info,
      isAvailable: info.isAvailable || hasAttempts
    };
  });

  // Ensure at least Round 1 is available if current date is before Round 1 start
  if (!rounds.some((r) => r.isAvailable) && rounds.length > 0) {
    rounds[0].isAvailable = true;
  }

  return rounds;
}

export function getActiveWinterRound(
  attempts: Attempt[] = [],
  now: Date = new Date()
): WinterSeriesRoundWithStatus {
  const rounds = getWinterRoundsWithStatus(attempts, now);
  const active = rounds.find((r) => r.status === 'active');
  if (active) return active;

  // If between rounds or after series, pick the latest completed round
  for (let i = rounds.length - 1; i >= 0; i--) {
    if (rounds[i].status === 'completed') return rounds[i];
  }

  return rounds[0];
}

export function isWinterRoundActiveForArea(areaId: string, now: Date = new Date()): boolean {
  const round = WINTER_SERIES_ROUND_BY_AREA_ID.get(areaId);
  if (!round) return true;
  return getWinterRoundStatus(round, now).status === 'active';
}

export function buildWinterSeriesAreas(): GymArea[] {
  return WINTER_SERIES_ROUNDS.map((round) => ({
    id: round.areaId,
    gym_id: round.gymId,
    name: round.areaName,
    sort_order: 20 + round.roundNumber,
    is_comp_wall: true
  }));
}

const DEFAULT_HOLD_COLOR_CYCLE = Object.keys(HOLD_COLORS);

export function buildWinterRoundBoulders(
  round: WinterSeriesRound,
  now: Date = new Date()
): Boulder[] {
  const roundInfo = getWinterRoundStatus(round, now);
  const isArchivedOnWall = roundInfo.status !== 'active';

  const items: Boulder[] = [];
  for (let num = 1; num <= round.boulderCount; num++) {
    const defaultColour =
      DEFAULT_HOLD_COLOR_CYCLE[(num - 1) % DEFAULT_HOLD_COLOR_CYCLE.length] || 'Yellow';
    items.push({
      id: getWinterRoundBoulderId(round.roundNumber, num),
      gym_id: round.gymId,
      area_id: round.areaId,
      hold_colour: defaultColour,
      grade: 'VB',
      position_order: num,
      notes: `Big Rock Winter Boulder Series • ${round.name} (${round.gymName}) #${num}`,
      image_url: null,
      date_added: round.startDate,
      is_archived: isArchivedOnWall,
      is_comp: true,
      comp_number: num
    });
  }
  return items;
}

export function buildWinterSeriesBoulders(now: Date = new Date()): Boulder[] {
  return WINTER_SERIES_ROUNDS.flatMap((round) => buildWinterRoundBoulders(round, now));
}

export function mergeWinterSeriesAreas(existingAreas: GymArea[]): GymArea[] {
  const winterAreas = buildWinterSeriesAreas();
  const result = [...existingAreas];
  const existingIndexMap = new Map<string, number>();
  for (let i = 0; i < result.length; i++) {
    existingIndexMap.set(result[i].id, i);
  }

  for (let i = 0; i < winterAreas.length; i++) {
    const wa = winterAreas[i];
    const idx = existingIndexMap.get(wa.id);
    if (idx === undefined) {
      result.push(wa);
    } else if (!result[idx].is_comp_wall) {
      result[idx] = { ...result[idx], is_comp_wall: true };
    }
  }
  return result;
}

export function mergeWinterSeriesBoulders(
  existingBoulders: Boulder[],
  now: Date = new Date(),
  localFallbackBoulders: Boulder[] = []
): Boulder[] {
  const winterBoulders = buildWinterSeriesBoulders(now);
  const existingIds = new Set<string>();
  const localMap = indexById(localFallbackBoulders);

  // Precompute active flag per Winter Series area once (4 rounds instead of O(B * R))
  const activeByAreaId = new Map<string, boolean>();
  for (let i = 0; i < WINTER_SERIES_ROUNDS.length; i++) {
    const round = WINTER_SERIES_ROUNDS[i];
    activeByAreaId.set(round.areaId, getWinterRoundStatus(round, now).status === 'active');
  }

  const result = existingBoulders.map((b) => {
    existingIds.add(b.id);
    const isRoundActive = activeByAreaId.get(b.area_id);
    if (isRoundActive !== undefined) {
      return {
        ...b,
        is_comp: true,
        comp_number: getCompNumber(b),
        is_archived: !isRoundActive
      };
    }
    return b;
  });

  for (let i = 0; i < winterBoulders.length; i++) {
    const wb = winterBoulders[i];
    if (!existingIds.has(wb.id)) {
      const localVersion = localMap.get(wb.id);
      if (localVersion) {
        result.push({
          ...localVersion,
          is_comp: true,
          comp_number: localVersion.comp_number ?? wb.comp_number,
          is_archived: wb.is_archived
        });
      } else {
        result.push(wb);
      }
    }
  }

  return result;
}

function buildRoundBoulderListFromScoped(
  round: WinterSeriesRound,
  existingForRound: readonly Boulder[],
  now: Date
): Boulder[] {
  const byNumber = new Map<number, Boulder>();
  for (let i = 0; i < existingForRound.length; i++) {
    const b = existingForRound[i];
    const num = getCompNumber(b);
    if (num >= 1 && num <= round.boulderCount && !byNumber.has(num)) {
      byNumber.set(num, b);
    }
  }

  const defaults = buildWinterRoundBoulders(round, now);
  return defaults.map((def) => byNumber.get(def.comp_number!) || def);
}

export function getRoundBoulders(
  round: WinterSeriesRound,
  boulders: Boulder[],
  now: Date = new Date()
): Boulder[] {
  const existingForRound: Boulder[] = [];
  for (let i = 0; i < boulders.length; i++) {
    if (boulders[i].area_id === round.areaId) {
      existingForRound.push(boulders[i]);
    }
  }
  return buildRoundBoulderListFromScoped(round, existingForRound, now);
}

export function computeWinterSeriesOverallStandings(
  boulders: Boulder[],
  attempts: Attempt[],
  climbers: Profile[],
  now: Date = new Date()
): WinterSeriesOverallStanding[] {
  const roundsWithStatus = getWinterRoundsWithStatus(attempts, now);

  // Single O(B) pass: bucket existing Winter Series boulders by area_id
  const bouldersByArea = new Map<string, Boulder[]>();
  for (let i = 0; i < boulders.length; i++) {
    const b = boulders[i];
    if (!WINTER_SERIES_AREA_IDS.has(b.area_id)) continue;
    const bucket = bouldersByArea.get(b.area_id);
    if (bucket) {
      bucket.push(b);
    } else {
      bouldersByArea.set(b.area_id, [b]);
    }
  }

  const roundInputs = roundsWithStatus.map((round) => ({
    roundNumber: round.roundNumber,
    boulderCount: round.boulderCount,
    isAvailable: round.isAvailable,
    boulders: buildRoundBoulderListFromScoped(round, bouldersByArea.get(round.areaId) ?? [], now)
  }));

  return computeWinterSeriesOverallStandingsFromRounds(roundInputs, attempts, climbers);
}
