import {
  ELO_DEMARCATIONS,
  getLevelDemarcation,
  getNextLevelDemarcation,
  getDemarcationProgress,
  getClimberTitleFromElo,
  computeCrewRatings,
  computeClimberRating,
  getRequiredPyramidDepth,
  hasPyramidDepthForDemarcation,
  getAttemptBonus
} from '../src/lib/ratingEngine';
import {
  computeClimberStats,
  computeGroupStats,
  computeAccolades,
  ClimberStatsEntry
} from '../src/lib/statsEngine';
import {
  calcBoulderReviewSummary,
  computeReviewAnalytics,
  normalizeRating,
  normalizeGradeOpinion
} from '../src/lib/reviews';
import {
  RESET_THRESHOLD_DAYS,
  getBoulderAgeInfo,
  getAreaResetInfo,
  computeAreaResetInfoMap
} from '../src/lib/resetStatus';
import {
  getGradeIndex,
  normalizeGrade,
  compareGrades,
  getHarderGrade,
  isSendStatus,
  isEffectiveFlash,
  formatMonthKey,
  parseMonthKey
} from '../src/lib/domainUtils';
import { INITIAL_PROFILES, INITIAL_ATTEMPTS, INITIAL_BOULDERS } from '../src/lib/seedData';
import { Boulder, Attempt, BoulderReview, getClimberColor } from '../src/types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

console.log('--- 1. Testing ELO Demarcations Integrity ---');
assert(ELO_DEMARCATIONS.length === 13, `Expected 13 demarcations, got ${ELO_DEMARCATIONS.length}`);

// Test contiguous coverage with no gaps
for (let i = 0; i < ELO_DEMARCATIONS.length - 1; i++) {
  const current = ELO_DEMARCATIONS[i];
  const next = ELO_DEMARCATIONS[i + 1];
  assert(
    current.maxElo === next.minElo,
    `Gap or overlap between ${current.id} (${current.minElo}-${current.maxElo}) and ${next.id} (${next.minElo}-${next.maxElo})`
  );
}
assert(ELO_DEMARCATIONS[0].minElo === 0, 'First tier must start at 0');
assert(ELO_DEMARCATIONS[ELO_DEMARCATIONS.length - 1].maxElo === Infinity, 'Last tier must end at Infinity');

console.log('✓ Continuous range coverage verified: 0 to Infinity');

console.log('--- 2. Testing Exact Task Requirement (1450 - 1550 = Solid V4 Climber) ---');
const v4Demarcation = ELO_DEMARCATIONS.find((d) => d.id === 'v4');
assert(!!v4Demarcation, 'v4 demarcation must exist');
assert(v4Demarcation!.minElo === 1450, `V4 minElo must be 1450, got ${v4Demarcation!.minElo}`);
assert(v4Demarcation!.maxElo === 1550, `V4 maxElo must be 1550, got ${v4Demarcation!.maxElo}`);
assert(v4Demarcation!.title === 'Solid V4 Climber', `V4 title must be "Solid V4 Climber", got ${v4Demarcation!.title}`);
assert(v4Demarcation!.gradeEquivalent === 'V4', `V4 gradeEquivalent must be V4, got ${v4Demarcation!.gradeEquivalent}`);

// Test 1450 boundary
const at1450 = getLevelDemarcation(1450);
assert(at1450.id === 'v4', `1450 should be V4, got ${at1450.id}`);
assert(at1450.title === 'Solid V4 Climber', `1450 should be Solid V4 Climber, got ${at1450.title}`);

// Test 1500 middle
const at1500 = getLevelDemarcation(1500);
assert(at1500.id === 'v4', `1500 should be V4, got ${at1500.id}`);
const titleAt1500 = getClimberTitleFromElo(1500);
assert(titleAt1500.title === 'Solid V4 Climber', `1500 title should be Solid V4 Climber`);
assert(titleAt1500.gradeEquivalent === 'V4', `1500 gradeEquivalent should be V4`);

// Test 1520 (70% progress)
const at1520Progress = getDemarcationProgress(1520);
assert(at1520Progress.currentLevel.id === 'v4', `1520 should be V4`);
assert(at1520Progress.nextLevel?.id === 'v5', `Next level should be V5`);
assert(at1520Progress.pointsToNextLevel === 30, `1520 should be 30 pts from 1550, got ${at1520Progress.pointsToNextLevel}`);
assert(at1520Progress.levelProgress === 70, `1520 should be 70% progress, got ${at1520Progress.levelProgress}%`);

const titleAt1520 = getClimberTitleFromElo(1520);
assert(titleAt1520.gradeEquivalent === 'V4+', `1520 (70% progress) should be V4+`);

// Test 1549 (1 pt before V5)
const at1549Progress = getDemarcationProgress(1549);
assert(at1549Progress.currentLevel.id === 'v4', `1549 should be V4`);
assert(at1549Progress.pointsToNextLevel === 1, `1549 should be 1 pt from 1550`);
assert(at1549Progress.levelProgress === 99, `1549 should be 99%`);

// Test 1550 (V5 boundary)
const at1550 = getLevelDemarcation(1550);
assert(at1550.id === 'v5', `1550 should be V5, got ${at1550.id}`);
assert(at1550.title === 'Solid V5 Climber', `1550 should be Solid V5 Climber, got ${at1550.title}`);
const at1550Progress = getDemarcationProgress(1550);
assert(at1550Progress.nextLevel?.id === 'v6', `1550 next should be V6`);
assert(at1550Progress.pointsToNextLevel === 100, `1550 should be 100 pts from 1650`);
assert(at1550Progress.levelProgress === 0, `1550 should be 0%`);

// Test 1449 (1 pt before V4)
const at1449Progress = getDemarcationProgress(1449);
assert(at1449Progress.currentLevel.id === 'v3', `1449 should be V3`);
assert(at1449Progress.nextLevel?.id === 'v4', `1449 next should be V4`);
assert(at1449Progress.pointsToNextLevel === 1, `1449 should be 1 pt from 1450`);

console.log('✓ 1450 - 1550 = Solid V4 Climber and boundary checks verified');

console.log('--- 3. Testing Edge Cases (Floor, Lows, Highs, Apex, NaN, Negative) ---');
// 0 Elo
const at0 = getDemarcationProgress(0);
assert(at0.currentLevel.id === 'vb', `0 should be VB`);
assert(at0.nextLevel?.id === 'v0', `0 next should be V0`);
assert(at0.pointsToNextLevel === 1000, `0 should be 1000 pts from 1000`);

// Negative Elo
const atNeg = getDemarcationProgress(-50);
assert(atNeg.currentLevel.id === 'vb', `Negative should clamp to VB`);
assert(atNeg.levelProgress === 0, `Negative levelProgress should be 0%`);
assert(Number.isFinite(atNeg.pointsToNextLevel), `pointsToNextLevel should be finite`);

// NaN Elo
const atNaN = getDemarcationProgress(NaN);
assert(atNaN.currentLevel.id === 'v0', `NaN should safely default to 1000 (v0)`);
assert(Number.isFinite(atNaN.levelProgress), `NaN levelProgress should be finite`);
assert(Number.isFinite(atNaN.pointsToNextLevel), `NaN pointsToNextLevel should be finite`);

