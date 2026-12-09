import { Suspense } from "react";
import Link from "next/link";
import { logout } from "@/app/actions";
import { getSession } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/session";

async function CurrentUser() {
  const session = await getSession();
  if (!session) return null;
  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="font-medium" data-testid="sidebar-username">{session.username}</p>
        <p className="text-sm text-slate-400" data-testid="sidebar-role">
          {ROLE_LABELS[session.role]}
        </p>
      </div>
      <form action={logout}>
        <button type="submit" className="text-sm text-slate-300 underline hover:text-white">
          Se déconnecter
        </button>
      </form>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="flex w-60 shrink-0 flex-col justify-between bg-slate-900 p-5 text-white">
      <nav className="flex flex-col gap-2">
        <Link href="/" className="mb-4 text-lg font-semibold">
          Agile Project
        </Link>
        <Link href="/" className="text-slate-300 hover:text-white">
          Product backlogs
        </Link>
      </nav>
      <Suspense fallback={<p className="text-sm text-slate-400">Chargement…</p>}>
        <CurrentUser />
      </Suspense>
    </aside>
  );
}
