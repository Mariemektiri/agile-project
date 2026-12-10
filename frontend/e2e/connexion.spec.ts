import { expect, loginAs, openLogin, PASSWORD, test } from "./fixtures";

test.describe("Connexion", () => {
  test("une page protégée renvoie vers la connexion", async ({ page }) => {
    await page.goto("/projects");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Agile Project" })).toBeVisible();
  });

  test("mauvais mot de passe : message d'erreur, nom conservé", async ({ page, scenario }) => {
    await openLogin(page);
    await page.getByLabel("Nom d'utilisateur").fill(scenario.users.PO);
    await page.getByLabel("Mot de passe").fill(`${PASSWORD}-faux`);
    await page.getByRole("button", { name: "Se connecter" }).click();

    await expect(page.getByRole("main").getByRole("alert")).toHaveText("Identifiants invalides.");
    await expect(page.getByLabel("Nom d'utilisateur")).toHaveValue(scenario.users.PO);
  });

  test("connexion au clavier, redirection selon le rôle, puis déconnexion", async ({ page, scenario }) => {
    await openLogin(page);
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Nom d'utilisateur")).toBeFocused();
    await page.keyboard.type(scenario.users.PO);
    await page.keyboard.press("Tab");
    await page.keyboard.type(PASSWORD);
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.getByTestId("sidebar-username")).toHaveText(scenario.users.PO);
    await expect(page.getByTestId("sidebar-role")).toHaveText("Product Owner");

    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/projects");
    await expect(page).toHaveURL(/\/login/);
  });

  test("un développeur arrive sur le sprint en cours", async ({ page, scenario }) => {
    await loginAs(page, scenario.users.DEV);
    await expect(page).toHaveURL(/\/sprint$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sprint en cours" })).toBeVisible();
  });
});
