// Jira SSAWP-589 – UI readability rule (code/docs/ui-guidelines.md, code/AGENTS.md): every screen meets WCAG 2.2 AA
// (axe) and shows no text below 12 px. Covers every route of every role, the sign-in pages and the form pages that
// replaced the large popups (create student, student and class import, staff import, student detail; OVR-18).
// The screen list is lib/screens.ts (shared with spec 25).
import { test } from '../lib/fixtures';
import { expectReadable, login } from '../lib/ui';
import { ROLE_SCREENS, SIGN_IN_SCREENS, classImportPath, studentRecordPath, waitUntilLoaded } from '../lib/screens';

// Each test only opens and reads one screen, so they may run side by side (the number of workers decides)
test.describe.configure({ mode: 'parallel' });

for (const screen of SIGN_IN_SCREENS) {
  test(`UI_READ ${screen.title} meets WCAG 2.2 AA and the 12 px minimum [SSAWP-589]`, async ({ page }) => {
    await page.goto(screen.path);
    await waitUntilLoaded(page, screen);
    await expectReadable(page);
  });
}

for (const screen of ROLE_SCREENS) {
  test(`UI_READ ${screen.title} meets WCAG 2.2 AA and the 12 px minimum [SSAWP-589]`, async ({ page }) => {
    await login(page, screen.account ?? '');
    await page.goto(screen.path);
    await waitUntilLoaded(page, screen);
    await expectReadable(page);
  });
}

test('UI_READ Office student detail page meets WCAG 2.2 AA and the 12 px minimum [SSAWP-589] [OVR-18]', async ({ page }) => {
  // Set-up: any student of the database; the page is opened from the students list by its id
  const path = await studentRecordPath();
  test.skip(path === null, 'No student in the database');
  await login(page, 'office1');
  await page.goto(path ?? '');
  await page.locator('h1').first().waitFor();
  await page.waitForLoadState('networkidle');
  await expectReadable(page);
});

test('UI_READ Office class import page meets WCAG 2.2 AA and the 12 px minimum [SSAWP-589] [OVR-18]', async ({ page }) => {
  // Set-up: the class import opens for one school year; take the first one the API lists
  const path = await classImportPath();
  test.skip(path === null, 'No school year in the database');
  await login(page, 'office1');
  await page.goto(path ?? '');
  await page.locator('h1').first().waitFor();
  await page.waitForLoadState('networkidle');
  await expectReadable(page);
});
