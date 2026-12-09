"use client";

import { useEffect, useState } from "react";
import { api, type components } from "@/lib/api";

type ProductBacklog = components["schemas"]["ProductBacklog"];

export function ProductBacklogs() {
  const [backlogs, setBacklogs] = useState<ProductBacklog[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.GET("/api/product-backlogs").then(({ data, response }) => {
      if (data) setBacklogs(data);
      else if (response.status === 403) setError("Accès refusé pour votre rôle.");
      else if (response.status !== 401) setError(`Erreur HTTP ${response.status}`);
    });
  }, []);

  if (error) return <p className="text-red-700">{error}</p>;
  if (!backlogs) return <p className="text-slate-500">Chargement…</p>;
  if (backlogs.length === 0) return <p className="text-slate-500">Aucun product backlog.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {backlogs.map((b) => (
        <li key={b.id} className="rounded border border-slate-200 bg-white px-4 py-3">
          {b.name ?? `Backlog #${b.id}`}
        </li>
      ))}
    </ul>
  );
}
