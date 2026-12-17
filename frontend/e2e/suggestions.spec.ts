import { expect, loginAs, test } from "./fixtures";

test("le PO demande des suggestions, en corrige une et l'ajoute au projet", async ({ page, scenario }) => {
  await loginAs(page, scenario.users.PO);
  await page.getByRole("link", { name: scenario.projectName }).click();
  await page.getByRole("link", { name: "Suggérer des stories" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Suggérer des user stories" })).toBeVisible();

  await page.getByLabel(/^Décrivez le besoin/).fill("Exporter le backlog en CSV. Recevoir une alerte en fin de sprint.");
  const reponse = page.waitForResponse((r) => r.url().endsWith("/api/user-stories/generate"));
  await page.getByRole("button", { name: "Suggérer des stories" }).click();
  test.skip((await reponse).status() === 503, "API sans clé ni mode de secours (STORY_GENERATION_FALLBACK_ENABLED)");

  const card = page.getByRole("form", { name: "Suggestion 1" });
  const title = `Export CSV ${scenario.stamp}`;
  await card.getByLabel("Titre").fill(title);
  // Plus long que l'ancienne limite de 255 caractères
  await card.getByLabel("Critères d'acceptation").fill("Le fichier contient une ligne par story.\n".repeat(20));
  await card.getByRole("button", { name: "Ajouter au projet" }).click();
  await expect(page.getByText(`« ${title} » a été ajoutée au projet`)).toBeVisible();

  await page.getByRole("link", { name: "← Projet" }).click();
  // exact : Next garde la page précédente (et sa confirmation) masquée dans le DOM
  await expect(page.getByText(title, { exact: true })).toBeVisible();
});
