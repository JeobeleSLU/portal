/**
 * Theme (light / dark) primitives shared by the pre-paint boot script, the
 * `ThemeToggle` client component, and the unit tests.
 *
 * The whole app is styled through the CSS custom properties declared in
 * `src/app/globals.css`: `@theme` holds the light palette, and a bare `.dark`
 * rule overrides the same properties with the dark palette. Switching theme is
 * therefore a single class on `<html>` — no React state drives colours, so the
 * first painted frame is already correct.
 *
 * Storage is a raw `"dark"` / `"light"` string rather than JSON. The boot script
 * runs inline in `<head>` before the stylesheet paints, and a raw string lets it
 * compare the stored value directly instead of parsing it.
 */

/** localStorage key holding the visitor's explicit choice. */
export const THEME_STORAGE_KEY = "slu-portal-theme";

export type Theme = "light" | "dark";

/**
 * Theme used when the visitor has never chosen one.
 *
 * The portal was designed dark-first and `tailwind.config.ts` / the `.dark`
 * block are the reference palette, so an unset preference resolves to dark.
 */
export const DEFAULT_THEME: Theme = "dark";

/** True when `value` is a theme this module understands. */
export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/**
 * Resolve the theme to paint.
 *
 * @param stored Raw value read from localStorage, already unwrapped.
 * @returns The stored theme when it is valid, otherwise `DEFAULT_THEME`.
 */
export function resolveTheme(stored: string | null | undefined): Theme {
  return isTheme(stored) ? stored : DEFAULT_THEME;
}

/** The opposite theme — used by the toggle button. */
export function nextTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

/**
 * Read the persisted theme from localStorage.
 *
 * Every failure mode (storage disabled in private mode, quota errors, a stale
 * value written by an older build) falls back to `DEFAULT_THEME` rather than
 * throwing, because a broken theme must never block the page.
 */
export function getStoredTheme(): Theme {
  try {
    return resolveTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

/**
 * Persist an explicit choice.
 *
 * `getStoredTheme` treats a missing key as "no preference", and the boot script
 * would then fall back to `DEFAULT_THEME`. Writing the resolved theme back (rather
 * than only on user change) makes the visitor's effective theme survive reloads
 * even if the default later changes.
 */
export function setStoredTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore: selecting a theme still works for this page view.
  }
}

/**
 * Apply a theme to the document.
 *
 * Toggles the `.dark` class on `<html>` and keeps `color-scheme` in step so the
 * browser paints native widgets (scrollbars, form controls, autofill) with the
 * matching palette. `color-scheme` is also set from CSS in `globals.css`; doing
 * it here keeps the property correct between a user click and the next paint.
 */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

/**
 * Source of the inline script injected in `<head>` by `src/app/layout.tsx`.
 *
 * It runs before first paint, so a visitor who picked light mode never sees a
 * dark frame. Kept as a string (not a component) because Next.js `dangerouslySetInnerHTML`
 * is the only way to execute it synchronously ahead of the body.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY
)});if(t!=="light"&&t!=="dark")t=${JSON.stringify(
  DEFAULT_THEME
)};var r=document.documentElement;if(t==="dark")r.classList.add("dark");else r.classList.remove("dark");r.style.colorScheme=t;}catch(e){}})();`;
