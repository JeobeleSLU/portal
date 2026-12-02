import { toProblemDetail, type ProblemDetail } from "@/types/api";

/**
 * Error thrown by both `clientFetch` and the server-side `apiFetch` helper.
 *
 * ProblemDetail-aware: RFC 7807 bodies from the backend are parsed into
 * `problem`, so callers branch on `status` / `problem.type` instead of message
 * strings.
 */
export class ApiError extends Error {
  readonly problem: ProblemDetail | null;

  constructor(
    public status: number,
    message: string,
    public body: unknown
  ) {
    super(message);
    this.name = "ApiError";
    this.problem = toProblemDetail(body);
  }
}

/**
 * 401 — the session cookie is missing or the legacy session expired.
 * Callers redirect to `/login` (server: `redirect()`, client: `useApi`).
 */
export function isUnauthorized(err: unknown): boolean {
  return err instanceof ApiError ? err.status === 401 : false;
}

/**
 * 501 — the module is behind a feature flag (schedule / soa). Not an error
 * condition for the UI: render the "coming soon" empty state instead.
 */
export function isModuleDisabled(err: unknown): boolean {
  return err instanceof ApiError
    ? err.status === 501
    : err instanceof Error && err.name === "ModuleDisabledError";
}

/**
 * Shared response handling for both fetch helpers.
 */
export async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: response.statusText }));
    throw new ApiError(response.status, error.detail || response.statusText, error);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

/**
 * Client-side fetch (for use in Client Components) - uses relative URL via Next.js rewrites
 */
export async function clientFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  return parseResponse<T>(response);
}

// Client-side convenience
export const clientApi = {
  get: <T>(path: string, options?: RequestInit) => clientFetch<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body: unknown, options?: RequestInit) =>
    clientFetch<T>(path, { ...options, method: "POST", body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown, options?: RequestInit) =>
    clientFetch<T>(path, { ...options, method: "PUT", body: JSON.stringify(body) }),
  delete: <T>(path: string, options?: RequestInit) =>
    clientFetch<T>(path, { ...options, method: "DELETE" }),
};
