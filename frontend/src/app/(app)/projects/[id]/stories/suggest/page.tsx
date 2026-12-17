"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { can } from "@/lib/permissions";
import { useSession } from "@/components/session-provider";
import { Forbidden, Loading } from "@/components/states";
import { StorySuggestions } from "./story-suggestions";

function Content() {
  const session = useSession();
  const { id } = useParams<{ id: string }>();
  if (!can(session?.role, "generateStories")) {
    return <Forbidden message="Seul le Product Owner peut demander des suggestions de user stories." />;
  }
  return <StorySuggestions projectId={Number(id)} />;
}

function BackToProject() {
  const { id } = useParams<{ id: string }>();
  return (
    <Link href={`/projects/${id}`} className="text-sm text-slate-500 underline">
      ← Projet
    </Link>
  );
}

export default function SuggestStoriesPage() {
  return (
    <section className="flex flex-col gap-4">
      <Suspense>
        <BackToProject />
      </Suspense>
      <h1 className="text-2xl font-semibold">Suggérer des user stories</h1>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </section>
  );
}
