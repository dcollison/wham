import React from 'react';
import { Check, Clock, Minus, Plus, Trophy, Zap } from 'lucide-react';
import { AttemptStatus, Boulder } from '../../../types';

export interface QuickLogStatusStepperProps {
  boulder: Boulder;
  isWinterSeries: boolean;
  isSent: boolean;
  attemptCount: number;
  computedStatus: AttemptStatus;
  selectedClimberColor: string;
  onSelectFlash: () => void;
  onSelectSent: () => void;
  onSelectProject: () => void;
  onAttemptCountChange: (count: number) => void;
  disabled?: boolean;
}

const ATTEMPT_PRESETS = [1, 2, 3, 4, 5, 6] as const;

export const QuickLogStatusStepper: React.FC<QuickLogStatusStepperProps> = React.memo(({
  boulder,
  isWinterSeries,
  isSent,
  attemptCount,
  computedStatus,
  selectedClimberColor,
  onSelectFlash,
  onSelectSent,
  onSelectProject,
  onAttemptCountChange,
  disabled = false
}) => {
  const isCompBoulder = Boolean(boulder.is_comp && boulder.comp_number != null);

  const handleDecrement = () => onAttemptCountChange(Math.max(1, attemptCount - 1));
  const handleIncrement = () => onAttemptCountChange(Math.min(99, attemptCount + 1));

  return (
    <div className="flex flex-col gap-4">
      {/* Outcome 1-tap selector */}
      {isWinterSeries ? (
        <div className="flex flex-col gap-2">
          <span className="ds-label px-1">Winter Series Score</span>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Winter Series Score">
            <button
              type="button"
              disabled={disabled}
              aria-pressed={computedStatus === 'flashed'}
              onClick={onSelectFlash}
              className={`min-h-[68px] p-3 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all active-press disabled:opacity-50 ${
                computedStatus === 'flashed'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300 animate-pop'
                  : 'bg-surface-elevated border-white/[0.08] text-slate-300 hover:border-white/[0.16]'
              }`}
            >
              <span className="font-mono tabular-nums font-black text-base inline-flex items-center gap-1">
                <Zap className="w-4 h-4 fill-current" />
                <span>3 pts</span>
              </span>
              <span className="font-bold text-xs">Flash</span>
            </button>

            <button
              type="button"
              disabled={disabled}
              aria-pressed={computedStatus === 'sent'}
              onClick={onSelectSent}
              className={`min-h-[68px] p-3 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all active-press disabled:opacity-50 ${
                computedStatus === 'sent'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 animate-pop'
                  : 'bg-surface-elevated border-white/[0.08] text-slate-300 hover:border-white/[0.16]'
              }`}
            >
              <span className="font-mono tabular-nums font-black text-base inline-flex items-center gap-1">
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>2 pts</span>
              </span>
              <span className="font-bold text-xs">Top</span>
            </button>

            <button
              type="button"
              disabled={disabled}
              aria-pressed={computedStatus === 'attempted'}
              onClick={onSelectProject}
              className={`min-h-[68px] p-3 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all active-press disabled:opacity-50 ${
                computedStatus === 'attempted'
                  ? 'bg-sky-500/20 border-sky-400 text-sky-300 animate-pop'
                  : 'bg-surface-elevated border-white/[0.08] text-slate-300 hover:border-white/[0.16]'
              }`}
            >
              <span className="font-mono tabular-nums font-black text-base inline-flex items-center gap-1">
                <Clock className="w-4 h-4 stroke-[2.5]" />
                <span>1 pt</span>
              </span>
              <span className="font-bold text-xs">Zone</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Climb outcome">
          <button
            type="button"
            disabled={disabled}
            aria-pressed={computedStatus === 'flashed'}
            onClick={onSelectFlash}
            className={`min-h-[60px] p-3 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all active-press disabled:opacity-50 ${
              computedStatus === 'flashed'
                ? 'bg-amber-500/20 border-amber-400 text-amber-300 animate-pop'
                : 'bg-surface-elevated border-white/[0.08] text-slate-300 hover:border-white/[0.16]'
            }`}
          >
            <Zap
              className={`w-4 h-4 ${
                computedStatus === 'flashed' ? 'fill-current text-amber-400' : 'text-slate-400'
              }`}
            />
            <span className="font-bold text-xs sm:text-sm">Flash</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            aria-pressed={computedStatus === 'sent'}
            onClick={onSelectSent}
            className={`min-h-[60px] p-3 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all active-press disabled:opacity-50 ${
              computedStatus === 'sent'
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 animate-pop'
                : 'bg-surface-elevated border-white/[0.08] text-slate-300 hover:border-white/[0.16]'
            }`}
          >
            <Check
              className={`w-4 h-4 stroke-[2.5] ${
                computedStatus === 'sent' ? 'text-emerald-400' : 'text-slate-400'
              }`}
            />
            <span className="font-bold text-xs sm:text-sm">Sent</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            aria-pressed={computedStatus === 'attempted'}
            onClick={onSelectProject}
            className={`min-h-[60px] p-3 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all active-press disabled:opacity-50 ${
              computedStatus === 'attempted'
                ? 'bg-sky-500/20 border-sky-400 text-sky-300 animate-pop'
                : 'bg-surface-elevated border-white/[0.08] text-slate-300 hover:border-white/[0.16]'
            }`}
          >
            <Clock
              className={`w-4 h-4 stroke-[2.5] ${
                computedStatus === 'attempted' ? 'text-sky-400' : 'text-slate-400'
              }`}
            />
            <span className="font-bold text-xs sm:text-sm">Project</span>
          </button>
        </div>
      )}

      {/* Tactile Attempts Stepper */}
      <div className="bg-surface-elevated border border-white/[0.07] rounded-xl p-4 sm:p-5 flex flex-col items-center gap-4">
        <div className="flex items-center gap-6 sm:gap-7">
          <button
            type="button"
            onClick={handleDecrement}
            disabled={disabled || attemptCount <= 1}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-surface-high hover:bg-surface-higher border border-white/[0.1] flex items-center justify-center text-slate-100 active-press disabled:opacity-30 disabled:pointer-events-none transition-all"
            aria-label="Decrease attempts"
          >
            <Minus className="w-6 h-6 stroke-[2.5]" />
          </button>

          <div className="flex flex-col items-center justify-center min-w-[80px]">
            <span className="font-mono text-5xl sm:text-6xl font-black text-white tabular-nums tracking-tight leading-none">
              {attemptCount}
            </span>
            <span className="text-xs text-slate-400 font-medium mt-1.5">
              {attemptCount === 1 ? 'try' : 'tries'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleIncrement}
            disabled={disabled || attemptCount >= 99}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-surface-high hover:bg-surface-higher border border-white/[0.1] flex items-center justify-center text-slate-100 active-press disabled:opacity-30 transition-all"
            aria-label="Increase attempts"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
        </div>

        {/* Quick Preset Pills (>=44px tap targets) */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center">
          {ATTEMPT_PRESETS.map((num) => {
            const isSelected = attemptCount === num;
            return (
              <button
                key={num}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                onClick={() => onAttemptCountChange(num)}
                style={
                  isSelected
                    ? { backgroundColor: selectedClimberColor, color: '#000000' }
                    : undefined
                }
                className={`min-h-[44px] min-w-[46px] px-3.5 py-2 rounded-full text-xs font-mono tabular-nums font-bold transition-all active-press disabled:opacity-50 ${
                  isSelected
                    ? 'font-extrabold'
                    : 'bg-carbon text-slate-200 hover:bg-surface-high border border-white/[0.1]'
                }`}
              >
                {num === 1 ? (
                  <span>
                    1 <span className="font-sans">{isSent ? 'Flash' : 'try'}</span>
                  </span>
                ) : (
                  `${num}t`
                )}
              </button>
            );
          })}
        </div>

        {/* Comp points preview */}
        {isCompBoulder && (
          <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono font-bold tabular-nums animate-fadeIn">
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isWinterSeries
                ? computedStatus === 'flashed'
                  ? 'Flashed: +3 pts'
                  : computedStatus === 'sent'
                  ? `Topped (${attemptCount}t): +2 pts`
                  : 'Zone Reached: +1 pt'
                : computedStatus === 'flashed'
                ? 'Flashed: +10 pts'
                : computedStatus === 'sent'
                ? attemptCount === 2
                  ? '2nd Try Send: +7 pts'
                  : `Send (${attemptCount}t): +4 pts`
                : 'Project: 0 pts'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
});

QuickLogStatusStepper.displayName = 'QuickLogStatusStepper';
