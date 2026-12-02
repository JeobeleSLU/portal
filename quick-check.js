const { chromium } = require('playwright');

async function quickCheck() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(30000);

  try {
    console.log('Logging in...');
    await page.goto('https://portal.slu.edu.ph', { waitUntil: 'domcontentloaded', timeout: 30000 });
    
    await page.fill('input[type="text"]', 'STUDENT_ID');
    await page.fill('input[type="password"]', 'PASSWORD');
    await page.click('input[type="submit"]');
    
    await page.waitForURL('**/students/home**', { timeout: 30000 });
    console.log('Logged in');
    
    // Quick check of one evaluation URL
    const url = 'https://portal.slu.edu.ph/students/evaluation?cc=9659&instcd=8333&evaltype=OBL';
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    
    const text = await page.locator('body').textContent();
    if (text.includes('QUESTIONNAIRE')) console.log('9659: NEEDS EVAL');
    else if (text.includes('Thank you') || text.includes('already')) console.log('9659: DONE');
    else console.log('9659: UNKNOWN');
    
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await browser.close();
  }
}

quickCheck();
