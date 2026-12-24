import { defineConfig, devices } from '@playwright/test';

/** Les essais tournent sur le site complet, construit avec des personnes inventées. */
const PORT = 4327;
const env = { CONTENU: '.essai/contenu', SORTIE: '.essai/site', CACHE: '.essai/cache', PREVERSION: 'oui', ASTRO_TELEMETRY_DISABLED: '1' };

export default defineConfig({
  testDir: 'tests/navigateur',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, locale: 'fr-FR' },
  projects: [
    { name: 'bureau', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `tsx tests/contenu-fictif.ts .essai/contenu && astro build --config tests/astro.config.essai.mjs && node tests/serveur.mjs .essai/site ${PORT}`,
    port: PORT,
    env,
    reuseExistingServer: !process.env['CI'],
  },
});
