import React from 'react';
import { Check, ChevronRight, Clock, Loader2, Zap } from 'lucide-react';
import {
  AttemptStatus,
  Boulder,
  getHoldSwatchStyle,
  normalizeHoldColor
} from '../../types';
import { WINTER_SERIES_POINTS_CONFIG } from '../../lib/winterSeries';
import { WinterScorecardItem } from './WinterScorecardGridMatrix';

const FLASH_PTS = WINTER_SERIES_POINTS_CONFIG.flash;
const TOP_PTS = WINTER_SERIES_POINTS_CONFIG.top;
const ZONE_PTS = WINTER_SERIES_POINTS_CONFIG.zone;

export interface WinterScorecardListRowProps {
  item: WinterScorecardItem;
  isPending: boolean;
  onToggleScore: (boulder: Boulder, targetStatus: AttemptStatus, forUserId?: string) => void;
  onSelectBoulder?: (boulder: Boulder) => void;
}

export const WinterScorecardListRow: React.FC<WinterScorecardListRowProps> = React.memo(
  ({ item, isPending, onToggleScore, onSelectBoulder }) => {
    const { boulder, compNum, myStatus, myPoints, crewScores } = item;
    const holdLabel = boulder.hold_colour
      ? normalizeHoldColor(boulder.hold_colour)
      : `Problem #${compNum}`;

    return (
      <div
        className={`rounded-xl border p-2.5 sm:p-3 transition-colors motion-reduce:transition-none flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
          myStatus === 'flashed'
            ? 'bg-amber-500/[0.07] border-amber-500/40'
            : myStatus === 'sent'
            ? 'bg-emerald-500/[0.07] border-emerald-500/40'
            : myStatus === 'attempted'
            ? 'bg-sky-500/[0.07] border-sky-500/40'
            : 'bg-carbon border-white/[0.08]'
        }`}
      >
        <div className="flex items-center justify-between sm:justify-start gap-2.5 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onSelectBoulder?.(boulder)}
              className="w-11 h-11 rounded-lg bg-surface-elevated border border-white/[0.1] hover:border-amber-500/50 flex flex-col items-center justify-center shrink-0 transition-colors motion-reduce:transition-none active-press"
              title="Open problem details / beta notes"
            >
              <span className="text-sm font-black font-mono tabular-nums text-white leading-none">
                #{compNum}
              </span>
              {boulder.hold_colour && (
                <span
                  className="w-3 h-1 rounded-full mt-1"
                  style={getHoldSwatchStyle(boulder.hold_colour)}
                />
              )}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono tabular-nums">
                <span className="text-xs font-sans font-bold text-white truncate">{holdLabel}</span>
                {myPoints > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                      myPoints === FLASH_PTS
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        : myPoints === TOP_PTS
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                    }`}
                  >
                    {myPoints} pt{myPoints === 1 ? '' : 's'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                {crewScores.map((cs) => {
                  const badgeColor =
                    cs.points === FLASH_PTS
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : cs.points === TOP_PTS
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : cs.points === ZONE_PTS
                      ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                      : 'bg-surface text-slate-400 border-white/[0.08]';
                  const symbol =
                    cs.points === FLASH_PTS
                      ? `${FLASH_PTS}·F`
                      : cs.points === TOP_PTS
                      ? `${TOP_PTS}·T`
                      : cs.points === ZONE_PTS
                      ? `${ZONE_PTS}·Z`
                      : '–';

                  return (
                    <span
                      key={cs.climber.id}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] border font-mono tabular-nums ${badgeColor}`}
                    >
                      <span className="font-sans font-semibold">
                        {cs.climber.display_name.slice(0, 4)}
                      </span>
                      <span className="font-bold">{symbol}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {onSelectBoulder && (
            <button
              type="button"
              onClick={() => onSelectBoulder(boulder)}
              className="sm:hidden min-w-[44px] min-h-[44px] -mr-1.5 flex items-center justify-center text-slate-400 hover:text-white shrink-0"
              aria-label={`Details for boulder #${compNum}`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* 1-Tap ZONE / TOP / FLASH Buttons */}
        <div className="grid grid-cols-3 gap-1.5 sm:w-64 shrink-0">
          <button
            type="button"
            disabled={isPending}
            onClick={() => onToggleScore(boulder, 'attempted')}
            className={`min-h-[44px] py-2 px-2 rounded-lg text-xs font-extrabold transition-colors motion-reduce:transition-none flex items-center justify-center gap-1 border active-press font-mono tabular-nums disabled:opacity-60 ${
              myStatus === 'attempted'
                ? 'bg-sky-500 text-slate-950 border-sky-400 shadow-sm animate-pop'
                : 'bg-surface-elevated hover:bg-surface-high text-sky-300 border-white/[0.08]'
            }`}
          >
            {isPending ? (
              <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none" />
            ) : (
              <Clock className="w-3 h-3 stroke-[2.5] shrink-0" />
            )}
            <span className="font-sans">ZONE</span>
            <span className="text-[10px]">{ZONE_PTS}</span>
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={() => onToggleScore(boulder, 'sent')}
            className={`min-h-[44px] py-2 px-2 rounded-lg text-xs font-extrabold transition-colors motion-reduce:transition-none flex items-center justify-center gap-1 border active-press font-mono tabular-nums disabled:opacity-60 ${
              myStatus === 'sent'
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm animate-pop'
                : 'bg-surface-elevated hover:bg-surface-high text-emerald-300 border-white/[0.08]'
            }`}
          >
            {isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
            ) : (
              <Check className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
            )}
            <span className="font-sans">TOP</span>
            <span className="text-[10px]">{TOP_PTS}</span>
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={() => onToggleScore(boulder, 'flashed')}
            className={`min-h-[44px] py-2 px-2 rounded-lg text-xs font-extrabold transition-colors motion-reduce:transition-none flex items-center justify-center gap-1 border active-press font-mono tabular-nums disabled:opacity-60 ${
              myStatus === 'flashed'
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm animate-pop'
                : 'bg-surface-elevated hover:bg-surface-high text-amber-300 border-white/[0.08]'
            }`}
          >
            {isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
            ) : (
              <Zap className="w-3.5 h-3.5 fill-current shrink-0" />
            )}
            <span className="font-sans">FLASH</span>
            <span className="text-[10px]">{FLASH_PTS}</span>
          </button>
        </div>
      </div>
    );
  }
);
WinterScorecardListRow.displayName = 'WinterScorecardListRow';
