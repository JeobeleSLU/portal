const { chromium } = require('playwright');
const fs = require('fs');

// Neutral positivity = C ratings (middle option)
const EVALUATIONS = [
  { classCode: '9659', course: 'IT 411', instructor: 'BALDOVINO, BRITANNY M.', evalType: 'OBL', instcd: '8333' },
  { classCode: '9660', course: 'IT 412', instructor: 'SALIPOT, ALMA ANNE A.', evalType: 'LEC', instcd: '9302' },
  { classCode: '9661', course: 'FOR LANG 1', instructor: 'SOLIBA, DEVONNE T.', evalType: 'LEC', instcd: '6537' },
  { classCode: '9662', course: 'ITE 14', instructor: 'DOMANTAY, RONA E.', evalType: 'LEC', instcd: '4356' },
  { classCode: '9663', course: 'ITE 30', instructor: 'DOMANTAY, RONA E.', evalType: 'LEC', instcd: '4356' },
  { classCode: '9664', course: 'CFE 106A', instructor: 'SA-AO, ROGER C.', evalType: 'OBL', instcd: '5064' },
];

async function autoEvaluateAll() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(120000);
  page.setDefaultNavigationTimeout(120000);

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
    
    // Evaluate each class
    for (const eval of EVALUATIONS) {
      console.log(`\n=== Evaluating ${eval.classCode} - ${eval.course} (${eval.instructor}) ===`);
      
      const evalUrl = `https://portal.slu.edu.ph/students/evaluation?cc=${eval.classCode}&instcd=${eval.instcd}&evaltype=${eval.evalType}`;
      await page.goto(evalUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(3000);
      
      console.log(`  URL: ${page.url()}`);
      
      // Check if already evaluated
      const bodyText = await page.locator('body').textContent();
      if (bodyText.includes('already evaluated') || bodyText.includes('Thank you') || bodyText.includes('submitted')) {
        console.log(`  Already evaluated, skipping...`);
        continue;
      }
      
      // Fill all radio buttons with 'C' (neutral)
      // Questions are q_1 through q26
      for (let q = 1; q <= 26; q++) {
        const radioName = q === 1 ? 'q_1' : `q${q}`;
        try {
          await page.check(`input[name="${radioName}"][value="C"]`);
        } catch (e) {
          console.log(`  Warning: Could not set ${radioName}=C`);
        }
      }
      
      // Fill suggestions textarea with neutral comment
      try {
        await page.fill('textarea[name="sugg"]', 'Good instructor, clear teaching.');
      } catch (e) {
        console.log(`  Warning: Could not fill suggestions`);
      }
      
      // Submit the form
      console.log(`  Submitting evaluation...`);
      const submitBtn = await page.$('input[type="submit"], button[type="submit"]');
      if (submitBtn) {
        await submitBtn.click();
      } else {
        // Try pressing Enter on the last field
        await page.press('textarea[name="sugg"]', 'Enter');
      }
      
      await page.waitForTimeout(3000);
      await page.waitForLoadState('networkidle', { timeout: 30000 });
      
      console.log(`  Submitted. New URL: ${page.url()}`);
      
      // Check for success message
      const resultText = await page.locator('body').textContent();
      if (resultText.includes('Thank you') || resultText.includes('submitted') || resultText.includes('success')) {
        console.log(`  ✓ Evaluation submitted successfully`);
      } else if (resultText.includes('already')) {
        console.log(`  Already evaluated`);
      } else {
        console.log(`  Result preview: ${resultText.substring(0, 200)}`);
      }
      
      // Save evaluation result page
      const resultHtml = await page.content();
      fs.writeFileSync(`slu-eval-result-${eval.classCode}.html`, resultHtml);
    }
    
    console.log('\n=== ALL EVALUATIONS COMPLETE ===');
    console.log('Now extracting grades...');
    
    // Now go to grades page to see actual grades
    await page.goto('https://portal.slu.edu.ph/students/grades', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);
    
    const gradesContent = await page.content();
    fs.writeFileSync('slu-portal-grades-FINAL.html', gradesContent);
    console.log('Saved final grades page to slu-portal-grades-FINAL.html');
    
    const bodyText = await page.locator('body').textContent();
    console.log(`\nGrades page preview (first 3000 chars):`);
    console.log(`${bodyText?.substring(0, 3000).replace(/\n+/g, ' ')}`);
    
    // Extract grade tables
    const tables = await page.$$eval('table', tables => 
      tables.map((table, i) => {
        const rows = table.querySelectorAll('tr');
        return Array.from(rows).map(row => {
          const cells = row.querySelectorAll('td, th');
          return Array.from(cells).map(cell => cell.textContent?.trim()).filter(Boolean);
        }).filter(row => row.length > 0);
      })
    );
    
    if (tables.length > 0) {
      console.log(`\nFound ${tables.length} table(s):`);
      tables.forEach((table, i) => {
        console.log(`  Table ${i + 1}:`);
        table.forEach(row => console.log(`    ${row.join(' | ')}`));
      });
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
    console.log('\nBrowser closed.');
  }
}

autoEvaluateAll();
