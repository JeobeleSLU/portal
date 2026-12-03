import { cookies } from "next/headers";
import { parseResponse } from "./api";

const API_HOST = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:49152";

/**
 * Server-side fetch that forwards the session cookie to the backend.
 *
 * Server Components only - do NOT import this from a Client Component
 * (`next/headers` is unavailable in the browser bundle).
 */
export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const cookieStore = await cookies();

  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");

  // Forward only the session cookie, by name.
  //
  // Forwarding the whole jar verbatim worked, but it shipped every cookie on this host (analytics,
  // a second app's session) to the backend — cookies are host-scoped, not port-scoped. The backend
  // declares its cookie name under `server.servlet.session.cookie.name` (default SESSION), so the
  // contract is explicit; JSESSIONID remains as a fallback for a Tomcat-configured deployment.
  const cookieHeader = ["SESSION", "JSESSIONID"]
    .map((name) => cookieStore.get(name))
    .filter((cookie): cookie is { name: string; value: string } => Boolean(cookie))
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
  if (cookieHeader) {
    headers.set("Cookie", cookieHeader);
  }

  const response = await fetch(`${API_HOST}/api${path}`, {
    ...options,
    headers,
    // `credentials` is inert here: Node's fetch has no cookie jar. The Cookie header above is what
    // authenticates this call — do not "simplify" it away in favour of this option.
    // Next.js cache control
    next: options.next ?? { revalidate: 0 }, // no cache by default
  });

  return parseResponse<T>(response);
}

// Server-side convenience
export const api = {
  get: <T>(path: string, options?: RequestInit) => apiFetch<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body: unknown, options?: RequestInit) =>
    apiFetch<T>(path, { ...options, method: "POST", body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown, options?: RequestInit) =>
    apiFetch<T>(path, { ...options, method: "PUT", body: JSON.stringify(body) }),
  delete: <T>(path: string, options?: RequestInit) =>
    apiFetch<T>(path, { ...options, method: "DELETE" }),
};

export { ApiError, isModuleDisabled, isUnauthorized } from "./api";
