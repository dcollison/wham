import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuthState, useAuthActions } from './context/AuthContext';
import { useGymData, useGymIndexes, useGymActions } from './context/GymContext';
import { useHashRoute } from './hooks/useHashRoute';
import { Header } from './components/Header';
import { Navigation } from './components/Navigation';
import { BouldersView } from './components/boulders/BouldersView';
import { PasscodeGate, usePasscodeGate } from './components/PasscodeGate';
import { TabLoadingFallback, ModalLoadingFallback, WelcomeClimberModal } from './components/ui';
import { Boulder } from './types';
import { STORAGE_KEYS, getStorageString, setStorageString } from './lib/storage';
import { getAreaResetInfo } from './lib/resetStatus';

// Chunk loaders (reused by React.lazy + idle/touch prefetching so tab switches & QuickLog feel instant)
const loadCrewFeedView = () => import('./components/feed/CrewFeedView').then((m) => ({ default: m.CrewFeedView }));
const loadCompLeaderboard = () => import('./components/leaderboard/CompLeaderboard').then((m) => ({ default: m.CompLeaderboard }));
const loadStatsDashboard = () => import('./components/stats/StatsDashboard').then((m) => ({ default: m.StatsDashboard }));
const loadWrappedView = () => import('./components/wrapped/WrappedView').then((m) => ({ default: m.WrappedView }));
const loadCircleView = () => import('./components/settings/CircleView').then((m) => ({ default: m.CircleView }));
const loadQuickLogModal = () => import('./components/boulders/QuickLogModal').then((m) => ({ default: m.QuickLogModal }));
const loadBoulderDetailModal = () => import('./components/boulders/BoulderDetailModal').then((m) => ({ default: m.BoulderDetailModal }));
const loadAddBoulderModal = () => import('./components/boulders/AddBoulderModal').then((m) => ({ default: m.AddBoulderModal }));
const loadBulkAddBouldersModal = () => import('./components/boulders/BulkAddBouldersModal').then((m) => ({ default: m.BulkAddBouldersModal }));
const loadAreaResetModal = () => import('./components/boulders/AreaResetModal').then((m) => ({ default: m.AreaResetModal }));

const CrewFeedView = React.lazy(loadCrewFeedView);
const CompLeaderboard = React.lazy(loadCompLeaderboard);
const StatsDashboard = React.lazy(loadStatsDashboard);
const WrappedView = React.lazy(loadWrappedView);
const CircleView = React.lazy(loadCircleView);

const QuickLogModal = React.lazy(loadQuickLogModal);
const BoulderDetailModal = React.lazy(loadBoulderDetailModal);
const AddBoulderModal = React.lazy(loadAddBoulderModal);
const BulkAddBouldersModal = React.lazy(loadBulkAddBouldersModal);
const AreaResetModal = React.lazy(loadAreaResetModal);

const TAB_PREFETCHERS: Partial<Record<import('./hooks/useHashRoute').AppTab, () => Promise<unknown>>> = {
  beta: loadCrewFeedView,
  comp: loadCompLeaderboard,
  stats: loadStatsDashboard,
  wrapped: loadWrappedView,
  settings: loadCircleView
};

const EMPTY_BOULDERS: Boulder[] = [];

