import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Boulder } from '../../../types';
import { HoldSwatch } from '../HoldSwatch';

export interface BoulderNavStepperProps {
  currentIndex: number;
  total: number;
  prevBoulder: Boulder | null;
  nextBoulder: Boulder | null;
  onNavigate?: (boulder: Boulder) => void;
  disabled?: boolean;
}

export const BoulderNavStepper: React.FC<BoulderNavStepperProps> = React.memo(({
  currentIndex,
  total,
  prevBoulder,
  nextBoulder,
  onNavigate,
  disabled = false
}) => {
  if (currentIndex === -1 || total <= 0) return null;

  const formatLabel = (b: Boulder) =>
    `#${b.display_order ?? Math.round(b.position_order)} ${b.hold_colour} ${b.grade}`;

  return (
    <div
      className="flex items-center bg-surface-elevated rounded-full border border-white/[0.1] p-0.5 text-xs shrink-0"
      aria-label="Navigate climbs"
    >
      <button
        type="button"
        disabled={disabled || !prevBoulder}
        onClick={() => prevBoulder && onNavigate?.(prevBoulder)}
        className="min-h-[40px] min-w-[40px] px-2 rounded-full hover:bg-surface-high text-slate-200 hover:text-white disabled:opacity-25 disabled:pointer-events-none transition-colors flex items-center justify-center gap-1 active-press touch-manipulation font-bold"
        aria-label={prevBoulder ? `Previous climb: ${formatLabel(prevBoulder)}` : 'No previous climb'}
        title={prevBoulder ? `Previous: ${formatLabel(prevBoulder)}` : 'First climb in list'}
      >
        <ChevronLeft className="w-4 h-4 shrink-0" />
        {prevBoulder && <HoldSwatch color={prevBoulder.hold_colour} size="xs" />}
        <span className="hidden sm:inline text-xs">Prev</span>
      </button>

      <span className="font-mono tabular-nums text-xs text-slate-200 font-bold px-1.5 select-none whitespace-nowrap">
        {currentIndex + 1}/{total}
      </span>

      <button
        type="button"
        disabled={disabled || !nextBoulder}
        onClick={() => nextBoulder && onNavigate?.(nextBoulder)}
        className="min-h-[40px] min-w-[40px] px-2 rounded-full hover:bg-surface-high text-slate-200 hover:text-white disabled:opacity-25 disabled:pointer-events-none transition-colors flex items-center justify-center gap-1 active-press touch-manipulation font-bold"
        aria-label={nextBoulder ? `Next climb: ${formatLabel(nextBoulder)}` : 'No next climb'}
        title={nextBoulder ? `Next: ${formatLabel(nextBoulder)}` : 'Last climb in list'}
      >
        <span className="hidden sm:inline text-xs">Next</span>
        {nextBoulder && <HoldSwatch color={nextBoulder.hold_colour} size="xs" />}
        <ChevronRight className="w-4 h-4 shrink-0" />
      </button>
    </div>
  );
});

BoulderNavStepper.displayName = 'BoulderNavStepper';

/**
 * Lightweight horizontal swipe handler for stepping prev/next between boulders on touch devices.
 */
export function useModalSwipeNav(options: {
  prevBoulder: Boulder | null;
  nextBoulder: Boulder | null;
  onNavigate?: (boulder: Boulder) => void;
  disabled?: boolean;
}) {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    if (options.disabled || e.touches.length !== 1) return;
    startRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (options.disabled || !startRef.current || e.changedTouches.length === 0) {
      startRef.current = null;
      return;
    }

    const end = e.changedTouches[0];
    const dx = end.clientX - startRef.current.x;
    const dy = end.clientY - startRef.current.y;
    startRef.current = null;

    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0 && options.nextBoulder) {
        options.onNavigate?.(options.nextBoulder);
      } else if (dx > 0 && options.prevBoulder) {
        options.onNavigate?.(options.prevBoulder);
      }
    }
  };

  return { onTouchStart, onTouchEnd };
}
