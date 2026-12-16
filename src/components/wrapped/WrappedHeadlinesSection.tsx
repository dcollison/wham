import React, { useId } from 'react';
import {
  Activity,
  Award,
  Crown,
  Flame,
  Mountain,
  Trophy,
  Zap,
  ChevronRight
} from 'lucide-react';
import { Boulder } from '../../types';
import { WrappedData } from '../../lib/wrappedEngine';
import { EloArcPoint } from '../../lib/ratingEngine';
import { getPolylineVertexFraction, samplePolyline } from '../../lib/wrappedAnimation';
import { formatFullDate, formatPeakDate, formatShortDate } from '../stats/selectors';
import { HoldBadge } from '../boulders/HoldBadge';
import { ClimberAvatar } from '../ClimberAvatar';
import {
  AnimatedNumber,
  GrowBar,
  WrappedReveal,
  usePrefersReducedMotion,
  useRevealVisible
} from './wrappedMotion';

export interface WrappedHeadlinesSectionProps {
  data: WrappedData;
  accentColor: string;
  onSelectBoulder?: (boulder: Boulder) => void;
}

const EloArcSparkline: React.FC<{ points: EloArcPoint[]; accentColor: string }> = React.memo(
  ({ points, accentColor }) => {
    const isVisible = useRevealVisible();
    const reducedMotion = usePrefersReducedMotion();
    const gradientId = useId();

    const width = 320;
    const height = 96;
    const padX = 12;
    const padY = 14;

    const values = points.map((p) => p.elo);
    const minVal = values.length > 0 ? Math.min(...values) : 0;
    const maxVal = values.length > 0 ? Math.max(...values) : 0;
    const range = Math.max(maxVal - minVal, 40);
    const yMin = minVal - range * 0.15;
    const yMax = maxVal + range * 0.15;
    const ySpan = Math.max(yMax - yMin, 1);

    const coords = points.map((p, idx) => {
      const x =
        points.length === 1
          ? width / 2
          : padX + (idx / (points.length - 1)) * (width - padX * 2);
      const y = height - padY - ((p.elo - yMin) / ySpan) * (height - padY * 2);
      return { x, y, point: p };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - 4).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - 4).toFixed(1)} Z`
        : '';

    if (points.length === 0) return null;

    const pathLength = Math.max(1, Math.ceil(samplePolyline(coords, 1).totalLength) + 2);
    const peakIndex = coords.findIndex((c) => c.point.isPeak);
    const resolvedPeakIdx = peakIndex >= 0 ? peakIndex : coords.length - 1;
    const peakCoord = coords[resolvedPeakIdx];
    const peakFraction =
      coords.length > 1 ? getPolylineVertexFraction(coords, resolvedPeakIdx) : 0;
    const drawDurationMs = 950;
    const peakDelayMs =
      coords.length > 1 ? Math.round(180 + peakFraction * (drawDurationMs * 0.72)) : 180;

    return (
      <div className="w-full bg-carbon/60 border border-white/[0.06] rounded-2xl p-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-24 overflow-visible"
          role="img"
          aria-label="60-day Elo progression arc"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.32" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal guide lines */}
          <line
            x1={padX}
            y1={padY}
            x2={width - padX}
            y2={padY}
            stroke="rgba(255,255,255,0.06)"
            strokeDasharray="3 3"
          />
          <line
            x1={padX}
            y1={height - padY}
            x2={width - padX}
            y2={height - padY}
            stroke="rgba(255,255,255,0.06)"
            strokeDasharray="3 3"
          />

          {areaPath && (
            <path
              d={areaPath}
              fill={`url(#${gradientId})`}
              style={
                reducedMotion
                  ? undefined
                  : {
                      opacity: isVisible ? 1 : 0,
                      transition: 'opacity 600ms ease-out 260ms'
                    }
              }
            />
          )}
          {coords.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke={accentColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={
                reducedMotion
                  ? undefined
                  : {
                      strokeDasharray: pathLength,
                      strokeDashoffset: isVisible ? 0 : pathLength,
                      transition: `stroke-dashoffset ${drawDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1) 120ms`
                    }
              }
            />
          )}

          {/* Start point */}
          <circle
            cx={coords[0].x}
            cy={coords[0].y}
            r="3.5"
            fill="#080A0F"
            stroke="#94A3B8"
            strokeWidth="2"
            style={
              reducedMotion
                ? undefined
                : {
                    opacity: isVisible ? 1 : 0,
                    transition: 'opacity 260ms ease-out 80ms'
                  }
            }
          />

          {/* Peak point highlight (pops at the top when the line reaches it) */}
          {peakCoord && (
            <g transform={`translate(${peakCoord.x}, ${peakCoord.y})`}>
              <g
                className={!reducedMotion && isVisible ? 'wrapped-peak-pop' : undefined}
                style={
                  reducedMotion
                    ? undefined
                    : isVisible
                    ? { animationDelay: `${peakDelayMs}ms` }
                    : { opacity: 0, transform: 'scale(0)' }
                }
              >
                <circle cx={0} cy={0} r="8" fill={accentColor} opacity="0.22" />
                <circle
                  cx={0}
                  cy={0}
                  r="4.5"
                  fill={accentColor}
                  stroke="#080A0F"
                  strokeWidth="2"
                />
              </g>
            </g>
          )}
        </svg>

        <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono text-slate-400 mt-1.5 px-0.5 tabular-nums">
          <span className="truncate">{formatShortDate(points[0].dateKey)}</span>
          <span className="text-amber-300 font-bold shrink-0">
            Peak {peakCoord ? peakCoord.point.elo.toLocaleString() : '—'}
          </span>
          <span className="truncate text-right">
            {formatShortDate(points[points.length - 1].dateKey)}
          </span>
        </div>
      </div>
    );
  }
);

