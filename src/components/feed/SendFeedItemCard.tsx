import React from 'react';
import { Attempt, Boulder, Gym, GymArea, Profile } from '../../types';
import { HoldBadge } from '../boulders/HoldBadge';
import { ClimberAvatar } from '../ClimberAvatar';
import { isWinterSeriesBoulder } from '../../lib/winterSeries';
import { Zap, Check, Clock, ChevronRight } from 'lucide-react';

export interface SendFeedItem {
  attempt: Attempt;
  boulder: Boulder;
  climber: Profile | undefined;
  area: GymArea | null;
  gym: Gym | null;
  loggedAt: number;
}

interface SendFeedItemCardProps {
  item: SendFeedItem;
  relativeTime: string;
  onSelectBoulder: (boulder: Boulder) => void;
}

export const SendFeedItemCard: React.FC<SendFeedItemCardProps> = React.memo(
  ({ item, relativeTime, onSelectBoulder }) => {
    const { attempt, boulder, climber, area, gym } = item;
    const isFlash = attempt.status === 'flashed';
    const isSent = attempt.status === 'sent';
    const isWinter = isWinterSeriesBoulder(boulder);

    return (
      <button
        type="button"
        onClick={() => onSelectBoulder(boulder)}
        className="feed-card-deferred group w-full text-left flex items-center justify-between gap-2.5 sm:gap-3 p-2.5 sm:px-3.5 sm:py-2.5 min-h-[56px] rounded-2xl bg-surface hover:bg-surface-elevated border border-white/[0.07] hover:border-white/[0.14] transition-colors cursor-pointer active-press"
      >
        {/* Left: Climber & Action info */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <ClimberAvatar profile={climber} size="xs" showBorderRing />

          <div className="flex flex-col min-w-0 flex-1">
            {/* Row 1: Climber Name + Status Pill */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-white truncate max-w-[140px] sm:max-w-none">
                {climber?.display_name || 'Climber'}
              </span>

              {isFlash ? (
                <span
                  className="inline-flex items-center gap-1 text-[10px] font-mono font-black text-slate-950 bg-amber-400 px-2 py-0.5 rounded-full tabular-nums shrink-0"
                  title={isWinter ? 'Flashed (3 pts)' : 'Flashed on 1st try'}
                >
                  <Zap className="w-3 h-3 fill-current" />
                  <span>{isWinter ? 'F·3' : 'F'}</span>
                </span>
              ) : isSent ? (
                <span
                  className="inline-flex items-center gap-1 text-[10px] font-mono font-black text-slate-950 bg-emerald-400 px-2 py-0.5 rounded-full tabular-nums shrink-0"
                  title={isWinter ? 'Topped (2 pts)' : `Sent on try ${attempt.attempt_count}`}
                >
                  <Check className="w-3 h-3 stroke-[2.5]" />
                  <span>{isWinter ? 'T·2' : `S ${attempt.attempt_count}`}</span>
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1 text-[10px] font-mono tabular-nums font-bold text-sky-300 bg-sky-500/15 border border-sky-500/35 px-2 py-0.5 rounded-full shrink-0"
                  title={isWinter ? 'Zone reached (1 pt)' : `Projecting on try ${attempt.attempt_count}`}
                >
                  <Clock className="w-3 h-3 text-sky-400 stroke-[2.5]" />
                  <span>{isWinter ? 'Z·1' : `P ${attempt.attempt_count}`}</span>
                </span>
              )}
            </div>

            {/* Row 2: Boulder details (position, hold badge, area) */}
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1 min-w-0">
              <span className="font-mono tabular-nums text-[11px] text-slate-400 font-semibold shrink-0">
                #{boulder.comp_number ?? boulder.display_order ?? Math.round(boulder.position_order)}
              </span>
              <HoldBadge
                color={boulder.hold_colour}
                grade={boulder.grade}
                size="sm"
                isComp={boulder.is_comp}
                compNumber={boulder.comp_number}
              />
              <span className="truncate text-slate-300 text-[11px]">
                {area?.name || 'Wall'}
                {gym ? ` • ${gym.name}` : ''}
              </span>
              {boulder.notes && (
                <span className="hidden sm:inline text-[11px] text-slate-400 truncate max-w-[180px]">
                  — {boulder.notes}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Photo thumbnail, Timestamp, Chevron */}
        <div className="flex items-center gap-2 shrink-0">
          {boulder.image_url && (
            <div className="w-9 h-9 rounded-md overflow-hidden border border-white/[0.1] bg-carbon shrink-0">
              <img
                src={boulder.image_url}
                alt={`${boulder.hold_colour} ${boulder.grade}`}
                className="w-full h-full object-cover"
                loading="lazy"
                decoding="async"
              />
            </div>
          )}
          <span className="text-[11px] font-mono text-slate-400 tabular-nums whitespace-nowrap">
            {relativeTime}
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors shrink-0" />
        </div>
      </button>
    );
  }
);

SendFeedItemCard.displayName = 'SendFeedItemCard';
