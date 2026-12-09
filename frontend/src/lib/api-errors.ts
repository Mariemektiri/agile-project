/** Message lisible pour une réponse d'erreur de l'API. */
export function apiErrorMessage(response: Response | undefined, body?: unknown): string {
  if (!response) return "API injoignable.";
  if (response.status === 403) return "Accès refusé pour votre rôle.";
  const message =
    body && typeof body === "object" && "message" in body && typeof body.message === "string"
      ? body.message
      : null;
  if (response.status === 400 && message) return message;
  if (response.status === 404) return message ?? "Élément introuvable.";
  return message ? `${message} (HTTP ${response.status})` : `Erreur HTTP ${response.status}`;
}
