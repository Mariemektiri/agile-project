import { defineConfig, devices } from "@playwright/test";

/**
 * Parcours de bout en bout sur la vraie API (aucun mock) : l'API doit tourner sur
 * API_URL (par dÃ©faut http://localhost:18080). Chaque test crÃ©e ses propres
 * utilisateurs et donnÃ©es via l'API (voir e2e/fixtures.ts).
 * Le frontend est construit puis servi sur le port 3100 par le serveur standalone
 * (.next/standalone/server.js), le mÃªme que dans l'image Docker.
 * Avec E2E_BASE_URL, les parcours visent un frontend dÃ©jÃ  dÃ©marrÃ© (conteneur Docker,
 * docker compose, Ingress) et rien n'est construit.
 */
const PORT = 3100;
const EXTERNAL_URL = process.env.E2E_BASE_URL;
const API_FOR_SERVER = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:18080";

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
    // Chrome installÃ© sur le poste ; en CI : npx playwright install chromium puis E2E_CHANNEL=chromium
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: process.env.E2E_CHANNEL ?? "chrome" } },
  ],
  webServer: EXTERNAL_URL
    ? undefined
    : {
        // Comme dans le Dockerfile : les fichiers statiques sont copiÃ©s Ã  cÃ´tÃ© de server.js
        command:
          "npm run build && node -e \"require('fs').cpSync('.next/static', '.next/standalone/.next/static', { recursive: true })\" && node .next/standalone/server.js",
        // Le serveur standalone ne lit pas .env.local : l'URL de l'API lui est passÃ©e ici
        env: { PORT: String(PORT), HOSTNAME: "0.0.0.0", API_URL: API_FOR_SERVER },
        url: `http://localhost:${PORT}/login`,
        // Jamais de rÃ©utilisation : un ancien serveur servirait un build pÃ©rimÃ© (fichiers en 500).
        // Si le port 3100 est dÃ©jÃ  pris, Playwright s'arrÃªte avec une erreur explicite.
        reuseExistingServer: false,
        timeout: 300_000,
      },
});
