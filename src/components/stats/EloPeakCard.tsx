import React from 'react';
import { Award } from 'lucide-react';
import { Profile } from '../../types';
import { ClimberRating } from '../../lib/ratingEngine';
import { ClimberAvatar } from '../ClimberAvatar';
import { formatPeakDate } from './selectors';

interface EloFormBadgeProps {
  status: ClimberRating['formStatus'];
  sendsCount: number;
}

export const EloFormBadge: React.FC<EloFormBadgeProps> = React.memo(({ status, sendsCount }) => {
  switch (status) {
    case 'peak':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono tabular-nums whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
          Peak Form ({sendsCount}/15)
        </span>
      );
    case 'active':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30 font-mono tabular-nums whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
          Active Form ({sendsCount}/15)
        </span>
      );
    case 'calibrating':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono tabular-nums whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
          Calibrating ({sendsCount}/15)
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-high text-slate-300 border border-white/[0.1] font-mono tabular-nums whitespace-nowrap">
          Dormant (0/15)
        </span>
      );
  }
});

EloFormBadge.displayName = 'EloFormBadge';

interface EloPeakCardProps {
  climber?: Profile;
  rating: ClimberRating;
  activeColor: string;
}

export const EloPeakCard: React.FC<EloPeakCardProps> = React.memo(({ climber, rating, activeColor }) => {
  const peakDateLabel = formatPeakDate(rating.peakDate);
  const peakGradeLabel = rating.peakLevel?.shortGrade || rating.peakGradeEquivalent;

  return (
    <div className="rounded-xl bg-carbon border border-white/[0.07] overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {climber && <ClimberAvatar profile={climber} size="lg" />}
          <div className="min-w-0">
            <span className="font-bold text-white text-base block truncate">
              {climber?.display_name || 'Climber'}
            </span>
            <div className="text-xs font-semibold text-slate-200 mt-0.5 truncate">
              {rating.title}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {rating.subGradeDescription}
            </div>
          </div>
        </div>

        {/* Elo Score Metric */}
        <div className="flex sm:flex-col items-baseline sm:items-end justify-between border-t sm:border-t-0 pt-2.5 sm:pt-0 border-white/[0.06] shrink-0 gap-2">
          <span className="text-[11px] uppercase font-semibold tracking-wider text-slate-400">
            Wham Elo
          </span>
          <div className="flex flex-col items-end">
            <div className="flex items-baseline gap-1.5">
              <span
                className="font-mono tabular-nums text-3xl sm:text-4xl font-bold leading-none tracking-tight"
                style={{ color: activeColor }}
              >
                {rating.elo.toLocaleString()}
              </span>
              <span className="text-xs font-semibold text-slate-400">pts</span>
            </div>
            {rating.isProvisional && (
              <span className="text-[11px] text-amber-300 font-medium mt-0.5">
                Provisional rating
              </span>
            )}
          </div>
        </div>
      </div>

      {/* All-Time Peak Elo Sub-bar */}
      {rating.peakElo === null ? (
        <div className="px-4 py-2.5 border-t border-white/[0.06] bg-surface-elevated/40 flex items-center justify-between gap-2 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
            <Award className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>All-Time Peak</span>
          </span>
          <span>No sends logged yet</span>
        </div>
      ) : (
        <div className="px-4 py-2.5 border-t border-white/[0.06] bg-surface-elevated/40 space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                <Award
                  className={`w-3.5 h-3.5 shrink-0 ${
                    rating.isAtPeak ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                />
                <span>All-Time Peak</span>
              </span>

              {rating.isAtPeak ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Current Peak
                </span>
              ) : rating.eloDropFromPeak > 0 ? (
                <span className="font-mono tabular-nums text-[11px] font-semibold text-slate-400">
                  -{rating.eloDropFromPeak.toLocaleString()} pts from peak
                </span>
              ) : rating.sendsCount === 0 ? (
                <span className="text-[10px] font-medium text-slate-400">
                  Inactive 60d
                </span>
              ) : null}
            </div>

            <div className="flex items-baseline gap-1 shrink-0">
              <span
                className={`font-mono tabular-nums text-sm font-bold ${
                  rating.isAtPeak ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {rating.peakElo.toLocaleString()}
              </span>
              <span className="text-[11px] text-slate-400">pts</span>
              {rating.peakRawElo !== undefined && (
                <span
                  className="font-mono tabular-nums text-[10px] text-amber-300/80 ml-0.5"
                  title="Uncapped tournament score at peak before pyramid depth gating"
                >
                  (raw {rating.peakRawElo.toLocaleString()})
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-400">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              {peakGradeLabel && (
                <span className="font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded bg-surface-high text-slate-200 border border-white/[0.08]">
                  {peakGradeLabel}
                </span>
              )}
              {rating.peakTitle && (
                <span className="text-slate-300 font-medium truncate">
                  {rating.peakTitle}
                </span>
              )}
              {rating.peakIsProvisional && (
                <span className="text-[10px] text-amber-300/90 font-medium font-mono tabular-nums">
                  · Provisional ({rating.peakSendsCount}{' '}
                  {rating.peakSendsCount === 1 ? 'send' : 'sends'})
                </span>
              )}
            </div>

            {peakDateLabel && (
              <span className="font-mono tabular-nums text-[10px] text-slate-400 shrink-0">
                {peakDateLabel}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

EloPeakCard.displayName = 'EloPeakCard';
