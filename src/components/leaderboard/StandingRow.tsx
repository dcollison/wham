import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Profile } from '../../types';
import { ClimberAvatar } from '../ClimberAvatar';

export interface RankBadgeProps {
  rank: number;
  hasPoints?: boolean;
  shape?: 'circle' | 'rounded';
  size?: 'sm' | 'md';
}

export const RankBadge: React.FC<RankBadgeProps> = React.memo(
  ({ rank, hasPoints = true, shape = 'circle', size = 'md' }) => {
    const sizeClasses = size === 'sm' ? 'w-5 h-5 text-[11px]' : 'w-6 h-6 text-xs';
    const shapeClasses = shape === 'circle' ? 'rounded-full' : 'rounded-md';

    let toneClasses = 'bg-surface-elevated text-slate-300 border border-white/[0.1]';
    if (hasPoints) {
      if (rank === 1) {
        toneClasses = 'bg-amber-400 text-slate-950';
      } else if (rank === 2) {
        toneClasses = 'bg-slate-300 text-slate-950';
      } else if (rank === 3) {
        toneClasses = 'bg-amber-700 text-white';
      }
    }

    return (
      <span
        className={`${sizeClasses} ${shapeClasses} ${toneClasses} font-mono tabular-nums font-black flex items-center justify-center shrink-0`}
        aria-label={`Rank ${rank}`}
      >
        {rank}
      </span>
    );
  }
);
RankBadge.displayName = 'RankBadge';

export interface StandingRowProps {
  rank: number;
  climber: Profile;
  hasPoints?: boolean;
  rankShape?: 'circle' | 'rounded';
  avatarSize?: 'sm' | 'md';
  subtitle: React.ReactNode;
  points: number;
  pointsSuffix?: string;
  pointsSublabel?: React.ReactNode;
  pointsColorClass?: string;
  isCurrentUser?: boolean;
  isLeaderHighlight?: boolean;
  accentColor?: string;
  expandable?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  children?: React.ReactNode;
}

export const StandingRow: React.FC<StandingRowProps> = React.memo(
  ({
    rank,
    climber,
    hasPoints = true,
    rankShape = 'circle',
    avatarSize = 'md',
    subtitle,
    points,
    pointsSuffix,
    pointsSublabel,
    pointsColorClass,
    isCurrentUser = false,
    isLeaderHighlight = false,
    accentColor = '#F59E0B',
    expandable = false,
    isExpanded = false,
    onToggleExpand,
    children
  }) => {
    const containerStyle = isCurrentUser
      ? { borderColor: `${accentColor}80` }
      : undefined;

    const containerTone = isCurrentUser
      ? 'bg-surface-elevated shadow-sm'
      : isLeaderHighlight
      ? 'bg-amber-500/10 border-amber-500/40'
      : 'border-white/[0.08] bg-carbon/60 hover:border-white/[0.16]';

    const pointsInlineStyle =
      !pointsColorClass && isCurrentUser ? { color: accentColor } : undefined;

    const headerInner = (
      <>
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <RankBadge rank={rank} hasPoints={hasPoints} shape={rankShape} />
          <ClimberAvatar profile={climber} size={avatarSize} />
          <div className="min-w-0 flex-1">
            <span className="text-xs sm:text-sm font-bold text-white truncate block">
              {climber.display_name}
            </span>
            <div className="text-[11px] font-mono tabular-nums text-slate-400 truncate mt-0.5">
              {subtitle}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="text-right font-mono tabular-nums">
            <div
              className={`text-base sm:text-lg font-black leading-none ${
                pointsColorClass || (isCurrentUser ? '' : 'text-white')
              }`}
              style={pointsInlineStyle}
            >
              {points.toLocaleString()}
              {pointsSuffix && (
                <span className="text-xs font-sans font-normal text-slate-400 ml-1">
                  {pointsSuffix}
                </span>
              )}
            </div>
            {pointsSublabel && (
              <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                {pointsSublabel}
              </div>
            )}
          </div>

          {expandable && (
            <span
              className="w-9 h-9 rounded-md flex items-center justify-center text-slate-400 group-hover:text-white group-hover:bg-surface-high transition-colors shrink-0"
              aria-hidden="true"
            >
              {isExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          )}
        </div>
      </>
    );

    return (
      <div
        style={containerStyle}
        className={`comp-card-deferred border rounded-xl transition-colors motion-reduce:transition-none overflow-hidden ${containerTone}`}
      >
        {expandable && onToggleExpand ? (
          <button
            type="button"
            onClick={onToggleExpand}
            aria-expanded={isExpanded}
            aria-label={`${isExpanded ? 'Collapse' : 'Expand'} scorecard for ${climber.display_name}`}
            className="group w-full min-h-[56px] p-3 sm:p-3.5 flex items-center justify-between gap-2.5 text-left select-none hover:bg-surface-high/40 transition-colors motion-reduce:transition-none"
          >
            {headerInner}
          </button>
        ) : (
          <div className="p-3 sm:p-3.5 flex items-center justify-between gap-2.5">
            {headerInner}
          </div>
        )}

        {children}
      </div>
    );
  }
);
StandingRow.displayName = 'StandingRow';
