import fs from 'fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const NATIVE_DIST_ALLOWLIST = new Set([
  'index.html',
  'assets',
  'favicon.svg',
  'logo.png',
  'zxing_reader.wasm',
  'food_scanner_updated_1779026987896.webp',
  'sukrat.webp',
  'lakshay.webp',
  'vaishali.webp',
  'showcase',
]);

const NATIVE_SHOWCASE_ALLOWLIST = new Set([
  'app_screen_food_scanner.png',
  'app_screen_ai_doula.png',
  'app_screen_care_roadmap.png',
  'app_screen_today_dashboard.png',
]);

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  const isNativeMobile = process.env.VITE_NATIVE_MOBILE === 'true' || env.VITE_NATIVE_MOBILE === 'true';
  return {
    plugins: [
      react(), 
      tailwindcss(),
      ...(isNativeMobile ? [{
        name: 'prune-native-public-assets',
        resolveId(id: string) {
          if (id === 'virtual:pwa-register') return '\0virtual:pwa-register';
        },
        load(id: string) {
          if (id === '\0virtual:pwa-register') return 'export function registerSW() { return () => {}; }';
        },
        closeBundle() {
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) return;
          for (const entry of fs.readdirSync(distDir)) {
            if (!NATIVE_DIST_ALLOWLIST.has(entry)) {
              fs.rmSync(path.join(distDir, entry), { recursive: true, force: true });
            }
          }
          const showcaseDir = path.join(distDir, 'showcase');
          if (fs.existsSync(showcaseDir)) {
            for (const entry of fs.readdirSync(showcaseDir)) {
              if (!NATIVE_SHOWCASE_ALLOWLIST.has(entry)) {
                fs.rmSync(path.join(showcaseDir, entry), { recursive: true, force: true });
              }
            }
          }
        },
      }] : []),
      ...(!isNativeMobile ? [VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['**/*'],
        workbox: {
          navigateFallbackDenylist: [/^\/__\/.*/],  // Don't intercept Firebase reserved URLs (auth handler, etc.)
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
        manifest: {
          name: 'Our Pregnancy',
          short_name: 'Our Pregnancy',
          description: 'Your privacy-first pregnancy companion.',
          theme_color: '#F2F4EB',
          background_color: '#F2F4EB',
          display: 'standalone',
          icons: [
            {
              src: 'pwa-192x192.svg',
              sizes: '192x192',
              type: 'image/svg+xml'
            },
            {
              src: 'pwa-512x512.svg',
              sizes: '512x512',
              type: 'image/svg+xml'
            }
          ]
        }
      })] : [])
    ],
    build: {
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-motion': ['motion/react'],
            'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/functions'],
            'vendor-dexie': ['dexie', 'dexie-react-hooks'],
            'vendor-icons': ['lucide-react'],
          },
        },
      },
    },
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      __BUILD_TIME__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')),
      __NATIVE_MOBILE__: JSON.stringify(isNativeMobile),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
