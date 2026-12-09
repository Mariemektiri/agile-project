"use client";

import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { dashboardSprints, statusCounts, storiesOfSprint, velocity } from "@/lib/dashboard";
import { can } from "@/lib/permissions";
import { STATUS_LABELS } from "@/lib/schemas";
import type { Role } from "@/lib/session";
import { currentSprint, todayIso, type Sprint, type Story } from "@/lib/sprint";
import { useApiQuery } from "@/lib/use-api-query";
import { inputClass } from "@/components/form";
import { useSession } from "@/components/session-provider";
import { EmptyState, ErrorState, Forbidden, Loading } from "@/components/states";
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
          Nombre de user stories au statut « Terminée » dans chaque sprint. L&apos;API ne fournit ni points
          d&apos;estimation ni date de fin des stories : c&apos;est un décompte de stories, d&apos;après leur statut actuel.
        </p>
        <VelocityChart data={velocity(sprints, stories)} />
      </section>

      <section className="flex flex-col gap-2 rounded-lg border border-dashed border-slate-300 p-4" data-testid="burndown-unavailable">
        <h2 className="text-xl font-semibold">Burndown</h2>
        <p className="text-sm text-slate-600">
          Indisponible : l&apos;API n&apos;enregistre pas la date des changements de statut. Elle ne connaît que le statut
          actuel de chaque story, ce qui ne permet pas de retracer le travail restant jour par jour. Aucun chiffre
          n&apos;est donc affiché.
        </p>
      </section>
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
