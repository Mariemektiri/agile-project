import { Suspense } from "react";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

let pathname = "/projects";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
import { NavLinks } from "../nav-links";
import { SessionProvider } from "../session-provider";
import type { Role } from "@/lib/session";

async function renderFor(role: Role) {
  const session = Promise.resolve({ username: "u", role, expiresAt: 9_999_999_999 });
  // La session est une promesse lue par use() : on laisse React la résoudre.
  await act(async () => {
    render(
    <SessionProvider sessionPromise={session}>
      <Suspense fallback={null}>
        <nav>
          <NavLinks />
        </nav>
      </Suspense>
    </SessionProvider>,
    );
  });
}

const linkNames = async () => {
  await screen.findAllByRole("link");
  return screen.getAllByRole("link").map((a) => a.textContent);
};

describe("NavLinks selon le rôle", () => {
  it("PO : projets et tableau de bord, pas le sprint", async () => {
    await renderFor("PO");
    expect(await linkNames()).toEqual(["Projets", "Tableau de bord"]);
  });

  it("Scrum Master : tout", async () => {
    await renderFor("SCRUM_MASTER");
    expect(await linkNames()).toEqual(["Projets", "Tableau de bord", "Sprint en cours"]);
  });

  it("DEV : seulement le sprint en cours", async () => {
    await renderFor("DEV");
    expect(await linkNames()).toEqual(["Sprint en cours"]);
  });

  it("marque le lien de la page courante (sous-pages comprises) avec aria-current", async () => {
    pathname = "/projects/4/backlog";
    await renderFor("SCRUM_MASTER");
    await screen.findAllByRole("link");
    expect(screen.getByRole("link", { name: "Projets" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Sprint en cours" })).not.toHaveAttribute("aria-current");
  });
});
