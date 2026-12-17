import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, loginAs, test, type Scenario } from "./fixtures";

/** Pages visitées par rôle ; chacune attend un titre de niveau 1 avant l'analyse. */
function pagesFor(scenario: Scenario): { user: string; paths: string[] }[] {
  const project = `/projects/${scenario.projectId}`;
  return [
    {
      user: scenario.users.PO,
      paths: ["/projects", "/projects/new", project, `${project}/stories/new`, `${project}/stories/suggest`, `${project}/epics/new`, `${project}/backlog`, "/dashboard"],
    },
    { user: scenario.users.SCRUM_MASTER, paths: ["/sprint", "/dashboard"] },
    { user: scenario.users.DEV, paths: ["/sprint"] },
  ];
}

async function audit(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return violations.flatMap((v) =>
    v.nodes.map((n) => {
      const data = n.any[0]?.data as { fgColor?: string; bgColor?: string; contrastRatio?: number } | undefined;
      const contrast = data?.contrastRatio ? ` [${data.fgColor} sur ${data.bgColor} = ${data.contrastRatio}:1]` : "";
      return `${label} — ${v.id} (${v.impact}) : ${n.target.join(" ")}${contrast}`;
    }),
  );
}

async function visit(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(/^Chargement/)).toHaveCount(0); // chargements terminés
}

for (const scheme of ["light", "dark"] as const) {
  test(`aucune violation WCAG A/AA détectée par axe (thème système ${scheme})`, async ({ page, scenario }) => {
    test.setTimeout(120_000); // toutes les pages de tous les rôles
    await page.emulateMedia({ colorScheme: scheme });
    const found: string[] = [];

    await page.goto("/login");
    found.push(...(await audit(page, "/login")));

    for (const { user, paths } of pagesFor(scenario)) {
      await page.context().clearCookies();
      await loginAs(page, user);
      for (const path of paths) {
        await visit(page, path);
        found.push(...(await audit(page, `${path} (${user.split("_")[1]})`)));
      }
    }
    expect(found, found.join("\n")).toEqual([]);
  });
}

test("mobile (375 px) : aucune page ne défile horizontalement, menu accessible", async ({ page, scenario }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const overflowing: string[] = [];
  for (const { user, paths } of pagesFor(scenario)) {
    await page.context().clearCookies();
    await loginAs(page, user);
    for (const path of paths) {
      await visit(page, path);
      const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      if (scroll > client) overflowing.push(`${path} : ${scroll}px pour ${client}px`);
      await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
    }
  }
  expect(overflowing, overflowing.join("\n")).toEqual([]);
});

test("clavier : lien d'évitement, focus visible, page courante signalée", async ({ page, scenario }) => {
  await loginAs(page, scenario.users.SCRUM_MASTER);
  await visit(page, "/sprint");

  // Premier arrêt de tabulation : « Aller au contenu », qui envoie le focus dans <main>
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Aller au contenu" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();

  // Le lien de la page courante est marqué pour les lecteurs d'écran
  const nav = page.getByRole("navigation", { name: "Navigation principale" });
  await expect(nav.getByRole("link", { name: "Sprint en cours" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Projets" })).not.toHaveAttribute("aria-current", "page");

  // Tout élément atteint au clavier a un indicateur de focus visible (contour d'au moins 2 px)
  const sansIndicateur: string[] = [];
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el);
      return {
        name: `${el.tagName.toLowerCase()} « ${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)} »`,
        visible: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2,
      };
    });
    if (info && !info.visible) sansIndicateur.push(info.name);
  }
  expect(sansIndicateur, sansIndicateur.join("\n")).toEqual([]);
});
