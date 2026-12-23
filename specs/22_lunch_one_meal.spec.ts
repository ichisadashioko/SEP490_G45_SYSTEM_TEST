// Jira SSAWP-589 – OVR-14 (code/docs/srs-overrides.md): one standard lunch for every registered student.
// Requirements: UC-29, UC-33,
// BR-75, MSG25 "Đăng ký ăn trưa thành công."; MSG180 and MSG185 are retired.
//
// - No meal types, diets, allergy tags or conflict checks on any lunch screen.
// - The Parent registers days only.
// - Service Staff see one count per class and the grand total.
// - Allergies and other needs are the special-support note of the student record (Office Staff keep it); the homeroom
//   Teacher reads it on the class roster. No lunch screen shows it.
// - The meal-type and meal-profile endpoints are gone.
//
// Data is picked at run time, so the spec also passes on a used database.
import type { APIRequestContext } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { login, note, toasts } from '../lib/ui';
import { apiAs } from '../lib/api';
import { today } from '../lib/data';

const MSG25 = 'Đăng ký ăn trưa thành công.';
// Labels of the removed meal types and allergy features; none may appear on a lunch screen. (The Parent's lunch page
// may still say "báo giáo viên chủ nhiệm … nếu con bị dị ứng": that advice is part of OVR-14.)
const REMOVED_LUNCH_TEXT = /Suất ăn chay|Chế độ đặc biệt|Chế độ ăn|Cảnh báo dị ứng|Nhãn dị ứng|Hồ sơ dị ứng|Trùng dị ứng|đổi món/i;
const SET_UP_NOTE = 'Dị ứng tôm (ghi chú kiểm thử OVR14_03)';

