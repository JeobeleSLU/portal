import type { Metadata, Viewport } from "next";
import "./globals.css";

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
  themeColor: "#00236f",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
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
