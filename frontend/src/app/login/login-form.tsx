"use client";

import { useActionState } from "react";
import { login, type LoginState } from "../actions";
import { DemoAccounts } from "./demo-accounts";

export function LoginForm({ expired, demo = false }: { expired: boolean; demo?: boolean }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <>
      <form action={formAction} className="flex flex-col gap-4">
        {expired && !state.error && (
          <p className="rounded bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Votre session a expiré. Reconnectez-vous.
          </p>
        )}
        {state.error && (
          <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.error}
          </p>
        )}
        <label className="flex flex-col gap-1 text-sm font-medium">
          Nom d&apos;utilisateur
          <input
            name="username"
            autoComplete="username"
            defaultValue={state.username}
            required
            className="rounded border border-slate-300 px-3 py-2 font-normal"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Mot de passe
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="rounded border border-slate-300 px-3 py-2 font-normal"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-slate-900 px-4 py-2 font-medium text-white disabled:opacity-60"
        >
          {pending ? "Connexion…" : "Se connecter"}
        </button>
      </form>
      {demo && <DemoAccounts formAction={formAction} pending={pending} />}
    </>
  );
}
