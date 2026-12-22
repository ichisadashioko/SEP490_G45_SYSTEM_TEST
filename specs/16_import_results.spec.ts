// Import redesign, first increment (code/docs/import-workflow-redesign.md, designs A–C). No Jira issue yet.
//   A  every preview row has an outcome (Tạo mới / Dùng hồ sơ có sẵn / Cảnh báo / Trùng / Lỗi) and its messages
//   B  with refused rows, the whole file downloads with its errors marked ("Kết quả" column), and it imports again
//   C  staff import: preview with every row's result (no silent skip), confirm creates Disabled accounts (OVR-07)
//      "Kích hoạt tài khoản ngay" asks the MSG65 confirmation naming the roles; confirmations use the app dialog, not window.confirm
//   R  after confirming, every row downloads with what was done (before confirming there is only the marked file)
//   OVR-53 errors and warnings are grouped by column
//   OVR-13 all or nothing: a file with refused rows cannot be confirmed; the fixed file is imported again
// Every run uses its own codes and emails, so the spec also passes on a used database.
import type { Page } from '@playwright/test';
import { downloadedBytes } from '../lib/downloads';
import { rowMessagesText } from '../lib/import-groups';
import { test, expect } from '../lib/fixtures';
import { confirmDialog, login } from '../lib/ui';
import { apiAs } from '../lib/api';
import { buildXlsx, xlsxText, XlsxCell } from '../lib/xlsx';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36).toUpperCase();
const code = (n: number) => `HS${run}R${n}`;
const email = (n: number) => `r${run.toLowerCase()}${n}@example.test`;

const STUDENT_HEADER = ['Mã học sinh (*)', 'Họ và tên (*)', 'Ngày sinh (dd/MM/yyyy) (*)', 'Giới tính (Nam/Nữ) (*)', 'Họ tên phụ huynh (*)',
  'SĐT phụ huynh (10 số) (SĐT hoặc Email *)', 'Quan hệ (Bố/Mẹ/Người giám hộ) (*)', 'Email phụ huynh (SĐT hoặc Email *)', 'Địa chỉ thường trú (học sinh và phụ huynh) (*)'];
const student = (n: number, phone = '0912345678', relation = 'Mẹ'): XlsxCell[] =>
  [code(n), 'Học Sinh Kiểm Tra', '10/01/2020', 'Nam', 'Phụ Huynh Kiểm Tra', phone, relation, email(n), 'Hà Nội'];

const outcomeFilter = (page: Page, label: RegExp) =>
  page.getByRole('group', { name: 'Lọc theo kết quả' }).getByRole('button', { name: label });

async function uploadStudents(page: Page, buffer: Buffer, name: string) {
  await page.getByRole('button', { name: /Nhập Excel/ }).click();
  await page.getByRole('radio', { name: /Chỉ thêm mới/ }).check(); // OVR-13: the mode comes first
  await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles({
    name, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer,
  });
  await expect(page.locator('table.data-table', { hasText: 'Hồ sơ phụ huynh' })).toBeVisible();
}

test('IMP_A_B_01 student import: outcomes, errors grouped by column, the marked file, and it imports again', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  await uploadStudents(page, buildXlsx([STUDENT_HEADER, student(1), student(2, '123'), student(3, '0912345678', 'Cha')]),
    `imp_${run}.xlsx`);

  await expect(outcomeFilter(page, /^Tạo mới: 1$/)).toBeVisible();
  await expect(outcomeFilter(page, /^Lỗi: 2$/)).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('student-preview.png') });
  // OVR-53: each error is in the group of its column
  await expect.poll(() => rowMessagesText(page, code(2))).toContain('[import-errors] Column SĐT phụ huynh');
  // The check-result and refused-rows downloads are gone: all or nothing, so only the whole file is fixed
  await expect(page.getByRole('button', { name: /Tải kết quả kiểm tra|Tải các dòng lỗi/ })).toHaveCount(0);

  // B: the whole file comes back as the template, each error in the "Kết quả" column
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Tải Excel file đã đánh dấu lỗi/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('Hoc_sinh_danh_dau_loi.xlsx');
  const file = await downloadedBytes(download);
  const text = xlsxText(file);
  expect(text).toContain('Kết quả');
  for (const n of [1, 2, 3]) expect(text, `row of ${code(n)}`).toContain(code(n));
  expect(text).toContain('Lỗi – SĐT phụ huynh');
  await test.info().attach('marked-file.xlsx', { body: file, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

  // The same downloaded file can be uploaded again; the "Kết quả" column is ignored (3 rows, the same 2 refused)
  await page.getByRole('button', { name: 'Đóng' }).last().click();
  await uploadStudents(page, file, 'Hoc_sinh_danh_dau_loi.xlsx');
  await expect(outcomeFilter(page, /^Tất cả: 3$/)).toBeVisible();
  await expect(outcomeFilter(page, /^Lỗi: 2$/)).toBeVisible();
});

