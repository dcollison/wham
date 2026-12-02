import React, { useEffect, useState } from 'react';
import { Calendar, Check, CheckCircle2, Clock, Sparkles, Trophy, Zap } from 'lucide-react';
import { GRADES } from '../../types';
import {
  FLASH_BONUS_MULTIPLIER,
  GRADE_BASE_POINTS,
  calculateBoulderCompPoints
} from '../../lib/compScoring';
import { COMP_POINTS_CONFIG } from '../../lib/compWallScoring';
import { WINTER_SERIES_POINTS_CONFIG, WINTER_SERIES_ROUNDS } from '../../lib/winterSeries';
import { ModalShell } from '../ui';

export type ScoringRulesTab = 'monthly' | 'winter' | 'comp_wall';

export interface ScoringRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: ScoringRulesTab;
  accentColor?: string;
}

const TOTAL_WINTER_BOULDERS = WINTER_SERIES_ROUNDS.reduce((sum, r) => sum + r.boulderCount, 0);
const TOTAL_WINTER_MAX_PTS = TOTAL_WINTER_BOULDERS * WINTER_SERIES_POINTS_CONFIG.flash;
const FLASH_BONUS_PERCENT = Math.round(FLASH_BONUS_MULTIPLIER * 100);

export const ScoringRulesModal: React.FC<ScoringRulesModalProps> = React.memo(
  ({ isOpen, onClose, initialTab = 'monthly', accentColor = '#F59E0B' }) => {
    const [activeTab, setActiveTab] = useState<ScoringRulesTab>(initialTab);

    useEffect(() => {
      if (isOpen) {
        setActiveTab(initialTab);
      }
    }, [isOpen, initialTab]);

    return (
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        title="Competition Scoring Rules"
        subtitle="Tie-breakers and point scales across Wham formats"
        headerIcon={
          <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center">
            <Sparkles className="w-4 h-4" style={{ color: accentColor }} />
          </div>
        }
        size="lg"
        placement="responsive"
        bodyClassName="p-4 sm:p-5 space-y-4"
      >
        {/* Format Tabs */}
        <div
          className="grid grid-cols-3 gap-1 p-1 bg-carbon border border-white/[0.08] rounded-xl"
          role="tablist"
          aria-label="Scoring format"
        >
          {[
            { id: 'monthly' as const, label: 'Monthly V-Grade' },
            { id: 'winter' as const, label: 'Winter 3/2/1' },
            { id: 'comp_wall' as const, label: 'Comp 10/7/4' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] px-2 rounded-lg text-xs font-bold transition-colors motion-reduce:transition-none ${
                activeTab === tab.id
                  ? 'bg-amber-400 text-slate-950 font-black'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'monthly' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-300">
              <div className="p-3 bg-surface-elevated rounded-xl border border-white/[0.07] flex flex-col gap-1">
                <span className="font-bold flex items-center gap-1.5" style={{ color: accentColor }}>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Base Points by Grade
                </span>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Send any climb to earn its grade value from{' '}
                  <span className="font-mono tabular-nums text-slate-200">
                    VB ({GRADE_BASE_POINTS.VB})
                  </span>{' '}
                  up to{' '}
                  <span className="font-mono tabular-nums text-slate-200">
                    V10+ ({GRADE_BASE_POINTS['V10+']})
                  </span>
                  .
                </p>
              </div>

              <div className="p-3 bg-surface-elevated rounded-xl border border-white/[0.07] flex flex-col gap-1">
                <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 fill-emerald-400 shrink-0" />
                  +{FLASH_BONUS_PERCENT}% Flash Bonus
                </span>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  First-try sends earn an extra{' '}
                  <span className="font-mono tabular-nums text-emerald-300">
                    +{FLASH_BONUS_PERCENT}%
                  </span>{' '}
                  on top of the base grade points.
                </p>
              </div>

              <div className="p-3 bg-surface-elevated rounded-xl border border-white/[0.07] flex flex-col gap-1">
                <span className="font-bold text-sky-400 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  Monthly Reset
                </span>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Resets automatically on the 1st of every calendar month. Past podiums stay in
                  the Hall of Fame.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.08]">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
                Grade Point Scale (Base / Flash Bonus)
              </span>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 text-center font-mono tabular-nums">
                {GRADES.map((grade) => {
                  const { basePoints, flashBonus } = calculateBoulderCompPoints(grade, true);
                  return (
                    <div
                      key={grade}
                      className="p-2 bg-surface-elevated rounded-lg border border-white/[0.07]"
                    >
                      <span className="block text-[11px] font-black text-white">{grade}</span>
                      <span className="block text-[11px] text-amber-400 font-bold">
                        {basePoints}
                      </span>
                      <span className="block text-[10px] text-emerald-400">+{flashBonus}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-carbon border border-white/[0.07] text-[11px] text-slate-400">
              <strong className="text-slate-200">Tie-breakers:</strong> 1. Total Points → 2. Tops
              Count → 3. Flashes Count → 4. Fewest Attempts on Tops.
            </div>
          </div>
        )}

        {activeTab === 'winter' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                <Zap className="w-4 h-4 text-amber-400 fill-amber-400 mx-auto" />
                <div className="font-mono tabular-nums text-lg font-black text-amber-300 mt-1">
                  {WINTER_SERIES_POINTS_CONFIG.flash} pts
                </div>
                <div className="text-[11px] font-bold text-white">Flash</div>
                <div className="text-[10px] text-slate-400">1st try top</div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                <Check className="w-4 h-4 text-emerald-400 stroke-[2.5] mx-auto" />
                <div className="font-mono tabular-nums text-lg font-black text-emerald-300 mt-1">
                  {WINTER_SERIES_POINTS_CONFIG.top} pts
                </div>
                <div className="text-[11px] font-bold text-white">Top</div>
                <div className="text-[10px] text-slate-400">2+ tries</div>
              </div>

              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30">
                <Clock className="w-4 h-4 text-sky-400 stroke-[2.5] mx-auto" />
                <div className="font-mono tabular-nums text-lg font-black text-sky-300 mt-1">
                  {WINTER_SERIES_POINTS_CONFIG.zone} pt
                </div>
                <div className="text-[11px] font-bold text-white">Zone</div>
                <div className="text-[10px] text-slate-400">Zone hold only</div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-surface-elevated border border-white/[0.07] text-xs text-slate-300 space-y-1.5">
              <div className="font-bold text-white flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                Big Rock Winter Boulder Series 2026/27
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                <span className="font-mono tabular-nums text-slate-200">
                  {WINTER_SERIES_ROUNDS.length} rounds ×{' '}
                  {WINTER_SERIES_ROUNDS[0]?.boulderCount ?? 25} boulders
                </span>{' '}
                for a series ceiling of{' '}
                <span className="font-mono tabular-nums text-amber-300 font-bold">
                  {TOTAL_WINTER_MAX_PTS} pts
                </span>
                . Untried problems can score up to{' '}
                <span className="font-mono tabular-nums text-slate-200">
                  +{WINTER_SERIES_POINTS_CONFIG.flash}
                </span>
                ; upgrading a Zone to a Top adds{' '}
                <span className="font-mono tabular-nums text-slate-200">
                  +{WINTER_SERIES_POINTS_CONFIG.top - WINTER_SERIES_POINTS_CONFIG.zone}
                </span>
                .
              </p>
            </div>

            <div className="p-3 rounded-xl bg-carbon border border-white/[0.07] text-[11px] text-slate-400">
              <strong className="text-slate-200">Tie-breakers:</strong> 1. Total Points → 2. Tops →
              3. Flashes → 4. Zones → 5. Fewest Attempts on Tops.
            </div>
          </div>
        )}

        {activeTab === 'comp_wall' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                <Zap className="w-4 h-4 text-amber-400 fill-amber-400 mx-auto" />
                <div className="font-mono tabular-nums text-lg font-black text-amber-300 mt-1">
                  {COMP_POINTS_CONFIG.flash} pts
                </div>
                <div className="text-[11px] font-bold text-white">Flash</div>
                <div className="text-[10px] text-slate-400">1st try</div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                <Check className="w-4 h-4 text-emerald-400 stroke-[2.5] mx-auto" />
                <div className="font-mono tabular-nums text-lg font-black text-emerald-300 mt-1">
                  {COMP_POINTS_CONFIG.secondTry} pts
                </div>
                <div className="text-[11px] font-bold text-white">2nd Try</div>
                <div className="text-[10px] text-slate-400">Top in 2</div>
              </div>

              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30">
                <CheckCircle2 className="w-4 h-4 text-sky-400 mx-auto" />
                <div className="font-mono tabular-nums text-lg font-black text-sky-300 mt-1">
                  {COMP_POINTS_CONFIG.multiTry} pts
                </div>
                <div className="text-[11px] font-bold text-white">3+ Tries</div>
                <div className="text-[10px] text-slate-400">Multi-try top</div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-carbon border border-white/[0.07] text-[11px] text-slate-400">
              <strong className="text-slate-200">Standard UK Festival Comp Wall:</strong> No zone
              points. Projecting or untried problems score{' '}
              <span className="font-mono tabular-nums text-slate-200">0 pts</span>. Tie-breakers:
              1. Total Points → 2. Tops → 3. Flashes → 4. Fewest Attempts on Tops.
            </div>
          </div>
        )}
      </ModalShell>
    );
  }
);
ScoringRulesModal.displayName = 'ScoringRulesModal';
