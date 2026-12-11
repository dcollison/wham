import { parseHashRoute, getHashForRoute } from '../src/hooks/useHashRoute';
import { computeClimberRating, computeClimberEloArc } from '../src/lib/ratingEngine';
import {
  METERS_PER_BOULDER,
  classifyTimeOfDayHour,
  computeLongestWeeklyStreak,
  computeVerticalHeight,
  computeWrappedData,
  parseAttemptTimestamp
} from '../src/lib/wrappedEngine';
import {
  INITIAL_AREAS,
  INITIAL_ATTEMPTS,
  INITIAL_BOULDERS,
  INITIAL_GYMS,
  INITIAL_PROFILES
} from '../src/lib/seedData';
import { Attempt, Boulder, Gym, GymArea, Profile } from '../src/types';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

console.log('--- 1. Testing Hash Routing for Wrapped Tab ---');
assert(parseHashRoute('#/wrapped').tab === 'wrapped', '#/wrapped should route to wrapped');
assert(parseHashRoute('#/recap').tab === 'wrapped', '#/recap should route to wrapped');
assert(parseHashRoute('#/rewind').tab === 'wrapped', '#/rewind should route to wrapped');
assert(getHashForRoute('wrapped') === '#/wrapped', 'getHashForRoute(wrapped) should be #/wrapped');
assert(parseHashRoute('#/stats').tab === 'stats', '#/stats must still route to stats');
console.log('✓ Hash routing verified');

console.log('--- 2. Testing Weekly Streak Edge Cases ---');
assert(computeLongestWeeklyStreak([]) === 0, 'Empty dates -> streak 0');
assert(computeLongestWeeklyStreak(['2026-08-05']) === 1, 'Single day -> streak 1');
assert(
  computeLongestWeeklyStreak(['2026-08-03', '2026-08-05', '2026-08-09']) === 1,
  'Multiple days in same Mon-Sun week -> streak 1'
);
// Sunday 2026-12-27 -> Monday 2026-12-28 (next week) -> Monday 2027-01-04 (week after, crosses year!)
assert(
  computeLongestWeeklyStreak(['2026-12-27', '2026-12-28', '2027-01-04']) === 3,
  'Consecutive weeks across New Year boundary -> streak 3'
);
// Gap of 1 week breaks streak
assert(
  computeLongestWeeklyStreak([
    '2026-07-06',
    '2026-07-13',
    // skip 2026-07-20
    '2026-07-27',
    '2026-08-03',
    '2026-08-10',
    '2026-08-17'
  ]) === 4,
  'Gap breaks run; longest run of 4 weeks detected'
);
console.log('✓ Weekly streak edge cases verified');

console.log('--- 3. Testing Vertical Height Landmarks ---');
const zeroHeight = computeVerticalHeight(0);
assert(zeroHeight.totalMeters === 0, '0 sends -> 0m');
assert(zeroHeight.shardMultiple === 0, '0 sends -> 0 Shards');

const height152 = computeVerticalHeight(152);
assert(height152.metersPerBoulder === 4.5, 'Meters per boulder must be 4.5');
assert(height152.totalMeters === 152 * METERS_PER_BOULDER, `Expected 684m, got ${height152.totalMeters}`);
assert(Math.abs(height152.shardMultiple - 2.21) < 0.02, `Expected ~2.21 Shards, got ${height152.shardMultiple}`);
assert(Math.abs(height152.burjMultiple - 0.83) < 0.02, `Expected ~0.83 Burj, got ${height152.burjMultiple}`);
assert(Math.abs(height152.everestPct - 7.7) < 0.2, `Expected ~7.7% Everest, got ${height152.everestPct}`);
console.log('✓ Vertical height calculations verified');

console.log('--- 4. Testing Timestamp Parsing & Time-of-Day Classification ---');
const dateOnly = parseAttemptTimestamp('2026-09-12');
assert(dateOnly !== null && !dateOnly.hasTime && dateOnly.hour === null, 'Bare YYYY-MM-DD must have hasTime=false');
const invalidTs = parseAttemptTimestamp('not-a-date');
assert(invalidTs === null, 'Invalid timestamp should parse as null');
assert(classifyTimeOfDayHour(8) === 'morning', '8am -> morning');
assert(classifyTimeOfDayHour(13) === 'lunch', '1pm -> lunch');
assert(classifyTimeOfDayHour(19) === 'evening', '7pm -> evening');
assert(classifyTimeOfDayHour(22) === 'late_night', '10pm -> late_night');
assert(classifyTimeOfDayHour(1) === 'late_night', '1am -> late_night');
console.log('✓ Timestamp & time-of-day helpers verified');

