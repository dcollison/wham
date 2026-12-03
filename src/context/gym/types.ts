import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type {
  Attempt,
  Boulder,
  BoulderReview,
  BulkAddBouldersParams,
  Comment,
  FeatureCategory,
  FeatureRequest,
  FeatureStatus,
  Grade,
  GradeOpinion,
  Gym,
  GymArea,
  LogAttemptParams,
  Profile,
  SmileyRating
} from '../../types';
import type { LocalSnapshotMeta, WhamBackupData } from '../../lib/backup';
import type { PendingSyncStatus } from '../../lib/pendingSync';

export interface AddBoulderParams {
  gymId: string;
  areaId: string;
  holdColour: string;
  grade: Grade;
  notes?: string;
  imageFile?: File | null;
  imageDataUrl?: string | null;
  positionOrder?: number;
  insertAfterBoulderId?: string | null; // For adjacent insertion
  isComp?: boolean;
  compNumber?: number;
}

export interface UpdateBoulderInput {
  holdColour?: string;
  grade?: Grade;
  notes?: string | null;
  isComp?: boolean;
  compNumber?: number;
}

export interface SaveReviewParams {
  boulderId: string;
  userId: string;
  rating?: SmileyRating | null;
  gradeOpinion?: GradeOpinion | null;
  comment?: string | null;
}

export interface SubmitFeatureRequestParams {
  userId: string;
  title: string;
  description?: string;
  category: FeatureCategory;
}

export interface RestoreBackupCounts {
  boulders?: number;
  attempts?: number;
  comments?: number;
  reviews?: number;
  profiles?: number;
  featureRequests?: number;
}

export interface RestoreBackupResult {
  success: boolean;
  message: string;
  counts: RestoreBackupCounts;
}

export interface PrunePhotosResult {
  removedCount: number;
  freedBytesEstimate: number;
}

export interface SyncSnapshotsResult {
  syncedCount: number;
  error?: string;
}

/**
 * Memoized O(1) lookup Maps derived from GymContext state.
 */
export interface GymIndexes {
  bouldersById: Map<string, Boulder>;
  bouldersByArea: Map<string, Boulder[]>;
  displayOrderByBoulderId: Map<string, number>;
  areasById: Map<string, GymArea>;
  areasByGym: Map<string, GymArea[]>;
  attemptsByBoulder: Map<string, Attempt[]>;
  attemptsByBoulderUser: Map<string, Attempt>;
  commentsByBoulder: Map<string, Comment[]>;
  reviewsByBoulder: Map<string, BoulderReview[]>;
}

export interface GymIndexesContextValue extends GymIndexes {
  getBoulderAttempts: (boulderId: string) => Attempt[];
  getBoulderComments: (boulderId: string) => Comment[];
  getUserAttemptOnBoulder: (boulderId: string, userId?: string) => Attempt | undefined;
  getBoulderReviews: (boulderId: string) => BoulderReview[];
}

export interface GymDataContextValue {
  gyms: Gym[];
  currentGym: Gym | null;
  areas: GymArea[];
  currentArea: GymArea | null;
  boulders: Boulder[];
  attempts: Attempt[];
  comments: Comment[];
  reviews: BoulderReview[];
  featureRequests: FeatureRequest[];
  snapshots: LocalSnapshotMeta[];
  loading: boolean;
  showArchived: boolean;
  orderedActiveBouldersInCurrentArea: Boulder[];
  pendingSyncStatus: PendingSyncStatus;
}

