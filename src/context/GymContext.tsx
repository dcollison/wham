import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type {
  Attempt,
  Boulder,
  BoulderReview,
  Comment,
  FeatureRequest,
  Gym,
  GymArea
} from '../types';
import {
  createBackupPayload,
  getLocalSnapshotsMeta,
  type LocalSnapshotMeta
} from '../lib/backup';
import {
  STORAGE_KEYS,
  getStorageString,
  setStorageJson,
  setStorageString
} from '../lib/storage';
import { useAuth } from './AuthContext';
import {
  persistAttemptsCache,
  readInitialAreas,
  readInitialAttempts,
  readInitialBoulders,
  readInitialComments,
  readInitialFeatureRequests,
  readInitialGyms,
  readInitialReviews
} from './gym/hydration';
import {
  EMPTY_AREAS,
  EMPTY_ATTEMPTS,
  EMPTY_COMMENTS,
  EMPTY_REVIEWS,
  buildAreaIndexes,
  buildAttemptIndexes,
  buildBoulderIndexes,
  buildCommentIndexes,
  buildReviewIndexes,
  computeOrderedActiveBoulders,
  makeAttemptUserKey
} from './gym/indexes';
import { useGymRealtimeSync } from './gym/realtimeSync';
import { useBackupActions } from './gym/useBackupActions';
import { useAreaActions } from './gym/useAreaActions';
import { useBoulderActions } from './gym/useBoulderActions';
import { useAttemptActions } from './gym/useAttemptActions';
import { useReviewActions } from './gym/useReviewActions';
import { useFeatureRequestActions } from './gym/useFeatureRequestActions';
import type {
  AddBoulderParams,
  GymActionsContextValue,
  GymContextType,
  GymContextValue,
  GymDataContextValue,
  GymIndexes,
  GymIndexesContextValue,
  GymStateSetters,
  GymStateSnapshot,
  PrunePhotosResult,
  RestoreBackupResult,
  SaveReviewParams,
  SubmitFeatureRequestParams,
  SyncSnapshotsResult,
  UpdateBoulderInput
} from './gym/types';

export type {
  AddBoulderParams,
  GymActionsContextValue,
  GymContextType,
  GymContextValue,
  GymDataContextValue,
  GymIndexes,
  GymIndexesContextValue,
  PrunePhotosResult,
  RestoreBackupResult,
  SaveReviewParams,
  SubmitFeatureRequestParams,
  SyncSnapshotsResult,
  UpdateBoulderInput
};

const GymDataContext = createContext<GymDataContextValue | undefined>(undefined);
const GymIndexesContext = createContext<GymIndexesContextValue | undefined>(undefined);
const GymActionsContext = createContext<GymActionsContextValue | undefined>(undefined);
const GymContext = createContext<GymContextValue | undefined>(undefined);

