import { chromium } from 'file:///C:/Users/anves/Downloads/DairyPro/node_modules/playwright-core/index.mjs';

async function verify() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  const page = await context.newPage();

  console.log('Navigating to http://localhost:3001/about ...');
  await page.goto('http://localhost:3001/about', { waitUntil: 'networkidle', timeout: 30000 });
  
  const section = page.locator('text=Operational Anatomy');
  await section.waitFor({ state: 'visible', timeout: 15000 });
  await section.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);

  await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/about_domains_verified.png' });
  console.log('Saved about_domains_verified.png');

  await browser.close();
  console.log('Done!');
}

verify().catch((err) => {
  console.error(err);
  process.exit(1);
});
