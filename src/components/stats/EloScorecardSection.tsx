import React from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Clock, Target, Zap } from 'lucide-react';
import { Boulder } from '../../types';
import { ScorecardSendItem } from '../../lib/ratingEngine';
import { HoldBadge } from '../boulders/HoldBadge';

interface EloScorecardSectionProps {
  topSends: readonly ScorecardSendItem[];
  totalSendsInWindow: number;
  isOpen: boolean;
  onToggle: () => void;
  onSelectBoulder?: (boulder: Boulder) => void;
}

const SCORECARD_CAPACITY = 15;

export const EloScorecardSection: React.FC<EloScorecardSectionProps> = React.memo(
  ({ topSends, totalSendsInWindow, isOpen, onToggle, onSelectBoulder }) => {
    const emptySlotsCount = Math.max(0, SCORECARD_CAPACITY - topSends.length);

    return (
      <div className="space-y-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-surface-elevated hover:bg-surface-high border border-white/[0.07] text-xs font-semibold text-slate-200 transition-colors active-press"
        >
          <div className="flex items-center gap-2 font-mono tabular-nums min-w-0">
            <Target className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="font-sans truncate">
              Top 15 Scorecard ({topSends.length}/{SCORECARD_CAPACITY} active)
            </span>
          </div>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          )}
        </button>

        {isOpen && (
          <div className="space-y-2 pt-1 animate-in fade-in duration-200">
            <div className="flex items-center justify-between text-[11px] text-slate-400 px-1 font-semibold font-mono tabular-nums gap-2">
              <span className="font-sans">Active 60-Day Scorecard</span>
              <span>
                {totalSendsInWindow} {totalSendsInWindow === 1 ? 'send' : 'sends'} in window
              </span>
            </div>

            {topSends.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-carbon rounded-xl border border-white/[0.07] space-y-1">
                <p className="font-semibold text-slate-300">No 60-day sends yet</p>
                <p className="text-[11px] text-slate-400">
                  Bag a send at the gym to start calibrating your rolling Elo scorecard.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {topSends.map((item, idx) => {
                  const key = item.attempt.id || `${item.boulder.id}-${idx}`;
                  const rowContent = (
                    <>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 text-center font-mono tabular-nums font-bold text-slate-400 text-[11px] shrink-0">
                          #{idx + 1}
                        </span>

                        <HoldBadge
                          color={item.holdColour}
                          grade={item.grade}
                          isComp={item.boulder.is_comp}
                          compNumber={item.boulder.comp_number}
                          size="sm"
                        />

                        {item.isFlash ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 shrink-0">
                            <Zap className="w-3 h-3 fill-current" />
                            <span>Flash</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 font-mono tabular-nums shrink-0">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{item.attemptCount} tries</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono tabular-nums font-bold text-slate-100 text-xs">
                          {item.sendElo.toLocaleString()} pts
                        </span>

                        <span
                          className={`text-[11px] font-mono tabular-nums font-semibold flex items-center gap-1 ${
                            item.daysRemaining <= 7 ? 'text-amber-300' : 'text-slate-400'
                          }`}
                          title={`${item.daysRemaining} days left before falling out of 60-day window`}
                        >
                          <Clock className="w-3 h-3 stroke-[2.5]" />
                          <span>{item.daysRemaining}d</span>
                        </span>
                      </div>
                    </>
                  );

                  if (onSelectBoulder) {
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onSelectBoulder(item.boulder)}
                        className="w-full min-h-[44px] flex items-center justify-between gap-2 p-2.5 rounded-lg bg-carbon border border-white/[0.07] hover:border-white/[0.14] hover:bg-surface-elevated transition-colors text-xs text-left active-press"
                      >
                        {rowContent}
                      </button>
                    );
                  }

                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-carbon border border-white/[0.07] text-xs"
                    >
                      {rowContent}
                    </div>
                  );
                })}

                {emptySlotsCount > 0 &&
                  Array.from({ length: emptySlotsCount }).map((_, i) => {
                    const slotNum = topSends.length + i + 1;
                    return (
                      <div
                        key={`empty-${slotNum}`}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg border border-dashed border-white/[0.06] text-[11px] text-slate-400"
                      >
                        <span className="w-6 text-center font-mono tabular-nums shrink-0">
                          #{slotNum}
                        </span>
                        <span className="truncate px-1 flex-1">
                          Empty slot — log a send to fill scorecard
                        </span>
                        <span className="font-mono tabular-nums text-[10px] shrink-0">-- pts</span>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);

EloScorecardSection.displayName = 'EloScorecardSection';
