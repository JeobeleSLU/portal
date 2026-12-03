import { test, expect, type Page } from '@playwright/test';
import { credentials, hasCredentials, missingCredentialsHint } from './support/credentials';

/**
 * End-to-end coverage of the portal wrapper against a running stack
 * (`docker compose up -d`), exercising the REAL legacy iSLU portal.
 *
 * Split into two suites:
 *
 *  1. Unauthenticated behaviour — needs no credentials, so it always runs.
 *  2. The authenticated journey — needs `E2E_STUDENT_ID` / `E2E_STUDENT_PASSWORD`
 *     (see e2e/support/credentials.ts). Skipped, not failed, when they are absent.
 *
 * The authenticated suite is `serial` because it drives the legacy portal, which the backend
 * throttles at 500 ms per request.
 */

const MODULE_PATHS = ['/grades', '/attendance', '/transcript', '/curriculum', '/schedule', '/soa'];

/**
 * A danger Alert is how every module page reports a failed load.
 *
 * Note: these are scoped so they cannot match Next.js's `<next-route-announcer>`, which also
 * carries `role="alert"` (empty, but always present) and would otherwise resolve a wait with an
 * empty message.
 */
const DANGER_ALERT = '[role="alert"][data-variant="danger"]';

/** The login form's own error alert (rendered inside `<form>`), not Next's route announcer. */
const FORM_ALERT = 'form [role="alert"]';

async function signIn(page: Page): Promise<void> {
  await page.goto('/login');
  await page.locator('#idNumber').fill(credentials.idNumber);
  await page.locator('#password').fill(credentials.password);
  await page.locator('button[type="submit"]').click();

  // Wait for either the redirect or an error alert, and report the alert text instead of
  // burning the full timeout. The most likely alert here is "Unable to connect to the legacy
  // portal": the backend cannot complete TLS with portal.slu.edu.ph because that host serves an
  // incomplete certificate chain (missing the RapidSSL TLS RSA CA G1 intermediate) and Java
  // does not fetch intermediates via AIA the way browsers do.
  const redirected = page
    .waitForURL(/\/dashboard/, { timeout: 90_000 })
    .then(() => 'dashboard' as const)
    .catch(() => 'timeout' as const);

  const alerted = page
    .locator(FORM_ALERT)
    .waitFor({ state: 'visible', timeout: 90_000 })
    .then(() => 'alert' as const)
    .catch(() => 'timeout' as const);

  const outcome = await Promise.race([redirected, alerted]);

  if (outcome === 'alert') {
    const message = (await page.locator(FORM_ALERT).innerText()).trim();
    throw new Error(
      `Sign-in did not reach /dashboard. Login page reported: "${message}". ` +
        'If this mentions the legacy portal, the backend could not reach portal.slu.edu.ph ' +
        '(TLS chain / egress problem), not a credentials problem.'
    );
  }

  // Neither outcome arrived. Fail here with the real diagnosis rather than letting a later
  // assertion report something unrelated — or the test time out with no message at all.
  if (outcome === 'timeout') {
    throw new Error(
      'Sign-in neither reached /dashboard nor showed a form error within 90s. Check that the ' +
        'frontend (:3001) and backend (:49152) containers are running, then retry.'
    );
  }
}


test.describe('Portal — unauthenticated behaviour', () => {
  test('login page renders the credential form', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('heading', { level: 1 })).toContainText(/SLU Student Portal/i);
    await expect(page.locator('#idNumber')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeEnabled();
  });

  test('a protected route redirects to /login without a session', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('#idNumber')).toBeVisible();
  });

  test('invalid credentials surface an error alert and stay on /login', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#idNumber').fill('0000-00000');
    await page.locator('#password').fill('definitely-not-the-password');
    await page.locator('button[type="submit"]').click();

    const alert = page.locator(FORM_ALERT);
    await expect(alert).toBeVisible({ timeout: 60_000 });
    await expect(alert).toContainText(
      /Invalid ID number or password|Unable to connect to the legacy portal/i
    );
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('Portal — authenticated journey', () => {
  test.skip(!hasCredentials, missingCredentialsHint);
  // Deliberately NOT serial: every test below signs in with its own context, so none depends on
  // another's side effects. Serial only (a) skipped tests 2-5 whenever test 1 failed — hiding the
  // API assertion that actually names an auth regression — and (b) re-ran the whole group on
  // retry, hammering the live portal.

  test('signs in with the legacy credentials and lands on the dashboard', async ({ page }) => {
    await signIn(page);

    // Assert the portal frame, not a heading: PortalShell renders the module label as a <p>
    // (there is no <h1> in the shell), so a heading assertion fails on a perfectly good page.
    await expect(page.locator('main#main-content')).toBeVisible();
    await expect(page.getByRole('complementary', { name: /sidebar/i })).toBeVisible();
    await expect(page.locator(DANGER_ALERT)).toHaveCount(0);
  });

  test('the session is authenticated for the API', async ({ page }) => {
    await signIn(page);

    const response = await page.request.get('/api/me');
    expect(response.status()).toBe(200);

    const me = await response.json();
    // The strongest available check that this is the RIGHT session: any well-formed payload would
    // satisfy `typeof me.idNumber === 'string'`.
    expect(me.idNumber).toBe(credentials.idNumber);
    expect(me.capabilities).toEqual(
      expect.arrayContaining(['dashboard', 'grades', 'attendance', 'transcript', 'curriculum'])
    );
  });

  test('every module page renders for a signed-in student', async ({ page }) => {
    await signIn(page);

    for (const path of MODULE_PATHS) {
      await page.goto(path);

      // A live session must not bounce back to the login screen.
      await expect(page, `${path} redirected to /login`).not.toHaveURL(/\/login/);
      await expect(page.locator('main#main-content'), `${path} has no main landmark`).toBeVisible();

      // Let the module's own client-side fetch settle. Without this every assertion below passes
      // while the page still shows its spinner, so a broken module would look healthy.
      await page.waitForLoadState('networkidle');

      // Every module page renders a "Try again" button in its error branch ONLY, and just two of
      // the seven render a danger Alert — so this pair is what actually detects a failed load.
      await expect(
        page.getByRole('button', { name: /try again/i }),
        `${path} rendered its error state`
      ).toHaveCount(0);
      await expect(page.locator(DANGER_ALERT), `${path} showed a failed-to-load alert`)
        .toHaveCount(0);
    }
  });

  test('a sync pulls data from the legacy portal into the snapshots', async ({ page }) => {
    // Scrapes up to 7 legacy pages at 500 ms throttle, so allow well beyond the default.
    test.setTimeout(240_000);
    await signIn(page);

    const response = await page.request.post('/api/sync', { timeout: 200_000 });
    expect(response.status()).toBe(200);

    const result = await response.json();
    expect(result.status).toBe('COMPLETED');
    expect(Array.isArray(result.modulesSynced)).toBe(true);
    expect(result.modulesSynced).toContain('dashboard');

    // After a successful sync the API must serve a non-stale snapshot.
    const me = await page.request.get('/api/me');
    expect(me.status()).toBe(200);

    const dashboard = await page.request.get('/api/dashboard');
    expect(dashboard.status()).toBe(200);
    const body = await dashboard.json();
    expect(body.meta.stale).toBe(false);
  });

  test('logout clears the session', async ({ page }) => {
    await signIn(page);

    await page.getByRole('button', { name: /sign out/i }).first().click();
    await expect(page).toHaveURL(/\/login/);

    const response = await page.request.get('/api/me');
    expect([401, 403]).toContain(response.status());
  });
});
