"use client";

import { createContext, use, type ReactNode } from "react";
import type { Session } from "@/lib/session";

const SessionContext = createContext<Promise<Session | null> | null>(null);

export function SessionProvider({
  sessionPromise,
  children,
}: {
  sessionPromise: Promise<Session | null>;
  children: ReactNode;
}) {
  return <SessionContext value={sessionPromise}>{children}</SessionContext>;
}

/** Session courante (nom et rôle). À utiliser sous un <Suspense>. */
export function useSession(): Session | null {
  const promise = use(SessionContext);
  if (!promise) throw new Error("useSession doit être utilisé dans un SessionProvider");
  return use(promise);
}