export const GymProvider: React.FC<{ children: React.ReactNode; isLocked?: boolean }> = ({
  children,
  isLocked = false
}) => {
  const { currentUser, climbers, climbersById, isDemoMode, restoreProfilesFromBackup } = useAuth();

  const [gyms, setGyms] = useState<Gym[]>(readInitialGyms);
  const [currentGym, setCurrentGymState] = useState<Gym | null>(null);
  const [areas, setAreas] = useState<GymArea[]>(readInitialAreas);
  const [currentArea, setCurrentAreaState] = useState<GymArea | null>(null);
  const [boulders, setBoulders] = useState<Boulder[]>(readInitialBoulders);
  const [attempts, setAttempts] = useState<Attempt[]>(readInitialAttempts);
  const [comments, setComments] = useState<Comment[]>(readInitialComments);
  const [featureRequests, setFeatureRequests] = useState<FeatureRequest[]>(
    readInitialFeatureRequests
  );
  const [reviews, setReviews] = useState<BoulderReview[]>(readInitialReviews);
  const [snapshots, setSnapshots] = useState<LocalSnapshotMeta[]>(() => getLocalSnapshotsMeta());
  // If localStorage already has cached gyms & boulders, render immediately with 0ms loading block
  const [loading, setLoading] = useState<boolean>(
    () => !(gyms.length > 0 && boulders.length > 0)
  );
  const [showArchived, setShowArchived] = useState<boolean>(false);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const attemptMutationVersionRef = useRef<number>(0);

  // Passcode gate status detection
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    return getStorageString(STORAGE_KEYS.PASSCODE_UNLOCKED) === 'true';
  });

  useEffect(() => {
    const handlePasscodeChange = () => {
      setIsUnlocked(getStorageString(STORAGE_KEYS.PASSCODE_UNLOCKED) === 'true');
    };
    window.addEventListener('wham_passcode_status_changed', handlePasscodeChange);
    window.addEventListener('storage', handlePasscodeChange);
    return () => {
      window.removeEventListener('wham_passcode_status_changed', handlePasscodeChange);
      window.removeEventListener('storage', handlePasscodeChange);
    };
  }, []);

  const isNetworkGated = isLocked || !isUnlocked;

  // Granular memoized O(1) lookup Maps so attempt logs never re-sort boulders or areas
  const areaIndexes = useMemo(() => buildAreaIndexes(areas), [areas]);
  const boulderIndexes = useMemo(() => buildBoulderIndexes(boulders), [boulders]);
  const attemptIndexes = useMemo(() => buildAttemptIndexes(attempts), [attempts]);
  const commentsByBoulder = useMemo(() => buildCommentIndexes(comments), [comments]);
  const reviewsByBoulder = useMemo(() => buildReviewIndexes(reviews), [reviews]);

  const indexes = useMemo<GymIndexes>(
    () => ({
      bouldersById: boulderIndexes.bouldersById,
      bouldersByArea: boulderIndexes.bouldersByArea,
      displayOrderByBoulderId: boulderIndexes.displayOrderByBoulderId,
      areasById: areaIndexes.areasById,
      areasByGym: areaIndexes.areasByGym,
      attemptsByBoulder: attemptIndexes.attemptsByBoulder,
      attemptsByBoulderUser: attemptIndexes.attemptsByBoulderUser,
      commentsByBoulder,
      reviewsByBoulder
    }),
    [areaIndexes, boulderIndexes, attemptIndexes, commentsByBoulder, reviewsByBoulder]
  );

  // Clockwise-ordered active boulders in current area (independent of attempt/comment/review churn)
  const orderedActiveBouldersInCurrentArea = useMemo(
    () =>
      computeOrderedActiveBoulders({
        currentGym,
        currentArea,
        showArchived,
        boulders,
        bouldersByArea: boulderIndexes.bouldersByArea,
        areasByGym: areaIndexes.areasByGym
      }),
    [
      currentGym,
      currentArea,
      showArchived,
      boulders,
      boulderIndexes.bouldersByArea,
      areaIndexes.areasByGym
    ]
  );

  // Synchronized latest-state snapshot for zero-churn action callbacks
  const stateRef = useRef<GymStateSnapshot>({
    gyms,
    currentGym,
    areas,
    currentArea,
    boulders,
    attempts,
    comments,
    reviews,
    featureRequests,
    snapshots,
    indexes,
    currentUser,
    climbers,
    climbersById,
    isDemoMode
  });
  stateRef.current = {
    gyms,
    currentGym,
    areas,
    currentArea,
    boulders,
    attempts,
    comments,
    reviews,
    featureRequests,
    snapshots,
    indexes,
    currentUser,
    climbers,
    climbersById,
    isDemoMode
  };

  const setters = useMemo<GymStateSetters>(
    () => ({
      setGyms,
      setAreas,
      setCurrentAreaState,
      setBoulders,
      setAttempts,
      setComments,
      setReviews,
      setFeatureRequests,
      setSnapshots,
      setLoading
    }),
    []
  );

  // Initialize active gym & area from stored preferences or defaults
  useEffect(() => {
    if (gyms.length > 0 && !currentGym) {
      const savedGymId = getStorageString(STORAGE_KEYS.ACTIVE_GYM);
      const gym = gyms.find((g) => g.id === savedGymId) || gyms[0];
      setCurrentGymState(gym);
    }
  }, [gyms, currentGym]);

  useEffect(() => {
    if (!currentGym) return;
    const gymAreas = indexes.areasByGym.get(currentGym.id) ?? EMPTY_AREAS;
    const savedAreaId = getStorageString(`wham_active_area_${currentGym.id}`);
    if (savedAreaId === 'all') {
      setCurrentAreaState((prev) => (prev === null ? prev : null));
    } else if (savedAreaId) {
      const area = gymAreas.find((a) => a.id === savedAreaId) || null;
      setCurrentAreaState((prev) =>
        prev?.id === area?.id && prev?.name === area?.name && prev?.image_url === area?.image_url
          ? prev
          : area
      );
    } else if (currentArea && currentArea.gym_id !== currentGym.id) {
      setCurrentAreaState((prev) => (prev === null ? prev : null));
    }
  }, [currentGym, indexes.areasByGym, currentArea]);

  const setCurrentGym = useCallback((gym: Gym, overrideArea?: GymArea | null) => {
    setCurrentGymState(gym);
    setStorageString(STORAGE_KEYS.ACTIVE_GYM, gym.id);
    if (overrideArea !== undefined) {
      setCurrentAreaState(overrideArea);
      setStorageString(`wham_active_area_${gym.id}`, overrideArea ? overrideArea.id : 'all');
      return;
    }
    const gymAreas = stateRef.current.indexes.areasByGym.get(gym.id) ?? EMPTY_AREAS;
    const savedAreaId = getStorageString(`wham_active_area_${gym.id}`);
    if (savedAreaId === 'all') {
      setCurrentAreaState(null);
    } else if (savedAreaId) {
      setCurrentAreaState(gymAreas.find((a) => a.id === savedAreaId) || null);
    } else {
      setCurrentAreaState(null);
    }
  }, []);

  const setCurrentArea = useCallback((area: GymArea | null) => {
    setCurrentAreaState(area);
    const activeGym = stateRef.current.currentGym;
    if (activeGym) {
      setStorageString(`wham_active_area_${activeGym.id}`, area ? area.id : 'all');
    }
  }, []);

  // Hydration, Supabase realtime subscriptions, pending queue flush, and multi-device polling
  const { flushPendingQueue, pendingSyncStatus } = useGymRealtimeSync({
    isDemoMode,
    isNetworkGated,
    stateRef,
    setters,
    channelRef,
    attemptMutationVersionRef
  });

  const retryPendingSync = useCallback(async () => {
    await flushPendingQueue(true);
  }, [flushPendingQueue]);

  // Deferred localStorage persistence so rapid taps never block the main thread with repeated 400kB+ JSON.stringify
  useEffect(() => {
    if (loading || gyms.length === 0) return;
    const id = setTimeout(() => setStorageJson(STORAGE_KEYS.GYMS, gyms), 250);
    return () => clearTimeout(id);
  }, [gyms, loading]);

  useEffect(() => {
    if (loading || areas.length === 0) return;
    const id = setTimeout(() => setStorageJson(STORAGE_KEYS.AREAS, areas), 250);
    return () => clearTimeout(id);
  }, [areas, loading]);

  useEffect(() => {
    if (loading || boulders.length === 0) return;
    const id = setTimeout(() => setStorageJson(STORAGE_KEYS.BOULDERS, boulders), 350);
    return () => clearTimeout(id);
  }, [boulders, loading]);

  useEffect(() => {
    if (loading) return;
    const id = setTimeout(() => persistAttemptsCache(attempts), 350);
    return () => clearTimeout(id);
  }, [attempts, loading]);

  useEffect(() => {
    if (loading) return;
    const id = setTimeout(() => setStorageJson(STORAGE_KEYS.COMMENTS, comments), 250);
    return () => clearTimeout(id);
  }, [comments, loading]);

  // Composed domain action hooks (all callbacks referentially stable)
  const backupActions = useBackupActions({
    stateRef,
    setters,
    restoreProfilesFromBackup
  });

  const areaActions = useAreaActions({
    stateRef,
    setters,
    channelRef,
    createManualSnapshot: backupActions.createManualSnapshot
  });

  const boulderActions = useBoulderActions({
    stateRef,
    setters,
    toggleAreaCompWall: areaActions.toggleAreaCompWall
  });

  const attemptActions = useAttemptActions({
    stateRef,
    setters,
    attemptMutationVersionRef
  });

  const reviewActions = useReviewActions({
    stateRef,
    setters
  });

  const featureRequestActions = useFeatureRequestActions({
    stateRef,
    setters,
    channelRef
  });

  // Baseline automatic snapshot on session startup
  useEffect(() => {
    if (!loading && boulders.length > 0 && snapshots.length === 0) {
      const s = stateRef.current;
      const payload = createBackupPayload({
        gyms: s.gyms,
        areas: s.areas,
        boulders: s.boulders,
        attempts: s.attempts,
        comments: s.comments,
        profiles: s.climbers,
        boulderReviews: s.reviews,
        featureRequests: s.featureRequests
      });
      void backupActions.createManualSnapshot('Session baseline snapshot', payload);
    }
  }, [loading, boulders.length, snapshots.length, backupActions]);

  // O(1) indexed lookup helpers
  const getBoulderAttempts = useCallback(
    (boulderId: string): Attempt[] => indexes.attemptsByBoulder.get(boulderId) ?? EMPTY_ATTEMPTS,
    [indexes.attemptsByBoulder]
  );

  const getBoulderComments = useCallback(
    (boulderId: string): Comment[] => indexes.commentsByBoulder.get(boulderId) ?? EMPTY_COMMENTS,
    [indexes.commentsByBoulder]
  );

  const getBoulderReviews = useCallback(
    (boulderId: string): BoulderReview[] =>
      indexes.reviewsByBoulder.get(boulderId) ?? EMPTY_REVIEWS,
    [indexes.reviewsByBoulder]
  );

  const activeUserId = currentUser?.id;
  const getUserAttemptOnBoulder = useCallback(
    (boulderId: string, userId?: string): Attempt | undefined => {
      const targetUserId = userId || activeUserId;
      if (!targetUserId) return undefined;
      return indexes.attemptsByBoulderUser.get(makeAttemptUserKey(boulderId, targetUserId));
    },
    [indexes.attemptsByBoulderUser, activeUserId]
  );

  const dataValue = useMemo<GymDataContextValue>(
    () => ({
      gyms,
      currentGym,
      areas,
      currentArea,
      boulders,
      attempts,
      comments,
      reviews,
      featureRequests,
      snapshots,
      loading,
      showArchived,
      orderedActiveBouldersInCurrentArea,
      pendingSyncStatus
    }),
    [
      gyms,
      currentGym,
      areas,
      currentArea,
      boulders,
      attempts,
      comments,
      reviews,
      featureRequests,
      snapshots,
      loading,
      showArchived,
      orderedActiveBouldersInCurrentArea,
      pendingSyncStatus
    ]
  );

  const indexesValue = useMemo<GymIndexesContextValue>(
    () => ({
      ...indexes,
      getBoulderAttempts,
      getBoulderComments,
      getUserAttemptOnBoulder,
      getBoulderReviews
    }),
    [indexes, getBoulderAttempts, getBoulderComments, getUserAttemptOnBoulder, getBoulderReviews]
  );

  const actionsValue = useMemo<GymActionsContextValue>(
    () => ({
      setCurrentGym,
      setCurrentArea,
      setShowArchived,
      retryPendingSync,
      ...areaActions,
      ...boulderActions,
      ...attemptActions,
      ...reviewActions,
      ...featureRequestActions,
      ...backupActions
    }),
    [
      setCurrentGym,
      setCurrentArea,
      retryPendingSync,
      areaActions,
      boulderActions,
      attemptActions,
      reviewActions,
      featureRequestActions,
      backupActions
    ]
  );

  const contextValue = useMemo<GymContextValue>(
    () => ({
      ...dataValue,
      ...indexesValue,
      ...actionsValue
    }),
    [dataValue, indexesValue, actionsValue]
  );

  return (
    <GymActionsContext.Provider value={actionsValue}>
      <GymIndexesContext.Provider value={indexesValue}>
        <GymDataContext.Provider value={dataValue}>
          <GymContext.Provider value={contextValue}>{children}</GymContext.Provider>
        </GymDataContext.Provider>
      </GymIndexesContext.Provider>
    </GymActionsContext.Provider>
  );
};

export const useGymData = (): GymDataContextValue => {
  const context = useContext(GymDataContext);
  if (!context) {
    throw new Error('useGymData must be used within a GymProvider');
  }
  return context;
};

export const useGymIndexes = (): GymIndexesContextValue => {
  const context = useContext(GymIndexesContext);
  if (!context) {
    throw new Error('useGymIndexes must be used within a GymProvider');
  }
  return context;
};

export const useGymActions = (): GymActionsContextValue => {
  const context = useContext(GymActionsContext);
  if (!context) {
    throw new Error('useGymActions must be used within a GymProvider');
  }
  return context;
};

export const useGym = (): GymContextValue => {
  const context = useContext(GymContext);
  if (!context) {
    throw new Error('useGym must be used within a GymProvider');
  }
  return context;
};
