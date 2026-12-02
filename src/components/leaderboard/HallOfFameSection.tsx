import React, { useMemo } from 'react';
import { Crown, Trophy } from 'lucide-react';
import { Attempt, Boulder, Gym, Profile } from '../../types';
import { computeMonthlyHallOfFame } from '../../lib/compScoring';
import { ClimberAvatar } from '../ClimberAvatar';
import { ModalShell } from '../ui';

export interface HallOfFameSectionProps {
  isOpen: boolean;
  onClose: () => void;
  gymId: string;
  gymName: string;
  gyms: Gym[];
  boulders: Boulder[];
  attempts: Attempt[];
  climbers: Profile[];
  selectedPeriod: string;
  onSelectMonth: (monthKey: string) => void;
}

export const HallOfFameSection: React.FC<HallOfFameSectionProps> = React.memo(
  ({
    isOpen,
    onClose,
    gymId,
    gymName,
    gyms,
    boulders,
    attempts,
    climbers,
    selectedPeriod,
    onSelectMonth
  }) => {
    // Only compute historical Hall of Fame across months while the modal is open
    const entries = useMemo(() => {
      if (!isOpen) return [];
      return computeMonthlyHallOfFame(gymId, gyms, boulders, attempts, climbers);
    }, [isOpen, gymId, gyms, boulders, attempts, climbers]);

    return (
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        title="Monthly Comp Hall of Fame"
        subtitle={`${gymName} • Tap any month to inspect its scorecard`}
        headerIcon={
          <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center">
            <Trophy className="w-4 h-4 text-amber-400" />
          </div>
        }
        size="lg"
        placement="responsive"
        bodyClassName="p-4 sm:p-5"
      >
        {entries.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No monthly competitions recorded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {entries.map((entry) => {
              const isSelected = selectedPeriod === entry.month.key;

              return (
                <button
                  key={entry.month.key}
                  type="button"
                  onClick={() => {
                    onSelectMonth(entry.month.key);
                    onClose();
                  }}
                  className={`p-3.5 rounded-xl border text-left flex flex-col gap-2.5 transition-colors motion-reduce:transition-none active-press ${
                    isSelected
                      ? 'bg-surface-high border-amber-400'
                      : 'bg-carbon border-white/[0.08] hover:border-white/[0.2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="text-xs font-bold text-white truncate">
                      {entry.month.label}
                    </span>
                    <span
                      className={`text-[11px] font-mono tabular-nums font-semibold shrink-0 ${
                        entry.month.isCurrent ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {entry.month.isCurrent
                        ? `Live • ${entry.month.daysRemaining ?? 0}d`
                        : 'Final'}
                    </span>
                  </div>

                  {entry.champion ? (
                    <>
                      <div className="flex items-center gap-2.5 w-full min-w-0">
                        <div className="relative shrink-0">
                          <ClimberAvatar profile={entry.champion.climber} size="sm" />
                          <span className="absolute -bottom-1 -right-1 p-0.5 rounded-full bg-surface-high border border-amber-400/50">
                            <Crown className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-bold text-white truncate block">
                            {entry.champion.climber.display_name}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-amber-300 font-bold block">
                            {entry.champion.totalPoints.toLocaleString()} pts •{' '}
                            {entry.champion.topsCount} tops
                          </span>
                        </div>
                      </div>

                      {entry.runnersUp.length > 0 && (
                        <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[11px] text-slate-400 w-full">
                          <span className="truncate">
                            {entry.runnersUp
                              .map((r) => `${r.rank}. ${r.climber.display_name}`)
                              .join(' · ')}
                          </span>
                          <span className="font-mono tabular-nums shrink-0 text-slate-300">
                            {entry.totalTops} tops
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="text-xs text-slate-400 py-1.5">
                      No sends recorded
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </ModalShell>
    );
  }
);
HallOfFameSection.displayName = 'HallOfFameSection';
