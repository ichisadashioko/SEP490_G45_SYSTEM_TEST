// The update-students import changes the student and the primary guardian:
// - UC-09 A6 (BR-13, BR-68, BR-69, BR-77, BR-79; MSG336, MSG337): a row of the update dialog changes the student and the
//   primary guardian; the preview shows each change as old → new and notes a record shared by siblings; a sibling
//   contradiction and a staff email refuse the file; a guardian changed in SAWP after its import (MSG336) and a changed
//   guardian name (MSG337) are acknowledged before confirming; the audit log keeps the old and new values.
// - A guardian with a Parent account: the changed phone number reaches the account, so the Parent sees it and the
//   Parent's next profile save keeps it (UC-09 A6, UC-11).
// No Jira issue covers this flow.
//
// Every run uses its own student codes and guardian email, and deletes its students at the end (UC-08 A2). The students
// are created through the import API, which records them as imported (needed for MSG336); the later correction is made
// through the guardian API. The audit log is read through the API (it is not shown to Office Staff).
import type { APIRequestContext, Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { rowMessagesText } from '../lib/import-groups';
import { expectNoSidewaysScroll, expectReadable, login, note } from '../lib/ui';
import { apiAs, loginName, PASSWORD } from '../lib/api';
import { waitForLink } from '../lib/mailhog';
import { buildXlsx } from '../lib/xlsx';
import { apiNow } from '../lib/data';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36).toUpperCase();
const FIRST_CODE = `HS${run}U1`;
const SECOND_CODE = `HS${run}U2`;
const GUARDIAN_EMAIL = `ph.${run.toLowerCase()}@example.com`;
const ADDRESS = '12 Phố Huế, Hà Nội';

const MSG337 = 'Đổi họ tên người giám hộ chỉ để sửa lỗi chính tả hoặc gõ nhầm; người giám hộ khác thì liên kết ở mục Người giám hộ.';
const MSG336_PATTERN = /Hồ sơ đã được .+ sửa ngày \d{2}\/\d{2}\/\d{4}, sau lần nhập trước; tệp có thể là dữ liệu cũ\./;

const HEADER = ['Mã học sinh', 'Họ và tên', 'Ngày sinh', 'Giới tính', 'Họ tên phụ huynh', 'SĐT phụ huynh', 'Quan hệ',
  'Email phụ huynh', 'Địa chỉ thường trú'];

/** A row of an update file: the code and only the cells that are filled. */
function updateRow(code: string, cells: { guardianName?: string; phone?: string; email?: string }) {
  return [code, '', '', '', cells.guardianName ?? '', cells.phone ?? '', '', cells.email ?? '', ''];
}

let office: APIRequestContext;
const createdStudentIds: number[] = [];
let guardianId = 0;

async function studentIdOf(code: string): Promise<number> {
  const body = await (await office.get(`/api/students?searchTerm=${code}&pageIndex=1&pageSize=5`)).json();
  const found = (body.data?.items ?? []).find((s: { studentCode: string }) => s.studentCode === code);
  expect(found, `student ${code}`).toBeTruthy();
  return found.id;
}

async function guardianOf(studentId: number) {
  const body = await (await office.get(`/api/students/${studentId}`)).json();
  return body.data.guardians[0] as { guardianId: number; fullName: string; phoneNumber: string };
}

/** A complete row of a new-students file, for the guardian checks of a new import. */
function newStudentRow(code: string, guardianName: string, email: string, phone = '0912345678') {
  const birthDate = `01/03/${apiNow().getFullYear() - 7}`;
  return [code, 'Nguyễn Văn Kiểm', birthDate, 'Nam', guardianName, phone, 'Bố', email, ADDRESS];
}

/** Uploads a new-students file and waits for the preview. Nothing is saved without the confirm button. */
async function uploadNewFile(page: Page, rows: string[][]) {
  await page.goto('/students');
  await page.getByRole('button', { name: /Nhập Excel/ }).click();
  await page.getByRole('radio', { name: /Chỉ thêm mới/ }).check();
  await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles({
    name: `new_${run}.xlsx`, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: buildXlsx([HEADER, ...rows]),
  });
  await expect(page.locator('table.data-table', { hasText: 'Hồ sơ phụ huynh' })).toBeVisible();
}

