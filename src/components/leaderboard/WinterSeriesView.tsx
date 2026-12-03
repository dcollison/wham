import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Attempt,
  AttemptStatus,
  Boulder,
  CompWallScorecardItem,
  Gym,
  GymArea,
  LogAttemptParams,
  Profile
} from '../../types';
import {
  WINTER_SERIES_POINTS_CONFIG,
  WinterSeriesRoundWithStatus,
  computeWinterRoundScorecard,
  computeWinterRoundStandings,
  getActiveWinterRound,
  getRoundBoulders,
  getWinterRoundsWithStatus
} from '../../lib/winterSeries';
import { ScoringRulesModal } from './ScoringRulesModal';
import { WinterOverallStandings } from './WinterOverallStandings';
import { WinterRoundScorecard } from './WinterRoundScorecard';
import { WinterRoundStandings } from './WinterRoundStandings';
import {
  WinterScoreFilter,
  WinterScorecardItem,
  WinterSheetLayout
} from './WinterScorecardGridMatrix';
import {
  WinterRoundStatusBar,
  WinterSeriesHero,
  WinterUpcomingNotice
} from './WinterSeriesHero';

export interface WinterSeriesViewProps {
  boulders: Boulder[];
  attempts: Attempt[];
  climbers: Profile[];
  currentUser: Profile | null;
  gyms: Gym[];
  areas: GymArea[];
  onLogAttempt: (params: LogAttemptParams) => Promise<void>;
  onDeleteAttempt: (boulderId: string, userId?: string) => Promise<void>;
  onSelectBoulder?: (boulder: Boulder, navList?: Boulder[]) => void;
}

const TOP_PTS = WINTER_SERIES_POINTS_CONFIG.top;
const ZONE_PTS = WINTER_SERIES_POINTS_CONFIG.zone;

