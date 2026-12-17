import type { Role } from "./session";

/**
 * Droits par action, recopiés des règles réelles de l'API
 * (SecurityConfig + @PreAuthorize des contrôleurs). L'interface s'en sert
 * pour masquer les actions ; l'API reste seule juge et renvoie 403 sinon.
 */
export const PERMISSIONS = {
  // GET /api/product-backlogs, /api/epics, /api/user-stories : hasAnyRole('PO','SCRUM_MASTER')
  viewProjects: ["PO", "SCRUM_MASTER"],
  // POST /api/product-backlogs : hasRole('PO')
  createProject: ["PO"],
  // POST /api/epics : hasRole('PO')
  createEpic: ["PO"],
  // POST /api/user-stories : hasRole('PO')
  createStory: ["PO"],
  // POST /api/user-stories/generate : hasRole('PO')
  generateStories: ["PO"],
  // PUT /api/user-stories/{id}/priority et /moscow : hasRole('PO')
  changeStoryPriority: ["PO"],
  // PUT /api/user-stories/{id}/status : hasRole('SCRUM_MASTER')
  changeStoryStatus: ["SCRUM_MASTER"],
  // GET /api/tasks : hasAnyRole('DEV','SCRUM_MASTER')
  viewSprintBoard: ["SCRUM_MASTER", "DEV"],
  // /api/sprints/** : hasRole('SCRUM_MASTER') dans SecurityConfig (lecture comprise)
  // + POST /api/sprint-backlogs et PUT /api/user-stories/{id}/assign-to-sprint : hasRole('SCRUM_MASTER')
  manageSprint: ["SCRUM_MASTER"],
  // GET /api/user-stories : hasAnyRole('PO','SCRUM_MASTER') (le DEV n'y a pas accès)
  viewDashboard: ["PO", "SCRUM_MASTER"],
  // PUT /api/tasks/{id}/status : hasRole('DEV')
  changeTaskStatus: ["DEV"],
} as const satisfies Record<string, readonly Role[]>;

export type Action = keyof typeof PERMISSIONS;

export function can(role: Role | undefined | null, action: Action): boolean {
  return !!role && (PERMISSIONS[action] as readonly Role[]).includes(role);
}

/** Une user story est modifiable par le PO (priorités) ou le Scrum Master (statut). */
export function canEditStory(role: Role | undefined | null): boolean {
  return can(role, "changeStoryPriority") || can(role, "changeStoryStatus");
}
