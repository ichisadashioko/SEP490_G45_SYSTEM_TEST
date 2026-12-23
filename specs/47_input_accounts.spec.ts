// Every text box of the account screens, with the values a user may type wrongly (no Jira key). Requirements: UC-01 sign
// in, UC-04 change password, UC-06 forgotten password, UC-05 own profile, UC-54 user accounts; BR-02 password rules, BR-83
// staff code.
//   IN_ACC_01  sign-in: empty and blank boxes are refused in the browser
//   IN_ACC_02  sign-in: hostile, malformed, very long and wrong values are refused by the server with one message
//   IN_ACC_03  sign-in: spaces around the email and capital letters are accepted; Enter submits
//   IN_ACC_04  forgotten password: an empty, blank or too long address is refused
//   IN_ACC_05  new password from the emailed link: every password rule, one by one, then a good password
//   IN_ACC_06  temporary password page: every rule
//   IN_ACC_07  change password popup: every rule, and the live hints
//   IN_ACC_08  own profile of a Parent: name, phone, address and occupation at and past their limits
//   IN_ACC_09  own profile of staff: name and phone; the email box cannot be changed
//   IN_ACC_10  create account form (System Administrator): every box
//   IN_ACC_11  staff profile and email change popups: every box
//   IN_ACC_12  an account created with the optional boxes left empty can sign in
// It creates an account of its own and needs MailHog (IN_ACC_05), and restores the profile it changes.
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../lib/fixtures';
import { confirmDialog, login, logout, note } from '../lib/ui';
import { apiAs } from '../lib/api';
import { waitForLink } from '../lib/mailhog';
import { IMAGE_SCRIPT_TEXT, INPUT_TEST_TIMEOUT_MS, InputProbe, lettersOf, nameOf, SCRIPT_TEXT, sentenceOf, SQL_TEXT, pressButton } from '../lib/input-probe';

const RUN = Date.now().toString(36);
test.describe.configure({ timeout: INPUT_TEST_TIMEOUT_MS });

const MSG01 = 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.';
const MSG02 = 'Email hoặc mật khẩu không chính xác.';
const MSG04 = 'Mật khẩu mới chưa đáp ứng yêu cầu hoặc xác nhận mật khẩu không khớp.';
const MSG89 = 'Mật khẩu mới phải khác mật khẩu hiện tại.';
const PHONE_ERROR = 'Số điện thoại không hợp lệ (cần gồm 10 chữ số và bắt đầu bằng số 0).';
const EMAIL_ERROR = 'Email không hợp lệ.';

/** New passwords that break exactly one rule of BR-02 each. */
const WEAK_PASSWORDS = [
  { label: '7 characters', password: 'Abc@123' },
  { label: 'no capital letter', password: 'abc@12345' },
  { label: 'no small letter', password: 'ABC@12345' },
  { label: 'no digit', password: 'Abcdefg@' },
  { label: 'no special character', password: 'Abcd12345' },
];
/** Exactly 8 characters with every kind of character: the shortest password allowed. */
const SHORTEST_GOOD_PASSWORD = 'Abc@1234';

/** Phone numbers that are not 10 digits starting with 0. */
const WRONG_PHONES = [
  { label: '9 digits', text: '091234567' },
  { label: '11 digits', text: '09123456789' },
  { label: 'not starting with 0', text: '1912345678' },
  { label: 'letters', text: '09123abc78' },
  { label: 'spaces inside', text: '0912 345 67' },
  { label: 'the +84 form', text: '+849123456' },
  { label: 'full-width digits', text: '０９１２３４５６７８' },
];

/** Person names that break one rule each, with a part of the reason the user reads. */
const WRONG_NAMES = [
  { label: 'empty', text: '', message: 'Vui lòng nhập họ và tên.' },
  { label: 'spaces only', text: '   ', message: 'Vui lòng nhập họ và tên.' },
  { label: 'one word', text: 'Hương', message: 'ít nhất 2 từ' },
  { label: 'a digit', text: 'Nguyễn Văn 1', message: 'không được chứa chữ số' },
  { label: 'two spaces in a row', text: 'Nguyễn  Văn', message: 'nhiều khoảng trắng liền nhau' },
  { label: 'small letters', text: 'nguyễn văn an', message: 'gợi ý: Nguyễn Văn An' },
  { label: 'script text', text: SCRIPT_TEXT, message: 'không được chứa thẻ HTML' },
  { label: '101 characters', text: nameOf(101), message: 'không được dài quá 100 ký tự' },
];

