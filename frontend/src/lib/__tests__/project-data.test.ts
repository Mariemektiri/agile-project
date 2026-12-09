import { describe, expect, it } from "vitest";
import { filterProject } from "../../app/(app)/projects/[id]/project-data";

describe("filterProject", () => {
  it("ne garde que les epics et user stories du projet", () => {
    const project = { id: 1, name: "P1" };
    const epics = [
      { id: 10, title: "E1", productBacklog: { id: 1 } },
      { id: 11, title: "E2", productBacklog: { id: 2 } },
      { id: 12, title: "E3" },
    ];
    const stories = [
      { id: 100, title: "S1", priority: 0, productBacklog: { id: 1 }, epic: { id: 10 } },
      { id: 101, title: "S2", priority: 0, productBacklog: { id: 2 } },
      { id: 102, title: "S3", priority: 0 },
    ];
    const result = filterProject(project, epics, stories);
    expect(result.epics.map((e) => e.id)).toEqual([10]);
    expect(result.stories.map((s) => s.id)).toEqual([100]);
  });
});
