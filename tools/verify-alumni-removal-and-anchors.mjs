import { chromium } from 'file:///C:/Users/anves/Downloads/DairyPro/node_modules/playwright-core/index.mjs';
import fs from 'fs';
import path from 'path';

const ARTIFACT_DIR = 'C:/Users/anves/.gemini/antigravity/brain/2fd40270-60ab-4bf6-a15d-6c30aba2c4e2';
const BASE_URL = 'http://localhost:3001';

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('1. Checking Alumni redirect to /team...');
  const response = await page.goto(`${BASE_URL}/alumni`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  console.log(`Current URL after /alumni: ${page.url()}`);
  if (!page.url().includes('/team')) {
    throw new Error(`Expected redirect to /team, got ${page.url()}`);
  }

  console.log('2. Verifying public navbar has no Alumni link...');
  await page.goto(`${BASE_URL}/team`, { waitUntil: 'networkidle' });
  const alumniNavLink = await page.$('nav >> text=Alumni');
  if (alumniNavLink) {
    throw new Error('Alumni nav link should NOT be present in navbar!');
  }
  console.log('Confirmed: No Alumni link in public navbar.');

  console.log('3. Verifying editorial roster cards and click-to-open 3D Holographic modal...');
  // Find member cards
  const memberCards = page.locator('section ul li div[role="button"]');
  const count = await memberCards.count();
  console.log(`Found ${count} editorial member cards in roster.`);
  if (count === 0) {
    throw new Error('No member cards found in roster!');
  }

  // Take screenshot of roster with editorial cards
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'anchors_editorial_grid.png') });

  // Click first card to open 3D Holographic modal
  console.log('Clicking member card to reveal 3D Holographic Card...');
  await memberCards.first().click();
  await page.waitForTimeout(800);

  // Check modal
  const modal = page.locator('div[role="button"]').first();
  await page.waitForSelector('text=EDC AITR Verified Profile', { timeout: 5000 });
  console.log('3D Holographic Card modal opened successfully!');

  // Screenshot modal with 3D Holographic card
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'holographic_modal_revealed.png') });

  // Click Email / Copy button to verify connect action
  const copyEmailBtn = page.locator('button[title="Copy official email"]');
  if (await copyEmailBtn.isVisible()) {
    console.log('Clicking Copy Email button in modal...');
    await copyEmailBtn.click();
    await page.waitForTimeout(500);
    const hasCopied = await page.locator('text=Copied contact address').count();
    console.log(`Toast feedback visible: ${hasCopied > 0}`);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'modal_connect_feedback.png') });
  }

  // Close modal via Escape
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);

  console.log('4. Logging in as Core Team to test workspace navigation persistence...');
  await page.goto(`${BASE_URL}/account`, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'core@ecell-aitr.ac.in');
  await page.fill('input[type="password"]', 'Password@123');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/account/dashboard', { timeout: 15000 });
  console.log('Logged into dashboard as Core Team.');

  // Go to /workspace
  await page.goto(`${BASE_URL}/workspace`, { waitUntil: 'networkidle' });
  console.log('Navigated to /workspace.');

  // Wait for authenticated navbar to reflect Core Team role
  await page.waitForSelector('nav a[href="/workspace/events"]', { timeout: 10000 });

  // Verify Core Team navbar items: Workspace, Calendar, Events Desk, EDC Anchors, Dashboard
  const coreNavTexts = await page.$$eval('nav a', els => els.map(e => e.textContent?.trim()).filter(Boolean));
  console.log('Workspace Nav Items:', coreNavTexts);

  // Click "EDC Anchors"
  console.log('Clicking "EDC Anchors" from Core Team workspace...');
  const anchorsTab = page.locator('nav a:has-text("EDC Anchors")');
  await anchorsTab.click();
  await page.waitForURL('**/team', { timeout: 8000 });
  await page.waitForTimeout(1000);

  console.log(`Current URL after clicking EDC Anchors: ${page.url()}`);
  const postClickNavTexts = await page.$$eval('nav a', els => els.map(e => e.textContent?.trim()).filter(Boolean));
  console.log('Navbar items on /team as Core Team:', postClickNavTexts);

  // Ensure it didn't switch to public website navbar ([Home, Events, EDC Anchors, About, Contact])
  if (postClickNavTexts.includes('Home') && postClickNavTexts.includes('About')) {
    throw new Error('FAIL: Interface changed back to public website navigation!');
  }
  if (!postClickNavTexts.includes('Workspace') || !postClickNavTexts.includes('Events Desk')) {
    throw new Error('FAIL: Core Team workspace items missing on /team!');
  }
  console.log('SUCCESS: Core Team navigation remained intact on /team!');

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'core_team_anchors_persistent_nav.png') });

  await browser.close();
  console.log('ALL VERIFICATIONS PASSED SUCCESSFULLY!');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
