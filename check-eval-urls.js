const { chromium } = require('playwright');

async function checkEvalUrls() {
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
    
    // Check specific evaluation URLs
    const evals = [
      { cc: '9659', instcd: '8333', type: 'OBL', course: 'IT 411' },
      { cc: '9660', instcd: '9302', type: 'LEC', course: 'IT 412' },
      { cc: '9661', instcd: '6537', type: 'LEC', course: 'FOR LANG 1' },
      { cc: '9662', instcd: '4356', type: 'LEC', course: 'ITE 14' },
      { cc: '9663', instcd: '4356', type: 'LEC', course: 'ITE 30' },
      { cc: '9664', instcd: '5064', type: 'OBL', course: 'CFE 106A' },
    ];
    
    for (const e of evals) {
      const url = `https://portal.slu.edu.ph/students/evaluation?cc=${e.cc}&instcd=${e.instcd}&evaltype=${e.type}`;
      console.log(`\nChecking ${e.cc} (${e.course})...`);
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(3000);
      
      const bodyText = await page.locator('body').textContent();
      
      if (bodyText.includes('QUESTIONNAIRE') || bodyText.includes('START EVALUATION')) {
        console.log(`  NEEDS EVALUATION - shows questionnaire`);
      } else if (bodyText.includes('Thank you') || bodyText.includes('already evaluated') || bodyText.includes('submitted') || bodyText.includes('completed')) {
        console.log(`  ALREADY EVALUATED`);
      } else {
        console.log(`  UNKNOWN - preview: ${bodyText.substring(0, 200)}`);
      }
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
}

checkEvalUrls();