console.log('--- 5. Testing Controlled Synthetic Dataset (All 12 Sections, Individual & Crew) ---');
const gyms: Gym[] = [
  { id: 'g1', name: 'Bond' },
  { id: 'g2', name: 'Hub' }
];
const areas: GymArea[] = [
  { id: 'a1', gym_id: 'g1', name: 'Cave', sort_order: 1 },
  { id: 'a2', gym_id: 'g1', name: 'Slab', sort_order: 2 },
  { id: 'a3', gym_id: 'g2', name: 'Island', sort_order: 1 },
  { id: 'a_comp', gym_id: 'g1', name: 'Winter Series R1', sort_order: 3, is_comp_wall: true }
];
const climbers: Profile[] = [
  { id: 'u1', display_name: 'Alex', accent_color: '#E2A336' },
  { id: 'u2', display_name: 'Dale', accent_color: '#E07638' },
  { id: 'u3', display_name: 'Taiye', accent_color: '#2BB3C7' }
];

const boulders: Boulder[] = [
  // Bond Cave - Purple V2, V3, V4, V5
  { id: 'b1', gym_id: 'g1', area_id: 'a1', hold_colour: 'Purple', grade: 'V2', position_order: 1, date_added: '2026-08-01', is_archived: false },
  { id: 'b2', gym_id: 'g1', area_id: 'a1', hold_colour: 'Purple', grade: 'V3', position_order: 2, date_added: '2026-08-01', is_archived: false },
  { id: 'b3', gym_id: 'g1', area_id: 'a1', hold_colour: 'Purple', grade: 'V4', position_order: 3, date_added: '2026-08-10', is_archived: false },
  { id: 'b4', gym_id: 'g1', area_id: 'a1', hold_colour: 'Purple', grade: 'V5', position_order: 4, date_added: '2026-09-01', is_archived: false },
  // Bond Slab - Red V4 (kryptonite + heartbreaker archived!)
  { id: 'b5', gym_id: 'g1', area_id: 'a2', hold_colour: 'Red', grade: 'V4', position_order: 1, date_added: '2026-08-01', is_archived: true },
  { id: 'b6', gym_id: 'g1', area_id: 'a2', hold_colour: 'Red', grade: 'V3', position_order: 2, date_added: '2026-08-01', is_archived: false },
  // Hub Island - Blue V3, Green (legacy 'Mint') V4
  { id: 'b7', gym_id: 'g2', area_id: 'a3', hold_colour: 'Blue', grade: 'V3', position_order: 1, date_added: '2026-08-15', is_archived: false },
  { id: 'b8', gym_id: 'g2', area_id: 'a3', hold_colour: 'Mint', grade: 'V4', position_order: 2, date_added: '2026-09-05', is_archived: false },
  // Comp wall dummy boulder (MUST BE EXCLUDED)
  { id: 'b_comp', gym_id: 'g1', area_id: 'a_comp', hold_colour: 'Yellow', grade: 'V10+', position_order: 1, date_added: '2026-09-01', is_archived: false, is_comp: true, comp_number: 1 }
];

