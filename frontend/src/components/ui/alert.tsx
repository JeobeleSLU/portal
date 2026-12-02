import type { ReactNode } from "react";
import { AlertTriangle, Info, OctagonAlert } from "lucide-react";
import { cn } from "@/lib/cn";

export type AlertVariant = "info" | "warning" | "danger";

export interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children?: ReactNode;
  className?: string;
  /** Optional trailing action, e.g. a "Sync now" button. */
  action?: ReactNode;
}

const VARIANT_CLASSES: Record<AlertVariant, string> = {
  info: "bg-info-bg border-info-border text-info",
  warning: "bg-warning-bg border-warning-border text-warning",
  danger: "bg-danger-bg border-danger-border text-danger",
};

const ICONS = {
  info: Info,
  warning: AlertTriangle,
  danger: OctagonAlert,
} as const;

export function Alert({ variant = "info", title, children, className, action }: AlertProps) {
  const Icon = ICONS[variant];

  return (
    <div
      role="alert"
      data-variant={variant}
      className={cn(
        "flex items-start gap-space-sm rounded-lg border px-space-md py-space-sm text-body-md",
        VARIANT_CLASSES[variant],
        className
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1 space-y-space-xs">
        {title && <p className="font-display text-headline-sm">{title}</p>}
        {children && <div className="text-body-md">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
