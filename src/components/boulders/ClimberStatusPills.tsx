import React, { useMemo } from 'react';
import { Attempt, Profile } from '../../types';
import { ClimberAvatar } from '../ClimberAvatar';
import { Zap, Check, Clock, Minus } from 'lucide-react';

export interface ClimberStatusPillsProps {
  climbers: Profile[];
  attempts: Attempt[];
  currentUserId?: string;
  size?: 'sm' | 'md';
  isWinterSeries?: boolean;
  onClimberClick?: (climberId: string) => void;
}

function areAttemptsShallowEqual(a: Attempt[], b: Attempt[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function arePillsPropsEqual(
  prev: ClimberStatusPillsProps,
  next: ClimberStatusPillsProps
): boolean {
  return (
    prev.currentUserId === next.currentUserId &&
    prev.size === next.size &&
    prev.isWinterSeries === next.isWinterSeries &&
    prev.onClimberClick === next.onClimberClick &&
    prev.climbers === next.climbers &&
    areAttemptsShallowEqual(prev.attempts, next.attempts)
  );
}

const ClimberStatusPillsComponent: React.FC<ClimberStatusPillsProps> = ({
  climbers,
  attempts,
  currentUserId,
  size = 'sm',
  isWinterSeries = false,
  onClimberClick
}) => {
  // Single-pass O(A) map for O(1) per-climber attempt lookup
  const attemptByUserId = useMemo(() => {
    const map = new Map<string, Attempt>();
    for (let i = 0; i < attempts.length; i++) {
      const a = attempts[i];
      if ((a.status as string) !== 'untried') {
        map.set(a.user_id, a);
      }
    }
    return map;
  }, [attempts]);

  const isClickable = Boolean(onClimberClick);

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {climbers.map((climber) => {
        const attempt = attemptByUserId.get(climber.id);
        const isCurrent = climber.id === currentUserId;

        let badgeBg = 'bg-surface-elevated/80 border-white/[0.08] text-slate-300';
        let icon = <Minus className="w-2.5 h-2.5 opacity-60 shrink-0" aria-hidden="true" />;
        let detail = '';

        if (attempt?.status === 'flashed') {
          badgeBg = 'bg-amber-500/15 border-amber-500/40 text-amber-300 font-bold';
          icon = (
            <Zap className="w-2.5 h-2.5 text-amber-400 fill-amber-400 shrink-0" aria-hidden="true" />
          );
          detail = isWinterSeries ? 'F·3' : 'F';
        } else if (attempt?.status === 'sent') {
          badgeBg = 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-semibold';
          icon = (
            <Check className="w-2.5 h-2.5 text-emerald-400 stroke-[2.5] shrink-0" aria-hidden="true" />
          );
          detail = isWinterSeries ? 'T·2' : `S ${attempt.attempt_count}`;
        } else if (attempt?.status === 'attempted') {
          badgeBg = 'bg-sky-500/15 border-sky-500/40 text-sky-300 font-medium';
          icon = (
            <Clock className="w-2.5 h-2.5 text-sky-400 stroke-[2.5] shrink-0" aria-hidden="true" />
          );
          detail = isWinterSeries ? 'Z·1' : `P ${attempt.attempt_count}`;
        }

        const statusText =
          attempt?.status === 'flashed'
            ? isWinterSeries
              ? 'Flashed (3 pts)'
              : 'Flashed (1 try)'
            : attempt?.status === 'sent'
            ? isWinterSeries
              ? 'Topped (2 pts)'
              : `Sent (${attempt.attempt_count} tries)`
            : attempt?.status === 'attempted'
            ? isWinterSeries
              ? 'Zone reached (1 pt)'
              : `Projecting (${attempt.attempt_count} tries)`
            : 'Untried';

        const ringStyle = isCurrent
          ? { boxShadow: `0 0 0 1.5px ${climber.accent_color || '#E59846'}` }
          : undefined;

        const baseClasses = `inline-flex items-center gap-1.5 rounded-full border leading-tight whitespace-nowrap shrink-0 transition-colors ${
          size === 'md' ? 'px-3 py-1.5 text-xs' : 'px-2.5 py-1.5 text-[11px]'
        } ${badgeBg}`;

        const tooltip = `${climber.display_name}: ${statusText}${
          isClickable ? ' (Tap to log)' : ''
        }`;

        if (isClickable && onClimberClick) {
          return (
            <button
              key={climber.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClimberClick(climber.id);
              }}
              title={tooltip}
              aria-label={`Log for ${climber.display_name}: ${statusText}`}
              style={ringStyle}
              className={`${baseClasses} relative min-h-[32px] before:content-[''] before:absolute before:-inset-y-1.5 before:-inset-x-0.5 cursor-pointer hover:brightness-110 active-press`}
            >
              {size === 'md' && <ClimberAvatar profile={climber} size="xs" />}
              <span className="font-semibold tracking-tight">{climber.display_name}</span>
              {icon}
              {detail && (
                <span className="font-mono tabular-nums text-[10px] font-bold">{detail}</span>
              )}
            </button>
          );
        }

        return (
          <div
            key={climber.id}
            title={tooltip}
            style={ringStyle}
            className={baseClasses}
          >
            {size === 'md' && <ClimberAvatar profile={climber} size="xs" />}
            <span className="font-semibold tracking-tight">{climber.display_name}</span>
            {icon}
            {detail && (
              <span className="font-mono tabular-nums text-[10px] font-bold">{detail}</span>
            )}
          </div>
        );
      })}
    </div>
  );
};

export const ClimberStatusPills = React.memo(ClimberStatusPillsComponent, arePillsPropsEqual);