// 1000 Elo (V0 boundary)
const at1000 = getDemarcationProgress(1000);
assert(at1000.currentLevel.id === 'v0', `1000 should be V0`);
assert(at1000.nextLevel?.id === 'v1', `1000 next should be V1`);
assert(at1000.pointsToNextLevel === 150, `1000 should be 150 pts from 1150`);

// 2160 Elo (V10+ high progress: must NOT produce V10++)
const titleAt2160 = getClimberTitleFromElo(2160);
assert(titleAt2160.gradeEquivalent === 'V10+', `High V10+ must remain 'V10+', NOT '${titleAt2160.gradeEquivalent}'`);

// 800 Elo (VB high progress: must NOT produce VB+)
const titleAt800 = getClimberTitleFromElo(800);
assert(titleAt800.gradeEquivalent === 'VB', `High VB must remain 'VB', NOT '${titleAt800.gradeEquivalent}'`);

// 2200 Elo (Apex boundary)
const at2200 = getDemarcationProgress(2200);
assert(at2200.currentLevel.id === 'apex', `2200 should be apex`);
assert(at2200.nextLevel === null, `Apex should have null nextLevel`);
assert(at2200.pointsToNextLevel === 0, `Apex should have 0 pointsToNextLevel`);
assert(at2200.levelProgress === 100, `Apex should have 100% levelProgress`);

// 2850 Elo (Ultra-elite / Bosi)
const at2850 = getDemarcationProgress(2850);
assert(at2850.currentLevel.id === 'apex', `2850 should be apex`);
assert(at2850.nextLevel === null, `Apex should have null nextLevel`);
assert(at2850.pointsToNextLevel === 0, `Apex should have 0 pointsToNextLevel`);
assert(at2850.levelProgress === 100, `Apex should have 100% levelProgress`);

console.log('✓ Edge cases (0, -50, NaN, 1000, 2160 V10+, 2200, 2850) verified');

console.log('--- 4. Testing Real Seed Data & Crew Ladder Distribution ---');
const crewRatings = computeCrewRatings(INITIAL_PROFILES, INITIAL_ATTEMPTS, INITIAL_BOULDERS, new Date('2026-10-22T12:00:00Z'));
assert(crewRatings.length === INITIAL_PROFILES.length, `Expected ${INITIAL_PROFILES.length} ratings`);

for (const r of crewRatings) {
  assert(typeof r.elo === 'number', `Rating elo should be number`);
  assert(!!r.currentLevel, `Rating should have currentLevel`);
  assert(typeof r.levelProgress === 'number', `Rating should have levelProgress`);
  assert(typeof r.pointsToNextLevel === 'number', `Rating should have pointsToNextLevel`);
  console.log(`Climber ${r.profile?.display_name || r.userId}: ${r.elo} pts | ${r.currentLevel.title} (${r.currentLevel.minElo} - ${r.currentLevel.maxElo}) | Next: ${r.nextLevel?.title || 'Apex'} (+${r.pointsToNextLevel} pts, ${r.levelProgress}%)`);
}

// Crew ladder positions
const v4Climbers = crewRatings.filter(r => r.currentLevel.id === 'v4');
assert(v4Climbers.length === 2, `Expected 2 climbers in V4 (Alex & Taiye), got ${v4Climbers.length}`);

const v3Climbers = crewRatings.filter(r => r.currentLevel.id === 'v3');
assert(v3Climbers.length === 1, `Expected 1 climber in V3 (Dale), got ${v3Climbers.length}`);
assert(v3Climbers[0].profile?.display_name === 'Dale', `Expected Dale in V3`);

const v2Climbers = crewRatings.filter(r => r.currentLevel.id === 'v2');
assert(v2Climbers.length === 1, `Expected 1 climber in V2 (Euan), got ${v2Climbers.length}`);
assert(v2Climbers[0].profile?.display_name === 'Euan', `Expected Euan in V2`);

// Closest to V5
const leader = [...crewRatings].sort((a, b) => b.elo - a.elo)[0];
assert(leader.profile?.display_name === 'Alex', `Expected Alex to be crew leader`);
const ptsToV5 = Math.max(0, 1550 - leader.elo);
assert(ptsToV5 === 25, `Expected Alex to be 25 pts from V5, got ${ptsToV5}`);

console.log('✓ Crew ladder distribution and leaderboard metrics verified');

console.log('--- 5. Testing Pyramid Volume & Depth Requirement (Task: Single V5 & Single V6 does NOT crown Solid/Strong V5) ---');
const taiyeProfile = INITIAL_PROFILES.find((p) => p.display_name === 'Taiye')!;
assert(!!taiyeProfile, 'Taiye profile must exist in seed data');

// Helper to create test boulder
function makeTestBoulder(id: string, grade: any, hold_colour = 'Black'): Boulder {
  return {
    id,
    gym_id: 'b0000000-0000-0000-0000-000000000001',
    area_id: 'c0000000-0000-0000-0000-000000000001',
    hold_colour,
    grade,
    position_order: 1,
    notes: null,
    image_url: null,
    date_added: '2026-10-01',
    is_archived: false,
    created_by: 'a0000000-0000-0000-0000-000000000001'
  };
}

// Helper to create test attempt
function makeTestAttempt(id: string, userId: string, boulderId: string, status: any, attempt_count = 1): Attempt {
  return {
    id,
    user_id: userId,
    boulder_id: boulderId,
    status,
    attempt_count,
    logged_at: '2026-10-10T19:00:00Z'
  };
}

// 5A: Depth rules table verification
assert(getRequiredPyramidDepth('vb') === 0, 'VB requires 0 depth');
assert(getRequiredPyramidDepth('v0') === 1, 'V0 requires 1 send depth');
assert(getRequiredPyramidDepth('v1') === 2, 'V1 requires 2 sends depth');
assert(getRequiredPyramidDepth('v4') === 3, 'V4 requires 3 sends depth');
assert(getRequiredPyramidDepth('v5') === 3, 'V5 requires 3 sends depth');
assert(getRequiredPyramidDepth('v6') === 3, 'V6 requires 3 sends depth');
console.log('✓ getRequiredPyramidDepth correctly maps tier volume thresholds');

// 5B: Taiye with 1x V5 and 1x V6 sends added to seed data
const extraBoulders5B = [
  makeTestBoulder('test-b-v6', 'V6', 'Black'),
  makeTestBoulder('test-b-v5', 'V5', 'Red')
];
const extraAttempts5B = [
  makeTestAttempt('test-att-v6', taiyeProfile.id, 'test-b-v6', 'flashed', 1),
  makeTestAttempt('test-att-v5', taiyeProfile.id, 'test-b-v5', 'flashed', 1)
];

const rating5B = computeClimberRating(
  taiyeProfile.id,
  [...INITIAL_ATTEMPTS, ...extraAttempts5B],
  [...INITIAL_BOULDERS, ...extraBoulders5B],
  taiyeProfile,
  new Date('2026-10-22')
);

// Verify exact conditions: Taiye has ONLY sent one V5 and one V6
const v6Sends5B = rating5B.topSends.filter((s) => s.grade === 'V6');
const v5Sends5B = rating5B.topSends.filter((s) => s.grade === 'V5');
assert(v6Sends5B.length === 1, `Expected exactly 1 V6 send, got ${v6Sends5B.length}`);
assert(v5Sends5B.length === 1, `Expected exactly 1 V5 send, got ${v5Sends5B.length}`);
const v5PlusSends5B = rating5B.topSends.filter((s) => s.grade === 'V5' || s.grade === 'V6');
assert(v5PlusSends5B.length === 2, `Expected 2 sends at V5+, got ${v5PlusSends5B.length}`);

