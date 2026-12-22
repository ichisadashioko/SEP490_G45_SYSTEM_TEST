// Jira SSAWP-98 - activation and password recovery by emailed link, and ended sessions.
// Updated SRS: UC-66 (N1, A3, A4, E3, E5), UC-53 (step 5, A3), BR-02, BR-03, BR-04, BR-48, BR-63;
// MSG02, MSG03, MSG04, MSG38, MSG46, MSG56, MSG57, MSG58.
// BR-01: the password is checked before the account status, so a caller without the password never learns that an
// account exists or that it is not active (ACC98_08).
//
// Needs MailHog running natively on :1025 (SMTP) / :8025 (web API), as in appsettings.Development.json.
// Every run creates its own staff account (unique email), so the spec also passes on a used database.
import { request, type Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { confirmDialog, login, toasts } from '../lib/ui';
import { apiAs, API } from '../lib/api';
import { messagesTo, waitForLink } from '../lib/mailhog';

const MSG = {
  MSG02: 'Email hoặc mật khẩu không chính xác.',
  MSG03: 'Tài khoản hiện không hoạt động. Vui lòng liên hệ quản trị viên.',
  MSG04: 'Mật khẩu mới chưa đáp ứng yêu cầu hoặc xác nhận mật khẩu không khớp.',
  MSG38: 'Tạo tài khoản người dùng thành công.',
  MSG46: 'Đổi mật khẩu thành công.',
  MSG56: 'Nếu địa chỉ email đã được đăng ký, một đường liên kết sẽ được gửi đến hộp thư của bạn. Vui lòng kiểm tra email.',
  MSG57: 'Liên kết không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.',
  MSG58: 'Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau ít phút.',
};

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36);
// A valid person name (OVR-16, OVR-17)
const staff = { email: `pw98_${run}@example.test`, fullName: 'Lê Văn Kiểm', staffCode: `GV${run}`.toUpperCase() };
const FIRST_PASSWORD = 'First@12345';
const RECOVERED_PASSWORD = 'Recovered@123';
let activationLink = '';

async function requestLink(page: Page, email: string) {
  await page.goto('/login');
  await page.locator('#link-forgot-password').click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.locator('#forgot-email').fill(email);
  await page.locator('#btn-forgot-submit').click();
}

async function setPassword(page: Page, link: string, password: string, confirm = password) {
  await page.goto(link);
  await page.locator('#new-password').fill(password);
  await page.locator('#confirm-password').fill(confirm);
  await page.locator('#btn-set-password').click();
}

async function adminUserRow(page: Page) {
  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByPlaceholder('Tìm theo họ tên, email, SĐT...').fill(staff.email);
  const row = page.locator('tbody tr', { hasText: staff.email });
  await expect(row).toBeVisible();
  return row;
}

test('ACC98_01 [SSAWP-98] Admin creates a staff account: Pending Activation, no password, activation email (UC-53, BR-63)', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  const form = page.locator('form', { hasText: 'Tạo tài khoản mới' });
  await expect(form.locator('input[type="password"]')).toHaveCount(0);          // no password field any more
  await expect(form.getByText('Parent', { exact: true })).toHaveCount(0);        // UC-53 A3: no Parent accounts here
  await form.getByPlaceholder('Họ và tên *').fill(staff.fullName);
  await form.getByPlaceholder('Email *').fill(staff.email);
  // OVR-66 (BR-83): the form's role is Teacher, which needs a staff code
  await form.getByLabel('Mã nhân viên').fill(staff.staffCode);
  // OVR-07: a new account stays Disabled unless "enable now" is ticked; ticking it asks the MSG65 confirmation
  // naming the role, and only then is the activation link sent
  const enableNow = form.getByLabel(/Kích hoạt tài khoản ngay/);
  await expect(enableNow).not.toBeChecked();
  await enableNow.check();
  const since = Date.now() - 5000;
  await form.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(confirmDialog(page)).toContainText('Kích hoạt tài khoản ngay');
  await confirmDialog(page).getByRole('button', { name: 'Xác nhận' }).click();
  expect(await toasts(page)).toContain(MSG.MSG38);

  const row = await adminUserRow(page);
  await expect(row).toContainText('Chờ kích hoạt');
  activationLink = await waitForLink(staff.email, 'activate', since);

  // No password yet: signing in is refused with the same MSG02 as an unknown email (BR-01)
  const anon = await request.newContext({ baseURL: API });
  const res = await anon.post('/api/Auth/login', { data: { email: staff.email, password: FIRST_PASSWORD } });
  expect(res.status()).toBe(401);
  expect((await res.json()).code).toBe('MSG02');
});

test('ACC98_02 [SSAWP-98] the activation link sets the first password and activates the account (UC-66 A3)', async ({ page }) => {
  await page.goto(activationLink);
  await expect(page.locator('h1')).toContainText('Kích hoạt');                    // opening the page does not use the link

  await setPassword(page, activationLink, 'short');
  expect(await toasts(page)).toContain(MSG.MSG04);                                 // E4

  await setPassword(page, activationLink, FIRST_PASSWORD);
  expect(await toasts(page)).toContain(MSG.MSG46);
  await expect(page).toHaveURL(/\/login/);

  await page.goto(activationLink);                                                 // single use (E3)
  await expect(page.locator('body')).toContainText(MSG.MSG57);

  await login(page, staff.email, FIRST_PASSWORD);
  await expect(page).toHaveURL(/\/dashboard/);
});

