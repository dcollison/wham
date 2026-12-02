import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { ModalShell } from '../ui';

export interface PhotoLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string | null;
  title?: string;
  subtitle?: string;
}

const PhotoLightboxModalComponent: React.FC<PhotoLightboxModalProps> = ({
  isOpen,
  onClose,
  imageUrl,
  title,
  subtitle
}) => {
  const [scale, setScale] = useState<number>(1);
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const startPanRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastTouchTimeRef = useRef<number>(0);

  const isVisible = Boolean(isOpen && imageUrl);

  // Reset zoom & pan when opening or changing image
  useEffect(() => {
    if (isVisible) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
      setIsPanning(false);
    }
  }, [isVisible, imageUrl]);

  // Keyboard zoom shortcuts (+ / -). Escape is handled stack-aware by ModalShell.
  useEffect(() => {
    if (!isVisible) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '+' || e.key === '=') {
        setScale((prev) => Math.min(prev + 0.5, 3.5));
      } else if (e.key === '-' || e.key === '_') {
        setScale((prev) => {
          const next = Math.max(prev - 0.5, 1);
          if (next === 1) setPosition({ x: 0, y: 0 });
          return next;
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isVisible]);

  const handleZoomIn = useCallback(() => {
    setScale((prev) => Math.min(prev + 0.75, 3.5));
  }, []);

  const handleZoomOut = useCallback(() => {
    setScale((prev) => {
      const next = Math.max(prev - 0.75, 1);
      if (next === 1) setPosition({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const handleResetZoom = useCallback(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, []);

  const handleToggleZoom = useCallback(() => {
    setScale((prev) => {
      if (prev > 1) {
        setPosition({ x: 0, y: 0 });
        return 1;
      }
      return 2.5;
    });
  }, []);

  // Double tap handler for touch devices
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTouchTimeRef.current < 300) {
        handleToggleZoom();
        lastTouchTimeRef.current = 0;
        return;
      }
      lastTouchTimeRef.current = now;

      if (scale > 1) {
        setIsPanning(true);
        startPanRef.current = {
          x: e.touches[0].clientX - position.x,
          y: e.touches[0].clientY - position.y
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (isPanning && scale > 1 && e.touches.length === 1) {
      setPosition({
        x: e.touches[0].clientX - startPanRef.current.x,
        y: e.touches[0].clientY - startPanRef.current.y
      });
    }
  };

  const handleTouchEnd = () => {
    setIsPanning(false);
  };

  // Mouse pan handling
  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale > 1 && e.button === 0) {
      setIsPanning(true);
      startPanRef.current = {
        x: e.clientX - position.x,
        y: e.clientY - position.y
      };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning && scale > 1) {
      setPosition({
        x: e.clientX - startPanRef.current.x,
        y: e.clientY - startPanRef.current.y
      });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  return (
    <ModalShell
      isOpen={isVisible}
      onClose={onClose}
      size="full"
      placement="center"
      zIndexClass="z-[60]"
      unstyled
      ariaLabel="Photo viewer"
      backdropClassName="bg-black/95 backdrop-blur-md"
      panelClassName="h-full flex flex-col select-none"
    >
      <div className="flex flex-col h-full w-full" onMouseUp={handleMouseUp}>
        {/* Lightbox Header Bar */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-4 pt-safe pb-2 bg-gradient-to-b from-black/85 to-transparent z-20 shrink-0">
          <div className="flex flex-col min-w-0">
            {title && (
              <span className="font-mono font-bold text-sm text-white truncate">{title}</span>
            )}
            {subtitle && <span className="text-xs text-slate-400 truncate">{subtitle}</span>}
          </div>

          {/* Zoom Controls & Close */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center bg-surface/90 border border-white/[0.12] rounded-full p-0.5 shadow">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={scale <= 1}
                aria-label="Zoom out"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-300 hover:text-white disabled:opacity-30 transition-colors active-press"
                title="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums font-bold text-slate-200 px-1.5 select-none">
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={scale >= 3.5}
                aria-label="Zoom in"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-300 hover:text-white disabled:opacity-30 transition-colors active-press"
                title="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            {scale > 1 && (
              <button
                type="button"
                onClick={handleResetZoom}
                aria-label="Reset zoom"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center bg-surface/85 border border-white/[0.12] text-slate-300 hover:text-white transition-colors active-press"
                title="Reset zoom"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo"
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center bg-surface/90 border border-white/[0.12] text-slate-300 hover:text-white hover:bg-surface-high transition-colors active-press"
              title="Close photo"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Image Stage */}
        <div
          className={`flex-1 flex items-center justify-center overflow-hidden p-2 relative ${
            scale > 1 ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget && scale === 1) {
              onClose();
            }
          }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {imageUrl && (
            <img
              src={imageUrl}
              alt={title || 'Climb photo'}
              loading="lazy"
              decoding="async"
              onDoubleClick={handleToggleZoom}
              style={{
                transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
                transition: isPanning ? 'none' : 'transform 200ms ease-out',
                maxHeight: '86dvh',
                maxWidth: '100%'
              }}
              className="object-contain rounded-lg shadow-2xl pointer-events-auto motion-reduce:transition-none"
              draggable={false}
            />
          )}
        </div>

        {/* Footer Hint */}
        <div className="pt-2 pb-safe text-center text-xs text-slate-400 pointer-events-none select-none shrink-0">
          {scale > 1
            ? 'Drag to pan • Double-tap to reset'
            : 'Double-tap or pinch to zoom • Tap outside to close'}
        </div>
      </div>
    </ModalShell>
  );
};

export const PhotoLightboxModal = React.memo(PhotoLightboxModalComponent);
