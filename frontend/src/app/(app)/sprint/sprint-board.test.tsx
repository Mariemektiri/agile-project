import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Task } from "@/lib/sprint";

const PUT = vi.fn();
vi.mock("@/lib/api", () => ({ api: { PUT: (...args: unknown[]) => PUT(...args) } }));

import { SprintBoard } from "./sprint-board";

const tasks: Task[] = [
  { id: 1, title: "Écrire l'API", status: "TODO" },
  { id: 2, title: "Tester", status: "IN_PROGRESS" },
];

function Board({ canMove = true }: { canMove?: boolean }) {
  const [list, setList] = useState(tasks);
  return <SprintBoard tasks={list} setTasks={(update) => setList(update)} canMove={canMove} />;
}

const column = (name: string) => screen.getByRole("region", { name: `Colonne ${name}` });

describe("SprintBoard", () => {
  beforeEach(() => PUT.mockReset());

  it("range les tâches dans les trois colonnes", () => {
    render(<Board />);
    expect(within(column("À faire")).getByText("Écrire l'API")).toBeInTheDocument();
    expect(within(column("En cours")).getByText("Tester")).toBeInTheDocument();
    expect(within(column("Terminé")).getByText("Aucune tâche")).toBeInTheDocument();
  });

  it("déplace une carte sans glisser (bouton) et appelle PUT /api/tasks/{id}/status", async () => {
    PUT.mockResolvedValue({ data: { ...tasks[0], status: "IN_PROGRESS" }, response: new Response(null, { status: 200 }) });
    render(<Board />);
    const user = userEvent.setup();
    await user.click(within(column("À faire")).getByRole("button", { name: "→ En cours" }));

    expect(within(column("En cours")).getByText("Écrire l'API")).toBeInTheDocument();
    expect(PUT).toHaveBeenCalledWith("/api/tasks/{id}/status", {
      params: { path: { id: 1 }, query: { status: "IN_PROGRESS" } },
    });
  });

  it("remet la carte en place et propose de réessayer si l'API refuse", async () => {
    PUT.mockResolvedValue({
      data: undefined,
      error: { message: "Accès refusé" },
      response: new Response(null, { status: 403 }),
    });
    render(<Board />);
    const user = userEvent.setup();
    await user.click(within(column("À faire")).getByRole("button", { name: "→ Terminé" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("remise à sa place");
    expect(within(alert).getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
    expect(within(column("À faire")).getByText("Écrire l'API")).toBeInTheDocument();
  });

  it("en lecture seule, aucune commande de déplacement", () => {
    render(<Board canMove={false} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
