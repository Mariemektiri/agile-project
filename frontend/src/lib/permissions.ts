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
  // PUT /api/user-stories/{id}/priority et /moscow : hasRole('PO')
  changeStoryPriority: ["PO"],
  // PUT /api/user-stories/{id}/status : hasRole('SCRUM_MASTER')
  changeStoryStatus: ["SCRUM_MASTER"],
} as const satisfies Record<string, readonly Role[]>;

export type Action = keyof typeof PERMISSIONS;

export function can(role: Role | undefined | null, action: Action): boolean {
  return !!role && (PERMISSIONS[action] as readonly Role[]).includes(role);
}

/** Une user story est modifiable par le PO (priorités) ou le Scrum Master (statut). */
export function canEditStory(role: Role | undefined | null): boolean {
  return can(role, "changeStoryPriority") || can(role, "changeStoryStatus");
}
