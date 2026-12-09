"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-errors";
import { can } from "@/lib/permissions";
import { storySchema, toStoryBody, type StoryInput } from "@/lib/schemas";
import { useApiQuery } from "@/lib/use-api-query";
import { useSession } from "@/components/session-provider";
import { Field, FormError, inputClass, SubmitButton } from "@/components/form";
import { ErrorState, Forbidden, Loading } from "@/components/states";

function NewStoryForm({ projectId }: { projectId: number }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const epics = useApiQuery(() => api.GET("/api/epics"), "epics");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StoryInput>({
    resolver: zodResolver(storySchema),
    defaultValues: { title: "", description: "", acceptanceCriteria: "", epicId: "" },
  });

  if (epics.state.status === "loading") return <Loading label="Chargement des epics…" />;
  if (epics.state.status === "error") {
    return <ErrorState message={epics.state.message} onRetry={epics.reload} />;
  }
  const projectEpics = epics.state.data.filter((e) => e.productBacklog?.id === projectId);

  const onSubmit = async (values: StoryInput) => {
    setServerError(null);
    const { data, error, response } = await api.POST("/api/user-stories", {
      body: toStoryBody(values, projectId),
    });
    if (data) {
      // Next garde la page en mémoire : on vide le formulaire pour la prochaine visite.
      reset();
      router.push(`/projects/${projectId}`);
    } else if (response.status !== 401) setServerError(apiErrorMessage(response, error));
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex max-w-lg flex-col gap-4">
      <FormError message={serverError} />
      <Field label="Titre" error={errors.title?.message}>
        <input {...register("title")} aria-invalid={!!errors.title} className={inputClass} />
      </Field>
      <Field label="Description (facultative)" error={errors.description?.message}>
        <textarea {...register("description")} rows={3} aria-invalid={!!errors.description} className={inputClass} />
      </Field>
      <Field label="Critères d'acceptation (facultatifs)" error={errors.acceptanceCriteria?.message}>
        <textarea
          {...register("acceptanceCriteria")}
          rows={3}
          aria-invalid={!!errors.acceptanceCriteria}
          className={inputClass}
        />
      </Field>
      <Field label="Epic" error={errors.epicId?.message}>
        <select {...register("epicId")} className={inputClass}>
          <option value="">Aucun epic</option>
          {projectEpics.map((e) => (
            <option key={e.id} value={String(e.id)}>
              {e.title || `Epic #${e.id}`}
            </option>
          ))}
        </select>
      </Field>
      <p className="text-sm text-slate-500">
        La story est créée au statut « À faire ». Priorité et MoSCoW se règlent ensuite via « Modifier ».
      </p>
      <SubmitButton pending={isSubmitting}>Créer la user story</SubmitButton>
    </form>
  );
}

function Content() {
  const session = useSession();
  const { id } = useParams<{ id: string }>();
  if (!can(session?.role, "createStory")) {
    return <Forbidden message="Seul le Product Owner peut créer une user story." />;
  }
  return <NewStoryForm projectId={Number(id)} />;
}

export default function NewStoryPage() {
  return (
    <section className="flex flex-col gap-4">
      <Suspense>
        <BackToProject />
      </Suspense>
      <h1 className="text-2xl font-semibold">Nouvelle user story</h1>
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
