// Lecture du JWT émis par l'API (claims : sub = username, role, exp).
// Le décodage ne vérifie PAS la signature : il sert uniquement à l'affichage
// et aux redirections. Chaque appel reste vérifié par l'API.

export const SESSION_COOKIE = "agile_session";

export const ROLES = ["PO", "SCRUM_MASTER", "DEV"] as const;
export type Role = (typeof ROLES)[number];

export type Session = {
  username: string;
  role: Role;
  /** Expiration en secondes depuis l'epoch (claim exp). */
  expiresAt: number;
};

export const ROLE_LABELS: Record<Role, string> = {
  PO: "Product Owner",
  SCRUM_MASTER: "Scrum Master",
  DEV: "Développeur",
};

function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Décode le payload du JWT. Retourne null si le jeton est mal formé. */
export function decodeSession(token: string | undefined | null): Session | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(decodeBase64Url(parts[1]));
    if (
      typeof payload?.sub !== "string" ||
      !ROLES.includes(payload.role) ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }
    return { username: payload.sub, role: payload.role, expiresAt: payload.exp };
  } catch {
    return null;
  }
}

export function isExpired(session: Session, nowMs: number = Date.now()): boolean {
  return session.expiresAt * 1000 <= nowMs;
}

/** Session décodée et non expirée, sinon null. */
export function readValidSession(
  token: string | undefined | null,
  nowMs: number = Date.now(),
): Session | null {
  const session = decodeSession(token);
  return session && !isExpired(session, nowMs) ? session : null;
}

/**
 * Attribut Secure du cookie de session. Actif en production, sauf si
 * COOKIE_SECURE vaut "false" : nécessaire quand l'interface est servie en
 * HTTP simple sur un autre hôte que localhost (Ingress minikube), car le
 * navigateur refuse alors un cookie Secure.
 */
export function isCookieSecure(env: { NODE_ENV?: string; COOKIE_SECURE?: string } = process.env): boolean {
  if (env.COOKIE_SECURE === "false") return false;
  if (env.COOKIE_SECURE === "true") return true;
  return env.NODE_ENV === "production";
}
