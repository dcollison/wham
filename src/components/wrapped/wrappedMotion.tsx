import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState
} from 'react';
import { easeOutCubic } from '../../lib/wrappedAnimation';

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(readReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    setReduced(mq.matches);

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    // Safari < 14 fallback
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return reduced;
}

const WrappedRevealContext = createContext<boolean>(true);

export function useRevealVisible(): boolean {
  return useContext(WrappedRevealContext);
}

export interface WrappedRevealProps {
  children: React.ReactNode;
  as?: 'div' | 'section' | 'article';
  className?: string;
  style?: React.CSSProperties;
  delayMs?: number;
  immediate?: boolean;
}

/**
 * Scroll-triggered reveal container using GPU composite properties (`opacity` + `translate3d`).
 * Broadcasts `isVisible` to descendant widgets (count-ups, growing bars, sparkline) via context.
 */
export const WrappedReveal: React.FC<WrappedRevealProps> = ({
  children,
  as = 'div',
  className,
  style,
  delayMs = 0,
  immediate = false
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const ref = useRef<HTMLElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(
    () => immediate || reducedMotion || typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    if (reducedMotion || immediate) {
      setIsVisible(true);
      return;
    }
    if (isVisible) return;

    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
            setIsVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      {
        threshold: 0.01,
        rootMargin: '0px 0px -12px 0px'
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [immediate, isVisible, reducedMotion]);

  const motionStyle: React.CSSProperties = reducedMotion
    ? { ...style }
    : {
        ...style,
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 16px, 0)',
        transition: `opacity 480ms cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms, transform 520ms cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms`
      };

  const Component = as as React.ElementType;

  return (
    <WrappedRevealContext.Provider value={isVisible}>
      <Component ref={ref} className={className} style={motionStyle}>
        {children}
      </Component>
    </WrappedRevealContext.Provider>
  );
};

export interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  delayMs?: number;
  decimals?: number;
  /** Formats integers without decimals and fractional values with up to 1 decimal (e.g. Vertical Meters). */
  smartDecimal?: boolean;
  prefix?: string;
  suffix?: string;
  className?: string;
  active?: boolean;
}

function formatAnimatedValue(
  current: number,
  target: number,
  isDone: boolean,
  decimals: number | undefined,
  smartDecimal: boolean
): string {
  const safe = Number.isFinite(current) ? current : 0;
  if (typeof decimals === 'number') {
    return safe.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }
  if (smartDecimal) {
    if (isDone) {
      return Number.isInteger(target)
        ? target.toLocaleString()
        : target.toLocaleString(undefined, { maximumFractionDigits: 1 });
    }
    return Number.isInteger(target)
      ? Math.round(safe).toLocaleString()
      : (Math.round(safe * 10) / 10).toLocaleString(undefined, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1
        });
  }
  return Math.round(safe).toLocaleString();
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  durationMs = 740,
  delayMs = 0,
  decimals,
  smartDecimal = false,
  prefix = '',
  suffix = '',
  className,
  active
}) => {
  const revealVisible = useRevealVisible();
  const reducedMotion = usePrefersReducedMotion();
  const isActive = active ?? revealVisible;

  const safeTarget = Number.isFinite(value) ? value : 0;
  const safeDuration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
  const [displayVal, setDisplayVal] = useState<number>(() =>
    reducedMotion || safeDuration === 0 || safeTarget === 0 ? safeTarget : 0
  );
  const [isDone, setIsDone] = useState<boolean>(
    () => reducedMotion || safeDuration === 0 || safeTarget === 0
  );
  const latestValRef = useRef<number>(displayVal);
  latestValRef.current = displayVal;

  useEffect(() => {
    if (reducedMotion || safeDuration === 0) {
      setDisplayVal(safeTarget);
      setIsDone(true);
      return;
    }

    if (!isActive) {
      setDisplayVal(0);
      setIsDone(false);
      return;
    }

    const fromValue = latestValRef.current;
    if (fromValue === safeTarget) {
      setDisplayVal(safeTarget);
      setIsDone(true);
      return;
    }

    let rafId = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const startAnimation = () => {
      const startTime = performance.now();
      const delta = safeTarget - fromValue;
      setIsDone(false);
      const tick = (now: number) => {
        if (cancelled) return;
        const t = Math.min(1, Math.max(0, (now - startTime) / safeDuration));
        const eased = easeOutCubic(t);
        setDisplayVal(fromValue + delta * eased);

        if (t < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          setDisplayVal(safeTarget);
          setIsDone(true);
        }
      };
      rafId = requestAnimationFrame(tick);
    };

    if (delayMs > 0 && fromValue === 0) {
      timeoutId = setTimeout(startAnimation, delayMs);
    } else {
      startAnimation();
    }

    return () => {
      cancelled = true;
      if (timeoutId !== null) clearTimeout(timeoutId);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isActive, safeTarget, safeDuration, delayMs, reducedMotion]);

  const formatted = formatAnimatedValue(displayVal, safeTarget, isDone, decimals, smartDecimal);

  return (
    <span className={className}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

export interface GrowBarProps {
  direction?: 'x' | 'y';
  delayMs?: number;
  durationMs?: number;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
  children?: React.ReactNode;
}

/**
 * GPU-composited growing bar (`scaleX` from left or `scaleY` from bottom)
 * synchronized with its enclosing `WrappedReveal` card and respecting reduced motion.
 */
export const GrowBar: React.FC<GrowBarProps> = ({
  direction = 'x',
  delayMs = 0,
  durationMs = 640,
  className,
  style,
  title,
  children
}) => {
  const isVisible = useRevealVisible();
  const reducedMotion = usePrefersReducedMotion();

  const hiddenTransform = direction === 'y' ? 'scaleY(0)' : 'scaleX(0)';
  const visibleTransform = direction === 'y' ? 'scaleY(1)' : 'scaleX(1)';
  const origin = direction === 'y' ? 'bottom center' : 'left center';

  const barStyle: React.CSSProperties = reducedMotion
    ? { ...style }
    : {
        ...style,
        transformOrigin: origin,
        transform: isVisible ? visibleTransform : hiddenTransform,
        transition: `transform ${durationMs}ms cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms`
      };

  return (
    <div className={className} style={barStyle} title={title}>
      {children}
    </div>
  );
};
