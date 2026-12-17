"use client";

import { useEffect, useState } from "react";

/** Au-delà de ce délai, l'API est sans doute en train de se réveiller : on prévient. */
const SLOW_AFTER_MS = 1_500;

type Status = "checking" | "waking" | "ready" | "down";

/**
 * Réveille l'API dès l'affichage de la page et explique l'attente. N'affiche rien quand
 * l'API répond vite.
 */
export function ApiStatus() {
  const [status, setStatus] = useState<Status>("checking");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const slow = setTimeout(() => setStatus("waking"), SLOW_AFTER_MS);
    fetch("/backend/health", { signal: controller.signal, cache: "no-store" })
      .then((response) => setStatus(response.ok ? "ready" : "down"))
      .catch(() => !controller.signal.aborted && setStatus("down"))
      .finally(() => clearTimeout(slow));
    return () => {
      clearTimeout(slow);
      controller.abort();
    };
  }, [attempt]);

  const retry = () => {
    setStatus("waking");
    setAttempt((n) => n + 1);
  };

  return (
    <div role="status">
      {status === "waking" && (
        <p className="mb-4 rounded bg-sky-50 px-3 py-2 text-sm text-sky-900">
          Le serveur était en veille, il redémarre. Cela peut prendre une trentaine de secondes.
        </p>
      )}
      {status === "down" && (
        <p className="mb-4 rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Le serveur ne répond pas encore.{" "}
          <button type="button" onClick={retry} className="font-medium underline">
            Réessayer
          </button>
        </p>
      )}
    </div>
  );
}
