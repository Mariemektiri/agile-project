import { Suspense } from "react";
import { isDemoMode } from "@/lib/demo";
import { ApiStatus } from "./api-status";
import { LoginForm } from "./login-form";

export const metadata = { title: "Connexion · Agile Project" };

// L'action de connexion peut attendre le réveil de l'API (durée maximale sur Vercel)
export const maxDuration = 60;

async function LoginFormWithParams({ searchParams }: PageProps<"/login">) {
  const { expired } = await searchParams;
  return <LoginForm expired={expired === "1"} demo={isDemoMode()} />;
}

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-8 shadow">
        <h1 className="mb-6 text-xl font-semibold">Agile Project</h1>
        <ApiStatus />
        <Suspense fallback={<LoginForm expired={false} />}>
          <LoginFormWithParams {...props} />
        </Suspense>
      </div>
    </main>
  );
}