// CRITICAL ASSERTION: Taiye MUST NOT be crowned a Solid V5 or Strong V5 Climber!
assert(
  rating5B.currentLevel.id === 'v4',
  `Taiye must NOT be crowned V5 (expected v4, got ${rating5B.currentLevel.id})`
);
assert(
  rating5B.currentLevel.title === 'Solid V4 Climber',
  `Taiye title must be Solid V4 Climber, got ${rating5B.currentLevel.title}`
);
assert(
  rating5B.title === 'Solid V4 Climber',
  `Taiye title must be Solid V4 Climber, got ${rating5B.title}`
);
assert(
  rating5B.gradeEquivalent === 'V4+',
  `Taiye gradeEquivalent should be V4+ (projecting V5), got ${rating5B.gradeEquivalent}`
);
assert(
  rating5B.nextLevel?.id === 'v5',
  `Next level must be V5, got ${rating5B.nextLevel?.id}`
);
assert(
  rating5B.depthNeededForNextLevel === 1,
  `Taiye must need 1 more send at V5+ to unlock V5, got ${rating5B.depthNeededForNextLevel}`
);
console.log(`✓ 5B Verified: Taiye (1x V6, 1x V5) is rated "${rating5B.title} (${rating5B.gradeEquivalent})" at ${rating5B.elo} pts; NOT crowned V5`);

// 5C: Taiye with 1x V6, 1x V5, and multiple V4 flashes pushing raw Elo past 1550
const extraBoulders5C = [
  makeTestBoulder('b-v6', 'V6', 'Black'),
  makeTestBoulder('b-v5', 'V5', 'Red'),
  makeTestBoulder('b-v4-1', 'V4', 'Blue'),
  makeTestBoulder('b-v4-2', 'V4', 'Blue')
];
const extraAttempts5C = [
  makeTestAttempt('att-v6', taiyeProfile.id, 'b-v6', 'flashed', 1),
  makeTestAttempt('att-v5', taiyeProfile.id, 'b-v5', 'flashed', 1),
  makeTestAttempt('att-v4-1', taiyeProfile.id, 'b-v4-1', 'flashed', 1),
  makeTestAttempt('att-v4-2', taiyeProfile.id, 'b-v4-2', 'flashed', 1)
];

const rating5C = computeClimberRating(
  taiyeProfile.id,
  [...INITIAL_ATTEMPTS, ...extraAttempts5C],
  [...INITIAL_BOULDERS, ...extraBoulders5C],
  taiyeProfile,
  new Date('2026-10-22')
);

assert(rating5C.currentLevel.id === 'v4', `Rating 5C must remain V4 without pyramid depth, got ${rating5C.currentLevel.id}`);
assert(rating5C.currentLevel.title === 'Solid V4 Climber', `Expected Solid V4 Climber, got ${rating5C.currentLevel.title}`);
assert(rating5C.elo <= 1549, `Elo must be capped within V4 boundary (<= 1549), got ${rating5C.elo}`);
assert(rating5C.rawElo !== undefined && rating5C.rawElo >= 1550, `rawElo must be preserved and >= 1550, got ${rating5C.rawElo}`);
assert(rating5C.levelProgress === 99, `Level progress must be 99%, got ${rating5C.levelProgress}`);
assert(rating5C.pointsToNextLevel === 1, `Points to next level must be 1 pt, got ${rating5C.pointsToNextLevel}`);
assert(rating5C.depthNeededForNextLevel === 1, `Must need 1 more send at V5+, got ${rating5C.depthNeededForNextLevel}`);
assert(
  rating5C.subGradeDescription.includes('needs pyramid depth at V5'),
  `Expected subGradeDescription to mention needing pyramid depth at V5, got "${rating5C.subGradeDescription}"`
);
console.log(`✓ 5C Verified: High raw score with only 2 V5+ sends is capped at ${rating5C.elo} pts (raw: ${rating5C.rawElo}, Solid V4 Climber, 99%, 1 send needed, coaching copy verified)`);

// 5D: Proving consistent pyramid volume by bagging a 3rd send at V5+ unlocks Solid V5
const extraBoulders5D = [
  makeTestBoulder('b-v6', 'V6', 'Black'),
  makeTestBoulder('b-v5-1', 'V5', 'Red'),
  makeTestBoulder('b-v5-2', 'V5', 'Red'), // 3rd send at V5 or higher!
  makeTestBoulder('b-v4-1', 'V4', 'Blue'),
  makeTestBoulder('b-v4-2', 'V4', 'Blue')
];
const extraAttempts5D = [
  makeTestAttempt('att-v6', taiyeProfile.id, 'b-v6', 'flashed', 1),
  makeTestAttempt('att-v5-1', taiyeProfile.id, 'b-v5-1', 'flashed', 1),
  makeTestAttempt('att-v5-2', taiyeProfile.id, 'b-v5-2', 'flashed', 1),
  makeTestAttempt('att-v4-1', taiyeProfile.id, 'b-v4-1', 'flashed', 1),
  makeTestAttempt('att-v4-2', taiyeProfile.id, 'b-v4-2', 'flashed', 1)
];

const rating5D = computeClimberRating(
  taiyeProfile.id,
  [...INITIAL_ATTEMPTS, ...extraAttempts5D],
  [...INITIAL_BOULDERS, ...extraBoulders5D],
  taiyeProfile,
  new Date('2026-10-22')
);

const v5PlusSends5D = rating5D.topSends.filter((s) => s.grade === 'V5' || s.grade === 'V6');
assert(v5PlusSends5D.length === 3, `Expected 3 sends at V5+, got ${v5PlusSends5D.length}`);
assert(rating5D.elo >= 1550, `Expected Elo >= 1550, got ${rating5D.elo}`);
assert(rating5D.currentLevel.id === 'v5', `Expected V5 after demonstrating pyramid volume, got ${rating5D.currentLevel.id}`);
assert(rating5D.title === 'Solid V5 Climber', `Expected Solid V5 Climber, got ${rating5D.title}`);
assert(rating5D.gradeEquivalent === 'V5', `Expected V5 grade equivalent, got ${rating5D.gradeEquivalent}`);
assert(rating5D.nextLevel?.id === 'v6', `Expected next level V6, got ${rating5D.nextLevel?.id}`);
assert(rating5D.rawElo === undefined, 'rawElo should not be set when unconstrained by depth');
console.log(`✓ 5D Verified: Bagging 3rd V5+ send proves pyramid volume and unlocks "${rating5D.title}" (${rating5D.elo} pts)`);

// 5E: Provisional climber with ONLY 2 sends (1x V6, 1x V5) cannot leapfrog into crusher status
const provBoulders = [
  makeTestBoulder('p-v6', 'V6', 'Black'),
  makeTestBoulder('p-v5', 'V5', 'Red')
];
const provAttempts = [
  makeTestAttempt('p-att-v6', 'prov-user', 'p-v6', 'flashed', 1),
  makeTestAttempt('p-att-v5', 'prov-user', 'p-v5', 'flashed', 1)
];
const provRating = computeClimberRating('prov-user', provAttempts, provBoulders, undefined, new Date('2026-10-22T12:00:00Z'));

