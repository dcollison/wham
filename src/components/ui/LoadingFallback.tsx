import React from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Layout-stable skeleton shown while lazy-loaded tab views (Activity, Comp, Stats, Crew) fetch.
 * Respects `prefers-reduced-motion: reduce`.
 */
export const TabLoadingFallback: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Loading view"
    className="flex flex-col gap-4 py-2 animate-fadeIn motion-reduce:animate-none"
  >
    <div className="ds-card p-5 space-y-3 min-h-[104px]">
      <div className="flex items-center gap-3">
        <Loader2 className="w-4 h-4 text-amber-400 animate-spin motion-reduce:animate-none shrink-0" />
        <div className="h-4 w-40 rounded-lg bg-surface-elevated animate-pulse motion-reduce:animate-none" />
      </div>
      <div className="h-3 w-64 max-w-full rounded-md bg-surface-elevated/80 animate-pulse motion-reduce:animate-none" />
    </div>
    <div className="ds-card p-5 space-y-3 min-h-[196px]">
      <div className="h-24 w-full rounded-lg bg-surface-elevated/70 animate-pulse motion-reduce:animate-none" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-14 rounded-lg bg-surface-elevated/60 animate-pulse motion-reduce:animate-none" />
        <div className="h-14 rounded-lg bg-surface-elevated/60 animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  </div>
);

/**
 * Compact backdrop spinner shown while lazy-loaded modal chunks fetch on demand.
 */
export const ModalLoadingFallback: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Loading modal"
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fadeIn motion-reduce:animate-none"
  >
    <div className="ds-card px-5 py-4 flex items-center gap-3 shadow-2xl">
      <Loader2 className="w-5 h-5 text-amber-400 animate-spin motion-reduce:animate-none shrink-0" />
      <span className="text-xs font-mono font-semibold text-slate-200">Loading...</span>
    </div>
  </div>
);

/**
 * Inline skeleton matching the height of `CompWallBanner` to prevent CLS while lazy chunk loads.
 */
export const BannerLoadingSkeleton: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Loading banner"
    className="ds-card p-4 min-h-[108px] flex flex-col justify-center gap-2.5"
  >
    <div className="h-4 w-44 rounded-md bg-surface-elevated animate-pulse motion-reduce:animate-none" />
    <div className="h-9 w-full rounded-xl bg-surface-elevated/70 animate-pulse motion-reduce:animate-none" />
  </div>
);

/**
 * Card list skeleton matching `BoulderCard` height (`min-h-[130px]`) for zero CLS on initial load.
 */
export const BouldersLoadingSkeleton: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Loading climbs"
    className="flex flex-col gap-4"
  >
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="ds-card p-4 sm:p-5 min-h-[130px] flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-6 w-10 rounded-full bg-surface-elevated animate-pulse motion-reduce:animate-none" />
            <div className="h-7 w-28 rounded-full bg-surface-elevated animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="h-7 w-20 rounded-full bg-surface-elevated animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="h-4 w-44 rounded-md bg-surface-elevated/70 animate-pulse motion-reduce:animate-none" />
        <div className="flex items-center gap-2 pt-2 border-t border-white/[0.05]">
          <div className="h-6 w-16 rounded-full bg-surface-elevated/60 animate-pulse motion-reduce:animate-none" />
          <div className="h-6 w-16 rounded-full bg-surface-elevated/60 animate-pulse motion-reduce:animate-none" />
          <div className="h-6 w-16 rounded-full bg-surface-elevated/60 animate-pulse motion-reduce:animate-none" />
        </div>
      </div>
    ))}
  </div>
);
