import { describe, expect, it, vi } from "vitest";
import { buildUpstreamUrl, checkApiReady, forwardToApi } from "../backend-proxy";
import { fakeJwt, nowSeconds } from "./jwt";

const API = "http://api.test";
const validToken = fakeJwt({ sub: "alice", role: "PO", exp: nowSeconds() + 3600 });

function upstream(status = 200, body = "[]") {
  return vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
    new Response(body, { status, headers: { "Content-Type": "application/json" } }),
  );
}

describe("buildUpstreamUrl", () => {
  it("relaie les chemins /api avec la query string", () => {
    expect(buildUpstreamUrl(API, ["api", "user-stories", "3"], "?x=1")).toBe(
      "http://api.test/api/user-stories/3?x=1",
    );
  });

  it.each([[["actuator", "prometheus"]], [["v3", "api-docs"]], [["api", "..", "actuator"]]])(
    "refuse %j",
    (segments) => {
      expect(buildUpstreamUrl(API, segments, "")).toBeNull();
    },
  );
});

describe("forwardToApi", () => {
  it("répond 401 sans appeler l'API si le cookie est absent", async () => {
    const fetchImpl = upstream();
    const res = await forwardToApi(new Request("http://front/backend/api/epics"), ["api", "epics"], undefined, API, fetchImpl);
    expect(res.status).toBe(401);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("répond 401 si le jeton est expiré", async () => {
    const expired = fakeJwt({ sub: "alice", role: "PO", exp: nowSeconds() - 10 });
    const fetchImpl = upstream();
    const res = await forwardToApi(new Request("http://front/backend/api/epics"), ["api", "epics"], expired, API, fetchImpl);
    expect(res.status).toBe(401);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("ajoute le Bearer et transmet méthode, corps et statut", async () => {
    const fetchImpl = upstream(201, '{"id":1}');
    const req = new Request("http://front/backend/api/epics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"title":"E1"}',
    });
    const res = await forwardToApi(req, ["api", "epics"], validToken, API, fetchImpl);

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("http://api.test/api/epics");
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"title":"E1"}');
    expect(new Headers(init.headers).get("Authorization")).toBe(`Bearer ${validToken}`);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: 1 });
  });

  it("répond 502 si l'API est injoignable", async () => {
    const fetchImpl = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => {
      throw new TypeError("fetch failed");
    });
    const res = await forwardToApi(new Request("http://front/backend/api/tasks"), ["api", "tasks"], validToken, API, fetchImpl);
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ error: "API_UNREACHABLE" });
  });

  it("répond 504 si l'API ne répond pas dans le délai", async () => {
    const fetchImpl = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    const res = await forwardToApi(new Request("http://front/backend/api/tasks"), ["api", "tasks"], validToken, API, fetchImpl, 20);
    expect(res.status).toBe(504);
    expect(await res.json()).toMatchObject({ error: "API_TIMEOUT" });
  });
});

describe("checkApiReady", () => {
  it.each([200, 404])("API démarrée (HTTP %i) : prête", async (status) => {
    const urls: string[] = [];
    const res = await checkApiReady("http://api", async (url) => {
      urls.push(url);
      return new Response(null, { status });
    });
    expect(res.status).toBe(200);
    expect(urls).toEqual(["http://api/actuator/health"]);
  });

  it("API en erreur ou injoignable : 503, sans détail technique", async () => {
    const failing = await checkApiReady("http://api", async () => new Response("secret", { status: 503 }));
    const unreachable = await checkApiReady("http://api", async () => {
      throw new TypeError("fetch failed");
    });
    for (const res of [failing, unreachable]) {
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ ready: false });
    }
  });
});
