import { CLIMBER_ACCENT_PALETTE, type Profile } from '../../types';
import { DEFAULT_PROFILES, DEFAULT_PROFILES_BY_ID } from '../../lib/defaultProfiles';
import {
  STORAGE_KEYS,
  getStorageJson,
  setStorageJson,
  getStorageString,
  setStorageString
} from '../../lib/storage';
import type { ClimberCustomization } from './types';

export const PROFILES_STORAGE_KEY = 'wham_profiles';

const COLOR_MIGRATION_MAP: Record<string, string> = {
  '#f59e0b': '#E2A336', // Amber
  '#f97316': '#E07638', // Orange
  '#06b6d4': '#2BB3C7', // Cyan
  '#8b5cf6': '#8B6BD6', // Purple
  '#f43f5e': '#D85470', // Rose
  '#10b981': '#32A378', // Emerald
  '#3b82f6': '#4682D7', // Blue
  '#84cc16': '#7CA832', // Lime
  '#ec4899': '#D45C8E', // Pink
  '#6366f1': '#686BD6', // Indigo
  '#14b8a6': '#2AA698', // Teal
  '#ef4444': '#D85454' // Red
};

export function normalizeMutedAccent(color?: string | null): string {
  if (!color) return CLIMBER_ACCENT_PALETTE[0].hex;
  const lower = color.toLowerCase();
  return COLOR_MIGRATION_MAP[lower] || color;
}

export function getClimberCustomizations(): Record<string, ClimberCustomization> {
  const raw = getStorageJson<unknown>(STORAGE_KEYS.CLIMBER_CUSTOMIZATIONS, {});
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    return raw as Record<string, ClimberCustomization>;
  }
  return {};
}

export function saveClimberCustomization(
  climberId: string,
  custom: Partial<ClimberCustomization>
): void {
  const all = getClimberCustomizations();
  all[climberId] = {
    ...all[climberId],
    ...custom,
    updated_at: new Date().toISOString()
  };
  setStorageJson(STORAGE_KEYS.CLIMBER_CUSTOMIZATIONS, all);
}

export function mergeClimberCustomizations(
  incoming: Record<string, ClimberCustomization>
): void {
  const existing = getClimberCustomizations();
  setStorageJson(STORAGE_KEYS.CLIMBER_CUSTOMIZATIONS, { ...existing, ...incoming });
}

export function enrichProfile(
  p: Profile,
  idx: number,
  customizations: Record<string, ClimberCustomization>
): Profile {
  const custom = customizations[p.id];
  const initialMatch = DEFAULT_PROFILES_BY_ID.get(p.id);

  // 1. Accent Color: remote profile > local customizations cache > default profile > palette fallback
  const rawColor =
    p.accent_color ||
    custom?.accent_color ||
    initialMatch?.accent_color ||
    CLIMBER_ACCENT_PALETTE[idx % CLIMBER_ACCENT_PALETTE.length].hex;
  const accent_color = normalizeMutedAccent(rawColor);

  // 2. Avatar Icon: remote profile icon > avatar_url icon prefix > local customizations > default icon > 'zap'
  let rawIcon: string | undefined;
  if (p.avatar_icon) {
    rawIcon = p.avatar_icon;
  } else if (p.avatar_url?.startsWith('icon:')) {
    rawIcon = p.avatar_url.replace('icon:', '');
  } else if (custom?.avatar_icon) {
    rawIcon = custom.avatar_icon;
  } else if (initialMatch?.avatar_icon) {
    rawIcon = initialMatch.avatar_icon;
  }
  const avatar_icon = (rawIcon || 'zap').toLowerCase().trim();
  const avatar_url = p.avatar_url?.startsWith('http') ? p.avatar_url : `icon:${avatar_icon}`;

  // 3. Display name: remote profile > custom > default
  const display_name =
    p.display_name || custom?.display_name || initialMatch?.display_name || 'Climber';

  return {
    ...p,
    display_name,
    accent_color,
    avatar_icon,
    avatar_url
  };
}

export function loadCachedProfiles(
  customizations: Record<string, ClimberCustomization> = getClimberCustomizations()
): Profile[] {
  const stored = getStorageJson<Profile[] | null>(PROFILES_STORAGE_KEY, null);
  const base = Array.isArray(stored) && stored.length > 0 ? stored : DEFAULT_PROFILES;
  return base.map((c, idx) => enrichProfile(c, idx, customizations));
}

export function saveCachedProfiles(profiles: Profile[]): void {
  setStorageJson(PROFILES_STORAGE_KEY, profiles);
}

export function getSavedActiveProfileId(): string {
  return getStorageString(STORAGE_KEYS.ACTIVE_PROFILE, '');
}

export function saveActiveProfileId(profileId: string): void {
  setStorageString(STORAGE_KEYS.ACTIVE_PROFILE, profileId);
}

export function resolveInitialActiveUser(profiles: Profile[]): Profile | null {
  const savedProfileId = getSavedActiveProfileId();
  if (savedProfileId) {
    const found = profiles.find((p) => p.id === savedProfileId);
    if (found) return found;
  }
  return profiles[0] || null;
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
