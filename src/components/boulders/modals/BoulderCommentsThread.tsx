import React, { useRef, useState } from 'react';
import { Loader2, MessageSquare, Send, Trash2 } from 'lucide-react';
import { Comment, Profile } from '../../../types';
import { ClimberAvatar } from '../../ClimberAvatar';

export interface BoulderCommentsThreadProps {
  boulderId: string;
  comments: Comment[];
  climbersById: Map<string, Profile>;
  climbers: Profile[];
  currentUserId?: string;
  activeColor: string;
  onAddComment: (boulderId: string, content: string) => Promise<void>;
  onDeleteComment?: (commentId: string) => Promise<void>;
}

export const BoulderCommentsThread: React.FC<BoulderCommentsThreadProps> = ({
  boulderId,
  comments,
  climbersById,
  climbers,
  currentUserId,
  activeColor,
  onAddComment,
  onDeleteComment
}) => {
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newComment.trim();
    if (!trimmed || submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onAddComment(boulderId, trimmed);
      setNewComment('');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    if (!onDeleteComment || deletingCommentId) return;
    setDeletingCommentId(commentId);
    try {
      await onDeleteComment(commentId);
    } finally {
      setDeletingCommentId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between px-1">
        <h3 className="ds-label flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5" />
          <span className="tabular-nums">Discussion ({comments.length})</span>
        </h3>
      </div>

      {/* Comments List */}
      <div className="space-y-2.5">
        {comments.length === 0 ? (
          <p className="text-xs text-slate-400 py-2 px-1">No comments yet.</p>
        ) : (
          comments.map((comment) => {
            const author =
              climbersById.get(comment.user_id) ||
              climbers.find((c) => c.id === comment.user_id) ||
              comment.profile;
            const isCurrent = comment.user_id === currentUserId;
            const isDeleting = deletingCommentId === comment.id;
            const isConfirming = confirmDeleteId === comment.id;

            return (
              <div
                key={comment.id}
                style={
                  isCurrent
                    ? {
                        backgroundColor: `${author?.accent_color || activeColor}12`,
                        borderColor: `${author?.accent_color || activeColor}30`
                      }
                    : undefined
                }
                className={`p-3.5 rounded-xl border text-xs flex items-start gap-3 ${
                  isCurrent ? '' : 'bg-surface-elevated border-white/[0.07]'
                }`}
              >
                <ClimberAvatar profile={author} size="xs" />
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className="font-bold truncate"
                      style={{
                        color: author?.accent_color || (isCurrent ? activeColor : '#e2e8f0')
                      }}
                    >
                      {author?.display_name || 'Climber'}
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-slate-400 font-mono tabular-nums">
                        {new Date(comment.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>

                      {isCurrent && onDeleteComment && (
                        isConfirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-full bg-surface-high text-slate-300 text-[10px] font-semibold"
                            >
                              Keep
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleDelete(comment.id)}
                              className="px-2 py-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center gap-1"
                            >
                              {isDeleting && <Loader2 className="w-2.5 h-2.5 animate-spin" />}
                              <span>Delete</span>
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={Boolean(deletingCommentId)}
                            onClick={() => setConfirmDeleteId(comment.id)}
                            className="min-w-[32px] min-h-[32px] rounded-full flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-surface-high transition-colors disabled:opacity-50"
                            title="Delete comment"
                            aria-label="Delete comment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <p className="text-slate-200 leading-relaxed break-words">{comment.content}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Comment Composer */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2 mt-1">
        <input
          type="text"
          value={newComment}
          disabled={submitting}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Write a comment or beta note..."
          className="flex-1 min-h-[44px] ds-input text-xs rounded-full px-4 py-2.5"
        />
        <button
          type="submit"
          disabled={!newComment.trim() || submitting}
          style={{ backgroundColor: activeColor, color: '#000000' }}
          className="min-w-[44px] min-h-[44px] rounded-full active-press transition-colors disabled:opacity-40 shadow-sm flex items-center justify-center shrink-0"
          aria-label="Send comment"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4 -translate-x-[0.5px] translate-y-[0.5px]" />
          )}
        </button>
      </form>
    </div>
  );
};
