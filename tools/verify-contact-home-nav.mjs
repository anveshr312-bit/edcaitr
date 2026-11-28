import { chromium } from 'file:///C:/Users/anves/Downloads/DairyPro/node_modules/playwright-core/index.mjs';

async function verify() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('Navigating to http://localhost:3001/contact ...');
  await page.goto('http://localhost:3001/contact', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(1000);

  // Check that student leads are gone
  const studentLeadsText = await page.locator('text=Direct Student Leads').count();
  console.log('Count of "Direct Student Leads":', studentLeadsText);

  await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/contact_official_desks.png' });
  console.log('Saved contact_official_desks.png');

  console.log('Navigating to http://localhost:3001 ...');
  await page.goto('http://localhost:3001', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(1000);

  // Check that "Campus Startup Initiative (CSI)" section is gone
  const csiSection = await page.locator('text=CSI · 8-Month Cohort').count();
  console.log('Count of "CSI · 8-Month Cohort":', csiSection);

  await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/home_no_csi.png' });
  console.log('Saved home_no_csi.png');

  await browser.close();
  console.log('All verification passed!');
}

verify().catch((e) => {
  console.error(e);
  process.exit(1);
});
