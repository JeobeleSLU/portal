const { chromium } = require('playwright');
const fs = require('fs');

async function getFinalGrades() {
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
    
    console.log('Getting final grades...');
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

getFinalGrades();
