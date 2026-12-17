import { connection } from "next/server";
import { getApiUrl } from "@/lib/api";
import { checkApiReady } from "@/lib/backend-proxy";

export const maxDuration = 60;

/** Appelée par la page de connexion pour réveiller l'API avant la saisie des identifiants. */
export async function GET() {
  // L'état de l'API dépend de l'instant : jamais calculé au moment du build.
  await connection();
  return checkApiReady(getApiUrl());
}
