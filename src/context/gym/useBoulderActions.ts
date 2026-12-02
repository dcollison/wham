import { useCallback, useMemo } from 'react';
import {
  supabase,
  isSupabaseConfigured,
  uploadBoulderPhoto,
  deleteStoragePhotos
} from '../../lib/supabase';
import { normalizeHoldColor, type Boulder, type BulkAddBouldersParams } from '../../types';
import {
  STORAGE_KEYS,
  getStorageJson,
  setStorageJson,
  type PendingAttempt,
  type PendingDelete,
  type PendingReview
} from '../../lib/storage';
import { buildWinterSeriesBoulders, isWinterSeriesBoulderId } from '../../lib/winterSeries';
import { fireBulkAddConfetti } from './confetti';
import { ensureWinterBoulderInSupabase } from './hydration';
import { EMPTY_BOULDERS } from './indexes';
import type {
  AddBoulderParams,
  GymStateRef,
  GymStateSetters,
  UpdateBoulderInput
} from './types';

interface UseBoulderActionsParams {
  stateRef: GymStateRef;
  setters: GymStateSetters;
  toggleAreaCompWall: (areaId: string, isCompWall: boolean) => Promise<void>;
}

export function useBoulderActions({
  stateRef,
  setters,
  toggleAreaCompWall
}: UseBoulderActionsParams) {
  // Add a boulder with "Insert Boulder Adjacent" midpoint logic: (p1 + p2) / 2
  const addBoulder = useCallback(
    async ({
      gymId,
      areaId,
      holdColour,
      grade,
      notes,
      imageFile,
      imageDataUrl,
      insertAfterBoulderId,
      isComp,
      compNumber
    }: AddBoulderParams): Promise<Boulder> => {
      const { indexes, currentUser, climbersById } = stateRef.current;
      const areaBoulders = (indexes.bouldersByArea.get(areaId) ?? EMPTY_BOULDERS).filter(
        (b) => b.gym_id === gymId && !b.is_archived
      );

      let calculatedPosition = 1.0;

      if (insertAfterBoulderId) {
        const targetIndex = areaBoulders.findIndex((b) => b.id === insertAfterBoulderId);
        if (targetIndex !== -1) {
          const p1 = areaBoulders[targetIndex].position_order;
          calculatedPosition =
            targetIndex < areaBoulders.length - 1
              ? (p1 + areaBoulders[targetIndex + 1].position_order) / 2
              : p1 + 1.0;
        }
      } else {
        const maxPosition = areaBoulders.reduce((max, b) => Math.max(max, b.position_order), 0);
        calculatedPosition = maxPosition + 1.0;
      }

      const tempBoulderId = `bould-${Date.now()}`;
      let finalImageUrl: string | null = null;

      if (imageFile && imageDataUrl) {
        finalImageUrl = await uploadBoulderPhoto(imageFile, imageDataUrl, tempBoulderId);
      } else if (imageDataUrl) {
        finalImageUrl = imageDataUrl;
      }

      const effectiveCreatedBy =
        currentUser?.id && climbersById.has(currentUser.id) ? currentUser.id : null;

      const targetArea = indexes.areasById.get(areaId);
      const isCompClimb = Boolean(isComp || targetArea?.is_comp_wall);
      const maxCompNum = areaBoulders.reduce((max, b) => Math.max(max, b.comp_number || 0), 0);
      const resolvedCompNumber = isCompClimb ? (compNumber ?? maxCompNum + 1) : undefined;
      const normalizedHoldColour = normalizeHoldColor(holdColour);

      const newBoulder: Boulder = {
        id: tempBoulderId,
        gym_id: gymId,
        area_id: areaId,
        hold_colour: normalizedHoldColour,
        grade,
        position_order: calculatedPosition,
        notes: notes || null,
        image_url: finalImageUrl,
        date_added: new Date().toISOString().split('T')[0],
        is_archived: false,
        is_comp: isCompClimb,
        comp_number: resolvedCompNumber,
        created_by: effectiveCreatedBy,
        created_at: new Date().toISOString()
      };

      setters.setBoulders((prev) => [...prev, newBoulder]);

      if (isSupabaseConfigured && supabase) {
        try {
          const { data, error } = await supabase
            .from('boulders')
            .insert({
              gym_id: gymId,
              area_id: areaId,
              hold_colour: normalizedHoldColour,
              grade,
              position_order: calculatedPosition,
              notes: notes || null,
              image_url: finalImageUrl,
              date_added: newBoulder.date_added,
              is_archived: false,
              is_comp: isCompClimb,
              comp_number: resolvedCompNumber,
              created_by: effectiveCreatedBy
            })
            .select()
            .single();

          if (error) {
            console.error('Failed to insert boulder into Supabase:', error);
            setters.setBoulders((prev) => prev.filter((b) => b.id !== tempBoulderId));
            const isRls =
              error.code === '42501' ||
              error.message?.toLowerCase().includes('row-level security');
            throw new Error(
              isRls
                ? 'Supabase RLS policy blocked boulder creation (Error 42501). Run the SQL migration in Supabase SQL Editor.'
                : `Database error: ${error.message}`
            );
          }

          if (data) {
            setters.setBoulders((prev) => prev.map((b) => (b.id === tempBoulderId ? data : b)));
            const currentCached = getStorageJson<Boulder[]>(STORAGE_KEYS.BOULDERS, []);
            if (currentCached.length > 0) {
              setStorageJson(
                STORAGE_KEYS.BOULDERS,
                currentCached.map((b) => (b.id === tempBoulderId ? data : b))
              );
            }
            return data;
          }
        } catch (err) {
          console.error('Failed to insert boulder into Supabase:', err);
          setters.setBoulders((prev) => prev.filter((b) => b.id !== tempBoulderId));
          throw err;
        }
      }

      return newBoulder;
    },
    [setters, stateRef]
  );

  const bulkAddBoulders = useCallback(
    async ({
      gymId,
      areaId,
      boulders: newItems,
      archiveExistingAreaBoulders = false,
      dateAdded,
      isCompWall
    }: BulkAddBouldersParams): Promise<Boulder[]> => {
      if (!newItems || newItems.length === 0) return [];

      const { indexes, currentUser, climbersById } = stateRef.current;
      const effectiveDate = dateAdded || new Date().toISOString().split('T')[0];
      const effectiveCreatedBy =
        currentUser?.id && climbersById.has(currentUser.id) ? currentUser.id : null;

      const targetArea = indexes.areasById.get(areaId);
      if (isCompWall && !targetArea?.is_comp_wall) {
        void toggleAreaCompWall(areaId, true);
      }

      if (archiveExistingAreaBoulders) {
        setters.setBoulders((prev) =>
          prev.map((b) => (b.area_id === areaId && !b.is_archived ? { ...b, is_archived: true } : b))
        );
        if (isSupabaseConfigured && supabase) {
          try {
            await supabase
              .from('boulders')
              .update({ is_archived: true })
              .eq('area_id', areaId)
              .eq('is_archived', false);
          } catch (err) {
            console.error('Failed to archive existing area boulders during bulk add:', err);
          }
        }
      }

      let startPosition = 1.0;
      if (!archiveExistingAreaBoulders) {
        const existingInArea = (indexes.bouldersByArea.get(areaId) ?? EMPTY_BOULDERS).filter(
          (b) => b.gym_id === gymId && !b.is_archived
        );
        const maxPos = existingInArea.reduce((max, b) => Math.max(max, b.position_order), 0);
        startPosition = maxPos > 0 ? maxPos + 1.0 : 1.0;
      }

      const timestamp = Date.now();
      const preparedBoulders: Boulder[] = [];

      for (let i = 0; i < newItems.length; i++) {
        const item = newItems[i];
        const tempId = `bould-${timestamp}-${i}-${Math.random().toString(36).substring(2, 6)}`;
        let finalImageUrl: string | null = null;

        if (item.imageFile && item.imageDataUrl) {
          try {
            finalImageUrl = await uploadBoulderPhoto(item.imageFile, item.imageDataUrl, tempId);
          } catch (err) {
            console.error('Failed to upload photo for bulk boulder:', err);
            finalImageUrl = item.imageDataUrl;
          }
        } else if (item.imageDataUrl) {
          finalImageUrl = item.imageDataUrl;
        }

        const isCompClimb = Boolean(isCompWall || item.isComp || targetArea?.is_comp_wall);
        const resolvedCompNum = isCompClimb ? (item.compNumber ?? i + 1) : undefined;

        preparedBoulders.push({
          id: tempId,
          gym_id: gymId,
          area_id: areaId,
          hold_colour: normalizeHoldColor(item.holdColour),
          grade: item.grade,
          position_order: startPosition + i * 1.0,
          notes: item.notes?.trim() || null,
          image_url: finalImageUrl,
          date_added: effectiveDate,
          is_archived: false,
          is_comp: isCompClimb,
          comp_number: resolvedCompNum,
          created_by: effectiveCreatedBy,
          created_at: new Date().toISOString()
        });
      }

      setters.setBoulders((prev) => {
        const updated = archiveExistingAreaBoulders
          ? prev.map((b) =>
              b.area_id === areaId && !b.is_archived ? { ...b, is_archived: true } : b
            )
          : [...prev];
        return [...updated, ...preparedBoulders];
      });

      fireBulkAddConfetti();

      if (isSupabaseConfigured && supabase) {
        const tempIds = new Set(preparedBoulders.map((pb) => pb.id));
        try {
          const payload = preparedBoulders.map((b) => ({
            gym_id: b.gym_id,
            area_id: b.area_id,
            hold_colour: b.hold_colour,
            grade: b.grade,
            position_order: b.position_order,
            notes: b.notes,
            image_url: b.image_url,
            date_added: b.date_added,
            is_archived: false,
            is_comp: b.is_comp,
            comp_number: b.comp_number,
            created_by: effectiveCreatedBy
          }));

          const { data, error } = await supabase.from('boulders').insert(payload).select();
          if (error) {
            console.error('Failed to bulk insert boulders to Supabase:', error);
            setters.setBoulders((prev) => prev.filter((b) => !tempIds.has(b.id)));
            const isRls =
              error.code === '42501' ||
              error.message?.toLowerCase().includes('row-level security');
            throw new Error(
              isRls
                ? 'Supabase RLS policy blocked bulk boulder creation (Error 42501). Run the SQL migration in Supabase SQL Editor.'
                : `Database error: ${error.message}`
            );
          }

          if (data && data.length > 0) {
            setters.setBoulders((prev) => [...prev.filter((b) => !tempIds.has(b.id)), ...data]);
            return data;
          }
        } catch (err) {
          console.error('Failed to bulk insert boulders to Supabase:', err);
          setters.setBoulders((prev) => prev.filter((b) => !tempIds.has(b.id)));
          throw err;
        }
      }

      return preparedBoulders;
    },
    [setters, stateRef, toggleAreaCompWall]
  );

  const archiveBoulder = useCallback(
    async (boulderId: string, archive = true) => {
      setters.setBoulders((prev) => {
        const updated = prev.map((b) => (b.id === boulderId ? { ...b, is_archived: archive } : b));
        setStorageJson(STORAGE_KEYS.BOULDERS, updated);
        return updated;
      });

      if (isSupabaseConfigured && supabase) {
        try {
          await supabase.from('boulders').update({ is_archived: archive }).eq('id', boulderId);
        } catch (err) {
          console.error('Failed to archive boulder in Supabase:', err);
        }
      }
    },
    [setters]
  );

  const updateBoulder = useCallback(
    async (boulderId: string, updates: UpdateBoulderInput) => {
      const normalizedUpdateColour =
        updates.holdColour !== undefined ? normalizeHoldColor(updates.holdColour) : undefined;
      const previousBoulder = stateRef.current.indexes.bouldersById.get(boulderId);

      setters.setBoulders((prev) => {
        const updated = prev.map((b) =>
          b.id === boulderId
            ? {
                ...b,
                ...(normalizedUpdateColour !== undefined ? { hold_colour: normalizedUpdateColour } : {}),
                ...(updates.grade !== undefined ? { grade: updates.grade } : {}),
                ...(updates.notes !== undefined ? { notes: updates.notes } : {}),
                ...(updates.isComp !== undefined ? { is_comp: updates.isComp } : {}),
                ...(updates.compNumber !== undefined ? { comp_number: updates.compNumber } : {})
              }
            : b
        );
        setStorageJson(STORAGE_KEYS.BOULDERS, updated);
        return updated;
      });

      if (isSupabaseConfigured && supabase) {
        try {
          const payload: Record<string, unknown> = {};
          if (normalizedUpdateColour !== undefined) payload.hold_colour = normalizedUpdateColour;
          if (updates.grade !== undefined) payload.grade = updates.grade;
          if (updates.notes !== undefined) payload.notes = updates.notes;
          if (updates.isComp !== undefined) payload.is_comp = updates.isComp;
          if (updates.compNumber !== undefined) payload.comp_number = updates.compNumber;

          if (isWinterSeriesBoulderId(boulderId)) {
            const { bouldersById, areasById } = stateRef.current.indexes;
            const existing =
              previousBoulder || buildWinterSeriesBoulders().find((b) => b.id === boulderId);
            if (existing) {
              await ensureWinterBoulderInSupabase(boulderId, bouldersById, areasById, {
                ...existing,
                hold_colour: normalizedUpdateColour ?? normalizeHoldColor(existing.hold_colour),
                grade: updates.grade ?? existing.grade,
                notes: updates.notes !== undefined ? updates.notes : existing.notes,
                is_comp: updates.isComp ?? existing.is_comp ?? true,
                comp_number: updates.compNumber ?? existing.comp_number
              });
              return;
            }
          }

          const { error } = await supabase.from('boulders').update(payload).eq('id', boulderId);
          if (error) {
            console.error('Failed to update boulder in Supabase:', error);
            if (previousBoulder) {
              setters.setBoulders((prev) => {
                const rolledBack = prev.map((b) => (b.id === boulderId ? previousBoulder : b));
                setStorageJson(STORAGE_KEYS.BOULDERS, rolledBack);
                return rolledBack;
              });
            }
            throw error;
          }
        } catch (err) {
          console.error('Failed to update boulder in Supabase:', err);
          throw err;
        }
      }
    },
    [setters, stateRef]
  );

  const deleteBoulder = useCallback(
    async (boulderId: string) => {
      const targetBoulder = stateRef.current.indexes.bouldersById.get(boulderId);

      setters.setBoulders((prev) => {
        const filtered = prev.filter((b) => b.id !== boulderId);
        setStorageJson(STORAGE_KEYS.BOULDERS, filtered);
        return filtered;
      });
      setters.setAttempts((prev) => {
        const filtered = prev.filter((a) => a.boulder_id !== boulderId);
        setStorageJson(STORAGE_KEYS.ATTEMPTS, filtered);
        return filtered;
      });
      setters.setComments((prev) => {
        const filtered = prev.filter((c) => c.boulder_id !== boulderId);
        setStorageJson(STORAGE_KEYS.COMMENTS, filtered);
        return filtered;
      });
      setters.setReviews((prev) => {
        const filtered = prev.filter((r) => r.boulder_id !== boulderId);
        setStorageJson(STORAGE_KEYS.REVIEWS, filtered);
        return filtered;
      });

      const pendingAttempts = getStorageJson<PendingAttempt[]>(STORAGE_KEYS.PENDING_ATTEMPTS, []);
      if (pendingAttempts.some((p) => p.boulder_id === boulderId)) {
        setStorageJson(
          STORAGE_KEYS.PENDING_ATTEMPTS,
          pendingAttempts.filter((p) => p.boulder_id !== boulderId)
        );
      }
      const pendingReviews = getStorageJson<PendingReview[]>(STORAGE_KEYS.PENDING_REVIEWS, []);
      if (pendingReviews.some((r) => r.boulder_id === boulderId)) {
        setStorageJson(
          STORAGE_KEYS.PENDING_REVIEWS,
          pendingReviews.filter((r) => r.boulder_id !== boulderId)
        );
      }
      const pendingDeletes = getStorageJson<PendingDelete[]>(STORAGE_KEYS.PENDING_DELETES, []);
      if (pendingDeletes.some((d) => d.boulder_id === boulderId)) {
        setStorageJson(
          STORAGE_KEYS.PENDING_DELETES,
          pendingDeletes.filter((d) => d.boulder_id !== boulderId)
        );
      }

      if (targetBoulder?.image_url) {
        try {
          await deleteStoragePhotos([targetBoulder.image_url]);
        } catch (photoErr) {
          console.warn('Failed to prune boulder storage photo on delete:', photoErr);
        }
      }

      if (isSupabaseConfigured && supabase) {
        try {
          const { error } = await supabase.from('boulders').delete().eq('id', boulderId);
          if (error) {
            console.error('Failed to delete boulder from Supabase:', error);
            throw error;
          }
        } catch (err) {
          console.error('Failed to delete boulder from Supabase:', err);
          throw err;
        }
      }
    },
    [setters, stateRef]
  );

  const moveBoulder = useCallback(
    async (boulderId: string, targetAreaId: string, unarchive = true) => {
      const targetAreaBoulders = (
        stateRef.current.indexes.bouldersByArea.get(targetAreaId) ?? EMPTY_BOULDERS
      ).filter((b) => !b.is_archived);
      const maxPos = targetAreaBoulders.reduce((max, b) => Math.max(max, b.position_order), 0);
      const newPosition = maxPos > 0 ? maxPos + 1.0 : 1.0;

      setters.setBoulders((prev) => {
        const updated = prev.map((b) =>
          b.id === boulderId
            ? {
                ...b,
                area_id: targetAreaId,
                position_order: newPosition,
                is_archived: unarchive ? false : b.is_archived
              }
            : b
        );
        setStorageJson(STORAGE_KEYS.BOULDERS, updated);
        return updated;
      });

      if (isSupabaseConfigured && supabase) {
        try {
          const updatePayload: Record<string, unknown> = {
            area_id: targetAreaId,
            position_order: newPosition
          };
          if (unarchive) {
            updatePayload.is_archived = false;
          }
          await supabase.from('boulders').update(updatePayload).eq('id', boulderId);
        } catch (err) {
          console.error('Failed to move boulder in Supabase:', err);
        }
      }
    },
    [setters, stateRef]
  );

  return useMemo(
    () => ({
      addBoulder,
      bulkAddBoulders,
      archiveBoulder,
      updateBoulder,
      deleteBoulder,
      moveBoulder
    }),
    [addBoulder, bulkAddBoulders, archiveBoulder, updateBoulder, deleteBoulder, moveBoulder]
  );
}
