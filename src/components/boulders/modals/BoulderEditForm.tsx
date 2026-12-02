import React from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  Check,
  Loader2,
  MapPin,
  Pencil,
  Trash2,
  Trophy
} from 'lucide-react';
import { Boulder, Grade, GymArea } from '../../../types';
import { isWinterSeriesBoulder } from '../../../lib/winterSeries';
import { HoldBadge } from '../HoldBadge';
import { HoldColorPicker } from './HoldColorPicker';
import { GradePicker } from './GradePicker';

export interface BoulderEditFormProps {
  boulder: Boulder;
  activeColor: string;
  availableGymAreas: GymArea[];
  editHoldColour: string;
  editGrade: Grade;
  editAreaId: string;
  editRestoreOnMove: boolean;
  editNotes: string;
  editIsComp: boolean;
  editCompNumber: number;
  isSavingEdit: boolean;
  editError: string | null;
  onChangeHoldColour: (color: string) => void;
  onChangeGrade: (grade: Grade) => void;
  onChangeAreaId: (areaId: string) => void;
  onChangeRestoreOnMove: (restore: boolean) => void;
  onChangeNotes: (notes: string) => void;
  onToggleIsComp: () => void;
  onChangeCompNumber: (num: number) => void;
  onRequestDelete: () => void;
  onCancel: () => void;
  onSave: () => void;
}

export const BoulderEditForm: React.FC<BoulderEditFormProps> = ({
  boulder,
  activeColor,
  availableGymAreas,
  editHoldColour,
  editGrade,
  editAreaId,
  editRestoreOnMove,
  editNotes,
  editIsComp,
  editCompNumber,
  isSavingEdit,
  editError,
  onChangeHoldColour,
  onChangeGrade,
  onChangeAreaId,
  onChangeRestoreOnMove,
  onChangeNotes,
  onToggleIsComp,
  onChangeCompNumber,
  onRequestDelete,
  onCancel,
  onSave
}) => {
  return (
    <div className="bg-surface-elevated border border-amber-400/60 rounded-xl p-4 flex flex-col gap-4 animate-in fade-in zoom-in-95">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Pencil className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-white tabular-nums truncate">
            Edit Climb #{boulder.display_order ?? Math.round(boulder.position_order)}
          </span>
        </div>
        <HoldBadge
          color={editHoldColour}
          grade={editGrade}
          isComp={editIsComp}
          compNumber={editIsComp ? editCompNumber : undefined}
          size="sm"
        />
      </div>

      {editError && (
        <div className="p-3 rounded-lg bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{editError}</span>
        </div>
      )}

      {/* Shared Hold Colour Picker */}
      <HoldColorPicker
        value={editHoldColour}
        onChange={onChangeHoldColour}
        activeColor={activeColor}
        disabled={isSavingEdit}
      />

      {/* Comp Wall Problem Toggle & Number Picker */}
      <div className="flex flex-col gap-2 p-3 rounded-lg bg-carbon border border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Comp Wall Problem</span>
          </span>
          <button
            type="button"
            disabled={isSavingEdit}
            onClick={onToggleIsComp}
            className={`min-h-[38px] px-3 py-1 rounded-full text-xs font-bold transition-all active-press disabled:opacity-50 ${
              editIsComp
                ? 'bg-amber-400 text-black'
                : 'bg-surface-elevated text-slate-300 hover:text-white border border-white/[0.1]'
            }`}
          >
            {editIsComp ? 'On' : 'Off'}
          </button>
        </div>

        {editIsComp ? (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
            <div className="min-w-0">
              <span className="text-xs text-slate-300 font-medium block">
                Problem number on wall
              </span>
              <span className="text-[11px] text-amber-300 tabular-nums block">
                {isWinterSeriesBoulder({ id: boulder.id, area_id: editAreaId || boulder.area_id })
                  ? '3 / 2 / 1 comp points (Flash / Top / Zone)'
                  : '10 / 7 / 4 festival points'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono text-base font-bold text-amber-400">#</span>
              <input
                type="number"
                min="1"
                max="200"
                disabled={isSavingEdit}
                value={editCompNumber || ''}
                onChange={(e) => onChangeCompNumber(Math.max(1, parseInt(e.target.value, 10) || 1))}
                aria-label="Comp problem number"
                className="w-20 min-h-[44px] ds-input font-mono tabular-nums font-bold text-center text-sm rounded-md py-1.5 px-2 focus:border-amber-400"
              />
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            Standard V-graded boulder. Appears in career grade charts.
          </p>
        )}
      </div>

      {/* Shared Grade Picker (when not comp) */}
      {!editIsComp && (
        <GradePicker
          value={editGrade}
          onChange={onChangeGrade}
          activeColor={activeColor}
          layout="strip"
          disabled={isSavingEdit}
        />
      )}

      {/* Sector / Wall Area Dropdown */}
      {availableGymAreas.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="edit-boulder-sector"
              className="ds-label flex items-center gap-1.5"
            >
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              <span>Sector / Wall Area</span>
            </label>
            {editAreaId !== boulder.area_id && (
              <span className="text-[11px] font-semibold text-amber-400 flex items-center gap-1">
                <ArrowRightLeft className="w-3 h-3" />
                <span>Will move on save</span>
              </span>
            )}
          </div>
          <select
            id="edit-boulder-sector"
            value={editAreaId}
            disabled={isSavingEdit}
            onChange={(e) => onChangeAreaId(e.target.value)}
            className="ds-input min-h-[44px] text-xs rounded-lg p-2.5 font-medium cursor-pointer"
          >
            {availableGymAreas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} {a.id === boulder.area_id ? '(Current Sector)' : ''}
              </option>
            ))}
          </select>
          {boulder.is_archived && editAreaId !== boulder.area_id && (
            <label className="flex items-center gap-2 cursor-pointer pt-1 select-none min-h-[36px]">
              <input
                type="checkbox"
                checked={editRestoreOnMove}
                disabled={isSavingEdit}
                onChange={(e) => onChangeRestoreOnMove(e.target.checked)}
                className="w-4 h-4 rounded bg-carbon border-white/[0.2] text-amber-400 focus:ring-0"
              />
              <span className="text-xs text-slate-300 font-medium">
                Restore climb to active wall in target sector
              </span>
            </label>
          )}
        </div>
      )}

      {/* Notes / Beta Input */}
      <div className="flex flex-col gap-1.5">
        <label className="ds-label" htmlFor="edit-boulder-notes">
          Beta Notes
        </label>
        <textarea
          id="edit-boulder-notes"
          value={editNotes}
          disabled={isSavingEdit}
          onChange={(e) => onChangeNotes(e.target.value)}
          placeholder="Crux beta, foot placements, or problem description..."
          rows={2}
          className="ds-input text-xs rounded-lg p-3 resize-none leading-relaxed"
        />
      </div>

      {/* Action Buttons & Danger Zone */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
        <button
          type="button"
          disabled={isSavingEdit}
          onClick={onRequestDelete}
          className="min-h-[44px] px-3 py-2 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete</span>
        </button>

        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            disabled={isSavingEdit}
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-semibold text-slate-300 hover:text-white hover:bg-surface-high transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSavingEdit}
            onClick={onSave}
            style={{ backgroundColor: activeColor, color: '#000000' }}
            className="min-h-[44px] px-5 py-2 rounded-full font-black text-xs sm:text-sm active-press transition-all flex items-center gap-2 disabled:opacity-60"
          >
            {isSavingEdit ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4 stroke-[2.5]" />
            )}
            <span>{isSavingEdit ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
