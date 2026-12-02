import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  /** Numeric values render in JetBrains Mono with tabular figures. */
  numeric?: boolean;
  tone?: "neutral" | "success" | "warning" | "danger" | "primary";
  className?: string;
}

const TONE_CLASSES = {
  neutral: "text-on-surface",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  primary: "text-primary",
} as const;

const ICON_TONE_CLASSES = {
  neutral: "bg-surface-container text-secondary",
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  primary: "bg-secondary-container text-primary",
} as const;

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  numeric = false,
  tone = "neutral",
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-space-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-space-md shadow-card",
        className
      )}
    >
      <div className="min-w-0">
        <p className="text-label-sm font-medium tracking-wider text-secondary uppercase">{label}</p>
        <p
          className={cn(
            "mt-space-xs truncate font-display text-headline-md",
            numeric && "font-mono text-data-tabular font-semibold",
            TONE_CLASSES[tone]
          )}
        >
          {value}
        </p>
        {hint && <p className="mt-space-xs text-body-sm text-on-surface-variant">{hint}</p>}
      </div>
      {Icon && (
        <span
          aria-hidden="true"
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-lg",
            ICON_TONE_CLASSES[tone]
          )}
        >
          <Icon className="size-5" />
        </span>
      )}
    </div>
  );
}
