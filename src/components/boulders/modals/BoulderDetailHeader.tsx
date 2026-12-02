import React from 'react';
import { Archive, Loader2, MapPin, Pencil, Trash2, X } from 'lucide-react';
import { Boulder, Grade } from '../../../types';
import { HoldBadge } from '../HoldBadge';
import { BoulderNavStepper } from './BoulderNavStepper';

export interface BoulderDetailHeaderProps {
  boulder: Boulder;
  isEditing: boolean;
  editHoldColour: string;
  editGrade: Grade;
  editIsComp: boolean;
  editCompNumber: number;
  resolvedAreaName?: string;
  resolvedGymName?: string;
  currentIndex: number;
  totalFiltered: number;
  prevBoulder: Boulder | null;
  nextBoulder: Boulder | null;
  isArchiving: boolean;
  isBusy: boolean;
  onNavigateBoulder?: (boulder: Boulder) => void;
  onToggleEdit: () => void;
  onToggleArchive: () => void;
  onRequestDelete: () => void;
  onClose: () => void;
  swipeHandlers?: {
    onTouchStart: (e: React.TouchEvent) => void;
    onTouchEnd: (e: React.TouchEvent) => void;
  };
}

export const BoulderDetailHeader: React.FC<BoulderDetailHeaderProps> = React.memo(({
  boulder,
  isEditing,
  editHoldColour,
  editGrade,
  editIsComp,
  editCompNumber,
  resolvedAreaName,
  resolvedGymName,
  currentIndex,
  totalFiltered,
  prevBoulder,
  nextBoulder,
  isArchiving,
  isBusy,
  onNavigateBoulder,
  onToggleEdit,
  onToggleArchive,
  onRequestDelete,
  onClose,
  swipeHandlers
}) => {
  const displayCompNumber = isEditing ? editCompNumber : boulder.comp_number;
  const displayIsComp = isEditing ? editIsComp : boulder.is_comp;
  const showPositionBadge = !(displayIsComp && displayCompNumber != null);
  const hasFilter = currentIndex !== -1 && totalFiltered > 0;

  return (
    <div
      className="flex flex-col gap-2 px-4 sm:px-5 py-3 border-b border-white/[0.08] bg-slate-900/95 sticky top-0 z-10 shrink-0"
      {...swipeHandlers}
    >
      {/* Row 1: Hold Badge + Action Buttons */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <HoldBadge
            color={isEditing ? editHoldColour : boulder.hold_colour}
            grade={isEditing ? editGrade : boulder.grade}
            isComp={displayIsComp}
            compNumber={displayCompNumber}
            size="md"
          />
          {showPositionBadge && (
            <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full shrink-0 tabular-nums text-slate-200 bg-surface-elevated border border-white/[0.08]">
              #{boulder.display_order ?? Math.round(boulder.position_order)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={onToggleEdit}
            aria-label={isEditing ? 'Cancel editing climb' : 'Edit climb'}
            title={isEditing ? 'Cancel Editing' : 'Edit Climb (Colour, Grade, Beta)'}
            className={`min-w-[42px] min-h-[42px] rounded-full flex items-center justify-center transition-colors active-press disabled:opacity-40 ${
              isEditing
                ? 'bg-amber-400 text-slate-950 font-bold shadow'
                : 'text-slate-400 hover:text-white hover:bg-surface-high'
            }`}
          >
            <Pencil className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={onToggleArchive}
            aria-label={boulder.is_archived ? 'Restore climb' : 'Archive climb'}
            title={boulder.is_archived ? 'Restore / Unarchive Climb' : 'Archive Climb'}
            className="min-w-[42px] min-h-[42px] rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-surface-high transition-colors active-press disabled:opacity-40"
          >
            {isArchiving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Archive className="w-4 h-4" />}
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={onRequestDelete}
            aria-label="Delete climb permanently"
            title="Permanently Delete Climb"
            className="min-w-[42px] min-h-[42px] rounded-full flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition-colors active-press disabled:opacity-40"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            aria-label="Close climb details"
            className="min-w-[42px] min-h-[42px] -mr-1 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-surface-high transition-colors active-press disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Row 2: Sector Location + Prev/Next Stepper */}
      {(resolvedAreaName || hasFilter) && (
        <div className="flex items-center justify-between gap-2">
          {resolvedAreaName ? (
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 truncate min-w-0"
              title={`Wall Sector: ${resolvedAreaName}${resolvedGymName ? ` • ${resolvedGymName}` : ''}`}
            >
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">{resolvedAreaName}</span>
            </span>
          ) : (
            <span />
          )}

          {hasFilter && (
            <BoulderNavStepper
              currentIndex={currentIndex}
              total={totalFiltered}
              prevBoulder={prevBoulder}
              nextBoulder={nextBoulder}
              onNavigate={onNavigateBoulder}
              disabled={isBusy}
            />
          )}
        </div>
      )}
    </div>
  );
});

BoulderDetailHeader.displayName = 'BoulderDetailHeader';
