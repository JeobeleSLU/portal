const { chromium } = require('playwright');
const fs = require('fs');

async function simpleViewGrades() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(180000);

  try {
    await page.goto('https://portal.slu.edu.ph', { waitUntil: 'domcontentloaded', timeout: 60000 });
    
    const usernameField = await page.$('input[type="text"]');
    const passwordField = await page.$('input[type="password"]');
    const submitButton = await page.$('input[type="submit"]');
    
    await usernameField.fill('STUDENT_ID');
    await passwordField.fill('PASSWORD');
    
    if (submitButton) await submitButton.click();
    else await passwordField.press('Enter');
    
    await page.waitForTimeout(5000);
    await page.waitForLoadState('networkidle', { timeout: 30000 });
    
    await page.goto('https://portal.slu.edu.ph/students/grades', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);
    
    // Find and click VIEW GRADES button
    const viewGradesBtn = await page.locator('button:has-text("VIEW GRADES"), input[value*="VIEW GRADES" i]').first();
    
    if (await viewGradesBtn.count() > 0) {
      console.log('Found VIEW GRADES button, clicking...');
      await viewGradesBtn.click();
      await page.waitForTimeout(10000);
      await page.waitForLoadState('networkidle', { timeout: 60000 });
      
      console.log(`New URL: ${page.url()}`);
      
      const content = await page.content();
      fs.writeFileSync('slu-portal-grades-after-view.html', content);
      console.log('Saved grades after VIEW GRADES click');
      
      const bodyText = await page.locator('body').textContent();
      console.log(`Preview: ${bodyText.substring(0, 3000)}`);
    } else {
      console.log('VIEW GRADES button not found');
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
}

simpleViewGrades();
