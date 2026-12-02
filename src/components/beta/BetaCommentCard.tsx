import React from 'react';
import { Boulder, Comment, GymArea, Profile } from '../../types';
import { HoldBadge } from '../boulders/HoldBadge';
import { ClimberAvatar } from '../ClimberAvatar';
import { Trash2, Loader2 } from 'lucide-react';

interface BetaCommentCardProps {
  comment: Comment;
  boulder: Boulder | undefined;
  area: GymArea | undefined;
  author: Profile | undefined;
  isCurrentUser: boolean;
  activeColor: string;
  isDeleting: boolean;
  onSelectBoulder: (boulder: Boulder) => void;
  onRequestDelete?: (comment: Comment) => void;
}

export const BetaCommentCard: React.FC<BetaCommentCardProps> = React.memo(
  ({
    comment,
    boulder,
    area,
    author,
    isCurrentUser,
    activeColor,
    isDeleting,
    onSelectBoulder,
    onRequestDelete
  }) => {
    const formattedDate = (() => {
      const ts = Date.parse(comment.created_at);
      if (Number.isNaN(ts)) return '';
      return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' });
    })();

    return (
      <div className="feed-card-deferred bg-surface border border-white/[0.08] hover:border-white/[0.14] rounded-2xl p-4 flex flex-col gap-2.5 transition-colors shadow-xs">
        {/* Header with Boulder info */}
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
          {boulder ? (
            <button
              type="button"
              onClick={() => onSelectBoulder(boulder)}
              className="min-h-[44px] -my-2 py-1 flex items-center gap-2 text-left group transition-colors min-w-0"
            >
              <HoldBadge
                color={boulder.hold_colour}
                grade={boulder.grade}
                size="sm"
                isComp={boulder.is_comp}
                compNumber={boulder.comp_number}
              />
              <span className="text-xs font-semibold text-slate-300 group-hover:text-white transition-colors truncate">
                {area?.name || 'Wall'}
              </span>
            </button>
          ) : (
            <span className="text-xs text-slate-400">Archived climb</span>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              {formattedDate}
            </span>
            {isCurrentUser && onRequestDelete && (
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => onRequestDelete(comment)}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 hover:bg-surface-elevated transition-colors disabled:opacity-50"
                title="Delete comment"
                aria-label="Delete comment"
              >
                {isDeleting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Author & Content */}
        <div className="flex items-start gap-2.5">
          <ClimberAvatar profile={author || comment.profile} size="sm" />
          <div className="flex-1 min-w-0">
            <span
              className="text-xs font-bold block truncate"
              style={isCurrentUser ? { color: activeColor } : { color: '#e2e8f0' }}
            >
              {author?.display_name || comment.profile?.display_name || 'Climber'}
            </span>
            <p className="text-xs text-slate-300 leading-relaxed mt-1 break-words whitespace-pre-wrap">
              {comment.content}
            </p>
          </div>
        </div>
      </div>
    );
  }
);

BetaCommentCard.displayName = 'BetaCommentCard';
