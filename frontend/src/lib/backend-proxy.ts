import { readValidSession } from "./session";

/** Seuls les chemins de l'API métier sont relayés (pas l'actuator, pas Swagger). */
export function buildUpstreamUrl(apiUrl: string, segments: string[], search: string): string | null {
  if (segments[0] !== "api" || segments.some((s) => s === ".." || s === ".")) return null;
  return `${apiUrl}/${segments.map(encodeURIComponent).join("/")}${search}`;
}

/**
 * Délai maximal d'attente de l'API avant de répondre 504. Large : un hébergement
 * gratuit met l'API en veille, et le premier appel attend son redémarrage.
 */
export const UPSTREAM_TIMEOUT_MS = 50_000;

function json(status: number, body: unknown): Response {
  return Response.json(body, { status });
}

/**
 * Relaie une requête du navigateur vers l'API en ajoutant le JWT du cookie.
 * Répond 401 lui-même si la session est absente ou expirée, sans appeler l'API
 * (qui répondrait 401 aussi).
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

/**
 * Réveille l'API et indique si elle est prête. L'appel passe par le serveur Next, sans
 * session. Hors production, la santé est servie sur un autre port : l'API répond alors
 * 404 ici, ce qui prouve quand même qu'elle est démarrée.
 */
export async function checkApiReady(
  apiUrl: string,
  fetchImpl: (url: string, init: RequestInit) => Promise<Response> = fetch,
  timeoutMs: number = UPSTREAM_TIMEOUT_MS,
): Promise<Response> {
  try {
    const { status } = await fetchImpl(`${apiUrl}/actuator/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (status < 500) return json(200, { ready: true });
  } catch {
    // API injoignable ou trop lente : même réponse que pour une erreur 5xx
  }
  return json(503, { ready: false });
}
