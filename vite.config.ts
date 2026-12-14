import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import { VitePWA } from "vite-plugin-pwa";
import basicSsl from "@vitejs/plugin-basic-ssl";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const defaultApiHost = 'https://1hms-dev-api.nexeagle.com';
  const rawApiBaseUrl = env.VITE_API_BASE_URL || defaultApiHost;
  const apiBaseUrl = rawApiBaseUrl.startsWith('http://') || rawApiBaseUrl.startsWith('https://')
    ? rawApiBaseUrl
    : `https://${rawApiBaseUrl.replace(/^\/\//, '')}`;

  const createProxyConfig = (pathRewrite?: (path: string) => string) => ({
    target: apiBaseUrl,
    changeOrigin: true,
    secure: false,
    ws: true, // Team chat live updates go over a WebSocket
    ...(pathRewrite && { rewrite: pathRewrite }),
    configure: (proxy: any, _options: any) => {
      proxy.on('error', (err: any, _req: any, _res: any) => {
        console.log('proxy error', err);
      });
      proxy.on('proxyReq', (proxyReq: any, req: any, _res: any) => {
        console.log('Sending Request to the Target:', req.method, req.url);
      });
      proxy.on('proxyRes', (proxyRes: any, req: any, _res: any) => {
        console.log('Received Response from the Target:', proxyRes.statusCode, req.url);
      });
    },
  });

  return {
    base: '/',
    server: {
      host: "::",
      port: 3000,
      cors: true,
      proxy: {
        // Catch-all for axiosClient's dev-mode baseURL (see src/services/axiosClient.ts) — every
        // API_ENDPOINTS path (most with no leading slash, e.g. 'auth/user/login', but some like
        // SUBSCRIPTION already embedding '/api/v1/...') lands here as /dev-api/<original path>,
        // gets the /dev-api prefix stripped, and forwards to apiBaseUrl exactly as the old
        // absolute-URL axios baseURL used to hit it directly. Needed because the dev server serves
        // over HTTPS (basicSsl, required elsewhere for camera/geolocation) while apiBaseUrl is
        // plain HTTP — browsers block that as mixed content when called directly from the page.
        '/dev-api': createProxyConfig((path) => path.replace(/^\/dev-api/, '')),
        '/api': createProxyConfig((path) => path.replace(/^\/api/, '')),
        '/doctors': createProxyConfig(),
        '/prescription': createProxyConfig(),
        '/auth': createProxyConfig(),
        '/admin': createProxyConfig(),
        '/patient-profile': createProxyConfig(),
      }
    },
    preview: {
      port: 3000,
      host: true,
    },
    plugins: [
      basicSsl(),
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null, // registered manually in src/offline/registerSW.ts
        devOptions: {
          enabled: true,
          type: 'module',
          navigateFallback: 'index.html',
        },
        workbox: {
          // Team chat notifications. Production only: the dev worker is a module, which cannot load scripts this way.
          importScripts: mode === 'production' ? ['chat-push-sw.js'] : [],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          // The page shell (index.html) is NOT precached. A precached shell kept serving the
          // previous build until the new worker had downloaded every file, so staff saw the old
          // version after a deploy. Navigations now go network-first (see runtimeCaching), which
          // always loads the newest shell when online and falls back to the last one offline.
          globIgnores: ['**/index.html'],
          navigateFallback: null,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          // Deliberately NOT caching API responses in the SW — PHI offline reads are served from the
          // encrypted IndexedDB Query cache, so plaintext PHI never lands in Cache Storage.
          runtimeCaching: [
            {
              // Page loads: newest shell when online, last good shell when offline.
              // API, health and auth paths are never answered with the shell.
              urlPattern: ({ request, url }) =>
                request.mode === 'navigate' &&
                !/^\/(api|health|auth|doctors|prescription|admin)(\/|$)/.test(url.pathname),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'app-shell',
                networkTimeoutSeconds: 4,
                cacheableResponse: { statuses: [200] },
                expiration: { maxEntries: 10 },
                plugins: [
                  {
                    // Any cached shell works for any route (single-page app).
                    handlerDidError: async () => {
                      const cache = await caches.open('app-shell');
                      const keys = await cache.keys();
                      return (keys.length && (await cache.match(keys[0]))) || Response.error();
                    },
                  },
                ],
              },
            },
            {
              urlPattern: ({ request }) => request.destination === 'font',
              handler: 'CacheFirst',
              options: { cacheName: 'fonts', expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 } },
            },
            {
              urlPattern: ({ request }) => request.destination === 'image',
              handler: 'CacheFirst',
              options: { cacheName: 'images', expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 } },
            },
          ],
        },
        manifest: {
          name: '1HMS Flow',
          short_name: '1HMS Flow',
          start_url: '/',
          display: 'standalone',
          background_color: '#ffffff',
          theme_color: '#4f46e5',
          icons: [
            {
              src: 'Logo.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: 'Logo.png',
              sizes: '512x512',
              type: 'image/png'
            },
            {
              src: 'Images/77834bc6-d9bc-41d2-8676-026af7cf79bc.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: 'Images/77834bc6-d9bc-41d2-8676-026af7cf79bc.png',
              sizes: '512x512',
              type: 'image/png'
            }
          ]
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      chunkSizeWarningLimit: 1000,
      sourcemap: mode === 'development',
      minify: mode === 'production' ? 'terser' : false,
      terserOptions: mode === 'production' ? {
        compress: {
          // Strip chatty/PHI-adjacent logging from production; keep console.warn/error.
          pure_funcs: ['console.log', 'console.info', 'console.debug'],
          drop_debugger: true,
        },
        mangle: {
          safari10: true
        }
      } : undefined,
      rollupOptions: {
        output: {
          assetFileNames: (assetInfo) => {
            if (!assetInfo.name) return `assets/[name]-[hash][extname]`;

            if (/\.(css)$/.test(assetInfo.name)) {
              return `assets/[name]-[hash][extname]`;
            }
            if (/\.(png|jpe?g|svg|gif|tiff|bmp|ico)$/i.test(assetInfo.name)) {
              return `assets/images/[name]-[hash][extname]`;
            }
            if (/\.(woff2?|eot|ttf|otf)$/i.test(assetInfo.name)) {
              return `assets/fonts/[name]-[hash][extname]`;
            }
            return `assets/[name]-[hash][extname]`;
          },
          chunkFileNames: 'assets/[name]-[hash].js',
          entryFileNames: 'assets/[name]-[hash].js'
        }
      }
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-router-dom',
        '@tanstack/react-query',
        'zustand',
        'axios',
        'lucide-react',
        '@fullcalendar/react',
        '@fullcalendar/daygrid',
        '@fullcalendar/timegrid',
        '@fullcalendar/interaction',
        'react-hook-form',
        '@hookform/resolvers',
        'zod',
        'date-fns',
        'clsx',
        'tailwind-merge'
      ],
      exclude: []
    },
    define: {
      __DEV__: mode === 'development'
    }
  };
});
