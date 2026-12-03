import { cn } from "@/lib/cn";

export interface BrandCrestProps {
  className?: string;
  /** Accessible name. Omit for decorative usage (sidebar next to a wordmark). */
  title?: string;
}

/**
 * Saint Louis University heraldic crest, theme-aware.
 *
 * The institution's crest is drawn for a specific surface: the light artwork
 * assumes a white background, while the dark artwork is rendered on the
 * `#0e1321` portal surface. Both are square (1:1) PNGs, and exactly one is
 * painted at a time via the `.slu-crest` rules in `globals.css`, keyed off the
 * `.dark` class on `<html>`.
 *
 * Doing the swap in CSS (rather than reading the theme in JS) keeps the
 * component server-renderable: no hydration flicker, no client bundle cost, and
 * the correct crest is present in the first painted frame.
 */
export function BrandCrest({ className, title }: BrandCrestProps) {
  const labelled = Boolean(title);

  return (
    <span
      className={cn("slu-crest shrink-0", className)}
      role={labelled ? "img" : undefined}
      aria-label={title}
      aria-hidden={labelled ? undefined : true}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- static 1:1 PNG swapped by CSS; next/image needs a runtime optimizer that standalone output does not ship */}
      <img src="/slu-crest-light.png" alt="" className="slu-crest__img slu-crest__img--light" />
      {/* eslint-disable-next-line @next/next/no-img-element -- see the note on the light variant above */}
      <img src="/slu-crest-dark.png" alt="" className="slu-crest__img slu-crest__img--dark" />
    </span>
  );
}