assert(provRating.isProvisional === true, 'Climber with 2 sends must be provisional');
assert(provRating.currentLevel.id !== 'v7', 'Must not be V7');
assert(provRating.currentLevel.id !== 'v6', 'Must not be V6');
assert(provRating.currentLevel.id !== 'v5', 'Must not be V5');
assert(provRating.currentLevel.id !== 'v4', 'Must not be V4');
assert(provRating.currentLevel.id !== 'v3', 'Must not be V3');
assert(provRating.currentLevel.id !== 'v2', 'Must not be V2');
assert(provRating.currentLevel.id === 'v1', `Expected V1 capped tier for 2 sends, got ${provRating.currentLevel.id}`);
console.log(`✓ 5E Verified: Climber with only 2 sends (1x V6, 1x V5) is provisional and capped at ${provRating.currentLevel.title}`);

// 5F: Zero sends climber: must be Base Builder (VB), NOT crowned Solid V0 Climber
const zeroSendRating = computeClimberRating('brand-new-user', [], []);
assert(zeroSendRating.currentLevel.id === 'vb', `Expected 0-send climber to be VB, got ${zeroSendRating.currentLevel.id}`);
assert(zeroSendRating.title === 'Base Builder', `Expected 0-send title to be Base Builder, got ${zeroSendRating.title}`);
assert(zeroSendRating.gradeEquivalent === 'VB', `Expected 0-send grade to be VB, got ${zeroSendRating.gradeEquivalent}`);
assert(zeroSendRating.nextLevel?.id === 'v0', `Expected 0-send next level to be V0, got ${zeroSendRating.nextLevel?.id}`);
assert(zeroSendRating.depthNeededForNextLevel === 1, `Expected 0-send climber to need 1 send for V0, got ${zeroSendRating.depthNeededForNextLevel}`);
assert(
  zeroSendRating.subGradeDescription === 'Learning the fundamentals & footwork',
  `Expected foundational description for 0-send climber, got "${zeroSendRating.subGradeDescription}"`
);
console.log(`✓ 5F Verified: Climber with 0 sends correctly defaults to "${zeroSendRating.title}" (${zeroSendRating.currentLevel.id}), NOT Solid V0`);

// 5G: 60-day aging window verification: demoting from V5 back to V4 when active V5+ send count drops below 3
const agingBoulders = [
  makeTestBoulder('age-v5-1', 'V5', 'Red'),
  makeTestBoulder('age-v5-2', 'V5', 'Red'),
  makeTestBoulder('age-v5-3', 'V5', 'Red'), // This send will age past 60 days
  makeTestBoulder('age-v4-1', 'V4', 'Blue'),
  makeTestBoulder('age-v4-2', 'V4', 'Blue'),
  makeTestBoulder('age-v4-3', 'V4', 'Blue')
];

// Reference date: Day 0 (2026-10-22)
const refDateDay0 = new Date('2026-10-22T12:00:00Z');

// Send 3 logged 55 days ago (2026-08-28) -> in window on Day 0
const agingAttemptsDay0: Attempt[] = [
  { id: 'att-a1', user_id: 'aging-climber', boulder_id: 'age-v5-1', status: 'flashed', attempt_count: 1, logged_at: '2026-10-15T12:00:00Z' }, // 7 days ago
  { id: 'att-a2', user_id: 'aging-climber', boulder_id: 'age-v5-2', status: 'flashed', attempt_count: 1, logged_at: '2026-10-01T12:00:00Z' }, // 21 days ago
  { id: 'att-a3', user_id: 'aging-climber', boulder_id: 'age-v5-3', status: 'flashed', attempt_count: 1, logged_at: '2026-08-28T12:00:00Z' }, // 55 days ago (< 60)
  { id: 'att-a4', user_id: 'aging-climber', boulder_id: 'age-v4-1', status: 'flashed', attempt_count: 1, logged_at: '2026-10-10T12:00:00Z' },
  { id: 'att-a5', user_id: 'aging-climber', boulder_id: 'age-v4-2', status: 'flashed', attempt_count: 1, logged_at: '2026-10-12T12:00:00Z' },
  { id: 'att-a6', user_id: 'aging-climber', boulder_id: 'age-v4-3', status: 'flashed', attempt_count: 1, logged_at: '2026-10-14T12:00:00Z' }
];

const ratingDay0 = computeClimberRating('aging-climber', agingAttemptsDay0, agingBoulders, undefined, refDateDay0);
assert(ratingDay0.currentLevel.id === 'v5', `Day 0: with 3 active V5 sends, expected V5, got ${ratingDay0.currentLevel.id}`);
assert(ratingDay0.title === 'Solid V5 Climber', `Day 0 title should be Solid V5 Climber`);

// Reference date: Day 10 (2026-11-01) -> Send 3 is now 65 days old (> 60 days) and expires!
const refDateDay10 = new Date('2026-11-01T12:00:00Z');
const ratingDay10 = computeClimberRating('aging-climber', agingAttemptsDay0, agingBoulders, undefined, refDateDay10);

assert(ratingDay10.currentLevel.id === 'v4', `Day 10: with expired 3rd V5 send, expected drop to V4, got ${ratingDay10.currentLevel.id}`);
assert(ratingDay10.title === 'Solid V4 Climber', `Day 10 title should drop to Solid V4 Climber`);
assert(ratingDay10.depthNeededForNextLevel === 1, `Day 10 should need 1 more send at V5+ to regain V5, got ${ratingDay10.depthNeededForNextLevel}`);
console.log(`✓ 5G Verified: 60-day window aging smoothly demotes from V5 back to V4 (needs 1 send at V5+ to regain)`);

// 5H: Provisional climber with 3 sends at V4+ (1x V6, 1x V5, 1x V4) qualifies for V4
const prov3Boulders = [
  makeTestBoulder('p3-v6', 'V6', 'Black'),
  makeTestBoulder('p3-v5', 'V5', 'Red'),
  makeTestBoulder('p3-v4', 'V4', 'Blue')
];
const prov3Attempts = [
  makeTestAttempt('p3-att-v6', 'prov3-user', 'p3-v6', 'flashed', 1),
  makeTestAttempt('p3-att-v5', 'prov3-user', 'p3-v5', 'flashed', 1),
  makeTestAttempt('p3-att-v4', 'prov3-user', 'p3-v4', 'flashed', 1)
];
const prov3Rating = computeClimberRating('prov3-user', prov3Attempts, prov3Boulders, undefined, new Date('2026-10-22T12:00:00Z'));

assert(prov3Rating.isProvisional === true, 'Climber with 3 sends must be provisional');
assert(prov3Rating.currentLevel.id === 'v4', `Expected V4 tier for 3 sends at V4+, got ${prov3Rating.currentLevel.id}`);
assert(prov3Rating.title === 'Solid V4 Climber', `Expected Solid V4 Climber, got ${prov3Rating.title}`);
assert(prov3Rating.nextLevel?.id === 'v5', `Expected next level V5, got ${prov3Rating.nextLevel?.id}`);
assert(prov3Rating.depthNeededForNextLevel === 1, `Expected 1 send needed at V5+, got ${prov3Rating.depthNeededForNextLevel}`);
assert(prov3Rating.rawElo !== undefined && prov3Rating.rawElo > 1650, `Expected rawElo > 1650, got ${prov3Rating.rawElo}`);
assert(prov3Rating.elo <= 1549, `Elo must be capped at 1549, got ${prov3Rating.elo}`);
console.log(`✓ 5H Verified: Provisional climber with 3 sends (1x V6, 1x V5, 1x V4) achieves Solid V4 Climber at 1549 pts (raw: ${prov3Rating.rawElo}, 1 send needed to unlock V5)`);

