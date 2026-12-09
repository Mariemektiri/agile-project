import { describe, expect, it } from "vitest";
import {
  backlogOfSprint,
  columnOf,
  currentSprint,
  groupByStatus,
  replaceTask,
  sprintDays,
  sprintsFromTasks,
  taskProgress,
  tasksOfSprint,
  todayIso,
  withTaskStatus,
  type Sprint,
  type Task,
} from "../sprint";

const s1: Sprint = { id: 1, name: "S1", startDate: "2026-11-23", endDate: "2026-12-06" };
const s2: Sprint = { id: 2, name: "S2", startDate: "2026-12-07", endDate: "2026-12-20" };
const s3: Sprint = { id: 3, name: "S3", startDate: "2026-12-08", endDate: "2026-12-21" };

describe("currentSprint", () => {
  it("retient le sprint dont les dates encadrent aujourd'hui (bornes incluses)", () => {
    expect(currentSprint([s1, s2], "2026-12-07")?.id).toBe(2);
    expect(currentSprint([s1, s2], "2026-12-06")?.id).toBe(1);
  });
  it("en cas de chevauchement, le plus récent", () => {
    expect(currentSprint([s1, s2, s3], "2026-12-09")?.id).toBe(3);
  });
  it("aucun sprint en cours", () => {
    expect(currentSprint([s1], "2027-01-10")).toBeNull();
    expect(currentSprint([{ id: 9, name: "sans dates" }], "2026-12-09")).toBeNull();
  });
});

describe("todayIso", () => {
  it("formate en AAAA-MM-JJ local", () => {
    expect(todayIso(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});

describe("tâches du sprint", () => {
  const tasks: Task[] = [
    { id: 1, title: "A", status: "DONE", sprintBacklog: { id: 10, sprint: s2 } },
    { id: 2, title: "B", status: "IN_PROGRESS", userStory: { id: 5, priority: 0, sprint: s2 } },
    { id: 3, title: "C", sprintBacklog: { id: 10, sprint: s2 } },
    { id: 4, title: "D", status: "TODO", userStory: { id: 6, priority: 0, sprint: s1 } },
    { id: 5, title: "E", status: "TODO" },
  ];

  it("rattache une tâche via son sprint backlog ou sa user story", () => {
    expect(tasksOfSprint(tasks, 2).map((t) => t.id)).toEqual([1, 2, 3]);
  });

  it("déduit les sprints depuis les tâches (rôle DEV)", () => {
    expect(sprintsFromTasks(tasks).map((s) => s.id).sort()).toEqual([1, 2]);
  });

  it("une tâche sans statut va dans « À faire »", () => {
    expect(columnOf(tasks[2])).toBe("TODO");
    const cols = groupByStatus(tasksOfSprint(tasks, 2));
    expect(cols.TODO.map((t) => t.id)).toEqual([3]);
    expect(cols.IN_PROGRESS.map((t) => t.id)).toEqual([2]);
    expect(cols.DONE.map((t) => t.id)).toEqual([1]);
  });

  it("avancement : part des tâches terminées", () => {
    expect(taskProgress(tasksOfSprint(tasks, 2))).toEqual({ done: 1, inProgress: 1, total: 3, percent: 33 });
    expect(taskProgress([])).toEqual({ done: 0, inProgress: 0, total: 0, percent: 0 });
  });

  it("changement de statut optimiste puis réponse de l'API", () => {
    const moved = withTaskStatus(tasks, 3, "IN_PROGRESS");
    expect(moved.find((t) => t.id === 3)?.status).toBe("IN_PROGRESS");
    expect(tasks.find((t) => t.id === 3)?.status).toBeUndefined();
    expect(replaceTask(moved, { id: 3, title: "C", status: "DONE" }).find((t) => t.id === 3)?.status).toBe("DONE");
  });
});

describe("sprintDays", () => {
  it("jours écoulés sur la durée, bornés", () => {
    expect(sprintDays(s2, "2026-12-09")).toEqual({ elapsed: 3, total: 14 });
    expect(sprintDays(s2, "2026-12-01")).toEqual({ elapsed: 0, total: 14 });
    expect(sprintDays(s2, "2027-01-01")).toEqual({ elapsed: 14, total: 14 });
  });
});

describe("backlogOfSprint", () => {
  it("trouve le sprint backlog d'un sprint", () => {
    expect(backlogOfSprint([{ id: 4, sprint: s1 }, { id: 5, sprint: s2 }], 2)?.id).toBe(5);
    expect(backlogOfSprint([], 2)).toBeUndefined();
  });
});
