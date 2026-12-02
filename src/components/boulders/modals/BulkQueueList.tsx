import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Copy,
  Layers,
  Loader2,
  RotateCcw,
  Trash2,
  X
} from 'lucide-react';
import { GRADES } from '../../../types';
import { HoldSwatch } from '../HoldSwatch';
import { DraftBoulder } from './bulkParse';

export interface BulkQueueListProps {
  draftQueue: DraftBoulder[];
  gradeBreakdown: Record<string, number>;
  isCompClimbs: boolean;
  startNum: number;
  compressingDraftId: string | null;
  disabled?: boolean;
  onUpdateCompNumber: (id: string, num: number) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onPhotoUpload: (id: string, file: File) => void;
  onRemovePhoto: (id: string) => void;
  onMove: (index: number, direction: 'up' | 'down') => void;
  onDuplicate: (item: DraftBoulder, index: number) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
}

export const BulkQueueList: React.FC<BulkQueueListProps> = ({
  draftQueue,
  gradeBreakdown,
  isCompClimbs,
  startNum,
  compressingDraftId,
  disabled = false,
  onUpdateCompNumber,
  onUpdateNotes,
  onPhotoUpload,
  onRemovePhoto,
  onMove,
  onDuplicate,
  onRemove,
  onClearAll
}) => {
  const [confirmingClear, setConfirmingClear] = useState(false);

  return (
    <div className="flex flex-col gap-2 pt-2 border-t border-white/[0.08]">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-200 uppercase tracking-wider font-mono tabular-nums">
          Wall Sequence ({draftQueue.length} {draftQueue.length === 1 ? 'Climb' : 'Climbs'})
        </span>

        {draftQueue.length > 0 && (
          confirmingClear ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={disabled}
                onClick={() => setConfirmingClear(false)}
                className="min-h-[34px] px-2.5 rounded-full bg-surface-elevated text-slate-300 text-[11px] font-semibold"
              >
                Keep
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onClearAll();
                  setConfirmingClear(false);
                }}
                className="min-h-[34px] px-3 rounded-full bg-rose-600 text-white text-[11px] font-bold"
              >
                Clear All
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={() => setConfirmingClear(true)}
              className="min-h-[36px] px-2 text-xs text-slate-400 hover:text-rose-400 flex items-center gap-1 transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear List</span>
            </button>
          )
        )}
      </div>

      {/* Grade Distribution Summary */}
      {draftQueue.length > 0 && !isCompClimbs && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {GRADES.map((gr) => {
            const count = gradeBreakdown[gr];
            if (!count) return null;
            return (
              <span
                key={gr}
                className="shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-bold bg-surface-elevated text-slate-200 border border-white/[0.08]"
              >
                {count}× {gr}
              </span>
            );
          })}
        </div>
      )}

      {/* Queue Rows */}
      {draftQueue.length > 0 ? (
        <div className="flex flex-col gap-2 max-h-64 overflow-y-auto pr-0.5">
          {draftQueue.map((item, idx) => {
            const fileInputId = `bulk-photo-${item.id}`;
            const previewSrc = item.previewObjectUrl || item.imageDataUrl;
            const isCompItem = isCompClimbs || item.isComp || item.compNumber !== undefined;

            return (
              <div
                key={item.id}
                className="p-2.5 rounded-xl bg-carbon border border-white/[0.08] hover:border-white/[0.16] flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-all"
              >
                {/* Left: Position, Hold Swatch, Grade/Comp#, Inline Note */}
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="w-6 text-center font-mono tabular-nums text-xs font-bold text-slate-400 shrink-0">
                    #{idx + 1}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <HoldSwatch color={item.holdColour} size="sm" />
                    <span className="text-xs font-semibold text-slate-200">{item.holdColour}</span>

                    {isCompItem ? (
                      <div className="flex items-center gap-0.5 bg-amber-950/80 text-amber-300 rounded-md border border-amber-500/50 px-1 py-0.5">
                        <span className="text-[10px] font-mono font-bold text-amber-400">#</span>
                        <input
                          type="number"
                          min="1"
                          max="200"
                          disabled={disabled}
                          value={item.compNumber ?? startNum + idx}
                          onChange={(e) => onUpdateCompNumber(item.id, parseInt(e.target.value, 10))}
                          className="w-9 bg-transparent text-amber-300 font-mono tabular-nums font-bold text-xs text-center outline-none"
                          aria-label={`Problem number for climb ${idx + 1}`}
                        />
                      </div>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-surface-elevated text-white font-mono tabular-nums font-bold text-xs border border-white/[0.08]">
                        {item.grade}
                      </span>
                    )}
                  </div>

                  <input
                    type="text"
                    disabled={disabled}
                    value={item.notes || ''}
                    onChange={(e) => onUpdateNotes(item.id, e.target.value)}
                    placeholder="Add note..."
                    className="bg-transparent text-xs text-slate-200 placeholder:text-slate-400/75 outline-none flex-1 min-w-[70px] border-b border-transparent focus:border-white/[0.2] px-1 py-1"
                  />
                </div>

                {/* Right Controls: Photo, Up/Down, Duplicate, Delete */}
                <div className="flex items-center justify-end gap-1 shrink-0">
                  {previewSrc ? (
                    <div className="relative mr-1">
                      <img
                        src={previewSrc}
                        alt="Climb preview"
                        className="w-8 h-8 rounded-md object-cover border border-white/[0.12]"
                      />
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onRemovePhoto(item.id)}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow"
                        title="Remove photo"
                        aria-label="Remove photo"
                      >
                        <X className="w-3 h-3 stroke-[2.5]" />
                      </button>
                    </div>
                  ) : (
                    <label
                      htmlFor={fileInputId}
                      className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-surface-high transition-colors ${
                        disabled ? 'pointer-events-none opacity-40' : 'cursor-pointer'
                      }`}
                      title="Attach photo"
                    >
                      {compressingDraftId === item.id ? (
                        <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                      ) : (
                        <Camera className="w-4 h-4" />
                      )}
                      <input
                        id={fileInputId}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        disabled={disabled}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) onPhotoUpload(item.id, file);
                        }}
                        className="hidden"
                      />
                    </label>
                  )}

                  <button
                    type="button"
                    onClick={() => onMove(idx, 'up')}
                    disabled={disabled || idx === 0}
                    className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-surface-high disabled:opacity-25 transition-colors"
                    title="Move clockwise earlier"
                    aria-label="Move up"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onMove(idx, 'down')}
                    disabled={disabled || idx === draftQueue.length - 1}
                    className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-surface-high disabled:opacity-25 transition-colors"
                    title="Move clockwise later"
                    aria-label="Move down"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onDuplicate(item, idx)}
                    className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-amber-300 hover:bg-surface-high disabled:opacity-40 transition-colors"
                    title="Duplicate climb"
                    aria-label="Duplicate climb"
                  >
                    <Copy className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onRemove(item.id)}
                    className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-surface-high disabled:opacity-40 transition-colors"
                    title="Remove climb"
                    aria-label="Remove climb"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-6 rounded-xl bg-carbon border border-dashed border-white/[0.12] flex flex-col items-center justify-center text-center gap-2">
          <div className="w-8 h-8 rounded-full bg-surface-elevated text-slate-300 flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <p className="text-xs font-semibold text-slate-200">Queue is empty</p>
          <p className="text-xs text-slate-400 max-w-xs">
            Pick hold colours and grades above, use Quick Fill, or paste setter notes.
          </p>
        </div>
      )}
    </div>
  );
};
