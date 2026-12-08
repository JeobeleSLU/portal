import { redirect } from "next/navigation";
import { api, isUnauthorized } from "@/lib/api.server";
import type { MeResponse } from "@/types/api";
import LoginPage from "./(auth)/login/page";

/**
 * Root index — `/` is the login page.
 *
 * This replaces any redirect from `/` to `/login`: the index renders the login
 * form directly, so an anonymous visitor lands on the sign-in screen at `/`
 * without an extra navigation.
 *
 * If the visitor already has a session (`GET /api/me` succeeds) they are sent
 * straight to the dashboard instead of being shown the login screen again.
 *
 * This is a Server Component so the identity check happens server-side against
 * the httpOnly `SESSION` cookie, mirroring `(portal)/layout.tsx`.
 */
export default async function IndexPage() {
  let me: MeResponse | null = null;
  try {
    me = await api.get<MeResponse>("/me");
  } catch (error) {
    if (!isUnauthorized(error)) throw error;
  }

  if (me) {
    redirect("/dashboard");
  }

  return <LoginPage />;
}