test('IN_ACC_01 [UC-01] sign-in: empty and blank boxes are refused in the browser', async ({ page }) => {
  await page.goto('/login');
  const probe = new InputProbe(page);
  const submit = () => pressButton(page.locator('#btn-login'));
  const cases = [
    { label: 'both boxes empty', email: '', password: '' },
    { label: 'no password', email: 'someone@example.test', password: '' },
    { label: 'no email', email: '', password: 'Password@123' },
    { label: 'an email of spaces', email: '   ', password: 'Password@123' },
  ];
  for (const wrong of cases) {
    await probe.refuses({
      label: wrong.label,
      message: MSG01,
      fill: async () => {
        await page.locator('#email').fill(wrong.email);
        await page.locator('#password').fill(wrong.password);
      },
    }, submit);
  }
  await expect(page).toHaveURL(/\/login$/);
});

test('IN_ACC_02 [UC-01 E1] sign-in: wrong and hostile values get one message from the server', async ({ page }) => {
  await page.goto('/login');
  const probe = new InputProbe(page);
  const submit = () => pressButton(page.locator('#btn-login'));
  // Each address is used once: five refusals of one address would lock it (BR-81)
  const cases = [
    { label: 'an address without an account', email: `none_${RUN}@example.test`, password: 'Password@123' },
    { label: 'text that is no address', email: `none${RUN}`, password: 'Password@123' },
    { label: 'SQL in the email', email: `${SQL_TEXT} --${RUN}`, password: 'Password@123' },
    { label: 'SQL in the password', email: 'office_none@example.test', password: SQL_TEXT },
    { label: 'script in both', email: `${SCRIPT_TEXT}${RUN}`, password: SCRIPT_TEXT },
    { label: 'an email of 1,000 letters', email: `${lettersOf(1000)}@example.test`, password: 'Password@123' },
    { label: 'a password of 5,000 letters', email: `long_${RUN}@example.test`, password: lettersOf(5000) },
    { label: 'the right password in small letters', email: 'board_none@example.test', password: 'password@123' },
  ];
  for (const wrong of cases) {
    await probe.refusedByServer({
      label: wrong.label,
      message: MSG02,
      fill: async () => {
        await page.locator('#email').fill(wrong.email);
        await page.locator('#password').fill(wrong.password);
      },
    }, submit);
  }
  await expect(page).toHaveURL(/\/login$/);
});

test('IN_ACC_03 [UC-01] sign-in: spaces around the email and capital letters are accepted, and Enter submits', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#email').fill('  Teacher1@SAWP.edu.vn  ');
  await page.locator('#password').fill('Password@123');
  await page.locator('#password').press('Enter');
  await expect(page).toHaveURL(/\/dashboard/);
});

test('IN_ACC_04 [UC-06 E1] forgotten password: an empty, blank or too long address is refused', async ({ page }) => {
  await page.goto('/forgot-password');
  const probe = new InputProbe(page);
  const submit = () => pressButton(page.locator('#btn-forgot-submit'));
  // Spec 19 has the malformed addresses
  const longestLocalPart = lettersOf(64);
  const cases = [
    { label: 'empty', email: '' },
    { label: 'spaces only', email: '   ' },
    { label: 'script text', email: SCRIPT_TEXT },
    { label: 'over 254 characters', email: `${longestLocalPart}@${`${lettersOf(60)}.`.repeat(4)}example.test` },
  ];
  for (const wrong of cases) {
    await probe.refuses({ label: wrong.label, message: MSG01, fill: () => page.locator('#forgot-email').fill(wrong.email) }, submit);
  }
});

/** Types a new password and its confirmation. */
async function fillNewPassword(newBox: Locator, confirmBox: Locator, password: string, confirmation: string) {
  await newBox.fill(password);
  await confirmBox.fill(confirmation);
}

