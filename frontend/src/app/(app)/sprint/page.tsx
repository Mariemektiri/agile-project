"use client";

import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { apiErrorMessage, NETWORK_ERROR } from "@/lib/api-errors";
import { can } from "@/lib/permissions";
import type { Role } from "@/lib/session";
import {
  backlogOfSprint,
  currentSprint,
  sprintDays,
  taskProgress,
  tasksOfSprint,
  todayIso,
  type Sprint,
  type Task,
} from "@/lib/sprint";
import { useApiQuery } from "@/lib/use-api-query";
import { useSession } from "@/components/session-provider";
import { EmptyState, ErrorState, Forbidden, Loading } from "@/components/states";
import { SprintBoard } from "./sprint-board";
import { loadSprintData, type SprintData } from "./sprint-data";
import { createSprintBacklog, SprintForm } from "./sprint-form";
import { StoryAssignment } from "./story-assignment";

const formatDate = (iso?: string) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "?";

function ProgressBar({ percent, label }: { percent: number; label: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-slate-200"
      >
        <div className="h-full bg-emerald-600 transition-[width]" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function SprintHeader({ sprint, tasks, today }: { sprint: Sprint; tasks: Task[]; today: string }) {
  const progress = taskProgress(tasks);
  const days = sprintDays(sprint, today);
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold">{sprint.name || `Sprint #${sprint.id}`}</h2>
        <p className="text-sm text-slate-500">
          Du {formatDate(sprint.startDate)} au {formatDate(sprint.endDate)} · jour {days.elapsed} sur {days.total}
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-1 text-sm" data-testid="sprint-progress">
            Avancement : <strong>{progress.percent} %</strong> ({progress.done} tâche{progress.done > 1 ? "s" : ""}{" "}
            terminée{progress.done > 1 ? "s" : ""} sur {progress.total}, {progress.inProgress} en cours)
          </p>
          <ProgressBar percent={progress.percent} label="Tâches terminées" />
        </div>
        <div>
          <p className="mb-1 text-sm">Temps écoulé : {Math.round((days.elapsed / days.total) * 100)} %</p>
          <ProgressBar percent={Math.round((days.elapsed / days.total) * 100)} label="Temps écoulé du sprint" />
        </div>
      </div>
    </div>
  );
}

function MissingBacklog({ sprint, onCreated }: { sprint: Sprint; onCreated: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const create = async () => {
    setError(null);
    setPending(true);
    try {
      const { data, error: body, response } = await createSprintBacklog(sprint.id!, sprint.name ?? `Sprint ${sprint.id}`);
      if (data) onCreated();
      else if (response.status !== 401) setError(apiErrorMessage(response, body));
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setPending(false);
    }
  };
  return (
    <div className="flex flex-col gap-2 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      <p>Ce sprint n&apos;a pas de sprint backlog : l&apos;API en exige un pour y affecter des user stories.</p>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <button type="button" onClick={create} disabled={pending} className="self-start font-medium underline disabled:opacity-50">
        {pending ? "Création…" : "Créer le sprint backlog"}
      </button>
    </div>
  );
}

function SprintView({ data, role, reload }: { data: SprintData; role: Role; reload: () => void }) {
  const today = todayIso();
  const sprint = currentSprint(data.sprints, today);
  const [tasks, setTasks] = useState<Task[]>(() => (sprint ? tasksOfSprint(data.tasks, sprint.id!) : []));
  const [showForm, setShowForm] = useState(false);
  const manage = can(role, "manageSprint");
  const backlog = sprint ? backlogOfSprint(data.backlogs, sprint.id!) : undefined;

  // Après une affectation, seules les tâches changent (celles rattachées via leur story) :
  // on les recharge sans remonter la page, pour garder le projet sélectionné.
  const refreshTasks = async () => {
    if (!sprint) return;
    try {
      const { data: all } = await api.GET("/api/tasks");
      if (all) setTasks(() => tasksOfSprint(all, sprint.id!));
    } catch {
      // le tableau garde son état ; la prochaine action affichera l'erreur réseau
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Sprint en cours</h1>
        {manage && sprint && (
          <button type="button" onClick={() => setShowForm((v) => !v)} className="rounded border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100">
            {showForm ? "Fermer" : "Nouveau sprint"}
          </button>
        )}
      </div>

      {manage && (showForm || !sprint) && (
        <section className="flex max-w-xl flex-col gap-2 rounded-lg bg-slate-50 p-4">
          <h2 className="font-semibold">Nouveau sprint</h2>
          <SprintForm
            onCreated={() => {
              setShowForm(false);
              reload();
            }}
          />
        </section>
      )}

      {!sprint ? (
        <EmptyState>
          Aucun sprint en cours aujourd&apos;hui.
          {role === "DEV"
            ? " Le tableau apparaît dès qu'une tâche est rattachée à un sprint dont les dates encadrent aujourd'hui."
            : " Créez-en un avec le formulaire ci-dessus."}
        </EmptyState>
      ) : (
        <>
          <SprintHeader sprint={sprint} tasks={tasks} today={today} />
          <p className="text-sm text-slate-500" data-testid="board-hint">
            {can(role, "changeTaskStatus")
              ? "Glissez une carte dans une autre colonne (ou utilisez ses boutons) pour changer le statut de la tâche."
              : "Lecture seule : l'API réserve le changement de statut des tâches aux développeurs."}
          </p>
          {tasks.length === 0 ? (
            <EmptyState>Aucune tâche dans ce sprint pour l&apos;instant.</EmptyState>
          ) : (
            <SprintBoard tasks={tasks} setTasks={setTasks} canMove={can(role, "changeTaskStatus")} />
          )}
          {manage && (
            <section className="flex flex-col gap-3">
              <h2 className="text-xl font-semibold">User stories du sprint</h2>
              {backlog ? (
                <StoryAssignment sprint={sprint} backlog={backlog} onAssigned={refreshTasks} />
              ) : (
                <MissingBacklog sprint={sprint} onCreated={reload} />
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function SprintPageContent() {
  const session = useSession();
  const role = session?.role;
  const allowed = can(role, "viewSprintBoard");
  const { state, reload } = useApiQuery<SprintData>(
    () => (allowed && role ? loadSprintData(role) : Promise.resolve({ response: new Response(null, { status: 403 }) })),
    `sprint-${role}`,
  );
  const [version, setVersion] = useState(0);

  if (!allowed) {
    return (
      <Forbidden message="Le tableau de sprint est réservé au Scrum Master et aux développeurs : l'API refuse les sprints et les tâches au Product Owner." />
    );
  }
  if (state.status === "loading") return <Loading label="Chargement du sprint…" />;
  if (state.status === "error") {
    return <ErrorState message={`Impossible de charger le sprint : ${state.message}`} onRetry={reload} />;
  }
  return (
    <SprintView
      key={version}
      data={state.data}
      role={role!}
      reload={() => {
        reload();
        setVersion((v) => v + 1);
      }}
    />
  );
}

export default function SprintPage() {
  return (
    <Suspense fallback={<Loading />}>
      <SprintPageContent />
    </Suspense>
  );
}