console.log('--- 6. Testing Peak Elo Tracking & Edge Cases ---');

// 6A: Zero sends ever -> null peak fields
assert(zeroSendRating.peakElo === null, `0-send peakElo must be null, got ${zeroSendRating.peakElo}`);
assert(zeroSendRating.peakRawElo === undefined, '0-send peakRawElo must be undefined');
assert(zeroSendRating.peakDate === null, `0-send peakDate must be null, got ${zeroSendRating.peakDate}`);
assert(zeroSendRating.peakLevel === null, '0-send peakLevel must be null');
assert(zeroSendRating.peakTitle === null, '0-send peakTitle must be null');
assert(zeroSendRating.peakGradeEquivalent === null, '0-send peakGradeEquivalent must be null');
assert(zeroSendRating.peakIsProvisional === false, '0-send peakIsProvisional must be false');
assert(zeroSendRating.peakSendsCount === 0, '0-send peakSendsCount must be 0');
assert(zeroSendRating.isAtPeak === false, '0-send isAtPeak must be false');
assert(zeroSendRating.eloDropFromPeak === 0, '0-send eloDropFromPeak must be 0');
console.log('✓ 6A Verified: 0-send climber has null peak fields and isAtPeak === false');

// 6B: Provisional climber (< 6 sends) currently at peak
assert(prov3Rating.isProvisional === true, 'prov3Rating must be provisional');
assert(prov3Rating.peakElo === prov3Rating.elo, `Provisional peakElo (${prov3Rating.peakElo}) must equal current elo (${prov3Rating.elo})`);
assert(prov3Rating.peakRawElo === prov3Rating.rawElo, 'Provisional peakRawElo must match rawElo');
assert(prov3Rating.peakLevel?.id === 'v4', `Provisional peakLevel must be v4, got ${prov3Rating.peakLevel?.id}`);
assert(prov3Rating.peakTitle === 'Solid V4 Climber', `Provisional peakTitle mismatch: ${prov3Rating.peakTitle}`);
assert(prov3Rating.peakGradeEquivalent === 'V4+', `Provisional peakGradeEquivalent mismatch: ${prov3Rating.peakGradeEquivalent}`);
assert(prov3Rating.peakIsProvisional === true, 'Provisional peakIsProvisional must be true');
assert(prov3Rating.peakSendsCount === 3, `Provisional peakSendsCount must be 3, got ${prov3Rating.peakSendsCount}`);
assert(prov3Rating.isAtPeak === true, 'Provisional active climber must be at peak');
assert(prov3Rating.eloDropFromPeak === 0, 'Provisional climber at peak must have 0 drop');
assert(prov3Rating.peakDate === '2026-10-10T19:00:00.000Z', `Expected peakDate 2026-10-10T19:00:00.000Z, got ${prov3Rating.peakDate}`);
console.log('✓ 6B Verified: Provisional climber (< 6 sends) tracks peakElo and peakIsProvisional accurately');

// 6C: Climber currently at all-time peak (Alex on 2026-10-22)
const alexOct22 = crewRatings.find((r) => r.profile?.display_name === 'Alex')!;
assert(alexOct22.elo === 1525, `Expected Alex Oct 22 elo 1525, got ${alexOct22.elo}`);
assert(alexOct22.peakElo === 1525, `Expected Alex Oct 22 peakElo 1525, got ${alexOct22.peakElo}`);
assert(alexOct22.isAtPeak === true, 'Alex on Oct 22 must be at all-time peak');
assert(alexOct22.eloDropFromPeak === 0, 'Alex on Oct 22 must have 0 eloDropFromPeak');
assert(alexOct22.peakLevel?.id === 'v4', 'Alex peakLevel must be v4');
assert(alexOct22.peakTitle === 'Solid V4 Climber', 'Alex peakTitle must be Solid V4 Climber');
assert(alexOct22.peakGradeEquivalent === 'V4+', 'Alex peakGradeEquivalent must be V4+');
assert(alexOct22.peakIsProvisional === false, 'Alex peakIsProvisional must be false');
assert(alexOct22.peakSendsCount === 15, `Alex peakSendsCount must be 15, got ${alexOct22.peakSendsCount}`);
assert(alexOct22.peakDate === '2026-09-15T19:00:00.000Z', `Expected Alex earliest peakDate 2026-09-15T19:00:00.000Z, got ${alexOct22.peakDate}`);
console.log('✓ 6C Verified: Climber at peak retains earliest peak achievement date across plateau');

// 6D: Seed data evaluated after 60-day expiration (2026-11-25) -> dormant current Elo, preserved Peak Elo
// Note: As Alex's older sends expired on 2026-11-01 (14 sends -> 1531) and 2026-11-07 (3 hardest sends -> 1549 provisional),
// the true historical maximum across rolling 60-day windows is 1549.
const alexNov05 = computeClimberRating(
  alexOct22.userId,
  INITIAL_ATTEMPTS,
  INITIAL_BOULDERS,
  alexOct22.profile,
  new Date('2026-11-05T12:00:00Z')
);
assert(alexNov05.elo === 1531 && alexNov05.peakElo === 1531, `Alex on Nov 05 should be 1531/1531, got ${alexNov05.elo}/${alexNov05.peakElo}`);
assert(alexNov05.peakIsProvisional === false, 'Alex on Nov 05 peakIsProvisional must be false');
assert(alexNov05.isAtPeak === true, 'Alex on Nov 05 must be at peak');

const alexNov25 = computeClimberRating(
  alexOct22.userId,
  INITIAL_ATTEMPTS,
  INITIAL_BOULDERS,
  alexOct22.profile,
  new Date('2026-11-25T12:00:00Z')
);
assert(alexNov25.sendsCount === 0, 'Alex on Nov 25 should have 0 active sends');
assert(alexNov25.elo === 999, `Alex on Nov 25 should have dormant floor 999, got ${alexNov25.elo}`);
assert(alexNov25.currentLevel.id === 'vb', 'Alex on Nov 25 should be Base Builder');
assert(alexNov25.peakElo === 1549, `Alex on Nov 25 must retain peakElo 1549, got ${alexNov25.peakElo}`);
assert(alexNov25.peakTitle === 'Solid V4 Climber', 'Alex on Nov 25 must retain peakTitle Solid V4 Climber');
assert(alexNov25.peakGradeEquivalent === 'V4+', 'Alex on Nov 25 must retain peakGradeEquivalent V4+');
assert(alexNov25.peakIsProvisional === true, 'Alex Nov 25 peak of 1549 occurred on 3-send provisional window');
assert(alexNov25.peakSendsCount === 3, `Expected peakSendsCount 3, got ${alexNov25.peakSendsCount}`);
assert(alexNov25.peakDate === '2026-11-07T19:00:00.001Z', `Unexpected peakDate: ${alexNov25.peakDate}`);
assert(alexNov25.isAtPeak === false, 'Dormant Alex must have isAtPeak === false');
assert(alexNov25.eloDropFromPeak === 550, `Expected eloDropFromPeak 550, got ${alexNov25.eloDropFromPeak}`);
console.log('✓ 6D Verified: Dormant climber retains full historical Peak Elo after 60-day expiration');

