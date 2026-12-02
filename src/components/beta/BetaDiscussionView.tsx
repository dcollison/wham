import React, { useState, useMemo, useCallback } from 'react';
import { Comment, Boulder, Profile, Gym, GymArea } from '../../types';
import { useAuthState } from '../../context/AuthContext';
import { useGymIndexes } from '../../context/GymContext';
import { ModalShell } from '../ui';
import { BetaCommentCard } from './BetaCommentCard';
import { MessageSquare, Send, Loader2, ChevronDown, Trash2 } from 'lucide-react';

const PAGE_SIZE = 25;

interface BetaDiscussionViewProps {
  comments: Comment[];
  boulders: Boulder[];
  climbers: Profile[];
  gyms: Gym[];
  areas: GymArea[];
  currentUserId?: string;
  onSelectBoulder: (boulder: Boulder) => void;
  onAddComment: (boulderId: string, content: string) => Promise<void>;
  onDeleteComment?: (commentId: string) => Promise<void>;
}

export const BetaDiscussionView: React.FC<BetaDiscussionViewProps> = ({
  comments,
  boulders: _boulders,
  climbers: _climbers,
  gyms,
  areas: _areas,
  currentUserId,
  onSelectBoulder,
  onAddComment,
  onDeleteComment
}) => {
  const { currentUser, climbersById } = useAuthState();
  const { bouldersById, areasById, bouldersByArea, areasByGym } = useGymIndexes();

  const activeColor = currentUser?.accent_color || '#F59E0B';
  const [selectedBoulderId, setSelectedBoulderId] = useState<string>('');
  const [newContent, setNewContent] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [pendingDeleteComment, setPendingDeleteComment] = useState<Comment | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  // Deduplicate and sort comments by created_at descending (newest first)
  const sortedComments = useMemo(() => {
    const uniqueMap = new Map<string, Comment>();
    for (const c of comments) {
      uniqueMap.set(c.id, c);
    }
    return Array.from(uniqueMap.values()).sort((a, b) => {
      const tsA = Date.parse(a.created_at) || 0;
      const tsB = Date.parse(b.created_at) || 0;
      return tsB - tsA;
    });
  }, [comments]);

  const visibleComments = useMemo(
    () => sortedComments.slice(0, visibleCount),
    [sortedComments, visibleCount]
  );

  const remainingCount = Math.max(0, sortedComments.length - visibleComments.length);
  const nextBatchSize = Math.min(PAGE_SIZE, remainingCount);

  // Group active boulders using O(1) areasByGym and bouldersByArea indexes (already clockwise sorted)
  const groupedBoulders = useMemo(() => {
    const sortedGyms = [...gyms].sort((a, b) => a.name.localeCompare(b.name));
    const groups: Array<{
      areaId: string;
      areaName: string;
      gymName: string;
      boulders: Boulder[];
    }> = [];

    for (const gym of sortedGyms) {
      const gymAreas = areasByGym.get(gym.id) || [];
      for (const area of gymAreas) {
        const areaBoulders = bouldersByArea.get(area.id);
        if (!areaBoulders || areaBoulders.length === 0) continue;
        const active = areaBoulders.filter((b) => !b.is_archived);
        if (active.length === 0) continue;
        groups.push({
          areaId: area.id,
          areaName: area.name || 'Wall',
          gymName: gym.name || 'Gym',
          boulders: active
        });
      }
    }

    return groups;
  }, [gyms, areasByGym, bouldersByArea]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBoulderId || !newContent.trim() || submitting) return;

    setSubmitting(true);
    try {
      await onAddComment(selectedBoulderId, newContent.trim());
      setNewContent('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestDelete = useCallback((comment: Comment) => {
    setPendingDeleteComment(comment);
  }, []);

  const handleConfirmDelete = async () => {
    if (!pendingDeleteComment || !onDeleteComment) return;
    const commentId = pendingDeleteComment.id;
    setDeletingCommentId(commentId);
    try {
      await onDeleteComment(commentId);
      setPendingDeleteComment(null);
    } finally {
      setDeletingCommentId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-20 animate-in fade-in duration-300">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <MessageSquare className="w-5 h-5 shrink-0" style={{ color: activeColor }} />
            <span>Discussion</span>
          </h2>
          <p className="text-xs text-slate-400">
            General gym banter, beta, tips, sequences, and chat from the crew
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
          {sortedComments.length} {sortedComments.length === 1 ? 'note' : 'notes'}
        </span>
      </div>

      {/* Post Beta Quick Form */}
      <form onSubmit={handleSubmit} className="ds-card p-4 flex flex-col gap-3 shadow-xs">
        <label htmlFor="beta-boulder-select" className="ds-label">
          Start a Discussion on a Boulder
        </label>

        <select
          id="beta-boulder-select"
          value={selectedBoulderId}
          onChange={(e) => setSelectedBoulderId(e.target.value)}
          className="ds-input min-h-[44px] text-xs rounded-lg p-2.5"
        >
          <option value="">Select a Boulder to discuss...</option>
          {groupedBoulders.map((group) => (
            <optgroup
              key={group.areaId}
              label={`${group.gymName} • ${group.areaName}`}
              className="bg-surface text-slate-300 font-bold"
            >
              {group.boulders.map((b) => (
                <option
                  key={b.id}
                  value={b.id}
                  className="bg-surface-elevated text-slate-200 font-normal py-1"
                >
                  #{b.comp_number ?? Math.round(b.position_order)} • {b.hold_colour} {b.grade}
                  {b.notes ? ` (${b.notes})` : ''}
                </option>
              ))}
            </optgroup>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="Share a thought, beta, or gym banter..."
            aria-label="Comment content"
            className="flex-1 min-h-[44px] ds-input text-xs rounded-lg px-3.5 py-2.5"
          />
          <button
            type="submit"
            disabled={!selectedBoulderId || !newContent.trim() || submitting}
            className="min-w-[44px] min-h-[44px] p-2.5 rounded-lg text-slate-950 active-press transition-colors disabled:opacity-30 font-semibold flex items-center justify-center shrink-0"
            style={{ backgroundColor: activeColor }}
            aria-label="Post comment"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4 -translate-x-[0.5px] translate-y-[0.5px]" />
            )}
          </button>
        </div>
      </form>

      {/* Beta Feed Stream */}
      {sortedComments.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-8 bg-surface border border-white/[0.08] rounded-2xl text-center gap-2">
          <MessageSquare className="w-6 h-6 text-slate-400 opacity-70" />
          <p className="text-xs text-slate-300 font-semibold">No beta or banter yet</p>
          <p className="text-xs text-slate-400 max-w-xs">
            Pick a boulder above to drop a sequence tip or start a thread.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleComments.map((comment) => {
            const boulder = bouldersById.get(comment.boulder_id);
            const author = climbersById.get(comment.user_id);
            const area = boulder ? areasById.get(boulder.area_id) : undefined;
            const isCurrentUser = comment.user_id === currentUserId;

            return (
              <BetaCommentCard
                key={comment.id}
                comment={comment}
                boulder={boulder}
                area={area}
                author={author}
                isCurrentUser={isCurrentUser}
                activeColor={activeColor}
                isDeleting={deletingCommentId === comment.id}
                onSelectBoulder={onSelectBoulder}
                onRequestDelete={onDeleteComment ? handleRequestDelete : undefined}
              />
            );
          })}

          {/* Incremental Pagination ("Load more") */}
          {remainingCount > 0 && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-full bg-surface hover:bg-surface-elevated border border-white/[0.12] hover:border-white/[0.22] text-xs font-bold text-slate-200 hover:text-white flex items-center justify-center gap-2 transition-colors active-press"
              >
                <ChevronDown className="w-4 h-4 text-slate-400" />
                <span>
                  Load {nextBatchSize} more{' '}
                  <span className="font-mono tabular-nums text-slate-400">
                    ({remainingCount} remaining)
                  </span>
                </span>
              </button>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                Showing {visibleComments.length} of {sortedComments.length}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Delete Comment Confirmation Dialog via ModalShell */}
      <ModalShell
        isOpen={Boolean(pendingDeleteComment)}
        onClose={() => {
          if (!deletingCommentId) setPendingDeleteComment(null);
        }}
        title="Delete Comment"
        headerIcon={
          <div className="p-2 rounded-lg bg-rose-500/15 text-rose-400">
            <Trash2 className="w-4 h-4" />
          </div>
        }
        size="sm"
        placement="center"
        closeOnBackdrop={!deletingCommentId}
        closeOnEscape={!deletingCommentId}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={Boolean(deletingCommentId)}
              onClick={() => setPendingDeleteComment(null)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={Boolean(deletingCommentId)}
              onClick={handleConfirmDelete}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold bg-rose-500 hover:bg-rose-400 text-white flex items-center gap-1.5 transition-colors active-press disabled:opacity-50"
            >
              {deletingCommentId ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Deleting…</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </>
              )}
            </button>
          </div>
        }
      >
        <div className="p-4 sm:p-5 flex flex-col gap-3">
          <p className="text-xs text-slate-300 leading-relaxed">
            Remove this beta note from the discussion feed? This cannot be undone.
          </p>
          {pendingDeleteComment?.content && (
            <p className="p-3 rounded-xl bg-carbon border border-white/[0.07] text-xs text-slate-400 italic line-clamp-3 break-words">
              &ldquo;{pendingDeleteComment.content}&rdquo;
            </p>
          )}
        </div>
      </ModalShell>
    </div>
  );
};
