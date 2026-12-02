const { chromium } = require('playwright');
const fs = require('fs');

async function extractSLUData() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.setDefaultTimeout(60000);
  page.setDefaultNavigationTimeout(60000);

  try {
    console.log('Navigating to portal.slu.edu.ph...');
    await page.goto('https://portal.slu.edu.ph', { waitUntil: 'domcontentloaded', timeout: 60000 });
    
    console.log('Page title:', await page.title());
    console.log('Page URL:', page.url());
    
    // Find login fields
    const usernameField = await page.$('input[type="text"]');
    const passwordField = await page.$('input[type="password"]');
    const submitButton = await page.$('input[type="submit"]');
    
    if (usernameField && passwordField) {
      console.log('Filling login form...');
      await usernameField.fill('STUDENT_ID');
      await passwordField.fill('PASSWORD');
      
      if (submitButton) {
        await submitButton.click();
      } else {
        await passwordField.press('Enter');
      }
      
      console.log('Waiting for AJAX response...');
      await page.waitForTimeout(5000);
      await page.waitForLoadState('networkidle', { timeout: 30000 });
      
      console.log('Current URL:', page.url());
      console.log('Page title:', await page.title());
      
      const bodyText = await page.locator('body').textContent();
      
      if (bodyText.includes('Logout') || bodyText.includes('Student Portal') || bodyText.includes('JEOBELE')) {
        console.log('\n=== LOGIN SUCCESSFUL ===');
        
        const studentName = await page.locator('text=/JEOBELE/').first().textContent().catch(() => 'Not found');
        console.log('Student Name:', studentName?.trim());
        
        const statusText = await page.locator('text=/CURRENTLY ENROLLED/').first().textContent().catch(() => 'Not found');
        console.log('Enrollment Status:', statusText?.trim());
        
        const navLinks = await page.$$eval('a', links => links.map(l => ({ text: l.textContent?.trim(), href: l.href })).filter(l => l.text));
        console.log('\nNavigation Links:');
        navLinks.forEach(link => console.log(`  - ${link.text}: ${link.href}`));
        
        const fullContent = await page.content();
        fs.writeFileSync('slu-portal-dashboard.html', fullContent);
        console.log('\nFull page HTML saved to slu-portal-dashboard.html');
        
        // Extract status table
        const statusRows = await page.$$eval('table tr', rows => 
          rows.map(row => {
            const cells = row.querySelectorAll('td, th');
            return Array.from(cells).map(cell => cell.textContent?.trim()).filter(Boolean);
          }).filter(row => row.length > 0)
        );
        console.log('\nStatus Table:');
        statusRows.forEach(row => console.log('  ', row.join(' | ')));
        
        // Navigate to sections
        console.log('\n=== NAVIGATING TO SECTIONS ===');
        const menuItems = ['Schedule', 'Attendance', 'Statement of Accounts', 'Grades', 'Evaluation of Faculty', 'Transcript of Records', 'Curriculum Checklist', 'Medical Record', 'Personal Details'];
        
        for (const item of menuItems) {
          try {
            const link = await page.locator(`a:has-text("${item}")`).first();
            if (await link.count() > 0) {
              console.log(`\n--- ${item} ---`);
              await link.click();
              await page.waitForLoadState('networkidle', { timeout: 30000 });
              await page.waitForTimeout(2000);
              
              const sectionTitle = await page.title();
              const sectionUrl = page.url();
              console.log(`  URL: ${sectionUrl}`);
              console.log(`  Title: ${sectionTitle}`);
              
              const sectionContent = await page.content();
              const filename = `slu-portal-${item.toLowerCase().replace(/\s+/g, '-')}.html`;
              fs.writeFileSync(filename, sectionContent);
              console.log(`  Saved to ${filename}`);
            }
          } catch (e) {
            console.log(`  Could not navigate to ${item}:`, e.message);
          }
        }
      } else {
        console.log('\n=== LOGIN FAILED ===');
        console.log(bodyText?.substring(0, 2000));
      }
    }
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
    console.log('Browser closed.');
  }
}

extractSLUData();
