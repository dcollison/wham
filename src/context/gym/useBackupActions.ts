import { useCallback, useMemo } from 'react';
import { supabase, isSupabaseConfigured, isDemoRequested } from '../../lib/supabase';
import type { Profile } from '../../types';
import { STORAGE_KEYS, getStorageJson, setStorageJson } from '../../lib/storage';
import {
  createBackupPayload,
  getLocalSnapshotData,
  mergeSnapshotMetas,
  saveLocalSnapshot,
  type LocalSnapshotMeta,
  type WhamBackupData
} from '../../lib/backup';
import type { ClimberCustomization } from '../auth/types';
import { normalizeBoulders } from './hydration';
import type {
  GymStateRef,
  GymStateSetters,
  RestoreBackupResult,
  SyncSnapshotsResult
} from './types';

interface UseBackupActionsParams {
  stateRef: GymStateRef;
  setters: GymStateSetters;
  restoreProfilesFromBackup: (
    profiles: Profile[],
    customizations?: Record<string, ClimberCustomization>
  ) => void;
}

export function useBackupActions({
  stateRef,
  setters,
  restoreProfilesFromBackup
}: UseBackupActionsParams) {
  const createManualSnapshot = useCallback(
    async (reason = 'Manual snapshot', customPayload?: WhamBackupData): Promise<string> => {
      const {
        gyms,
        areas,
        boulders,
        attempts,
        comments,
        climbers,
        reviews,
        featureRequests,
        currentUser,
        isDemoMode
      } = stateRef.current;

      const payload =
        customPayload ||
        createBackupPayload({
          gyms,
          areas,
          boulders,
          attempts,
          comments,
          profiles: climbers,
          boulderReviews: reviews,
          featureRequests
        });

      const snapId = `snap_${Date.now()}`;
      const currentUserId = currentUser?.id || null;
      const nowIso = new Date().toISOString();

      saveLocalSnapshot(payload, reason, {
        id: snapId,
        timestamp: nowIso,
        created_by: currentUserId,
        is_cloud: false
      });

      const localMeta: LocalSnapshotMeta = {
        id: snapId,
        timestamp: nowIso,
        boulderCount: payload.boulders.length,
        attemptCount: payload.attempts.length,
        climberCount: payload.profiles.length,
        reason,
        is_cloud: false,
        created_by: currentUserId
      };
      setters.setSnapshots((prev) => mergeSnapshotMetas(prev, [localMeta]));

      if (isSupabaseConfigured && supabase && !isDemoMode && !isDemoRequested()) {
        try {
          const { error } = await supabase.from('safety_snapshots').insert({
            id: snapId,
            created_at: nowIso,
            user_id: currentUserId,
            boulder_count: payload.boulders.length,
            attempt_count: payload.attempts.length,
            climber_count: payload.profiles.length,
            reason,
            data: payload
          });

          if (!error) {
            saveLocalSnapshot(payload, reason, {
              id: snapId,
              timestamp: nowIso,
              created_by: currentUserId,
              is_cloud: true
            });
            setters.setSnapshots((prev) =>
              prev.map((s) => (s.id === snapId ? { ...s, is_cloud: true } : s))
            );

            // Prune excess cloud snapshots beyond 15
            try {
              const { data: excess } = await supabase
                .from('safety_snapshots')
                .select('id')
                .order('created_at', { ascending: false })
                .range(15, 60);
              if (excess && excess.length > 0) {
                await supabase
                  .from('safety_snapshots')
                  .delete()
                  .in(
                    'id',
                    excess.map((x) => x.id)
                  );
              }
            } catch {
              // Non-critical cloud prune warning
            }
          } else {
            console.warn('Could not sync snapshot to Supabase (saved locally):', error.message);
          }
        } catch (err) {
          console.warn('Supabase snapshot insert exception:', err);
        }
      }

      return snapId;
    },
    [setters, stateRef]
  );

  const restoreBackupData = useCallback(
    async (backup: WhamBackupData): Promise<RestoreBackupResult> => {
      try {
        const { gyms, areas, boulders, attempts, comments, climbers, reviews, featureRequests } =
          stateRef.current;

        const currentPayload = createBackupPayload({
          gyms,
          areas,
          boulders,
          attempts,
          comments,
          profiles: climbers,
          boulderReviews: reviews,
          featureRequests
        });
        await createManualSnapshot('Pre-restore automatic safety snapshot', currentPayload);

        if (backup.gyms && backup.gyms.length > 0) {
          setters.setGyms(backup.gyms);
          setStorageJson(STORAGE_KEYS.GYMS, backup.gyms);
        }
        if (backup.areas && backup.areas.length > 0) {
          setters.setAreas(backup.areas);
          setStorageJson(STORAGE_KEYS.AREAS, backup.areas);
        }
        const normalizedBackupBoulders = backup.boulders ? normalizeBoulders(backup.boulders) : [];
        if (normalizedBackupBoulders.length > 0) {
          setters.setBoulders(normalizedBackupBoulders);
          setStorageJson(STORAGE_KEYS.BOULDERS, normalizedBackupBoulders);
        }
        if (backup.attempts && backup.attempts.length > 0) {
          setters.setAttempts(backup.attempts);
          setStorageJson(STORAGE_KEYS.ATTEMPTS, backup.attempts);
        }
        if (backup.comments && backup.comments.length > 0) {
          setters.setComments(backup.comments);
          setStorageJson(STORAGE_KEYS.COMMENTS, backup.comments);
        }
        if (backup.boulderReviews && backup.boulderReviews.length > 0) {
          setters.setReviews(backup.boulderReviews);
          setStorageJson(STORAGE_KEYS.REVIEWS, backup.boulderReviews);
        }
        if (backup.profiles && backup.profiles.length > 0 && restoreProfilesFromBackup) {
          restoreProfilesFromBackup(backup.profiles, backup.climberCustomizations);
        }
        if (backup.featureRequests && backup.featureRequests.length > 0) {
          setters.setFeatureRequests(backup.featureRequests);
          setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, backup.featureRequests);
        }

        if (isSupabaseConfigured && supabase) {
          try {
            if (normalizedBackupBoulders.length > 0) {
              const cleanBoulders = normalizedBackupBoulders.map((b) => {
                const { adjacent_prev, adjacent_next, ...rest } = b;
                void adjacent_prev;
                void adjacent_next;
                return rest;
              });
              await supabase.from('boulders').upsert(cleanBoulders, { onConflict: 'id' });
            }
            if (backup.attempts && backup.attempts.length > 0) {
              const cleanAttempts = backup.attempts.map((a) => {
                const { profile, ...rest } = a;
                void profile;
                return rest;
              });
              await supabase
                .from('attempts')
                .upsert(cleanAttempts, { onConflict: 'boulder_id,user_id' });
            }
            if (backup.comments && backup.comments.length > 0) {
              const cleanComments = backup.comments.map((c) => {
                const { profile, ...rest } = c;
                void profile;
                return rest;
              });
              await supabase.from('comments').upsert(cleanComments, { onConflict: 'id' });
            }
            if (backup.boulderReviews && backup.boulderReviews.length > 0) {
              const cleanReviews = backup.boulderReviews.map((r) => {
                const { profile, ...rest } = r;
                void profile;
                return rest;
              });
              await supabase
                .from('boulder_reviews')
                .upsert(cleanReviews, { onConflict: 'boulder_id,user_id' });
            }
            if (backup.featureRequests && backup.featureRequests.length > 0) {
              await supabase
                .from('feature_requests')
                .upsert(backup.featureRequests, { onConflict: 'id' });
            }
          } catch (supabaseErr) {
            console.warn('Supabase restore sync note:', supabaseErr);
          }
        }

        const counts = {
          boulders: backup.boulders?.length ?? 0,
          attempts: backup.attempts?.length ?? 0,
          comments: backup.comments?.length ?? 0,
          reviews: backup.boulderReviews?.length ?? 0,
          profiles: backup.profiles?.length ?? 0,
          featureRequests: backup.featureRequests?.length ?? 0
        };

        return {
          success: true,
          message: `Successfully restored ${counts.boulders} climbs, ${counts.attempts} logs, and ${counts.profiles} crew profiles.`,
          counts
        };
      } catch (err: unknown) {
        console.error('Failed to restore backup data:', err);
        const message = err instanceof Error ? err.message : 'Failed to restore backup data.';
        return { success: false, message, counts: {} };
      }
    },
    [createManualSnapshot, restoreProfilesFromBackup, setters, stateRef]
  );

  const restoreSnapshotById = useCallback(
    async (snapshotId: string): Promise<boolean> => {
      let snapshotData = getLocalSnapshotData(snapshotId);

      if (
        !snapshotData &&
        isSupabaseConfigured &&
        supabase &&
        !stateRef.current.isDemoMode &&
        !isDemoRequested()
      ) {
        try {
          const { data, error } = await supabase
            .from('safety_snapshots')
            .select('data')
            .eq('id', snapshotId)
            .single();
          if (!error && data?.data) {
            snapshotData = data.data as WhamBackupData;
          }
        } catch (err) {
          console.warn('Failed to fetch snapshot data from Supabase:', err);
        }
      }

      if (!snapshotData) return false;
      const res = await restoreBackupData(snapshotData);
      return res.success;
    },
    [restoreBackupData, stateRef]
  );

  const syncSnapshotsToCloud = useCallback(async (): Promise<SyncSnapshotsResult> => {
    const { isDemoMode, snapshots, currentUser } = stateRef.current;
    if (!isSupabaseConfigured || !supabase || isDemoMode || isDemoRequested()) {
      return { syncedCount: 0, error: 'Supabase is not configured or offline' };
    }

    const unSynced = snapshots.filter((s) => !s.is_cloud);
    let count = 0;

    for (const snap of unSynced) {
      const data = getLocalSnapshotData(snap.id);
      if (!data) continue;
      try {
        const { error } = await supabase.from('safety_snapshots').upsert(
          {
            id: snap.id,
            created_at: snap.timestamp,
            user_id: snap.created_by || currentUser?.id || null,
            boulder_count: snap.boulderCount,
            attempt_count: snap.attemptCount,
            climber_count: snap.climberCount,
            reason: snap.reason || 'Manual snapshot',
            data
          },
          { onConflict: 'id' }
        );

        if (!error) {
          count++;
          setters.setSnapshots((prev) =>
            prev.map((s) => (s.id === snap.id ? { ...s, is_cloud: true } : s))
          );
        }
      } catch (e) {
        console.warn('Error syncing snapshot to cloud:', e);
      }
    }

    return { syncedCount: count };
  }, [setters, stateRef]);

  const deleteSnapshot = useCallback(
    async (snapshotId: string): Promise<void> => {
      const list = getStorageJson<Array<{ id?: string }>>(STORAGE_KEYS.LOCAL_SNAPSHOTS, []);
      if (Array.isArray(list) && list.length > 0) {
        setStorageJson(
          STORAGE_KEYS.LOCAL_SNAPSHOTS,
          list.filter((item) => item.id !== snapshotId)
        );
      }

      setters.setSnapshots((prev) => prev.filter((s) => s.id !== snapshotId));

      if (
        isSupabaseConfigured &&
        supabase &&
        !stateRef.current.isDemoMode &&
        !isDemoRequested()
      ) {
        try {
          await supabase.from('safety_snapshots').delete().eq('id', snapshotId);
        } catch (e) {
          console.warn('Error deleting cloud snapshot:', e);
        }
      }
    },
    [setters, stateRef]
  );

  return useMemo(
    () => ({
      createManualSnapshot,
      restoreBackupData,
      restoreSnapshotById,
      syncSnapshotsToCloud,
      deleteSnapshot
    }),
    [
      createManualSnapshot,
      restoreBackupData,
      restoreSnapshotById,
      syncSnapshotsToCloud,
      deleteSnapshot
    ]
  );
}