// Dates chosen on local Thursdays (2026-08-06 = Thu, 2026-08-13 = Thu, 2026-09-03 = Thu) and Sat (2026-08-22)
const attempts: Attempt[] = [
  // u1 Session 1: Thu 2026-08-06 at 18:30 local (baseline max = V3)
  { id: 'at1', boulder_id: 'b1', user_id: 'u1', status: 'flashed', attempt_count: 1, logged_at: '2026-08-06T18:30:00' },
  { id: 'at2', boulder_id: 'b2', user_id: 'u1', status: 'sent', attempt_count: 2, logged_at: '2026-08-06T18:45:00' },
  // u1 Session 2: Thu 2026-08-13 at 19:00 local (unlocks V4! + fails Red b5 archived 9 tries + fails Red b6 4 tries)
  { id: 'at3', boulder_id: 'b3', user_id: 'u1', status: 'flashed', attempt_count: 1, logged_at: '2026-08-13T19:00:00' },
  { id: 'at4', boulder_id: 'b5', user_id: 'u1', status: 'attempted', attempt_count: 9, logged_at: '2026-08-13T19:15:00' },
  { id: 'at5', boulder_id: 'b6', user_id: 'u1', status: 'attempted', attempt_count: 4, logged_at: '2026-08-13T19:30:00' },
  // u1 Session 3: Sat 2026-08-22 at 10:00 local at Hub (Blue b7 sent 3 tries)
  { id: 'at6', boulder_id: 'b7', user_id: 'u1', status: 'sent', attempt_count: 3, logged_at: '2026-08-22T10:00:00' },
  // u1 Session 4: Thu 2026-09-03 at 19:15 local at Bond (unlocks V5! Nemesis 7 tries on b4!)
  { id: 'at7', boulder_id: 'b4', user_id: 'u1', status: 'sent', attempt_count: 7, logged_at: '2026-09-03T19:15:00' },
  // u1 Comp boulder attempt (MUST BE IGNORED)
  { id: 'at_comp', boulder_id: 'b_comp', user_id: 'u1', status: 'flashed', attempt_count: 1, logged_at: '2026-09-03T19:45:00' },

  // u2 (Dale) shares b1, b2, b3, b4 with u1 AND climbs on 2026-08-06 and 2026-08-13 -> u1's Climbing Twin!
  { id: 'at8', boulder_id: 'b1', user_id: 'u2', status: 'flashed', attempt_count: 1, logged_at: '2026-08-06T18:35:00' },
  { id: 'at9', boulder_id: 'b2', user_id: 'u2', status: 'flashed', attempt_count: 1, logged_at: '2026-08-06T18:50:00' },
  { id: 'at10', boulder_id: 'b3', user_id: 'u2', status: 'sent', attempt_count: 3, logged_at: '2026-08-13T19:05:00' },
  { id: 'at11', boulder_id: 'b4', user_id: 'u2', status: 'sent', attempt_count: 5, logged_at: '2026-09-03T19:20:00' },
  { id: 'at12', boulder_id: 'b8', user_id: 'u2', status: 'flashed', attempt_count: 1, logged_at: '2026-09-10T19:00:00' },

  // u3 (Taiye) shares only b1 with u1
  { id: 'at13', boulder_id: 'b1', user_id: 'u3', status: 'sent', attempt_count: 2, logged_at: '2026-08-06T19:00:00' }
];

const refDate = new Date('2026-09-15T12:00:00');
const u1Wrapped = computeWrappedData({
  boulders,
  attempts,
  climbers,
  gyms,
  areas,
  mode: 'individual',
  userId: 'u1',
  referenceDate: refDate
});

// Section 1: Year in numbers (comp boulder excluded!)
assert(u1Wrapped.hasActivity, 'u1 must have activity');
assert(u1Wrapped.yearInNumbers.totalSends === 5, `Expected 5 sends, got ${u1Wrapped.yearInNumbers.totalSends}`);
assert(u1Wrapped.yearInNumbers.totalFlashes === 2, `Expected 2 flashes, got ${u1Wrapped.yearInNumbers.totalFlashes}`);
assert(u1Wrapped.yearInNumbers.totalTries === 1 + 2 + 1 + 9 + 4 + 3 + 7, `Expected 27 tries, got ${u1Wrapped.yearInNumbers.totalTries}`);
assert(u1Wrapped.yearInNumbers.sessionDaysCount === 4, `Expected 4 session days, got ${u1Wrapped.yearInNumbers.sessionDaysCount}`);
assert(u1Wrapped.yearInNumbers.longestWeeklyStreak === 3, `Expected 3-week streak (Aug 6, 13, 22), got ${u1Wrapped.yearInNumbers.longestWeeklyStreak}`);

// Section 2: Peak Form & Elo Arc parity with ratingEngine
const u1Rating = computeClimberRating('u1', attempts, boulders, climbers[0], refDate);
assert(u1Wrapped.peakForm.individualArc !== null, 'u1 must have individual Elo arc');
assert(
  u1Wrapped.peakForm.individualArc!.peakElo === u1Rating.peakElo,
  `Arc peakElo (${u1Wrapped.peakForm.individualArc!.peakElo}) must match ratingEngine (${u1Rating.peakElo})`
);
assert(
  u1Wrapped.peakForm.individualArc!.eloGainFromStartToPeak >= 0,
  'Elo gain from start to peak must be non-negative'
);