// 6E: Climber whose peak happened on archived boulders in an earlier 60-day window, now climbing easier grades
const archivedPeakBoulders: Boulder[] = [
  { ...makeTestBoulder('hist-v5-1', 'V5', 'Red'), is_archived: true, date_added: '2026-07-20' },
  { ...makeTestBoulder('hist-v5-2', 'V5', 'Red'), is_archived: true, date_added: '2026-07-20' },
  { ...makeTestBoulder('hist-v5-3', 'V5', 'Red'), is_archived: true, date_added: '2026-07-20' },
  { ...makeTestBoulder('hist-v5-4', 'V5', 'Red'), is_archived: true, date_added: '2026-07-20' },
  { ...makeTestBoulder('hist-v5-5', 'V5', 'Red'), is_archived: true, date_added: '2026-07-20' },
  { ...makeTestBoulder('hist-v5-6', 'V5', 'Red'), is_archived: true, date_added: '2026-07-20' },
  { ...makeTestBoulder('curr-v3-1', 'V3', 'Green'), is_archived: false, date_added: '2026-11-01' },
  { ...makeTestBoulder('curr-v3-2', 'V3', 'Green'), is_archived: false, date_added: '2026-11-01' },
  { ...makeTestBoulder('curr-v3-3', 'V3', 'Green'), is_archived: false, date_added: '2026-11-01' },
  { ...makeTestBoulder('curr-v3-4', 'V3', 'Green'), is_archived: false, date_added: '2026-11-01' },
  { ...makeTestBoulder('curr-v3-5', 'V3', 'Green'), is_archived: false, date_added: '2026-11-01' },
  { ...makeTestBoulder('curr-v3-6', 'V3', 'Green'), is_archived: false, date_added: '2026-11-01' }
];
const archivedPeakAttempts: Attempt[] = [
  ...['hist-v5-1', 'hist-v5-2', 'hist-v5-3', 'hist-v5-4', 'hist-v5-5', 'hist-v5-6'].map((bId, i) => ({
    id: `att-hist-${i}`,
    user_id: 'comeback-user',
    boulder_id: bId,
    status: 'sent' as const,
    attempt_count: 4,
    logged_at: '2026-08-01T19:00:00Z'
  })),
  ...['curr-v3-1', 'curr-v3-2', 'curr-v3-3', 'curr-v3-4', 'curr-v3-5', 'curr-v3-6'].map((bId, i) => ({
    id: `att-curr-${i}`,
    user_id: 'comeback-user',
    boulder_id: bId,
    status: 'sent' as const,
    attempt_count: 4,
    logged_at: '2026-11-15T19:00:00Z'
  }))
];
const comebackRating = computeClimberRating(
  'comeback-user',
  archivedPeakAttempts,
  archivedPeakBoulders,
  undefined,
  new Date('2026-11-25T12:00:00Z')
);
assert(comebackRating.elo === 1350, `Expected current elo 1350 (V3), got ${comebackRating.elo}`);
assert(comebackRating.currentLevel.id === 'v3', `Expected currentLevel v3, got ${comebackRating.currentLevel.id}`);
assert(comebackRating.peakElo === 1649, `Expected peakElo 1649 (V5 capped without V6 depth) from archived boulders, got ${comebackRating.peakElo}`);
assert(comebackRating.peakRawElo === 1650, `Expected peakRawElo 1650, got ${comebackRating.peakRawElo}`);
assert(comebackRating.peakLevel?.id === 'v5', `Expected peakLevel v5, got ${comebackRating.peakLevel?.id}`);
assert(comebackRating.peakTitle === 'Solid V5 Climber', `Expected peakTitle Solid V5 Climber, got ${comebackRating.peakTitle}`);
assert(comebackRating.peakGradeEquivalent === 'V5+', `Expected peakGradeEquivalent V5+, got ${comebackRating.peakGradeEquivalent}`);
assert(comebackRating.peakDate === '2026-08-01T19:00:00.000Z', `Expected peakDate 2026-08-01T19:00:00.000Z, got ${comebackRating.peakDate}`);
assert(comebackRating.peakIsProvisional === false, 'Expected peakIsProvisional false');
assert(comebackRating.isAtPeak === false, 'Expected isAtPeak false');
assert(comebackRating.eloDropFromPeak === 299, `Expected eloDropFromPeak 299, got ${comebackRating.eloDropFromPeak}`);
console.log('✓ 6E Verified: Earlier 60-day peak on archived boulders preserved when current window drops');

// 6F: Monotonicity over expiration boundaries & VB dormant floor check
const euanProfile = INITIAL_PROFILES.find((p) => p.display_name === 'Euan')!;
const euanCheckDates = [
  '2026-08-18T20:00:00Z',
  '2026-09-08T20:00:00Z',
  '2026-10-22T12:00:00Z',
  '2026-10-26T12:00:00Z',
  '2026-11-25T12:00:00Z'
];
let prevPeak = 0;
for (const d of euanCheckDates) {
  const r = computeClimberRating(euanProfile.id, INITIAL_ATTEMPTS, INITIAL_BOULDERS, euanProfile, new Date(d));
  assert(r.peakElo !== null, `Euan peakElo must not be null at ${d}`);
  assert(r.peakElo! >= prevPeak, `peakElo must be monotonically non-decreasing (${prevPeak} -> ${r.peakElo} at ${d})`);
  if (r.sendsCount > 0) {
    assert(r.peakElo! >= r.elo, `peakElo (${r.peakElo}) must always be >= current elo (${r.elo}) at ${d}`);
  }
  prevPeak = r.peakElo!;
}

// Single VB send (750 Elo) expiring to dormant (999 floor) must NOT inflate peakElo to 999
const vbOnlyBoulders = [makeTestBoulder('vb-only', 'VB', 'Yellow')];
const vbOnlyAttempts: Attempt[] = [
  { id: 'att-vb-only', user_id: 'vb-user', boulder_id: 'vb-only', status: 'sent', attempt_count: 4, logged_at: '2026-08-01T12:00:00Z' }
];
const vbActive = computeClimberRating('vb-user', vbOnlyAttempts, vbOnlyBoulders, undefined, new Date('2026-08-10T12:00:00Z'));
assert(vbActive.elo === 750 && vbActive.peakElo === 750 && vbActive.isAtPeak === true, 'Active VB climber should have elo=750, peakElo=750, isAtPeak=true');
const vbDormant = computeClimberRating('vb-user', vbOnlyAttempts, vbOnlyBoulders, undefined, new Date('2026-11-01T12:00:00Z'));
assert(vbDormant.sendsCount === 0 && vbDormant.elo === 999, 'Dormant VB climber should have 0 sends and floor 999');
assert(vbDormant.peakElo === 750, `Dormant VB peakElo must remain 750 (not 999 floor), got ${vbDormant.peakElo}`);
assert(vbDormant.isAtPeak === false && vbDormant.eloDropFromPeak === 0, 'Dormant VB climber must have isAtPeak=false, eloDropFromPeak=0');
console.log('✓ 6F Verified: Monotonicity across expiration boundaries & empty-window floor exclusion');

