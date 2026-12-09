"use client";

import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { apiErrorMessage, NETWORK_ERROR } from "@/lib/api-errors";
import { STATUS_LABELS } from "@/lib/schemas";
import type { Sprint, SprintBacklog, Story } from "@/lib/sprint";
import { useApiQuery } from "@/lib/use-api-query";
import { useOnline } from "@/lib/use-online";
import { inputClass } from "@/components/form";
import { EmptyState, ErrorState, Loading } from "@/components/states";

type Lists = { projects: { id?: number; name?: string }[]; stories: Story[] };

async function loadLists() {
  const [projects, stories] = await Promise.all([api.GET("/api/product-backlogs"), api.GET("/api/user-stories")]);
  const failed = [projects, stories].find((r) => !r.response.ok);
  if (failed) return { data: undefined, error: failed.error, response: failed.response };
  return { data: { projects: projects.data ?? [], stories: stories.data ?? [] } as Lists, response: stories.response };
}

export function StoryAssignment({
  sprint,
  backlog,
  onAssigned,
}: {
  sprint: Sprint;
  backlog: SprintBacklog;
  onAssigned: () => void;
}) {
  const { state, reload, setState } = useApiQuery(loadLists, `assign-${sprint.id}`);
  const [projectId, setProjectId] = useState<string>("");
  const [pending, setPending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const online = useOnline();

  const projects = state.status === "success" ? state.data.projects : [];
  const selected = projectId || String(projects[0]?.id ?? "");
  const { inSprint, available } = useMemo(() => {
    const stories = state.status === "success" ? state.data.stories : [];
    const ofProject = stories.filter((s) => String(s.productBacklog?.id) === selected);
    return {
      inSprint: ofProject.filter((s) => s.sprint?.id === sprint.id),
      available: ofProject.filter((s) => !s.sprint?.id),
    };
  }, [state, selected, sprint.id]);

  if (state.status === "loading") return <Loading label="Chargement des user stories…" />;
  if (state.status === "error") return <ErrorState message={state.message} onRetry={reload} />;
  if (projects.length === 0) return <EmptyState>Aucun projet : créez d&apos;abord un projet et ses user stories.</EmptyState>;

  const assign = async (story: Story) => {
    setError(null);
    setPending(story.id!);
    try {
      const { data, error: body, response } = await api.PUT("/api/user-stories/{id}/assign-to-sprint", {
        params: { path: { id: story.id! } },
        body: { sprintId: sprint.id, sprintBacklogId: backlog.id },
      });
      if (data && state.status === "success") {
        setState({
          status: "success",
          data: { ...state.data, stories: state.data.stories.map((s) => (s.id === data.id ? data : s)) },
        });
        onAssigned();
      } else if (response.status !== 401) {
        setError(`« ${story.title} » non affectée : ${apiErrorMessage(response, body)}`);
      }
    } catch {
      setError(`« ${story.title} » non affectée : ${NETWORK_ERROR}`);
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <label className="flex max-w-sm flex-col gap-1 text-sm font-medium">
        Projet
        <select value={selected} onChange={(e) => setProjectId(e.target.value)} className={inputClass}>
          {projects.map((p) => (
            <option key={p.id} value={String(p.id)}>{p.name || `Projet #${p.id}`}</option>
          ))}
        </select>
      </label>
      {error && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h4 className="mb-2 text-sm font-semibold">À affecter ({available.length})</h4>
          {available.length === 0 ? (
            <EmptyState>Aucune user story hors sprint dans ce projet.</EmptyState>
          ) : (
            <ul className="flex flex-col gap-2" data-testid="stories-available">
              {available.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white px-3 py-2">
                  <span className="text-sm">{s.title || `Story #${s.id}`}</span>
                  <button
                    type="button"
                    disabled={pending !== null || !online}
                    onClick={() => assign(s)}
                    className="shrink-0 rounded bg-slate-900 px-2 py-1 text-xs font-medium text-white disabled:opacity-50"
                  >
                    {pending === s.id ? "Affectation…" : "Ajouter au sprint"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h4 className="mb-2 text-sm font-semibold">Dans ce sprint ({inSprint.length})</h4>
          {inSprint.length === 0 ? (
            <EmptyState>Aucune user story de ce projet dans le sprint.</EmptyState>
          ) : (
            <ul className="flex flex-col gap-2" data-testid="stories-in-sprint">
              {inSprint.map((s) => (
                <li key={s.id} className="flex items-center justify-between rounded border border-slate-200 bg-white px-3 py-2 text-sm">
                  {s.title || `Story #${s.id}`}
                  <span className="text-xs text-slate-500">{s.status ? STATUS_LABELS[s.status] : "Sans statut"}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className="text-xs text-slate-500">L&apos;API ne permet pas de retirer une user story d&apos;un sprint.</p>
    </div>
  );
}