// Section 3: Hardest Send & Breakthroughs (V10+ comp boulder must NOT show!)
assert(u1Wrapped.gradeProgression.hardestSend?.grade === 'V5', `Expected V5 hardest send, got ${u1Wrapped.gradeProgression.hardestSend?.grade}`);
assert(u1Wrapped.gradeProgression.hardestFlash?.grade === 'V4', `Expected V4 hardest flash, got ${u1Wrapped.gradeProgression.hardestFlash?.grade}`);
assert(u1Wrapped.gradeProgression.baselineMaxGrade === 'V3', `Expected V3 baseline, got ${u1Wrapped.gradeProgression.baselineMaxGrade}`);
assert(
  u1Wrapped.gradeProgression.breakthroughGrades.map((b) => b.grade).join(',') === 'V4,V5',
  `Expected breakthroughs V4,V5, got ${u1Wrapped.gradeProgression.breakthroughGrades.map((b) => b.grade).join(',')}`
);

// Section 4: Biggest Single Session (Aug 6 has 2 sends: V2 flash + V3 send = 375 + 400 = 775 pts)
assert(u1Wrapped.biggestSession?.dateKey === '2026-08-06', `Expected Aug 6 biggest session, got ${u1Wrapped.biggestSession?.dateKey}`);
assert(u1Wrapped.biggestSession?.gymName === 'Bond', 'Biggest session gym should be Bond');
assert(u1Wrapped.biggestSession?.sendsCount === 2, 'Biggest session sends should be 2');
assert(u1Wrapped.biggestSession?.compPoints === 775, `Expected 775 comp pts, got ${u1Wrapped.biggestSession?.compPoints}`);

// Section 5: Monthly Comp & Podiums (refDate is 2026-09-15 -> Aug finalized, Sep live!)
assert(u1Wrapped.monthlyComp.monthsActive === 2, `Expected 2 active months, got ${u1Wrapped.monthlyComp.monthsActive}`);
assert(u1Wrapped.monthlyComp.totalCompPoints === 375 + 400 + 625 + 400 + 600, `Expected 2400 total comp pts, got ${u1Wrapped.monthlyComp.totalCompPoints}`);
assert(u1Wrapped.monthlyComp.bestMonth?.monthKey === '2026-08', `Expected Aug best month, got ${u1Wrapped.monthlyComp.bestMonth?.monthKey}`);
assert(u1Wrapped.monthlyComp.crowns === 1, `Expected 1 finalized crown (Aug 2026 only, Sep is live), got ${u1Wrapped.monthlyComp.crowns}`);
assert(u1Wrapped.monthlyComp.podiums === 1, `Expected 1 finalized podium (Aug 2026 only), got ${u1Wrapped.monthlyComp.podiums}`);
assert(
  u1Wrapped.monthlyComp.currentMonthStanding?.monthKey === '2026-09' &&
    u1Wrapped.monthlyComp.currentMonthStanding.rank === 2,
  `Expected live Sep standing #2 (u1 600 vs Dale 1225), got ${JSON.stringify(u1Wrapped.monthlyComp.currentMonthStanding)}`
);
assert(
  u1Wrapped.monthlyComp.monthlyHistory.find((m) => m.monthKey === '2026-09')?.isCurrent === true &&
    u1Wrapped.monthlyComp.monthlyHistory.find((m) => m.monthKey === '2026-08')?.isCurrent === false,
  'isCurrent must be determined relative to referenceDate'
);

// Section 6: Hold Colour DNA
assert(u1Wrapped.holdColorDna.signature?.color === 'Purple', `Expected Purple signature, got ${u1Wrapped.holdColorDna.signature?.color}`);
assert(u1Wrapped.holdColorDna.signature?.sendSharePct === 80, `Expected 80% Purple share (4/5), got ${u1Wrapped.holdColorDna.signature?.sendSharePct}`);
assert(u1Wrapped.holdColorDna.kryptonite?.color === 'Red', `Expected Red kryptonite (0% send rate), got ${u1Wrapped.holdColorDna.kryptonite?.color}`);

// Section 7: Home Turf
assert(u1Wrapped.homeTurf.topGym?.gymName === 'Bond', 'Expected Bond top gym');
assert(u1Wrapped.homeTurf.topGym?.visitDays === 3, `Expected 3 Bond visit days, got ${u1Wrapped.homeTurf.topGym?.visitDays}`);
assert(u1Wrapped.homeTurf.topArea?.areaName === 'Slab' || u1Wrapped.homeTurf.topArea?.areaName === 'Cave', 'Top area must be valid Bond area');
// Slab has 9+4=13 tries, Cave has 1+2+1+7=11 tries -> Slab has most tries!
assert(u1Wrapped.homeTurf.topArea?.areaName === 'Slab', `Expected Slab top area (13 tries vs Cave 11), got ${u1Wrapped.homeTurf.topArea?.areaName}`);

