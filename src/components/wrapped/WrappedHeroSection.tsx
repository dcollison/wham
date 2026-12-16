import React from 'react';
import { Calendar, Flame, Share2, Sparkles, TrendingUp, Zap } from 'lucide-react';
import { Profile } from '../../types';
import { WrappedData } from '../../lib/wrappedEngine';
import { ClimberAvatar } from '../ClimberAvatar';
import { AnimatedNumber, WrappedReveal } from './wrappedMotion';

export interface WrappedHeroSectionProps {
  data: WrappedData;
  climbers: Profile[];
  accentColor: string;
  onOpenStoryExport?: () => void;
}

export const WrappedHeroSection: React.FC<WrappedHeroSectionProps> = React.memo(
  ({ data, climbers, accentColor, onOpenStoryExport }) => {
    const { mode, climber, yearInNumbers } = data;
    const isCrew = mode === 'crew';
    const subjectName = isCrew ? 'The Crew' : climber?.display_name || 'Climber';

    return (
      <section className="flex flex-col gap-5">
        {/* Editorial Hero Banner */}
        <WrappedReveal
          immediate
          className="relative overflow-hidden ds-card p-5 sm:p-6 border"
          style={{
            borderColor: `${accentColor}40`,
            background: `linear-gradient(135deg, ${accentColor}1c 0%, rgba(17, 20, 29, 0.98) 46%, rgba(11, 14, 22, 0.98) 100%)`
          }}
        >
          {/* Subtle architectural corner glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl opacity-25"
            style={{ backgroundColor: accentColor }}
          />

          <div className="relative flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-mono font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: `${accentColor}18`,
                  borderColor: `${accentColor}45`,
                  color: accentColor
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Wham Wrapped</span>
              </div>

              {yearInNumbers.activeSpanLabel && (
                <span className="font-mono text-[11px] font-bold text-slate-400 tracking-wide">
                  {yearInNumbers.activeSpanLabel}
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
                {isCrew ? (
                  <div className="flex items-center -space-x-2 shrink-0">
                    {climbers.slice(0, 5).map((c) => (
                      <div
                        key={c.id}
                        className="rounded-full ring-2 ring-surface"
                      >
                        <ClimberAvatar profile={c} size="sm" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <ClimberAvatar profile={climber} size="lg" showBorderRing />
                )}

                <div className="min-w-0 flex-1">
                  <h1 className="text-xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight break-words">
                    {isCrew ? 'Crew Season Recap' : `${subjectName}'s Wrapped`}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1">
                    {isCrew
                      ? `${yearInNumbers.activeClimbersCount} active climbers · ${yearInNumbers.uniqueBouldersSent} distinct boulders conquered`
                      : `${yearInNumbers.sessionDaysCount} session ${yearInNumbers.sessionDaysCount === 1 ? 'day' : 'days'} logged across the Wham era`}
                  </p>
                </div>
              </div>

              {onOpenStoryExport && (
                <button
                  type="button"
                  onClick={onOpenStoryExport}
                  style={{
                    backgroundColor: `${accentColor}20`,
                    borderColor: `${accentColor}55`,
                    color: accentColor
                  }}
                  className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-full border font-bold text-xs transition-all hover:brightness-110 active-press shrink-0"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Share Story</span>
                </button>
              )}
            </div>
          </div>
        </WrappedReveal>

        {/* 01. YOUR YEAR IN NUMBERS */}
        <WrappedReveal as="article" delayMs={60} className="ds-card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400/90">
                01 • {isCrew ? 'Crew Headline' : 'The Headlines'}
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                {isCrew ? 'The Crew in Numbers' : 'Your Season in Numbers'}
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
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-surface-elevated border border-white/[0.06] rounded-2xl p-3.5 sm:p-4">
              <span className="text-[11px] font-semibold text-slate-400">Total Sends</span>
              <div className="font-mono text-2xl sm:text-3xl font-black text-emerald-400 tabular-nums mt-1">
                <AnimatedNumber value={yearInNumbers.totalSends} />
              </div>
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                {isCrew
                  ? `${yearInNumbers.uniqueBouldersSent.toLocaleString()} unique problems`
                  : `${yearInNumbers.totalAttemptsLogged.toLocaleString()} climbs logged`}
              </span>
            </div>

            <div className="bg-surface-elevated border border-white/[0.06] rounded-2xl p-3.5 sm:p-4">
              <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                <Zap className="w-3 h-3 text-amber-400" />
                Flashes
              </span>
              <div className="font-mono text-2xl sm:text-3xl font-black text-amber-400 tabular-nums mt-1">
                <AnimatedNumber value={yearInNumbers.totalFlashes} delayMs={60} />
              </div>
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                {yearInNumbers.totalSends > 0
                  ? `${Math.round((yearInNumbers.totalFlashes / yearInNumbers.totalSends) * 100)}% of all sends`
                  : 'First-go tops'}
              </span>
            </div>

            <div className="bg-surface-elevated border border-white/[0.06] rounded-2xl p-3.5 sm:p-4">
              <span className="text-[11px] font-semibold text-slate-400">Tries Pulled</span>
              <div className="font-mono text-2xl sm:text-3xl font-black text-slate-100 tabular-nums mt-1">
                <AnimatedNumber value={yearInNumbers.totalTries} delayMs={120} />
              </div>
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                {yearInNumbers.sessionDaysCount > 0
                  ? `~${Math.round(yearInNumbers.totalTries / yearInNumbers.sessionDaysCount)} tries / session`
                  : 'Every pull counted'}
              </span>
            </div>

            <div className="bg-surface-elevated border border-white/[0.06] rounded-2xl p-3.5 sm:p-4">
              <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-sky-400" />
                Session Days
              </span>
              <div className="font-mono text-2xl sm:text-3xl font-black text-sky-400 tabular-nums mt-1">
                <AnimatedNumber value={yearInNumbers.sessionDaysCount} delayMs={180} />
              </div>
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                {yearInNumbers.sessionDaysCount > 0
                  ? `${(yearInNumbers.totalSends / yearInNumbers.sessionDaysCount).toFixed(1)} sends / day`
                  : 'Days on the mats'}
              </span>
            </div>
          </div>

          {/* Longest Weekly Streak Banner */}
          <div className="flex items-center justify-between gap-3 bg-amber-500/[0.08] border border-amber-400/25 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                <Flame className="w-4 h-4 text-amber-400" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">Longest Weekly Streak</div>
                <div className="text-[11px] text-slate-400">
                  {isCrew
                    ? 'Consecutive weeks with the crew on the wall'
                    : 'Consecutive weeks climbing without missing a beat'}
                </div>
              </div>
            </div>
            <div className="font-mono text-lg sm:text-xl font-black text-amber-300 tabular-nums shrink-0">
              <AnimatedNumber value={yearInNumbers.longestWeeklyStreak} delayMs={200} />{' '}
              <span className="text-xs font-bold text-amber-200/80">
                {yearInNumbers.longestWeeklyStreak === 1 ? 'wk' : 'wks'}
              </span>
            </div>
          </div>
        </WrappedReveal>
      </section>
    );
  }
);

WrappedHeroSection.displayName = 'WrappedHeroSection';
