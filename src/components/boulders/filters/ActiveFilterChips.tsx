import React from 'react';
import { X, RotateCcw, User, Users, Flame } from 'lucide-react';
import { HoldSwatch } from '../HoldSwatch';
import { BoulderFiltersState, SORT_LABELS } from './types';

export interface ActiveFilterChipsProps {
  filters: BoulderFiltersState;
  isAnyFilterActive: boolean;
  isCustomGradeRange: boolean;
  currentUserId?: string;
  targetClimberName: string;
  totalBouldersCount: number;
  filteredBouldersCount: number;
  onClearStatus: () => void;
  onClearGrade: () => void;
  onClearTargetClimber: () => void;
  onClearColour: () => void;
  onClearSort: () => void;
  onResetFilters: () => void;
}

const ActiveFilterChipsComponent: React.FC<ActiveFilterChipsProps> = ({
  filters,
  isAnyFilterActive,
  isCustomGradeRange,
  currentUserId,
  targetClimberName,
  totalBouldersCount,
  filteredBouldersCount,
  onClearStatus,
  onClearGrade,
  onClearTargetClimber,
  onClearColour,
  onClearSort,
  onResetFilters
}) => {
  if (!isAnyFilterActive) {
    return (
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>
          <span className="font-mono tabular-nums text-slate-300">{totalBouldersCount}</span>{' '}
          {totalBouldersCount === 1 ? 'climb' : 'climbs'} in wall flow order
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-xs">
      <span className="text-slate-400 text-xs font-mono tabular-nums shrink-0">
        <strong className="text-white">{filteredBouldersCount}</strong>
        <span>/{totalBouldersCount}</span> <span className="font-sans">climbs</span>
      </span>

      {/* Smart status filter chip (Crew Sent / Last Chance) */}
      {(filters.statusFilter === 'crew-sent' || filters.statusFilter === 'last-chance') && (
        <span
          className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full text-[11px] font-semibold shrink-0 border ${
            filters.statusFilter === 'crew-sent'
              ? 'bg-amber-500/15 text-amber-200 border-amber-500/35'
              : 'bg-rose-500/15 text-rose-200 border-rose-500/35'
          }`}
        >
          {filters.statusFilter === 'crew-sent' ? (
            <>
              <Users className="w-3 h-3 text-amber-400" aria-hidden="true" />
              <span>Crew Sent (2+)</span>
            </>
          ) : (
            <>
              <Flame className="w-3 h-3 text-rose-400" aria-hidden="true" />
              <span>Last Chance (5w+)</span>
            </>
          )}
          <button
            type="button"
            onClick={onClearStatus}
            aria-label="Clear smart status filter"
            className="relative p-1 rounded-full hover:text-white hover:bg-surface-high transition-colors before:content-[''] before:absolute before:-inset-2"
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      )}

      {/* Custom grade range chip */}
      {isCustomGradeRange && (
        <span className="inline-flex items-center gap-1 bg-surface-elevated text-slate-200 border border-white/[0.1] pl-2.5 pr-1 py-1 rounded-full text-[11px] font-mono tabular-nums font-semibold shrink-0">
          <span>
            {filters.minGrade || 'VB'} – {filters.maxGrade || 'V10+'}
          </span>
          <button
            type="button"
            onClick={onClearGrade}
            aria-label="Clear custom grade range"
            className="relative p-1 rounded-full hover:text-white hover:bg-surface-high transition-colors before:content-[''] before:absolute before:-inset-2"
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      )}

      {/* Climber perspective chip */}
      {currentUserId && filters.targetClimberId !== currentUserId && (
        <span className="inline-flex items-center gap-1 bg-surface-elevated text-slate-200 border border-white/[0.1] pl-2.5 pr-1 py-1 rounded-full text-[11px] font-semibold shrink-0">
          <User className="w-3 h-3 text-slate-400" aria-hidden="true" />
          <span>{targetClimberName}</span>
          <button
            type="button"
            onClick={onClearTargetClimber}
            aria-label={`Clear ${targetClimberName} climber filter`}
            className="relative p-1 rounded-full hover:text-white hover:bg-surface-high transition-colors before:content-[''] before:absolute before:-inset-2"
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      )}

      {/* Hold colour chip */}
      {filters.selectedColour && (
        <span className="inline-flex items-center gap-1.5 bg-surface-elevated text-slate-200 border border-white/[0.1] pl-2.5 pr-1 py-1 rounded-full text-[11px] font-semibold shrink-0">
          <HoldSwatch color={filters.selectedColour} size="xs" />
          <span>{filters.selectedColour}</span>
          <button
            type="button"
            onClick={onClearColour}
            aria-label={`Clear ${filters.selectedColour} hold filter`}
            className="relative p-1 rounded-full hover:text-white hover:bg-surface-high transition-colors before:content-[''] before:absolute before:-inset-2"
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      )}

      {/* Sort chip */}
      {filters.sortBy !== 'position' && (
        <span className="inline-flex items-center gap-1 bg-surface-elevated text-slate-200 border border-white/[0.1] pl-2.5 pr-1 py-1 rounded-full text-[11px] font-semibold shrink-0">
          <span>{SORT_LABELS[filters.sortBy]}</span>
          <button
            type="button"
            onClick={onClearSort}
            aria-label="Reset sort order to clockwise"
            className="relative p-1 rounded-full hover:text-white hover:bg-surface-high transition-colors before:content-[''] before:absolute before:-inset-2"
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      )}

      {/* Reset all button */}
      <button
        type="button"
        onClick={onResetFilters}
        className="min-h-[36px] relative before:content-[''] before:absolute before:-inset-y-1 before:-inset-x-1 flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-white transition-colors ml-auto shrink-0 px-2"
      >
        <RotateCcw className="w-3 h-3" aria-hidden="true" />
        <span>Reset</span>
      </button>
    </div>
  );
};

export const ActiveFilterChips = React.memo(ActiveFilterChipsComponent);
