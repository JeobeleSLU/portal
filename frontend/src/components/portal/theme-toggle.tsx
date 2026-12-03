"use client";

import { useCallback, useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  applyTheme,
  DEFAULT_THEME,
  getStoredTheme,
  nextTheme,
  setStoredTheme,
  THEME_STORAGE_KEY,
  type Theme,
} from "@/lib/theme";

export interface ThemeToggleProps {
  /** `icon` for the header controls, `inline` for label + track rows. */
  variant?: "icon" | "inline";
  /** Applies to the inline variant so the label can be read out on dark surfaces. */
  className?: string;
}

/**
 * Light / dark theme switch.
 *
 * The applied theme lives on the `.dark` class of `<html>` (set before paint by
 * the boot script in `src/app/layout.tsx`), so this component only reacts to it.
 * React state starts at the default and is reconciled with the DOM in an effect:
 * rendering the stored value directly would cause a hydration mismatch, and the
 * `aria-pressed` / icon are invisible until after hydration anyway.
 *
 * Listening for the `storage` event keeps two open tabs in step, since that
 * event is fired for the tabs that did *not* write the value.
 */
export function ThemeToggle({ variant = "icon", className }: ThemeToggleProps) {
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);

  useEffect(() => {
    setTheme(getStoredTheme());
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
      const synced = getStoredTheme();
      setTheme(synced);
      // Repaint too: the class lives on <html>, so updating state alone would leave
      // the other tab's colours unchanged until its next reload.
      applyTheme(synced);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const toggle = useCallback(() => {
    const upcoming = nextTheme(theme);
    setStoredTheme(upcoming);
    applyTheme(upcoming);
    setTheme(upcoming);
  }, [theme]);

  const isDark = theme === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  if (variant === "inline") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-pressed={isDark}
        aria-label={label}
        title={label}
        className={cn(
          "flex w-full items-center gap-space-sm rounded-sm px-space-sm py-space-sm text-left text-label-md font-medium text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none",
          className
        )}
      >
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-primary"
        >
          {isDark ? <Moon className="size-4" /> : <Sun className="size-4" />}
        </span>
        <span className="min-w-0 flex-1 truncate">{isDark ? "Dark mode" : "Light mode"}</span>
        <span
          aria-hidden="true"
          className={cn(
            "relative h-4 w-8 shrink-0 rounded-full border transition-colors duration-200",
            isDark ? "border-primary bg-primary" : "border-outline-variant bg-surface-container-highest"
          )}
        >
          <span
            className={cn(
              "absolute top-px left-px size-3 rounded-full bg-surface-container-lowest shadow-sm transition-transform duration-200",
              isDark ? "translate-x-4" : "translate-x-0"
            )}
          />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={isDark}
      aria-label={label}
      title={label}
      className={cn(
        "rounded-full p-2 text-secondary transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none",
        className
      )}
    >
      {isDark ? (
        <Moon aria-hidden="true" className="size-[22px]" />
      ) : (
        <Sun aria-hidden="true" className="size-[22px]" />
      )}
    </button>
  );
}
