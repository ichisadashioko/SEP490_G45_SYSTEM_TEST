// Workbook sheet "Common Feature" (07_common_feature.md): sign-in, forgotten password, own profile, change of password,
// notifications, sign-out, small screens and the links sent by email. Accounts that a case changes are created for it; the
// links come from MailHog.
import type { Page } from '@playwright/test';
import { PASSWORD, apiAs } from '../lib/api';
import { createLeave } from '../lib/data';
import { expect, test } from '../lib/fixtures';
import { messagesTo, waitForLink } from '../lib/mailhog';
import { expectNoSidewaysScroll, login, note } from '../lib/ui';
import { BEFORE_CUTOFF, SCHOOL_DAY, bodyRows, expectNoAccess, message, notAutomated, setSchoolClock, title } from './cases';
import { createParent, createStaff, lockAccount, newIdentity } from './people';

test.describe.configure({ timeout: 60_000 });
test.beforeAll(() => setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF));

const MSG01 = 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.';
const WRONG_SIGN_IN = 'Email hoặc mật khẩu không chính xác.';
const WEAK_PASSWORD = 'Mật khẩu mới chưa đáp ứng yêu cầu hoặc xác nhận mật khẩu không khớp.';
const LINK_SENT = 'Nếu địa chỉ email đã được đăng ký, một đường liên kết sẽ được gửi đến hộp thư của bạn. Vui lòng kiểm tra email.';
const INVALID_LINK = 'Liên kết không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.';
const NEW_PASSWORD = 'NewPass@456';

const emailBox = (page: Page) => page.locator('input').first();
const passwordBox = (page: Page) => page.locator('input[type="password"]').first();

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await emailBox(page).fill(email);
  await passwordBox(page).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập ngay' }).click();
}
/** The sign-in is refused with the message and the browser keeps no session. */
async function expectSignInRefused(page: Page, email: string, password: string, text: string) {
  await signIn(page, email, password);
  await expect(message(page, text)).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  const storedKeys = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
  expect(storedKeys.filter((key) => /token/i.test(key)), 'no session is stored').toHaveLength(0);
}

/** The newest audit entry that holds the text, read by the System Administrator. */
async function auditText(search: string): Promise<string> {
  const admin = await apiAs('admin');
  return (await (await admin.get(`/api/system/audit-logs?search=${encodeURIComponent(search)}&pageIndex=1&pageSize=20`)).text());
}

// ---- 1. Sign-in ----

test(title('TC_COM_01'), async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByPlaceholder('vd: ten.ban@truong.edu.vn')).toBeVisible();
  await signIn(page, 'teacher1@sawp.edu.vn', PASSWORD);
  await expect(message(page, 'Đăng nhập thành công.')).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator('.user-card')).toContainText('Nguyễn Mai Hương');
  await expect(page.locator('.user-card')).toContainText('Teacher');
  await expect(page.locator('nav.sidebar-nav').getByRole('button', { name: 'Giáo viên chủ nhiệm' })).toBeVisible();
  expect(await auditText('teacher1@sawp.edu.vn')).toContain('USER_LOGIN');
});

test(title('TC_COM_03'), async ({ page }) => {
  await expectSignInRefused(page, 'teacher1@sawp.edu.vn', 'Wrong@123', WRONG_SIGN_IN);
  expect(await auditText('teacher1@sawp.edu.vn')).toContain('WrongPassword');
});
test(title('TC_COM_04'), ({ page }) => expectSignInRefused(page, 'nobody99@sawp.edu.vn', PASSWORD, WRONG_SIGN_IN));
test(title('TC_COM_05'), ({ page }) => expectSignInRefused(page, '', '', MSG01));
test(title('TC_COM_06'), ({ page }) => expectSignInRefused(page, 'teacher1@sawp.edu.vn', '', MSG01));
test(title('TC_COM_07'), ({ page }) => expectSignInRefused(page, '   ', PASSWORD, MSG01));
test(title('TC_COM_09'), ({ page }) => expectSignInRefused(page, 'teacher1@sawp.edu.vn', 'Aa@1'.repeat(64), WRONG_SIGN_IN));

