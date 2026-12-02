import React from 'react';
import { Users } from 'lucide-react';
import { Gym, Profile } from '../../types';
import { ClimberAvatar } from '../ClimberAvatar';

interface StatsScopeBarProps {
  viewMode: 'my' | 'group';
  onSetViewMode: (mode: 'my' | 'group') => void;
  selectedClimberId: string;
  onSelectClimberId: (id: string) => void;
  climbers: Profile[];
  currentUserId?: string;
  activeColor: string;
  gyms: Gym[];
  selectedGymId: string;
  onSelectGymId?: (id: string) => void;
}

export const StatsScopeBar: React.FC<StatsScopeBarProps> = React.memo(
  ({
    viewMode,
    onSetViewMode,
    selectedClimberId,
    onSelectClimberId,
    climbers,
    currentUserId,
    activeColor,
    gyms,
    selectedGymId,
    onSelectGymId
  }) => {
    const activeClimberId = selectedClimberId || currentUserId;

    return (
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Switcher Pills */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 max-w-full"
          role="group"
          aria-label="Stats climber scope"
        >
          {climbers.map((c) => {
            const isSelected = viewMode === 'my' && activeClimberId === c.id;
            const climberColor = c.accent_color || activeColor;

            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  onSetViewMode('my');
                  onSelectClimberId(c.id);
                }}
                style={
                  isSelected
                    ? { backgroundColor: climberColor, color: '#000000' }
                    : undefined
                }
                className={`flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full text-xs font-bold transition-all active-press border shrink-0 ${
                  isSelected
                    ? 'border-transparent shadow-xs font-extrabold'
                    : 'bg-surface hover:bg-surface-elevated border-white/[0.08] text-slate-300 hover:text-white'
                }`}
              >
                <ClimberAvatar profile={c} size="xs" />
                <span className="max-w-[120px] truncate">{c.display_name}</span>
              </button>
            );
          })}

          {/* Group / Crew Aggregate Chip */}
          <button
            type="button"
            aria-pressed={viewMode === 'group'}
            onClick={() => onSetViewMode('group')}
            style={
              viewMode === 'group'
                ? { backgroundColor: activeColor, color: '#000000' }
                : undefined
            }
            className={`flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full text-xs font-bold transition-all active-press border shrink-0 ${
              viewMode === 'group'
                ? 'border-transparent shadow-xs font-extrabold'
                : 'bg-surface hover:bg-surface-elevated border-white/[0.08] text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>Group Stats</span>
          </button>
        </div>

        {/* Gym Selector */}
        {gyms.length > 1 && onSelectGymId && (
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <label htmlFor="stats-gym-select" className="text-xs font-semibold text-slate-400 shrink-0">
              Gym
            </label>
            <select
              id="stats-gym-select"
              value={selectedGymId}
              onChange={(e) => onSelectGymId(e.target.value)}
              className="min-h-[44px] bg-surface border border-white/[0.08] text-slate-100 text-xs rounded-full px-3.5 py-2 outline-none focus:border-white/[0.25] font-medium cursor-pointer shadow-xs max-w-[180px]"
            >
              <option value="all" className="bg-surface text-slate-100">
                All Gyms
              </option>
              {gyms.map((g) => (
                <option key={g.id} value={g.id} className="bg-surface text-slate-100">
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    );
  }
);

StatsScopeBar.displayName = 'StatsScopeBar';
