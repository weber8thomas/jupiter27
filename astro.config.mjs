// @ts-check
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  trailingSlash: 'never',
  // Certains hébergeurs réservent les noms qui commencent par « _ », comme le `_astro` par défaut.
  build: { format: 'file', assets: 'fichiers' },
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
});
