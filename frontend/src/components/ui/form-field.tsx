import { cloneElement, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Label } from "./label";

export interface FormFieldProps {
  /** Must match the wrapped input's `id`. */
  id: string;
  label: string;
  helper?: ReactNode;
  error?: string;
  required?: boolean;
  /** Optional trailing content on the label row (e.g. a "Reset PIN?" link). */
  labelAction?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Label + helper + validation message wrapper.
 *
 * The single child control receives `aria-describedby` pointing at the helper
 * and error nodes, so screen readers announce both.
 */
export function FormField({
  id,
  label,
  helper,
  error,
  required = false,
  labelAction,
  children,
  className,
}: FormFieldProps) {
  const helperId = helper ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [helperId, errorId].filter(Boolean).join(" ") || undefined;

  const control =
    isValidElement(children) && describedBy
      ? cloneElement(children as ReactElement<{ "aria-describedby"?: string }>, {
          "aria-describedby": describedBy,
        })
      : children;

  return (
    <div className={cn("flex flex-col gap-space-xs", className)}>
      <div className="flex flex-wrap items-center justify-between gap-space-xs">
        <Label htmlFor={id} required={required}>
          {label}
        </Label>
        {labelAction}
      </div>
      {control}
      {helper && !error && (
        <p id={helperId} className="text-body-sm text-on-surface-variant">
          {helper}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-body-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
