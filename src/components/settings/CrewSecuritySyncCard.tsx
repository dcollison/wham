import React from 'react';
import { useAuthState } from '../../context/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { Cloud, CloudOff, Lock } from 'lucide-react';

interface CrewSecuritySyncCardProps {
  onLockApp?: () => void;
}

export const CrewSecuritySyncCard: React.FC<CrewSecuritySyncCardProps> = React.memo(
  ({ onLockApp }) => {
    const { isDemoMode } = useAuthState();
    const isCloudLive = isSupabaseConfigured && !isDemoMode;

    return (
      <div className="flex flex-col gap-2.5 pt-2 border-t border-white/[0.06]">
        {/* Supabase / Sync Status */}
        <div className="p-3.5 rounded-xl bg-carbon border border-white/[0.07] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`p-2 rounded-lg shrink-0 ${
                isCloudLive
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-amber-500/15 text-amber-400'
              }`}
            >
              {isCloudLive ? <Cloud className="w-4 h-4" /> : <CloudOff className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-200 block truncate">
                {isCloudLive ? 'Supabase Cloud Sync Active' : 'Local / Offline Mode'}
              </span>
              <span className="text-[11px] text-slate-400 block truncate">
                {isCloudLive
                  ? 'Profiles, sends, and beta sync in realtime across crew devices'
                  : 'Changes are stored locally on this device only'}
              </span>
            </div>
          </div>
          <span
            className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border shrink-0 ${
              isCloudLive
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}
          >
            {isCloudLive ? 'Live' : 'Offline'}
          </span>
        </div>

        {/* Passcode Lock */}
        {onLockApp && (
          <div className="p-3.5 rounded-xl bg-carbon border border-white/[0.07] flex items-center justify-between gap-3">
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Crew Passcode Lock</span>
              </span>
              <span className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                Require PIN 2338 next time
              </span>
            </div>
            <button
              type="button"
              onClick={onLockApp}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-surface-elevated hover:bg-surface-high text-slate-200 border border-white/[0.08] active-press transition-colors shrink-0"
            >
              Lock Now
            </button>
          </div>
        )}
      </div>
    );
  }
);

CrewSecuritySyncCard.displayName = 'CrewSecuritySyncCard';
