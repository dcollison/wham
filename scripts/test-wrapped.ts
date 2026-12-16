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
  STORY_CARD_HEIGHT,
  STORY_CARD_WIDTH,
  STORY_SAFE_BOTTOM_Y,
  STORY_SAFE_TOP_Y,
  buildStoryCardModel,
  buildStoryFilename,
  buildStoryVideoFilename,
  getContrastingInkColor,
  hexToRgba,
  renderWrappedStoryFrame,
  renderWrappedStoryToCanvas,
  sanitizeAccentHex,
  shareStoryFile
} from '../src/lib/wrappedStoryCard';
import {
  STORY_ANIMATION_SETTLE_MS,
  STORY_VIDEO_DURATION_MS,
  clamp01,
  computeSparklinePeakPop,
  computeStoryAnimationState,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  easeOutQuart,
  getPolylineVertexFraction,
  interpolateNumericDisplay,
  samplePolyline
} from '../src/lib/wrappedAnimation';
import {
  MP4_MIME_CANDIDATES,
  canRecordAnimatedStoryVideo,
  getSupportedStoryVideoMimeType,
  getVideoFilenameForModel,
  supportsWebCodecsVideoEncoding
} from '../src/lib/wrappedStoryVideo';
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

console.log('--- 8. Testing Instagram Story Summary Card Model & Edge Cases ---');
assert(STORY_CARD_WIDTH === 1080 && STORY_CARD_HEIGHT === 1920, 'Story card dimensions must be 1080x1920 (9:16)');

// Accent hex & rgba helpers
assert(sanitizeAccentHex('#e2a336') === '#E2A336', '6-digit hex should normalize uppercase');
assert(sanitizeAccentHex('#abc') === '#AABBCC', '3-digit hex should expand cleanly');
assert(sanitizeAccentHex('not-a-hex') === '#F59E0B', 'Invalid hex must fall back to Wham Amber');
assert(sanitizeAccentHex(null) === '#F59E0B', 'Null hex must fall back to Wham Amber');
assert(hexToRgba('#F59E0B', 0.5) === 'rgba(245, 158, 11, 0.5)', 'hexToRgba must convert accurately');
assert(hexToRgba('#F59E0B', 2) === 'rgba(245, 158, 11, 1)', 'hexToRgba must clamp alpha <= 1');
assert(hexToRgba('#F59E0B', -1) === 'rgba(245, 158, 11, 0)', 'hexToRgba must clamp alpha >= 0');

// Contrasting ink helper (WCAG luminance for bright vs dark custom accents)
assert(getContrastingInkColor('#F59E0B') === '#080A0F', 'Amber accent must use dark carbon ink');
assert(getContrastingInkColor('#88B832') === '#080A0F', 'Electric Lime accent must use dark carbon ink');
assert(getContrastingInkColor('#1E293B') === '#FFFFFF', 'Dark slate accent must switch to white ink');
assert(getContrastingInkColor('#4C1D95') === '#FFFFFF', 'Deep violet accent must switch to white ink');
assert(getContrastingInkColor('#000') === '#FFFFFF', '3-digit black hex must switch to white ink');

// Filename slug builder
assert(buildStoryFilename('crew', 'Ignored') === 'wham-wrapped-crew.png', 'Crew filename must be wham-wrapped-crew.png');
assert(buildStoryFilename('individual', 'Alex') === 'wham-wrapped-alex.png', 'Simple climber name filename');
assert(buildStoryFilename('individual', '  Dale O\'Brien!  ') === 'wham-wrapped-dale-o-brien.png', 'Special characters sanitized in filename');
assert(buildStoryFilename('individual', '   ') === 'wham-wrapped.png', 'Blank name falls back to wham-wrapped.png');

const assertCleanStoryModel = (label: string, model: ReturnType<typeof buildStoryCardModel>) => {
  const serialized = JSON.stringify(model);
  assert(!serialized.includes('NaN'), `${label}: story card model must not contain NaN`);
  assert(!serialized.includes('undefined'), `${label}: story card model must not contain undefined`);
  assert(!serialized.includes('Infinity'), `${label}: story card model must not contain Infinity`);
  assert(model.kpis.length === 4, `${label}: must have 4 KPIs`);
  assert(model.dnaTiles.length === 4, `${label}: must have 4 DNA tiles`);
  assert(
    !model.dnaTiles.some((t) => t.label === 'HOME TURF' || t.label === 'CLIMBING TWIN'),
    `${label}: must not include HOME TURF or CLIMBING TWIN tiles`
  );
  assert(
    model.dnaTiles[2].label === 'SEND RATE' && model.dnaTiles[3].label === 'BIGGEST SESSION',
    `${label}: last two DNA tiles must be SEND RATE and BIGGEST SESSION`
  );
  assert(model.title.length > 0 && model.subtitle.length > 0, `${label}: must have title and subtitle`);
};

