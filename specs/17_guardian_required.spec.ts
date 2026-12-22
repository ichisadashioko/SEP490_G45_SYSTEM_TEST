// OVR-15 (team decision 08/12/2026, code/docs/srs-overrides.md): a student is always created with its guardian, and a
// guardian needs a name, a relationship, an address and a phone number or an email (at least one). Covers the
// create-student form (UC-09 form path), a new guardian on the student page (UC-10) and the student import (UC-09).
// No Jira issue yet. Every run uses its own student codes, so the spec also passes on a used database.
import type { Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { rowMessages, rowMessagesText } from '../lib/import-groups';
import { login, toasts, fillNewStudentGuardian, fillDate } from '../lib/ui';
import { apiAs } from '../lib/api';
import { buildXlsx, XlsxCell } from '../lib/xlsx';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36).toUpperCase();
const code = (n: number) => `HS${run}G${n}`;
const email = (n: number) => `g${run.toLowerCase()}${n}@example.test`;

// Headers of the current template (StudentImporter.TemplateColumns)
const HEADER = ['Mã học sinh (*)', 'Họ và tên (*)', 'Ngày sinh (dd/MM/yyyy) (*)', 'Giới tính (Nam/Nữ) (*)', 'Họ tên phụ huynh (*)',
  'SĐT phụ huynh (10 số) (SĐT hoặc Email *)', 'Quan hệ (Bố/Mẹ/Người giám hộ) (*)', 'Email phụ huynh (SĐT hoặc Email *)',
  'Địa chỉ thường trú (học sinh và phụ huynh) (*)'];
const NAMES = ['', 'Một', 'Hai', 'Ba', 'Bốn', 'Năm', 'Sáu'];
const row = (n: number, phone: string, mail: string): XlsxCell[] =>
  [code(n), `Học Sinh ${NAMES[n]}`, '10/01/2020', 'Nam', `Phụ Huynh ${NAMES[n]}`, phone, 'Mẹ', mail, `${n} Phố Huế, Hà Nội`];

async function findStudent(studentCode: string) {
  const office = await apiAs('office1');
  const body = await (await office.get(`/api/students?searchTerm=${studentCode}&pageIndex=1&pageSize=5`)).json();
  const found = (body.data.items as any[]).find((s) => s.studentCode === studentCode);
  if (!found) return null;
  return (await (await office.get(`/api/students/${found.id}`)).json()).data;
}

async function openCreateForm(page: Page, n: number) {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Thêm học sinh mới/ }).first().click();
  await page.getByPlaceholder('VD: HS2026001').fill(code(n));
  await page.getByPlaceholder('Nguyễn Văn An').fill(`Học Sinh ${NAMES[n]}`);
  await fillDate(page.locator('#new-student-dob'), '2020-03-15');
}

const previewTable = (page: Page) => page.locator('table.data-table', { hasText: 'Hồ sơ phụ huynh' });
const statusBadge = (page: Page, studentCode: string) =>
  previewTable(page).locator('tbody tr', { hasText: studentCode }).locator('td').nth(2).locator('.badge');
// Every message of the row of a student code, from the grouped boxes of the preview
const errorsCell = (page: Page, studentCode: string) => rowMessagesText(page, studentCode);

test('OVR15_01 form: a student without a guardian is refused with every missing part named', async ({ page }) => {
  await openCreateForm(page, 1);
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();
  const t = await toasts(page);
  expect(t).toContain('Vui lòng nhập Họ tên phụ huynh.');
  expect(t).toContain('Vui lòng nhập Địa chỉ của phụ huynh.');
  expect(t).toContain('Vui lòng nhập SĐT hoặc Email của phụ huynh (ít nhất một).');
  expect(await findStudent(code(1)), 'nothing is saved').toBeNull();
});

