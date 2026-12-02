import React from 'react';
import { Calendar } from 'lucide-react';

export function getTodayIsoDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getLocalDateFromIso(isoString?: string): string {
  if (!isoString) return getTodayIsoDate();
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return getTodayIsoDate();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getYesterdayIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface QuickLogDateRowProps {
  logDate: string;
  showDatePicker: boolean;
  accentColor: string;
  onChangeDate: (date: string) => void;
  onToggleDatePicker: (show: boolean) => void;
  disabled?: boolean;
}

export const QuickLogDateRow: React.FC<QuickLogDateRowProps> = React.memo(({
  logDate,
  showDatePicker,
  accentColor,
  onChangeDate,
  onToggleDatePicker,
  disabled = false
}) => {
  const todayStr = getTodayIsoDate();
  const yesterdayStr = getYesterdayIsoDate();
  const isToday = logDate === todayStr;
  const isYesterday = logDate === yesterdayStr;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-surface-elevated border border-white/[0.07] text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <Calendar className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
          <span className="font-semibold">Date</span>
          <span className="font-mono tabular-nums font-bold" style={{ color: accentColor }}>
            {isToday ? 'Today' : isYesterday ? 'Yesterday' : logDate}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onChangeDate(todayStr);
              onToggleDatePicker(false);
            }}
            style={isToday ? { backgroundColor: accentColor, color: '#000000' } : undefined}
            className={`min-h-[38px] px-3 py-1 rounded-full text-[11px] font-bold transition-colors active-press disabled:opacity-50 ${
              isToday ? 'shadow' : 'bg-surface-high text-slate-300 hover:text-white'
            }`}
          >
            Today
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onChangeDate(yesterdayStr);
              onToggleDatePicker(false);
            }}
            style={isYesterday ? { backgroundColor: accentColor, color: '#000000' } : undefined}
            className={`min-h-[38px] px-3 py-1 rounded-full text-[11px] font-bold transition-colors active-press disabled:opacity-50 ${
              isYesterday ? 'shadow' : 'bg-surface-high text-slate-300 hover:text-white'
            }`}
          >
            Yesterday
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => onToggleDatePicker(!showDatePicker)}
            className={`min-h-[38px] px-3 py-1 rounded-full text-[11px] font-bold transition-colors active-press disabled:opacity-50 ${
              showDatePicker
                ? 'bg-surface-higher text-white'
                : 'bg-surface-high text-slate-300 hover:text-white'
            }`}
          >
            Custom
          </button>
        </div>
      </div>

      {showDatePicker && (
        <div className="p-3.5 rounded-xl bg-surface-elevated border border-white/[0.08] flex items-center justify-between gap-2 animate-fadeIn">
          <label className="text-xs text-slate-300 font-medium" htmlFor="quicklog-custom-date">
            Choose Date
          </label>
          <input
            id="quicklog-custom-date"
            type="date"
            disabled={disabled}
            value={logDate}
            onChange={(e) => onChangeDate(e.target.value)}
            className="ds-input min-h-[44px] w-auto text-xs rounded-full px-4 py-1.5 font-mono tabular-nums"
          />
        </div>
      )}
    </div>
  );
});

QuickLogDateRow.displayName = 'QuickLogDateRow';