test(title('TC_COM_60'), async ({ page }) => {
  const staff = await createStaff('active');
  const attemptsAllowed = 5;
  for (let attempt = 1; attempt <= attemptsAllowed; attempt++) {
    await expectSignInRefused(page, staff.email, 'Wrong@123', WRONG_SIGN_IN);
  }
  await expectSignInRefused(page, staff.email.toUpperCase(), PASSWORD, 'Bạn đã đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.');
  expect(await auditText(staff.email)).toContain('TooManyFailedSignIns');
});

test(title('TC_COM_08'), async ({ page }) => {
  const staff = await createStaff('active');
  await lockAccount(staff.id);
  await expectSignInRefused(page, staff.email, PASSWORD, 'Tài khoản hiện không hoạt động. Vui lòng liên hệ quản trị viên.');
});

test(title('TC_COM_52'), async ({ page }) => {
  const staff = await createStaff('active');
  await lockAccount(staff.id);
  await expectSignInRefused(page, staff.email, 'Wrong@123', WRONG_SIGN_IN);
});

test(title('TC_COM_48'), async ({ page }) => {
  const staff = await createStaff('pending');
  await expectSignInRefused(page, staff.email, PASSWORD, WRONG_SIGN_IN);
  expect(await auditText(staff.email)).toContain('NoPasswordYet');
});

test(title('TC_COM_10'), async ({ page }) => {
  await page.goto('/login');
  await passwordBox(page).fill(PASSWORD);
  const box = page.locator('input').nth(1);
  await expect(box).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Hiện mật khẩu' }).click();
  await expect(box).toHaveAttribute('type', 'text');
  await expect(box).toHaveValue(PASSWORD);
  await page.getByRole('button', { name: 'Ẩn mật khẩu' }).click();
  await expect(box).toHaveAttribute('type', 'password');
  await expect(box).toHaveValue(PASSWORD);
  await expect(page.locator('[role="status"]')).toHaveCount(0);
});

/** Each password box of the page has its own eye button, which works with the keyboard and keeps the text. */
async function expectEyeButtons(page: Page, boxCount: number) {
  const showButtons = page.getByRole('button', { name: 'Hiện mật khẩu' });
  await expect(showButtons).toHaveCount(boxCount);
  for (let index = 0; index < boxCount; index++) {
    const box = page.locator('input[type="password"]').first();
    await box.fill('Abc@1234');
    await showButtons.first().press(index % 2 === 0 ? 'Enter' : 'Space');
    await expect(showButtons).toHaveCount(boxCount - index - 1);
  }
  const hideButtons = page.getByRole('button', { name: 'Ẩn mật khẩu' });
  await expect(hideButtons).toHaveCount(boxCount);
  for (const button of await hideButtons.all()) await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[role="status"]').filter({ hasText: /mật khẩu/i }), 'nothing is submitted').toHaveCount(0);
}
test(title('TC_COM_69'), async ({ page }) => {
  const pending = await createStaff('pending');
  await page.goto('/login');
  await expectEyeButtons(page, 1);
  await page.goto(await waitForLink(pending.email, 'activate'));
  await expectEyeButtons(page, 2);
  await login(page, 'teacher1');
  await openPasswordWindow(page);
  await expectEyeButtons(page, 3);
  note(test, 'deviation', 'The page /change-password needs an account with a temporary password, which only the deployment operator creates.');
});

test(title('TC_COM_11'), async ({ page }) => {
  await page.goto('/parent/requests');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('.layout-root')).toHaveCount(0);
});

test(title('TC_COM_12'), async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/abc-unknown');
  await expect(page).toHaveURL(/\/(login|dashboard)$/);
});

test(title('TC_COM_13'), async ({ page }) => {
  await login(page, 'parent1');
  await expectNoAccess(page, '/students');
});

test(title('TC_COM_51'), async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByPlaceholder('vd: ten.ban@truong.edu.vn')).toBeVisible();
  await expect(passwordBox(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hiện mật khẩu' })).toBeVisible();
  await expect(page.getByText('Quên mật khẩu?')).toBeVisible();
  await expect(page.getByText(/tên đăng nhập/i)).toHaveCount(0);
});

// ---- 2. Forgotten password ----

const newAccountEmail = async () => (await createStaff('active')).email;
async function requestLink(page: Page, email: string) {
  await page.goto('/forgot-password');
  await emailBox(page).fill(email);
  await page.getByRole('button', { name: 'Gửi liên kết' }).click();
}

