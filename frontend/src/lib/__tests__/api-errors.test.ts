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

  it("sans réponse : API injoignable", () => {
    expect(apiErrorMessage(undefined)).toBe("API injoignable.");
  });
});
