import type { Profile } from '../types';

/**
 * Lightweight static fallback crew profiles (Alex, Dale, Taiye, Euan).
 * Kept separate from `src/lib/seedData.ts` so `AuthContext` does not pull
 * the ~4,000-line seed dataset into the main application entry bundle.
 */
export const DEFAULT_PROFILES: Profile[] = [
  {
    id: 'a0000000-0000-0000-0000-000000000001',
    display_name: 'Alex',
    avatar_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Alex&backgroundColor=ffb703',
    avatar_icon: 'zap',
    accent_color: '#E2A336'
  },
  {
    id: 'a0000000-0000-0000-0000-000000000002',
    display_name: 'Dale',
    avatar_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Dale&backgroundColor=fb8500',
    avatar_icon: 'flame',
    accent_color: '#E07638'
  },
  {
    id: 'a0000000-0000-0000-0000-000000000003',
    display_name: 'Taiye',
    avatar_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Taiye&backgroundColor=219ebc',
    avatar_icon: 'mountain',
    accent_color: '#2BB3C7'
  },
  {
    id: 'a0000000-0000-0000-0000-000000000004',
    display_name: 'Euan',
    avatar_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Euan&backgroundColor=023047',
    avatar_icon: 'crown',
    accent_color: '#8B6BD6'
  }
];

export const DEFAULT_PROFILES_BY_ID: ReadonlyMap<string, Profile> = new Map(
  DEFAULT_PROFILES.map((profile) => [profile.id, profile])
);
