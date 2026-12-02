const { chromium } = require('playwright');

const evals = [
  { cc: '9659', instcd: '8333', type: 'OBL', course: 'IT 411' },
  { cc: '9660', instcd: '9302', type: 'LEC', course: 'IT 412' },
  { cc: '9661', instcd: '6537', type: 'LEC', course: 'FOR LANG 1' },
  { cc: '9662', instcd: '4356', type: 'LEC', course: 'ITE 14' },
  { cc: '9663', instcd: '4356', type: 'LEC', course: 'ITE 30' },
  { cc: '9664', instcd: '5064', type: 'OBL', course: 'CFE 106A' },
];

async function checkAll() {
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
    console.log('Logged in\n');
    
    for (const e of evals) {
      const url = `https://portal.slu.edu.ph/students/evaluation?cc=${e.cc}&instcd=${e.instcd}&evaltype=${e.type}`;
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      
      const text = await page.locator('body').textContent();
      if (text.includes('QUESTIONNAIRE')) console.log(`${e.cc} (${e.course}): NEEDS EVAL`);
      else if (text.includes('Thank you') || text.includes('already')) console.log(`${e.cc} (${e.course}): DONE`);
      else console.log(`${e.cc} (${e.course}): UNKNOWN`);
    }
    
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await browser.close();
  }
}

checkAll();
