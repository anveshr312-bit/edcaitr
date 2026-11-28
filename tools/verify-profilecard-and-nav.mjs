import { chromium } from 'file:///C:/Users/anves/Downloads/DairyPro/node_modules/playwright-core/index.mjs';
import path from 'path';

const ARTIFACT_DIR = 'C:\\Users\\anves\\.gemini\\antigravity\\brain\\2fd40270-60ab-4bf6-a15d-6c30aba2c4e2';

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 }
  });
  const page = await context.newPage();

  console.log('1. Navigating to /team (EDC Anchors)...');
  await page.goto('http://localhost:3001/team', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Take screenshot of EDC Anchors with the new ProfileCards
  const teamScreenshot = path.join(ARTIFACT_DIR, 'profilecard_anchors_verified.png');
  await page.screenshot({ path: teamScreenshot, fullPage: false });
  console.log(`Saved /team screenshot to ${teamScreenshot}`);

  // Verify ProfileCards are present on /team
  const profileCards = page.locator('.profile-card, [style*="--pc-frame"]');
  const count = await profileCards.count();
  console.log(`Found ${count} ProfileCards on /team page`);
  if (count === 0) {
    throw new Error('No ProfileCards found on /team!');
  }

  // Check first ProfileCard properties
  const firstCard = profileCards.first();
  const styleAttr = await firstCard.getAttribute('style');
  console.log('ProfileCard style attributes:', styleAttr ? styleAttr.slice(0, 150) + '...' : 'none');

  // Hover over the card to verify tilt reaction
  const box = await firstCard.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 4, box.y + box.height / 4);
    await page.waitForTimeout(400);
    const hoveredStyle = await firstCard.getAttribute('style');
    console.log('Hovered card style reach/tilt:', hoveredStyle ? hoveredStyle.includes('--pc-reach') : false);
  }

  // 2. Test Navbar click from EDC Anchors to Alumni
  console.log('2. Testing immediate navbar click from EDC Anchors to Alumni...');
  const alumniLink = page.locator('nav a[href="/alumni/directory"]').first();
  if (await alumniLink.count() === 0) {
    throw new Error('Alumni link not found in navbar!');
  }

  const navStartTime = Date.now();
  await alumniLink.click();

  // Wait for navigation to complete
  await page.waitForURL('**/alumni/directory', { timeout: 8000 });
  const navDuration = Date.now() - navStartTime;
  console.log(`Navbar click to /alumni/directory completed in ${navDuration}ms!`);

  await page.waitForTimeout(1500);

  // Take screenshot of Alumni Directory with 3D ProfileCards
  const alumniScreenshot = path.join(ARTIFACT_DIR, 'profilecard_alumni_verified.png');
  await page.screenshot({ path: alumniScreenshot, fullPage: false });
  console.log(`Saved /alumni/directory screenshot to ${alumniScreenshot}`);

  // 3. Test Navbar click from Alumni back to EDC Anchors
  console.log('3. Testing immediate navbar click from Alumni back to EDC Anchors...');
  const anchorsLink = page.locator('nav a[href="/team"]').first();
  if (await anchorsLink.count() === 0) {
    throw new Error('EDC Anchors link not found in navbar on /alumni/directory!');
  }

  const returnStartTime = Date.now();
  await anchorsLink.click();
  await page.waitForURL('**/team', { timeout: 8000 });
  const returnDuration = Date.now() - returnStartTime;
  console.log(`Navbar click back to /team completed in ${returnDuration}ms!`);

  console.log('ALL VERIFICATIONS PASSED SUCCESSFULLY!');
  await browser.close();
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
