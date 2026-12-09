import type { Sprint, Story } from "./sprint";
import { STORY_STATUSES } from "./schemas";

export type StoryStatusKey = (typeof STORY_STATUSES)[number] | "NONE";

/**
 * Sprints à afficher. Le Scrum Master lit /api/sprints (sprints vides compris) ;
 * le PO n'y a pas accès : ses sprints sont déduits des stories, dont le JSON
 * contient le sprint.
 */
export function dashboardSprints(sprints: Sprint[] | null, stories: Story[]): Sprint[] {
  const list = sprints ?? [
    ...new Map(stories.filter((s) => s.sprint?.id !== undefined).map((s) => [s.sprint!.id!, s.sprint!])).values(),
  ];
  return [...list].sort(
    (a, b) => (a.startDate ?? "").localeCompare(b.startDate ?? "") || (a.id ?? 0) - (b.id ?? 0),
  );
}

export function storiesOfSprint(stories: Story[], sprintId: number): Story[] {
  return stories.filter((s) => s.sprint?.id === sprintId);
}

export function statusCounts(stories: Story[]): Record<StoryStatusKey, number> & { total: number } {
  const counts = { TODO: 0, IN_PROGRESS: 0, DONE: 0, NONE: 0, total: stories.length };
  for (const s of stories) counts[s.status ?? "NONE"]++;
  return counts;
}

export type VelocityPoint = { sprintId: number; name: string; done: number; total: number };

/**
 * Vélocité = nombre de user stories au statut DONE dans chaque sprint.
 * L'API n'a pas de points d'estimation ni de date de fin de story : on compte
 * des stories, selon leur statut actuel.
 */
export function velocity(sprints: Sprint[], stories: Story[]): VelocityPoint[] {
  return sprints.map((sp) => {
    const own = storiesOfSprint(stories, sp.id!);
    return {
      sprintId: sp.id!,
      name: sp.name || `Sprint #${sp.id}`,
      done: own.filter((s) => s.status === "DONE").length,
      total: own.length,
    };
  });
}
