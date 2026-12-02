import React from 'react';
import { Calendar, Check, ChevronRight, Clock, Pencil, Users, Zap } from 'lucide-react';
import { Attempt, Boulder, Profile } from '../../../types';
import { ResetAgeInfo } from '../../../lib/resetStatus';
import { isWinterSeriesBoulder } from '../../../lib/winterSeries';
import { getCompProblemPoints } from '../../../lib/compWallScoring';
import { ClimberStatusPills } from '../ClimberStatusPills';
import { HoldSwatch } from '../HoldSwatch';

export interface BoulderCrewSectionProps {
  boulder: Boulder;
  attempts: Attempt[];
  climbers: Profile[];
  currentUserId?: string;
  userAttempt?: Attempt;
  activeColor: string;
  resolvedGymName?: string;
  resetInfo: ResetAgeInfo;
  isEditing: boolean;
  nextBoulder: Boulder | null;
  onStartEdit: () => void;
  onNavigateBoulder?: (boulder: Boulder) => void;
  onQuickLogForUser: (targetUserId?: string) => void;
}

export const BoulderCrewSection: React.FC<BoulderCrewSectionProps> = ({
  boulder,
  attempts,
  climbers,
  currentUserId,
  userAttempt,
  activeColor,
  resolvedGymName,
  resetInfo,
  isEditing,
  nextBoulder,
  onStartEdit,
  onNavigateBoulder,
  onQuickLogForUser
}) => {
  const isWinterSeries = isWinterSeriesBoulder(boulder);
  const isNumberedComp = Boolean(boulder.is_comp && boulder.comp_number != null);

  return (
    <>
      {/* Quick Log Action Bar */}
      <div className="bg-surface-elevated border border-white/[0.08] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          {userAttempt?.status === 'flashed' ? (
            <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5 font-mono tabular-nums">
              <Zap className="w-3.5 h-3.5 fill-current shrink-0" />
              <span className="font-sans">
                Flashed (1 try
                {isWinterSeries
                  ? ' • 3 pts'
                  : isNumberedComp
                  ? ` • ${getCompProblemPoints(userAttempt.status, userAttempt.attempt_count)} pts`
                  : ''}
                )
              </span>
            </span>
          ) : userAttempt?.status === 'sent' ? (
            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 tabular-nums">
              <Check className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
              <span>
                {isWinterSeries
                  ? `Topped (${userAttempt.attempt_count} tries • 2 pts)`
                  : `Sent (${userAttempt.attempt_count} ${
                      userAttempt.attempt_count === 1 ? 'try' : 'tries'
                    }${
                      isNumberedComp
                        ? ` • ${getCompProblemPoints(userAttempt.status, userAttempt.attempt_count)} pts`
                        : ''
                    })`}
              </span>
            </span>
          ) : userAttempt?.status === 'attempted' ? (
            <span className="text-xs font-bold text-sky-400 flex items-center gap-1.5 tabular-nums">
              <Clock className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
              <span>
                {isWinterSeries
                  ? 'Zone reached (1 pt)'
                  : `Projecting (${userAttempt.attempt_count} ${
                      userAttempt.attempt_count === 1 ? 'try' : 'tries'
                    }${isNumberedComp ? ' • 0 pts' : ''})`}
              </span>
            </span>
          ) : (
            <span className="text-xs text-slate-400">Not logged yet</span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {nextBoulder && nextBoulder.id !== boulder.id && onNavigateBoulder && (
            <button
              type="button"
              onClick={() => onNavigateBoulder(nextBoulder)}
              className="min-h-[44px] px-3.5 py-2 rounded-full text-xs font-bold bg-surface-high hover:bg-surface-higher text-slate-200 border border-white/[0.1] active-press transition-all flex items-center gap-1.5"
            >
              <span>Next</span>
              <HoldSwatch color={nextBoulder.hold_colour} size="xs" />
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}

          {climbers.length > 1 && (
            <button
              type="button"
              onClick={() => {
                const other = climbers.find((c) => c.id !== currentUserId) || climbers[0];
                onQuickLogForUser(other?.id);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-full text-xs font-bold bg-surface-high hover:bg-surface-higher text-slate-200 border border-white/[0.1] active-press transition-all flex items-center gap-1.5"
              title="Log on behalf of someone in your crew"
            >
              <Users className="w-3.5 h-3.5" style={{ color: activeColor }} />
              <span>Log for Crew</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onQuickLogForUser(currentUserId)}
            style={{ backgroundColor: activeColor, color: '#000000' }}
            className="min-h-[46px] px-5 py-2.5 rounded-full text-xs sm:text-sm font-black active-press transition-all flex items-center gap-1.5 ml-auto sm:ml-0"
          >
            <span>{userAttempt ? 'Update Log' : 'Quick Log'}</span>
          </button>
        </div>
      </div>

      {/* Climb Details */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="ds-label">Details</h3>
          {!isEditing && (
            <button
              type="button"
              onClick={onStartEdit}
              className="min-h-[36px] text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-surface-high transition-colors"
            >
              <Pencil className="w-3 h-3" />
              <span>Edit Climb</span>
            </button>
          )}
        </div>
        <div className="ds-well rounded-xl p-3.5 space-y-2.5 text-xs">
          {boulder.notes && (
            <div>
              <span className="text-slate-400 font-medium">Beta Notes</span>
              <p className="text-slate-200 mt-1 leading-relaxed">{boulder.notes}</p>
            </div>
          )}
          <div
            className={`flex items-center justify-between gap-2 text-slate-400 text-xs ${
              boulder.notes ? 'pt-2 border-t border-white/[0.06]' : ''
            }`}
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span className="flex items-center gap-1.5 font-mono tabular-nums">
                <Calendar className="w-3.5 h-3.5" /> Added {boulder.date_added}
              </span>
              {resolvedGymName && <span className="text-slate-400">• {resolvedGymName}</span>}
              {resetInfo.isDueForReset && (
                <span
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 tabular-nums"
                  title={`Set ${resetInfo.weeksOld} weeks ago – this climb is due for a reset`}
                >
                  <Clock className="w-3 h-3 text-amber-400 stroke-[2.5] shrink-0" />
                  <span>Reset soon ({resetInfo.weeksOld}w)</span>
                </span>
              )}
            </div>
            {boulder.is_archived && (
              <span className="text-rose-400 font-semibold uppercase shrink-0">Archived</span>
            )}
          </div>
        </div>
      </div>

      {/* Group Climber Statuses */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="ds-label">Group Ticklist</h3>
          <span className="text-[11px] text-slate-400">Tap climber to log</span>
        </div>
        <div className="px-0.5">
          <ClimberStatusPills
            climbers={climbers}
            attempts={attempts}
            currentUserId={currentUserId}
            size="md"
            isWinterSeries={isWinterSeries}
            onClimberClick={(climberId) => onQuickLogForUser(climberId)}
          />
        </div>
      </div>
    </>
  );
};
