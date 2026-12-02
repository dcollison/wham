import React, { useMemo } from 'react';
import { LayoutGrid, List, TrendingUp } from 'lucide-react';
import { AttemptStatus, Boulder, Profile } from '../../types';
import { ClimberAvatar } from '../ClimberAvatar';
import {
  WinterScoreFilter,
  WinterScorecardGrid,
  WinterScorecardItem,
  WinterScorecardMatrix,
  WinterSheetLayout
} from './WinterScorecardGridMatrix';
import { WinterScorecardListRow } from './WinterScorecardListRow';

export interface WinterRoundScorecardProps {
  climbers: Profile[];
  activeClimber: Profile | null;
  allItems: WinterScorecardItem[];
  filteredItems: WinterScorecardItem[];
  untriedCount: number;
  zoneCount: number;
  crewBeatMeCount: number;
  scoreFilter: WinterScoreFilter;
  sheetLayout: WinterSheetLayout;
  pendingKey: string | null;
  onSelectClimber: (climberId: string) => void;
  onSelectFilter: (filter: WinterScoreFilter) => void;
  onSelectLayout: (layout: WinterSheetLayout) => void;
  onToggleScore: (boulder: Boulder, targetStatus: AttemptStatus, forUserId?: string) => void;
  onSelectBoulder?: (boulder: Boulder) => void;
}

export const WinterRoundScorecard: React.FC<WinterRoundScorecardProps> = React.memo(
  ({
    climbers,
    activeClimber,
    allItems,
    filteredItems,
    untriedCount,
    zoneCount,
    crewBeatMeCount,
    scoreFilter,
    sheetLayout,
    pendingKey,
    onSelectClimber,
    onSelectFilter,
    onSelectLayout,
    onToggleScore,
    onSelectBoulder
  }) => {
    const activeClimberId = activeClimber?.id || '';
    const totalCount = allItems.length;
    const toppedCount = Math.max(0, totalCount - untriedCount - zoneCount);

    const filterPills = useMemo(
      () => [
        { id: 'all' as WinterScoreFilter, label: `All (${totalCount})` },
        { id: 'points_left' as WinterScoreFilter, label: `Points Left (${untriedCount + zoneCount})` },
        { id: 'untried' as WinterScoreFilter, label: `Untried (${untriedCount})` },
        { id: 'zones' as WinterScoreFilter, label: `Zones (${zoneCount})` },
        { id: 'topped' as WinterScoreFilter, label: `Topped (${toppedCount})` },
        { id: 'crew_beat_me' as WinterScoreFilter, label: `Crew Beat Me (${crewBeatMeCount})` }
      ],
      [totalCount, untriedCount, zoneCount, toppedCount, crewBeatMeCount]
    );

    return (
      <div className="ds-card p-4 space-y-3">
        {/* Climber Switcher & Layout Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
            <span className="text-xs font-semibold text-slate-400 mr-1 shrink-0">Climber</span>
            {climbers.map((c) => {
              const isCurrent = c.id === activeClimberId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectClimber(c.id)}
                  aria-pressed={isCurrent}
                  className={`min-h-[44px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors motion-reduce:transition-none shrink-0 border active-press ${
                    isCurrent
                      ? 'bg-amber-500/20 border-amber-500/50 text-white shadow-xs'
                      : 'bg-carbon border-white/[0.08] text-slate-300 hover:text-white'
                  }`}
                >
                  <ClimberAvatar profile={c} size="xs" />
                  <span>{c.display_name}</span>
                </button>
              );
            })}
          </div>

          <div
            className="flex items-center bg-carbon p-1 rounded-xl border border-white/[0.08] self-start sm:self-auto shrink-0 max-w-full"
            role="tablist"
            aria-label="Scorecard layout"
          >
            {[
              { id: 'list' as const, label: 'Sheet', Icon: List },
              { id: 'grid' as const, label: '5×5 Grid', Icon: LayoutGrid },
              { id: 'matrix' as const, label: 'Matrix', Icon: TrendingUp }
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={sheetLayout === id}
                onClick={() => onSelectLayout(id)}
                className={`min-h-[44px] flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors motion-reduce:transition-none ${
                  sheetLayout === id
                    ? 'bg-surface-high text-amber-300'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
          {filterPills.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => onSelectFilter(pill.id)}
              aria-pressed={scoreFilter === pill.id}
              className={`min-h-[44px] px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition-colors motion-reduce:transition-none border font-mono tabular-nums active-press ${
                scoreFilter === pill.id
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-carbon text-slate-300 border-white/[0.08] hover:text-white'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* LAYOUT 1: FAST 1-TAP SCORE SHEET LIST */}
        {sheetLayout === 'list' && (
          <div className="space-y-2 pt-1">
            {filteredItems.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                No boulders match this filter.
              </div>
            ) : (
              filteredItems.map((item) => (
                <WinterScorecardListRow
                  key={item.boulder.id}
                  item={item}
                  isPending={pendingKey === `${item.boulder.id}:${activeClimberId}`}
                  onToggleScore={onToggleScore}
                  onSelectBoulder={onSelectBoulder}
                />
              ))
            )}
          </div>
        )}

        {/* LAYOUT 2: COMPACT 5x5 SCORECARD GRID */}
        {sheetLayout === 'grid' && (
          <WinterScorecardGrid
            items={filteredItems}
            activeClimberId={activeClimberId}
            pendingKey={pendingKey}
            onToggleScore={onToggleScore}
          />
        )}

        {/* LAYOUT 3: HEAD-TO-HEAD CREW COMPARISON MATRIX */}
        {sheetLayout === 'matrix' && (
          <WinterScorecardMatrix
            items={filteredItems}
            climbers={climbers}
            pendingKey={pendingKey}
            onToggleScore={onToggleScore}
            onSelectBoulder={onSelectBoulder}
          />
        )}
      </div>
    );
  }
);
WinterRoundScorecard.displayName = 'WinterRoundScorecard';