test('IN_ACC_05 [UC-06 E4, BR-02] new password from the emailed link: every rule, then the shortest good password', async ({ page }) => {
  note(test, 'deviation', 'The account is created through the API and deactivated at the end; the link is read from MailHog.');
  const admin = await apiAs('admin');
  const email = `input_${RUN}@example.test`;
  const created = await (await admin.post('/api/admin/users', {
    data: { email, fullName: 'Nhân Viên Kiểm Thử', roles: ['OfficeStaff'], enableNow: true, staffCode: `IN${RUN}`.toUpperCase() },
  })).json();
  expect(created.success, JSON.stringify(created)).toBeTruthy();
  const link = await waitForLink(email, 'activate');

  await page.goto(link);
  const newBox = page.locator('#new-password');
  const confirmBox = page.locator('#confirm-password');
  await expect(newBox).toBeVisible();
  const probe = new InputProbe(page);
  const submit = () => pressButton(page.locator('#btn-set-password'));

  await probe.refuses({ label: 'both boxes empty', message: MSG04, fill: () => fillNewPassword(newBox, confirmBox, '', '') }, submit);
  for (const weak of WEAK_PASSWORDS) {
    await probe.refuses({ label: weak.label, message: MSG04, fill: () => fillNewPassword(newBox, confirmBox, weak.password, weak.password) }, submit);
  }
  await probe.refuses({
    label: 'the confirmation differs in one letter', message: MSG04,
    fill: () => fillNewPassword(newBox, confirmBox, SHORTEST_GOOD_PASSWORD, 'Abc@1235'),
  }, submit);
  await probe.refuses({
    label: 'the confirmation has a space at its end', message: MSG04,
    fill: () => fillNewPassword(newBox, confirmBox, SHORTEST_GOOD_PASSWORD, `${SHORTEST_GOOD_PASSWORD} `),
  }, submit);

  await fillNewPassword(newBox, confirmBox, SHORTEST_GOOD_PASSWORD, SHORTEST_GOOD_PASSWORD);
  await submit();
  await expect(page).toHaveURL(/\/login$/);
  await login(page, email, SHORTEST_GOOD_PASSWORD);
  probe.expectNoProblem('the new password');

  await admin.put(`/api/admin/users/${created.data.id}/status`, { data: { isActive: false } });
});

test('IN_ACC_06 [UC-04, BR-02] temporary password page: every rule', async ({ page }) => {
  await login(page, 'teacher1');
  await page.goto('/change-password');
  const probe = new InputProbe(page);
  const submit = () => pressButton(page.locator('#btn-change-temp-password'));
  const fill = async (current: string, next: string, confirmation: string) => {
    await page.locator('#temp-current').fill(current);
    await fillNewPassword(page.locator('#temp-new'), page.locator('#temp-confirm'), next, confirmation);
  };
  const current = 'Password@123';

  await probe.refuses({ label: 'all empty', message: MSG01, fill: () => fill('', '', '') }, submit);
  await probe.refuses({ label: 'no current password', message: MSG01, fill: () => fill('', SHORTEST_GOOD_PASSWORD, SHORTEST_GOOD_PASSWORD) }, submit);
  await probe.refuses({ label: 'no confirmation', message: MSG01, fill: () => fill(current, SHORTEST_GOOD_PASSWORD, '') }, submit);
  await probe.refuses({ label: 'the same as the current one', message: MSG89, fill: () => fill(current, current, current) }, submit);
  for (const weak of WEAK_PASSWORDS) {
    await probe.refuses({ label: weak.label, message: MSG04, fill: () => fill(current, weak.password, weak.password) }, submit);
  }
  await probe.refuses({ label: 'another confirmation', message: MSG04, fill: () => fill(current, SHORTEST_GOOD_PASSWORD, 'Abc@9999') }, submit);
});