/** The next weekday on or after today (yyyy-MM-dd). */
function schoolDayFromToday(): string {
  const day = new Date(today() + 'T00:00:00Z');
  while (day.getUTCDay() === 0 || day.getUTCDay() === 6) {
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return day.toISOString().slice(0, 10);
}

test('OVR14_01 [SSAWP-589] the Parent registers lunch days with no meal-type choice', async ({ page }) => {
  await login(page, 'parent1');
  await page.goto('/parent/lunch');
  await expect(page.locator('body')).toContainText('Nhà trường phục vụ một suất ăn chung');
  await expect(page.locator('body')).not.toContainText(/Suất ăn chay|Chế độ đặc biệt/);

  // An open day that is not registered yet carries "+ Đăng ký".
  const openDay = page.getByText('+ Đăng ký', { exact: true }).first();
  // The calendar loads after the page, so give it time before saying that there is no such day
  let hasOpenDay = true;
  try {
    await openDay.waitFor({ state: 'visible', timeout: 5_000 });
  } catch {
    hasOpenDay = false;
  }
  test.skip(!hasOpenDay, 'no open, unregistered day in the shown month');
  await openDay.click();
  await page.getByRole('button', { name: /Đăng ký ngay \(1 ngày\)/ }).click();

  const modal = page.getByRole('dialog');
  await expect(modal).toContainText('Xác nhận Đăng ký Bán trú');
  await expect(modal.locator('select')).toHaveCount(0);
  await expect(modal).not.toContainText(REMOVED_LUNCH_TEXT);
  await modal.getByRole('button', { name: /Xác nhận đăng ký \(1 ngày\)/ }).click();
  expect(await toasts(page)).toContain(MSG25);
});

test('OVR14_02 [SSAWP-589] Service Staff see one count per class and the grand total', async ({ page }) => {
  const day = schoolDayFromToday();
  const kitchen: APIRequestContext = await apiAs('kitchen1');
  const board = (await (await kitchen.get(`/api/lunch/live-board?date=${day}`)).json()).data;
  // One total per class that adds up to the grand total; no per-type counts in the data.
  let sumOfClasses = 0;
  for (const row of board.classBreakdowns) {
    sumOfClasses += row.actualCount;
  }
  expect(sumOfClasses).toBe(board.totalActiveToCook);
  expect(JSON.stringify(board)).not.toMatch(/mealType|vegetarian|special(Diet|Count)|allerg/i);

  await login(page, 'kitchen1');
  await page.goto('/service/headcount');
  await expect(page.locator('body')).toContainText('Một suất ăn chung cho tất cả học sinh');
  await expect(page.locator('body')).not.toContainText(REMOVED_LUNCH_TEXT);
});

test('OVR14_03 [SSAWP-589] the homeroom Teacher sees the special-support note on the roster, not on lunch pages', async ({ page }) => {
  const teacher = await apiAs('teacher1');
  const roster = (await (await teacher.get('/api/classes/my-homeroom-class')).json()).data;
  type RosterStudent = { studentId: number; studentCode: string; isSpecialNeeds: boolean; specialNeedsNotes: string | null };
  const students = (roster?.students ?? []) as RosterStudent[];
  test.skip(students.length === 0, 'teacher1 has no homeroom class with students');

  let target: RosterStudent | undefined;
  for (const student of students) {
    if (student.isSpecialNeeds && student.specialNeedsNotes) {
      target = student;
      break;
    }
  }

  // Set-up when no student of the class has a note: Office Staff give the first student one (UC-08) and it is put back
  // at the end.
  const office = await apiAs('office1');
  let restoreProfile: Record<string, unknown> | null = null;
  if (!target) {
    const first = students[0];
    const profile = (await (await office.get(`/api/students/${first.studentId}`)).json()).data;
    restoreProfile = {
      fullName: profile.fullName,
      dateOfBirth: String(profile.dateOfBirth).slice(0, 10),
      gender: profile.gender,
      residentialArea: profile.residentialArea ?? profile.address,
      isSpecialNeeds: profile.isSpecialNeeds,
      specialNeedsNotes: profile.specialNeedsNotes ?? undefined,
      status: profile.status,
    };
    const updateBody: Record<string, unknown> = {};
    for (const key of Object.keys(restoreProfile)) {
      updateBody[key] = restoreProfile[key];
    }
    updateBody.isSpecialNeeds = true;
    updateBody.specialNeedsNotes = SET_UP_NOTE;
    const update = await office.put(`/api/students/${first.studentId}`, { data: updateBody });
    expect(update.ok(), await update.text()).toBeTruthy();
    note(test, 'deviation', `set-up: Office Staff gave ${first.studentCode} a special-support note through the API`);
    target = { studentId: first.studentId, studentCode: first.studentCode, isSpecialNeeds: true, specialNeedsNotes: SET_UP_NOTE };
  }

  try {
    await login(page, 'teacher1');
    await page.goto('/teacher/roster');
    await page.getByPlaceholder(/Tìm tên, mã học sinh/).fill(target.studentCode);
    const row = page.locator('tr', { hasText: target.studentCode });
    await expect(row.getByTestId('special-support-note')).toContainText(target.specialNeedsNotes!);

    await page.goto('/teacher/boarding');
    await page.getByText('Danh sách bán trú lớp').first().waitFor();
    await expect(page.locator('body')).not.toContainText(target.specialNeedsNotes!);
    await expect(page.locator('body')).not.toContainText(REMOVED_LUNCH_TEXT);
  } finally {
    if (restoreProfile) {
      await office.put(`/api/students/${target.studentId}`, { data: restoreProfile });
    }
  }
});

test('OVR14_04 [SSAWP-589] the meal-type and meal-profile endpoints are gone', async () => {
  const office = await apiAs('office1');
  const mealType = await office.put('/api/Lunch/registration', { data: { studentId: 1, date: schoolDayFromToday(), mealType: 2 } });
  expect([404, 405]).toContain(mealType.status());
  const profile = await office.get('/api/lunch/students/1/meal-profile');
  expect([404, 405]).toContain(profile.status());
});
