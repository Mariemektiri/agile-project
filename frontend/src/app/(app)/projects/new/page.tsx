"use client";

import { Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-errors";
import { can } from "@/lib/permissions";
import { projectSchema, type ProjectInput } from "@/lib/schemas";
import { useSession } from "@/components/session-provider";
import { Field, FormError, inputClass, SubmitButton } from "@/components/form";
import { Forbidden, Loading } from "@/components/states";

function NewProjectForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProjectInput>({ resolver: zodResolver(projectSchema), defaultValues: { name: "" } });

  const onSubmit = async (values: ProjectInput) => {
    setServerError(null);
    const { data, error, response } = await api.POST("/api/product-backlogs", { body: values });
    if (data?.id) {
      // Next garde la page en mémoire : on vide le formulaire pour la prochaine visite.
      reset();
      router.push(`/projects/${data.id}`);
    } else if (response.status !== 401) setServerError(apiErrorMessage(response, error));
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex max-w-lg flex-col gap-4">
      <FormError message={serverError} />
      <Field label="Nom du projet" error={errors.name?.message}>
        <input {...register("name")} aria-invalid={!!errors.name} className={inputClass} />
      </Field>
      <SubmitButton pending={isSubmitting}>Créer le projet</SubmitButton>
    </form>
  );
}

function Content() {
  const session = useSession();
  if (!can(session?.role, "createProject")) {
    return <Forbidden message="Seul le Product Owner peut créer un projet." />;
  }
  return <NewProjectForm />;
}

export default function NewProjectPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Nouveau projet</h1>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </section>
  );
}
