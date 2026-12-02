import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Unit-test configuration.
 *
 * The `@/` alias mirrors `tsconfig.json` so tests import application modules with
 * exactly the same specifiers the app uses.
 *
 * `environment: "node"` is deliberate — the specs here exercise pure logic.
 * A future component test can opt into jsdom per file with a
 * `// @vitest-environment jsdom` pragma rather than paying that cost on every run.
 *
 * `include` is scoped to `src/`, so the Playwright suites under `e2e/` (owned by
 * `playwright.config.ts`, testDir "./e2e") are never collected by Vitest.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", "e2e/**", ".next/**"],
  },
});
