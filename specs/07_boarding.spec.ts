// Jira SSAWP-69, SSAWP-71  (TC_BDS_31, _35): day-boarding workflow.
// TC_BDS_34 (SSAWP-70, monthly quota / waitlist) and TC_BDS_36 (SSAWP-72, boarding incidents) were removed: the
// features were taken out of the app as out of scope (PR #32 / commit 02fde76, and commit 1685a7c).
import * as fs from 'node:fs';
import { test, expect } from '../lib/fixtures';
import { login, toasts } from '../lib/ui';
import { today } from '../lib/data';
import { apiAs } from '../lib/api';

test('TC_BDS_31 [SSAWP-69] export the daily operation list', async ({ page }) => {
  await login(page, 'kitchen1');
  await page.goto('/service/headcount');
  await page.getByText(/Danh sách nhận suất/).first().click();
  // The page shows today's school day; the export is off when that day has no meals (a run after the demo data ends)
  const exportButton = page.getByRole('button', { name: /Xuất CSV/ }).first();
  await expect(exportButton).toBeVisible();
  test.skip(await exportButton.isDisabled(), 'the school day shown has no meals to export (the demo data ends on the demo day)');
  const [dl] = await Promise.all([
    page.waitForEvent('download', { timeout: 15_000 }),
    exportButton.click(),
  ]);
  const t = await toasts(page);
  expect(t).toContain('Đã xuất danh sách vận hành bán trú (.csv)');
  const path = test.info().outputPath(dl.suggestedFilename());
  await dl.saveAs(path);
  const csv = fs.readFileSync(path, 'utf8');
  expect(csv.split('\n').length).toBeGreaterThan(1);
  expect(csv).toMatch(/1A|1B|2A/);                            // class column
});

test('TC_BDS_35 [SSAWP-71] [SSAWP-589] teacher reviews the class lunch list (one standard meal, no allergy column)', async ({ page }) => {
  // OVR-14: every registered student gets the one menu of the day; the page lists registrations, not allergies.
  await login(page, 'teacher1');
  await page.goto('/teacher/boarding');
  // The demo seed registers meals from 3 days before to 7 days after the day it runs, so use today's school day
  const day = new Date(today() + 'T00:00:00Z');
  while ([0, 6].includes(day.getUTCDay())) day.setUTCDate(day.getUTCDate() + 1);
  const isoDay = day.toISOString().slice(0, 10);
  // A used database may have no registrations on that day (the seed covers the days around the day it ran).
  const teacher = await apiAs('teacher1');
  const board = (await (await teacher.get(`/api/lunch/live-board?date=${isoDay}`)).json()).data;
  let hasHs001 = false;
  for (const meal of board?.studentMeals ?? []) {
    if (meal.studentCode === 'HS001') hasHs001 = true;
  }
  test.skip(!hasHs001, `HS001 has no lunch registration on ${isoDay} (database seeded on another day)`);
  const date = page.locator('input[type="date"]').first();
  await date.fill(isoDay);
  await page.waitForTimeout(2000);
  await expect(page.locator('body')).toContainText('HS001');
  const headers = (await page.locator('th').allInnerTexts()).join(' | ');
  expect(headers).not.toMatch(/dị ứng|Chế độ|Suất ăn/i);
  await expect(page.locator('body')).not.toContainText('Dị ứng');
});

