"use client";

import { api, type components } from "@/lib/api";

export type Project = components["schemas"]["ProductBacklog"];
export type Epic = components["schemas"]["Epic"];
export type UserStory = components["schemas"]["UserStory"];

export type ProjectDetail = { project: Project; epics: Epic[]; stories: UserStory[] };

/**
 * L'API n'a pas d'endpoint « epics d'un backlog » : on charge les listes
 * complètes et on filtre sur productBacklog.id.
 */
export async function loadProjectDetail(id: number) {
  const [project, epics, stories] = await Promise.all([
    api.GET("/api/product-backlogs/{id}", { params: { path: { id } } }),
    api.GET("/api/epics"),
    api.GET("/api/user-stories"),
  ]);
  const failed = [project, epics, stories].find((r) => !r.response.ok);
  if (failed) return { data: undefined, error: failed.error, response: failed.response };
  return {
    data: filterProject(project.data!, epics.data ?? [], stories.data ?? []),
    error: undefined,
    response: project.response,
  };
}

export function filterProject(project: Project, epics: Epic[], stories: UserStory[]): ProjectDetail {
  return {
    project,
    epics: epics.filter((e) => e.productBacklog?.id === project.id),
    stories: stories.filter((s) => s.productBacklog?.id === project.id),
  };
}
