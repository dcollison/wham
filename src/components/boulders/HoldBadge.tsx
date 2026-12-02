import React from 'react';
import { Grade, getHoldCardStyle } from '../../types';
import { HoldSwatch } from './HoldSwatch';

export interface HoldBadgeProps {
  color: string;
  grade?: Grade;
  isComp?: boolean;
  compNumber?: number | null;
  size?: 'sm' | 'md' | 'lg';
  showGrade?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<HoldBadgeProps['size']>, string> = {
  sm: 'text-xs py-1 gap-1.5',
  md: 'text-sm py-1.5 gap-2',
  lg: 'text-base py-2 gap-2.5'
};

const PADDING_WITH_PILL: Record<NonNullable<HoldBadgeProps['size']>, string> = {
  sm: 'pl-2.5 pr-1.5',
  md: 'pl-3 pr-1.5',
  lg: 'pl-3.5 pr-2'
};

const PADDING_WITHOUT_PILL: Record<NonNullable<HoldBadgeProps['size']>, string> = {
  sm: 'px-3',
  md: 'px-3.5',
  lg: 'px-4'
};

const HoldBadgeComponent: React.FC<HoldBadgeProps> = ({
  color,
  grade,
  isComp = false,
  compNumber,
  size = 'md',
  showGrade = true
}) => {
  const cardStyle = getHoldCardStyle(color);

  const hasCompNumber = compNumber !== undefined && compNumber !== null;
  const isNumberedComp = hasCompNumber && Boolean(isComp || !grade);
  const isUngradedCompWithoutNum = Boolean(isComp) && !hasCompNumber && !grade;
  const hasTrailingPill =
    showGrade && (isNumberedComp || isUngradedCompWithoutNum || Boolean(grade));

  const paddingClass = hasTrailingPill ? PADDING_WITH_PILL[size] : PADDING_WITHOUT_PILL[size];

  return (
    <div
      className={`inline-flex items-center font-bold rounded-full border ${SIZE_CLASSES[size]} ${paddingClass} shadow-xs transition-colors shrink-0 whitespace-nowrap`}
      style={{
        background: cardStyle.badgeBackground,
        borderColor: cardStyle.badgeBorderColor
      }}
    >
      {/* Prominent hold color swatch */}
      <HoldSwatch color={color} size={size} />

      {/* Bold Hold Colour Name */}
      <span className="font-bold text-white tracking-tight">{color}</span>

      {/* High-Contrast Grade / Number Pill */}
      {showGrade &&
        (isNumberedComp ? (
          <>
            <span className="text-slate-400 text-[10px]" aria-hidden="true">
              •
            </span>
            <span className="font-mono tabular-nums font-bold tracking-tight text-amber-300 bg-amber-950/80 px-2 py-0.5 rounded-full border border-amber-500/50 text-[11px] leading-tight">
              #{compNumber}
            </span>
          </>
        ) : isUngradedCompWithoutNum ? (
          <>
            <span className="text-slate-400 text-[10px]" aria-hidden="true">
              •
            </span>
            <span className="font-mono tabular-nums font-bold tracking-tight text-amber-300 bg-amber-950/80 px-2 py-0.5 rounded-full border border-amber-500/50 text-[11px] leading-tight">
              #?
            </span>
          </>
        ) : grade ? (
          <>
            <span className="text-slate-400 text-[10px]" aria-hidden="true">
              •
            </span>
            <span className="font-mono tabular-nums font-bold tracking-tight text-white bg-carbon/90 px-2 py-0.5 rounded-full border border-white/10 text-[11px] leading-tight">
              {grade}
            </span>
          </>
        ) : null)}
    </div>
  );
};

export const HoldBadge = React.memo(HoldBadgeComponent);
