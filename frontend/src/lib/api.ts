import createClient, { type Middleware } from "openapi-fetch";
import type { paths } from "./api-schema";

export type { paths, components } from "./api-schema";

/** Préfixe de la route Next qui relaie les appels vers l'API en ajoutant le JWT. */
export const BACKEND_PROXY_PATH = "/backend";

/**
 * URL de l'API (sans slash final), utilisée uniquement côté serveur.
 * API_URL est lue au démarrage du serveur : une même image Docker sert en
 * compose comme en Kubernetes. NEXT_PUBLIC_API_URL, l'ancien nom, reste lu
 * en repli, mais Next fige sa valeur au moment du build.
 */
export function getApiUrl(): string {
  const url = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL;
  if (!url) {
    throw new Error("API_URL n'est pas défini (voir .env.example).");
  }
  return url.replace(/\/+$/, "");
}

type ClientOptions = {
  baseUrl: string;
  /** JWT ajouté en en-tête Authorization (appels côté serveur). */
  token?: string;
  /** Appelé quand l'API ou le relais répond 401. */
  onUnauthorized?: () => void;
  fetch?: typeof fetch;
};

export function authMiddleware(token: string): Middleware {
  return {
    onRequest({ request }) {
      request.headers.set("Authorization", `Bearer ${token}`);
      return request;
    },
  };
}

export function unauthorizedMiddleware(onUnauthorized: () => void): Middleware {
  return {
    onResponse({ response }) {
      if (response.status === 401) onUnauthorized();
      return response;
    },
  };
}

export function createApiClient({ baseUrl, token, onUnauthorized, fetch: customFetch }: ClientOptions) {
  const client = createClient<paths>({ baseUrl, ...(customFetch ? { fetch: customFetch } : {}) });
  if (token) client.use(authMiddleware(token));
  if (onUnauthorized) client.use(unauthorizedMiddleware(onUnauthorized));
  return client;
}

export function redirectToLogin(): void {
  // Navigation complète voulue : appelée depuis un middleware fetch, hors du rendu
  // React (pas de routeur disponible), et elle vide l'état client de la session expirée.
  if (typeof window !== "undefined") {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login?expired=1";
  }
}

/**
 * Client à utiliser dans les composants client.
 * Le jeton est stocké dans un cookie httpOnly, illisible en JavaScript :
 * les requêtes passent par /backend, qui ajoute "Authorization: Bearer <jwt>"
 * avant de les transmettre à API_URL.
 * En cas de 401 (session absente ou expirée), redirection vers /login.
 */
export const api = createApiClient({
  baseUrl: BACKEND_PROXY_PATH,
  onUnauthorized: redirectToLogin,
});

/** Client à utiliser côté serveur, avec le jeton de la session. */
export function createServerApi(token: string) {
  return createApiClient({ baseUrl: getApiUrl(), token });
}
