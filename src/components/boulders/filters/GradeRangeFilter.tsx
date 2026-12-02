import React from 'react';
import { Grade, GRADES } from '../../../types';
import { GRADE_PRESETS, GradePreset } from './types';

export interface GradeRangeFilterProps {
  minGrade: Grade | null;
  maxGrade: Grade | null;
  activePreset: GradePreset | undefined;
  activeColor: string;
  onSelectPreset: (min: Grade | null, max: Grade | null) => void;
  onMinGradeChange: (gradeStr: string) => void;
  onMaxGradeChange: (gradeStr: string) => void;
}

const GradeRangeFilterComponent: React.FC<GradeRangeFilterProps> = ({
  minGrade,
  maxGrade,
  activePreset,
  activeColor,
  onSelectPreset,
  onMinGradeChange,
  onMaxGradeChange
}) => {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="ds-label">Grade Range</span>
        {(minGrade || maxGrade) && (
          <button
            type="button"
            onClick={() => onSelectPreset(null, null)}
            className="min-h-[36px] px-2 text-xs text-slate-400 hover:text-white transition-colors"
          >
            Reset
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
        {GRADE_PRESETS.map((preset) => {
          const isSelected = activePreset?.label === preset.label;
          const isGradeRange = preset.min !== null || preset.max !== null;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onSelectPreset(preset.min, preset.max)}
              aria-pressed={isSelected}
              className={`min-h-[44px] py-2 px-2 rounded-xl text-xs transition-colors text-center border active-press ${
                isGradeRange ? 'font-mono tabular-nums' : 'font-sans'
              } ${
                isSelected
                  ? 'text-black shadow-sm font-extrabold'
                  : 'bg-carbon text-slate-300 border-white/[0.08] hover:text-white font-bold'
              }`}
              style={
                isSelected
                  ? { backgroundColor: activeColor, borderColor: activeColor }
                  : undefined
              }
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2 mt-1">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-slate-400 font-semibold">Min Grade</span>
          <select
            value={minGrade || 'ALL'}
            onChange={(e) => onMinGradeChange(e.target.value)}
            className="ds-input min-h-[44px] rounded-xl px-3 py-2 text-xs font-mono tabular-nums font-bold cursor-pointer"
          >
            <option value="ALL">Any</option>
            {GRADES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-slate-400 font-semibold">Max Grade</span>
          <select
            value={maxGrade || 'ALL'}
            onChange={(e) => onMaxGradeChange(e.target.value)}
            className="ds-input min-h-[44px] rounded-xl px-3 py-2 text-xs font-mono tabular-nums font-bold cursor-pointer"
          >
            <option value="ALL">Any</option>
            {GRADES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
};

export const GradeRangeFilter = React.memo(GradeRangeFilterComponent);