// 6G: Comp boulders (is_comp: true) excluded from peak Elo
const compOnlyBoulders: Boulder[] = [{ ...makeTestBoulder('comp-1', 'V8', 'Black'), is_comp: true, comp_number: 1 }];
const compOnlyAttempts: Attempt[] = [
  { id: 'att-comp-1', user_id: 'comp-user', boulder_id: 'comp-1', status: 'flashed', attempt_count: 1, logged_at: '2026-10-10T12:00:00Z' }
];
const compRating = computeClimberRating('comp-user', compOnlyAttempts, compOnlyBoulders, undefined, new Date('2026-10-22T12:00:00Z'));
assert(compRating.peakElo === null && compRating.sendsCount === 0, 'Comp boulders must be excluded from Elo and Peak Elo');
console.log('✓ 6G Verified: Comp boulders excluded from Peak Elo');

// 6H: Performance check (500 sends over ~2 years)
const perfBoulders: Boulder[] = [];
const perfAttempts: Attempt[] = [];
const baseMs = new Date('2025-01-01T12:00:00Z').getTime();
for (let i = 0; i < 500; i++) {
  const bId = `perf-b-${i}`;
  const grade = i < 200 ? 'V3' : i < 350 ? 'V5' : 'V4';
  perfBoulders.push(makeTestBoulder(bId, grade, 'Blue'));
  perfAttempts.push({
    id: `perf-a-${i}`,
    user_id: 'perf-user',
    boulder_id: bId,
    status: i % 3 === 0 ? 'flashed' : 'sent',
    attempt_count: i % 3 === 0 ? 1 : 2,
    logged_at: new Date(baseMs + i * 24 * 60 * 60 * 1000).toISOString()
  });
}
const perfStart = performance.now();
const perfRating = computeClimberRating('perf-user', perfAttempts, perfBoulders, undefined, new Date(baseMs + 520 * 24 * 60 * 60 * 1000));
const perfElapsedMs = performance.now() - perfStart;
assert(perfRating.peakElo !== null && perfRating.peakElo > perfRating.elo, 'Perf user should have higher V5 peak than later V4 current');
assert(perfElapsedMs < 150, `Expected 500-send peak computation < 150ms, took ${perfElapsedMs.toFixed(1)}ms`);
console.log(`✓ 6H Verified: 500-send historical Peak Elo computed in ${perfElapsedMs.toFixed(2)}ms (peak ${perfRating.peakElo}, current ${perfRating.elo})`);

console.log('--- 7. Testing Rating Engine Edge Cases (Empty, Boundaries, Flash/Send Bonuses, Batch Parity) ---');
// 7A: Empty inputs & invalid referenceDate
assert(computeCrewRatings([], [], []).length === 0, 'Empty crew must return empty ratings');
const singleEmptyCrew = computeCrewRatings([taiyeProfile], [], []);
assert(singleEmptyCrew.length === 1 && singleEmptyCrew[0].elo === 999 && singleEmptyCrew[0].peakElo === null, 'Single climber with no attempts must return Base Builder floor & null peak');
const invalidDateRating = computeClimberRating('no-user', [], [], undefined, new Date('not-a-date'));
assert(Number.isFinite(invalidDateRating.elo) && invalidDateRating.currentLevel.id === 'vb', 'Invalid referenceDate must safely fall back');

// 7B: Flash vs Send attempt bonuses
assert(getAttemptBonus('flashed', 1) === 40, 'Flash bonus must be +40');
assert(getAttemptBonus('sent', 1) === 40, '1-try sent bonus must be +40');
assert(getAttemptBonus('sent', 2) === 20, '2nd-try sent bonus must be +20');
assert(getAttemptBonus('sent', 3) === 10, '3rd-try sent bonus must be +10');
assert(getAttemptBonus('sent', 4) === 0, '4th-try sent bonus must be 0');

// 7C: Duplicate attempts on same boulder + ignored projecting ('attempted')
const dupBoulders = [makeTestBoulder('dup-v4', 'V4', 'Blue')];
const dupAttempts: Attempt[] = [
  { id: 'dup-1', user_id: 'dup-u', boulder_id: 'dup-v4', status: 'attempted', attempt_count: 1, logged_at: '2026-10-10T10:00:00Z' },
  { id: 'dup-2', user_id: 'dup-u', boulder_id: 'dup-v4', status: 'sent', attempt_count: 5, logged_at: '2026-10-10T11:00:00Z' },
  { id: 'dup-3', user_id: 'dup-u', boulder_id: 'dup-v4', status: 'flashed', attempt_count: 1, logged_at: '2026-10-10T12:00:00Z' }
];
const dupRating = computeClimberRating('dup-u', dupAttempts, dupBoulders, undefined, new Date('2026-10-20T12:00:00Z'));
assert(dupRating.totalSendsInWindow === 1, `Duplicate attempts on same boulder must deduplicate to 1 send, got ${dupRating.totalSendsInWindow}`);
assert(dupRating.topSends[0].sendElo === 1540 && dupRating.topSends[0].isFlash === true, 'Flash must supersede multi-try sent on duplicate boulder');

// 7D: Exact 60-day boundary inclusion vs exclusion
const boundaryRef = new Date('2026-10-20T12:00:00.000Z');
const exact60DaysMs = boundaryRef.getTime() - 60 * 24 * 60 * 60 * 1000;
const boundaryBoulders = [
  makeTestBoulder('bnd-in', 'V4', 'Blue'),
  makeTestBoulder('bnd-out', 'V6', 'Black')
];
const boundaryAttempts: Attempt[] = [
  { id: 'bnd-a1', user_id: 'bnd-u', boulder_id: 'bnd-in', status: 'sent', attempt_count: 4, logged_at: new Date(exact60DaysMs).toISOString() },
  { id: 'bnd-a2', user_id: 'bnd-u', boulder_id: 'bnd-out', status: 'flashed', attempt_count: 1, logged_at: new Date(exact60DaysMs - 1).toISOString() }
];
const boundaryRating = computeClimberRating('bnd-u', boundaryAttempts, boundaryBoulders, undefined, boundaryRef);
assert(boundaryRating.totalSendsInWindow === 1 && boundaryRating.topSends[0].boulder.id === 'bnd-in', 'Send at exact 60-day boundary must be included and 1ms earlier must be excluded');

// 7E: Batch computeCrewRatings parity with individual computeClimberRating
const parityRef = new Date('2026-10-22T12:00:00Z');
const batchRatings = computeCrewRatings(INITIAL_PROFILES, INITIAL_ATTEMPTS, INITIAL_BOULDERS, parityRef);
for (const br of batchRatings) {
  const single = computeClimberRating(br.userId, INITIAL_ATTEMPTS, INITIAL_BOULDERS, br.profile, parityRef);
  assert(
    br.elo === single.elo && br.peakElo === single.peakElo && br.peakDate === single.peakDate && br.sendsCount === single.sendsCount,
    `Batch computeCrewRatings mismatch for ${br.userId}`
  );
}
console.log('✓ Rating engine edge cases (empty, bonuses, duplicates, 60d boundary, batch parity) verified');

console.log('--- 8. Testing Stats Engine, Reviews, Reset Status & Domain Utils ---');
// 8A: domainUtils
assert(getGradeIndex('VB') === 0 && getGradeIndex('V10+') === 11 && getGradeIndex('unknown') === -1, 'getGradeIndex bounds mismatch');
assert(normalizeGrade(' v4 ') === 'V4' && normalizeGrade('vb') === 'VB' && normalizeGrade('V99') === null, 'normalizeGrade mismatch');
assert(compareGrades('V2', 'V5') < 0 && getHarderGrade('V3', 'V5') === 'V5' && getHarderGrade(null, 'V1') === 'V1', 'Grade comparators mismatch');
assert(isSendStatus('flashed') && isSendStatus('sent') && !isSendStatus('attempted'), 'isSendStatus mismatch');
assert(isEffectiveFlash('flashed', 2) && isEffectiveFlash('sent', 1) && !isEffectiveFlash('sent', 2) && !isEffectiveFlash('attempted', 1), 'isEffectiveFlash mismatch');
assert(formatMonthKey(2026, 9) === '2026-09' && parseMonthKey('2026-09')?.month === 9 && parseMonthKey('2026-13') === null, 'Month key helpers mismatch');

