const { chromium } = require('playwright');
const fs = require('fs');

async function clickViewGrades() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(30000);

  try {
    await page.goto('https://portal.slu.edu.ph', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.fill('input[type="text"]', 'STUDENT_ID');
    await page.fill('input[type="password"]', 'PASSWORD');
    await page.click('input[type="submit"]');
    await page.waitForURL('**/students/home**', { timeout: 30000 });
    
    await page.goto('https://portal.slu.edu.ph/students/grades', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3000);
    
    // Find and click VIEW GRADES button
    const viewGradesBtn = await page.locator('button:has-text("VIEW GRADES"), input[value*="VIEW GRADES" i]').first();
    
    if (await viewGradesBtn.count() > 0) {
      console.log('Found VIEW GRADES button, clicking...');
      await viewGradesBtn.click();
      await page.waitForTimeout(5000);
      await page.waitForLoadState('networkidle', { timeout: 30000 });
      
      console.log(`New URL: ${page.url()}`);
      
      const content = await page.content();
      fs.writeFileSync('slu-portal-grades-after-view.html', content);
      console.log('Saved grades after VIEW GRADES click');
      
      const tables = await page.$$eval('table', tables => 
        tables.map(t => Array.from(t.querySelectorAll('tr')).map(r => 
          Array.from(r.querySelectorAll('td, th')).map(c => c.textContent?.trim()).filter(Boolean)
        ).filter(r => r.length > 0))
      );
      
      tables.forEach((table, i) => {
        console.log(`\nTable ${i + 1}:`);
        table.forEach(row => console.log(`  ${row.join(' | ')}`));
      });
    } else {
      console.log('VIEW GRADES button not found');
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
}

clickViewGrades();
