/**
 * Captures d'écran du README, prises dans un vrai navigateur sur l'application démarrée,
 * avec les données de démonstration (node scripts/donnees-demo.mjs à la racine du dépôt).
 *
 *   node scripts/captures.mjs
 * Variables : CAPTURE_URL (défaut http://localhost:3000), E2E_CHANNEL (défaut chrome).
 * Les images sont écrites dans docs/screenshots/ à la racine du dépôt.
 */
import { chromium } from "@playwright/test";
import { fileURLToPath } from "node:url";

const BASE = (process.env.CAPTURE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const OUT = fileURLToPath(new URL("../../docs/screenshots/", import.meta.url));
const PASSWORD = "Demo#2026";

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? "chrome" });

const DESKTOP = { viewport: { width: 1440, height: 900 } };
const MOBILE = { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

async function session(username, device = DESKTOP) {
  const context = await browser.newContext({ ...device, locale: "fr-FR", colorScheme: "light" });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  // Pendant le streaming, le formulaire de repli coexiste un instant avec le vrai : attendre qu'il n'en reste qu'un
  while ((await page.getByLabel("Nom d'utilisateur").count()) !== 1) await page.waitForTimeout(100);
  if (username) {
    await page.getByLabel("Nom d'utilisateur").fill(username);
    await page.getByLabel("Mot de passe").fill(PASSWORD);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await page.getByTestId("sidebar-username").waitFor();
  }
  return { context, page };
}

/** Attend la fin des chargements côté client (textes « Chargement… »). */
async function settled(page) {
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.waitForFunction(() => !/Chargement/.test(document.body.innerText));
  await page.waitForTimeout(800); // animations des graphiques
}

async function shot(page, name, fullPage = false) {
  await page.screenshot({ path: `${OUT}${name}`, fullPage });
  console.log(`docs/screenshots/${name}`);
}

try {
  // 1. Connexion
  {
    const { context, page } = await session(null);
    await page.getByLabel("Nom d'utilisateur").fill("camille.po");
    await shot(page, "connexion.png");
    await context.close();
  }

  // 2. Backlog du projet, vu par la Product Owner
  {
    const { context, page } = await session("camille.po");
    await page.getByRole("link", { name: "Réservation de salles de réunion" }).click();
    await page.waitForURL(/\/projects\/\d+$/);
    await settled(page);
    await page.getByRole("link", { name: "Backlog", exact: true }).click();
    await page.waitForURL(/\/backlog$/);
    await settled(page);
    await shot(page, "backlog.png", true);
    await context.close();
  }

  // 3. Tableau du sprint en cours, vu par une développeuse
  {
    const { context, page } = await session("sarah.dev");
    await page.goto(`${BASE}/sprint`);
    await settled(page);
    await shot(page, "tableau-sprint.png", true);
    await context.close();
  }

  // 4. Tableau de bord, vu par le Scrum Master
  {
    const { context, page } = await session("julien.sm");
    await page.goto(`${BASE}/dashboard`);
    await settled(page);
    await shot(page, "tableau-de-bord.png", true);
    await context.close();
  }

  // 5. Détail du projet : epics et leurs stories (Product Owner)
  {
    const { context, page } = await session("camille.po");
    await page.getByRole("link", { name: "Réservation de salles de réunion" }).click();
    await page.waitForURL(/\/projects\/\d+$/);
    await settled(page);
    await shot(page, "projet-detail.png", true);
    await context.close();
  }

  // 6. Formulaire de création d'une story, validation affichée sans rien envoyer
  {
    const { context, page } = await session("camille.po");
    await page.getByRole("link", { name: "Réservation de salles de réunion" }).click();
    await page.waitForURL(/\/projects\/\d+$/);
    await settled(page);
    await page.getByRole("link", { name: "Nouvelle user story" }).click();
    await page.waitForURL(/\/stories\/new$/);
    await settled(page);
    await page.getByRole("button", { name: "Créer la user story" }).click();
    await page.getByLabel(/^Titre/).and(page.locator("[aria-invalid=true]")).waitFor();
    await shot(page, "nouvelle-story.png");
    await context.close();
  }

  // 7. Page du sprint vue par le Scrum Master : création de sprint et affectation des stories
  {
    const { context, page } = await session("julien.sm");
    await page.goto(`${BASE}/sprint`);
    await settled(page);
    await shot(page, "sprint-scrum-master.png", true);
    await context.close();
  }

  // 8. Burndown avec son tableau de données ouvert
  {
    const { context, page } = await session("julien.sm");
    await page.goto(`${BASE}/dashboard`);
    await settled(page);
    const burndown = page.getByTestId("burndown");
    await burndown.getByText("Voir les données").click();
    await page.waitForTimeout(300);
    await burndown.screenshot({ path: `${OUT}burndown-donnees.png` });
    console.log("docs/screenshots/burndown-donnees.png");
    await context.close();
  }

  // 9. Version mobile (375 px) : tableau du sprint et tableau de bord
  {
    const { context, page } = await session("sarah.dev", MOBILE);
    await page.goto(`${BASE}/sprint`);
    await settled(page);
    await shot(page, "mobile-sprint.png");
    await context.close();
  }
  {
    const { context, page } = await session("julien.sm", MOBILE);
    await page.goto(`${BASE}/dashboard`);
    await settled(page);
    await shot(page, "mobile-tableau-de-bord.png");
    await context.close();
  }
} finally {
  await browser.close();
}
