const { chromium } = require('playwright');
const fs = require('fs');

async function extractSections() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(60000);
  page.setDefaultNavigationTimeout(60000);

  try {
    // First login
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
    
    // Define sections to extract
    const sections = [
      { name: 'Schedule', url: 'https://portal.slu.edu.ph/students/classsched' },
      { name: 'Grades', url: 'https://portal.slu.edu.ph/students/grades' },
      { name: 'Attendance', url: 'https://portal.slu.edu.ph/students/attendance' },
      { name: 'Statement of Accounts', url: 'https://portal.slu.edu.ph/students/soa' },
      { name: 'Transcript of Records', url: 'https://portal.slu.edu.ph/students/transcript' },
      { name: 'Curriculum Checklist', url: 'https://portal.slu.edu.ph/students/checklist' },
      { name: 'Personal Details', url: 'https://portal.slu.edu.ph/students/profile' },
    ];
    
    for (const section of sections) {
      try {
        console.log(`\n=== Extracting ${section.name} ===`);
        await page.goto(section.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await page.waitForTimeout(3000);
        
        console.log(`  URL: ${page.url()}`);
        console.log(`  Title: ${await page.title()}`);
        
        const content = await page.content();
        const filename = `slu-portal-${section.name.toLowerCase().replace(/\s+/g, '-')}.html`;
        fs.writeFileSync(filename, content);
        console.log(`  Saved to ${filename}`);
        
        // Extract text content
        const bodyText = await page.locator('body').textContent();
        console.log(`  Content preview (first 1000 chars):`);
        console.log(`  ${bodyText?.substring(0, 1000).replace(/\n+/g, ' ')}`);
        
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
            table.slice(0, 10).forEach(row => console.log(`      ${row.join(' | ')}`));
            if (table.length > 10) console.log(`      ... and ${table.length - 10} more rows`);
          });
        }
        
      } catch (e) {
        console.log(`  Error extracting ${section.name}:`, e.message);
      }
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
    console.log('\nBrowser closed.');
  }
}

extractSections();
