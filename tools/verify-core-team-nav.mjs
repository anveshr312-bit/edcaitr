import { chromium } from 'file:///C:/Users/anves/Downloads/DairyPro/node_modules/playwright-core/index.mjs';
import path from 'path';

const ARTIFACT_DIR = 'C:\\Users\\anves\\.gemini\\antigravity\\brain\\2fd40270-60ab-4bf6-a15d-6c30aba2c4e2';

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();

  console.log('1. Signing in as Core Team (core@ecell-aitr.ac.in)...');
  await page.goto('http://localhost:3001/account', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  // Fill in login credentials
  await page.fill('input[type="email"]', 'core@ecell-aitr.ac.in');
  await page.fill('input[type="password"]', 'Password@123');
  
  // Submit login and wait for dashboard redirect
  await page.click('button[type="submit"]');
  await page.waitForURL('**/account/dashboard', { timeout: 10000 });
  console.log('Signed in successfully, on dashboard.');

  console.log('2. Navigating to /team (EDC Anchors) as Core Team member...');
  await page.goto('http://localhost:3001/team', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Take screenshot on /team as core team
  const coreTeamOnAnchors = path.join(ARTIFACT_DIR, 'core_team_on_anchors.png');
  await page.screenshot({ path: coreTeamOnAnchors, fullPage: false });
  console.log(`Saved screenshot to ${coreTeamOnAnchors}`);

  // 3. Find Alumni link in navbar and click
  console.log('3. Clicking Alumni in navbar from EDC Anchors...');
  const alumniLink = page.locator('nav a[href="/alumni/directory"]').first();
  if (await alumniLink.count() === 0) {
    throw new Error('Alumni link not found in navbar!');
  }

  const startNav = Date.now();
  await alumniLink.click();
  await page.waitForURL('**/alumni/directory', { timeout: 8000 });
  const elapsed = Date.now() - startNav;
  console.log(`Transition from EDC Anchors to Alumni completed in ${elapsed}ms!`);

  // Wait for loading to finish and ProfileCards to appear
  await page.waitForSelector('.profile-card', { timeout: 10000 });
  await page.waitForTimeout(500);

  // Take screenshot on /alumni/directory as core team
  const coreTeamOnAlumni = path.join(ARTIFACT_DIR, 'core_team_on_alumni.png');
  await page.screenshot({ path: coreTeamOnAlumni, fullPage: false });
  console.log(`Saved screenshot to ${coreTeamOnAlumni}`);

  // Verify ProfileCards are present on /alumni/directory
  const alumniCards = page.locator('.profile-card');
  const cardCount = await alumniCards.count();
  console.log(`Found ${cardCount} ProfileCards on /alumni/directory!`);

  // 4. Click back to EDC Anchors from Alumni
  console.log('4. Clicking back to EDC Anchors from Alumni...');
  const anchorsLink = page.locator('nav a[href="/team"]').first();
  const startReturn = Date.now();
  await anchorsLink.click();
  await page.waitForURL('**/team', { timeout: 8000 });
  const returnElapsed = Date.now() - startReturn;
  console.log(`Transition back to EDC Anchors completed in ${returnElapsed}ms!`);

  console.log('CORE TEAM NAVBAR & PROFILECARD VERIFICATION 100% SUCCESSFUL!');
  await browser.close();
}

main().catch((err) => {
  console.error('Core team verification failed:', err);
  process.exit(1);
});
