const { chromium } = require('playwright');

async function quickCheck() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(30000);

  try {
    await page.goto('https://portal.slu.edu.ph', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.fill('input[type="text"]', 'STUDENT_ID');
    await page.fill('input[type="password"]', 'PASSWORD');
    await page.click('input[type="submit"]');
    await page.waitForURL('**/students/home**', { timeout: 30000 });
    
    await page.goto('https://portal.slu.edu.ph/students/grades', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    
    const text = await page.locator('body').textContent();
    console.log('Semester refs:', text.match(/\d{4}-\d{4}|FIRST|SECOND|SHORT|MIDTERM|FINAL/gi));
    
    const selects = await page.$$eval('select', s => s.map(el => el.name + ': ' + Array.from(el.options).map(o => o.text).join(', ')));
    console.log('Selects:', selects);
    
  } catch (e) { console.error(e.message); } finally { await browser.close(); }
}

quickCheck();
