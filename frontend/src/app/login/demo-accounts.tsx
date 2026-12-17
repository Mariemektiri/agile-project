import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/demo";

type Props = {
  /** Action de connexion du formulaire principal : un clic connecte avec le compte choisi. */
  formAction: (data: FormData) => void;
  pending: boolean;
};

export function DemoAccounts({ formAction, pending }: Props) {
  return (
    <section aria-labelledby="demo-title" className="mt-6 border-t border-slate-200 pt-4">
      <h2 id="demo-title" className="text-sm font-semibold">
        Comptes de démonstration
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Choisissez un rôle pour entrer directement. Mot de passe commun :{" "}
        <code className="rounded bg-slate-100 px-1">{DEMO_PASSWORD}</code>
      </p>
      <ul className="mt-3 flex flex-col gap-2">
        {DEMO_ACCOUNTS.map((account) => (
          <li key={account.username}>
            <form action={formAction}>
              <input type="hidden" name="username" value={account.username} />
              <input type="hidden" name="password" value={DEMO_PASSWORD} />
              <button
                type="submit"
                disabled={pending}
                className="w-full rounded border border-slate-300 px-3 py-2 text-left text-sm hover:bg-slate-50 disabled:opacity-60"
              >
                <span className="font-medium">{account.label}</span>{" "}
                <span className="text-slate-600">({account.username})</span>
                <span className="block text-slate-600">{account.hint}</span>
              </button>
            </form>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-slate-600">
        Données fictives, partagées entre les visiteurs et réinitialisées chaque nuit. N&apos;y saisissez aucune
        information personnelle.
      </p>
    </section>
  );
}
