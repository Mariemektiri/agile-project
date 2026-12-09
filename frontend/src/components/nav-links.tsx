"use client";

import Link from "next/link";
import { can } from "@/lib/permissions";
import { useSession } from "./session-provider";

export function NavLinks() {
  const role = useSession()?.role;
  return (
    <>
      {can(role, "viewProjects") && (
        <Link href="/projects" className="text-slate-300 hover:text-white">
          Projets
        </Link>
      )}
      {can(role, "viewSprintBoard") && (
        <Link href="/sprint" className="text-slate-300 hover:text-white">
          Sprint en cours
        </Link>
      )}
    </>
  );
}
