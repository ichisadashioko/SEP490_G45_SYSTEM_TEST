// Jira SSAWP-339 - sign-ins are written to the audit log (UC-58 view audit log; BR-01 sign-in).
//   AUD339_01  a refused sign-in with an unknown email is logged as "Đăng nhập thất bại", with no signed-in user,
//              the typed email and the reason; the System Administrator finds it on the audit log page
//   AUD339_02  a successful sign-in is logged as "Đăng nhập hệ thống" under the account that signed in
//   AUD339_03  a value typed into the email field that is no email address (e.g. a password) is never stored
//   AUD339_04  a refused own password change (wrong current password) is logged under the signed-in user (UC-04)
//   AUD339_05  a "forgot password" request is logged with the typed email and the result; the answer is still MSG56 (UC-66)
//   AUD339_06  a refused link is logged with the reason; the link value itself is never stored (UC-66 E3)
// Every run uses its own emails, so the spec also passes on a used database.
import { request } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { login, toasts } from '../lib/ui';
import { API, apiAs } from '../lib/api';

const MSG02 = 'Email hoặc mật khẩu không chính xác.';

const run = Date.now().toString(36).toLowerCase();

// Allowed clock difference between the test machine and the API
const ONE_MINUTE_MS = 60_000;

// The API sends UTC times, sometimes without the "Z" suffix; read them as UTC either way
function utcTime(timestamp: string): number {
  let text = timestamp;
  if (!text.endsWith('Z')) {
    text = text + 'Z';
  }
  return new Date(text).getTime();
}

async function auditEntries(action: string, search: string): Promise<any[]> {
  const admin = await apiAs('admin');
  const response = await admin.get('/api/system/audit-logs', { params: { pageSize: 50, action, search } });
  return (await response.json()).data.items as any[];
}

test('AUD339_01 [SSAWP-339] a refused sign-in is logged with the typed email and the reason (UC-58, BR-01)', async ({ page }) => {
  const unknownEmail = `nobody_aud_${run}@example.test`;
  await page.goto('/login');
  await page.locator('input').first().fill(unknownEmail);
  await page.locator('input[type="password"]').fill('Wrong@12345');
  await page.locator('button[type="submit"]').click();
  expect(await toasts(page)).toContain(MSG02);

  const entries = await auditEntries('USER_LOGIN_FAILED', unknownEmail);
  expect(entries, 'one entry for the refused sign-in').toHaveLength(1);
  expect(entries[0].userId ?? null, 'nobody was signed in').toBeNull();
  expect(entries[0].newValues).toContain('UnknownEmail');

  await login(page, 'admin');
  await page.goto('/system/audit-logs');
  const search = page.getByPlaceholder('Tìm theo tên người thực hiện, nội dung...');
  await search.fill(unknownEmail);
  await search.press('Enter');
  const row = page.locator('tbody tr', { hasText: 'Đăng nhập thất bại' });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Người dùng chưa đăng nhập');
  await row.getByRole('button', { name: 'Xem chi tiết' }).click();
  await expect(page.getByText(unknownEmail).first()).toBeVisible();
  await expect(page.getByText('Email không thuộc tài khoản nào')).toBeVisible();
});

test('AUD339_02 [SSAWP-339] a successful sign-in is logged under the account that signed in (UC-58, BR-01)', async ({ page }) => {
  const before = new Date();
  await login(page, 'admin');
  // The action filter matches by "contains", so USER_LOGIN also brings USER_LOGIN_FAILED: keep the successes only
  const entries = (await auditEntries('USER_LOGIN', 'admin@sawp.edu.vn')).filter((entry) => entry.action === 'USER_LOGIN');
  const recent = [];
  for (const entry of entries) {
    if (utcTime(entry.timestamp) >= before.getTime() - ONE_MINUTE_MS) {
      recent.push(entry);
    }
  }
  expect(recent.length, 'the sign-in just made is in the log').toBeGreaterThan(0);
  expect(recent[0].userEmail).toBe('admin@sawp.edu.vn');
});

