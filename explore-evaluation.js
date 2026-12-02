const { chromium } = require('playwright');
const fs = require('fs');

async function exploreEvaluation() {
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
    
    console.log('=== Exploring Evaluation Page ===');
    await page.goto('https://portal.slu.edu.ph/students/evaluation', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForTimeout(5000);
    
    console.log(`URL: ${page.url()}`);
    console.log(`Title: ${await page.title()}`);
    
    const content = await page.content();
    fs.writeFileSync('slu-evaluation-page.html', content);
    console.log('Saved evaluation page HTML');
    
    const bodyText = await page.locator('body').textContent();
    console.log(`\nContent preview (first 3000 chars):`);
    console.log(`${bodyText?.substring(0, 3000).replace(/\n+/g, ' ')}`);
    
    // Look for forms
    const forms = await page.$$eval('form', forms => 
      forms.map(f => ({
        action: f.action,
        method: f.method,
        inputs: Array.from(f.querySelectorAll('input, select, textarea')).map(i => ({
          type: i.type,
          name: i.name,
          id: i.id,
          value: i.value,
          placeholder: i.placeholder,
          required: i.required
        }))
      }))
    );
    
    console.log(`\nForms found: ${forms.length}`);
    forms.forEach((form, fi) => {
      console.log(`\nForm ${fi + 1}: action=${form.action}, method=${form.method}`);
      form.inputs.forEach(inp => {
        if (inp.type !== 'hidden') console.log(`  ${inp.name} (${inp.type}): ${inp.value || inp.placeholder} ${inp.required ? '[REQUIRED]' : ''}`);
      });
    });
    
    // Look for radio buttons / rating scales
    const radios = await page.$$eval('input[type="radio"]', radios => 
      radios.map(r => ({
        name: r.name,
        value: r.value,
        checked: r.checked
      }))
    );
    
    console.log(`\nRadio buttons: ${radios.length}`);
    const radioGroups = {};
    radios.forEach(r => {
      if (!radioGroups[r.name]) radioGroups[r.name] = [];
      radioGroups[r.name].push(r.value);
    });
    Object.entries(radioGroups).forEach(([name, values]) => {
      console.log(`  ${name}: [${[...new Set(values)].join(', ')}]`);
    });
    
    // Look for submit buttons
    const submits = await page.$$('input[type="submit"], button[type="submit"]');
    console.log(`\nSubmit buttons: ${submits.length}`);
    for (const btn of submits) {
      const val = await btn.getAttribute('value');
      const text = await btn.textContent();
      console.log(`  value="${val}" text="${text}"`);
    }
    
    // Check for any subject/course selection
    const selects = await page.$$eval('select', selects => 
      selects.map(s => ({
        name: s.name,
        id: s.id,
        options: Array.from(s.options).map(o => ({ value: o.value, text: o.text }))
      }))
    );
    
    console.log(`\nSelect dropdowns: ${selects.length}`);
    selects.forEach(s => {
      console.log(`  ${s.name}: ${s.options.length} options`);
      s.options.slice(0, 10).forEach(o => console.log(`    ${o.value}: ${o.text}`));
      if (s.options.length > 10) console.log(`    ... and ${s.options.length - 10} more`);
    });
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
}

exploreEvaluation();
