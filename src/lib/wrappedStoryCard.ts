import { HOLD_COLORS, normalizeHoldColor } from '../types';
import { WrappedData } from './wrappedEngine';
import {
  STORY_VIDEO_DURATION_MS,
  StoryAnimationState,
  clamp01,
  computeSparklinePeakPop,
  computeStoryAnimationState,
  getPolylineVertexFraction,
  interpolateNumericDisplay,
  samplePolyline
} from './wrappedAnimation';

export const STORY_CARD_WIDTH = 1080;
export const STORY_CARD_HEIGHT = 1920;
/** Top & bottom unobstructed Instagram Stories safe-zone boundaries (px on 1080×1920 canvas). */
export const STORY_SAFE_TOP_Y = 216;
export const STORY_SAFE_BOTTOM_Y = 1690;

const DEFAULT_ACCENT = '#F59E0B';
const FONT_DISPLAY = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const FONT_MONO = '"Space Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

export interface StoryKpiTile {
  label: string;
  value: string;
  sublabel: string;
  valueColor: string;
  isAccent?: boolean;
}

export interface StoryDnaTile {
  label: string;
  value: string;
  sublabel: string;
  holdColor?: string;
  holdHex?: string;
}

export type StoryHighlightBlock =
  | {
      kind: 'elo_arc';
      kicker: string;
      badge: string | null;
      headline: string;
      subline: string;
      startLabel: string;
      peakLabel: string;
      endLabel: string;
      points: Array<{ elo: number; isPeak: boolean }>;
    }
  | {
      kind: 'spotlight';
      kicker: string;
      headline: string;
      subline: string;
      secondaryLine: string | null;
      metricValue: string;
      metricLabel: string;
    };

export interface StoryFooterBanner {
  leftLabel: string;
  leftValue: string;
  leftSub: string;
  rightLabel: string;
  rightValue: string;
  rightSub: string;
}

export interface WrappedStoryCardModel {
  mode: 'individual' | 'crew';
  accentColor: string;
  filename: string;
  shareTitle: string;
  shareText: string;
  kicker: string;
  dateSpanLabel: string | null;
  title: string;
  subtitle: string;
  kpis: [StoryKpiTile, StoryKpiTile, StoryKpiTile, StoryKpiTile];
  highlight: StoryHighlightBlock;
  dnaTiles: [StoryDnaTile, StoryDnaTile, StoryDnaTile, StoryDnaTile];
  footerBanner: StoryFooterBanner;
}

/**
 * Validates and normalizes a CSS hex color to `#RRGGBB`, falling back to Wham Amber.
 */
export function sanitizeAccentHex(color?: string | null): string {
  if (!color || typeof color !== 'string') return DEFAULT_ACCENT;
  const trimmed = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return DEFAULT_ACCENT;
}

/**
 * Converts a `#RRGGBB` hex string to an `rgba(...)` string with clamped alpha.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const safe = sanitizeAccentHex(hex);
  const clamped = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
  const r = parseInt(safe.slice(1, 3), 16);
  const g = parseInt(safe.slice(3, 5), 16);
  const b = parseInt(safe.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamped})`;
}

/**
 * Picks `#080A0F` (dark carbon) or `#FFFFFF` (white) based on WCAG relative luminance
 * so filled accent buttons and Canvas brand glyphs always remain legible.
 */
export function getContrastingInkColor(hex?: string | null): '#080A0F' | '#FFFFFF' {
  const safe = sanitizeAccentHex(hex);
  const toLinear = (channel: number) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(safe.slice(1, 3), 16));
  const g = toLinear(parseInt(safe.slice(3, 5), 16));
  const b = toLinear(parseInt(safe.slice(5, 7), 16));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  // Contrast ratio against dark carbon (#080A0F, L ≈ 0.0029) vs white (#FFFFFF, L = 1)
  const darkLum = 0.0029;
  const contrastDark = (lum + 0.05) / (darkLum + 0.05);
  const contrastWhite = (1.0 + 0.05) / (lum + 0.05);
  return contrastDark >= contrastWhite ? '#080A0F' : '#FFFFFF';
}

/**
 * Builds a filesystem-safe PNG filename for the exported story card.
 */
export function buildStoryFilename(mode: 'individual' | 'crew', displayName?: string | null): string {
  if (mode === 'crew') return 'wham-wrapped-crew.png';
  const raw = (displayName || '').toLowerCase().trim();
  const slug = raw
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return slug ? `wham-wrapped-${slug}.png` : 'wham-wrapped.png';
}

/**
 * Builds a filesystem-safe MP4 filename for the animated story video.
 */
export function buildStoryVideoFilename(
  mode: 'individual' | 'crew',
  displayName?: string | null
): string {
  return buildStoryFilename(mode, displayName).replace(/\.png$/i, '.mp4');
}

