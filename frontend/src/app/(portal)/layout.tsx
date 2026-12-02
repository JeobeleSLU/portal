import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { PortalShell } from "@/components/portal/portal-shell";
import { api, isUnauthorized } from "@/lib/api.server";
import type { MeResponse } from "@/types/api";

/**
 * Authentication gate and frame for every portal page.
 *
 * This is a Server Component on purpose: `api.get("/me")` runs `apiFetch`, which
 * reads the httpOnly `SESSION` cookie via `next/headers` and forwards it to the
 * Spring backend. That keeps the session out of the browser bundle and means the
 * child pages never fetch identity themselves.
 *
 * A 401 (missing cookie, or the legacy iSLU session expired upstream) sends the
 * student to `/login`; any other failure — e.g. a 502 when the legacy portal is
 * unreachable — propagates to the error boundary rather than silently masking it.
 *
 * The verified `me` is passed down to the Client Component frame (`PortalShell`),
 * which renders navigation from `me.capabilities`.
 */
export default async function PortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  try {
    const me = await api.get<MeResponse>("/me");
    return <PortalShell me={me}>{children}</PortalShell>;
  } catch (error) {
    if (isUnauthorized(error)) {
      redirect("/login");
    }
    throw error;
  }
}
