import { NextResponse, type NextRequest } from "next/server";
import { readValidSession, SESSION_COOKIE } from "@/lib/session";

/**
 * Protège les pages : sans session valide (cookie absent ou JWT expiré),
 * redirection vers /login. Vérification optimiste (exp uniquement) :
 * la signature est vérifiée par l'API à chaque appel.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = readValidSession(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login") {
    // Le client signale un 401 de l'API : on efface le cookie au lieu de renvoyer
    // vers l'accueil, sinon accueil -> 401 -> /login -> accueil boucle.
    if (request.nextUrl.searchParams.get("expired") === "1") {
      const response = NextResponse.next();
      response.cookies.delete(SESSION_COOKIE);
      return response;
    }
    return session ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }
  if (!session) {
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }
  return NextResponse.next();
}

export const config = {
  // Pages uniquement : la route /backend gère elle-même l'absence de session (401).
  matcher: ["/((?!backend|_next/static|_next/image|favicon.ico).*)"],
};