// Section 8: Session Rhythm (3 Thursdays at evening, 1 Saturday morning)
assert(u1Wrapped.sessionRhythm.favouriteDay?.name === 'Thursday', `Expected Thursday fav day, got ${u1Wrapped.sessionRhythm.favouriteDay?.name}`);
assert(u1Wrapped.sessionRhythm.timeOfDayVibe?.bucket === 'evening', `Expected evening vibe, got ${u1Wrapped.sessionRhythm.timeOfDayVibe?.bucket}`);
assert(u1Wrapped.sessionRhythm.rhythmHeadline === 'Thursday Night Regular', `Unexpected headline: ${u1Wrapped.sessionRhythm.rhythmHeadline}`);

// Section 9: Flash vs Grinder Split (5 sends: 2 flash = 40%, 2 quick (2t, 3t) = 40%, 1 grinder (7t) = 20%, avg = (1+2+1+3+7)/5 = 2.8)
assert(u1Wrapped.flashVsGrinder.flashPct === 40, `Expected 40% flash, got ${u1Wrapped.flashVsGrinder.flashPct}`);
assert(u1Wrapped.flashVsGrinder.quickSendPct === 40, `Expected 40% quick, got ${u1Wrapped.flashVsGrinder.quickSendPct}`);
assert(u1Wrapped.flashVsGrinder.grinderPct === 20, `Expected 20% grinder, got ${u1Wrapped.flashVsGrinder.grinderPct}`);
assert(u1Wrapped.flashVsGrinder.avgAttemptsPerSend === 2.8, `Expected 2.8 avg tries/send, got ${u1Wrapped.flashVsGrinder.avgAttemptsPerSend}`);

// Section 10: Ultimate Nemesis & Heartbreaker
assert(u1Wrapped.nemesisAndHeartbreaker.nemesis?.boulder.id === 'b4', 'Nemesis must be b4 (7 tries sent)');
assert(u1Wrapped.nemesisAndHeartbreaker.nemesis?.attemptCount === 7, 'Nemesis tries must be 7');
assert(u1Wrapped.nemesisAndHeartbreaker.heartbreaker?.boulder.id === 'b5', 'Heartbreaker must be archived b5 (9 tries unsent)');
assert(u1Wrapped.nemesisAndHeartbreaker.heartbreaker?.isArchived === true, 'Heartbreaker must flag isArchived=true');

// Section 11: Vertical Height
assert(u1Wrapped.verticalHeight.totalMeters === 5 * 4.5, `Expected 22.5m, got ${u1Wrapped.verticalHeight.totalMeters}`);

// Section 12: Climbing Twin (Dale shares 4 boulders + 3 session days)
assert(u1Wrapped.climbingTwin.topTwin?.climber.id === 'u2', `Expected Dale as twin, got ${u1Wrapped.climbingTwin.topTwin?.climber.display_name}`);
assert(u1Wrapped.climbingTwin.topTwin?.sharedBouldersSent === 4, `Expected 4 shared boulders, got ${u1Wrapped.climbingTwin.topTwin?.sharedBouldersSent}`);
assert(u1Wrapped.climbingTwin.topTwin?.sharedSessionDays === 3, `Expected 3 shared session days, got ${u1Wrapped.climbingTwin.topTwin?.sharedSessionDays}`);

// Verify Crew Mode on the same synthetic dataset!
const crewWrapped = computeWrappedData({
  boulders,
  attempts,
  climbers,
  gyms,
  areas,
  mode: 'crew',
  referenceDate: refDate
});

