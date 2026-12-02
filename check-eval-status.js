const { chromium } = require('playwright');

const EVALUATIONS = [
  { classCode: '9659', course: 'IT 411', instructor: 'BALDOVINO, BRITANNY M.', evalType: 'OBL', instcd: '8333' },
  { classCode: '9660', course: 'IT 412', instructor: 'SALIPOT, ALMA ANNE A.', evalType: 'LEC', instcd: '9302' },
  { classCode: '9661', course: 'FOR LANG 1', instructor: 'SOLIBA, DEVONNE T.', evalType: 'LEC', instcd: '6537' },
  { classCode: '9662', course: 'ITE 14', instructor: 'DOMANTAY, RONA E.', evalType: 'LEC', instcd: '4356' },
  { classCode: '9663', course: 'ITE 30', instructor: 'DOMANTAY, RONA E.', evalType: 'LEC', instcd: '4356' },
  { classCode: '9664', course: 'CFE 106A', instructor: 'SA-AO, ROGER C.', evalType: 'OBL', instcd: '5064' },
];

async function checkEvalStatus() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(120000);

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
    
    console.log('Logged in. Checking evaluation status for all classes...\n');
    
    for (const eval of EVALUATIONS) {
      const evalUrl = `https://portal.slu.edu.ph/students/evaluation?cc=${eval.classCode}&instcd=${eval.instcd}&evaltype=${eval.evalType}`;
      await page.goto(evalUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(2000);
      
      const bodyText = await page.locator('body').textContent();
      
      if (bodyText.includes('already evaluated') || bodyText.includes('Thank you') || bodyText.includes('submitted') || bodyText.includes('evaluation completed')) {
        console.log(`✓ ${eval.classCode} (${eval.course}) - ALREADY EVALUATED`);
      } else if (bodyText.includes('START EVALUATION') || bodyText.includes('QUESTIONNAIRE')) {
        console.log(`○ ${eval.classCode} (${eval.course}) - NEEDS EVALUATION`);
      } else {
        console.log(`? ${eval.classCode} (${eval.course}) - UNKNOWN STATUS`);
        console.log(`   Preview: ${bodyText.substring(0, 200)}`);
      }
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
}

checkEvalStatus();
