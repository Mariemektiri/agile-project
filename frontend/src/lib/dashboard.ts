import type { components } from "./api-schema";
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

export type BurndownDto = components["schemas"]["BurndownDTO"];
export type BurndownUnit = "STORY_POINTS" | "STORIES";
export type BurndownDay = { date: string; remaining: number | null; ideal: number };
export type Burndown = {
  sprintId: number;
  unit: BurndownUnit;
  total: number;
  excludedStoryIds: number[];
  days: BurndownDay[];
};
export type BurndownRow = BurndownDay & { label: string };

/**
 * Réponse de GET /api/sprints/{id}/burndown, champs garantis. Le contrat OpenAPI les déclare
 * facultatifs ; un jour sans date ou sans ligne idéale est ignoré plutôt que complété.
 */
export function readBurndown(dto: BurndownDto): Burndown {
  return {
    sprintId: dto.sprintId ?? 0,
    unit: dto.unit === "STORY_POINTS" ? "STORY_POINTS" : "STORIES",
    total: dto.total ?? 0,
    excludedStoryIds: dto.excludedStoryIds ?? [],
    days: (dto.days ?? [])
      .filter((d): d is typeof d & { date: string; ideal: number } => !!d.date && typeof d.ideal === "number")
      .map((d) => ({ date: d.date, remaining: d.remaining ?? null, ideal: d.ideal })),
  };
}

/** Lignes du graphique : une par jour du sprint ; remaining reste vide pour les jours futurs. */
export function burndownRows(burndown: Burndown): BurndownRow[] {
  return burndown.days.map((d) => ({ ...d, label: `${d.date.slice(8, 10)}/${d.date.slice(5, 7)}` }));
}

/** Unité renvoyée par l'API, accordée au nombre. */
export function burndownUnit(unit: BurndownUnit, value: number): string {
  const plural = Math.abs(value) > 1;
  return unit === "STORY_POINTS" ? `point${plural ? "s" : ""}` : `stor${plural ? "ies" : "y"}`;
}

/** Dernier jour pour lequel l'API donne un restant réel (aujourd'hui ou la fin du sprint). */
export function lastKnownDay(burndown: Burndown): (BurndownDay & { remaining: number }) | undefined {
  return burndown.days.filter((d): d is BurndownDay & { remaining: number } => d.remaining !== null).at(-1);
}
