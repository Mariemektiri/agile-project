import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { readBurndown } from "@/lib/dashboard";
import { BurndownChart } from "./burndown-chart";

// Scénario de référence du backend (BurndownCalculatorTest)
const burndown = readBurndown({
  sprintId: 7,
  unit: "STORY_POINTS",
  total: 11,
  excludedStoryIds: [5],
  days: [
    { date: "2026-03-02", remaining: 11, ideal: 11 },
    { date: "2026-03-03", remaining: 6, ideal: 8.25 },
    { date: "2026-03-04", remaining: 5, ideal: 5.5 },
    { date: "2026-03-05", remaining: 3, ideal: 2.75 },
    { date: "2026-03-06", remaining: null, ideal: 0 },
  ],
});

describe("BurndownChart", () => {
  it("décrit le graphique pour les lecteurs d'écran et affiche la légende", () => {
    render(<BurndownChart burndown={burndown} />);
    expect(screen.getByRole("img", { name: /Burndown en story points/ })).toBeInTheDocument();
    expect(screen.getByTestId("burndown-legend")).toHaveTextContent("Restant réel");
    expect(screen.getByTestId("burndown-legend")).toHaveTextContent("Idéal");
  });

  it("tableau des données identique à la réponse de l'API, jour futur vide", () => {
    render(<BurndownChart burndown={burndown} />);
    const table = screen.getByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Restant (story points)" })).toBeInTheDocument();
    const rows = within(table).getAllByRole("row").slice(1).map((r) =>
      within(r).getAllByRole("cell").map((c) => c.textContent),
    );
    expect(rows).toEqual([
      ["2026-03-02", "11", "11"],
      ["2026-03-03", "6", "8,25"],
      ["2026-03-04", "5", "5,5"],
      ["2026-03-05", "3", "2,75"],
      ["2026-03-06", "—", "0"],
    ]);
  });
});