// 8B: statsEngine empty + active/archived + group dedup + accolades
const emptyStats = computeClimberStats('nobody', [], [], []);
assert(emptyStats.totalSends === 0 && emptyStats.hardestSend === null && emptyStats.averageAttemptsOnSend === '0' && emptyStats.sentActiveCount === 0, 'Empty climber stats mismatch');
assert(computeAccolades([]).length === 0, 'Empty accolades must return []');

const statsBoulders: Boulder[] = [
  { ...makeTestBoulder('st-1', 'V4', 'Blue'), is_archived: false },
  { ...makeTestBoulder('st-2', 'V5', 'Red'), is_archived: true }
];
const statsAttempts: Attempt[] = [
  { id: 'sa-1', user_id: 'u1', boulder_id: 'st-1', status: 'flashed', attempt_count: 1, logged_at: '2026-10-10T10:00:00Z' },
  { id: 'sa-2', user_id: 'u1', boulder_id: 'st-2', status: 'sent', attempt_count: 4, logged_at: '2026-10-11T10:00:00Z' },
  { id: 'sa-3', user_id: 'u2', boulder_id: 'st-1', status: 'sent', attempt_count: 2, logged_at: '2026-10-10T11:00:00Z' }
];
const activeOnlyStatsBoulders = statsBoulders.filter((b) => !b.is_archived);
const u1Stats = computeClimberStats('u1', statsAttempts, statsBoulders, activeOnlyStatsBoulders);
assert(u1Stats.totalSends === 2 && u1Stats.totalFlashes === 1 && u1Stats.flashOfSendsRate === 50, 'u1 sends/flash stats mismatch');
assert(u1Stats.hardestSend === 'V5' && u1Stats.sentActiveCount === 1 && u1Stats.maxProjectFight === 4, 'u1 hardest/active/fight mismatch');
assert(u1Stats.distinctColorsCount === 2 && u1Stats.sessionDaysCount === 2 && u1Stats.averageAttemptsOnSend === '2.5', 'u1 colors/sessions/avg mismatch');

const grpStats = computeGroupStats(statsAttempts, statsBoulders, activeOnlyStatsBoulders);
assert(grpStats.totalSends === 3 && grpStats.uniqueBouldersTopped === 2 && grpStats.sentActiveCount === 1, 'Group stats unique tops/active count mismatch');

const u2Stats = computeClimberStats('u2', statsAttempts, statsBoulders, activeOnlyStatsBoulders);
const statsEntries: ClimberStatsEntry[] = [
  { ...u1Stats, profile: INITIAL_PROFILES[0], color: getClimberColor(0) },
  { ...u2Stats, profile: INITIAL_PROFILES[1], color: getClimberColor(1) }
];
const accolades = computeAccolades(statsEntries);
assert(accolades.length > 0 && accolades.some((a) => a.id === 'apex-crusher' && a.climber.id === INITIAL_PROFILES[0].id), 'Accolades assignment mismatch');

// 8C: reviews empty + legacy aliases + archived spotlight exclusion
const emptySummary = calcBoulderReviewSummary([]);
assert(emptySummary.totalReviews === 0 && emptySummary.positivePercentage === null && emptySummary.dominantRating === null, 'Empty review summary mismatch');
assert(normalizeRating('love') === 'good' && normalizeRating('meh') === 'ok' && normalizeRating('dislike') === 'rough', 'Legacy rating normalization mismatch');
assert(normalizeGradeOpinion('sandbagged') === 'hard', 'Legacy grade opinion normalization mismatch');

const testReviews: BoulderReview[] = [
  { id: 'rev-1', boulder_id: 'st-1', user_id: 'u1', rating: 'good', grade_opinion: 'hard', created_at: '2026-10-10T10:00:00Z' },
  { id: 'rev-2', boulder_id: 'st-2', user_id: 'u1', rating: 'rough', grade_opinion: 'hard', created_at: '2026-10-11T10:00:00Z' }
];
const revAnalytics = computeReviewAnalytics(testReviews, statsBoulders, 'u1');
assert(revAnalytics.totalReviews === 2 && revAnalytics.tendency === 'tough', 'Scoped review analytics mismatch');
assert(revAnalytics.topCrowdPleasers.length === 1 && revAnalytics.topCrowdPleasers[0].boulder.id === 'st-1', 'Active boulder should appear in spotlight');
assert(revAnalytics.topRoughBoulders.length === 0, 'Archived boulder st-2 must be excluded from spotlight lists');

// 8D: resetStatus boundary & batch parity
const nowMs = new Date(2026, 9, 20, 12, 0, 0).getTime();
const day41 = new Date(2026, 8, 9, 0, 0, 0); // 41 days before Oct 20
const day42 = new Date(2026, 8, 8, 0, 0, 0); // 42 days before Oct 20
const fmtLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
assert(getBoulderAgeInfo(null, nowMs).isDueForReset === false && getBoulderAgeInfo(null, nowMs).formattedAge === '', 'Null date_added reset info mismatch');
assert(getBoulderAgeInfo(fmtLocal(day41), nowMs).isDueForReset === false && getBoulderAgeInfo(fmtLocal(day41), nowMs).ageDays === RESET_THRESHOLD_DAYS - 1, '41-day boulder must not be due');
assert(getBoulderAgeInfo(fmtLocal(day42), nowMs).isDueForReset === true && getBoulderAgeInfo(fmtLocal(day42), nowMs).weeksOld === 6, '42-day boulder must be due for reset');

const resetBoulders: Boulder[] = [
  { ...makeTestBoulder('rs-1', 'V3', 'Green'), area_id: 'area-a', date_added: fmtLocal(day41), is_archived: false },
  { ...makeTestBoulder('rs-2', 'V4', 'Blue'), area_id: 'area-a', date_added: fmtLocal(day42), is_archived: true }, // archived older boulder ignored!
  { ...makeTestBoulder('rs-3', 'V5', 'Red'), area_id: 'area-b', date_added: fmtLocal(day42), is_archived: false }
];
const areaAReset = getAreaResetInfo('area-a', resetBoulders, nowMs);
const areaBReset = getAreaResetInfo('area-b', resetBoulders, nowMs);
const resetMap = computeAreaResetInfoMap(resetBoulders, nowMs);
assert(areaAReset.isDueForReset === false && areaAReset.ageDays === 41, 'Archived boulder must not make area-a due for reset');
assert(areaBReset.isDueForReset === true && areaBReset.ageDays === 42, 'Active 42d boulder must make area-b due for reset');
assert(resetMap.get('area-a')?.ageDays === areaAReset.ageDays && resetMap.get('area-b')?.isDueForReset === areaBReset.isDueForReset, 'computeAreaResetInfoMap must match getAreaResetInfo');
console.log('✓ Stats engine, reviews, resetStatus, and domainUtils edge cases verified');

console.log('✓ All verification tests PASSED cleanly!');
