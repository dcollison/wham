import React, { useState, useEffect } from 'react';
import { Profile, CLIMBER_ACCENT_PALETTE, CLIMBER_ICONS } from '../../types';
import { ClimberAvatar, CLIMBER_ICON_COMPONENTS } from '../ClimberAvatar';
import { Palette, Smile, Check, Loader2 } from 'lucide-react';

interface ClimberProfileEditorProps {
  currentUser: Profile | null;
  selectedClimber: Profile;
  onSwitchClimber: (profileId: string) => void;
  onUpdateDisplayName: (name: string) => Promise<void>;
  onUpdateAccentColor: (accentColor: string) => Promise<void>;
  onUpdateAvatarIcon: (avatarIcon: string) => Promise<void>;
  onUpdateClimber?: (
    profileId: string,
    updates: { display_name?: string; accent_color?: string; avatar_icon?: string }
  ) => Promise<void>;
  onShowSuccess: (msg: string) => void;
  onShowError: (msg: string) => void;
}

export const ClimberProfileEditor: React.FC<ClimberProfileEditorProps> = ({
  currentUser,
  selectedClimber,
  onSwitchClimber,
  onUpdateDisplayName,
  onUpdateAccentColor,
  onUpdateAvatarIcon,
  onUpdateClimber,
  onShowSuccess,
  onShowError
}) => {
  const activeColor = selectedClimber?.accent_color || currentUser?.accent_color || '#F59E0B';
  const activeIcon =
    selectedClimber?.avatar_icon ||
    (selectedClimber?.avatar_url?.startsWith('icon:')
      ? selectedClimber.avatar_url.replace('icon:', '')
      : 'zap');

  const [displayName, setDisplayName] = useState<string>(selectedClimber?.display_name || '');
  const [isSavingName, setIsSavingName] = useState<boolean>(false);
  const [updatingColorHex, setUpdatingColorHex] = useState<string | null>(null);
  const [updatingIconId, setUpdatingIconId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedClimber?.display_name) {
      setDisplayName(selectedClimber.display_name);
    }
  }, [selectedClimber]);

  const selectedPreset = CLIMBER_ACCENT_PALETTE.find(
    (c) => c.hex.toLowerCase() === activeColor.toLowerCase()
  );

  const handleUpdateName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || !selectedClimber || isSavingName) return;
    setIsSavingName(true);
    try {
      if (onUpdateClimber) {
        await onUpdateClimber(selectedClimber.id, { display_name: displayName.trim() });
      } else if (selectedClimber.id === currentUser?.id) {
        await onUpdateDisplayName(displayName.trim());
      }
      onShowSuccess(`Name updated for ${displayName.trim()}`);
    } catch {
      onShowError('Failed to update display name');
    } finally {
      setIsSavingName(false);
    }
  };

  const handleSelectColor = async (colorHex: string) => {
    if (!selectedClimber || updatingColorHex) return;
    setUpdatingColorHex(colorHex);
    try {
      if (onUpdateClimber) {
        await onUpdateClimber(selectedClimber.id, { accent_color: colorHex });
      } else if (selectedClimber.id === currentUser?.id) {
        await onUpdateAccentColor(colorHex);
      }
      onShowSuccess('Accent colour updated');
    } catch {
      onShowError('Failed to update accent color');
    } finally {
      setUpdatingColorHex(null);
    }
  };

  const handleSelectIcon = async (iconId: string) => {
    if (!selectedClimber || updatingIconId) return;
    setUpdatingIconId(iconId);
    try {
      if (onUpdateClimber) {
        await onUpdateClimber(selectedClimber.id, { avatar_icon: iconId });
      } else if (selectedClimber.id === currentUser?.id) {
        await onUpdateAvatarIcon(iconId);
      }
      onShowSuccess('Icon updated');
    } catch {
      onShowError('Failed to update avatar icon');
    } finally {
      setUpdatingIconId(null);
    }
  };

  if (!selectedClimber) return null;

  return (
    <div className="flex flex-col gap-3.5 pt-4 border-t border-white/[0.06]">
      <div className="flex items-center gap-2">
        <Palette className="w-4 h-4 shrink-0" style={{ color: activeColor }} />
        <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider truncate">
          {selectedClimber.display_name} Profile
        </h3>
      </div>

      {/* Live Preview Card */}
      <div className="p-3.5 rounded-xl bg-carbon border border-white/[0.07] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0">
            <ClimberAvatar
              profile={selectedClimber}
              accentColor={activeColor}
              avatarIcon={activeIcon}
              size="lg"
              showBorderRing
            />
            <span
              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-carbon"
              style={{ backgroundColor: activeColor }}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-white truncate">
                {selectedClimber.display_name}
              </span>
              {selectedClimber.id !== currentUser?.id && (
                <button
                  type="button"
                  onClick={() => onSwitchClimber(selectedClimber.id)}
                  className="min-h-[36px] text-[11px] font-semibold px-3 py-1 rounded-lg bg-surface-high hover:bg-surface-higher text-slate-200 border border-white/[0.08] transition-colors active-press"
                >
                  Switch Active
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-400 font-medium mt-0.5 truncate">
              {selectedPreset ? selectedPreset.name : 'Custom Colour'} ·{' '}
              {CLIMBER_ICONS.find((i) => i.id === activeIcon)?.name || 'Icon'}
            </p>
          </div>
        </div>
      </div>

      {/* Accent Colour Palette */}
      <div className="flex flex-col gap-1.5 pt-1">
        <label className="ds-label">Accent Colour</label>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {CLIMBER_ACCENT_PALETTE.map((palette) => {
            const isSelected = activeColor.toLowerCase() === palette.hex.toLowerCase();
            const isSavingThisColor = updatingColorHex === palette.hex;
            return (
              <button
                key={palette.hex}
                type="button"
                disabled={Boolean(updatingColorHex)}
                onClick={() => handleSelectColor(palette.hex)}
                aria-pressed={isSelected}
                className={`min-h-[44px] flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors active-press disabled:opacity-60 ${
                  isSelected
                    ? 'bg-surface-high text-white'
                    : 'bg-carbon border-white/[0.07] text-slate-300 hover:border-white/[0.16]'
                }`}
                style={isSelected ? { borderColor: palette.hex } : undefined}
              >
                <span
                  className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center"
                  style={{ backgroundColor: palette.hex }}
                >
                  {isSavingThisColor ? (
                    <Loader2 className="w-2.5 h-2.5 text-black animate-spin" />
                  ) : isSelected ? (
                    <Check className="w-2.5 h-2.5 text-black stroke-[2.5]" />
                  ) : null}
                </span>
                <span className="truncate text-[11px]">{palette.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Climber Icon Customization */}
      <div className="flex flex-col gap-1.5 pt-2">
        <div className="flex items-center gap-1.5">
          <Smile className="w-3.5 h-3.5" style={{ color: activeColor }} />
          <label className="ds-label">Climber Icon</label>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
          {CLIMBER_ICONS.map((iconOpt) => {
            const IconComp = CLIMBER_ICON_COMPONENTS[iconOpt.id];
            const isSelected = activeIcon === iconOpt.id;
            const isSavingThisIcon = updatingIconId === iconOpt.id;
            if (!IconComp) return null;
            return (
              <button
                key={iconOpt.id}
                type="button"
                disabled={Boolean(updatingIconId)}
                onClick={() => handleSelectIcon(iconOpt.id)}
                aria-pressed={isSelected}
                className={`min-h-[44px] flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors active-press disabled:opacity-60 ${
                  isSelected
                    ? 'bg-surface-high text-white'
                    : 'bg-carbon border-white/[0.07] text-slate-300 hover:border-white/[0.16]'
                }`}
                style={isSelected ? { borderColor: activeColor } : undefined}
              >
                <span
                  className="w-5 h-5 rounded-md shrink-0 flex items-center justify-center text-black"
                  style={{ backgroundColor: activeColor }}
                >
                  {isSavingThisIcon ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <IconComp className="w-3 h-3 stroke-[2.5]" />
                  )}
                </span>
                <span className="truncate text-[11px]">{iconOpt.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Display Name Edit */}
      <form onSubmit={handleUpdateName} className="flex flex-col gap-2 pt-3 border-t border-white/[0.06]">
        <label htmlFor="crew-display-name" className="ds-label">
          Display Name
        </label>
        <div className="flex items-center gap-2">
          <input
            id="crew-display-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Display name..."
            className="ds-input min-h-[44px] flex-1 rounded-xl text-xs"
          />
          <button
            type="submit"
            disabled={isSavingName || !displayName.trim()}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs bg-surface-high hover:bg-surface-higher text-white active-press transition-colors disabled:opacity-50 shrink-0"
          >
            {isSavingName && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isSavingName ? 'Saving…' : 'Save Name'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
