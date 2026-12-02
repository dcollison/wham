import React from 'react';
import { Minus, Plus, Sparkles, Trophy } from 'lucide-react';
import { Grade } from '../../../types';
import { HoldColorPicker } from './HoldColorPicker';
import { GradePicker } from './GradePicker';

export interface BulkBuilderControlsProps {
  curHoldColour: string;
  curGrade: Grade;
  curNotes: string;
  curCompNumber: number;
  draftCount: number;
  isCompClimbs: boolean;
  autoAddOnGrade: boolean;
  activeColor: string;
  disabled?: boolean;
  onChangeHoldColour: (color: string) => void;
  onSelectGrade: (grade: Grade) => void;
  onChangeNotes: (notes: string) => void;
  onChangeCompNumber: (num: number) => void;
  onQuickSelectCompNumber: (num: number) => void;
  onToggleAutoAdd: (enabled: boolean) => void;
  onAddDraft: () => void;
  onAddTemplate: (preset: 'comp5' | 'comp10' | 'circuit4') => void;
}

const COMP_QUICK_NUMS = Array.from({ length: 30 }, (_, i) => i + 1);

export const BulkBuilderControls: React.FC<BulkBuilderControlsProps> = ({
  curHoldColour,
  curGrade,
  curNotes,
  curCompNumber,
  draftCount,
  isCompClimbs,
  autoAddOnGrade,
  activeColor,
  disabled = false,
  onChangeHoldColour,
  onSelectGrade,
  onChangeNotes,
  onChangeCompNumber,
  onQuickSelectCompNumber,
  onToggleAutoAdd,
  onAddDraft,
  onAddTemplate
}) => {
  return (
    <div className="p-3.5 rounded-xl bg-surface-elevated border border-white/[0.08] flex flex-col gap-3.5">
      {/* Shared Hold Colour Picker + 1-Tap Toggle */}
      <HoldColorPicker
        value={curHoldColour}
        onChange={onChangeHoldColour}
        activeColor={activeColor}
        useHoldHexForBorder={true}
        disabled={disabled}
        labelRight={
          <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer select-none min-h-[32px]">
            <input
              type="checkbox"
              checked={autoAddOnGrade}
              disabled={disabled}
              onChange={(e) => onToggleAutoAdd(e.target.checked)}
              style={{ accentColor: isCompClimbs ? '#F59E0B' : activeColor }}
              className="w-4 h-4 rounded bg-carbon border-white/[0.2]"
            />
            <span>{isCompClimbs ? '1-Tap Add on #' : '1-Tap Add on Grade'}</span>
          </label>
        }
      />

      {/* Grade Picker OR Comp Problem Number Stepper */}
      {isCompClimbs ? (
        <div className="flex flex-col gap-2 pt-1">
          <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Problem Number</span>
          </span>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="flex items-center bg-carbon border border-amber-500/40 focus-within:border-amber-400 rounded-full p-1 shrink-0">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChangeCompNumber(Math.max(1, curCompNumber - 1))}
                className="w-10 h-10 rounded-full bg-surface-elevated hover:bg-surface-high text-slate-100 flex items-center justify-center active-press transition-colors disabled:opacity-40"
                aria-label="Previous problem number"
              >
                <Minus className="w-4 h-4 stroke-[2.5]" />
              </button>

              <div className="flex items-center px-2">
                <span className="font-mono font-bold text-amber-400 text-sm mr-1">#</span>
                <input
                  type="number"
                  min="1"
                  max="200"
                  disabled={disabled}
                  value={curCompNumber || ''}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    onChangeCompNumber(isNaN(val) ? 1 : Math.max(1, val));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      onAddDraft();
                    }
                  }}
                  aria-label="Problem number"
                  className="w-12 bg-transparent text-center font-mono tabular-nums font-black text-amber-300 text-base outline-none"
                />
              </div>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onChangeCompNumber(curCompNumber + 1)}
                className="w-10 h-10 rounded-full bg-surface-elevated hover:bg-surface-high text-slate-100 flex items-center justify-center active-press transition-colors disabled:opacity-40"
                aria-label="Next problem number"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 flex-1 min-w-0">
              {COMP_QUICK_NUMS.map((num) => {
                const isSelected = curCompNumber === num;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={disabled}
                    onClick={() => onQuickSelectCompNumber(num)}
                    className={`min-h-[40px] min-w-[44px] px-2.5 rounded-full font-mono tabular-nums text-xs font-bold transition-all shrink-0 active-press disabled:opacity-40 ${
                      isSelected
                        ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                        : 'bg-carbon border border-white/[0.08] text-slate-300 hover:border-white/[0.16] hover:text-white'
                    }`}
                  >
                    #{num}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <GradePicker
          value={curGrade}
          onChange={onSelectGrade}
          activeColor={activeColor}
          layout="grid"
          disabled={disabled}
        />
      )}

      {/* Quick Preset / Template Bar */}
      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
        <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1 mr-1">
          <Sparkles className="w-3 h-3 text-amber-400" />
          <span>Quick Fill:</span>
        </span>
        {isCompClimbs ? (
          <>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onAddTemplate('comp5')}
              className="min-h-[36px] px-3 py-1 rounded-full bg-carbon hover:bg-surface-high border border-white/[0.1] text-[11px] font-mono font-bold text-amber-300 active-press transition-colors disabled:opacity-40"
            >
              +5 (#{curCompNumber}–#{curCompNumber + 4})
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onAddTemplate('comp10')}
              className="min-h-[36px] px-3 py-1 rounded-full bg-carbon hover:bg-surface-high border border-white/[0.1] text-[11px] font-mono font-bold text-amber-300 active-press transition-colors disabled:opacity-40"
            >
              +10 (#{curCompNumber}–#{curCompNumber + 9})
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onAddTemplate('circuit4')}
            className="min-h-[36px] px-3 py-1 rounded-full bg-carbon hover:bg-surface-high border border-white/[0.1] text-[11px] font-semibold text-slate-200 active-press transition-colors disabled:opacity-40"
          >
            +4 {curHoldColour} (V1–V4)
          </button>
        )}
      </div>

      {/* Optional Notes & "+ Add to Wall" Action */}
      <div className="flex items-center gap-2 pt-0.5">
        <input
          type="text"
          value={curNotes}
          disabled={disabled}
          onChange={(e) => onChangeNotes(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onAddDraft();
            }
          }}
          placeholder="Optional beta note..."
          className="flex-1 min-h-[44px] ds-input text-xs rounded-full px-4 py-2.5"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={onAddDraft}
          style={{
            backgroundColor: isCompClimbs ? '#F59E0B' : activeColor,
            color: '#000000'
          }}
          className="min-h-[44px] px-4 sm:px-5 py-2.5 rounded-full font-bold text-xs flex items-center gap-1.5 active-press transition-colors shadow shrink-0 font-mono tabular-nums disabled:opacity-50"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>{isCompClimbs ? `Add #${curCompNumber}` : `Add #${draftCount + 1}`}</span>
        </button>
      </div>
    </div>
  );
};
