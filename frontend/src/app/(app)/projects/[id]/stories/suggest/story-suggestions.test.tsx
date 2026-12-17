import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const POST = vi.fn();
vi.mock("@/lib/api", () => ({ api: { POST: (...args: unknown[]) => POST(...args) } }));

import { StorySuggestions } from "./story-suggestions";

const ok = (data: unknown) => ({ data, error: undefined, response: new Response(null, { status: 200 }) });
const ko = (status: number, message: string) => ({
  data: undefined,
  error: { message },
  response: new Response(null, { status }),
});
const suggestions = (source: "LLM" | "FALLBACK", titles: string[]) => ({
  source,
  generator: source === "LLM" ? "claude-haiku-5-5" : "regles-simples",
  reviewRequired: true,
  notice: "À relire par le Product Owner.",
  stories: titles.map((title) => ({ title, description: `Je veux ${title}`, acceptanceCriteria: "Critère" })),
});

async function demander(texte = "Exporter le backlog") {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/Décrivez le besoin/), texte);
  await user.click(screen.getByRole("button", { name: "Suggérer des stories" }));
  return user;
}

describe("StorySuggestions", () => {
  beforeEach(() => POST.mockReset());

  it("refuse une description vide sans appeler l'API", async () => {
    render(<StorySuggestions projectId={5} />);
    await userEvent.click(screen.getByRole("button", { name: "Suggérer des stories" }));

    expect(await screen.findByText("La description est obligatoire")).toBeInTheDocument();
    expect(POST).not.toHaveBeenCalled();
  });

  it("affiche les suggestions et n'enregistre rien tout seul", async () => {
    POST.mockResolvedValueOnce(ok(suggestions("LLM", ["Exporter", "Importer"])));
    render(<StorySuggestions projectId={5} />);
    await demander();

    expect(await screen.findAllByRole("form", { name: /Suggestion/ })).toHaveLength(2);
    expect(screen.getByText(/Générées par IA \(claude-haiku-5-5\)/)).toBeInTheDocument();
    expect(screen.getByText("À relire par le Product Owner.")).toBeInTheDocument();
    expect(POST.mock.calls).toEqual([["/api/user-stories/generate", { body: { description: "Exporter le backlog" } }]]);
  });

  it("crée seulement la suggestion choisie, avec les corrections du Product Owner", async () => {
    POST.mockResolvedValueOnce(ok(suggestions("FALLBACK", ["Exporter", "Importer"]))).mockResolvedValueOnce(ok({ id: 1 }));
    render(<StorySuggestions projectId={5} />);
    const user = await demander();

    const card = within(await screen.findByRole("form", { name: "Suggestion 2" }));
    await user.type(card.getByLabelText("Titre"), " un CSV");
    await user.click(card.getByRole("button", { name: "Ajouter au projet" }));

    expect(await screen.findByText(/« Importer un CSV » a été ajoutée/)).toBeInTheDocument();
    expect(screen.getByText("Générées sans IA (règles simples)")).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Suggestion 1" })).toBeInTheDocument();
    expect(POST).toHaveBeenCalledTimes(2);
    expect(POST.mock.calls[1]).toEqual([
      "/api/user-stories",
      {
        body: {
          title: "Importer un CSV",
          description: "Je veux Importer",
          acceptanceCriteria: "Critère",
          status: "TODO",
          productBacklog: { id: 5 },
          epic: undefined,
        },
      },
    ]);
  });

  it("une nouvelle demande remplace les suggestions précédentes", async () => {
    POST.mockResolvedValueOnce(ok(suggestions("LLM", ["Ancienne"]))).mockResolvedValueOnce(
      ok(suggestions("LLM", ["Nouvelle"])),
    );
    render(<StorySuggestions projectId={5} />);
    const user = await demander();
    expect(await screen.findByDisplayValue("Ancienne")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Suggérer des stories" }));
    expect(await screen.findByDisplayValue("Nouvelle")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Ancienne")).not.toBeInTheDocument();
  });

  it.each([
    [503, "Generation non configuree", /n'est pas disponible pour le moment/],
    [429, "Limite de 3 générations atteinte", /Limite de 3 générations atteinte/],
  ])("explique une erreur %s", async (status, message, attendu) => {
    POST.mockResolvedValueOnce(ko(status, message));
    render(<StorySuggestions projectId={5} />);
    await demander();
    expect(await screen.findByRole("alert")).toHaveTextContent(attendu);
  });
});