// Synthetic Individual Story Model
const u1Story = buildStoryCardModel(u1Wrapped, '#E2A336');
assertCleanStoryModel('u1Story', u1Story);
assert(u1Story.mode === 'individual', 'u1Story mode must be individual');
assert(u1Story.title === "Alex's Wrapped", `Unexpected title: ${u1Story.title}`);
assert(u1Story.kpis[0].value === '5', `Expected 5 sends KPI, got ${u1Story.kpis[0].value}`);
assert(u1Story.kpis[1].value === '2', `Expected 2 flashes KPI, got ${u1Story.kpis[1].value}`);
assert(u1Story.kpis[2].value === 'V5', `Expected V5 hardest send KPI, got ${u1Story.kpis[2].value}`);
assert(u1Story.kpis[3].label === 'PEAK 60D ELO', `Expected Peak Elo 4th KPI, got ${u1Story.kpis[3].label}`);
assert(u1Story.highlight.kind === 'elo_arc' && u1Story.highlight.points.length >= 2, 'u1Story should feature Elo arc highlight');
assert(u1Story.dnaTiles[0].label === 'SIGNATURE HOLD' && u1Story.dnaTiles[0].value === 'Purple' && u1Story.dnaTiles[0].holdColor === 'Purple', 'u1Story signature hold must be Purple');
assert(u1Story.dnaTiles[1].label === 'VERTICAL CLIMBED' && u1Story.dnaTiles[1].value === '~22.5m', 'u1Story vertical climbed tile must be ~22.5m');
assert(u1Story.dnaTiles[2].label === 'SEND RATE' && u1Story.dnaTiles[2].value === '71%', `Expected 71% send rate, got ${u1Story.dnaTiles[2].value}`);
assert(u1Story.dnaTiles[3].label === 'BIGGEST SESSION' && u1Story.dnaTiles[3].value === '2 Sends', `Expected 2 Sends biggest session, got ${u1Story.dnaTiles[3].value}`);

// Synthetic Crew Story Model
const crewStory = buildStoryCardModel(crewWrapped, '#2BB3C7');
assertCleanStoryModel('crewStory', crewStory);
assert(crewStory.mode === 'crew', 'crewStory mode must be crew');
assert(crewStory.accentColor === '#F59E0B', 'Crew story card always uses Wham Amber accent');
assert(crewStory.title === 'Crew Wrapped', `Unexpected crew title: ${crewStory.title}`);
assert(crewStory.kpis[0].value === '11', `Expected 11 crew sends KPI, got ${crewStory.kpis[0].value}`);
assert(crewStory.highlight.kind === 'spotlight' && crewStory.highlight.kicker === 'INSEPARABLE CLIMBING DUO', 'Crew story should spotlight inseparable duo');

// Edge cases: empty, unsent-only, single-climber all-flash, Bee hold color
const emptyStory = buildStoryCardModel(emptyWrapped);
assertCleanStoryModel('emptyStory', emptyStory);
assert(emptyStory.kpis[2].value === '—', 'Empty story hardest send must be —');
assert(emptyStory.dnaTiles[2].value === '—' && emptyStory.dnaTiles[3].value === '—', 'Empty story Send Rate & Biggest Session must be —');

const unsentStory = buildStoryCardModel(unsentOnly);
assertCleanStoryModel('unsentStory', unsentStory);
assert(unsentStory.kpis[0].value === '0', 'Unsent-only sends KPI must be 0');
assert(unsentStory.kpis[2].value === '—', 'Unsent-only hardest send must be —');
assert(unsentStory.kpis[3].label === 'SESSION DAYS', 'Unsent-only without Elo should fall back to SESSION DAYS');
assert(unsentStory.dnaTiles[0].value === '—', 'Unsent-only signature hold must be —');
assert(unsentStory.dnaTiles[2].value === '0%', `Unsent-only send rate must be 0%, got ${unsentStory.dnaTiles[2].value}`);
assert(unsentStory.dnaTiles[3].value.includes('Tr'), `Unsent-only biggest session must show tries, got ${unsentStory.dnaTiles[3].value}`);

