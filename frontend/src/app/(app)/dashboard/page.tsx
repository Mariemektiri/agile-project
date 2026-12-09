"use client";

import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { burndownUnit, dashboardSprints, lastKnownDay, readBurndown, statusCounts, storiesOfSprint, velocity, type Burndown } from "@/lib/dashboard";
import { can } from "@/lib/permissions";
import { STATUS_LABELS } from "@/lib/schemas";
import type { Role } from "@/lib/session";
import { currentSprint, todayIso, type Sprint, type Story } from "@/lib/sprint";
import { useApiQuery } from "@/lib/use-api-query";
import { inputClass } from "@/components/form";
import { useSession } from "@/components/session-provider";
import { EmptyState, ErrorState, Forbidden, Loading } from "@/components/states";
import { BurndownChart } from "./burndown-chart";
import { VelocityChart } from "./velocity-chart";

type DashboardData = { sprints: Sprint[]; stories: Story[] };

/** SM : /api/sprints + /api/user-stories. PO : /api/user-stories seulement (sprints refusés par l'API). */
async function loadDashboard(role: Role) {
  const [sprints, stories] = await Promise.all([
    role === "SCRUM_MASTER" ? api.GET("/api/sprints") : Promise.resolve(null),
    api.GET("/api/user-stories"),
  ]);
  const failed = [sprints, stories].find((r) => r && !r.response.ok);
  if (failed) return { data: undefined, error: failed.error, response: failed.response };
  const all = stories.data ?? [];
  return {
    data: { sprints: dashboardSprints(sprints?.data ?? null, all), stories: all } as DashboardData,
    response: stories.response,
  };
}

function StatTile({ label, value, total, testId }: { label: string; value: number; total: number; testId: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="text-3xl font-semibold tabular-nums" data-testid={testId}>{value}</p>
      <p className="text-xs text-slate-500">{total ? `${Math.round((value / total) * 100)} % des stories du sprint` : "—"}</p>
    </div>
  );
}

function BurndownSection({ sprintId }: { sprintId: number }) {
  const { state, reload } = useApiQuery<Burndown>(
    async () => {
      const res = await api.GET("/api/sprints/{id}/burndown", { params: { path: { id: sprintId } } });
      return res.data ? { ...res, data: readBurndown(res.data) } : { ...res, data: undefined };
    },
    `burndown-${sprintId}`,
  );

  let body: React.ReactNode;
  if (state.status === "loading") {
    body = <Loading label="Chargement du burndown…" />;
  } else if (state.status === "error") {
    body = <ErrorState message={`Impossible de charger le burndown : ${state.message}`} onRetry={reload} />;
  } else {
    const burndown = state.data;
    const last = lastKnownDay(burndown);
    const excluded = burndown.excludedStoryIds;
    body = burndown.total === 0 && excluded.length === 0 ? (
      <EmptyState>Aucune user story dans ce sprint : pas de travail restant à suivre.</EmptyState>
    ) : (
      <>
        <p className="text-sm text-slate-500" data-testid="burndown-summary">
          {last
            ? `Restant au ${last.date} : ${last.remaining} ${burndownUnit(burndown.unit, last.remaining)} sur ${burndown.total}.`
            : `Le sprint n'a pas commencé : seule la ligne idéale est affichée (total ${burndown.total} ${burndownUnit(burndown.unit, burndown.total)}).`}{" "}
          {burndown.unit === "STORY_POINTS"
            ? "Calcul en story points ; une story sans estimation compte pour 1."
            : "Aucune story du sprint n'est estimée : calcul en nombre de stories."}
        </p>
        {excluded.length > 0 && (
          <p className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="burndown-excluded">
            ⚠ {excluded.length} stor{excluded.length > 1 ? "ies terminées" : "y terminée"} avant la mise en place de
            l&apos;historique des statuts ({excluded.map((id) => `#${id}`).join(", ")}) : date de fin inconnue,{" "}
            {excluded.length > 1 ? "elles sont exclues" : "elle est exclue"} du burndown.
          </p>
        )}
        <BurndownChart burndown={burndown} />
      </>
    );
  }

  return (
    <section className="flex flex-col gap-3" data-testid="burndown">
      <h2 className="text-xl font-semibold">Burndown</h2>
      <p className="text-sm text-slate-500">
        Travail restant réel en fin de journée, reconstitué par l&apos;API à partir de l&apos;historique des statuts,
        comparé à la ligne idéale.
      </p>
      {body}
    </section>
  );
}

