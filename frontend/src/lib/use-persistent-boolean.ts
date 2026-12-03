"use client";

import { useEffect, useState } from "react";

/**
 * Persists a boolean value to localStorage with SSR-safe hydration.
 * Initial render uses `defaultValue` to avoid hydration mismatch.
 * After mount, reads stored value and applies it.
 * Persists on every change.
 * Tolerates missing localStorage, malformed JSON, and wrong-type values.
 */
export function usePersistentBoolean(
  key: string,
  defaultValue: boolean
): [boolean, (next: boolean) => void] {
  const [value, setValue] = useState(defaultValue);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const stored = localStorage.getItem(key);
      if (stored !== null) {
        const parsed = JSON.parse(stored);
        if (typeof parsed === "boolean") {
          setValue(parsed);
        }
      }
    } catch {
      // Ignore: localStorage unavailable, malformed JSON, or wrong type
    }
  }, [key]);

  const setPersisted = (next: boolean) => {
    setValue(next);
    if (mounted) {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Ignore: localStorage unavailable (private mode, quota exceeded, etc.)
      }
    }
  };

  return [value, setPersisted];
}