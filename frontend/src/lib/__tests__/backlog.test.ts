import { describe, expect, it } from "vitest";
import {
  canReorderView,
  EMPTY_FILTERS,
  filterStories,
  reorder,
  replaceStory,
  sortStories,
  withMoscow,
  type Story,
} from "../backlog";

const story = (id: number, extra: Partial<Story> = {}): Story => ({ id, title: `S${id}`, priority: 0, ...extra });

const stories: Story[] = [
  story(1, { title: "Connexion", priority: 2, status: "TODO", moscowPriority: "SHOULD", epic: { id: 10 } }),
  story(2, { title: "Déconnexion", priority: 1, status: "DONE", moscowPriority: "MUST" }),
  story(3, { title: "Export CSV", priority: 0, status: "IN_PROGRESS", description: "Données élève" }),
  story(4, { title: "Annuaire", priority: 2, status: "TODO", epic: { id: 11 } }),
];
const ids = (list: Story[]) => list.map((s) => s.id);

describe("sortStories", () => {
  it("ordre du backlog : priorité croissante, 0 à la fin, égalité par id", () => {
    expect(ids(sortStories(stories, "rank"))).toEqual([2, 1, 4, 3]);
  });
  it("titre (ordre français)", () => {
    expect(ids(sortStories(stories, "title"))).toEqual([4, 1, 2, 3]);
  });
  it("statut puis MoSCoW, valeurs absentes en dernier", () => {
    expect(ids(sortStories(stories, "status"))).toEqual([1, 4, 3, 2]);
    expect(ids(sortStories(stories, "moscow"))).toEqual([2, 1, 4, 3]);
  });
  it("ne modifie pas la liste d'origine", () => {
    sortStories(stories, "title");
    expect(ids(stories)).toEqual([1, 2, 3, 4]);
  });
});

describe("filterStories", () => {
  it("par statut, MoSCoW et epic", () => {
    expect(ids(filterStories(stories, { ...EMPTY_FILTERS, status: "TODO" }))).toEqual([1, 4]);
    expect(ids(filterStories(stories, { ...EMPTY_FILTERS, moscow: "MUST" }))).toEqual([2]);
    expect(ids(filterStories(stories, { ...EMPTY_FILTERS, moscow: "NONE" }))).toEqual([3, 4]);
    expect(ids(filterStories(stories, { ...EMPTY_FILTERS, epic: "10" }))).toEqual([1]);
    expect(ids(filterStories(stories, { ...EMPTY_FILTERS, epic: "NONE" }))).toEqual([2, 3]);
  });
  it("recherche sans tenir compte de la casse ni des accents, dans titre et description", () => {
    expect(ids(filterStories(stories, { ...EMPTY_FILTERS, search: "deconnexion" }))).toEqual([2]);
    expect(ids(filterStories(stories, { ...EMPTY_FILTERS, search: "ELEVE" }))).toEqual([3]);
  });
  it("combine les filtres", () => {
    expect(ids(filterStories(stories, { ...EMPTY_FILTERS, status: "TODO", search: "conn" }))).toEqual([1]);
  });
});

describe("canReorderView", () => {
  it("uniquement en ordre du backlog sans filtre", () => {
    expect(canReorderView(EMPTY_FILTERS, "rank")).toBe(true);
    expect(canReorderView(EMPTY_FILTERS, "title")).toBe(false);
    expect(canReorderView({ ...EMPTY_FILTERS, search: "x" }, "rank")).toBe(false);
    expect(canReorderView({ ...EMPTY_FILTERS, epic: "NONE" }, "rank")).toBe(false);
  });
});

describe("reorder", () => {
  const ranked = sortStories(stories, "rank"); // 2(1), 1(2), 4(2), 3(0)

  it("déplace et renumérote 1..n, en n'envoyant que les priorités modifiées", () => {
    const { next, updates } = reorder(ranked, 3, 2);
    expect(ids(next)).toEqual([3, 2, 1, 4]);
    expect(next.map((s) => s.priority)).toEqual([1, 2, 3, 4]);
    expect(updates).toEqual([
      { id: 3, priority: 1, previous: 0 },
      { id: 2, priority: 2, previous: 1 },
      { id: 1, priority: 3, previous: 2 },
      { id: 4, priority: 4, previous: 2 },
    ]);
  });

  it("n'envoie pas les stories dont la priorité ne change pas", () => {
    // 4 passe derrière 3 : 2 et 1 gardent les priorités 1 et 2
    const { next, updates } = reorder(ranked, 4, 3);
    expect(ids(next)).toEqual([2, 1, 3, 4]);
    expect(updates).toEqual([
      { id: 3, priority: 3, previous: 0 },
      { id: 4, priority: 4, previous: 2 },
    ]);
  });

  it("sans effet si la story ne bouge pas", () => {
    expect(reorder(ranked, 1, 1)).toEqual({ next: ranked, updates: [] });
  });
});

describe("withMoscow / replaceStory", () => {
  it("applique la MoSCoW et la priorité que fixera l'API", () => {
    const next = withMoscow(stories, 3, "COULD");
    expect(next.find((s) => s.id === 3)).toMatchObject({ moscowPriority: "COULD", priority: 3 });
    expect(stories.find((s) => s.id === 3)?.moscowPriority).toBeUndefined();
  });
  it("remplace une story par la réponse de l'API", () => {
    expect(replaceStory(stories, story(2, { title: "Nouveau" }))[1].title).toBe("Nouveau");
  });
});
