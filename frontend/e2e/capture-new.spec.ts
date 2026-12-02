import { test } from '@playwright/test';

test('capture updated login page', async ({ page }) => {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  
  // Full page screenshot
  await page.screenshot({ 
    path: 'test-results/login-page-updated.png',
    fullPage: true 
  });
  
  // Viewport screenshot (1280x720 for desktop Figma comparison)
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.screenshot({ 
    path: 'test-results/login-page-updated-1280.png',
    fullPage: false 
  });
  
  // Form element screenshot
  const form = page.locator('form');
  await form.screenshot({ path: 'test-results/login-form-updated.png' });
});
