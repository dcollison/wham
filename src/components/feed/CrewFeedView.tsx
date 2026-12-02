import React, { useState, useEffect, useMemo } from 'react';
import { Comment, Attempt, Boulder, Profile, Gym, GymArea } from '../../types';
import { useAuthState } from '../../context/AuthContext';
import { RecentSendsFeed } from './RecentSendsFeed';
import { BetaDiscussionView } from '../beta/BetaDiscussionView';
import { MessageSquare, Zap } from 'lucide-react';

interface CrewFeedViewProps {
  comments: Comment[];
  attempts: Attempt[];
  boulders: Boulder[];
  climbers: Profile[];
  gyms: Gym[];
  areas: GymArea[];
  currentUserId?: string;
  onSelectBoulder: (boulder: Boulder) => void;
  onQuickLog: (boulder: Boulder, targetUserId?: string) => void;
  onAddComment: (boulderId: string, content: string) => Promise<void>;
  onDeleteComment?: (commentId: string) => Promise<void>;
}

export const CrewFeedView: React.FC<CrewFeedViewProps> = ({
  comments,
  attempts,
  boulders,
  climbers,
  gyms,
  areas,
  currentUserId,
  onSelectBoulder,
  onQuickLog,
  onAddComment,
  onDeleteComment
}) => {
  const { climbersById } = useAuthState();

  // Determine default active sub-tab from hash if present
  const [activeSubTab, setActiveSubTab] = useState<'sends' | 'discussion'>(() => {
    const h = window.location.hash.toLowerCase();
    if (h.includes('discussion') || h.includes('comments')) return 'discussion';
    return 'sends';
  });

  // Listen for hash changes to sync subtab
  useEffect(() => {
    const handleHash = () => {
      const h = window.location.hash.toLowerCase();
      if (h.includes('discussion') || h.includes('comments')) {
        setActiveSubTab('discussion');
      } else if (h.includes('sends') || h.includes('feed') || h.includes('activity')) {
        setActiveSubTab('sends');
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  // Total sends count for badge (memoized single pass)
  const totalSendsCount = useMemo(() => {
    let count = 0;
    for (const a of attempts) {
      if (a.status === 'sent' || a.status === 'flashed') count += 1;
    }
    return count;
  }, [attempts]);

  const activeClimber = currentUserId ? climbersById.get(currentUserId) : undefined;
  const activeColor = activeClimber?.accent_color || '#F59E0B';

  return (
    <div className="flex flex-col gap-5 animate-in fade-in duration-200">
      {/* Top Segmented Sub-Tab Switcher */}
      <div
        role="tablist"
        aria-label="Crew feed sections"
        className="flex items-center justify-center p-1 rounded-full bg-surface border border-white/[0.08] shadow-xs max-w-sm mx-auto w-full"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'sends'}
          onClick={() => {
            setActiveSubTab('sends');
            window.location.hash = '#/feed';
          }}
          style={activeSubTab === 'sends' ? { backgroundColor: activeColor, color: '#000000' } : undefined}
          className={`flex-1 min-h-[44px] flex items-center justify-center gap-2 py-2 px-4 rounded-full text-xs font-bold transition-colors active-press ${
            activeSubTab === 'sends'
              ? 'shadow-xs font-extrabold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Zap className="w-3.5 h-3.5 shrink-0" />
          <span>Sends</span>
          <span
            className={`text-[11px] font-mono tabular-nums ${
              activeSubTab === 'sends' ? 'text-black' : 'text-slate-400'
            }`}
          >
            {totalSendsCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'discussion'}
          onClick={() => {
            setActiveSubTab('discussion');
            window.location.hash = '#/feed/discussion';
          }}
          style={activeSubTab === 'discussion' ? { backgroundColor: activeColor, color: '#000000' } : undefined}
          className={`flex-1 min-h-[44px] flex items-center justify-center gap-2 py-2 px-4 rounded-full text-xs font-bold transition-colors active-press ${
            activeSubTab === 'discussion'
              ? 'shadow-xs font-extrabold'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 shrink-0" />
          <span>Discussion</span>
          <span
            className={`text-[11px] font-mono tabular-nums ${
              activeSubTab === 'discussion' ? 'text-black' : 'text-slate-400'
            }`}
          >
            {comments.length}
          </span>
        </button>
      </div>

      {/* Sub-Tab 1: Recent Sends Feed */}
      {activeSubTab === 'sends' && (
        <RecentSendsFeed
          attempts={attempts}
          boulders={boulders}
          climbers={climbers}
          gyms={gyms}
          areas={areas}
          currentUserId={currentUserId}
          onSelectBoulder={onSelectBoulder}
          onQuickLog={onQuickLog}
        />
      )}

      {/* Sub-Tab 2: General Discussion Feed */}
      {activeSubTab === 'discussion' && (
        <BetaDiscussionView
          comments={comments}
          boulders={boulders}
          climbers={climbers}
          gyms={gyms}
          areas={areas}
          currentUserId={currentUserId}
          onSelectBoulder={onSelectBoulder}
          onAddComment={onAddComment}
          onDeleteComment={onDeleteComment}
        />
      )}
    </div>
  );
};
