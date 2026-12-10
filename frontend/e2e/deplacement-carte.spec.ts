import type { Page } from "@playwright/test";
import { expect, loginAs, taskStatus, test, type Scenario } from "./fixtures";

const column = (page: Page, name: string) => page.getByRole("region", { name: `Colonne ${name}` });

async function openBoard(page: Page, scenario: Scenario) {
  await loginAs(page, scenario.users.DEV);
  await expect(page).toHaveURL(/\/sprint$/);
  await expect(page.getByText(scenario.sprintName)).toBeVisible();
  await expect(column(page, "À faire").getByText(scenario.taskTitle)).toBeVisible();
}

test.describe("Déplacement d'une carte du tableau de sprint", () => {
  test("glisser-déposer à la souris : la tâche passe « En cours » dans l'API", async ({ page, scenario }) => {
    await openBoard(page, scenario);

    const handle = page.getByRole("button", { name: `Déplacer la tâche « ${scenario.taskTitle} »` });
    const target = column(page, "En cours");
    const from = (await handle.boundingBox())!;
    const to = (await target.boundingBox())!;
    // Mouvement en plusieurs étapes : dnd-kit démarre le glisser après 5 px
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + 20, from.y + 20, { steps: 5 });
    await page.mouse.move(to.x + to.width / 2, to.y + 60, { steps: 15 });
    await page.mouse.up();

    await expect(target.getByText(scenario.taskTitle)).toBeVisible();
    await expect.poll(() => taskStatus(scenario.tokens.DEV, scenario.taskId)).toBe("IN_PROGRESS");

    // Après rechargement, la carte reste dans sa nouvelle colonne
    await page.reload();
    await expect(column(page, "En cours").getByText(scenario.taskTitle)).toBeVisible();
  });

  test("au clavier, sans souris : la tâche passe « Terminé »", async ({ page, scenario }) => {
    await openBoard(page, scenario);

    const card = column(page, "À faire").getByRole("listitem").filter({ hasText: scenario.taskTitle });
    const moveToDone = card.getByRole("button", { name: "→ Terminé" });
    await moveToDone.focus();
    await page.keyboard.press("Enter");

    await expect(column(page, "Terminé").getByText(scenario.taskTitle)).toBeVisible();
    await expect.poll(() => taskStatus(scenario.tokens.DEV, scenario.taskId)).toBe("DONE");
  });
});
