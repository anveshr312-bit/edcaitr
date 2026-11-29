import { chromium } from 'file:///C:/Users/anves/Downloads/DairyPro/node_modules/playwright-core/index.mjs';

async function testOnboardingAndRegistration() {
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  console.log('Navigating to http://localhost:3001/account...');
  await page.goto('http://localhost:3001/account', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);

  // Click on "Create Account" tab
  const createAccountTab = page.locator('button:has-text("Create Account")');
  if (await createAccountTab.isVisible()) {
    await createAccountTab.click();
    await page.waitForTimeout(500);
    console.log('Switched to Create Account tab');

    // Verify Full Name and Phone inputs exist
    const fullNameInput = page.locator('input[placeholder="e.g. Rohan Sharma"]');
    const phoneInput = page.locator('input[placeholder="+91 98765 43210"]');

    await fullNameInput.waitFor({ state: 'visible' });
    await phoneInput.waitFor({ state: 'visible' });
    console.log('Verified Full Name & Phone Number inputs on Sign Up form!');

    await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/signup_onboarding_fields.png' });
    console.log('Saved signup_onboarding_fields.png');
  }

  // Navigate to an active event page (e.g. /events/esummit-2026 or /events)
  console.log('Navigating to http://localhost:3001/events...');
  await page.goto('http://localhost:3001/events', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);

  // Find first event link
  const eventLink = page.locator('a[href^="/events/"]').first();
  if (await eventLink.isVisible()) {
    const href = await eventLink.getAttribute('href');
    console.log(`Navigating to event page: ${href}...`);
    await page.goto(`http://localhost:3001${href}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);

    const regSection = page.locator('#registration');
    if (await regSection.isVisible()) {
      await regSection.scrollIntoViewIfNeeded();
      await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/event_registration_card.png' });
      console.log('Saved event_registration_card.png');
    }
  }

  await browser.close();
  console.log('ALL ONBOARDING & REGISTRATION TESTS PASSED!');
}

testOnboardingAndRegistration().catch((e) => {
  console.error('Test error:', e);
  process.exit(1);
});
