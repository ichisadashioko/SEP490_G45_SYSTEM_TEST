// Jira SSAWP-1 … SSAWP-8  (TC_SPC_06, _10, _22 … _26, _45): school year / class creation, duplicate student code, teacher roster.
import { Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { login, toasts, note, fillNewStudentGuardian, chooseOption, fillDate } from '../lib/ui';
import { apiAs } from '../lib/api';
import { childName } from '../lib/data';

/** Fills the "Thêm hồ sơ học sinh mới" form with an already used student code, which opens the duplicate dialog (MSG12). */
async function triggerDuplicate(page: Page, f: { code: string; name?: string; dob?: string; address?: string }) {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Thêm học sinh mới/ }).first().click();
  await page.getByPlaceholder('VD: HS2026001').fill(f.code);
  await page.getByPlaceholder('Nguyễn Văn An').fill(f.name ?? 'Trần Gia Bảo');
  await fillDate(page.locator('#new-student-dob'), f.dob ?? '2020-03-15');
  if (f.address) await page.getByPlaceholder(/Số nhà, đường/).fill(f.address);
  await fillNewStudentGuardian(page); // OVR-15: the guardian is required, so the form reaches the code check
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();
  await expect(page.getByText('Phát hiện trùng mã định danh')).toBeVisible();
}
const confirm = (page: Page) => page.getByRole('button', { name: 'Xác nhận xử lý' }).click();

/**
 * OVR-23 (BR-79): the duplicate dialog warns when the date of birth does not fit a class the student is already in, a
 * class of a Draft school year included. On a used database HS001 or HS002 may be in such a class, so the warning is
 * acknowledged when it is there. It is the server's answer to the first confirmation, hence the short wait.
 */
async function acknowledgeAndConfirmAgain(page: Page) {
  const ageWarning = page.getByTestId('duplicate-age-warning');
  const isShown = await ageWarning.waitFor({ timeout: 1500 }).then(() => true, () => false);
  if (isShown) {
    note(test, 'deviation', 'the student is in a class that does not fit its age: the age warning was acknowledged');
    await ageWarning.getByRole('checkbox').check();
    await confirm(page);
  }
}

test('TC_SPC_06 [SSAWP-1] duplicate school year', async ({ page }) => {
  note(test, 'expected', 'Jira gives no expected result; inferred: error toast, no second 2026-2027 year');
  await login(page, 'office1');
  await page.goto('/classes');
  await page.getByRole('button', { name: /Năm học mới/ }).click();
  // The name (2026-2027) is read-only and follows the dates
  await fillDate(page.locator('#school-year-start'), '2026-09-01');
  await fillDate(page.locator('#school-year-end'), '2027-06-30');
  await page.getByRole('button', { name: 'Khởi tạo năm học' }).click();
  // Refused under the start date (the form shows its errors at the fields), and nothing is created
  await expect(page.locator('#school-year-start-error')).toContainText("chồng lấn với năm học '2026-2027'");
  expect(await toasts(page, 1500)).not.toMatch(/thành công/);
});

test('TC_SPC_10 [SSAWP-2] class name already exists in the same school year', async ({ page }) => {
  note(test, 'expected', 'inferred: 2A is not created again; the request is refused');
  note(test, 'method', 'one class through "+ Thêm lớp học" (the batch creation was removed from the app on 28/11/2026)');
  await login(page, 'office1');
  await page.goto('/classes');
  await page.getByRole('button', { name: /Thêm lớp học/ }).first().click();
  const form = page.locator('form').filter({ has: page.getByPlaceholder('Ví dụ: 4D, 1E...') });
  await chooseOption(page, form.getByRole('combobox'), 'Khối 2');
  await form.getByPlaceholder('Ví dụ: 4D, 1E...').fill('2A');
  await form.locator('input[type="number"]').fill('35');
  await form.getByRole('button', { name: /Tạo lớp học/ }).click();
  const t = await toasts(page);
  expect(t).not.toContain('thành công');
  expect(t.length).toBeGreaterThan(0);
  const office = await apiAs('office1');
  const year = (await (await office.get('/api/classes/school-years/active')).json()).data;
  const classes = (await (await office.get(`/api/classes?schoolYearId=${year.id}`)).json()).data as { className: string }[];
  const named2A = classes.filter((c) => c.className === '2A');
  expect(named2A.length).toBeLessThanOrEqual(1); // never two 2A in one school year
});

