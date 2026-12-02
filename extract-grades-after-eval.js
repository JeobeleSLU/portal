const { chromium } = require('playwright');
const fs = require('fs');

async function extractGradesAfterEval() {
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
    
    // Go to grades page
    console.log('\n=== Going to Grades Page ===');
    await page.goto('https://portal.slu.edu.ph/students/grades', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForTimeout(5000);
    
    console.log(`  URL: ${page.url()}`);
    
    // Find all "Evaluate faculty first" links
    const evalLinks = await page.$$eval('a', links => 
      links.filter(l => l.textContent && l.textContent.includes('Evaluate faculty first'))
        .map(l => ({ href: l.href, text: l.textContent.trim(), classCode: l.closest('tr')?.querySelector('td')?.textContent?.trim() }))
    );
    
    console.log(`\nFound ${evalLinks.length} evaluation links:`);
    evalLinks.forEach((link, i) => console.log(`  ${i + 1}. ${link.classCode} - ${link.href}`));
    
    // Click each evaluation link and see what happens
    for (const link of evalLinks) {
      try {
        console.log(`\n--- Evaluating ${link.classCode} ---`);
        
        // Open evaluation in new tab
        const evalPage = await context.newPage();
        await evalPage.goto(link.href, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await evalPage.waitForTimeout(3000);
        
        console.log(`  Eval URL: ${evalPage.url()}`);
        console.log(`  Eval Title: ${await evalPage.title()}`);
        
        const evalContent = await evalPage.content();
        fs.writeFileSync(`slu-eval-${link.classCode.replace(/\s+/g, '-')}.html`, evalContent);
        console.log(`  Saved evaluation page`);
        
        const evalText = await evalPage.locator('body').textContent();
        console.log(`  Preview: ${evalText?.substring(0, 1000).replace(/\n+/g, ' ')}`);
        
        // Look for form elements
        const forms = await evalPage.$$eval('form', forms => 
          forms.map(f => ({
            action: f.action,
            method: f.method,
            inputs: Array.from(f.querySelectorAll('input, select, textarea')).map(i => ({
              type: i.type,
              name: i.name,
              value: i.value,
              placeholder: i.placeholder
            }))
          }))
        );
        
        if (forms.length > 0) {
          console.log(`  Forms found: ${forms.length}`);
          forms.forEach((form, fi) => {
            console.log(`    Form ${fi + 1}: action=${form.action}, method=${form.method}`);
            form.inputs.forEach(inp => {
              if (inp.type !== 'hidden') console.log(`      ${inp.name}: ${inp.type} = ${inp.value || inp.placeholder}`);
            });
          });
        }
        
        // Check if there's a submit button
        const submitBtns = await evalPage.$$('input[type="submit"], button[type="submit"], button:has-text("Submit"), button:has-text("Save")');
        console.log(`  Submit buttons: ${submitBtns.length}`);
        
        // Don't actually submit - just observe
        await evalPage.close();
        
      } catch (e) {
        console.log(`  Error with ${link.classCode}:`, e.message);
      }
    }
    
    // Now go back to grades page to see if grades appeared
    console.log('\n=== Checking Grades Page Again ===');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);
    
    const finalContent = await page.content();
    fs.writeFileSync('slu-portal-grades-after-eval.html', finalContent);
    console.log('Saved grades page after eval attempts');
    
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
      console.log(`\nFound ${tables.length} table(s) on grades page:`);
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

extractGradesAfterEval();