assert(crewWrapped.mode === 'crew' && crewWrapped.hasActivity, 'Crew mode must have activity');
assert(crewWrapped.yearInNumbers.totalSends === 11, `Expected 11 crew sends (5+5+1), got ${crewWrapped.yearInNumbers.totalSends}`);
assert(crewWrapped.yearInNumbers.uniqueBouldersSent === 6, `Expected 6 unique boulders sent, got ${crewWrapped.yearInNumbers.uniqueBouldersSent}`);
assert(crewWrapped.peakForm.crewArcs.length === 3, 'All 3 crew climbers should have Elo arcs');
assert(crewWrapped.climbingTwin.inseparableDuo !== null, 'Crew inseparable duo must be computed');
assert(
  crewWrapped.climbingTwin.inseparableDuo!.sharedBouldersSent === 4,
  `Expected duo with 4 shared boulders, got ${crewWrapped.climbingTwin.inseparableDuo!.sharedBouldersSent}`
);
assert(crewWrapped.climbingTwin.fullCrewSessionDays === 1, `Expected 1 full-crew session day (Aug 6), got ${crewWrapped.climbingTwin.fullCrewSessionDays}`);
assert(crewWrapped.climbingTwin.mostPopularBoulder?.boulder.id === 'b1', 'Most popular crew boulder must be b1 (sent by all 3)');
assert(
  crewWrapped.holdColorDna.breakdown.some((c) => c.color === 'Green'),
  'Legacy Mint hold color must normalize to Green'
);
assert(
  crewWrapped.nemesisAndHeartbreaker.crewCombinedNemesis?.boulder.id === 'b4' &&
    crewWrapped.nemesisAndHeartbreaker.crewCombinedNemesis?.totalTries === 12,
  'Crew combined nemesis must be b4 (7 + 5 = 12 tries)'
);
console.log('✓ Controlled synthetic tests (all 12 sections, Individual + Crew) verified');

console.log('--- 6. Testing Edge Cases (Empty, Unsent-Only, All-Flash, Single-Color, Single-Climber) ---');
// 6A: Empty data
const emptyWrapped = computeWrappedData({
  boulders: [],
  attempts: [],
  climbers,
  gyms,
  areas,
  mode: 'individual',
  userId: 'u1',
  referenceDate: refDate
});
assert(!emptyWrapped.hasActivity, 'Empty dataset -> hasActivity=false');
assert(emptyWrapped.yearInNumbers.totalSends === 0 && emptyWrapped.verticalHeight.totalMeters === 0, 'Empty dataset -> 0 sends & 0m');
assert(emptyWrapped.peakForm.individualArc?.peakElo === null, 'Empty dataset -> null peakElo');

// 6B: Unsent-only climber (0 sends, 1 archived heartbreaker)
const unsentOnly = computeWrappedData({
  boulders: [boulders[4]],
  attempts: [{ id: 'u_att', boulder_id: 'b5', user_id: 'u3', status: 'attempted', attempt_count: 6, logged_at: '2026-09-01' }],
  climbers: [climbers[2]],
  gyms,
  areas,
  mode: 'individual',
  userId: 'u3',
  referenceDate: refDate
});
assert(unsentOnly.hasActivity, 'Unsent-only climber has activity');
assert(unsentOnly.yearInNumbers.totalSends === 0, '0 sends');
assert(unsentOnly.yearInNumbers.totalTries === 6, '6 tries');
assert(unsentOnly.nemesisAndHeartbreaker.nemesis === null, 'No nemesis sent');
assert(unsentOnly.nemesisAndHeartbreaker.heartbreaker?.boulder.id === 'b5', 'Heartbreaker still populated');
assert(unsentOnly.sessionRhythm.timeOfDayVibe === null, 'Date-only attempt must not invent time-of-day vibe');
assert(unsentOnly.climbingTwin.topTwin === null, 'Single-climber crew has null twin');

// 6C: All-flash single-color climber
const allFlash = computeWrappedData({
  boulders: [boulders[0], boulders[1]],
  attempts: [
    { id: 'f1', boulder_id: 'b1', user_id: 'u1', status: 'flashed', attempt_count: 1, logged_at: '2026-09-01T09:00:00' },
    { id: 'f2', boulder_id: 'b2', user_id: 'u1', status: 'flashed', attempt_count: 1, logged_at: '2026-09-01T09:15:00' }
  ],
  climbers: [climbers[0]],
  gyms,
  areas,
  mode: 'individual',
  userId: 'u1',
  referenceDate: refDate
});
assert(allFlash.flashVsGrinder.flashPct === 100, '100% flash rate');
assert(allFlash.nemesisAndHeartbreaker.nemesis === null, 'All-flash climber has null nemesis');
assert(allFlash.holdColorDna.signature?.color === 'Purple', 'Single color is signature');
assert(allFlash.holdColorDna.kryptonite === null, 'Single color must NOT also be kryptonite');

