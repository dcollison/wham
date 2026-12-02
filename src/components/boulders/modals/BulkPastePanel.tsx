import React from 'react';
import { Check, FileText, Sparkles } from 'lucide-react';

export interface BulkPastePanelProps {
  pasteText: string;
  pasteFeedback: { success: number; warnings: string[] } | null;
  activeColor: string;
  disabled?: boolean;
  onChangePasteText: (text: string) => void;
  onParse: () => void;
}

export const BulkPastePanel: React.FC<BulkPastePanelProps> = ({
  pasteText,
  pasteFeedback,
  activeColor,
  disabled = false,
  onChangePasteText,
  onParse
}) => {
  const lineCount = pasteText.split('\n').filter((l) => l.trim()).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="p-3.5 bg-surface-elevated rounded-xl border border-white/[0.08] text-xs text-slate-300 space-y-1">
        <p className="font-bold text-white flex items-center gap-1.5">
          <FileText className="w-4 h-4" style={{ color: activeColor }} />
          <span>Paste Setter Notes</span>
        </p>
        <p className="text-slate-400 text-xs">
          One boulder per line (e.g. Yellow V2 dyno). Extra words become beta notes.
        </p>
      </div>

      <textarea
        rows={6}
        value={pasteText}
        disabled={disabled}
        onChange={(e) => onChangePasteText(e.target.value)}
        placeholder={`Yellow V2\nBlue V3 Dyno\nGreen V1 Slab\nRed V4 Pinch problem\nBlack V6\nPurple V3 Heel hook`}
        className="w-full ds-input text-xs rounded-xl p-3.5 font-mono"
      />

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-mono text-slate-400 tabular-nums">
          {lineCount} {lineCount === 1 ? 'line' : 'lines'} detected
        </span>
        <button
          type="button"
          onClick={onParse}
          disabled={disabled || !pasteText.trim()}
          style={{ backgroundColor: activeColor, color: '#000000' }}
          className="min-h-[44px] px-5 py-2.5 rounded-full font-bold text-xs flex items-center gap-1.5 active-press transition-colors disabled:opacity-40"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Parse &amp; Add to Queue</span>
        </button>
      </div>

      {pasteFeedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs ${
            pasteFeedback.success > 0
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          {pasteFeedback.success > 0 && (
            <p className="font-bold flex items-center gap-1.5">
              <Check className="w-4 h-4 text-emerald-400 stroke-[2.5] shrink-0" />
              <span>
                Parsed and added {pasteFeedback.success} climb
                {pasteFeedback.success === 1 ? '' : 's'} to the queue!
              </span>
            </p>
          )}
          {pasteFeedback.warnings.length > 0 && (
            <div className="mt-1 text-[11px] text-slate-300">
              <span className="font-semibold text-rose-400">Warnings:</span>
              <ul className="list-disc list-inside mt-0.5 space-y-0.5">
                {pasteFeedback.warnings.slice(0, 3).map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
                {pasteFeedback.warnings.length > 3 && (
                  <li>...and {pasteFeedback.warnings.length - 3} more</li>
                )}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
