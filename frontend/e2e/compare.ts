// Visual comparison helper
import { test, expect } from '@playwright/test';

// Run with: PLAYWRIGHT_BASE_URL=http://localhost:3001 bunx playwright test e2e/compare.ts --reporter=line
// Then manually compare test-results/login-page-actual.png vs Figma export

test('compare screenshots manually', async ({ page }) => {
  console.log('Screenshots saved to frontend/test-results/');
  console.log('1. login-page-actual.png - full page');
  console.log('2. login-page-1280.png - 1280px viewport');
  console.log('3. login-form.png - form element only');
  console.log('\nNext steps:');
  console.log('1. Get Figma login frame node ID from your design');
  console.log('2. Use figma__get_screenshot with that nodeId');
  console.log('3. Compare side-by-side or use pixelmatch');
});
