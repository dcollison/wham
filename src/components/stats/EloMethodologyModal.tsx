import React from 'react';
import { Sparkles, Milestone, Layers, Target, ShieldCheck, Calendar, Award, Globe } from 'lucide-react';
import { ModalShell } from '../ui';

interface EloMethodologyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const METHODOLOGY_ITEMS = [
  {
    icon: Milestone,
    colorClass: 'text-amber-400',
    title: 'Level Demarcations',
    body: 'Elo ratings translate into calibrated bouldering levels (e.g. 1,450 – 1,550 pts = Solid V4 Climber). Every 100-pt demarcation marks a new climbing tier.'
  },
  {
    icon: Layers,
    colorClass: 'text-emerald-400',
    title: 'Pyramid Depth Requirement',
    body: 'A climber cannot be crowned a solid climber of a grade without demonstrating consistent pyramid volume and depth (at least 3 sends at or above that level). One-off breakthrough sends reflect projecting ability but do not elevate your certified level.'
  },
  {
    icon: Target,
    colorClass: 'text-sky-400',
    title: 'Next Level Target',
    body: 'Track exactly how many points you need to cross the next demarcation line. Flashes award +40 bonus Elo, and 2nd-try sends award +20.'
  },
  {
    icon: ShieldCheck,
    colorClass: 'text-emerald-400',
    title: 'No Project Penalty',
    body: 'Trying hard boulders and falling never lowers your rating. Only your sends count.'
  },
  {
    icon: Calendar,
    colorClass: 'text-amber-300',
    title: 'Top 15 in 60 Days',
    body: 'Your score is the weighted average of your best 15 sends over the last 60 days.'
  },
  {
    icon: Award,
    colorClass: 'text-sky-300',
    title: 'All-Time Peak Elo',
    body: 'Tracks the highest rolling 60-day rating you have ever achieved across your send history (including archived sets), along with the date and tier reached—so gym resets or time off never erase your best form.'
  },
  {
    icon: Globe,
    colorClass: 'text-teal-400',
    title: 'Regular Climber Tier',
    body: 'Calibrated against worldwide gym community data. The median regular gym climber is ~1,350 Elo (V3).'
  }
] as const;

export const EloMethodologyModal: React.FC<EloMethodologyModalProps> = React.memo(
  ({ isOpen, onClose }) => {
    return (
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        title="How Wham Elo Works"
        subtitle="60-day Top-15 rolling tournament rating"
        headerIcon={
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Sparkles className="w-4 h-4" />
          </div>
        }
        size="lg"
        placement="responsive"
        footer={
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors active-press"
          >
            Got it
          </button>
        }
      >
        <div className="space-y-3">
          {METHODOLOGY_ITEMS.map(({ icon: Icon, colorClass, title, body }) => (
            <div
              key={title}
              className="p-3 rounded-xl bg-carbon border border-white/[0.07] flex items-start gap-3"
            >
              <div className="w-7 h-7 rounded-lg bg-surface-elevated border border-white/[0.07] flex items-center justify-center shrink-0 mt-0.5">
                <Icon className={`w-3.5 h-3.5 ${colorClass}`} />
              </div>
              <div className="min-w-0 space-y-0.5">
                <h4 className="text-xs font-bold text-white">{title}</h4>
                <p className="text-xs leading-relaxed text-slate-300">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </ModalShell>
    );
  }
);

EloMethodologyModal.displayName = 'EloMethodologyModal';
