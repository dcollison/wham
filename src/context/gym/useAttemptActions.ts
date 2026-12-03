import { useCallback, useMemo } from 'react';
import { supabase, isSupabaseConfigured, withTimeout } from '../../lib/supabase';
import type { Attempt, Comment, LogAttemptParams } from '../../types';
import {
  STORAGE_KEYS,
  setStorageJson
} from '../../lib/storage';
import {
  bumpPendingAttemptRetry,
  clearPendingAttemptsFor,
  clearPendingDeletesFor,
  enqueuePendingAttempt,
  enqueuePendingDelete,
  removeMatchingPendingAttempt,
  removeMatchingPendingDelete
} from '../../lib/pendingSync';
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
      const { currentUser, climbersById, indexes, isDemoMode } = stateRef.current;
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

      // Non-blocking background sync + offline queue (skipped in Demo Mode so mock logs never pollute live DB)
      if (!isDemoMode && isSupabaseConfigured && supabase) {
        clearPendingDeletesFor('attempt', boulderId, targetUserId);
        enqueuePendingAttempt({
          id: newAttempt.id,
          boulder_id: boulderId,
          user_id: targetUserId,
          status,
          attempt_count: attemptCount,
          logged_at: effectiveLoggedAt,
          timestamp: Date.now(),
          retry_count: 0
        });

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
              removeMatchingPendingAttempt(boulderId, targetUserId, effectiveLoggedAt);
            } else {
              console.warn('Supabase attempt upsert note (queued offline):', finalError.message);
              bumpPendingAttemptRetry(boulderId, targetUserId, effectiveLoggedAt);
            }
          })
          .catch((err) => {
            console.warn(
              'Network timeout or error writing attempt to Supabase (preserved offline):',
              err
            );
            bumpPendingAttemptRetry(boulderId, targetUserId, effectiveLoggedAt);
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

      if (!stateRef.current.isDemoMode && isSupabaseConfigured && supabase) {
        const deleteTimestamp = Date.now();
        clearPendingAttemptsFor(boulderId, targetUserId);
        enqueuePendingDelete({
          type: 'attempt',
          boulder_id: boulderId,
          user_id: targetUserId,
          timestamp: deleteTimestamp
        });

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
              removeMatchingPendingDelete('attempt', boulderId, targetUserId, deleteTimestamp);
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
