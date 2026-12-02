import React from 'react';
import { Check, CheckCircle, ChevronRight, Clock, Loader2, Save, Zap } from 'lucide-react';
import { AttemptStatus, Boulder } from '../../../types';
import { HoldSwatch } from '../HoldSwatch';

export interface QuickLogFooterProps {
  boulder: Boulder;
  nextBoulder: Boulder | null;
  computedStatus: AttemptStatus;
  selectedClimberColor: string;
  targetClimberLabel?: string;
  saving: boolean;
  deleting: boolean;
  justSavedName: string | null;
  onSaveAndNext: () => void;
  onSaveKeepOpen: () => void;
  onSaveAndClose: () => void;
}

const StatusIcon: React.FC<{ status: AttemptStatus; sizeClass?: string; colored?: boolean }> = ({
  status,
  sizeClass = 'w-5 h-5',
  colored = false
}) => {
  if (status === 'flashed') {
    return (
      <Zap
        className={`${sizeClass} shrink-0 ${
          colored ? 'fill-amber-400 text-amber-400' : 'fill-current'
        }`}
      />
    );
  }
  if (status === 'sent') {
    return (
      <Check
        className={`${sizeClass} stroke-[2.5] shrink-0 ${colored ? 'text-emerald-400' : ''}`}
      />
    );
  }
  return (
    <Clock className={`${sizeClass} stroke-[2.5] shrink-0 ${colored ? 'text-sky-400' : ''}`} />
  );
};

export const QuickLogFooter: React.FC<QuickLogFooterProps> = ({
  boulder,
  nextBoulder,
  computedStatus,
  selectedClimberColor,
  targetClimberLabel,
  saving,
  deleting,
  justSavedName,
  onSaveAndNext,
  onSaveKeepOpen,
  onSaveAndClose
}) => {
  const isBusy = saving || deleting;
  const hasNext = Boolean(nextBoulder && nextBoulder.id !== boulder.id);
  const forSuffix = targetClimberLabel ? ` for ${targetClimberLabel}` : '';

  if (hasNext && nextBoulder) {
    const nextNum = nextBoulder.display_order ?? Math.round(nextBoulder.position_order);
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onSaveAndNext}
          disabled={isBusy}
          style={{ backgroundColor: selectedClimberColor, color: '#000000' }}
          className="w-full min-h-[54px] py-3.5 px-5 rounded-full font-extrabold text-sm sm:text-base flex items-center justify-between gap-2 shadow-lg active-press hover:brightness-110 transition-all group disabled:opacity-60"
        >
          <span className="flex items-center gap-2 min-w-0 truncate">
            {saving ? (
              <Loader2 className="w-5 h-5 animate-spin shrink-0" />
            ) : (
              <StatusIcon status={computedStatus} />
            )}
            <span className="truncate">
              {saving ? 'Saving...' : `Save${forSuffix} & Next`}
            </span>
          </span>

          <div className="flex items-center gap-1.5 bg-black/25 px-2.5 py-1 rounded-full text-xs font-mono tabular-nums font-bold shrink-0">
            <HoldSwatch color={nextBoulder.hold_colour} size="xs" />
            <span>
              #{nextNum} {nextBoulder.grade}
            </span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onSaveKeepOpen}
            disabled={isBusy}
            className={`min-h-[46px] py-2.5 px-4 rounded-full font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active-press border disabled:opacity-60 ${
              justSavedName
                ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-300 animate-pop'
                : 'bg-surface-elevated hover:bg-surface-high text-slate-200 border-white/[0.1] hover:border-white/[0.18]'
            }`}
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : justSavedName ? (
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <Save className="w-4 h-4 text-slate-300 shrink-0" />
            )}
            <span>{saving ? 'Saving...' : justSavedName ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={onSaveAndClose}
            disabled={isBusy}
            className="min-h-[46px] py-2.5 px-4 rounded-full font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active-press bg-surface-elevated hover:bg-surface-high text-white border border-white/[0.12] hover:border-white/[0.2] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <StatusIcon status={computedStatus} sizeClass="w-4 h-4" colored />
            )}
            <span>{saving ? 'Saving...' : 'Save & Close'}</span>
          </button>
        </div>
      </div>
    );
  }

  const singleBtnColorClass =
    computedStatus === 'flashed'
      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
      : computedStatus === 'sent'
      ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
      : 'bg-sky-500 hover:bg-sky-400 text-slate-950';

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onSaveAndClose}
        disabled={isBusy}
        className={`w-full min-h-[54px] py-3.5 px-6 rounded-full font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg transition-all active-press disabled:opacity-60 ${singleBtnColorClass}`}
      >
        {saving ? (
          <Loader2 className="w-5 h-5 animate-spin shrink-0" />
        ) : (
          <StatusIcon status={computedStatus} />
        )}
        <span>{saving ? 'Saving...' : `Save${forSuffix} & Close`}</span>
      </button>

      <button
        type="button"
        onClick={onSaveKeepOpen}
        disabled={isBusy}
        className="w-full min-h-[44px] py-2.5 px-4 rounded-full font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all active-press border bg-surface-elevated hover:bg-surface-high text-slate-200 border-white/[0.1] disabled:opacity-60"
      >
        {saving ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : justSavedName ? (
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
        ) : (
          <Save className="w-4 h-4 text-slate-300 shrink-0" />
        )}
        <span>{saving ? 'Saving...' : justSavedName ? 'Saved' : 'Save & Keep Open'}</span>
      </button>
    </div>
  );
};
