import { fileURLToPath } from 'node:url';

// Base URL of the backend API (host only, the `/api` prefix is added below).
const apiHost = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:49152';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Turbopack is enabled via the CLI flag: `next dev --turbopack`
  // (`experimental.turbopack` is not a valid key in Next.js 15.0.0)
  output: 'standalone',
  // Keep the standalone output flat (`.next/standalone/server.js`) even when a
  // lockfile exists in a parent directory (e.g. the repo root package-lock.json).
  outputFileTracingRoot: fileURLToPath(new URL('.', import.meta.url)),
  async redirects() {
    // Send the bare deployment root straight to the sign-in screen.
    //
    // `source: '/'` matches only the exact root path, so module routes and deep links are not
    // affected. `permanent: false` (307) is deliberate: browsers cache a 308 forever, which would
    // make the redirect impossible to reverse if this decision changes, and it also preserves the
    // request method for any non-GET call to the root.
    return [
      {
        source: '/',
        destination: '/login',
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${apiHost}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
