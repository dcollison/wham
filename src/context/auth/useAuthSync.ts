import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { CLIMBER_ACCENT_PALETTE, type Profile } from '../../types';
import { updateWhamFavicon } from '../../components/WhamLogo';
import { STORAGE_KEYS, getStorageString } from '../../lib/storage';
import {
  enrichProfile,
  getClimberCustomizations,
  getSavedActiveProfileId,
  loadCachedProfiles,
  normalizeMutedAccent,
  saveCachedProfiles,
  saveClimberCustomization
} from './profileHelpers';

interface UseAuthSyncParams {
  currentUser: Profile | null;
  setClimbers: Dispatch<SetStateAction<Profile[]>>;
  setCurrentUser: Dispatch<SetStateAction<Profile | null>>;
  setIsDemoMode: Dispatch<SetStateAction<boolean>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
}

export function useAuthSync({
  currentUser,
  setClimbers,
  setCurrentUser,
  setIsDemoMode,
  setLoading
}: UseAuthSyncParams): void {
  // Dynamically update CSS custom properties and browser favicon to match active user
  useEffect(() => {
    const accent = normalizeMutedAccent(currentUser?.accent_color);
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--color-accent', accent);
      document.documentElement.style.setProperty('--wham-accent', accent);
    }
    updateWhamFavicon(accent);
  }, [currentUser?.accent_color]);

  // Passcode gate status detection
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    return getStorageString(STORAGE_KEYS.PASSCODE_UNLOCKED) === 'true';
  });

  useEffect(() => {
    const handlePasscodeChange = () => {
      setIsUnlocked(getStorageString(STORAGE_KEYS.PASSCODE_UNLOCKED) === 'true');
    };
    window.addEventListener('wham_passcode_status_changed', handlePasscodeChange);
    window.addEventListener('storage', handlePasscodeChange);
    return () => {
      window.removeEventListener('wham_passcode_status_changed', handlePasscodeChange);
      window.removeEventListener('storage', handlePasscodeChange);
    };
  }, []);

  // Initialize session, profiles fetch, auth state listener, and realtime sync
  useEffect(() => {
    let isMounted = true;
    let authSubscription: { unsubscribe: () => void } | null = null;
    let profilesRealtimeChannel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;

    async function initAuth() {
      const savedProfileId = getSavedActiveProfileId();
      const customizations = getClimberCustomizations();

      if (!isUnlocked) {
        const loadedClimbers = loadCachedProfiles(customizations);
        setClimbers(loadedClimbers);
        const active =
          loadedClimbers.find((p) => p.id === savedProfileId) || loadedClimbers[0] || null;
        setCurrentUser(active);
        setLoading(false);
        return;
      }

      if (isSupabaseConfigured && supabase) {
        const client = supabase;
        try {
          // Run auth session check and profiles query in parallel (eliminates sequential startup waterfall)
          const [sessionRes, profilesRes] = await Promise.all([
            client.auth.getSession(),
            client.from('profiles').select('*').order('display_name')
          ]);
          if (!isMounted) return;

          const session = sessionRes.data.session;
          const { data: remoteProfiles, error: profileErr } = profilesRes;

          if (!profileErr && remoteProfiles && remoteProfiles.length > 0) {
            remoteProfiles.forEach((rp) => {
              if (rp.id) {
                saveClimberCustomization(rp.id, {
                  display_name: rp.display_name,
                  accent_color: rp.accent_color,
                  avatar_icon: rp.avatar_icon
                });
              }
            });

            const freshCustomizations = getClimberCustomizations();
            const mappedProfiles: Profile[] = remoteProfiles.map((p, idx) =>
              enrichProfile(p, idx, freshCustomizations)
            );
            setClimbers(mappedProfiles);
            saveCachedProfiles(mappedProfiles);

            if (session?.user) {
              const profile = mappedProfiles.find((p) => p.id === session.user.id);
              if (profile) {
                setCurrentUser(profile);
              } else {
                const fallbackProfile: Profile = {
                  id: session.user.id,
                  display_name:
                    session.user.user_metadata?.display_name ||
                    session.user.user_metadata?.full_name ||
                    session.user.email?.split('@')[0] ||
                    'Climber',
                  avatar_url: session.user.user_metadata?.avatar_url || null,
                  avatar_icon: 'zap',
                  accent_color: normalizeMutedAccent(CLIMBER_ACCENT_PALETTE[0].hex)
                };
                setCurrentUser(fallbackProfile);
              }
              setIsDemoMode(false);
            } else {
              const active =
                mappedProfiles.find((p) => p.id === savedProfileId) || mappedProfiles[0] || null;
              setCurrentUser(active);
            }
          }

          // Listen for auth state changes (email / OAuth login)
          const { data: authListener } = client.auth.onAuthStateChange(
            async (_event, nextSession) => {
              if (!isMounted) return;
              if (nextSession?.user) {
                const { data: profile } = await client
                  .from('profiles')
                  .select('*')
                  .eq('id', nextSession.user.id)
                  .single();
                if (!isMounted) return;

                if (profile) {
                  setCurrentUser(enrichProfile(profile, 0, getClimberCustomizations()));
                } else {
                  setCurrentUser({
                    id: nextSession.user.id,
                    display_name: nextSession.user.email?.split('@')[0] || 'Climber',
                    avatar_url: null,
                    avatar_icon: 'zap',
                    accent_color: CLIMBER_ACCENT_PALETTE[0].hex
                  });
                }
                setIsDemoMode(false);
              }
              // In shared crew mode (session is null), do NOT overwrite currentUser
            }
          );
          authSubscription = authListener.subscription;

          // Realtime subscription for cross-device profile changes
          profilesRealtimeChannel = client
            .channel('wham-profiles-sync')
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'profiles' },
              (payload) => {
                if (!isMounted) return;
                if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
                  const incoming = payload.new as Profile;
                  if (!incoming?.id) return;

                  saveClimberCustomization(incoming.id, {
                    display_name: incoming.display_name,
                    accent_color: incoming.accent_color,
                    avatar_icon: incoming.avatar_icon
                  });

                  const enriched = enrichProfile(incoming, 0, getClimberCustomizations());

                  setClimbers((prev) => {
                    const exists = prev.some((c) => c.id === incoming.id);
                    const nextList = exists
                      ? prev.map((c) => (c.id === incoming.id ? { ...c, ...enriched } : c))
                      : [...prev, enriched];
                    saveCachedProfiles(nextList);
                    return nextList;
                  });

                  setCurrentUser((prevUser) => {
                    if (!prevUser || prevUser.id !== incoming.id) return prevUser;
                    return { ...prevUser, ...enriched };
                  });
                } else if (payload.eventType === 'DELETE') {
                  const deletedId = (payload.old as { id?: string })?.id;
                  if (!deletedId) return;
                  setClimbers((prev) => {
                    const nextList = prev.filter((c) => c.id !== deletedId);
                    saveCachedProfiles(nextList);
                    return nextList;
                  });
                }
              }
            )
            .subscribe();

          setLoading(false);
          return;
        } catch (err) {
          console.warn(
            'Supabase auth initialization failed, defaulting to offline demo mode:',
            err
          );
          if (isMounted) setIsDemoMode(true);
        }
      }

      if (!isMounted) return;
      // Offline / Demo fallback
      const loadedClimbers = loadCachedProfiles(customizations);
      setClimbers(loadedClimbers);
      const active =
        loadedClimbers.find((p) => p.id === savedProfileId) || loadedClimbers[0] || null;
      setCurrentUser(active);
      setIsDemoMode(true);
      setLoading(false);
    }

    initAuth();

    return () => {
      isMounted = false;
      authSubscription?.unsubscribe();
      if (profilesRealtimeChannel && supabase) {
        supabase.removeChannel(profilesRealtimeChannel);
      }
    };
  }, [isUnlocked, setClimbers, setCurrentUser, setIsDemoMode, setLoading]);
}
