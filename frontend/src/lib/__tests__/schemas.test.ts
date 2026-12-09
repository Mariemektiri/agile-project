import { describe, expect, it } from "vitest";
import {
  epicSchema,
  moscowSchema,
  prioritySchema,
  projectSchema,
  statusSchema,
  storySchema,
  toStoryBody,
} from "../schemas";

const firstError = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? null : r.error!.issues[0].message;

describe("projectSchema", () => {
  it("exige un nom non vide (espaces retirés)", () => {
    expect(firstError(projectSchema.safeParse({ name: "   " }))).toBe("Le nom est obligatoire");
    expect(projectSchema.parse({ name: "  Mon projet " })).toEqual({ name: "Mon projet" });
  });

  it("refuse plus de 255 caractères", () => {
    expect(firstError(projectSchema.safeParse({ name: "x".repeat(256) }))).toBe("255 caractères maximum");
    expect(projectSchema.safeParse({ name: "x".repeat(255) }).success).toBe(true);
  });
});

describe("epicSchema et storySchema", () => {
  it("titre obligatoire, description facultative", () => {
    expect(firstError(epicSchema.safeParse({ title: "", description: "" }))).toBe("Le titre est obligatoire");
    expect(epicSchema.safeParse({ title: "Auth", description: "" }).success).toBe(true);
  });

  it("epicId vide ou numérique", () => {
    const base = { title: "S", description: "", acceptanceCriteria: "" };
    expect(storySchema.safeParse({ ...base, epicId: "" }).success).toBe(true);
    expect(storySchema.safeParse({ ...base, epicId: "12" }).success).toBe(true);
    expect(firstError(storySchema.safeParse({ ...base, epicId: "abc" }))).toBe("Epic invalide");
  });

  it("toStoryBody crée une story TODO rattachée au projet et à l'epic", () => {
    expect(
      toStoryBody({ title: "S", description: "", acceptanceCriteria: "Ok", epicId: "4" }, 7),
    ).toEqual({
      title: "S",
      description: undefined,
      acceptanceCriteria: "Ok",
      status: "TODO",
      productBacklog: { id: 7 },
      epic: { id: 4 },
    });
    expect(toStoryBody({ title: "S", description: "", acceptanceCriteria: "", epicId: "" }, 7).epic).toBeUndefined();
  });
});

describe("schémas de modification", () => {
  it("priorité : entier >= 1", () => {
    expect(prioritySchema.safeParse({ priority: 3 }).success).toBe(true);
    expect(firstError(prioritySchema.safeParse({ priority: 0 }))).toBe("La priorité doit être supérieure ou égale à 1");
    expect(firstError(prioritySchema.safeParse({ priority: 1.5 }))).toBe("La priorité doit être un entier");
    expect(firstError(prioritySchema.safeParse({ priority: NaN }))).toBe("La priorité doit être un nombre");
  });

  it("MoSCoW et statut : valeurs de l'API uniquement", () => {
    expect(moscowSchema.safeParse({ moscowPriority: "SHOULD" }).success).toBe(true);
    expect(firstError(moscowSchema.safeParse({ moscowPriority: "" }))).toBe("Choisissez une priorité MoSCoW");
    expect(statusSchema.safeParse({ status: "IN_PROGRESS" }).success).toBe(true);
    expect(statusSchema.safeParse({ status: "BLOCKED" }).success).toBe(false);
  });
});
