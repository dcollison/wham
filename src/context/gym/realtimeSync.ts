import { useEffect } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured, isDemoRequested } from '../../lib/supabase';
import {
  LEGACY_HOLD_COLOR_MAP,
  type Attempt,
  type Boulder,
  type BoulderReview,
  type Comment,
  type FeatureRequest,
  type GymArea
} from '../../types';
import { STORAGE_KEYS, getStorageJson, setStorageJson } from '../../lib/storage';
import { mergeSnapshotMetas, type LocalSnapshotMeta } from '../../lib/backup';
import { indexById } from '../../lib/domainUtils';
import {
  buildWinterSeriesAreas,
  isWinterSeriesBoulderId,
  mergeWinterSeriesAreas,
  mergeWinterSeriesBoulders
} from '../../lib/winterSeries';
import {
  cleanFeatureRequests,
  ensureWinterSeriesInSupabase,
  hydrateOfflineSeedData,
  mergeRemoteAttemptsWithPending,
  mergeRemoteReviewsWithPending,
  normalizeBoulders
} from './hydration';
import { usePendingQueueFlush } from './pendingQueue';
import { subscribeGymRealtimeChannel } from './realtimeChannel';
import type { GymChannelRef, GymStateRef, GymStateSetters } from './types';

interface UseGymRealtimeSyncParams {
  isDemoMode: boolean;
  isNetworkGated: boolean;
  stateRef: GymStateRef;
  setters: GymStateSetters;
  channelRef: GymChannelRef;
}