function Dashboard({ data }: { data: DashboardData }) {
  const { sprints, stories } = data;
  const defaultSprint = currentSprint(sprints, todayIso()) ?? sprints[sprints.length - 1];
  const [selectedId, setSelectedId] = useState<number | undefined>(defaultSprint?.id);

  if (sprints.length === 0) {
    return <EmptyState>Aucun sprint pour l&apos;instant : le tableau de bord se remplit dès qu&apos;un sprint contient des user stories.</EmptyState>;
  }
  const selected = sprints.find((s) => s.id === selectedId) ?? defaultSprint;
  const counts = statusCounts(storiesOfSprint(stories, selected.id!));

  return (
    <div className="flex flex-col gap-8">
      <label className="flex max-w-sm flex-col gap-1 text-sm font-medium">
        Sprint
        <select value={selected.id} onChange={(e) => setSelectedId(Number(e.target.value))} className={inputClass}>
          {sprints.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name || `Sprint #${s.id}`} ({s.startDate} → {s.endDate})
            </option>
          ))}
        </select>
      </label>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">User stories par statut</h2>
        <p className="text-sm text-slate-500" data-testid="status-total">
          {counts.total} user stor{counts.total > 1 ? "ies" : "y"} dans « {selected.name} »
        </p>
        {counts.total === 0 ? (
          <EmptyState>Aucune user story affectée à ce sprint.</EmptyState>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile label={STATUS_LABELS.TODO} value={counts.TODO} total={counts.total} testId="count-TODO" />
            <StatTile label={STATUS_LABELS.IN_PROGRESS} value={counts.IN_PROGRESS} total={counts.total} testId="count-IN_PROGRESS" />
            <StatTile label={STATUS_LABELS.DONE} value={counts.DONE} total={counts.total} testId="count-DONE" />
          </div>
        )}
        {counts.NONE > 0 && <p className="text-sm text-slate-500">Dont {counts.NONE} sans statut.</p>}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Vélocité par sprint</h2>
        <p className="text-sm text-slate-500">
          Nombre de user stories au statut « Terminée » dans chaque sprint, d&apos;après leur statut actuel.
        </p>
        <VelocityChart data={velocity(sprints, stories)} />
      </section>

      <BurndownSection key={selected.id} sprintId={selected.id!} />
    </div>
  );
}

function DashboardContent() {
  const role = useSession()?.role;
  const allowed = can(role, "viewDashboard");
  const { state, reload } = useApiQuery<DashboardData>(
    () => (allowed && role ? loadDashboard(role) : Promise.resolve({ response: new Response(null, { status: 403 }) })),
    `dashboard-${role}`,
  );
  if (!allowed) {
    return <Forbidden message="Le tableau de bord est réservé au Product Owner et au Scrum Master : l'API refuse les user stories au rôle DEV." />;
  }
  if (state.status === "loading") return <Loading label="Chargement du tableau de bord…" />;
  if (state.status === "error") return <ErrorState message={`Impossible de charger le tableau de bord : ${state.message}`} onRetry={reload} />;
  return <Dashboard data={state.data} />;
}

export default function DashboardPage() {
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Tableau de bord</h1>
      <Suspense fallback={<Loading />}>
        <DashboardContent />
      </Suspense>
    </section>
  );
}
