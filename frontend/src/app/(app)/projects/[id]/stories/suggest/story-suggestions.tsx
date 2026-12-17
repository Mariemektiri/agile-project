"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, type components } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-errors";
import {
  storySchema,
  suggestionRequestSchema,
  toStoryBody,
  type StoryInput,
  type SuggestionRequestInput,
} from "@/lib/schemas";
import { Field, FormError, inputClass, SubmitButton } from "@/components/form";
import { EmptyState, Loading } from "@/components/states";

type Suggestions = components["schemas"]["UserStorySuggestions"];
type GeneratedStory = components["schemas"]["GeneratedUserStory"];

const EXAMPLE =
  "Exporter le planning des salles en PDF. Recevoir un rappel une heure avant une réunion. Signaler un équipement en panne dans une salle.";

/** Une suggestion à relire : modifiable, et enregistrée seulement si le Product Owner la crée. */
function SuggestionCard({ story, number, projectId }: { story: GeneratedStory; number: number; projectId: number }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StoryInput>({
    resolver: zodResolver(storySchema),
    defaultValues: {
      title: story.title ?? "",
      description: story.description ?? "",
      acceptanceCriteria: story.acceptanceCriteria ?? "",
      epicId: "",
    },
  });

  const onSubmit = async (values: StoryInput) => {
    setServerError(null);
    const { data, error, response } = await api.POST("/api/user-stories", { body: toStoryBody(values, projectId) });
    if (data) setCreated(values.title);
    else if (response.status !== 401) setServerError(apiErrorMessage(response, error));
  };

  if (created !== null) {
    return (
      <li className="rounded border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900">
        <p role="status">✓ « {created} » a été ajoutée au projet.</p>
      </li>
    );
  }
  return (
    <li className="rounded border border-slate-200 bg-white p-4">
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        aria-label={`Suggestion ${number}`}
        className="flex flex-col gap-3"
      >
        <FormError message={serverError} />
        <Field label="Titre" error={errors.title?.message}>
          <input {...register("title")} aria-invalid={!!errors.title} className={inputClass} />
        </Field>
        <Field label="Description" error={errors.description?.message}>
          <textarea {...register("description")} rows={2} aria-invalid={!!errors.description} className={inputClass} />
        </Field>
        <Field label="Critères d'acceptation" error={errors.acceptanceCriteria?.message}>
          <textarea
            {...register("acceptanceCriteria")}
            rows={4}
            aria-invalid={!!errors.acceptanceCriteria}
            className={inputClass}
          />
        </Field>
        <SubmitButton pending={isSubmitting}>Ajouter au projet</SubmitButton>
      </form>
    </li>
  );
}

function Results({ result, projectId }: { result: Suggestions; projectId: number }) {
  const stories = result.stories ?? [];
  return (
    <section aria-labelledby="suggestions-title" className="flex max-w-2xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="suggestions-title" className="text-xl font-semibold">
          Suggestions à relire
        </h2>
        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">
          {result.source === "LLM" ? `Générées par IA (${result.generator})` : "Générées sans IA (règles simples)"}
        </span>
      </div>
      <p role="status" className="rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">
        {result.notice}
      </p>
      {stories.length === 0 ? (
        <EmptyState>Aucune suggestion. Décrivez le besoin avec plus de détails.</EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {stories.map((story, i) => (
            <SuggestionCard key={i} story={story} number={i + 1} projectId={projectId} />
          ))}
        </ul>
      )}
    </section>
  );
}

export function StorySuggestions({ projectId }: { projectId: number }) {
  const [serverError, setServerError] = useState<string | null>(null);
  // Le numéro de demande sert de clé : de nouvelles suggestions remplacent les anciens formulaires
  const [answer, setAnswer] = useState<{ request: number; result: Suggestions } | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SuggestionRequestInput>({
    resolver: zodResolver(suggestionRequestSchema),
    defaultValues: { description: "" },
  });

  const onSubmit = async (values: SuggestionRequestInput) => {
    setServerError(null);
    const { data, error, response } = await api.POST("/api/user-stories/generate", { body: values });
    if (data) setAnswer((previous) => ({ request: (previous?.request ?? 0) + 1, result: data }));
    else if (response.status !== 401) {
      setServerError(
        response.status === 503
          ? "La génération n'est pas disponible pour le moment. Vous pouvez créer la user story à la main."
          : apiErrorMessage(response, error),
      );
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex max-w-2xl flex-col gap-3">
        <FormError message={serverError} />
        <Field label="Décrivez le besoin" error={errors.description?.message}>
          <textarea
            {...register("description")}
            rows={5}
            aria-invalid={!!errors.description}
            aria-describedby="besoin-aide"
            className={inputClass}
          />
        </Field>
        <p id="besoin-aide" className="text-sm text-slate-500">
          Une phrase par besoin, en commençant par un verbe. Rien n&apos;est enregistré tant que vous n&apos;ajoutez
          pas une suggestion au projet.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            Suggérer des stories
          </button>
          <button
            type="button"
            onClick={() => setValue("description", EXAMPLE, { shouldValidate: true })}
            className="text-sm text-slate-700 underline"
          >
            Remplir avec un exemple
          </button>
        </div>
        {isSubmitting && <Loading label="Génération en cours, cela peut prendre quelques secondes…" />}
      </form>
      {answer && <Results key={answer.request} result={answer.result} projectId={projectId} />}
    </div>
  );
}
