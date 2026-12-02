import React, { useEffect, useState } from 'react';
import { ModalShell } from '../ui';
import { AlertTriangle, Trash2, RotateCcw, Loader2, ShieldAlert } from 'lucide-react';

export type ConfirmDialogTone = 'danger' | 'warning' | 'default';

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  subtitle?: string;
  description: React.ReactNode;
  details?: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: ConfirmDialogTone;
  /** Optional explicit acknowledgement checkbox required before confirm is enabled. */
  requireAcknowledgeLabel?: string;
  /** Optional external pending flag; if omitted, managed internally for async onConfirm. */
  isLoading?: boolean;
}

const TONE_STYLES: Record<
  ConfirmDialogTone,
  {
    iconBg: string;
    iconText: string;
    buttonClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  danger: {
    iconBg: 'bg-rose-500/15',
    iconText: 'text-rose-400',
    buttonClass: 'bg-rose-500 hover:bg-rose-400 text-white',
    Icon: Trash2
  },
  warning: {
    iconBg: 'bg-amber-500/15',
    iconText: 'text-amber-400',
    buttonClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
    Icon: RotateCcw
  },
  default: {
    iconBg: 'bg-sky-500/15',
    iconText: 'text-sky-400',
    buttonClass: 'bg-sky-500 hover:bg-sky-400 text-slate-950',
    Icon: AlertTriangle
  }
};

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  subtitle,
  description,
  details,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  requireAcknowledgeLabel,
  isLoading: externalLoading
}) => {
  const [internalLoading, setInternalLoading] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAcknowledged(false);
      setInternalLoading(false);
    }
  }, [isOpen]);

  const busy = Boolean(externalLoading || internalLoading);
  const style = TONE_STYLES[tone];
  const HeaderIcon = requireAcknowledgeLabel ? ShieldAlert : style.Icon;
  const confirmDisabled = busy || (Boolean(requireAcknowledgeLabel) && !acknowledged);

  const handleConfirm = async () => {
    if (confirmDisabled) return;
    setInternalLoading(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setInternalLoading(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={title}
      subtitle={subtitle}
      headerIcon={
        <div className={`p-2 rounded-lg ${style.iconBg} ${style.iconText}`}>
          <HeaderIcon className="w-4 h-4" />
        </div>
      }
      size="sm"
      placement="center"
      closeOnBackdrop={!busy}
      closeOnEscape={!busy}
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={confirmDisabled}
            onClick={handleConfirm}
            className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors active-press disabled:opacity-40 disabled:pointer-events-none ${style.buttonClass}`}
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{busy ? 'Working…' : confirmLabel}</span>
          </button>
        </div>
      }
    >
      <div className="p-4 sm:p-5 flex flex-col gap-3.5">
        <div className="text-xs text-slate-300 leading-relaxed">{description}</div>

        {details}

        {requireAcknowledgeLabel && (
          <label className="min-h-[44px] flex items-start gap-2.5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              disabled={busy}
              className="mt-0.5 h-4 w-4 rounded border-rose-400/50 bg-carbon accent-rose-500 shrink-0"
            />
            <span className="text-xs font-semibold text-rose-200 leading-snug">
              {requireAcknowledgeLabel}
            </span>
          </label>
        )}
      </div>
    </ModalShell>
  );
};
