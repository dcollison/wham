import { useState, useEffect, useCallback } from 'react';

export type AppTab = 'boulders' | 'beta' | 'comp' | 'stats' | 'wrapped' | 'settings';
export type SettingsSubTab = 'crew' | 'backups' | 'storage' | 'ideas';

export interface HashRouteState {
  tab: AppTab;
  settingsTab: SettingsSubTab;
}

/**
 * Pure parser mapping a URL hash (e.g. `#/comp`, `#/feed`, `#/ideas`) to the active app tab
 * and optional Settings sub-tab. Preserves all legacy aliases for 404-free GitHub Pages routing.
 */
export function parseHashRoute(rawHash: string): HashRouteState {
  const hash = (rawHash || '').toLowerCase();

  if (
    hash.includes('leaderboard') ||
    hash.includes('comp') ||
    hash.includes('standings') ||
    hash.includes('winter') ||
    hash.includes('series')
  ) {
    return { tab: 'comp', settingsTab: 'crew' };
  }

  if (hash.includes('wrapped') || hash.includes('recap') || hash.includes('rewind')) {
    return { tab: 'wrapped', settingsTab: 'crew' };
  }

  if (hash.includes('stats') || hash.includes('analytics')) {
    return { tab: 'stats', settingsTab: 'crew' };
  }

  if (
    hash.includes('beta') ||
    hash.includes('feed') ||
    hash.includes('sends') ||
    hash.includes('activity') ||
    hash.includes('discussion') ||
    hash.includes('comments')
  ) {
    return { tab: 'beta', settingsTab: 'crew' };
  }

  if (
    hash.includes('ideas') ||
    hash.includes('features') ||
    hash.includes('roadmap') ||
    hash.includes('requests')
  ) {
    return { tab: 'settings', settingsTab: 'ideas' };
  }

  if (hash.includes('backup') || hash.includes('restore')) {
    return { tab: 'settings', settingsTab: 'backups' };
  }

  if (hash.includes('storage') || hash.includes('photos')) {
    return { tab: 'settings', settingsTab: 'storage' };
  }

  if (hash.includes('settings')) {
    return { tab: 'settings', settingsTab: 'crew' };
  }

  return { tab: 'boulders', settingsTab: 'crew' };
}

/**
 * Canonical hash string for a given tab + optional Settings sub-tab.
 */
export function getHashForRoute(tab: AppTab, settingsTab: SettingsSubTab = 'crew'): string {
  switch (tab) {
    case 'boulders':
      return '#/boulders';
    case 'beta':
      return '#/feed';
    case 'comp':
      return '#/comp';
    case 'stats':
      return '#/stats';
    case 'wrapped':
      return '#/wrapped';
    case 'settings':
      if (settingsTab === 'ideas') return '#/ideas';
      if (settingsTab === 'backups') return '#/backup';
      if (settingsTab === 'storage') return '#/storage';
      return '#/settings';
  }
}

export interface UseHashRouteReturn {
  currentTab: AppTab;
  settingsInitialTab: SettingsSubTab;
  setCurrentTab: (tab: AppTab) => void;
  setSettingsInitialTab: (subTab: SettingsSubTab) => void;
  navigateToTab: (tab: AppTab) => void;
  navigateToSettings: (subTab?: SettingsSubTab) => void;
}

/**
 * Client-side hash router hook for static GitHub Pages hosting.
 * Reads the initial hash synchronously to avoid first-render tab flicker.
 */
export function useHashRoute(): UseHashRouteReturn {
  const [route, setRoute] = useState<HashRouteState>(() => {
    if (typeof window === 'undefined') {
      return { tab: 'boulders', settingsTab: 'crew' };
    }
    return parseHashRoute(window.location.hash);
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleHashChange = () => {
      const next = parseHashRoute(window.location.hash);
      setRoute((prev) =>
        prev.tab === next.tab && prev.settingsTab === next.settingsTab ? prev : next
      );
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const setCurrentTab = useCallback((tab: AppTab) => {
    setRoute((prev) => (prev.tab === tab ? prev : { ...prev, tab }));
  }, []);

  const setSettingsInitialTab = useCallback((settingsTab: SettingsSubTab) => {
    setRoute((prev) => (prev.settingsTab === settingsTab ? prev : { ...prev, settingsTab }));
  }, []);

  const navigateToTab = useCallback((tab: AppTab) => {
    const nextSettingsTab: SettingsSubTab = tab === 'settings' ? 'crew' : route.settingsTab;
    const targetHash = getHashForRoute(tab, nextSettingsTab);
    if (typeof window !== 'undefined' && window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute((prev) => ({
      tab,
      settingsTab: tab === 'settings' ? 'crew' : prev.settingsTab
    }));
  }, [route.settingsTab]);

  const navigateToSettings = useCallback((subTab: SettingsSubTab = 'crew') => {
    const targetHash = getHashForRoute('settings', subTab);
    if (typeof window !== 'undefined' && window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute({ tab: 'settings', settingsTab: subTab });
  }, []);

  return {
    currentTab: route.tab,
    settingsInitialTab: route.settingsTab,
    setCurrentTab,
    setSettingsInitialTab,
    navigateToTab,
    navigateToSettings
  };
}
