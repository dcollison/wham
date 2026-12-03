import { useEffect } from 'react';
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  supabase,
  isSupabaseConfigured,
  isDemoRequested,
  fetchAllRows
} from '../../lib/supabase';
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
  normalizeBoulders,
  persistAttemptsCache
} from './hydration';
import { usePendingQueueFlush, type PendingQueueController } from './pendingQueue';
import { subscribeGymRealtimeChannel } from './realtimeChannel';
import type {
  GymChannelRef,
  GymMutationVersionRef,
  GymStateRef,
  GymStateSetters
} from './types';

interface UseGymRealtimeSyncParams {
  isDemoMode: boolean;
  isNetworkGated: boolean;
  stateRef: GymStateRef;
  setters: GymStateSetters;
  channelRef: GymChannelRef;
  attemptMutationVersionRef: GymMutationVersionRef;
}

const POLL_INTERVAL_MS = 60000;
const REFRESH_COOLDOWN_MS = 5000;

function fetchAllBoulders(client: SupabaseClient) {
  return fetchAllRows<Boulder>((from, to) =>
    client
      .from('boulders')
      .select('*')
      .order('position_order', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)
  );
}

/**
 * Fetches every attempt row across pages of 1,000 without joining `profiles(*)`
 * (profiles are attached in O(1) from `climbersById`, halving payload size and
 * preventing Supabase's 1,000-row cap from silently dropping newer logs).
 */
function fetchAllAttempts(client: SupabaseClient) {
  return fetchAllRows<Attempt>((from, to) =>
    client
      .from('attempts')
      .select('*')
      .order('id', { ascending: true })
      .range(from, to)
  );
}

function fetchAllComments(client: SupabaseClient) {
  return fetchAllRows<Comment>((from, to) =>
    client
      .from('comments')
      .select('*')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)
  );
}

function fetchAllReviews(client: SupabaseClient) {
  return fetchAllRows<BoulderReview>((from, to) =>
    client
      .from('boulder_reviews')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to)
  );
}

export function useGymRealtimeSync({
  isDemoMode,
  isNetworkGated,
  stateRef,
  setters,
  channelRef,
  attemptMutationVersionRef
}: UseGymRealtimeSyncParams): PendingQueueController {
  const { flushPendingQueue, pendingSyncStatus } = usePendingQueueFlush({
    isDemoMode,
    isNetworkGated,
    stateRef
  });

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

      const hasCachedData =
        stateRef.current.gyms.length > 0 && stateRef.current.boulders.length > 0;
      if (!hasCachedData) {
        setters.setLoading(true);
      }

      const fetchStartMutationVersion = attemptMutationVersionRef.current;

      try {
        // Kick off secondary queries immediately in parallel without blocking Phase 1 paint
        const secondaryPromise = Promise.all([
          fetchAllComments(client).catch(() => ({ data: null, error: { message: 'comments failed' } })),
          client
            .from('feature_requests')
            .select('*')
            .order('created_at', { ascending: false })
            .then(
              (res) => res,
              () => ({ data: null, error: true })
            ),
          fetchAllReviews(client).catch(() => ({ data: null, error: { message: 'reviews failed' } })),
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

        // Phase 1: critical-path data needed for Boulders & Winter Series screens
        const [gymsRes, areasRes, bouldersRes, attemptsRes] = await Promise.all([
          client.from('gyms').select('*').order('name'),
          client.from('gym_areas').select('*').order('gym_id').order('sort_order').order('id'),
          fetchAllBoulders(client),
          fetchAllAttempts(client)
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
          for (const rawBoulder of bouldersRes.data) {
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

          const normalizedRemoteBoulders = normalizeBoulders(bouldersRes.data);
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

        if (
          !attemptsRes.error &&
          Array.isArray(attemptsRes.data) &&
          fetchStartMutationVersion === attemptMutationVersionRef.current
        ) {
          const mergedAttempts = mergeRemoteAttemptsWithPending(
            attemptsRes.data,
            stateRef.current.climbersById
          );
          setters.setAttempts(mergedAttempts);
          persistAttemptsCache(mergedAttempts);
        }

        // Unlock primary UI & attach Realtime as soon as Phase 1 finishes
        setters.setLoading(false);
        void flushPendingQueue();
        channel = subscribeGymRealtimeChannel({ client, stateRef, setters, channelRef });

        // Phase 2: apply non-blocking secondary data
        const [commentsRes, featureRequestsRes, reviewsRes, snapshotsRes] = await secondaryPromise;
        if (!isMounted) return;

        if (!commentsRes.error && Array.isArray(commentsRes.data)) {
          const climbersById = stateRef.current.climbersById;
          setters.setComments(
            commentsRes.data.map((c) => {
              const author = climbersById.get(c.user_id);
              return author ? { ...c, profile: author } : c;
            })
          );
        }

        if (!reviewsRes.error && Array.isArray(reviewsRes.data)) {
          const climbersById = stateRef.current.climbersById;
          const enrichedReviews = reviewsRes.data.map((r) => {
            const author = climbersById.get(r.user_id);
            return author ? { ...r, profile: author } : r;
          });
          const mergedReviews = mergeRemoteReviewsWithPending(enrichedReviews, climbersById);
          setters.setReviews(mergedReviews);
          setStorageJson(STORAGE_KEYS.REVIEWS, mergedReviews);
        }

        if (featureRequestsRes && !featureRequestsRes.error && Array.isArray(featureRequestsRes.data)) {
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
  }, [
    isDemoMode,
    isNetworkGated,
    flushPendingQueue,
    setters,
    stateRef,
    channelRef,
    attemptMutationVersionRef
  ]);

  // Multi-device safety sync: poll every 60s (when visible) & refresh on return to tab (cooldown-guarded)
  useEffect(() => {
    const client = supabase;
    if (isNetworkGated || !isSupabaseConfigured || !client || isDemoMode || isDemoRequested()) {
      return;
    }

    let isRefreshing = false;
    let lastRefreshAt = Date.now();

    const refreshData = async (force = false) => {
      if (isRefreshing) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (!force && now - lastRefreshAt < REFRESH_COOLDOWN_MS) return;

      isRefreshing = true;
      lastRefreshAt = now;
      const pollStartMutationVersion = attemptMutationVersionRef.current;

      try {
        const [bouldersRes, areasRes, attRes, commRes] = await Promise.all([
          fetchAllBoulders(client),
          client.from('gym_areas').select('*').order('gym_id').order('sort_order').order('id'),
          fetchAllAttempts(client),
          fetchAllComments(client)
        ]);

        if (!bouldersRes.error && Array.isArray(bouldersRes.data)) {
          const normalizedRemote = normalizeBoulders(bouldersRes.data);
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

        // Skip overwriting attempts if a local logAttempt/deleteAttempt ran while this poll was in flight
        if (
          !attRes.error &&
          Array.isArray(attRes.data) &&
          pollStartMutationVersion === attemptMutationVersionRef.current
        ) {
          const merged = mergeRemoteAttemptsWithPending(
            attRes.data,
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
            persistAttemptsCache(merged);
            return merged;
          });
        }

        if (!commRes.error && Array.isArray(commRes.data)) {
          const climbersById = stateRef.current.climbersById;
          const enriched = commRes.data.map((inc) => {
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
      } finally {
        isRefreshing = false;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refreshData();
    };
    const handleFocus = () => {
      void refreshData();
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const interval = setInterval(() => void refreshData(true), POLL_INTERVAL_MS);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(interval);
    };
  }, [isDemoMode, isNetworkGated, setters, stateRef, attemptMutationVersionRef]);

  return { flushPendingQueue, pendingSyncStatus };
}
