"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { clientApi } from "@/lib/api";
import type { SyncResponse } from "@/types/api";

export interface UseSyncResult {
  sync: (module?: string) => Promise<void>;
  syncing: boolean;
  error: string | null;
}

/**
 * Triggers a legacy-portal sync (`POST /api/sync` or `/api/sync/{module}`) and
 * refreshes server-rendered data. Callers usually follow up with their own
 * `reload()` from `useApi`.
 */
export function useSync(): UseSyncResult {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sync = useCallback(
    async (portalModule?: string) => {
      setSyncing(true);
      setError(null);
      try {
        await clientApi.post<SyncResponse>(portalModule ? `/sync/${portalModule}` : "/sync", {});
        router.refresh();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Sync failed. Please try again.");
      } finally {
        setSyncing(false);
      }
    },
    [router]
  );

  return { sync, syncing, error };
}
