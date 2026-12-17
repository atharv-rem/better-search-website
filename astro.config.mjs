// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import llms from 'astro-llms-md';
import { createHash } from 'node:crypto';
import { themeScript } from './src/lib/theme-script.mjs';

// Vercel sets VERCEL_PROJECT_PRODUCTION_URL (host only) at build time.
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = productionHost ? `https://${productionHost}` : undefined;

// https://astro.build/config
export default defineConfig({
  site,
  integrations: [
    react(),
    // Generates /llms-full.txt and a .md copy of each page (/home.md) after the build. /llms.txt
    // is src/pages/llms.txt.ts instead, so it can carry the when-to-use guidance for agents.
    llms({
      generateLlmsTxt: false,
      name: 'Better Search',
      titleSelector: 'title',
      description:
        'Better Search is a 30mb, private and local file search app for Windows. It indexes 2 million files in about 10s, searches in 10-100ms, and uses ~10-17mb of memory and 0% idle CPU.',
      // The changelog section is marked data-llms-ignore in index.astro.
      excludeSelectors: ['nav', 'form', '[data-llms-ignore]'],
    }),
  ],

  // A Content-Security-Policy <meta> on every page: scripts run only from this site or when
  // their hash matches one of the inline scripts Astro rendered, which blocks injected scripts.
  // Styles stay open ('unsafe-inline'): the feature figures use inline <style> and style="".
  // frame-ancestors can't go in a <meta>, so it's a header (public/_headers, vercel.json).
  security: {
    csp: {
      directives: ["object-src 'none'", "base-uri 'none'"],
      // Astro doesn't hash is:inline scripts; the theme script is one, so its hash is added here.
      scriptDirective: { hashes: [`sha256-${createHash('sha256').update(themeScript).digest('base64')}`] },
      styleDirective: { resources: ["'self'", "'unsafe-inline'"] },
    },
  },

  // The articles' code blocks are short commands, styled by the article page in the site's own
  // light and dark colors. Shiki would pin them to one theme with inline styles.
  markdown: {
    syntaxHighlight: false,
  },

  vite: {
    plugins: [tailwindcss()]
  }
});