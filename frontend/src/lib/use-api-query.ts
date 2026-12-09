"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiErrorMessage, NETWORK_ERROR } from "./api-errors";

type FetchResult<T> = { data?: T; error?: unknown; response: Response };

export type QueryState<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; data: T };

/**
 * Charge des données via le client API et expose chargement / erreur / succès.
 * `key` identifie la requête : un changement de clé relance le chargement.
 */
export function useApiQuery<T>(load: () => Promise<FetchResult<T>>, key: string) {
  const [state, setState] = useState<QueryState<T>>({ status: "loading" });
  const [version, setVersion] = useState(0);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let cancelled = false;
    loadRef.current()
      .then(({ data, error, response }) => {
        if (cancelled || response.status === 401) return; // redirection vers /login en cours
        setState(
          data !== undefined && response.ok
            ? { status: "success", data }
            : { status: "error", message: apiErrorMessage(response, error) },
        );
      })
      .catch(() => !cancelled && setState({ status: "error", message: NETWORK_ERROR }));
    return () => {
      cancelled = true;
    };
  }, [key, version]);

  const reload = useCallback(() => {
    setState({ status: "loading" });
    setVersion((v) => v + 1);
  }, []);

  return { state, reload, setState };
}
