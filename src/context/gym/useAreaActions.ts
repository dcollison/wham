import { useCallback, useMemo } from 'react';
import {
  supabase,
  isSupabaseConfigured,
  uploadAreaPhoto,
  deleteStoragePhotos
} from '../../lib/supabase';
import { STORAGE_KEYS, getStorageString, setStorageJson } from '../../lib/storage';
import type {
  GymChannelRef,
  GymStateRef,
  GymStateSetters,
  PrunePhotosResult
} from './types';

interface UseAreaActionsParams {
  stateRef: GymStateRef;
  setters: GymStateSetters;
  channelRef: GymChannelRef;
  createManualSnapshot: (reason?: string) => Promise<string>;
}

export function useAreaActions({
  stateRef,
  setters,
  channelRef,
  createManualSnapshot
}: UseAreaActionsParams) {
  const toggleAreaCompWall = useCallback(
    async (areaId: string, isCompWall: boolean): Promise<void> => {
      setters.setAreas((prev) => {
        const updated = prev.map((a) =>
          a.id === areaId ? { ...a, is_comp_wall: isCompWall } : a
        );
        setStorageJson(STORAGE_KEYS.AREAS, updated);
        return updated;
      });

      if (stateRef.current.currentArea?.id === areaId) {
        setters.setCurrentAreaState((prev) =>
          prev ? { ...prev, is_comp_wall: isCompWall } : null
        );
      }

      if (isSupabaseConfigured && supabase) {
        try {
          const { error } = await supabase
            .from('gym_areas')
            .update({ is_comp_wall: isCompWall })
            .eq('id', areaId);
          if (error) {
            console.error('Failed to update area comp wall in Supabase:', error);
          }
        } catch (err) {
          console.error('Failed to update area comp wall in Supabase:', err);
        }
      }
    },
    [setters, stateRef]
  );

  const pruneArchivedClimbPhotos = useCallback(
    async (olderThanDays = 0, includeAreaId?: string): Promise<PrunePhotosResult> => {
      const now = Date.now();
      const cutoffMs = olderThanDays > 0 ? now - olderThanDays * 24 * 60 * 60 * 1000 : now;

      const targetedBoulders = stateRef.current.boulders.filter((b) => {
        const isEffectivelyArchived =
          b.is_archived || (Boolean(includeAreaId) && b.area_id === includeAreaId);
        if (!isEffectivelyArchived || !b.image_url) return false;
        if (olderThanDays > 0) {
          const addedMs = new Date(b.date_added).getTime();
          return !Number.isNaN(addedMs) && addedMs < cutoffMs;
        }
        return true;
      });

      if (targetedBoulders.length === 0) {
        return { removedCount: 0, freedBytesEstimate: 0 };
      }

      void createManualSnapshot(
        `Auto-save: Before pruning ${targetedBoulders.length} archived photos`
      );

      const urlsToDelete = targetedBoulders.map((b) => b.image_url!).filter(Boolean);
      const targetIds = new Set(targetedBoulders.map((b) => b.id));

      await deleteStoragePhotos(urlsToDelete);

      setters.setBoulders((prev) => {
        const updated = prev.map((b) => (targetIds.has(b.id) ? { ...b, image_url: null } : b));
        setStorageJson(STORAGE_KEYS.BOULDERS, updated);
        return updated;
      });

      if (isSupabaseConfigured && supabase) {
        try {
          await supabase
            .from('boulders')
            .update({ image_url: null })
            .in('id', Array.from(targetIds));
        } catch (err) {
          console.error('Failed to clear image_url in Supabase for pruned climbs:', err);
        }
      }

      const estimatePerPhotoBytes = 110 * 1024;
      return {
        removedCount: targetedBoulders.length,
        freedBytesEstimate: targetedBoulders.length * estimatePerPhotoBytes
      };
    },
    [createManualSnapshot, setters, stateRef]
  );

  const archiveAreaBoulders = useCallback(
    async (areaId: string) => {
      const targetArea = stateRef.current.indexes.areasById.get(areaId);
      void createManualSnapshot(`Auto: Before resetting ${targetArea?.name || 'area'}`);

      setters.setBoulders((prev) => {
        const updated = prev.map((b) => (b.area_id === areaId ? { ...b, is_archived: true } : b));
        setStorageJson(STORAGE_KEYS.BOULDERS, updated);
        return updated;
      });

      if (isSupabaseConfigured && supabase) {
        try {
          await supabase.from('boulders').update({ is_archived: true }).eq('area_id', areaId);
        } catch (err) {
          console.error('Failed to archive area boulders in Supabase:', err);
        }
      }

      if (getStorageString(STORAGE_KEYS.AUTO_PRUNE_PHOTOS) === 'true') {
        try {
          await pruneArchivedClimbPhotos(0, areaId);
        } catch (err) {
          console.warn('Auto-prune archived climb photos warning:', err);
        }
      }
    },
    [createManualSnapshot, pruneArchivedClimbPhotos, setters, stateRef]
  );

  const updateAreaPhoto = useCallback(
    async (
      areaId: string,
      imageFile?: File | null,
      imageDataUrl?: string | null
    ): Promise<string | null> => {
      let finalUrl: string | null = null;
      const targetArea = stateRef.current.indexes.areasById.get(areaId);
      const previousUrl = targetArea?.image_url;

      if (imageFile) {
        finalUrl = await uploadAreaPhoto(imageFile, imageDataUrl || '', areaId);
      } else if (imageDataUrl) {
        finalUrl = imageDataUrl;
      }

      if (!finalUrl) {
        throw new Error('No wall photo provided for upload');
      }

      if (isSupabaseConfigured && supabase) {
        const { error: updateErr } = await supabase
          .from('gym_areas')
          .update({ image_url: finalUrl })
          .eq('id', areaId);

        if (updateErr) {
          console.error('Supabase update area photo error:', updateErr);
          throw new Error('Failed to save wall photo to the server. Please try again.');
        }
      }

      setters.setAreas((prev) => {
        const updated = prev.map((a) => (a.id === areaId ? { ...a, image_url: finalUrl } : a));
        setStorageJson(STORAGE_KEYS.AREAS, updated);
        return updated;
      });

      if (stateRef.current.currentArea?.id === areaId) {
        setters.setCurrentAreaState((prev) => (prev ? { ...prev, image_url: finalUrl } : null));
      }

      if (previousUrl && previousUrl !== finalUrl && !previousUrl.startsWith('data:')) {
        deleteStoragePhotos([previousUrl]).catch((e) =>
          console.warn('Old area photo cleanup notice:', e)
        );
      }

      if (channelRef.current) {
        channelRef.current
          .send({
            type: 'broadcast',
            event: 'area_photo_updated',
            payload: { areaId, imageUrl: finalUrl }
          })
          .catch((e: unknown) => console.warn('Broadcast area photo error:', e));
      }

      return finalUrl;
    },
    [channelRef, setters, stateRef]
  );

  const removeAreaPhoto = useCallback(
    async (areaId: string): Promise<void> => {
      const area = stateRef.current.indexes.areasById.get(areaId);
      const existingUrl = area?.image_url;

      setters.setAreas((prev) => {
        const updated = prev.map((a) => (a.id === areaId ? { ...a, image_url: null } : a));
        setStorageJson(STORAGE_KEYS.AREAS, updated);
        return updated;
      });

      if (stateRef.current.currentArea?.id === areaId) {
        setters.setCurrentAreaState((prev) => (prev ? { ...prev, image_url: null } : null));
      }

      if (channelRef.current) {
        channelRef.current
          .send({
            type: 'broadcast',
            event: 'area_photo_updated',
            payload: { areaId, imageUrl: null }
          })
          .catch((e: unknown) => console.warn('Broadcast remove area photo error:', e));
      }

      if (existingUrl) {
        await deleteStoragePhotos([existingUrl]);
      }

      if (isSupabaseConfigured && supabase) {
        try {
          const { error: removeErr } = await supabase
            .from('gym_areas')
            .update({ image_url: null })
            .eq('id', areaId);
          if (removeErr) {
            console.error('Supabase remove area photo error:', removeErr);
          }
        } catch (err) {
          console.warn('Failed to remove area photo in Supabase:', err);
        }
      }
    },
    [channelRef, setters, stateRef]
  );

  return useMemo(
    () => ({
      toggleAreaCompWall,
      archiveAreaBoulders,
      updateAreaPhoto,
      removeAreaPhoto,
      pruneArchivedClimbPhotos
    }),
    [
      toggleAreaCompWall,
      archiveAreaBoulders,
      updateAreaPhoto,
      removeAreaPhoto,
      pruneArchivedClimbPhotos
    ]
  );
}
