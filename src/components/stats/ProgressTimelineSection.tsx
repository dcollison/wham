import React, { useState } from 'react';
import { Activity, Calendar, ChevronDown, ChevronUp, Flame, TrendingUp, Zap } from 'lucide-react';
import { Boulder, Profile } from '../../types';
import { HoldBadge } from '../boulders/HoldBadge';
import { TimelineData } from './selectors';
import { ProgressTimelineChart, TimelineChartMode } from './ProgressTimelineChart';

interface ProgressTimelineSectionProps {
  timelineData: TimelineData;
  viewMode: 'my' | 'group';
  climbers: Profile[];
  activeColor: string;
  onSelectBoulder?: (boulder: Boulder) => void;
}

const MODE_OPTIONS: ReadonlyArray<{
  id: TimelineChartMode;
  label: string;
  icon: typeof Flame;
}> = [
  { id: 'grade', label: 'Max Grade', icon: Flame },
  { id: 'cumulative', label: 'Cumulative', icon: TrendingUp },
  { id: 'volume', label: 'Session Volume', icon: Activity }
];

export const ProgressTimelineSection: React.FC<ProgressTimelineSectionProps> = React.memo(
  ({ timelineData, viewMode, climbers, activeColor, onSelectBoulder }) => {
    const [timelineMode, setTimelineMode] = useState<TimelineChartMode>('grade');
    const [expandedSessionDate, setExpandedSessionDate] = useState<string | null>(null);

    return (
      <div className="stats-section-deferred ds-card p-4 sm:p-5 flex flex-col gap-5 shadow-xs">
        {/* Section Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: `${activeColor}15`,
                borderColor: `${activeColor}30`,
                color: activeColor
              }}
            >
              <TrendingUp className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-white truncate">Progress Over Time</h3>
          </div>

          {/* Mode Switcher Pills (>=44px tap targets) */}
          <div
            className="flex p-1 bg-surface-elevated border border-white/[0.08] rounded-full overflow-x-auto no-scrollbar shadow-xs max-w-full"
            role="group"
            aria-label="Timeline chart metric"
          >
            {MODE_OPTIONS.map(({ id, label, icon: Icon }) => {
              const isActive = timelineMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setTimelineMode(id)}
                  style={isActive ? { backgroundColor: activeColor, color: '#000000' } : undefined}
                  className={`flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all active-press shrink-0 ${
                    isActive
                      ? 'text-black font-extrabold shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chart View */}
        {timelineData.sessions.length === 0 ? (
          <div className="p-8 rounded-xl bg-surface-elevated/40 border border-white/[0.06] text-center flex flex-col items-center gap-2">
            <Calendar className="w-6 h-6 text-slate-400 mb-1" />
            <p className="text-xs font-bold text-slate-300">No session history recorded yet</p>
            <p className="text-[11px] text-slate-400 max-w-xs">
              Log boulder attempts and sends to automatically map out your progression over time.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* SVG Visual Progression Chart */}
            <div className="w-full bg-surface-elevated/30 rounded-xl border border-white/[0.06] p-3.5 sm:p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-slate-400 px-1 gap-2 flex-wrap">
                <span className="font-medium text-slate-300">
                  {timelineMode === 'grade' && 'Peak Grade Sent per Session'}
                  {timelineMode === 'cumulative' && 'Total Sends Trajectory'}
                  {timelineMode === 'volume' && 'Tops Logged per Gym Visit'}
                </span>

                {viewMode === 'group' && (
                  <div className="flex items-center gap-2.5 text-[11px] flex-wrap">
                    {climbers.map((c) => (
                      <span key={c.id} className="flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: c.accent_color || activeColor }}
                        />
                        <span className="text-slate-300 font-medium max-w-[90px] truncate">
                          {c.display_name}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <ProgressTimelineChart
                timelineData={timelineData}
                timelineMode={timelineMode}
                viewMode={viewMode}
                activeColor={activeColor}
              />
            </div>

            {/* Recent Sessions Activity Cards */}
            <div className="flex flex-col gap-2 pt-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Recent Sessions Log
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {timelineData.recentSessions.map((session) => {
                  const isExpanded = expandedSessionDate === session.date;
                  return (
                    <div
                      key={session.date}
                      className="p-3 rounded-xl bg-surface-elevated/40 border border-white/[0.06] flex flex-col justify-between gap-2.5 hover:border-white/[0.12] transition-colors min-w-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-200 font-mono tabular-nums truncate">
                          {session.fullDateLabel}
                        </span>
                        {session.sessionMaxGrade && (
                          <span
                            style={{
                              backgroundColor: `${activeColor}20`,
                              borderColor: `${activeColor}40`,
                              color: activeColor
                            }}
                            className="font-mono tabular-nums text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0"
                          >
                            {session.sessionMaxGrade}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs font-mono tabular-nums gap-2">
                        <span className="text-emerald-400 font-bold">
                          {session.totalSends} {session.totalSends === 1 ? 'send' : 'sends'}
                        </span>
                        {session.totalFlashes > 0 && (
                          <span className="text-amber-400 font-bold flex items-center gap-1">
                            <Zap className="w-3 h-3 fill-amber-400 shrink-0" />
                            <span>{session.totalFlashes} flashed</span>
                          </span>
                        )}
                      </div>

                      {session.sendsList.length > 0 && (
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedSessionDate(isExpanded ? null : session.date)}
                          className="flex items-center justify-between min-h-[44px] pt-1.5 border-t border-white/[0.04] text-[11px] text-slate-400 hover:text-white transition-colors font-mono tabular-nums"
                        >
                          <span className="font-sans">
                            {isExpanded
                              ? 'Hide climbed problems'
                              : `View ${session.sendsList.length} ${
                                  session.sendsList.length === 1 ? 'problem' : 'problems'
                                }`}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                          )}
                        </button>
                      )}

                      {isExpanded && session.sendsList.length > 0 && (
                        <div className="flex flex-col gap-1.5 pt-1 animate-in fade-in">
                          {session.sendsList.slice(0, 5).map((item, idx) => (
                            <button
                              key={item.attempt.id || `${item.boulder.id}-${idx}`}
                              type="button"
                              onClick={() => onSelectBoulder?.(item.boulder)}
                              disabled={!onSelectBoulder}
                              className="w-full min-h-[38px] flex items-center justify-between gap-2 p-1.5 rounded-lg bg-surface hover:bg-surface-elevated disabled:hover:bg-surface transition-colors text-left"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <HoldBadge
                                  color={item.boulder.hold_colour}
                                  grade={item.boulder.grade}
                                  isComp={item.boulder.is_comp}
                                  compNumber={item.boulder.comp_number}
                                  size="sm"
                                />
                                {viewMode === 'group' && item.climber && (
                                  <span className="text-[10px] text-slate-300 font-medium truncate">
                                    {item.climber.display_name}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                                {item.attempt.status === 'flashed'
                                  ? 'Flash'
                                  : `${item.attempt.attempt_count}t`}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);

ProgressTimelineSection.displayName = 'ProgressTimelineSection';
