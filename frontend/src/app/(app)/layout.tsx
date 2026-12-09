import { Sidebar } from "@/components/sidebar";
import { SessionProvider } from "@/components/session-provider";
import { getSession } from "@/lib/auth";

export default function AppLayout({ children }: LayoutProps<"/">) {
  // Promesse non attendue : les composants qui lisent le rôle le font sous <Suspense>.
  const sessionPromise = getSession();
  return (
    <SessionProvider sessionPromise={sessionPromise}>
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8">{children}</main>
      </div>
    </SessionProvider>
  );
}