export interface GymActionsContextValue {
  setCurrentGym: (gym: Gym, overrideArea?: GymArea | null) => void;
  setCurrentArea: (area: GymArea | null) => void;
  setShowArchived: (show: boolean | ((prev: boolean) => boolean)) => void;
  retryPendingSync: () => Promise<void>;
  toggleAreaCompWall: (areaId: string, isCompWall: boolean) => Promise<void>;
  logAttempt: (params: LogAttemptParams) => Promise<void>;
  deleteAttempt: (boulderId: string, userId?: string) => Promise<void>;
  addBoulder: (params: AddBoulderParams) => Promise<Boulder>;
  bulkAddBoulders: (params: BulkAddBouldersParams) => Promise<Boulder[]>;
  archiveBoulder: (boulderId: string, archive?: boolean) => Promise<void>;
  updateBoulder: (boulderId: string, updates: UpdateBoulderInput) => Promise<void>;
  deleteBoulder: (boulderId: string) => Promise<void>;
  moveBoulder: (boulderId: string, targetAreaId: string, unarchive?: boolean) => Promise<void>;
  archiveAreaBoulders: (areaId: string) => Promise<void>;
  updateAreaPhoto: (
    areaId: string,
    imageFile?: File | null,
    imageDataUrl?: string | null
  ) => Promise<string | null>;
  removeAreaPhoto: (areaId: string) => Promise<void>;
  pruneArchivedClimbPhotos: (
    olderThanDays?: number,
    includeAreaId?: string
  ) => Promise<PrunePhotosResult>;
  addComment: (boulderId: string, content: string) => Promise<void>;
  deleteComment: (commentId: string) => Promise<void>;
  saveReview: (params: SaveReviewParams) => Promise<void>;
  deleteReview: (boulderId: string, userId: string) => Promise<void>;
  submitFeatureRequest: (params: SubmitFeatureRequestParams) => Promise<FeatureRequest>;
  updateFeatureStatus: (requestId: string, status: FeatureStatus) => Promise<void>;
  toggleFeatureUpvote: (requestId: string, userId: string) => Promise<void>;
  deleteFeatureRequest: (requestId: string) => Promise<void>;
  restoreBackupData: (backup: WhamBackupData) => Promise<RestoreBackupResult>;
  createManualSnapshot: (reason?: string, customPayload?: WhamBackupData) => Promise<string>;
  restoreSnapshotById: (snapshotId: string) => Promise<boolean>;
  syncSnapshotsToCloud: () => Promise<SyncSnapshotsResult>;
  deleteSnapshot: (snapshotId: string) => Promise<void>;
}

export type GymContextValue = GymDataContextValue & GymIndexesContextValue & GymActionsContextValue;

/** Backwards-compatible alias */
export type GymContextType = GymContextValue;

/**
 * Internal synchronized state snapshot accessed via ref inside action hooks
 * so callbacks remain referentially stable across data updates.
 */
export interface GymStateSnapshot {
  gyms: Gym[];
  currentGym: Gym | null;
  areas: GymArea[];
  currentArea: GymArea | null;
  boulders: Boulder[];
  attempts: Attempt[];
  comments: Comment[];
  reviews: BoulderReview[];
  featureRequests: FeatureRequest[];
  snapshots: LocalSnapshotMeta[];
  indexes: GymIndexes;
  currentUser: Profile | null;
  climbers: Profile[];
  climbersById: Map<string, Profile>;
  isDemoMode: boolean;
}

export interface GymStateSetters {
  setGyms: Dispatch<SetStateAction<Gym[]>>;
  setAreas: Dispatch<SetStateAction<GymArea[]>>;
  setCurrentAreaState: Dispatch<SetStateAction<GymArea | null>>;
  setBoulders: Dispatch<SetStateAction<Boulder[]>>;
  setAttempts: Dispatch<SetStateAction<Attempt[]>>;
  setComments: Dispatch<SetStateAction<Comment[]>>;
  setReviews: Dispatch<SetStateAction<BoulderReview[]>>;
  setFeatureRequests: Dispatch<SetStateAction<FeatureRequest[]>>;
  setSnapshots: Dispatch<SetStateAction<LocalSnapshotMeta[]>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
}

export type GymStateRef = MutableRefObject<GymStateSnapshot>;
export type GymChannelRef = MutableRefObject<RealtimeChannel | null>;
export type GymMutationVersionRef = MutableRefObject<number>;
