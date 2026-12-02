import { forwardRef } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid = false, leftIcon, rightSlot, ...props },
  ref
) {
  return (
    <div className="relative flex items-center">
      {leftIcon && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 flex items-center text-outline"
        >
          {leftIcon}
        </span>
      )}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          "h-10 w-full rounded-sm border bg-surface-container-lowest px-space-sm py-space-sm text-body-md text-on-surface shadow-surface transition-colors",
          "placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary-container focus:ring-offset-0",
          "disabled:cursor-not-allowed disabled:bg-surface-container disabled:text-on-surface-variant",
          invalid && "border-danger-border focus:ring-danger",
          !invalid && "border-outline-variant",
          leftIcon && "pl-9",
          rightSlot && "pr-11",
          className
        )}
        {...props}
      />
      {rightSlot && <span className="absolute right-2 flex items-center">{rightSlot}</span>}
    </div>
  );
});
