import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useAuthState } from '../../context/AuthContext';
import { useGymData, useGymIndexes, useGymActions } from '../../context/GymContext';
import { BoulderCard } from './BoulderCard';
import { AreaPhotoBanner } from './AreaPhotoBanner';
import { BoulderFilters, BoulderFiltersState } from './BoulderFilters';
import { SmartTargetsCard } from './SmartTargetsCard';
import { BannerLoadingSkeleton, BouldersLoadingSkeleton } from '../ui';
import { Attempt, Boulder, Grade } from '../../types';
import { STORAGE_KEYS, getStorageString } from '../../lib/storage';
import { GRADE_INDEX_MAP } from '../../lib/domainUtils';
import { computeAreaResetInfoMap } from '../../lib/resetStatus';
import { calcBoulderReviewSummary, BoulderReviewSummary } from '../../lib/reviews';
import {
  computeEloUnlockTarget,
  computeLastChanceProjects,
  isCrewSentUnsent,
  isLastChanceProject
} from '../../lib/smartTargets';
import { Plus, Compass, Filter, RotateCcw, Layers, Clock, Loader2 } from 'lucide-react';

const CompWallBanner = React.lazy(() =>
  import('./CompWallBanner').then((m) => ({ default: m.CompWallBanner }))
);

const EMPTY_ATTEMPTS: Attempt[] = [];

// Persist active filters across tab switches within the same session without bloating App.tsx
let sessionBoulderFilters: BoulderFiltersState | null = null;

function createDefaultFilters(userId?: string): BoulderFiltersState {
  const savedUserId = getStorageString(STORAGE_KEYS.ACTIVE_PROFILE, '') || userId || '';
  return {
    minGrade: null,
    maxGrade: null,
    statusFilter: 'all',
    selectedColour: null,
    targetClimberId: savedUserId,
    sortBy: 'position'
  };
}

export interface BouldersViewProps {
  /** Opens QuickLogModal for the chosen boulder, passing the current filtered navigation list. */
  onOpenQuickLog: (boulder: Boulder, targetUserId?: string, navList?: Boulder[]) => void;
  /** Opens BoulderDetailModal for the chosen boulder, passing the current filtered navigation list. */
  onOpenDetails: (boulder: Boulder, navList?: Boulder[]) => void;
  /** Opens AddBoulderModal from empty-area CTA. */
  onOpenAddBoulder: () => void;
  /** Opens BulkAddBouldersModal from empty-area CTA. */
  onOpenBulkAdd: () => void;
}

