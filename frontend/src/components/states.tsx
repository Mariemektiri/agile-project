import Link from "next/link";
import type { ReactNode } from "react";

export function Loading({ label = "Chargement…" }: { label?: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-slate-500">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
      {label}
    </p>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded border border-red-200 bg-red-50 px-4 py-3 text-red-800">
      <p>{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-2 text-sm font-medium underline">
          Réessayer
        </button>
      )}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded border border-dashed border-slate-300 px-4 py-6 text-center text-slate-500">
      {children}
    </div>
  );
}

export function Forbidden({ message }: { message: string }) {
  return (
    <div className="rounded border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
      <p>{message}</p>
      <Link href="/projects" className="mt-2 inline-block text-sm underline">
        Retour aux projets
      </Link>
    </div>
  );
}

export function ButtonLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
    >
      {children}
    </Link>
  );
}
