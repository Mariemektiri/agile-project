"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { can } from "@/lib/permissions";
import { useApiQuery } from "@/lib/use-api-query";
import { useSession } from "@/components/session-provider";
import { ErrorState, Forbidden, Loading } from "@/components/states";
import { loadProjectDetail } from "../project-data";
import { BacklogBoard } from "./backlog-board";

function Backlog({ id }: { id: number }) {
  const session = useSession();
  const { state, reload } = useApiQuery(() => loadProjectDetail(id), `backlog-${id}`);

  if (state.status === "loading") return <Loading label="Chargement du backlog…" />;
  if (state.status === "error") {
    return <ErrorState message={`Impossible de charger le backlog : ${state.message}`} onRetry={reload} />;
  }
  const { project, epics, stories } = state.data;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link href={`/projects/${id}`} className="text-sm text-slate-500 underline">
          ← {project.name || `Projet #${project.id}`}
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">Backlog</h1>
      </div>
      <BacklogBoard projectId={id} initialStories={stories} epics={epics} role={session?.role} />
    </div>
  );
}

function Content() {
  const session = useSession();
  const { id } = useParams<{ id: string }>();
  if (!can(session?.role, "viewProjects")) {
    return <Forbidden message="Votre rôle n'a pas accès au backlog." />;
  }
  return <Backlog id={Number(id)} />;
}

export default function BacklogPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}
