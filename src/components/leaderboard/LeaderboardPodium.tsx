import React from 'react';
import { Crown } from 'lucide-react';
import { Profile } from '../../types';
import { ClimberAvatar } from '../ClimberAvatar';

export interface PodiumMetric {
  label: string;
  value: string | number;
  valueClassName?: string;
}

export interface PodiumEntry {
  climber: Profile;
  rank: number;
  points: number;
  pointsUnit?: string;
  metrics: PodiumMetric[];
}

export interface LeaderboardPodiumProps {
  entries: PodiumEntry[];
}

interface PodiumCardProps {
  entry: PodiumEntry;
  slot: 1 | 2 | 3;
}

const PodiumCard: React.FC<PodiumCardProps> = React.memo(({ entry, slot }) => {
  const isFirst = slot === 1;
  const isSecond = slot === 2;

  const orderClass = isFirst
    ? 'order-1 sm:order-2'
    : isSecond
    ? 'order-2 sm:order-1'
    : 'order-3 sm:order-3';

  const cardClass = isFirst
    ? 'bg-surface border-2 border-amber-400/70 rounded-3xl p-4 sm:p-5 hover:border-amber-400'
    : isSecond
    ? 'ds-card p-4 hover:border-white/[0.16]'
    : 'ds-card border-amber-700/40 p-4 hover:border-amber-600/60';

  const pointsBoxClass = isFirst
    ? 'bg-amber-500/15 border border-amber-400/35 p-3.5'
    : 'bg-surface-elevated p-3';

  const pointsTextClass = isFirst
    ? 'text-2xl sm:text-3xl text-amber-300'
    : isSecond
    ? 'text-xl sm:text-2xl text-slate-100'
    : 'text-xl sm:text-2xl text-amber-200';

  const metricColsClass =
    entry.metrics.length >= 3 ? 'grid-cols-3' : 'grid-cols-2';

  return (
    <div
      className={`${orderClass} ${cardClass} flex flex-col items-center text-center gap-3 transition-colors motion-reduce:transition-none min-w-0`}
    >
      <div className="relative">
        {isFirst ? (
          <div
            className="w-8 h-8 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center font-mono tabular-nums font-black text-sm absolute -top-2 -left-2 z-10"
            aria-label={`Rank ${entry.rank}`}
          >
            <Crown className="w-4 h-4 fill-slate-950" />
          </div>
        ) : (
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center font-mono tabular-nums font-black text-xs absolute -top-1.5 -left-1.5 z-10 shadow-md ${
              isSecond
                ? 'bg-surface-higher border border-white/30 text-slate-100'
                : 'bg-amber-800 border border-amber-500 text-amber-100'
            }`}
            aria-label={`Rank ${entry.rank}`}
          >
            {entry.rank}
          </div>
        )}
        <ClimberAvatar
          profile={entry.climber}
          size={isFirst ? 'xl' : 'lg'}
          showBorderRing
        />
      </div>

      <span
        className={`${
          isFirst ? 'text-base font-black text-amber-300' : 'text-sm font-bold text-white'
        } truncate max-w-full`}
      >
        {entry.climber.display_name}
      </span>

      <div className={`w-full rounded-lg flex flex-col items-center ${pointsBoxClass}`}>
        <span
          className={`font-black font-mono tabular-nums leading-none ${pointsTextClass}`}
        >
          {entry.points.toLocaleString()}
        </span>
        <span
          className={`text-[11px] font-mono tabular-nums mt-1 ${
            isFirst ? 'text-amber-200 font-semibold' : 'text-slate-400 font-medium'
          }`}
        >
          {entry.pointsUnit || 'pts'}
        </span>
      </div>

      {entry.metrics.length > 0 && (
        <div className={`grid ${metricColsClass} gap-1.5 w-full text-xs`}>
          {entry.metrics.map((metric) => (
            <div
              key={metric.label}
              className={`${
                isFirst ? 'bg-surface-elevated px-1' : 'bg-surface-elevated/70 px-1.5'
              } rounded-lg py-1.5 text-center min-w-0`}
            >
              <span className="text-slate-400 block text-[10px] uppercase truncate">
                {metric.label}
              </span>
              <strong
                className={`font-mono tabular-nums font-bold block truncate ${
                  metric.valueClassName || 'text-white'
                }`}
              >
                {metric.value}
              </strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
PodiumCard.displayName = 'PodiumCard';

export const LeaderboardPodium: React.FC<LeaderboardPodiumProps> = React.memo(
  ({ entries }) => {
    if (entries.length === 0) return null;

    const first = entries[0];
    const second = entries[1];
    const third = entries[2];

    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end pt-2">
        {second && <PodiumCard entry={second} slot={2} />}
        {first && <PodiumCard entry={first} slot={1} />}
        {third && <PodiumCard entry={third} slot={3} />}
      </div>
    );
  }
);
LeaderboardPodium.displayName = 'LeaderboardPodium';
