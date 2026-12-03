import React, { useMemo, useState } from 'react';
import { Sparkles, Trophy } from 'lucide-react';
import { Attempt, Boulder, Gym, GymArea, LogAttemptParams, Profile } from '../../types';
import { useAuthState } from '../../context/AuthContext';
import { useGymActions, useGymData } from '../../context/GymContext';
import { MonthlyCompView } from './MonthlyCompView';
import { WinterSeriesView } from './WinterSeriesView';

export interface CompLeaderboardProps {
  boulders: Boulder[];
  attempts: Attempt[];
  climbers: Profile[];
  gyms: Gym[];
  areas?: GymArea[];
  initialGymId?: string;
  initialMonthKey?: string;
  initialMode?: 'winter_series' | 'monthly_comp';
  currentUserId?: string;
  onSelectBoulder?: (boulder: Boulder, navList?: Boulder[]) => void;
  onLogAttempt?: (params: LogAttemptParams) => Promise<void>;
  onDeleteAttempt?: (boulderId: string, userId?: string) => Promise<void>;
  showGymSelector?: boolean;
}

export const CompLeaderboard: React.FC<CompLeaderboardProps> = ({
  boulders,
  attempts,
  climbers,
  gyms,
  areas: areasProp,
  initialGymId = 'all',
  initialMonthKey,
  initialMode = 'winter_series',
  currentUserId,
  onSelectBoulder,
  onLogAttempt,
  onDeleteAttempt,
  showGymSelector = true
}) => {
  const { currentUser, climbersById } = useAuthState();
  const { areas: contextAreas } = useGymData();
  const { logAttempt: contextLogAttempt, deleteAttempt: contextDeleteAttempt } = useGymActions();

  const effectiveAreas = areasProp || contextAreas;
  const effectiveLogAttempt = onLogAttempt || contextLogAttempt;
  const effectiveDeleteAttempt = onDeleteAttempt || contextDeleteAttempt;

  const [compMode, setCompMode] = useState<'winter_series' | 'monthly_comp'>(initialMode);

  const activeUser = useMemo(() => {
    if (currentUserId) {
      return (
        climbersById.get(currentUserId) ||
        climbers.find((c) => c.id === currentUserId) ||
        currentUser
      );
    }
    return currentUser;
  }, [currentUserId, climbersById, climbers, currentUser]);

  const activeColor = currentUser?.accent_color || activeUser?.accent_color || '#F59E0B';

  return (
    <div className="flex flex-col gap-4 sm:gap-5 min-w-0">
      {/* Top Mode Switcher: Winter Boulder Series 2026/27 vs Monthly V-Grade Comp */}
      <div
        className="bg-surface border border-white/[0.08] rounded-2xl p-1 flex items-center gap-1"
        role="tablist"
        aria-label="Competition mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={compMode === 'winter_series'}
          onClick={() => setCompMode('winter_series')}
          className={`flex-1 min-h-[44px] flex items-center justify-center gap-1.5 sm:gap-2 py-2 px-2.5 sm:px-3 rounded-xl text-xs font-extrabold transition-colors motion-reduce:transition-none active-press min-w-0 ${
            compMode === 'winter_series'
              ? 'bg-amber-500 text-slate-950 shadow-sm'
              : 'text-slate-300 hover:text-white hover:bg-surface-elevated'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate sm:hidden">Winter Series</span>
          <span className="hidden sm:inline truncate">Winter Boulder Series (3/2/1)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={compMode === 'monthly_comp'}
          onClick={() => setCompMode('monthly_comp')}
          className={`flex-1 min-h-[44px] flex items-center justify-center gap-1.5 sm:gap-2 py-2 px-2.5 sm:px-3 rounded-xl text-xs font-extrabold transition-colors motion-reduce:transition-none active-press min-w-0 ${
            compMode === 'monthly_comp'
              ? 'bg-amber-500 text-slate-950 shadow-sm'
              : 'text-slate-300 hover:text-white hover:bg-surface-elevated'
          }`}
        >
          <Trophy className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate sm:hidden">Monthly Comp</span>
          <span className="hidden sm:inline truncate">Monthly V-Grade Comp</span>
        </button>
      </div>

      {compMode === 'winter_series' ? (
        <WinterSeriesView
          boulders={boulders}
          attempts={attempts}
          climbers={climbers}
          currentUser={activeUser}
          gyms={gyms}
          areas={effectiveAreas}
          onLogAttempt={effectiveLogAttempt}
          onDeleteAttempt={effectiveDeleteAttempt}
          onSelectBoulder={onSelectBoulder}
        />
      ) : (
        <MonthlyCompView
          boulders={boulders}
          attempts={attempts}
          climbers={climbers}
          gyms={gyms}
          initialGymId={initialGymId}
          initialMonthKey={initialMonthKey}
          currentUserId={currentUserId}
          activeColor={activeColor}
          onSelectBoulder={onSelectBoulder}
          showGymSelector={showGymSelector}
        />
      )}
    </div>
  );
};
