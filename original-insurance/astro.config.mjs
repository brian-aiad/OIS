import { defineConfig } from 'astro/config';
import { addPageImages } from './scripts/image-sitemap.mjs';
import { addNavigationStyles } from './scripts/navigation-styles.mjs';
import { intakeDev } from './scripts/intake-dev.mjs';

export default defineConfig({
  site: 'https://originalinsurance.net',
  output: 'static',
  integrations: [
    { name: 'ois-image-sitemap', hooks: { 'astro:build:done': addPageImages } },
    { name: 'ois-navigation-styles', hooks: { 'astro:build:done': addNavigationStyles } },
  ],
  trailingSlash: 'never',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  server: { host: '127.0.0.1', port: 3002 },
  vite: {
    // Keep executable modules in hashed, cacheable files for the script policy.
    build: { assetsInlineLimit: (file) => (file.endsWith('.js') ? false : undefined) },
    plugins: [intakeDev()],
    server: {
      strictPort: true,
      watch: { ignored: ['**/output/**', '**/.intake-local/**'] },
      fs: {
        deny: [
          '.env',
          '.env.*',
          '*.{crt,pem}',
          '**/.git/**',
          '**/.intake-local/**',
          '**/.intake-local-password',
        ],
      },
    },
  },
  devToolbar: { enabled: false },
});
