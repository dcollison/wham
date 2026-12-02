import React, { useState, useRef, useCallback } from 'react';
import { GymArea } from '../../types';
import { compressImage } from '../../lib/imageCompressor';
import { getStorageString, setStorageString } from '../../lib/storage';
import { AreaPhotoModal } from './AreaPhotoModal';
import {
  Camera,
  Image as ImageIcon,
  Maximize2,
  Trash2,
  ChevronDown,
  ChevronUp,
  Upload,
  Loader2
} from 'lucide-react';
import { ResetAgeInfo } from '../../lib/resetStatus';

const COLLAPSE_STORAGE_KEY = 'wham_area_banner_collapsed';

export interface AreaPhotoBannerProps {
  currentArea: GymArea | null;
  activeBouldersCount: number;
  activeColor: string;
  resetInfo?: ResetAgeInfo | null;
  onUploadPhoto: (file: File, dataUrl: string) => Promise<void>;
  onRemovePhoto: () => Promise<void>;
}

const AreaPhotoBannerComponent: React.FC<AreaPhotoBannerProps> = ({
  currentArea,
  activeBouldersCount,
  activeColor,
  resetInfo: _resetInfo,
  onUploadPhoto,
  onRemovePhoto
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isRemoving, setIsRemoving] = useState<boolean>(false);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(
    () => getStorageString(COLLAPSE_STORAGE_KEY, 'false') === 'true'
  );

  const toggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const nextVal = !prev;
      setStorageString(COLLAPSE_STORAGE_KEY, String(nextVal));
      return nextVal;
    });
  }, []);

  const handleCloseModal = useCallback(() => setIsModalOpen(false), []);

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setIsUploading(true);
      try {
        // Compress with 1600px max width for crisp wide wall panorama
        const compressed = await compressImage(file, 1600, 0.8);
        await onUploadPhoto(compressed.file, compressed.dataUrl);
      } catch (err: unknown) {
        console.error('Failed to compress and upload area photo:', err);
        const msg = err instanceof Error ? err.message : undefined;
        alert(msg || 'Failed to process wall photo. Please try a different image.');
      } finally {
        setIsUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    },
    [onUploadPhoto]
  );

  const handleRemove = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!currentArea || isRemoving) return;
      if (window.confirm(`Remove wall photo for ${currentArea.name}?`)) {
        setIsRemoving(true);
        try {
          await onRemovePhoto();
        } catch (err: unknown) {
          console.error('Failed to remove wall photo:', err);
          const msg = err instanceof Error ? err.message : undefined;
          alert(msg || 'Failed to remove wall photo.');
        } finally {
          setIsRemoving(false);
        }
      }
    },
    [currentArea, isRemoving, onRemovePhoto]
  );

  if (!currentArea) return null;

  const hasPhoto = Boolean(currentArea.image_url);

  return (
    <>
      <div className="w-full rounded-2xl border border-white/[0.08] bg-surface overflow-hidden shadow-sm transition-colors mb-1">
        {hasPhoto ? (
          <div>
            {/* Header strip */}
            <div
              className="flex items-center justify-between gap-2 px-3 py-1.5 cursor-pointer hover:bg-surface-elevated transition-colors select-none"
              onClick={toggleCollapse}
            >
              <div className="flex items-center gap-2 min-w-0">
                <ImageIcon className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold text-slate-100 truncate">
                  {currentArea.name} Wall Photo
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                  ({activeBouldersCount})
                </span>
              </div>

              <div
                className="flex items-center gap-0.5 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  aria-label="Inspect wall photo fullscreen"
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-surface-elevated/70 hover:bg-surface-high text-slate-300 hover:text-white transition-colors active-press"
                  title="Zoom Fullscreen"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  aria-label="Replace wall photo"
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-surface-elevated/70 hover:bg-surface-high text-slate-300 hover:text-white transition-colors active-press disabled:opacity-40"
                  title="Change Wall Photo"
                >
                  {isUploading ? (
                    <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none text-sky-400" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleRemove}
                  disabled={isRemoving}
                  aria-label="Remove wall photo"
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-surface-elevated/70 hover:bg-rose-900/40 text-slate-300 hover:text-rose-300 transition-colors active-press disabled:opacity-40"
                  title="Remove Wall Photo"
                >
                  {isRemoving ? (
                    <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none text-rose-400" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleCollapse}
                  aria-expanded={!isCollapsed}
                  aria-label={isCollapsed ? 'Expand wall photo' : 'Collapse wall photo'}
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white transition-colors active-press"
                  title={isCollapsed ? 'Expand Photo' : 'Collapse Photo'}
                >
                  {isCollapsed ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronUp className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Banner Image (fixed height container prevents CLS during lazy image decode) */}
            {!isCollapsed && (
              <button
                type="button"
                className="relative block h-36 sm:h-48 w-full bg-carbon overflow-hidden cursor-pointer group text-left"
                onClick={() => setIsModalOpen(true)}
                aria-label={`Inspect ${currentArea.name} wall photo fullscreen`}
              >
                <img
                  src={currentArea.image_url!}
                  alt={`${currentArea.name} wall overview`}
                  loading="lazy"
                  decoding="async"
                  width={1600}
                  height={600}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

                <div className="absolute bottom-2.5 left-3 flex items-center text-white text-xs pointer-events-none">
                  <span className="font-semibold flex items-center gap-1.5 bg-black/70 px-2.5 py-1 rounded-lg backdrop-blur-sm">
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Inspect wall photo</span>
                  </span>
                </div>
              </button>
            )}
          </div>
        ) : (
          /* Compact Upload Prompt */
          <div className="p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="p-2 rounded-lg shrink-0"
                style={{
                  backgroundColor: `${activeColor}15`,
                  color: activeColor
                }}
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-100 block truncate">
                  {currentArea.name} Wall Photo
                </span>
                <span className="text-[11px] text-slate-400 block truncate">
                  Add a wide photo to navigate this wall
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              style={{ backgroundColor: activeColor, color: '#000000' }}
              className="min-h-[44px] py-2 px-3.5 rounded-xl font-bold text-xs flex items-center gap-1.5 active-press transition-colors shrink-0 shadow-sm disabled:opacity-40"
            >
              {isUploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
              ) : (
                <Upload className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              )}
              <span>{isUploading ? 'Uploading...' : 'Add Photo'}</span>
            </button>
          </div>
        )}

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Fullscreen Zoom Modal */}
      <AreaPhotoModal
        area={currentArea}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        activeColor={activeColor}
        onUploadNewPhoto={handleFileChange}
        isUploading={isUploading}
      />
    </>
  );
};

export const AreaPhotoBanner = React.memo(AreaPhotoBannerComponent);
