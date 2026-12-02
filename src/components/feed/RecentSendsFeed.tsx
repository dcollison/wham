import React, { useState, useMemo, useEffect } from 'react';
import { Attempt, Boulder, Profile, Gym, GymArea } from '../../types';
import { useAuthState } from '../../context/AuthContext';
import { useGymIndexes } from '../../context/GymContext';
import { ClimberAvatar } from '../ClimberAvatar';
import { SendFeedItemCard, type SendFeedItem } from './SendFeedItemCard';
import {
  Zap,
  Check,
  Clock,
  Trophy,
  Calendar,
  Search,
  ChevronDown,
  X
} from 'lucide-react';

const PAGE_SIZE = 25;

interface RecentSendsFeedProps {
  attempts: Attempt[];
  boulders: Boulder[];
  climbers: Profile[];
  gyms: Gym[];
  areas: GymArea[];
  currentUserId?: string;
  onSelectBoulder: (boulder: Boulder) => void;
  onQuickLog: (boulder: Boulder, targetUserId?: string) => void;
}

function formatRelativeTime(dateString: string, nowMs: number): string {
  const dateMs = Date.parse(dateString);
  if (Number.isNaN(dateMs)) return 'Recently';

  const diffSec = Math.floor((nowMs - dateMs) / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(dateMs).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getDateGroup(dateString: string, todayStr: string, yesterdayStr: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return 'Earlier';

  const dateStr = date.toDateString();
  if (dateStr === todayStr) return 'Today';
  if (dateStr === yesterdayStr) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

export const RecentSendsFeed: React.FC<RecentSendsFeedProps> = ({
  attempts,
  boulders: _boulders,
  climbers,
  gyms,
  areas: _areas,
  currentUserId,
  onSelectBoulder,
  onQuickLog: _onQuickLog
}) => {
  const { climbersById } = useAuthState();
  const { bouldersById, areasById } = useGymIndexes();

  // Filter & pagination state
  const [selectedClimberId, setSelectedClimberId] = useState<string>('all');
  const [sendTypeFilter, setSendTypeFilter] = useState<'all' | 'flashes' | 'sends' | 'projects'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedClimberId, sendTypeFilter, searchQuery]);

  const activeClimber = currentUserId ? climbersById.get(currentUserId) : undefined;
  const activeColor = activeClimber?.accent_color || '#F59E0B';

  // Periodic ticker to refresh relative time labels every 30 seconds
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // O(1) lookup map for gyms
  const gymsById = useMemo(() => {
    const map = new Map<string, Gym>();
    for (const g of gyms) map.set(g.id, g);
    return map;
  }, [gyms]);

  // Process & filter all sends using O(1) index lookups
  const { filteredSends, stats, climberCounts } = useMemo(() => {
    const climberSendCounts: Record<string, number> = {};
    const valid: SendFeedItem[] = [];
    let totalCrewSends = 0;
    let totalCrewFlashes = 0;

    for (const att of attempts) {
      if (att.status === 'sent' || att.status === 'flashed') {
        climberSendCounts[att.user_id] = (climberSendCounts[att.user_id] || 0) + 1;
      }

      const boulder = bouldersById.get(att.boulder_id);
      if (!boulder) continue;

      if (att.status === 'sent' || att.status === 'flashed') {
        totalCrewSends += 1;
        if (att.status === 'flashed') totalCrewFlashes += 1;
      }

      const climber = climbersById.get(att.user_id) || att.profile;
      const area = areasById.get(boulder.area_id) || null;
      const gym = boulder.gym_id ? gymsById.get(boulder.gym_id) || null : null;
      const parsedTs = att.logged_at ? Date.parse(att.logged_at) : 0;

      valid.push({
        attempt: att,
        boulder,
        climber,
        area,
        gym,
        loggedAt: Number.isNaN(parsedTs) ? 0 : parsedTs
      });
    }

    const normalizedQuery = searchQuery.toLowerCase().trim();
    const filtered = valid.filter((item) => {
      const status = item.attempt.status;
      if (sendTypeFilter === 'all' && status !== 'sent' && status !== 'flashed') return false;
      if (sendTypeFilter === 'flashes' && status !== 'flashed') return false;
      if (sendTypeFilter === 'sends' && status !== 'sent') return false;
      if (sendTypeFilter === 'projects' && status !== 'attempted') return false;

      if (selectedClimberId !== 'all' && item.attempt.user_id !== selectedClimberId) {
        return false;
      }

      if (normalizedQuery) {
        const climberName = item.climber?.display_name?.toLowerCase() || '';
        const colour = item.boulder.hold_colour.toLowerCase();
        const grade = item.boulder.grade.toLowerCase();
        const notes = item.boulder.notes?.toLowerCase() || '';
        const areaName = item.area?.name?.toLowerCase() || '';
        return (
          climberName.includes(normalizedQuery) ||
          colour.includes(normalizedQuery) ||
          grade.includes(normalizedQuery) ||
          notes.includes(normalizedQuery) ||
          areaName.includes(normalizedQuery)
        );
      }

      return true;
    });

    filtered.sort((a, b) => b.loggedAt - a.loggedAt);

    return {
      filteredSends: filtered,
      stats: { totalCrewSends, totalCrewFlashes },
      climberCounts: climberSendCounts
    };
  }, [attempts, bouldersById, areasById, climbersById, gymsById, sendTypeFilter, selectedClimberId, searchQuery]);

  // Paginated visible slice & date grouping
  const visibleSends = useMemo(
    () => filteredSends.slice(0, visibleCount),
    [filteredSends, visibleCount]
  );

  const remainingCount = Math.max(0, filteredSends.length - visibleSends.length);
  const nextBatchSize = Math.min(PAGE_SIZE, remainingCount);

  const groupedSends = useMemo(() => {
    const today = new Date(nowMs);
    const yesterday = new Date(nowMs);
    yesterday.setDate(yesterday.getDate() - 1);
    const todayStr = today.toDateString();
    const yesterdayStr = yesterday.toDateString();

    const groups: Array<{ label: string; items: SendFeedItem[] }> = [];
    const groupMap = new Map<string, SendFeedItem[]>();

    for (const item of visibleSends) {
      const label = item.attempt.logged_at
        ? getDateGroup(item.attempt.logged_at, todayStr, yesterdayStr)
        : 'Earlier';
      let bucket = groupMap.get(label);
      if (!bucket) {
        bucket = [];
        groupMap.set(label, bucket);
        groups.push({ label, items: bucket });
      }
      bucket.push(item);
    }
    return groups;
  }, [visibleSends, nowMs]);

  return (
    <div className="flex flex-col gap-4 pb-20 animate-in fade-in duration-300">
      {/* Header & Stats Strip */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-400 fill-amber-400 shrink-0" />
            <span>Recent Sends</span>
          </h2>

          <div className="flex items-center gap-3 text-xs font-mono font-semibold tabular-nums">
            <span className="text-amber-300 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 fill-amber-400" />
              <span>{stats.totalCrewFlashes} Flashes</span>
            </span>
            <span className="text-emerald-300 flex items-center gap-1">
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{stats.totalCrewSends} Sends</span>
            </span>
          </div>
        </div>

        {/* Climber Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar pt-1">
          <button
            type="button"
            onClick={() => setSelectedClimberId('all')}
            aria-pressed={selectedClimberId === 'all'}
            className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-bold shrink-0 transition-colors active-press ${
              selectedClimberId === 'all'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'bg-surface hover:bg-surface-elevated text-slate-400 hover:text-white border border-white/[0.08]'
            }`}
          >
            All Crew
          </button>

          {climbers.map((c) => {
            const isSelected = selectedClimberId === c.id;
            const climberSendsCount = climberCounts[c.id] || 0;

            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedClimberId(c.id)}
                aria-pressed={isSelected}
                className={`min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold shrink-0 transition-colors active-press border ${
                  isSelected
                    ? 'bg-surface-elevated text-white border-white/[0.25] shadow-xs'
                    : 'bg-surface hover:bg-surface-elevated text-slate-400 hover:text-slate-200 border-white/[0.08]'
                }`}
                style={isSelected ? { borderColor: c.accent_color || activeColor } : undefined}
              >
                <ClimberAvatar profile={c} size="xs" />
                <span>{c.display_name}</span>
                <span
                  className={`font-mono text-[11px] font-bold tabular-nums ${
                    isSelected ? 'text-slate-200' : 'text-slate-400'
                  }`}
                >
                  {climberSendsCount}
                </span>
              </button>
            );
          })}
        </div>

        {/* Subfilters: Send Type Toggle & Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-0.5">
          <div className="flex items-center gap-1 bg-surface border border-white/[0.08] p-1 rounded-full overflow-x-auto no-scrollbar shadow-xs">
            <button
              type="button"
              onClick={() => setSendTypeFilter('all')}
              aria-pressed={sendTypeFilter === 'all'}
              className={`min-h-[40px] px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors active-press ${
                sendTypeFilter === 'all'
                  ? 'bg-surface-elevated text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All Sends
            </button>
            <button
              type="button"
              onClick={() => setSendTypeFilter('flashes')}
              aria-pressed={sendTypeFilter === 'flashes'}
              className={`min-h-[40px] px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-1 transition-colors active-press ${
                sendTypeFilter === 'flashes'
                  ? 'bg-amber-500/20 text-amber-300 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="w-3 h-3 fill-amber-400 text-amber-400" />
              <span>Flashes</span>
            </button>
            <button
              type="button"
              onClick={() => setSendTypeFilter('sends')}
              aria-pressed={sendTypeFilter === 'sends'}
              className={`min-h-[40px] px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-1 transition-colors active-press ${
                sendTypeFilter === 'sends'
                  ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Check className="w-3 h-3 stroke-[2.5] text-emerald-400" />
              <span>Sends Only</span>
            </button>
            <button
              type="button"
              onClick={() => setSendTypeFilter('projects')}
              aria-pressed={sendTypeFilter === 'projects'}
              className={`min-h-[40px] px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-1 transition-colors active-press ${
                sendTypeFilter === 'projects'
                  ? 'bg-sky-500/20 text-sky-300 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Clock className="w-3 h-3 text-sky-400 stroke-[2.5]" />
              <span>Working</span>
            </button>
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search climber, grade, hold..."
              aria-label="Search recent sends"
              className="w-full min-h-[44px] ds-input text-xs rounded-full pl-9 pr-10 py-2"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Condensed Send List */}
      {filteredSends.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-8 bg-surface border border-white/[0.08] rounded-2xl text-center gap-3 my-6">
          <div className="p-3 bg-surface-elevated rounded-lg" style={{ color: activeColor }}>
            <Trophy className="w-6 h-6 opacity-60" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-200">No sends found</h3>
            <p className="text-xs text-slate-400 max-w-xs mt-1">
              No logged climbs match your current filters. Try selecting &ldquo;All Crew&rdquo; or clearing your search.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedSends.map(({ label: dateLabel, items }) => (
            <div key={dateLabel} className="space-y-2">
              {/* Date Group Header */}
              <div className="flex items-center gap-2 px-1 pt-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-xs font-bold text-slate-200 tracking-wide uppercase">
                  {dateLabel}
                </span>
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  {items.length} {items.length === 1 ? 'log' : 'logs'}
                </span>
                <div className="flex-1 h-px bg-white/[0.06] ml-2" />
              </div>

              {/* Condensed Items List */}
              <div className="flex flex-col gap-1.5">
                {items.map((item) => (
                  <SendFeedItemCard
                    key={item.attempt.id}
                    item={item}
                    relativeTime={formatRelativeTime(item.attempt.logged_at, nowMs)}
                    onSelectBoulder={onSelectBoulder}
                  />
                ))}
              </div>
            </div>
          ))}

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
                Showing {visibleSends.length} of {filteredSends.length}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
