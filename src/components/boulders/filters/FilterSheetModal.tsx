import React, { useCallback } from 'react';
import { Grade, Profile } from '../../../types';
import {
  Check,
  Clock,
  CircleDashed,
  SlidersHorizontal,
  ArrowUpDown,
  User,
  Users,
  Flame
} from 'lucide-react';
import { ModalShell } from '../../ui';
import { HoldColorFilter } from './HoldColorFilter';
import { GradeRangeFilter } from './GradeRangeFilter';
import {
  BoulderFiltersState,
  GradePreset,
  SortByType,
  StatusFilterType
} from './types';

export interface FilterSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: BoulderFiltersState;
  activePreset: GradePreset | undefined;
  activeColor: string;
  availableColours: string[];
  colourCounts: Record<string, number>;
  climbers: Profile[];
  currentUserId?: string;
  targetClimberName: string;
  filteredBouldersCount: number;
  onUpdateFilters: (updater: (prev: BoulderFiltersState) => BoulderFiltersState) => void;
  onSelectPreset: (min: Grade | null, max: Grade | null) => void;
  onMinGradeChange: (gradeStr: string) => void;
  onMaxGradeChange: (gradeStr: string) => void;
  onResetFilters: () => void;
}

const FilterSheetModalComponent: React.FC<FilterSheetModalProps> = ({
  isOpen,
  onClose,
  filters,
  activePreset,
  activeColor,
  availableColours,
  colourCounts,
  climbers,
  currentUserId,
  targetClimberName,
  filteredBouldersCount,
  onUpdateFilters,
  onSelectPreset,
  onMinGradeChange,
  onMaxGradeChange,
  onResetFilters
}) => {
  const handleSelectColour = useCallback(
    (colour: string | null) => {
      onUpdateFilters((p) => ({ ...p, selectedColour: colour }));
    },
    [onUpdateFilters]
  );

  const handleSelectStatus = useCallback(
    (status: StatusFilterType) => {
      onUpdateFilters((p) => ({ ...p, statusFilter: status }));
    },
    [onUpdateFilters]
  );

  const footer = (
    <div className="flex items-center justify-between gap-3">
      <button
        type="button"
        onClick={onResetFilters}
        className="min-h-[44px] px-4 py-2.5 rounded-full text-xs font-bold text-slate-300 hover:text-white transition-colors active-press"
      >
        Reset All
      </button>

      <button
        type="button"
        onClick={onClose}
        className="min-h-[44px] px-6 py-2.5 rounded-full text-xs font-bold shadow-md active-press transition-transform"
        style={{ backgroundColor: activeColor, color: '#000000' }}
      >
        Apply (<span className="font-mono tabular-nums">{filteredBouldersCount}</span> climbs)
      </button>
    </div>
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      placement="responsive"
      title="Filter & Sort"
      headerIcon={<SlidersHorizontal className="w-4 h-4" style={{ color: activeColor }} />}
      footer={footer}
      closeButtonLabel="Close filter and sort"
      bodyClassName="p-4 sm:p-5 flex flex-col gap-5"
    >
      {/* Section 1: Climber Perspective */}
      <div className="flex flex-col gap-2">
        <span className="ds-label flex items-center gap-1.5">
          <User className="w-3.5 h-3.5" style={{ color: activeColor }} aria-hidden="true" />
          <span>Climber</span>
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {climbers.map((c) => {
            const isSelected = filters.targetClimberId === c.id;
            const isCurrent = c.id === currentUserId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onUpdateFilters((p) => ({ ...p, targetClimberId: c.id }))}
                aria-pressed={isSelected}
                className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors active-press ${
                  isSelected
                    ? 'bg-surface-high text-white'
                    : 'bg-carbon border-white/[0.08] text-slate-300 hover:text-white'
                }`}
                style={
                  isSelected
                    ? { borderColor: c.accent_color || activeColor, color: '#fff' }
                    : undefined
                }
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: c.accent_color || '#F59E0B' }}
                  aria-hidden="true"
                />
                <span className="truncate">{c.display_name}</span>
                {isCurrent && <span className="text-[10px] text-slate-400 shrink-0">(You)</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Send Status */}
      <div className="flex flex-col gap-2">
        <span className="ds-label">Send Status ({targetClimberName})</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => handleSelectStatus('all')}
            aria-pressed={filters.statusFilter === 'all'}
            className={`min-h-[44px] py-2 rounded-xl transition-colors text-center border active-press ${
              filters.statusFilter === 'all'
                ? 'bg-surface-high text-white border-white/[0.16] shadow-sm'
                : 'bg-carbon text-slate-300 border-white/[0.08] hover:text-white'
            }`}
          >
            All
          </button>

          <button
            type="button"
            onClick={() => handleSelectStatus('unsent')}
            aria-pressed={filters.statusFilter === 'unsent'}
            style={
              filters.statusFilter === 'unsent'
                ? {
                    backgroundColor: `${activeColor}20`,
                    color: activeColor,
                    borderColor: `${activeColor}50`
                  }
                : undefined
            }
            className={`min-h-[44px] py-2 rounded-xl transition-colors text-center flex items-center justify-center gap-1 border active-press ${
              filters.statusFilter === 'unsent'
                ? 'shadow-sm'
                : 'bg-carbon text-slate-300 border-white/[0.08] hover:text-white'
            }`}
          >
            <CircleDashed
              className="w-3.5 h-3.5 shrink-0"
              style={filters.statusFilter === 'unsent' ? { color: activeColor } : undefined}
              aria-hidden="true"
            />
            <span>To Do</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectStatus('sent')}
            aria-pressed={filters.statusFilter === 'sent'}
            className={`min-h-[44px] py-2 rounded-xl transition-colors text-center flex items-center justify-center gap-1 border active-press ${
              filters.statusFilter === 'sent'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-sm'
                : 'bg-carbon text-slate-300 border-white/[0.08] hover:text-white'
            }`}
          >
            <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5] shrink-0" aria-hidden="true" />
            <span>Sent</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectStatus('projecting')}
            aria-pressed={filters.statusFilter === 'projecting'}
            className={`min-h-[44px] py-2 rounded-xl transition-colors text-center flex items-center justify-center gap-1 border active-press ${
              filters.statusFilter === 'projecting'
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/50 shadow-sm'
                : 'bg-carbon text-slate-300 border-white/[0.08] hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-sky-400 stroke-[2.5] shrink-0" aria-hidden="true" />
            <span>Projects</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectStatus('crew-sent')}
            aria-pressed={filters.statusFilter === 'crew-sent'}
            className={`col-span-2 min-h-[44px] py-2 px-3 rounded-xl transition-colors text-center flex items-center justify-center gap-1.5 border active-press ${
              filters.statusFilter === 'crew-sent'
                ? 'bg-amber-500/20 text-amber-200 border-amber-400/50 shadow-sm'
                : 'bg-carbon text-slate-300 border-white/[0.08] hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Crew Sent (2+), Unsent</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectStatus('last-chance')}
            aria-pressed={filters.statusFilter === 'last-chance'}
            className={`col-span-2 min-h-[44px] py-2 px-3 rounded-xl transition-colors text-center flex items-center justify-center gap-1.5 border active-press ${
              filters.statusFilter === 'last-chance'
                ? 'bg-rose-500/20 text-rose-200 border-rose-400/50 shadow-sm'
                : 'bg-carbon text-slate-300 border-white/[0.08] hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
            <span>Last Chance Projects (5w+)</span>
          </button>
        </div>
      </div>

      {/* Section 3: Grade Range */}
      <GradeRangeFilter
        minGrade={filters.minGrade}
        maxGrade={filters.maxGrade}
        activePreset={activePreset}
        activeColor={activeColor}
        onSelectPreset={onSelectPreset}
        onMinGradeChange={onMinGradeChange}
        onMaxGradeChange={onMaxGradeChange}
      />

      {/* Section 4: Hold Colour / Circuit */}
      <HoldColorFilter
        availableColours={availableColours}
        colourCounts={colourCounts}
        selectedColour={filters.selectedColour}
        activeColor={activeColor}
        onSelectColour={handleSelectColour}
      />

      {/* Section 5: Sort Order */}
      <label className="flex flex-col gap-2">
        <span className="ds-label flex items-center gap-1.5">
          <ArrowUpDown className="w-3.5 h-3.5" style={{ color: activeColor }} aria-hidden="true" />
          <span>Sort By</span>
        </span>
        <select
          value={filters.sortBy}
          onChange={(e) =>
            onUpdateFilters((p) => ({ ...p, sortBy: e.target.value as SortByType }))
          }
          className="ds-input min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer"
        >
          <option value="position">Wall Flow (Clockwise)</option>
          <option value="grade-asc">Grade: Low to High (VB → V10+)</option>
          <option value="grade-desc">Grade: High to Low (V10+ → VB)</option>
          <option value="most-sent">Most Sent by Crew</option>
          <option value="least-sent">Unsent by Crew First</option>
        </select>
      </label>
    </ModalShell>
  );
};

export const FilterSheetModal = React.memo(FilterSheetModalComponent);
