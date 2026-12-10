import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const POST = vi.fn();
vi.mock("@/lib/api", () => ({ api: { POST: (...args: unknown[]) => POST(...args) } }));

import { SprintForm } from "./sprint-form";

const ok = (data: unknown) => ({ data, error: undefined, response: new Response(null, { status: 200 }) });

describe("SprintForm", () => {
  beforeEach(() => POST.mockReset());

  it("refuse une fin antérieure au début, sans appeler l'API", async () => {
    render(<SprintForm onCreated={vi.fn()} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Nom du sprint/), "Sprint 1");
    await user.type(screen.getByLabelText(/Début/), "2026-03-06");
    await user.type(screen.getByLabelText(/Fin/), "2026-03-02");
    await user.click(screen.getByRole("button", { name: "Créer le sprint" }));

    expect(await screen.findByLabelText(/Fin/)).toHaveAttribute("aria-invalid", "true");
    expect(POST).not.toHaveBeenCalled();
  });

  it("crée le sprint puis son sprint backlog, et vide le formulaire", async () => {
    POST.mockResolvedValueOnce(ok({ id: 9, name: "Sprint 1" })).mockResolvedValueOnce(ok({ id: 3 }));
    const onCreated = vi.fn();
    render(<SprintForm onCreated={onCreated} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Nom du sprint/), "Sprint 1");
    await user.type(screen.getByLabelText(/Début/), "2026-03-02");
    await user.type(screen.getByLabelText(/Fin/), "2026-03-06");
    await user.click(screen.getByRole("button", { name: "Créer le sprint" }));

    await vi.waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(POST.mock.calls[0]).toEqual([
      "/api/sprints",
      { body: { name: "Sprint 1", startDate: "2026-03-02", endDate: "2026-03-06" } },
    ]);
    expect(POST.mock.calls[1][0]).toBe("/api/sprint-backlogs");
    expect(screen.getByLabelText(/Nom du sprint/)).toHaveValue("");
  });

  it("affiche l'erreur de l'API", async () => {
    POST.mockResolvedValueOnce({
      data: undefined,
      error: { message: "Accès refusé" },
      response: new Response(null, { status: 403 }),
    });
    render(<SprintForm onCreated={vi.fn()} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Nom du sprint/), "Sprint 1");
    await user.type(screen.getByLabelText(/Début/), "2026-03-02");
    await user.type(screen.getByLabelText(/Fin/), "2026-03-06");
    await user.click(screen.getByRole("button", { name: "Créer le sprint" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});
