import { useCallback, useMemo } from 'react';
import { supabase, isSupabaseConfigured, withTimeout } from '../../lib/supabase';
import type { Attempt, Comment, LogAttemptParams } from '../../types';
import {
  STORAGE_KEYS,
  getStorageJson,
  setStorageJson,
  type PendingAttempt,
  type PendingDelete
} from '../../lib/storage';
import { isWinterSeriesBoulderId } from '../../lib/winterSeries';
import { fireAttemptConfetti } from './confetti';
import { ensureWinterBoulderInSupabase } from './hydration';
import { makeAttemptUserKey } from './indexes';
import type { GymMutationVersionRef, GymStateRef, GymStateSetters } from './types';

interface UseAttemptActionsParams {
  stateRef: GymStateRef;
  setters: GymStateSetters;
  attemptMutationVersionRef: GymMutationVersionRef;
}

export function useAttemptActions({
  stateRef,
  setters,
  attemptMutationVersionRef
}: UseAttemptActionsParams) {
  // Log or update an attempt (Flash, Send, Attempt) — supports shared-device crew logging
  const logAttempt = useCallback(
    async ({ boulderId, status, attemptCount, loggedAt, userId }: LogAttemptParams) => {
      const { currentUser, climbersById, indexes } = stateRef.current;
      const targetUserId = userId || currentUser?.id;
      if (!targetUserId) return;

      // Mark local mutation version so any earlier in-flight poll cannot overwrite this write
      attemptMutationVersionRef.current += 1;

      const targetClimber =
        climbersById.get(targetUserId) ||
        (targetUserId === currentUser?.id ? currentUser : null);
      const accentColor = targetClimber?.accent_color || '#E2A336';

      fireAttemptConfetti(status, accentColor);

      const existingAttempt = indexes.attemptsByBoulderUser.get(
        makeAttemptUserKey(boulderId, targetUserId)
      );
      const effectiveLoggedAt = loggedAt || new Date().toISOString();

      const newAttempt: Attempt = {
        id:
          existingAttempt?.id ||
          `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        boulder_id: boulderId,
        user_id: targetUserId,
        status,
        attempt_count: attemptCount,
        logged_at: effectiveLoggedAt,
        profile: targetClimber || currentUser || undefined
      };

      setters.setAttempts((prev) => {
        const filtered = prev.filter(
          (a) => !(a.boulder_id === boulderId && a.user_id === targetUserId)
        );
        return [...filtered, newAttempt];
      });

      const pendingDeletes = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);
      setStorageJson(
        STORAGE_KEYS.PENDING_DELETES,
        pendingDeletes.filter(
          (d) => !(d.type === 'attempt' && d.boulder_id === boulderId && d.user_id === targetUserId)
        )
      );

      const pendingAttempts = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
      const filteredPending = pendingAttempts.filter(
        (p) => !(p.boulder_id === boulderId && p.user_id === targetUserId)
      );
      setStorageJson(STORAGE_KEYS.PENDING_ATTEMPTS, [
        ...filteredPending,
        {
          id: newAttempt.id,
          boulder_id: boulderId,
          user_id: targetUserId,
          status,
          attempt_count: attemptCount,
          logged_at: effectiveLoggedAt,
          timestamp: Date.now(),
          retry_count: 0
        }
      ]);

      // Non-blocking background sync so QuickLog modal closes immediately
      if (isSupabaseConfigured && supabase) {
        const client = supabase;
        const upsertPayload = {
          boulder_id: boulderId,
          user_id: targetUserId,
          status,
          attempt_count: attemptCount,
          logged_at: effectiveLoggedAt
        };
        withTimeout(
          client.from('attempts').upsert(upsertPayload, { onConflict: 'boulder_id,user_id' }),
          7000,
          'Attempt upsert timed out'
        )
          .then(async ({ error }) => {
            let finalError = error;
            if (finalError && isWinterSeriesBoulderId(boulderId)) {
              const { bouldersById, areasById } = stateRef.current.indexes;
              await ensureWinterBoulderInSupabase(boulderId, bouldersById, areasById);
              const retry = await client
                .from('attempts')
                .upsert(upsertPayload, { onConflict: 'boulder_id,user_id' });
              finalError = retry.error;
            }
            if (!finalError) {
              const currentPending = getStorageJson<PendingAttempt[]>(
                STORAGE_KEYS.PENDING_ATTEMPTS,
                []
              );
              setStorageJson(
                STORAGE_KEYS.PENDING_ATTEMPTS,
                currentPending.filter(
                  (p) =>
                    !(
                      p.boulder_id === boulderId &&
                      p.user_id === targetUserId &&
                      p.logged_at === effectiveLoggedAt
                    )
                )
              );
            } else {
              console.warn('Supabase attempt upsert note (queued offline):', finalError.message);
            }
          })
          .catch((err) => {
            console.warn(
              'Network timeout or error writing attempt to Supabase (preserved offline):',
              err
            );
          });
      }
    },
    [setters, stateRef, attemptMutationVersionRef]
  );

  const deleteAttempt = useCallback(
    async (boulderId: string, userId?: string) => {
      const targetUserId = userId || stateRef.current.currentUser?.id;
      if (!targetUserId) return;

      attemptMutationVersionRef.current += 1;

      setters.setAttempts((prev) =>
        prev.filter((a) => !(a.boulder_id === boulderId && a.user_id === targetUserId))
      );

      const pendingAttempts = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
      setStorageJson(
        STORAGE_KEYS.PENDING_ATTEMPTS,
        pendingAttempts.filter(
          (p) => !(p.boulder_id === boulderId && p.user_id === targetUserId)
        )
      );

      const pendingDeletes = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);
      setStorageJson(STORAGE_KEYS.PENDING_DELETES, [
        ...pendingDeletes.filter(
          (d) => !(d.type === 'attempt' && d.boulder_id === boulderId && d.user_id === targetUserId)
        ),
        { type: 'attempt' as const, boulder_id: boulderId, user_id: targetUserId, timestamp: Date.now() }
      ]);

      if (isSupabaseConfigured && supabase) {
        withTimeout(
          supabase
            .from('attempts')
            .delete()
            .match({ boulder_id: boulderId, user_id: targetUserId }),
          7000,
          'Delete attempt timed out'
        )
          .then(({ error }) => {
            if (!error) {
              const currentDeletes = getStorageJson<PendingDelete[]>(
                STORAGE_KEYS.PENDING_DELETES,
                []
              );
              setStorageJson(
                STORAGE_KEYS.PENDING_DELETES,
                currentDeletes.filter(
                  (d) =>
                    !(
                      d.type === 'attempt' &&
                      d.boulder_id === boulderId &&
                      d.user_id === targetUserId
                    )
                )
              );
            }
          })
          .catch((err) => {
            console.warn('Failed to delete attempt from Supabase (queued offline):', err);
          });
      }
    },
    [setters, stateRef, attemptMutationVersionRef]
  );

  const addComment = useCallback(
    async (boulderId: string, content: string) => {
      const currentUser = stateRef.current.currentUser;
      if (!currentUser) return;
      const trimmed = content.trim();
      if (!trimmed) return;

      const newComment: Comment = {
        id: `comm-${Date.now()}`,
        boulder_id: boulderId,
        user_id: currentUser.id,
        content: trimmed,
        created_at: new Date().toISOString(),
        profile: currentUser
      };

      setters.setComments((prev) => {
        const next = [...prev, newComment];
        setStorageJson(STORAGE_KEYS.COMMENTS, next);
        return next;
      });

      if (isSupabaseConfigured && supabase) {
        try {
          let { data, error } = await supabase
            .from('comments')
            .insert({ boulder_id: boulderId, user_id: currentUser.id, content: trimmed })
            .select('*, profile:profiles(*)')
            .single();

          if (error && isWinterSeriesBoulderId(boulderId)) {
            const { bouldersById, areasById } = stateRef.current.indexes;
            await ensureWinterBoulderInSupabase(boulderId, bouldersById, areasById);
            const retry = await supabase
              .from('comments')
              .insert({ boulder_id: boulderId, user_id: currentUser.id, content: trimmed })
              .select('*, profile:profiles(*)')
              .single();
            data = retry.data;
            error = retry.error;
          }

          if (error) {
            console.error('Failed to insert comment in Supabase:', error);
            setters.setComments((prev) => {
              const rolledBack = prev.filter((c) => c.id !== newComment.id);
              setStorageJson(STORAGE_KEYS.COMMENTS, rolledBack);
              return rolledBack;
            });
            return;
          }

          if (data) {
            setters.setComments((prev) => {
              const hasReal = prev.some((c) => c.id === data.id);
              const next = hasReal
                ? prev.filter((c) => c.id !== newComment.id)
                : prev.map((c) => (c.id === newComment.id ? data : c));
              setStorageJson(STORAGE_KEYS.COMMENTS, next);
              return next;
            });
          }
        } catch (err) {
          console.error('Failed to insert comment in Supabase:', err);
          setters.setComments((prev) => {
            const rolledBack = prev.filter((c) => c.id !== newComment.id);
            setStorageJson(STORAGE_KEYS.COMMENTS, rolledBack);
            return rolledBack;
          });
        }
      }
    },
    [setters, stateRef, attemptMutationVersionRef]
  );

  const deleteComment = useCallback(
    async (commentId: string) => {
      const prevComments = stateRef.current.comments;
      setters.setComments((prev) => {
        const next = prev.filter((c) => c.id !== commentId);
        setStorageJson(STORAGE_KEYS.COMMENTS, next);
        return next;
      });

      if (isSupabaseConfigured && supabase) {
        try {
          const { error } = await supabase.from('comments').delete().eq('id', commentId);
          if (error) {
            console.error('Failed to delete comment in Supabase:', error);
            setters.setComments(prevComments);
            setStorageJson(STORAGE_KEYS.COMMENTS, prevComments);
          }
        } catch (err) {
          console.error('Failed to delete comment in Supabase:', err);
          setters.setComments(prevComments);
          setStorageJson(STORAGE_KEYS.COMMENTS, prevComments);
        }
      }
    },
    [setters, stateRef, attemptMutationVersionRef]
  );

  return useMemo(
    () => ({ logAttempt, deleteAttempt, addComment, deleteComment }),
    [logAttempt, deleteAttempt, addComment, deleteComment]
  );
}