// 6D: Archived heartbreaker tie-break preference (equal tries: archived beats active)
const tieHeartbreaker = computeWrappedData({
  boulders: [boulders[4], boulders[5]], // b5 is archived, b6 is active
  attempts: [
    { id: 'h1', boulder_id: 'b6', user_id: 'u1', status: 'attempted', attempt_count: 5, logged_at: '2026-09-01T19:00:00' },
    { id: 'h2', boulder_id: 'b5', user_id: 'u1', status: 'attempted', attempt_count: 5, logged_at: '2026-09-01T19:10:00' }
  ],
  climbers: [climbers[0]],
  gyms,
  areas,
  mode: 'individual',
  userId: 'u1',
  referenceDate: refDate
});
assert(
  tieHeartbreaker.nemesisAndHeartbreaker.heartbreaker?.boulder.id === 'b5',
  'On equal unsent tries, archived boulder should win Heartbreaker'
);

// 6E: Legacy/DB 'untried' records must be ignored completely (no phantom tries/sessions/heartbreaker)
const untriedOnly = computeWrappedData({
  boulders: [boulders[0], boulders[4]],
  attempts: [
    {
      id: 'ut1',
      boulder_id: 'b5',
      user_id: 'u1',
      status: 'untried' as unknown as Attempt['status'],
      attempt_count: 0,
      logged_at: '2026-09-02T18:00:00'
    }
  ],
  climbers: [climbers[0]],
  gyms,
  areas,
  mode: 'individual',
  userId: 'u1',
  referenceDate: refDate
});
assert(!untriedOnly.hasActivity, 'Untried-only records must yield hasActivity=false');
assert(untriedOnly.yearInNumbers.totalTries === 0, 'Untried records must add 0 tries');
assert(untriedOnly.nemesisAndHeartbreaker.heartbreaker === null, 'Untried record must not become Heartbreaker');

// 6F: Timezone-offset timestamp crossing UTC midnight must NOT create duplicate ghost Elo arc point
const tzArc = computeClimberEloArc(
  'u1',
  [
    {
      id: 'tz1',
      boulder_id: 'b3',
      user_id: 'u1',
      status: 'flashed',
      attempt_count: 1,
      logged_at: '2026-08-06T20:00:00-05:00' // 2026-08-07T01:00:00Z in UTC
    }
  ],
  [boulders[2]],
  refDate
);
assert(tzArc.points.length === 1, `Expected 1 Elo arc point for 1 send across TZ midnight, got ${tzArc.points.length}`);
assert(tzArc.points[0].isPeak === true, 'Single send arc point must be marked isPeak=true');

// 6G: Multi-color all-flash climber must NOT get a fake 1.0-try Kryptonite color
const allFlashMultiColor = computeWrappedData({
  boulders: [boulders[0], boulders[1], boulders[6]], // Purple x2, Blue x1
  attempts: [
    { id: 'af1', boulder_id: 'b1', user_id: 'u1', status: 'flashed', attempt_count: 1, logged_at: '2026-09-01T18:00:00' },
    { id: 'af2', boulder_id: 'b2', user_id: 'u1', status: 'flashed', attempt_count: 1, logged_at: '2026-09-01T18:10:00' },
    { id: 'af3', boulder_id: 'b7', user_id: 'u1', status: 'flashed', attempt_count: 1, logged_at: '2026-09-01T18:20:00' }
  ],
  climbers: [climbers[0]],
  gyms,
  areas,
  mode: 'individual',
  userId: 'u1',
  referenceDate: refDate
});
assert(allFlashMultiColor.holdColorDna.signature?.color === 'Purple', 'Purple is signature');
assert(
  allFlashMultiColor.holdColorDna.kryptonite === null,
  '100%-flashed secondary color (1.0 avg tries) must NOT be called Kryptonite'
);

// 6H: 4 climbers all flashing a boulder on try #1 must NOT trigger crewCombinedNemesis
const fourClimbers: Profile[] = [
  ...climbers,
  { id: 'u4', display_name: 'Euan', accent_color: '#8868E8' }
];
const allFlashCrew = computeWrappedData({
  boulders: [boulders[0]],
  attempts: fourClimbers.map((c, idx) => ({
    id: `cf-${idx}`,
    boulder_id: 'b1',
    user_id: c.id,
    status: 'flashed' as const,
    attempt_count: 1,
    logged_at: '2026-09-01T18:00:00'
  })),
  climbers: fourClimbers,
  gyms,
  areas,
  mode: 'crew',
  referenceDate: refDate
});
assert(
  allFlashCrew.nemesisAndHeartbreaker.crewCombinedNemesis === null,
  'Boulder flashed on try 1 by 4 climbers must NOT be crewCombinedNemesis'
);

