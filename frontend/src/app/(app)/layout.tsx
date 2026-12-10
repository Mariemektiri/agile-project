import { Sidebar } from "@/components/sidebar";
import { SessionProvider } from "@/components/session-provider";
import { getSession } from "@/lib/auth";

export default function AppLayout({ children }: LayoutProps<"/">) {
  // Promesse non attendue : les composants qui lisent le rôle le font sous <Suspense>.
  const sessionPromise = getSession();
  return (
    <SessionProvider sessionPromise={sessionPromise}>
      <a
        href="#contenu"
        className="sr-only rounded bg-white px-4 py-2 font-medium text-slate-900 shadow focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
      >
        Aller au contenu
      </a>
      {/* Mobile : barre de navigation en haut ; à partir de md : barre latérale */}
      <div className="flex min-h-screen flex-col md:flex-row">
        <Sidebar />
        <main id="contenu" tabIndex={-1} className="min-w-0 flex-1 p-4 focus:outline-none sm:p-6 md:p-8">
          {children}
        </main>
      </div>
    </SessionProvider>
  );
}
