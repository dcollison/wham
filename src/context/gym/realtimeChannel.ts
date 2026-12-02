import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type {
  Attempt,
  Boulder,
  BoulderReview,
  Comment,
  FeatureRequest,
  GymArea
} from '../../types';
import { STORAGE_KEYS, setStorageJson } from '../../lib/storage';
import { mergeSnapshotMetas, type LocalSnapshotMeta } from '../../lib/backup';
import { normalizeBoulder } from './hydration';
import type { GymChannelRef, GymStateRef, GymStateSetters } from './types';

interface SubscribeRealtimeParams {
  client: SupabaseClient;
  stateRef: GymStateRef;
  setters: GymStateSetters;
  channelRef: GymChannelRef;
}

/**
 * Attaches all broadcast and Postgres CDC realtime listeners for the shared crew room.
 */
export function subscribeGymRealtimeChannel({
  client,
  stateRef,
  setters,
  channelRef
}: SubscribeRealtimeParams): RealtimeChannel {
  const channel = client
    .channel('wham-realtime', {
      config: { broadcast: { ack: true } }
    })
    .on('broadcast', { event: 'area_photo_updated' }, ({ payload }) => {
      if (!payload?.areaId) return;
      const { areaId, imageUrl } = payload as { areaId: string; imageUrl: string | null };
      setters.setAreas((prev) => {
        const updated = prev.map((a) => (a.id === areaId ? { ...a, image_url: imageUrl } : a));
        setStorageJson(STORAGE_KEYS.AREAS, updated);
        return updated;
      });
      setters.setCurrentAreaState((prev) =>
        prev && prev.id === areaId ? { ...prev, image_url: imageUrl } : prev
      );
    })
    .on('broadcast', { event: 'feature_request_created' }, ({ payload }) => {
      const req = (payload as { request?: FeatureRequest })?.request;
      if (!req?.id) return;
      setters.setFeatureRequests((prev) => {
        if (prev.some((r) => r.id === req.id)) return prev;
        const next = [req, ...prev];
        setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, next);
        return next;
      });
    })
    .on('broadcast', { event: 'feature_request_deleted' }, ({ payload }) => {
      const id = (payload as { id?: string })?.id;
      if (!id) return;
      setters.setFeatureRequests((prev) => {
        const next = prev.filter((r) => r.id !== id);
        setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, next);
        return next;
      });
    })
    .on('broadcast', { event: 'feature_request_updated' }, ({ payload }) => {
      const data = payload as { id?: string; updates?: Partial<FeatureRequest> };
      if (!data?.id || !data?.updates) return;
      setters.setFeatureRequests((prev) => {
        const next = prev.map((r) => (r.id === data.id ? { ...r, ...data.updates } : r));
        setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, next);
        return next;
      });
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'gym_areas' }, (payload) => {
      if (payload.eventType === 'UPDATE' || payload.eventType === 'INSERT') {
        const updated = payload.new as GymArea;
        if (!updated?.id) return;
        setters.setAreas((prev) => {
          const exists = prev.some((a) => a.id === updated.id);
          const next = exists
            ? prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a))
            : [...prev, updated];
          setStorageJson(STORAGE_KEYS.AREAS, next);
          return next;
        });
        setters.setCurrentAreaState((prev) =>
          prev && prev.id === updated.id ? { ...prev, ...updated } : prev
        );
      } else if (payload.eventType === 'DELETE') {
        const oldArea = payload.old as GymArea;
        if (!oldArea?.id) return;
        setters.setAreas((prev) => {
          const next = prev.filter((a) => a.id !== oldArea.id);
          setStorageJson(STORAGE_KEYS.AREAS, next);
          return next;
        });
        setters.setCurrentAreaState((prev) => (prev && prev.id === oldArea.id ? null : prev));
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'boulders' }, (payload) => {
      if (payload.eventType === 'INSERT') {
        const rawIncoming = payload.new as Boulder;
        if (!rawIncoming?.id) return;
        const incoming = normalizeBoulder(rawIncoming);
        setters.setBoulders((prev) => {
          if (prev.some((b) => b.id === incoming.id)) return prev;
          const optIdx = prev.findIndex(
            (b) =>
              b.id.startsWith('bould-') &&
              b.gym_id === incoming.gym_id &&
              b.area_id === incoming.area_id &&
              b.hold_colour === incoming.hold_colour &&
              b.grade === incoming.grade &&
              Math.abs(b.position_order - incoming.position_order) < 0.001
          );
          if (optIdx !== -1) {
            const updated = [...prev];
            updated[optIdx] = incoming;
            return updated;
          }
          return [...prev, incoming];
        });
      } else if (payload.eventType === 'UPDATE') {
        const rawIncoming = payload.new as Boulder;
        if (!rawIncoming?.id) return;
        const incoming = normalizeBoulder(rawIncoming);
        setters.setBoulders((prev) =>
          prev.map((b) => (b.id === incoming.id ? { ...b, ...incoming } : b))
        );
      } else if (payload.eventType === 'DELETE') {
        const oldId = (payload.old as { id?: string })?.id;
        if (!oldId) return;
        setters.setBoulders((prev) => prev.filter((b) => b.id !== oldId));
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'attempts' }, (payload) => {
      if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
        const incoming = payload.new as Attempt;
        setters.setAttempts((prev) => {
          const targetClimber = stateRef.current.climbersById.get(incoming.user_id);
          const enriched: Attempt = { ...incoming, profile: targetClimber || undefined };
          const filtered = prev.filter(
            (a) =>
              a.id !== incoming.id &&
              !(a.boulder_id === incoming.boulder_id && a.user_id === incoming.user_id)
          );
          return [...filtered, enriched];
        });
      } else if (payload.eventType === 'DELETE') {
        const old = payload.old as { id?: string; boulder_id?: string; user_id?: string };
        setters.setAttempts((prev) =>
          prev.filter(
            (a) =>
              a.id !== old.id && !(a.boulder_id === old.boulder_id && a.user_id === old.user_id)
          )
        );
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, (payload) => {
      if (payload.eventType === 'INSERT') {
        const newComm = payload.new as Comment;
        setters.setComments((prev) => {
          if (prev.some((c) => c.id === newComm.id)) return prev;
          const authorProfile = stateRef.current.climbersById.get(newComm.user_id);
          const commentWithProfile: Comment = {
            ...newComm,
            profile: authorProfile || newComm.profile
          };
          const optimisticIdx = prev.findIndex(
            (c) =>
              c.id.startsWith('comm-') &&
              c.boulder_id === newComm.boulder_id &&
              c.user_id === newComm.user_id &&
              c.content === newComm.content
          );
          if (optimisticIdx !== -1) {
            const updated = [...prev];
            updated[optimisticIdx] = commentWithProfile;
            return updated;
          }
          return [...prev, commentWithProfile];
        });
      } else if (payload.eventType === 'DELETE') {
        const oldId = (payload.old as { id?: string })?.id;
        setters.setComments((prev) => prev.filter((c) => c.id !== oldId));
      }
    })
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'feature_requests' },
      (payload) => {
        if (payload.eventType === 'INSERT') {
          const newReq = payload.new as FeatureRequest;
          if (!newReq?.id) return;
          setters.setFeatureRequests((prev) => {
            if (prev.some((r) => r.id === newReq.id)) return prev;
            const next = [newReq, ...prev];
            setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, next);
            return next;
          });
        } else if (payload.eventType === 'UPDATE') {
          const updated = payload.new as FeatureRequest;
          if (!updated?.id) return;
          setters.setFeatureRequests((prev) => {
            const next = prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r));
            setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, next);
            return next;
          });
        } else if (payload.eventType === 'DELETE') {
          const oldReq = payload.old as FeatureRequest;
          if (!oldReq?.id) return;
          setters.setFeatureRequests((prev) => {
            const next = prev.filter((r) => r.id !== oldReq.id);
            setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, next);
            return next;
          });
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'boulder_reviews' },
      (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          const incoming = payload.new as BoulderReview;
          if (!incoming?.id) return;
          setters.setReviews((prev) => {
            const author = stateRef.current.climbersById.get(incoming.user_id);
            const enriched = { ...incoming, profile: author || incoming.profile };
            const next =
              payload.eventType === 'INSERT'
                ? prev.some((r) => r.id === incoming.id)
                  ? prev
                  : [
                      enriched,
                      ...prev.filter(
                        (r) =>
                          !(r.boulder_id === incoming.boulder_id && r.user_id === incoming.user_id)
                      )
                    ]
                : prev.map((r) =>
                    r.id === incoming.id ||
                    (r.boulder_id === incoming.boulder_id && r.user_id === incoming.user_id)
                      ? enriched
                      : r
                  );
            setStorageJson(STORAGE_KEYS.REVIEWS, next);
            return next;
          });
        } else if (payload.eventType === 'DELETE') {
          const old = payload.old as { id?: string; boulder_id?: string; user_id?: string };
          setters.setReviews((prev) => {
            const next = prev.filter(
              (r) =>
                r.id !== old.id &&
                !(
                  old.boulder_id &&
                  old.user_id &&
                  r.boulder_id === old.boulder_id &&
                  r.user_id === old.user_id
                )
            );
            setStorageJson(STORAGE_KEYS.REVIEWS, next);
            return next;
          });
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'safety_snapshots' },
      (payload) => {
        if (payload.eventType === 'INSERT' && payload.new) {
          const incoming = payload.new as {
            id?: string;
            created_at: string;
            boulder_count: number;
            attempt_count: number;
            climber_count: number;
            reason?: string;
            user_id: string | null;
          };
          if (!incoming?.id) return;
          const meta: LocalSnapshotMeta = {
            id: incoming.id,
            timestamp: incoming.created_at,
            boulderCount: incoming.boulder_count,
            attemptCount: incoming.attempt_count,
            climberCount: incoming.climber_count,
            reason: incoming.reason,
            is_cloud: true,
            created_by: incoming.user_id
          };
          setters.setSnapshots((prev) => mergeSnapshotMetas(prev, [meta]));
        } else if (payload.eventType === 'DELETE' && payload.old) {
          const oldId = (payload.old as { id?: string })?.id;
          if (oldId) {
            setters.setSnapshots((prev) => prev.filter((s) => s.id !== oldId));
          }
        }
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        channelRef.current = channel;
      }
    });

  channelRef.current = channel;
  return channel;
}