// OVR-09: the staff template has no "Tên đăng nhập" column; the email address is the sign-in name
const STAFF_HEADER = ['Họ và tên (*)', 'Email (*)', 'SĐT (10 số)', 'Vai trò (*)', 'Mã nhân viên', 'Chức vụ', 'Tổ / Bộ phận'];
const staffEmail = (n: number) => `nv${run.toLowerCase()}${n}@truong.edu.vn`;
// OVR-66: a Teacher needs a staff code (an upper-case letter first, then upper-case letters, digits, "-" or "_")
const staffCode = (n: number) => `NV${run}${n}`.toUpperCase();
const staff = (n: number, role = 'Giáo viên', mail = staffEmail(n)): XlsxCell[] =>
  ['Nguyễn Văn Kiểm', mail, '', role, staffCode(n), '', ''];

test('IMP_C_02 staff import: preview shows every row, errors grouped, the marked file, confirm creates Disabled accounts', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: /Nhập Nhân sự/ }).click();
  await page.getByLabel('Excel file nhân sự').setInputFiles({
    name: `staff_${run}.xlsx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: buildXlsx([STAFF_HEADER, staff(1), staff(2, 'Teacher'), staff(3, 'Giáo viên', 'giaovu@sawp.edu.vn')]),
  });

  const table = page.getByRole('table', { name: 'Xem trước Excel file nhân sự' });
  await expect(table.locator('tbody tr')).toHaveCount(3);
  await expect(outcomeFilter(page, /^Tạo mới: 1$/)).toBeVisible();
  await expect(outcomeFilter(page, /^Lỗi: 1$/)).toBeVisible();
  await expect(outcomeFilter(page, /^Trùng: 1$/)).toBeVisible();
  await expect.poll(() => rowMessagesText(page, staffEmail(2))).toContain('Vai trò Teacher không hợp lệ');
  // The value is shown as a key, so the quote marks the server puts around it are left out
  await expect(page.getByTestId('import-errors').locator('.import-key', { hasText: /^Teacher$/ })).toHaveCount(1);
  await expect.poll(() => rowMessagesText(page, staffEmail(2))).not.toContain("'Teacher'");
  await expect.poll(() => rowMessagesText(page, 'giaovu@sawp.edu.vn')).toContain('đã có trong hệ thống');
  await test.info().attach('staff-preview', { body: await page.screenshot({ path: test.info().outputPath('staff-preview.png') }), contentType: 'image/png' });

  // One download before confirming: the whole file with its errors marked
  await expect(page.getByRole('button', { name: /Tải kết quả kiểm tra|Tải các dòng lỗi/ })).toHaveCount(0);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Tải Excel file đã đánh dấu lỗi/ }).click();
  const marked = await downloadPromise;
  expect(marked.suggestedFilename()).toBe('Nhan_su_danh_dau_loi.xlsx');
  const markedText = xlsxText(await downloadedBytes(marked));
  for (const n of [1, 2]) expect(markedText).toContain(staffEmail(n));
  expect(markedText).toContain('giaovu@sawp.edu.vn');
  // While rows are refused there is no warnings tick box and no "Kích hoạt tài khoản ngay"
  await expect(page.getByLabel(/Kích hoạt tài khoản ngay/)).toHaveCount(0);

  // OVR-13 all or nothing: with refused rows the file cannot be confirmed; the user fixes it and imports it again
  await expect(page.getByRole('button', { name: /Xác nhận nhập 3 tài khoản/ })).toBeDisabled();
  await page.getByLabel('Excel file nhân sự', { exact: true }).setInputFiles({
    name: `staff_fixed_${run}.xlsx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: buildXlsx([STAFF_HEADER, staff(1)]),
  });
  await expect(outcomeFilter(page, /^Tất cả: 1$/)).toBeVisible();

  // "Kích hoạt tài khoản ngay" asks MSG65 naming the roles that get access; cancelling imports nothing
  await page.getByLabel(/Kích hoạt tài khoản ngay/).check();
  await page.getByRole('button', { name: /Xác nhận nhập 1 tài khoản/ }).click();
  await expect(confirmDialog(page)).toContainText('Giáo viên');
  await confirmDialog(page).getByRole('button', { name: 'Hủy' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Kết quả nhập dữ liệu' })).toHaveCount(0);
  await page.getByLabel(/Kích hoạt tài khoản ngay/).uncheck();

  await page.getByRole('button', { name: /Xác nhận nhập 1 tài khoản/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Kết quả nhập dữ liệu' })).toContainText('Tài khoản đã tạo: 1');

  // After confirming, every row of the file comes back with its result
  const resultPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Tải kết quả nhập/ }).click();
  const resultFile = await resultPromise;
  expect(resultFile.suggestedFilename()).toBe('Ket_qua_nhap_nhan_su.xlsx');
  const resultText = xlsxText(await downloadedBytes(resultFile));
  expect(resultText).toContain('Đã tạo tài khoản ở trạng thái Đã khóa.');

  // OVR-07: the new account is Disabled until the System Administrator enables it; the refused rows created nothing
  const admin = await apiAs('admin');
  const find = async (q: string) =>
    ((await (await admin.get(`/api/admin/users?search=${q}&pageSize=50`)).json()).data.items as { email: string; status: string }[]);
  const created = (await find(staffEmail(1))).find((u) => u.email === staffEmail(1));
  expect(created?.status).toBe('Deactivated');
  expect((await find(staffEmail(2))).some((u) => u.email === staffEmail(2))).toBe(false);
});
