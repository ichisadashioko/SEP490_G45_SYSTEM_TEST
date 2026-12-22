// Jira SSAWP-152 – guardian records without accounts: student import (UC-09 N1, A3, A4), the student form, and
// UC-10 Link or Unlink Guardian to Student (E1, A1). Updated SRS: BR-12, BR-13, BR-64, BR-66. OVR-75: one guardian is never Bố of one student and Mẹ of another.
//
// Every run uses its own student codes and emails, so the spec also passes on a used database. The import has no
// guardian ID number any more (OVR-11), so the former ID-card conflict row is gone.
import type { Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { chooseOption, login, toasts, fillNewStudentGuardian, fillDate } from '../lib/ui';
import { apiAs } from '../lib/api';
import { buildXlsx } from '../lib/xlsx';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36).toUpperCase();
const code = (n: number) => `HSGR${run}${n}`;            // a student code starts with "HS"
const email1 = `ph1_${run.toLowerCase()}@example.test`;
const email2 = `ph2_${run.toLowerCase()}@example.test`;
// A guardian record that has a Parent account, created by this spec: a row must repeat the stored data exactly (OVR-67)
const ACCOUNT_GUARDIAN_NAME = 'Phụ Huynh Khác';
const accountGuardianEmail = `phtk_${run.toLowerCase()}@example.test`;
const PARENT1_PHONE = '0912345678';                        // demo seed: phone of parent1's account

// The current student template (IMP-F04): no class column and no guardian ID number (OVR-11); a guardian needs a phone
// or an email (OVR-15) and the address is required. Guardians are matched by email only, never by phone (IMP-S13).
const HEADER = ['Mã học sinh (*)', 'Họ và tên (*)', 'Ngày sinh (dd/MM/yyyy) (*)', 'Giới tính (Nam/Nữ) (*)', 'Họ tên phụ huynh (*)',
  'SĐT phụ huynh (10 số) (SĐT hoặc Email *)', 'Quan hệ (Bố/Mẹ/Người giám hộ) (*)', 'Email phụ huynh (SĐT hoặc Email *)', 'Địa chỉ thường trú (học sinh và phụ huynh) (*)'];
const ADDRESS = 'Hà Nội';
const importFile = () => buildXlsx([
  HEADER,
  [code(1), 'Học Sinh Một', '10/01/2020', 'Nam', 'Phụ Huynh Một', '0901000001', 'Mẹ', email1, ADDRESS],               // new, eligible
  [code(2), 'Học Sinh Hai', '10/02/2020', 'Nữ', 'Phụ Huynh Một', '', 'Mẹ', email1.toUpperCase(), ADDRESS],            // sibling: same record
  [code(3), 'Học Sinh Ba', '10/03/2020', 'Nam', 'Người Khác', PARENT1_PHONE, 'Bố', '', ADDRESS],                      // same phone as parent1: new, no email
  [code(4), 'Học Sinh Bốn', '10/04/2020', 'Nam', ACCOUNT_GUARDIAN_NAME, '', 'Bố', accountGuardianEmail, ADDRESS],          // existing record with an account (a name has no digits)
]);

test.beforeAll(async () => {
  const office = await apiAs('office1');
  const created = await office.post('/api/students', {
    data: {
      studentCode: code(0), fullName: 'Học Sinh Không', dateOfBirth: '2020-01-05', gender: 'Nam', residentialArea: ADDRESS,
      ageWarningAcknowledged: true,
      initialGuardian: { fullName: ACCOUNT_GUARDIAN_NAME, email: accountGuardianEmail, address: ADDRESS, relationship: 1 },
    },
  });
  expect(created.ok(), await created.text()).toBe(true);
  const guardianId = (await created.json()).data.guardians[0].guardianId;
  const account = await office.post('/api/account-requests', { data: { guardianIds: [guardianId] } });
  expect(account.ok(), await account.text()).toBe(true);
});

/** How many accounts have this email. The total number of accounts also changes with specs that run at the same time. */
async function accountCountOf(email: string) {
  const admin = await apiAs('admin');
  const body = await (await admin.get(`/api/admin/users?search=${encodeURIComponent(email)}&pageIndex=1&pageSize=5`)).json();
  return body.data.totalCount as number;
}

