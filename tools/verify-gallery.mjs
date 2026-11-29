import { chromium } from 'file:///C:/Users/anves/Downloads/DairyPro/node_modules/playwright-core/index.mjs';

async function testEventsPage() {
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  console.log('Navigating to http://localhost:3001/events...');
  await page.goto('http://localhost:3001/events', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);

  // Scroll to gallery
  const galleryHeader = page.locator('text=Summit Highlights & Media Gallery');
  await galleryHeader.scrollIntoViewIfNeeded();

  console.log('Verifying filter tabs...');
  const allTab = page.locator('button:has-text("All Media")');
  const kriyetaTab = page.locator('button:has-text("Kriyeta")');
  const recapTab = page.locator('button:has-text("🎬 Recaps")');

  await allTab.waitFor({ state: 'visible' });
  await kriyetaTab.waitFor({ state: 'visible' });
  await recapTab.waitFor({ state: 'visible' });

  // Screenshot initial all gallery
  await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/gallery_all_tab.png' });
  console.log('Saved gallery_all_tab.png');

  // Click Kriyeta tab
  await kriyetaTab.click();
  await page.waitForTimeout(500);
  console.log('Switched to Kriyeta tab');
  await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/gallery_kriyeta_tab.png' });

  // Click on the card container
  const card = page.locator('div:has-text("Kriyeta 3.0: 36-Hour Autonomous Build Sprint")').last();
  await card.scrollIntoViewIfNeeded();
  await card.click({ force: true });
  console.log('Clicked card to open modal');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/gallery_after_click.png' });

  const modal = page.locator('text=Full Resolution');
  const isVis = await modal.isVisible();
  console.log('Is modal visible?:', isVis);

  await page.screenshot({ path: 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2/gallery_lightbox_modal.png' });
  console.log('Saved gallery_lightbox_modal.png');

  // Close modal
  const closeBtn = page.locator('button[aria-label="Close modal"]');
  await closeBtn.click();
  await modal.waitFor({ state: 'hidden' });
  console.log('Modal closed cleanly!');

  await browser.close();
  console.log('ALL GALLERY VERIFICATION TESTS PASSED!');
}

testEventsPage().catch((e) => {
  console.error('Test error:', e);
  process.exit(1);
});
