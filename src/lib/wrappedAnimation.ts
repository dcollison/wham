export const STORY_VIDEO_DURATION_MS = 20000;
export const STORY_ANIMATION_SETTLE_MS = 4200;
export const STORY_VIDEO_FPS = 30;
export const SPARKLINE_DRAW_START_MS = 1780;
export const SPARKLINE_DRAW_DURATION_MS = 1020;
const SPARKLINE_PEAK_POP_DURATION_MS = 320;

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeOutQuart(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 4);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number, overshoot = 1.70158): number {
  const x = clamp01(t);
  if (x === 0) return 0;
  if (x === 1) return 1;
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
}

export function windowProgress(elapsedMs: number, startMs: number, durationMs: number): number {
  if (!Number.isFinite(elapsedMs)) return 1;
  if (durationMs <= 0) return elapsedMs >= startMs ? 1 : 0;
  return clamp01((elapsedMs - startMs) / durationMs);
}

export interface LayerMotion {
  alpha: number;
  slideY: number;
}

export interface TileMotion extends LayerMotion {
  countProgress: number;
}

export interface StoryAnimationState {
  /** Normalized timeline progress in [0, 1]. */
  progress: number;
  /** Subtle ambient glow intensity multiplier (~0.85..1.05 -> 1.0 at rest). */
  glowPulse: number;
  topBar: LayerMotion;
  heroTitle: LayerMotion;
  accentBarScaleX: number;
  heroSubtitle: LayerMotion;
  kpis: [TileMotion, TileMotion, TileMotion, TileMotion];
  highlightCard: LayerMotion;
  /** 0..1 sparkline trace progress across the Elo arc. */
  sparklineDraw: number;
  /** 0..1 area fill opacity under the sparkline. */
  sparklineFillAlpha: number;
  /** 0..1 axis label fade progress under the sparkline. */
  sparklineAxisAlpha: number;
  /** 0..1 vertical wipe for spotlight left accent pill. */
  spotlightBarScaleY: number;
  /** 0..1 numeric count-up for spotlight right metric. */
  spotlightMetricProgress: number;
  dnaTiles: [TileMotion, TileMotion, TileMotion, TileMotion];
  footerBanner: LayerMotion;
  brandFooter: LayerMotion;
}

function makeLayer(elapsedMs: number, startMs: number, durationMs: number, distancePx: number): LayerMotion {
  const raw = windowProgress(elapsedMs, startMs, durationMs);
  const eased = easeOutCubic(raw);
  return {
    alpha: eased,
    slideY: (1 - eased) * distancePx
  };
}

/**
 * Deterministic choreography for the 20s animated 1080×1920 Wham Wrapped story video:
 * 0.00–0.45s: Top brand bar fades in
 * 0.16–0.85s: Hero title, accent rule & subtitle slide in
 * 0.62–1.78s: 2×2 Hero KPIs stagger in & count up smoothly
 * 1.50–3.00s: Featured highlight enters, Elo sparkline traces left-to-right & pops Peak dot
 * 2.60–3.65s: 2×2 Climbing DNA tiles stagger in & count up
 * 3.45–4.10s: Bottom callout strip & brand signature settle in
 * 4.20–20.0s: Extended lingering hold on final card (exact match to static PNG)
 */
