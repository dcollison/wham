import React from 'react';
import { Attempt, Boulder } from '../../../types';
import { Zap, Check, Clock, Plus, Loader2 } from 'lucide-react';

export interface BoulderQuickActionsProps {
  boulder: Boulder;
  userAttempt?: Attempt;
  currentUserId?: string;
  isWinter: boolean;
  isLoggingInstant: 'inc' | 'send' | 'top' | null;
  onQuickLog: (boulder: Boulder, targetUserId?: string) => void;
  onQuickIncrement: (e: React.MouseEvent) => void;
  onQuickSend: (e: React.MouseEvent) => void;
  onWinterTop: (e: React.MouseEvent) => void;
}

const BoulderQuickActionsComponent: React.FC<BoulderQuickActionsProps> = ({
  boulder,
  userAttempt,
  currentUserId,
  isWinter,
  isLoggingInstant,
  onQuickLog,
  onQuickIncrement,
  onQuickSend,
  onWinterTop
}) => {
  const isFlash = userAttempt?.status === 'flashed';
  const isSent = userAttempt?.status === 'sent';
  const isProject = userAttempt?.status === 'attempted';

  if (isFlash) {
    return (
      <button
        type="button"
        onClick={() => onQuickLog(boulder, currentUserId)}
        className="relative min-h-[36px] before:content-[''] before:absolute before:-inset-y-1 before:-inset-x-0.5 inline-flex items-center gap-1.5 text-xs font-mono font-extrabold text-slate-950 bg-amber-400 hover:bg-amber-300 px-3 py-1.5 rounded-full border border-amber-300 transition-colors active-press animate-pop tabular-nums"
        title="Flashed on 1st attempt. Tap to view or edit."
      >
        <Zap className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
        <span>{isWinter ? 'FLASH · 3pt' : 'FLASHED'}</span>
      </button>
    );
  }

  if (isSent && userAttempt) {
    return (
      <button
        type="button"
        onClick={() => onQuickLog(boulder, currentUserId)}
        className="relative min-h-[36px] before:content-[''] before:absolute before:-inset-y-1 before:-inset-x-0.5 inline-flex items-center gap-1.5 text-xs font-mono font-extrabold text-slate-950 bg-emerald-400 hover:bg-emerald-300 px-3 py-1.5 rounded-full border border-emerald-300 transition-colors active-press animate-pop tabular-nums"
        title={`Sent in ${userAttempt.attempt_count} tries. Tap to view or edit.`}
      >
        <Check className="w-3.5 h-3.5 stroke-[2.5] shrink-0" aria-hidden="true" />
        <span>{isWinter ? 'TOP · 2pt' : `SENT ${userAttempt.attempt_count}`}</span>
      </button>
    );
  }

  if (isProject && userAttempt) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onQuickLog(boulder, currentUserId)}
          className="relative min-h-[36px] before:content-[''] before:absolute before:-inset-y-1 before:-inset-x-0.5 inline-flex items-center gap-1 text-xs font-mono font-bold text-sky-300 bg-sky-500/15 hover:bg-sky-500/25 px-2.5 py-1.5 rounded-full border border-sky-500/35 transition-colors active-press animate-pop tabular-nums"
          title={
            isWinter
              ? 'Zone reached (1 pt). Tap to edit.'
              : `Projecting with ${userAttempt.attempt_count} tries. Tap to edit.`
          }
        >
          <Clock className="w-3.5 h-3.5 text-sky-400 stroke-[2.5] shrink-0" aria-hidden="true" />
          <span>{isWinter ? 'ZONE · 1pt' : `PROJ ${userAttempt.attempt_count}`}</span>
        </button>

        {!isWinter && (
          <button
            type="button"
            onClick={onQuickIncrement}
            disabled={Boolean(isLoggingInstant)}
            aria-label={`Add 1 try (now ${userAttempt.attempt_count + 1})`}
            className="relative w-9 h-9 before:content-[''] before:absolute before:-inset-1 rounded-full bg-surface-elevated hover:bg-surface-high border border-white/[0.1] hover:border-white/[0.18] text-slate-200 hover:text-white flex items-center justify-center transition-colors active-press disabled:opacity-60"
            title={`Add 1 try (now ${userAttempt.attempt_count + 1})`}
          >
            {isLoggingInstant === 'inc' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
            ) : (
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onQuickSend}
          disabled={Boolean(isLoggingInstant)}
          className="relative min-h-[36px] before:content-[''] before:absolute before:-inset-y-1 before:-inset-x-0.5 inline-flex items-center gap-1 text-xs font-mono font-bold text-slate-200 hover:text-emerald-300 bg-surface-elevated hover:bg-emerald-500/15 border border-white/[0.1] hover:border-emerald-400/40 px-2.5 py-1.5 rounded-full transition-colors active-press disabled:opacity-60 tabular-nums"
          title={
            isWinter ? 'Upgrade to Top (2 pts)' : `Send on try ${userAttempt.attempt_count + 1}`
          }
        >
          {isLoggingInstant === 'send' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none text-emerald-400" />
          ) : (
            <Check className="w-3.5 h-3.5 stroke-[2.5] text-emerald-400" aria-hidden="true" />
          )}
          <span>{isWinter ? 'TOP · 2' : 'SENT'}</span>
        </button>
      </div>
    );
  }

  if (isWinter) {
    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onQuickIncrement}
          disabled={Boolean(isLoggingInstant)}
          aria-label="Mark Zone (1 pt)"
          className="relative min-h-[36px] before:content-[''] before:absolute before:-inset-y-1 before:-inset-x-0.5 px-2.5 py-1.5 rounded-full bg-surface-elevated hover:bg-sky-500/15 border border-white/[0.1] hover:border-sky-400/40 text-sky-300 text-[11px] font-mono font-bold tabular-nums transition-colors active-press inline-flex items-center gap-1 disabled:opacity-60"
          title="Mark Zone (1 pt)"
        >
          {isLoggingInstant === 'inc' && (
            <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none" />
          )}
          <span>Z·1</span>
        </button>
        <button
          type="button"
          onClick={onWinterTop}
          disabled={Boolean(isLoggingInstant)}
          aria-label="Mark Top (2 pts)"
          className="relative min-h-[36px] before:content-[''] before:absolute before:-inset-y-1 before:-inset-x-0.5 px-2.5 py-1.5 rounded-full bg-surface-elevated hover:bg-emerald-500/15 border border-white/[0.1] hover:border-emerald-400/40 text-emerald-300 text-[11px] font-mono font-bold tabular-nums transition-colors active-press inline-flex items-center gap-1 disabled:opacity-60"
          title="Mark Top (2 pts)"
        >
          {isLoggingInstant === 'top' && (
            <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none" />
          )}
          <span>T·2</span>
        </button>
        <button
          type="button"
          onClick={onQuickSend}
          disabled={Boolean(isLoggingInstant)}
          aria-label="Mark Flash (3 pts)"
          className="relative min-h-[36px] before:content-[''] before:absolute before:-inset-y-1 before:-inset-x-0.5 px-2.5 py-1.5 rounded-full bg-surface-elevated hover:bg-amber-500/15 border border-white/[0.1] hover:border-amber-400/40 text-amber-300 text-[11px] font-mono font-bold tabular-nums transition-colors active-press inline-flex items-center gap-1 disabled:opacity-60"
          title="Mark Flash (3 pts)"
        >
          {isLoggingInstant === 'send' ? (
            <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none" />
          ) : (
            <Zap className="w-3 h-3 fill-current" aria-hidden="true" />
          )}
          <span>3</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={onQuickIncrement}
        disabled={Boolean(isLoggingInstant)}
        aria-label="Record 1st try (project)"
        className="relative w-9 h-9 before:content-[''] before:absolute before:-inset-1 rounded-full bg-surface-elevated hover:bg-surface-high border border-white/[0.1] hover:border-white/[0.18] text-slate-200 hover:text-white flex items-center justify-center transition-colors active-press disabled:opacity-60"
        title="Record 1st try (fall off / project)"
      >
        {isLoggingInstant === 'inc' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
        ) : (
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
        )}
      </button>

      <button
        type="button"
        onClick={onQuickSend}
        disabled={Boolean(isLoggingInstant)}
        className="relative min-h-[36px] before:content-[''] before:absolute before:-inset-y-1 before:-inset-x-0.5 inline-flex items-center gap-1 text-xs font-mono font-bold text-slate-200 hover:text-emerald-300 bg-surface-elevated hover:bg-emerald-500/15 border border-white/[0.1] hover:border-emerald-400/40 px-3 py-1.5 rounded-full transition-colors active-press disabled:opacity-60"
        title="Send on 1st try (Flash)"
      >
        {isLoggingInstant === 'send' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none text-emerald-400" />
        ) : (
          <Check className="w-3.5 h-3.5 stroke-[2.5] text-emerald-400" aria-hidden="true" />
        )}
        <span>SENT</span>
      </button>
    </div>
  );
};

export const BoulderQuickActions = React.memo(BoulderQuickActionsComponent);
