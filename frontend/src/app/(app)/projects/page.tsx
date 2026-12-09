"use client";

import { Suspense } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { can } from "@/lib/permissions";
import { useApiQuery } from "@/lib/use-api-query";
import { useSession } from "@/components/session-provider";
import { ButtonLink, EmptyState, ErrorState, Forbidden, Loading } from "@/components/states";

function ProjectList() {
  const session = useSession();
  const { state, reload } = useApiQuery(() => api.GET("/api/product-backlogs"), "projects");
  const canCreate = can(session?.role, "createProject");

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Projets</h1>
        {canCreate && <ButtonLink href="/projects/new">Nouveau projet</ButtonLink>}
      </div>
      {state.status === "loading" && <Loading label="Chargement des projets…" />}
      {state.status === "error" && <ErrorState message={state.message} onRetry={reload} />}
      {state.status === "success" && state.data.length === 0 && (
        <EmptyState>
          Aucun projet pour l&apos;instant.
          {canCreate ? " Créez le premier avec « Nouveau projet »." : " Seul le Product Owner peut en créer."}
        </EmptyState>
      )}
      {state.status === "success" && state.data.length > 0 && (
        <ul className="flex flex-col gap-2">
          {state.data.map((p) => (
            <li key={p.id}>
              <Link
                href={`/projects/${p.id}`}
                className="block rounded border border-slate-200 bg-white px-4 py-3 hover:border-slate-400"
              >
                {p.name || `Projet #${p.id}`}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ProjectsPageContent() {
  const session = useSession();
  if (!can(session?.role, "viewProjects")) {
    return (
      <Forbidden message="Votre rôle n'a pas accès aux projets : l'API les réserve au Product Owner et au Scrum Master." />
    );
  }
  return <ProjectList />;
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ProjectsPageContent />
    </Suspense>
  );
}
