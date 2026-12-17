import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
        manifest: {
          id: '/',
          name: 'KeyScore OCR Pro v3.0.0',
          short_name: 'KeyScoreOCR v3',
          description: 'Real-time scoreboard optical character recognition studio with interactive ROI mapping and live OBS/vMix broadcast overlays.',
          theme_color: '#0B0F17',
          background_color: '#0B0F17',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/license/**'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/overlay/, /^\/license/],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Keeps /license/ isolated with its own manifest & scoped service worker
      {
        name: 'isolate-license-pwa-html',
        enforce: 'post' as const,
        transformIndexHtml: {
          order: 'post' as const,
          handler(html: string, ctx: { filename?: string; path?: string }) {
            const target = `${ctx.filename || ''} ${ctx.path || ''}`.replace(/\\/g, '/');
            if (!target.includes('/license/')) {
              return html;
            }
            return html
              .replace(/<link[^>]*href=["']\/manifest\.webmanifest["'][^>]*>\s*/gi, '')
              .replace(/<script[^>]*id=["']vite-plugin-pwa:register-sw["'][^>]*><\/script>\s*/gi, '')
              .replace(/<script[^>]*src=["']\/registerSW\.js["'][^>]*><\/script>\s*/gi, '');
          },
        },
        closeBundle(error?: Error): void {
          if (error) return;
          const licenseHtml = path.resolve(__dirname, 'dist/license/index.html');
          if (fs.existsSync(licenseHtml)) {
            const raw = fs.readFileSync(licenseHtml, 'utf8');
            const cleaned = raw
              .replace(/<link[^>]*href=["']\/manifest\.webmanifest["'][^>]*>\s*/gi, '')
              .replace(/<script[^>]*id=["']vite-plugin-pwa:register-sw["'][^>]*><\/script>\s*/gi, '')
              .replace(/<script[^>]*src=["']\/registerSW\.js["'][^>]*><\/script>\s*/gi, '');
            fs.writeFileSync(licenseHtml, cleaned, 'utf8');
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          license: path.resolve(__dirname, 'license/index.html'),
        },
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react', 'motion'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
