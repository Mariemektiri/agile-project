import type { components } from "./api";

export type Sprint = components["schemas"]["Sprint"];
export type SprintBacklog = components["schemas"]["SprintBacklog"];
export type Task = components["schemas"]["Task"];
export type Story = components["schemas"]["UserStory"];

export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const COLUMN_LABELS: Record<TaskStatus, string> = {
  TODO: "À faire",
  IN_PROGRESS: "En cours",
  DONE: "Terminé",
};

/** Date du jour au format des LocalDate de l'API (AAAA-MM-JJ), en heure locale. */
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isRunning(sprint: Sprint, today: string): boolean {
  return !!sprint.startDate && !!sprint.endDate && sprint.startDate <= today && today <= sprint.endDate;
}

/**
 * Sprint en cours : celui dont les dates encadrent aujourd'hui. L'API autorise
 * des sprints qui se chevauchent : on retient alors le plus récent (début le plus tardif, puis id).
 */
export function currentSprint(sprints: Sprint[], today: string): Sprint | null {
  const running = sprints.filter((s) => isRunning(s, today));
  running.sort((a, b) => (b.startDate ?? "").localeCompare(a.startDate ?? "") || (b.id ?? 0) - (a.id ?? 0));
  return running[0] ?? null;
}

/** Sprint d'une tâche : via son sprint backlog, sinon via sa user story. */
export function sprintOfTask(task: Task): Sprint | undefined {
  return task.sprintBacklog?.sprint ?? task.userStory?.sprint;
}

/**
 * Le rôle DEV n'a pas accès à /api/sprints : on déduit les sprints des tâches,
 * dont le JSON embarque le sprint (dates comprises).
 */
export function sprintsFromTasks(tasks: Task[]): Sprint[] {
  const byId = new Map<number, Sprint>();
  for (const t of tasks) {
    const s = sprintOfTask(t);
    if (s?.id !== undefined) byId.set(s.id, s);
  }
  return [...byId.values()];
}

export function tasksOfSprint(tasks: Task[], sprintId: number): Task[] {
  return tasks.filter((t) => sprintOfTask(t)?.id === sprintId);
}

/** Une tâche sans statut (créée sans) est affichée dans « À faire ». */
export function columnOf(task: Task): TaskStatus {
  return task.status ?? "TODO";
}

export function groupByStatus(tasks: Task[]): Record<TaskStatus, Task[]> {
  const columns: Record<TaskStatus, Task[]> = { TODO: [], IN_PROGRESS: [], DONE: [] };
  for (const t of tasks) columns[columnOf(t)].push(t);
  for (const status of TASK_STATUSES) columns[status].sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  return columns;
}

export type Progress = { done: number; inProgress: number; total: number; percent: number };

export function taskProgress(tasks: Task[]): Progress {
  const done = tasks.filter((t) => columnOf(t) === "DONE").length;
  const inProgress = tasks.filter((t) => columnOf(t) === "IN_PROGRESS").length;
  return { done, inProgress, total: tasks.length, percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}

/** Jours écoulés / durée totale du sprint (bornes incluses). */
export function sprintDays(sprint: Sprint, today: string): { elapsed: number; total: number } {
  const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;
  const start = day(sprint.startDate!);
  const total = day(sprint.endDate!) - start + 1;
  return { total, elapsed: Math.min(total, Math.max(0, day(today) - start + 1)) };
}

export function withTaskStatus(tasks: Task[], id: number, status: TaskStatus): Task[] {
  return tasks.map((t) => (t.id === id ? { ...t, status } : t));
}

export function replaceTask(tasks: Task[], task: Task): Task[] {
  return tasks.map((t) => (t.id === task.id ? { ...t, ...task } : t));
}

export function backlogOfSprint(backlogs: SprintBacklog[], sprintId: number): SprintBacklog | undefined {
  return backlogs.find((b) => b.sprint?.id === sprintId);
}