// 6I: Crew Heartbreaker distinguishes partially-sent vs completely-unsent boulder
const partialHeartbreakerCrew = computeWrappedData({
  boulders: [boulders[4]], // archived b5
  attempts: [
    { id: 'ph1', boulder_id: 'b5', user_id: 'u1', status: 'sent', attempt_count: 2, logged_at: '2026-08-10T18:00:00' },
    { id: 'ph2', boulder_id: 'b5', user_id: 'u2', status: 'attempted', attempt_count: 6, logged_at: '2026-08-12T18:00:00' }
  ],
  climbers: [climbers[0], climbers[1]],
  gyms,
  areas,
  mode: 'crew',
  referenceDate: refDate
});
assert(
  partialHeartbreakerCrew.nemesisAndHeartbreaker.heartbreaker?.wasCompletelyUnsentByCrew === false,
  'Crew heartbreaker sent by another crewmate must set wasCompletelyUnsentByCrew=false'
);
assert(
  crewWrapped.nemesisAndHeartbreaker.heartbreaker?.wasCompletelyUnsentByCrew === true,
  'Crew heartbreaker unsent by entire crew must set wasCompletelyUnsentByCrew=true'
);

console.log('✓ Edge cases verified');

console.log('--- 7. Testing Real Seed Data (Alex, Dale, Taiye, Euan + Crew Wrapped) ---');
const seedRef = new Date('2026-12-11T12:00:00Z');
for (const profile of INITIAL_PROFILES) {
  const wrapped = computeWrappedData({
    boulders: INITIAL_BOULDERS,
    attempts: INITIAL_ATTEMPTS,
    climbers: INITIAL_PROFILES,
    gyms: INITIAL_GYMS,
    areas: INITIAL_AREAS,
    mode: 'individual',
    userId: profile.id,
    referenceDate: seedRef
  });
  const rating = computeClimberRating(profile.id, INITIAL_ATTEMPTS, INITIAL_BOULDERS, profile, seedRef);
  const arc = computeClimberEloArc(profile.id, INITIAL_ATTEMPTS, INITIAL_BOULDERS, seedRef);

  assert(wrapped.hasActivity, `${profile.display_name} must have activity in seedData`);
  assert(
    arc.peakElo === rating.peakElo,
    `${profile.display_name}: arc.peakElo (${arc.peakElo}) !== rating.peakElo (${rating.peakElo})`
  );
  assert(wrapped.yearInNumbers.totalSends > 0, `${profile.display_name} must have >0 sends`);
  assert(wrapped.holdColorDna.signature !== null, `${profile.display_name} must have signature hold color`);
  assert(wrapped.homeTurf.topGym !== null && wrapped.homeTurf.topArea !== null, `${profile.display_name} must have home turf`);
  assert(wrapped.climbingTwin.topTwin !== null, `${profile.display_name} must have a climbing twin`);
  console.log(
    `  ${profile.display_name}: ${wrapped.yearInNumbers.totalSends} sends | Peak Elo ${arc.peakElo} (+${arc.eloGainFromStartToPeak}) | Hardest ${wrapped.gradeProgression.hardestSend?.grade} | Sig ${wrapped.holdColorDna.signature?.color} (${wrapped.holdColorDna.signature?.sendSharePct}%) | ~${wrapped.verticalHeight.totalMeters}m | Twin: ${wrapped.climbingTwin.topTwin?.climber.display_name}`
  );
}

const seedCrew = computeWrappedData({
  boulders: INITIAL_BOULDERS,
  attempts: INITIAL_ATTEMPTS,
  climbers: INITIAL_PROFILES,
  gyms: INITIAL_GYMS,
  areas: INITIAL_AREAS,
  mode: 'crew',
  referenceDate: seedRef
});
assert(seedCrew.hasActivity && seedCrew.yearInNumbers.totalSends > 0, 'Seed Crew Wrapped must have sends');
assert(seedCrew.peakForm.crewLeader !== null, 'Seed Crew Wrapped must have Elo leader');
assert(seedCrew.climbingTwin.inseparableDuo !== null, 'Seed Crew Wrapped must have inseparable duo');
console.log(
  `  CREW: ${seedCrew.yearInNumbers.totalSends} sends (~${seedCrew.verticalHeight.totalMeters}m, ${seedCrew.verticalHeight.shardMultiple}x Shard) | Duo: ${seedCrew.climbingTwin.inseparableDuo!.climberA.display_name} & ${seedCrew.climbingTwin.inseparableDuo!.climberB.display_name} (${seedCrew.climbingTwin.inseparableDuo!.sharedBouldersSent} shared)`
);

console.log('✓ All Wham Wrapped tests PASSED cleanly!');