export const WinterSeriesView: React.FC<WinterSeriesViewProps> = ({
  boulders,
  attempts,
  climbers,
  currentUser,
  onLogAttempt,
  onDeleteAttempt,
  onSelectBoulder
}) => {
  const roundsWithStatus = useMemo(
    () => getWinterRoundsWithStatus(attempts),
    [attempts]
  );

  // Default to the active (or latest available) round
  const [selectedView, setSelectedView] = useState<number | 'overall'>(
    () => getActiveWinterRound(attempts).roundNumber
  );

  // Climber whose score sheet is being tapped (defaults to currentUser, switchable for shared phone)
  const [selectedClimberId, setSelectedClimberId] = useState<string>(
    currentUser?.id || climbers[0]?.id || ''
  );
  const prevUserIdRef = useRef<string | undefined>(currentUser?.id);

  // Sync if currentUser changes externally (e.g. header profile switcher)
  useEffect(() => {
    if (currentUser?.id && (currentUser.id !== prevUserIdRef.current || !selectedClimberId)) {
      prevUserIdRef.current = currentUser.id;
      setSelectedClimberId(currentUser.id);
    }
  }, [currentUser?.id, selectedClimberId]);

  const activeClimber = useMemo(
    () => climbers.find((c) => c.id === selectedClimberId) || currentUser || climbers[0] || null,
    [climbers, selectedClimberId, currentUser]
  );

  const [scoreFilter, setScoreFilter] = useState<WinterScoreFilter>('all');
  const [sheetLayout, setSheetLayout] = useState<WinterSheetLayout>('list');
  const [unlockUpcomingPreview, setUnlockUpcomingPreview] = useState<boolean>(false);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);

  const isOverallView = selectedView === 'overall';

  const currentRound: WinterSeriesRoundWithStatus = useMemo(() => {
    const rNum = typeof selectedView === 'number' ? selectedView : 1;
    return roundsWithStatus.find((r) => r.roundNumber === rNum) || roundsWithStatus[0];
  }, [roundsWithStatus, selectedView]);

  const roundBoulders = useMemo(
    () => (isOverallView ? [] : getRoundBoulders(currentRound, boulders)),
    [isOverallView, currentRound, boulders]
  );

  const roundStandings = useMemo(
    () => (isOverallView ? [] : computeWinterRoundStandings(roundBoulders, attempts, climbers, true)),
    [isOverallView, roundBoulders, attempts, climbers]
  );

  const activeClimberStanding = useMemo(
    () =>
      roundStandings.find((s) => s.climber.id === activeClimber?.id) ||
      roundStandings[0] ||
      null,
    [roundStandings, activeClimber]
  );

  // Delegate attempt deduplication & per-problem scoring 100% to Wave 1 engine
  const roundScorecard = useMemo(
    () => (isOverallView ? [] : computeWinterRoundScorecard(roundBoulders, attempts, true)),
    [isOverallView, roundBoulders, attempts]
  );

  const scorecardByBoulderId = useMemo(() => {
    const map = new Map<string, CompWallScorecardItem>();
    for (let i = 0; i < roundScorecard.length; i++) {
      map.set(roundScorecard[i].boulder.id, roundScorecard[i]);
    }
    return map;
  }, [roundScorecard]);

  const categorizedBoulders = useMemo(() => {
    const targetId = activeClimber?.id || '';
    const untriedNumbers: number[] = [];
    const zoneNumbers: number[] = [];
    const crewBeatMeNumbers: number[] = [];

    const items: WinterScorecardItem[] = roundScorecard.map((entry) => {
      const { boulder, compNumber: compNum, userAttempts } = entry;
      const myRecord = userAttempts[targetId];
      const myPoints = myRecord?.points ?? 0;
      const myStatus = myRecord?.status ?? 'untried';

      let bestOtherPoints = 0;
      const crewScores = climbers.map((c) => {
        const rec = userAttempts[c.id];
        const points = rec?.points ?? 0;
        if (c.id !== targetId && points > bestOtherPoints) {
          bestOtherPoints = points;
        }
        return {
          climber: c,
          points,
          status: rec?.status ?? ('untried' as const)
        };
      });

      const crewBeatMe = bestOtherPoints > myPoints;

      if (myPoints === 0) untriedNumbers.push(compNum);
      if (myPoints === ZONE_PTS) zoneNumbers.push(compNum);
      if (crewBeatMe) crewBeatMeNumbers.push(compNum);

      return {
        boulder,
        compNum,
        myPoints,
        myStatus,
        crewScores,
        bestOtherPoints,
        crewBeatMe
      };
    });

    return { items, untriedNumbers, zoneNumbers, crewBeatMeNumbers };
  }, [roundScorecard, activeClimber?.id, climbers]);

  const filteredItems = useMemo(() => {
    return categorizedBoulders.items.filter((item) => {
      if (scoreFilter === 'points_left') return item.myPoints === 0 || item.myPoints === ZONE_PTS;
      if (scoreFilter === 'untried') return item.myPoints === 0;
      if (scoreFilter === 'zones') return item.myPoints === ZONE_PTS;
      if (scoreFilter === 'topped') return item.myPoints >= TOP_PTS;
      if (scoreFilter === 'crew_beat_me') return item.crewBeatMe;
      return true;
    });
  }, [categorizedBoulders.items, scoreFilter]);

  const handleToggleScore = useCallback(
    async (boulder: Boulder, targetStatus: AttemptStatus, forUserId?: string) => {
      const targetUserId = forUserId || activeClimber?.id;
      if (!targetUserId) return;
      const key = `${boulder.id}:${targetUserId}`;
      if (pendingKey === key) return;
      setPendingKey(key);
      try {
        const existingStatus =
          scorecardByBoulderId.get(boulder.id)?.userAttempts[targetUserId]?.status;
        if (existingStatus === targetStatus) {
          await onDeleteAttempt(boulder.id, targetUserId);
        } else {
          const attemptCount = targetStatus === 'flashed' ? 1 : targetStatus === 'sent' ? 2 : 1;
          await onLogAttempt({
            boulderId: boulder.id,
            status: targetStatus,
            attemptCount,
            userId: targetUserId
          });
        }
      } finally {
        setPendingKey(null);
      }
    },
    [activeClimber?.id, pendingKey, scorecardByBoulderId, onDeleteAttempt, onLogAttempt]
  );

  const handleSelectRound = useCallback((roundNumber: number) => {
    setSelectedView(roundNumber);
    setUnlockUpcomingPreview(false);
  }, []);

  const handleSelectOverall = useCallback(() => {
    setSelectedView('overall');
  }, []);

  const handleOpenRules = useCallback(() => setShowRulesModal(true), []);
  const handleCloseRules = useCallback(() => setShowRulesModal(false), []);
  const handleGoToActiveRound = useCallback(
    () => handleSelectRound(getActiveWinterRound(attempts).roundNumber),
    [attempts, handleSelectRound]
  );
  const handlePreviewSheet = useCallback(() => setUnlockUpcomingPreview(true), []);
  const handleSelectRoundBoulder = useCallback(
    (boulder: Boulder) => {
      onSelectBoulder?.(boulder, roundBoulders);
    },
    [onSelectBoulder, roundBoulders]
  );

  const showScoreSheet = currentRound.status !== 'upcoming' || unlockUpcomingPreview;

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      <WinterSeriesHero
        roundsWithStatus={roundsWithStatus}
        selectedView={selectedView}
        onSelectRound={handleSelectRound}
        onSelectOverall={handleSelectOverall}
        onOpenRules={handleOpenRules}
      />

      {isOverallView ? (
        <WinterOverallStandings
          boulders={boulders}
          attempts={attempts}
          climbers={climbers}
          currentUserId={currentUser?.id}
          onSelectRound={handleSelectRound}
        />
      ) : (
        <>
          <WinterRoundStatusBar round={currentRound} />

          {!showScoreSheet ? (
            <WinterUpcomingNotice
              round={currentRound}
              onGoToActiveRound={handleGoToActiveRound}
              onPreviewSheet={handlePreviewSheet}
            />
          ) : (
            <>
              <WinterRoundStandings
                currentRound={currentRound}
                roundStandings={roundStandings}
                activeClimberId={activeClimber?.id}
                activeClimberStanding={activeClimberStanding}
                untriedNumbers={categorizedBoulders.untriedNumbers}
                zoneNumbers={categorizedBoulders.zoneNumbers}
                onSelectClimber={setSelectedClimberId}
                onSelectFilter={setScoreFilter}
              />

              <WinterRoundScorecard
                climbers={climbers}
                activeClimber={activeClimber}
                allItems={categorizedBoulders.items}
                filteredItems={filteredItems}
                untriedCount={categorizedBoulders.untriedNumbers.length}
                zoneCount={categorizedBoulders.zoneNumbers.length}
                crewBeatMeCount={categorizedBoulders.crewBeatMeNumbers.length}
                scoreFilter={scoreFilter}
                sheetLayout={sheetLayout}
                pendingKey={pendingKey}
                onSelectClimber={setSelectedClimberId}
                onSelectFilter={setScoreFilter}
                onSelectLayout={setSheetLayout}
                onToggleScore={handleToggleScore}
                onSelectBoulder={onSelectBoulder ? handleSelectRoundBoulder : undefined}
              />
            </>
          )}
        </>
      )}

      <ScoringRulesModal
        isOpen={showRulesModal}
        onClose={handleCloseRules}
        initialTab="winter"
        accentColor={currentUser?.accent_color || '#F59E0B'}
      />
    </div>
  );
};
