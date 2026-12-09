"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-errors";
import { can } from "@/lib/permissions";
import { epicSchema, type EpicInput } from "@/lib/schemas";
import { useSession } from "@/components/session-provider";
import { Field, FormError, inputClass, SubmitButton } from "@/components/form";
import { Forbidden, Loading } from "@/components/states";

function NewEpicForm({ projectId }: { projectId: number }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EpicInput>({
    resolver: zodResolver(epicSchema),
    defaultValues: { title: "", description: "" },
  });

  const onSubmit = async (values: EpicInput) => {
    setServerError(null);
    const { data, error, response } = await api.POST("/api/epics", {
      body: {
        title: values.title,
        description: values.description || undefined,
        productBacklog: { id: projectId },
      },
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
      <SubmitButton pending={isSubmitting}>Créer l&apos;epic</SubmitButton>
    </form>
  );
}

function Content() {
  const session = useSession();
  const { id } = useParams<{ id: string }>();
  if (!can(session?.role, "createEpic")) {
    return <Forbidden message="Seul le Product Owner peut créer un epic." />;
  }
  return <NewEpicForm projectId={Number(id)} />;
}

export default function NewEpicPage() {
  return (
    <section className="flex flex-col gap-4">
      <Suspense>
        <BackToProject />
      </Suspense>
      <h1 className="text-2xl font-semibold">Nouvel epic</h1>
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
