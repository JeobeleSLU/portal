"use client";

import { useCallback, useEffect, useState, type DependencyList } from "react";
import { useRouter } from "next/navigation";
import { ApiError, clientFetch } from "@/lib/api";
import type { ApiResponse, MeResponse, ResponseMeta } from "@/types/api";

/**
 * Thrown (well, returned) when the backend answers 501 for a feature-flagged
 * module. The UI must render its "coming soon" empty state — never a red
 * error banner.
 */
export class ModuleDisabledError extends Error {
  constructor(readonly path: string) {
    super("This module is not available yet.");
    this.name = "ModuleDisabledError";
  }
}

export type ApiStatus = "loading" | "success" | "error" | "disabled";

export interface UseApiResult<T> {
  data: T | null;
  meta: ResponseMeta | null;
  loading: boolean;
  error: Error | null;
  status: ApiStatus;
  reload: () => void;
}

interface UseApiState<T> {
  data: T | null;
  meta: ResponseMeta | null;
  status: ApiStatus;
  error: Error | null;
}

/**
 * Single fetch contract for every client-rendered module page.
 *
 * - 401 → redirects to `/login?redirect=<current path>` (never renders content)
 * - 501 → `ModuleDisabledError` + `status: "disabled"` (not an error banner)
 * - anything else → `status: "error"` with the message to display
 */
export function useApi<T>(path: string, deps: DependencyList = []): UseApiResult<T> {
  const router = useRouter();
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    meta: null,
    status: "loading",
    error: null,
  });

  // Serialised dependency list keeps the effect deps array statically sized.
  const depKey = deps.map((dep) => String(dep)).join("|");

  const reload = useCallback(() => {
    setVersion((current) => current + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    setState((current) => ({ ...current, status: "loading", error: null }));

    clientFetch<ApiResponse<T>>(path, { signal: controller.signal })
      .then((response) => {
        if (!active) return;
        setState({
          data: response?.data ?? null,
          meta: response?.meta ?? null,
          status: "success",
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) return;

        if (error instanceof ApiError && error.status === 401) {
          const redirect =
            typeof window === "undefined" ? "" : window.location.pathname + window.location.search;
          router.replace(`/login?redirect=${encodeURIComponent(redirect)}`);
          setState({ data: null, meta: null, status: "error", error });
          return;
        }

        if (error instanceof ApiError && error.status === 501) {
          setState({ data: null, meta: null, status: "disabled", error: new ModuleDisabledError(path) });
          return;
        }

        setState({
          data: null,
          meta: null,
          status: "error",
          error: error instanceof Error ? error : new Error(String(error)),
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [path, depKey, version, router]);

  return {
    data: state.data,
    meta: state.meta,
    loading: state.status === "loading",
    error: state.error,
    status: state.status,
    reload,
  };
}

/**
 * The signed-in student. The portal layout fetches this on the server and
 * passes it down; this hook exists for client surfaces that need a refresh
 * (e.g. after a capability-changing sync).
 */
export function useMe() {
  return useApi<MeResponse>("/me");
}
