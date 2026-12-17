import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const login = vi.fn();
vi.mock("../actions", () => ({ login: (...args: unknown[]) => login(...args) }));

import { LoginForm } from "./login-form";

import { DEMO_PASSWORD, isDemoMode } from "@/lib/demo";

describe("LoginForm", () => {
  beforeEach(() => login.mockReset());

  it("champs étiquetés, avec l'autocomplétion attendue", () => {
    render(<LoginForm expired={false} />);
    expect(screen.getByLabelText("Nom d'utilisateur")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Mot de passe")).toHaveAttribute("type", "password");
  });

  it("signale une session expirée", () => {
    render(<LoginForm expired />);
    expect(screen.getByText(/session a expiré/)).toBeInTheDocument();
  });

  it("envoie les identifiants au clavier et affiche l'erreur renvoyée", async () => {
    login.mockResolvedValue({ error: "Identifiants invalides.", username: "alice" });
    render(<LoginForm expired={false} />);

    const user = userEvent.setup();
    await user.tab();
    await user.keyboard("alice");
    await user.tab();
    await user.keyboard("mauvais{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent("Identifiants invalides.");
    const formData = login.mock.calls[0][1] as FormData;
    expect(formData.get("username")).toBe("alice");
    expect(formData.get("password")).toBe("mauvais");
    // Le nom saisi est conservé après l'erreur
    expect(screen.getByLabelText("Nom d'utilisateur")).toHaveValue("alice");
  });

  it("n'affiche pas les comptes de démonstration par défaut", () => {
    render(<LoginForm expired={false} />);
    expect(screen.queryByText("Comptes de démonstration")).not.toBeInTheDocument();
  });

  it.each([
    ["Product Owner", "camille.po"],
    ["Scrum Master", "julien.sm"],
    ["Développeur", "sarah.dev"],
  ])("en mode démo, un clic connecte en tant que %s", async (role, username) => {
    login.mockResolvedValue({});
    render(<LoginForm expired={false} demo />);
    expect(screen.getByText(DEMO_PASSWORD)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: new RegExp(role) }));

    const formData = login.mock.calls[0][1] as FormData;
    expect(formData.get("username")).toBe(username);
    expect(formData.get("password")).toBe(DEMO_PASSWORD);
  });

  it("le mode démo demande la valeur exacte \"true\"", () => {
    expect(isDemoMode({ DEMO_MODE: "true" })).toBe(true);
    expect(isDemoMode({ DEMO_MODE: "false" })).toBe(false);
    expect(isDemoMode({})).toBe(false);
  });
});
