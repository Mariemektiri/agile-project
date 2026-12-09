import { API, expect, loginAs, test } from "./fixtures";

test.describe("Création d'une user story", () => {
  test("le PO crée une story depuis la page du projet ; elle est enregistrée dans l'API", async ({ page, scenario }) => {
    await loginAs(page, scenario.users.PO);
    await page.getByRole("link", { name: scenario.projectName }).click();
    await expect(page.getByRole("heading", { level: 1, name: scenario.projectName })).toBeVisible();

    await page.getByRole("link", { name: "Nouvelle user story" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Nouvelle user story" })).toBeVisible();

    // Validation : titre obligatoire, rien n'est envoyé
    await page.getByRole("button", { name: "Créer la user story" }).click();
    await expect(page.getByLabel(/^Titre/)).toHaveAttribute("aria-invalid", "true");

    const title = `Exporter le backlog en CSV ${scenario.stamp}`;
    await page.getByLabel(/^Titre/).fill(title);
    await page.getByLabel(/^Description/).fill("En tant que PO, je veux exporter le backlog.");
    await page.getByLabel(/^Critères d'acceptation/).fill("Un fichier CSV est téléchargé.");
    await page.getByRole("button", { name: "Créer la user story" }).click();

    await expect(page).toHaveURL(new RegExp(`/projects/${scenario.projectId}$`));
    await expect(page.getByText(title)).toBeVisible();

    // Vérification côté API : la story existe dans le bon backlog
    const res = await fetch(`${API}/api/user-stories`, { headers: { Authorization: `Bearer ${scenario.tokens.PO}` } });
    const stories = (await res.json()) as { title?: string; status?: string; productBacklog?: { id?: number } }[];
    const created = stories.find((s) => s.title === title);
    expect(created?.productBacklog?.id).toBe(scenario.projectId);
    expect(created?.status).toBe("TODO");
  });
});