test('OVR15_02 form: a guardian with a phone and no email is enough; the address is stored on the guardian', async ({ page }) => {
  await openCreateForm(page, 2);
  await fillNewStudentGuardian(page, { name: 'Phụ Huynh Hai', phone: '0912000002', address: '2 Lý Thường Kiệt, Hà Nội' });
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();
  expect(await toasts(page)).toMatch(/thành công/);

  const two = await findStudent(code(2));
  expect(two.guardians).toHaveLength(1);
  expect(two.guardians[0].phoneNumber).toBe('0912000002');
  expect(two.guardians[0].email ?? null).toBeNull();
  expect(two.guardians[0].address).toBe('2 Lý Thường Kiệt, Hà Nội');
});

test('OVR15_03 student page: the contact edit cannot remove the address or the last contact (UC-11)', async ({ page }) => {
  // A guardian is added on the student page only to a student without one (one guardian per student until OVR-12 is
  // finished), and every new student now has one, so UC-10 is covered by the unit tests; the contact edit is checked here.
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByPlaceholder('Tìm theo Mã học sinh hoặc Họ tên...').fill(code(2));
  const studentRow = page.locator('tbody tr', { hasText: code(2) });
  await expect(studentRow).toBeVisible();
  await studentRow.getByRole('button', { name: /Chi tiết/ }).click();
  const section = page.getByLabel('Người giám hộ');
  await section.getByRole('button', { name: 'Sửa liên hệ Phụ Huynh Hai' }).click();
  await section.getByPlaceholder('Địa chỉ *').fill('');
  await section.getByPlaceholder(/^Số điện thoại \(10 số/).fill('');
  await section.getByRole('button', { name: /Lưu liên hệ/ }).click();
  const shown = await toasts(page);
  expect(shown).toContain('Vui lòng nhập Địa chỉ của phụ huynh.');
  expect(shown).toContain('Vui lòng nhập SĐT hoặc Email của phụ huynh (ít nhất một).');

  const two = await findStudent(code(2));
  expect(two.guardians[0].phoneNumber, 'nothing is saved').toBe('0912000002');
  expect(two.guardians[0].address).toBe('2 Lý Thường Kiệt, Hà Nội');
});

test('OVR15_04 import: phone or email is enough, neither refuses the row; the row address goes to the guardian', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Nhập Excel/ }).click();
  await page.getByRole('radio', { name: /Chỉ thêm mới/ }).check();
  const choose = (rows: XlsxCell[][], name: string) => page.locator('input[type="file"][accept=".xlsx"]').setInputFiles({
    name, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: buildXlsx([HEADER, ...rows]),
  });

  await choose([row(4, '0912000004', ''), row(5, '', email(5)), row(6, '', '')], `ovr15_${run}.xlsx`);
  await expect(previewTable(page)).toBeVisible();
  await expect(statusBadge(page, code(4))).toHaveText('Tạo mới');
  await expect(statusBadge(page, code(5))).toHaveText('Tạo mới');
  await expect(statusBadge(page, code(6))).toHaveText('Lỗi');
  await expect.poll(() => errorsCell(page, code(6))).toContain('Thiếu SĐT và Email phụ huynh');
  await expect(page.getByRole('button', { name: /Xác nhận nhập/ })).toBeDisabled();   // OVR-13 all or nothing

  // The user removes the refused row and imports the file again
  await choose([row(4, '0912000004', ''), row(5, '', email(5))], `ovr15_fixed_${run}.xlsx`);
  await page.getByRole('button', { name: /Xác nhận nhập 2 học sinh/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Kết quả nhập dữ liệu' })).toContainText('Học sinh đã nhập: 2');

  const four = await findStudent(code(4));
  expect(four.guardians[0].phoneNumber).toBe('0912000004');
  expect(four.guardians[0].address).toBe('4 Phố Huế, Hà Nội');
  const five = await findStudent(code(5));
  expect(five.guardians[0].email).toBe(email(5));
  expect(five.guardians[0].address).toBe('5 Phố Huế, Hà Nội');
});
