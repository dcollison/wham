import React from 'react';
import {
  Clock,
  Compass,
  Gauge,
  MapPin,
  Palette,
  ShieldAlert,
  Zap
} from 'lucide-react';
import { getHoldCardStyle } from '../../types';
import { WrappedData } from '../../lib/wrappedEngine';
import { HoldSwatch } from '../boulders/HoldSwatch';
import { AnimatedNumber, GrowBar, WrappedReveal } from './wrappedMotion';

export interface WrappedDnaSectionProps {
  data: WrappedData;
  accentColor: string;
}

export const WrappedDnaSection: React.FC<WrappedDnaSectionProps> = React.memo(
  ({ data, accentColor }) => {
    const { mode, holdColorDna, homeTurf, sessionRhythm, flashVsGrinder } = data;
    const isCrew = mode === 'crew';

    const sigStyle = holdColorDna.signature
      ? getHoldCardStyle(holdColorDna.signature.color)
      : null;

    const maxWeekdaySessions = Math.max(
      ...sessionRhythm.weekdayBreakdown.map((d) => d.sessions),
      1
    );
    const maxAreaTries = Math.max(...homeTurf.topAreas.map((a) => a.tries), 1);

    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        {/* Section Divider Heading */}
        <WrappedReveal className="flex items-center gap-3 pt-2">
          <div className="h-px flex-1 bg-white/[0.08]" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
            {isCrew ? 'Crew Climbing DNA & Habits' : 'Your Climbing DNA & Habits'}
          </span>
          <div className="h-px flex-1 bg-white/[0.08]" />
        </WrappedReveal>

        {/* 06. SIGNATURE HOLD COLOUR & KRYPTONITE */}
        <WrappedReveal as="article" className="ds-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400/90">
                06 • Hold Colour DNA
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                {isCrew ? 'Signature & Kryptonite Holds' : 'Your Signature Hold Colour'}
              </h2>
            </div>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border bg-surface-elevated border-white/[0.1] text-slate-200 shrink-0">
              <Palette className="w-4 h-4" />
            </div>
          </div>

          {holdColorDna.signature && sigStyle ? (
            <>
              <div
                className="rounded-2xl border p-4 flex flex-col gap-2"
                style={{
                  background: sigStyle.gradientBackground,
                  borderColor: sigStyle.badgeBorderColor
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <HoldSwatch color={holdColorDna.signature.color} size="lg" />
                    <span className="text-xl sm:text-2xl font-black text-white">
                      {holdColorDna.signature.color}
                    </span>
                  </div>
                  <span className="font-mono text-2xl font-black text-white tabular-nums">
                    <AnimatedNumber value={holdColorDna.signature.sendSharePct} suffix="%" />
                  </span>
                </div>
                {holdColorDna.tagline && (
                  <p className="text-xs sm:text-sm text-slate-200 font-medium">
                    {holdColorDna.tagline}
                  </p>
                )}
                <div className="font-mono text-[11px] text-slate-400">
                  {holdColorDna.signature.sends} sends · {holdColorDna.signature.flashes} flashes ·{' '}
                  {holdColorDna.signature.sendRatePct}% send rate
                </div>
              </div>

              {holdColorDna.kryptonite && (
                <div className="bg-rose-950/25 border border-rose-500/25 rounded-2xl p-4 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Kryptonite Colour
                    </span>
                    <div className="flex items-center gap-1.5">
                      <HoldSwatch color={holdColorDna.kryptonite.color} size="sm" />
                      <span className="text-sm font-extrabold text-white">
                        {holdColorDna.kryptonite.color}
                      </span>
                    </div>
                  </div>
                  {holdColorDna.kryptoniteTagline && (
                    <p className="text-xs text-slate-300">{holdColorDna.kryptoniteTagline}</p>
                  )}
                </div>
              )}

              {/* Top Hold Breakdown */}
              {holdColorDna.breakdown.length > 1 && (
                <div className="flex flex-col gap-2 pt-1">
                  {holdColorDna.breakdown.slice(0, 5).map((item, idx) => (
                    <div key={item.color} className="flex items-center gap-2.5 text-xs">
                      <div className="w-20 flex items-center gap-1.5 shrink-0">
                        <HoldSwatch color={item.color} size="xs" />
                        <span className="font-semibold text-slate-200 truncate">{item.color}</span>
                      </div>
                      <div className="flex-1 h-2.5 bg-carbon/80 rounded-full overflow-hidden">
                        <GrowBar
                          direction="x"
                          delayMs={70 + idx * 50}
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(4, item.sendSharePct)}%`,
                            backgroundColor: item.hex
                          }}
                        />
                      </div>
                      <span className="w-16 text-right font-mono text-[11px] text-slate-300 tabular-nums shrink-0">
                        {item.sends} ({item.sendSharePct}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-400">
              Send a few boulders to reveal your signature hold colour.
            </p>
          )}
        </WrappedReveal>

        {/* 07. HOME TURF (GYM & SECTOR) */}
        <WrappedReveal as="article" className="ds-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400/90">
                07 • Home Turf
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                {isCrew ? 'Crew Home Turf' : 'Home Gym & Favourite Wall'}
              </h2>
            </div>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border bg-sky-500/15 border-sky-400/30 text-sky-400 shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {homeTurf.topGym && (
              <div className="bg-surface-elevated border border-white/[0.07] rounded-2xl p-4">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-400">
                  Most-Visited Gym
                </div>
                <div className="text-xl sm:text-2xl font-black text-white mt-1 truncate">
                  {homeTurf.topGym.gymName}
                </div>
                <div className="font-mono text-xs text-slate-300 mt-1 tabular-nums">
                  {homeTurf.topGym.visitDays} {homeTurf.topGym.visitDays === 1 ? 'session' : 'sessions'} ·{' '}
                  {homeTurf.topGym.visitSharePct}% of visits
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {homeTurf.topGym.sends} sends logged here
                </div>
              </div>
            )}

            {homeTurf.topArea && (
              <div className="bg-surface-elevated border border-white/[0.07] rounded-2xl p-4">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                  <Compass className="w-3 h-3" />
                  Favourite Wall
                </div>
                <div className="text-xl sm:text-2xl font-black text-white mt-1 truncate">
                  {homeTurf.topArea.areaName}
                </div>
                <div className="font-mono text-xs text-slate-300 mt-1 tabular-nums">
                  {homeTurf.topArea.gymName} · {homeTurf.topArea.tries} tries pulled
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {homeTurf.topArea.sends} sends across {homeTurf.topArea.visitDays}{' '}
                  {homeTurf.topArea.visitDays === 1 ? 'visit' : 'visits'}
                </div>
              </div>
            )}
          </div>

          {/* Gym split pill bar */}
          {homeTurf.gymSplit.length > 1 && (
            <div className="flex flex-col gap-1.5">
              <div className="h-2.5 rounded-full overflow-hidden bg-carbon/80">
                <GrowBar direction="x" delayMs={80} className="flex h-full w-full gap-0.5">
                  {homeTurf.gymSplit.map((g, idx) => {
                    const splitPalette = [accentColor, '#38BDF8', '#34D399', '#A78BFA'];
                    return (
                      <div
                        key={g.gymId}
                        className="h-full"
                        style={{
                          width: `${Math.max(5, g.visitSharePct)}%`,
                          backgroundColor: splitPalette[idx % splitPalette.length]
                        }}
                      />
                    );
                  })}
                </GrowBar>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400">
                {homeTurf.gymSplit.map((g) => (
                  <span key={g.gymId}>
                    {g.gymName}: {g.visitSharePct}% ({g.visitDays}d)
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Top sectors list */}
          {homeTurf.topAreas.length > 1 && (
            <div className="flex flex-col gap-2 pt-1">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Most-Climbed Walls
              </div>
              {homeTurf.topAreas.map((area, idx) => {
                const widthPct = Math.max(8, Math.round((area.tries / maxAreaTries) * 100));
                return (
                  <div key={area.areaId} className="flex items-center gap-2.5 text-xs">
                    <div className="w-32 sm:w-36 truncate text-slate-200 font-semibold shrink-0">
                      {area.areaName}{' '}
                      <span className="text-slate-500 font-normal">({area.gymName})</span>
                    </div>
                    <div className="flex-1 h-2 bg-carbon/80 rounded-full overflow-hidden">
                      <GrowBar
                        direction="x"
                        delayMs={100 + idx * 50}
                        className="h-full rounded-full"
                        style={{ width: `${widthPct}%`, backgroundColor: accentColor }}
                      />
                    </div>
                    <span className="w-16 text-right font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                      {area.tries}t · {area.sends}s
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </WrappedReveal>

        {/* 08. SESSION RHYTHM */}
        <WrappedReveal as="article" className="ds-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400/90">
                08 • Session Rhythm
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                {sessionRhythm.rhythmHeadline || 'Session Rhythm'}
              </h2>
            </div>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border bg-amber-500/15 border-amber-400/30 text-amber-400 shrink-0">
              <Clock className="w-4 h-4" />
            </div>
          </div>

          {/* 7-Day Vertical Bar Chart */}
          <div className="bg-carbon/60 border border-white/[0.06] rounded-2xl p-4">
            <div className="grid grid-cols-7 gap-2 items-end h-28">
              {sessionRhythm.weekdayBreakdown.map((day, idx) => {
                const isFav = sessionRhythm.favouriteDay?.dayIndex === day.dayIndex;
                const heightPct =
                  day.sessions > 0 ? Math.max(16, Math.round((day.sessions / maxWeekdaySessions) * 100)) : 6;
                return (
                  <div key={day.shortName} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="font-mono text-[10px] font-bold text-slate-400 tabular-nums">
                      {day.sessions > 0 ? day.sessions : ''}
                    </span>
                    <div className="w-full flex items-end justify-center flex-1">
                      <GrowBar
                        direction="y"
                        delayMs={60 + idx * 45}
                        durationMs={600}
                        className="w-full max-w-[28px] rounded-t-lg"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: isFav
                            ? accentColor
                            : day.sessions > 0
                            ? 'rgba(148, 163, 184, 0.35)'
                            : 'rgba(255, 255, 255, 0.06)'
                        }}
                      />
                    </div>
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        isFav ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {day.shortName}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Time-of-Day Vibe */}
          {sessionRhythm.timeOfDayVibe && (
            <div className="bg-surface-elevated border border-white/[0.07] rounded-2xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    Time-of-Day Vibe
                  </div>
                  <div className="text-base sm:text-lg font-extrabold text-white mt-0.5">
                    {sessionRhythm.timeOfDayVibe.title}
                  </div>
                  <div className="text-xs text-slate-400">
                    {sessionRhythm.timeOfDayVibe.subtitle} ({sessionRhythm.timeOfDayVibe.rangeLabel})
                  </div>
                </div>
                <div className="font-mono text-xl font-black text-amber-300 tabular-nums">
                  <AnimatedNumber value={sessionRhythm.timeOfDayVibe.sharePct} suffix="%" delayMs={120} />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {sessionRhythm.timeBuckets.map((b) => {
                  const isTop = b.bucket === sessionRhythm.timeOfDayVibe?.bucket;
                  return (
                    <div
                      key={b.bucket}
                      className={`rounded-xl px-2 py-2 text-center border ${
                        isTop
                          ? 'bg-amber-500/15 border-amber-400/35'
                          : 'bg-carbon/60 border-white/[0.05]'
                      }`}
                    >
                      <div className="font-mono text-xs font-bold text-white tabular-nums">
                        {b.sharePct}%
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">{b.label}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </WrappedReveal>

        {/* 09. FLASH VS. GRINDER SPLIT */}
        <WrappedReveal as="article" className="ds-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400/90">
                09 • Style Split
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                Flash vs. Grinder Split
              </h2>
            </div>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border bg-amber-500/15 border-amber-400/30 text-amber-400 shrink-0">
              <Gauge className="w-4 h-4" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap bg-surface-elevated border border-white/[0.07] rounded-2xl p-4">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                Climbing Archetype
              </span>
              <div className="text-lg sm:text-xl font-black text-white mt-0.5">
                {flashVsGrinder.archetype}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{flashVsGrinder.archetypeSubtitle}</p>
            </div>
            <div className="bg-carbon/75 border border-white/[0.08] rounded-xl px-3.5 py-2 text-center">
              <div className="text-[10px] font-mono uppercase text-slate-400">Avg / Send</div>
              <div className="font-mono text-xl font-black text-white tabular-nums">
                <AnimatedNumber value={flashVsGrinder.avgAttemptsPerSend} decimals={1} />
                <span className="text-xs text-slate-400 ml-0.5">t</span>
              </div>
            </div>
          </div>

          {/* Stacked Proportion Bar */}
          {flashVsGrinder.totalSends > 0 && (
            <div className="flex flex-col gap-2.5">
              <div className="h-4 rounded-full overflow-hidden bg-carbon/80">
                <GrowBar direction="x" delayMs={80} durationMs={720} className="flex h-full w-full gap-0.5">
                  {flashVsGrinder.flashPct > 0 && (
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${flashVsGrinder.flashPct}%` }}
                      title={`Flashes: ${flashVsGrinder.flashPct}%`}
                    />
                  )}
                  {flashVsGrinder.quickSendPct > 0 && (
                    <div
                      className="h-full bg-emerald-400"
                      style={{ width: `${flashVsGrinder.quickSendPct}%` }}
                      title={`Quick Sends (2–3t): ${flashVsGrinder.quickSendPct}%`}
                    />
                  )}
                  {flashVsGrinder.grinderPct > 0 && (
                    <div
                      className="h-full bg-sky-400"
                      style={{ width: `${flashVsGrinder.grinderPct}%` }}
                      title={`Grinders (4+t): ${flashVsGrinder.grinderPct}%`}
                    />
                  )}
                </GrowBar>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="bg-carbon/60 border border-white/[0.06] rounded-xl p-2.5">
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                    <Zap className="w-3 h-3" />
                    Flash (1t)
                  </div>
                  <div className="font-mono text-lg font-black text-white tabular-nums mt-0.5">
                    <AnimatedNumber value={flashVsGrinder.flashPct} suffix="%" delayMs={60} />
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {flashVsGrinder.flashes} {flashVsGrinder.flashes === 1 ? 'send' : 'sends'}
                  </div>
                </div>

                <div className="bg-carbon/60 border border-white/[0.06] rounded-xl p-2.5">
                  <div className="text-[11px] font-semibold text-emerald-300">Quick (2–3t)</div>
                  <div className="font-mono text-lg font-black text-white tabular-nums mt-0.5">
                    <AnimatedNumber value={flashVsGrinder.quickSendPct} suffix="%" delayMs={120} />
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {flashVsGrinder.quickSends} {flashVsGrinder.quickSends === 1 ? 'send' : 'sends'}
                  </div>
                </div>

                <div className="bg-carbon/60 border border-white/[0.06] rounded-xl p-2.5">
                  <div className="text-[11px] font-semibold text-sky-300">Grind (4+t)</div>
                  <div className="font-mono text-lg font-black text-white tabular-nums mt-0.5">
                    <AnimatedNumber value={flashVsGrinder.grinderPct} suffix="%" delayMs={180} />
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {flashVsGrinder.grinderSends} {flashVsGrinder.grinderSends === 1 ? 'send' : 'sends'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </WrappedReveal>
      </div>
    );
  }
);

WrappedDnaSection.displayName = 'WrappedDnaSection';