export const BouldersView: React.FC<BouldersViewProps> = ({
  onOpenQuickLog,
  onOpenDetails,
  onOpenAddBoulder,
  onOpenBulkAdd
}) => {
  const { currentUser, climbers, climbersById } = useAuthState();
  const {
    gyms,
    currentGym,
    areas,
    currentArea,
    boulders,
    attempts,
    orderedActiveBouldersInCurrentArea,
    loading
  } = useGymData();
  const {
    areasById,
    displayOrderByBoulderId,
    attemptsByBoulder,
    attemptsByBoulderUser,
    commentsByBoulder,
    reviewsByBoulder
  } = useGymIndexes();
  const {
    setCurrentGym,
    setCurrentArea,
    setShowArchived,
    logAttempt,
    updateAreaPhoto,
    removeAreaPhoto
  } = useGymActions();

  const activeColor = currentUser?.accent_color || '#F59E0B';
  const currentUserId = currentUser?.id;

  const [boulderFilters, setBoulderFilters] = useState<BoulderFiltersState>(() => {
    return sessionBoulderFilters ?? createDefaultFilters(currentUserId);
  });

  const prevUserIdRef = useRef<string | undefined>(currentUserId);

  // Sync targetClimberId with currentUser when active profile changes
  useEffect(() => {
    if (currentUserId) {
      setBoulderFilters((prev) => {
        if (!prev.targetClimberId || prev.targetClimberId === prevUserIdRef.current) {
          const next = { ...prev, targetClimberId: currentUserId };
          sessionBoulderFilters = next;
          return next;
        }
        return prev;
      });
      prevUserIdRef.current = currentUserId;
    }
  }, [currentUserId]);

  const handleUpdateFilters = useCallback(
    (updater: (prev: BoulderFiltersState) => BoulderFiltersState) => {
      setBoulderFilters((prev) => {
        const next = updater(prev);
        sessionBoulderFilters = next;
        return next;
      });
    },
    []
  );

  const handleResetFilters = useCallback(() => {
    const next = createDefaultFilters(currentUserId);
    sessionBoulderFilters = next;
    setBoulderFilters(next);
  }, [currentUserId]);

  // Available hold colours and counts for the active area
  const { availableColours, colourCounts } = useMemo(() => {
    const counts: Record<string, number> = {};
    const coloursSet = new Set<string>();

    for (let i = 0; i < orderedActiveBouldersInCurrentArea.length; i++) {
      const colour = orderedActiveBouldersInCurrentArea[i].hold_colour;
      counts[colour] = (counts[colour] || 0) + 1;
      coloursSet.add(colour);
    }

    return {
      availableColours: Array.from(coloursSet).sort(),
      colourCounts: counts
    };
  }, [orderedActiveBouldersInCurrentArea]);

  // Single-pass O(B) sector reset info map
  const areaResetInfoMap = useMemo(() => computeAreaResetInfoMap(boulders), [boulders]);

  const targetClimberId = boulderFilters.targetClimberId || currentUserId;

  // Live counts for 1-tap Smart Target filter chips in the current area/gym scope
  const { crewSentCount, lastChanceCount } = useMemo(() => {
    let crewSent = 0;
    let lastChance = 0;
    if (!targetClimberId) return { crewSentCount: 0, lastChanceCount: 0 };

    for (let i = 0; i < orderedActiveBouldersInCurrentArea.length; i++) {
      const b = orderedActiveBouldersInCurrentArea[i];
      const bAttempts = attemptsByBoulder.get(b.id) || EMPTY_ATTEMPTS;
      if (isCrewSentUnsent(b, targetClimberId, bAttempts)) {
        crewSent += 1;
      }
      const userAttempt = attemptsByBoulderUser.get(`${b.id}:${targetClimberId}`);
      if (isLastChanceProject(b, userAttempt, areaResetInfoMap)) {
        lastChance += 1;
      }
    }

    return { crewSentCount: crewSent, lastChanceCount: lastChance };
  }, [
    orderedActiveBouldersInCurrentArea,
    targetClimberId,
    attemptsByBoulder,
    attemptsByBoulderUser,
    areaResetInfoMap
  ]);

  // Smart Targets: Unlock Next Elo Tier + Last Chance Before Reset (8w+ walls)
  const eloUnlockTarget = useMemo(() => {
    if (!targetClimberId || currentArea?.is_comp_wall) return null;
    return computeEloUnlockTarget({
      userId: targetClimberId,
      attempts,
      boulders,
      areas,
      gyms,
      currentGymId: currentGym?.id,
      attemptsByBoulder,
      displayOrderByBoulderId,
      areaResetInfoMap
    });
  }, [
    targetClimberId,
    currentArea?.is_comp_wall,
    attempts,
    boulders,
    areas,
    gyms,
    currentGym?.id,
    attemptsByBoulder,
    displayOrderByBoulderId,
    areaResetInfoMap
  ]);

  const { lastChanceProjects, lastChanceGymId, lastChanceGymName } = useMemo(() => {
    if (!targetClimberId || currentArea?.is_comp_wall) {
      return { lastChanceProjects: [], lastChanceGymId: null, lastChanceGymName: null };
    }
    const allLastChance = computeLastChanceProjects({
      userId: targetClimberId,
      boulders,
      areas,
      gyms,
      attemptsByBoulder,
      displayOrderByBoulderId,
      areaResetInfoMap,
      currentGymId: currentGym?.id
    });
    if (allLastChance.length === 0) {
      return { lastChanceProjects: [], lastChanceGymId: null, lastChanceGymName: null };
    }
    if (currentGym?.id) {
      const inCurrentGym = allLastChance.filter((item) => item.gymId === currentGym.id);
      if (inCurrentGym.length > 0) {
        return {
          lastChanceProjects: inCurrentGym,
          lastChanceGymId: currentGym.id,
          lastChanceGymName: null
        };
      }
    }
    // Cross-gym fallback: pick the single gym with the most expiring projects
    const countsByGym = new Map<string, number>();
    for (let i = 0; i < allLastChance.length; i++) {
      const gId = allLastChance[i].gymId;
      countsByGym.set(gId, (countsByGym.get(gId) ?? 0) + 1);
    }
    let bestGymId: string | null = null;
    let bestCount = -1;
    for (const [gId, count] of countsByGym.entries()) {
      if (count > bestCount) {
        bestCount = count;
        bestGymId = gId;
      }
    }
    const scoped = bestGymId
      ? allLastChance.filter((item) => item.gymId === bestGymId)
      : allLastChance;
    return {
      lastChanceProjects: scoped,
      lastChanceGymId: bestGymId,
      lastChanceGymName: scoped[0]?.gymName ?? null
    };
  }, [
    targetClimberId,
    currentArea?.is_comp_wall,
    boulders,
    areas,
    gyms,
    attemptsByBoulder,
    displayOrderByBoulderId,
    areaResetInfoMap,
    currentGym?.id
  ]);

  const targetClimberLabel = useMemo(() => {
    if (!targetClimberId || targetClimberId === currentUserId) return null;
    return (
      climbersById.get(targetClimberId)?.display_name ||
      climbers.find((c) => c.id === targetClimberId)?.display_name ||
      null
    );
  }, [targetClimberId, currentUserId, climbersById, climbers]);

  const handleApplyEloFilter = useCallback(
    (minGrade: Grade, maxGrade: Grade, targetGymId?: string | null) => {
      const isSwitchingGym = Boolean(targetGymId && targetGymId !== currentGym?.id);
      if (isSwitchingGym && targetGymId) {
        const targetGym = gyms.find((g) => g.id === targetGymId);
        if (targetGym) {
          // Atomically switch gym AND select All Areas without touching the old gym's saved area
          setCurrentGym(targetGym, null);
        }
      } else if (currentArea) {
        setCurrentArea(null);
      }
      setShowArchived(false);
      handleUpdateFilters((prev) => ({
        ...prev,
        minGrade,
        maxGrade,
        statusFilter: 'unsent',
        selectedColour: null
      }));
    },
    [
      currentGym?.id,
      gyms,
      setCurrentGym,
      currentArea,
      setCurrentArea,
      setShowArchived,
      handleUpdateFilters
    ]
  );

  const handleApplyLastChanceFilter = useCallback(
    (targetGymId?: string | null) => {
      const isSwitchingGym = Boolean(targetGymId && targetGymId !== currentGym?.id);
      if (isSwitchingGym && targetGymId) {
        const targetGym = gyms.find((g) => g.id === targetGymId);
        if (targetGym) {
          setCurrentGym(targetGym, null);
        }
      } else if (currentArea && lastChanceCount < lastChanceProjects.length) {
        setCurrentArea(null);
      }
      setShowArchived(false);
      handleUpdateFilters((prev) => ({
        ...prev,
        statusFilter: 'last-chance',
        minGrade: null,
        maxGrade: null,
        selectedColour: null
      }));
    },
    [
      currentGym?.id,
      gyms,
      setCurrentGym,
      currentArea,
      lastChanceCount,
      lastChanceProjects.length,
      setCurrentArea,
      setShowArchived,
      handleUpdateFilters
    ]
  );

  // Filter and sort climbs using O(1) Wave 2 attempt indexes and O(1) grade map
  const visibleBoulders = useMemo(() => {
    const targetId = targetClimberId;
    const minIdx = boulderFilters.minGrade ? (GRADE_INDEX_MAP.get(boulderFilters.minGrade) ?? -1) : -1;
    const maxIdx = boulderFilters.maxGrade ? (GRADE_INDEX_MAP.get(boulderFilters.maxGrade) ?? -1) : -1;
    const selectedColourLower = boulderFilters.selectedColour?.toLowerCase() ?? null;

    const filtered = orderedActiveBouldersInCurrentArea.filter((boulder) => {
      if (minIdx !== -1 || maxIdx !== -1) {
        const boulderGradeIdx = GRADE_INDEX_MAP.get(boulder.grade) ?? -1;
        if (minIdx !== -1 && boulderGradeIdx < minIdx) return false;
        if (maxIdx !== -1 && boulderGradeIdx > maxIdx) return false;
      }

      if (boulderFilters.statusFilter !== 'all') {
        const rawAttempt = targetId
          ? attemptsByBoulderUser.get(`${boulder.id}:${targetId}`)
          : undefined;
        const userAttempt =
          rawAttempt && (rawAttempt.status as string) !== 'untried' ? rawAttempt : undefined;
        const isCompleted =
          userAttempt !== undefined &&
          (userAttempt.status === 'flashed' || userAttempt.status === 'sent');
        const isProject = userAttempt !== undefined && userAttempt.status === 'attempted';

        if (boulderFilters.statusFilter === 'unsent' && isCompleted) return false;
        if (boulderFilters.statusFilter === 'sent' && !isCompleted) return false;
        if (boulderFilters.statusFilter === 'projecting' && !isProject) return false;
        if (boulderFilters.statusFilter === 'untouched' && userAttempt) return false;
        if (boulderFilters.statusFilter === 'crew-sent') {
          const bAttempts = attemptsByBoulder.get(boulder.id) || EMPTY_ATTEMPTS;
          if (!isCrewSentUnsent(boulder, targetId, bAttempts)) return false;
        }
        if (boulderFilters.statusFilter === 'last-chance') {
          if (!isLastChanceProject(boulder, userAttempt, areaResetInfoMap)) return false;
        }
      }

      if (selectedColourLower && boulder.hold_colour.toLowerCase() !== selectedColourLower) {
        return false;
      }

      return true;
    });

    if (boulderFilters.sortBy === 'position') {
      return filtered;
    }

    if (boulderFilters.sortBy === 'most-sent' || boulderFilters.sortBy === 'least-sent') {
      const sendCountById = new Map<string, number>();
      for (let i = 0; i < filtered.length; i++) {
        const b = filtered[i];
        const bAttempts = attemptsByBoulder.get(b.id) || EMPTY_ATTEMPTS;
        let sends = 0;
        for (let j = 0; j < bAttempts.length; j++) {
          const s = bAttempts[j].status;
          if (s === 'sent' || s === 'flashed') sends += 1;
        }
        sendCountById.set(b.id, sends);
      }

      return [...filtered].sort((a, b) => {
        const aSends = sendCountById.get(a.id) || 0;
        const bSends = sendCountById.get(b.id) || 0;
        return boulderFilters.sortBy === 'most-sent' ? bSends - aSends : aSends - bSends;
      });
    }

    return [...filtered].sort((a, b) => {
      const aIdx = GRADE_INDEX_MAP.get(a.grade) ?? 0;
      const bIdx = GRADE_INDEX_MAP.get(b.grade) ?? 0;
      if (boulderFilters.sortBy === 'grade-asc') return aIdx - bIdx;
      if (boulderFilters.sortBy === 'grade-desc') return bIdx - aIdx;
      return 0;
    });
  }, [
    orderedActiveBouldersInCurrentArea,
    boulderFilters,
    targetClimberId,
    attemptsByBoulder,
    attemptsByBoulderUser,
    areaResetInfoMap
  ]);

  // Keep latest visibleBoulders in a ref so card callbacks stay referentially stable for React.memo
  const visibleBouldersRef = useRef<Boulder[]>(visibleBoulders);
  visibleBouldersRef.current = visibleBoulders;

  const handleCardQuickLog = useCallback(
    (boulder: Boulder, targetUserId?: string) => {
      onOpenQuickLog(boulder, targetUserId, visibleBouldersRef.current);
    },
    [onOpenQuickLog]
  );

  const handleCardDetails = useCallback(
    (boulder: Boulder) => {
      onOpenDetails(boulder, visibleBouldersRef.current);
    },
    [onOpenDetails]
  );

  // Pre-calculate review summaries from pre-grouped reviewsByBoulder
  const reviewSummariesByBoulder = useMemo(() => {
    const summaryMap = new Map<string, BoulderReviewSummary>();
    for (const [bId, revs] of reviewsByBoulder) {
      summaryMap.set(bId, calcBoulderReviewSummary(revs));
    }
    return summaryMap;
  }, [reviewsByBoulder]);

  const currentAreaResetInfo = currentArea ? areaResetInfoMap.get(currentArea.id) ?? null : null;

  // Visible boulder counts per area for All Areas sticky headers
  const areaCountsByAreaId = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < visibleBoulders.length; i++) {
      const areaId = visibleBoulders[i].area_id;
      map.set(areaId, (map.get(areaId) || 0) + 1);
    }
    return map;
  }, [visibleBoulders]);

  const handleUploadAreaPhoto = useCallback(
    async (file: File, dataUrl: string) => {
      if (currentArea) await updateAreaPhoto(currentArea.id, file, dataUrl);
    },
    [currentArea, updateAreaPhoto]
  );

  const handleRemoveAreaPhoto = useCallback(async () => {
    if (currentArea) await removeAreaPhoto(currentArea.id);
  }, [currentArea, removeAreaPhoto]);

  return (
    <div className="flex flex-col gap-6 sm:gap-7 animate-in fade-in duration-200">
      {/* Area Header & Info */}
      <div className="flex items-center justify-between min-w-0">
        <div className="min-w-0">
          <h1 className="font-mono text-xl font-extrabold tracking-tight text-white flex items-center gap-2">
            <span className="truncate">
              {currentArea?.name || `${currentGym?.name || 'Gym'} • All Areas`}
            </span>
          </h1>
          <p className="text-xs text-slate-400 flex items-center gap-2 flex-wrap mt-1">
            <span>
              <span className="font-mono tabular-nums text-slate-300">
                {orderedActiveBouldersInCurrentArea.length}
              </span>{' '}
              {orderedActiveBouldersInCurrentArea.length === 1 ? 'boulder' : 'boulders'} •{' '}
              {currentArea ? 'Clockwise wall sequence' : 'All wall sectors'}
            </span>
            {loading && (
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none" />
                <span>Syncing</span>
              </span>
            )}
            {currentAreaResetInfo?.isDueForReset && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300"
                title={`Wall set ${currentAreaResetInfo.weeksOld} weeks ago – sector is due for a reset`}
              >
                <Clock className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
                <span>
                  Reset soon (
                  <span className="font-mono tabular-nums">{currentAreaResetInfo.weeksOld}w</span>)
                </span>
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Area Wall Overview Photo */}
      {currentArea && (
        <AreaPhotoBanner
          currentArea={currentArea}
          activeBouldersCount={orderedActiveBouldersInCurrentArea.length}
          activeColor={activeColor}
          resetInfo={currentAreaResetInfo}
          onUploadPhoto={handleUploadAreaPhoto}
          onRemovePhoto={handleRemoveAreaPhoto}
        />
      )}

      {/* Comp Wall Mini Comp Banner (Lazy-loaded only when current sector is a Comp Wall) */}
      {currentArea?.is_comp_wall && orderedActiveBouldersInCurrentArea.length > 0 && (
        <React.Suspense fallback={<BannerLoadingSkeleton />}>
          <CompWallBanner
            area={currentArea}
            compBoulders={orderedActiveBouldersInCurrentArea}
            attempts={attempts}
            climbers={climbers}
            currentUserId={currentUserId}
            onQuickLog={handleCardQuickLog}
            onOpenDetails={handleCardDetails}
          />
        </React.Suspense>
      )}

      {/* Smart Targets: Next Elo Tier Unlock + Last Chance Projects */}
      {!currentArea?.is_comp_wall && (eloUnlockTarget || lastChanceProjects.length > 0) && (
        <SmartTargetsCard
          eloUnlockTarget={eloUnlockTarget}
          lastChanceProjects={lastChanceProjects}
          lastChanceGymId={lastChanceGymId}
          lastChanceGymName={lastChanceGymName}
          targetClimberLabel={targetClimberLabel}
          activeColor={activeColor}
          onSelectBoulder={handleCardDetails}
          onApplyEloFilter={handleApplyEloFilter}
          onApplyLastChanceFilter={handleApplyLastChanceFilter}
        />
      )}

      {/* Compact Boulder Filters */}
      <BoulderFilters
        filters={boulderFilters}
        onUpdateFilters={handleUpdateFilters}
        onResetFilters={handleResetFilters}
        availableColours={availableColours}
        colourCounts={colourCounts}
        climbers={climbers}
        currentUserId={currentUserId}
        totalBouldersCount={orderedActiveBouldersInCurrentArea.length}
        filteredBouldersCount={visibleBoulders.length}
        crewSentCount={crewSentCount}
        lastChanceCount={lastChanceCount}
      />

      {/* Boulders List */}
      {loading && orderedActiveBouldersInCurrentArea.length === 0 ? (
        <BouldersLoadingSkeleton />
      ) : visibleBoulders.length > 0 ? (
        <div className="flex flex-col gap-4 sm:gap-5">
          {!currentArea
            ? (() => {
                let lastAreaId: string | null = null;
                return visibleBoulders.map((boulder) => {
                  const isNewArea = boulder.area_id !== lastAreaId;
                  lastAreaId = boulder.area_id;
                  const boulderArea = areasById.get(boulder.area_id);
                  const areaBouldersCount = areaCountsByAreaId.get(boulder.area_id) || 0;
                  const sectorResetInfo =
                    isNewArea && boulderArea ? areaResetInfoMap.get(boulderArea.id) : null;

                  return (
                    <React.Fragment key={boulder.id}>
                      {isNewArea && (
                        <div className="sticky top-[116px] sm:top-[104px] z-20 px-4 py-2.5 bg-carbon/95 backdrop-blur-md border-y border-white/[0.08] rounded-2xl my-2 flex items-center justify-between gap-2 shadow-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: activeColor }}
                              aria-hidden="true"
                            />
                            <span className="font-mono text-xs font-bold text-slate-200 uppercase tracking-wider truncate">
                              {boulderArea?.name || 'Wall Sector'}
                            </span>
                            {sectorResetInfo?.isDueForReset && (
                              <span
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 shrink-0"
                                title={`Wall set ${sectorResetInfo.weeksOld} weeks ago – reset soon`}
                              >
                                <Clock className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
                                <span>
                                  Reset (
                                  <span className="font-mono tabular-nums">
                                    {sectorResetInfo.weeksOld}w
                                  </span>
                                  )
                                </span>
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-mono font-medium text-slate-400 tabular-nums shrink-0">
                            {areaBouldersCount}{' '}
                            <span className="font-sans">
                              {areaBouldersCount === 1 ? 'climb' : 'climbs'}
                            </span>
                          </span>
                        </div>
                      )}
                      <BoulderCard
                        boulder={boulder}
                        attempts={attemptsByBoulder.get(boulder.id) || EMPTY_ATTEMPTS}
                        currentUserAttempt={
                          currentUserId
                            ? attemptsByBoulderUser.get(`${boulder.id}:${currentUserId}`)
                            : undefined
                        }
                        climbers={climbers}
                        currentUserId={currentUserId}
                        commentCount={commentsByBoulder.get(boulder.id)?.length || 0}
                        reviewSummary={reviewSummariesByBoulder.get(boulder.id)}
                        onQuickLog={handleCardQuickLog}
                        onOpenDetails={handleCardDetails}
                        onLogAttempt={logAttempt}
                      />
                    </React.Fragment>
                  );
                });
              })()
            : visibleBoulders.map((boulder) => (
                <BoulderCard
                  key={boulder.id}
                  boulder={boulder}
                  attempts={attemptsByBoulder.get(boulder.id) || EMPTY_ATTEMPTS}
                  currentUserAttempt={
                    currentUserId
                      ? attemptsByBoulderUser.get(`${boulder.id}:${currentUserId}`)
                      : undefined
                  }
                  climbers={climbers}
                  currentUserId={currentUserId}
                  commentCount={commentsByBoulder.get(boulder.id)?.length || 0}
                  reviewSummary={reviewSummariesByBoulder.get(boulder.id)}
                  onQuickLog={handleCardQuickLog}
                  onOpenDetails={handleCardDetails}
                  onLogAttempt={logAttempt}
                />
              ))}
        </div>
      ) : orderedActiveBouldersInCurrentArea.length > 0 ? (
        <div className="ds-card flex flex-col items-center justify-center p-6 sm:p-8 text-center gap-3 my-4">
          <div className="p-3 bg-surface-elevated rounded-lg" style={{ color: activeColor }}>
            <Filter className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-mono text-sm font-bold text-slate-100">
              No matching boulders found
            </h3>
            <p className="text-xs text-slate-400 max-w-xs mt-1">
              No climbs matched your filter criteria. Try adjusting your grade range or switching
              status to &quot;All&quot;.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            style={{ backgroundColor: activeColor }}
            className="mt-1 min-h-[44px] flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold text-black active-press shadow"
          >
            <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
            <span>Reset All Filters</span>
          </button>
        </div>
      ) : (
        <div className="ds-card flex flex-col items-center justify-center p-6 sm:p-8 text-center gap-3 my-6">
          <div className="p-3 bg-surface-elevated rounded-lg" style={{ color: activeColor }}>
            <Compass className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-mono text-sm font-bold text-slate-100">No climbs here yet</h3>
            <p className="text-xs text-slate-400 max-w-xs mt-1">
              Be the first to log a new problem in this sector.
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap justify-center mt-1">
            <button
              type="button"
              onClick={onOpenAddBoulder}
              style={{ backgroundColor: activeColor }}
              className="min-h-[44px] flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold text-black active-press shadow"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              <span>Add Single Climb</span>
            </button>
            <button
              type="button"
              onClick={onOpenBulkAdd}
              style={{ color: activeColor, borderColor: `${activeColor}50` }}
              className="min-h-[44px] flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold bg-surface-elevated hover:bg-surface-high border active-press shadow"
            >
              <Layers className="w-4 h-4" aria-hidden="true" />
              <span>Bulk Log Wall Set</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