export function App() {
  const { isUnlocked: isPasscodeUnlocked, unlock: handleUnlockApp, lock: handleLockApp } = usePasscodeGate();
  const { currentUser, climbers, isDemoMode } = useAuthState();
  const {
    switchClimber, updateDisplayName, updateAccentColor, updateAvatarIcon,
    updateClimber, addClimber, removeClimber
  } = useAuthActions();

  const {
    gyms, currentGym, areas, currentArea, boulders, attempts, comments,
    featureRequests, showArchived, orderedActiveBouldersInCurrentArea, reviews, loading,
    pendingSyncStatus
  } = useGymData();
  const { bouldersById, areasById, getBoulderAttempts, getBoulderComments } = useGymIndexes();
  const {
    setCurrentGym, setCurrentArea, setShowArchived, retryPendingSync, logAttempt, deleteAttempt,
    addBoulder, bulkAddBoulders, archiveBoulder, updateBoulder, deleteBoulder,
    moveBoulder, archiveAreaBoulders, addComment, deleteComment, toggleAreaCompWall
  } = useGymActions();

  const { currentTab, settingsInitialTab, navigateToTab, navigateToSettings } = useHashRoute();
  const activeColor = currentUser?.accent_color || '#F59E0B';

  const [quickLogBoulder, setQuickLogBoulder] = useState<Boulder | null>(null);
  const [quickLogTargetUserId, setQuickLogTargetUserId] = useState<string | undefined>(undefined);
  const [detailBoulder, setDetailBoulder] = useState<Boulder | null>(null);
  const [modalNavBoulders, setModalNavBoulders] = useState<Boulder[] | undefined>(undefined);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBulkAddOpen, setIsBulkAddOpen] = useState(false);
  const [isAreaResetOpen, setIsAreaResetOpen] = useState(false);
  const [hasChosenClimber, setHasChosenClimber] = useState<boolean>(() =>
    Boolean(getStorageString(STORAGE_KEYS.ACTIVE_PROFILE, ''))
  );

  const handleOpenQuickLog = useCallback((boulder: Boulder, targetUserId?: string, navList?: Boulder[]) => {
    setQuickLogBoulder(boulder);
    setQuickLogTargetUserId(targetUserId || currentUser?.id);
    setModalNavBoulders(navList);
  }, [currentUser?.id]);

  const handleOpenDetails = useCallback((boulder: Boulder, navList?: Boulder[]) => {
    setDetailBoulder(boulder);
    setModalNavBoulders(navList);
  }, []);

  const [lastViewedFeedTime, setLastViewedFeedTime] = useState<string>(() => {
    const saved = getStorageString(STORAGE_KEYS.LAST_VIEWED_FEED, '');
    if (saved) return saved;
    const now = new Date().toISOString();
    setStorageString(STORAGE_KEYS.LAST_VIEWED_FEED, now);
    return now;
  });

  useEffect(() => {
    if (currentTab !== 'beta') return;
    const now = new Date().toISOString();
    setLastViewedFeedTime(now);
    setStorageString(STORAGE_KEYS.LAST_VIEWED_FEED, now);
  }, [currentTab]);

  // Quietly prefetch hot modal & tab chunks after first paint so tapping Comp/QuickLog/Stats is instant
  useEffect(() => {
    if (!isPasscodeUnlocked || typeof window === 'undefined') return;
    let cancelled = false;
    const prefetchHotChunks = () => {
      if (cancelled) return;
      void loadQuickLogModal();
      void loadCompLeaderboard();
      void loadBoulderDetailModal();
      setTimeout(() => {
        if (cancelled) return;
        void loadCrewFeedView();
        void loadStatsDashboard();
        void loadWrappedView();
        void loadCircleView();
      }, 1500);
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const idleId = w.requestIdleCallback(prefetchHotChunks, { timeout: 1200 });
      return () => {
        cancelled = true;
        w.cancelIdleCallback?.(idleId);
      };
    }
    const timer = setTimeout(prefetchHotChunks, 800);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isPasscodeUnlocked]);

  const handlePrefetchTab = useCallback((tab: import('./hooks/useHashRoute').AppTab) => {
    const loader = TAB_PREFETCHERS[tab];
    if (loader) void loader();
  }, []);

  const unreadFeedCommentsCount = useMemo(() => {
    if (!lastViewedFeedTime) return 0;
    const lastTs = new Date(lastViewedFeedTime).getTime();
    return comments.filter((c) => new Date(c.created_at).getTime() > lastTs && c.user_id !== currentUser?.id).length;
  }, [comments, lastViewedFeedTime, currentUser?.id]);

  const openIdeasCount = useMemo(
    () => featureRequests.filter((r) => r.status !== 'shipped').length,
    [featureRequests]
  );

  const activeGymId = currentGym?.id || gyms[0]?.id || '';
  const currentGymBoulders = useMemo(
    () => (isAddModalOpen || isBulkAddOpen ? boulders.filter((b) => b.gym_id === activeGymId) : EMPTY_BOULDERS),
    [isAddModalOpen, isBulkAddOpen, boulders, activeGymId]
  );

  const handleOpenProfileSwitcher = useCallback(() => navigateToSettings('crew'), [navigateToSettings]);
  const handleOpenBackups = useCallback(() => navigateToSettings('backups'), [navigateToSettings]);
  const handleOpenIdeas = useCallback(() => navigateToSettings('ideas'), [navigateToSettings]);
  const handleOpenAddBoulder = useCallback(() => setIsAddModalOpen(true), []);
  const handleOpenBulkAdd = useCallback(() => setIsBulkAddOpen(true), []);
  const handleToggleShowArchived = useCallback(() => setShowArchived((prev) => !prev), [setShowArchived]);
  const handleOpenAreaReset = useCallback(() => {
    if (!currentArea) {
      alert('To archive an entire wall, please select a specific Area tab first.');
      return;
    }
    setIsAreaResetOpen(true);
  }, [currentArea]);

  if (!isPasscodeUnlocked) {
    return <PasscodeGate onUnlock={handleUnlockApp} />;
  }

  const navList = modalNavBoulders ?? orderedActiveBouldersInCurrentArea;
  const activeDetailBoulder = detailBoulder ? bouldersById.get(detailBoulder.id) || detailBoulder : null;

  return (
    <div className="min-h-screen bg-carbon text-slate-100 flex flex-col relative">
      <div className="ambient-bg" aria-hidden="true" />

      <Header
        currentTab={currentTab} currentGym={currentGym} gyms={gyms} onSelectGym={setCurrentGym}
        currentArea={currentArea} areas={areas} onSelectArea={setCurrentArea}
        currentUser={currentUser} climbers={climbers} boulders={boulders}
        onOpenProfileSwitcher={handleOpenProfileSwitcher} onOpenAddBoulder={handleOpenAddBoulder}
        onOpenBulkAdd={handleOpenBulkAdd} onOpenAreaReset={handleOpenAreaReset}
        onOpenBackups={handleOpenBackups} onOpenIdeas={handleOpenIdeas}
        openIdeasCount={openIdeasCount} showArchived={showArchived}
        onToggleShowArchived={handleToggleShowArchived} onToggleAreaCompWall={toggleAreaCompWall}
        isDemoMode={isDemoMode} isSyncing={loading}
        pendingSyncStatus={pendingSyncStatus} onRetryPendingSync={retryPendingSync}
      />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-32 sm:pb-28 flex flex-col gap-6 sm:gap-8">
        {currentTab === 'boulders' && (
          <BouldersView
            onOpenQuickLog={handleOpenQuickLog} onOpenDetails={handleOpenDetails}
            onOpenAddBoulder={handleOpenAddBoulder} onOpenBulkAdd={handleOpenBulkAdd}
          />
        )}

        {currentTab === 'beta' && (
          <React.Suspense fallback={<TabLoadingFallback />}>
            <CrewFeedView
              comments={comments} attempts={attempts} boulders={boulders} climbers={climbers}
              gyms={gyms} areas={areas} currentUserId={currentUser?.id}
              onSelectBoulder={handleOpenDetails} onQuickLog={handleOpenQuickLog}
              onAddComment={addComment} onDeleteComment={deleteComment}
            />
          </React.Suspense>
        )}

        {currentTab === 'comp' && (
          <React.Suspense fallback={<TabLoadingFallback />}>
            <CompLeaderboard
              boulders={boulders} attempts={attempts} climbers={climbers} gyms={gyms} areas={areas}
              initialGymId={currentGym?.id || 'all'} currentUserId={currentUser?.id}
              onSelectBoulder={handleOpenDetails} onLogAttempt={logAttempt}
              onDeleteAttempt={deleteAttempt} showGymSelector={true}
            />
          </React.Suspense>
        )}

        {currentTab === 'stats' && (
          <React.Suspense fallback={<TabLoadingFallback />}>
            <StatsDashboard
              boulders={boulders} attempts={attempts} climbers={climbers} gyms={gyms} areas={areas}
              currentUserId={currentUser?.id} onSelectBoulder={handleOpenDetails} reviews={reviews}
            />
          </React.Suspense>
        )}

        {currentTab === 'wrapped' && (
          <React.Suspense fallback={<TabLoadingFallback />}>
            <WrappedView
              boulders={boulders} attempts={attempts} climbers={climbers} gyms={gyms} areas={areas}
              currentUserId={currentUser?.id} onSelectBoulder={handleOpenDetails}
            />
          </React.Suspense>
        )}

        {currentTab === 'settings' && (
          <React.Suspense fallback={<TabLoadingFallback />}>
            <CircleView
              currentUser={currentUser} climbers={climbers} onSwitchClimber={switchClimber}
              onUpdateDisplayName={updateDisplayName} onUpdateAccentColor={updateAccentColor}
              onUpdateAvatarIcon={updateAvatarIcon} onUpdateClimber={updateClimber}
              onAddClimber={addClimber} onRemoveClimber={removeClimber}
              onLockApp={handleLockApp} initialTab={settingsInitialTab}
            />
          </React.Suspense>
        )}
      </main>

      {quickLogBoulder && (
        <React.Suspense fallback={<ModalLoadingFallback />}>
          <QuickLogModal
            boulder={bouldersById.get(quickLogBoulder.id) || quickLogBoulder} isOpen={true}
            onClose={() => { setQuickLogBoulder(null); setQuickLogTargetUserId(undefined); }}
            onSave={logAttempt} onDelete={deleteAttempt} climbers={climbers}
            currentUserId={currentUser?.id} initialTargetUserId={quickLogTargetUserId}
            attempts={attempts} filteredBoulders={navList} areas={areas}
            areaName={areasById.get(quickLogBoulder.area_id)?.name}
            onNavigateBoulder={setQuickLogBoulder}
            onOpenDetails={(b) => { setQuickLogBoulder(null); setQuickLogTargetUserId(undefined); setDetailBoulder(b); }}
          />
        </React.Suspense>
      )}

      {activeDetailBoulder && (
        <React.Suspense fallback={<ModalLoadingFallback />}>
          <BoulderDetailModal
            boulder={activeDetailBoulder} isOpen={true} onClose={() => setDetailBoulder(null)}
            attempts={getBoulderAttempts(activeDetailBoulder.id)} comments={getBoulderComments(activeDetailBoulder.id)}
            climbers={climbers} currentUserId={currentUser?.id} areas={areas}
            areaName={areasById.get(activeDetailBoulder.area_id)?.name}
            gymName={gyms.find((g) => g.id === activeDetailBoulder.gym_id)?.name}
            onQuickLog={handleOpenQuickLog} onAddComment={addComment} onDeleteComment={deleteComment}
            onToggleArchive={archiveBoulder} onUpdateBoulder={updateBoulder}
            onDeleteBoulder={deleteBoulder} onMoveBoulder={moveBoulder}
            filteredBoulders={navList} onNavigateBoulder={setDetailBoulder}
          />
        </React.Suspense>
      )}

      {isAddModalOpen && (
        <React.Suspense fallback={<ModalLoadingFallback />}>
          <AddBoulderModal
            isOpen={true} onClose={() => setIsAddModalOpen(false)} gymId={activeGymId}
            areaId={currentArea?.id || null} areaName={currentArea?.name || `${currentGym?.name || 'Gym'} • All Areas`}
            areas={areas} existingBoulders={currentGymBoulders}
            onSwitchToBulk={() => { setIsAddModalOpen(false); setIsBulkAddOpen(true); }}
            onAdd={async (p) => { await addBoulder(p); }}
          />
        </React.Suspense>
      )}

      {isBulkAddOpen && (
        <React.Suspense fallback={<ModalLoadingFallback />}>
          <BulkAddBouldersModal
            isOpen={true} onClose={() => setIsBulkAddOpen(false)} gymId={activeGymId}
            areaId={currentArea?.id || null} areaName={currentArea?.name || `${currentGym?.name || 'Gym'} • All Areas`}
            areas={areas} existingBoulders={currentGymBoulders}
            onBulkAdd={async (p) => { await bulkAddBoulders(p); }}
            onSwitchToSingle={() => { setIsBulkAddOpen(false); setIsAddModalOpen(true); }}
          />
        </React.Suspense>
      )}

      {isAreaResetOpen && (
        <React.Suspense fallback={<ModalLoadingFallback />}>
          <AreaResetModal
            isOpen={true} onClose={() => setIsAreaResetOpen(false)}
            areaName={currentArea?.name || 'Current Area'} activeCount={orderedActiveBouldersInCurrentArea.length}
            resetInfo={currentArea ? getAreaResetInfo(currentArea.id, boulders) : null}
            onConfirm={async () => { if (currentArea) await archiveAreaBoulders(currentArea.id); }}
            onConfirmAndBulkAdd={async () => {
              if (currentArea) { await archiveAreaBoulders(currentArea.id); setIsBulkAddOpen(true); }
            }}
          />
        </React.Suspense>
      )}

      <WelcomeClimberModal
        isOpen={!hasChosenClimber} activeColor={activeColor} climbers={climbers}
        onSelectClimber={(id) => { switchClimber(id); setHasChosenClimber(true); }}
        onAddNewClimber={() => { setHasChosenClimber(true); navigateToSettings('crew'); }}
      />

      <Navigation
        currentTab={currentTab}
        onSelectTab={navigateToTab}
        onPrefetchTab={handlePrefetchTab}
        unreadCommentsCount={unreadFeedCommentsCount}
      />
    </div>
  );
}
