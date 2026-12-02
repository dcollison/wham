import React from 'react';
import { Profile, getClimberColor } from '../../types';
import { ClimberAvatar } from '../ClimberAvatar';
import { UserPlus, Trash2, Loader2 } from 'lucide-react';

interface CrewRosterGridProps {
  climbers: Profile[];
  currentUserId?: string;
  selectedClimberId?: string;
  activeColor: string;
  isAddingClimber: boolean;
  removingId: string | null;
  canRemoveClimber: boolean;
  onSelectAndSwitch: (climberId: string) => void;
  onStartAddClimber: () => void;
  onRequestRemoveClimber: (climber: Profile) => void;
}

export const CrewRosterGrid: React.FC<CrewRosterGridProps> = React.memo(
  ({
    climbers,
    currentUserId,
    selectedClimberId,
    activeColor,
    isAddingClimber,
    removingId,
    canRemoveClimber,
    onSelectAndSwitch,
    onStartAddClimber,
    onRequestRemoveClimber
  }) => {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="ds-label font-mono tabular-nums">
            The Crew ({climbers.length})
          </label>
          {!isAddingClimber && (
            <button
              type="button"
              onClick={onStartAddClimber}
              style={{ color: activeColor }}
              className="min-h-[44px] flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-full hover:bg-surface-elevated transition-colors active-press"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>Add Climber</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {climbers.map((climber) => {
            const isActive = currentUserId === climber.id;
            const isSelectedForEdit = selectedClimberId === climber.id;
            const climberColor = getClimberColor(climber);
            const isRemoving = removingId === climber.id;

            return (
              <div key={climber.id} className="relative group">
                <button
                  type="button"
                  onClick={() => onSelectAndSwitch(climber.id)}
                  aria-pressed={isSelectedForEdit}
                  style={
                    isSelectedForEdit
                      ? {
                          borderColor: climberColor.hex,
                          backgroundColor: `${climberColor.hex}16`
                        }
                      : undefined
                  }
                  className={`w-full min-h-[108px] p-3.5 rounded-xl border flex flex-col items-center justify-center gap-2 transition-colors active-press ${
                    isSelectedForEdit
                      ? ''
                      : 'bg-surface-elevated border-white/[0.08] text-slate-300 hover:border-white/[0.16]'
                  }`}
                >
                  <ClimberAvatar profile={climber} size="lg" showBorderRing={isSelectedForEdit} />

                  <div className="flex flex-col items-center min-w-0 w-full">
                    <span className="font-bold text-xs truncate max-w-full text-slate-100">
                      {climber.display_name}
                    </span>
                    {isActive && (
                      <span
                        className="text-[11px] font-semibold mt-0.5"
                        style={{ color: climberColor.hex }}
                      >
                        Active
                      </span>
                    )}
                  </div>
                </button>

                {canRemoveClimber && climbers.length > 1 && !isActive && (
                  <button
                    type="button"
                    disabled={isRemoving}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRequestRemoveClimber(climber);
                    }}
                    aria-label={`Remove ${climber.display_name}`}
                    title={`Remove ${climber.display_name}`}
                    className="absolute top-0 right-0 min-w-[44px] min-h-[44px] flex items-start justify-end p-1.5 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity disabled:opacity-60"
                  >
                    <span className="w-7 h-7 rounded-full bg-carbon border border-white/[0.14] text-slate-400 hover:text-rose-400 hover:border-rose-400/40 flex items-center justify-center transition-colors">
                      {isRemoving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>
                )}
              </div>
            );
          })}

          {!isAddingClimber && (
            <button
              type="button"
              onClick={onStartAddClimber}
              className="min-h-[108px] p-3.5 rounded-xl border border-dashed border-white/[0.16] hover:border-white/[0.3] bg-surface-elevated/40 hover:bg-surface-elevated text-slate-400 hover:text-slate-200 flex flex-col items-center justify-center gap-1.5 transition-colors active-press"
            >
              <div className="w-10 h-10 rounded-full border border-dashed border-white/[0.2] flex items-center justify-center text-slate-400">
                <UserPlus className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold">Add New</span>
            </button>
          )}
        </div>
      </div>
    );
  }
);

CrewRosterGrid.displayName = 'CrewRosterGrid';
