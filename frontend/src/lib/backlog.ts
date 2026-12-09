import type { components } from "./api";
import { MOSCOW_PRIORITIES, STORY_STATUSES } from "./schemas";

export type Story = components["schemas"]["UserStory"];
export type Moscow = (typeof MOSCOW_PRIORITIES)[number];
export type Status = (typeof STORY_STATUSES)[number];

/** Priorité numérique fixée par l'API pour chaque MoSCoW (classes *PriorityStrategy). */
export const MOSCOW_PRIORITY_VALUE: Record<Moscow, number> = { MUST: 1, SHOULD: 2, COULD: 3, WONT: 4 };

export type BacklogFilters = {
  search: string;
  status: "" | Status;
  /** "" = toutes, "NONE" = MoSCoW non définie */
  moscow: "" | Moscow | "NONE";
  /** "" = tous, "NONE" = sans epic, sinon id de l'epic */
  epic: string;
};

export const EMPTY_FILTERS: BacklogFilters = { search: "", status: "", moscow: "", epic: "" };

export const SORT_KEYS = ["rank", "title", "status", "moscow"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export const SORT_LABELS: Record<SortKey, string> = {
  rank: "Ordre du backlog (priorité)",
  title: "Titre",
  status: "Statut",
  moscow: "MoSCoW",
};

/**
 * Ordre du backlog : priorité croissante. Une priorité 0 (valeur par défaut de
 * l'API, jamais définie) passe après les autres. Égalité : id croissant.
 */
export function compareRank(a: Story, b: Story): number {
  const pa = a.priority && a.priority > 0 ? a.priority : Number.MAX_SAFE_INTEGER;
  const pb = b.priority && b.priority > 0 ? b.priority : Number.MAX_SAFE_INTEGER;
  return pa - pb || (a.id ?? 0) - (b.id ?? 0);
}

const normalize = (s: string | undefined) =>
  (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function filterStories(stories: Story[], f: BacklogFilters): Story[] {
  const query = normalize(f.search.trim());
  return stories.filter((s) => {
    if (f.status && s.status !== f.status) return false;
    if (f.moscow === "NONE" ? !!s.moscowPriority : f.moscow && s.moscowPriority !== f.moscow) return false;
    if (f.epic === "NONE" ? !!s.epic?.id : f.epic && String(s.epic?.id) !== f.epic) return false;
    if (query) {
      const haystack = normalize(`${s.title} ${s.description} ${s.acceptanceCriteria}`);
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

const indexOrLast = <T,>(values: readonly T[], v: T | undefined) =>
  v === undefined ? values.length : values.indexOf(v);

export function sortStories(stories: Story[], key: SortKey): Story[] {
  const copy = [...stories];
  switch (key) {
    case "rank":
      return copy.sort(compareRank);
    case "title":
      return copy.sort((a, b) => (a.title ?? "").localeCompare(b.title ?? "", "fr") || compareRank(a, b));
    case "status":
      return copy.sort(
        (a, b) => indexOrLast(STORY_STATUSES, a.status) - indexOrLast(STORY_STATUSES, b.status) || compareRank(a, b),
      );
    case "moscow":
      return copy.sort(
        (a, b) =>
          indexOrLast(MOSCOW_PRIORITIES, a.moscowPriority) - indexOrLast(MOSCOW_PRIORITIES, b.moscowPriority) ||
          compareRank(a, b),
      );
  }
}

/** Le glisser-déposer n'a de sens que sur la liste complète, dans l'ordre du backlog. */
export function canReorderView(filters: BacklogFilters, sort: SortKey): boolean {
  return sort === "rank" && filters.search.trim() === "" && !filters.status && !filters.moscow && !filters.epic;
}

export type PriorityUpdate = { id: number; priority: number; previous: number };

/**
 * Déplace une story puis renumérote tout le backlog 1..n.
 * Ne renvoie que les stories dont la priorité change (un appel API chacune :
 * l'API n'a pas d'endpoint de mise à jour groupée).
 */
export function reorder(
  ranked: Story[],
  activeId: number,
  overId: number,
): { next: Story[]; updates: PriorityUpdate[] } {
  const from = ranked.findIndex((s) => s.id === activeId);
  const to = ranked.findIndex((s) => s.id === overId);
  if (from < 0 || to < 0 || from === to) return { next: ranked, updates: [] };
  const moved = [...ranked];
  const [item] = moved.splice(from, 1);
  moved.splice(to, 0, item);
  const updates: PriorityUpdate[] = [];
  const next = moved.map((s, i) => {
    const priority = i + 1;
    if (s.priority === priority) return s;
    updates.push({ id: s.id!, priority, previous: s.priority ?? 0 });
    return { ...s, priority };
  });
  return { next, updates };
}

/** Mise à jour optimiste : ce que l'API fera (MoSCoW + priorité associée). */
export function withMoscow(stories: Story[], id: number, moscow: Moscow): Story[] {
  return stories.map((s) =>
    s.id === id ? { ...s, moscowPriority: moscow, priority: MOSCOW_PRIORITY_VALUE[moscow] } : s,
  );
}

export function replaceStory(stories: Story[], story: Story): Story[] {
  return stories.map((s) => (s.id === story.id ? story : s));
}
