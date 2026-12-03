import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Gym, GymArea, Profile, Boulder } from '../types';
import { AppTab } from '../hooks/useHashRoute';
import { ClimberAvatar } from './ClimberAvatar';
import {
  ChevronDown,
  Plus,
  Archive,
  Layers,
  Trophy,
  MoreHorizontal,
  Eye,
  ShieldCheck,
  Clock,
  Lightbulb,
  Check,
  Loader2
} from 'lucide-react';
import { WhamBadge } from './WhamLogo';
import { SyncStatusPill } from './SyncStatusPill';
import { computeAreaResetInfoMap } from '../lib/resetStatus';
import { isWinterSeriesAreaId, isWinterRoundActiveForArea } from '../lib/winterSeries';
import type { PendingSyncStatus } from '../lib/pendingSync';

export interface HeaderProps {
  currentTab?: AppTab;
  currentGym: Gym | null;
  gyms: Gym[];
  onSelectGym: (gym: Gym) => void;
  currentArea: GymArea | null;
  areas: GymArea[];
  onSelectArea: (area: GymArea | null) => void;
  currentUser: Profile | null;
  climbers?: Profile[];
  boulders?: Boulder[];
  onOpenProfileSwitcher: () => void;
  onOpenAddBoulder: () => void;
  onOpenBulkAdd?: () => void;
  onOpenAreaReset: () => void;
  onOpenBackups?: () => void;
  onOpenIdeas?: () => void;
  openIdeasCount?: number;
  showArchived: boolean;
  onToggleShowArchived: () => void;
  onToggleAreaCompWall?: (areaId: string, isCompWall: boolean) => Promise<void>;
  isDemoMode: boolean;
  isSyncing?: boolean;
  pendingSyncStatus?: PendingSyncStatus;
  onRetryPendingSync?: () => Promise<void> | void;
}

