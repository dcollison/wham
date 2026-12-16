import React from 'react';
import {
  Archive,
  ChevronRight,
  HeartCrack,
  MountainSnow,
  Swords,
  Users
} from 'lucide-react';
import { Boulder } from '../../types';
import { WrappedData } from '../../lib/wrappedEngine';
import { HoldBadge } from '../boulders/HoldBadge';
import { ClimberAvatar } from '../ClimberAvatar';
import { AnimatedNumber, GrowBar, WrappedReveal } from './wrappedMotion';

export interface WrappedWildAndSocialSectionProps {
  data: WrappedData;
  accentColor: string;
  onSelectBoulder?: (boulder: Boulder) => void;
}

export const WrappedWildAndSocialSection: React.FC<WrappedWildAndSocialSectionProps> = React.memo(
  ({ data, accentColor, onSelectBoulder }) => {
    const { mode, nemesisAndHeartbreaker, verticalHeight, climbingTwin } = data;
    const isCrew = mode === 'crew';
    const { nemesis, crewCombinedNemesis, heartbreaker } = nemesisAndHeartbreaker;

    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        {/* Section Divider Heading */}
        <WrappedReveal className="flex items-center gap-3 pt-2">
          <div className="h-px flex-1 bg-white/[0.08]" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
            Wild Stats & Crew Dynamics
          </span>
          <div className="h-px flex-1 bg-white/[0.08]" />
        </WrappedReveal>

        {/* 10. THE ULTIMATE NEMESIS & HEARTBREAKER (3.10) */}
        <WrappedReveal as="article" className="ds-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400/90">
                10 • Project Battles
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                {isCrew ? 'Crew Nemesis & Heartbreaker' : 'The Ultimate Nemesis'}
              </h2>
            </div>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border bg-rose-500/15 border-rose-400/30 text-rose-400 shrink-0">
              <Swords className="w-4 h-4" />
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {/* Nemesis Sent */}
            {nemesis ? (
              <button
                type="button"
                disabled={!onSelectBoulder}
                onClick={() => onSelectBoulder?.(nemesis.boulder)}
                className="w-full text-left bg-surface-elevated border border-amber-400/25 hover:border-amber-400/50 rounded-2xl p-4 flex flex-col gap-2.5 transition-colors active-press disabled:cursor-default"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Biggest Project Conquered
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                    <span className="font-mono text-sm font-black text-amber-300 tabular-nums">
                      {nemesis.attemptCount} tries
                    </span>
                    {onSelectBoulder && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <HoldBadge
                    color={nemesis.boulder.hold_colour}
                    grade={nemesis.boulder.grade}
                    size="sm"
                  />
                  <span className="text-xs font-semibold text-slate-200">
                    {nemesis.gymName} • {nemesis.areaName}
                  </span>
                </div>

                <p className="text-xs text-slate-400">
                  {isCrew && nemesis.climber
                    ? `${nemesis.climber.display_name} refused to quit and finally sent it on try #${nemesis.attemptCount}.`
                    : `Took ${nemesis.attemptCount} tries, shredded tips, and pure stubbornness — and you sent it.`}
                </p>

                {isCrew && nemesis.climber && (
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                    <ClimberAvatar profile={nemesis.climber} size="xs" />
                    <span className="font-bold">{nemesis.climber.display_name}</span>
                  </div>
                )}
              </button>
            ) : data.yearInNumbers.totalSends > 0 ? (
              <div className="bg-emerald-950/25 border border-emerald-500/25 rounded-2xl p-4">
                <div className="text-sm font-extrabold text-emerald-300">
                  Zero Nemeses — Flashed Everything!
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Every single send went down on the very first try. Pure clinical precision.
                </p>
              </div>
            ) : null}

            {/* Crew Combined Nemesis (if different boulder from single-climber nemesis) */}
            {isCrew &&
              crewCombinedNemesis &&
              crewCombinedNemesis.boulder.id !== nemesis?.boulder.id && (
                <button
                  type="button"
                  disabled={!onSelectBoulder}
                  onClick={() => onSelectBoulder?.(crewCombinedNemesis.boulder)}
                  className="w-full text-left bg-carbon/60 border border-white/[0.08] hover:border-white/[0.18] rounded-2xl p-3.5 flex items-center justify-between gap-3 transition-colors active-press disabled:cursor-default"
                >
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Most Combined Crew Tries
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <HoldBadge
                        color={crewCombinedNemesis.boulder.hold_colour}
                        grade={crewCombinedNemesis.boulder.grade}
                        size="sm"
                      />
                      <span className="text-xs text-slate-300 truncate">
                        {crewCombinedNemesis.gymName} • {crewCombinedNemesis.areaName}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-base font-black text-white tabular-nums">
                      {crewCombinedNemesis.totalTries} tries
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {crewCombinedNemesis.climbersSent} sent
                    </div>
                  </div>
                </button>
              )}

            {/* Heartbreaker (Unsent) */}
            {heartbreaker && (
              <button
                type="button"
                disabled={!onSelectBoulder}
                onClick={() => onSelectBoulder?.(heartbreaker.boulder)}
                className="w-full text-left bg-rose-950/25 border border-rose-500/30 hover:border-rose-400/55 rounded-2xl p-4 flex flex-col gap-2.5 transition-colors active-press disabled:cursor-default"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                    <HeartCrack className="w-3.5 h-3.5 shrink-0" />
                    The Heartbreaker
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                    <span className="font-mono text-sm font-black text-rose-300 tabular-nums">
                      {heartbreaker.attemptCount}{' '}
                      {heartbreaker.attemptCount === 1 ? 'try' : 'tries'} ·{' '}
                      {isCrew && !heartbreaker.wasCompletelyUnsentByCrew ? 'Failed' : 'Unsent'}
                    </span>
                    {onSelectBoulder && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <HoldBadge
                    color={heartbreaker.boulder.hold_colour}
                    grade={heartbreaker.boulder.grade}
                    size="sm"
                  />
                  <span className="text-xs font-semibold text-slate-200">
                    {heartbreaker.gymName} • {heartbreaker.areaName}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {heartbreaker.isArchived ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/35 text-[11px] font-bold text-rose-200">
                      <Archive className="w-3 h-3 shrink-0" />
                      {isCrew && !heartbreaker.wasCompletelyUnsentByCrew
                        ? `Stripped with ${heartbreaker.climbersTriedCount} ${heartbreaker.climbersTriedCount === 1 ? 'climber' : 'climbers'} still shut down`
                        : `Stripped before ${isCrew ? 'the crew' : 'you'} could finish it`}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">
                      {isCrew && !heartbreaker.wasCompletelyUnsentByCrew
                        ? `Still on the wall — shut down ${heartbreaker.climbersTriedCount} ${heartbreaker.climbersTriedCount === 1 ? 'climber' : 'climbers'} despite crew sends.`
                        : `Still on the wall — unfinished business waiting for revenge${
                            isCrew && heartbreaker.climbersTriedCount > 1
                              ? ` (${heartbreaker.climbersTriedCount} climbers shut down).`
                              : '.'
                          }`}
                    </span>
                  )}
                </div>
              </button>
            )}
          </div>
        </WrappedReveal>

        {/* 11. VERTICAL HEIGHT CLIMBED (3.11) */}
        <WrappedReveal as="article" className="ds-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400/90">
                11 • Vertical Meters
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                {isCrew ? 'Crew Vertical Height Climbed' : 'Vertical Height Climbed'}
              </h2>
            </div>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border bg-sky-500/15 border-sky-400/30 text-sky-400 shrink-0">
              <MountainSnow className="w-4 h-4" />
            </div>
          </div>

          <div
            className="rounded-2xl border p-4 sm:p-5 flex flex-col gap-1.5"
            style={{
              background: `linear-gradient(135deg, rgba(56, 189, 248, 0.12) 0%, rgba(17, 20, 29, 0.96) 65%)`,
              borderColor: 'rgba(56, 189, 248, 0.25)'
            }}
          >
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="font-mono text-4xl sm:text-5xl font-black text-white tabular-nums tracking-tight">
                <AnimatedNumber
                  value={verticalHeight.totalMeters}
                  prefix="~"
                  suffix="m"
                  smartDecimal
                  durationMs={860}
                />
              </span>
              <span className="font-mono text-xs font-bold text-sky-300">
                ({verticalHeight.totalSends.toLocaleString()} sends × {verticalHeight.metersPerBoulder}m)
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              {verticalHeight.headlineComparison}
            </p>
          </div>

          {/* Landmark Comparison Bars */}
          <div className="flex flex-col gap-2.5">
            {verticalHeight.landmarks.map((lm, idx) => {
              const barPct = Math.min(100, Math.max(lm.pct > 0 ? 4 : 0, Math.round(lm.pct)));
              const cleared = lm.multiple >= 1;
              return (
                <div key={lm.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200">
                      {lm.name}{' '}
                      <span className="font-mono text-[11px] font-normal text-slate-500">
                        ({lm.heightMeters.toLocaleString()}m)
                      </span>
                    </span>
                    <span
                      className={`font-mono text-xs font-black tabular-nums ${
                        cleared ? 'text-amber-300' : 'text-sky-300'
                      }`}
                    >
                      {lm.displayLabel}
                    </span>
                  </div>
                  <div className="h-2.5 bg-carbon/80 rounded-full overflow-hidden border border-white/[0.05]">
                    <GrowBar
                      direction="x"
                      delayMs={90 + idx * 70}
                      durationMs={680}
                      className="h-full rounded-full"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: cleared ? '#F59E0B' : '#38BDF8'
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </WrappedReveal>

        {/* 12. YOUR CLIMBING TWIN / CREW DYNAMICS (4.17) */}
        <WrappedReveal as="article" className="ds-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400/90">
                12 • Crew Chemistry
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                {isCrew ? 'Crew Chemistry & Top Duo' : 'Your Climbing Twin'}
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
              <Users className="w-4 h-4" />
            </div>
          </div>

          {!isCrew ? (
            climbingTwin.topTwin ? (
              <>
                <div
                  className="rounded-2xl border p-4 flex items-center gap-3.5"
                  style={{
                    backgroundColor: `${climbingTwin.topTwin.climber.accent_color || accentColor}14`,
                    borderColor: `${climbingTwin.topTwin.climber.accent_color || accentColor}40`
                  }}
                >
                  <ClimberAvatar profile={climbingTwin.topTwin.climber} size="lg" showBorderRing />
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      #1 Climbing Twin
                    </div>
                    <div className="text-xl font-black text-white truncate mt-0.5">
                      {climbingTwin.topTwin.climber.display_name}
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      <span className="font-mono font-bold text-white">
                        {climbingTwin.topTwin.sharedBouldersSent}
                      </span>{' '}
                      identical boulders sent ({climbingTwin.topTwin.boulderOverlapPct}% overlap) ·{' '}
                      <span className="font-mono font-bold text-white">
                        {climbingTwin.topTwin.sharedSessionDays}
                      </span>{' '}
                      shared {climbingTwin.topTwin.sharedSessionDays === 1 ? 'session' : 'sessions'}
                    </p>
                  </div>
                </div>

                {climbingTwin.allMatches.length > 1 && (
                  <div className="flex flex-col gap-2">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Rest of the Crew
                    </div>
                    {climbingTwin.allMatches.slice(1).map((m) => (
                      <div
                        key={m.climber.id}
                        className="flex items-center justify-between gap-2 bg-carbon/60 border border-white/[0.06] rounded-xl px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ClimberAvatar profile={m.climber} size="xs" />
                          <span className="text-xs font-bold text-slate-200 truncate">
                            {m.climber.display_name}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-300 tabular-nums shrink-0">
                          {m.sharedBouldersSent} shared · {m.sharedSessionDays}d together
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-400">
                No overlapping sends or shared sessions with crewmates yet.
              </p>
            )
          ) : (
            <div className="flex flex-col gap-3">
              {climbingTwin.inseparableDuo ? (
                <div className="bg-surface-elevated border border-amber-400/30 rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-center -space-x-2 shrink-0">
                      <div className="rounded-full ring-2 ring-surface-elevated">
                        <ClimberAvatar profile={climbingTwin.inseparableDuo.climberA} size="md" />
                      </div>
                      <div className="rounded-full ring-2 ring-surface-elevated">
                        <ClimberAvatar profile={climbingTwin.inseparableDuo.climberB} size="md" />
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        Inseparable Climbing Twins
                      </div>
                      <div className="text-base sm:text-lg font-black text-white truncate">
                        {climbingTwin.inseparableDuo.climberA.display_name} &amp;{' '}
                        {climbingTwin.inseparableDuo.climberB.display_name}
                      </div>
                      <div className="text-xs text-slate-300">
                        {climbingTwin.inseparableDuo.sharedBouldersSent} identical boulders sent ·{' '}
                        {climbingTwin.inseparableDuo.sharedSessionDays} shared session days
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-400">
                  Log shared boulders across crewmates to reveal the inseparable duo.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-carbon/60 border border-white/[0.06] rounded-2xl p-3.5">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Full-Crew Sessions
                  </div>
                  <div className="font-mono text-2xl font-black text-white tabular-nums mt-1">
                    <AnimatedNumber value={climbingTwin.fullCrewSessionDays} />
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Days with {climbingTwin.crewThresholdForFullSession}+ crew members climbing together
                  </div>
                </div>

                {climbingTwin.mostPopularBoulder && (
                  <button
                    type="button"
                    disabled={!onSelectBoulder}
                    onClick={() => onSelectBoulder?.(climbingTwin.mostPopularBoulder!.boulder)}
                    className="text-left bg-carbon/60 border border-white/[0.06] hover:border-white/[0.18] rounded-2xl p-3.5 flex flex-col gap-1.5 transition-colors active-press disabled:cursor-default"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                        Crowd Favourite Send
                      </span>
                      {onSelectBoulder && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <HoldBadge
                        color={climbingTwin.mostPopularBoulder.boulder.hold_colour}
                        grade={climbingTwin.mostPopularBoulder.boulder.grade}
                        size="sm"
                      />
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      Sent by {climbingTwin.mostPopularBoulder.climbersSent.length} crew ·{' '}
                      {climbingTwin.mostPopularBoulder.gymName} •{' '}
                      {climbingTwin.mostPopularBoulder.areaName}
                    </div>
                  </button>
                )}
              </div>
            </div>
          )}
        </WrappedReveal>
      </div>
    );
  }
);

WrappedWildAndSocialSection.displayName = 'WrappedWildAndSocialSection';
