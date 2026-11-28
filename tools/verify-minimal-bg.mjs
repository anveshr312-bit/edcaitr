import { chromium } from 'file:///C:/Users/anves/Downloads/DairyPro/node_modules/playwright-core/index.mjs';

async function verify() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('Navigating to http://localhost:3001...');
  await page.goto('http://localhost:3001', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/minimal_bg_light.png' });
  console.log('Saved minimal_bg_light.png');

  await page.goto('http://localhost:3001/events', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/minimal_bg_events.png' });
  console.log('Saved minimal_bg_events.png');

  const toggleBtn = page.locator('button[aria-label*="theme" i], button[aria-label*="mode" i]').first();
  if (await toggleBtn.count() > 0) {
    await toggleBtn.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/minimal_bg_dark.png' });
    console.log('Saved minimal_bg_dark.png');
  }

  await browser.close();
  console.log('Done!');
}

verify().catch((err) => {
  console.error(err);
  process.exit(1);
});
