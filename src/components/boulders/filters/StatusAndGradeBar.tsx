import React from 'react';
import { Grade } from '../../../types';
import { Filter, Check, Clock, CircleDashed, Users, Flame } from 'lucide-react';
import { GRADE_PRESETS, GradePreset, StatusFilterType } from './types';

export interface StatusAndGradeBarProps {
  statusFilter: StatusFilterType;
  activePreset: GradePreset | undefined;
  activeColor: string;
  modalActiveFiltersCount: number;
  crewSentCount: number;
  lastChanceCount: number;
  targetClimberName?: string;
  onSelectStatus: (status: StatusFilterType) => void;
  onSelectPreset: (min: Grade | null, max: Grade | null) => void;
  onOpenModal: () => void;
}

const StatusAndGradeBarComponent: React.FC<StatusAndGradeBarProps> = ({
  statusFilter,
  activePreset,
  activeColor,
  modalActiveFiltersCount,
  crewSentCount,
  lastChanceCount,
  targetClimberName = 'You',
  onSelectStatus,
  onSelectPreset,
  onOpenModal
}) => {
  const crewSentChipLabel =
    targetClimberName === 'You'
      ? "Crew Sent, You Haven't"
      : `Crew Sent, ${targetClimberName} Hasn't`;
  return (
    <>
      {/* ROW 1: Quick Send Status Switcher + Filters Modal Button */}
      <div className="flex items-center gap-2 min-w-0">
        {/* Send Status Segmented Pills */}
        <div
          role="group"
          aria-label="Filter by send status"
          className="flex-1 min-w-0 flex p-1 bg-surface/90 border border-white/[0.06] rounded-full overflow-x-auto no-scrollbar shadow-xs"
        >
          <button
            type="button"
            onClick={() => onSelectStatus('all')}
            aria-pressed={statusFilter === 'all'}
            className={`flex-1 min-w-[48px] min-h-[40px] py-1.5 px-2.5 rounded-full text-xs font-bold text-center whitespace-nowrap transition-colors active-press ${
              statusFilter === 'all'
                ? 'bg-surface-high text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All
          </button>

          <button
            type="button"
            onClick={() => onSelectStatus('unsent')}
            aria-pressed={statusFilter === 'unsent'}
            style={
              statusFilter === 'unsent'
                ? {
                    backgroundColor: `${activeColor}22`,
                    color: activeColor,
                    borderColor: `${activeColor}40`
                  }
                : undefined
            }
            className={`flex-1 min-w-[66px] min-h-[40px] flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-full text-xs font-bold text-center whitespace-nowrap transition-colors active-press border border-transparent ${
              statusFilter === 'unsent' ? 'shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CircleDashed
              className="w-3.5 h-3.5 shrink-0"
              style={statusFilter === 'unsent' ? { color: activeColor } : undefined}
              aria-hidden="true"
            />
            <span>To Do</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectStatus('sent')}
            aria-pressed={statusFilter === 'sent'}
            className={`flex-1 min-w-[60px] min-h-[40px] flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-full text-xs font-bold text-center whitespace-nowrap transition-colors active-press border ${
              statusFilter === 'sent'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-xs'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5] shrink-0" aria-hidden="true" />
            <span>Sent</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectStatus('projecting')}
            aria-pressed={statusFilter === 'projecting'}
            className={`flex-1 min-w-[76px] min-h-[40px] flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-full text-xs font-bold text-center whitespace-nowrap transition-colors active-press border ${
              statusFilter === 'projecting'
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/40 shadow-xs'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-sky-400 stroke-[2.5] shrink-0" aria-hidden="true" />
            <span>Projects</span>
          </button>
        </div>

        {/* Filters Button (Opens Filter & Sort Sheet) */}
        <button
          type="button"
          onClick={onOpenModal}
          className={`min-h-[44px] flex items-center gap-1.5 px-3.5 sm:px-4 rounded-full text-xs font-bold transition-colors active-press shrink-0 border shadow-xs ${
            modalActiveFiltersCount > 0
              ? 'bg-surface-elevated text-white'
              : 'bg-surface hover:bg-surface-elevated text-slate-300 border-white/[0.08]'
          }`}
          style={modalActiveFiltersCount > 0 ? { borderColor: `${activeColor}80` } : undefined}
          title="More filters: hold colours, climber, sort order"
        >
          <Filter
            className="w-3.5 h-3.5 shrink-0"
            style={modalActiveFiltersCount > 0 ? { color: activeColor } : undefined}
            aria-hidden="true"
          />
          <span>Filters</span>
          {modalActiveFiltersCount > 0 && (
            <span
              className="w-4 h-4 rounded-full text-[10px] font-mono font-black tabular-nums flex items-center justify-center text-slate-950"
              style={{ backgroundColor: activeColor }}
            >
              {modalActiveFiltersCount}
            </span>
          )}
        </button>
      </div>

      {/* ROW 2: Quick Grade Range Presets Strip */}
      <div
        role="group"
        aria-label="Filter by grade bracket"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
      >
        {GRADE_PRESETS.map((preset) => {
          const isSelected = activePreset?.label === preset.label;
          const isGradeRange = preset.min !== null || preset.max !== null;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onSelectPreset(preset.min, preset.max)}
              aria-pressed={isSelected}
              className={`flex-1 min-w-[66px] min-h-[40px] py-1.5 px-3 rounded-full text-xs whitespace-nowrap transition-colors text-center border active-press ${
                isGradeRange ? 'font-mono tabular-nums' : 'font-sans'
              } ${
                isSelected
                  ? 'text-slate-950 shadow-xs font-extrabold'
                  : 'bg-surface/80 text-slate-400 border-white/[0.06] hover:text-slate-200 font-bold'
              }`}
              style={
                isSelected
                  ? { backgroundColor: activeColor, borderColor: activeColor, color: '#000000' }
                  : undefined
              }
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* ROW 3: 1-Tap Peer-Pressure & Reset Urgency Smart Chips */}
      <div
        role="group"
        aria-label="Smart target quick filters"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
      >
        <button
          type="button"
          onClick={() => onSelectStatus(statusFilter === 'crew-sent' ? 'all' : 'crew-sent')}
          aria-pressed={statusFilter === 'crew-sent'}
          className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors border active-press shrink-0 ${
            statusFilter === 'crew-sent'
              ? 'bg-amber-500/20 text-amber-200 border-amber-400/50 shadow-xs'
              : 'bg-surface/80 text-slate-300 border-white/[0.08] hover:text-white hover:border-white/[0.16]'
          }`}
          title="Active climbs sent by 2+ crewmates that you haven't topped yet"
        >
          <Users
            className={`w-3.5 h-3.5 shrink-0 ${
              statusFilter === 'crew-sent' ? 'text-amber-400' : 'text-amber-400/80'
            }`}
            aria-hidden="true"
          />
          <span>{crewSentChipLabel}</span>
          <span
            className={`font-mono tabular-nums text-[11px] font-extrabold px-1.5 py-0.5 rounded-full leading-none ${
              statusFilter === 'crew-sent'
                ? 'bg-amber-400 text-slate-950'
                : crewSentCount > 0
                ? 'bg-amber-500/15 text-amber-300'
                : 'bg-surface-high text-slate-400'
            }`}
          >
            {crewSentCount}
          </span>
        </button>

        {(lastChanceCount > 0 || statusFilter === 'last-chance') && (
          <button
            type="button"
            onClick={() => onSelectStatus(statusFilter === 'last-chance' ? 'all' : 'last-chance')}
            aria-pressed={statusFilter === 'last-chance'}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors border active-press shrink-0 ${
              statusFilter === 'last-chance'
                ? 'bg-rose-500/20 text-rose-200 border-rose-400/50 shadow-xs'
                : 'bg-surface/80 text-slate-300 border-rose-500/25 hover:text-white hover:border-rose-400/45'
            }`}
            title="Your active projects on walls 5+ weeks old before setters strip them"
          >
            <Flame
              className={`w-3.5 h-3.5 shrink-0 ${
                statusFilter === 'last-chance' ? 'text-rose-400' : 'text-rose-400/85'
              }`}
              aria-hidden="true"
            />
            <span>Last Chance (5w+)</span>
            <span
              className={`font-mono tabular-nums text-[11px] font-extrabold px-1.5 py-0.5 rounded-full leading-none ${
                statusFilter === 'last-chance'
                  ? 'bg-rose-400 text-slate-950'
                  : 'bg-rose-500/15 text-rose-300'
              }`}
            >
              {lastChanceCount}
            </span>
          </button>
        )}
      </div>
    </>
  );
};

export const StatusAndGradeBar = React.memo(StatusAndGradeBarComponent);
