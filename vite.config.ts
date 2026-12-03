import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Stamps `dist/sw.js` with a deterministic build hash and the full list of
 * emitted JS/CSS/icon assets so every lazy tab & modal works 100% offline.
 */
function whamServiceWorkerPrecache(): Plugin {
  return {
    name: 'wham-sw-precache',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const precachePaths = new Set<string>([
        './',
        './index.html',
        './manifest.webmanifest',
        './icon.svg',
        './icon-192.png',
        './icon-512.png',
        './icon-maskable-512.png',
        './apple-touch-icon.png'
      ]);

      const assetsDir = path.join(distDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        for (const entry of fs.readdirSync(assetsDir)) {
          if (entry.endsWith('.js') || entry.endsWith('.css')) {
            precachePaths.add(`./assets/${entry}`);
          }
        }
      }

      const sortedAssets = Array.from(precachePaths).sort();
      const indexHtml = fs.existsSync(path.join(distDir, 'index.html'))
        ? fs.readFileSync(path.join(distDir, 'index.html'), 'utf8')
        : '';
      const buildHash = crypto
        .createHash('sha256')
        .update(indexHtml + sortedAssets.join('|'))
        .digest('hex')
        .slice(0, 12);

      let swSource = fs.readFileSync(swPath, 'utf8');
      swSource = swSource.replace('__WHAM_BUILD_VERSION__', buildHash);
      swSource = swSource.replace(
        /\/\*__WHAM_PRECACHE_ASSETS__\*\/\s*\[[\s\S]*?\]/,
        JSON.stringify(sortedAssets, null, 2)
      );
      fs.writeFileSync(swPath, swSource, 'utf8');
    }
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), whamServiceWorkerPrecache()],
  base: './', // Ensures relative path asset loading for GitHub Pages
  server: {
    port: 5173,
    open: false
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (!normalized.includes('/node_modules/')) {
            return undefined;
          }
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (normalized.includes('/node_modules/@supabase/')) {
            return 'vendor-supabase';
          }
          if (normalized.includes('/node_modules/lucide-react/')) {
            return 'vendor-icons';
          }
          if (normalized.includes('/node_modules/canvas-confetti/')) {
            return 'vendor-effects';
          }
          return undefined;
        }
      }
    }
  }
});
