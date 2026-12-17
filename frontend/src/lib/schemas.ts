import { z } from "zod";

// Les colonnes texte de l'API sont des VARCHAR(255) (longueur JPA par défaut) :
// au-delà, MySQL refuse l'insertion et l'API répond 500.
const MAX = 255;
const tooLong = `${MAX} caractères maximum`;
// Textes plus longs d'une user story (migration V7)
const longText = (max: number) => z.string().trim().max(max, `${max} caractères maximum`);

const requiredText = (label: string) =>
  z.string().trim().min(1, `${label} est obligatoire`).max(MAX, tooLong);
const optionalText = z.string().trim().max(MAX, tooLong);

export const STORY_STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;
export const MOSCOW_PRIORITIES = ["MUST", "SHOULD", "COULD", "WONT"] as const;

export const STATUS_LABELS: Record<(typeof STORY_STATUSES)[number], string> = {
  TODO: "À faire",
  IN_PROGRESS: "En cours",
  DONE: "Terminée",
};

export const MOSCOW_LABELS: Record<(typeof MOSCOW_PRIORITIES)[number], string> = {
  MUST: "Must have",
  SHOULD: "Should have",
  COULD: "Could have",
  WONT: "Won't have",
};

export const projectSchema = z.object({
  name: requiredText("Le nom"),
});

export const epicSchema = z.object({
  title: requiredText("Le titre"),
  description: optionalText,
});

export const storySchema = z.object({
  title: requiredText("Le titre"),
  description: longText(1000),
  acceptanceCriteria: longText(2000),
  // "" = aucun epic, sinon l'id de l'epic
  epicId: z.string().regex(/^\d*$/, "Epic invalide"),
});

export const suggestionRequestSchema = z.object({
  // Même limite que story-generation.max-description-length dans l'API
  description: longText(4000).min(1, "La description est obligatoire"),
});

export const prioritySchema = z.object({
  priority: z
    .number({ error: "La priorité doit être un nombre" })
    .int("La priorité doit être un entier")
    .min(1, "La priorité doit être supérieure ou égale à 1"),
});

export const moscowSchema = z.object({
  moscowPriority: z.enum(MOSCOW_PRIORITIES, { error: "Choisissez une priorité MoSCoW" }),
});

export const statusSchema = z.object({
  status: z.enum(STORY_STATUSES, { error: "Choisissez un statut" }),
});

export type ProjectInput = z.infer<typeof projectSchema>;
export type EpicInput = z.infer<typeof epicSchema>;
export type StoryInput = z.infer<typeof storySchema>;
export type SuggestionRequestInput = z.infer<typeof suggestionRequestSchema>;
export type PriorityInput = z.infer<typeof prioritySchema>;
export type MoscowInput = z.infer<typeof moscowSchema>;
export type StatusInput = z.infer<typeof statusSchema>;

/** Corps envoyé à POST /api/user-stories : nouvelle story au statut TODO. */
export function toStoryBody(input: StoryInput, projectId: number) {
  return {
    title: input.title,
    description: input.description || undefined,
    acceptanceCriteria: input.acceptanceCriteria || undefined,
    status: "TODO" as const,
    productBacklog: { id: projectId },
    epic: input.epicId ? { id: Number(input.epicId) } : undefined,
  };
}

export const sprintSchema = z
  .object({
    name: requiredText("Le nom"),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La date de début est obligatoire"),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La date de fin est obligatoire"),
  })
  .refine((v) => v.endDate >= v.startDate, {
    path: ["endDate"],
    message: "La date de fin doit être postérieure ou égale à la date de début",
  });

export type SprintInput = z.infer<typeof sprintSchema>;
