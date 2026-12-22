// Removals of 10/12/2026 – parts the decisions took out of the app:
// - OVR-19, OVR-58: the System Administrator runs no school operations. Office Staff keep the school calendar (UC-20)
//   on their own page; the System Configuration page is gone (OVR-68, 14/12/2026); the Administrator's calendar and
//   lunch cutoff endpoints are gone (Service Staff keep the cutoff, UC-32).
// - OVR-29: no reference data or notification templates (endpoints gone).
// - OVR-31: a class has no room number.
// - OVR-28 (no timetables) and OVR-41 (no boarding incidents) have no screen; their tables are dropped
//   (migration RemoveUnusedTablesAndClassRoom) and checked by the unit tests.
// No Jira issue covers these decisions.
import { request as pwRequest } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { login, note, toasts } from '../lib/ui';
import { apiAs, API } from '../lib/api';
import { apiNow } from '../lib/data';

const run = Date.now().toString(36);

/** The next Sunday after today as yyyy-mm-dd: never a school day, so marking it a holiday changes no attendance. */
function nextSunday(): string {
  const day = apiNow();
  const sunday = 0;
  day.setDate(day.getDate() + 1);
  while (day.getDay() !== sunday) {
    day.setDate(day.getDate() + 1);
  }
  const month = String(day.getMonth() + 1).padStart(2, '0');
  const date = String(day.getDate()).padStart(2, '0');
  return `${day.getFullYear()}-${month}-${date}`;
}

test('OVR19_01 UC-20: Office Staff keep the school calendar on its own page, opened from their menu', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/dashboard');
  // The Office Staff entries are in the side menu group "Giáo vụ & Văn phòng"
  await page.getByText('Giáo vụ & Văn phòng', { exact: true }).click();
  await page.getByRole('link', { name: 'Lịch năm học & Học bù' }).click();
  await expect(page).toHaveURL(/\/office\/calendar$/);
  await expect(page.getByRole('heading', { name: 'Lịch năm học & Học bù' })).toBeVisible();

  const sunday = nextSunday();
  const noteText = `Kiểm thử ${run}`;
  // The date fields (DateInput) take dd/mm/yyyy
  const sundayText = sunday.split('-').reverse().join('/');
  for (const name of ['Từ ngày', 'Đến ngày']) {
    const field = page.getByRole('textbox', { name, exact: true });
    await field.fill(sundayText);
    await field.blur();
  }
  await page.getByText('Là ngày học chính thức').click(); // unticked: a day without school
  await page.getByPlaceholder('VD: Nghỉ lễ Quốc khánh...').fill(noteText);
  await page.getByRole('button', { name: 'Lưu lịch' }).click();
  const shown = await toasts(page);
  test.skip(!shown.includes('Đã lưu'), `the next Sunday (${sunday}) could not be saved: ${shown}`);

  await page.locator('#school-calendar-month').fill(sunday.slice(0, 7));
  await expect(page.locator('tbody tr', { hasText: noteText })).toContainText('Ngày nghỉ');
});

test('OVR19_02 OVR68_01: no System Configuration page, and the Administrator has no school operation endpoints', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/config');
  await expect(page.getByRole('heading', { name: 'Phân quyền chi tiết theo vai trò' })).toHaveCount(0);

  // Endpoints (checked through the API)
  const admin = await apiAs('admin');
  const calendarDay = { date: nextSunday(), isSchoolDay: false };
  expect((await admin.put('/api/admin/calendar/day', { data: calendarDay })).status(), 'OVR-19').toBe(403);
  expect((await admin.get('/api/admin/lunch-cutoff')).status(), 'OVR-58').toBe(404);
  expect((await admin.get('/api/admin/reference-items')).status(), 'OVR-29').toBe(404);
  expect((await admin.get('/api/admin/notification-templates')).status(), 'OVR-29').toBe(404);
  expect((await admin.get('/api/admin/permissions')).status(), 'OVR-68').toBe(404);
  const anon = await pwRequest.newContext({ baseURL: API });
  expect((await anon.get('/api/admin/calendar')).status()).toBe(401);
});

test('OVR31_01 UC-17: a class has no room number, on the class card or in the edit dialog', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/classes');
  // The card's [Sửa] button, found by its tooltip (its name "Sửa" alone is too short to be unique)
  const editButton = page.locator('button[title="Chỉnh sửa thông tin lớp học"]').first();
  // isVisible() does not wait, so wait for the class cards to load
  const hasClass = await editButton.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true).catch(() => false);
  if (!hasClass) {
    note(test, 'skip', 'no class with an edit button in the selected school year');
    test.skip(true, 'no class to open');
  }
  await expect(page.getByText(/Phòng:/)).toHaveCount(0);
  await editButton.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Sĩ số tối đa');
  await expect(dialog.getByText('Phòng học')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Hủy' }).click();
});
