import { test as base, expect, type Page } from "@playwright/test";

export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:18080";
export const PASSWORD = "E2e#Passw0rd";

type Role = "PO" | "SCRUM_MASTER" | "DEV";

async function call<T = unknown>(method: string, path: string, token?: string, body?: unknown): Promise<T> {
  const res = await fetch(API + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> HTTP ${res.status} ${text}`);
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as T;
  }
}

async function register(username: string, role: Role): Promise<string> {
  await call("POST", "/api/auth/register", undefined, { username, email: `${username}@example.com`, password: PASSWORD, role });
  return call<string>("POST", "/api/auth/login", undefined, { username, password: PASSWORD });
}

const isoDay = (offset: number) => {
  const d = new Date(Date.now() + offset * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export type Scenario = {
  stamp: string;
  users: Record<Role, string>;
  tokens: Record<Role, string>;
  projectId: number;
  projectName: string;
  sprintName: string;
  taskId: number;
  taskTitle: string;
};

/**
 * Jeu de données propre au test, créé avec les vraies règles de l'API :
 * PO -> product backlog et story ; SM -> sprint (commencé aujourd'hui), sprint backlog, affectation ;
 * DEV -> tâche « À faire » rattachée à la story et au sprint backlog.
 */
export async function createScenario(): Promise<Scenario> {
  const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  const users = { PO: `e2e_po_${stamp}`, SCRUM_MASTER: `e2e_sm_${stamp}`, DEV: `e2e_dev_${stamp}` };
  const tokens = {
    PO: await register(users.PO, "PO"),
    SCRUM_MASTER: await register(users.SCRUM_MASTER, "SCRUM_MASTER"),
    DEV: await register(users.DEV, "DEV"),
  };

  const projectName = `Projet e2e ${stamp}`;
  const backlog = await call<{ id: number }>("POST", "/api/product-backlogs", tokens.PO, { name: projectName });
  const sprintName = `Sprint e2e ${stamp}`;
  const sprint = await call<{ id: number }>("POST", "/api/sprints", tokens.SCRUM_MASTER, {
    name: sprintName,
    startDate: isoDay(0),
    endDate: isoDay(13),
  });
  const sprintBacklog = await call<{ id: number }>("POST", "/api/sprint-backlogs", tokens.SCRUM_MASTER, {
    name: `Sprint backlog ${stamp}`,
    sprint: { id: sprint.id },
  });
  const story = await call<{ id: number }>("POST", "/api/user-stories", tokens.PO, {
    title: `Story e2e ${stamp}`,
    status: "TODO",
    productBacklog: { id: backlog.id },
  });
  await call("PUT", `/api/user-stories/${story.id}/assign-to-sprint`, tokens.SCRUM_MASTER, {
    sprintId: sprint.id,
    sprintBacklogId: sprintBacklog.id,
  });
  const taskTitle = `Tâche e2e ${stamp}`;
  const task = await call<{ id: number }>("POST", "/api/tasks", tokens.DEV, {
    title: taskTitle,
    status: "TODO",
    userStory: { id: story.id },
    sprintBacklog: { id: sprintBacklog.id },
  });

  return { stamp, users, tokens, projectId: backlog.id, projectName, sprintName, taskId: task.id, taskTitle };
}

export async function taskStatus(token: string, taskId: number): Promise<string | undefined> {
  const tasks = await call<{ id: number; status?: string }[]>("GET", "/api/tasks", token);
  return tasks.find((t) => t.id === taskId)?.status;
}

/** Connexion par le formulaire, comme un utilisateur. */
export async function loginAs(page: Page, username: string) {
  await page.goto("/login");
  await page.getByLabel("Nom d'utilisateur").fill(username);
  await page.getByLabel("Mot de passe").fill(PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByTestId("sidebar-username")).toHaveText(username);
}

export const test = base.extend<{ scenario: Scenario }>({
  // Le paramètre n'est pas nommé « use » : la règle react-hooks le prendrait pour le hook React.
  scenario: async ({}, provide) => {
    await provide(await createScenario());
  },
});
export { expect };
