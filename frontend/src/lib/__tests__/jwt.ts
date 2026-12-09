// Fabrique un JWT non signé avec le même format de claims que l'API.
export function fakeJwt(claims: Record<string, unknown>): string {
  const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${enc({ alg: "HS256" })}.${enc(claims)}.signature`;
}

export const nowSeconds = () => Math.floor(Date.now() / 1000);
