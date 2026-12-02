import React from 'react';
import { Calendar, Trophy } from 'lucide-react';
import { GymArea } from '../../../types';
import { isWinterSeriesAreaId } from '../../../lib/winterSeries';

export interface BulkWallConfigBarProps {
  gymAreas: GymArea[];
  effectiveAreaId: string;
  displayAreaName: string;
  existingActiveCount: number;
  dateAdded: string;
  archiveExisting: boolean;
  isCompClimbs: boolean;
  activeColor: string;
  disabled?: boolean;
  onChangeArea: (areaId: string) => void;
  onChangeDate: (date: string) => void;
  onChangeArchiveExisting: (archive: boolean) => void;
  onToggleCompClimbs: () => void;
}

export const BulkWallConfigBar: React.FC<BulkWallConfigBarProps> = React.memo(({
  gymAreas,
  effectiveAreaId,
  displayAreaName,
  existingActiveCount,
  dateAdded,
  archiveExisting,
  isCompClimbs,
  activeColor,
  disabled = false,
  onChangeArea,
  onChangeDate,
  onChangeArchiveExisting,
  onToggleCompClimbs
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-surface-elevated border border-white/[0.08] rounded-xl">
      {/* Target Sector */}
      <div className="flex flex-col gap-1">
        <label className="ds-label" htmlFor="bulk-add-sector">
          Sector
        </label>
        <select
          id="bulk-add-sector"
          value={effectiveAreaId}
          disabled={disabled}
          onChange={(e) => onChangeArea(e.target.value)}
          className="ds-input min-h-[44px] text-xs rounded-lg p-2.5 font-semibold"
        >
          {gymAreas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {/* Date Added */}
      <div className="flex flex-col gap-1">
        <label className="ds-label flex items-center gap-1" htmlFor="bulk-add-date">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>Date Set</span>
        </label>
        <input
          id="bulk-add-date"
          type="date"
          value={dateAdded}
          disabled={disabled}
          onChange={(e) => onChangeDate(e.target.value)}
          className="ds-input min-h-[44px] text-xs rounded-lg p-2 font-mono tabular-nums"
        />
      </div>

      {/* Wall Reset / Archive Toggle */}
      <div className="sm:col-span-2 pt-2 border-t border-white/[0.06]">
        <label className="flex items-start gap-2.5 cursor-pointer select-none min-h-[40px] py-0.5">
          <input
            type="checkbox"
            checked={archiveExisting}
            disabled={disabled}
            onChange={(e) => onChangeArchiveExisting(e.target.checked)}
            className="w-4 h-4 mt-0.5 rounded bg-carbon border-white/[0.2] shrink-0"
            style={{ accentColor: activeColor }}
          />
          <div className="text-xs">
            <span className="font-bold text-slate-100">
              Archive existing climbs first (Wall Reset)
            </span>
            <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
              {archiveExisting
                ? `${existingActiveCount} current climbs in ${displayAreaName} will be archived. New set starts at #1.`
                : existingActiveCount > 0
                ? `Appends after current ${existingActiveCount} climbs (starting at #${existingActiveCount + 1}).`
                : 'Area is empty. New climbs start at #1.'}
            </p>
          </div>
        </label>
      </div>

      {/* Comp Wall Toggle */}
      <div className="sm:col-span-2 pt-2 border-t border-white/[0.06] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Trophy
            className={`w-4 h-4 shrink-0 ${isCompClimbs ? 'text-amber-400' : 'text-slate-400'}`}
          />
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-100 block truncate">
              Numbered Comp Wall (#1–#N)
            </span>
            <p className="text-[11px] text-slate-400 truncate">
              {isCompClimbs
                ? isWinterSeriesAreaId(effectiveAreaId)
                  ? '3 / 2 / 1 comp points (Flash / Top / Zone)'
                  : '10 / 7 / 4 festival points'
                : 'Standard V-graded set'}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={onToggleCompClimbs}
          className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-bold transition-all active-press shrink-0 disabled:opacity-50 ${
            isCompClimbs
              ? 'bg-amber-400 text-black'
              : 'bg-carbon text-slate-200 hover:text-white border border-white/[0.1]'
          }`}
        >
          {isCompClimbs ? 'On' : 'Off'}
        </button>
      </div>
    </div>
  );
});

BulkWallConfigBar.displayName = 'BulkWallConfigBar';
