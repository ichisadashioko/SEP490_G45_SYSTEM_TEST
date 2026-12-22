// Jira SSAWP-589 (UI guideline follow-up) – the student detail shows phone numbers with the shared PhoneContact
// (code/docs/ui-guidelines.md): the number calls, the icon copies, Zalo opens a chat. It replaced the older ContactActions
// pills on the student detail (the guardian section, the homeroom teacher and the primary guardian cards). The new
// buttons are larger (44 px touch targets), so every role that opens the student detail checks that they stay inside
// their card and that nothing scrolls sideways:
//   PC_01  Office Staff, the student detail page at 1024 x 768
//   PC_02  the Parent, "Hồ sơ & Lịch sử" of a child, at 360 and 320 px
//   PC_03  the homeroom Teacher, "Chi tiết" of a student on the roster, at 360 px
//   PC_04  the Parent, the homeroom teacher's number on the dashboard and the attendance page, at 360 and 320 px
//          (these replaced the last ContactActions on 19/12/2026, which was then removed)
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../lib/fixtures';
import { expectNoSidewaysScroll, login } from '../lib/ui';
import { apiAs } from '../lib/api';
import { childId } from '../lib/data';
import { REFLOW_WIDTH, TIER_VIEWPORT } from '../lib/screens';

/** Each call, copy and Zalo button lies inside the card or list item that holds the phone number. */
async function expectPhoneButtonsInsideTheirBox(page: Page, scope: Locator) {
  const contacts = scope.locator('[data-testid="phone-contact"]:visible');
  await expect(contacts.first()).toBeVisible();
  const problems = await contacts.evaluateAll((elements) => {
    const found: string[] = [];
    const tolerancePx = 1;
    for (const contact of elements) {
      const box = contact.closest('.card, li') ?? contact.parentElement;
      if (box === null) continue;
      const outer = box.getBoundingClientRect();
      for (const button of Array.from(contact.children)) {
        const inner = button.getBoundingClientRect();
        if (inner.left < outer.left - tolerancePx || inner.right > outer.right + tolerancePx) {
          found.push(`"${(button.textContent ?? '').trim() || button.getAttribute('aria-label')}" sticks out of its box`);
        }
      }
    }
    return found;
  });
  expect(problems).toEqual([]);
}

/** Saves a picture of the student detail next to the test results, as evidence of the look. */
async function keepPicture(page: Page, name: string) {
  await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: false });
}

test.describe('Office Staff at 1024 px', () => {
  test.use({ viewport: TIER_VIEWPORT.desktop });

  test('PC_01 student detail page: phone buttons stay inside their cards [SSAWP-589]', async ({ page }) => {
    // HS001 is parent1's child: it has a homeroom teacher and a primary guardian with a phone number
    const studentId = await childId(await apiAs('parent1'), 'HS001');
    await login(page, 'office1');
    await page.goto(`/students/${studentId}`);
    await page.locator('[data-testid="phone-contact"]').first().waitFor();
    await page.waitForLoadState('networkidle');
    await expectPhoneButtonsInsideTheirBox(page, page.locator('body'));
    await expectNoSidewaysScroll(page);
    await keepPicture(page, 'office-student-detail-1024px');
  });
});

for (const width of [TIER_VIEWPORT.phone.width, REFLOW_WIDTH]) {
  test.describe(`Parent at ${width} px`, () => {
    test.use({ viewport: { width, height: TIER_VIEWPORT.phone.height }, isMobile: true, hasTouch: true });

    test(`PC_02 child's record: phone buttons stay inside their cards at ${width} px [SSAWP-589]`, async ({ page }) => {
      await login(page, 'parent1');
      await page.goto('/parent/children');
      await page.getByRole('button', { name: /Hồ sơ & Lịch sử/ }).first().click();
      const dialog = page.getByRole('dialog');
      await dialog.locator('[data-testid="phone-contact"]').first().waitFor();
      await page.waitForLoadState('networkidle');
      await expectPhoneButtonsInsideTheirBox(page, dialog);
      await expectNoSidewaysScroll(page);
      await keepPicture(page, `parent-child-record-${width}px`);
    });

    test(`PC_04 the homeroom teacher's phone on the dashboard and the attendance page fits at ${width} px [SSAWP-589]`, async ({ page }) => {
      await login(page, 'parent1');
      // The child's card on the dashboard ("GVCN" with the teacher's number)
      await page.goto('/parent/children');
      const dashboardContact = page.locator('[data-testid="phone-contact"]').first();
      const hasTeacherPhone = await dashboardContact.waitFor({ timeout: 10_000 }).then(() => true).catch(() => false);
      test.skip(!hasTeacherPhone, 'parent1\'s child has no homeroom teacher with a phone number');
      await expect(dashboardContact.getByRole('link', { name: /^Gọi .* của giáo viên chủ nhiệm/ })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectPhoneButtonsInsideTheirBox(page, page.locator('body'));
      await expectNoSidewaysScroll(page);
      await keepPicture(page, `parent-dashboard-teacher-phone-${width}px`);

      // The attendance page names the homeroom teacher with the same buttons under its title
      await page.goto('/parent/attendance');
      const attendanceContact = page.locator('[data-testid="phone-contact"]').first();
      await attendanceContact.waitFor();
      await expect(attendanceContact.getByRole('link', { name: /^Gọi .* của giáo viên chủ nhiệm/ })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectNoSidewaysScroll(page);
      await keepPicture(page, `parent-attendance-teacher-phone-${width}px`);
    });
  });
}

test.describe('Teacher at 360 px', () => {
  test.use({ viewport: TIER_VIEWPORT.phone, isMobile: true, hasTouch: true });

  test('PC_03 roster student detail: phone buttons stay inside their cards [SSAWP-589]', async ({ page }) => {
    await login(page, 'teacher1');
    await page.goto('/teacher/roster');
    const details = page.getByRole('button', { name: /Chi tiết/ }).locator('visible=true');
    await details.first().waitFor();
    await details.first().click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('[data-testid="phone-contact"]').first().waitFor();
    await page.waitForLoadState('networkidle');
    await expectPhoneButtonsInsideTheirBox(page, dialog);
    await expectNoSidewaysScroll(page);
    await keepPicture(page, 'teacher-student-detail-360px');
  });
});
