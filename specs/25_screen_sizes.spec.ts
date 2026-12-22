// Jira SSAWP-589 (UI guideline follow-up) – screen sizes (code/docs/ui-guidelines.md, "Small screens"; WCAG 1.4.10
// Reflow). Every screen opens at the smallest size of its tier (lib/screens.ts) without a sideways page scroll, and no
// element sticks out of the screen unless it sits in a scroll box of its own (a wide table):
//  - phone screens at 360 x 640 as a touch phone, and again at 320 px wide (fit only);
//  - tablet screens at 768 x 1024 as a touch tablet;
//  - desktop screens at 1024 x 768.
import { expect, test } from '../lib/fixtures';
import { expectNoSidewaysScroll, login } from '../lib/ui';
import {
  REFLOW_WIDTH, ROLE_SCREENS, SIGN_IN_SCREENS, TIER_VIEWPORT, classImportPath, studentRecordPath, waitUntilLoaded,
  type Screen, type ScreenTier,
} from '../lib/screens';

// Each test only opens and reads one screen, so they may run side by side (the number of workers decides)
test.describe.configure({ mode: 'parallel' });

const ALL_SCREENS: Screen[] = [...SIGN_IN_SCREENS, ...ROLE_SCREENS];
const TIERS: ScreenTier[] = ['phone', 'tablet', 'desktop'];

/** Signs in when the screen needs an account, opens it and waits for its data. */
async function openScreen(page: import('@playwright/test').Page, screen: Screen) {
  if (screen.account) {
    await login(page, screen.account);
  }
  await page.goto(screen.path);
  await waitUntilLoaded(page, screen);
}

for (const tier of TIERS) {
  const viewport = TIER_VIEWPORT[tier];
  test.describe(`${tier} screens at ${viewport.width} x ${viewport.height}`, () => {
    test.use({ viewport, isMobile: tier === 'phone', hasTouch: tier !== 'desktop' });

    for (const screen of ALL_SCREENS) {
      if (screen.tier !== tier) continue;

      test(`UI_SIZE ${screen.title} fits a ${viewport.width} px ${tier} screen [SSAWP-589]`, async ({ page }) => {
        await openScreen(page, screen);
        await expectNoSidewaysScroll(page);
      });

      if (tier === 'phone') {
        test(`UI_SIZE ${screen.title} still fits at ${REFLOW_WIDTH} px (WCAG 1.4.10 Reflow) [SSAWP-589]`, async ({ page }) => {
          await page.setViewportSize({ width: REFLOW_WIDTH, height: viewport.height });
          await openScreen(page, screen);
          await expectNoSidewaysScroll(page);
        });
      }
    }
  });
}

test.describe(`desktop form pages at ${TIER_VIEWPORT.desktop.width} x ${TIER_VIEWPORT.desktop.height}`, () => {
  test.use({ viewport: TIER_VIEWPORT.desktop });

  test('UI_SIZE Office student detail page fits a 1024 px desktop screen [SSAWP-589] [OVR-18]', async ({ page }) => {
    const path = await studentRecordPath();
    test.skip(path === null, 'No student in the database');
    await login(page, 'office1');
    await page.goto(path ?? '');
    await page.locator('h1').first().waitFor();
    await page.waitForLoadState('networkidle');
    await expectNoSidewaysScroll(page);
  });

  test('UI_SIZE Office class import page fits a 1024 px desktop screen [SSAWP-589] [OVR-18]', async ({ page }) => {
    const path = await classImportPath();
    test.skip(path === null, 'No school year in the database');
    await login(page, 'office1');
    await page.goto(path ?? '');
    await page.locator('h1').first().waitFor();
    await page.waitForLoadState('networkidle');
    await expectNoSidewaysScroll(page);
  });
});

// The Parent's child pill in the header (ChildSelectorPill) used to keep its full width on a phone, so at 320 px it
// slid under the notification bell and the child's name was hidden behind it. The pill now shrinks and the name ends
// with an ellipsis; nothing on the left of the header may reach into the bell and account buttons on the right.
test.describe('phone header with the child pill', () => {
  for (const width of [TIER_VIEWPORT.phone.width, REFLOW_WIDTH]) {
    test.describe(`at ${width} px`, () => {
      test.use({ viewport: { width, height: TIER_VIEWPORT.phone.height }, isMobile: true, hasTouch: true });

      test(`UI_SIZE Parent header: the child pill stays clear of the bell at ${width} px [SSAWP-589]`, async ({ page }) => {
        await login(page, 'parent1');
        await page.goto('/dashboard');
        const pill = page.locator('.layout-header .child-selector:visible');
        await pill.waitFor();
        const headerRight = page.locator('.layout-header .header-right');

        const pillBox = await pill.boundingBox();
        const rightBox = await headerRight.boundingBox();
        expect(pillBox, 'the child pill is shown').not.toBeNull();
        expect(rightBox, 'the bell and account buttons are shown').not.toBeNull();
        if (pillBox === null || rightBox === null) return;

        // Kept as evidence next to the test results: the header as the Parent sees it
        await page.locator('.layout-header').screenshot({ path: test.info().outputPath(`parent-header-${width}px.png`) });

        const pillRightEdge = pillBox.x + pillBox.width;
        expect(pillRightEdge, 'the child pill ends before the bell starts').toBeLessThanOrEqual(rightBox.x);
        // The page width itself is checked by the dashboard tests above, after the page has finished loading
      });
    });
  }
});
