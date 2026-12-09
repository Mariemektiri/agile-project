import { describe, expect, it } from "vitest";
import { dashboardSprints, statusCounts, storiesOfSprint, velocity } from "../dashboard";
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
