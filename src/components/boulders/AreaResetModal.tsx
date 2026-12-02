import React, { useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Archive, Clock, Layers, Loader2, ShieldCheck } from 'lucide-react';
import { useAuthState } from '../../context/AuthContext';
import { ResetAgeInfo } from '../../lib/resetStatus';
import { ModalShell } from '../ui';

interface AreaResetModalProps {
  isOpen: boolean;
  onClose: () => void;
  areaName: string;
  activeCount: number;
  resetInfo?: ResetAgeInfo | null;
  onConfirm: () => Promise<void>;
  onConfirmAndBulkAdd?: () => Promise<void>;
}

export const AreaResetModal: React.FC<AreaResetModalProps> = ({
  isOpen,
  onClose,
  areaName,
  activeCount,
  resetInfo,
  onConfirm,
  onConfirmAndBulkAdd
}) => {
  const { currentUser } = useAuthState();
  const activeColor = currentUser?.accent_color || '#F59E0B';
  const [resetting, setResetting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const resettingRef = useRef(false);

  const handleReset = async (andBulkAdd = false) => {
    if (resettingRef.current || activeCount === 0) return;
    resettingRef.current = true;
    setResetting(true);
    setErrorMessage(null);
    try {
      if (andBulkAdd && onConfirmAndBulkAdd) {
        await onConfirmAndBulkAdd();
      } else {
        await onConfirm();
      }
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to archive area. Please try again.';
      setErrorMessage(msg);
    } finally {
      resettingRef.current = false;
      setResetting(false);
    }
  };

  const footer = (
    <div className="flex flex-col gap-2">
      {onConfirmAndBulkAdd && (
        <button
          type="button"
          onClick={() => handleReset(true)}
          disabled={resetting || activeCount === 0}
          style={{ backgroundColor: activeColor, color: '#000000' }}
          className="w-full min-h-[48px] py-3 px-5 rounded-full font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg active-press transition-all disabled:opacity-40"
        >
          {resetting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
          <span>{resetting ? 'Archiving...' : 'Archive & Bulk Log New Set'}</span>
        </button>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={resetting}
          className="flex-1 min-h-[46px] py-2.5 px-4 rounded-full font-semibold text-xs bg-surface-elevated hover:bg-surface-high text-slate-200 border border-white/[0.08] active-press transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => handleReset(false)}
          disabled={resetting || activeCount === 0}
          className="flex-1 min-h-[46px] py-2.5 px-4 rounded-full font-bold text-xs bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center gap-2 shadow-lg active-press transition-all disabled:opacity-40 font-mono tabular-nums"
        >
          {resetting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Archive className="w-4 h-4" />}
          <span className="font-sans">
            {resetting ? 'Archiving...' : `Archive Only (${activeCount})`}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      placement="responsive"
      title="Archive Entire Area?"
      subtitle={areaName}
      headerIcon={
        <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20">
          <AlertTriangle className="w-5 h-5 text-rose-400" />
        </div>
      }
      footer={footer}
      closeOnEscape={!resetting}
      closeOnBackdrop={!resetting}
      hideCloseButton={resetting}
      bodyClassName="p-4 sm:p-5 flex flex-col gap-4"
    >
      {errorMessage && (
        <div className="p-3 rounded-lg bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="ds-well rounded-lg p-4 text-xs text-slate-300 space-y-2">
        <p>
          You are about to archive all{' '}
          <strong className="text-white font-mono tabular-nums text-sm">{activeCount}</strong> active
          boulders in <strong className="text-white font-bold">{areaName}</strong>.
        </p>
        {resetInfo?.isDueForReset && (
          <p className="flex items-center gap-1.5 text-amber-300 font-semibold tabular-nums">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>
              This wall was set <span className="font-mono">{resetInfo.weeksOld}</span> weeks ago and
              is due for a reset.
            </span>
          </p>
        )}
        <p className="text-slate-400">
          Historical attempts and beta comments are preserved for stats and can be viewed with
          &ldquo;Show Archived&rdquo;.
        </p>
      </div>

      <div className="flex items-center gap-2.5 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>An automatic safety snapshot is saved before resetting.</span>
      </div>
    </ModalShell>
  );
};
