const { chromium } = require('playwright');
const fs = require('fs');

async function extractGrades() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(120000);
  page.setDefaultNavigationTimeout(120000);

  try {
    // Login
    console.log('Logging in...');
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
    
    // Extract Grades
    console.log('\n=== Extracting Grades ===');
    await page.goto('https://portal.slu.edu.ph/students/grades', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForTimeout(5000);
    
    console.log(`  URL: ${page.url()}`);
    console.log(`  Title: ${await page.title()}`);
    
    const content = await page.content();
    fs.writeFileSync('slu-portal-grades.html', content);
    console.log('  Saved to slu-portal-grades.html');
    
    const bodyText = await page.locator('body').textContent();
    console.log(`  Content preview (first 2000 chars):`);
    console.log(`  ${bodyText?.substring(0, 2000).replace(/\n+/g, ' ')}`);
    
    // Extract tables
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
      console.log(`  Found ${tables.length} table(s):`);
      tables.forEach((table, i) => {
        console.log(`    Table ${i + 1}:`);
        table.forEach(row => console.log(`      ${row.join(' | ')}`));
      });
    }
    
    // Also extract Schedule
    console.log('\n=== Extracting Schedule ===');
    await page.goto('https://portal.slu.edu.ph/students/classsched', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForTimeout(5000);
    
    console.log(`  URL: ${page.url()}`);
    console.log(`  Title: ${await page.title()}`);
    
    const schedContent = await page.content();
    fs.writeFileSync('slu-portal-schedule.html', schedContent);
    console.log('  Saved to slu-portal-schedule.html');
    
    const schedText = await page.locator('body').textContent();
    console.log(`  Content preview (first 2000 chars):`);
    console.log(`  ${schedText?.substring(0, 2000).replace(/\n+/g, ' ')}`);
    
    const schedTables = await page.$$eval('table', tables => 
      tables.map((table, i) => {
        const rows = table.querySelectorAll('tr');
        return Array.from(rows).map(row => {
          const cells = row.querySelectorAll('td, th');
          return Array.from(cells).map(cell => cell.textContent?.trim()).filter(Boolean);
        }).filter(row => row.length > 0);
      })
    );
    
    if (schedTables.length > 0) {
      console.log(`  Found ${schedTables.length} table(s):`);
      schedTables.forEach((table, i) => {
        console.log(`    Table ${i + 1}:`);
        table.forEach(row => console.log(`      ${row.join(' | ')}`));
      });
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
    console.log('\nBrowser closed.');
  }
}

extractGrades();
