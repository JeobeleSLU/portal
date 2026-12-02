const { chromium } = require('playwright');
const fs = require('fs');

// Test with just one evaluation first
const EVAL = { classCode: '9659', course: 'IT 411', instructor: 'BALDOVINO, BRITANNY M.', evalType: 'OBL', instcd: '8333' };

async function autoEvaluateOne() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(180000);
  page.setDefaultNavigationTimeout(180000);

  try {
    console.log('=== LOGGING IN ===');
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
    
    console.log('Logged in. Current URL:', page.url());
    
    const evalUrl = `https://portal.slu.edu.ph/students/evaluation?cc=${EVAL.classCode}&instcd=${EVAL.instcd}&evaltype=${EVAL.evalType}`;
    console.log(`\n=== Evaluating ${EVAL.classCode} - ${EVAL.course} ===`);
    await page.goto(evalUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    console.log(`  URL: ${page.url()}`);
    
    const bodyText = await page.locator('body').textContent();
    if (bodyText.includes('already evaluated') || bodyText.includes('Thank you') || bodyText.includes('submitted')) {
      console.log(`  Already evaluated, skipping...`);
      await browser.close();
      return;
    }
    
    // Fill all radio buttons with 'C' (neutral)
    console.log(`  Filling form with C ratings...`);
    for (let q = 1; q <= 26; q++) {
      const radioName = q === 1 ? 'q_1' : `q${q}`;
      try {
        await page.check(`input[name="${radioName}"][value="C"]`);
      } catch (e) {
        console.log(`  Warning: Could not set ${radioName}=C`);
      }
    }
    
    // Fill suggestions
    try {
      await page.fill('textarea[name="sugg"]', 'Good instructor, clear teaching.');
    } catch (e) {
      console.log(`  Warning: Could not fill suggestions`);
    }
    
    // Submit
    console.log(`  Submitting...`);
    const submitBtn = await page.$('input[type="submit"], button[type="submit"]');
    if (submitBtn) {
      await submitBtn.click();
    } else {
      await page.press('textarea[name="sugg"]', 'Enter');
    }
    
    await page.waitForTimeout(5000);
    await page.waitForLoadState('networkidle', { timeout: 60000 });
    
    console.log(`  Submitted. New URL: ${page.url()}`);
    
    const resultText = await page.locator('body').textContent();
    console.log(`  Result preview: ${resultText.substring(0, 500)}`);
    
    const resultHtml = await page.content();
    fs.writeFileSync(`slu-eval-result-${EVAL.classCode}.html`, resultHtml);
    console.log(`  Saved result HTML`);
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
    console.log('\nBrowser closed.');
  }
}

autoEvaluateOne();
