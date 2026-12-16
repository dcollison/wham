import type { Options as ConfettiOptions } from 'canvas-confetti';
import type { AttemptStatus } from '../../types';

type ConfettiFn = (options?: ConfettiOptions) => Promise<null> | null;

let confettiLoader: Promise<ConfettiFn | null> | null = null;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function loadConfetti(): Promise<ConfettiFn | null> {
  if (!confettiLoader) {
    confettiLoader = import('canvas-confetti')
      .then((mod) => mod.default as ConfettiFn)
      .catch(() => null);
  }
  return confettiLoader;
}

/**
 * Dynamically lazy-loads `canvas-confetti` on first celebration and fires safely.
 * Respects `prefers-reduced-motion: reduce` and never blocks UI interactions.
 */
export function fireConfetti(options: ConfettiOptions): void {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;
  void loadConfetti().then((confetti) => {
    if (!confetti) return;
    try {
      confetti(options);
    } catch {
      // Non-critical visual celebration failure
    }
  });
}

export function fireAttemptConfetti(status: AttemptStatus, accentColor: string): void {
  if (status === 'flashed') {
    fireConfetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.7 },
      colors: [accentColor, '#E2A336', '#D85454', '#32A378']
    });
  } else if (status === 'sent') {
    fireConfetti({
      particleCount: 50,
      spread: 50,
      origin: { y: 0.7 },
      colors: [accentColor, '#32A378', '#4682D7']
    });
  }
}

export function fireBulkAddConfetti(): void {
  fireConfetti({
    particleCount: 70,
    spread: 60,
    origin: { y: 0.6 },
    colors: ['#E2A336', '#32A378', '#4682D7', '#D45C8E']
  });
}

export function fireFeatureShippedConfetti(): void {
  fireConfetti({
    particleCount: 60,
    spread: 70,
    origin: { y: 0.6 }
  });
}

export function fireWrappedHeroConfetti(accentColor: string): void {
  fireConfetti({
    particleCount: 38,
    spread: 60,
    startVelocity: 26,
    scalar: 0.84,
    ticks: 135,
    origin: { y: 0.28 },
    colors: [accentColor, '#FBBF24', '#34D399', '#F8FAFC']
  });
}
