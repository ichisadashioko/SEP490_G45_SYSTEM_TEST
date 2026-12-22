// Strict validation of typed values, and no guardian ID number (code/docs/guardian-id-number-removal.md): student import (UC-09) and the guardian contact form (UC-11). No Jira issue yet.
// Rules: a value is checked as typed, only leading/trailing spaces ignored, never changed to pass;
// every validation error is shown to the user, not only a summary.
//   IMPV_01, IMPV_02  every error of an import row is listed under the row; the form lists every error at once
//   IMPV_01  a phone typed into a number cell (Excel dropped the leading zero) gets its own message
//   IMPV_03  the template has no CCCD column; a file in the old layout is refused by the header check (no reason of its own)
//   IMP-F04 the header row must name the template columns in order; a file with swapped columns is refused
//   OVR-13 one mode (new only / update only), all or nothing: a refused row blocks the whole file until it is fixed
// Covers the demo case: a row with an error was left out with the reason only in a tooltip.
// Every run uses its own student codes, so the spec also passes on a used database.
import type { Page } from '@playwright/test';
import { downloadedBytes } from '../lib/downloads';
import { rowMessages, rowMessagesText } from '../lib/import-groups';
import { test, expect } from '../lib/fixtures';
import { login, toasts } from '../lib/ui';
import { buildXlsx, xlsxText, XlsxCell } from '../lib/xlsx';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36).toUpperCase();
const code = (n: number) => `HS${run}${n}`;  // codes start with "HS"
const parentName = 'Phụ Huynh Kiểm Tra';

// Column order of the current template (StudentImporter.GenerateExcelTemplateAsync)
const HEADER = ['Mã học sinh (*)', 'Họ và tên (*)', 'Ngày sinh (dd/MM/yyyy) (*)', 'Giới tính (Nam/Nữ) (*)', 'Họ tên phụ huynh (*)',
  'SĐT phụ huynh (10 số) (SĐT hoặc Email *)', 'Quan hệ (Bố/Mẹ/Người giám hộ) (*)', 'Email phụ huynh (SĐT hoặc Email *)', 'Địa chỉ thường trú (học sinh và phụ huynh) (*)'];
const STUDENT_NAMES = ['', 'Một', 'Hai', 'Ba', 'Bốn', 'Năm', 'Sáu', 'Bảy'];   // names hold letters only
const email = (n: number) => `p${run.toLowerCase()}${n}@example.test`;
const row = (n: number, phone: XlsxCell = '0912345678', name = parentName): XlsxCell[] =>
  [code(n), `Học Sinh ${STUDENT_NAMES[n]}`, '10/01/2020', 'Nam', name, phone, 'Mẹ', email(n), 'Số 1 Phố Huế, Hà Nội'];

const previewTable = (page: Page) => page.locator('table.data-table', { hasText: 'Hồ sơ phụ huynh' });
// The row's outcome badge (third column of the preview table)
const statusBadge = (page: Page, studentCode: string) =>
  previewTable(page).locator('tbody tr', { hasText: studentCode }).locator('td').nth(2).locator('.badge');
const outcomeFilter = (page: Page, label: RegExp) =>
  page.getByRole('group', { name: 'Lọc theo kết quả' }).getByRole('button', { name: label });
// Every error of every row is listed under the table, one entry per row
// Every message of the row of a student code, from the grouped errors, warnings and notes of the preview
const errorsCell = (page: Page, studentCode: string) => rowMessagesText(page, studentCode);

async function openImport(page: Page, rows: XlsxCell[][], name: string, header: XlsxCell[] = HEADER, mode = /Chỉ thêm mới/) {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Nhập Excel/ }).click();
  // OVR-13: the mode is chosen before the file
  await page.getByRole('radio', { name: mode }).check();
  await chooseFile(page, rows, name, header);
}

async function chooseFile(page: Page, rows: XlsxCell[][], name: string, header: XlsxCell[] = HEADER) {
  await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles({
    name,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: buildXlsx([header, ...rows]),
  });
}

