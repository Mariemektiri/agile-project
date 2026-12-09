import { describe, expect, it } from "vitest";
import { apiErrorMessage } from "../api-errors";

const res = (status: number) => new Response(null, { status });

describe("apiErrorMessage", () => {
  it("403 : accès refusé", () => {
    expect(apiErrorMessage(res(403))).toBe("Accès refusé pour votre rôle.");
  });

  it("400 : reprend le message de règle métier de l'API", () => {
    const body = { error: "BUSINESS_RULE_VIOLATION", message: "Impossible de passer à DONE sans tâches" };
    expect(apiErrorMessage(res(400), body)).toBe("Impossible de passer à DONE sans tâches");
  });

  it("500 sans message : code HTTP", () => {
    expect(apiErrorMessage(res(500), { status: 500, error: "Internal Server Error" })).toBe("Erreur HTTP 500");
  });

  it("sans réponse : erreur réseau", () => {
    expect(apiErrorMessage(undefined)).toMatch(/^Erreur réseau/);
  });

  it("502 / 504 du relais : API injoignable côté serveur", () => {
    expect(apiErrorMessage(res(502), { error: "API_UNREACHABLE", message: "API injoignable" })).toMatch(/joindre l'API/);
    expect(apiErrorMessage(res(504))).toMatch(/joindre l'API/);
  });
});
