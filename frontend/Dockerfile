# syntax=docker/dockerfile:1

# ---- deps: install dependencies with bun (frozen to the committed lockfile) ----
FROM oven/bun:1.4.2-alpine AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# ---- builder: compile the Next.js standalone bundle ----
FROM oven/bun:1.4.2-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Backend host used by the Next.js rewrite that proxies `/api/*`.
# Rewrites are resolved at build time, so this must be baked into the bundle.
ARG NEXT_PUBLIC_API_BASE_URL=http://localhost:49152
ENV NEXT_PUBLIC_API_BASE_URL=${NEXT_PUBLIC_API_BASE_URL}
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run build

# ---- runner: minimal production image running on the bun runtime ----
FROM oven/bun:1.4.2-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=builder --chown=bun:bun /app/public ./public
COPY --from=builder --chown=bun:bun /app/.next/standalone ./
COPY --from=builder --chown=bun:bun /app/.next/static ./.next/static

USER bun
EXPOSE 3000
CMD ["bun", "server.js"]