export function computeStoryAnimationState(elapsedMs: number): StoryAnimationState {
  const clampedMs = Number.isFinite(elapsedMs)
    ? Math.max(0, Math.min(STORY_VIDEO_DURATION_MS, elapsedMs))
    : STORY_VIDEO_DURATION_MS;
  const progress = clampedMs / STORY_VIDEO_DURATION_MS;

  // At or past settle time (4.2s..20s), return exact resting state (guarantees pixel parity with static PNG)
  if (clampedMs >= STORY_ANIMATION_SETTLE_MS) {
    const restLayer: LayerMotion = { alpha: 1, slideY: 0 };
    const restTile: TileMotion = { alpha: 1, slideY: 0, countProgress: 1 };
    return {
      progress,
      glowPulse: 1,
      topBar: restLayer,
      heroTitle: restLayer,
      accentBarScaleX: 1,
      heroSubtitle: restLayer,
      kpis: [restTile, restTile, restTile, restTile],
      highlightCard: restLayer,
      sparklineDraw: 1,
      sparklineFillAlpha: 1,
      sparklineAxisAlpha: 1,
      spotlightBarScaleY: 1,
      spotlightMetricProgress: 1,
      dnaTiles: [restTile, restTile, restTile, restTile],
      footerBanner: restLayer,
      brandFooter: restLayer
    };
  }

  // Keep frame 0 subtly anchored so camera-roll thumbnails are never blank black
  const topBarRaw = 0.25 + 0.75 * easeOutCubic(windowProgress(clampedMs, 0, 420));
  const topBar: LayerMotion = {
    alpha: topBarRaw,
    slideY: (1 - easeOutCubic(windowProgress(clampedMs, 0, 420))) * 14
  };

  const heroTitle = makeLayer(clampedMs, 160, 480, 26);
  const accentBarScaleX = easeOutQuart(windowProgress(clampedMs, 320, 420));
  const heroSubtitle = makeLayer(clampedMs, 340, 440, 18);

  const kpiStarts = [620, 740, 860, 980] as const;
  const kpis = kpiStarts.map((start) => {
    const layer = makeLayer(clampedMs, start, 380, 22);
    const countProgress = easeOutCubic(windowProgress(clampedMs, start + 90, 680));
    return { ...layer, countProgress };
  }) as [TileMotion, TileMotion, TileMotion, TileMotion];

  const highlightCard = makeLayer(clampedMs, 1500, 440, 24);
  const sparklineDraw = easeInOutCubic(
    windowProgress(clampedMs, SPARKLINE_DRAW_START_MS, SPARKLINE_DRAW_DURATION_MS)
  );
  const sparklineFillAlpha = easeOutCubic(windowProgress(clampedMs, 1980, 780));
  const sparklineAxisAlpha = easeOutCubic(windowProgress(clampedMs, 2200, 460));
  const spotlightBarScaleY = easeOutQuart(windowProgress(clampedMs, 1680, 460));
  const spotlightMetricProgress = easeOutCubic(windowProgress(clampedMs, 1740, 720));

  const dnaStarts = [2620, 2760, 2900, 3040] as const;
  const dnaTiles = dnaStarts.map((start) => {
    const layer = makeLayer(clampedMs, start, 360, 20);
    const countProgress = easeOutCubic(windowProgress(clampedMs, start + 80, 560));
    return { ...layer, countProgress };
  }) as [TileMotion, TileMotion, TileMotion, TileMotion];

  const footerBanner = makeLayer(clampedMs, 3460, 420, 20);
  const brandFooter = makeLayer(clampedMs, 3720, 360, 12);

  // Subtle breathing ambient glow during intro that settles cleanly to 1.0 by STORY_ANIMATION_SETTLE_MS
  const introProgress = clamp01(clampedMs / STORY_ANIMATION_SETTLE_MS);
  const glowWave = Math.sin(introProgress * Math.PI);
  const glowPulse =
    0.92 +
    0.14 * glowWave * (1 - windowProgress(clampedMs, 3400, 800)) +
    0.08 * windowProgress(clampedMs, 3400, 800);

  return {
    progress,
    glowPulse,
    topBar,
    heroTitle,
    accentBarScaleX,
    heroSubtitle,
    kpis,
    highlightCard,
    sparklineDraw,
    sparklineFillAlpha,
    sparklineAxisAlpha,
    spotlightBarScaleY,
    spotlightMetricProgress,
    dnaTiles,
    footerBanner,
    brandFooter
  };
}

/**
 * Matches pure countable stats like "83", "1,549", "~373.5m", "71%", "14 Sends", "2 Tries",
 * while intentionally ignoring bouldering grades ("V5", "6A+", "VB") and text ("Purple", "—").
 */
const COUNTABLE_STAT_RE = /^([~+]?)(\d{1,3}(?:,\d{3})*|\d+)(\.\d+)?(%|m|\s+(?:pts|sends?|tr(?:y|ies)|weeks?|crowns?))?$/i;

function formatCountableSuffix(suffix: string, numericValue: number): string {
  if (!suffix) return '';
  const match = /^(\s+)(send|sends|try|tries|week|weeks|crown|crowns)$/i.exec(suffix);
  if (!match) return suffix;
  const [, space, word] = match;
  const isSingular = numericValue === 1;
  const lower = word.toLowerCase();
  const isTitle = word[0] === word[0].toUpperCase();

  let base: string;
  if (lower === 'send' || lower === 'sends') {
    base = isSingular ? 'send' : 'sends';
  } else if (lower === 'try' || lower === 'tries') {
    base = isSingular ? 'try' : 'tries';
  } else if (lower === 'week' || lower === 'weeks') {
    base = isSingular ? 'week' : 'weeks';
  } else {
    base = isSingular ? 'crown' : 'crowns';
  }

  return `${space}${isTitle ? base[0].toUpperCase() + base.slice(1) : base}`;
}

/**
 * Interpolates a formatted numeric stat string from 0 to its final value while preserving
 * prefix (`~`, `+`), grouping commas, decimal precision, and unit suffix.
 * Non-numeric strings (e.g. `"V5"`, `"6A+"`, `"Purple"`, `"—"`) are returned unchanged.
 */