export function useGymRealtimeSync({
  isDemoMode,
  isNetworkGated,
  stateRef,
  setters,
  channelRef
}: UseGymRealtimeSyncParams): { flushPendingQueue: () => Promise<void> } {
  const flushPendingQueue = usePendingQueueFlush({ isDemoMode, isNetworkGated, stateRef });

  // Initial hydration (Supabase or lazy offline seedData) + Realtime channel subscription
  useEffect(() => {
    let channel: RealtimeChannel | null = null;
    let isMounted = true;

    async function fetchData() {
      const isOfflineOrDemo =
        !isSupabaseConfigured || !supabase || isDemoMode || isDemoRequested();

      if (isOfflineOrDemo) {
        try {
          await hydrateOfflineSeedData(setters, () => isMounted);
        } catch (err) {
          console.error('Failed to hydrate offline seed data:', err);
        } finally {
          if (isMounted) setters.setLoading(false);
        }
        return;
      }

      if (isNetworkGated) {
        setters.setLoading(false);
        return;
      }

      const client = supabase;
      if (!client) {
        setters.setLoading(false);
        return;
      }
      try {
        setters.setLoading(true);
        const [
          gymsRes,
          areasRes,
          bouldersRes,
          attemptsRes,
          commentsRes,
          featureRequestsRes,
          reviewsRes,
          snapshotsRes
        ] = await Promise.all([
          client.from('gyms').select('*').order('name'),
          client.from('gym_areas').select('*').order('gym_id').order('sort_order').order('id'),
          client.from('boulders').select('*').order('position_order'),
          client.from('attempts').select('*, profile:profiles(*)'),
          client
            .from('comments')
            .select('*, profile:profiles(*)')
            .order('created_at', { ascending: true }),
          client.from('feature_requests').select('*').order('created_at', { ascending: false }),
          client
            .from('boulder_reviews')
            .select('*, profile:profiles(*)')
            .order('created_at', { ascending: false })
            .then(
              (res) => res,
              () => ({ data: null, error: true })
            ),
          client
            .from('safety_snapshots')
            .select('id, created_at, user_id, boulder_count, attempt_count, climber_count, reason')
            .order('created_at', { ascending: false })
            .limit(20)
            .then(
              (res) => res,
              () => ({ data: null, error: true })
            )
        ]);

        if (!isMounted) return;

        if (gymsRes.data && gymsRes.data.length > 0) {
          setters.setGyms(gymsRes.data);
        }

        let missingWinterAreas: GymArea[] = [];
        if (!areasRes.error && Array.isArray(areasRes.data)) {
          if (areasRes.data.length > 0) {
            const hasRemoteImageCol = areasRes.data.some(
              (a: Record<string, unknown>) => 'image_url' in a
            );
            setters.setAreas((prev) => {
              const prevById = indexById(prev);
              const remoteWithImages = (areasRes.data as GymArea[]).map((remote) => {
                const local = prevById.get(remote.id);
                return !hasRemoteImageCol && local?.image_url
                  ? { ...remote, image_url: local.image_url }
                  : remote;
              });
              const merged = mergeWinterSeriesAreas(remoteWithImages);
              setStorageJson(STORAGE_KEYS.AREAS, merged);
              return merged;
            });
            setters.setCurrentAreaState((prev) => {
              if (!prev) return prev;
              const fresh = (areasRes.data as GymArea[]).find((a) => a.id === prev.id);
              if (!fresh) return prev;
              const image = hasRemoteImageCol ? fresh.image_url : prev.image_url || fresh.image_url;
              return { ...fresh, image_url: image };
            });
          }

          const remoteAreaIds = new Set((areasRes.data as GymArea[]).map((a) => a.id));
          missingWinterAreas = buildWinterSeriesAreas().filter((a) => !remoteAreaIds.has(a.id));
        }

        let missingWinterBoulders: Boulder[] = [];
        if (!bouldersRes.error && Array.isArray(bouldersRes.data)) {
          const legacyMigrations = new Map<string, string[]>();
          for (const rawBoulder of bouldersRes.data as Boulder[]) {
            const lowerColour = rawBoulder.hold_colour?.trim().toLowerCase();
            const mappedTarget = lowerColour ? LEGACY_HOLD_COLOR_MAP[lowerColour] : undefined;
            if (mappedTarget) {
              const ids = legacyMigrations.get(mappedTarget) || [];
              ids.push(rawBoulder.id);
              legacyMigrations.set(mappedTarget, ids);
            }
          }
          if (legacyMigrations.size > 0) {
            Promise.all(
              Array.from(legacyMigrations.entries()).map(([targetColour, ids]) =>
                client.from('boulders').update({ hold_colour: targetColour }).in('id', ids)
              )
            ).catch((e) =>
              console.warn('Note: could not auto-migrate legacy hold colours in Supabase:', e)
            );
          }

          const normalizedRemoteBoulders = normalizeBoulders(bouldersRes.data as Boulder[]);
          const cachedBoulders = normalizeBoulders(
            getStorageJson<Boulder[]>(STORAGE_KEYS.BOULDERS, [])
          );
          const mergedFromRemote = normalizeBoulders(
            mergeWinterSeriesBoulders(normalizedRemoteBoulders, new Date(), cachedBoulders)
          );
          if (normalizedRemoteBoulders.length > 0) {
            setters.setBoulders((prev) => {
              const mergedBoulders = normalizeBoulders(
                mergeWinterSeriesBoulders(normalizedRemoteBoulders, new Date(), prev)
              );
              setStorageJson(STORAGE_KEYS.BOULDERS, mergedBoulders);
              return mergedBoulders;
            });
          }

          const remoteBoulderIds = new Set(normalizedRemoteBoulders.map((b) => b.id));
          missingWinterBoulders = mergedFromRemote.filter(
            (b) => isWinterSeriesBoulderId(b.id) && !remoteBoulderIds.has(b.id)
          );
        }

        if (missingWinterAreas.length > 0 || missingWinterBoulders.length > 0) {
          ensureWinterSeriesInSupabase(missingWinterAreas, missingWinterBoulders).catch((e) =>
            console.warn('Note: could not seed Winter Series in Supabase:', e)
          );
        }

        if (!attemptsRes.error && Array.isArray(attemptsRes.data)) {
          setters.setAttempts(
            mergeRemoteAttemptsWithPending(
              attemptsRes.data as Attempt[],
              stateRef.current.climbersById
            )
          );
        }

        if (!commentsRes.error && Array.isArray(commentsRes.data)) {
          const climbersById = stateRef.current.climbersById;
          setters.setComments(
            (commentsRes.data as Comment[]).map((c) => {
              const author = climbersById.get(c.user_id);
              return author ? { ...c, profile: author } : c;
            })
          );
        }

        if (reviewsRes && !reviewsRes.error && Array.isArray(reviewsRes.data)) {
          const mergedReviews = mergeRemoteReviewsWithPending(
            reviewsRes.data as BoulderReview[],
            stateRef.current.climbersById
          );
          setters.setReviews(mergedReviews);
          setStorageJson(STORAGE_KEYS.REVIEWS, mergedReviews);
        }

        void flushPendingQueue();

        if (!featureRequestsRes.error && Array.isArray(featureRequestsRes.data)) {
          const cleaned = cleanFeatureRequests(featureRequestsRes.data as FeatureRequest[]);
          setters.setFeatureRequests(cleaned);
          setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, cleaned);
        }

        if (snapshotsRes && !snapshotsRes.error && Array.isArray(snapshotsRes.data)) {
          const cloudMetas: LocalSnapshotMeta[] = (
            snapshotsRes.data as Array<{
              id: string;
              created_at: string;
              user_id: string | null;
              boulder_count: number;
              attempt_count: number;
              climber_count: number;
              reason?: string;
            }>
          ).map((d) => ({
            id: d.id,
            timestamp: d.created_at,
            boulderCount: d.boulder_count,
            attemptCount: d.attempt_count,
            climberCount: d.climber_count,
            reason: d.reason,
            is_cloud: true,
            created_by: d.user_id
          }));
          setters.setSnapshots((prev) => mergeSnapshotMetas(prev, cloudMetas));
        }

        channel = subscribeGymRealtimeChannel({ client, stateRef, setters, channelRef });
      } catch (err) {
        console.error('Error fetching Supabase data:', err);
        if (
          isMounted &&
          stateRef.current.gyms.length === 0 &&
          stateRef.current.boulders.length === 0
        ) {
          await hydrateOfflineSeedData(setters, () => isMounted).catch(() => undefined);
        }
      } finally {
        if (isMounted) setters.setLoading(false);
      }
    }

    void fetchData();

    return () => {
      isMounted = false;
      channelRef.current = null;
      if (channel) {
        supabase?.removeChannel(channel);
      }
    };
  }, [isDemoMode, isNetworkGated, flushPendingQueue, setters, stateRef, channelRef]);

  // Multi-device sync: poll every 25s and re-fetch on window focus / tab visibility
  useEffect(() => {
    const client = supabase;
    if (isNetworkGated || !isSupabaseConfigured || !client || isDemoMode || isDemoRequested()) {
      return;
    }

    const refreshData = async () => {
      try {
        const [bouldersRes, areasRes, attRes, commRes] = await Promise.all([
          client.from('boulders').select('*').order('position_order'),
          client.from('gym_areas').select('*').order('gym_id').order('sort_order').order('id'),
          client.from('attempts').select('*, profile:profiles(*)'),
          client.from('comments').select('*, profile:profiles(*)')
        ]);

        if (!bouldersRes.error && Array.isArray(bouldersRes.data)) {
          const normalizedRemote = normalizeBoulders(bouldersRes.data as Boulder[]);
          setters.setBoulders((prev) => {
            const merged = normalizeBoulders(
              mergeWinterSeriesBoulders(normalizedRemote, new Date(), prev)
            );
            const unchanged =
              prev.length === merged.length &&
              prev.every(
                (b, i) =>
                  b.id === merged[i].id &&
                  b.is_archived === merged[i].is_archived &&
                  b.position_order === merged[i].position_order &&
                  b.hold_colour === merged[i].hold_colour &&
                  b.grade === merged[i].grade &&
                  b.notes === merged[i].notes &&
                  b.area_id === merged[i].area_id
              );
            if (unchanged) return prev;
            setStorageJson(STORAGE_KEYS.BOULDERS, merged);
            return merged;
          });
        }

        if (!areasRes.error && areasRes.data && areasRes.data.length > 0) {
          const hasRemoteImageCol = areasRes.data.some(
            (a: Record<string, unknown>) => 'image_url' in a
          );
          setters.setAreas((prev) => {
            const prevById = indexById(prev);
            const remoteWithImages = (areasRes.data as GymArea[]).map((remote) => {
              const local = prevById.get(remote.id);
              return !hasRemoteImageCol && local?.image_url
                ? { ...remote, image_url: local.image_url }
                : remote;
            });
            const incoming = mergeWinterSeriesAreas(remoteWithImages);
            const hasChanged =
              incoming.length !== prev.length ||
              incoming.some((remote) => {
                const local = prevById.get(remote.id);
                return (
                  !local ||
                  local.name !== remote.name ||
                  local.sort_order !== remote.sort_order ||
                  local.gym_id !== remote.gym_id ||
                  local.image_url !== remote.image_url
                );
              });
            if (!hasChanged) return prev;

            setStorageJson(STORAGE_KEYS.AREAS, incoming);
            const incomingById = indexById(incoming);
            setters.setCurrentAreaState((prevArea) => {
              if (!prevArea) return prevArea;
              const matching = incomingById.get(prevArea.id);
              if (
                matching &&
                (matching.image_url !== prevArea.image_url || matching.name !== prevArea.name)
              ) {
                return { ...prevArea, ...matching };
              }
              return prevArea;
            });
            return incoming;
          });
        }

        if (!attRes.error && Array.isArray(attRes.data)) {
          const merged = mergeRemoteAttemptsWithPending(
            attRes.data as Attempt[],
            stateRef.current.climbersById
          );
          setters.setAttempts((prev) => {
            const unchanged =
              prev.length === merged.length &&
              prev.every(
                (p, i) =>
                  p.id === merged[i].id &&
                  p.boulder_id === merged[i].boulder_id &&
                  p.user_id === merged[i].user_id &&
                  p.status === merged[i].status &&
                  p.attempt_count === merged[i].attempt_count &&
                  p.logged_at === merged[i].logged_at
              );
            if (unchanged) return prev;
            setStorageJson(STORAGE_KEYS.ATTEMPTS, merged);
            return merged;
          });
        }

        if (!commRes.error && Array.isArray(commRes.data)) {
          const climbersById = stateRef.current.climbersById;
          const enriched = (commRes.data as Comment[]).map((inc) => {
            const author = climbersById.get(inc.user_id);
            return { ...inc, profile: author || inc.profile };
          });
          setters.setComments((prev) => {
            const unchanged =
              prev.length === enriched.length &&
              prev.every(
                (p, i) =>
                  p.id === enriched[i].id &&
                  p.boulder_id === enriched[i].boulder_id &&
                  p.user_id === enriched[i].user_id &&
                  p.content === enriched[i].content &&
                  p.created_at === enriched[i].created_at
              );
            if (unchanged) return prev;
            setStorageJson(STORAGE_KEYS.COMMENTS, enriched);
            return enriched;
          });
        }
      } catch (err) {
        console.warn('Silent sync poll warning:', err);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refreshData();
    };

    window.addEventListener('focus', refreshData);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const interval = setInterval(refreshData, 25000);

    return () => {
      window.removeEventListener('focus', refreshData);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(interval);
    };
  }, [isDemoMode, isNetworkGated, setters, stateRef]);

  return { flushPendingQueue };
}
