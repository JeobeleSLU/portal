export interface SluMarkProps {
  className?: string;
  /** Accessible name. Omit for decorative usage (sidebar next to a wordmark). */
  title?: string;
}

/**
 * Inline SLU-inspired shield monogram — institutional navy with gold rule.
 * Pure SVG so it ships with no image request and scales to 16–96px.
 */
export function SluMark({ className, title }: SluMarkProps) {
  const labelled = Boolean(title);

  return (
    <svg
      viewBox="0 0 48 56"
      className={className}
      role={labelled ? "img" : undefined}
      aria-label={title}
      aria-hidden={labelled ? undefined : true}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {title && <title>{title}</title>}
      <path
        d="M24 1.75 3.75 8.6v18.15c0 12.4 8.5 23.15 20.25 27.5 11.75-4.35 20.25-15.1 20.25-27.5V8.6L24 1.75Z"
        fill="currentColor"
        stroke="#b8860b"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M24 8.5v38.9" stroke="#b8860b" strokeWidth="1.5" strokeLinecap="round" />
      <path
        d="M11 21.5h9.5v13H11zM27.5 21.5H37v13h-9.5z"
        stroke="#e6c667"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M20.5 28h7" stroke="#e6c667" strokeWidth="1.75" strokeLinecap="round" />
      <path
        d="M13.5 39.5h21"
        stroke="#e6c667"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