test('IN_ACC_07 [UC-04, BR-02] change password popup: every rule, and the hints follow the typing', async ({ page }) => {
  await login(page, 'teacher1');
  await page.goto('/profile');
  await page.getByRole('button', { name: /Đổi mật khẩu/ }).first().click();
  const popup = page.getByRole('dialog');
  const probe = new InputProbe(page);
  const submit = () => popup.getByRole('button', { name: 'Cập nhật mật khẩu' }).press('Enter');
  const fill = async (current: string, next: string, confirmation: string) => {
    await popup.locator('#cur-pass').fill(current);
    await fillNewPassword(popup.locator('#new-pass'), popup.locator('#cfm-pass'), next, confirmation);
  };
  const current = 'Password@123';

  await probe.refuses({ label: 'all empty', message: MSG01, fill: () => fill('', '', '') }, submit);
  await probe.refuses({ label: '7 characters', message: 'Mật khẩu mới phải có tối thiểu 8 ký tự.', fill: () => fill(current, 'Abc@123', 'Abc@123') }, submit);
  await probe.refuses({ label: 'the same as the current one', message: MSG89, fill: () => fill(current, current, current) }, submit);
  for (const weak of WEAK_PASSWORDS.slice(1)) {
    await probe.refuses({ label: weak.label, message: MSG04, fill: () => fill(current, weak.password, weak.password) }, submit);
  }
  await probe.refuses({ label: 'another confirmation', message: MSG04, fill: () => fill(current, SHORTEST_GOOD_PASSWORD, 'Abc@9999') }, submit);

  await test.step('the hints follow the typing', async () => {
    await fill(current, 'abc', 'abd');
    await expect(popup.getByText('✓ Chữ thường (a–z)')).toBeVisible();
    for (const missing of ['○ ≥ 8 ký tự', '○ Chữ hoa (A–Z)', '○ Chữ số (0–9)', '○ Ký tự đặc biệt']) {
      await expect(popup.getByText(missing)).toBeVisible();
    }
    await expect(popup.getByText('✕ Mật khẩu xác nhận chưa khớp')).toBeVisible();
    await fill(current, SHORTEST_GOOD_PASSWORD, SHORTEST_GOOD_PASSWORD);
    await expect(popup.getByText('✓ Mật khẩu xác nhận trùng khớp')).toBeVisible();
    await expect(popup.getByText(/^○/)).toHaveCount(0);
  });

  await probe.refusedByServer({
    label: 'a wrong current password', message: /mật khẩu/i,
    fill: () => fill('Wrong@12345', SHORTEST_GOOD_PASSWORD, SHORTEST_GOOD_PASSWORD),
  }, submit);
  // The password did not change
  await apiAs('teacher1');
});

/** Types a wrong value in one profile box, saves, and reads the error under that box. */
async function expectProfileError(page: Page, probe: InputProbe, boxId: string, label: string, text: string, message: string) {
  await test.step(`${boxId}: ${label}`, async () => {
    const box = page.locator(`#${boxId}`);
    await box.fill(text);
    await page.getByRole('button', { name: /Lưu thay đổi/ }).click();
    await expect(page.locator(`#${boxId}-error`)).toContainText(message);
    await expect(box).toHaveAttribute('aria-invalid', 'true');
    probe.expectNoProblem(label);
  });
}

