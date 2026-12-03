/**
 * PWA Service Worker registration for offline-capable basement gym startup.
 * Uses relative `./sw.js` so both root and GitHub Pages subpath hosting work cleanly.
 */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  // Keep Vite dev HMR completely untouched; register in production & preview builds
  if (!import.meta.env.PROD) {
    return;
  }

  const register = () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((registration) => {
        // Check for SW updates when user returns to the app after a session
        const checkForUpdate = () => {
          if (document.visibilityState === 'visible' && navigator.onLine) {
            registration.update().catch(() => undefined);
          }
        };
        document.addEventListener('visibilitychange', checkForUpdate);
      })
      .catch((err) => {
        console.warn('Wham Service Worker registration skipped:', err);
      });
  };

  if (document.readyState === 'complete') {
    register();
  } else {
    window.addEventListener('load', register, { once: true });
  }
}
