import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { readValidSession, SESSION_COOKIE, type Session } from "./session";

/** Options du cookie de session : httpOnly, donc inaccessible au JavaScript du navigateur. */
export function sessionCookieOptions(session: Session) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: new Date(session.expiresAt * 1000),
  };
}

export async function getSession(): Promise<Session | null> {
  // La validité dépend de l'heure (Date.now) : rendu à la requête, jamais au prérendu.
  await connection();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return readValidSession(token);
}