test('IN_ACC_08 [UC-05, OVR-15] own profile of a Parent: every box at and past its limit', async ({ page }) => {
  const parent = await apiAs('parent2');
  const before = (await (await parent.get('/api/auth/profile')).json()).data;
  test.skip(!before.guardianProfile, 'parent2 has no guardian record');
  const original = {
    fullName: before.fullName, phoneNumber: before.phoneNumber ?? '',
    address: before.guardianProfile.address, occupation: before.guardianProfile.occupation ?? '',
  };

  await login(page, 'parent2');
  await page.goto('/profile');
  await expect(page.locator('#profile-fullname')).toHaveValue(original.fullName);
  const probe = new InputProbe(page);

  try {
    for (const wrong of WRONG_NAMES) await expectProfileError(page, probe, 'profile-fullname', wrong.label, wrong.text, wrong.message);
    await page.locator('#profile-fullname').fill(original.fullName);

    for (const wrong of WRONG_PHONES) await expectProfileError(page, probe, 'profile-phone', wrong.label, wrong.text, PHONE_ERROR);
    await page.locator('#profile-phone').fill(original.phoneNumber);

    const wrongAddresses = [
      { label: 'empty', text: '', message: 'Vui lòng nhập địa chỉ.' },
      { label: 'spaces only', text: '   ', message: 'Vui lòng nhập địa chỉ.' },
      { label: 'script text', text: SCRIPT_TEXT, message: 'không được chứa thẻ HTML' },
      { label: 'a single <', text: 'Số 5 < Phố Huế', message: 'không được chứa thẻ HTML' },
      { label: '251 characters', text: sentenceOf(251), message: 'không được vượt quá 250 ký tự' },
    ];
    for (const wrong of wrongAddresses) await expectProfileError(page, probe, 'profile-address', wrong.label, wrong.text, wrong.message);
    await page.locator('#profile-address').fill(original.address);

    const wrongOccupations = [
      { label: 'script text', text: IMAGE_SCRIPT_TEXT, message: 'không được chứa thẻ HTML' },
      { label: '101 characters', text: sentenceOf(101), message: 'không được vượt quá 100 ký tự' },
    ];
    for (const wrong of wrongOccupations) await expectProfileError(page, probe, 'profile-occupation', wrong.label, wrong.text, wrong.message);

    // Nothing of the above was saved
    const unchanged = (await (await parent.get('/api/auth/profile')).json()).data;
    expect(unchanged.fullName).toBe(before.fullName);
    expect(unchanged.guardianProfile.address).toBe(before.guardianProfile.address);

    // The longest address and occupation are saved, and shown again after a reload
    const longestAddress = sentenceOf(250);
    const longestOccupation = sentenceOf(100);
    await probe.accepts({
      label: 'an address of 250 and an occupation of 100 characters', message: 'Cập nhật thông tin thành công.',
      fill: async () => {
        await page.locator('#profile-address').fill(longestAddress);
        await page.locator('#profile-occupation').fill(longestOccupation);
      },
    }, () => pressButton(page.getByRole('button', { name: /Lưu thay đổi/ })));
    await page.reload();
    await expect(page.locator('#profile-address')).toHaveValue(longestAddress);
    await expect(page.locator('#profile-occupation')).toHaveValue(longestOccupation);
  } finally {
    await parent.put('/api/auth/profile', { data: original });
  }
});

test('IN_ACC_09 [UC-05] own profile of staff: name and phone; the email box cannot be changed', async ({ page }) => {
  await login(page, 'kitchen1');
  await page.goto('/profile');
  await expect(page.locator('#profile-email')).toBeDisabled();
  await expect(page.locator('#profile-email')).toHaveValue('kitchen1@sawp.edu.vn');
  const name = await page.locator('#profile-fullname').inputValue();
  const probe = new InputProbe(page);
  for (const wrong of WRONG_NAMES) await expectProfileError(page, probe, 'profile-fullname', wrong.label, wrong.text, wrong.message);
  await page.locator('#profile-fullname').fill(name);
  for (const wrong of WRONG_PHONES) await expectProfileError(page, probe, 'profile-phone', wrong.label, wrong.text, PHONE_ERROR);
});