async function uploadUpdateFile(page: Page, rows: string[][]) {
  await page.goto('/students');
  await page.getByRole('button', { name: /Nhập Excel/ }).click();
  await page.getByRole('radio', { name: /Chỉ cập nhật/ }).check();
  await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles({
    name: `update_${run}.xlsx`, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: buildXlsx([HEADER, ...rows]),
  });
  await expect(page.locator('table.data-table', { hasText: 'Hồ sơ phụ huynh' })).toBeVisible();
}

// Every message of the row of a student code, from the grouped boxes of the preview
const messagesOf = (page: Page, code: string) => rowMessagesText(page, code);

test.beforeAll(async () => {
  office = await apiAs('office1');
  const birthDate = `${apiNow().getFullYear() - 7}-03-01`;
  const newRow = (rowNumber: number, code: string) => ({
    rowNumber, studentCode: code, fullName: 'Nguyễn Văn Kiểm', dateOfBirth: birthDate, gender: 'Nam',
    residentialArea: ADDRESS, guardianName: 'Trần Văn Bố', guardianPhone: '0912345678', guardianEmail: GUARDIAN_EMAIL,
    relationship: 'Bố',
  });
  // Two siblings who share one guardian record
  const response = await office.post('/api/students/import/confirm', {
    data: { mode: 'New', ageWarningsAcknowledged: true, validRows: [newRow(2, FIRST_CODE), newRow(3, SECOND_CODE)] },
  });
  expect(response.status(), await response.text()).toBe(200);
  createdStudentIds.push(await studentIdOf(FIRST_CODE), await studentIdOf(SECOND_CODE));
  guardianId = (await guardianOf(createdStudentIds[0])).guardianId;
});

test.afterAll(async () => {
  for (const id of createdStudentIds) {
    await office.delete(`/api/students/${id}`);
  }
});

test('UC09A6_01 BR-68: siblings changed differently, and a staff email, refuse the file', async ({ page }) => {
  await login(page, 'office1');
  await uploadUpdateFile(page, [
    updateRow(FIRST_CODE, { phone: '0987654321', email: loginName('office1') }),
    updateRow(SECOND_CODE, { phone: '0987654322' }),
  ]);

  await expect.poll(() => messagesOf(page, FIRST_CODE)).toContain('tài khoản nhân sự');
  await expect.poll(() => messagesOf(page, FIRST_CODE)).toContain('khác với row 3');
  await expect.poll(() => messagesOf(page, SECOND_CODE)).toContain('khác với row 2');
  await expect(page.getByRole('button', { name: /Xác nhận cập nhật/ })).toBeDisabled();
  expect((await guardianOf(createdStudentIds[0])).phoneNumber).toBe('0912345678');
});

test('UC09A6_04: a sibling row that repeats the stored phone contradicts a new one', async ({ page }) => {
  await login(page, 'office1');
  await uploadUpdateFile(page, [
    updateRow(FIRST_CODE, { phone: '0987654321' }),
    updateRow(SECOND_CODE, { phone: '0912345678' }),
  ]);

  await expect.poll(() => messagesOf(page, FIRST_CODE)).toContain('khác với row 3');
  await expect.poll(() => messagesOf(page, SECOND_CODE)).toContain('khác với row 2');
  await expect(page.getByRole('button', { name: /Xác nhận cập nhật/ })).toBeDisabled();
});

