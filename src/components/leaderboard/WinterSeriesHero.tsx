import React from 'react';
import {
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Flame,
  HelpCircle,
  Lock,
  MapPin,
  Trophy,
  Zap
} from 'lucide-react';
import {
  WINTER_SERIES_FORM_URL,
  WINTER_SERIES_POINTS_CONFIG,
  WINTER_SERIES_ROUNDS,
  WinterSeriesRoundWithStatus
} from '../../lib/winterSeries';

const FLASH_PTS = WINTER_SERIES_POINTS_CONFIG.flash;
const TOP_PTS = WINTER_SERIES_POINTS_CONFIG.top;
const ZONE_PTS = WINTER_SERIES_POINTS_CONFIG.zone;
const ROUNDS_COUNT = WINTER_SERIES_ROUNDS.length;
const BOULDERS_PER_ROUND = WINTER_SERIES_ROUNDS[0]?.boulderCount ?? 25;

export interface WinterSeriesHeroProps {
  roundsWithStatus: WinterSeriesRoundWithStatus[];
  selectedView: number | 'overall';
  onSelectRound: (roundNumber: number) => void;
  onSelectOverall: () => void;
  onOpenRules: () => void;
}

export const WinterSeriesHero: React.FC<WinterSeriesHeroProps> = React.memo(
  ({ roundsWithStatus, selectedView, onSelectRound, onSelectOverall, onOpenRules }) => {
    const isOverallView = selectedView === 'overall';

    return (
      <div className="bg-surface border border-amber-500/35 rounded-3xl p-4 sm:p-5 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-amber-300 font-mono tabular-nums">
              Big Rock 2026/27 · {ROUNDS_COUNT} Rounds × {BOULDERS_PER_ROUND} Boulders
            </p>
            <h2 className="text-lg sm:text-xl font-black text-white tracking-tight mt-0.5">
              Winter Boulder Series
            </h2>
          </div>

          <div className="flex flex-col sm:items-end gap-2 shrink-0">
            <div className="flex items-center gap-2 flex-wrap">
              <a
                href={WINTER_SERIES_FORM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs tracking-wide transition-colors motion-reduce:transition-none shadow-sm active-press"
              >
                <span>Submit Official Scores</span>
                <ExternalLink className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
              </a>

              <button
                type="button"
                onClick={onOpenRules}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-carbon border border-white/[0.08] text-slate-200 hover:text-white hover:border-white/[0.16] text-xs font-bold transition-colors motion-reduce:transition-none active-press"
                aria-label="Winter Series scoring rules"
              >
                <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Rules</span>
              </button>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-semibold font-mono tabular-nums text-slate-300">
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Zap className="w-3 h-3 fill-current" />
                <span>Flash {FLASH_PTS}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <Check className="w-3 h-3 stroke-[2.5]" />
                <span>Top {TOP_PTS}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-sky-300">
                <Clock className="w-3 h-3 stroke-[2.5]" />
                <span>Zone {ZONE_PTS}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Round Selector Tabs (R1-R4 + Series Total) */}
        <div
          className="mt-4 pt-3 border-t border-white/[0.08] flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full"
          role="tablist"
          aria-label="Winter Series rounds"
        >
          {roundsWithStatus.map((r) => {
            const isSelected = selectedView === r.roundNumber;
            const isLive = r.status === 'active';

            return (
              <button
                key={r.roundNumber}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectRound(r.roundNumber)}
                className={`min-h-[48px] flex items-center gap-2 px-3 py-2 rounded-xl text-left transition-colors motion-reduce:transition-none shrink-0 border active-press ${
                  isSelected
                    ? 'bg-amber-500/20 border-amber-500/50 text-white'
                    : isLive
                    ? 'bg-surface-elevated border-emerald-500/35 text-slate-100 hover:border-emerald-500/60'
                    : 'bg-carbon border-white/[0.08] text-slate-300 hover:text-white hover:border-white/[0.16]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold font-mono tabular-nums">
                      R{r.roundNumber} · {r.gymName}
                    </span>
                    {isLive && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"
                        title="Active round"
                      />
                    )}
                    {r.status === 'upcoming' && <Lock className="w-3 h-3 text-slate-400" />}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                    {r.shortDateLabel}
                  </div>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            role="tab"
            aria-selected={isOverallView}
            onClick={onSelectOverall}
            className={`min-h-[48px] flex items-center gap-2 px-3 py-2 rounded-xl text-left transition-colors motion-reduce:transition-none shrink-0 border active-press ${
              isOverallView
                ? 'bg-amber-500/20 border-amber-500/50 text-white shadow-sm'
                : 'bg-carbon border-white/[0.08] text-slate-300 hover:text-white hover:border-white/[0.16]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <div>
              <div className="text-xs font-bold">Series Total</div>
              <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                All {ROUNDS_COUNT} Rounds
              </div>
            </div>
          </button>
        </div>
      </div>
    );
  }
);
WinterSeriesHero.displayName = 'WinterSeriesHero';

export interface WinterRoundStatusBarProps {
  round: WinterSeriesRoundWithStatus;
}

export const WinterRoundStatusBar: React.FC<WinterRoundStatusBarProps> = React.memo(({ round }) => (
  <div className="bg-surface border border-white/[0.08] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
    <div className="flex items-center gap-3 flex-wrap min-w-0">
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
        <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        {round.fullName}
      </span>
      <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 font-mono tabular-nums">
        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        {round.dateRangeLabel}
      </span>
    </div>

    <div className="flex items-center gap-2 shrink-0">
      {round.status === 'active' && (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 font-mono tabular-nums">
          <Flame className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>Active • {round.daysRemaining ?? 0}d left</span>
        </span>
      )}
      {round.status === 'upcoming' && (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 font-mono tabular-nums">
          <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            Starts in {round.daysUntilStart ?? 1}d ({round.startDate})
          </span>
        </span>
      )}
      {round.status === 'completed' && (
        <span className="text-xs font-semibold text-slate-300">Completed</span>
      )}
    </div>
  </div>
));
WinterRoundStatusBar.displayName = 'WinterRoundStatusBar';

export interface WinterUpcomingNoticeProps {
  round: WinterSeriesRoundWithStatus;
  onGoToActiveRound: () => void;
  onPreviewSheet: () => void;
}

export const WinterUpcomingNotice: React.FC<WinterUpcomingNoticeProps> = React.memo(
  ({ round, onGoToActiveRound, onPreviewSheet }) => (
    <div className="ds-card p-6 text-center space-y-3">
      <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto">
        <Calendar className="w-6 h-6 text-amber-400" />
      </div>
      <h3 className="text-base font-black text-white">
        {round.fullName} starts {round.dateRangeLabel.split(' – ')[0]}
      </h3>
      <p className="text-xs text-slate-400 max-w-md mx-auto">
        All {round.boulderCount} boulders for {round.gymName} activate automatically when the round
        begins ({round.dateRangeLabel}).
      </p>
      <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onGoToActiveRound}
          className="min-h-[44px] px-4 py-2 rounded-full bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400 transition-colors motion-reduce:transition-none active-press"
        >
          Go to Active Round
        </button>
        <button
          type="button"
          onClick={onPreviewSheet}
          className="min-h-[44px] px-4 py-2 rounded-full bg-surface-elevated text-slate-200 font-bold text-xs hover:bg-surface-high border border-white/[0.1] transition-colors motion-reduce:transition-none active-press"
        >
          Preview Sheet
        </button>
      </div>
    </div>
  )
);
WinterUpcomingNotice.displayName = 'WinterUpcomingNotice';
