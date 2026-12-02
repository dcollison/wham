import React from 'react';
import { HOLD_COLORS, normalizeHoldColor } from '../../../types';
import { HoldSwatch } from '../HoldSwatch';

export interface HoldColorPickerProps {
  value: string;
  onChange: (colorName: string) => void;
  activeColor?: string;
  /** Highlight selected button border with the hold's own hex color instead of activeColor. */
  useHoldHexForBorder?: boolean;
  label?: string;
  labelRight?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export const HoldColorPicker: React.FC<HoldColorPickerProps> = React.memo(({
  value,
  onChange,
  activeColor = '#F59E0B',
  useHoldHexForBorder = false,
  label = 'Hold Colour',
  labelRight,
  disabled = false,
  className = ''
}) => {
  const normalizedValue = normalizeHoldColor(value);

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {(label || labelRight) && (
        <div className="flex items-center justify-between gap-2">
          {label ? <span className="ds-label">{label}</span> : <span />}
          {labelRight}
        </div>
      )}

      <div
        className="grid grid-cols-3 sm:grid-cols-5 gap-2"
        role="group"
        aria-label={label || 'Hold Colour'}
      >
        {Object.entries(HOLD_COLORS).map(([colorName, cfg]) => {
          const isSelected = normalizedValue === colorName;
          const borderHex = useHoldHexForBorder ? cfg.hex : activeColor;

          return (
            <button
              key={colorName}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => onChange(colorName)}
              style={
                isSelected
                  ? {
                      borderColor: borderHex,
                      boxShadow: `0 0 0 1px ${borderHex}55`
                    }
                  : undefined
              }
              className={`min-h-[44px] flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold transition-all active-press disabled:opacity-50 ${
                isSelected
                  ? 'bg-surface-high text-white'
                  : 'border-white/[0.08] bg-carbon text-slate-300 hover:border-white/[0.16] hover:text-white'
              }`}
            >
              <HoldSwatch color={colorName} size="sm" />
              <span className="truncate">{colorName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
});

HoldColorPicker.displayName = 'HoldColorPicker';
