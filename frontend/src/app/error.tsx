"use client";

/**
 * Root error boundary.
 *
 * `(portal)/layout.tsx` is a Server Component auth gate: a 401 redirects to `/login`, but every
 * other failure propagates out of the layout. The realistic case is `ECONNREFUSED` while the
 * backend container restarts — `fetch` rejects with a `TypeError`, not an `ApiError`, so the gate
 * rethrows and the student would otherwise get Next's unstyled "Application error" page with no
 * way back.
 *
 * This file MUST live in the root segment: an `error.tsx` inside `(portal)` cannot catch an error
 * thrown by `(portal)/layout.tsx`, because a boundary sits below its own segment's layout.
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface p-6">
      <div role="alert" className="max-w-md space-y-4 text-center">
        <h1 className="font-display text-headline-sm text-on-surface">Something went wrong</h1>
        <p className="text-body-md text-on-surface-variant">
          The portal could not load this page. The backend may still be starting up.
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-md bg-primary px-4 py-2 text-label-lg text-on-primary"
          >
            Try again
          </button>
          <a
            href="/login"
            className="rounded-md border border-outline px-4 py-2 text-label-lg text-on-surface"
          >
            Back to sign in
          </a>
        </div>
      </div>
    </main>
  );
}
