// OVR-16 (decided 08/12/2026, code/docs/srs-overrides.md): every person name has at least 2 words of Vietnamese letters
// separated by single spaces (apostrophes, hyphens, foreign letters out of scope),
// checked on the composed form (NFC) so a name typed with separate accent marks passes; the error names the first
// character that is not allowed. The rule holds for every person name in SAWP: checked here on the create-student form
// (student and guardian), the staff account form (System Administrator) and the own-profile form; the staff import,
// the guardian contact edit and the first admin from Seed:Admin are covered by unit tests. No Jira issue yet.
// OVR-17 (decided 08/12/2026): each word starts with a capital letter; a wrong name is refused with the suggested form,
// which the form offers under the field and uses only when the user clicks it.
// Every run uses its own student codes, so the spec also passes on a used database.
import type { Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { login, toasts, fillNewStudentGuardian, fillDate } from '../lib/ui';
import { apiAs } from '../lib/api';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36).toUpperCase();
const code = (n: number) => `HS${run}N${n}`;

async function findStudent(studentCode: string) {
  const office = await apiAs('office1');
  const body = await (await office.get(`/api/students?searchTerm=${studentCode}&pageIndex=1&pageSize=5`)).json();
  const found = (body.data.items as any[]).find((s) => s.studentCode === studentCode);
  return found ?? null;
}

async function submitStudent(page: Page, n: number, name: string, guardianName?: string) {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Thêm học sinh mới/ }).first().click();
  await page.getByPlaceholder('VD: HS2026001').fill(code(n));
  await page.getByPlaceholder('Nguyễn Văn An').fill(name);
  await fillDate(page.locator('#new-student-dob'), '2020-03-15');
  await fillNewStudentGuardian(page, { name: guardianName });
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();
  return toasts(page);
}

test('OVR16_01 a name with a letter of another alphabet is refused, naming the letter', async ({ page }) => {
  const shown = await submitStudent(page, 1, 'Müller Hans');
  expect(shown).toContain('chữ cái tiếng Việt');
  expect(shown).toContain("ký tự 'ü' không hợp lệ");
  expect(await findStudent(code(1)), 'nothing is saved').toBeNull();
});

test('OVR16_02 a hyphen is refused, naming it', async ({ page }) => {
  const shown = await submitStudent(page, 2, 'Nguyễn Văn-An');
  expect(shown).toContain("ký tự '-' không hợp lệ");
  expect(await findStudent(code(2))).toBeNull();
});

test('OVR16_03 a Vietnamese name typed with separate accent marks (NFD) is accepted and stored composed (NFC)', async ({ page }) => {
  const decomposed = 'Nguyễn Thị Ánh Tuyết'.normalize('NFD');
  const shown = await submitStudent(page, 3, decomposed);
  expect(shown).toMatch(/thành công/);
  const saved = await findStudent(code(3));
  expect(saved).not.toBeNull();
  expect(saved.fullName, 'stored in the composed form (OVR-16)').toBe('Nguyễn Thị Ánh Tuyết'.normalize('NFC'));
});

test('OVR16_04 a one-word name is refused', async ({ page }) => {
  expect(await submitStudent(page, 4, 'An')).toContain('ít nhất 2 từ');
  expect(await findStudent(code(4))).toBeNull();
});

test('OVR16_05 a one-letter word is fine ("Lê Y")', async ({ page }) => {
  expect(await submitStudent(page, 5, 'Lê Y')).toMatch(/thành công/);
  expect(await findStudent(code(5))).not.toBeNull();
});

test('OVR16_06 an apostrophe is out of scope: the Ê Đê name is refused with it', async ({ page }) => {
  expect(await submitStudent(page, 6, "H'Hen Niê")).toContain("ký tự ''' không hợp lệ");
});

test('OVR16_07 the same Ê Đê name typed without the apostrophe is accepted', async ({ page }) => {
  expect(await submitStudent(page, 7, 'H Hen Niê')).toMatch(/thành công/);
});

test('OVR16_08 a guardian name breaking the rule is refused on the create-student form', async ({ page }) => {
  const shown = await submitStudent(page, 8, 'Nguyễn Văn An', 'Phụ huynh (Trần Văn Nam)');
  expect(shown).toContain('Họ tên phụ huynh');
  expect(shown).toContain("ký tự '(' không hợp lệ");
  expect(await findStudent(code(8)), 'nothing is saved').toBeNull();
});

