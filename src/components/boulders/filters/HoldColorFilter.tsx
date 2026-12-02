import React from 'react';
import { HoldSwatch } from '../HoldSwatch';

export interface HoldColorFilterProps {
  availableColours: string[];
  colourCounts: Record<string, number>;
  selectedColour: string | null;
  activeColor: string;
  onSelectColour: (colour: string | null) => void;
}

const HoldColorFilterComponent: React.FC<HoldColorFilterProps> = ({
  availableColours,
  colourCounts,
  selectedColour,
  activeColor,
  onSelectColour
}) => {
  if (availableColours.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="ds-label">Hold Colour</span>
        {selectedColour && (
          <button
            type="button"
            onClick={() => onSelectColour(null)}
            className="min-h-[36px] px-2 text-xs text-slate-400 hover:text-white transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => onSelectColour(null)}
          aria-pressed={selectedColour === null}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors border active-press ${
            selectedColour === null
              ? 'bg-surface-high text-white border-white/[0.16] shadow-sm'
              : 'bg-carbon text-slate-300 border-white/[0.08] hover:text-white'
          }`}
        >
          All Holds
        </button>

        {availableColours.map((col) => {
          const isSelected = selectedColour?.toLowerCase() === col.toLowerCase();
          const count = colourCounts[col] || 0;
          return (
            <button
              key={col}
              type="button"
              onClick={() => onSelectColour(isSelected ? null : col)}
              aria-pressed={isSelected}
              className={`min-h-[44px] flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors border active-press ${
                isSelected
                  ? 'bg-surface-high text-white shadow-sm'
                  : 'bg-carbon text-slate-300 border-white/[0.08] hover:text-white'
              }`}
              style={isSelected ? { borderColor: activeColor } : undefined}
            >
              <HoldSwatch color={col} size="sm" />
              <span>{col}</span>
              <span className="text-[11px] text-slate-400 font-mono tabular-nums">({count})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const HoldColorFilter = React.memo(HoldColorFilterComponent);