async function findStudent(studentCode: string) {
  const office = await apiAs('office1');
  const body = await (await office.get(`/api/students?searchTerm=${studentCode}&pageIndex=1&pageSize=5`)).json();
  const found = (body.data.items as any[]).find((s) => s.studentCode === studentCode);
  return (await (await office.get(`/api/students/${found.id}`)).json()).data;
}

// The import modal's table (the Students page behind it has a table of its own)
const previewTable = (page: Page) => page.locator('table.data-table', { hasText: 'Hồ sơ phụ huynh' });
const previewRow = (page: Page, studentCode: string) => previewTable(page).locator('tbody tr', { hasText: studentCode });

async function openImport(page: Page) {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Nhập Excel/ }).click();
  // OVR-13: the import mode is chosen before the file; the file holds new students only
  await page.getByRole('radio', { name: /Chỉ thêm mới/ }).check();
  await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles({
    name: `import_${run}.xlsx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: importFile(),
  });
  await expect(previewTable(page)).toBeVisible();
}

test('GR152_01 [SSAWP-152] import preview: new / reused per guardian, never matched by phone (UC-09 step 3, A3, A4)', async ({ page }) => {
  await openImport(page);
  await expect(previewRow(page, code(1))).toContainText('Tạo hồ sơ mới');
  await expect(previewRow(page, code(2))).toContainText('Dùng hồ sơ có sẵn');      // sibling in the same file
  await expect(previewRow(page, code(3))).toContainText('Tạo hồ sơ mới');         // same phone as parent1, still new
  await expect(previewRow(page, code(3))).toContainText('Chưa có email');
  await expect(previewRow(page, code(4))).toContainText('Dùng hồ sơ có sẵn');
  await expect(previewRow(page, code(4))).toContainText('Đã có tài khoản');
});

test('GR152_02 [SSAWP-152] import creates students and guardian records, no user accounts (UC-09 step 5, BR-64)', async ({ page }) => {
  await openImport(page);
  await page.getByRole('button', { name: /Xác nhận nhập 4 học sinh/ }).click();
  const result = page.getByRole('status').filter({ hasText: 'Kết quả nhập dữ liệu' });
  await expect(result).toContainText('Học sinh đã nhập: 4');
  await expect(result).toContainText('Hồ sơ phụ huynh mới: 2');
  await expect(result).toContainText('Dùng hồ sơ có sẵn: 2');
  await expect(result).toContainText('Không tạo tài khoản người dùng nào');
  expect(await accountCountOf(email1), 'UC-09: no account is created for a new guardian').toBe(0);
  expect(await accountCountOf(accountGuardianEmail), 'the guardian who had an account keeps that one').toBe(1);

  const one = await findStudent(code(1));
  const two = await findStudent(code(2));
  const g1 = one.guardians[0];
  expect(g1.email).toBe(email1);
  expect(g1.userId).toBeNull();
  expect(g1.isPrimaryContact).toBe(true);
  expect(two.guardians[0].guardianId, 'siblings share one guardian record').toBe(g1.guardianId);
  const three = await findStudent(code(3));
  expect(three.guardians[0].fullName).toBe('Người Khác');                          // not linked to parent1 by phone
  expect(three.guardians[0].userId).toBeNull();
  const four = await findStudent(code(4));
  expect(four.guardians[0].email).toBe(accountGuardianEmail);                     // existing record reused
});

test('GR152_03 [SSAWP-152] importing the same file again creates nothing (codes exist, records reused)', async ({ page }) => {
  const office = await apiAs('office1');
  const before = (await (await office.get(`/api/students/guardian-records?search=${email1}`)).json()).data as any[];
  await openImport(page);
  // Every row is a duplicate (the codes exist) and the import is all or nothing, so confirming is disabled
  await expect(page.getByRole('button', { name: /^Trùng: 4$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Xác nhận nhập \d+ học sinh/ })).toBeDisabled();
  const after = (await (await office.get(`/api/students/guardian-records?search=${email1}`)).json()).data as any[];
  expect(after).toHaveLength(1);
  expect(after[0].id).toBe(before[0].id);
});

test('GR152_04 [SSAWP-152] student form: guardian with a known email reuses the record; the address is saved', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Thêm học sinh mới/ }).first().click();
  await page.getByPlaceholder('VD: HS2026001').fill(code(6));
  await page.getByPlaceholder('Nguyễn Văn An').fill('Học Sinh Sáu');
  await fillDate(page.locator('#new-student-dob'), '2020-06-10');
  await page.getByPlaceholder(/Số nhà, đường/).fill('15 Lê Thánh Tôn, Phường Bến Nghé');
  // The form has no class: a new student is unplaced and is placed on the classes page
  await fillNewStudentGuardian(page, { name: 'Phụ Huynh Một', phone: '', email: email1, address: ADDRESS });
  // She is "Mẹ" of code(1): the same relationship here (OVR-75 refuses "Bố", the form's default)
  await chooseOption(page, page.locator('#new-guardian-relationship'), 'Mẹ');
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();
  expect(await toasts(page)).toMatch(/Lưu thông tin thành công|thành công/);

  const six = await findStudent(code(6));
  expect(six.residentialArea).toContain('15 Lê Thánh Tôn');
  const one = await findStudent(code(1));
  expect(six.guardians).toHaveLength(1);
  expect(six.guardians[0].guardianId, 'same email: the existing record is reused').toBe(one.guardians[0].guardianId);
});

test('OVR67_01 [SSAWP-152] student form: guardian data that differs from the record with the same email is refused; the stored data saves it', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Thêm học sinh mới/ }).first().click();
  await page.getByPlaceholder('VD: HS2026001').fill(code(7));
  await page.getByPlaceholder('Nguyễn Văn An').fill('Học Sinh Bảy');
  await fillDate(page.locator('#new-student-dob'), '2020-07-10');
  await fillNewStudentGuardian(page, { name: 'Lê Thị Hoa', phone: '0901000007', email: email1 });
  await chooseOption(page, page.locator('#new-guardian-relationship'), 'Mẹ');   // as in the stored record's links (OVR-75)
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();

  // Refused with the stored name; the form stays open with what was typed, and no student is saved
  expect(await toasts(page)).toContain('Email này thuộc về hồ sơ người giám hộ "Phụ Huynh Một".');
  await expect(page.locator('#new-guardian-name')).toHaveValue('Lê Thị Hoa');
  const office = await apiAs('office1');
  const search = await (await office.get(`/api/students?searchTerm=${code(7)}&pageIndex=1&pageSize=5`)).json();
  expect(search.data.items).toHaveLength(0);

  // The stored name with another phone and address is refused too: two parents may have the same name
  await page.locator('#new-guardian-name').fill('Phụ Huynh Một');
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();
  const bothDifferences = page.locator('[role="status"]', { hasText: 'Có 2 lỗi cần sửa' });
  await expect(bothDifferences).toContainText('Số điện thoại khác với hồ sơ đã có của người giám hộ "Phụ Huynh Một" ("0901000001")');
  await expect(bothDifferences).toContainText('Địa chỉ phụ huynh khác với hồ sơ đã có của người giám hộ "Phụ Huynh Một" ("Hà Nội")');

  // The same family: the stored data is accepted and the record is shared
  await page.locator('#new-guardian-phone').fill('0901000001');
  await page.locator('#new-guardian-address').fill(ADDRESS);
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();
  await expect(page).toHaveURL(/\/students$/);
  const seven = await findStudent(code(7));
  const one = await findStudent(code(1));
  expect(seven.guardians[0].guardianId).toBe(one.guardians[0].guardianId);
});

test('OVR75_01 student form: the Mother of other students cannot be this student\'s Father; Người giám hộ is saved', async ({ page }) => {
  // "Phụ Huynh Một" (email1) is "Mẹ" of code(1) and code(2) from the import above
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Thêm học sinh mới/ }).first().click();
  await page.getByPlaceholder('VD: HS2026001').fill(code(8));
  await page.getByPlaceholder('Nguyễn Văn An').fill('Học Sinh Tám');
  await fillDate(page.locator('#new-student-dob'), '2020-08-10');
  await fillNewStudentGuardian(page, { name: 'Phụ Huynh Một', phone: '0901000001', email: email1, address: ADDRESS });
  // The form's relationship starts at "Bố"
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();

  const refusal = await toasts(page);
  expect(refusal).toContain('Người giám hộ "Phụ Huynh Một" được ghi là Mẹ của học sinh Học Sinh');
  expect(refusal).toContain('nên không thể là Bố của học sinh này: một người không thể vừa là Bố vừa là Mẹ.');
  expect(refusal).not.toContain('{');
  const office = await apiAs('office1');
  const search = await (await office.get(`/api/students?searchTerm=${code(8)}&pageIndex=1&pageSize=5`)).json();
  expect(search.data.items, 'nothing is saved').toHaveLength(0);

  // A mother may also be another child's legal guardian
  await chooseOption(page, page.locator('#new-guardian-relationship'), 'Người giám hộ');
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();
  await expect(page).toHaveURL(/\/students$/);
  const eight = await findStudent(code(8));
  const one = await findStudent(code(1));
  expect(eight.guardians[0].guardianId, 'the record is shared').toBe(one.guardians[0].guardianId);
});

async function openStudentDetail(page: Page, studentCode: string) {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByPlaceholder('Tìm theo Mã học sinh hoặc Họ tên...').fill(studentCode);
  await page.getByRole('button', { name: 'Lọc kết quả' }).click();                 // the list filters on this button
  const row = page.locator('tbody tr', { hasText: studentCode });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: /Chi tiết/ }).click();
  const section = page.getByLabel('Người giám hộ');
  await expect(section).toBeVisible();
  return section;
}

test('GR152_05 [SSAWP-152] UC-10: add a guardian record, make it primary, unlink the other (BR-12, BR-13)', async ({ page }) => {
  test.skip(true, 'blocked: the app links one guardian per student ("Người giám hộ n/1"); several guardians per student (BR-12, OVR-12) is an open decision');
  const section = await openStudentDetail(page, code(1));
  await expect(section.locator('.guardian-item', { hasText: 'Phụ Huynh Một' })).toContainText('Liên hệ chính');

  await section.locator('#btn-add-guardian').click();
  await section.getByRole('button', { name: /Tạo hồ sơ mới/ }).click();
  await section.locator('#new-guardian-name').fill('Phụ Huynh Hai');
  await section.locator('#new-guardian-email').fill(email2);
  await section.locator('#new-guardian-address').fill('20 Lý Thường Kiệt, Hà Nội');   // OVR-15
  await chooseOption(page, section.getByRole('combobox', { name: 'Quan hệ với học sinh' }), 'Bố');   // CustomSelect
  await section.locator('#btn-link-guardian').click();
  expect(await toasts(page)).toContain('Lưu thông tin thành công.');                 // MSG08
  const second = section.locator('.guardian-item', { hasText: 'Phụ Huynh Hai' });
  await expect(second).toContainText('Chưa có tài khoản');
  await expect(second).not.toContainText('Liên hệ chính');

  // E1: the primary guardian of an active student cannot be removed
  page.once('dialog', (d) => d.accept());
  await section.getByRole('button', { name: 'Gỡ liên kết Phụ Huynh Một' }).click();
  expect(await toasts(page)).toContain('Không thể gỡ người giám hộ chính');

  await second.getByRole('button', { name: /Đặt làm liên hệ chính/ }).click();
  await expect(second).toContainText('Liên hệ chính');
  page.once('dialog', (d) => d.accept());
  await section.getByRole('button', { name: 'Gỡ liên kết Phụ Huynh Một' }).click();
  await expect(section.locator('.guardian-item', { hasText: 'Phụ Huynh Một' })).toHaveCount(0);

  const one = await findStudent(code(1));
  expect(one.guardians).toHaveLength(1);
  expect(one.guardians[0].email).toBe(email2);
  const office = await apiAs('office1');
  const kept = (await (await office.get(`/api/students/guardian-records?search=${email1}`)).json()).data as any[];
  expect(kept, 'A1: unlinking keeps the guardian record').toHaveLength(1);
});

test('GR152_06 [SSAWP-152] UC-10: link an existing record found by search; teachers cannot manage guardians', async ({ page, openAs }) => {
  test.skip(true, 'blocked: the app links one guardian per student ("Người giám hộ n/1"); several guardians per student (BR-12, OVR-12) is an open decision');
  const section = await openStudentDetail(page, code(3));
  await section.locator('#btn-add-guardian').click();
  await section.locator('#guardian-search').fill(email2);
  await section.getByRole('button', { name: 'Tìm', exact: true }).click();
  await section.getByRole('radio').first().check();
  await section.locator('#btn-link-guardian').click();
  await expect(section.locator('.guardian-item', { hasText: 'Phụ Huynh Hai' })).toBeVisible();

  const teacher = await apiAs('teacher1');
  const three = await findStudent(code(3));
  const res = await teacher.post(`/api/students/${three.id}/guardians`, { data: { guardianId: three.guardians[0].guardianId, relationship: 3 } });
  expect(res.status(), 'only Office Staff / Admin').toBe(403);
  void openAs;
});
