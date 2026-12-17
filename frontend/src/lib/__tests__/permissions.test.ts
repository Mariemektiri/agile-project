import { describe, expect, it } from "vitest";
import { can, canEditStory } from "../permissions";

describe("permissions (règles de l'API)", () => {
  it.each([
    ["PO", true],
    ["SCRUM_MASTER", true],
    ["DEV", false],
  ] as const)("%s voit les projets : %s", (role, expected) => {
    expect(can(role, "viewProjects")).toBe(expected);
  });

  it("seul le PO crée projets, epics et user stories", () => {
    for (const action of ["createProject", "createEpic", "createStory", "generateStories"] as const) {
      expect(can("PO", action)).toBe(true);
      expect(can("SCRUM_MASTER", action)).toBe(false);
      expect(can("DEV", action)).toBe(false);
    }
  });

  it("le PO gère les priorités, le Scrum Master le statut", () => {
    expect(can("PO", "changeStoryPriority")).toBe(true);
    expect(can("PO", "changeStoryStatus")).toBe(false);
    expect(can("SCRUM_MASTER", "changeStoryStatus")).toBe(true);
    expect(can("SCRUM_MASTER", "changeStoryPriority")).toBe(false);
  });

  it("modifier une story : PO ou Scrum Master, jamais DEV ni anonyme", () => {
    expect(canEditStory("PO")).toBe(true);
    expect(canEditStory("SCRUM_MASTER")).toBe(true);
    expect(canEditStory("DEV")).toBe(false);
    expect(canEditStory(null)).toBe(false);
  });
});
