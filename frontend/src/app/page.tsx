import { redirect } from "next/navigation";
import { api, isUnauthorized } from "@/lib/api.server";
import type { MeResponse } from "@/types/api";

/**
 * Root route — redirects authenticated users to their dashboard,
 * unauthenticated users to the login page.
 *
 * This is a Server Component so it can read the session cookie via
 * `api.server.ts` and decide where to send the student.
 */
export default async function RootPage() {
  try {
    await api.get<MeResponse>("/me");
    redirect("/dashboard");
  } catch (error) {
    if (isUnauthorized(error)) {
      redirect("/login");
    }
    // Any other failure (e.g. backend unreachable) propagates to the error boundary
    throw error;
  }
}
