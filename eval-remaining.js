const { chromium } = require('playwright');
const fs = require('fs');

const evals = [
  { cc: '9660', instcd: '9302', type: 'LEC', course: 'IT 412' },
  { cc: '9661', instcd: '6537', type: 'LEC', course: 'FOR LANG 1' },
  { cc: '9662', instcd: '4356', type: 'LEC', course: 'ITE 14' },
  { cc: '9663', instcd: '4356', type: 'LEC', course: 'ITE 30' },
  { cc: '9664', instcd: '5064', type: 'OBL', course: 'CFE 106A' },
];

async function evaluateRemaining() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(60000);
  page.setDefaultNavigationTimeout(60000);

  try {
    console.log('Logging in...');
    await page.goto('https://portal.slu.edu.ph', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.fill('input[type="text"]', 'STUDENT_ID');
    await page.fill('input[type="password"]', 'PASSWORD');
    await page.click('input[type="submit"]');
    await page.waitForURL('**/students/home**', { timeout: 30000 });
    console.log('Logged in\n');
    
    for (const e of evals) {
      console.log(`=== Evaluating ${e.cc} - ${e.course} ===`);
      
      const url = `https://portal.slu.edu.ph/students/evaluation?cc=${e.cc}&instcd=${e.instcd}&evaltype=${e.type}`;
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(2000);
      
      const text = await page.locator('body').textContent();
      if (!text.includes('QUESTIONNAIRE')) {
        console.log(`  Skipping - not showing questionnaire`);
        continue;
      }
      
      console.log(`  Filling 26 questions with C ratings...`);
      for (let q = 1; q <= 26; q++) {
        const radioName = q === 1 ? 'q_1' : `q${q}`;
        try {
          await page.check(`input[name="${radioName}"][value="C"]`);
        } catch (err) {
          console.log(`    Warning: ${radioName} - ${err.message}`);
        }
      }
      
      try {
        await page.fill('textarea[name="sugg"]', 'Good instructor, clear teaching.');
      } catch (err) {}
      
      console.log(`  Submitting...`);
      const submitBtn = await page.$('input[type="submit"], button[type="submit"]');
      if (submitBtn) {
        await submitBtn.click();
      } else {
        await page.press('textarea[name="sugg"]', 'Enter');
      }
      
      await page.waitForTimeout(5000);
      
      const resultText = await page.locator('body').textContent();
      if (resultText.includes('Thank you') || resultText.includes('submitted') || resultText.includes('success')) {
        console.log(`  ✓ Submitted successfully`);
      } else {
        console.log(`  Result preview: ${resultText.substring(0, 200)}`);
      }
      
      const html = await page.content();
      fs.writeFileSync(`slu-eval-result-${e.cc}.html`, html);
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
    console.log('\nBrowser closed.');
  }
}

evaluateRemaining();