test('UC09A6_02 MSG337, MSG336: the guardian is updated only after the warnings are acknowledged, and audited', async ({ page }) => {
  // Office Staff correct the phone number after the import: an older file would undo it
  const correction = await office.put(`/api/students/guardians/${guardianId}`, {
    data: { fullName: 'Trần Văn Bố', phoneNumber: '0911111111', email: GUARDIAN_EMAIL, address: ADDRESS },
  });
  expect(correction.status(), await correction.text()).toBe(200);
  note(test, 'method: API', 'the correction after the import is made through the guardian API');

  await login(page, 'office1');
  await uploadUpdateFile(page, [updateRow(FIRST_CODE, { guardianName: 'Trần Văn Bốn', phone: '0987654321' })]);

  await expect.poll(() => messagesOf(page, FIRST_CODE)).toContain('0911111111 → 0987654321');
  await expect.poll(() => messagesOf(page, FIRST_CODE)).toContain('Trần Văn Bố → Trần Văn Bốn');
  await expect.poll(() => messagesOf(page, FIRST_CODE)).toContain('dùng chung cho 2 học sinh');
  await expect.poll(() => messagesOf(page, FIRST_CODE)).toContain(MSG337);
  await expect.poll(() => messagesOf(page, FIRST_CODE)).toMatch(MSG336_PATTERN);

  // UI guideline: the preview with its warnings and tick box, on the smallest desktop screen
  await page.setViewportSize({ width: 1024, height: 768 });
  await expectReadable(page);
  await expectNoSidewaysScroll(page);

  const confirm = page.getByRole('button', { name: 'Xác nhận cập nhật 1 học sinh' });
  await expect(confirm).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Tôi đã kiểm tra 2 cảnh báo về hồ sơ sẽ được sửa.' }).check();
  await confirm.click();
  await expect(page.getByText('Hồ sơ phụ huynh đã cập nhật: 1')).toBeVisible();
  await expectReadable(page);
  await expectNoSidewaysScroll(page);

  // Both siblings see the changed record
  const sibling = await guardianOf(createdStudentIds[1]);
  expect(sibling.fullName).toBe('Trần Văn Bốn');
  expect(sibling.phoneNumber).toBe('0987654321');

  note(test, 'method: API', 'audit entry read through the API');
  const response = await office.get('/api/system/audit-logs', {
    params: { pageSize: 20, action: 'GUARDIAN_CONTACT_UPDATE', search: GUARDIAN_EMAIL },
  });
  const entries = ((await response.json()).data.items as { oldValues?: string; newValues?: string }[])
    .filter((entry) => entry.newValues?.includes('0987654321'));
  expect(entries).toHaveLength(1);
  expect(entries[0].oldValues).toContain('0911111111');
});

test('UC09A6_03: the same file again changes nothing', async ({ page }) => {
  await login(page, 'office1');
  await uploadUpdateFile(page, [updateRow(FIRST_CODE, { guardianName: 'Trần Văn Bốn', phone: '0987654321' })]);

  await expect(page.locator('table.data-table tbody tr', { hasText: FIRST_CODE })).toContainText('Không đổi');
  await expect(page.getByTestId('import-record-warnings-acknowledged')).toHaveCount(0);
});

test('UC09_NEW_01: siblings with different guardian data refuse a new-students file', async ({ page }) => {
  const email = `moi.${run.toLowerCase()}@example.com`;
  await login(page, 'office1');
  await uploadNewFile(page, [
    newStudentRow(`HS${run}N1`, 'Lê Văn Hai', email),
    newStudentRow(`HS${run}N2`, 'Lê Văn Ba', email),
  ]);

  await expect.poll(() => messagesOf(page, `HS${run}N1`)).toContain('khác với row 3');
  await expect.poll(() => messagesOf(page, `HS${run}N2`)).toContain('khác với row 2');
  await expect(page.getByRole('button', { name: /Xác nhận/ })).toBeDisabled();
  await expect(page.getByTestId('import-guardian-summary')).toHaveCount(0);
});

test('UC09_NEW_02: the preview says how many guardian records will be created', async ({ page }) => {
  const shared = `chung.${run.toLowerCase()}@example.com`;
  await login(page, 'office1');
  // two siblings share a new record, one more student has their own, one uses the record of the first tests' guardian
  await uploadNewFile(page, [
    newStudentRow(`HS${run}N3`, 'Lê Văn Hai', shared),
    newStudentRow(`HS${run}N4`, 'Lê Văn Hai', shared),
    newStudentRow(`HS${run}N5`, 'Lê Văn Tư', `rieng.${run.toLowerCase()}@example.com`),
    newStudentRow(`HS${run}N6`, 'Trần Văn Bốn', GUARDIAN_EMAIL, '0987654321'),
  ]);

  await expect(page.getByTestId('import-guardian-summary'))
    .toHaveText('Hồ sơ phụ huynh: sẽ tạo 2 hồ sơ mới cho 4 học sinh, dùng lại 1 hồ sơ có sẵn.');
  await page.setViewportSize({ width: 1024, height: 768 });
  await expectReadable(page);
  await expectNoSidewaysScroll(page);
});

