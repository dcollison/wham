import fs from 'node:fs';
import path from 'node:path';
import {
  CREW_PRESSURE_MIN_SENDS,
  LAST_CHANCE_THRESHOLD_DAYS,
  computeCrewSentUnsentTargets,
  computeEloUnlockTarget,
  computeLastChanceProjects,
  isCrewSentUnsent,
  isLastChanceProject
} from '../src/lib/smartTargets';
import { computeAreaResetInfoMap } from '../src/lib/resetStatus';
import {
  PENDING_QUEUE_CHANGED_EVENT,
  bumpPendingAttemptRetry,
  clearPendingAttemptsFor,
  enqueuePendingAttempt,
  enqueuePendingDelete,
  enqueuePendingReview,
  getPendingSyncSummary,
  removeMatchingPendingAttempt,
  removeMatchingPendingDelete,
  removeMatchingPendingReview,
  type PendingQueueChangeDetail
} from '../src/lib/pendingSync';
import { readInitialAttempts, readInitialReviews } from '../src/context/gym/hydration';
import { STORAGE_KEYS } from '../src/lib/storage';
import {
  INITIAL_AREAS,
  INITIAL_ATTEMPTS,
  INITIAL_BOULDERS,
  INITIAL_GYMS,
  INITIAL_PROFILES
} from '../src/lib/seedData';
import type { Attempt, Boulder, Gym, GymArea } from '../src/types';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

const NOW = new Date('2026-10-15T12:00:00.000Z');
const NOW_MS = NOW.getTime();

