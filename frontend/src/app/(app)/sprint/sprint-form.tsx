"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api } from "@/lib/api";
import { apiErrorMessage, NETWORK_ERROR } from "@/lib/api-errors";
import { sprintSchema, type SprintInput } from "@/lib/schemas";
import { Field, FormError, inputClass, SubmitButton } from "@/components/form";

/** Sprint backlog requis par PUT /api/user-stories/{id}/assign-to-sprint. */
export async function createSprintBacklog(sprintId: number, sprintName: string) {
  return api.POST("/api/sprint-backlogs", {
    body: { name: `Sprint backlog – ${sprintName}`, sprint: { id: sprintId } },
  });
}

export function SprintForm({ onCreated }: { onCreated: () => void }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SprintInput>({
    resolver: zodResolver(sprintSchema),
    defaultValues: { name: "", startDate: "", endDate: "" },
  });

  const onSubmit = async (values: SprintInput) => {
    setServerError(null);
    try {
      const sprint = await api.POST("/api/sprints", { body: values });
      if (!sprint.data?.id) {
        if (sprint.response.status !== 401) setServerError(apiErrorMessage(sprint.response, sprint.error));
        return;
      }
      const backlog = await createSprintBacklog(sprint.data.id, values.name);
      reset();
      if (!backlog.data && backlog.response.status !== 401) {
        setServerError(
          `Sprint créé, mais pas son sprint backlog (${apiErrorMessage(backlog.response, backlog.error)}). ` +
            "Utilisez « Créer le sprint backlog » pour réessayer.",
        );
      }
      onCreated();
    } catch {
      setServerError(NETWORK_ERROR);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3" aria-label="Nouveau sprint">
      <FormError message={serverError} />
      <Field label="Nom du sprint" error={errors.name?.message}>
        <input {...register("name")} aria-invalid={!!errors.name} className={inputClass} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Début" error={errors.startDate?.message}>
          <input type="date" {...register("startDate")} aria-invalid={!!errors.startDate} className={inputClass} />
        </Field>
        <Field label="Fin" error={errors.endDate?.message}>
          <input type="date" {...register("endDate")} aria-invalid={!!errors.endDate} className={inputClass} />
        </Field>
      </div>
      <SubmitButton pending={isSubmitting}>Créer le sprint</SubmitButton>
    </form>
  );
}
