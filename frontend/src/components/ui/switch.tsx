"use client";

import { forwardRef } from "react";
import { cn } from "@/lib/cn";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

/**
 * Accessible switch control using a native checkbox for keyboard operability.
 * Renders a visible toggle track with thumb, plus label and optional description.
 * Designed to sit cleanly inside a PageHeader actions area.
 */
export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(
  function Switch(
    { checked, onCheckedChange, label, description, disabled, id, className },
    ref
  ) {
    const switchId = id ?? `switch-${label.toLowerCase().replace(/\s+/g, "-")}`;

    return (
      <label
        className={cn(
          "inline-flex items-start gap-space-sm cursor-pointer select-none",
          className
        )}
      >
        <button
          ref={ref}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-disabled={disabled}
          id={switchId}
          disabled={disabled}
          onClick={() => !disabled && onCheckedChange(!checked)}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              !disabled && onCheckedChange(!checked);
            }
          }}
          className={cn(
            "relative shrink-0 h-5 w-9 rounded-full border-2 transition-colors duration-200",
            "focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:ring-offset-2 focus-visible:outline-none",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            checked
              ? "bg-primary border-primary"
              : "bg-surface-container-highest border-outline-variant"
          )}
          aria-label={label}
        >
          <span
            aria-hidden="true"
            className={cn(
              "absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-on-primary shadow-sm transition-transform duration-200",
              checked ? "translate-x-4" : "translate-x-0"
            )}
          />
        </button>
        <div className="min-w-0">
          <span
            className={cn(
              "block text-body-md font-medium text-on-surface",
              disabled && "text-on-surface-variant"
            )}
          >
            {label}
          </span>
          {description && (
            <span className="block text-body-sm text-on-surface-variant">
              {description}
            </span>
          )}
        </div>
      </label>
    );
  }
);