function daysAgoDate(days: number): string {
  const d = new Date(NOW_MS - days * 24 * 60 * 60 * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysAgoIso(days: number): string {
  return new Date(NOW_MS - days * 24 * 60 * 60 * 1000).toISOString();
}

const TEST_GYMS: Gym[] = [
  { id: 'gym-hub', name: 'The Hub', location: 'London' },
  { id: 'gym-bond', name: 'Bond', location: 'London' }
];

const TEST_AREAS: GymArea[] = [
  { id: 'area-prow', gym_id: 'gym-hub', name: 'Gecko Prow', sort_order: 1 },
  { id: 'area-slab', gym_id: 'gym-hub', name: 'Slab Wall', sort_order: 2 },
  { id: 'area-topout', gym_id: 'gym-hub', name: 'Top-Out', sort_order: 3 },
  { id: 'area-comp', gym_id: 'gym-hub', name: 'Comp Wall', sort_order: 4, is_comp_wall: true },
  { id: 'area-bond', gym_id: 'gym-bond', name: 'Main Cave', sort_order: 1 }
];

function makeBoulder(overrides: Partial<Boulder> & { id: string }): Boulder {
  return {
    gym_id: 'gym-hub',
    area_id: 'area-prow',
    hold_colour: 'Red',
    grade: 'V5',
    position_order: 1,
    is_archived: false,
    date_added: daysAgoDate(10),
    ...overrides
  };
}

function makeAttempt(
  id: string,
  boulder_id: string,
  user_id: string,
  status: Attempt['status'],
  attempt_count: number,
  daysAgo = 5
): Attempt {
  return {
    id,
    boulder_id,
    user_id,
    status,
    attempt_count,
    logged_at: daysAgoIso(daysAgo)
  };
}

// ============================================================================
// 1. UNLOCK NEXT ELO TIER
// ============================================================================
console.log('--- 1. Testing Elo Unlock Smart Targets ---');

{
  // Build a depth-gated V4 climber (raw >= 1550, only 2 V5+ sends -> needs 1 more V5+ to unlock Solid V5 Climber)
  const sentBoulders: Boulder[] = [
    makeBoulder({ id: 'sent-v6', area_id: 'area-prow', grade: 'V6', position_order: 1 }),
    makeBoulder({ id: 'sent-v5', area_id: 'area-prow', grade: 'V5', position_order: 2 }),
    makeBoulder({ id: 'sent-v4-1', area_id: 'area-prow', grade: 'V4', position_order: 3 }),
    makeBoulder({ id: 'sent-v4-2', area_id: 'area-prow', grade: 'V4', position_order: 4 }),
    makeBoulder({ id: 'sent-v4-3', area_id: 'area-prow', grade: 'V4', position_order: 5 }),
    makeBoulder({ id: 'sent-v4-4', area_id: 'area-prow', grade: 'V4', position_order: 6 })
  ];

  // Unsent candidate climbs on the wall
  const wallBoulders: Boulder[] = [
    ...sentBoulders,
    // Active V5 on Gecko Prow (displayOrder #7) — crew sent by 2 mates
    makeBoulder({ id: 'target-prow', area_id: 'area-prow', grade: 'V5', position_order: 7, hold_colour: 'Blue' }),
    // Active V5 on Slab Wall (displayOrder #1) — user is actively projecting it!
    makeBoulder({ id: 'target-slab', area_id: 'area-slab', grade: 'V5', position_order: 1, hold_colour: 'Black' }),
    // Active V5 on Top-Out (displayOrder #1) — untouched
    makeBoulder({ id: 'target-topout', area_id: 'area-topout', grade: 'V5', position_order: 1, hold_colour: 'Green' }),
    // Excluded: archived V5
    makeBoulder({ id: 'excl-arch', area_id: 'area-slab', grade: 'V5', position_order: 2, is_archived: true }),
    // Excluded: comp boulder V5
    makeBoulder({ id: 'excl-comp', area_id: 'area-prow', grade: 'V5', position_order: 8, is_comp: true }),
    // Excluded: comp wall area V5
    makeBoulder({ id: 'excl-comp-area', area_id: 'area-comp', grade: 'V5', position_order: 1 }),
    // Excluded: V4 (below V5 target)
    makeBoulder({ id: 'excl-v4', area_id: 'area-topout', grade: 'V4', position_order: 2 }),
    // Excluded when exact V5s exist: Hub V6 project & V7/V8 (unfeasible stretch)
    makeBoulder({ id: 'hub-v6-proj', area_id: 'area-prow', grade: 'V6', position_order: 9 }),
    makeBoulder({ id: 'hub-v7', area_id: 'area-prow', grade: 'V7', position_order: 10 }),
    makeBoulder({ id: 'hub-v8', area_id: 'area-prow', grade: 'V8', position_order: 11 }),
    // Other gym V6 (+1 fallback if all V5s are sent)
    makeBoulder({ id: 'bond-v6', gym_id: 'gym-bond', area_id: 'area-bond', grade: 'V6', position_order: 1 }),
    // Other gym V7 (+2 grade — never feasible for V5 unlock)
    makeBoulder({ id: 'bond-v7', gym_id: 'gym-bond', area_id: 'area-bond', grade: 'V7', position_order: 2 })
  ];

  const attempts: Attempt[] = [
    makeAttempt('a1', 'sent-v6', 'u1', 'flashed', 1, 2),
    makeAttempt('a2', 'sent-v5', 'u1', 'flashed', 1, 3),
    makeAttempt('a3', 'sent-v4-1', 'u1', 'flashed', 1, 4),
    makeAttempt('a4', 'sent-v4-2', 'u1', 'flashed', 1, 5),
    makeAttempt('a5', 'sent-v4-3', 'u1', 'flashed', 1, 6),
    makeAttempt('a6', 'sent-v4-4', 'u1', 'flashed', 1, 7),
    // u1 is projecting target-slab (V5) and also tried hub-v6-proj (V6)
    makeAttempt('a7', 'target-slab', 'u1', 'attempted', 3, 2),
    makeAttempt('a10', 'hub-v6-proj', 'u1', 'attempted', 2, 1),
    // 2 crewmates sent target-prow
    makeAttempt('a8', 'target-prow', 'u2', 'sent', 2, 2),
    makeAttempt('a9', 'target-prow', 'u3', 'flashed', 1, 2)
  ];

  const unlock = computeEloUnlockTarget({
    userId: 'u1',
    attempts,
    boulders: wallBoulders,
    areas: TEST_AREAS,
    gyms: TEST_GYMS,
    currentGymId: 'gym-hub',
    now: NOW
  });

  assert(unlock !== null, 'Expected EloUnlockTarget for depth-gated V4 climber');
  assert(unlock!.isDepthGated === true, 'Expected isDepthGated === true');
  assert(unlock!.depthNeeded === 1, `Expected depthNeeded === 1, got ${unlock!.depthNeeded}`);
  assert(
    unlock!.headline === '1 more V5+ unlocks Solid V5 Climber',
    `Unexpected headline: "${unlock!.headline}"`
  );
  assert(
    unlock!.wallSummary === '3 unsent V5s at The Hub',
    `Unexpected wallSummary: "${unlock!.wallSummary}"`
  );
  assert(unlock!.targetMinGrade === 'V5' && unlock!.targetMaxGrade === 'V5', 'Expected feasible grade cap V5..V5 when unsent V5s exist');
  assert(unlock!.suggestedClimbs.length === 3, `Expected 3 Hub V5s (no V6/V7/V8), got ${unlock!.suggestedClimbs.length}`);
  assert(
    unlock!.suggestedClimbs.every((c) => c.boulder.grade === 'V5'),
    'Must not suggest V6/V7/V8 when unsent V5s exist'
  );
  assert(unlock!.totalMatchingAllGyms === 3, `Expected 3 exact V5 matches across all gyms, got ${unlock!.totalMatchingAllGyms}`);

  // Active project should be prioritized first, then crew-sent V5, then untouched V5
  assert(
    unlock!.suggestedClimbs[0].boulder.id === 'target-slab',
    `Expected active project target-slab first, got ${unlock!.suggestedClimbs[0].boulder.id}`
  );
  assert(
    unlock!.suggestedClimbs[1].boulder.id === 'target-prow',
    `Expected crew-sent target-prow second, got ${unlock!.suggestedClimbs[1].boulder.id}`
  );
  assert(
    unlock!.suggestedClimbs[2].boulder.id === 'target-topout',
    `Expected untouched target-topout third, got ${unlock!.suggestedClimbs[2].boulder.id}`
  );
  assert(
    unlock!.suggestedClimbs[1].displayOrder === 7,
    `Expected clockwise displayOrder 7 for target-prow, got ${unlock!.suggestedClimbs[1].displayOrder}`
  );

  // Fallback when ZERO unsent V5s exist anywhere: falls back to at most +1 grade (V6), NEVER V7/V8
  const fallbackUnlock = computeEloUnlockTarget({
    userId: 'u1',
    attempts,
    boulders: wallBoulders.filter((b) => !b.id.startsWith('target-') && b.id !== 'hub-v6-proj'),
    areas: TEST_AREAS,
    gyms: TEST_GYMS,
    currentGymId: 'gym-hub',
    now: NOW
  });
  assert(fallbackUnlock !== null, 'Expected cross-gym +1 grade fallback unlock target');
  assert(fallbackUnlock!.matchingGymId === 'gym-bond', 'Expected fallback to gym-bond');
  assert(
    fallbackUnlock!.targetMaxGrade === 'V6' && fallbackUnlock!.suggestedClimbs.length === 1,
    `Expected only 1 V6 (+1 fallback, excluding V7/V8), got ${fallbackUnlock!.suggestedClimbs.length}`
  );
  assert(
    fallbackUnlock!.wallSummary === '1 unsent V6 at Bond',
    `Unexpected fallback wallSummary: "${fallbackUnlock!.wallSummary}"`
  );

  // No unsent climbs anywhere
  const emptyWallUnlock = computeEloUnlockTarget({
    userId: 'u1',
    attempts,
    boulders: sentBoulders,
    areas: TEST_AREAS,
    gyms: TEST_GYMS,
    currentGymId: 'gym-hub',
    now: NOW
  });
  assert(emptyWallUnlock !== null, 'Expected unlock coaching even when wall has 0 matching climbs');
  assert(emptyWallUnlock!.suggestedClimbs.length === 0, 'Expected 0 suggested climbs');
  assert(
    emptyWallUnlock!.wallSummary === 'No unsent V5+ currently set',
    `Unexpected empty wall summary: "${emptyWallUnlock!.wallSummary}"`
  );

  // 0-send climber (Base Builder -> Solid V0 Climber)
  const freshClimberUnlock = computeEloUnlockTarget({
    userId: 'new-user',
    attempts: [],
    boulders: [makeBoulder({ id: 'v0-1', grade: 'V0', position_order: 1 })],
    areas: TEST_AREAS,
    gyms: TEST_GYMS,
    currentGymId: 'gym-hub',
    now: NOW
  });
  assert(freshClimberUnlock !== null, 'Expected target for 0-send climber');
  assert(freshClimberUnlock!.nextLevel.id === 'v0', 'Expected next level v0');
  assert(freshClimberUnlock!.isDepthGated === false, '0-send climber must NOT be marked isDepthGated');
  assert(
    !freshClimberUnlock!.headline.includes('1 more'),
    `0-send climber headline must not say "1 more": "${freshClimberUnlock!.headline}"`
  );
  assert(freshClimberUnlock!.suggestedClimbs.length === 1, 'Expected 1 V0 climb suggested');

  // Apex max tier -> null
  const apexBoulders = Array.from({ length: 6 }, (_, i) =>
    makeBoulder({ id: `apex-${i}`, grade: 'V10+', position_order: i + 1 })
  );
  const apexAttempts = apexBoulders.map((b, i) => makeAttempt(`aa-${i}`, b.id, 'goat', 'flashed', 1, 2));
  const apexUnlock = computeEloUnlockTarget({
    userId: 'goat',
    attempts: apexAttempts,
    boulders: apexBoulders,
    areas: TEST_AREAS,
    gyms: TEST_GYMS,
    currentGymId: 'gym-hub',
    now: NOW
  });
  assert(apexUnlock === null, 'Apex World Class climber should have null next Elo unlock');

  // Seed data sanity check across all crew profiles
  for (const climber of INITIAL_PROFILES) {
    const res = computeEloUnlockTarget({
      userId: climber.id,
      attempts: INITIAL_ATTEMPTS,
      boulders: INITIAL_BOULDERS,
      areas: INITIAL_AREAS,
      gyms: INITIAL_GYMS,
      currentGymId: INITIAL_GYMS[0].id
    });
    assert(res !== null, `Seed climber ${climber.display_name} should have a next Elo target`);
    assert(res!.headline.length > 0 && res!.wallSummary.length > 0, 'Seed target copy must be non-empty');
  }

  console.log('✓ Elo unlock targets (depth-gated, ordering, exclusions, fallback, Apex, seed data) verified');
}

// ============================================================================
// 2. CREW-SENT, YOU HAVEN'T
// ============================================================================
console.log('--- 2. Testing Crew-Sent, You Haven\'t ---');

{
  assert(CREW_PRESSURE_MIN_SENDS === 2, 'Default crew pressure threshold must be 2');

  const b1 = makeBoulder({ id: 'cs-1', position_order: 1 });
  const b2 = makeBoulder({ id: 'cs-2', position_order: 2 });
  const b3 = makeBoulder({ id: 'cs-3', position_order: 3 });
  const b4 = makeBoulder({ id: 'cs-4', position_order: 4, is_archived: true });
  const b5 = makeBoulder({ id: 'cs-5', position_order: 5, is_comp: true });

  // 0 sends -> false
  assert(!isCrewSentUnsent(b1, 'u1', []), '0 sends must be false');
  // 1 crewmate -> false
  assert(
    !isCrewSentUnsent(b1, 'u1', [makeAttempt('1', 'cs-1', 'u2', 'sent', 2)]),
    '1 crewmate send must be false'
  );
  // Duplicate attempts by the SAME crewmate -> false (must be 2 distinct crewmates)
  assert(
    !isCrewSentUnsent(b1, 'u1', [
      makeAttempt('1', 'cs-1', 'u2', 'sent', 2),
      makeAttempt('2', 'cs-1', 'u2', 'flashed', 1)
    ]),
    'Duplicate attempts by same crewmate must NOT count as 2 crewmates'
  );
  // 2 distinct crewmates, u1 untried -> true
  assert(
    isCrewSentUnsent(b1, 'u1', [
      makeAttempt('1', 'cs-1', 'u2', 'sent', 2),
      makeAttempt('2', 'cs-1', 'u3', 'flashed', 1)
    ]),
    '2 distinct crewmates + u1 untried must be true'
  );
  // 2 distinct crewmates, u1 projecting ('attempted') -> true
  assert(
    isCrewSentUnsent(b1, 'u1', [
      makeAttempt('1', 'cs-1', 'u2', 'sent', 2),
      makeAttempt('2', 'cs-1', 'u3', 'flashed', 1),
      makeAttempt('3', 'cs-1', 'u1', 'attempted', 4)
    ]),
    '2 crewmates + u1 projecting must still be true'
  );
  // 2 distinct crewmates, u1 already flashed -> false
  assert(
    !isCrewSentUnsent(b1, 'u1', [
      makeAttempt('1', 'cs-1', 'u2', 'sent', 2),
      makeAttempt('2', 'cs-1', 'u3', 'flashed', 1),
      makeAttempt('3', 'cs-1', 'u1', 'flashed', 1)
    ]),
    'Must be false when target user already flashed'
  );
  // Archived boulder -> false
  assert(
    !isCrewSentUnsent(b4, 'u1', [
      makeAttempt('1', 'cs-4', 'u2', 'sent', 2),
      makeAttempt('2', 'cs-4', 'u3', 'flashed', 1)
    ]),
    'Archived boulder must never trigger Crew-Sent'
  );
  // Active comp boulder with 2 crewmates -> true
  assert(
    isCrewSentUnsent(b5, 'u1', [
      makeAttempt('1', 'cs-5', 'u2', 'sent', 2),
      makeAttempt('2', 'cs-5', 'u3', 'flashed', 1)
    ]),
    'Active comp boulder with 2 crewmates should match Crew-Sent'
  );

  // Batch helper sorting: 3 crew sends before 2 crew sends
  const batchAttempts: Attempt[] = [
    makeAttempt('b1a', 'cs-1', 'u2', 'sent', 2),
    makeAttempt('b1b', 'cs-1', 'u3', 'flashed', 1),
    makeAttempt('b2a', 'cs-2', 'u2', 'sent', 2),
    makeAttempt('b2b', 'cs-2', 'u3', 'sent', 3),
    makeAttempt('b2c', 'cs-2', 'u4', 'flashed', 1),
    makeAttempt('b3a', 'cs-3', 'u2', 'sent', 2),
    makeAttempt('b3b', 'cs-3', 'u3', 'sent', 2),
    makeAttempt('b3u', 'cs-3', 'u1', 'sent', 3)
  ];

  const crewTargets = computeCrewSentUnsentTargets({
    userId: 'u1',
    boulders: [b1, b2, b3, b4],
    areas: TEST_AREAS,
    gyms: TEST_GYMS,
    attempts: batchAttempts,
    currentGymId: 'gym-hub',
    nowMs: NOW_MS
  });
  assert(crewTargets.length === 2, `Expected 2 crew-sent targets, got ${crewTargets.length}`);
  assert(crewTargets[0].boulder.id === 'cs-2' && crewTargets[0].crewSendCount === 3, 'Expected 3-send climb sorted first');
  assert(crewTargets[1].boulder.id === 'cs-1' && crewTargets[1].crewSendCount === 2, 'Expected 2-send climb sorted second');

  console.log('✓ Crew-Sent, You Haven\'t boundaries, deduplication & sorting verified');
}

// ============================================================================
// 3. LAST CHANCE BEFORE RESET (8+ WEEKS = 56+ DAYS)
// ============================================================================
console.log('--- 3. Testing Last Chance Before Reset (8w+ walls) ---');

{
  assert(LAST_CHANCE_THRESHOLD_DAYS === 56, 'Last chance threshold must be 56 days (8 weeks)');

  const boulders: Boulder[] = [
    // Area prow: oldest climb is 55 days old (below 8w!)
    makeBoulder({ id: 'lc-55d', area_id: 'area-prow', date_added: daysAgoDate(55), position_order: 1 }),
    // Area slab: oldest climb is EXACTLY 56 days old (8w boundary!)
    makeBoulder({ id: 'lc-56d', area_id: 'area-slab', date_added: daysAgoDate(56), position_order: 1 }),
    // Newer climb on same 56d wall (inherits sector age 56d because wall resets as a whole)
    makeBoulder({ id: 'lc-56d-newer', area_id: 'area-slab', date_added: daysAgoDate(5), position_order: 2 }),
    // Area topout: 68 days old (9w+)
    makeBoulder({ id: 'lc-68d', area_id: 'area-topout', date_added: daysAgoDate(68), position_order: 1 }),
    // Archived on 68d wall
    makeBoulder({ id: 'lc-arch', area_id: 'area-topout', date_added: daysAgoDate(68), position_order: 2, is_archived: true }),
    // Sent on 68d wall (not a project)
    makeBoulder({ id: 'lc-sent', area_id: 'area-topout', date_added: daysAgoDate(68), position_order: 3 })
  ];

  const resetMap = computeAreaResetInfoMap(boulders, NOW_MS);
  const attempts: Attempt[] = [
    makeAttempt('la1', 'lc-55d', 'u1', 'attempted', 3, 2),
    makeAttempt('la2', 'lc-56d', 'u1', 'attempted', 2, 2),
    makeAttempt('la3', 'lc-56d-newer', 'u1', 'attempted', 5, 1),
    makeAttempt('la4', 'lc-68d', 'u1', 'attempted', 4, 3),
    makeAttempt('la5', 'lc-arch', 'u1', 'attempted', 4, 3),
    makeAttempt('la6', 'lc-sent', 'u1', 'sent', 3, 3)
  ];

  assert(!isLastChanceProject(boulders[0], attempts[0], resetMap, NOW_MS), '55-day wall must NOT be last chance');
  assert(isLastChanceProject(boulders[1], attempts[1], resetMap, NOW_MS), '56-day wall project MUST be last chance');
  assert(isLastChanceProject(boulders[2], attempts[2], resetMap, NOW_MS), 'Project on 56-day wall sector MUST inherit sector age');
  assert(isLastChanceProject(boulders[3], attempts[3], resetMap, NOW_MS), '68-day wall project MUST be last chance');
  assert(!isLastChanceProject(boulders[4], attempts[4], resetMap, NOW_MS), 'Archived project must NOT be last chance');
  assert(!isLastChanceProject(boulders[5], attempts[5], resetMap, NOW_MS), 'Sent climb must NOT be last chance');
  assert(!isLastChanceProject(boulders[3], undefined, resetMap, NOW_MS), 'Untried climb must NOT be last chance');

  const lastChanceList = computeLastChanceProjects({
    userId: 'u1',
    boulders,
    areas: TEST_AREAS,
    gyms: TEST_GYMS,
    attempts,
    areaResetInfoMap: resetMap,
    currentGymId: 'gym-hub',
    nowMs: NOW_MS
  });

  assert(lastChanceList.length === 3, `Expected 3 last-chance projects, got ${lastChanceList.length}`);
  // Oldest wall (68d) first, then 56d wall sorted by attempts descending (5 tries before 2 tries)
  assert(lastChanceList[0].boulder.id === 'lc-68d' && lastChanceList[0].wallWeeksOld === 9, 'Oldest 68d wall must come first');
  assert(lastChanceList[1].boulder.id === 'lc-56d-newer', 'Higher-attempt project on 56d wall should come second');
  assert(lastChanceList[2].boulder.id === 'lc-56d', 'Lower-attempt project on 56d wall should come third');

  console.log('✓ Last Chance Before Reset (55d/56d boundary, sector age, status filter, sort) verified');
}

// ============================================================================
// 4. OFFLINE PENDING SYNC QUEUE & CONCURRENCY SAFETY
// ============================================================================
console.log('--- 4. Testing Offline Pending Queue & Concurrent Flush Safety ---');

{
  // Install in-memory Storage shim on globalThis.localStorage
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    }
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true
  });

  assert(getPendingSyncSummary().totalCount === 0, 'Empty storage must report 0 pending');

  const t1 = '2026-10-15T12:00:00.000Z';
  const t2 = '2026-10-15T12:00:05.000Z';
  const t3 = '2026-10-15T12:00:10.000Z';

  enqueuePendingAttempt({
    id: 'p1',
    boulder_id: 'b-1',
    user_id: 'u1',
    status: 'attempted',
    attempt_count: 1,
    logged_at: t1,
    timestamp: 1000,
    retry_count: 0
  });
  enqueuePendingAttempt({
    id: 'p2',
    boulder_id: 'b-2',
    user_id: 'u1',
    status: 'flashed',
    attempt_count: 1,
    logged_at: t2,
    timestamp: 2000,
    retry_count: 0
  });
  enqueuePendingReview({
    boulder_id: 'b-1',
    user_id: 'u1',
    rating: 'good',
    grade_opinion: 'fair',
    comment: null,
    updated_at: t1,
    timestamp: 1500,
    retry_count: 0
  });
  enqueuePendingDelete({
    type: 'attempt',
    boulder_id: 'b-9',
    user_id: 'u1',
    timestamp: 3000
  });

  let summary = getPendingSyncSummary();
  assert(summary.attemptsCount === 2, `Expected 2 attempts, got ${summary.attemptsCount}`);
  assert(summary.reviewsCount === 1, `Expected 1 review, got ${summary.reviewsCount}`);
  assert(summary.deletesCount === 1, `Expected 1 delete, got ${summary.deletesCount}`);
  assert(summary.totalCount === 4, `Expected 4 total, got ${summary.totalCount}`);
  assert(summary.hasRetryFailures === false, 'Expected hasRetryFailures === false initially');

  // Simulate user updating b-1 to 'sent' at t3 WHILE older t1 flush is in flight!
  enqueuePendingAttempt({
    id: 'p1',
    boulder_id: 'b-1',
    user_id: 'u1',
    status: 'sent',
    attempt_count: 2,
    logged_at: t3,
    timestamp: 4000,
    retry_count: 0
  });
  assert(getPendingSyncSummary().attemptsCount === 2, 'Deduplication must keep attemptsCount === 2');

  // Stale t1 completion MUST NOT remove the newer t3 attempt!
  const removedStale = removeMatchingPendingAttempt('b-1', 'u1', t1);
  assert(removedStale === false, 'Stale t1 removal must return false and preserve t3');
  assert(getPendingSyncSummary().attemptsCount === 2, 'Both b-1(t3) and b-2(t2) must still be queued');

  // Retry failure bump sets hasRetryFailures
  bumpPendingAttemptRetry('b-2', 'u1', t2);
  assert(getPendingSyncSummary().hasRetryFailures === true, 'Retry bump must set hasRetryFailures === true');

  // Exact matches remove cleanly
  assert(removeMatchingPendingAttempt('b-1', 'u1', t3) === true, 'Exact t3 removal must succeed');
  assert(removeMatchingPendingAttempt('b-2', 'u1', t2) === true, 'Exact t2 removal must succeed');
  assert(removeMatchingPendingReview('b-1', 'u1', t1) === true, 'Exact review removal must succeed');
  assert(removeMatchingPendingDelete('attempt', 'b-9', 'u1', 3000) === true, 'Exact delete removal must succeed');

  summary = getPendingSyncSummary();
  assert(summary.totalCount === 0 && !summary.hasRetryFailures, 'Queue must be completely empty after drain');

  // Clear helper check + syncedDelta event semantics (distinguish real sync from local clear)
  const observedDeltas: number[] = [];
  const fakeWindow = {
    dispatchEvent(evt: Event) {
      if (evt.type === PENDING_QUEUE_CHANGED_EVENT) {
        const detail = (evt as CustomEvent<PendingQueueChangeDetail>).detail;
        observedDeltas.push(detail?.syncedDelta ?? 0);
      }
      return true;
    }
  };
  Object.defineProperty(globalThis, 'window', {
    value: fakeWindow,
    configurable: true,
    writable: true
  });

  enqueuePendingAttempt({
    id: 'p3',
    boulder_id: 'b-3',
    user_id: 'u1',
    status: 'sent',
    attempt_count: 1,
    logged_at: t3,
    timestamp: 5000,
    retry_count: 0
  });
  clearPendingAttemptsFor('b-3', 'u1');
  assert(getPendingSyncSummary().totalCount === 0, 'clearPendingAttemptsFor must clear matching attempt');
  assert(
    observedDeltas.length === 2 && observedDeltas[0] === 0 && observedDeltas[1] === 0,
    `enqueue and clearPendingAttemptsFor must emit syncedDelta=0, got ${JSON.stringify(observedDeltas)}`
  );

  // Simulate 3-item offline batch draining one by one: total syncedDelta must sum to 3
  observedDeltas.length = 0;
  for (let i = 1; i <= 3; i++) {
    enqueuePendingAttempt({
      id: `batch-${i}`,
      boulder_id: `b-batch-${i}`,
      user_id: 'u1',
      status: 'flashed',
      attempt_count: 1,
      logged_at: `2026-10-15T12:0${i}:00.000Z`,
      timestamp: 6000 + i,
      retry_count: 0
    });
  }
  observedDeltas.length = 0;
  for (let i = 1; i <= 3; i++) {
    assert(
      removeMatchingPendingAttempt(`b-batch-${i}`, 'u1', `2026-10-15T12:0${i}:00.000Z`) === true,
      `Batch item ${i} must remove cleanly`
    );
  }
  const totalSyncedDelta = observedDeltas.reduce((acc, n) => acc + n, 0);
  assert(totalSyncedDelta === 3, `Expected batch syncedDelta sum === 3, got ${totalSyncedDelta}`);

  // Cold offline reload overlay: queued attempt & review MUST appear in readInitialAttempts/Reviews
  // even when debounced ATTEMPTS/REVIEWS cache doesn't contain them yet
  mockStorage.clear();
  mockStorage.setItem(STORAGE_KEYS.ATTEMPTS, JSON.stringify([]));
  mockStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify([]));
  enqueuePendingAttempt({
    id: 'offline-cold-1',
    boulder_id: 'b-cold',
    user_id: 'u1',
    status: 'flashed',
    attempt_count: 1,
    logged_at: t3,
    timestamp: 7000,
    retry_count: 0
  });
  enqueuePendingReview({
    boulder_id: 'b-cold',
    user_id: 'u1',
    rating: 'good',
    grade_opinion: 'fair',
    comment: 'Solid line',
    updated_at: t3,
    timestamp: 7001,
    retry_count: 0
  });
  const hydratedAttempts = readInitialAttempts();
  assert(
    hydratedAttempts.length === 1 && hydratedAttempts[0].boulder_id === 'b-cold',
    'readInitialAttempts must overlay queued PENDING_ATTEMPTS on cold offline reload'
  );
  const hydratedReviews = readInitialReviews();
  assert(
    hydratedReviews.length === 1 && hydratedReviews[0].boulder_id === 'b-cold',
    'readInitialReviews must overlay queued PENDING_REVIEWS on cold offline reload'
  );
  // Pending delete must suppress stale cached attempt on cold offline reload
  mockStorage.setItem(
    STORAGE_KEYS.ATTEMPTS,
    JSON.stringify([makeAttempt('cached-1', 'b-del', 'u1', 'sent', 2)])
  );
  enqueuePendingDelete({ type: 'attempt', boulder_id: 'b-del', user_id: 'u1', timestamp: 7002 });
  const hydratedAfterDelete = readInitialAttempts();
  assert(
    !hydratedAfterDelete.some((a) => a.boulder_id === 'b-del'),
    'readInitialAttempts must honor PENDING_DELETES on cold offline reload'
  );
  delete (globalThis as { window?: unknown }).window;

  console.log('✓ Offline pending queue counts, deduplication, retry tracking, batch syncedDelta & cold offline reload verified');
}

