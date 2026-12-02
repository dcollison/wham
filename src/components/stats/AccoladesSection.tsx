import React from 'react';
import { Activity, Award, Calendar, Flame, Layers, Target, Trophy, Zap } from 'lucide-react';
import { AccoladeItem } from '../../lib/statsEngine';
import { ClimberAvatar } from '../ClimberAvatar';

interface AccoladesSectionProps {
  accoladesList: readonly AccoladeItem[];
  showAccolades: boolean;
  onToggleAccolades: (show: boolean) => void;
  activeColor: string;
}

const getAccoladeIcon = (id: string, color?: string) => {
  switch (id) {
    case 'apex-crusher':
      return <Flame className="w-5 h-5" style={color ? { color } : undefined} />;
    case 'flash-artist':
      return <Zap className="w-5 h-5 text-amber-400 fill-amber-400" />;
    case 'project-battler':
      return <Activity className="w-5 h-5" style={color ? { color } : undefined} />;
    case 'circuit-explorer':
      return <Layers className="w-5 h-5" style={color ? { color } : undefined} />;
    case 'the-sniper':
      return <Target className="w-5 h-5" style={color ? { color } : undefined} />;
    case 'session-devotee':
      return <Calendar className="w-5 h-5" style={color ? { color } : undefined} />;
    default:
      return <Award className="w-5 h-5" style={color ? { color } : undefined} />;
  }
};

export const AccoladesSection: React.FC<AccoladesSectionProps> = React.memo(
  ({ accoladesList, showAccolades, onToggleAccolades, activeColor }) => {
    if (accoladesList.length === 0) return null;

    if (!showAccolades) {
      return (
        <div className="flex justify-end animate-in fade-in">
          <button
            type="button"
            onClick={() => onToggleAccolades(true)}
            className="min-h-[44px] text-xs font-semibold text-slate-400 hover:text-white flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface border border-white/[0.08] hover:bg-surface-elevated transition-colors shadow-xs active-press"
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" style={{ color: activeColor }} />
            <span>Show Crew Accolades</span>
          </button>
        </div>
      );
    }

    return (
      <div className="stats-section-deferred ds-card p-4 sm:p-5 flex flex-col gap-4 shadow-xs animate-in fade-in">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Trophy className="w-5 h-5 shrink-0" style={{ color: activeColor }} />
            <h3 className="text-sm font-bold text-white truncate">
              Crew Superlatives &amp; Accolades
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onToggleAccolades(false)}
            className="min-h-[44px] min-w-[44px] text-[11px] font-semibold text-slate-400 hover:text-rose-300 px-3 py-1 rounded-lg hover:bg-surface-elevated transition-colors border border-transparent hover:border-white/[0.08] shrink-0 active-press"
            title="Hide crew accolades section"
          >
            Hide
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {accoladesList.map((item) => {
            const itemColor = item.climber.accent_color || activeColor;
            return (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-surface-elevated/40 border border-white/[0.06] flex flex-col items-center text-center gap-1.5 hover:border-white/[0.15] transition-colors min-w-0"
              >
                <div className="w-8 h-8 rounded-md bg-surface-elevated border border-white/[0.08] flex items-center justify-center shrink-0">
                  {getAccoladeIcon(item.id, itemColor)}
                </div>
                <span
                  className="text-[10px] font-bold uppercase tracking-wider leading-tight"
                  style={{ color: itemColor }}
                >
                  {item.title}
                </span>
                <div className="flex items-center gap-1.5 max-w-full my-0.5 min-w-0">
                  <ClimberAvatar profile={item.climber} size="xs" />
                  <strong className="text-xs text-white truncate max-w-[85px]">
                    {item.climber.display_name}
                  </strong>
                </div>
                <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-400">
                  {item.value}
                </span>
                <span className="text-[10px] text-slate-400 leading-tight">{item.subtitle}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);

AccoladesSection.displayName = 'AccoladesSection';