const allFlashStory = buildStoryCardModel(allFlash);
assertCleanStoryModel('allFlashStory', allFlashStory);
assert(allFlashStory.kpis[1].sublabel === '100% flash rate', `Expected 100% flash rate, got ${allFlashStory.kpis[1].sublabel}`);
assert(allFlashStory.highlight.kind === 'spotlight', 'Single Elo point should fall back cleanly from elo_arc to spotlight');
assert(allFlashStory.dnaTiles[1].label === 'VERTICAL CLIMBED', 'Second DNA tile should be VERTICAL CLIMBED');

// Bee hold color story card check
const beeWrapped = computeWrappedData({
  boulders: [
    { id: 'b_bee', gym_id: 'g1', area_id: 'a1', hold_colour: 'Bee', grade: 'V4', position_order: 1, date_added: '2026-09-01', is_archived: false }
  ],
  attempts: [
    { id: 'at_bee', boulder_id: 'b_bee', user_id: 'u1', status: 'flashed', attempt_count: 1, logged_at: '2026-09-01T18:00:00' }
  ],
  climbers: [climbers[0]],
  gyms,
  areas,
  mode: 'individual',
  userId: 'u1',
  referenceDate: refDate
});
const beeStory = buildStoryCardModel(beeWrapped, '#E2A336');
assertCleanStoryModel('beeStory', beeStory);
assert(beeStory.dnaTiles[0].holdColor === 'Bee' && beeStory.dnaTiles[0].value === 'Bee', 'Bee signature hold must preserve Bee color');

// Real seed data story models (all 4 climbers + Crew)
for (const profile of INITIAL_PROFILES) {
  const w = computeWrappedData({
    boulders: INITIAL_BOULDERS,
    attempts: INITIAL_ATTEMPTS,
    climbers: INITIAL_PROFILES,
    gyms: INITIAL_GYMS,
    areas: INITIAL_AREAS,
    mode: 'individual',
    userId: profile.id,
    referenceDate: seedRef
  });
  const s = buildStoryCardModel(w, profile.accent_color || undefined);
  assertCleanStoryModel(`seed:${profile.display_name}`, s);
}
const seedCrewStory = buildStoryCardModel(seedCrew);
assertCleanStoryModel('seed:crew', seedCrewStory);

// Verify Canvas 2D drawing across all variants with finite-geometry & save/restore assertions
function verifyCanvasRender(label: string, model: ReturnType<typeof buildStoryCardModel>): void {
  let saveDepth = 0;
  let drawCalls = 0;
  let currentFontSize = 24;
  const assertFinite = (name: string, ...nums: number[]) => {
    for (const n of nums) {
      if (!Number.isFinite(n)) {
        throw new Error(`${label}: non-finite number in ${name}: ${nums.join(', ')}`);
      }
    }
  };
  const mockGradient = {
    addColorStop: (offset: number, color: string) => {
      assertFinite('addColorStop', offset);
      assert(offset >= 0 && offset <= 1 && typeof color === 'string', `${label}: invalid color stop`);
    }
  };
  const mockCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    set font(v: string) {
      const m = /(\d+(?:\.\d+)?)px/.exec(v);
      if (m) currentFontSize = Number(m[1]);
    },
    save: () => {
      saveDepth += 1;
    },
    restore: () => {
      saveDepth -= 1;
      assert(saveDepth >= 0, `${label}: unbalanced ctx.restore()`);
    },
    translate: (x: number, y: number) => assertFinite('translate', x, y),
    scale: (x: number, y: number) => assertFinite('scale', x, y),
    setLineDash: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: (x: number, y: number) => assertFinite('moveTo', x, y),
    lineTo: (x: number, y: number) => assertFinite('lineTo', x, y),
    arcTo: (x1: number, y1: number, x2: number, y2: number, r: number) => {
      assertFinite('arcTo', x1, y1, x2, y2, r);
      assert(r >= 0, `${label}: negative arcTo radius ${r}`);
    },
    arc: (x: number, y: number, r: number, start: number, end: number) => {
      assertFinite('arc', x, y, r, start, end);
      assert(r >= 0, `${label}: negative arc radius ${r}`);
    },
    fill: () => {
      drawCalls += 1;
    },
    stroke: () => {
      drawCalls += 1;
    },
    fillRect: (x: number, y: number, w: number, h: number) => {
      assertFinite('fillRect', x, y, w, h);
      drawCalls += 1;
    },
    fillText: (text: string, x: number, y: number) => {
      assertFinite('fillText', x, y);
      assert(typeof text === 'string' && !text.includes('NaN'), `${label}: invalid fillText "${text}"`);
      assert(
        y >= STORY_SAFE_TOP_Y && y <= STORY_SAFE_BOTTOM_Y,
        `${label}: fillText "${text}" at y=${y} violates Instagram Story safe zone [${STORY_SAFE_TOP_Y}, ${STORY_SAFE_BOTTOM_Y}]`
      );
      drawCalls += 1;
    },
    measureText: (text: string) => ({ width: text.length * currentFontSize * 0.6 }),
    createLinearGradient: (x0: number, y0: number, x1: number, y1: number) => {
      assertFinite('createLinearGradient', x0, y0, x1, y1);
      return mockGradient;
    },
    createRadialGradient: (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => {
      assertFinite('createRadialGradient', x0, y0, r0, x1, y1, r1);
      assert(r0 >= 0 && r1 >= 0, `${label}: negative radial gradient radius`);
      return mockGradient;
    }
  };

  const mockCanvas = {
    width: 0,
    height: 0,
    getContext: (type: string) => (type === '2d' ? mockCtx : null)
  } as unknown as HTMLCanvasElement;

  renderWrappedStoryToCanvas(mockCanvas, model);
  assert(mockCanvas.width === STORY_CARD_WIDTH && mockCanvas.height === STORY_CARD_HEIGHT, `${label}: canvas dimensions must be 1080x1920`);
  assert(saveDepth === 0, `${label}: ctx.save/restore unbalanced (depth=${saveDepth})`);
  assert(drawCalls > 40, `${label}: expected substantial draw calls, got ${drawCalls}`);
}