test('TC_SPC_22 [SSAWP-3] resolve duplicate by merging', async ({ page }) => {
  await triggerDuplicate(page, { code: 'HS001', address: '15 Lê Thánh Tôn, Phường Bến Nghé' });
  await page.getByText('Hợp nhất hồ sơ (Merge)').click();
  await confirm(page);
  await acknowledgeAndConfirmAgain(page);
  expect(await toasts(page)).toMatch(/thành công/);
  const office = await apiAs('office1');
  const found = await (await office.get('/api/students?searchTerm=HS001&pageIndex=1&pageSize=20')).json();
  const hs001 = (found.data.items as any[]).filter((x) => x.studentCode === 'HS001');
  expect(hs001).toHaveLength(1);                                                       // no new student created
  expect(JSON.stringify(hs001[0])).toContain('15 Lê Thánh Tôn');                       // profile updated with submitted address
});

test('TC_SPC_23 [SSAWP-4] resolve duplicate by overwriting', async ({ page }) => {
  note(test, 'expected', 'inferred: success toast, HS002 keeps code and takes submitted data');
  await triggerDuplicate(page, { code: 'HS002', name: 'Nguyễn An Nhiên', dob: '2020-05-21' });
  await page.getByText('Ghi đè thông tin (Overwrite)').click();
  await confirm(page);
  await acknowledgeAndConfirmAgain(page);
  expect(await toasts(page)).toMatch(/thành công/);
});

test('TC_SPC_24 [SSAWP-5] resolve duplicate by renaming to a new code', async ({ page }) => {
  note(test, 'expected', 'inferred: success toast, a new student with the new code exists');
  // A new code for every run (it was HS2026999), so the test also passes once that code exists; the student is
  // deleted at the end (UC-08 A2: no history yet)
  const newCode = `HS${Date.now().toString(36).toUpperCase()}RN`;
  await triggerDuplicate(page, { code: 'HS001', name: 'Trần Gia Bảo', dob: '2021-01-10' });
  await page.getByText('Đổi mã học sinh mới (Rename)').click();
  await page.getByPlaceholder('Nhập mã học sinh mới (VD: HS2026999)').fill(newCode);
  await confirm(page);
  // OVR-23 (BR-79): born 2021, the new student is 5 in the active 2026-2027 school year, outside the standard ages
  // 6–10: the age warning (MSG98) is acknowledged before the renamed student is saved
  const ageWarning = page.getByTestId('duplicate-age-warning');
  await expect(ageWarning).toContainText('ngoài độ tuổi chuẩn của học sinh tiểu học (6–10 tuổi)');
  await ageWarning.getByRole('checkbox').check();
  await confirm(page);
  expect(await toasts(page)).toMatch(/thành công/);

  const office = await apiAs('office1');
  const found = await (await office.get(`/api/students?searchTerm=${newCode}&pageIndex=1&pageSize=5`)).json();
  const created = (found.data.items as any[]).find((x) => x.studentCode === newCode);
  expect(created, `new student ${newCode}`).toBeTruthy();
  await office.delete(`/api/students/${created.id}`);
});

test('TC_SPC_25 [SSAWP-6] rename without entering a new code', async ({ page }) => {
  note(test, 'expected', 'inferred from source: "Vui lòng nhập mã học sinh mới!"');
  await triggerDuplicate(page, { code: 'HS001' });
  await page.getByText('Đổi mã học sinh mới (Rename)').click();
  await confirm(page);
  expect(await toasts(page)).toContain('Vui lòng nhập mã học sinh mới');
});

test('TC_SPC_26 [SSAWP-7] rename to another existing code', async ({ page }) => {
  note(test, 'expected', 'inferred: refused with an error toast (HS002 exists)');
  await triggerDuplicate(page, { code: 'HS001' });
  await page.getByText('Đổi mã học sinh mới (Rename)').click();
  await page.getByPlaceholder('Nhập mã học sinh mới (VD: HS2026999)').fill('HS002');
  await confirm(page);
  const t = await toasts(page);
  expect(t).not.toMatch(/thành công/);
  expect(t.length).toBeGreaterThan(0);
});

test('TC_SPC_45 [SSAWP-8] teacher reviews homeroom roster', async ({ page }) => {
  note(test, 'expected', 'Jira gives no expected result; inferred: roster of 1A lists HS001 and its profile can be opened');
  // The demo seed decides the student's name
  const studentName = await childName(await apiAs('parent1'), 'HS001');
  await login(page, 'teacher1');
  await page.goto('/teacher/roster');
  // The roster pages by 10; the search box finds the student on any page
  await page.getByPlaceholder('Tìm tên, mã học sinh, tên phụ huynh, SĐT...').fill('HS001');
  // Only the table on screen: the hidden print sheet of the roster has the same rows
  const row = page.locator('tr:visible', { hasText: 'HS001' });
  await expect(row).toContainText(studentName);
  await row.getByRole('button', { name: 'Chi tiết' }).click();
  await expect(page.getByRole('dialog')).toContainText(studentName);
});