const HeaderComponent: React.FC<HeaderProps> = ({
  currentTab = 'boulders',
  currentGym,
  gyms,
  onSelectGym,
  currentArea,
  areas,
  onSelectArea,
  currentUser,
  boulders = [],
  onOpenProfileSwitcher,
  onOpenAddBoulder,
  onOpenBulkAdd,
  onOpenAreaReset,
  onOpenBackups,
  onOpenIdeas,
  openIdeasCount = 0,
  showArchived,
  onToggleShowArchived,
  onToggleAreaCompWall,
  isDemoMode,
  isSyncing = false,
  pendingSyncStatus,
  onRetryPendingSync
}) => {
  const activeColor = currentUser?.accent_color || '#F59E0B';
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState<boolean>(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  // Close overflow menu on outside click or Escape key
  useEffect(() => {
    if (!isMoreMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMoreMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMoreMenuOpen]);

  const currentGymAreas = useMemo(
    () =>
      areas
        .filter(
          (a) =>
            a.gym_id === currentGym?.id &&
            (!isWinterSeriesAreaId(a.id) || isWinterRoundActiveForArea(a.id))
        )
        .sort((a, b) => a.sort_order - b.sort_order),
    [areas, currentGym?.id]
  );

  // Single-pass O(B) reset info map instead of scanning boulders per area tab
  const areaResetInfoMap = useMemo(() => computeAreaResetInfoMap(boulders), [boulders]);

  return (
    <header className="sticky top-0 z-30 bg-carbon/96 backdrop-blur-md border-b border-white/[0.07] px-3 sm:px-4 pb-2.5 flex flex-col gap-2 pt-safe shadow-xs transform-gpu">
      {/* Top Bar: Brand, Gym Selector, Profile */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        {/* Brand Logo & Demo Pill */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <WhamBadge size="md" badgeColor={activeColor} logoColor="#000000" />
          <span className="font-mono text-lg sm:text-xl font-black tracking-tight text-white flex items-center">
            Wham<span style={{ color: activeColor }}>.</span>
          </span>
          {isSyncing && (
            <span
              className="inline-flex items-center text-slate-400"
              role="status"
              aria-label="Syncing data"
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none text-amber-400" />
            </span>
          )}
          {isDemoMode ? (
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('wham_force_demo');
                const cleanHash = window.location.hash
                  .replace(/^#demo(&|$)/i, '#')
                  .replace(/[?&]demo=true/gi, '');
                window.location.href =
                  window.location.pathname + (cleanHash && cleanHash !== '#' ? cleanHash : '');
              }}
              className="min-h-[36px] sm:min-h-[32px] inline-flex items-center gap-1 text-[11px] font-bold px-2.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition-colors shadow-xs active-press cursor-pointer"
              title="Viewing Demo Mode. Tap to switch back to Live App"
            >
              <span>Demo</span>
              <span className="text-[10px] text-amber-200 underline font-semibold">Exit</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                localStorage.setItem('wham_force_demo', 'true');
                window.location.search = '?demo=true';
              }}
              className="hidden sm:inline-flex items-center min-h-[32px] text-[11px] font-semibold px-2.5 rounded-full bg-surface border border-white/[0.08] text-slate-300 hover:text-amber-300 hover:border-amber-400/30 transition-colors active-press cursor-pointer"
              title="View Demo Mode with mock data"
            >
              Demo
            </button>
          )}
        </div>

        {/* Gym Switcher Dropdown (>=44px mobile tap target, zero 360px overflow) */}
        <div className="relative min-w-0 flex-1 max-w-[136px] sm:flex-none sm:max-w-[210px]">
          <select
            aria-label="Select climbing gym"
            value={currentGym?.id || ''}
            onChange={(e) => {
              const selected = gyms.find((g) => g.id === e.target.value);
              if (selected) onSelectGym(selected);
            }}
            className="w-full min-h-[44px] sm:min-h-[38px] appearance-none bg-surface/90 hover:bg-surface-elevated border border-white/[0.08] hover:border-white/[0.16] text-slate-100 font-bold text-xs sm:text-sm rounded-full py-1.5 pl-3 pr-7 sm:pl-3.5 sm:pr-8 outline-none cursor-pointer shadow-xs transition-colors truncate"
          >
            {gyms.map((gym) => (
              <option key={gym.id} value={gym.id} className="bg-surface text-slate-100">
                {gym.name}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Climber Profile Avatar Switcher (>=44px mobile tap target) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenProfileSwitcher}
            className="min-h-[44px] sm:min-h-[38px] flex items-center gap-1.5 sm:gap-2 bg-surface/90 hover:bg-surface-elevated border border-white/[0.08] hover:border-white/[0.16] rounded-full py-1 pl-1.5 pr-2 sm:pr-2.5 transition-colors active-press shadow-xs"
            title="Switch Climber Profile"
            aria-label={`Switch climber profile (${currentUser?.display_name || 'Climber'})`}
          >
            <ClimberAvatar profile={currentUser} size="sm" showBorderRing />
            <span className="text-xs font-bold text-slate-200 flex items-center gap-1">
              <span className="max-w-[54px] sm:max-w-[110px] truncate">
                {currentUser?.display_name || 'Climber'}
              </span>
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
            </span>
          </button>
        </div>
      </div>

      {/* Offline Pending Queue Sync Pill (visible across all tabs whenever items are queued or just synced) */}
      {!isDemoMode && pendingSyncStatus && onRetryPendingSync && (
        <SyncStatusPill status={pendingSyncStatus} onRetry={onRetryPendingSync} />
      )}

      {/* Area Tabs Slider & Boulder Controls (Only on Boulders tab) */}
      {currentTab === 'boulders' && (
        <div className="flex items-center justify-between gap-2 min-w-0">
          {/* Area Tabs Slider with "All Areas" option */}
          <div
            role="tablist"
            aria-label="Gym wall areas"
            className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 flex-1 min-w-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={currentArea === null}
              onClick={() => onSelectArea(null)}
              className={`min-h-[44px] sm:min-h-[36px] px-3.5 sm:px-4 rounded-full text-xs font-bold whitespace-nowrap transition-all active-press shrink-0 flex items-center gap-1 ${
                currentArea === null
                  ? 'text-slate-950 shadow-sm'
                  : 'bg-surface/90 border border-white/[0.07] text-slate-300 hover:text-white hover:bg-surface-elevated'
              }`}
              style={currentArea === null ? { backgroundColor: activeColor, color: '#000' } : undefined}
            >
              <span>All Areas</span>
            </button>

            {currentGymAreas.map((area) => {
              const isSelected = currentArea?.id === area.id;
              const areaReset = areaResetInfoMap.get(area.id);
              return (
                <button
                  key={area.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectArea(area)}
                  className={`min-h-[44px] sm:min-h-[36px] px-3.5 sm:px-4 rounded-full text-xs font-bold whitespace-nowrap transition-all active-press shrink-0 flex items-center gap-1.5 ${
                    isSelected
                      ? 'text-slate-950 shadow-sm'
                      : 'bg-surface/90 border border-white/[0.07] text-slate-300 hover:text-white hover:bg-surface-elevated'
                  }`}
                  style={isSelected ? { backgroundColor: activeColor, color: '#000' } : undefined}
                  title={
                    areaReset?.isDueForReset
                      ? `${area.name} (Set ${areaReset.weeksOld}w ago – reset soon)`
                      : area.name
                  }
                >
                  <span>{area.name}</span>
                  {area.is_comp_wall && (
                    <span
                      className={`inline-flex items-center shrink-0 ${
                        isSelected ? 'text-black' : 'text-amber-400'
                      }`}
                      title={`${area.name} (Comp Wall • Numbered climbs)`}
                    >
                      <Trophy className="w-3 h-3 stroke-[2.5]" />
                    </span>
                  )}
                  {areaReset?.isDueForReset && (
                    <span
                      className={`inline-flex items-center shrink-0 ${
                        isSelected ? 'text-black' : 'text-amber-400'
                      }`}
                      title={`Wall set ${areaReset.weeksOld} weeks ago – reset soon`}
                    >
                      <Clock className="w-3 h-3 stroke-[2.5]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Clean Action Cluster: Add Climb + More Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Primary Action: Add Climb (>=44px mobile tap target) */}
            <button
              type="button"
              onClick={onOpenAddBoulder}
              className="min-h-[44px] sm:min-h-[36px] flex items-center gap-1.5 font-bold text-xs px-3 sm:px-3.5 rounded-full shadow-sm transition-all active-press whitespace-nowrap"
              style={{ backgroundColor: activeColor, color: '#000000' }}
              title="Add a new problem to this area"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
              <span>Add Climb</span>
            </button>

            {/* Overflow More Actions Menu (>=44px mobile tap target) */}
            <div className="relative" ref={moreMenuRef}>
              <button
                type="button"
                onClick={() => setIsMoreMenuOpen((prev) => !prev)}
                aria-label="More area options"
                aria-expanded={isMoreMenuOpen}
                aria-haspopup="menu"
                className={`min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-full border transition-all active-press ${
                  showArchived
                    ? 'bg-purple-500/20 border-purple-500/40 text-purple-300'
                    : isMoreMenuOpen
                    ? 'bg-surface-high border-white/[0.15] text-white'
                    : 'bg-surface/90 border-white/[0.08] text-slate-400 hover:text-slate-200 hover:bg-surface-elevated'
                }`}
                title="Area management options (Bulk log, Archive, Reset)"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {/* Dropdown sheet */}
              {isMoreMenuOpen && (
                <div
                  role="menu"
                  aria-label="Area management options"
                  className="absolute right-0 top-full mt-2 w-60 max-w-[calc(100vw-1.5rem)] bg-surface-elevated/95 backdrop-blur-2xl border border-white/[0.1] rounded-3xl p-2 shadow-2xl z-50 flex flex-col gap-1 animate-in fade-in duration-150"
                >
                  {onOpenBulkAdd && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onOpenBulkAdd();
                      }}
                      className="min-h-[44px] flex items-center gap-2.5 w-full text-left px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-slate-200 hover:bg-surface-high transition-colors"
                    >
                      <Layers className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>Bulk Add Climbs</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={showArchived}
                    onClick={onToggleShowArchived}
                    className="min-h-[44px] flex items-center justify-between w-full text-left px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-slate-200 hover:bg-surface-high transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Eye className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>Show Archived</span>
                    </span>
                    {showArchived && <Check className="w-3.5 h-3.5 text-purple-400" />}
                  </button>

                  {currentArea && onToggleAreaCompWall && (
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={Boolean(currentArea.is_comp_wall)}
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onToggleAreaCompWall(currentArea.id, !currentArea.is_comp_wall);
                      }}
                      className="min-h-[44px] flex items-center justify-between w-full text-left px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-slate-200 hover:bg-surface-high transition-colors"
                      title="Toggle between standard V-graded climbs and numbered comp wall problem tracking"
                    >
                      <span className="flex items-center gap-2.5">
                        <Trophy
                          className={`w-4 h-4 shrink-0 ${
                            currentArea.is_comp_wall ? 'text-amber-400' : 'text-slate-400'
                          }`}
                        />
                        <span>Comp Wall Mode</span>
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          currentArea.is_comp_wall ? 'text-amber-300' : 'text-slate-400'
                        }`}
                      >
                        {currentArea.is_comp_wall ? 'On' : 'Off'}
                      </span>
                    </button>
                  )}

                  {onOpenIdeas && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onOpenIdeas();
                      }}
                      className="min-h-[44px] flex items-center justify-between w-full text-left px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-slate-200 hover:bg-surface-high transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Lightbulb className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Ideas &amp; Requests</span>
                      </span>
                      {openIdeasCount > 0 && (
                        <span className="text-[11px] font-mono tabular-nums font-bold text-amber-300">
                          {openIdeasCount}
                        </span>
                      )}
                    </button>
                  )}

                  {onOpenBackups && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onOpenBackups();
                      }}
                      className="min-h-[44px] flex items-center gap-2.5 w-full text-left px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-slate-200 hover:bg-surface-high transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Backups &amp; Safety</span>
                    </button>
                  )}

                  <div className="h-px bg-white/[0.06] my-0.5 mx-2" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onOpenAreaReset();
                    }}
                    className="min-h-[44px] flex items-center gap-2.5 w-full text-left px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-rose-400 hover:bg-rose-950/30 transition-colors"
                  >
                    <Archive className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>Reset Area (Archive All)</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export const Header = React.memo(HeaderComponent);