test('IN_ACC_10 [UC-54, BR-83] create account form: every box', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).first().click();
  const form = page.locator('form', { hasText: 'Tạo tài khoản mới' });
  const probe = new InputProbe(page);
  const submit = () => pressButton(form.getByRole('button', { name: 'Tạo tài khoản' }));
  const box = {
    name: form.getByPlaceholder('Họ và tên *'),
    email: form.getByPlaceholder('Email *'),
    phone: form.getByPlaceholder('Số điện thoại'),
    code: form.getByLabel('Mã nhân viên'),
    position: form.getByLabel('Chức vụ'),
    department: form.getByLabel('Tổ / Bộ phận'),
  };
  const good = { name: 'Giáo Viên Kiểm Thử', email: `gv_input_${RUN}@example.test`, phone: '0912345678', code: `GV-${RUN}`.toUpperCase(), position: '', department: '' };
  type BoxName = keyof typeof good;
  /** Fills the whole form with good values except one box. */
  const fillWith = async (wrongBox: BoxName, text: string) => {
    for (const name of Object.keys(good) as BoxName[]) {
      await box[name].fill(name === wrongBox ? text : good[name]);
    }
  };

  for (const wrong of WRONG_NAMES) await probe.refuses({ label: `name: ${wrong.label}`, message: wrong.message, fill: () => fillWith('name', wrong.text) }, submit);

  const wrongEmails = [
    { label: 'empty', text: '', message: 'Vui lòng nhập địa chỉ email.' },
    { label: 'no @', text: 'giaovien.example.test', message: EMAIL_ERROR },
    { label: 'no dot after the @', text: 'giaovien@example', message: EMAIL_ERROR },
    { label: 'two @', text: 'a@b@example.test', message: EMAIL_ERROR },
    { label: 'a space inside', text: 'giao vien@example.test', message: EMAIL_ERROR },
    { label: 'script text', text: SCRIPT_TEXT, message: EMAIL_ERROR },
  ];
  for (const wrong of wrongEmails) await probe.refuses({ label: `email: ${wrong.label}`, message: wrong.message, fill: () => fillWith('email', wrong.text) }, submit);
  for (const wrong of WRONG_PHONES) await probe.refuses({ label: `phone: ${wrong.label}`, message: PHONE_ERROR, fill: () => fillWith('phone', wrong.text) }, submit);

  const codeFormatError = 'Mã nhân viên phải bắt đầu bằng chữ cái in hoa';
  const wrongCodes = [
    { label: 'empty for a Teacher', text: '', message: 'Tài khoản Giáo viên cần có mã nhân viên.' },
    { label: '2 characters', text: 'GV', message: codeFormatError },
    { label: '31 characters', text: `G${'1'.repeat(30)}`, message: codeFormatError },
    { label: 'small letters', text: 'gv001', message: codeFormatError },
    { label: 'a digit first', text: '001GV', message: codeFormatError },
    { label: 'a space inside', text: 'GV 01', message: codeFormatError },
    { label: 'an accented letter', text: 'GVĐ01', message: codeFormatError },
  ];
  for (const wrong of wrongCodes) await probe.refuses({ label: `staff code: ${wrong.label}`, message: wrong.message, fill: () => fillWith('code', wrong.text) }, submit);

  await probe.refuses({ label: 'position: script text', message: 'Chức vụ không được chứa thẻ HTML', fill: () => fillWith('position', SCRIPT_TEXT) }, submit);
  await probe.refuses({ label: 'position: 101 characters', message: 'Chức vụ không được vượt quá 100 ký tự.', fill: () => fillWith('position', sentenceOf(101)) }, submit);
  await probe.refuses({ label: 'department: script text', message: 'Tổ / bộ phận không được chứa thẻ HTML', fill: () => fillWith('department', SCRIPT_TEXT) }, submit);
  await probe.refuses({ label: 'department: 101 characters', message: 'Tổ / bộ phận không được vượt quá 100 ký tự.', fill: () => fillWith('department', sentenceOf(101)) }, submit);

  await probe.refusedByServer({ label: 'email: in use by another account', message: /[Ee]mail/, fill: () => fillWith('email', 'teacher1@sawp.edu.vn') }, submit);
  await expect(form, 'the form stays open with the typed values').toBeVisible();
  await expect(box.name).toHaveValue(good.name);
});

