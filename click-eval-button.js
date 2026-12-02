const { chromium } = require('playwright');
const fs = require('fs');

async function clickEvalButton() {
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
    
    await page.goto('https://portal.slu.edu.ph/students/evaluation', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForTimeout(5000);
    
    // Find all "START EVALUATION" buttons/links
    const evalButtons = await page.$$eval('a, button, input[type="button"]', els => 
      els.filter(e => e.textContent && e.textContent.includes('START EVALUATION'))
        .map(e => ({
          tag: e.tagName,
          text: e.textContent.trim(),
          href: e.href,
          onclick: e.onclick?.toString(),
          class: e.className,
          id: e.id,
          value: e.value,
          outerHTML: e.outerHTML
        }))
    );
    
    console.log('START EVALUATION buttons:');
    evalButtons.forEach((btn, i) => {
      console.log(`\n${i}. ${btn.tag}:`);
      console.log(`  Text: ${btn.text}`);
      console.log(`  Href: ${btn.href}`);
      console.log(`  Onclick: ${btn.onclick}`);
      console.log(`  HTML: ${btn.outerHTML}`);
    });
    
    // Click the first one (IT 411)
    if (evalButtons.length > 0) {
      console.log('\n=== Clicking first START EVALUATION (IT 411) ===');
      
      // Find the actual element and click
      const firstBtn = await page.locator('a, button, input[type="button"]').filter({ hasText: 'START EVALUATION' }).first();
      
      // Check if it's a link or button
      const tagName = await firstBtn.evaluate(el => el.tagName);
      const href = await firstBtn.getAttribute('href');
      
      console.log(`Tag: ${tagName}, Href: ${href}`);
      
      if (href && href !== '#' && !href.includes('javascript:')) {
        // It's a link, navigate to it
        await firstBtn.click();
      } else {
        // It might be a button with onclick
        await firstBtn.click();
      }
      
      await page.waitForTimeout(5000);
      await page.waitForLoadState('networkidle', { timeout: 60000 });
      
      console.log(`\nAfter click - URL: ${page.url()}`);
      console.log(`Title: ${await page.title()}`);
      
      const content = await page.content();
      fs.writeFileSync('slu-evaluation-form.html', content);
      console.log('Saved evaluation form HTML');
      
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
      
      // Radio buttons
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
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
}

clickEvalButton();
