import type { Profile } from '../../types';

export interface ClimberCustomization {
  accent_color?: string | null;
  avatar_icon?: string | null;
  display_name?: string | null;
  updated_at?: string;
}

export interface UpdateClimberInput {
  display_name?: string;
  accent_color?: string;
  avatar_icon?: string;
}

export interface AuthStateContextValue {
  currentUser: Profile | null;
  climbers: Profile[];
  climbersById: Map<string, Profile>;
  isAuthenticated: boolean;
  isDemoMode: boolean;
  loading: boolean;
}

export interface AuthActionsContextValue {
  signInWithOtp: (email: string) => Promise<{ error: Error | null }>;
  signInWithOAuth: (provider: 'google') => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  switchClimber: (profileId: string) => void;
  updateDisplayName: (displayName: string) => Promise<void>;
  updateAccentColor: (accentColor: string) => Promise<void>;
  updateAvatarIcon: (avatarIcon: string) => Promise<void>;
  updateClimber: (profileId: string, updates: UpdateClimberInput) => Promise<void>;
  addClimber: (
    displayName: string,
    avatarUrl?: string,
    accentColor?: string,
    avatarIcon?: string
  ) => Promise<Profile>;
  removeClimber: (profileId: string) => Promise<void>;
  restoreProfilesFromBackup: (
    profiles: Profile[],
    customizations?: Record<string, ClimberCustomization>
  ) => void;
}

export type AuthContextType = AuthStateContextValue & AuthActionsContextValue;
