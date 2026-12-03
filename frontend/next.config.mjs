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
