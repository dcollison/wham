import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Attempt,
  Boulder,
  BoulderReview,
  CLIMBER_ACCENT_PALETTE,
  CLIMBER_COLORS,
  Gym,
  GymArea,
  Profile,
  getClimberColor
} from '../../types';
import { useAuthState } from '../../context/AuthContext';
import { useGymData, useGymIndexes } from '../../context/GymContext';
import { indexById } from '../../lib/domainUtils';
import { STORAGE_KEYS, getStorageJson, setStorageJson } from '../../lib/storage';
import {
  computeAccolades,
  computeClimberStats,
  computeGroupStats
} from '../../lib/statsEngine';
import {
  buildSentBoulderIdSet,
  computeAreaBreakdown,
  countSentActiveBoulders,
  filterStatsBoulders
} from './selectors';
import { StatsOverview } from './StatsOverview';

export { CLIMBER_COLORS, CLIMBER_ACCENT_PALETTE, getClimberColor };

export interface StatsDashboardProps {
  boulders: Boulder[];
  attempts: Attempt[];
  climbers: Profile[];
  gyms: Gym[];
  areas: GymArea[];
  currentUserId?: string;
  initialTab?: string;
  onSelectBoulder?: (boulder: Boulder) => void;
  reviews?: BoulderReview[];
}

export const StatsDashboard: React.FC<StatsDashboardProps> = ({
  boulders,
  attempts,
  climbers,
  gyms,
  areas,
  currentUserId,
  onSelectBoulder,
  reviews: propReviews
}) => {
  const { reviews: gymReviews, areas: contextAreas } = useGymData();
  const { areasById: contextAreasById, displayOrderByBoulderId } = useGymIndexes();
  const { currentUser, climbersById } = useAuthState();

  const reviews = propReviews || gymReviews || [];

  const [viewMode, setViewMode] = useState<'my' | 'group'>('my');
  const [selectedGymId, setSelectedGymId] = useState<string>('all');
  const [selectedClimberId, setSelectedClimberId] = useState<string>(
    currentUserId || climbers[0]?.id || ''
  );

  const [showAccolades, setShowAccolades] = useState<boolean>(() => {
    return getStorageJson(STORAGE_KEYS.SHOW_ACCOLADES, true);
  });

  const handleToggleAccolades = useCallback((show: boolean) => {
    setShowAccolades(show);
    setStorageJson(STORAGE_KEYS.SHOW_ACCOLADES, show);
  }, []);

  useEffect(() => {
    if (currentUserId && !selectedClimberId) {
      setSelectedClimberId(currentUserId);
    }
  }, [currentUserId, selectedClimberId]);

  const activeColor = useMemo(() => {
    const activeUser =
      (currentUserId ? climbersById.get(currentUserId) : undefined) ||
      climbers.find((c) => c.id === currentUserId) ||
      currentUser;
    return currentUser?.accent_color || activeUser?.accent_color || '#F59E0B';
  }, [currentUser, currentUserId, climbersById, climbers]);

  // Reuse pre-indexed Wave 2 Map when areas reference matches context; otherwise index once
  const areaMap = useMemo(
    () => (areas === contextAreas ? contextAreasById : indexById(areas)),
    [areas, contextAreas, contextAreasById]
  );

  // Filter boulders by selected gym, strictly excluding ungraded comp wall boulders
  const filteredBoulders = useMemo(
    () => filterStatsBoulders(boulders, selectedGymId, areaMap),
    [boulders, selectedGymId, areaMap]
  );

  const boulderIdSet = useMemo(
    () => new Set(filteredBoulders.map((b) => b.id)),
    [filteredBoulders]
  );

  const filteredAttempts = useMemo(
    () => attempts.filter((a) => boulderIdSet.has(a.boulder_id)),
    [attempts, boulderIdSet]
  );

  const activeGymBoulders = useMemo(
    () => filteredBoulders.filter((b) => !b.is_archived),
    [filteredBoulders]
  );

  // Climber stats computations (single-pass O(A + B) per climber via Wave 1 statsEngine)
  const climberStatsList = useMemo(
    () =>
      climbers.map((c, idx) => ({
        ...computeClimberStats(c.id, filteredAttempts, filteredBoulders, activeGymBoulders),
        profile: c,
        color: getClimberColor(c, idx)
      })),
    [climbers, filteredAttempts, filteredBoulders, activeGymBoulders]
  );

  const groupStats = useMemo(
    () => computeGroupStats(filteredAttempts, filteredBoulders, activeGymBoulders),
    [filteredAttempts, filteredBoulders, activeGymBoulders]
  );

  const targetId = selectedClimberId || currentUserId;

  const activeStats = useMemo(() => {
    if (viewMode === 'group') return groupStats;
    const found = climberStatsList.find((c) => c.profile.id === targetId);
    return found || climberStatsList[0] || groupStats;
  }, [viewMode, targetId, climberStatsList, groupStats]);

  // Single O(A) pass to build sent boulder set, then O(B) active count & O(B + Areas) breakdown
  const sentBoulderIds = useMemo(
    () => buildSentBoulderIdSet(filteredAttempts, viewMode, targetId),
    [filteredAttempts, viewMode, targetId]
  );

  const userSentActiveBouldersCount = useMemo(
    () => countSentActiveBoulders(activeGymBoulders, sentBoulderIds),
    [activeGymBoulders, sentBoulderIds]
  );

  const completionPct = useMemo(() => {
    if (activeGymBoulders.length === 0) return 0;
    return Math.round((userSentActiveBouldersCount / activeGymBoulders.length) * 100);
  }, [userSentActiveBouldersCount, activeGymBoulders.length]);

  const accoladesList = useMemo(
    () => computeAccolades(climberStatsList),
    [climberStatsList]
  );

  const areaBreakdown = useMemo(
    () => computeAreaBreakdown(areas, gyms, selectedGymId, activeGymBoulders, sentBoulderIds),
    [areas, gyms, selectedGymId, activeGymBoulders, sentBoulderIds]
  );

  return (
    <div className="flex flex-col gap-6 pb-20 animate-in fade-in duration-300">
      <StatsOverview
        viewMode={viewMode}
        onSetViewMode={setViewMode}
        selectedClimberId={selectedClimberId}
        onSelectClimberId={setSelectedClimberId}
        activeStats={activeStats}
        climbers={climbers}
        currentUserId={currentUserId}
        activeColor={activeColor}
        showAccolades={showAccolades}
        onToggleAccolades={handleToggleAccolades}
        accoladesList={accoladesList}
        areaBreakdown={areaBreakdown}
        activeGymBoulders={activeGymBoulders}
        completionPct={completionPct}
        userSentActiveBouldersCount={userSentActiveBouldersCount}
        reviews={reviews}
        onSelectBoulder={onSelectBoulder}
        gyms={gyms}
        areas={areas}
        selectedGymId={selectedGymId}
        onSelectGymId={setSelectedGymId}
        filteredAttempts={filteredAttempts}
        allBoulders={filteredBoulders}
        allGymsBoulders={boulders}
        allGymsAttempts={attempts}
        displayOrderByBoulderId={displayOrderByBoulderId}
      />
    </div>
  );
};
