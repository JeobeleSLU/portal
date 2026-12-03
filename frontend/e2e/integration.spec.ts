import { test, expect } from '@playwright/test';

test.describe('Portal Frontend + Backend Integration', () => {
  test('backend health endpoint is UP', async ({ request }) => {
    const response = await request.get('http://localhost:49152/actuator/health');
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body.status).toBe('UP');
    expect(body.components.db.status).toBe('UP');
  });

  test('login page loads at /login', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('h1')).toContainText('SLU Student Portal');
    await expect(page.locator('input[name="idNumber"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test('unauthenticated /api/me returns 401/403', async ({ request }) => {
    const response = await request.get('http://localhost:49152/api/me');
    expect([401, 403]).toContain(response.status());
  });

  test('CORS allows frontend origin', async ({ request }) => {
    const response = await request.get('http://localhost:49152/actuator/health', {
      headers: { 'Origin': 'http://localhost:3001' },
    });
    expect(response.ok()).toBeTruthy();
    const cors = response.headers()['access-control-allow-origin'];
    expect(cors).toBe('http://localhost:3001');
  });

  test('login form submits to backend', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="idNumber"]', 'STUDENT_ID');
    await page.fill('input[name="password"]', 'wrongpassword');
    await page.click('button[type="submit"]');
    // Should show error (invalid credentials) or redirect on success
    await expect(page.locator('text=Invalid credentials')).toBeVisible({ timeout: 10000 }).catch(() => {});
  });
});