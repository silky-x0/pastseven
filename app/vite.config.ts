import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const DATA_DIR = path.resolve(import.meta.dirname, '..', 'data');
const ALLOWED_DATA_PATH = /^\/data\/(?:meta\.json|today\.json|topics\/[a-z-]+\.json)$/;

function serveRepoData(): Plugin {
  const middleware = (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ): void => {
    const pathname = (req.url ?? '').split('?')[0]?.split('#')[0] ?? '';
    if (!pathname.startsWith('/data/')) {
      next();
      return;
    }
    if (!ALLOWED_DATA_PATH.test(pathname)) {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }
    const target = path.join(DATA_DIR, pathname.slice('/data/'.length));
    fs.stat(target, (err, stat) => {
      if (err || !stat.isFile()) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(target).pipe(res);
    });
  };

  return {
    name: 'serve-repo-data',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  plugins: [
    serveRepoData(),
    VitePWA({
      registerType: 'autoUpdate',
      // Register manually in main.ts so updates never force-reload an open reading session.
      injectRegister: null,
      manifest: {
        name: 'Past Seven',
        short_name: 'Past Seven',
        description:
          'A finite, sky-tinted daily news reader where the day is the layout and colour means time.',
        display: 'standalone',
        start_url: './',
        scope: './',
        theme_color: '#fcfaf6',
        background_color: '#fcfaf6',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/data\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.includes('/data/') && url.pathname.endsWith('.json'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'pastseven-data',
              networkTimeoutSeconds: 4,
              cacheableResponse: { statuses: [200] },
              expiration: {
                maxEntries: 32,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
    }),
  ],
  build: {
    target: 'es2022',
    emptyOutDir: true,
  },
});
