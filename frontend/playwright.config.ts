import { defineConfig, devices } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Loads `frontend/.env.e2e.local` (gitignored) into `process.env`.
 *
 * The authenticated end-to-end run needs real iSLU credentials, and those must never live in
 * source control. Supplying them through environment variables, or through a `.env.*.local` file
 * (already covered by .gitignore), keeps them out of the repo.
 *
 * Precedence: a variable already present in the environment wins over the file.
 */
function loadLocalE2eEnv(): void {
  const candidates = [resolve(__dirname, '.env.e2e.local'), resolve(process.cwd(), '.env.e2e.local')];

  for (const file of candidates) {
    if (!existsSync(file)) continue;

    for (const rawLine of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (line.length === 0 || line.startsWith('#')) continue;

      const separator = line.indexOf('=');
      if (separator <= 0) continue;

      const key = line.slice(0, separator).trim();
      let value = line.slice(separator + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
    return;
  }
}

loadLocalE2eEnv();

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // One worker by default: the authenticated specs drive the real iSLU portal, which is
  // throttled server-side (500 ms between legacy requests) and should not be hammered.
  workers: process.env.CI ? 1 : 1,
  // Signing in performs a full round trip to portal.slu.edu.ph, so the default 30 s is too tight.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  // `list` only. The HTML reporter embeds the arguments of every action it records — including
  // `fill('#password', <real password>)` — so it writes a live credential to disk (and into any
  // artifact that gets zipped or attached to a bug report). Screenshots on failure are still
  // produced, which is all these specs need.
  reporter: [['list']],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3001',
    // Traces and HTML reports record the ARGUMENT of every `fill()`, and for the authenticated
    // specs that argument is the real student password — so a trace/report is a credential leak
    // into an artifact that is routinely zipped and uploaded. Keep traces off.
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // Uses the already-running Docker stack (docker compose up -d) - no webServer is started.
});
