import type { Metadata, Viewport } from "next";
import "./globals.css";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";

/**
 * Fonts are loaded with plain `<link>` tags instead of `next/font/google`.
 *
 * `next/font/google` downloads the woff2 files during `next build`, which makes the build
 * depend on outbound access to fonts.googleapis.com. Inside the Docker build that DNS lookup
 * fails (`getaddrinfo ETIMEOUT fonts.googleapis.com`) and Next aborts with
 * "An error occurred in `next/font`" -> "null is not an object (...exec(googleFontFileUrl))".
 * Loading the same three families at runtime keeps the build hermetic. `globals.css` defines
 * `--font-hanken-grotesk` / `--font-inter` / `--font-jetbrains-mono` with the literal family
 * names as defaults, so typography is correct whether or not the webfonts arrive.
 */
const GOOGLE_FONTS_STYLESHEET =
  "https://fonts.googleapis.com/css2" +
  "?family=Hanken+Grotesk:wght@400;500;600;700" +
  "&family=Geist:wght@400;500;600;700" +
  "&family=Inter:wght@400;500;600;700" +
  "&family=JetBrains+Mono:wght@400;500;600" +
  "&display=swap";

export const metadata: Metadata = {
  title: {
    default: "SLU Student Portal",
    template: "%s · SLU Student Portal",
  },
  description:
    "The modern Saint Louis University student portal: grades, attendance, transcript, curriculum, class schedule and statement of accounts.",
  applicationName: "SLU Student Portal",
  authors: [{ name: "Saint Louis University" }],
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#00236f" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1321" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    /*
     * `className` is intentionally absent: the `.dark` class is owned at runtime by
     * `THEME_BOOT_SCRIPT` plus `ThemeToggle`, and the server cannot know the visitor's
     * stored choice. `suppressHydrationWarning` covers the resulting one-attribute
     * difference between the server HTML and the DOM the boot script has already patched.
     */
    <html lang="en" suppressHydrationWarning>
      <head>
        {/*
          Restores the saved theme before the first paint. React never handles this
          script, so it runs synchronously in <head> — well ahead of the body — which
          is what stops a light-mode visitor from seeing a dark flash on every load.
          The server renders no `.dark` class (it cannot know the visitor's choice);
          this script sets both the class and `color-scheme` before paint, and
          `suppressHydrationWarning` acknowledges that patched attribute.
        */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={GOOGLE_FONTS_STYLESHEET} />
      </head>
      <body className="min-h-screen bg-surface font-sans text-on-surface antialiased">
        {children}
      </body>
    </html>
  );
}
