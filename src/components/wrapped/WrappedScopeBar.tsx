import React from 'react';
import { Sparkles, Users } from 'lucide-react';
import { Profile } from '../../types';
import { ClimberAvatar } from '../ClimberAvatar';

export interface WrappedScopeBarProps {
  mode: 'individual' | 'crew';
  onSetMode: (mode: 'individual' | 'crew') => void;
  selectedClimberId: string;
  onSelectClimberId: (id: string) => void;
  climbers: Profile[];
  currentUserId?: string;
  activeColor: string;
}

export const WrappedScopeBar: React.FC<WrappedScopeBarProps> = React.memo(
  ({
    mode,
    onSetMode,
    selectedClimberId,
    onSelectClimberId,
    climbers,
    currentUserId,
    activeColor
  }) => {
    const activeClimberId = selectedClimberId || currentUserId || climbers[0]?.id;

    return (
      <div
        className="flex flex-wrap items-center gap-1.5 py-0.5 max-w-full"
        role="group"
        aria-label="Wrapped scope selector"
      >
        {climbers.map((c) => {
          const isSelected = mode === 'individual' && activeClimberId === c.id;
          const climberColor = c.accent_color || activeColor;

          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                onSetMode('individual');
                onSelectClimberId(c.id);
              }}
              style={
                isSelected
                  ? { backgroundColor: climberColor, color: '#000000' }
                  : undefined
              }
              className={`flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-full text-xs font-bold transition-all active-press border shrink-0 ${
                isSelected
                  ? 'border-transparent shadow-xs font-extrabold'
                  : 'bg-surface hover:bg-surface-elevated border-white/[0.08] text-slate-300 hover:text-white'
              }`}
            >
              <ClimberAvatar profile={c} size="xs" />
              <span className="max-w-[110px] truncate">{c.display_name}</span>
            </button>
          );
        })}

        <button
          type="button"
          aria-pressed={mode === 'crew'}
          onClick={() => onSetMode('crew')}
          className={`flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full text-xs font-bold transition-all active-press border shrink-0 ${
            mode === 'crew'
              ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 border-transparent shadow-sm font-extrabold'
              : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-400/35 text-amber-200 hover:text-amber-100'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span>Crew Wrapped</span>
          <Sparkles className="w-3 h-3 shrink-0" />
        </button>
      </div>
    );
  }
);

WrappedScopeBar.displayName = 'WrappedScopeBar';
