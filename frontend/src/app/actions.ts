"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createApiClient, getApiUrl } from "@/lib/api";
import { sessionCookieOptions } from "@/lib/auth";
import { decodeSession, SESSION_COOKIE } from "@/lib/session";

export type LoginState = { error?: string; username?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) {
    return { error: "Renseignez le nom d'utilisateur et le mot de passe.", username };
  }

  let token: string | undefined;
  try {
    const client = createApiClient({ baseUrl: getApiUrl() });
    const { data, response } = await client.POST("/api/auth/login", {
      body: { username, password },
      parseAs: "text",
    });
    if (response.status === 401) {
      return { error: "Identifiants invalides.", username };
    }
    if (!response.ok || !data) {
      return { error: `Connexion impossible (HTTP ${response.status}).`, username };
    }
    token = data;
  } catch {
    return { error: "API injoignable. Vérifiez NEXT_PUBLIC_API_URL.", username };
  }

  const session = decodeSession(token);
  if (!session) {
    return { error: "Jeton reçu illisible.", username };
  }
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions(session));
  redirect("/");
}

export async function logout(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
