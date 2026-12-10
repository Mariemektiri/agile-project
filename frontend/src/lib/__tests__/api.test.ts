import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient, getApiUrl } from "../api";

function recordingFetch(status: number, body: unknown = []) {
  const calls: Request[] = [];
  const fn = vi.fn(async (input: Request) => {
    calls.push(input);
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

describe("createApiClient", () => {
  it("ajoute le JWT en en-tête Authorization", async () => {
    const { fn, calls } = recordingFetch(200);
    const client = createApiClient({ baseUrl: "http://api.test", token: "abc.def.ghi", fetch: fn });
    await client.GET("/api/product-backlogs");
    expect(calls[0].url).toBe("http://api.test/api/product-backlogs");
    expect(calls[0].headers.get("Authorization")).toBe("Bearer abc.def.ghi");
  });

  it("n'ajoute pas d'en-tête sans jeton", async () => {
    const { fn, calls } = recordingFetch(200);
    await createApiClient({ baseUrl: "http://api.test", fetch: fn }).GET("/api/epics");
    expect(calls[0].headers.get("Authorization")).toBeNull();
  });

  it("appelle onUnauthorized sur une réponse 401", async () => {
    const onUnauthorized = vi.fn();
    const { fn } = recordingFetch(401, { error: "SESSION_EXPIRED" });
    const client = createApiClient({ baseUrl: "http://api.test", onUnauthorized, fetch: fn });
    await client.GET("/api/epics");
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("n'appelle pas onUnauthorized sur un 403 (droits insuffisants)", async () => {
    const onUnauthorized = vi.fn();
    const { fn } = recordingFetch(403);
    await createApiClient({ baseUrl: "http://api.test", onUnauthorized, fetch: fn }).GET("/api/epics");
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});

describe("getApiUrl", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("lit API_URL et retire le slash final", () => {
    vi.stubEnv("API_URL", "http://agile-api/");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:18080");
    expect(getApiUrl()).toBe("http://agile-api");
  });

  it("se replie sur NEXT_PUBLIC_API_URL si API_URL est absente", () => {
    vi.stubEnv("API_URL", "");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:18080/");
    expect(getApiUrl()).toBe("http://localhost:18080");
  });

  it("échoue clairement si aucune variable n'est définie", () => {
    vi.stubEnv("API_URL", "");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    expect(() => getApiUrl()).toThrow(/API_URL/);
  });
});
