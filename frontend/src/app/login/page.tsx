import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Connexion · Agile Project" };

async function LoginFormWithParams({ searchParams }: PageProps<"/login">) {
  const { expired } = await searchParams;
  return <LoginForm expired={expired === "1"} />;
}

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-8 shadow">
        <h1 className="mb-6 text-xl font-semibold">Agile Project</h1>
        <Suspense fallback={<LoginForm expired={false} />}>
          <LoginFormWithParams {...props} />
        </Suspense>
      </div>
    </main>
  );
}
