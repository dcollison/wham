import React from 'react';
import { Camera, ChevronRight, FileText, Loader2, MessageSquare, Trash2 } from 'lucide-react';
import { Attempt, Boulder, Profile } from '../../../types';
import { HoldSwatch } from '../HoldSwatch';

export interface QuickLogUtilityRowProps {
  boulder: Boulder;
  nextBoulder: Boulder | null;
  boulderCommentsCount: number;
  selectedAttempt?: Attempt;
  selectedClimber?: Profile;
  isBusy: boolean;
  deleting: boolean;
  confirmingClear: boolean;
  onOpenDetails?: (boulder: Boulder) => void;
  onNavigateBoulder?: (boulder: Boulder) => void;
  onClose: () => void;
  onRequestClear: () => void;
  onCancelClear: () => void;
  onConfirmClear: () => void;
  canDelete: boolean;
}

export const QuickLogUtilityRow: React.FC<QuickLogUtilityRowProps> = ({
  boulder,
  nextBoulder,
  boulderCommentsCount,
  selectedAttempt,
  selectedClimber,
  isBusy,
  deleting,
  confirmingClear,
  onOpenDetails,
  onNavigateBoulder,
  onClose,
  onRequestClear,
  onCancelClear,
  onConfirmClear,
  canDelete
}) => {
  const hasMetaBadges = Boolean(boulder.notes || boulderCommentsCount > 0 || boulder.image_url);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
      {onOpenDetails && (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => {
            onClose();
            onOpenDetails(boulder);
          }}
          className="min-h-[44px] py-2 px-3.5 rounded-full text-xs font-semibold text-slate-200 hover:text-white bg-surface-elevated hover:bg-surface-high border border-white/[0.1] active-press transition-all flex items-center gap-1.5 group disabled:opacity-50"
        >
          <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Details &amp; Beta</span>
          {hasMetaBadges && (
            <span className="flex items-center gap-1 text-[10px] font-mono tabular-nums text-amber-300 bg-amber-400/15 px-2 py-0.5 rounded-full">
              {boulder.image_url && <Camera className="w-3 h-3 text-amber-400" />}
              {boulder.notes && <FileText className="w-3 h-3 text-amber-400" />}
              {boulderCommentsCount > 0 && (
                <span className="flex items-center gap-0.5">
                  <MessageSquare className="w-3 h-3 text-amber-400" />
                  <span>{boulderCommentsCount}</span>
                </span>
              )}
            </span>
          )}
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
        </button>
      )}

      <div className="flex items-center gap-2 ml-auto">
        {nextBoulder && nextBoulder.id !== boulder.id && onNavigateBoulder && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onNavigateBoulder(nextBoulder)}
            className="min-h-[44px] py-2 px-3.5 rounded-full text-xs font-semibold text-slate-200 hover:text-white bg-surface-elevated hover:bg-surface-high border border-white/[0.1] active-press transition-all flex items-center gap-1.5 disabled:opacity-50"
          >
            <span>Skip</span>
            <HoldSwatch color={nextBoulder.hold_colour} size="xs" />
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}

        {selectedAttempt && canDelete && (
          confirmingClear ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={onCancelClear}
                className="min-h-[44px] px-3 rounded-full text-xs font-semibold bg-surface-elevated text-slate-300 border border-white/[0.1]"
              >
                Keep
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={onConfirmClear}
                className="min-h-[44px] px-3.5 rounded-full text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-1.5 active-press disabled:opacity-50"
              >
                {deleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Set Untried</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={onRequestClear}
              className="min-w-[44px] min-h-[44px] px-3 rounded-full border border-rose-500/30 bg-rose-950/30 text-rose-300 hover:bg-rose-900/50 transition-colors flex items-center justify-center gap-1.5 text-xs font-semibold active-press disabled:opacity-50"
              title={`Reset climb to Untried for ${selectedClimber?.display_name}`}
              aria-label={`Reset climb to Untried for ${selectedClimber?.display_name}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Untried</span>
            </button>
          )
        )}
      </div>
    </div>
  );
};
