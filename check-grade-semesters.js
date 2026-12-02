const { chromium } = require('playwright');

async function checkSemesters() {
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
    await page.waitForTimeout(3000);
    
    // Look for semester selectors, dropdowns, tabs
    const selects = await page.$$eval('select', s => s.map(el => ({
      name: el.name,
      id: el.id,
      options: Array.from(el.options).map(o => o.text)
    })));
    console.log('Select dropdowns:', JSON.stringify(selects, null, 2));
    
    // Look for tabs or links with semester
    const links = await page.$$eval('a', l => l.map(a => ({ text: a.textContent?.trim(), href: a.href }))
      .filter(a => a.text && (a.text.includes('Semester') || a.text.includes('202') || a.text.includes('Term'))));
    console.log('Semester links:', JSON.stringify(links, null, 2));
    
    // Check for tabs
    const tabs = await page.$$eval('[role="tab"], .tab, .nav-tab, li.active', t => t.map(el => el.textContent?.trim()));
    console.log('Tabs:', tabs);
    
    // Get full page text to search for semester references
    const bodyText = await page.locator('body').textContent();
    const semesterMatches = bodyText.match(/\d{4}-\d{4}|FIRST SEMESTER|SECOND SEMESTER|SHORT TERM|MIDTERM|FINAL/gi);
    console.log('Semester references in page:', semesterMatches);
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
}

checkSemesters();