// ============================================================================
// 5. PWA MANIFEST & PNG ICON INTEGRITY
// ============================================================================
console.log('--- 5. Testing PWA Manifest & PNG Icon Integrity ---');

{
  const publicDir = path.resolve(process.cwd(), 'public');
  const manifestPath = path.join(publicDir, 'manifest.webmanifest');
  const swPath = path.join(publicDir, 'sw.js');

  assert(fs.existsSync(manifestPath), 'public/manifest.webmanifest must exist');
  assert(fs.existsSync(swPath), 'public/sw.js must exist');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    name?: string;
    short_name?: string;
    start_url?: string;
    display?: string;
    icons?: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
  };

  assert(manifest.short_name === 'Wham', 'Manifest short_name must be Wham');
  assert(manifest.display === 'standalone', 'Manifest display must be standalone');
  assert(manifest.start_url === './', 'Manifest start_url must be relative ./ for GitHub Pages');
  assert(Array.isArray(manifest.icons) && manifest.icons.length >= 3, 'Manifest must define PNG icons');

  const has192Png = manifest.icons!.some((i) => i.sizes === '192x192' && i.type === 'image/png');
  const has512Png = manifest.icons!.some((i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'any');
  const hasMaskablePng = manifest.icons!.some((i) => i.type === 'image/png' && i.purpose === 'maskable');
  assert(has192Png, 'Manifest must include 192x192 PNG icon');
  assert(has512Png, 'Manifest must include 512x512 any PNG icon');
  assert(hasMaskablePng, 'Manifest must include maskable PNG icon');

  const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const EXPECTED_DIMS: Record<string, [number, number]> = {
    'apple-touch-icon.png': [180, 180],
    'icon-192.png': [192, 192],
    'icon-512.png': [512, 512],
    'icon-maskable-512.png': [512, 512]
  };
  for (const [file, [expW, expH]] of Object.entries(EXPECTED_DIMS)) {
    const filePath = path.join(publicDir, file);
    assert(fs.existsSync(filePath), `Missing PWA icon: public/${file}`);
    const buf = fs.readFileSync(filePath);
    assert(buf.subarray(0, 8).equals(PNG_MAGIC), `Invalid PNG signature in public/${file}`);
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    assert(w === expW && h === expH, `Expected public/${file} to be ${expW}x${expH}, got ${w}x${h}`);
  }

  // Verify Service Worker lifecycle & offline-shell invariants
  const swSource = fs.readFileSync(swPath, 'utf8');
  assert(
    !swSource.includes('.then(() => self.skipWaiting())'),
    'SW install must not unconditionally skipWaiting() (avoids deleting active tab chunks mid-session)'
  );
  assert(
    swSource.includes('event.waitUntil(networkFetch)'),
    'SW font stale-while-revalidate must register background fetch with event.waitUntil'
  );

  console.log('✓ PWA manifest schema, relative scope, Service Worker invariants & PNG icon dimensions verified');
}

console.log('✓ All Smart Targets, Offline Sync & PWA tests PASSED cleanly!');
