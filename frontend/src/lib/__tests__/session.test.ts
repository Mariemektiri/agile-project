import { describe, expect, it } from "vitest";
import { decodeSession, isExpired, readValidSession } from "../session";
import { fakeJwt, nowSeconds } from "./jwt";

describe("decodeSession", () => {
  it("lit sub, role et exp du JWT", () => {
    const exp = nowSeconds() + 3600;
    expect(decodeSession(fakeJwt({ sub: "alice", role: "PO", exp }))).toEqual({
      username: "alice",
      role: "PO",
      expiresAt: exp,
    });
  });

  it("décode les caractères non ASCII du nom", () => {
    const token = fakeJwt({ sub: "Hélène", role: "DEV", exp: nowSeconds() + 60 });
    expect(decodeSession(token)?.username).toBe("Hélène");
  });

  it.each([
    ["absent", undefined],
    ["vide", ""],
    ["mal formé", "pas-un-jwt"],
    ["payload non JSON", "a.b.c"],
    ["rôle inconnu", fakeJwt({ sub: "x", role: "ADMIN", exp: nowSeconds() + 60 })],
    ["sans exp", fakeJwt({ sub: "x", role: "DEV" })],
  ])("retourne null si le jeton est %s", (_label, token) => {
    expect(decodeSession(token)).toBeNull();
  });
});

describe("expiration", () => {
  it("considère expiré un jeton dont exp est passé", () => {
    const session = decodeSession(fakeJwt({ sub: "bob", role: "DEV", exp: 1000 }))!;
    expect(isExpired(session, 1000 * 1000)).toBe(true);
    expect(isExpired(session, 999 * 1000)).toBe(false);
  });

  it("readValidSession ignore une session expirée", () => {
    expect(readValidSession(fakeJwt({ sub: "bob", role: "DEV", exp: nowSeconds() - 1 }))).toBeNull();
    expect(readValidSession(fakeJwt({ sub: "bob", role: "DEV", exp: nowSeconds() + 60 }))?.username).toBe("bob");
  });
});
