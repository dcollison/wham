import React, { useState, useCallback } from 'react';
import { ChevronDown, ChevronUp, Flame, Target, ArrowUpRight } from 'lucide-react';
import type { Boulder, Grade } from '../../types';
import type { EloUnlockTarget, SmartTargetBoulder } from '../../lib/smartTargets';
import { STORAGE_KEYS, getStorageJson, setStorageJson } from '../../lib/storage';
import { HoldSwatch } from './HoldSwatch';

export interface SmartTargetsCardProps {
  eloUnlockTarget: EloUnlockTarget | null;
  lastChanceProjects: SmartTargetBoulder[];
  lastChanceGymId?: string | null;
  lastChanceGymName?: string | null;
  targetClimberLabel?: string | null;
  activeColor: string;
  onSelectBoulder: (boulder: Boulder) => void;
  onApplyEloFilter: (minGrade: Grade, maxGrade: Grade, targetGymId?: string | null) => void;
  onApplyLastChanceFilter: (targetGymId?: string | null) => void;
}

const MAX_INLINE_CLIMBS = 5;

const SmartTargetsCardComponent: React.FC<SmartTargetsCardProps> = ({
  eloUnlockTarget,
  lastChanceProjects,
  lastChanceGymId,
  lastChanceGymName,
  targetClimberLabel,
  activeColor,
  onSelectBoulder,
  onApplyEloFilter,
  onApplyLastChanceFilter
}) => {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() =>
    getStorageJson<boolean>(STORAGE_KEYS.SMART_TARGETS_COLLAPSED, false)
  );

  const handleToggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      setStorageJson(STORAGE_KEYS.SMART_TARGETS_COLLAPSED, next);
      return next;
    });
  }, []);

  if (!eloUnlockTarget && lastChanceProjects.length === 0) {
    return null;
  }

  const eloClimbs = eloUnlockTarget?.suggestedClimbs ?? [];
  const visibleEloClimbs = eloClimbs.slice(0, MAX_INLINE_CLIMBS);
  const extraEloCount = Math.max(0, eloClimbs.length - MAX_INLINE_CLIMBS);

  const visibleLastChance = lastChanceProjects.slice(0, MAX_INLINE_CLIMBS);
  const extraLastChanceCount = Math.max(0, lastChanceProjects.length - MAX_INLINE_CLIMBS);

  return (
    <section
      aria-label="Smart Targets"
      className="ds-card overflow-hidden"
    >
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={handleToggleCollapse}
        aria-expanded={!isCollapsed}
        className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-surface-elevated/60 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <Target className="w-3.5 h-3.5 shrink-0" style={{ color: activeColor }} aria-hidden="true" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-200 shrink-0">
            Smart Targets
          </span>

          {targetClimberLabel && (
            <span className="text-[10px] font-semibold text-slate-300 bg-surface-elevated border border-white/[0.08] px-2 py-0.5 rounded-full truncate max-w-[100px]">
              {targetClimberLabel}
            </span>
          )}

          {isCollapsed && eloUnlockTarget && (
            <span className="text-[11px] text-slate-400 truncate">
              ·{' '}
              <span className="font-mono font-bold text-amber-300">
                {eloUnlockTarget.targetGradeLabel}
              </span>{' '}
              → {eloUnlockTarget.nextLevel.shortGrade}
            </span>
          )}

          {lastChanceProjects.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 font-mono tabular-nums shrink-0">
              <Flame className="w-2.5 h-2.5 text-rose-400" aria-hidden="true" />
              <span>{lastChanceProjects.length} expiring</span>
            </span>
          )}
        </div>

        <span className="text-slate-400 shrink-0" aria-hidden="true">
          {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </span>
      </button>

      {!isCollapsed && (
        <div className="px-4 pb-3.5 pt-1 flex flex-col gap-3 border-t border-white/[0.05]">
          {/* 1. Unlock Next Elo Tier */}
          {eloUnlockTarget && (
            <div className="flex flex-col gap-2 pt-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white leading-snug">
                    {eloUnlockTarget.headline}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                    {eloUnlockTarget.wallSummary}
                  </div>
                </div>

                {eloClimbs.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onApplyEloFilter(
                        eloUnlockTarget.targetMinGrade,
                        eloUnlockTarget.targetMaxGrade,
                        eloUnlockTarget.matchingGymId
                      )
                    }
                    className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-surface-elevated hover:bg-surface-high text-amber-300 border border-amber-500/30 transition-colors active-press shrink-0"
                    title={
                      eloUnlockTarget.targetMinGrade === eloUnlockTarget.targetMaxGrade
                        ? `Filter list to unsent ${eloUnlockTarget.targetMinGrade} climbs`
                        : `Filter list to unsent ${eloUnlockTarget.targetMinGrade}–${eloUnlockTarget.targetMaxGrade} climbs`
                    }
                  >
                    <span>Filter</span>
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>

              {visibleEloClimbs.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {visibleEloClimbs.map((item) => (
                    <button
                      key={item.boulder.id}
                      type="button"
                      onClick={() => onSelectBoulder(item.boulder)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-carbon hover:bg-surface-elevated border border-white/[0.09] hover:border-amber-400/40 text-xs text-slate-200 whitespace-nowrap transition-colors active-press shrink-0"
                      title={`${item.areaName} #${item.displayOrder} (${item.boulder.hold_colour} ${item.boulder.grade}) – Tap to inspect`}
                    >
                      <HoldSwatch color={item.boulder.hold_colour} size="xs" />
                      <span className="font-mono font-bold text-white tabular-nums">
                        {item.boulder.grade}
                      </span>
                      <span className="text-slate-300 font-medium max-w-[120px] truncate">
                        {item.areaName}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        #{item.displayOrder}
                      </span>
                      {item.userStatus === 'attempted' && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0"
                          title={`Active project (${item.userAttempts} tries)`}
                        />
                      )}
                    </button>
                  ))}

                  {extraEloCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onApplyEloFilter(
                          eloUnlockTarget.targetMinGrade,
                          eloUnlockTarget.targetMaxGrade,
                          eloUnlockTarget.matchingGymId
                        )
                      }
                      className="min-h-[36px] inline-flex items-center px-2.5 py-1.5 rounded-full bg-surface-elevated hover:bg-surface-high border border-white/[0.08] text-[11px] font-mono font-bold text-amber-300 whitespace-nowrap active-press shrink-0"
                    >
                      +{extraEloCount} more
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 2. Last Chance Before Reset (Active Projects on 8w+ Walls) */}
          {lastChanceProjects.length > 0 && (
            <div
              className={`flex flex-col gap-2 ${
                eloUnlockTarget ? 'pt-2.5 border-t border-white/[0.06]' : 'pt-2'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-rose-200 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                    <span>Last Chance Before Reset</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    <span className="font-mono tabular-nums text-rose-300 font-semibold">
                      {lastChanceProjects.length}
                    </span>{' '}
                    active {lastChanceProjects.length === 1 ? 'project' : 'projects'} on walls{' '}
                    <span className="font-mono">8w+</span> old
                    {lastChanceGymName ? ` at ${lastChanceGymName}` : ''}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onApplyLastChanceFilter(lastChanceGymId ?? lastChanceProjects[0]?.gymId ?? null)
                  }
                  className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-500/35 transition-colors active-press shrink-0"
                  title="Filter wall list to your expiring projects"
                >
                  <span>Filter</span>
                  <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {visibleLastChance.map((item) => (
                  <button
                    key={item.boulder.id}
                    type="button"
                    onClick={() => onSelectBoulder(item.boulder)}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-carbon hover:bg-surface-elevated border border-rose-500/25 hover:border-rose-400/50 text-xs text-slate-200 whitespace-nowrap transition-colors active-press shrink-0"
                    title={`${item.areaName} #${item.displayOrder} – ${item.wallWeeksOld}w old wall, ${item.userAttempts} tries`}
                  >
                    <HoldSwatch color={item.boulder.hold_colour} size="xs" />
                    <span className="font-mono font-bold text-white tabular-nums">
                      {item.boulder.grade}
                    </span>
                    <span className="text-slate-300 font-medium max-w-[110px] truncate">
                      {item.areaName}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      #{item.displayOrder}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-rose-300 bg-rose-500/15 px-1.5 py-0.5 rounded-full tabular-nums">
                      {item.wallWeeksOld}w
                    </span>
                  </button>
                ))}

                {extraLastChanceCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onApplyLastChanceFilter(
                        lastChanceGymId ?? lastChanceProjects[0]?.gymId ?? null
                      )
                    }
                    className="min-h-[36px] inline-flex items-center px-2.5 py-1.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-[11px] font-mono font-bold text-rose-200 whitespace-nowrap active-press shrink-0"
                  >
                    +{extraLastChanceCount} more
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export const SmartTargetsCard = React.memo(SmartTargetsCardComponent);
