import React from 'react';
import { FeatureCategory, FeatureRequest, Profile } from '../../types';
import { ClimberAvatar } from '../ClimberAvatar';
import {
  ThumbsUp,
  Copy,
  Check,
  Trash2,
  Sparkles,
  Zap,
  Palette,
  Bug,
  Loader2
} from 'lucide-react';

export const ROADMAP_CATEGORY_MAP: Record<
  FeatureCategory,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    bg: string;
    border: string;
  }
> = {
  quality_of_life: {
    label: 'QoL',
    icon: Zap,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30'
  },
  feature: {
    label: 'Feature',
    icon: Sparkles,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30'
  },
  ui: {
    label: 'UI & Style',
    icon: Palette,
    color: 'text-purple-400',
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/30'
  },
  bug: {
    label: 'Bug',
    icon: Bug,
    color: 'text-rose-400',
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/30'
  }
};

function formatTimeAgo(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return '';
  const diffDays = Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return `${Math.floor(diffDays / 30)}mo ago`;
}

interface RoadmapRequestCardProps {
  request: FeatureRequest;
  requester: Profile | undefined;
  currentUserId: string | undefined;
  isCopied: boolean;
  isUpdatingStatus: boolean;
  isUpdatingVote: boolean;
  isDeleting: boolean;
  onToggleDone: (req: FeatureRequest) => void;
  onToggleUpvote: (req: FeatureRequest) => void;
  onCopyPrompt: (req: FeatureRequest) => void;
  onRequestDelete: (req: FeatureRequest) => void;
}

export const RoadmapRequestCard: React.FC<RoadmapRequestCardProps> = React.memo(
  ({
    request,
    requester,
    currentUserId,
    isCopied,
    isUpdatingStatus,
    isUpdatingVote,
    isDeleting,
    onToggleDone,
    onToggleUpvote,
    onCopyPrompt,
    onRequestDelete
  }) => {
    const cat = ROADMAP_CATEGORY_MAP[request.category] || ROADMAP_CATEGORY_MAP.feature;
    const CatIcon = cat.icon;
    const isDone = request.status === 'shipped';
    const hasVoted = currentUserId ? request.upvotes?.includes(currentUserId) : false;
    const upvoteCount = request.upvotes?.length || 0;

    return (
      <div
        className={`p-4 rounded-xl border transition-colors flex flex-col gap-3 group ${
          isDone
            ? 'bg-carbon/60 border-white/[0.05]'
            : 'bg-carbon border-white/[0.08] hover:border-white/[0.15]'
        }`}
      >
        {/* Card Top: Submitter + Category Badge + Date + Done Tick Button */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ClimberAvatar profile={requester} size="sm" />
            <span className="text-xs font-bold text-slate-200 truncate">
              {requester?.display_name || 'Climber'}
            </span>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
              · {formatTimeAgo(request.created_at)}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${cat.bg} ${cat.border} ${cat.color}`}
            >
              <CatIcon className="w-3 h-3" />
              <span>{cat.label}</span>
            </span>

            <button
              type="button"
              disabled={isUpdatingStatus || isDeleting}
              onClick={() => onToggleDone(request)}
              aria-label={isDone ? 'Mark idea as open' : 'Mark idea as done'}
              className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-colors active-press disabled:opacity-60 ${
                isDone
                  ? 'bg-emerald-500 border-emerald-400 text-slate-950 animate-pop'
                  : 'border-white/[0.12] bg-surface-elevated text-slate-400 hover:border-emerald-500 hover:text-emerald-400'
              }`}
              title={isDone ? 'Click to uncheck (mark open)' : 'Click to mark as done'}
            >
              {isUpdatingStatus ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4 stroke-[2.5]" />
              )}
            </button>
          </div>
        </div>

        {/* Card Body: Title + Description */}
        <div>
          <h4
            className={`text-sm font-bold tracking-tight leading-snug transition-colors break-words ${
              isDone ? 'line-through text-slate-400' : 'text-white'
            }`}
          >
            {request.title}
          </h4>
          {request.description && (
            <p
              className={`text-xs mt-1 leading-relaxed whitespace-pre-wrap break-words ${
                isDone ? 'text-slate-400' : 'text-slate-300'
              }`}
            >
              {request.description}
            </p>
          )}
        </div>

        {/* Card Bottom: Upvotes + AI Prompt Copy + Delete */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
          <button
            type="button"
            disabled={isUpdatingVote || !currentUserId}
            onClick={() => onToggleUpvote(request)}
            className={`min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors active-press border disabled:opacity-60 ${
              hasVoted
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300 animate-pop'
                : 'bg-surface-elevated border-white/[0.08] text-slate-300 hover:text-white hover:bg-surface-high'
            }`}
            title={hasVoted ? 'Remove your vote' : 'Upvote this idea'}
          >
            {isUpdatingVote ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ThumbsUp className={`w-3.5 h-3.5 ${hasVoted ? 'fill-current' : ''}`} />
            )}
            <span className="font-mono tabular-nums">{upvoteCount}</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onCopyPrompt(request)}
              className={`min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors active-press ${
                isCopied
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 animate-pop'
                  : 'bg-surface-elevated border-white/[0.08] text-slate-300 hover:text-white hover:bg-surface-high'
              }`}
              title="Copy formatted prompt for Antigravity / Gemini to implement this"
            >
              {isCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Copy Prompt</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isDeleting}
              onClick={() => onRequestDelete(request)}
              aria-label={`Delete request ${request.title}`}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 transition-colors disabled:opacity-50"
              title="Delete request"
            >
              {isDeleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }
);

RoadmapRequestCard.displayName = 'RoadmapRequestCard';
