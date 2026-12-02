import { forwardRef } from "react";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type CardVariant = "default" | "elevated" | "outlined";
export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  hoverable?: boolean;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default: "bg-surface-container-lowest border border-outline-variant shadow-card",
  elevated: "bg-surface-container-lowest border border-outline-variant shadow-popover",
  outlined: "bg-transparent border border-outline-variant",
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: "",
  sm: "p-space-sm",
  md: "p-space-md",
  lg: "p-space-lg",
};

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { className, variant = "default", padding = "none", hoverable = false, ...props },
  ref
) {
  return (
    <div
      ref={ref}
      className={cn(
        "rounded-lg",
        VARIANT_CLASSES[variant],
        PADDING_CLASSES[padding],
        hoverable && "transition-colors hover:bg-surface-container-low",
        className
      )}
      {...props}
    />
  );
});

export const CardHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  function CardHeader({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn(
          "flex flex-wrap items-start justify-between gap-space-sm border-b border-outline-variant px-space-md py-space-sm",
          className
        )}
        {...props}
      />
    );
  }
);

export const CardTitle = forwardRef<HTMLHeadingElement, HTMLAttributes<HTMLHeadingElement>>(
  function CardTitle({ className, ...props }, ref) {
    return (
      <h3
        ref={ref}
        className={cn("font-display text-headline-sm text-on-surface", className)}
        {...props}
      />
    );
  }
);

export const CardDescription = forwardRef<HTMLParagraphElement, HTMLAttributes<HTMLParagraphElement>>(
  function CardDescription({ className, ...props }, ref) {
    return (
      <p
        ref={ref}
        className={cn("text-body-sm text-on-surface-variant", className)}
        {...props}
      />
    );
  }
);

export const CardContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  function CardContent({ className, ...props }, ref) {
    return <div ref={ref} className={cn("px-space-md py-space-md", className)} {...props} />;
  }
);

export const CardFooter = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  function CardFooter({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn(
          "flex flex-wrap items-center justify-between gap-space-sm border-t border-outline-variant px-space-md py-space-sm",
          className
        )}
        {...props}
      />
    );
  }
);
