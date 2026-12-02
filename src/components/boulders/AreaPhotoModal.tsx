import React, { useState, useEffect, useCallback } from 'react';
import { GymArea } from '../../types';
import { ZoomIn, ZoomOut, Camera, Loader2 } from 'lucide-react';
import { ModalShell } from '../ui';

export interface AreaPhotoModalProps {
  area: GymArea | null;
  isOpen: boolean;
  onClose: () => void;
  activeColor?: string;
  onUploadNewPhoto?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isUploading?: boolean;
}

const AreaPhotoModalComponent: React.FC<AreaPhotoModalProps> = ({
  area,
  isOpen,
  onClose,
  activeColor = '#F59E0B',
  onUploadNewPhoto,
  isUploading = false
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const isVisible = Boolean(isOpen && area && area.image_url);

  useEffect(() => {
    if (isVisible) {
      setZoomLevel(1);
    }
  }, [isVisible, area?.image_url]);

  const handleZoomIn = useCallback(() => setZoomLevel((prev) => Math.min(prev + 0.5, 3)), []);
  const handleZoomOut = useCallback(() => setZoomLevel((prev) => Math.max(prev - 0.5, 1)), []);
  const handleResetZoom = useCallback(() => setZoomLevel(1), []);

  const headerActions = onUploadNewPhoto ? (
    <label
      className={`min-w-[44px] min-h-[44px] rounded-xl bg-surface-elevated hover:bg-surface-high text-slate-300 hover:text-white border border-white/[0.08] flex items-center justify-center cursor-pointer transition-colors active-press ${
        isUploading ? 'opacity-60 pointer-events-none' : ''
      }`}
      title="Replace Wall Photo"
      aria-label="Replace wall photo"
    >
      {isUploading ? (
        <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none text-sky-400" />
      ) : (
        <Camera className="w-4 h-4" />
      )}
      <input
        type="file"
        accept="image/*"
        disabled={isUploading}
        onChange={onUploadNewPhoto}
        className="hidden"
      />
    </label>
  ) : undefined;

  const footer = (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <span className="text-xs text-slate-400">Tap image to zoom</span>

      <div className="flex items-center bg-surface-elevated rounded-xl border border-white/[0.08] p-0.5">
        <button
          type="button"
          onClick={handleZoomOut}
          disabled={zoomLevel <= 1}
          aria-label="Zoom out"
          className="min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center text-slate-300 hover:text-white disabled:opacity-30 transition-colors active-press"
          title="Zoom out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleResetZoom}
          className="min-h-[44px] px-2.5 text-xs font-mono tabular-nums font-bold text-slate-200 hover:text-white transition-colors"
          title="Reset zoom"
        >
          {Math.round(zoomLevel * 100)}%
        </button>
        <button
          type="button"
          onClick={handleZoomIn}
          disabled={zoomLevel >= 3}
          aria-label="Zoom in"
          className="min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center text-slate-300 hover:text-white disabled:opacity-30 transition-colors active-press"
          title="Zoom in"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <ModalShell
      isOpen={isVisible}
      onClose={onClose}
      size="lg"
      placement="responsive"
      title={area ? `${area.name} – Wall Overview` : 'Wall Overview'}
      headerIcon={
        <span
          className="w-2.5 h-2.5 rounded-full block"
          style={{ backgroundColor: activeColor }}
          aria-hidden="true"
        />
      }
      headerActions={headerActions}
      footer={footer}
      closeButtonLabel="Close wall overview"
      panelClassName="bg-carbon border-white/[0.1]"
      bodyClassName="bg-black/50"
    >
      {/* Fixed-height zoomable stage prevents layout shift during lazy decode */}
      <div className="w-full h-[52dvh] sm:h-[60dvh] overflow-auto p-3 sm:p-4 flex items-center justify-center select-none">
        <div
          className="transition-transform duration-200 motion-reduce:transition-none flex items-center justify-center origin-center w-full h-full"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          {area?.image_url && (
            <img
              src={area.image_url}
              alt={`${area.name} wall overview`}
              loading="lazy"
              decoding="async"
              className="max-h-full max-w-full w-auto h-auto object-contain rounded-lg shadow-2xl border border-white/[0.08] cursor-zoom-in"
              onClick={() => (zoomLevel === 1 ? handleZoomIn() : handleResetZoom())}
            />
          )}
        </div>
      </div>
    </ModalShell>
  );
};

export const AreaPhotoModal = React.memo(AreaPhotoModalComponent);