verifyCanvasRender('u1Story', u1Story);
verifyCanvasRender('crewStory', crewStory);
verifyCanvasRender('emptyStory', emptyStory);
verifyCanvasRender('unsentStory', unsentStory);
verifyCanvasRender('allFlashStory', allFlashStory);
verifyCanvasRender('beeStory', beeStory);
verifyCanvasRender('seedCrewStory', seedCrewStory);

// Stress-test extremely long names/labels on Canvas truncation & font fitting
const longNameStory = {
  ...u1Story,
  title: "Bartholomew-Alexander-Maximilian-Wellington's Wrapped",
  subtitle: 'A very very very long subtitle that must truncate cleanly without overflowing the 1080px canvas margins',
  dateSpanLabel: 'JANUARY 2025 – DECEMBER 2026'
};
verifyCanvasRender('longNameStory', longNameStory);

// Stress-test dark custom accent + spotlight without secondaryLine
const darkSpotlightStory = {
  ...allFlashStory,
  accentColor: '#4C1D95',
  highlight: {
    kind: 'spotlight' as const,
    kicker: 'BIGGEST SINGLE SESSION',
    headline: 'Bond',
    subline: '1 Sept · 2 flashes · Top V3',
    secondaryLine: null,
    metricValue: '2',
    metricLabel: 'SENDS'
  }
};
verifyCanvasRender('darkSpotlightStory', darkSpotlightStory);

