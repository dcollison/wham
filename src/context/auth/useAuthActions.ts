import { useCallback, useMemo, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { CLIMBER_ACCENT_PALETTE, type Profile } from '../../types';
import {
  enrichProfile,
  generateUuid,
  getClimberCustomizations,
  getSavedActiveProfileId,
  mergeClimberCustomizations,
  saveActiveProfileId,
  saveCachedProfiles,
  saveClimberCustomization
} from './profileHelpers';
import type {
  AuthActionsContextValue,
  ClimberCustomization,
  UpdateClimberInput
} from './types';

interface AuthStateRefValue {
  climbers: Profile[];
  climbersById: Map<string, Profile>;
  currentUser: Profile | null;
}

interface UseAuthActionsParams {
  stateRef: MutableRefObject<AuthStateRefValue>;
  setClimbers: Dispatch<SetStateAction<Profile[]>>;
  setCurrentUser: Dispatch<SetStateAction<Profile | null>>;
}

export function useAuthActions({
  stateRef,
  setClimbers,
  setCurrentUser
}: UseAuthActionsParams): AuthActionsContextValue {
  const switchClimber = useCallback(
    (profileId: string) => {
      const climber = stateRef.current.climbersById.get(profileId);
      if (climber) {
        setCurrentUser(climber);
        saveActiveProfileId(profileId);
      }
    },
    [setCurrentUser, stateRef]
  );

  const updateClimber = useCallback(
    async (profileId: string, updates: UpdateClimberInput): Promise<void> => {
      const customToSave: Partial<ClimberCustomization> = {};
      if (updates.display_name !== undefined) {
        customToSave.display_name = updates.display_name.trim();
      }
      if (updates.accent_color !== undefined) {
        customToSave.accent_color = updates.accent_color.trim();
      }
      if (updates.avatar_icon !== undefined) {
        customToSave.avatar_icon = updates.avatar_icon.trim().toLowerCase();
      }

      saveClimberCustomization(profileId, customToSave);

      const applyUpdate = (profile: Profile): Profile => {
        const newColor =
          updates.accent_color !== undefined ? updates.accent_color.trim() : profile.accent_color;
        const newIcon =
          updates.avatar_icon !== undefined
            ? updates.avatar_icon.trim().toLowerCase()
            : profile.avatar_icon;
        const newName =
          updates.display_name !== undefined ? updates.display_name.trim() : profile.display_name;
        return {
          ...profile,
          display_name: newName,
          accent_color: newColor,
          avatar_icon: newIcon,
          avatar_url: newIcon ? `icon:${newIcon}` : profile.avatar_url
        };
      };

      setClimbers((prevClimbers) => {
        const updated = prevClimbers.map((c) => (c.id === profileId ? applyUpdate(c) : c));
        saveCachedProfiles(updated);
        return updated;
      });

      setCurrentUser((prevUser) =>
        prevUser && prevUser.id === profileId ? applyUpdate(prevUser) : prevUser
      );

      if (isSupabaseConfigured && supabase) {
        try {
          const payload: Record<string, string> = {};
          if (updates.display_name) payload.display_name = updates.display_name.trim();
          if (updates.accent_color) payload.accent_color = updates.accent_color.trim();
          if (updates.avatar_icon) {
            payload.avatar_icon = updates.avatar_icon.trim().toLowerCase();
            payload.avatar_url = `icon:${payload.avatar_icon}`;
          }

          const { data, error } = await supabase
            .from('profiles')
            .update(payload)
            .eq('id', profileId)
            .select();

          if (error) {
            console.error('Notice: Supabase profiles update failed:', error.message);
            throw new Error(`Supabase sync failed: ${error.message}`);
          }
          if (!data || data.length === 0) {
            console.warn(
              'Notice: Supabase profiles update was not persisted remotely (saved locally in browser storage): 0 rows matched RLS.'
            );
            throw new Error(
              'Supabase RLS policy blocked updating profile. Run the SQL migration in Supabase SQL Editor.'
            );
          }
        } catch (err: unknown) {
          console.warn('Supabase profile sync error (saved locally):', err);
          throw err;
        }
      }
    },
    [setClimbers, setCurrentUser]
  );

  const updateDisplayName = useCallback(
    async (displayName: string) => {
      const activeUser = stateRef.current.currentUser;
      if (!activeUser) return;
      const trimmed = displayName.trim();
      if (!trimmed) return;
      await updateClimber(activeUser.id, { display_name: trimmed });
    },
    [stateRef, updateClimber]
  );

  const updateAccentColor = useCallback(
    async (accentColor: string) => {
      const activeUser = stateRef.current.currentUser;
      if (!activeUser) return;
      const trimmed = accentColor.trim();
      if (!trimmed) return;
      await updateClimber(activeUser.id, { accent_color: trimmed });
    },
    [stateRef, updateClimber]
  );

  const updateAvatarIcon = useCallback(
    async (avatarIcon: string) => {
      const activeUser = stateRef.current.currentUser;
      if (!activeUser) return;
      const trimmed = avatarIcon.trim().toLowerCase();
      if (!trimmed) return;
      await updateClimber(activeUser.id, { avatar_icon: trimmed });
    },
    [stateRef, updateClimber]
  );

  const addClimber = useCallback(
    async (
      displayName: string,
      avatarUrl?: string,
      accentColor?: string,
      avatarIcon?: string
    ): Promise<Profile> => {
      const trimmed = displayName.trim();
      if (!trimmed) {
        throw new Error('Name cannot be empty');
      }

      const currentClimbers = stateRef.current.climbers;
      const newId = generateUuid();
      const existingColors = new Set(
        currentClimbers.map((c) => c.accent_color?.toLowerCase()).filter(Boolean)
      );
      const defaultColor =
        CLIMBER_ACCENT_PALETTE.find((c) => !existingColors.has(c.hex.toLowerCase()))?.hex ||
        CLIMBER_ACCENT_PALETTE[currentClimbers.length % CLIMBER_ACCENT_PALETTE.length].hex;
      const finalAccentColor = accentColor || defaultColor;
      const finalIcon = avatarIcon || 'zap';
      const finalAvatarUrl = avatarUrl || `icon:${finalIcon}`;

      const newProfile: Profile = {
        id: newId,
        display_name: trimmed,
        avatar_url: finalAvatarUrl,
        avatar_icon: finalIcon,
        accent_color: finalAccentColor,
        created_at: new Date().toISOString()
      };

      saveClimberCustomization(newId, {
        display_name: trimmed,
        accent_color: finalAccentColor,
        avatar_icon: finalIcon
      });

      setClimbers((prev) => {
        const next = [...prev, newProfile];
        saveCachedProfiles(next);
        return next;
      });
      setCurrentUser(newProfile);
      saveActiveProfileId(newProfile.id);

      if (isSupabaseConfigured && supabase) {
        try {
          const { error: insertErr } = await supabase.from('profiles').insert([
            {
              id: newProfile.id,
              display_name: newProfile.display_name,
              avatar_url: newProfile.avatar_url,
              avatar_icon: newProfile.avatar_icon,
              accent_color: newProfile.accent_color
            }
          ]);
          if (insertErr) {
            console.warn(
              'Notice: Failed to insert new profile with avatar_icon, retrying fallback:',
              insertErr.message
            );
            const { error: retryErr } = await supabase.from('profiles').insert([
              {
                id: newProfile.id,
                display_name: newProfile.display_name,
                avatar_url: newProfile.avatar_url,
                accent_color: newProfile.accent_color
              }
            ]);
            if (retryErr) {
              console.warn('Notice: Fallback profile insert also failed:', retryErr.message);
            }
          }
        } catch (err) {
          console.warn('Failed to insert new profile to Supabase:', err);
        }
      }

      return newProfile;
    },
    [setClimbers, setCurrentUser, stateRef]
  );

  const removeClimber = useCallback(
    async (profileId: string): Promise<void> => {
      const prevClimbers = stateRef.current.climbers;
      const prevUser = stateRef.current.currentUser;

      if (prevClimbers.length <= 1) {
        if (typeof alert === 'function') {
          alert('Cannot remove the only climber in the group.');
        }
        return;
      }

      const updatedClimbers = prevClimbers.filter((c) => c.id !== profileId);
      setClimbers(updatedClimbers);
      saveCachedProfiles(updatedClimbers);

      if (prevUser?.id === profileId) {
        const nextUser = updatedClimbers[0];
        setCurrentUser(nextUser);
        if (nextUser) saveActiveProfileId(nextUser.id);
      }

      if (isSupabaseConfigured && supabase) {
        try {
          const { error } = await supabase.from('profiles').delete().eq('id', profileId);
          if (error) {
            console.warn('Failed to delete profile from Supabase, rolling back:', error.message);
            setClimbers(prevClimbers);
            saveCachedProfiles(prevClimbers);
            if (prevUser) {
              setCurrentUser(prevUser);
              saveActiveProfileId(prevUser.id);
            }
          }
        } catch (err) {
          console.warn('Failed to delete profile from Supabase, rolling back:', err);
          setClimbers(prevClimbers);
          saveCachedProfiles(prevClimbers);
          if (prevUser) {
            setCurrentUser(prevUser);
            saveActiveProfileId(prevUser.id);
          }
        }
      }
    },
    [setClimbers, setCurrentUser, stateRef]
  );

  const signInWithOtp = useCallback(
    async (email: string) => {
      if (!supabase || !isSupabaseConfigured) {
        const list = stateRef.current.climbers;
        const prefix = email.split('@')[0].toLowerCase();
        const matchedClimber =
          list.find((c) => c.display_name.toLowerCase() === prefix) || list[0] || null;
        setCurrentUser(matchedClimber);
        return { error: null };
      }

      try {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: window.location.origin }
        });
        return { error };
      } catch (err: unknown) {
        return { error: err instanceof Error ? err : new Error(String(err)) };
      }
    },
    [setCurrentUser, stateRef]
  );

  const signInWithOAuth = useCallback(async (provider: 'google') => {
    if (!supabase || !isSupabaseConfigured) {
      return { error: new Error('Supabase credentials not configured yet.') };
    }

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: window.location.origin }
      });
      return { error };
    } catch (err: unknown) {
      return { error: err instanceof Error ? err : new Error(String(err)) };
    }
  }, []);

  const signOut = useCallback(async () => {
    if (supabase && isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setCurrentUser(stateRef.current.climbers[0] || null);
  }, [setCurrentUser, stateRef]);

  const restoreProfilesFromBackup = useCallback(
    (
      restoredProfiles: Profile[],
      restoredCustomizations?: Record<string, ClimberCustomization>
    ) => {
      if (!Array.isArray(restoredProfiles) || restoredProfiles.length === 0) return;
      if (restoredCustomizations && typeof restoredCustomizations === 'object') {
        mergeClimberCustomizations(restoredCustomizations);
      }
      const customizations = getClimberCustomizations();
      const mapped = restoredProfiles.map((p, idx) => enrichProfile(p, idx, customizations));
      setClimbers(mapped);
      saveCachedProfiles(mapped);
      const activeId = getSavedActiveProfileId() || stateRef.current.currentUser?.id;
      const active = mapped.find((p) => p.id === activeId) || mapped[0] || null;
      setCurrentUser(active);
    },
    [setClimbers, setCurrentUser, stateRef]
  );

  return useMemo(
    () => ({
      signInWithOtp,
      signInWithOAuth,
      signOut,
      switchClimber,
      updateDisplayName,
      updateAccentColor,
      updateAvatarIcon,
      updateClimber,
      addClimber,
      removeClimber,
      restoreProfilesFromBackup
    }),
    [
      signInWithOtp,
      signInWithOAuth,
      signOut,
      switchClimber,
      updateDisplayName,
      updateAccentColor,
      updateAvatarIcon,
      updateClimber,
      addClimber,
      removeClimber,
      restoreProfilesFromBackup
    ]
  );
}
