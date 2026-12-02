import React from 'react';
import { ZoomIn } from 'lucide-react';
import { Boulder } from '../../../types';

export interface BoulderPhotoSectionProps {
  boulder: Boulder;
  onOpenLightbox: () => void;
}

export const BoulderPhotoSection: React.FC<BoulderPhotoSectionProps> = React.memo(({
  boulder,
  onOpenLightbox
}) => {
  if (!boulder.image_url) return null;

  return (
    <div className="relative rounded-xl overflow-hidden bg-carbon border border-white/[0.08] max-h-72 group">
      <img
        src={boulder.image_url}
        alt={`${boulder.hold_colour} ${boulder.grade}`}
        loading="lazy"
        decoding="async"
        className="w-full max-h-72 object-contain cursor-pointer transition-transform group-hover:scale-[1.01]"
        onClick={onOpenLightbox}
      />
      <button
        type="button"
        onClick={onOpenLightbox}
        className="min-h-[40px] absolute bottom-2.5 right-2.5 px-3.5 py-2 rounded-full bg-black/75 text-white backdrop-blur-md text-xs font-bold flex items-center gap-1.5 hover:bg-black transition-all active-press border border-white/10"
      >
        <ZoomIn className="w-3.5 h-3.5" />
        <span>Fullscreen</span>
      </button>
    </div>
  );
});

BoulderPhotoSection.displayName = 'BoulderPhotoSection';