test('OVR67_02: a new-students row that differs from the stored guardian refuses the file', async ({ page }) => {
  // The stored guardian is Trần Văn Bốn, 0987654321. Each file has one such row and one valid row.
  const validRow = newStudentRow(`HS${run}N7`, 'Lê Văn Năm', `nam.${run.toLowerCase()}@example.com`);
  await login(page, 'office1');

  await uploadNewFile(page, [validRow, newStudentRow(`HS${run}N8`, 'Lê Thị Hoa', GUARDIAN_EMAIL, '0987654321')]);
  await expect.poll(() => messagesOf(page, `HS${run}N8`)).toContain('Email này thuộc về hồ sơ người giám hộ "Trần Văn Bốn"');
  await expect(page.getByRole('button', { name: /Xác nhận/ })).toBeDisabled();

  // Two parents with the same name: the other phone number shows that it is not the same person
  await uploadNewFile(page, [validRow, newStudentRow(`HS${run}N8`, 'Trần Văn Bốn', GUARDIAN_EMAIL, '0922222222')]);
  await expect.poll(() => messagesOf(page, `HS${run}N8`)).toContain('SĐT phụ huynh khác với hồ sơ đã có của người giám hộ "Trần Văn Bốn" ("0987654321")');
  await expect(page.getByRole('button', { name: /Xác nhận/ })).toBeDisabled();
});

test('UC09A6_05, UC-11: a changed name and phone reach the Parent account, and the Parent saving their profile keeps them', async ({ page, openAs }) => {
  // The shared guardian of the two siblings gets a Parent account
  note(test, 'method: API', 'the account is created through the API; its holder activates it with the emailed link');
  const since = Date.now() - 5000;
  const created = await office.post('/api/account-requests', { data: { guardianIds: [guardianId] } });
  expect(created.ok(), await created.text()).toBe(true);
  await page.goto(await waitForLink(GUARDIAN_EMAIL, 'activate', since));
  await page.locator('#new-password').fill(PASSWORD);
  await page.locator('#confirm-password').fill(PASSWORD);
  await page.locator('#btn-set-password').click();
  await expect(page.getByText('Đổi mật khẩu thành công.').first()).toBeVisible();

  // Office Staff change the name and the phone number with an update file
  await login(page, 'office1');
  await uploadUpdateFile(page, [updateRow(FIRST_CODE, { guardianName: 'Trần Văn Năm', phone: '0933333333' })]);
  await page.getByTestId('import-record-warnings-acknowledged').check();
  await page.getByRole('button', { name: 'Xác nhận cập nhật 1 học sinh' }).click();
  await expect(page.getByText('Hồ sơ phụ huynh đã cập nhật: 1')).toBeVisible();

  // The Parent sees the new values and saves the profile after changing only the address
  const parentPage = await openAs(GUARDIAN_EMAIL);
  await parentPage.goto('/profile');
  await expect(parentPage.locator('#profile-fullname')).toHaveValue('Trần Văn Năm');
  await expect(parentPage.locator('#profile-phone')).toHaveValue('0933333333');
  await parentPage.locator('#profile-address').fill('25 Phố Huế, Hà Nội');
  const profileSaved = parentPage.waitForResponse((response) =>
    response.url().includes('/api/auth/profile') && response.request().method() === 'PUT');
  await parentPage.locator('form').filter({ has: parentPage.locator('#profile-phone') }).locator('button[type="submit"]').click();
  expect((await profileSaved).status()).toBe(200);

  const afterImport = await guardianOf(createdStudentIds[0]);
  expect(afterImport.fullName).toBe('Trần Văn Năm');
  expect(afterImport.phoneNumber).toBe('0933333333');

  // The guardian form of the student page does the same
  note(test, 'method: API', 'the second correction is made through the API of the guardian form');
  const correction = await office.put(`/api/students/guardians/${guardianId}`, {
    data: { fullName: 'Trần Văn Năm', phoneNumber: '0944444444', email: GUARDIAN_EMAIL, address: ADDRESS },
  });
  expect(correction.status(), await correction.text()).toBe(200);
  await parentPage.reload();
  await expect(parentPage.locator('#profile-phone')).toHaveValue('0944444444');
});
