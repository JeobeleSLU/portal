import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  /** Tone of the icon medallion. */
  tone?: "neutral" | "warning" | "info";
  className?: string;
}

const TONE_CLASSES = {
  neutral: "bg-surface-container text-secondary",
  warning: "bg-warning-bg text-warning border-warning-border",
  info: "bg-info-bg text-info border-info-border",
} as const;

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  tone = "neutral",
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest px-space-md py-space-xl text-center",
        className
      )}
    >
      {Icon && (
        <span
          aria-hidden="true"
          className={cn(
            "mb-space-md flex size-14 items-center justify-center rounded-full border border-transparent",
            TONE_CLASSES[tone]
          )}
        >
          <Icon className="size-6" />
        </span>
      )}
      <h3 className="font-display text-headline-sm text-on-surface">{title}</h3>
      {description && (
        <p className="mt-space-xs max-w-md text-body-md text-on-surface-variant">{description}</p>
      )}
      {action && <div className="mt-space-md flex flex-wrap justify-center gap-space-sm">{action}</div>}
    </div>
  );
}
