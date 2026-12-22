// OVR-09 (BR-01): users sign in with their email address; the username is removed everywhere. No Jira issue.
//   OVR09_01  the login API takes { email, password }; a request with only a username is refused; no username comes back
//   OVR09_02  the System Administrator's account form has no username field; the account list shows the email address
//   OVR09_03  the staff import template has no "Tên đăng nhập" column; a file in the old layout is refused by the header check
// Every run uses its own emails, so the spec also passes on a used database.
import { request } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { login } from '../lib/ui';
import { API, PASSWORD, apiAs } from '../lib/api';
import { buildXlsx, xlsxText } from '../lib/xlsx';

const run = Date.now().toString(36).toLowerCase();

test('OVR09_01 the login API signs in by email only and returns no username', async () => {
  const anon = await request.newContext({ baseURL: API });

  const byEmail = await anon.post('/api/Auth/login', { data: { email: 'admin@sawp.edu.vn', password: PASSWORD } });
  expect(byEmail.status()).toBe(200);
  const signedIn = (await byEmail.json()).data;
  expect(signedIn.email).toBe('admin@sawp.edu.vn');
  expect(signedIn).not.toHaveProperty('username');

  // A client that still sends the old field is refused: the email address is required
  const byUsername = await anon.post('/api/Auth/login', { data: { username: 'admin', password: PASSWORD } });
  expect(byUsername.ok()).toBe(false);

  const admin = await apiAs('admin');
  const me = (await (await admin.get('/api/auth/me')).json()).data;
  expect(me.email).toBe('admin@sawp.edu.vn');
  expect(me).not.toHaveProperty('username');
  const profile = (await (await admin.get('/api/auth/profile')).json()).data;
  expect(profile).not.toHaveProperty('username');
  await anon.dispose();
});

test('OVR09_02 the new-account form has no username field; the account list shows the email address', async ({ page }) => {
  const email = `pw_ovr09_${run}@example.test`;
  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  const form = page.locator('form', { hasText: 'Tạo tài khoản mới' });
  await expect(form.getByPlaceholder('Tên đăng nhập *')).toHaveCount(0);
  await form.getByPlaceholder('Họ và tên *').fill('Đỗ Văn Thư');
  await form.getByPlaceholder('Email *').fill(email);
  // OVR-66: a Teacher account needs a staff code; the form's role may default to Teacher
  await form.getByLabel('Mã nhân viên').fill(`GVOVR09${run}`.toUpperCase());
  await form.getByRole('button', { name: 'Tạo tài khoản' }).click();

  await page.getByPlaceholder('Tìm theo họ tên, email, SĐT...').fill(email);
  const row = page.locator('tbody tr', { hasText: email });
  await expect(row).toBeVisible();
  await expect(row).toContainText('Đỗ Văn Thư');
  await expect(row).not.toContainText('@pw_ovr09', { useInnerText: true }); // no "@username" handle under the name
});

test('OVR09_03 the staff template has no username column, and a file in the old layout is refused by the header check', async ({ page }) => {
  const admin = await apiAs('admin');
  const template = await admin.get('/api/admin/staff/import/template');
  expect(template.ok()).toBe(true);
  const templateText = xlsxText(Buffer.from(await template.body()));
  expect(templateText).toContain('Họ và tên (*)');
  expect(templateText).not.toContain('Tên đăng nhập');

  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: /Nhập Nhân sự/ }).click();
  const oldLayout = buildXlsx([
    ['Tên đăng nhập (*)', 'Họ và tên (*)', 'Email (*)', 'SĐT (10 số)', 'Vai trò (*)', 'Mã nhân viên', 'Chức vụ', 'Tổ / Bộ phận'],
    [`nv${run}`, 'Nguyễn Văn Cũ', `nv${run}@truong.edu.vn`, '', 'Giáo viên', '', '', ''],
  ]);
  await page.getByLabel('Excel file nhân sự').setInputFiles({
    name: `staff_old_${run}.xlsx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: oldLayout,
  });

  const fileErrors = page.getByTestId('import-file-errors');
  // Earlier templates are not recognised: the header check names column A, like any wrong file
  await expect(fileErrors).toContainText('Column A');
  await expect(fileErrors).toContainText('Tên đăng nhập');
  await expect(fileErrors).not.toContainText('mẫu cũ');
  await expect(page.getByRole('table', { name: 'Xem trước Excel file nhân sự' })).toHaveCount(0);
});
