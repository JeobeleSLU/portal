import { test, expect } from '@playwright/test';

// Update this with your actual Figma node URL when ready
const FIGMA_LOGIN_NODE_ID = 'your-node-id-here';


test.describe('Visual regression: Login page vs Figma', () => {
  test('capture login page screenshot', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    
    // Full page screenshot
    await page.screenshot({ 
      path: 'test-results/login-page-actual.png',
      fullPage: true 
    });
    
    // Viewport screenshot (1280x720 for desktop Figma comparison)
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.screenshot({ 
      path: 'test-results/login-page-1280.png',
      fullPage: false 
    });
  });

  test('capture login form element screenshot', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    
    const form = page.locator('form');
    await form.screenshot({ path: 'test-results/login-form.png' });
  });
});
