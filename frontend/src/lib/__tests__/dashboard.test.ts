import { describe, expect, it } from "vitest";
import { burndownRows, burndownUnit, dashboardSprints, lastKnownDay, readBurndown, statusCounts, storiesOfSprint, velocity } from "../dashboard";
import type { Sprint, Story } from "../sprint";

const s1: Sprint = { id: 1, name: "S1", startDate: "2026-11-23", endDate: "2026-12-06" };
const s2: Sprint = { id: 2, name: "S2", startDate: "2026-12-07", endDate: "2026-12-20" };
const s3: Sprint = { id: 3, name: "S3", startDate: "2026-12-21", endDate: "2027-01-03" };
const st = (id: number, sprint: Sprint | undefined, status?: Story["status"]): Story => ({ id, title: `US${id}`, priority: 0, sprint, status });
const stories = [st(1, s1, "DONE"), st(2, s1, "DONE"), st(3, s1, "IN_PROGRESS"), st(4, s2, "TODO"), st(5, s2), st(6, undefined, "DONE")];

describe("dashboardSprints", () => {
  it("Scrum Master : liste de l'API triée par date, sprints vides compris", () => {
    expect(dashboardSprints([s3, s1, s2], stories).map((s) => s.id)).toEqual([1, 2, 3]);
  });
  it("PO : sprints déduits des stories (sans doublon)", () => {
    expect(dashboardSprints(null, stories).map((s) => s.id)).toEqual([1, 2]);
  });
});

describe("statusCounts", () => {
  it("compte par statut, stories sans statut à part", () => {
    expect(statusCounts(storiesOfSprint(stories, 2))).toEqual({ TODO: 1, IN_PROGRESS: 0, DONE: 0, NONE: 1, total: 2 });
    expect(statusCounts(storiesOfSprint(stories, 1))).toEqual({ TODO: 0, IN_PROGRESS: 1, DONE: 2, NONE: 0, total: 3 });
  });
});

describe("velocity", () => {
  it("stories DONE par sprint, stories hors sprint ignorées", () => {
    expect(velocity([s1, s2, s3], stories)).toEqual([
      { sprintId: 1, name: "S1", done: 2, total: 3 },
      { sprintId: 2, name: "S2", done: 0, total: 2 },
      { sprintId: 3, name: "S3", done: 0, total: 0 },
    ]);
  });
});

// Scénario de référence du backend (BurndownCalculatorTest), tel que renvoyé par l'API.
const referenceDto = {
  sprintId: 7,
  startDate: "2026-03-02",
  endDate: "2026-03-06",
  unit: "STORY_POINTS" as const,
  total: 11,
  excludedStoryIds: [5],
  days: [
    { date: "2026-03-02", remaining: 11, ideal: 11 },
    { date: "2026-03-03", remaining: 6, ideal: 8.25 },
    { date: "2026-03-04", remaining: 5, ideal: 5.5 },
    { date: "2026-03-05", remaining: 3, ideal: 2.75 },
    { date: "2026-03-06", remaining: null, ideal: 0 },
  ],
};

describe("readBurndown", () => {
  it("reprend la réponse de l'API telle quelle", () => {
    const b = readBurndown(referenceDto);
    expect(b).toMatchObject({ sprintId: 7, unit: "STORY_POINTS", total: 11, excludedStoryIds: [5] });
    expect(b.days.map((d) => d.remaining)).toEqual([11, 6, 5, 3, null]);
    expect(b.days.map((d) => d.ideal)).toEqual([11, 8.25, 5.5, 2.75, 0]);
  });
  it("champs absents : listes vides, unité en stories, jours incomplets ignorés (rien n'est inventé)", () => {
    const b = readBurndown({ days: [{ date: "2026-03-02", ideal: 2 }, { date: "2026-03-03" }, { ideal: 1 }] });
    expect(b.unit).toBe("STORIES");
    expect(b.excludedStoryIds).toEqual([]);
    expect(b.days).toEqual([{ date: "2026-03-02", remaining: null, ideal: 2 }]);
  });
});

describe("burndownRows / lastKnownDay / burndownUnit", () => {
  const b = readBurndown(referenceDto);
  it("libellé court jj/mm par jour", () => {
    expect(burndownRows(b).map((r) => r.label)).toEqual(["02/03", "03/03", "04/03", "05/03", "06/03"]);
  });
  it("dernier jour connu = dernier restant non vide", () => {
    expect(lastKnownDay(b)).toEqual({ date: "2026-03-05", remaining: 3, ideal: 2.75 });
  });
  it("sprint pas commencé : aucun jour connu", () => {
    expect(lastKnownDay(readBurndown({ ...referenceDto, days: [{ date: "2026-03-02", remaining: null, ideal: 3 }] }))).toBeUndefined();
  });
  it("accord de l'unité", () => {
    expect(burndownUnit("STORY_POINTS", 1)).toBe("point");
    expect(burndownUnit("STORY_POINTS", 2.75)).toBe("points");
    expect(burndownUnit("STORIES", 0)).toBe("story");
    expect(burndownUnit("STORIES", 3)).toBe("stories");
  });
});
