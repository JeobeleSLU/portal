const { chromium } = require('playwright');
const fs = require('fs');

async function debugEvalLinks() {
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
    
    await page.goto('https://portal.slu.edu.ph/students/grades', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForTimeout(5000);
    
    // Get all links with their full HTML
    const allLinks = await page.$$eval('a', links => 
      links.map(l => ({
        href: l.href,
        text: l.textContent?.trim(),
        html: l.outerHTML,
        class: l.className,
        id: l.id
      }))
    );
    
    console.log('ALL LINKS ON GRADES PAGE:');
    allLinks.forEach((link, i) => {
      if (link.text && (link.text.includes('Evaluate') || link.text.includes('Click') || link.text.includes('faculty'))) {
        console.log(`\n${i}. MATCH:`);
        console.log(`  Text: ${link.text}`);
        console.log(`  Href: ${link.href}`);
        console.log(`  HTML: ${link.html}`);
      }
    });
    
    // Also get all clickable elements
    const clickable = await page.$$eval('a, button, [onclick]', els => 
      els.map(el => ({
        tag: el.tagName,
        text: el.textContent?.trim(),
        href: el.href,
        onclick: el.onclick?.toString(),
        class: el.className,
        id: el.id
      })).filter(e => e.text && (e.text.includes('Evaluate') || e.text.includes('Click') || e.text.includes('faculty')))
    );
    
    console.log('\n\nCLICKABLE ELEMENTS WITH EVALUATE:');
    clickable.forEach((el, i) => {
      console.log(`\n${i}. ${el.tag}:`);
      console.log(`  Text: ${el.text}`);
      console.log(`  Href: ${el.href}`);
      console.log(`  Onclick: ${el.onclick}`);
      console.log(`  Class: ${el.class}`);
    });
    
    // Get the grades table HTML
    const tableHtml = await page.$eval('table', t => t.outerHTML);
    fs.writeFileSync('grades-table.html', tableHtml);
    console.log('\nGrades table HTML saved to grades-table.html');
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
}

debugEvalLinks();
