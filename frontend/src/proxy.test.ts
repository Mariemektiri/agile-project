import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";
import { fakeJwt, nowSeconds } from "./lib/__tests__/jwt";
import { SESSION_COOKIE } from "./lib/session";

function request(path: string, token?: string) {
  const headers = token ? { cookie: `${SESSION_COOKIE}=${token}` } : undefined;
  return new NextRequest(`http://front.test${path}`, { headers });
}

const valid = fakeJwt({ sub: "alice", role: "PO", exp: nowSeconds() + 3600 });
const expired = fakeJwt({ sub: "alice", role: "PO", exp: nowSeconds() - 1 });

describe("proxy (protection des pages)", () => {
  it("redirige vers /login sans cookie", () => {
    const res = proxy(request("/"));
    expect(res.headers.get("location")).toBe("http://front.test/login");
  });

  it("redirige vers /login et supprime le cookie si le jeton est expiré", () => {
    const res = proxy(request("/", expired));
    expect(res.headers.get("location")).toBe("http://front.test/login");
    expect(res.cookies.get(SESSION_COOKIE)?.value).toBe("");
  });

  it("laisse passer une session valide", () => {
    const res = proxy(request("/", valid));
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("renvoie vers l'accueil si l'utilisateur connecté ouvre /login", () => {
    expect(proxy(request("/login", valid)).headers.get("location")).toBe("http://front.test/");
  });

  it("efface le cookie sur /login?expired=1 même s'il semble valide (401 de l'API)", () => {
    const res = proxy(request("/login?expired=1", valid));
    expect(res.headers.get("location")).toBeNull();
    expect(res.cookies.get(SESSION_COOKIE)?.value).toBe("");
  });

  it("affiche /login sans session", () => {
    expect(proxy(request("/login")).headers.get("location")).toBeNull();
  });
});
