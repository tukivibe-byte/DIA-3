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
        manifestFilename: 'manifest.json',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'icons/icon-192x192.png',
          'icons/icon-512x512.png',
          'icons/icon-maskable-512x512.png',
          'assets/aistudio/Gabriel_b78032cc.png',
          'assets/aistudio/Lesly_cea665d9.jpeg',
          'assets/aistudio/Alexander_Rybak_-_Fairytale_35ed6aa9.mp3',
          'assets/aistudio/Goblin_f5f55b27.png',
          'assets/aistudio/Ara_a_393f873e.png',
          'assets/aistudio/robots_b1ef5be9.png',
          'assets/aistudio/fantasma_6dc70132.png',
          'assets/aistudio/Orco_Boss_74bf3ea8.png',
          'assets/aistudio/Enano_Boss_6808775b.png',
          'assets/aistudio/Bruja_89379a81.jpg',
          'assets/aistudio/Fantasma_Boss_48fe9117.png',
          'assets/aistudio/Dragon_d5cc3d64.jpg',
          'assets/aistudio/Lesly_agachandose_16087e68.jpeg',
          'assets/aistudio/Lesly_Lanzando_poder_e20108a6.jpeg',
          'assets/aistudio/Lesly_caminando_c7508286.jpeg',
          'assets/aistudio/Lesly_Saltando_11769d07.jpeg',
          'assets/aistudio/Lesly_inactiva_960ac3d8.jpeg',
          'assets/aistudio/Gabriel_camina_81492f30.jpeg',
          'assets/aistudio/Gabriel_corre_3cdd33bf.jpeg',
          'assets/aistudio/Gabriel_Ataca_con_Espada_005add0e.jpeg',
          'assets/aistudio/Gabriel_Defiende_ffd5652f.jpeg',
          'assets/aistudio/Gabriel_Saltando_11901f59.jpeg',
        ],
        manifest: {
          id: '/',
          name: 'El Sendero de Adviento: Lesly y Gabriel',
          short_name: 'Adviento',
          description: 'Aventura 2D medieval de fantasía y cuento de hadas con Lesly, Gabriel y Carbón.',
          theme_color: '#0D101B',
          background_color: '#0D101B',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/icons/icon-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/icon-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,jpeg,jpg,svg,woff,woff2,mp3}'],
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
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
