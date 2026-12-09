import { readValidSession } from "./session";

/** Seuls les chemins de l'API métier sont relayés (pas l'actuator, pas Swagger). */
export function buildUpstreamUrl(apiUrl: string, segments: string[], search: string): string | null {
  if (segments[0] !== "api" || segments.some((s) => s === ".." || s === ".")) return null;
  return `${apiUrl}/${segments.map(encodeURIComponent).join("/")}${search}`;
}

/** Délai maximal d'attente de l'API avant de répondre 504. */
export const UPSTREAM_TIMEOUT_MS = 15_000;

function json(status: number, body: unknown): Response {
  return Response.json(body, { status });
}

/**
 * Relaie une requête du navigateur vers l'API en ajoutant le JWT du cookie.
 * Répond 401 lui-même si la session est absente ou expirée : l'API, elle,
 * répond 403 sans jeton et 500 avec un jeton expiré.
 */
export async function forwardToApi(
  request: Request,
  segments: string[],
  token: string | undefined,
  apiUrl: string,
  fetchImpl: (url: string, init: RequestInit) => Promise<Response> = fetch,
  timeoutMs: number = UPSTREAM_TIMEOUT_MS,
): Promise<Response> {
  const session = readValidSession(token);
  if (!session || !token) {
    return json(401, { error: "SESSION_EXPIRED", message: "Session absente ou expirée" });
  }
  const url = buildUpstreamUrl(apiUrl, segments, new URL(request.url).search);
  if (!url) {
    return json(404, { error: "NOT_FOUND", message: "Chemin non relayé" });
  }

  const headers = new Headers({ Authorization: `Bearer ${token}` });
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  headers.set("Accept", request.headers.get("accept") ?? "application/json");

  const hasBody = !["GET", "HEAD"].includes(request.method);
  let upstream: Response;
  try {
    upstream = await fetchImpl(url, {
      method: request.method,
      headers,
      body: hasBody ? await request.text() : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    // API arrêtée, port-forward coupé, DNS… : erreur réseau explicite pour le client
    if (e instanceof DOMException && e.name === "TimeoutError") {
      return json(504, { error: "API_TIMEOUT", message: "L'API n'a pas répondu à temps" });
    }
    return json(502, { error: "API_UNREACHABLE", message: "API injoignable" });
  }

  const responseHeaders = new Headers();
  const upstreamType = upstream.headers.get("content-type");
  if (upstreamType) responseHeaders.set("Content-Type", upstreamType);
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}
