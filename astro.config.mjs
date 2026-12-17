import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://fahrschule-marino.ch',
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    sitemap({
      filter: (page) => !['/agb/', '/datenschutz/', '/impressum/', '/404/'].includes(new URL(page).pathname),
      i18n: {
        defaultLocale: 'de',
        locales: { de: 'de-CH' },
      },
    }),
  ],
  build: {
    inlineStylesheets: 'auto',
    assets: '_assets',
  },
  // Keep the lazy 3D engine cacheable independently of route and camera edits.
  vite: {
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'three-core', test: /\/three\.core\.js$/ },
              { name: 'three-webgl', test: /\/three\.module\.js$/ },
            ],
          },
        },
      },
    },
  },
  compressHTML: true,
  devToolbar: { enabled: false },
});
