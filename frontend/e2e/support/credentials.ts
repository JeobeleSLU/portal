/**
 * Credentials for the authenticated end-to-end run.
 *
 * These are read from the environment and are NEVER hard-coded here, because they belong to a
 * real student account. Supply them either as environment variables or in
 * `frontend/.env.e2e.local` (gitignored, loaded by playwright.config.ts):
 *
 *   E2E_STUDENT_ID=<student id number>
 *   E2E_STUDENT_PASSWORD=<portal password>
 *
 * Specs that need a live session call `test.skip(!hasCredentials, missingCredentialsHint)` so the
 * suite still passes in an environment without credentials, instead of failing opaquely.
 */
export interface E2ECredentials {
  idNumber: string;
  password: string;
}

export const credentials: E2ECredentials = {
  idNumber: process.env.E2E_STUDENT_ID ?? '',
  password: process.env.E2E_STUDENT_PASSWORD ?? '',
};

export const hasCredentials = credentials.idNumber.length > 0 && credentials.password.length > 0;

export const missingCredentialsHint =
  'No E2E credentials: set E2E_STUDENT_ID and E2E_STUDENT_PASSWORD, or create ' +
  'frontend/.env.e2e.local (gitignored). Skipping the authenticated specs.';