test('ACC98_03 [SSAWP-98] forgot password: recovery link, new password, other sessions end (UC-66 N1, BR-03)', async ({ page }) => {
  const oldSession = await apiAs(staff.email, FIRST_PASSWORD);
  expect((await oldSession.get('/api/auth/me')).status()).toBe(200);

  const since = Date.now() - 5000;
  await requestLink(page, staff.email);
  expect(await toasts(page)).toContain(MSG.MSG56);
  const link = await waitForLink(staff.email, 'reset-password', since);

  await setPassword(page, link, RECOVERED_PASSWORD);
  expect(await toasts(page)).toContain(MSG.MSG46);

  expect((await oldSession.get('/api/auth/me')).status(), 'the earlier session ended').toBe(401);
  await login(page, staff.email, RECOVERED_PASSWORD);
  await expect(page).toHaveURL(/\/dashboard/);
});

test('ACC98_04 [SSAWP-98] unknown and administrator emails get the same MSG56 and no email (UC-66 A4, BR-04)', async ({ page }) => {
  for (const email of [`nobody_${run}@example.test`, 'admin@sawp.edu.vn']) {
    const before = (await messagesTo(email)).length;
    await requestLink(page, email);
    expect(await toasts(page)).toContain(MSG.MSG56);
    await page.waitForTimeout(1500);
    expect((await messagesTo(email)).length, `no email to ${email}`).toBe(before);
  }
});

test('ACC98_05 [SSAWP-98] the fourth request for the same address within the window is refused (UC-66 E5)', async ({ page }) => {
  const email = `flood_${run}@example.test`;
  for (let i = 0; i < 3; i++) {
    await requestLink(page, email);
    expect(await toasts(page)).toContain(MSG.MSG56);
  }
  await requestLink(page, email);
  expect(await toasts(page)).toContain(MSG.MSG58);
});

test('ACC98_05b [SSAWP-98] a forged Origin / X-Forwarded-Host never ends up in the emailed link (reset poisoning)', async () => {
  const anon = await request.newContext({ baseURL: API });
  const since = Date.now() - 5000;
  const res = await anon.post('/api/auth/forgot-password', {
    data: { email: staff.email },
    headers: { Origin: 'https://evil.example', 'X-Forwarded-Host': 'evil.example', 'X-Forwarded-Proto': 'https' },
  });
  expect(res.status()).toBe(200);
  const link = await waitForLink(staff.email, 'reset-password', since);
  const mails = await messagesTo(staff.email);
  const body = mails.map((m) => m.body).join('\n');
  expect(body).not.toContain('evil.example');
  expect(body).toContain(`http://localhost:5173${link}`);                         // first AccountLinks:FrontendOrigins entry
  await anon.dispose();
});

// ACC98_06 (administrator reset with a temporary password) was removed with OVR-40: the System Administrator no
// longer resets passwords (UC-60 removed). Spec 28 (OVR40_01) checks that the button and the endpoint are gone.

test('ACC98_07 [SSAWP-98] deactivation ends the open session at once (BR-48)', async ({ page }) => {
  const userSession = await apiAs(staff.email, RECOVERED_PASSWORD);
  expect((await userSession.get('/api/auth/me')).status()).toBe(200);

  const row = await adminUserRow(page);
  await row.getByRole('button', { name: /Khóa/ }).click();
  await confirmDialog(page).getByRole('button', { name: 'Xác nhận' }).click();
  await expect(row).toContainText('Đã khóa');
  expect((await userSession.get('/api/auth/me')).status(), 'deactivated session ended').toBe(401);
});

test('ACC98_08 [SSAWP-98] a Disabled account: a wrong password gets MSG02 like an unknown email; only the right one gets MSG03 (BR-01)', async ({ page }) => {
  // Uses the account that ACC98_07 disabled
  async function tryLogin(email: string, password: string) {
    await page.goto('/login');
    await page.locator('input').first().fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.locator('button[type="submit"]').click();
    return await toasts(page);
  }

  const wrongPassword = await tryLogin(staff.email, 'Wrong@12345');
  expect(wrongPassword).toContain(MSG.MSG02);
  expect(wrongPassword, 'the status is not revealed without the password').not.toContain(MSG.MSG03);
  await expect(page).toHaveURL(/\/login/);

  const unknownEmail = await tryLogin(`nobody_${run}@example.test`, 'Wrong@12345');
  expect(unknownEmail).toContain(MSG.MSG02);

  const rightPassword = await tryLogin(staff.email, RECOVERED_PASSWORD);
  expect(rightPassword).toContain(MSG.MSG03);
  await expect(page).toHaveURL(/\/login/);
});
