import React, { useCallback, useMemo, useState } from 'react';
import { HelpCircle, Trophy } from 'lucide-react';
import { Attempt, Boulder, Gym, GymArea, Profile } from '../../types';
import { indexById } from '../../lib/domainUtils';
import { computeClimberRating, computeCrewRatings } from '../../lib/ratingEngine';
import { computeEloUnlockTarget } from '../../lib/smartTargets';
import { computeGroupDemarcationRows, computeIndividualDemarcationRows } from './selectors';
import { EloFormBadge, EloPeakCard } from './EloPeakCard';
import { EloTierProgress } from './EloTierProgress';
import { EloDemarcationsTable } from './EloDemarcationsTable';
import { EloScorecardSection } from './EloScorecardSection';
import { EloCrewLeaderboard } from './EloCrewLeaderboard';
import { EloMethodologyModal } from './EloMethodologyModal';

export interface StatsEloCardProps {
  viewMode: 'my' | 'group';
  selectedClimberId: string;
  onSelectClimberId: (id: string) => void;
  onSetViewMode: (mode: 'my' | 'group') => void;
  climbers: Profile[];
  currentUserId?: string;
  activeColor: string;
  attempts: Attempt[];
  boulders: Boulder[];
  targetBoulders?: Boulder[];
  targetAttempts?: Attempt[];
  displayOrderByBoulderId?: ReadonlyMap<string, number>;
  areas?: GymArea[];
  gyms?: Gym[];
  selectedGymId?: string;
  onSelectBoulder?: (boulder: Boulder) => void;
}

export const StatsEloCard: React.FC<StatsEloCardProps> = React.memo(
  ({
    viewMode,
    selectedClimberId,
    onSelectClimberId,
    onSetViewMode,
    climbers,
    currentUserId,
    activeColor,
    attempts,
    boulders,
    targetBoulders,
    targetAttempts,
    displayOrderByBoulderId,
    areas = [],
    gyms = [],
    selectedGymId = 'all',
    onSelectBoulder
  }) => {
    const [showScorecard, setShowScorecard] = useState(false);
    const [showMethodology, setShowMethodology] = useState(false);
    const [showDemarcations, setShowDemarcations] = useState(false);

    const climbersById = useMemo(() => indexById(climbers), [climbers]);

    const crewRatings = useMemo(
      () => computeCrewRatings(climbers, attempts, boulders),
      [climbers, attempts, boulders]
    );

    const targetId = selectedClimberId || currentUserId || climbers[0]?.id || '';

    const activeRating = useMemo(() => {
      const found = crewRatings.find((r) => r.userId === targetId);
      if (found) return found;
      const climber = climbersById.get(targetId);
      return computeClimberRating(targetId, attempts, boulders, climber);
    }, [crewRatings, targetId, attempts, boulders, climbersById]);

    const activeClimber = useMemo(
      () => climbersById.get(targetId) || climbers[0],
      [climbersById, targetId, climbers]
    );

    const groupDemarcationRows = useMemo(
      () => (showDemarcations && viewMode === 'group' ? computeGroupDemarcationRows(crewRatings, climbers) : []),
      [showDemarcations, viewMode, crewRatings, climbers]
    );

    const individualDemarcationRows = useMemo(
      () => (showDemarcations && viewMode === 'my' ? computeIndividualDemarcationRows(activeRating) : []),
      [showDemarcations, viewMode, activeRating]
    );

    const eloUnlockTarget = useMemo(() => {
      if (viewMode !== 'my' || !targetId || areas.length === 0) return null;
      return computeEloUnlockTarget({
        userId: targetId,
        attempts: targetAttempts ?? attempts,
        boulders: targetBoulders ?? boulders,
        areas,
        gyms,
        currentGymId: selectedGymId !== 'all' ? selectedGymId : undefined,
        displayOrderByBoulderId,
        rating: activeRating
      });
    }, [
      viewMode,
      targetId,
      targetAttempts,
      attempts,
      targetBoulders,
      boulders,
      areas,
      gyms,
      selectedGymId,
      displayOrderByBoulderId,
      activeRating
    ]);

    const handleSelectClimberFromCrew = useCallback(
      (climberId: string) => {
        onSetViewMode('my');
        onSelectClimberId(climberId);
      },
      [onSetViewMode, onSelectClimberId]
    );

    const handleToggleDemarcations = useCallback(() => {
      setShowDemarcations((prev) => !prev);
    }, []);

    const handleToggleScorecard = useCallback(() => {
      setShowScorecard((prev) => !prev);
    }, []);

    const handleOpenMethodology = useCallback(() => {
      setShowMethodology(true);
    }, []);

    const handleCloseMethodology = useCallback(() => {
      setShowMethodology(false);
    }, []);

    return (
      <div className="ds-card p-4 sm:p-5 flex flex-col gap-5">
        {/* CARD HEADER */}
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: `${activeColor}15`,
                borderColor: `${activeColor}30`,
                color: activeColor
              }}
            >
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider truncate">
                  {viewMode === 'group' ? 'Crew Elo Standings' : 'Active Elo & Performance'}
                </h3>
                <button
                  type="button"
                  onClick={handleOpenMethodology}
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -my-2.5 rounded-lg text-slate-400 hover:text-white hover:bg-surface-elevated transition-colors active-press shrink-0"
                  title="How is this rating calculated?"
                  aria-label="How is this rating calculated?"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                60-day rolling scorecard (Top 15 sends)
              </p>
            </div>
          </div>

          {/* Form Indicator */}
          {viewMode === 'my' && (
            <div className="flex items-center gap-2 self-start">
              <EloFormBadge status={activeRating.formStatus} sendsCount={activeRating.sendsCount} />
            </div>
          )}
        </div>

        {/* VIEW MODE: INDIVIDUAL VS CREW */}
        {viewMode === 'my' ? (
          <div className="space-y-4">
            <EloPeakCard climber={activeClimber} rating={activeRating} activeColor={activeColor} />

            <EloTierProgress
              rating={activeRating}
              eloUnlockTarget={eloUnlockTarget}
              onSelectBoulder={onSelectBoulder}
              showDemarcations={showDemarcations}
              onToggleDemarcations={handleToggleDemarcations}
              demarcationsSlot={
                <EloDemarcationsTable
                  mode="my"
                  individualRows={individualDemarcationRows}
                  currentElo={activeRating.elo}
                  peakElo={activeRating.peakElo}
                />
              }
            />

            <EloScorecardSection
              topSends={activeRating.topSends}
              totalSendsInWindow={activeRating.totalSendsInWindow}
              isOpen={showScorecard}
              onToggle={handleToggleScorecard}
              onSelectBoulder={onSelectBoulder}
            />
          </div>
        ) : (
          <EloCrewLeaderboard
            crewRatings={crewRatings}
            climbersById={climbersById}
            showDemarcations={showDemarcations}
            onToggleDemarcations={handleToggleDemarcations}
            onSelectClimber={handleSelectClimberFromCrew}
            demarcationsSlot={
              <EloDemarcationsTable
                mode="group"
                groupRows={groupDemarcationRows}
                onSelectClimber={handleSelectClimberFromCrew}
              />
            }
          />
        )}

        <EloMethodologyModal isOpen={showMethodology} onClose={handleCloseMethodology} />
      </div>
    );
  }
);

StatsEloCard.displayName = 'StatsEloCard';
