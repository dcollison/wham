import React from 'react';
import { Grade, GRADES } from '../../../types';

export interface GradePickerProps {
  value: Grade;
  onChange: (grade: Grade) => void;
  activeColor?: string;
  label?: string;
  layout?: 'strip' | 'grid';
  disabled?: boolean;
  className?: string;
}

export const GradePicker: React.FC<GradePickerProps> = React.memo(({
  value,
  onChange,
  activeColor = '#F59E0B',
  label = 'Grade',
  layout = 'strip',
  disabled = false,
  className = ''
}) => {
  const containerClass =
    layout === 'grid'
      ? 'grid grid-cols-4 sm:grid-cols-6 gap-1.5'
      : 'flex gap-1.5 overflow-x-auto pb-1.5 scrollbar-thin';

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {label && <span className="ds-label">{label}</span>}

      <div className={containerClass} role="group" aria-label={label || 'Grade'}>
        {GRADES.map((g) => {
          const isSelected = value === g;
          return (
            <button
              key={g}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => onChange(g)}
              style={isSelected ? { backgroundColor: activeColor, color: '#000000' } : undefined}
              className={`min-h-[44px] ${
                layout === 'strip' ? 'min-w-[48px] px-3.5 rounded-full shrink-0' : 'px-2 rounded-lg'
              } font-mono tabular-nums text-xs font-bold flex items-center justify-center transition-all active-press disabled:opacity-50 ${
                isSelected
                  ? 'font-black shadow-md'
                  : 'bg-carbon border border-white/[0.08] text-slate-200 hover:bg-surface-high hover:border-white/[0.16]'
              }`}
            >
              {g}
            </button>
          );
        })}
      </div>
    </div>
  );
});

GradePicker.displayName = 'GradePicker';
