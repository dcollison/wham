import React from 'react';
import { CheckCircle, Users } from 'lucide-react';
import { Attempt, Boulder, Profile } from '../../../types';
import { ClimberAvatar } from '../../ClimberAvatar';

export interface QuickLogClimberStripProps {
  boulder: Boulder;
  climbers: Profile[];
  selectedUserId: string;
  currentUserId?: string;
  selectedClimber?: Profile;
  selectedClimberColor: string;
  selectedAttempt?: Attempt;
  isWinterSeries: boolean;
  justSavedName: string | null;
  getAttemptForUser: (userId: string) => Attempt | undefined;
  onSelectUser: (userId: string) => void;
  disabled?: boolean;
}

export const QuickLogClimberStrip: React.FC<QuickLogClimberStripProps> = React.memo(({
  climbers,
  selectedUserId,
  currentUserId,
  selectedClimber,
  selectedClimberColor,
  selectedAttempt,
  isWinterSeries,
  justSavedName,
  getAttemptForUser,
  onSelectUser,
  disabled = false
}) => {
  const isLoggingForOther = Boolean(
    currentUserId && selectedClimber && selectedClimber.id !== currentUserId
  );

  return (
    <div
      className="flex flex-col gap-3 bg-surface-elevated p-3.5 rounded-xl border transition-colors"
      style={{
        borderColor: isLoggingForOther ? `${selectedClimberColor}66` : 'rgba(255,255,255,0.07)'
      }}
    >
      {/* Active climber banner */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="ds-label flex items-center gap-1.5 min-w-0">
          <Users className="w-3.5 h-3.5 shrink-0" style={{ color: selectedClimberColor }} />
          <span className="truncate">
            Logging for{' '}
            <strong className="text-white">{selectedClimber?.display_name || 'Climber'}</strong>
          </span>
        </span>

        {isLoggingForOther && currentUserId && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectUser(currentUserId)}
            style={{
              color: selectedClimberColor,
              backgroundColor: `${selectedClimberColor}18`,
              borderColor: `${selectedClimberColor}45`
            }}
            className="min-h-[34px] px-2.5 py-1 rounded-full border text-[11px] font-bold active-press transition-colors shrink-0 disabled:opacity-50"
          >
            Back to You
          </button>
        )}
      </div>

      {/* Shared-device crew pills (>=48px tap targets) */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar"
        role="radiogroup"
        aria-label="Select climber to log for"
      >
        {climbers.map((climber) => {
          const isSelected = climber.id === selectedUserId;
          const isMe = climber.id === currentUserId;
          const climberAttempt = getAttemptForUser(climber.id);
          const chipAccent = climber.accent_color || selectedClimberColor;

          const statusText =
            climberAttempt?.status === 'flashed'
              ? isWinterSeries
                ? 'Flash · 3pt'
                : 'Flash'
              : climberAttempt?.status === 'sent'
              ? isWinterSeries
                ? 'Top · 2pt'
                : `Sent ${climberAttempt.attempt_count}t`
              : climberAttempt?.status === 'attempted'
              ? isWinterSeries
                ? 'Zone · 1pt'
                : `Proj ${climberAttempt.attempt_count}t`
              : 'Untried';

          return (
            <button
              key={climber.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onSelectUser(climber.id)}
              style={
                isSelected
                  ? {
                      borderColor: chipAccent,
                      backgroundColor: `${chipAccent}1c`,
                      boxShadow: `0 0 0 1px ${chipAccent}55`
                    }
                  : undefined
              }
              className={`min-h-[48px] flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold shrink-0 transition-all active-press disabled:opacity-50 ${
                isSelected
                  ? 'text-white'
                  : 'bg-carbon border-white/[0.08] text-slate-300 hover:text-white hover:border-white/[0.16]'
              }`}
            >
              <ClimberAvatar profile={climber} size="xs" />
              <div className="flex flex-col items-start leading-tight text-left">
                <span className="flex items-center gap-1 font-bold">
                  {climber.display_name}
                  {isMe && <span className="text-[10px] text-slate-400 font-normal">(You)</span>}
                </span>
                <span className="text-[10px] font-mono tabular-nums text-slate-400">
                  {statusText}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Previous log readout */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        {selectedAttempt ? (
          <span className="text-slate-300 text-xs">
            Previous log:{' '}
            <strong className="uppercase font-mono tabular-nums text-white">
              {isWinterSeries
                ? selectedAttempt.status === 'flashed'
                  ? 'Flash (3 pts)'
                  : selectedAttempt.status === 'sent'
                  ? 'Top (2 pts)'
                  : 'Zone (1 pt)'
                : `${selectedAttempt.status} · ${selectedAttempt.attempt_count}t`}
            </strong>
          </span>
        ) : (
          <span className="text-slate-400 text-xs">
            Untried by {selectedClimber?.display_name}
          </span>
        )}
      </div>

      {justSavedName && (
        <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 rounded-lg animate-pop">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            Logged for <strong>{justSavedName}</strong>.
            {climbers.length > 1 ? ' Tap another climber above to log for them.' : ''}
          </span>
        </div>
      )}
    </div>
  );
});

QuickLogClimberStrip.displayName = 'QuickLogClimberStrip';
