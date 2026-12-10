import { defineConfig, devices } from "@playwright/test";

/**
 * Parcours de bout en bout sur la vraie API (aucun mock) : l'API doit tourner sur
 * API_URL (par défaut http://localhost:18080). Chaque test crée ses propres
 * utilisateurs et données via l'API (voir e2e/fixtures.ts).
 * Le frontend est construit puis servi en production sur le port 3100.
 * Avec E2E_BASE_URL, les parcours visent un frontend déjà démarré (conteneur Docker,
 * docker compose, Ingress) et rien n'est construit.
 */
const PORT = 3100;
const EXTERNAL_URL = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: EXTERNAL_URL ?? `http://localhost:${PORT}`,
    locale: "fr-FR",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // Chrome installé sur le poste ; en CI : npx playwright install chromium puis E2E_CHANNEL=chromium
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: process.env.E2E_CHANNEL ?? "chrome" } },
  ],
  webServer: EXTERNAL_URL
    ? undefined
    : {
        command: `npm run build && npx next start -p ${PORT}`,
        url: `http://localhost:${PORT}/login`,
        // Jamais de réutilisation : un ancien serveur servirait un build périmé (fichiers en 500).
        // Si le port 3100 est déjà pris, Playwright s'arrête avec une erreur explicite.
        reuseExistingServer: false,
        timeout: 300_000,
      },
});