export function interpolateNumericDisplay(finalText: string, progress: number): string {
  const p = clamp01(progress);
  if (p >= 1 || !finalText) return finalText;

  const match = COUNTABLE_STAT_RE.exec(finalText.trim());
  if (!match) return finalText;

  const prefix = match[1] || '';
  const intRaw = match[2] || '0';
  const decRaw = match[3] || '';
  const suffix = match[4] || '';

  const numericStr = `${intRaw.replace(/,/g, '')}${decRaw}`;
  const target = Number(numericStr);
  if (!Number.isFinite(target)) return finalText;

  const current = target * p;
  const decimalPlaces = decRaw ? decRaw.length - 1 : 0;
  const useGrouping = intRaw.includes(',') || target >= 1000;

  let formatted: string;
  let displayedNumber: number;
  if (decimalPlaces > 0) {
    displayedNumber = Number(current.toFixed(decimalPlaces));
    formatted = current.toLocaleString('en-US', {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces,
      useGrouping
    });
  } else {
    displayedNumber = Math.round(current);
    formatted = displayedNumber.toLocaleString('en-US', {
      useGrouping
    });
  }

  return `${prefix}${formatted}${formatCountableSuffix(suffix, displayedNumber)}`;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface SampledPolylineResult {
  points: Point2D[];
  tip: Point2D | null;
  totalLength: number;
}

/**
 * Computes the arc-length-parameterized prefix of a polyline at normalized `progress` in [0, 1].
 */
export function samplePolyline(coords: Point2D[], progress: number): SampledPolylineResult {
  if (coords.length === 0) {
    return { points: [], tip: null, totalLength: 0 };
  }
  if (coords.length === 1) {
    return { points: [coords[0]], tip: coords[0], totalLength: 0 };
  }

  const segLengths: number[] = [];
  let totalLength = 0;
  for (let i = 1; i < coords.length; i++) {
    const dx = coords[i].x - coords[i - 1].x;
    const dy = coords[i].y - coords[i - 1].y;
    const len = Math.hypot(dx, dy);
    segLengths.push(len);
    totalLength += len;
  }

  const p = clamp01(progress);
  if (p >= 1 || totalLength <= 0) {
    return {
      points: coords.slice(),
      tip: coords[coords.length - 1],
      totalLength
    };
  }
  if (p <= 0) {
    return {
      points: [coords[0]],
      tip: coords[0],
      totalLength
    };
  }

  const targetDist = totalLength * p;
  const out: Point2D[] = [coords[0]];
  let acc = 0;

  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    const nextPt = coords[i + 1];
    if (acc + segLen >= targetDist) {
      const localT = segLen > 0 ? (targetDist - acc) / segLen : 0;
      const tip: Point2D = {
        x: coords[i].x + (nextPt.x - coords[i].x) * localT,
        y: coords[i].y + (nextPt.y - coords[i].y) * localT
      };
      out.push(tip);
      return { points: out, tip, totalLength };
    }
    acc += segLen;
    out.push(nextPt);
  }

  return {
    points: coords.slice(),
    tip: coords[coords.length - 1],
    totalLength
  };
}

/**
 * Returns the normalized arc-length fraction [0, 1] at which `vertexIndex` occurs along `coords`.
 */
export function getPolylineVertexFraction(coords: Point2D[], vertexIndex: number): number {
  if (coords.length <= 1 || vertexIndex <= 0) return 0;
  const clampedIdx = Math.min(vertexIndex, coords.length - 1);
  let total = 0;
  let distToIdx = 0;
  for (let i = 1; i < coords.length; i++) {
    const len = Math.hypot(coords[i].x - coords[i - 1].x, coords[i].y - coords[i - 1].y);
    total += len;
    if (i <= clampedIdx) distToIdx += len;
  }
  return total > 0 ? clamp01(distToIdx / total) : 1;
}

function inverseEaseInOutCubic(y: number): number {
  const clamped = clamp01(y);
  if (clamped <= 0.5) {
    return Math.cbrt(clamped / 4);
  }
  return 1 - Math.cbrt((1 - clamped) / 4);
}

/**
 * Computes time-based spring pop progress (`popT` in [0, 1]) and overshoot `scale`
 * for the sparkline Peak marker, synchronized to when the traced curve reaches `peakFraction`.
 * Works smoothly even when the peak lies at the very end (`peakFraction === 1`).
 */
export function computeSparklinePeakPop(
  elapsedMs: number,
  peakFraction: number
): { popT: number; scale: number } {
  if (!Number.isFinite(elapsedMs) || elapsedMs >= STORY_ANIMATION_SETTLE_MS) {
    return { popT: 1, scale: 1 };
  }
  const arrivalMs =
    SPARKLINE_DRAW_START_MS + inverseEaseInOutCubic(peakFraction) * SPARKLINE_DRAW_DURATION_MS;
  const popStartMs = Math.max(SPARKLINE_DRAW_START_MS, arrivalMs - 30);
  const popT = windowProgress(elapsedMs, popStartMs, SPARKLINE_PEAK_POP_DURATION_MS);
  const scale = popT >= 1 ? 1 : Math.max(0, easeOutBack(popT, 1.9));
  return { popT, scale };
}
