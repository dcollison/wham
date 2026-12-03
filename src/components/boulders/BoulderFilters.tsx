import React, { useState, useCallback, useMemo } from 'react';
import { Grade, GRADES, Profile } from '../../types';
import { useAuthState } from '../../context/AuthContext';
import { StatusAndGradeBar } from './filters/StatusAndGradeBar';
import { ActiveFilterChips } from './filters/ActiveFilterChips';
import { FilterSheetModal } from './filters/FilterSheetModal';
import {
  BoulderFiltersState,
  GRADE_PRESETS,
  SortByType,
  StatusFilterType
} from './filters/types';

export type { StatusFilterType, SortByType, BoulderFiltersState };

export interface BoulderFiltersProps {
  filters: BoulderFiltersState;
  onUpdateFilters: (updater: (prev: BoulderFiltersState) => BoulderFiltersState) => void;
  onResetFilters: () => void;
  availableColours: string[];
  colourCounts: Record<string, number>;
  climbers: Profile[];
  currentUserId?: string;
  totalBouldersCount: number;
  filteredBouldersCount: number;
  crewSentCount?: number;
  lastChanceCount?: number;
}

const BoulderFiltersComponent: React.FC<BoulderFiltersProps> = ({
  filters,
  onUpdateFilters,
  onResetFilters,
  availableColours,
  colourCounts,
  climbers,
  currentUserId,
  totalBouldersCount,
  filteredBouldersCount,
  crewSentCount = 0,
  lastChanceCount = 0
}) => {
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const { climbersById } = useAuthState();

  const activeClimber = currentUserId
    ? climbersById.get(currentUserId) ?? climbers.find((c) => c.id === currentUserId)
    : undefined;
  const activeColor = activeClimber?.accent_color || '#F59E0B';

  const activePreset = useMemo(
    () =>
      GRADE_PRESETS.find((p) => {
        if (p.min === null && p.max === null) {
          return filters.minGrade === null && filters.maxGrade === null;
        }
        return filters.minGrade === p.min && filters.maxGrade === p.max;
      }),
    [filters.minGrade, filters.maxGrade]
  );

  const isCustomGradeRange =
    (filters.minGrade !== null || filters.maxGrade !== null) && !activePreset;

  const modalActiveFiltersCount =
    (filters.selectedColour !== null ? 1 : 0) +
    (filters.sortBy !== 'position' ? 1 : 0) +
    (currentUserId && filters.targetClimberId !== currentUserId ? 1 : 0) +
    (isCustomGradeRange ? 1 : 0);

  const isAnyFilterActive = Boolean(
    filters.minGrade !== null ||
      filters.maxGrade !== null ||
      filters.statusFilter !== 'all' ||
      filters.selectedColour !== null ||
      filters.sortBy !== 'position' ||
      (currentUserId && filters.targetClimberId !== currentUserId)
  );

  const targetClimber = filters.targetClimberId
    ? climbersById.get(filters.targetClimberId) ??
      climbers.find((c) => c.id === filters.targetClimberId)
    : undefined;
  const targetClimberName =
    filters.targetClimberId === currentUserId
      ? 'You'
      : targetClimber?.display_name || 'Climber';

  const handleOpenModal = useCallback(() => setIsModalOpen(true), []);
  const handleCloseModal = useCallback(() => setIsModalOpen(false), []);

  const handleSelectStatus = useCallback(
    (statusFilter: StatusFilterType) => {
      onUpdateFilters((prev) => ({ ...prev, statusFilter }));
    },
    [onUpdateFilters]
  );

  const handleSelectPreset = useCallback(
    (min: Grade | null, max: Grade | null) => {
      onUpdateFilters((prev) => ({
        ...prev,
        minGrade: min,
        maxGrade: max
      }));
    },
    [onUpdateFilters]
  );

  const handleMinGradeChange = useCallback(
    (gradeStr: string) => {
      const newMin = gradeStr === 'ALL' ? null : (gradeStr as Grade);
      onUpdateFilters((prev) => {
        let newMax = prev.maxGrade;
        if (newMin && newMax && GRADES.indexOf(newMin) > GRADES.indexOf(newMax)) {
          newMax = newMin;
        }
        return { ...prev, minGrade: newMin, maxGrade: newMax };
      });
    },
    [onUpdateFilters]
  );

  const handleMaxGradeChange = useCallback(
    (gradeStr: string) => {
      const newMax = gradeStr === 'ALL' ? null : (gradeStr as Grade);
      onUpdateFilters((prev) => {
        let newMin = prev.minGrade;
        if (newMin && newMax && GRADES.indexOf(newMax) < GRADES.indexOf(newMin)) {
          newMin = newMax;
        }
        return { ...prev, minGrade: newMin, maxGrade: newMax };
      });
    },
    [onUpdateFilters]
  );

  const handleClearStatus = useCallback(() => {
    onUpdateFilters((prev) => ({ ...prev, statusFilter: 'all' }));
  }, [onUpdateFilters]);

  const handleClearGrade = useCallback(() => {
    handleSelectPreset(null, null);
  }, [handleSelectPreset]);

  const handleClearTargetClimber = useCallback(() => {
    if (!currentUserId) return;
    onUpdateFilters((prev) => ({ ...prev, targetClimberId: currentUserId }));
  }, [currentUserId, onUpdateFilters]);

  const handleClearColour = useCallback(() => {
    onUpdateFilters((prev) => ({ ...prev, selectedColour: null }));
  }, [onUpdateFilters]);

  const handleClearSort = useCallback(() => {
    onUpdateFilters((prev) => ({ ...prev, sortBy: 'position' }));
  }, [onUpdateFilters]);

  return (
    <div className="flex flex-col gap-2.5">
      <StatusAndGradeBar
        statusFilter={filters.statusFilter}
        activePreset={activePreset}
        activeColor={activeColor}
        modalActiveFiltersCount={modalActiveFiltersCount}
        crewSentCount={crewSentCount}
        lastChanceCount={lastChanceCount}
        targetClimberName={targetClimberName}
        onSelectStatus={handleSelectStatus}
        onSelectPreset={handleSelectPreset}
        onOpenModal={handleOpenModal}
      />

      <ActiveFilterChips
        filters={filters}
        isAnyFilterActive={isAnyFilterActive}
        isCustomGradeRange={isCustomGradeRange}
        currentUserId={currentUserId}
        targetClimberName={targetClimberName}
        totalBouldersCount={totalBouldersCount}
        filteredBouldersCount={filteredBouldersCount}
        onClearStatus={handleClearStatus}
        onClearGrade={handleClearGrade}
        onClearTargetClimber={handleClearTargetClimber}
        onClearColour={handleClearColour}
        onClearSort={handleClearSort}
        onResetFilters={onResetFilters}
      />

      <FilterSheetModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        filters={filters}
        activePreset={activePreset}
        activeColor={activeColor}
        availableColours={availableColours}
        colourCounts={colourCounts}
        climbers={climbers}
        currentUserId={currentUserId}
        targetClimberName={targetClimberName}
        filteredBouldersCount={filteredBouldersCount}
        onUpdateFilters={onUpdateFilters}
        onSelectPreset={handleSelectPreset}
        onMinGradeChange={handleMinGradeChange}
        onMaxGradeChange={handleMaxGradeChange}
        onResetFilters={onResetFilters}
      />
    </div>
  );
};

export const BoulderFilters = React.memo(BoulderFiltersComponent);