test(title('TC_COM_14'), async ({ page }) => {
  await page.goto('/login');
  await page.getByText('Quên mật khẩu?').click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await expect(page.getByRole('heading', { name: 'Quên mật khẩu' })).toBeVisible();
  await expect(page.getByPlaceholder('vd: ten@truong.edu.vn')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gửi liên kết' })).toBeVisible();
  await expect(page.getByText('Quay lại đăng nhập')).toBeVisible();
});

test(title('TC_COM_15'), async ({ page }) => {
  const email = await newAccountEmail();
  await requestLink(page, email);
  await expect(message(page, LINK_SENT)).toBeVisible();
  await waitForLink(email, 'reset-password');
  expect(await auditText(email)).toContain('LinkSent');
});

test(title('TC_COM_16'), async ({ page }) => {
  const email = newIdentity().email;
  await requestLink(page, email);
  await expect(message(page, LINK_SENT)).toBeVisible();
  await expect.poll(() => auditText(email)).toContain('NoAccount');
  expect(await messagesTo(email)).toHaveLength(0);
});

for (const wrong of [{ id: 'TC_COM_17', email: '' }, { id: 'TC_COM_18', email: 'abc@' }]) {
  test(title(wrong.id), async ({ page }) => {
    let requests = 0;
    page.on('request', (request) => { if (request.url().includes('/auth/forgot-password')) requests += 1; });
    await requestLink(page, wrong.email);
    await expect(message(page, MSG01)).toBeVisible();
    expect(requests).toBe(0);
  });
}

test(title('TC_COM_19'), async ({ page }) => {
  await page.goto('/reset-password?token=invalid-token-123');
  await expect(page.getByText(INVALID_LINK).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Yêu cầu liên kết mới' }).or(page.getByRole('link', { name: 'Yêu cầu liên kết mới' }))).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
});

test(title('TC_COM_61'), async ({ page }) => {
  const email = await newAccountEmail();
  const requestsAllowed = 3;
  for (let attempt = 1; attempt <= requestsAllowed; attempt++) {
    await requestLink(page, email);
    await expect(message(page, LINK_SENT)).toBeVisible();
  }
  const before = (await messagesTo(email)).length;
  await requestLink(page, email);
  await expect(message(page, 'Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau ít phút.')).toBeVisible();
  expect(await messagesTo(email)).toHaveLength(before);
});

/** Types the new password twice on the page of an emailed link and sends it. */
async function setNewPassword(page: Page, password: string, confirmation = password) {
  await page.locator('input[type="password"]').nth(0).fill(password);
  await page.locator('input[type="password"]').nth(1).fill(confirmation);
  await page.locator('button[type="submit"]').click();
}

test(title('TC_COM_62'), async ({ page }) => {
  const email = await newAccountEmail();
  await requestLink(page, email);
  const link = await waitForLink(email, 'reset-password');
  await page.goto(link);
  await expect(page.getByText('Đặt mật khẩu mới').first()).toBeVisible();
  await setNewPassword(page, 'Reset@4567');
  await expect(message(page, 'Đổi mật khẩu thành công.')).toBeVisible();
  await expectSignInRefused(page, email, PASSWORD, WRONG_SIGN_IN);
  await page.goto(link);
  await expect(page.getByText(INVALID_LINK).first()).toBeVisible();
  await signIn(page, email, 'Reset@4567');
  await expect(page).toHaveURL(/\/dashboard$/);
});

test(title('TC_COM_63'), async ({ page }) => {
  const before = (await messagesTo('admin@sawp.edu.vn')).length;
  await requestLink(page, 'admin@sawp.edu.vn');
  await expect(message(page, LINK_SENT)).toBeVisible();
  await expect.poll(() => auditText('NoLinkForAccount')).toContain('NoLinkForAccount');
  expect(await messagesTo('admin@sawp.edu.vn')).toHaveLength(before);
});

// ---- 3. Own profile ----

const nameBox = (page: Page) => page.locator('#profile-fullname');
const phoneBox = (page: Page) => page.locator('#profile-phone');
const addressBox = (page: Page) => page.locator('#profile-address');
const saveProfile = (page: Page) => page.getByRole('button', { name: 'Lưu thay đổi' }).click();
async function openProfile(page: Page, account: string) {
  await login(page, account);
  await page.goto('/profile');
  await expect(nameBox(page)).toHaveValue(/.+/);
}

test(title('TC_COM_20'), async ({ page }) => {
  await login(page, 'teacher1');
  await page.getByRole('button', { name: 'Hồ sơ cá nhân' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(nameBox(page)).toHaveValue('Nguyễn Mai Hương');
  await expect(phoneBox(page)).toBeVisible();
  await expect(page.locator('#profile-email')).not.toBeEditable();
  const content = page.locator('main');
  for (const text of [/Trạng thái tài khoản/i, 'Đang hoạt động', /Ngày tham gia/i, '1A']) await expect(content).toContainText(text);
});

test(title('TC_COM_21'), async ({ page }) => {
  await openProfile(page, 'teacher1');
  const phoneBefore = await phoneBox(page).inputValue();
  await nameBox(page).fill('Nguyễn Mai Hương Lan');
  await phoneBox(page).fill('0909123456');
  await saveProfile(page);
  try {
    await expect(message(page, 'Cập nhật thông tin thành công.')).toBeVisible();
    await expect(page.locator('header.layout-header')).toContainText('Nguyễn Mai Hương Lan');
  } finally {
    await nameBox(page).fill('Nguyễn Mai Hương');
    await phoneBox(page).fill(phoneBefore);
    await saveProfile(page);
    await expect(page.locator('header.layout-header')).not.toContainText('Nguyễn Mai Hương Lan');
  }
});

for (const wrong of [{ id: 'TC_COM_22', name: '' }, { id: 'TC_COM_23', name: '   ' }]) {
  test(title(wrong.id), async ({ page }) => {
    await openProfile(page, 'teacher1');
    let requests = 0;
    page.on('request', (request) => { if (request.method() === 'PUT') requests += 1; });
    await nameBox(page).fill(wrong.name);
    await saveProfile(page);
    await expect(page.locator('#profile-fullname-error')).toHaveText('Vui lòng nhập họ và tên.');
    await expect(nameBox(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(nameBox(page)).toBeFocused();
    expect(requests).toBe(0);
  });
}

test(title('TC_COM_64'), async ({ page }) => {
  await openProfile(page, 'parent1');
  await nameBox(page).fill('Nam');
  await phoneBox(page).fill('12');
  await addressBox(page).fill('<b>x</b>');
  await saveProfile(page);
  await expect(page.locator('#profile-fullname-error')).toContainText('ít nhất 2 từ');
  await expect(page.locator('#profile-phone-error')).toHaveText('Số điện thoại không hợp lệ (cần gồm 10 chữ số và bắt đầu bằng số 0).');
  await expect(page.locator('#profile-address-error')).toHaveText("Địa chỉ không được chứa thẻ HTML hoặc ký tự '<', '>'.");
  await expect(nameBox(page)).toBeFocused();
  await nameBox(page).fill('Trần Văn Nam');
  await expect(page.locator('#profile-fullname-error')).toHaveCount(0);
  await expect(page.locator('#profile-phone-error')).toBeVisible();
});

test(title('TC_COM_65'), async ({ page }) => {
  await openProfile(page, 'teacher1');
  for (const name of ['NGUYỄN MAI HƯƠNG', 'nguyễn mai hương']) {
    await nameBox(page).fill(name);
    await saveProfile(page);
    await expect(page.locator('#profile-fullname-error')).toHaveText('Họ và tên phải viết hoa chữ cái đầu của mỗi từ (gợi ý: Nguyễn Mai Hương).');
    await expect(nameBox(page)).toHaveValue(name);
  }
});

test(title('TC_COM_66'), async ({ page }) => {
  const parent = await createParent();
  await openProfile(page, parent.email);
  await phoneBox(page).fill('');
  await saveProfile(page);
  await expect(message(page, 'Cập nhật thông tin thành công.')).toBeVisible();
  await page.reload();
  await expect(nameBox(page)).toHaveValue(/.+/);
  await expect(phoneBox(page)).toHaveValue('');
  const office = await apiAs('office1');
  const student = (await (await office.get(`/api/students/${parent.id}`)).json()).data;
  expect(student.guardians[0].phoneNumber ?? '', 'the guardian record').toBe('');
  await addressBox(page).fill('');
  await saveProfile(page);
  await expect(page.locator('#profile-address-error')).toHaveText('Vui lòng nhập địa chỉ.');
});

test(title('TC_COM_67'), async ({ page }) => {
  const staff = await createStaff('active');
  const newEmail = newIdentity().email;
  const admin = await apiAs('admin');
  expect((await admin.post(`/api/admin/users/${staff.id}/change-email`, { data: { newEmail } })).ok()).toBeTruthy();
  const link = await waitForLink(newEmail, 'confirm-email-change');
  await page.goto(link);
  await expect(page.locator('body')).toContainText('Xác nhận đổi email');
  await expect(page.locator('body')).toContainText(staff.email);
  await expect(page.locator('body')).toContainText(newEmail);
  await page.getByRole('button', { name: 'Xác nhận đổi sang email mới' }).click();
  await expect(message(page, 'Đã xác nhận thay đổi email đăng nhập')).toBeVisible();
  await expect.poll(async () => (await messagesTo(staff.email)).length, { message: 'the notice to the old address' }).toBeGreaterThan(1);
  await expectSignInRefused(page, staff.email, PASSWORD, WRONG_SIGN_IN);
  await page.goto(link);
  await expect(page.getByText(INVALID_LINK).first()).toBeVisible();
  await signIn(page, newEmail, PASSWORD);
  await expect(page).toHaveURL(/\/dashboard$/);
});

test(title('TC_COM_25'), async ({ page }) => {
  const parent = await createParent();
  note(test, 'deviation', 'A disposable account stands for teacher1.');
  await openProfile(page, parent.email);
  await phoneBox(page).fill('0909123456');
  await saveProfile(page);
  await expect(message(page, 'Cập nhật thông tin thành công.')).toBeVisible();
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, parent.email, PASSWORD);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/profile');
  await expect(phoneBox(page)).toHaveValue('0909123456');
});

test(title('TC_COM_53'), async ({ page, openAs }) => {
  await openProfile(page, 'teacher1');
  await expect(page.locator('#profile-email')).not.toBeEditable();
  await expect(page.locator('main')).toContainText('Email đăng nhập không thể tự sửa. Vui lòng liên hệ Quản trị viên hệ thống để được hỗ trợ.');
  const parentPage = await openAs('parent1');
  await parentPage.goto('/profile');
  await expect(parentPage.locator('#profile-email')).not.toBeEditable();
  await expect(parentPage.locator('main')).toContainText('Vui lòng liên hệ Phòng Giáo vụ nếu cần yêu cầu đổi email.');
});

// ---- 4. Change of password ----

const passwordWindow = (page: Page) => page.getByRole('dialog');
async function openPasswordWindow(page: Page) {
  await page.goto('/profile');
  await page.getByRole('button', { name: /Đổi mật khẩu/ }).first().click();
  await expect(passwordWindow(page)).toContainText('Đổi mật khẩu tài khoản');
}
async function changePassword(page: Page, current: string, next: string, confirmation = next) {
  const window = passwordWindow(page);
  await window.locator('#cur-pass').fill(current);
  await window.locator('#new-pass').fill(next);
  await window.locator('#cfm-pass').fill(confirmation);
  await window.getByRole('button', { name: 'Cập nhật mật khẩu' }).click();
}

const ACCEPTED_PASSWORDS = [{ id: 'TC_COM_26', password: NEW_PASSWORD }, { id: 'TC_COM_32', password: 'Abcd@123' }, { id: 'TC_COM_27', password: NEW_PASSWORD }];
for (const accepted of ACCEPTED_PASSWORDS) {
  test(title(accepted.id), async ({ page }) => {
    const parent = await createParent();
    await login(page, parent.email);
    await openPasswordWindow(page);
    await changePassword(page, PASSWORD, accepted.password);
    await expect(message(page, 'Đổi mật khẩu thành công.')).toBeVisible();
    await expect(passwordWindow(page)).toHaveCount(0);
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    if (accepted.id === 'TC_COM_27') await expectSignInRefused(page, parent.email, PASSWORD, WRONG_SIGN_IN);
    await signIn(page, parent.email, accepted.password);
    await expect(page).toHaveURL(/\/dashboard$/);
  });
}

const REFUSED_PASSWORDS = [
  { id: 'TC_COM_28', current: 'Wrong@123', next: NEW_PASSWORD, confirmation: NEW_PASSWORD, expected: WRONG_SIGN_IN },
  { id: 'TC_COM_29', current: '', next: '', confirmation: '', expected: MSG01 },
  { id: 'TC_COM_30', current: PASSWORD, next: 'Abc@12', confirmation: 'Abc@12', expected: 'Mật khẩu mới phải có tối thiểu 8 ký tự.' },
  { id: 'TC_COM_31', current: PASSWORD, next: 'Pass@12', confirmation: 'Pass@12', expected: 'Mật khẩu mới phải có tối thiểu 8 ký tự.' },
  { id: 'TC_COM_33', current: PASSWORD, next: 'password@123', confirmation: 'password@123', expected: WEAK_PASSWORD, missingRule: '○ Chữ hoa' },
  { id: 'TC_COM_34', current: PASSWORD, next: 'PASSWORD@123', confirmation: 'PASSWORD@123', expected: WEAK_PASSWORD, missingRule: '○ Chữ thường' },
  { id: 'TC_COM_35', current: PASSWORD, next: 'Password@abc', confirmation: 'Password@abc', expected: WEAK_PASSWORD, missingRule: '○ Chữ số' },
  { id: 'TC_COM_36', current: PASSWORD, next: 'Password123', confirmation: 'Password123', expected: WEAK_PASSWORD, missingRule: '○ Ký tự đặc biệt' },
  { id: 'TC_COM_37', current: PASSWORD, next: NEW_PASSWORD, confirmation: 'NewPass@457', expected: WEAK_PASSWORD, missingRule: '✕ Mật khẩu xác nhận chưa khớp' },
  { id: 'TC_COM_59', current: PASSWORD, next: PASSWORD, confirmation: PASSWORD, expected: 'Mật khẩu mới phải khác mật khẩu hiện tại.' },
];
for (const refused of REFUSED_PASSWORDS) {
  test(title(refused.id), async ({ page }) => {
    // A refused change leaves the account as it is, so a shared account can be used
    await login(page, 'parent4@gmail.com');
    await openPasswordWindow(page);
    await changePassword(page, refused.current, refused.next, refused.confirmation);
    await expect(message(page, refused.expected)).toBeVisible();
    if (refused.missingRule !== undefined) await expect(passwordWindow(page)).toContainText(refused.missingRule);
    await expect(passwordWindow(page)).toBeVisible();
    await apiAs('parent4@gmail.com');
  });
}

const TEMPORARY_PASSWORD = 'It needs a System Administrator account with a temporary password, which only the deployment operator creates, with a command on the server.';
notAutomated('TC_COM_38', TEMPORARY_PASSWORD);
notAutomated('TC_COM_39', TEMPORARY_PASSWORD);
notAutomated('TC_COM_40', TEMPORARY_PASSWORD);
notAutomated('TC_COM_41', TEMPORARY_PASSWORD);

// ---- 5. Notifications ----

/** Makes one unread notification of a disposable parent: the teacher answers a leave request. */
async function parentWithNotification(): Promise<string> {
  note(test, 'deviation', 'The notification comes from a leave request that is sent and approved through the API for a disposable child of 1A.');
  const parent = await createParent({ classId: 1 });
  const leave = await createLeave({ as: parent.email, code: parent.code, start: '2026-12-21' });
  const teacher = await apiAs('teacher1');
  const answer = await teacher.put(`/api/leaverequests/${leave.id}/review`, { data: { isApproved: true, status: 'Approved', reviewerNotes: 'Đồng ý' } });
  expect(answer.ok(), await answer.text()).toBeTruthy();
  return parent.email;
}
const bell = (page: Page) => page.getByRole('button', { name: /^Thông báo, / });
/** The number in the bell's name: "Thông báo, 3 chưa đọc" gives 3. */
async function unreadCount(page: Page): Promise<number> {
  const name = (await bell(page).getAttribute('aria-label')) ?? '';
  return Number(name.replace('Thông báo, ', '').replace(' chưa đọc', ''));
}
const notificationList = (page: Page) => page.locator('.notif-dropdown');

test(title('TC_COM_42'), async ({ page }) => {
  await login(page, await parentWithNotification());
  await expect.poll(() => unreadCount(page)).toBeGreaterThan(0);
  const count = await unreadCount(page);
  await bell(page).click();
  await expect(notificationList(page)).toContainText(`${count} chưa đọc`);
});

test(title('TC_COM_43'), async ({ page }) => {
  await login(page, await parentWithNotification());
  await expect.poll(() => unreadCount(page)).toBeGreaterThan(0);
  const before = await unreadCount(page);
  await bell(page).click();
  await notificationList(page).getByRole('button').filter({ hasNotText: 'Đánh dấu tất cả đã đọc' }).first().click();
  await expect(notificationList(page)).toHaveCount(0);
  await expect(page).not.toHaveURL(/\/dashboard$/);
  await expect.poll(() => unreadCount(page)).toBe(before - 1);
});

test(title('TC_COM_68'), async ({ page }) => {
  await login(page, await parentWithNotification());
  await expect.poll(() => unreadCount(page)).toBeGreaterThan(0);
  await bell(page).click();
  await notificationList(page).getByRole('button', { name: 'Đánh dấu tất cả đã đọc' }).click();
  await expect.poll(() => unreadCount(page)).toBe(0);
  await expect(notificationList(page)).toContainText('0 chưa đọc');
});

test(title('TC_COM_44'), async ({ page }) => {
  await login(page, (await createParent()).email);
  await bell(page).click();
  await expect(notificationList(page)).toContainText('Không có thông báo nào.');
  await expect(bell(page).locator('.badge')).toHaveCount(0);
});

// ---- 6. Sign-out ----

test(title('TC_COM_45'), async ({ page }) => {
  await login(page, 'office1');
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(message(page, 'Đã đăng xuất khỏi hệ thống.')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  const storedKeys = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
  expect(storedKeys.filter((key) => /token/i.test(key))).toHaveLength(0);
});

test(title('TC_COM_46'), async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  await expect(bodyRows(page).first()).toBeVisible();
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('tbody tr')).toHaveCount(0);
});

test(title('TC_COM_47'), async ({ page }) => {
  await login(page, 'teacher1');
  await page.evaluate(() => {
    for (const storage of [localStorage, sessionStorage]) {
      for (const key of Object.keys(storage)) {
        if (/token/i.test(key)) storage.setItem(key, 'abc');
      }
    }
  });
  await page.goto('/teacher/roster');
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/teacher/roster');
  await expect(page).toHaveURL(/\/login/);
});

// ---- 7. Small screens ----

for (const small of [{ id: 'TC_COM_49', address: '/students' }, { id: 'TC_COM_50', address: '/notifications/broadcast' }]) {
  test(title(small.id), async ({ page }) => {
    await page.setViewportSize({ width: 440, height: 956 });
    await login(page, 'office1');
    await page.goto(small.address);
    await expect(page.locator('main input').first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expectNoSidewaysScroll(page);
  });
}

// ---- 8. Activation links ----

test(title('TC_COM_55'), async ({ page }) => {
  await page.goto('/activate?token=invalid-token-123');
  await expect(page.getByText(INVALID_LINK).first()).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
});

const WRONG_NEW_PASSWORDS = [
  { id: 'TC_COM_56', password: NEW_PASSWORD, confirmation: 'NewPass@457' },
  { id: 'TC_COM_57', password: 'abcdefgh', confirmation: 'abcdefgh' },
];
for (const wrong of WRONG_NEW_PASSWORDS) {
  test(title(wrong.id), async ({ page }) => {
    const staff = await createStaff('pending');
    await page.goto(await waitForLink(staff.email, 'activate'));
    await setNewPassword(page, wrong.password, wrong.confirmation);
    await expect(message(page, WEAK_PASSWORD)).toBeVisible();
    const admin = await apiAs('admin');
    const found = (await (await admin.get(`/api/admin/users?search=${encodeURIComponent(staff.email)}&pageIndex=1&pageSize=5`)).json()).data.items[0];
    expect(found.status).toBe('PendingActivation');
  });
}

test(title('TC_COM_58'), async ({ page }) => {
  const staff = await createStaff('pending');
  await page.goto(await waitForLink(staff.email, 'activate'));
  await expect(page.locator('body')).toContainText('Kích hoạt tài khoản');
  await setNewPassword(page, NEW_PASSWORD);
  await expect(message(page, 'Đổi mật khẩu thành công.')).toBeVisible();
  await signIn(page, staff.email, NEW_PASSWORD);
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(await auditText(staff.email)).toContain('USER_ACTIVATE_BY_LINK');
});