test('AUD339_03 [SSAWP-339] a value in the email field that is no email address is never stored (BR-01)', async () => {
  const notAnEmail = `Secret${run}Pass`;
  const anon = await request.newContext({ baseURL: API });
  const response = await anon.post('/api/Auth/login', { data: { email: notAnEmail, password: 'Wrong@12345' } });
  expect(response.ok()).toBe(false);
  await anon.dispose();

  const admin = await apiAs('admin');
  const latest = (await (await admin.get('/api/system/audit-logs', { params: { pageSize: 20, action: 'USER_LOGIN_FAILED' } })).json()).data.items as any[];
  expect(latest.length).toBeGreaterThan(0);
  for (const entry of latest) {
    expect(JSON.stringify(entry)).not.toContain(notAnEmail);
  }
});

// The entries of one action written since a given time (the newest first)
async function entriesSince(action: string, since: Date, search?: string): Promise<any[]> {
  const found = [];
  for (const entry of await auditEntries(action, search ?? '')) {
    if (entry.action === action && utcTime(entry.timestamp) >= since.getTime() - ONE_MINUTE_MS) {
      found.push(entry);
    }
  }
  return found;
}

test('AUD339_04 [SSAWP-339] a wrong current password on the change-password form is logged (UC-04, BR-01)', async ({ page }) => {
  const before = new Date();
  await login(page, 'teacher1');
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Đổi mật khẩu tài khoản' }).click();
  await page.locator('#cur-pass').fill('Guess@12345');
  await page.locator('#new-pass').fill('NewPassword@456');
  await page.locator('#cfm-pass').fill('NewPassword@456');
  await page.locator('form button[type="submit"]').last().click();
  expect(await toasts(page)).toContain(MSG02);

  const entries = await entriesSince('USER_CHANGE_PASSWORD_FAILED', before, 'teacher1@sawp.edu.vn');
  expect(entries.length, 'the refused change is in the log').toBeGreaterThan(0);
  expect(entries[0].userEmail, 'logged under the signed-in user').toBe('teacher1@sawp.edu.vn');
  expect(entries[0].newValues).toContain('WrongCurrentPassword');
});

test('AUD339_05 [SSAWP-339] a "forgot password" request is logged with the email and the result (UC-66)', async ({ page }) => {
  const unknownEmail = `nobody_link_${run}@example.test`;
  await page.goto('/login');
  await page.locator('#link-forgot-password').click();
  await page.locator('#forgot-email').fill(unknownEmail);
  await page.locator('#btn-forgot-submit').click();
  expect(await toasts(page), 'the answer does not tell that the email is unknown').toContain('Nếu địa chỉ email đã được đăng ký');

  const entries = await auditEntries('USER_PASSWORD_LINK_REQUEST', unknownEmail);
  expect(entries).toHaveLength(1);
  expect(entries[0].userId ?? null, 'nobody was signed in').toBeNull();
  expect(entries[0].newValues).toContain('NoAccount');

  await login(page, 'admin');
  await page.goto('/system/audit-logs');
  const search = page.getByPlaceholder('Tìm theo tên người thực hiện, nội dung...');
  await search.fill(unknownEmail);
  await search.press('Enter');
  const row = page.locator('tbody tr', { hasText: 'Yêu cầu liên kết đặt mật khẩu' });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Người dùng chưa đăng nhập');
});

test('AUD339_06 [SSAWP-339] a refused link is logged with the reason, never with its value (UC-66 E3)', async ({ page }) => {
  const before = new Date();
  const madeUpLink = `pwmadeup${run}`;
  await page.goto(`/reset-password?token=${madeUpLink}`);
  await expect(page.getByText('Liên kết không hợp lệ hoặc đã hết hạn').first()).toBeVisible();

  const entries = await entriesSince('USER_LINK_REJECTED', before);
  expect(entries.length, 'the refused link is in the log').toBeGreaterThan(0);
  const opened = entries.filter((entry) => entry.newValues.includes('UnknownLink') && entry.newValues.includes('Open'));
  expect(opened.length).toBeGreaterThan(0);
  for (const entry of entries) {
    expect(JSON.stringify(entry)).not.toContain(madeUpLink);
  }
});
