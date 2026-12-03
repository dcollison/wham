import { useCallback, useMemo } from 'react';
import { supabase, isSupabaseConfigured, withTimeout } from '../../lib/supabase';
import type { BoulderReview } from '../../types';
import {
  STORAGE_KEYS,
  setStorageJson
} from '../../lib/storage';
import {
  bumpPendingReviewRetry,
  clearPendingDeletesFor,
  clearPendingReviewsFor,
  enqueuePendingDelete,
  enqueuePendingReview,
  removeMatchingPendingDelete,
  removeMatchingPendingReview
} from '../../lib/pendingSync';
import { isWinterSeriesBoulderId } from '../../lib/winterSeries';
import { ensureWinterBoulderInSupabase } from './hydration';
import type { GymStateRef, GymStateSetters, SaveReviewParams } from './types';

interface UseReviewActionsParams {
  stateRef: GymStateRef;
  setters: GymStateSetters;
}

export function useReviewActions({ stateRef, setters }: UseReviewActionsParams) {
  const saveReview = useCallback(
    async ({ boulderId, userId, rating, gradeOpinion, comment }: SaveReviewParams) => {
      const { climbersById, currentUser, reviews, isDemoMode } = stateRef.current;
      const authorProfile = climbersById.get(userId) || currentUser;

      const existingIndex = reviews.findIndex(
        (r) => r.boulder_id === boulderId && r.user_id === userId
      );
      const now = new Date().toISOString();
      let targetReview: BoulderReview;
      let updatedReviews: BoulderReview[];

      if (existingIndex >= 0) {
        const existing = reviews[existingIndex];
        targetReview = {
          ...existing,
          rating: rating !== undefined ? rating : existing.rating,
          grade_opinion: gradeOpinion !== undefined ? gradeOpinion : existing.grade_opinion,
          comment: comment !== undefined ? comment : existing.comment,
          updated_at: now,
          profile: authorProfile || existing.profile
        };
        updatedReviews = reviews.map((r, idx) => (idx === existingIndex ? targetReview : r));
      } else {
        targetReview = {
          id: `rev-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          boulder_id: boulderId,
          user_id: userId,
          rating: rating || null,
          grade_opinion: gradeOpinion || null,
          comment: comment || null,
          created_at: now,
          updated_at: now,
          profile: authorProfile || undefined
        };
        updatedReviews = [targetReview, ...reviews];
      }

      setters.setReviews(updatedReviews);
      setStorageJson(STORAGE_KEYS.REVIEWS, updatedReviews);

      if (!isDemoMode && isSupabaseConfigured && supabase) {
        clearPendingDeletesFor('review', boulderId, userId);
        enqueuePendingReview({
          boulder_id: boulderId,
          user_id: userId,
          rating: targetReview.rating || null,
          grade_opinion: targetReview.grade_opinion || null,
          comment: targetReview.comment || null,
          updated_at: now,
          timestamp: Date.now(),
          retry_count: 0
        });

        const client = supabase;
        const payload = {
          boulder_id: boulderId,
          user_id: userId,
          rating: targetReview.rating || null,
          grade_opinion: targetReview.grade_opinion || null,
          comment: targetReview.comment || null,
          updated_at: now
        };
        withTimeout(
          client.from('boulder_reviews').upsert(payload, { onConflict: 'boulder_id,user_id' }),
          7000,
          'Review upsert timed out'
        )
          .then(async ({ error }) => {
            let finalError = error;
            if (finalError && isWinterSeriesBoulderId(boulderId)) {
              const { bouldersById, areasById } = stateRef.current.indexes;
              await ensureWinterBoulderInSupabase(boulderId, bouldersById, areasById);
              const retry = await client
                .from('boulder_reviews')
                .upsert(payload, { onConflict: 'boulder_id,user_id' });
              finalError = retry.error;
            }
            if (!finalError) {
              removeMatchingPendingReview(boulderId, userId, now);
            } else {
              console.warn('Supabase review upsert note (queued offline):', finalError.message);
              bumpPendingReviewRetry(boulderId, userId, now);
            }
          })
          .catch((err) => {
            console.warn(
              'Network timeout or error saving review to Supabase (preserved offline):',
              err
            );
            bumpPendingReviewRetry(boulderId, userId, now);
          });
      }
    },
    [setters, stateRef]
  );

  const deleteReview = useCallback(
    async (boulderId: string, userId: string) => {
      setters.setReviews((prev) => {
        const updatedReviews = prev.filter(
          (r) => !(r.boulder_id === boulderId && r.user_id === userId)
        );
        setStorageJson(STORAGE_KEYS.REVIEWS, updatedReviews);
        return updatedReviews;
      });

      if (!stateRef.current.isDemoMode && isSupabaseConfigured && supabase) {
        const deleteTimestamp = Date.now();
        clearPendingReviewsFor(boulderId, userId);
        enqueuePendingDelete({
          type: 'review',
          boulder_id: boulderId,
          user_id: userId,
          timestamp: deleteTimestamp
        });

        withTimeout(
          supabase
            .from('boulder_reviews')
            .delete()
            .match({ boulder_id: boulderId, user_id: userId }),
          7000,
          'Delete review timed out'
        )
          .then(({ error }) => {
            if (!error) {
              removeMatchingPendingDelete('review', boulderId, userId, deleteTimestamp);
            }
          })
          .catch((err) => {
            console.warn('Supabase boulder_reviews delete note (queued offline):', err);
          });
      }
    },
    [setters, stateRef]
  );

  return useMemo(() => ({ saveReview, deleteReview }), [saveReview, deleteReview]);
}
