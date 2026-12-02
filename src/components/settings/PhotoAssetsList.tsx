import React, { useState } from 'react';
import { Boulder, GymArea } from '../../types';
import { HoldSwatch } from '../boulders/HoldSwatch';
import { Eye, Trash2, Image as ImageIcon, Loader2, ChevronDown } from 'lucide-react';

const INITIAL_CLIMB_PHOTOS = 10;
const CLIMB_PHOTOS_STEP = 15;

interface PhotoAssetsListProps {
  wallPhotos: GymArea[];
  climbsWithPhotos: Boulder[];
  areasById: Map<string, GymArea>;
  removingAreaId: string | null;
  onPreviewPhoto: (photo: { title: string; url: string }) => void;
  onRequestRemoveWallPhoto: (area: GymArea) => void;
}

export const PhotoAssetsList: React.FC<PhotoAssetsListProps> = React.memo(
  ({
    wallPhotos,
    climbsWithPhotos,
    areasById,
    removingAreaId,
    onPreviewPhoto,
    onRequestRemoveWallPhoto
  }) => {
    const [visibleClimbPhotos, setVisibleClimbPhotos] = useState<number>(INITIAL_CLIMB_PHOTOS);

    if (wallPhotos.length === 0 && climbsWithPhotos.length === 0) {
      return null;
    }

    const displayedClimbs = climbsWithPhotos.slice(0, visibleClimbPhotos);
    const remainingClimbs = Math.max(0, climbsWithPhotos.length - displayedClimbs.length);

    return (
      <div className="p-3.5 rounded-xl bg-carbon border border-white/[0.07] flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 min-w-0">
            <ImageIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <h4 className="text-xs font-bold text-slate-200 font-mono tabular-nums truncate">
              Active Photo Assets ({wallPhotos.length + climbsWithPhotos.length})
            </h4>
          </div>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
            {wallPhotos.length} wall · {climbsWithPhotos.length} climb
          </span>
        </div>

        <div className="flex flex-col gap-2 pt-1 max-h-72 overflow-y-auto pr-1">
          {/* Wall Panorama Photos */}
          {wallPhotos.map((area) => {
            const isRemovingArea = removingAreaId === area.id;
            const photoTitle = `${area.name} (Wall Panorama)`;
            return (
              <div
                key={`area-${area.id}`}
                className="flex items-center justify-between gap-2 p-2 rounded-xl bg-surface border border-white/[0.07] text-xs"
              >
                <button
                  type="button"
                  onClick={() => onPreviewPhoto({ title: photoTitle, url: area.image_url! })}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left group min-h-[44px]"
                >
                  <div className="w-11 h-11 rounded-lg overflow-hidden bg-surface-high border border-white/[0.1] shrink-0 relative">
                    <img
                      src={area.image_url!}
                      alt={area.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <Eye className="w-3.5 h-3.5 text-white" />
                    </div>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-bold text-slate-200 text-xs truncate">{area.name}</span>
                    <span className="text-[11px] text-sky-400">Wall Panorama</span>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPreviewPhoto({ title: photoTitle, url: area.image_url! })}
                    aria-label={`View ${photoTitle}`}
                    title="View photo"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface-elevated hover:bg-surface-high text-slate-300 hover:text-white transition-colors active-press"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(removingAreaId)}
                    onClick={() => onRequestRemoveWallPhoto(area)}
                    aria-label={`Remove wall photo for ${area.name}`}
                    title="Remove wall photo"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors disabled:opacity-50 active-press"
                  >
                    {isRemovingArea ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}

          {/* Climb Photos */}
          {displayedClimbs.map((boulder) => {
            const area = areasById.get(boulder.area_id);
            const photoTitle = `${boulder.hold_colour} ${boulder.grade} (${area?.name || 'Climb'})`;
            return (
              <div
                key={`boulder-${boulder.id}`}
                className="flex items-center justify-between gap-2 p-2 rounded-xl bg-surface border border-white/[0.07] text-xs"
              >
                <button
                  type="button"
                  onClick={() => onPreviewPhoto({ title: photoTitle, url: boulder.image_url! })}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left group min-h-[44px]"
                >
                  <div className="w-11 h-11 rounded-lg overflow-hidden bg-surface-high border border-white/[0.1] shrink-0 relative">
                    <img
                      src={boulder.image_url!}
                      alt={`${boulder.hold_colour} ${boulder.grade}`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <Eye className="w-3.5 h-3.5 text-white" />
                    </div>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <HoldSwatch color={boulder.hold_colour} size="xs" />
                      <span className="font-bold text-white text-xs font-mono tabular-nums">
                        {boulder.grade}
                      </span>
                      <span className="text-[11px] text-slate-400 truncate">
                        · {boulder.hold_colour}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 truncate">
                      {area?.name || 'Climb'}{' '}
                      {boulder.is_archived && (
                        <span className="text-amber-400 font-semibold">(Archived)</span>
                      )}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onPreviewPhoto({ title: photoTitle, url: boulder.image_url! })}
                  aria-label={`View ${photoTitle}`}
                  title="View photo"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface-elevated hover:bg-surface-high text-slate-300 hover:text-white transition-colors active-press shrink-0"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </div>
            );
          })}

          {remainingClimbs > 0 && (
            <button
              type="button"
              onClick={() => setVisibleClimbPhotos((prev) => prev + CLIMB_PHOTOS_STEP)}
              className="min-h-[44px] w-full py-2 px-3 rounded-xl bg-surface hover:bg-surface-elevated border border-white/[0.08] text-xs font-bold text-slate-300 hover:text-white flex items-center justify-center gap-1.5 transition-colors active-press"
            >
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-mono tabular-nums">
                Show {Math.min(CLIMB_PHOTOS_STEP, remainingClimbs)} more ({remainingClimbs} remaining)
              </span>
            </button>
          )}
        </div>
      </div>
    );
  }
);

PhotoAssetsList.displayName = 'PhotoAssetsList';
