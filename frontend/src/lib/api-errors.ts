/** Message affiché quand la requête n'a pas pu partir (hors ligne, serveur Next arrêté…). */
export const NETWORK_ERROR = "Erreur réseau : impossible de joindre le serveur. Vérifiez votre connexion.";

/** Message lisible pour une réponse d'erreur de l'API. */
export function apiErrorMessage(response: Response | undefined, body?: unknown): string {
  if (!response) return NETWORK_ERROR;
  if (response.status === 502 || response.status === 504) {
    return "Le serveur ne parvient pas à joindre l'API. Réessayez dans un instant.";
  }
  if (response.status === 403) return "Accès refusé pour votre rôle.";
  const message =
    body && typeof body === "object" && "message" in body && typeof body.message === "string"
      ? body.message
      : null;
  if (response.status === 400 && message) return message;
  if (response.status === 404) return message ?? "Élément introuvable.";
  return message ? `${message} (HTTP ${response.status})` : `Erreur HTTP ${response.status}`;
}
