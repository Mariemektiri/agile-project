import { Suspense } from "react";
import Link from "next/link";
import { logout } from "@/app/actions";
import { getSession } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/session";
import { NavLinks } from "./nav-links";

async function CurrentUser() {
  const session = await getSession();
  if (!session) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 md:flex-col md:items-start md:gap-3">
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
    <aside className="flex w-full shrink-0 flex-col gap-3 bg-slate-900 p-4 text-white md:w-60 md:justify-between md:p-5">
      <nav
        aria-label="Navigation principale"
        className="flex flex-wrap items-center gap-x-4 gap-y-2 md:flex-col md:items-start md:gap-2"
      >
        <Link href="/" className="text-lg font-semibold md:mb-4">
          Agile Project
        </Link>
        <Suspense>
          <NavLinks />
        </Suspense>
      </nav>
      <Suspense fallback={<p className="text-sm text-slate-400">Chargement…</p>}>
        <CurrentUser />
      </Suspense>
    </aside>
  );
}
