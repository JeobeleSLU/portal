import { formatDateTime, formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { ResponseMeta } from "@/types/api";
import { Badge } from "./badge";

export interface StaleBadgeProps {
  meta: ResponseMeta | null | undefined;
  className?: string;
}

/**
 * "Last synced 4 minutes ago" + a warning chip when the snapshot is stale.
 * A missing `fetchedAt` means the module has never been synced.
 */
export function StaleBadge({ meta, className }: StaleBadgeProps) {
  const relative = formatRelativeTime(meta?.fetchedAt);
  const absolute = formatDateTime(meta?.fetchedAt);

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-space-sm text-body-sm text-on-surface-variant",
        className
      )}
    >
      <span className="inline-flex items-center gap-1" title={absolute}>
        {relative ? (
          <>
            Last synced <span className="font-medium text-on-surface">{relative}</span>
          </>
        ) : (
          <span className="font-medium text-on-surface">Not synced yet</span>
        )}
      </span>
      {meta?.semesterLabel && (
        <span className="font-mono text-data-code text-secondary">{meta.semesterLabel}</span>
      )}
      {meta?.stale && (
        <Badge variant="warning" size="sm" dot>
          Stale
        </Badge>
      )}
    </div>
  );
}
