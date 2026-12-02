const { chromium } = require('playwright');
const fs = require('fs');

const CLASS_CODE = process.argv[2] || '9660';
const INSTCD = process.argv[3] || '9302';
const TYPE = process.argv[4] || 'LEC';
const COURSE = process.argv[5] || 'IT 412';

async function evaluate() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(30000);

  try {
    console.log(`Logging in for ${CLASS_CODE}...`);
    await page.goto('https://portal.slu.edu.ph', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.fill('input[type="text"]', 'STUDENT_ID');
    await page.fill('input[type="password"]', 'PASSWORD');
    await page.click('input[type="submit"]');
    await page.waitForURL('**/students/home**', { timeout: 30000 });
    console.log('Logged in');
    
    const url = `https://portal.slu.edu.ph/students/evaluation?cc=${CLASS_CODE}&instcd=${INSTCD}&evaltype=${TYPE}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    
    const text = await page.locator('body').textContent();
    if (!text.includes('QUESTIONNAIRE')) {
      console.log(`Skipping - not showing questionnaire`);
      await browser.close();
      return;
    }
    
    console.log(`Filling 26 questions with C ratings...`);
    for (let q = 1; q <= 26; q++) {
      const radioName = q === 1 ? 'q_1' : `q${q}`;
      try {
        await page.check(`input[name="${radioName}"][value="C"]`);
      } catch (err) {}
    }
    
    try { await page.fill('textarea[name="sugg"]', 'Good instructor, clear teaching.'); } catch {}
    
    console.log(`Submitting...`);
    const submitBtn = await page.$('input[type="submit"], button[type="submit"]');
    if (submitBtn) await submitBtn.click();
    else await page.press('textarea[name="sugg"]', 'Enter');
    
    await page.waitForTimeout(5000);
    
    const resultText = await page.locator('body').textContent();
    if (resultText.includes('Thank you') || resultText.includes('submitted') || resultText.includes('success')) {
      console.log(`✓ ${CLASS_CODE} Submitted successfully`);
    } else {
      console.log(`Result: ${resultText.substring(0, 200)}`);
    }
    
    const html = await page.content();
    fs.writeFileSync(`slu-eval-result-${CLASS_CODE}.html`, html);
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
}

evaluate();
