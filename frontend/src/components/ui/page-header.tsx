import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  /** Optional eyebrow label rendered above the title. */
  eyebrow?: string;
  className?: string;
  /** Heading id for `aria-labelledby` wiring. */
  id?: string;
}

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
  className,
  id,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-space-sm border-b border-outline-variant pb-space-md sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-label-sm font-medium tracking-wider text-secondary uppercase">
            {eyebrow}
          </p>
        )}
        <h1
          id={id}
          className="font-display text-headline-lg-mobile text-primary sm:text-headline-lg"
        >
          {title}
        </h1>
        {subtitle && (
          <p className="mt-space-xs max-w-2xl text-body-md text-on-surface-variant">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-space-sm">{actions}</div>}
    </div>
  );
}
