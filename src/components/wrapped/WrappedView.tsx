import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Share2, Sparkles } from 'lucide-react';
import { Attempt, Boulder, Gym, GymArea, Profile } from '../../types';
import { useAuthState } from '../../context/AuthContext';
import { fireWrappedHeroConfetti } from '../../context/gym/confetti';
import { computeWrappedData } from '../../lib/wrappedEngine';
import { getContrastingInkColor, sanitizeAccentHex } from '../../lib/wrappedStoryCard';
import { WrappedScopeBar } from './WrappedScopeBar';
import { WrappedHeroSection } from './WrappedHeroSection';
import { WrappedHeadlinesSection } from './WrappedHeadlinesSection';
import { WrappedDnaSection } from './WrappedDnaSection';
import { WrappedWildAndSocialSection } from './WrappedWildAndSocialSection';
import { WrappedStoryModal } from './WrappedStoryModal';
import { WrappedReveal } from './wrappedMotion';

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
  const [isStoryModalOpen, setIsStoryModalOpen] = useState(false);
  const hasCelebratedRef = useRef(false);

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
    return sanitizeAccentHex(selectedProfile?.accent_color);
  }, [mode, targetClimberId, climbersById, climbers, currentUser]);

  const activeButtonInk = useMemo(() => getContrastingInkColor(activeColor), [activeColor]);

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

  useEffect(() => {
    if (!wrappedData.hasActivity && isStoryModalOpen) {
      setIsStoryModalOpen(false);
    }
  }, [wrappedData.hasActivity, isStoryModalOpen]);

  useEffect(() => {
    if (!wrappedData.hasActivity || hasCelebratedRef.current) return;
    const timer = setTimeout(() => {
      if (hasCelebratedRef.current) return;
      hasCelebratedRef.current = true;
      fireWrappedHeroConfetti(activeColor);
    }, 220);
    return () => clearTimeout(timer);
  }, [wrappedData.hasActivity, activeColor]);

  const scopeKey = mode === 'crew' ? 'crew' : `ind:${targetClimberId}`;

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
          <div key={scopeKey} className="flex flex-col gap-5 sm:gap-6 animate-fadeIn">
            <WrappedHeroSection
              data={wrappedData}
              climbers={climbers}
              accentColor={activeColor}
              onOpenStoryExport={() => setIsStoryModalOpen(true)}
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

            {/* Story Share Callout */}
            <WrappedReveal
              as="section"
              className="ds-card p-5 sm:p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              style={{
                borderColor: `${activeColor}38`,
                background: `linear-gradient(135deg, ${activeColor}14 0%, rgba(17, 20, 29, 0.98) 55%)`
              }}
            >
              <h2 className="text-base sm:text-lg font-extrabold text-white min-w-0">
                {mode === 'crew'
                  ? 'Share Crew Wrapped'
                  : wrappedData.climber?.display_name
                  ? `Share ${wrappedData.climber.display_name}'s Wrapped`
                  : 'Share Your Wrapped'}
              </h2>

              <button
                type="button"
                onClick={() => setIsStoryModalOpen(true)}
                style={{ backgroundColor: activeColor, color: activeButtonInk }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-2xl font-extrabold text-sm transition-opacity hover:opacity-95 active-press shrink-0"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>Share Story</span>
              </button>
            </WrappedReveal>

            {/* Footer */}
            <footer className="text-center py-4 flex flex-col items-center gap-1.5">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-amber-400/90">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Wham Wrapped</span>
              </div>
              {mode === 'individual' && (
                <p className="text-xs text-slate-500">
                  Switch to Crew Wrapped above to see how the whole squad stacked up.
                </p>
              )}
            </footer>
          </div>

          <WrappedStoryModal
            isOpen={isStoryModalOpen}
            onClose={() => setIsStoryModalOpen(false)}
            data={wrappedData}
            accentColor={activeColor}
          />
        </>
      )}
    </div>
  );
};
