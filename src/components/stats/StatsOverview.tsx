import React, { useCallback, useMemo, useState } from 'react';
import { Attempt, Boulder, BoulderReview, Gym, GymArea, Profile } from '../../types';
import { ClimberStatsData, AccoladeItem } from '../../lib/statsEngine';
import { computeReviewAnalytics } from '../../lib/reviews';
import {
  AreaBreakdownItem,
  buildGymCoverageSummary,
  computeEfficiencyMetrics,
  computeGradeConversionRows,
  computeGradePyramidData,
  computeTimelineData
} from './selectors';
import { StatsScopeBar } from './StatsScopeBar';
import { KpiStrip } from './KpiStrip';
import { StatsEloCard } from './StatsEloCard';
import { GradePyramidSection } from './GradePyramidSection';
import { GradeConversionSection } from './GradeConversionSection';
import { ProgressTimelineSection } from './ProgressTimelineSection';
import { GymCoverageSection } from './GymCoverageSection';
import { ReviewAnalyticsSection } from './ReviewAnalyticsSection';
import { AccoladesSection } from './AccoladesSection';

export type { AreaBreakdownItem };

export interface StatsOverviewProps {
  viewMode: 'my' | 'group';
  onSetViewMode: (mode: 'my' | 'group') => void;
  selectedClimberId: string;
  onSelectClimberId: (id: string) => void;
  activeStats: ClimberStatsData;
  climbers: Profile[];
  currentUserId?: string;
  activeColor: string;
  showAccolades: boolean;
  onToggleAccolades: (show: boolean) => void;
  accoladesList: AccoladeItem[];
  areaBreakdown: AreaBreakdownItem[];
  activeGymBoulders: Boulder[];
  completionPct: number;
  userSentActiveBouldersCount: number;
  reviews?: BoulderReview[];
  onSelectBoulder?: (boulder: Boulder) => void;
  gyms?: Gym[];
  areas?: GymArea[];
  selectedGymId?: string;
  onSelectGymId?: (id: string) => void;
  filteredAttempts?: Attempt[];
  allBoulders?: Boulder[];
  allGymsBoulders?: Boulder[];
  allGymsAttempts?: Attempt[];
  displayOrderByBoulderId?: ReadonlyMap<string, number>;
}

export const StatsOverview: React.FC<StatsOverviewProps> = React.memo(
  ({
    viewMode,
    onSetViewMode,
    selectedClimberId,
    onSelectClimberId,
    activeStats,
    climbers,
    currentUserId,
    activeColor,
    showAccolades,
    onToggleAccolades,
    accoladesList,
    areaBreakdown,
    activeGymBoulders,
    completionPct,
    userSentActiveBouldersCount,
    reviews = [],
    onSelectBoulder,
    gyms = [],
    areas = [],
    selectedGymId = 'all',
    onSelectGymId,
    filteredAttempts = [],
    allBoulders = [],
    allGymsBoulders,
    allGymsAttempts,
    displayOrderByBoulderId
  }) => {
    const [gradeSortOrder, setGradeSortOrder] = useState<'asc' | 'desc'>('asc');

    const handleToggleGradeSortOrder = useCallback(() => {
      setGradeSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    }, []);

    const targetClimberId = selectedClimberId || currentUserId;

    const climberName = useMemo(() => {
      const matched = climbers.find((c) => c.id === targetClimberId);
      return matched ? matched.display_name : 'Climber';
    }, [climbers, targetClimberId]);

    const selectedGymName = useMemo(() => {
      if (!selectedGymId || selectedGymId === 'all') return null;
      return gyms.find((g) => g.id === selectedGymId)?.name || 'Selected Gym';
    }, [gyms, selectedGymId]);

    const reviewStats = useMemo(
      () =>
        computeReviewAnalytics(
          reviews,
          allBoulders.length > 0 ? allBoulders : activeGymBoulders,
          viewMode === 'my' ? (targetClimberId || null) : null
        ),
      [reviews, allBoulders, activeGymBoulders, viewMode, targetClimberId]
    );

    const efficiencyMetrics = useMemo(
      () => computeEfficiencyMetrics(filteredAttempts, viewMode, targetClimberId),
      [filteredAttempts, viewMode, targetClimberId]
    );

    const pyramidData = useMemo(
      () => computeGradePyramidData(activeStats.perGrade),
      [activeStats.perGrade]
    );

    const conversionRows = useMemo(
      () => computeGradeConversionRows(activeStats.perGrade, gradeSortOrder),
      [activeStats.perGrade, gradeSortOrder]
    );

    const timelineData = useMemo(
      () =>
        computeTimelineData(
          filteredAttempts,
          allBoulders,
          climbers,
          viewMode,
          targetClimberId,
          activeColor
        ),
      [filteredAttempts, allBoulders, climbers, viewMode, targetClimberId, activeColor]
    );

    const { gymGroups, areaNameMap } = useMemo(
      () => buildGymCoverageSummary(areaBreakdown, gyms),
      [areaBreakdown, gyms]
    );

    return (
      <div className="flex flex-col gap-6 animate-in fade-in duration-200 min-w-0">
        <StatsScopeBar
          viewMode={viewMode}
          onSetViewMode={onSetViewMode}
          selectedClimberId={selectedClimberId}
          onSelectClimberId={onSelectClimberId}
          climbers={climbers}
          currentUserId={currentUserId}
          activeColor={activeColor}
          gyms={gyms}
          selectedGymId={selectedGymId}
          onSelectGymId={onSelectGymId}
        />

        <KpiStrip viewMode={viewMode} activeStats={activeStats} activeColor={activeColor} />

        <StatsEloCard
          viewMode={viewMode}
          selectedClimberId={selectedClimberId}
          onSelectClimberId={onSelectClimberId}
          onSetViewMode={onSetViewMode}
          climbers={climbers}
          currentUserId={currentUserId}
          activeColor={activeColor}
          attempts={filteredAttempts}
          boulders={allBoulders}
          targetBoulders={allGymsBoulders}
          targetAttempts={allGymsAttempts}
          displayOrderByBoulderId={displayOrderByBoulderId}
          areas={areas}
          gyms={gyms}
          selectedGymId={selectedGymId}
          onSelectBoulder={onSelectBoulder}
        />

        <GradePyramidSection
          pyramidData={pyramidData}
          pyramidPoints={activeStats.pyramidPoints}
          efficiencyMetrics={efficiencyMetrics}
        />

        <GradeConversionSection
          rows={conversionRows}
          sortOrder={gradeSortOrder}
          onToggleSortOrder={handleToggleGradeSortOrder}
        />

        <ProgressTimelineSection
          timelineData={timelineData}
          viewMode={viewMode}
          climbers={climbers}
          activeColor={activeColor}
          onSelectBoulder={onSelectBoulder}
        />

        <GymCoverageSection
          viewMode={viewMode}
          activeColor={activeColor}
          completionPct={completionPct}
          sentActiveCount={userSentActiveBouldersCount}
          totalActiveCount={activeGymBoulders.length}
          selectedGymName={selectedGymName}
          gymGroups={gymGroups}
        />

        <ReviewAnalyticsSection
          reviewStats={reviewStats}
          viewMode={viewMode}
          climberName={climberName}
          activeColor={activeColor}
          areaNameMap={areaNameMap}
          onSelectBoulder={onSelectBoulder}
        />

        <AccoladesSection
          accoladesList={accoladesList}
          showAccolades={showAccolades}
          onToggleAccolades={onToggleAccolades}
          activeColor={activeColor}
        />
      </div>
    );
  }
);

StatsOverview.displayName = 'StatsOverview';
