const { chromium } = require('playwright');

async function loginToSLU() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  // Set default timeouts
  page.setDefaultTimeout(60000);
  page.setDefaultNavigationTimeout(60000);

  // Listen for network responses
  page.on('response', async (response) => {
    if (response.url().includes('portalauth') || response.url().includes('portal')) {
      console.log('Portal response:', response.status(), response.url());
      const text = await response.text().catch(() => 'Could not read response');
      console.log('Response body:', text.substring(0, 500));
    }
  });
  
  // Listen for all requests
  page.on('request', (request) => {
    if (request.url().includes('portalauth') || request.url().includes('portal')) {
      console.log('Request:', request.method(), request.url());
    }
  });

  try {
    console.log('Navigating to portal.slu.edu.ph...');
    const response = await page.goto('https://portal.slu.edu.ph', { 
      waitUntil: 'domcontentloaded',
      timeout: 60000 
    });
    
    console.log('Response status:', response?.status());
    
    console.log('Page loaded. Looking for login form...');
    
    // Take a screenshot to see the page
    await page.screenshot({ path: 'slu-portal-initial.png' });
    console.log('Screenshot saved: slu-portal-initial.png');
    
    // Wait a bit to see the page
    await page.waitForTimeout(3000);
    
    // Print page content for debugging
    const content = await page.content();
    console.log('Page title:', await page.title());
    console.log('Page URL:', page.url());
    
    // Look for common login form elements
    const loginSelectors = [
      'input[name="username"]',
      'input[name="user"]',
      'input[name="id"]',
      'input[id="username"]',
      'input[id="user"]',
      'input[id="id"]',
      'input[type="text"]',
      'input[type="email"]',
      'input[placeholder*="user" i]',
      'input[placeholder*="id" i]',
      'input[placeholder*="username" i]',
    ];
    
    const passwordSelectors = [
      'input[name="password"]',
      'input[name="pass"]',
      'input[id="password"]',
      'input[id="pass"]',
      'input[type="password"]',
      'input[placeholder*="password" i]',
    ];
    
    const submitSelectors = [
      'button[type="submit"]',
      'input[type="submit"]',
      'button:has-text("Login")',
      'button:has-text("Sign In")',
      'button:has-text("Log In")',
      'input[value*="Login" i]',
      'input[value*="Sign In" i]',
    ];

    // Find username field
    let usernameField = null;
    for (const selector of loginSelectors) {
      const elements = await page.$$(selector);
      if (elements.length > 0) {
        usernameField = elements[0];
        console.log('Found username field with selector:', selector);
        break;
      }
    }
    
    // Find password field
    let passwordField = null;
    for (const selector of passwordSelectors) {
      const elements = await page.$$(selector);
      if (elements.length > 0) {
        passwordField = elements[0];
        console.log('Found password field with selector:', selector);
        break;
      }
    }
    
    // Find submit button
    let submitButton = null;
    for (const selector of submitSelectors) {
      const elements = await page.$$(selector);
      if (elements.length > 0) {
        submitButton = elements[0];
        console.log('Found submit button with selector:', selector);
        break;
      }
    }
    
    if (usernameField && passwordField) {
      console.log('Filling login form...');
      await usernameField.fill('STUDENT_ID');
      await passwordField.fill('PASSWORD');
      
      await page.screenshot({ path: 'slu-portal-filled.png' });
      console.log('Screenshot saved: slu-portal-filled.png');
      
      if (submitButton) {
        console.log('Clicking submit...');
        await submitButton.click();
      } else {
        console.log('Submit button not found, trying Enter key...');
        await passwordField.press('Enter');
      }
      
      // Wait for AJAX response - give it time to process
      console.log('Waiting for AJAX response...');
      await page.waitForTimeout(5000);
      
      // Wait for navigation or response
      await page.waitForLoadState('networkidle', { timeout: 30000 });
      
      await page.screenshot({ path: 'slu-portal-after-login.png' });
      console.log('Screenshot saved: slu-portal-after-login.png');
      
      console.log('Login attempted. Current URL:', page.url());
      console.log('Page title:', await page.title());
      
      // Check for error messages
      const errorSelectors = [
        '.error',
        '.alert-danger',
        '.alert-error',
        '[class*="error"]',
        '[class*="alert"]',
        '.message',
        '.notification',
      ];
      
      for (const selector of errorSelectors) {
        const elements = await page.$$(selector);
        if (elements.length > 0) {
          for (const el of elements) {
            const text = await el.textContent();
            if (text && text.trim()) {
              console.log('Possible error message found:', text.trim());
            }
          }
        }
      }
      
      // Get page text content to see what's displayed
      const bodyText = await page.locator('body').textContent();
      console.log('Page body text (first 2000 chars):', bodyText?.substring(0, 2000));
    } else {
      console.log('Could not find login form elements');
      console.log('Username field found:', !!usernameField);
      console.log('Password field found:', !!passwordField);
      
      // List all input elements
      const inputs = await page.$$('input');
      console.log('All input elements found:');
      for (const input of inputs) {
        const type = await input.getAttribute('type');
        const name = await input.getAttribute('name');
        const id = await input.getAttribute('id');
        const placeholder = await input.getAttribute('placeholder');
        console.log(`  type=${type}, name=${name}, id=${id}, placeholder=${placeholder}`);
      }
    }
    
  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: 'slu-portal-error.png' });
    console.log('Error screenshot saved: slu-portal-error.png');
  } finally {
    await browser.close();
    console.log('Browser closed.');
  }
}

loginToSLU();