test('OVR16_09 a staff account name with a role in brackets is refused (System Administrator form)', async ({ page }) => {
  const email = `pw_name_${run.toLowerCase()}@example.test`;
  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  const form = page.locator('form', { hasText: 'Tạo tài khoản mới' });
  await form.getByPlaceholder('Họ và tên *').fill('Cô Phạm Thu Hà (Giáo vụ)');
  await form.getByPlaceholder('Email *').fill(email);
  await form.getByRole('button', { name: 'Tạo tài khoản' }).click();

  expect(await toasts(page)).toContain("ký tự '(' không hợp lệ");
  const admin = await apiAs('admin');
  const body = await (await admin.get(`/api/admin/users?search=${email}&pageIndex=1&pageSize=5`)).json();
  const items = (body.data?.items ?? []) as any[];
  expect(items.filter((u) => u.email === email), 'no account is created').toHaveLength(0);
});

test('OVR16_10 the own-profile form refuses a one-word name and keeps the stored name', async ({ page }) => {
  const teacher = await apiAs('teacher1');
  const before = (await (await teacher.get('/api/auth/profile')).json()).data.fullName;

  await login(page, 'teacher1');
  await page.goto('/profile');
  await page.locator('#profile-fullname').fill('Hương');
  await page.getByRole('button', { name: /Lưu thay đổi/ }).click();

  // The reason is shown under the name box
  await expect(page.locator('#profile-fullname-error')).toContainText('ít nhất 2 từ');
  const after = (await (await teacher.get('/api/auth/profile')).json()).data.fullName;
  expect(after, 'the stored name is unchanged').toBe(before);
});

test('OVR17_01 a lower-case student name is refused; the form offers the capitalised form and saves it only once accepted', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Thêm học sinh mới/ }).first().click();
  await page.getByPlaceholder('VD: HS2026001').fill(code(11));
  const nameField = page.getByPlaceholder('Nguyễn Văn An');
  await nameField.fill('nguyễn văn an');
  await fillDate(page.locator('#new-student-dob'), '2020-03-15');
  await fillNewStudentGuardian(page);

  const acceptButton = page.getByRole('button', { name: 'Dùng “Nguyễn Văn An”' });
  await expect(acceptButton, 'the suggestion is offered under the field').toBeVisible();
  await expect(nameField, 'nothing is changed by itself').toHaveValue('nguyễn văn an');

  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();
  const refused = await toasts(page);
  expect(refused).toContain('viết hoa chữ cái đầu của mỗi từ');
  expect(refused).toContain('gợi ý: Nguyễn Văn An');
  expect(await findStudent(code(11)), 'nothing is saved before the suggestion is accepted').toBeNull();

  await acceptButton.click();
  await expect(nameField).toHaveValue('Nguyễn Văn An');
  await expect(acceptButton, 'the hint disappears once the name is right').toHaveCount(0);
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();
  expect(await toasts(page)).toMatch(/thành công/);
  const saved = await findStudent(code(11));
  expect(saved?.fullName).toBe('Nguyễn Văn An');
});

test('OVR17_02 an all-capitals name on the profile page is refused with the suggestion; the stored name is kept', async ({ page }) => {
  const teacher = await apiAs('teacher1');
  const before = (await (await teacher.get('/api/auth/profile')).json()).data.fullName;

  await login(page, 'teacher1');
  await page.goto('/profile');
  await page.locator('#profile-fullname').fill('NGUYỄN MAI HƯƠNG');
  await expect(page.getByRole('button', { name: 'Dùng “Nguyễn Mai Hương”' })).toBeVisible();
  await page.getByRole('button', { name: /Lưu thay đổi/ }).click();

  // The reason, with the suggestion, is shown under the name box
  await expect(page.locator('#profile-fullname-error')).toContainText('gợi ý: Nguyễn Mai Hương');
  const after = (await (await teacher.get('/api/auth/profile')).json()).data.fullName;
  expect(after, 'the stored name is unchanged').toBe(before);
});

test('OVR17_03 the API refuses a guardian name in the wrong letter case, with the suggestion (checks the backend directly)', async () => {
  const office = await apiAs('office1');
  const response = await office.post('/api/students', {
    data: {
      studentCode: code(12), fullName: 'Nguyễn Văn Bình', dateOfBirth: '2020-03-15', gender: 'Nam',
      initialGuardian: { fullName: 'trần thị mai', phoneNumber: '0912345678', address: '12 Phố Huế, Hà Nội', relationship: 2 },
    },
  });
  const body = await response.json();
  expect(body.success).toBe(false);
  expect(JSON.stringify(body.errors)).toContain('gợi ý: Trần Thị Mai');
  expect(await findStudent(code(12))).toBeNull();
});
