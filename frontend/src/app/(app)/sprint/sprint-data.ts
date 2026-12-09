"use client";

import { api } from "@/lib/api";
import type { Role } from "@/lib/session";
import { sprintsFromTasks, type Sprint, type SprintBacklog, type Task } from "@/lib/sprint";

export type SprintData = { sprints: Sprint[]; backlogs: SprintBacklog[]; tasks: Task[] };

type Result<T> = { data?: T; error?: unknown; response: Response };

/**
 * Scrum Master : sprints, sprint backlogs et tâches.
 * DEV : uniquement les tâches (l'API lui refuse /api/sprints et /api/sprint-backlogs) ;
 * les sprints sont déduits du JSON des tâches.
 */
export async function loadSprintData(role: Role): Promise<Result<SprintData>> {
  if (role === "DEV") {
    const tasks = await api.GET("/api/tasks");
    if (!tasks.data) return { error: tasks.error, response: tasks.response };
    return { data: { sprints: sprintsFromTasks(tasks.data), backlogs: [], tasks: tasks.data }, response: tasks.response };
  }
  const [sprints, backlogs, tasks] = await Promise.all([
    api.GET("/api/sprints"),
    api.GET("/api/sprint-backlogs"),
    api.GET("/api/tasks"),
  ]);
  const failed = [sprints, backlogs, tasks].find((r) => !r.response.ok);
  if (failed) return { error: failed.error, response: failed.response };
  return {
    data: { sprints: sprints.data ?? [], backlogs: backlogs.data ?? [], tasks: tasks.data ?? [] },
    response: tasks.response,
  };
}
