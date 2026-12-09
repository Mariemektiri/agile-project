"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { can, type Action } from "@/lib/permissions";
import { useSession } from "./session-provider";

const LINKS: { href: string; label: string; action: Action }[] = [
  { href: "/projects", label: "Projets", action: "viewProjects" },
  { href: "/dashboard", label: "Tableau de bord", action: "viewDashboard" },
  { href: "/sprint", label: "Sprint en cours", action: "viewSprintBoard" },
];

export function NavLinks() {
  const role = useSession()?.role;
  const pathname = usePathname() ?? "";
  return (
    <>
      {LINKS.filter((l) => can(role, l.action)).map((l) => {
        const current = pathname === l.href || pathname.startsWith(`${l.href}/`);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={current ? "page" : undefined}
            className={current ? "font-semibold text-white underline underline-offset-4" : "text-slate-300 hover:text-white"}
          >
            {l.label}
          </Link>
        );
      })}
    </>
  );
}
