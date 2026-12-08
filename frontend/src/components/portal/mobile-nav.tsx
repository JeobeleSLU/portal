"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { NavList } from "./nav-list";
import { SignOutButton } from "./sign-out-button";
import { BrandCrest } from "./brand-crest";
import { ThemeToggle } from "./theme-toggle";

export interface MobileNavProps {
  capabilities: string[];
  open: boolean;
  onClose: () => void;
}

/**
 * Slide-over navigation for < 1024px. Unmounted when closed so hidden links
 * never remain in the tab order.
 */
export function MobileNav({ capabilities, open, onClose }: MobileNavProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        aria-label="Close navigation"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-on-surface/40"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Portal navigation"
        className="absolute inset-y-0 left-0 flex w-64 max-w-[85vw] flex-col border-r border-outline-variant bg-surface-container-lowest shadow-popover"
      >
        <div className="flex h-16 items-center justify-between border-b border-outline-variant px-space-md">
          <span className="flex items-center gap-space-sm">
            <BrandCrest className="size-8" />
            <span className="font-display text-headline-sm text-primary">SLU Portal</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-sm p-2 text-on-surface-variant hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <NavList capabilities={capabilities} onNavigate={onClose} />

        <div className="border-t border-outline-variant p-space-sm">
          <ThemeToggle variant="inline" className="mb-space-xs" />
          <SignOutButton fullWidth />
        </div>
      </div>
    </div>
  );
}
