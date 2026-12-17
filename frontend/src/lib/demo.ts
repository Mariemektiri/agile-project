/**
 * Comptes de la démo en ligne. Volontairement publics : données fictives, réinitialisées
 * chaque nuit. Créés par l'API en mode démo (src/main/resources/demo/demo-data.json).
 */
export const DEMO_PASSWORD = "Demo#2026";

export const DEMO_ACCOUNTS = [
  { username: "camille.po", label: "Product Owner", hint: "Projets, backlog et user stories" },
  { username: "julien.sm", label: "Scrum Master", hint: "Sprints et tableau de bord" },
  { username: "sarah.dev", label: "Développeur", hint: "Tâches du sprint en cours" },
] as const;

/** Lue côté serveur à chaque requête : la même image sert avec ou sans démo. */
export function isDemoMode(env: Record<string, string | undefined> = process.env): boolean {
  return env.DEMO_MODE === "true";
}
