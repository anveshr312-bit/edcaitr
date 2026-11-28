import { chromium } from 'file:///C:/Users/anves/Downloads/DairyPro/node_modules/playwright-core/index.mjs';

async function verify() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  console.log('Navigating to http://localhost:3001/account ...');
  await page.goto('http://localhost:3001/account', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);

  // Check the affiliation checkbox
  const checkbox = page.locator('#edc-affiliation-checkbox');
  const count = await checkbox.count();
  console.log('EDC affiliation checkbox count:', count);
  if (count > 0) {
    await checkbox.check();
    console.log('Checkbox checked successfully!');
  }

  await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/account_checkbox_verified.png' });
  console.log('Saved account_checkbox_verified.png');

  console.log('Navigating to http://localhost:3001/events ...');
  await page.goto('http://localhost:3001/events', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/events_verified.png' });
  console.log('Saved events_verified.png');

  await browser.close();
  console.log('Verification finished successfully!');
}

verify().catch((e) => {
  console.error(e);
  process.exit(1);
});
