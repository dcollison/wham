import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Boulder, GymArea } from '../../types';
import { useGymData, useGymIndexes, useGymActions } from '../../context/GymContext';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { STORAGE_KEYS, getStorageString, setStorageString } from '../../lib/storage';
import { ModalShell } from '../ui';
import { ConfirmDialog } from './ConfirmDialog';
import { StorageQuotaCard, formatStorageBytes } from './StorageQuotaCard';
import { PhotoAssetsList } from './PhotoAssetsList';
import { PhotoPruneCard } from './PhotoPruneCard';
import { Check, AlertCircle, Image as ImageIcon } from 'lucide-react';

// Canvas compression targets ~115 KB per JPEG (wall panoramas target ~250 KB)
const ESTIMATED_CLIMB_BYTES = 115 * 1024;
const ESTIMATED_WALL_BYTES = 250 * 1024;
const SUPABASE_FREE_LIMIT_BYTES = 1024 * 1024 * 1024; // 1 GB

interface PhotoStorageManagerProps {
  boulders: Boulder[];
  areas?: GymArea[];
  activeColor: string;
}

export const PhotoStorageManager: React.FC<PhotoStorageManagerProps> = ({
  boulders,
  areas: propAreas,
  activeColor: _activeColor
}) => {
  const { areas: contextAreas } = useGymData();
  const { areasById } = useGymIndexes();
  const { pruneArchivedClimbPhotos, removeAreaPhoto } = useGymActions();
  const areas = propAreas || contextAreas || [];

  const [pruningDays, setPruningDays] = useState<number>(0);
  const [isPruning, setIsPruning] = useState<boolean>(false);
  const [removingAreaId, setRemovingAreaId] = useState<string | null>(null);
  const [pruneResult, setPruneResult] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);

  const [liveBucketStats, setLiveBucketStats] = useState<{
    boulderCount: number;
    areaCount: number;
    totalBytes: number;
  } | null>(null);
  const [isQueryingBucket, setIsQueryingBucket] = useState<boolean>(false);

  const [previewPhoto, setPreviewPhoto] = useState<{ title: string; url: string } | null>(null);
  const [confirmPruneOpen, setConfirmPruneOpen] = useState<boolean>(false);
  const [pendingRemoveArea, setPendingRemoveArea] = useState<GymArea | null>(null);

  const [autoPruneEnabled, setAutoPruneEnabled] = useState<boolean>(
    () => getStorageString(STORAGE_KEYS.AUTO_PRUNE_PHOTOS, 'false') === 'true'
  );

  const handleToggleAutoPrune = useCallback(() => {
    setAutoPruneEnabled((prev) => {
      const next = !prev;
      setStorageString(STORAGE_KEYS.AUTO_PRUNE_PHOTOS, String(next));
      return next;
    });
  }, []);

  const { wallPhotos, climbsWithPhotos, activeClimbsWithPhotos, archivedClimbsWithPhotos } = useMemo(() => {
    const walls = areas.filter((a) => Boolean(a.image_url));
    const allClimbPhotos: Boulder[] = [];
    const active: Boulder[] = [];
    const archived: Boulder[] = [];

    for (const b of boulders) {
      if (!b.image_url) continue;
      allClimbPhotos.push(b);
      if (b.is_archived) archived.push(b);
      else active.push(b);
    }

    return {
      wallPhotos: walls,
      climbsWithPhotos: allClimbPhotos,
      activeClimbsWithPhotos: active,
      archivedClimbsWithPhotos: archived
    };
  }, [areas, boulders]);

  const fetchLiveStorageStats = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setIsQueryingBucket(true);
    try {
      const [bouldersRes, areasRes] = await Promise.all([
        supabase.storage.from('boulder-photos').list('boulders', { limit: 1000 }),
        supabase.storage.from('boulder-photos').list('areas', { limit: 1000 })
      ]);

      let bCount = 0;
      let aCount = 0;
      let bBytes = 0;
      let aBytes = 0;

      if (Array.isArray(bouldersRes.data)) {
        for (const file of bouldersRes.data) {
          if (file.name && !file.name.startsWith('.')) {
            bCount += 1;
            const size = (file.metadata as { size?: number } | null)?.size;
            bBytes += typeof size === 'number' && size > 0 ? size : ESTIMATED_CLIMB_BYTES;
          }
        }
      }

      if (Array.isArray(areasRes.data)) {
        for (const file of areasRes.data) {
          if (file.name && !file.name.startsWith('.')) {
            aCount += 1;
            const size = (file.metadata as { size?: number } | null)?.size;
            aBytes += typeof size === 'number' && size > 0 ? size : ESTIMATED_WALL_BYTES;
          }
        }
      }

      setLiveBucketStats({
        boulderCount: bCount,
        areaCount: aCount,
        totalBytes: bBytes + aBytes
      });
    } catch (err) {
      console.warn('Could not query Supabase storage bucket:', err);
    } finally {
      setIsQueryingBucket(false);
    }
  }, []);

  useEffect(() => {
    fetchLiveStorageStats();
  }, [fetchLiveStorageStats, boulders.length, areas.length]);

  const totalWallPhotosCount =
    liveBucketStats !== null
      ? Math.max(liveBucketStats.areaCount, wallPhotos.length)
      : wallPhotos.length;

  const totalClimbPhotosCount =
    liveBucketStats !== null
      ? Math.max(liveBucketStats.boulderCount, climbsWithPhotos.length)
      : climbsWithPhotos.length;

  const totalPhotosCount = totalWallPhotosCount + totalClimbPhotosCount;

  const totalUsedBytes =
    liveBucketStats !== null && liveBucketStats.totalBytes > 0
      ? liveBucketStats.totalBytes
      : wallPhotos.length * ESTIMATED_WALL_BYTES + climbsWithPhotos.length * ESTIMATED_CLIMB_BYTES;

  const archivedUsedBytes = archivedClimbsWithPhotos.length * ESTIMATED_CLIMB_BYTES;
  const percentUsed = Math.min((totalUsedBytes / SUPABASE_FREE_LIMIT_BYTES) * 100, 100);

  const matchingArchivedPhotos = useMemo(() => {
    if (pruningDays === 0) return archivedClimbsWithPhotos;
    const cutoff = Date.now() - pruningDays * 24 * 60 * 60 * 1000;
    return archivedClimbsWithPhotos.filter((b) => {
      const addedMs = Date.parse(b.date_added);
      return Number.isNaN(addedMs) || addedMs < cutoff;
    });
  }, [archivedClimbsWithPhotos, pruningDays]);

  const handleConfirmPrune = async () => {
    if (matchingArchivedPhotos.length === 0) return;
    setIsPruning(true);
    setPruneResult(null);
    setErrorStatus(null);
    try {
      const res = await pruneArchivedClimbPhotos(pruningDays);
      setPruneResult(
        `Cleaned up ${res.removedCount} photos (freed ~${formatStorageBytes(res.freedBytesEstimate)})!`
      );
      await fetchLiveStorageStats();
      setTimeout(() => setPruneResult(null), 4000);
    } catch (e: unknown) {
      setErrorStatus(e instanceof Error ? e.message : 'Failed to prune photos');
      setTimeout(() => setErrorStatus(null), 3500);
    } finally {
      setIsPruning(false);
    }
  };

  const handleConfirmRemoveWallPhoto = async () => {
    if (!pendingRemoveArea) return;
    const target = pendingRemoveArea;
    setRemovingAreaId(target.id);
    try {
      await removeAreaPhoto(target.id);
      setPruneResult(`Removed photo for ${target.name}`);
      await fetchLiveStorageStats();
      setTimeout(() => setPruneResult(null), 3000);
    } catch (e: unknown) {
      setErrorStatus(e instanceof Error ? e.message : 'Failed to remove wall photo');
      setTimeout(() => setErrorStatus(null), 3000);
    } finally {
      setRemovingAreaId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <StorageQuotaCard
        isSupabaseConfigured={isSupabaseConfigured}
        isQueryingBucket={isQueryingBucket}
        onRefresh={fetchLiveStorageStats}
        totalUsedBytes={totalUsedBytes}
        percentUsed={percentUsed}
        totalPhotosCount={totalPhotosCount}
        totalWallPhotosCount={totalWallPhotosCount}
        activeClimbPhotosCount={activeClimbsWithPhotos.length}
        archivedClimbPhotosCount={archivedClimbsWithPhotos.length}
      />

      {pruneResult && (
        <div
          role="status"
          className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2 animate-in fade-in"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{pruneResult}</span>
        </div>
      )}

      {errorStatus && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-2 animate-in fade-in"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorStatus}</span>
        </div>
      )}

      <PhotoAssetsList
        wallPhotos={wallPhotos}
        climbsWithPhotos={climbsWithPhotos}
        areasById={areasById}
        removingAreaId={removingAreaId}
        onPreviewPhoto={setPreviewPhoto}
        onRequestRemoveWallPhoto={setPendingRemoveArea}
      />

      <PhotoPruneCard
        pruningDays={pruningDays}
        onChangePruningDays={setPruningDays}
        archivedCount={archivedClimbsWithPhotos.length}
        archivedUsedBytes={archivedUsedBytes}
        matchingCount={matchingArchivedPhotos.length}
        matchingBytesEstimate={matchingArchivedPhotos.length * ESTIMATED_CLIMB_BYTES}
        isPruning={isPruning}
        onRequestPrune={() => setConfirmPruneOpen(true)}
        autoPruneEnabled={autoPruneEnabled}
        onToggleAutoPrune={handleToggleAutoPrune}
      />

      {/* Lightbox Preview Modal via ModalShell */}
      <ModalShell
        isOpen={Boolean(previewPhoto)}
        onClose={() => setPreviewPhoto(null)}
        title={previewPhoto?.title || 'Photo Preview'}
        headerIcon={
          <div className="p-1.5 rounded-lg bg-sky-500/15 text-sky-400">
            <ImageIcon className="w-4 h-4" />
          </div>
        }
        size="lg"
        placement="center"
        bodyClassName="p-3 bg-black/50 flex items-center justify-center"
      >
        {previewPhoto && (
          <img
            src={previewPhoto.url}
            alt={previewPhoto.title}
            decoding="async"
            className="max-w-full max-h-[70dvh] object-contain rounded-xl"
          />
        )}
      </ModalShell>

      {/* Confirm Prune Archived Photos */}
      <ConfirmDialog
        isOpen={confirmPruneOpen}
        onClose={() => setConfirmPruneOpen(false)}
        onConfirm={handleConfirmPrune}
        title="Prune Archived Photos"
        subtitle={pruningDays === 0 ? 'All archived resets' : `Archived > ${pruningDays} days ago`}
        description={
          <span>
            Permanently remove photos from{' '}
            <strong className="font-mono text-white">{matchingArchivedPhotos.length}</strong>{' '}
            archived {matchingArchivedPhotos.length === 1 ? 'climb' : 'climbs'}? This frees ~
            <strong className="font-mono text-amber-300">
              {formatStorageBytes(matchingArchivedPhotos.length * ESTIMATED_CLIMB_BYTES)}
            </strong>{' '}
            of storage while preserving all climb grades, ticklists, attempts, and beta notes.
          </span>
        }
        confirmLabel={`Prune ${matchingArchivedPhotos.length} Photos`}
        tone="danger"
        isLoading={isPruning}
      />

      {/* Confirm Remove Wall Panorama */}
      <ConfirmDialog
        isOpen={Boolean(pendingRemoveArea)}
        onClose={() => setPendingRemoveArea(null)}
        onConfirm={handleConfirmRemoveWallPhoto}
        title="Remove Wall Panorama"
        description={
          pendingRemoveArea
            ? `Permanently delete the wall panorama photo for "${pendingRemoveArea.name}"? You can upload a new panorama anytime.`
            : ''
        }
        confirmLabel="Remove Photo"
        tone="danger"
        isLoading={Boolean(removingAreaId)}
      />
    </div>
  );
};
