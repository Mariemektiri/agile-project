import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EmptyState, ErrorState, Forbidden, Loading } from "../states";
import { Field, FormError, SubmitButton } from "../form";

describe("états partagés", () => {
  it("Loading est annoncé comme statut", () => {
    render(<Loading label="Chargement des projets…" />);
    expect(screen.getByRole("status")).toHaveTextContent("Chargement des projets…");
  });

  it("ErrorState est une alerte et « Réessayer » appelle onRetry (clavier compris)", async () => {
    const onRetry = vi.fn();
    render(<ErrorState message="API injoignable" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("API injoignable");

    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole("button", { name: "Réessayer" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("ErrorState sans onRetry n'affiche pas de bouton", () => {
    render(<ErrorState message="Erreur" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("Forbidden propose un retour aux projets", () => {
    render(<Forbidden message="Accès refusé" />);
    expect(screen.getByRole("link", { name: "Retour aux projets" })).toHaveAttribute("href", "/projects");
  });

  it("EmptyState affiche son contenu", () => {
    render(<EmptyState>Aucun projet</EmptyState>);
    expect(screen.getByText("Aucun projet")).toBeInTheDocument();
  });
});

describe("formulaires", () => {
  it("Field associe le libellé au champ et affiche l'erreur", () => {
    render(
      <Field label="Titre" error="Le titre est obligatoire">
        <input aria-invalid />
      </Field>,
    );
    const input = screen.getByLabelText(/Titre/);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Le titre est obligatoire")).toBeInTheDocument();
  });

  it("SubmitButton est désactivé pendant l'envoi", () => {
    const { rerender } = render(<SubmitButton pending={false}>Créer</SubmitButton>);
    expect(screen.getByRole("button", { name: "Créer" })).toBeEnabled();
    rerender(<SubmitButton pending>Créer</SubmitButton>);
    expect(screen.getByRole("button", { name: "Enregistrement…" })).toBeDisabled();
  });

  it("FormError n'affiche rien sans message, une alerte sinon", () => {
    const { rerender } = render(<FormError message={null} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    rerender(<FormError message="Erreur serveur" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Erreur serveur");
  });
});