function formatShortDateKey(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return dateKey;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function formatVerticalLandmarkLine(data: WrappedData): string {
  const { totalMeters, landmarks } = data.verticalHeight;
  if (totalMeters <= 0) return 'Start climbing to scale landmarks';

  // Pick the tallest landmark already cleared (>= 1x), otherwise the Shard or Big Ben percentage.
  const cleared = [...landmarks].reverse().find((lm) => lm.multiple >= 1);
  if (cleared) {
    return `${cleared.displayLabel} ${cleared.name}`;
  }
  const bigBen = landmarks.find((lm) => lm.id === 'big_ben');
  if (bigBen && bigBen.pct > 0) {
    return `${bigBen.displayLabel} of ${bigBen.name}`;
  }
  return `${data.verticalHeight.totalSends.toLocaleString()} boulders topped`;
}

function formatMetersDisplay(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0m';
  return Number.isInteger(meters)
    ? `~${meters.toLocaleString('en-US')}m`
    : `~${meters.toLocaleString('en-US', { maximumFractionDigits: 1 })}m`;
}

/**
 * Maps a `WrappedData` payload into the concise, high-impact 9:16 Instagram Story summary model.
 * Pure & deterministic so it can be unit tested directly without a DOM or Canvas.
 */
export function buildStoryCardModel(
  data: WrappedData,
  accentColor?: string
): WrappedStoryCardModel {
  const isCrew = data.mode === 'crew';
  const safeAccent = sanitizeAccentHex(
    isCrew ? DEFAULT_ACCENT : accentColor || data.climber?.accent_color
  );
  const subjectName = isCrew ? 'The Crew' : data.climber?.display_name?.trim() || 'Climber';
  const {
    yearInNumbers,
    peakForm,
    gradeProgression,
    biggestSession,
    monthlyComp,
    holdColorDna,
    sessionRhythm,
    flashVsGrinder,
    verticalHeight,
    climbingTwin
  } = data;

  const flashRatePct =
    yearInNumbers.totalSends > 0
      ? Math.round((yearInNumbers.totalFlashes / yearInNumbers.totalSends) * 100)
      : 0;

  const title = isCrew ? 'Crew Wrapped' : `${subjectName}'s Wrapped`;
  const subtitle = isCrew
    ? `${yearInNumbers.activeClimbersCount} ${yearInNumbers.activeClimbersCount === 1 ? 'climber' : 'climbers'} · ${yearInNumbers.uniqueBouldersSent.toLocaleString()} unique boulders`
    : `${yearInNumbers.sessionDaysCount.toLocaleString()} session ${yearInNumbers.sessionDaysCount === 1 ? 'day' : 'days'} · ${flashVsGrinder.archetype}`;

  // -------------------------------------------------------------------------
  // 4 Hero KPIs (2x2 Grid)
  // -------------------------------------------------------------------------
  const kpiSends: StoryKpiTile = {
    label: 'TOTAL SENDS',
    value: yearInNumbers.totalSends.toLocaleString('en-US'),
    sublabel: isCrew
      ? `${yearInNumbers.uniqueBouldersSent.toLocaleString('en-US')} unique problems`
      : `${yearInNumbers.totalTries.toLocaleString('en-US')} tries pulled`,
    valueColor: '#34D399'
  };

  const kpiFlashes: StoryKpiTile = {
    label: 'FLASHES',
    value: yearInNumbers.totalFlashes.toLocaleString('en-US'),
    sublabel:
      yearInNumbers.totalSends > 0 ? `${flashRatePct}% flash rate` : 'First-go tops',
    valueColor: '#FBBF24'
  };

  const kpiHardest: StoryKpiTile = {
    label: 'HARDEST SEND',
    value: gradeProgression.hardestSend ? gradeProgression.hardestSend.grade : '—',
    sublabel: gradeProgression.hardestFlash
      ? `Hardest flash: ${gradeProgression.hardestFlash.grade}`
      : gradeProgression.hardestSend
      ? `${gradeProgression.hardestSend.count} ${gradeProgression.hardestSend.count === 1 ? 'top' : 'tops'} at max`
      : 'No sends logged yet',
    valueColor: '#FFFFFF'
  };

  let kpiFourth: StoryKpiTile;
  const indArc = !isCrew ? peakForm.individualArc : null;
  const crewLeader = isCrew ? peakForm.crewLeader : null;
  if (indArc && indArc.peakElo !== null) {
    const parts: string[] = [];
    if (indArc.peakGradeEquivalent) parts.push(indArc.peakGradeEquivalent);
    if (indArc.eloGainFromStartToPeak > 0) parts.push(`+${indArc.eloGainFromStartToPeak.toLocaleString()} gain`);
    else if (indArc.peakTopPercentile !== null) parts.push(`Top ${indArc.peakTopPercentile}%`);
    kpiFourth = {
      label: 'PEAK 60D ELO',
      value: indArc.peakElo.toLocaleString('en-US'),
      sublabel: parts.join(' · ') || indArc.peakTitle || 'Peak form',
      valueColor: safeAccent,
      isAccent: true
    };
  } else if (crewLeader && crewLeader.arc.peakElo !== null) {
    kpiFourth = {
      label: 'HIGHEST PEAK ELO',
      value: crewLeader.arc.peakElo.toLocaleString('en-US'),
      sublabel: `${crewLeader.climber.display_name}${crewLeader.arc.peakGradeEquivalent ? ` · ${crewLeader.arc.peakGradeEquivalent}` : ''}`,
      valueColor: safeAccent,
      isAccent: true
    };
  } else {
    kpiFourth = {
      label: 'SESSION DAYS',
      value: yearInNumbers.sessionDaysCount.toLocaleString('en-US'),
      sublabel:
        yearInNumbers.longestWeeklyStreak > 0
          ? `${yearInNumbers.longestWeeklyStreak} wk best streak`
          : 'Days on the mats',
      valueColor: '#38BDF8'
    };
  }

  // -------------------------------------------------------------------------
  // Featured Center Highlight Block
  // -------------------------------------------------------------------------
  let highlight: StoryHighlightBlock;
  if (indArc && indArc.points.length >= 2 && indArc.peakElo !== null) {
    highlight = {
      kind: 'elo_arc',
      kicker: '60-DAY ELO PROGRESSION',
      badge:
        indArc.peakTopPercentile !== null
          ? `TOP ${indArc.peakTopPercentile}%`
          : indArc.peakGradeEquivalent || null,
      headline: indArc.peakTitle || 'Peak Climbing Form',
      subline:
        indArc.eloGainFromStartToPeak > 0
          ? `Climbed +${indArc.eloGainFromStartToPeak.toLocaleString()} Elo to peak`
          : `Current Elo ${indArc.currentElo.toLocaleString()}`,
      startLabel: formatShortDateKey(indArc.points[0].dateKey),
      peakLabel: `PEAK ${indArc.peakElo.toLocaleString()}`,
      endLabel: formatShortDateKey(indArc.points[indArc.points.length - 1].dateKey),
      points: indArc.points.map((p) => ({ elo: p.elo, isPeak: p.isPeak }))
    };
  } else if (isCrew && climbingTwin.inseparableDuo) {
    const duo = climbingTwin.inseparableDuo;
    highlight = {
      kind: 'spotlight',
      kicker: 'INSEPARABLE CLIMBING DUO',
      headline: `${duo.climberA.display_name} & ${duo.climberB.display_name}`,
      subline: `${duo.sharedBouldersSent.toLocaleString()} identical boulders sent together`,
      secondaryLine:
        duo.sharedSessionDays > 0
          ? `${duo.sharedSessionDays} shared session ${duo.sharedSessionDays === 1 ? 'day' : 'days'}${
              climbingTwin.fullCrewSessionDays > 0
                ? ` · ${climbingTwin.fullCrewSessionDays} full-crew ${climbingTwin.fullCrewSessionDays === 1 ? 'session' : 'sessions'}`
                : ''
            }`
          : null,
      metricValue: `${duo.sharedBouldersSent}`,
      metricLabel: 'SHARED SENDS'
    };
  } else if (biggestSession) {
    highlight = {
      kind: 'spotlight',
      kicker: isCrew ? 'BIGGEST CREW SESSION' : 'BIGGEST SINGLE SESSION',
      headline: biggestSession.gymName,
      subline: `${formatShortDateKey(biggestSession.dateKey)} · ${biggestSession.flashesCount} ${biggestSession.flashesCount === 1 ? 'flash' : 'flashes'}${
        biggestSession.hardestGrade ? ` · Top ${biggestSession.hardestGrade}` : ''
      }`,
      secondaryLine:
        biggestSession.compPoints > 0
          ? `${biggestSession.compPoints.toLocaleString()} monthly comp pts in one day`
          : null,
      metricValue: `${biggestSession.sendsCount}`,
      metricLabel: biggestSession.sendsCount === 1 ? 'SEND' : 'SENDS'
    };
  } else {
    highlight = {
      kind: 'spotlight',
      kicker: 'SEASON MOMENTUM',
      headline: `${yearInNumbers.longestWeeklyStreak} ${yearInNumbers.longestWeeklyStreak === 1 ? 'Week' : 'Weeks'}`,
      subline: 'Longest consecutive climbing streak',
      secondaryLine:
        monthlyComp.totalCompPoints > 0
          ? `${monthlyComp.totalCompPoints.toLocaleString()} total comp points earned`
          : null,
      metricValue: `${yearInNumbers.sessionDaysCount}`,
      metricLabel: yearInNumbers.sessionDaysCount === 1 ? 'SESSION' : 'SESSIONS'
    };
  }

  // -------------------------------------------------------------------------
  // 4 DNA Tiles (2x2 Grid)
  // -------------------------------------------------------------------------
  const sigColor = holdColorDna.signature;
  const normalizedSigColor = sigColor ? normalizeHoldColor(sigColor.color) : undefined;
  const dnaSignature: StoryDnaTile = sigColor
    ? {
        label: 'SIGNATURE HOLD',
        value: normalizedSigColor || sigColor.color,
        sublabel: `${sigColor.sendSharePct}% of sends · ${sigColor.sends} topped`,
        holdColor: normalizedSigColor || sigColor.color,
        holdHex: HOLD_COLORS[normalizedSigColor || sigColor.color]?.hex || sigColor.hex
      }
    : {
        label: 'SIGNATURE HOLD',
        value: '—',
        sublabel: 'Send boulders to unlock'
      };

  const dnaVertical: StoryDnaTile = {
    label: 'VERTICAL CLIMBED',
    value: formatMetersDisplay(verticalHeight.totalMeters),
    sublabel: formatVerticalLandmarkLine(data)
  };

  const dnaSendRate: StoryDnaTile =
    yearInNumbers.totalAttemptsLogged > 0
      ? {
          label: 'SEND RATE',
          value: `${flashVsGrinder.sendConversionPct}%`,
          sublabel: `${yearInNumbers.totalSends.toLocaleString()} of ${yearInNumbers.totalAttemptsLogged.toLocaleString()} ${yearInNumbers.totalAttemptsLogged === 1 ? 'climb' : 'climbs'} sent`
        }
      : {
          label: 'SEND RATE',
          value: '—',
          sublabel: 'No climbs logged yet'
        };

  const dnaBiggestSession: StoryDnaTile = biggestSession
    ? biggestSession.sendsCount > 0
      ? {
          label: 'BIGGEST SESSION',
          value: `${biggestSession.sendsCount.toLocaleString('en-US')} ${biggestSession.sendsCount === 1 ? 'Send' : 'Sends'}`,
          sublabel:
            biggestSession.flashesCount > 0
              ? `${formatShortDateKey(biggestSession.dateKey)} · ${biggestSession.flashesCount} ${biggestSession.flashesCount === 1 ? 'flash' : 'flashes'}`
              : `${formatShortDateKey(biggestSession.dateKey)} · ${biggestSession.gymName}`
        }
      : {
          label: 'BIGGEST SESSION',
          value: `${biggestSession.triesCount.toLocaleString('en-US')} ${biggestSession.triesCount === 1 ? 'Try' : 'Tries'}`,
          sublabel: `${formatShortDateKey(biggestSession.dateKey)} · ${biggestSession.gymName}`
        }
    : {
        label: 'BIGGEST SESSION',
        value: '—',
        sublabel: 'No sessions logged yet'
      };

  // -------------------------------------------------------------------------
  // Bottom Summary Banner (Left + Right Callout)
  // -------------------------------------------------------------------------
  let footerBanner: StoryFooterBanner;
  if (!isCrew) {
    const hasCrowns = monthlyComp.crowns > 0;
    footerBanner = {
      leftLabel: 'CLIMBING STYLE',
      leftValue: flashVsGrinder.archetype,
      leftSub:
        flashVsGrinder.totalSends > 0
          ? `${flashVsGrinder.avgAttemptsPerSend.toFixed(1)} avg tries / send`
          : sessionRhythm.rhythmHeadline || 'Building momentum',
      rightLabel: hasCrowns ? 'MONTHLY COMP' : 'BEST STREAK',
      rightValue: hasCrowns
        ? `${monthlyComp.crowns} ${monthlyComp.crowns === 1 ? 'Crown' : 'Crowns'}`
        : `${yearInNumbers.longestWeeklyStreak} ${yearInNumbers.longestWeeklyStreak === 1 ? 'Week' : 'Weeks'}`,
      rightSub: hasCrowns
        ? `${monthlyComp.totalCompPoints.toLocaleString()} total comp pts`
        : sessionRhythm.favouriteDay
        ? `${sessionRhythm.favouriteDay.name} regular`
        : `${yearInNumbers.sessionDaysCount} session days`
    };
  } else {
    const topCrownWinner = monthlyComp.crownTally.find((t) => t.crowns > 0);
    footerBanner = {
      leftLabel: 'MONTHLY COMP',
      leftValue: `${monthlyComp.totalCompPoints.toLocaleString()} pts`,
      leftSub: topCrownWinner
        ? `${topCrownWinner.climber.display_name} leads (${topCrownWinner.crowns} ${topCrownWinner.crowns === 1 ? 'crown' : 'crowns'})`
        : `${monthlyComp.monthsActive} active ${monthlyComp.monthsActive === 1 ? 'month' : 'months'}`,
      rightLabel: 'CREW STREAK',
      rightValue: `${yearInNumbers.longestWeeklyStreak} ${yearInNumbers.longestWeeklyStreak === 1 ? 'Week' : 'Weeks'}`,
      rightSub: sessionRhythm.rhythmHeadline || `${yearInNumbers.sessionDaysCount} crew session days`
    };
  }

  const shareTitle = isCrew ? 'Wham Crew Wrapped' : `${subjectName}'s Wham Wrapped`;
  const shareText = isCrew
    ? `Wham Crew Wrapped: ${yearInNumbers.totalSends.toLocaleString()} sends, ${yearInNumbers.totalFlashes.toLocaleString()} flashes, and ${formatMetersDisplay(verticalHeight.totalMeters)} climbed.`
    : `${subjectName}'s Wham Wrapped: ${yearInNumbers.totalSends.toLocaleString()} sends, ${yearInNumbers.totalFlashes.toLocaleString()} flashes${
        gradeProgression.hardestSend ? `, hardest ${gradeProgression.hardestSend.grade}` : ''
      }.`;

  return {
    mode: data.mode,
    accentColor: safeAccent,
    filename: buildStoryFilename(data.mode, data.climber?.display_name),
    shareTitle,
    shareText,
    kicker: isCrew ? 'WHAM CREW WRAPPED' : 'WHAM WRAPPED',
    dateSpanLabel: yearInNumbers.activeSpanLabel,
    title,
    subtitle,
    kpis: [kpiSends, kpiFlashes, kpiHardest, kpiFourth],
    highlight,
    dnaTiles: [dnaSignature, dnaVertical, dnaSendRate, dnaBiggestSession],
    footerBanner
  };
}

// ===========================================================================
// Canvas 2D 1080x1920 Instagram Story Renderer
// ===========================================================================

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function fillAndStrokeRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fillStyle: string | CanvasGradient | null,
  strokeStyle: string | null = null,
  lineWidth = 1.5
): void {
  drawRoundedRectPath(ctx, x, y, w, h, r);
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle && lineWidth > 0) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  weight: number,
  family: string
): number {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return size;
    }
    size -= 2;
  }
  return minSize;
}

function truncateCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = '…';
  let end = text.length;
  while (end > 0) {
    const candidate = text.slice(0, end).trimEnd() + ellipsis;
    if (ctx.measureText(candidate).width <= maxWidth) {
      return candidate;
    }
    end -= 1;
  }
  return ellipsis;
}

function measureTrackedTextWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacing: number
): number {
  if (!text) return 0;
  if (!letterSpacing) return ctx.measureText(text).width;
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    total += ctx.measureText(text[i]).width;
    if (i < text.length - 1) total += letterSpacing;
  }
  return total;
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacing: number,
  maxWidth?: number
): void {
  if (!text) return;
  let output = text;
  if (typeof maxWidth === 'number' && maxWidth > 0) {
    if (measureTrackedTextWidth(ctx, output, letterSpacing) > maxWidth) {
      const ellipsis = '…';
      let end = output.length;
      while (end > 0) {
        const candidate = output.slice(0, end).trimEnd() + ellipsis;
        if (measureTrackedTextWidth(ctx, candidate, letterSpacing) <= maxWidth) {
          output = candidate;
          break;
        }
        end -= 1;
      }
      if (end === 0) output = ellipsis;
    }
  }
  if (!letterSpacing) {
    ctx.fillText(output, x, y);
    return;
  }
  let cursor = x;
  for (let i = 0; i < output.length; i++) {
    const ch = output[i];
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + letterSpacing;
  }
}

function drawWhamSquircleBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  badgeColor: string,
  logoColor = '#080A0F'
): void {
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 64;
  ctx.scale(scale, scale);

  // Outer squircle matching WhamLogo.tsx (viewBox 0 0 64 64, rx 18)
  fillAndStrokeRoundedRect(ctx, 0, 0, 64, 64, 18, badgeColor, null, 0);

  // Geometric "W" glyph path from WhamLogo.tsx
  ctx.beginPath();
  ctx.moveTo(9, 15);
  ctx.lineTo(19, 15);
  ctx.lineTo(28, 37);
  ctx.lineTo(32, 27);
  ctx.lineTo(36, 37);
  ctx.lineTo(45, 15);
  ctx.lineTo(55, 15);
  ctx.lineTo(43, 51);
  ctx.lineTo(35, 51);
  ctx.lineTo(32, 43);
  ctx.lineTo(29, 51);
  ctx.lineTo(21, 51);
  ctx.closePath();
  ctx.fillStyle = logoColor;
  ctx.fill();

  ctx.restore();
}

function drawHoldSwatchOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  holdColor: string,
  holdHex?: string
): void {
  const normalized = normalizeHoldColor(holdColor);
  const lower = normalized.toLowerCase();

  ctx.save();
  if (lower === 'bee') {
    // Authentic dual-tone half-yellow, half-black Bee swatch (no stripes)
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI / 2, (Math.PI * 3) / 2, false);
    ctx.closePath();
    ctx.fillStyle = '#DDA82B';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, -Math.PI / 2, Math.PI / 2, false);
    ctx.closePath();
    ctx.fillStyle = '#18181B';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    const fill = holdHex || HOLD_COLORS[normalized]?.hex || '#64748B';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle =
      lower === 'black'
        ? 'rgba(161, 161, 170, 0.7)'
        : lower === 'white'
        ? 'rgba(148, 163, 184, 0.8)'
        : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function withAnimatedLayer(
  ctx: CanvasRenderingContext2D,
  alpha: number,
  slideY: number,
  draw: () => void
): void {
  const safeAlpha = clamp01(alpha);
  if (safeAlpha <= 0.005) return;
  const safeSlideY = Number.isFinite(slideY) ? slideY : 0;
  if (safeAlpha >= 0.999 && Math.abs(safeSlideY) < 0.05) {
    draw();
    return;
  }
  ctx.save();
  const prevAlpha = typeof ctx.globalAlpha === 'number' && Number.isFinite(ctx.globalAlpha)
    ? ctx.globalAlpha
    : 1;
  ctx.globalAlpha = prevAlpha * safeAlpha;
  if (Math.abs(safeSlideY) >= 0.05) {
    ctx.translate(0, safeSlideY);
  }
  draw();
  ctx.restore();
}

function drawBackgroundAtmosphere(
  ctx: CanvasRenderingContext2D,
  accentColor: string,
  glowPulse = 1
): void {
  const pulse = Number.isFinite(glowPulse) ? Math.max(0.5, Math.min(1.25, glowPulse)) : 1;

  // Base deep carbon background
  ctx.fillStyle = '#080A0F';
  ctx.fillRect(0, 0, STORY_CARD_WIDTH, STORY_CARD_HEIGHT);

  // Subtle vertical depth wash
  const baseWash = ctx.createLinearGradient(0, 0, 0, STORY_CARD_HEIGHT);
  baseWash.addColorStop(0, '#0C1019');
  baseWash.addColorStop(0.45, '#080A0F');
  baseWash.addColorStop(1, '#0B0E16');
  ctx.fillStyle = baseWash;
  ctx.fillRect(0, 0, STORY_CARD_WIDTH, STORY_CARD_HEIGHT);

  // Architectural corner glow (top-right in active accent color)
  const topGlow = ctx.createRadialGradient(920, 210, 20, 920, 210, Math.round(660 * pulse));
  topGlow.addColorStop(0, hexToRgba(accentColor, 0.28 * pulse));
  topGlow.addColorStop(0.5, hexToRgba(accentColor, 0.08 * pulse));
  topGlow.addColorStop(1, hexToRgba(accentColor, 0));
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, STORY_CARD_WIDTH, 1000);

  // Secondary subtle bottom-left glow
  const bottomGlow = ctx.createRadialGradient(140, 1680, 20, 140, 1680, Math.round(620 * pulse));
  bottomGlow.addColorStop(0, hexToRgba(accentColor, 0.16 * pulse));
  bottomGlow.addColorStop(0.55, 'rgba(56, 189, 248, 0.05)');
  bottomGlow.addColorStop(1, 'rgba(8, 10, 15, 0)');
  ctx.fillStyle = bottomGlow;
  ctx.fillRect(0, 950, STORY_CARD_WIDTH, 970);

  // Subtle technical guidebook dot matrix in upper header zone
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let gx = 72; gx <= STORY_CARD_WIDTH - 72; gx += 36) {
    for (let gy = 84; gy <= 420; gy += 36) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Crisp outer editorial frame
  fillAndStrokeRoundedRect(
    ctx,
    36,
    36,
    STORY_CARD_WIDTH - 72,
    STORY_CARD_HEIGHT - 72,
    44,
    null,
    'rgba(255, 255, 255, 0.08)',
    2
  );
}

function drawHighlightBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  highlight: StoryHighlightBlock,
  accentColor: string,
  anim: StoryAnimationState,
  elapsedMs: number
): void {
  const cardGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  cardGrad.addColorStop(0, '#131826');
  cardGrad.addColorStop(1, '#0F131E');

  fillAndStrokeRoundedRect(
    ctx,
    x,
    y,
    w,
    h,
    30,
    cardGrad,
    hexToRgba(accentColor, 0.28),
    2
  );

  const padX = 36;
  const padY = 26;

  if (highlight.kind === 'elo_arc') {
    // Header row: Kicker on left, Badge pill on right
    ctx.save();
    let badgeReservedW = 0;
    if (highlight.badge) {
      ctx.font = `700 19px ${FONT_MONO}`;
      const badgeW = Math.min(250, ctx.measureText(highlight.badge).width + 32);
      const badgeH = 36;
      const bx = x + w - padX - badgeW;
      const by = y + padY - 6;
      badgeReservedW = badgeW + 20;
      fillAndStrokeRoundedRect(
        ctx,
        bx,
        by,
        badgeW,
        badgeH,
        18,
        hexToRgba(accentColor, 0.16),
        hexToRgba(accentColor, 0.45),
        1.5
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = accentColor;
      ctx.fillText(truncateCanvasText(ctx, highlight.badge, badgeW - 18), bx + badgeW / 2, by + badgeH / 2 + 1);
    }

    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.font = `700 19px ${FONT_MONO}`;
    ctx.fillStyle = accentColor;
    drawTrackedText(ctx, highlight.kicker, x + padX, y + padY + 18, 1.8, w - padX * 2 - badgeReservedW);

    // Headline + subline
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `800 30px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(
      truncateCanvasText(ctx, highlight.headline, w - padX * 2),
      x + padX,
      y + padY + 58
    );

    ctx.font = `600 21px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(
      truncateCanvasText(ctx, highlight.subline, w - padX * 2),
      x + padX,
      y + padY + 88
    );

    // Sparkline well
    const chartX = x + padX;
    const chartY = y + 128;
    const chartW = w - padX * 2;
    const chartH = 104;

    fillAndStrokeRoundedRect(
      ctx,
      chartX,
      chartY,
      chartW,
      chartH,
      20,
      'rgba(8, 10, 15, 0.72)',
      'rgba(255, 255, 255, 0.06)',
      1.5
    );

    const pts = highlight.points;
    const innerPadX = 28;
    const innerPadY = 20;

    // Guide dashed lines
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(chartX + innerPadX, chartY + innerPadY);
    ctx.lineTo(chartX + chartW - innerPadX, chartY + innerPadY);
    ctx.moveTo(chartX + innerPadX, chartY + chartH - innerPadY);
    ctx.lineTo(chartX + chartW - innerPadX, chartY + chartH - innerPadY);
    ctx.stroke();
    ctx.restore();

    if (pts.length > 0) {
      const vals = pts.map((p) => p.elo);
      const minVal = Math.min(...vals);
      const maxVal = Math.max(...vals);
      const range = Math.max(maxVal - minVal, 40);
      const yMin = minVal - range * 0.14;
      const yMax = maxVal + range * 0.14;
      const ySpan = Math.max(yMax - yMin, 1);

      const coords = pts.map((p, idx) => {
        const px =
          pts.length === 1
            ? chartX + chartW / 2
            : chartX + innerPadX + (idx / (pts.length - 1)) * (chartW - innerPadX * 2);
        const py =
          chartY +
          chartH -
          innerPadY -
          ((p.elo - yMin) / ySpan) * (chartH - innerPadY * 2);
        return { x: px, y: py, isPeak: p.isPeak };
      });

      const drawProgress = clamp01(anim.sparklineDraw);
      const sampled = samplePolyline(coords, drawProgress);
      const visiblePoints = sampled.points;

      // Area gradient fill under the traced curve
      if (visiblePoints.length > 1 && anim.sparklineFillAlpha > 0.01) {
        const areaGrad = ctx.createLinearGradient(0, chartY + 8, 0, chartY + chartH);
        areaGrad.addColorStop(0, hexToRgba(accentColor, 0.34 * anim.sparklineFillAlpha));
        areaGrad.addColorStop(1, hexToRgba(accentColor, 0.0));

        ctx.beginPath();
        ctx.moveTo(visiblePoints[0].x, visiblePoints[0].y);
        for (let i = 1; i < visiblePoints.length; i++) {
          ctx.lineTo(visiblePoints[i].x, visiblePoints[i].y);
        }
        ctx.lineTo(visiblePoints[visiblePoints.length - 1].x, chartY + chartH - 6);
        ctx.lineTo(visiblePoints[0].x, chartY + chartH - 6);
        ctx.closePath();
        ctx.fillStyle = areaGrad;
        ctx.fill();
      }

      // Main traced sparkline stroke
      if (visiblePoints.length > 1) {
        ctx.beginPath();
        ctx.moveTo(visiblePoints[0].x, visiblePoints[0].y);
        for (let i = 1; i < visiblePoints.length; i++) {
          ctx.lineTo(visiblePoints[i].x, visiblePoints[i].y);
        }
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      // Start marker
      ctx.beginPath();
      ctx.arc(coords[0].x, coords[0].y, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#080A0F';
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Active glowing pen tip while tracing
      if (drawProgress > 0.01 && drawProgress < 0.995 && sampled.tip) {
        ctx.beginPath();
        ctx.arc(sampled.tip.x, sampled.tip.y, 11, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(accentColor, 0.32);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(sampled.tip.x, sampled.tip.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      }

      // Peak marker pops in with spring overshoot once the trace reaches it
      const peakIndex = coords.findIndex((c) => c.isPeak);
      const resolvedPeakIdx = peakIndex >= 0 ? peakIndex : coords.length - 1;
      const peakCoord = coords[resolvedPeakIdx];
      const peakFraction = getPolylineVertexFraction(coords, resolvedPeakIdx);
      const { popT: peakPopT, scale: peakScale } = computeSparklinePeakPop(elapsedMs, peakFraction);

      if (peakCoord && peakScale > 0.02) {
        ctx.beginPath();
        ctx.arc(peakCoord.x, peakCoord.y, Math.max(0, 14 * peakScale), 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(accentColor, 0.24 * Math.min(1, peakPopT * 1.4));
        ctx.fill();

        ctx.beginPath();
        ctx.arc(peakCoord.x, peakCoord.y, Math.max(0, 7.5 * peakScale), 0, Math.PI * 2);
        ctx.fillStyle = accentColor;
        ctx.fill();
        ctx.strokeStyle = '#080A0F';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }

    // Axis labels under sparkline
    withAnimatedLayer(ctx, anim.sparklineAxisAlpha, (1 - anim.sparklineAxisAlpha) * 8, () => {
      const axisY = y + h - 22;
      ctx.font = `700 19px ${FONT_MONO}`;
      ctx.textBaseline = 'alphabetic';

      ctx.textAlign = 'left';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(highlight.startLabel, chartX + 4, axisY);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#FCD34D';
      ctx.fillText(highlight.peakLabel, x + w / 2, axisY);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(highlight.endLabel, chartX + chartW - 4, axisY);
    });
    ctx.restore();
    return;
  }

  // Spotlight variant (Crew duo / Biggest session / Momentum fallback)
  ctx.save();
  // Accent left vertical pill indicator (grows downward cleanly)
  const fullPillH = h - 64;
  const pillH = Math.max(8, fullPillH * clamp01(anim.spotlightBarScaleY));
  fillAndStrokeRoundedRect(ctx, x + 22, y + 32, 8, pillH, 4, accentColor, null, 0);

  const metricBoxW = 216;
  const metricBoxH = 156;
  const metricBoxX = x + w - padX - metricBoxW;
  const metricBoxY = y + (h - metricBoxH) / 2;
  const textAreaW = metricBoxX - (x + 54) - 24;

  // Right metric well
  fillAndStrokeRoundedRect(
    ctx,
    metricBoxX,
    metricBoxY,
    metricBoxW,
    metricBoxH,
    24,
    'rgba(8, 10, 15, 0.72)',
    hexToRgba(accentColor, 0.35),
    1.5
  );

  const animatedMetricValue = interpolateNumericDisplay(
    highlight.metricValue,
    anim.spotlightMetricProgress
  );
  const metricSize = fitFontSize(ctx, highlight.metricValue, metricBoxW - 28, 60, 34, 700, FONT_MONO);
  ctx.font = `700 ${metricSize}px ${FONT_MONO}`;
  ctx.fillStyle = accentColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(animatedMetricValue, metricBoxX + metricBoxW / 2, metricBoxY + metricBoxH / 2 - 14);

  ctx.font = `700 17px ${FONT_MONO}`;
  ctx.fillStyle = '#94A3B8';
  ctx.fillText(
    truncateCanvasText(ctx, highlight.metricLabel, metricBoxW - 20),
    metricBoxX + metricBoxW / 2,
    metricBoxY + metricBoxH - 28
  );

  // Left copy (vertically centered inside highlight height)
  const copyX = x + 54;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const hasSecondary = Boolean(highlight.secondaryLine);
  const centerOffset = (h - 280) / 2;
  const kickerY = (hasSecondary ? y + 66 : y + 86) + centerOffset;
  const headlineY = (hasSecondary ? y + 124 : y + 146) + centerOffset;
  const sublineY = (hasSecondary ? y + 170 : y + 194) + centerOffset;
  const secondaryY = y + 210 + centerOffset;

  ctx.font = `700 19px ${FONT_MONO}`;
  ctx.fillStyle = accentColor;
  drawTrackedText(ctx, highlight.kicker, copyX, kickerY, 1.8, textAreaW);

  const headSize = fitFontSize(ctx, highlight.headline, textAreaW, 44, 28, 800, FONT_DISPLAY);
  ctx.font = `800 ${headSize}px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(truncateCanvasText(ctx, highlight.headline, textAreaW), copyX, headlineY);

  ctx.font = `600 24px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(truncateCanvasText(ctx, highlight.subline, textAreaW), copyX, sublineY);

  if (highlight.secondaryLine) {
    ctx.font = `600 20px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(truncateCanvasText(ctx, highlight.secondaryLine, textAreaW), copyX, secondaryY);
  }
  ctx.restore();
}

/**
 * Renders a single frame of the 1080×1920 Wham Wrapped story card at `elapsedMs` (0..5500ms).
 * At `elapsedMs >= STORY_VIDEO_DURATION_MS`, renders the exact completed static card.
 */
export function renderWrappedStoryFrame(
  canvas: HTMLCanvasElement,
  model: WrappedStoryCardModel,
  elapsedMs: number = STORY_VIDEO_DURATION_MS
): void {
  if (canvas.width !== STORY_CARD_WIDTH) {
    canvas.width = STORY_CARD_WIDTH;
  }
  if (canvas.height !== STORY_CARD_HEIGHT) {
    canvas.height = STORY_CARD_HEIGHT;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire 2D canvas context');
  }

  const anim = computeStoryAnimationState(elapsedMs);
  const { accentColor } = model;
  const badgeInkColor = getContrastingInkColor(accentColor);
  const marginX = 72;
  const contentW = STORY_CARD_WIDTH - marginX * 2; // 936px

  drawBackgroundAtmosphere(ctx, accentColor, anim.glowPulse);

  // -------------------------------------------------------------------------
  // 1. Safe-Zone Top Brand Bar (y: 216..266 — clears IG Story top UI chrome)
  // -------------------------------------------------------------------------
  withAnimatedLayer(ctx, anim.topBar.alpha, anim.topBar.slideY, () => {
    const topY = STORY_SAFE_TOP_Y;
    const topBadgeSize = 50;
    drawWhamSquircleBadge(ctx, marginX, topY, topBadgeSize, accentColor, badgeInkColor);

    ctx.save();
    let datePillReservedW = 0;
    if (model.dateSpanLabel) {
      const spanText = model.dateSpanLabel.toUpperCase();
      ctx.font = `700 18px ${FONT_MONO}`;
      const pillW = Math.min(340, ctx.measureText(spanText).width + 34);
      const pillH = 40;
      const pillX = STORY_CARD_WIDTH - marginX - pillW;
      const pillY = topY + (topBadgeSize - pillH) / 2;
      datePillReservedW = pillW + 20;
      fillAndStrokeRoundedRect(
        ctx,
        pillX,
        pillY,
        pillW,
        pillH,
        20,
        'rgba(17, 21, 32, 0.92)',
        'rgba(255, 255, 255, 0.12)',
        1.5
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(truncateCanvasText(ctx, spanText, pillW - 22), pillX + pillW / 2, pillY + pillH / 2 + 1);
    }

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `700 22px ${FONT_MONO}`;
    ctx.fillStyle = accentColor;
    drawTrackedText(
      ctx,
      model.kicker,
      marginX + topBadgeSize + 18,
      topY + topBadgeSize / 2 + 1,
      2.2,
      contentW - topBadgeSize - 18 - datePillReservedW
    );
    ctx.restore();
  });

  // -------------------------------------------------------------------------
  // 2. Hero Title & Subtitle (y: 294..424)
  // -------------------------------------------------------------------------
  withAnimatedLayer(ctx, anim.heroTitle.alpha, anim.heroTitle.slideY, () => {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    const titleFontSize = fitFontSize(ctx, model.title, contentW, 72, 44, 800, FONT_DISPLAY);
    ctx.font = `800 ${titleFontSize}px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(truncateCanvasText(ctx, model.title, contentW), marginX, 354);
    ctx.restore();
  });

  if (anim.accentBarScaleX > 0.01) {
    const barW = Math.max(6, 72 * clamp01(anim.accentBarScaleX));
    fillAndStrokeRoundedRect(ctx, marginX, 374, barW, 6, 3, accentColor, null, 0);
  }

  withAnimatedLayer(ctx, anim.heroSubtitle.alpha, anim.heroSubtitle.slideY, () => {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `600 26px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(truncateCanvasText(ctx, model.subtitle, contentW), marginX, 418);
    ctx.restore();
  });

  // -------------------------------------------------------------------------
  // 3. 2×2 Hero KPI Grid (y: 448..792)
  // -------------------------------------------------------------------------
  const kpiGap = 20;
  const kpiW = (contentW - kpiGap) / 2; // 458px
  const kpiH = 162;
  const kpiStartY = 448;

  model.kpis.forEach((tile, idx) => {
    const motion = anim.kpis[idx];
    withAnimatedLayer(ctx, motion.alpha, motion.slideY, () => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const tx = marginX + col * (kpiW + kpiGap);
      const ty = kpiStartY + row * (kpiH + kpiGap);

      const bg = tile.isAccent
        ? (() => {
            const g = ctx.createLinearGradient(tx, ty, tx + kpiW, ty + kpiH);
            g.addColorStop(0, hexToRgba(accentColor, 0.14));
            g.addColorStop(1, '#111520');
            return g;
          })()
        : '#111520';

      const border = tile.isAccent ? hexToRgba(accentColor, 0.4) : 'rgba(255, 255, 255, 0.08)';
      fillAndStrokeRoundedRect(ctx, tx, ty, kpiW, kpiH, 26, bg, border, 1.5);

      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      // Label
      ctx.font = `700 19px ${FONT_MONO}`;
      ctx.fillStyle = '#94A3B8';
      drawTrackedText(ctx, tile.label, tx + 28, ty + 42, 1.4, kpiW - 56);

      // Value (fit font size using final value so text never jumps size while counting up)
      const displayVal = interpolateNumericDisplay(tile.value, motion.countProgress);
      const valSize = fitFontSize(ctx, tile.value, kpiW - 56, 62, 38, 700, FONT_MONO);
      ctx.font = `700 ${valSize}px ${FONT_MONO}`;
      ctx.fillStyle = tile.valueColor;
      ctx.fillText(truncateCanvasText(ctx, displayVal, kpiW - 56), tx + 28, ty + 108);

      // Sublabel
      ctx.font = `600 21px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(truncateCanvasText(ctx, tile.sublabel, kpiW - 56), tx + 28, ty + 140);
      ctx.restore();
    });
  });

  // -------------------------------------------------------------------------
  // 4. Featured Highlight Card (y: 814..1094)
  // -------------------------------------------------------------------------
  const highlightY = 814;
  const highlightH = 280;
  withAnimatedLayer(ctx, anim.highlightCard.alpha, anim.highlightCard.slideY, () => {
    drawHighlightBlock(
      ctx,
      marginX,
      highlightY,
      contentW,
      highlightH,
      model.highlight,
      accentColor,
      anim,
      elapsedMs
    );
  });

  // -------------------------------------------------------------------------
  // 5. 2×2 Climbing DNA Grid (y: 1116..1432)
  // -------------------------------------------------------------------------
  const dnaStartY = 1116;
  const dnaGap = 20;
  const dnaW = (contentW - dnaGap) / 2;
  const dnaH = 148;

  model.dnaTiles.forEach((tile, idx) => {
    const motion = anim.dnaTiles[idx];
    withAnimatedLayer(ctx, motion.alpha, motion.slideY, () => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const tx = marginX + col * (dnaW + dnaGap);
      const ty = dnaStartY + row * (dnaH + dnaGap);

      fillAndStrokeRoundedRect(
        ctx,
        tx,
        ty,
        dnaW,
        dnaH,
        24,
        '#111520',
        'rgba(255, 255, 255, 0.08)',
        1.5
      );

      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      // Label
      ctx.font = `700 18px ${FONT_MONO}`;
      ctx.fillStyle = '#94A3B8';
      drawTrackedText(ctx, tile.label, tx + 26, ty + 40, 1.4, dnaW - 52);

      // Value (optional hold swatch dot dynamically aligned to font size)
      let valueX = tx + 26;
      let valueMaxW = dnaW - 52;
      const valueBaselineY = ty + 92;
      if (tile.holdColor) {
        valueX = tx + 70;
        valueMaxW = dnaW - 96;
      }

      const displayVal = interpolateNumericDisplay(tile.value, motion.countProgress);
      const valSize = fitFontSize(ctx, tile.value, valueMaxW, 38, 24, 800, FONT_DISPLAY);
      if (tile.holdColor) {
        const swatchRadius = Math.max(12, Math.min(15, Math.round(valSize * 0.38)));
        const swatchCy = valueBaselineY - valSize * 0.34;
        drawHoldSwatchOnCanvas(ctx, tx + 42, swatchCy, swatchRadius, tile.holdColor, tile.holdHex);
      }

      ctx.font = `800 ${valSize}px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(truncateCanvasText(ctx, displayVal, valueMaxW), valueX, valueBaselineY);

      // Sublabel
      ctx.font = `600 20px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(truncateCanvasText(ctx, tile.sublabel, dnaW - 52), tx + 26, ty + 124);
      ctx.restore();
    });
  });

  // -------------------------------------------------------------------------
  // 6. Bottom Callout Strip (y: 1454..1590)
  // -------------------------------------------------------------------------
  withAnimatedLayer(ctx, anim.footerBanner.alpha, anim.footerBanner.slideY, () => {
    const bannerY = 1454;
    const bannerH = 136;
    const bannerGrad = ctx.createLinearGradient(marginX, bannerY, marginX + contentW, bannerY);
    bannerGrad.addColorStop(0, hexToRgba(accentColor, 0.14));
    bannerGrad.addColorStop(0.55, '#131724');
    bannerGrad.addColorStop(1, '#111520');

    fillAndStrokeRoundedRect(
      ctx,
      marginX,
      bannerY,
      contentW,
      bannerH,
      26,
      bannerGrad,
      hexToRgba(accentColor, 0.3),
      1.5
    );

    const halfW = contentW / 2;
    // Center divider
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX + halfW, bannerY + 24);
    ctx.lineTo(marginX + halfW, bannerY + bannerH - 24);
    ctx.stroke();

    // Left & Right columns
    const drawBannerCol = (
      colX: number,
      colW: number,
      label: string,
      value: string,
      sub: string,
      valColor: string
    ) => {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      ctx.font = `700 18px ${FONT_MONO}`;
      ctx.fillStyle = accentColor;
      drawTrackedText(ctx, label, colX + 28, bannerY + 38, 1.4, colW - 56);

      const vSize = fitFontSize(ctx, value, colW - 56, 32, 22, 800, FONT_DISPLAY);
      ctx.font = `800 ${vSize}px ${FONT_DISPLAY}`;
      ctx.fillStyle = valColor;
      ctx.fillText(truncateCanvasText(ctx, value, colW - 56), colX + 28, bannerY + 82);

      ctx.font = `600 19px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(truncateCanvasText(ctx, sub, colW - 56), colX + 28, bannerY + 114);
    };

    drawBannerCol(
      marginX,
      halfW,
      model.footerBanner.leftLabel,
      model.footerBanner.leftValue,
      model.footerBanner.leftSub,
      '#FFFFFF'
    );
    drawBannerCol(
      marginX + halfW,
      halfW,
      model.footerBanner.rightLabel,
      model.footerBanner.rightValue,
      model.footerBanner.rightSub,
      '#FCD34D'
    );
    ctx.restore();
  });

  // -------------------------------------------------------------------------
  // 7. Minimal Brand Footer Signature (y: 1628..1683 — clears IG bottom bar)
  // -------------------------------------------------------------------------
  withAnimatedLayer(ctx, anim.brandFooter.alpha, anim.brandFooter.slideY, () => {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX, 1628);
    ctx.lineTo(STORY_CARD_WIDTH - marginX, 1628);
    ctx.stroke();

    const footerCenterY = 1668;
    const brandLabel = 'WHAM • BOULDERING TRACKER';
    const footerSpacing = 1.8;
    ctx.font = `700 19px ${FONT_MONO}`;
    const labelWidth = measureTrackedTextWidth(ctx, brandLabel, footerSpacing);
    const iconSize = 30;
    const iconGap = 14;
    const totalFooterW = iconSize + iconGap + labelWidth;
    const startX = (STORY_CARD_WIDTH - totalFooterW) / 2;

    drawWhamSquircleBadge(ctx, startX, footerCenterY - iconSize / 2, iconSize, accentColor, badgeInkColor);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#94A3B8';
    drawTrackedText(ctx, brandLabel, startX + iconSize + iconGap, footerCenterY + 1, footerSpacing);
    ctx.restore();
  });
}

/**
 * Draws the complete 1080×1920 Wham Wrapped Instagram Story summary card onto a Canvas element.
 */
export function renderWrappedStoryToCanvas(
  canvas: HTMLCanvasElement,
  model: WrappedStoryCardModel
): void {
  renderWrappedStoryFrame(canvas, model, STORY_VIDEO_DURATION_MS);
}

export async function waitForStoryFonts(timeoutMs = 1200): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    const loads = Promise.allSettled([
      document.fonts.load(`700 48px "Space Mono"`),
      document.fonts.load(`800 48px "Plus Jakarta Sans"`),
      document.fonts.load(`600 24px "Plus Jakarta Sans"`),
      document.fonts.ready
    ]);
    await Promise.race([
      loads,
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs))
    ]);
  } catch {
    // Non-fatal: system fallback fonts will render cleanly
  }
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = /data:([^;]+);base64/.exec(parts[0] || '');
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(parts[1] || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export interface GeneratedStoryAsset {
  blob: Blob;
  file: File;
}

/**
 * Generates a crisp 1080×1920 PNG Blob & File for the provided story card model.
 */
export async function generateWrappedStoryPng(
  model: WrappedStoryCardModel
): Promise<GeneratedStoryAsset> {
  if (typeof document === 'undefined') {
    throw new Error('Story card export is only available in a browser environment');
  }

  await waitForStoryFonts();

  const canvas = document.createElement('canvas');
  renderWrappedStoryToCanvas(canvas, model);

  const blob = await new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
            return;
          }
          try {
            const fallbackUrl = canvas.toDataURL('image/png');
            resolve(dataUrlToBlob(fallbackUrl));
          } catch (err) {
            reject(err);
          }
        },
        'image/png',
        1.0
      );
    } catch (err) {
      reject(err);
    }
  });

  const file = new File([blob], model.filename, { type: 'image/png' });
  return { blob, file };
}

/**
 * Probes whether the current browser supports Web Share Level 2 PNG file sharing
 * without waiting for a generated asset (avoids UI button layout shifts while rendering).
 */
export function canSharePngFiles(): boolean {
  if (typeof navigator === 'undefined' || typeof File === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const probe = new File([new Uint8Array([0])], 'story.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/**
 * Probes whether the current browser supports Web Share Level 2 MP4 video file sharing.
 */
export function canShareVideoFiles(): boolean {
  if (typeof navigator === 'undefined' || typeof File === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const probe = new File([new Uint8Array([0])], 'story.mp4', { type: 'video/mp4' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/**
 * Checks whether the current browser supports sharing a PNG file via the Web Share API
 * (iOS Safari, Android Chrome, etc., where Instagram Stories appears in the native Share Sheet).
 */
export function canShareStoryFile(file: File): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  return (err as { name?: unknown }).name === 'AbortError';
}

/**
 * Opens the native OS Share Sheet with ONLY the exported 9:16 PNG file.
 * Intentionally omits `title` and `text` so iOS Safari and Android treat the payload
 * as a pure image (ensuring Instagram Stories and "Save Image" appear reliably).
 */
export async function shareStoryFile(
  file: File,
  _model?: WrappedStoryCardModel
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canShareStoryFile(file)) {
    return 'unsupported';
  }
  try {
    await navigator.share({ files: [file] });
    return 'shared';
  } catch (err) {
    if (isAbortError(err)) {
      return 'cancelled';
    }
    throw err;
  }
}

/**
 * Triggers a clean PNG download for the story card asset.
 */
export function downloadStoryBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}
