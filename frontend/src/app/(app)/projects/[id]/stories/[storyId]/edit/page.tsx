"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, type components } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-errors";
import { can, canEditStory } from "@/lib/permissions";
import {
  MOSCOW_LABELS,
  MOSCOW_PRIORITIES,
  moscowSchema,
  prioritySchema,
  STATUS_LABELS,
  STORY_STATUSES,
  statusSchema,
  type MoscowInput,
  type PriorityInput,
  type StatusInput,
} from "@/lib/schemas";
import { useApiQuery } from "@/lib/use-api-query";
import { useSession } from "@/components/session-provider";
import { Field, FormError, inputClass, SubmitButton } from "@/components/form";
import { ErrorState, Forbidden, Loading } from "@/components/states";

type UserStory = components["schemas"]["UserStory"];
type Update = (story: UserStory) => void;
type Result = { data?: UserStory; error?: unknown; response: Response };

/** Applique la réponse de l'API (story à jour) ou affiche son erreur. */
function useSubmit(onUpdated: Update) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const run = async (call: () => Promise<Result>) => {
    setServerError(null);
    setSaved(false);
    const { data, error, response } = await call();
    if (data) {
      onUpdated(data);
      setSaved(true);
    } else if (response.status !== 401) {
      setServerError(apiErrorMessage(response, error));
    }
  };
  return { serverError, saved, run };
}

function Saved({ show }: { show: boolean }) {
  return show ? <p role="status" className="text-sm text-green-700">Enregistré.</p> : null;
}

function MoscowForm({ story, onUpdated }: { story: UserStory; onUpdated: Update }) {
  const { serverError, saved, run } = useSubmit(onUpdated);
  const { register, handleSubmit, formState } = useForm<MoscowInput>({
    resolver: zodResolver(moscowSchema),
    defaultValues: { moscowPriority: story.moscowPriority },
  });
  const onSubmit = (v: MoscowInput) =>
    run(() =>
      api.PUT("/api/user-stories/{id}/moscow", {
        params: { path: { id: story.id! }, query: { priority: v.moscowPriority } },
      }),
    );
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3">
      <h2 className="font-semibold">Priorité MoSCoW</h2>
      <FormError message={serverError} />
      <Field label="MoSCoW" error={formState.errors.moscowPriority?.message}>
        <select {...register("moscowPriority")} className={inputClass} aria-invalid={!!formState.errors.moscowPriority}>
          <option value="">— Choisir —</option>
          {MOSCOW_PRIORITIES.map((p) => (
            <option key={p} value={p}>{MOSCOW_LABELS[p]}</option>
          ))}
        </select>
      </Field>
      <p className="text-xs text-slate-500">L&apos;API fixe aussi la priorité : Must 1, Should 2, Could 3, Won&apos;t 4.</p>
      <SubmitButton pending={formState.isSubmitting}>Enregistrer la MoSCoW</SubmitButton>
      <Saved show={saved} />
    </form>
  );
}

function PriorityForm({ story, onUpdated }: { story: UserStory; onUpdated: Update }) {
  const { serverError, saved, run } = useSubmit(onUpdated);
  const { register, handleSubmit, formState } = useForm<PriorityInput>({
    resolver: zodResolver(prioritySchema),
    values: { priority: story.priority ?? 1 },
  });
  const onSubmit = (v: PriorityInput) =>
    run(() =>
      api.PUT("/api/user-stories/{id}/priority", {
        params: { path: { id: story.id! }, query: { priority: v.priority } },
      }),
    );
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3">
      <h2 className="font-semibold">Priorité numérique</h2>
      <FormError message={serverError} />
      <Field label="Priorité (1 = la plus haute)" error={formState.errors.priority?.message}>
        <input
          type="number"
          step={1}
          {...register("priority", { valueAsNumber: true })}
          aria-invalid={!!formState.errors.priority}
          className={inputClass}
        />
      </Field>
      <SubmitButton pending={formState.isSubmitting}>Enregistrer la priorité</SubmitButton>
      <Saved show={saved} />
    </form>
  );
}

function StatusForm({ story, onUpdated }: { story: UserStory; onUpdated: Update }) {
  const { serverError, saved, run } = useSubmit(onUpdated);
  const { register, handleSubmit, formState } = useForm<StatusInput>({
    resolver: zodResolver(statusSchema),
    defaultValues: { status: story.status },
  });
  const onSubmit = (v: StatusInput) =>
    run(() =>
      api.PUT("/api/user-stories/{id}/status", {
        params: { path: { id: story.id! }, query: { status: v.status } },
      }),
    );
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3">
      <h2 className="font-semibold">Statut</h2>
      <FormError message={serverError} />
      <Field label="Statut" error={formState.errors.status?.message}>
        <select {...register("status")} className={inputClass} aria-invalid={!!formState.errors.status}>
          {STORY_STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
      </Field>
      <p className="text-xs text-slate-500">L&apos;API refuse « Terminée » tant que la story n&apos;a aucune tâche.</p>
      <SubmitButton pending={formState.isSubmitting}>Enregistrer le statut</SubmitButton>
      <Saved show={saved} />
    </form>
  );
}

function EditStory({ storyId }: { storyId: number }) {
  const session = useSession();
  const role = session?.role;
  const { state, reload, setState } = useApiQuery(
    () => api.GET("/api/user-stories/{id}", { params: { path: { id: storyId } } }),
    `story-${storyId}`,
  );
  if (state.status === "loading") return <Loading label="Chargement de la user story…" />;
  if (state.status === "error") return <ErrorState message={state.message} onRetry={reload} />;

  const story = state.data;
  const onUpdated: Update = (s) => setState({ status: "success", data: s });

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded border border-slate-200 bg-white p-4">
        <p className="font-medium">{story.title || `Story #${story.id}`}</p>
        {story.description && <p className="text-sm text-slate-600">{story.description}</p>}
        {story.acceptanceCriteria && (
          <p className="mt-1 text-sm text-slate-600">Critères : {story.acceptanceCriteria}</p>
        )}
        <p className="mt-2 text-sm" data-testid="story-summary">
          {story.status ? STATUS_LABELS[story.status] : "Sans statut"} ·{" "}
          {story.moscowPriority ? MOSCOW_LABELS[story.moscowPriority] : "MoSCoW non défini"} · Priorité {story.priority}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          L&apos;API ne permet pas de modifier le titre, la description ni les critères.
        </p>
      </div>
      <div className="grid max-w-3xl gap-6 md:grid-cols-2">
        {can(role, "changeStoryPriority") && (
          <>
            <MoscowForm story={story} onUpdated={onUpdated} />
            <PriorityForm story={story} onUpdated={onUpdated} />
          </>
        )}
        {can(role, "changeStoryStatus") && <StatusForm story={story} onUpdated={onUpdated} />}
      </div>
    </div>
  );
}

function Content() {
  const session = useSession();
  const { storyId } = useParams<{ storyId: string }>();
  if (!canEditStory(session?.role)) {
    return <Forbidden message="Votre rôle ne permet pas de modifier une user story." />;
  }
  return <EditStory storyId={Number(storyId)} />;
}

export default function EditStoryPage() {
  return (
    <section className="flex flex-col gap-4">
      <Suspense>
        <BackToProject />
      </Suspense>
      <h1 className="text-2xl font-semibold">Modifier la user story</h1>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </section>
  );
}

function BackToProject() {
  const { id } = useParams<{ id: string }>();
  return (
    <Link href={`/projects/${id}`} className="text-sm text-slate-500 underline">
      ← Projet
    </Link>
  );
}
