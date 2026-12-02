/**
 * Error thrown by both `clientFetch` and the server-side `apiFetch` helper.
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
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

