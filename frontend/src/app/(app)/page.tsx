import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/permissions";

async function RedirectByRole(): Promise<null> {
  const session = await getSession();
  // Le DEV n'a pas accès aux projets : il arrive sur le tableau du sprint.
  redirect(can(session?.role, "viewProjects") ? "/projects" : "/sprint");
}

export default function HomePage() {
  return (
    <Suspense>
      <RedirectByRole />
    </Suspense>
  );
}