test('IMPV_01 import preview: every row error is shown in the table, nothing is changed to pass', async ({ page }) => {
  await openImport(page, [
    row(1),                                                 // valid
    [code(2).toLowerCase(), 'Học Sinh Hai', '10/01/2020', 'Nam', parentName, '0912345678', 'Mẹ', email(2), 'Hà Nội'], // code not upper-cased
    row(3, 912345678),                                      // phone in a number cell: the leading zero is gone
    row(4, '0912345678', 'Phụ  Huynh'),                     // repeated spaces are an error, not collapsed
    [code(5), 'Học Sinh Năm', '10/01/2020', 'nam', parentName, '123', 'Cha', email(5), 'Hà Nội'], // several errors in one row
  ], `p3_preview_${run}.xlsx`);
  await expect(previewTable(page)).toBeVisible();

  await expect(statusBadge(page, code(1))).toHaveText('Tạo mới');
  for (const c of [code(2).toLowerCase(), code(3), code(4), code(5)]) await expect(statusBadge(page, c)).toHaveText('Lỗi');

  // The reason is visible in the row, not only in a tooltip, and the value is shown as typed
  await expect.poll(() => errorsCell(page, code(2).toLowerCase())).toContain(`Mã học sinh ${code(2).toLowerCase()} `);
  await expect.poll(() => errorsCell(page, code(3))).toMatch(/dạng số.*Text/);
  await expect.poll(() => errorsCell(page, code(4))).toContain('khoảng trắng');
  await expect.poll(async () => (await rowMessages(page, code(5))).length).toBe(3);
  await expect.poll(() => errorsCell(page, code(5))).toContain('Giới tính nam ');
  await expect.poll(() => errorsCell(page, code(5))).toContain('Quan hệ Cha ');
  await expect.poll(() => errorsCell(page, code(5))).toContain('Số điện thoại phải gồm đúng 10 chữ số');

  // One counter per outcome; the "Lỗi" counter filters the table to the refused rows
  await expect(outcomeFilter(page, /^Lỗi: 4$/)).toBeVisible();
  await expect(outcomeFilter(page, /^Tạo mới: 1$/)).toBeVisible();
  await test.info().attach('import-preview', { body: await page.screenshot(), contentType: 'image/png' });
  // OVR-13 all or nothing: while any row is refused, nothing can be imported
  await expect(page.getByTestId('import-errors')).toContainText('Lỗi ở 4 rows – chưa có dữ liệu nào được nhập');
  await outcomeFilter(page, /^Lỗi: 4$/).click();
  await expect(previewTable(page).locator('tbody tr')).toHaveCount(4);
  await outcomeFilter(page, /^Tất cả: 5$/).click();
  await expect(page.getByRole('button', { name: /Xác nhận nhập 5 học sinh/ })).toBeDisabled();

  // The user fixes the file (here: keeps the valid row) and imports the whole file again
  await chooseFile(page, [row(1)], `p3_fixed_${run}.xlsx`);
  await expect(statusBadge(page, code(1))).toHaveText('Tạo mới');
  await page.getByRole('button', { name: /Xác nhận nhập 1 học sinh/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Kết quả nhập dữ liệu' })).toContainText('Học sinh đã nhập: 1');

  // After confirming, every row of the file comes back with what was done with it
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Tải kết quả nhập/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('Ket_qua_nhap_hoc_sinh.xlsx');
  const text = xlsxText(await downloadedBytes(download));
  expect(text).toContain('Kết quả');
  expect(text).toContain(code(1));
  expect(text).toContain('Đã nhập học sinh');
});

test('OVR13_01 update only: changes are listed, an unknown code refuses the file, the fixed file updates the student', async ({ page }) => {
  // code(1) was imported by the test above
  await openImport(page, [
    [code(1), 'Học Sinh Đổi Tên', '', '', '', '', '', '', ''],
    ['HSZZZ' + run, 'Không Có Mã', '', '', '', '', '', '', ''],
  ], `ovr13_update_${run}.xlsx`, HEADER, /Chỉ cập nhật/);
  await expect(statusBadge(page, code(1))).toHaveText('Cập nhật');
  await expect.poll(() => errorsCell(page, code(1))).toContain('Học Sinh Một → Học Sinh Đổi Tên');
  await expect.poll(() => errorsCell(page, 'HSZZZ' + run)).toContain('chưa có trong SAWP');
  await expect(page.getByRole('button', { name: /Xác nhận cập nhật/ })).toBeDisabled();

  await chooseFile(page, [[code(1), 'Học Sinh Đổi Tên', '', '', '', '', '', '', '']], `ovr13_update_fixed_${run}.xlsx`);
  await page.getByRole('button', { name: /Xác nhận cập nhật 1 học sinh/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Kết quả nhập dữ liệu' })).toContainText('Học sinh đã cập nhật: 1');
});

test('IMPV_03 a file in the old template (with a CCCD column) is refused by the header check', async ({ page }) => {
  const oldHeader = [...HEADER.slice(0, 6), 'CCCD phụ huynh (12 số) (*)', ...HEADER.slice(6)];
  await openImport(page, [[code(6), 'Học Sinh Sáu', '10/01/2020', 'Nam', parentName, '0912345678', '001200123456', 'Mẹ', email(6), 'Hà Nội']],
    `p4_old_template_${run}.xlsx`, oldHeader);
  // Earlier templates are not recognised: the header check names the column that differs, like any wrong file
  const refusal = await toasts(page);
  expect(refusal).not.toContain('mẫu cũ');
  expect(refusal).toContain('CCCD');
  await expect(previewTable(page)).toHaveCount(0);
});

test('IMPF04_01 a file with swapped columns is refused before any row is read, every wrong column named', async ({ page }) => {
  // The student's and the parent's name columns swapped: read by position, the child would get the parent's name
  const swapped = [...HEADER];
  [swapped[1], swapped[4]] = [swapped[4], swapped[1]];
  await openImport(page, [row(7)], `impf04_swapped_${run}.xlsx`, swapped);
  const panel = page.getByTestId('import-file-errors');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Column B');
  await expect(panel).toContainText('Column E');
  await expect(panel).toContainText('đổi thứ tự');
  await expect(previewTable(page)).toHaveCount(0);

  // Choosing the corrected file replaces the error with the preview
  await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles({
    name: `impf04_fixed_${run}.xlsx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: buildXlsx([HEADER, row(7)]),
  });
  await expect(previewTable(page)).toBeVisible();
  await expect(panel).toHaveCount(0);
});

test('IMPV_04 the guardian forms have no CCCD field', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Thêm học sinh mới/ }).click();
  await expect(page.getByText('Họ tên phụ huynh', { exact: false }).first()).toBeVisible();
  await expect(page.getByText(/CCCD|CMND/)).toHaveCount(0);
});

test('IMPV_02 guardian contact form lists every error at once', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  const searchBox = page.getByPlaceholder('Tìm theo Mã học sinh hoặc Họ tên...');
  await searchBox.fill(code(1));
  await searchBox.press('Enter'); // the list is searched when the search form is submitted
  const tableRow = page.locator('tbody tr', { hasText: code(1) });
  await expect(tableRow).toBeVisible();
  await tableRow.getByRole('button', { name: /Chi tiết/ }).click();
  const section = page.getByLabel('Người giám hộ');
  await expect(section).toBeVisible();
  await expect(section.getByText(/CCCD|CMND/), 'no ID number in the guardian section').toHaveCount(0);

  await section.getByRole('button', { name: `Sửa liên hệ ${parentName}` }).click();
  await section.getByPlaceholder(/^Số điện thoại \(10 số/).fill('123');
  await section.getByPlaceholder('Họ và tên *').fill('Phụ  Huynh Kiểm Tra');
  await section.getByRole('button', { name: /Lưu liên hệ/ }).click();
  const shown = await toasts(page);
  expect(shown).toContain('Có 2 lỗi cần sửa');
  expect(shown).toContain('Số điện thoại phải gồm đúng 10 chữ số');
  expect(shown).toContain('khoảng trắng');
  await test.info().attach('contact-form-errors', { body: await page.screenshot(), contentType: 'image/png' });
});
