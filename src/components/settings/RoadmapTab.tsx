import React, { useState, useMemo, useCallback } from 'react';
import { Profile, FeatureRequest, FeatureStatus } from '../../types';
import { useAuthState } from '../../context/AuthContext';
import { RoadmapRequestCard, ROADMAP_CATEGORY_MAP } from './RoadmapRequestCard';
import { ConfirmDialog } from './ConfirmDialog';
import { Lightbulb, Plus } from 'lucide-react';

interface RoadmapTabProps {
  featureRequests: FeatureRequest[];
  climbers: Profile[];
  currentUser: Profile | null;
  activeColor: string;
  onOpenSubmitModal: () => void;
  onUpdateStatus: (id: string, status: FeatureStatus) => Promise<void>;
  onToggleUpvote: (id: string, userId: string) => Promise<void>;
  onDeleteRequest: (id: string) => Promise<void>;
  onShowSuccess: (msg: string) => void;
  onShowError?: (msg: string) => void;
}

export const RoadmapTab: React.FC<RoadmapTabProps> = ({
  featureRequests,
  climbers: _climbers,
  currentUser,
  activeColor,
  onOpenSubmitModal,
  onUpdateStatus,
  onToggleUpvote,
  onDeleteRequest,
  onShowSuccess,
  onShowError
}) => {
  const { climbersById } = useAuthState();

  const [filter, setFilter] = useState<'open' | 'done' | 'all'>('open');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingStatusId, setPendingStatusId] = useState<string | null>(null);
  const [pendingVoteId, setPendingVoteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteReq, setPendingDeleteReq] = useState<FeatureRequest | null>(null);

  const { openCount, doneCount, sortedRequests } = useMemo(() => {
    let open = 0;
    let done = 0;
    const filtered: FeatureRequest[] = [];

    for (const req of featureRequests) {
      const isDone = req.status === 'shipped';
      if (isDone) done += 1;
      else open += 1;

      if (filter === 'open' && isDone) continue;
      if (filter === 'done' && !isDone) continue;
      filtered.push(req);
    }

    filtered.sort((a, b) => {
      if (a.status === 'shipped' && b.status !== 'shipped') return 1;
      if (b.status === 'shipped' && a.status !== 'shipped') return -1;
      const votesDiff = (b.upvotes?.length || 0) - (a.upvotes?.length || 0);
      if (votesDiff !== 0) return votesDiff;
      return (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0);
    });

    return { openCount: open, doneCount: done, sortedRequests: filtered };
  }, [featureRequests, filter]);

  const handleCopyAIPrompt = useCallback(
    (req: FeatureRequest) => {
      const requester = climbersById.get(req.user_id)?.display_name || 'Crew member';
      const catLabel = ROADMAP_CATEGORY_MAP[req.category]?.label || req.category;

      const promptText = `Implement this Wham feature request:
- Title: ${req.title}
- Category: ${catLabel}
- Proposed by: ${requester}
- Status: ${req.status === 'shipped' ? 'Done' : 'Open'}
- Details: ${req.description || 'N/A'}`;

      navigator.clipboard.writeText(promptText);
      setCopiedId(req.id);
      onShowSuccess('Copied AI prompt to clipboard!');
      setTimeout(() => setCopiedId(null), 2500);
    },
    [climbersById, onShowSuccess]
  );

  const handleToggleDone = useCallback(
    async (req: FeatureRequest) => {
      const isDone = req.status === 'shipped';
      setPendingStatusId(req.id);
      try {
        await onUpdateStatus(req.id, isDone ? 'backlog' : 'shipped');
        onShowSuccess(isDone ? 'Marked as open' : 'Marked as done');
      } catch (err: unknown) {
        if (onShowError) {
          onShowError(err instanceof Error ? err.message : 'Failed to update status');
        }
      } finally {
        setPendingStatusId(null);
      }
    },
    [onUpdateStatus, onShowSuccess, onShowError]
  );

  const handleToggleUpvote = useCallback(
    async (req: FeatureRequest) => {
      if (!currentUser) return;
      setPendingVoteId(req.id);
      try {
        await onToggleUpvote(req.id, currentUser.id);
      } finally {
        setPendingVoteId(null);
      }
    },
    [currentUser, onToggleUpvote]
  );

  const handleRequestDelete = useCallback((req: FeatureRequest) => {
    setPendingDeleteReq(req);
  }, []);

  const handleConfirmDelete = async () => {
    if (!pendingDeleteReq) return;
    const reqId = pendingDeleteReq.id;
    setDeletingId(reqId);
    try {
      await onDeleteRequest(reqId);
      onShowSuccess('Feature request deleted');
    } catch (err: unknown) {
      if (onShowError) {
        onShowError(err instanceof Error ? err.message : 'Failed to delete request');
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-150">
      {/* Top Banner & Submit CTA */}
      <div className="p-4 rounded-xl bg-carbon border border-white/[0.07] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="p-2.5 rounded-lg shrink-0"
            style={{ backgroundColor: `${activeColor}20`, color: activeColor }}
          >
            <Lightbulb className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white">Ideas &amp; Crew Roadmap</h3>
            <p className="text-xs text-slate-400">
              Suggest features, vote on priorities, and copy AI prompts.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSubmitModal}
          className="min-h-[44px] w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black transition-colors active-press shrink-0"
          style={{ backgroundColor: activeColor, color: '#000000' }}
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Suggest Idea</span>
        </button>
      </div>

      {/* Filter Tabs: Open, Done, All */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        {(
          [
            { key: 'open', label: 'Open', count: openCount },
            { key: 'done', label: 'Done', count: doneCount },
            { key: 'all', label: 'All', count: featureRequests.length }
          ] as const
        ).map(({ key, label, count }) => {
          const isSelected = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={isSelected}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors active-press flex items-center gap-1.5 border ${
                isSelected
                  ? 'bg-surface-high border-white/[0.18] text-white'
                  : 'bg-carbon border-white/[0.07] text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{label}</span>
              <span
                className={`text-[11px] font-mono tabular-nums ${
                  isSelected ? 'text-amber-300' : 'text-slate-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Requests List */}
      <div className="flex flex-col gap-2.5">
        {sortedRequests.length === 0 ? (
          <div className="p-8 rounded-xl bg-carbon border border-dashed border-white/[0.08] text-center flex flex-col items-center gap-2">
            <Lightbulb className="w-8 h-8 text-slate-400" />
            <p className="text-xs text-slate-300 font-medium">
              {filter === 'open'
                ? 'All caught up — no open ideas right now.'
                : filter === 'done'
                ? 'No completed ideas yet.'
                : 'No feature requests yet. Got an idea to make Wham faster?'}
            </p>
            {filter !== 'done' && (
              <button
                type="button"
                onClick={onOpenSubmitModal}
                className="min-h-[44px] px-4 text-xs font-bold hover:underline transition-colors mt-1"
                style={{ color: activeColor }}
              >
                + Suggest an idea
              </button>
            )}
          </div>
        ) : (
          sortedRequests.map((req) => (
            <RoadmapRequestCard
              key={req.id}
              request={req}
              requester={climbersById.get(req.user_id)}
              currentUserId={currentUser?.id}
              isCopied={copiedId === req.id}
              isUpdatingStatus={pendingStatusId === req.id}
              isUpdatingVote={pendingVoteId === req.id}
              isDeleting={deletingId === req.id}
              onToggleDone={handleToggleDone}
              onToggleUpvote={handleToggleUpvote}
              onCopyPrompt={handleCopyAIPrompt}
              onRequestDelete={handleRequestDelete}
            />
          ))
        )}
      </div>

      {/* Delete Feature Request Confirmation via ModalShell */}
      <ConfirmDialog
        isOpen={Boolean(pendingDeleteReq)}
        onClose={() => setPendingDeleteReq(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Feature Idea"
        description={
          pendingDeleteReq
            ? `Permanently delete "${pendingDeleteReq.title}" from the crew roadmap?`
            : ''
        }
        confirmLabel="Delete Idea"
        tone="danger"
        isLoading={Boolean(deletingId)}
      />
    </div>
  );
};
