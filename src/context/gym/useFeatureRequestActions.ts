import { useCallback, useMemo } from 'react';
import { supabase, isSupabaseConfigured, isDemoRequested } from '../../lib/supabase';
import type { FeatureRequest, FeatureStatus } from '../../types';
import { STORAGE_KEYS, setStorageJson } from '../../lib/storage';
import { generateUuid } from '../auth/profileHelpers';
import { fireFeatureShippedConfetti } from './confetti';
import type {
  GymChannelRef,
  GymStateRef,
  GymStateSetters,
  SubmitFeatureRequestParams
} from './types';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface UseFeatureRequestActionsParams {
  stateRef: GymStateRef;
  setters: GymStateSetters;
  channelRef: GymChannelRef;
}

export function useFeatureRequestActions({
  stateRef,
  setters,
  channelRef
}: UseFeatureRequestActionsParams) {
  const submitFeatureRequest = useCallback(
    async (params: SubmitFeatureRequestParams): Promise<FeatureRequest> => {
      const id = generateUuid();
      const newReq: FeatureRequest = {
        id,
        user_id: params.userId,
        title: params.title.trim(),
        description: params.description?.trim() || null,
        category: params.category,
        status: 'backlog',
        upvotes: [params.userId],
        created_at: new Date().toISOString()
      };

      setters.setFeatureRequests((prev) => {
        if (prev.some((r) => r.id === newReq.id)) return prev;
        const next = [newReq, ...prev];
        setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, next);
        return next;
      });

      if (channelRef.current) {
        try {
          void channelRef.current.send({
            type: 'broadcast',
            event: 'feature_request_created',
            payload: { request: newReq }
          });
        } catch {
          // Non-critical broadcast error
        }
      }

      if (
        isSupabaseConfigured &&
        supabase &&
        !stateRef.current.isDemoMode &&
        !isDemoRequested()
      ) {
        try {
          const { data, error } = await supabase
            .from('feature_requests')
            .insert({
              id: newReq.id,
              user_id: newReq.user_id,
              title: newReq.title,
              description: newReq.description,
              category: newReq.category,
              status: newReq.status,
              upvotes: newReq.upvotes,
              created_at: newReq.created_at
            })
            .select()
            .single();

          if (error) {
            console.error('Supabase feature_requests insert error:', error.message);
            throw new Error(error.message);
          }

          if (data) {
            setters.setFeatureRequests((prev) => {
              const next = prev.map((r) => (r.id === newReq.id ? data : r));
              setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, next);
              return next;
            });
            return data;
          }
        } catch (err) {
          console.error('Could not sync feature request to Supabase:', err);
          throw err;
        }
      }

      return newReq;
    },
    [channelRef, setters, stateRef]
  );

  const updateFeatureStatus = useCallback(
    async (requestId: string, status: FeatureStatus): Promise<void> => {
      setters.setFeatureRequests((prev) => {
        const next = prev.map((r) => (r.id === requestId ? { ...r, status } : r));
        setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, next);
        return next;
      });

      if (status === 'shipped') {
        fireFeatureShippedConfetti();
      }

      if (channelRef.current) {
        try {
          void channelRef.current.send({
            type: 'broadcast',
            event: 'feature_request_updated',
            payload: { id: requestId, updates: { status } }
          });
        } catch {
          // Non-critical broadcast error
        }
      }

      if (
        isSupabaseConfigured &&
        supabase &&
        !stateRef.current.isDemoMode &&
        !isDemoRequested() &&
        UUID_REGEX.test(requestId)
      ) {
        try {
          const { error } = await supabase
            .from('feature_requests')
            .update({ status })
            .eq('id', requestId);
          if (error) {
            console.error('Failed to update feature status in Supabase:', error.message);
          }
        } catch (err) {
          console.error('Supabase updateFeatureStatus error:', err);
        }
      }
    },
    [channelRef, setters, stateRef]
  );

  const toggleFeatureUpvote = useCallback(
    async (requestId: string, userId: string): Promise<void> => {
      const target = stateRef.current.featureRequests.find((r) => r.id === requestId);
      if (!target) return;

      const currentUpvotes = Array.isArray(target.upvotes) ? target.upvotes : [];
      const hasVoted = currentUpvotes.includes(userId);
      const finalUpvotes = hasVoted
        ? currentUpvotes.filter((id) => id !== userId)
        : [...currentUpvotes, userId];

      setters.setFeatureRequests((prev) => {
        const next = prev.map((r) =>
          r.id === requestId ? { ...r, upvotes: finalUpvotes } : r
        );
        setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, next);
        return next;
      });

      if (channelRef.current) {
        try {
          void channelRef.current.send({
            type: 'broadcast',
            event: 'feature_request_updated',
            payload: { id: requestId, updates: { upvotes: finalUpvotes } }
          });
        } catch {
          // Non-critical broadcast error
        }
      }

      if (
        isSupabaseConfigured &&
        supabase &&
        !stateRef.current.isDemoMode &&
        !isDemoRequested() &&
        UUID_REGEX.test(requestId)
      ) {
        try {
          const { error } = await supabase
            .from('feature_requests')
            .update({ upvotes: finalUpvotes })
            .eq('id', requestId);
          if (error) {
            console.error('Failed to sync upvote in Supabase:', error.message);
          }
        } catch (err) {
          console.error('Supabase toggleFeatureUpvote error:', err);
        }
      }
    },
    [channelRef, setters, stateRef]
  );

  const deleteFeatureRequest = useCallback(
    async (requestId: string): Promise<void> => {
      const previous = stateRef.current.featureRequests;
      setters.setFeatureRequests((prev) => {
        const next = prev.filter((r) => r.id !== requestId);
        setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, next);
        return next;
      });

      if (channelRef.current) {
        try {
          void channelRef.current.send({
            type: 'broadcast',
            event: 'feature_request_deleted',
            payload: { id: requestId }
          });
        } catch {
          // Non-critical broadcast error
        }
      }

      if (
        isSupabaseConfigured &&
        supabase &&
        !stateRef.current.isDemoMode &&
        !isDemoRequested() &&
        UUID_REGEX.test(requestId)
      ) {
        try {
          const { error } = await supabase
            .from('feature_requests')
            .delete()
            .eq('id', requestId);
          if (error) {
            console.error('Failed to delete feature request in Supabase:', error.message);
            setters.setFeatureRequests(previous);
            setStorageJson(STORAGE_KEYS.FEATURE_REQUESTS, previous);
            throw new Error(error.message);
          }
        } catch (err) {
          console.error('Supabase deleteFeatureRequest error:', err);
          throw err;
        }
      }
    },
    [channelRef, setters, stateRef]
  );

  return useMemo(
    () => ({
      submitFeatureRequest,
      updateFeatureStatus,
      toggleFeatureUpvote,
      deleteFeatureRequest
    }),
    [submitFeatureRequest, updateFeatureStatus, toggleFeatureUpvote, deleteFeatureRequest]
  );
}
