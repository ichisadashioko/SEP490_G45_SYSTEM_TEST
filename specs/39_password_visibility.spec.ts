// No Jira issue - show / hide toggle on every password field of the web client (UC-01 sign in and the password pages).
//   PWV_01  sign-in page: the password starts hidden; the eye button inside the field shows it and hides it again,
//           keeps the typed value, the caret and the focus, and never submits the form; Vietnamese aria-label and
//           aria-pressed follow the state; the text never runs under the button; the page still fits at 320 px
//   PWV_02  temporary password page (/change-password): each of the three fields has its own toggle; axe WCAG 2.2 AA
//   PWV_03  profile, "change password" popup: the toggle works in the popup too
// Reads only: nothing is submitted, so the spec passes on a used database.
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { expectNoSidewaysScroll, expectReadable, login } from '../lib/ui';

const SHOW_LABEL = 'Hiện mật khẩu';
const HIDE_LABEL = 'Ẩn mật khẩu';
const TYPED_PASSWORD = 'Abc@12345';
// Where the caret is put before the toggle: after "Abc"
const CARET_POSITION = 3;

/** The eye button that belongs to the password field with this id. */
function toggleOf(page: Page, inputId: string): Locator {
  return page.locator(`button[aria-controls="${inputId}"]`);
}

/** Checks one password field: hidden at first, shown by the toggle, hidden again, value kept throughout. */
async function checkToggle(page: Page, inputId: string) {
  const input = page.locator(`#${inputId}`);
  const toggle = toggleOf(page, inputId);

  await expect(input).toHaveAttribute('type', 'password');
  await expect(toggle).toHaveAttribute('type', 'button');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(toggle).toHaveAccessibleName(SHOW_LABEL);

  await input.fill(TYPED_PASSWORD);
  await toggle.click();
  await expect(input).toHaveAttribute('type', 'text');
  await expect(input).toHaveValue(TYPED_PASSWORD);
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle).toHaveAccessibleName(HIDE_LABEL);

  await toggle.click();
  await expect(input).toHaveAttribute('type', 'password');
  await expect(input).toHaveValue(TYPED_PASSWORD);
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(toggle).toHaveAccessibleName(SHOW_LABEL);
}

test('PWV_01 sign-in page: the eye button shows and hides the password, keeps value, caret and focus', async ({ page }) => {
  await page.goto('/login');
  const input = page.locator('#password');
  const toggle = toggleOf(page, 'password');

  await checkToggle(page, 'password');
  // The autocomplete hint is unchanged
  await expect(input).toHaveAttribute('autocomplete', 'current-password');

  // A mouse click keeps the focus and the caret in the field
  await input.focus();
  await input.evaluate((element, position) => (element as HTMLInputElement).setSelectionRange(position, position), CARET_POSITION);
  await toggle.click();
  await expect(input).toHaveAttribute('type', 'text');
  await expect(input).toBeFocused();
  const caret = await input.evaluate((element) => (element as HTMLInputElement).selectionStart);
  expect(caret).toBe(CARET_POSITION);

  // The toggle is keyboard reachable: Tab from the field reaches it, Enter switches back and does not submit
  await page.keyboard.press('Tab');
  await expect(toggle).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(input).toHaveAttribute('type', 'password');
  await page.keyboard.press(' ');
  await expect(input).toHaveAttribute('type', 'text');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.locator('[role="status"]')).toHaveCount(0);
  await expect(input).toHaveValue(TYPED_PASSWORD);

  // The typed text stops before the button: the right padding covers the button and its gap
  const inputBox = await input.boundingBox();
  const toggleBox = await toggle.boundingBox();
  const paddingRight = await input.evaluate((element) => parseFloat(getComputedStyle(element).paddingRight));
  expect(inputBox).not.toBeNull();
  expect(toggleBox).not.toBeNull();
  if (inputBox !== null && toggleBox !== null) {
    const textEnd = inputBox.x + inputBox.width - paddingRight;
    expect(textEnd).toBeLessThanOrEqual(toggleBox.x);
    expect(toggleBox.x + toggleBox.width).toBeLessThanOrEqual(inputBox.x + inputBox.width);
    expect(toggleBox.width).toBeGreaterThanOrEqual(24);
    expect(toggleBox.height).toBeGreaterThanOrEqual(24);
  }

  // Phone tier: 360 x 640 and 320 px wide, no sideways scroll
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 640 });
    await expect(toggle).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
});

test('PWV_02 temporary password page: every password field has its own toggle', async ({ page }) => {
  await login(page, 'teacher1');
  await page.goto('/change-password');
  for (const inputId of ['temp-current', 'temp-new', 'temp-confirm']) {
    await checkToggle(page, inputId);
  }
  await expect(page.locator('#temp-new')).toHaveAttribute('autocomplete', 'new-password');
  // Showing one field leaves the others hidden
  await toggleOf(page, 'temp-new').click();
  await expect(page.locator('#temp-new')).toHaveAttribute('type', 'text');
  await expect(page.locator('#temp-current')).toHaveAttribute('type', 'password');
  await expect(page.locator('#temp-confirm')).toHaveAttribute('type', 'password');
  await expect(page).toHaveURL(/\/change-password/);
  // axe WCAG 2.2 AA and the 12 px minimum with a field shown and two hidden
  await expectReadable(page);
});

test('PWV_03 profile: the change password popup has the toggle on its three fields', async ({ page }) => {
  await login(page, 'parent1');
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Đổi mật khẩu tài khoản' }).click();
  for (const inputId of ['cur-pass', 'new-pass', 'cfm-pass']) {
    await checkToggle(page, inputId);
  }
  // Nothing was submitted: the popup is still open
  await expect(page.locator('#cur-pass')).toBeVisible();
});