test('IN_ACC_11 [UC-54 A8, UC-54] staff profile and email change popups: every box', async ({ page }) => {
  note(test, 'deviation', 'The account is created through the API and deactivated at the end.');
  const admin = await apiAs('admin');
  const email = `popup_${RUN}@example.test`;
  const created = await (await admin.post('/api/admin/users', {
    data: { email, fullName: 'Giáo Viên Sửa Hồ Sơ', roles: ['Teacher'], enableNow: true, staffCode: `PU${RUN}`.toUpperCase() },
  })).json();
  expect(created.success, JSON.stringify(created)).toBeTruthy();
  try {
    await login(page, 'admin');
    await page.goto('/admin/users');
    const search = page.getByPlaceholder('Tìm theo họ tên, email, SĐT...');
    await search.fill(email);
    await search.press('Enter');
    const probe = new InputProbe(page);
    const row = page.locator('tr', { hasText: email });
    await row.getByRole('button', { name: `Sửa hồ sơ nhân sự ${email}` }).click();
    const staffForm = page.getByRole('form', { name: 'Sửa hồ sơ nhân sự' });
    const saveStaff = () => staffForm.getByRole('button', { name: 'Lưu', exact: true }).press('Enter');
    const code = staffForm.getByLabel('Mã nhân viên *');
    const goodCode = await code.inputValue();
    await probe.refuses({ label: 'empty staff code', message: 'Tài khoản Giáo viên cần có mã nhân viên.', fill: () => code.fill('') }, saveStaff);
    await probe.refuses({ label: 'staff code with a space', message: 'Mã nhân viên phải bắt đầu bằng', fill: () => code.fill('GV 1') }, saveStaff);
    await code.fill(goodCode);
    const position = staffForm.getByLabel('Chức vụ');
    await probe.refuses({ label: 'position of 101 characters', message: 'Chức vụ không được vượt quá 100', fill: () => position.fill(sentenceOf(101)) }, saveStaff);
    await probe.refuses({ label: 'position with script text', message: 'Chức vụ không được chứa thẻ HTML', fill: () => position.fill(SCRIPT_TEXT) }, saveStaff);
    await position.fill('');
    const department = staffForm.getByLabel('Tổ / Bộ phận');
    await probe.refuses({ label: 'department of 101 characters', message: 'Tổ / bộ phận không được vượt quá 100', fill: () => department.fill(sentenceOf(101)) }, saveStaff);
    await probe.accepts({
      label: 'position and department of 100 characters', message: 'Cập nhật thông tin thành công.',
      fill: async () => {
        await position.fill(sentenceOf(100));
        await department.fill(sentenceOf(100));
      },
    }, saveStaff);

    await row.getByRole('button', { name: /Đổi Email/ }).click();
    const emailForm = page.locator('form', { has: page.getByPlaceholder('Nhập địa chỉ email mới *') });
    const newEmail = emailForm.getByPlaceholder('Nhập địa chỉ email mới *');
    const sendLink = () => emailForm.getByRole('button', { name: 'Gửi liên kết xác nhận' }).press('Enter');
    await probe.refuses({ label: 'empty new email', message: 'Vui lòng nhập địa chỉ email.', fill: () => newEmail.fill('') }, sendLink);
    await probe.refuses({ label: 'new email without a dot', message: EMAIL_ERROR, fill: () => newEmail.fill('a@school') }, sendLink);
    await probe.refuses({ label: 'script text as the new email', message: EMAIL_ERROR, fill: () => newEmail.fill(SCRIPT_TEXT) }, sendLink);
    await probe.refusedByServer({ label: 'an email in use', message: /[Ee]mail/, fill: () => newEmail.fill('teacher1@sawp.edu.vn') }, sendLink);
  } finally {
    await admin.put(`/api/admin/users/${created.data.id}/status`, { data: { isActive: false } });
  }
});

test('IN_ACC_12 [UC-54, UC-01] an account created with the optional boxes left empty can sign in', async ({ page }) => {
  // The staff code is required for a Teacher only, so Office Staff may be created without one
  const email = `no_code_${RUN}@example.test`;
  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).first().click();
  const form = page.locator('form', { hasText: 'Tạo tài khoản mới' });
  await form.getByPlaceholder('Họ và tên *').fill('Nhân Viên Không Mã');
  await form.getByPlaceholder('Email *').fill(email);
  await form.getByRole('radio', { name: 'OfficeStaff' }).check();
  await form.getByRole('checkbox').first().check();
  await expect(form.getByLabel('Mã nhân viên'), 'no code').toHaveValue('');
  await form.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await confirmDialog(page).getByRole('button', { name: 'Xác nhận' }).click();
  const link = await waitForLink(email, 'activate');

  await logout(page);
  await page.goto(link);
  await fillNewPassword(page.locator('#new-password'), page.locator('#confirm-password'), SHORTEST_GOOD_PASSWORD, SHORTEST_GOOD_PASSWORD);
  await page.locator('#btn-set-password').click();
  await expect(page).toHaveURL(/\/login$/);
  const signIn = page.waitForResponse((response) => response.url().endsWith('/api/auth/login'));
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(SHORTEST_GOOD_PASSWORD);
  await page.locator('#btn-login').click();
  expect((await signIn).status(), 'the sign-in answers without a server error').toBe(200);
  await expect(page).toHaveURL(/\/dashboard/);
});
