import { cn } from "@/lib/cn";

export type SpinnerSize = "sm" | "md" | "lg";

export interface SpinnerProps {
  size?: SpinnerSize;
  className?: string;
  /** Visually hidden announcement for screen readers. */
  label?: string;
}

const SIZE_CLASSES: Record<SpinnerSize, string> = {
  sm: "size-4 border-2",
  md: "size-8 border-2",
  lg: "size-12 border-4",
};

export function Spinner({ size = "md", className, label = "Loading" }: SpinnerProps) {
  return (
    <span role="status" className={cn("inline-flex items-center gap-space-xs", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "animate-spin rounded-full border-primary-fixed-dim border-t-primary",
          SIZE_CLASSES[size]
        )}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Full-block loading placeholder used by the module pages. */
export function LoadingBlock({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex min-h-64 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest">
      <Spinner size="lg" label={label} />
    </div>
  );
}
