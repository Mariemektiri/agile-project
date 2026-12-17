"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { can, canEditStory } from "@/lib/permissions";
import { MOSCOW_LABELS, STATUS_LABELS } from "@/lib/schemas";
import { useApiQuery } from "@/lib/use-api-query";
import { useSession } from "@/components/session-provider";
import { ButtonLink, EmptyState, ErrorState, Forbidden, Loading } from "@/components/states";
import { loadProjectDetail, type UserStory } from "./project-data";

function StoryItem({ story, projectId, editable }: { story: UserStory; projectId: number; editable: boolean }) {
  return (
    <li className="flex items-start justify-between gap-4 rounded border border-slate-200 bg-white px-4 py-3">
      <div>
        <p className="font-medium">{story.title || `Story #${story.id}`}</p>
        {story.description && <p className="text-sm text-slate-600">{story.description}</p>}
        <p className="mt-1 flex flex-wrap gap-2 text-xs">
          <span className="rounded bg-slate-100 px-2 py-0.5">
            {story.status ? STATUS_LABELS[story.status] : "Sans statut"}
          </span>
          <span className="rounded bg-slate-100 px-2 py-0.5">
            {story.moscowPriority ? MOSCOW_LABELS[story.moscowPriority] : "MoSCoW non défini"}
          </span>
          <span className="rounded bg-slate-100 px-2 py-0.5">Priorité {story.priority}</span>
        </p>
      </div>
      {editable && (
        <Link
          href={`/projects/${projectId}/stories/${story.id}/edit`}
          className="shrink-0 text-sm text-slate-700 underline"
        >
          Modifier
        </Link>
      )}
    </li>
  );
}

function StoryList({ stories, projectId, editable }: { stories: UserStory[]; projectId: number; editable: boolean }) {
  if (stories.length === 0) return <EmptyState>Aucune user story.</EmptyState>;
  return (
    <ul className="flex flex-col gap-2">
      {stories.map((s) => (
        <StoryItem key={s.id} story={s} projectId={projectId} editable={editable} />
      ))}
    </ul>
  );
}

function ProjectDetailView({ id }: { id: number }) {
  const session = useSession();
  const role = session?.role;
  const { state, reload } = useApiQuery(() => loadProjectDetail(id), `project-${id}`);

  if (state.status === "loading") return <Loading label="Chargement du projet…" />;
  if (state.status === "error") {
    return (
      <div className="flex flex-col gap-3">
        <ErrorState message={`Impossible de charger le projet : ${state.message}`} onRetry={reload} />
        <Link href="/projects" className="text-sm underline">Retour aux projets</Link>
      </div>
    );
  }

  const { project, epics, stories } = state.data;
  const editable = canEditStory(role);
  const withoutEpic = stories.filter((s) => !s.epic || !epics.some((e) => e.id === s.epic?.id));

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href="/projects" className="text-sm text-slate-500 underline">← Projets</Link>
        <div className="mt-1 flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">{project.name || `Projet #${project.id}`}</h1>
          <Link
            href={`/projects/${id}/backlog`}
            className="rounded border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100"
          >
            Backlog
          </Link>
        </div>
        <p className="text-sm text-slate-500">
          {epics.length} epic(s) · {stories.length} user stor{stories.length > 1 ? "ies" : "y"}
        </p>
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Epics</h2>
          {can(role, "createEpic") && <ButtonLink href={`/projects/${id}/epics/new`}>Nouvel epic</ButtonLink>}
        </div>
        {epics.length === 0 ? (
          <EmptyState>
            Aucun epic dans ce projet.
            {!can(role, "createEpic") && " Seul le Product Owner peut en créer."}
          </EmptyState>
        ) : (
          epics.map((epic) => (
            <article key={epic.id} className="flex flex-col gap-2 rounded-lg bg-slate-50 p-4">
              <h3 className="font-semibold">{epic.title || `Epic #${epic.id}`}</h3>
              {epic.description && <p className="text-sm text-slate-600">{epic.description}</p>}
              <StoryList stories={stories.filter((s) => s.epic?.id === epic.id)} projectId={id} editable={editable} />
            </article>
          ))
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">User stories sans epic</h2>
          <div className="flex flex-wrap gap-2">
            {can(role, "generateStories") && (
              <Link
                href={`/projects/${id}/stories/suggest`}
                className="rounded border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100"
              >
                Suggérer des stories
              </Link>
            )}
            {can(role, "createStory") && (
              <ButtonLink href={`/projects/${id}/stories/new`}>Nouvelle user story</ButtonLink>
            )}
          </div>
        </div>
        <StoryList stories={withoutEpic} projectId={id} editable={editable} />
      </section>
    </div>
  );
}

function Content() {
  const session = useSession();
  const { id } = useParams<{ id: string }>();
  if (!can(session?.role, "viewProjects")) {
    return <Forbidden message="Votre rôle n'a pas accès aux projets." />;
  }
  return <ProjectDetailView id={Number(id)} />;
}

export default function ProjectPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}
