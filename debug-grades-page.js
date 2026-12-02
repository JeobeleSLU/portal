const { chromium } = require('playwright');
const fs = require('fs');

async function debugGradesPage() {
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
    
    await page.goto('https://portal.slu.edu.ph/students/grades', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);
    
    // Find all links and buttons
    const allLinks = await page.$$eval('a', links => 
      links.map(l => ({ text: l.textContent?.trim(), href: l.href, html: l.outerHTML }))
        .filter(l => l.text && (l.text.includes('VIEW') || l.text.includes('Grade') || l.text.includes('Click') || l.text.includes('Evaluate')))
    );
    
    console.log('Relevant links:');
    allLinks.forEach(l => console.log(`  ${l.text}: ${l.href}`));
    
    const allButtons = await page.$$eval('button, input[type="button"], input[type="submit"]', btns => 
      btns.map(b => ({ text: b.textContent?.trim() || b.value, html: b.outerHTML }))
        .filter(b => b.text && (b.text.includes('VIEW') || b.text.includes('Grade') || b.text.includes('Click') || b.text.includes('Evaluate')))
    );
    
    console.log('\nRelevant buttons:');
    allButtons.forEach(b => console.log(`  ${b.text}`));
    
    // Get the grades table with full HTML to see the links
    const tableHtml = await page.$eval('table', t => t.outerHTML);
    fs.writeFileSync('grades-table-full.html', tableHtml);
    console.log('\nFull grades table HTML saved');
    
    // Check each row for clickable elements
    const rows = await page.$$eval('table tr', rows => 
      rows.map(row => {
        const cells = row.querySelectorAll('td, th');
        const links = row.querySelectorAll('a');
        return {
          cells: Array.from(cells).map(c => c.textContent?.trim()),
          links: Array.from(links).map(l => ({ text: l.textContent?.trim(), href: l.href }))
        };
      }).filter(r => r.cells.length > 0)
    );
    
    console.log('\nTable rows with links:');
    rows.forEach((row, i) => {
      if (row.links.length > 0) {
        console.log(`Row ${i}: ${row.cells.join(' | ')}`);
        row.links.forEach(l => console.log(`  -> Link: ${l.text} -> ${l.href}`));
      }
    });
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
}

debugGradesPage();
