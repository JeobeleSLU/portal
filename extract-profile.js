const { chromium } = require('playwright');
const fs = require('fs');

async function extractProfile() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(120000);
  page.setDefaultNavigationTimeout(120000);

  try {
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
    
    console.log('\n=== Extracting Personal Details ===');
    await page.goto('https://portal.slu.edu.ph/students/profile', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForTimeout(5000);
    
    console.log(`  URL: ${page.url()}`);
    console.log(`  Title: ${await page.title()}`);
    
    const content = await page.content();
    fs.writeFileSync('slu-portal-personal-details.html', content);
    console.log('  Saved to slu-portal-personal-details.html');
    
    const bodyText = await page.locator('body').textContent();
    console.log(`  Content preview (first 3000 chars):`);
    console.log(`  ${bodyText?.substring(0, 3000).replace(/\n+/g, ' ')}`);
    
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
    
    // Also extract form fields
    const inputs = await page.$$eval('input, select, textarea', els => 
      els.map(el => ({
        tag: el.tagName,
        type: el.type,
        name: el.name,
        id: el.id,
        value: el.value,
        placeholder: el.placeholder
      })).filter(e => e.value || e.placeholder)
    );
    
    if (inputs.length > 0) {
      console.log('\n  Form Fields:');
      inputs.forEach(inp => console.log(`    ${inp.name || inp.id}: ${inp.value || inp.placeholder}`));
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
    console.log('\nBrowser closed.');
  }
}

extractProfile();
