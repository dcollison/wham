import React, { useState, useEffect } from 'react';
import { Profile, CLIMBER_ACCENT_PALETTE, CLIMBER_ICONS } from '../../types';
import { CLIMBER_ICON_COMPONENTS } from '../ClimberAvatar';
import { UserPlus, Check, Loader2 } from 'lucide-react';

interface AddClimberFormProps {
  climbers: Profile[];
  activeColor: string;
  onAddClimber: (name: string, avatarUrl?: string, accentColor?: string, avatarIcon?: string) => Promise<Profile>;
  onCreated: (created: Profile) => void;
  onCancel: () => void;
  onShowError: (msg: string) => void;
}

export const AddClimberForm: React.FC<AddClimberFormProps> = ({
  climbers,
  activeColor,
  onAddClimber,
  onCreated,
  onCancel,
  onShowError
}) => {
  const [name, setName] = useState<string>('');
  const [color, setColor] = useState<string>('#32A378');
  const [icon, setIcon] = useState<string>('zap');
  const [isCreating, setIsCreating] = useState<boolean>(false);

  useEffect(() => {
    const existingColors = new Set(climbers.map((c) => c.accent_color?.toLowerCase()).filter(Boolean));
    const nextColor =
      CLIMBER_ACCENT_PALETTE.find((c) => !existingColors.has(c.hex.toLowerCase()))?.hex || '#32A378';
    setColor(nextColor);
  }, [climbers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isCreating) return;
    setIsCreating(true);
    try {
      const created = await onAddClimber(name.trim(), `icon:${icon}`, color, icon);
      setName('');
      onCreated(created);
    } catch {
      onShowError('Failed to add climber');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        backgroundColor: `${activeColor}08`,
        borderColor: `${activeColor}30`
      }}
      className="p-4 rounded-xl border flex flex-col gap-3.5 animate-in fade-in duration-150"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
          <UserPlus className="w-4 h-4 shrink-0" style={{ color: activeColor }} />
          <span>Add Crew Member</span>
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-3 text-xs font-semibold text-slate-400 hover:text-white rounded-lg hover:bg-surface-elevated transition-colors"
        >
          Cancel
        </button>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Climber name..."
          aria-label="New climber name"
          autoFocus
          className="ds-input min-h-[44px] flex-1 rounded-xl text-xs"
        />
        <button
          type="submit"
          disabled={isCreating || !name.trim()}
          style={{ backgroundColor: activeColor, color: '#000000' }}
          className="min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 active-press transition-colors shrink-0 disabled:opacity-50"
        >
          {isCreating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
          )}
          <span>{isCreating ? 'Adding…' : 'Add'}</span>
        </button>
      </div>

      {/* Accent Color picker */}
      <div className="flex flex-col gap-1.5">
        <label className="ds-label">Accent Colour</label>
        <div className="flex items-center gap-1.5 flex-wrap">
          {CLIMBER_ACCENT_PALETTE.map((pal) => {
            const isSelected = color.toLowerCase() === pal.hex.toLowerCase();
            return (
              <button
                key={pal.hex}
                type="button"
                onClick={() => setColor(pal.hex)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-white/[0.04] transition-colors active-press"
                title={pal.name}
                aria-label={`Select ${pal.name}`}
                aria-pressed={isSelected}
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform ${
                    isSelected
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-surface scale-105'
                      : 'ring-1 ring-white/20'
                  }`}
                  style={{ backgroundColor: pal.hex }}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 text-black stroke-[2.5]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Climber Icon picker */}
      <div className="flex flex-col gap-1.5">
        <label className="ds-label">Climber Icon</label>
        <div className="flex items-center gap-1.5 flex-wrap">
          {CLIMBER_ICONS.map((iconOpt) => {
            const IconComp = CLIMBER_ICON_COMPONENTS[iconOpt.id];
            if (!IconComp) return null;
            const isSelected = icon === iconOpt.id;
            return (
              <button
                key={iconOpt.id}
                type="button"
                onClick={() => setIcon(iconOpt.id)}
                className={`min-w-[44px] min-h-[44px] rounded-xl transition-colors active-press flex items-center justify-center ${
                  isSelected
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-surface text-black'
                    : 'bg-surface-elevated border border-white/[0.1] text-slate-300 hover:text-white'
                }`}
                style={isSelected ? { backgroundColor: color } : undefined}
                title={iconOpt.name}
                aria-label={iconOpt.name}
                aria-pressed={isSelected}
              >
                <IconComp className="w-4 h-4 stroke-[2.5]" />
              </button>
            );
          })}
        </div>
      </div>
    </form>
  );
};