EloArcSparkline.displayName = 'EloArcSparkline';

export const WrappedHeadlinesSection: React.FC<WrappedHeadlinesSectionProps> = React.memo(
  ({ data, accentColor, onSelectBoulder }) => {
    const { mode, peakForm, gradeProgression, biggestSession, monthlyComp } = data;
    const isCrew = mode === 'crew';
    const arc = peakForm.individualArc;

    const maxMonthPoints = Math.max(
      ...monthlyComp.monthlyHistory.map((m) => m.points),
      1
    );

    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        {/* 02. PEAK FORM & ELO ARC */}
        <WrappedReveal as="article" className="ds-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400/90">
                02 • Peak Form
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                {isCrew ? 'Crew Peak Elo & Climb Arc' : 'Peak Form & Elo Arc'}
              </h2>
            </div>
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: `${accentColor}15`,
                borderColor: `${accentColor}35`,
                color: accentColor
              }}
            >
              <Activity className="w-4 h-4" />
            </div>
          </div>

          {!isCrew ? (
            arc && arc.peakElo !== null ? (
              <>
                <div className="flex items-end justify-between gap-3 flex-wrap">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Peak 60-Day Elo
                    </div>
                    <div className="flex items-baseline gap-2.5 mt-0.5">
                      <span className="font-mono text-3xl sm:text-4xl font-black text-white tabular-nums">
                        <AnimatedNumber value={arc.peakElo} durationMs={860} />
                      </span>
                      {arc.peakGradeEquivalent && (
                        <span
                          className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full border"
                          style={{
                            backgroundColor: `${accentColor}1a`,
                            borderColor: `${accentColor}45`,
                            color: accentColor
                          }}
                        >
                          {arc.peakGradeEquivalent}
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-slate-200 mt-1">
                      {arc.peakTitle}
                      {arc.peakDate ? (
                        <span className="text-slate-400 font-normal">
                          {' '}• Hit on {formatPeakDate(arc.peakDate)}
                        </span>
                      ) : null}
                    </p>
                  </div>

                  {arc.peakTopPercentile !== null && (
                    <div className="bg-surface-elevated border border-white/[0.08] rounded-2xl px-3.5 py-2 text-right">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                        Peak Percentile
                      </div>
                      <div className="font-mono text-base font-black text-amber-300 tabular-nums">
                        Top {arc.peakTopPercentile}%
                      </div>
                    </div>
                  )}
                </div>

                <EloArcSparkline points={arc.points} accentColor={accentColor} />

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="bg-surface-elevated border border-white/[0.06] rounded-xl p-3">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Start Elo</div>
                    <div className="font-mono text-base sm:text-lg font-bold text-slate-200 tabular-nums mt-0.5">
                      {arc.startElo !== null ? <AnimatedNumber value={arc.startElo} delayMs={80} /> : '—'}
                    </div>
                  </div>
                  <div className="bg-surface-elevated border border-white/[0.06] rounded-xl p-3">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Gain to Peak</div>
                    <div className="font-mono text-base sm:text-lg font-black text-emerald-400 tabular-nums mt-0.5">
                      <AnimatedNumber value={arc.eloGainFromStartToPeak} prefix="+" delayMs={140} />
                    </div>
                  </div>
                  <div className="bg-surface-elevated border border-white/[0.06] rounded-xl p-3">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Current</div>
                    <div className="font-mono text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">
                      <AnimatedNumber value={arc.currentElo} delayMs={200} />
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-400">
                Log graded sends to unlock your rolling 60-day Elo arc.
              </p>
            )
          ) : peakForm.crewArcs.length > 0 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {peakForm.crewLeader && (
                  <div className="bg-surface-elevated border border-amber-400/25 rounded-2xl p-3.5 flex flex-col gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      Highest Peak Elo
                    </span>
                    <div className="flex items-center gap-2.5">
                      <ClimberAvatar profile={peakForm.crewLeader.climber} size="sm" showBorderRing />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {peakForm.crewLeader.climber.display_name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {peakForm.crewLeader.arc.peakTitle}
                        </div>
                      </div>
                      <div className="ml-auto font-mono text-xl font-black text-amber-300 tabular-nums">
                        {peakForm.crewLeader.arc.peakElo !== null ? (
                          <AnimatedNumber value={peakForm.crewLeader.arc.peakElo} durationMs={820} />
                        ) : null}
                      </div>
                    </div>
                  </div>
                )}

                {peakForm.biggestClimber && (
                  <div className="bg-surface-elevated border border-emerald-400/25 rounded-2xl p-3.5 flex flex-col gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      Biggest Elo Climber
                    </span>
                    <div className="flex items-center gap-2.5">
                      <ClimberAvatar profile={peakForm.biggestClimber.climber} size="sm" showBorderRing />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {peakForm.biggestClimber.climber.display_name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {peakForm.biggestClimber.arc.startElo} → {peakForm.biggestClimber.arc.peakElo}
                        </div>
                      </div>
                      <div className="ml-auto font-mono text-xl font-black text-emerald-400 tabular-nums">
                        <AnimatedNumber
                          value={peakForm.biggestClimber.arc.eloGainFromStartToPeak}
                          prefix="+"
                          delayMs={100}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2">
                {peakForm.crewArcs.map(({ climber, arc: cArc }) => (
                  <div
                    key={climber.id}
                    className="flex items-center justify-between gap-2 bg-carbon/60 border border-white/[0.06] rounded-xl px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ClimberAvatar profile={climber} size="xs" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {climber.display_name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {cArc.peakTitle}
                          {cArc.peakTopPercentile !== null ? ` · Top ${cArc.peakTopPercentile}%` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-black text-white tabular-nums">
                        {cArc.peakElo?.toLocaleString()}
                      </div>
                      <div className="font-mono text-[10px] font-bold text-emerald-400 tabular-nums">
                        +{cArc.eloGainFromStartToPeak} gain
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-400">No graded crew sends yet to compute Elo arcs.</p>
          )}
        </WrappedReveal>

        {/* 03. HARDEST SEND & BREAKTHROUGH GRADE */}
        <WrappedReveal as="article" className="ds-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400/90">
                03 • Ceiling & Breakthroughs
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                {isCrew ? 'Hardest Sends & Crew Unlocks' : 'Hardest Send & Breakthroughs'}
              </h2>
            </div>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border bg-emerald-500/15 border-emerald-400/30 text-emerald-400 shrink-0">
              <Mountain className="w-4 h-4" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Hardest Send */}
            <button
              type="button"
              disabled={!gradeProgression.hardestSend || !onSelectBoulder}
              onClick={() =>
                gradeProgression.hardestSend && onSelectBoulder?.(gradeProgression.hardestSend.boulder)
              }
              className="text-left bg-surface-elevated border border-white/[0.07] hover:border-emerald-400/40 rounded-2xl p-4 flex flex-col gap-2.5 transition-colors active-press disabled:cursor-default"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Hardest Send
                </span>
                {gradeProgression.hardestSend && onSelectBoulder && (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                )}
              </div>
              {gradeProgression.hardestSend ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-3xl font-black text-white tabular-nums">
                      {gradeProgression.hardestSend.grade}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      ({gradeProgression.hardestSend.count}{' '}
                      {gradeProgression.hardestSend.count === 1 ? 'top' : 'tops'})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <HoldBadge
                      color={gradeProgression.hardestSend.boulder.hold_colour}
                      grade={gradeProgression.hardestSend.grade}
                      size="sm"
                      showGrade={false}
                    />
                    <span className="text-xs text-slate-300 truncate">
                      {gradeProgression.hardestSend.gymName} • {gradeProgression.hardestSend.areaName}
                    </span>
                  </div>
                  {isCrew && gradeProgression.hardestSend.climber && (
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <ClimberAvatar profile={gradeProgression.hardestSend.climber} size="xs" />
                      <span>First topped by {gradeProgression.hardestSend.climber.display_name}</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="font-mono text-xl font-bold text-slate-500">—</div>
              )}
            </button>

            {/* Hardest Flash */}
            <button
              type="button"
              disabled={!gradeProgression.hardestFlash || !onSelectBoulder}
              onClick={() =>
                gradeProgression.hardestFlash && onSelectBoulder?.(gradeProgression.hardestFlash.boulder)
              }
              className="text-left bg-surface-elevated border border-white/[0.07] hover:border-amber-400/40 rounded-2xl p-4 flex flex-col gap-2.5 transition-colors active-press disabled:cursor-default"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                  <Zap className="w-3 h-3" />
                  Hardest Flash
                </span>
                {gradeProgression.hardestFlash && onSelectBoulder && (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                )}
              </div>
              {gradeProgression.hardestFlash ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-3xl font-black text-amber-300 tabular-nums">
                      {gradeProgression.hardestFlash.grade}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      ({gradeProgression.hardestFlash.count}{' '}
                      {gradeProgression.hardestFlash.count === 1 ? 'flash' : 'flashes'})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <HoldBadge
                      color={gradeProgression.hardestFlash.boulder.hold_colour}
                      grade={gradeProgression.hardestFlash.grade}
                      size="sm"
                      showGrade={false}
                    />
                    <span className="text-xs text-slate-300 truncate">
                      {gradeProgression.hardestFlash.gymName} • {gradeProgression.hardestFlash.areaName}
                    </span>
                  </div>
                  {isCrew && gradeProgression.hardestFlash.climber && (
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <ClimberAvatar profile={gradeProgression.hardestFlash.climber} size="xs" />
                      <span>Flashed by {gradeProgression.hardestFlash.climber.display_name}</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-xs text-slate-400 mt-1">No flashes logged yet</div>
              )}
            </button>
          </div>

          {/* Breakthrough Grades Unlocked */}
          {gradeProgression.breakthroughGrades.length > 0 ? (
            <div className="bg-carbon/60 border border-white/[0.07] rounded-2xl p-3.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">
                  New Grades Unlocked{gradeProgression.baselineMaxGrade ? ` (up from ${gradeProgression.baselineMaxGrade})` : ''}
                </span>
                <span className="font-mono text-[11px] font-bold text-emerald-400">
                  +{gradeProgression.breakthroughGrades.length}{' '}
                  {gradeProgression.breakthroughGrades.length === 1 ? 'breakthrough' : 'breakthroughs'}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {gradeProgression.breakthroughGrades.map((bt) => (
                  <button
                    key={`${bt.grade}-${bt.boulder.id}`}
                    type="button"
                    onClick={() => onSelectBoulder?.(bt.boulder)}
                    className="w-full text-left flex items-center justify-between gap-2 bg-surface-elevated/90 hover:bg-surface-high border border-white/[0.06] rounded-xl px-3 py-2.5 transition-colors active-press"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-sm font-black px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 shrink-0">
                        {bt.grade}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-100 truncate">
                          {bt.boulder.hold_colour} • {bt.areaName}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {bt.gymName}
                          {isCrew && bt.climber ? ` · ${bt.climber.display_name}` : ''}
                          {bt.isFlash ? ' · Flashed!' : ''}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 shrink-0">
                      {formatShortDate(bt.dateKey)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : gradeProgression.baselineMaxGrade ? (
            <div className="text-xs text-slate-400 bg-carbon/50 border border-white/[0.06] rounded-xl px-3.5 py-2.5">
              Opened at <span className="font-mono font-bold text-slate-200">{gradeProgression.baselineMaxGrade}</span> — next grade up is waiting to be unlocked.
            </div>
          ) : null}
        </WrappedReveal>

        {/* 04. BIGGEST SINGLE SESSION */}
        <WrappedReveal as="article" className="ds-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400/90">
                04 • Most Unhinged Gym Day
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                {isCrew ? 'Biggest Crew Session' : 'Biggest Single Session'}
              </h2>
            </div>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border bg-orange-500/15 border-orange-400/30 text-orange-400 shrink-0">
              <Flame className="w-4 h-4" />
            </div>
          </div>

          {biggestSession ? (
            <>
              <div className="flex items-center justify-between gap-3 flex-wrap bg-gradient-to-r from-orange-500/15 via-amber-500/10 to-transparent border border-amber-400/25 rounded-2xl p-4">
                <div>
                  <div className="font-mono text-xs font-bold uppercase tracking-wider text-amber-300">
                    {biggestSession.gymName}
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-white mt-0.5">
                    {formatFullDate(biggestSession.dateKey)}
                  </div>
                  {biggestSession.areasVisited.length > 0 && (
                    <div className="text-xs text-slate-300 mt-1">
                      Walls hit: {biggestSession.areasVisited.slice(0, 4).join(', ')}
                      {biggestSession.areasVisited.length > 4
                        ? ` +${biggestSession.areasVisited.length - 4}`
                        : ''}
                    </div>
                  )}
                </div>

                {biggestSession.hardestGrade && (
                  <div className="bg-carbon/80 border border-white/[0.1] rounded-xl px-3 py-2 text-center">
                    <div className="text-[10px] font-mono uppercase text-slate-400">Top Grade</div>
                    <div className="font-mono text-lg font-black text-white">
                      {biggestSession.hardestGrade}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="bg-surface-elevated border border-white/[0.06] rounded-2xl p-3 text-center">
                  <div className="font-mono text-xl sm:text-2xl font-black text-emerald-400 tabular-nums">
                    <AnimatedNumber value={biggestSession.sendsCount} />
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400 mt-0.5">Sends</div>
                </div>
                <div className="bg-surface-elevated border border-white/[0.06] rounded-2xl p-3 text-center">
                  <div className="font-mono text-xl sm:text-2xl font-black text-amber-400 tabular-nums">
                    <AnimatedNumber value={biggestSession.flashesCount} delayMs={70} />
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400 mt-0.5">Flashes</div>
                </div>
                <div className="bg-surface-elevated border border-white/[0.06] rounded-2xl p-3 text-center">
                  <div className="font-mono text-xl sm:text-2xl font-black text-white tabular-nums">
                    <AnimatedNumber value={biggestSession.compPoints} delayMs={140} />
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400 mt-0.5">Comp Pts</div>
                </div>
              </div>

              {isCrew && biggestSession.participants.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {biggestSession.participants.map((p) => (
                    <div
                      key={p.climber.id}
                      className="inline-flex items-center gap-1.5 bg-carbon/60 border border-white/[0.07] rounded-full pl-1.5 pr-3 py-1 text-xs"
                    >
                      <ClimberAvatar profile={p.climber} size="xs" />
                      <span className="font-bold text-slate-200">{p.climber.display_name}</span>
                      <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                        {p.sends}s
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-400">No dated sessions logged yet.</p>
          )}
        </WrappedReveal>

        {/* 05. MONTHLY COMP & PODIUMS */}
        <WrappedReveal as="article" className="ds-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400/90">
                05 • Monthly Comp
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                {isCrew ? 'Crew Comp Honours' : 'Monthly Comp & Podiums'}
              </h2>
            </div>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border bg-amber-500/15 border-amber-400/30 text-amber-400 shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            <div className="bg-surface-elevated border border-white/[0.06] rounded-2xl p-2.5 sm:p-3 min-w-0">
              <div className="text-[10px] font-semibold text-slate-400 uppercase flex items-center gap-1">
                <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="truncate">{isCrew ? 'Months' : 'Crowns'}</span>
              </div>
              <div className="font-mono text-lg sm:text-2xl font-black text-amber-300 tabular-nums mt-1">
                <AnimatedNumber value={isCrew ? monthlyComp.monthsActive : monthlyComp.crowns} />
              </div>
            </div>

            <div className="bg-surface-elevated border border-white/[0.06] rounded-2xl p-2.5 sm:p-3 min-w-0">
              <div className="text-[10px] font-semibold text-slate-400 uppercase flex items-center gap-1">
                <Award className="w-3 h-3 text-emerald-400 shrink-0" />
                <span className="truncate">{isCrew ? 'Champs' : 'Podiums'}</span>
              </div>
              <div className="font-mono text-lg sm:text-2xl font-black text-emerald-400 tabular-nums mt-1">
                <AnimatedNumber
                  value={
                    isCrew
                      ? monthlyComp.crownTally.filter((t) => t.crowns > 0).length
                      : monthlyComp.podiums
                  }
                  delayMs={70}
                />
              </div>
            </div>

            <div className="bg-surface-elevated border border-white/[0.06] rounded-2xl p-2.5 sm:p-3 min-w-0">
              <div className="text-[10px] font-semibold text-slate-400 uppercase truncate">Total Pts</div>
              <div className="font-mono text-lg sm:text-2xl font-black text-white tabular-nums mt-1 truncate">
                <AnimatedNumber value={monthlyComp.totalCompPoints} delayMs={140} />
              </div>
            </div>
          </div>

          {monthlyComp.currentMonthStanding && (
            <div className="flex items-center justify-between gap-2 bg-emerald-500/[0.08] border border-emerald-400/25 rounded-xl px-3.5 py-2 text-xs">
              <span className="text-emerald-300 font-semibold truncate">
                {monthlyComp.currentMonthStanding.label} (Live)
              </span>
              <span className="font-mono text-[11px] font-bold text-slate-200 shrink-0 tabular-nums">
                {isCrew
                  ? monthlyComp.currentMonthStanding.leader
                    ? `${monthlyComp.currentMonthStanding.leader.display_name} leading`
                    : `${monthlyComp.currentMonthStanding.points.toLocaleString()} pts`
                  : monthlyComp.currentMonthStanding.rank
                  ? `Currently #${monthlyComp.currentMonthStanding.rank}`
                  : `${monthlyComp.currentMonthStanding.points.toLocaleString()} pts`}
              </span>
            </div>
          )}

          {monthlyComp.bestMonth && (
            <div className="flex items-center justify-between gap-3 bg-surface-elevated border border-white/[0.07] rounded-2xl px-4 py-3">
              <div className="min-w-0">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  Best Calendar Month
                </div>
                <div className="text-base font-extrabold text-white mt-0.5 truncate">
                  {monthlyComp.bestMonth.label}
                </div>
                <div className="text-xs text-slate-400">
                  {monthlyComp.bestMonth.tops} tops · {monthlyComp.bestMonth.flashes} flashes
                  {!isCrew && monthlyComp.bestMonth.rank
                    ? monthlyComp.bestMonth.isCurrent
                      ? ` · #${monthlyComp.bestMonth.rank} (Live)`
                      : ` · #${monthlyComp.bestMonth.rank} finish`
                    : ''}
                  {isCrew && monthlyComp.bestMonth.champion
                    ? monthlyComp.bestMonth.isCurrent
                      ? ` · ${monthlyComp.bestMonth.champion.display_name} leading (Live)`
                      : ` · Won by ${monthlyComp.bestMonth.champion.display_name}`
                    : ''}
                </div>
              </div>
              <div className="font-mono text-lg sm:text-xl font-black text-amber-300 tabular-nums shrink-0">
                {monthlyComp.bestMonth.points.toLocaleString()}
                <span className="text-[11px] font-bold text-slate-400 ml-1">pts</span>
              </div>
            </div>
          )}

          {/* Monthly Points Timeline Bars */}
          {monthlyComp.monthlyHistory.length > 0 && (
            <div className="flex flex-col gap-2.5">
              {monthlyComp.monthlyHistory.map((m, idx) => {
                const widthPct = Math.max(6, Math.round((m.points / maxMonthPoints) * 100));
                const isBest = monthlyComp.bestMonth?.monthKey === m.monthKey;
                return (
                  <div key={m.monthKey} className="flex flex-col gap-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-200 shrink-0">
                        {m.shortLabel.replace(/\s+\d{4}$/, '')}
                        {m.isCurrent ? (
                          <span className="ml-1.5 text-[10px] font-bold text-emerald-400">
                            Live
                          </span>
                        ) : null}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-300 tabular-nums truncate text-right">
                        <span className={isBest ? 'text-amber-300' : 'text-white'}>
                          {m.points.toLocaleString()} pts
                        </span>
                        {!isCrew && m.rank ? ` · #${m.rank}` : ''}
                        {isCrew && m.champion ? ` · ${m.champion.display_name}` : ''}
                      </span>
                    </div>
                    <div className="h-2.5 bg-carbon/80 rounded-full overflow-hidden border border-white/[0.05]">
                      <GrowBar
                        direction="x"
                        delayMs={80 + idx * 55}
                        className="h-full rounded-full"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: isBest ? '#F59E0B' : accentColor
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Crew Crown Tally */}
          {isCrew && monthlyComp.crownTally.some((t) => t.crowns > 0) && (
            <div className="bg-carbon/60 border border-white/[0.06] rounded-2xl p-3.5 flex flex-col gap-2">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Monthly Crown Tally
              </div>
              <div className="flex flex-wrap gap-2">
                {monthlyComp.crownTally
                  .filter((t) => t.crowns > 0)
                  .map((t) => (
                    <div
                      key={t.climber.id}
                      className="inline-flex items-center gap-1.5 bg-surface-elevated border border-white/[0.07] rounded-full pl-1.5 pr-3 py-1 text-xs"
                    >
                      <ClimberAvatar profile={t.climber} size="xs" />
                      <span className="font-bold text-white">{t.climber.display_name}</span>
                      <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                        {t.crowns} {t.crowns === 1 ? 'crown' : 'crowns'}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </WrappedReveal>
      </div>
    );
  }
);

WrappedHeadlinesSection.displayName = 'WrappedHeadlinesSection';