// Verify Web Share API sends files-only payload (no text/title that hides Instagram/Save Image on iOS)
(async () => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    let capturedPayload: ShareData | null = null;
    const dummyFile = { name: 'wham-wrapped-alex.png', type: 'image/png' } as unknown as File;

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        canShare: (data: ShareData) => Boolean(data.files && data.files.length === 1),
        share: async (data: ShareData) => {
          capturedPayload = data;
        }
      }
    });

    const sharedResult = await shareStoryFile(dummyFile, u1Story);
    assert(sharedResult === 'shared', `Expected 'shared', got ${sharedResult}`);
    assert(
      capturedPayload !== null &&
        Array.isArray((capturedPayload as ShareData).files) &&
        (capturedPayload as ShareData).files!.length === 1 &&
        (capturedPayload as ShareData).text === undefined &&
        (capturedPayload as ShareData).title === undefined,
      'shareStoryFile must share files-only payload without text or title'
    );

    // Cross-realm / plain object AbortError must cleanly resolve as 'cancelled'
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        canShare: () => true,
        share: async () => {
          throw { name: 'AbortError', message: 'User cancelled' };
        }
      }
    });
    const cancelledResult = await shareStoryFile(dummyFile, u1Story);
    assert(cancelledResult === 'cancelled', `Expected 'cancelled' on AbortError, got ${cancelledResult}`);

    // Unsupported browser must return 'unsupported'
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        canShare: () => false,
        share: async () => {}
      }
    });
    const unsupportedResult = await shareStoryFile(dummyFile, u1Story);
    assert(unsupportedResult === 'unsupported', `Expected 'unsupported', got ${unsupportedResult}`);
  } finally {
    if (originalNavigator) {
      Object.defineProperty(globalThis, 'navigator', originalNavigator);
    } else {
      delete (globalThis as { navigator?: unknown }).navigator;
    }
  }

  console.log('✓ Instagram Story summary card models, Canvas 2D geometry, safe zones & Web Share verified');

  console.log('--- 9. Testing Story Animation Timeline, Numeric Interpolation, Polyline Sampling & MP4 Capability ---');

  // 9A. Easing & clamping boundaries
  assert(clamp01(-10) === 0 && clamp01(0) === 0 && clamp01(0.5) === 0.5 && clamp01(2) === 1, 'clamp01 boundaries');
  assert(clamp01(Number.NaN) === 0 && clamp01(Number.POSITIVE_INFINITY) === 0, 'clamp01 non-finite safety');
  assert(easeOutCubic(0) === 0 && easeOutCubic(1) === 1, 'easeOutCubic endpoints');
  assert(easeOutQuart(0) === 0 && easeOutQuart(1) === 1, 'easeOutQuart endpoints');
  assert(easeInOutCubic(0) === 0 && easeInOutCubic(1) === 1, 'easeInOutCubic endpoints');
  assert(easeOutBack(0) === 0 && easeOutBack(1) === 1 && easeOutBack(0.65) > 1, 'easeOutBack endpoints & overshoot');

  // 9B. Timeline choreography progression & exact resting parity (20s total with extended linger hold)
  assert(STORY_VIDEO_DURATION_MS === 20000, `Expected 20s video duration, got ${STORY_VIDEO_DURATION_MS}ms`);
  assert(
    STORY_ANIMATION_SETTLE_MS > 3800 && STORY_ANIMATION_SETTLE_MS < STORY_VIDEO_DURATION_MS,
    `Expected animation settle before 20s linger hold, got ${STORY_ANIMATION_SETTLE_MS}ms`
  );
  const animStart = computeStoryAnimationState(0);
  const animMidKpi = computeStoryAnimationState(1050);
  const animMidSpark = computeStoryAnimationState(2300);
  const animMidDna = computeStoryAnimationState(2920);
  const animSettled = computeStoryAnimationState(STORY_ANIMATION_SETTLE_MS);
  const animMidLinger = computeStoryAnimationState(12000);
  const animEnd = computeStoryAnimationState(STORY_VIDEO_DURATION_MS);
  const animOver = computeStoryAnimationState(STORY_VIDEO_DURATION_MS + 5000);
  const animNaN = computeStoryAnimationState(Number.NaN);

  assert(animStart.topBar.alpha > 0, 'Frame 0 topBar must not be completely blank for thumbnails');
  assert(animStart.dnaTiles[0].alpha === 0 && animStart.footerBanner.alpha === 0, 'Later sections start hidden at 0ms');
  assert(animMidKpi.kpis[0].alpha > animMidKpi.kpis[3].alpha, 'KPI tiles must stagger in order');
  assert(animMidSpark.sparklineDraw > 0 && animMidSpark.sparklineDraw < 1, 'Sparkline must be actively tracing mid-timeline');
  assert(animMidDna.dnaTiles[0].alpha > animMidDna.dnaTiles[3].alpha, 'DNA tiles must stagger in order');
  for (const [label, state] of [
    ['settled', animSettled],
    ['midLinger', animMidLinger],
    ['end', animEnd]
  ] as const) {
    assert(
      state.glowPulse === 1 &&
        state.topBar.alpha === 1 &&
        state.topBar.slideY === 0 &&
        state.sparklineDraw === 1 &&
        state.kpis.every((k) => k.alpha === 1 && k.slideY === 0 && k.countProgress === 1) &&
        state.dnaTiles.every((d) => d.alpha === 1 && d.slideY === 0 && d.countProgress === 1) &&
        state.footerBanner.alpha === 1 &&
        state.brandFooter.alpha === 1,
      `Animation state at ${label} must hold exact resting parity`
    );
  }
  assert(animEnd.progress === 1, 'Animation state at STORY_VIDEO_DURATION_MS must have progress === 1');
  assert(animOver.progress === 1 && animNaN.progress === 1, 'Out-of-bounds / NaN elapsedMs must safely settle to 1');

  // 9C. Numeric display count-up interpolation (must preserve formatting & ignore grades/text)
  assert(interpolateNumericDisplay('83', 0) === '0', 'Integer at 0');
  assert(interpolateNumericDisplay('83', 0.5) === '42', `Integer at 0.5: got ${interpolateNumericDisplay('83', 0.5)}`);
  assert(interpolateNumericDisplay('83', 1) === '83', 'Integer at 1');
  assert(interpolateNumericDisplay('1,549', 0.9) === '1,394', `Comma integer at 0.9: got ${interpolateNumericDisplay('1,549', 0.9)}`);
  assert(interpolateNumericDisplay('~373.5m', 0) === '~0.0m', `Meters decimal at 0: got ${interpolateNumericDisplay('~373.5m', 0)}`);
  assert(interpolateNumericDisplay('~373.5m', 1) === '~373.5m', 'Meters decimal at 1');
  assert(interpolateNumericDisplay('~225m', 0) === '~0m', `Meters integer at 0: got ${interpolateNumericDisplay('~225m', 0)}`);
  assert(interpolateNumericDisplay('71%', 0) === '0%', 'Percentage at 0');
  assert(interpolateNumericDisplay('14 Sends', 0) === '0 Sends', `Sends suffix at 0: got ${interpolateNumericDisplay('14 Sends', 0)}`);
  assert(interpolateNumericDisplay('14 Sends', 0.08) === '1 Send', `Singular send mid-count: got ${interpolateNumericDisplay('14 Sends', 0.08)}`);
  assert(interpolateNumericDisplay('1 Send', 0) === '0 Sends', `Plural 0 sends from singular target: got ${interpolateNumericDisplay('1 Send', 0)}`);
  assert(interpolateNumericDisplay('6 Tries', 0.5) === '3 Tries', `Tries suffix at 0.5: got ${interpolateNumericDisplay('6 Tries', 0.5)}`);
  assert(interpolateNumericDisplay('1 Try', 0) === '0 Tries', `Plural 0 tries from singular target: got ${interpolateNumericDisplay('1 Try', 0)}`);
  // Non-countable grades & labels MUST NOT be mangled!
  for (const literal of ['V5', 'V10+', 'VB', '6A+', '7B', 'Purple', '—', 'Bee']) {
    assert(
      interpolateNumericDisplay(literal, 0) === literal &&
        interpolateNumericDisplay(literal, 0.5) === literal,
      `Non-countable "${literal}" must stay untouched during interpolation`
    );
  }

  // 9D. Polyline arc-length sampling & peak vertex fraction
  const emptyPoly = samplePolyline([], 0.5);
  assert(emptyPoly.points.length === 0 && emptyPoly.tip === null, 'Empty polyline safe');
  const singlePoly = samplePolyline([{ x: 10, y: 20 }], 0.5);
  assert(singlePoly.points.length === 1 && singlePoly.tip?.x === 10, 'Single-point polyline safe');
  const lShape = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 }
  ];
  const halfL = samplePolyline(lShape, 0.5);
  assert(
    halfL.tip !== null && Math.abs(halfL.tip.x - 100) < 0.01 && Math.abs(halfL.tip.y - 0) < 0.01,
    `L-shape 0.5 tip should be (100,0), got ${JSON.stringify(halfL.tip)}`
  );
  const threeQuarterL = samplePolyline(lShape, 0.75);
  assert(
    threeQuarterL.tip !== null &&
      Math.abs(threeQuarterL.tip.x - 100) < 0.01 &&
      Math.abs(threeQuarterL.tip.y - 50) < 0.01,
    `L-shape 0.75 tip should be (100,50), got ${JSON.stringify(threeQuarterL.tip)}`
  );
  assert(
    Math.abs(getPolylineVertexFraction(lShape, 1) - 0.5) < 0.01,
    'Corner of equal-leg L-shape must lie at vertex fraction 0.5'
  );
  // Zero-length duplicate points must never produce NaN
  const dupPoly = samplePolyline([{ x: 5, y: 5 }, { x: 5, y: 5 }], 0.5);
  assert(dupPoly.tip !== null && Number.isFinite(dupPoly.tip.x), 'Duplicate points must not yield NaN');

  // Time-based Peak dot spring pop must smoothly overshoot even when peak is at the very end (peakFraction === 1)
  const endPeakBefore = computeSparklinePeakPop(2600, 1);
  const endPeakArrival = computeSparklinePeakPop(2800, 1);
  const endPeakOvershoot = computeSparklinePeakPop(2980, 1);
  const endPeakRest = computeSparklinePeakPop(STORY_VIDEO_DURATION_MS, 1);
  assert(endPeakBefore.scale === 0, 'End-peak dot stays hidden before line arrives');
  assert(
    endPeakArrival.popT > 0 && endPeakArrival.popT < 0.25,
    `End-peak dot must start smoothly at 2800ms rather than snapping (got popT=${endPeakArrival.popT})`
  );
  assert(
    endPeakOvershoot.scale > 1.0,
    `End-peak dot must reach spring overshoot after 2800ms (got scale=${endPeakOvershoot.scale})`
  );
  assert(endPeakRest.popT === 1 && endPeakRest.scale === 1, 'Peak pop must settle to exact 1.0 at rest');

  // 9E. Multi-frame animated Canvas 2D geometry, save/restore balance & safe-zone checks
  const frameTimestamps = [0, 250, 800, 1400, 2000, 2400, 3000, 3800, 4600, STORY_VIDEO_DURATION_MS];
  const verifyAnimatedCanvasFrames = (label: string, model: ReturnType<typeof buildStoryCardModel>) => {
    for (const ts of frameTimestamps) {
      let saveDepth = 0;
      let currentFontSize = 24;
      const assertFinite = (name: string, ...nums: number[]) => {
        for (const n of nums) {
          if (!Number.isFinite(n)) {
            throw new Error(`${label}@${ts}ms: non-finite number in ${name}: ${nums.join(', ')}`);
          }
        }
      };
      const mockGradient = {
        addColorStop: (offset: number, color: string) => {
          assertFinite('addColorStop', offset);
          assert(offset >= 0 && offset <= 1 && typeof color === 'string', `${label}@${ts}ms: invalid color stop`);
        }
      };
      const mockCtx = {
        fillStyle: '',
        strokeStyle: '',
        globalAlpha: 1,
        lineWidth: 1,
        lineCap: 'butt',
        lineJoin: 'miter',
        textAlign: 'left',
        textBaseline: 'alphabetic',
        set font(v: string) {
          const m = /(\d+(?:\.\d+)?)px/.exec(v);
          if (m) currentFontSize = Number(m[1]);
        },
        save: () => {
          saveDepth += 1;
        },
        restore: () => {
          saveDepth -= 1;
          assert(saveDepth >= 0, `${label}@${ts}ms: unbalanced ctx.restore()`);
        },
        translate: (x: number, y: number) => assertFinite('translate', x, y),
        scale: (x: number, y: number) => assertFinite('scale', x, y),
        setLineDash: () => {},
        beginPath: () => {},
        closePath: () => {},
        moveTo: (x: number, y: number) => assertFinite('moveTo', x, y),
        lineTo: (x: number, y: number) => assertFinite('lineTo', x, y),
        arcTo: (x1: number, y1: number, x2: number, y2: number, r: number) => {
          assertFinite('arcTo', x1, y1, x2, y2, r);
          assert(r >= 0, `${label}@${ts}ms: negative arcTo radius ${r}`);
        },
        arc: (x: number, y: number, r: number, start: number, end: number) => {
          assertFinite('arc', x, y, r, start, end);
          assert(r >= 0, `${label}@${ts}ms: negative arc radius ${r}`);
        },
        fill: () => {},
        stroke: () => {},
        fillRect: (x: number, y: number, w: number, h: number) => assertFinite('fillRect', x, y, w, h),
        fillText: (text: string, x: number, y: number) => {
          assertFinite('fillText', x, y);
          assert(typeof text === 'string' && !text.includes('NaN'), `${label}@${ts}ms: invalid fillText "${text}"`);
          assert(
            y >= STORY_SAFE_TOP_Y && y <= STORY_SAFE_BOTTOM_Y,
            `${label}@${ts}ms: fillText "${text}" at y=${y} outside safe zone`
          );
        },
        measureText: (text: string) => ({ width: text.length * currentFontSize * 0.6 }),
        createLinearGradient: (x0: number, y0: number, x1: number, y1: number) => {
          assertFinite('createLinearGradient', x0, y0, x1, y1);
          return mockGradient;
        },
        createRadialGradient: (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => {
          assertFinite('createRadialGradient', x0, y0, r0, x1, y1, r1);
          assert(r0 >= 0 && r1 >= 0, `${label}@${ts}ms: negative radial gradient radius`);
          return mockGradient;
        }
      };

      const mockCanvas = {
        width: 0,
        height: 0,
        getContext: (type: string) => (type === '2d' ? mockCtx : null)
      } as unknown as HTMLCanvasElement;

      renderWrappedStoryFrame(mockCanvas, model, ts);
      assert(saveDepth === 0, `${label}@${ts}ms: unbalanced save/restore depth=${saveDepth}`);
    }
  };

  verifyAnimatedCanvasFrames('u1Story', u1Story);
  verifyAnimatedCanvasFrames('crewStory', crewStory);
  verifyAnimatedCanvasFrames('emptyStory', emptyStory);
  verifyAnimatedCanvasFrames('beeStory', beeStory);
  verifyAnimatedCanvasFrames('darkSpotlightStory', darkSpotlightStory);

  // 9F. Video filename, H.264 Level 4.0+ MIME ordering & browser MP4 capability probing
  assert(
    !MP4_MIME_CANDIDATES.some((m) => m.includes('42E01E') || m.includes('4D401F')),
    'MP4_MIME_CANDIDATES must not request under-leveled SD/720p H.264 Level 3.0/3.1 for 1080x1920'
  );
  assert(
    MP4_MIME_CANDIDATES[0].includes('28'),
    `First MP4 candidate should target H.264 Level 4.0 (0x28) for 1080x1920, got ${MP4_MIME_CANDIDATES[0]}`
  );
  assert(buildStoryVideoFilename('crew', 'Ignored') === 'wham-wrapped-crew.mp4', 'Crew MP4 filename');
  assert(buildStoryVideoFilename('individual', 'Alex') === 'wham-wrapped-alex.mp4', 'Individual MP4 filename');
  assert(getVideoFilenameForModel(u1Story) === 'wham-wrapped-alex.mp4', 'Model MP4 filename helper');
  assert(
    getSupportedStoryVideoMimeType() === null && !canRecordAnimatedStoryVideo(),
    'Node environment without browser APIs must report MP4 recording unsupported'
  );

  // Mock browser globals to test WebM-only rejection vs MP4 & WebCodecs detection
  const origWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const origMR = Object.getOwnPropertyDescriptor(globalThis, 'MediaRecorder');
  const origCanvas = Object.getOwnPropertyDescriptor(globalThis, 'HTMLCanvasElement');
  const origVE = Object.getOwnPropertyDescriptor(globalThis, 'VideoEncoder');
  const origVF = Object.getOwnPropertyDescriptor(globalThis, 'VideoFrame');
  try {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
    Object.defineProperty(globalThis, 'HTMLCanvasElement', {
      configurable: true,
      value: { prototype: { captureStream: () => ({}) } }
    });
    delete (globalThis as { VideoEncoder?: unknown }).VideoEncoder;
    delete (globalThis as { VideoFrame?: unknown }).VideoFrame;
    // WebM-only browser without WebCodecs must return null (falls back to static PNG for Instagram)
    Object.defineProperty(globalThis, 'MediaRecorder', {
      configurable: true,
      value: { isTypeSupported: (mime: string) => mime.startsWith('video/webm') }
    });
    assert(
      !supportsWebCodecsVideoEncoding() &&
        getSupportedStoryVideoMimeType() === null &&
        !canRecordAnimatedStoryVideo(),
      'WebM-only browser without WebCodecs must fall back to static PNG'
    );
    // WebCodecs browser must enable animated video export even without MediaRecorder MP4
    const mockVE = function () {};
    (mockVE as unknown as { isConfigSupported: () => void }).isConfigSupported = () => {};
    Object.defineProperty(globalThis, 'VideoEncoder', { configurable: true, value: mockVE });
    Object.defineProperty(globalThis, 'VideoFrame', { configurable: true, value: function () {} });
    assert(
      supportsWebCodecsVideoEncoding() && canRecordAnimatedStoryVideo(),
      'WebCodecs browser must enable fast-start MP4 export'
    );
    delete (globalThis as { VideoEncoder?: unknown }).VideoEncoder;
    delete (globalThis as { VideoFrame?: unknown }).VideoFrame;
    // Safari/Chrome MP4 MediaRecorder browser must return supported MP4 MIME
    Object.defineProperty(globalThis, 'MediaRecorder', {
      configurable: true,
      value: { isTypeSupported: (mime: string) => mime === 'video/mp4' }
    });
    assert(
      getSupportedStoryVideoMimeType() === 'video/mp4' && canRecordAnimatedStoryVideo(),
      'Browser supporting video/mp4 must enable animated video export'
    );
  } finally {
    if (origWindow) Object.defineProperty(globalThis, 'window', origWindow);
    else delete (globalThis as { window?: unknown }).window;
    if (origMR) Object.defineProperty(globalThis, 'MediaRecorder', origMR);
    else delete (globalThis as { MediaRecorder?: unknown }).MediaRecorder;
    if (origCanvas) Object.defineProperty(globalThis, 'HTMLCanvasElement', origCanvas);
    else delete (globalThis as { HTMLCanvasElement?: unknown }).HTMLCanvasElement;
    if (origVE) Object.defineProperty(globalThis, 'VideoEncoder', origVE);
    else delete (globalThis as { VideoEncoder?: unknown }).VideoEncoder;
    if (origVF) Object.defineProperty(globalThis, 'VideoFrame', origVF);
    else delete (globalThis as { VideoFrame?: unknown }).VideoFrame;
  }

  console.log('✓ Story animation timeline, multi-frame Canvas 2D geometry & MP4 capability checks verified');
  console.log('✓ All Wham Wrapped tests PASSED cleanly!');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
