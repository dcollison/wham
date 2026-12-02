import React, { useCallback, useMemo, useState } from 'react';
import { Award, HelpCircle, Medal, Trophy, Zap } from 'lucide-react';
import { Attempt, Boulder, Gym, Profile } from '../../types';
import {
  computeGymCompLeaderboard,
  getAvailableCompMonths,
  getCurrentCompMonth
} from '../../lib/compScoring';
import { HoldBadge } from '../boulders/HoldBadge';
import { HallOfFameSection } from './HallOfFameSection';
import { LeaderboardPodium, PodiumEntry } from './LeaderboardPodium';
import { MonthSelector } from './MonthSelector';
import { ScoringRulesModal } from './ScoringRulesModal';
import { StandingRow } from './StandingRow';

export interface MonthlyCompViewProps {
  boulders: Boulder[];
  attempts: Attempt[];
  climbers: Profile[];
  gyms: Gym[];
  initialGymId?: string;
  initialMonthKey?: string;
  currentUserId?: string;
  activeColor: string;
  onSelectBoulder?: (boulder: Boulder) => void;
  showGymSelector?: boolean;
}

export const MonthlyCompView: React.FC<MonthlyCompViewProps> = React.memo(
  ({
    boulders,
    attempts,
    climbers,
    gyms,
    initialGymId = 'all',
    initialMonthKey,
    currentUserId,
    activeColor,
    onSelectBoulder,
    showGymSelector = true
  }) => {
    const currentMonth = useMemo(() => getCurrentCompMonth(), []);
    const availableMonths = useMemo(() => getAvailableCompMonths(attempts), [attempts]);

    const [selectedGymId, setSelectedGymId] = useState<string>(initialGymId);
    const [selectedPeriod, setSelectedPeriod] = useState<string>(
      () => initialMonthKey || currentMonth.key
    );
    const [expandedClimberId, setExpandedClimberId] = useState<string | null>(null);
    const [showRules, setShowRules] = useState<boolean>(false);
    const [showHallOfFame, setShowHallOfFame] = useState<boolean>(false);

    const leaderboardData = useMemo(
      () =>
        computeGymCompLeaderboard(
          selectedGymId,
          gyms,
          boulders,
          attempts,
          climbers,
          selectedPeriod
        ),
      [selectedGymId, gyms, boulders, attempts, climbers, selectedPeriod]
    );

    const { standings, activeBouldersCount, gymName, monthInfo, isMonthly } = leaderboardData;

    const podiumEntries = useMemo<PodiumEntry[]>(() => {
      return standings.slice(0, 3).map((s, idx) => ({
        climber: s.climber,
        rank: s.rank,
        points: s.totalPoints,
        pointsUnit: 'pts',
        metrics:
          idx === 0
            ? [
                { label: 'Tops', value: s.topsCount, valueClassName: 'text-white' },
                { label: 'Flashes', value: s.flashesCount, valueClassName: 'text-emerald-400' },
                { label: 'Top Grade', value: s.hardestSend || '—', valueClassName: 'text-rose-400' }
              ]
            : [
                { label: 'Tops', value: s.topsCount, valueClassName: 'text-white' },
                { label: 'Flashes', value: s.flashesCount, valueClassName: 'text-emerald-400' }
              ]
      }));
    }, [standings]);

    const handleToggleExpand = useCallback((climberId: string) => {
      setExpandedClimberId((prev) => (prev === climberId ? null : climberId));
    }, []);

    return (
      <>
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ds-card p-4 sm:p-5 shadow-xs">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
              <h2 className="text-base sm:text-lg font-black text-white truncate">
                {gymName} Comp Leaderboard
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
              {isMonthly
                ? `${monthInfo?.label || 'This month'} • ${activeBouldersCount} climbs scored`
                : `${activeBouldersCount} active climbs scored`}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowHallOfFame(true)}
              className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-colors motion-reduce:transition-none border active-press bg-carbon border-white/[0.08] text-slate-200 hover:text-white hover:border-amber-400/40"
            >
              <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Hall of Fame</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-colors motion-reduce:transition-none border active-press bg-carbon border-white/[0.08] text-slate-200 hover:text-white hover:border-white/[0.16]"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Rules</span>
            </button>

            {showGymSelector && (
              <div className="flex p-1 bg-carbon border border-white/[0.08] rounded-full overflow-x-auto no-scrollbar max-w-full">
                <button
                  type="button"
                  onClick={() => setSelectedGymId('all')}
                  style={
                    selectedGymId === 'all'
                      ? { backgroundColor: activeColor, color: '#000000' }
                      : undefined
                  }
                  className={`min-h-[44px] px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors motion-reduce:transition-none active-press ${
                    selectedGymId === 'all'
                      ? 'text-black font-black'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All Gyms
                </button>
                {gyms.map((gym) => (
                  <button
                    key={gym.id}
                    type="button"
                    onClick={() => setSelectedGymId(gym.id)}
                    style={
                      selectedGymId === gym.id
                        ? { backgroundColor: activeColor, color: '#000000' }
                        : undefined
                    }
                    className={`min-h-[44px] px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors motion-reduce:transition-none active-press ${
                      selectedGymId === gym.id
                        ? 'text-black font-black'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {gym.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Period Mode & Month Stepper */}
        <MonthSelector
          selectedPeriod={selectedPeriod}
          currentMonthKey={currentMonth.key}
          availableMonths={availableMonths}
          monthInfo={monthInfo}
          activeBouldersCount={activeBouldersCount}
          onSelectPeriod={setSelectedPeriod}
        />

        {/* Podium: Top 3 Climbers */}
        <LeaderboardPodium entries={podiumEntries} />

        {/* Full Standings List & Expandable Scorecards */}
        <div className="ds-card p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <Medal className="w-4 h-4" style={{ color: activeColor }} />
              <h3 className="text-sm font-bold text-white">Standings</h3>
            </div>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {standings.length} Climbers
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {standings.map((standing) => {
              const isExpanded = expandedClimberId === standing.climber.id;
              const isMe = standing.climber.id === currentUserId;

              return (
                <StandingRow
                  key={standing.climber.id}
                  rank={standing.rank}
                  climber={standing.climber}
                  hasPoints={standing.totalPoints > 0}
                  subtitle={
                    <>
                      {standing.topsCount} tops • {standing.flashesCount} flashes
                      {standing.hardestSend ? ` • Top ${standing.hardestSend}` : ''}
                    </>
                  }
                  points={standing.totalPoints}
                  pointsSublabel={`${standing.basePoints.toLocaleString()} + ${standing.flashBonusPoints.toLocaleString()}`}
                  isCurrentUser={isMe}
                  accentColor={activeColor}
                  expandable
                  isExpanded={isExpanded}
                  onToggleExpand={() => handleToggleExpand(standing.climber.id)}
                >
                  {isExpanded && (
                    <div className="p-3.5 sm:p-4 bg-carbon/80 border-t border-white/[0.08] flex flex-col gap-3 animate-fadeIn">
                      <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                        <span className="font-sans font-bold text-slate-200 truncate">
                          {isMonthly
                            ? `Topped in ${monthInfo?.label || 'Month'} (${standing.toppedBoulders.length})`
                            : `Active Boulders Topped (${standing.toppedBoulders.length})`}
                        </span>

                        <span className="text-xs text-slate-400 shrink-0">
                          {isMonthly ? 'Score' : 'Completion'}:{' '}
                          <strong className="font-bold text-white">
                            {isMonthly
                              ? `${standing.totalPoints.toLocaleString()} pts`
                              : `${standing.completionPercentage}%`}
                          </strong>
                        </span>
                      </div>

                      {standing.toppedBoulders.length === 0 ? (
                        <div className="py-4 text-center text-xs text-slate-400">
                          {isMonthly
                            ? `No climbs topped during ${monthInfo?.label || 'this month'}.`
                            : 'No active boulders topped yet in this gym.'}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {standing.toppedBoulders.map((item) => {
                            const content = (
                              <>
                                <HoldBadge
                                  color={item.boulder.hold_colour}
                                  grade={item.grade}
                                  isComp={item.boulder.is_comp}
                                  compNumber={item.boulder.comp_number}
                                  size="sm"
                                />

                                <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                                  {item.isFlash ? (
                                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold flex items-center gap-0.5">
                                      <Zap className="w-2.5 h-2.5 fill-emerald-400" /> Flash
                                    </span>
                                  ) : (
                                    <span className="text-[11px] text-slate-400">
                                      {item.attemptsCount}{' '}
                                      {item.attemptsCount === 1 ? 'try' : 'tries'}
                                    </span>
                                  )}
                                  <span className="font-bold text-slate-100 text-xs">
                                    +{item.totalPoints} pts
                                  </span>
                                </div>
                              </>
                            );

                            return onSelectBoulder ? (
                              <button
                                key={item.boulder.id}
                                type="button"
                                onClick={() => onSelectBoulder(item.boulder)}
                                className="min-h-[44px] w-full p-2 rounded-lg bg-surface border border-white/[0.08] hover:border-white/[0.16] flex items-center justify-between gap-2 text-xs text-left transition-colors motion-reduce:transition-none active-press"
                              >
                                {content}
                              </button>
                            ) : (
                              <div
                                key={item.boulder.id}
                                className="min-h-[44px] p-2 rounded-lg bg-surface border border-white/[0.08] flex items-center justify-between gap-2 text-xs"
                              >
                                {content}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </StandingRow>
              );
            })}
          </div>
        </div>

        {/* Modals via Wave 3 ModalShell */}
        <HallOfFameSection
          isOpen={showHallOfFame}
          onClose={() => setShowHallOfFame(false)}
          gymId={selectedGymId}
          gymName={gymName}
          gyms={gyms}
          boulders={boulders}
          attempts={attempts}
          climbers={climbers}
          selectedPeriod={selectedPeriod}
          onSelectMonth={setSelectedPeriod}
        />

        <ScoringRulesModal
          isOpen={showRules}
          onClose={() => setShowRules(false)}
          initialTab="monthly"
          accentColor={activeColor}
        />
      </>
    );
  }
);
MonthlyCompView.displayName = 'MonthlyCompView';
