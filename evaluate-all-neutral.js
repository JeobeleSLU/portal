const { chromium } = require('playwright');
const fs = require('fs');

const evals = [
  { cc: '9659', instcd: '8333', type: 'OBL', course: 'IT 411' },
  { cc: '9660', instcd: '9302', type: 'LEC', course: 'IT 412' },
  { cc: '9661', instcd: '6537', type: 'LEC', course: 'FOR LANG 1' },
  { cc: '9662', instcd: '4356', type: 'LEC', course: 'ITE 14' },
  { cc: '9663', instcd: '4356', type: 'LEC', course: 'ITE 30' },
  { cc: '9664', instcd: '5064', type: 'OBL', course: 'CFE 106A' },
];

async function evaluateAll() {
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
      
      // Verify questionnaire is shown
      const text = await page.locator('body').textContent();
      if (!text.includes('QUESTIONNAIRE')) {
        console.log(`  Skipping - not showing questionnaire`);
        continue;
      }
      
      // Fill all 26 questions with 'C' (neutral)
      console.log(`  Filling 26 questions with C ratings...`);
      for (let q = 1; q <= 26; q++) {
        const radioName = q === 1 ? 'q_1' : `q${q}`;
        try {
          await page.check(`input[name="${radioName}"][value="C"]`);
        } catch (err) {
          console.log(`    Warning: ${radioName} - ${err.message}`);
        }
      }
      
      // Fill suggestions
      try {
        await page.fill('textarea[name="sugg"]', 'Good instructor, clear teaching.');
      } catch (err) {
        console.log(`    Warning: suggestions - ${err.message}`);
      }
      
      // Submit
      console.log(`  Submitting...`);
      const submitBtn = await page.$('input[type="submit"], button[type="submit"]');
      if (submitBtn) {
        await submitBtn.click();
      } else {
        await page.press('textarea[name="sugg"]', 'Enter');
      }
      
      await page.waitForTimeout(3000);
      await page.waitForLoadState('networkidle', { timeout: 30000 });
      
      const resultText = await page.locator('body').textContent();
      if (resultText.includes('Thank you') || resultText.includes('submitted') || resultText.includes('success')) {
        console.log(`  ✓ Submitted successfully`);
      } else {
        console.log(`  Result: ${resultText.substring(0, 100)}`);
      }
      
      // Save result
      const html = await page.content();
      fs.writeFileSync(`slu-eval-result-${e.cc}.html`, html);
    }
    
    console.log('\n=== ALL EVALUATIONS COMPLETE ===');
    
    // Now check grades
    console.log('\n=== Checking final grades ===');
    await page.goto('https://portal.slu.edu.ph/students/grades', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3000);
    
    const gradesHtml = await page.content();
    fs.writeFileSync('slu-portal-grades-FINAL.html', gradesHtml);
    console.log('Saved final grades page');
    
    const tables = await page.$$eval('table', tables => 
      tables.map(t => Array.from(t.querySelectorAll('tr')).map(r => 
        Array.from(r.querySelectorAll('td, th')).map(c => c.textContent?.trim()).filter(Boolean)
      ).filter(r => r.length > 0))
    );
    
    tables.forEach((table, i) => {
      console.log(`\nTable ${i + 1}:`);
      table.forEach(row => console.log(`  ${row.join(' | ')}`));
    });
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
    console.log('\nBrowser closed.');
  }
}

evaluateAll();
