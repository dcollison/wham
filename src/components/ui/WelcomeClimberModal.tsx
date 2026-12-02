import React from 'react';
import { Profile } from '../../types';
import { ClimberAvatar } from '../ClimberAvatar';
import { WhamBadge } from '../WhamLogo';
import { ModalShell } from './ModalShell';

export interface WelcomeClimberModalProps {
  isOpen: boolean;
  activeColor: string;
  climbers: Profile[];
  onSelectClimber: (climberId: string) => void;
  onAddNewClimber: () => void;
}

/**
 * First-time climber profile picker shown on fresh devices using `ModalShell`.
 */
export const WelcomeClimberModal: React.FC<WelcomeClimberModalProps> = ({
  isOpen,
  activeColor,
  climbers,
  onSelectClimber,
  onAddNewClimber
}) => (
  <ModalShell
    isOpen={isOpen}
    onClose={() => {}}
    placement="center"
    size="sm"
    closeOnBackdrop={false}
    closeOnEscape={false}
    hideCloseButton
    ariaLabel="Welcome to Wham — choose who is climbing today"
    backdropClassName="bg-black/85 backdrop-blur-md"
    panelClassName="p-5 text-center"
  >
    <div className="flex flex-col items-center gap-5">
      <WhamBadge size="lg" badgeColor={activeColor} logoColor="#000000" />
      <div>
        <h2 className="font-mono text-xl font-black text-white">Welcome to Wham</h2>
        <p className="text-xs text-slate-400 mt-1">Who is climbing today?</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 w-full">
        {climbers.map((climber) => (
          <button
            key={climber.id}
            type="button"
            onClick={() => onSelectClimber(climber.id)}
            className="min-h-[88px] p-3.5 rounded-xl bg-surface-elevated hover:bg-surface-high border border-white/[0.08] hover:border-white/[0.16] flex flex-col items-center justify-center gap-2 transition-all active-press group"
          >
            <ClimberAvatar profile={climber} size="xl" />
            <span className="font-bold text-sm text-slate-200 group-hover:text-white">
              {climber.display_name}
            </span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onAddNewClimber}
        className="min-h-[44px] px-4 text-xs text-slate-400 hover:text-white font-bold hover:underline transition-colors"
      >
        + Add a new climber
      </button>
    </div>
  </ModalShell>
);
