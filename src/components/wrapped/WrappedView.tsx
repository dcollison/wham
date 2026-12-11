import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Attempt, Boulder, Gym, GymArea, Profile } from '../../types';
import { useAuthState } from '../../context/AuthContext';
import { computeWrappedData } from '../../lib/wrappedEngine';
import { WrappedScopeBar } from './WrappedScopeBar';
import { WrappedHeroSection } from './WrappedHeroSection';
import { WrappedHeadlinesSection } from './WrappedHeadlinesSection';
import { WrappedDnaSection } from './WrappedDnaSection';
import { WrappedWildAndSocialSection } from './WrappedWildAndSocialSection';

export interface WrappedViewProps {
  boulders: Boulder[];
  attempts: Attempt[];
  climbers: Profile[];
  gyms: Gym[];
  areas: GymArea[];
  currentUserId?: string;
  onSelectBoulder?: (boulder: Boulder) => void;
}

export const WrappedView: React.FC<WrappedViewProps> = ({
  boulders,
  attempts,
  climbers,
  gyms,
  areas,
  currentUserId,
  onSelectBoulder
}) => {
  const { currentUser, climbersById } = useAuthState();

  const [mode, setMode] = useState<'individual' | 'crew'>('individual');
  const [selectedClimberId, setSelectedClimberId] = useState<string>(
    currentUserId || climbers[0]?.id || ''
  );

  useEffect(() => {
    const isValid = Boolean(selectedClimberId && climbers.some((c) => c.id === selectedClimberId));
    if (!isValid) {
      const fallback = currentUserId || climbers[0]?.id || '';
      if (fallback !== selectedClimberId) {
        setSelectedClimberId(fallback);
      }
    }
  }, [currentUserId, selectedClimberId, climbers]);

  const targetClimberId = selectedClimberId || currentUserId || climbers[0]?.id || '';

  const activeColor = useMemo(() => {
    if (mode === 'crew') return '#F59E0B';
    const selectedProfile =
      climbersById.get(targetClimberId) ||
      climbers.find((c) => c.id === targetClimberId) ||
      currentUser;
    return selectedProfile?.accent_color || '#F59E0B';
  }, [mode, targetClimberId, climbersById, climbers, currentUser]);

  const wrappedData = useMemo(
    () =>
      computeWrappedData({
        boulders,
        attempts,
        climbers,
        gyms,
        areas,
        mode,
        userId: targetClimberId
      }),
    [boulders, attempts, climbers, gyms, areas, mode, targetClimberId]
  );

  return (
    <div className="flex flex-col gap-5 sm:gap-6 pb-20 animate-in fade-in duration-300 min-w-0">
      <WrappedScopeBar
        mode={mode}
        onSetMode={setMode}
        selectedClimberId={selectedClimberId}
        onSelectClimberId={setSelectedClimberId}
        climbers={climbers}
        currentUserId={currentUserId}
        activeColor={currentUser?.accent_color || '#F59E0B'}
      />

      {!wrappedData.hasActivity ? (
        <div className="ds-card p-8 text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400">
            <Sparkles className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-white">
            {mode === 'crew'
              ? 'No Crew Climbs Logged Yet'
              : `No Climbs Logged for ${wrappedData.climber?.display_name || 'this Climber'} Yet`}
          </h2>
          <p className="text-sm text-slate-400 max-w-sm">
            Log a session on the Boulders tab to unlock Wham Wrapped headlines, climbing DNA, and
            crew stats.
          </p>
        </div>
      ) : (
        <>
          <WrappedHeroSection
            data={wrappedData}
            climbers={climbers}
            accentColor={activeColor}
          />

          <WrappedHeadlinesSection
            data={wrappedData}
            accentColor={activeColor}
            onSelectBoulder={onSelectBoulder}
          />

          <WrappedDnaSection data={wrappedData} accentColor={activeColor} />

          <WrappedWildAndSocialSection
            data={wrappedData}
            accentColor={activeColor}
            onSelectBoulder={onSelectBoulder}
          />

          {/* Celebratory Sign-off Footer */}
          <footer className="text-center py-4 flex flex-col items-center gap-1.5">
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-amber-400/90">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Wham Wrapped</span>
            </div>
            <p className="text-xs text-slate-500">
              {mode === 'crew'
                ? 'Here is to the next set, fresh skin, and more flashes.'
                : 'Switch to Crew Wrapped above to see how the whole squad stacked up.'}
            </p>
          </footer>
        </>
      )}
    </div>
  );
};
