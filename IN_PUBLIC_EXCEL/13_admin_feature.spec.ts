// Workbook sheet "Admin Feature" (13_admin_feature.md): user accounts, the staff list, the staff import, the audit log and the
// read-only list of parent accounts. Accounts that a case changes are created for it through the API; the activation and
// confirmation links come from MailHog.
import type { Locator, Page } from '@playwright/test';
import { PASSWORD, apiAs } from '../lib/api';
import { downloadedBytes } from '../lib/downloads';
import { expect, test } from '../lib/fixtures';
import { nameOf } from '../lib/input-probe';
import { messagesTo, waitForLink } from '../lib/mailhog';
import { chooseOption, confirmDialog, login, note } from '../lib/ui';
import { BEFORE_CUTOFF, SCHOOL_DAY, bodyRows, differsFromWorkbook, message, setSchoolClock, sideMenu, title } from './cases';
import { recordAbsenceWithNote } from './attendance';
import { createParent, createStaff, newIdentity } from './people';

test.describe.configure({ timeout: 60_000 });
test.beforeAll(() => setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF));

const NO_DATA = 'Không có dữ liệu phù hợp để hiển thị.';
const ROLE_NAMES = "The account pages name the roles by their codes ('Teacher', 'OfficeStaff', …), not in Vietnamese.";
const PHONE_ERROR = 'Số điện thoại không hợp lệ (cần gồm 10 chữ số và bắt đầu bằng số 0).';
const userSearch = (page: Page) => page.getByPlaceholder('Tìm theo họ tên, email, SĐT...');

async function openUsers(page: Page) {
  await login(page, 'admin');
  await page.goto('/admin/users');
  await expect(bodyRows(page).first()).toBeVisible();
}
/** Searches the user list and returns the row of the account. */
async function findUser(page: Page, email: string): Promise<Locator> {
  await userSearch(page).fill(email);
  await page.getByRole('button', { name: 'Lọc', exact: true }).click();
  const row = bodyRows(page).filter({ hasText: email });
  await expect(row.first()).toBeVisible();
  return row.first();
}

type AccountForm = { name: string; email: string; phone: string; code: string; role: string; enableNow: boolean };
/** Values of a new Teacher that the app accepts; a case replaces the one it tests. */
function goodAccount(): AccountForm {
  const identity = newIdentity();
  return { name: 'Lê Thu Trang', email: identity.email, phone: '0905123456', code: `GV${identity.code}`, role: 'Teacher', enableNow: false };
}
const createForm = (page: Page) => page.locator('form', { hasText: 'Tạo tài khoản mới' });
async function openCreateForm(page: Page) {
  await openUsers(page);
  await page.getByRole('button', { name: 'Tạo tài khoản' }).first().click();
  await expect(createForm(page)).toBeVisible();
}
async function fillAccount(page: Page, account: AccountForm) {
  differsFromWorkbook(ROLE_NAMES);
  const form = createForm(page);
  await form.getByPlaceholder('Họ và tên *').fill(account.name);
  await form.getByPlaceholder('Email *').fill(account.email);
  await form.getByPlaceholder('Số điện thoại').fill(account.phone);
  await form.getByLabel('Mã nhân viên').fill(account.code);
  await form.locator('label', { hasText: account.role }).last().click();
  if (account.enableNow) await form.getByRole('checkbox').check();
}
const submitAccount = (page: Page) => createForm(page).getByRole('button', { name: 'Tạo tài khoản' }).click();

async function accountCount(email: string): Promise<number> {
  const admin = await apiAs('admin');
  return (await (await admin.get(`/api/admin/users?search=${encodeURIComponent(email)}&pageIndex=1&pageSize=5`)).json()).data.totalCount;
}

test(title('TC_ADM_01'), async ({ page }) => {
  await login(page, 'admin');
  expect(await sideMenu(page)).toEqual([
    'Tổng quan', 'Quản trị hệ thống', 'Quản lý tài khoản', 'Danh sách nhân sự', 'Tài khoản phụ huynh', 'Nhật ký hệ thống',
  ]);
});

test(title('TC_ADM_02'), async ({ page }) => {
  await openUsers(page);
  await userSearch(page).fill('teacher');
  await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Tất cả vai trò' }), /Giáo viên|^Teacher/);
  await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Mọi trạng thái' }), 'Đang hoạt động');
  await page.getByRole('button', { name: 'Lọc', exact: true }).click();
  await expect(bodyRows(page).filter({ hasNotText: 'teacher' })).toHaveCount(0);
  await expect(bodyRows(page).first()).toBeVisible();
  for (const row of await bodyRows(page).all()) {
    await expect(row).toContainText(/Giáo viên|Teacher/);
    await expect(row).toContainText('Hoạt động');
  }
});

test(title('TC_ADM_03'), async ({ page }) => {
  await openUsers(page);
  await userSearch(page).fill('zzzzzz');
  await page.getByRole('button', { name: 'Lọc', exact: true }).click();
  await expect(page.getByText(NO_DATA)).toBeVisible();
});

test(title('TC_ADM_04'), async ({ page }) => {
  await openCreateForm(page);
  const account = { ...goodAccount(), enableNow: true };
  await fillAccount(page, account);
  await expect(createForm(page)).toContainText('Tài khoản sẽ ở trạng thái Chờ kích hoạt và gửi ngay liên kết đặt mật khẩu tới email trên.');
  await submitAccount(page);
  await expect(confirmDialog(page)).toContainText('Kích hoạt tài khoản ngay');
  await confirmDialog(page).getByRole('button', { name: 'Xác nhận' }).click();
  await expect(message(page, 'Tạo tài khoản người dùng thành công.')).toBeVisible();
  await expect(await findUser(page, account.email)).toContainText('Chờ kích hoạt');
  await waitForLink(account.email, 'activate');
});

test(title('TC_ADM_05'), async ({ page }) => {
  await openCreateForm(page);
  await submitAccount(page);
  await expect(message(page, 'Vui lòng nhập họ và tên.')).toBeVisible();
  await createForm(page).getByPlaceholder('Họ và tên *').fill('Lê Thu Trang');
  await submitAccount(page);
  await expect(message(page, 'Vui lòng nhập địa chỉ email.')).toBeVisible();
  await expect(createForm(page)).toBeVisible();
});

const REFUSED_ACCOUNTS: { id: string; wrong: Partial<AccountForm>; expected: string }[] = [
  { id: 'TC_ADM_06', wrong: { email: 'teacher1@sawp.edu.vn' }, expected: 'Email đã được một tài khoản đang hoạt động khác sử dụng.' },
  { id: 'TC_ADM_96', wrong: { code: '' }, expected: 'Tài khoản Giáo viên cần có mã nhân viên.' },
  { id: 'TC_ADM_47', wrong: { email: `${'a'.repeat(245)}@example.com` }, expected: 'Email không hợp lệ.' },
  { id: 'TC_ADM_59', wrong: { name: 'Hoa' }, expected: 'Họ và tên phải gồm ít nhất họ và tên (ít nhất 2 từ).' },
  { id: 'TC_ADM_60', wrong: { name: 'Nguyễn Văn 2' }, expected: "Họ và tên chỉ được chứa chữ cái tiếng Việt và khoảng trắng, không được chứa chữ số hoặc ký tự đặc biệt (ký tự '2' không hợp lệ)." },
  { id: 'TC_ADM_61', wrong: { name: 'Nguyễn  Văn An' }, expected: 'Họ và tên không được chứa nhiều khoảng trắng liền nhau, dấu tab hoặc xuống dòng.' },
  { id: 'TC_ADM_62', wrong: { name: 'nguyễn văn an' }, expected: 'Họ và tên phải viết hoa chữ cái đầu của mỗi từ (gợi ý: Nguyễn Văn An).' },
  { id: 'TC_ADM_67', wrong: { phone: '090512345' }, expected: PHONE_ERROR },
  { id: 'TC_ADM_69', wrong: { phone: '09051234567' }, expected: PHONE_ERROR },
  { id: 'TC_ADM_70', wrong: { phone: '1905123456' }, expected: PHONE_ERROR },
];
for (const refused of REFUSED_ACCOUNTS) {
  test(title(refused.id), async ({ page }) => {
    const account = { ...goodAccount(), ...refused.wrong };
    const before = await accountCount(account.email);
    await openCreateForm(page);
    await fillAccount(page, account);
    await submitAccount(page);
    await expect(message(page, refused.expected)).toBeVisible();
    expect(await accountCount(account.email), 'no account is created').toBe(before);
  });
}

const ACCEPTED_ACCOUNTS: { id: string; value: Partial<AccountForm> }[] = [
  { id: 'TC_ADM_64', value: { name: nameOf(100) } },
  { id: 'TC_ADM_68', value: { phone: '0905123456' } },
];
for (const accepted of ACCEPTED_ACCOUNTS) {
  test(title(accepted.id), async ({ page }) => {
    const account = { ...goodAccount(), ...accepted.value };
    await openCreateForm(page);
    await fillAccount(page, account);
    await submitAccount(page);
    await expect(message(page, 'Tạo tài khoản người dùng thành công.')).toBeVisible();
    expect(await accountCount(account.email)).toBe(1);
  });
}

for (const id of ['TC_ADM_07', 'TC_ADM_56']) {
  test(title(id), async ({ page }) => {
    await openCreateForm(page);
    const roles = createForm(page).getByRole('radio');
    await expect(roles).toHaveCount(4);
    const roleTexts = await createForm(page).locator('label').filter({ has: page.getByRole('radio') }).allInnerTexts();
    expect(roleTexts.map((text) => text.trim()).sort()).toEqual(['OfficeStaff', 'SchoolBoard', 'ServiceStaff', 'Teacher']);
    differsFromWorkbook(ROLE_NAMES);
    if (id === 'TC_ADM_56') {
      for (const box of ['Mã nhân viên', 'Chức vụ', 'Tổ / Bộ phận']) await expect(createForm(page).getByLabel(box)).toBeVisible();
      await expect(createForm(page)).not.toContainText(/tên đăng nhập/i);
    }
  });
}

test(title('TC_ADM_08'), async ({ page }) => {
  const staff = await createStaff('pending', 'OfficeStaff');
  await openUsers(page);
  await (await findUser(page, staff.email)).getByRole('button', { name: 'Quyền' }).click();
  await page.locator('label').filter({ has: page.getByRole('radio') }).filter({ hasText: 'ServiceStaff' }).click();
  differsFromWorkbook(ROLE_NAMES);
  await page.getByRole('button', { name: 'Lưu vai trò' }).click();
  await confirmDialog(page).getByRole('button', { name: 'Xác nhận' }).click();
  await expect(message(page, 'Đã cập nhật vai trò và quyền truy cập.')).toBeVisible();
  await expect(await findUser(page, staff.email)).toContainText(/Nhân viên Bếp|ServiceStaff/);
});

test(title('TC_ADM_09'), async ({ page }) => {
  const staff = await createStaff('locked', 'OfficeStaff');
  await openUsers(page);
  await (await findUser(page, staff.email)).getByRole('button', { name: 'Quyền' }).click();
  differsFromWorkbook('The roles are radio buttons with the current role chosen, so no role cannot be chosen; the server is asked directly.');
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(1);
  const admin = await apiAs('admin');
  const answer = await admin.put(`/api/admin/users/${staff.id}/roles`, { data: { roles: [] } });
  expect(answer.status()).toBe(400);
  expect(await answer.text()).toMatch(/Vai trò không hợp lệ|Vui lòng chọn đúng một vai trò/);
});

test(title('TC_ADM_10'), async ({ page }) => {
  const staff = await createStaff('locked', 'OfficeStaff');
  await openUsers(page);
  await (await findUser(page, staff.email)).getByRole('button', { name: 'Quyền' }).click();
  await expect(page.getByRole('radio')).toHaveCount(4);
  await expect(page.locator('label').filter({ has: page.getByRole('radio') }).filter({ hasText: /Phụ huynh|Parent/ })).toHaveCount(0);
});

/** Locks the account in the list and confirms. */
async function lockInList(page: Page, email: string) {
  await (await findUser(page, email)).getByRole('button', { name: 'Khóa', exact: true }).click();
  await expect(confirmDialog(page)).toContainText('Bạn có chắc chắn muốn thực hiện thao tác này?');
  await confirmDialog(page).getByRole('button', { name: 'Xác nhận' }).click();
  await expect(message(page, 'Đã vô hiệu hóa tài khoản người dùng.')).toBeVisible();
  await expect(bodyRows(page).filter({ hasText: email })).toContainText('Đã khóa');
}

test(title('TC_ADM_12'), async ({ page }) => {
  const staff = await createStaff('active');
  await openUsers(page);
  await lockInList(page, staff.email);
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto('/login');
  await page.locator('input').first().fill(staff.email);
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('button[type="submit"]').click();
  await expect(message(page, 'Tài khoản hiện không hoạt động. Vui lòng liên hệ quản trị viên.')).toBeVisible();
});

test(title('TC_ADM_41'), async ({ page }) => {
  const staff = await createStaff('active');
  const session = await apiAs(staff.email);
  await openUsers(page);
  await lockInList(page, staff.email);
  expect((await session.get('/api/auth/me')).status(), 'the open session ends').toBe(401);
});

test(title('TC_ADM_13'), async ({ page }) => {
  await openUsers(page);
  const button = (await findUser(page, 'admin@sawp.edu.vn')).getByTitle('Không thể tự khóa tài khoản đang đăng nhập');
  await expect(button).toBeDisabled();
});

test(title('TC_ADM_95'), async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/staff');
  await expect(page.getByRole('heading', { name: 'Danh bạ Cán bộ, Giáo viên & Nhân viên' })).toBeVisible();
  await expect(bodyRows(page).first()).toBeVisible();
  for (const column of ['Họ và tên', 'Vai trò', 'Chức vụ / Phòng ban', 'Lớp chủ nhiệm', 'Liên hệ', 'Trạng thái']) {
    await expect(page.locator('th', { hasText: column })).toBeVisible();
  }
  const search = page.getByPlaceholder('Tìm theo tên, mã NV, phòng ban, SĐT, email...');
  for (const keyword of ['GV001', 'Nguyễn Mai Hương']) {
    await search.fill(keyword);
    await search.press('Enter');
    await expect(bodyRows(page)).toHaveCount(1);
    await expect(bodyRows(page)).toContainText('GV001');
  }
  await search.fill('');
  await search.press('Enter');
  await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Tất cả vai trò' }), 'Giáo viên');
  await expect(bodyRows(page).filter({ hasNotText: /Giáo viên/ })).toHaveCount(0);
  await search.fill('zzzzzz');
  await search.press('Enter');
  await expect(page.getByText(NO_DATA).filter({ visible: true })).toBeVisible();
});

test(title('TC_ADM_97'), async ({ page }) => {
  await openCreateForm(page);
  const account = goodAccount();
  await fillAccount(page, { ...account, code: 'gv1' });
  await submitAccount(page);
  await expect(message(page, 'Mã nhân viên phải bắt đầu bằng chữ cái in hoa, chỉ gồm chữ cái in hoa không dấu, chữ số, dấu gạch ngang (-) và gạch dưới (_), từ 3 đến 30 ký tự.')).toBeVisible();
  await createForm(page).getByLabel('Mã nhân viên').fill('GV001');
  await submitAccount(page);
  await expect(message(page, "Mã nhân viên 'GV001' đã có trong hệ thống.")).toBeVisible();
  expect(await accountCount(account.email)).toBe(0);
});

test(title('TC_ADM_98'), async ({ page }) => {
  const staff = await createStaff('active');
  await openUsers(page);
  await (await findUser(page, staff.email)).getByRole('button', { name: `Sửa hồ sơ nhân sự ${staff.email}` }).click();
  const form = page.getByRole('form', { name: 'Sửa hồ sơ nhân sự' });
  await form.getByLabel('Chức vụ').fill('Tổ trưởng');
  await form.getByLabel('Tổ / Bộ phận').fill('Tổ khối Một');
  await form.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(message(page, 'Cập nhật thông tin thành công.')).toBeVisible();
  await expect((await findUser(page, 'parent1@gmail.com')).getByRole('button', { name: /Sửa hồ sơ nhân sự/ }), 'a Parent has no staff profile').toHaveCount(0);
  await page.goto('/staff');
  const search = page.getByPlaceholder('Tìm theo tên, mã NV, phòng ban, SĐT, email...');
  await search.fill(staff.staffCode);
  await search.press('Enter');
  await expect(bodyRows(page).filter({ hasText: staff.name })).toContainText('Tổ trưởng');
  await expect(bodyRows(page).filter({ hasText: staff.name })).toContainText('Tổ khối Một');
});

test(title('TC_ADM_99'), async ({ page }) => {
  const staff = await createStaff('active');
  const newEmail = newIdentity().email;
  await openUsers(page);
  await (await findUser(page, staff.email)).getByRole('button', { name: /Đổi Email/ }).click();
  const form = page.locator('form', { has: page.getByPlaceholder('Nhập địa chỉ email mới *') });
  await expect(form).toContainText(`Đổi email: ${staff.name}`);
  await expect(form).toContainText(staff.email);
  await form.getByPlaceholder('Nhập địa chỉ email mới *').fill(newEmail);
  await form.getByRole('button', { name: 'Gửi liên kết xác nhận' }).click();
  await expect(message(page, 'Đã gửi liên kết xác nhận')).toBeVisible();
  await page.goto(await waitForLink(newEmail, 'confirm-email-change'));
  await page.locator('#btn-confirm-email-change').click();
  await expect(message(page, 'Đã xác nhận thay đổi email đăng nhập')).toBeVisible();
  await apiAs(newEmail);
  await expect.poll(async () => (await messagesTo(staff.email)).length, { message: 'the notice to the old address' }).toBeGreaterThan(1);
});

test(title('TC_ADM_100'), async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/config');
  await expect(page).toHaveURL(/\/(login|dashboard)$/);
});

// ---- Audit log ----

async function openAudit(page: Page) {
  await login(page, 'admin');
  await page.goto('/system/audit-logs');
  await expect(bodyRows(page).first()).toBeVisible();
}
async function searchAudit(page: Page, keyword: string) {
  const box = page.getByPlaceholder('Tìm theo tên người thực hiện, nội dung...');
  await box.fill(keyword);
  await box.press('Enter');
}

test(title('TC_ADM_32'), async ({ page }) => {
  note(test, 'deviation', 'The profile change that is looked up is made through the API.');
  const staff = await createStaff('locked');
  const admin = await apiAs('admin');
  await admin.put(`/api/admin/users/${staff.id}/staff-profile`, { data: { staffCode: staff.staffCode, position: 'Tổ phó', department: 'Tổ khối Hai' } });
  await openAudit(page);
  differsFromWorkbook("The details open with the button 'Xem chi tiết', not with a click on the row.");
  await bodyRows(page).filter({ hasText: 'Sửa hồ sơ nhân sự' }).first().getByRole('button', { name: 'Xem chi tiết' }).click();
  const dialog = page.getByRole('dialog').last();
  for (const text of ['THỜI GIAN', 'NGƯỜI THỰC HIỆN', 'Sửa hồ sơ nhân sự', 'Thông tin trước khi thay đổi', 'Nội dung thực hiện / Giá trị mới', 'Tổ phó']) {
    await expect(dialog, text).toContainText(text);
  }
});

test(title('TC_ADM_33'), async ({ page }) => {
  await openAudit(page);
  await searchAudit(page, 'giaovu@sawp.edu.vn');
  await expect(bodyRows(page).filter({ hasNotText: 'giaovu@sawp.edu.vn' })).toHaveCount(0);
  await expect(bodyRows(page).first()).toBeVisible();
});

test(title('TC_ADM_34'), async ({ page }) => {
  await openAudit(page);
  await searchAudit(page, 'zzzzzzzz');
  await expect(page.getByText(NO_DATA).filter({ visible: true })).toBeVisible();
});

test(title('TC_ADM_35'), async ({ page }) => {
  await openAudit(page);
  const box = page.getByLabel('Số trang');
  await box.fill('0');
  await box.press('Enter');
  await expect(message(page, /Vui lòng nhập số trang hợp lệ\.|Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ\./)).toBeVisible();
  await expect(page.locator('main').getByText(/Tổng cộng .* Trang 1 \//)).toBeVisible();
});

test(title('TC_ADM_36'), async ({ page }) => {
  await openAudit(page);
  await expect(page.getByTitle('Trang đầu')).toBeDisabled();
  await expect(page.getByTitle('Trang trước')).toBeDisabled();
  await expect(page.getByTitle('Trang sau')).toBeEnabled();
  await expect(page.getByTitle('Trang cuối')).toBeEnabled();
  for (const size of [20, 50]) {
    await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'dòng / trang' }), `${size} dòng / trang`);
    await expect(bodyRows(page)).toHaveCount(size);
  }
});

// ---- Account life cycle ----

test(title('TC_ADM_37'), async ({ page }) => {
  await openCreateForm(page);
  const account = goodAccount();
  await fillAccount(page, account);
  await expect(createForm(page)).toContainText('Mặc định tài khoản được tạo ở trạng thái Vô hiệu hóa (chưa gửi email). Bạn có thể bật kích hoạt sau.');
  await submitAccount(page);
  await expect(message(page, 'Tạo tài khoản người dùng thành công.')).toBeVisible();
  await expect(await findUser(page, account.email)).toContainText('Đã khóa');
});

test(title('TC_ADM_38'), async ({ page }) => {
  const first = await createStaff('locked');
  await openCreateForm(page);
  const second = { ...goodAccount(), name: 'Lê Thu Hà', email: first.email };
  await fillAccount(page, second);
  await submitAccount(page);
  await expect(message(page, 'Tạo tài khoản người dùng thành công.')).toBeVisible();
  await userSearch(page).fill(first.email);
  await page.getByRole('button', { name: 'Lọc', exact: true }).click();
  await expect(bodyRows(page)).toHaveCount(2);
  await bodyRows(page).filter({ hasText: first.name }).getByRole('button', { name: 'Mở', exact: true }).click();
  await confirmDialog(page).getByRole('button', { name: 'Xác nhận' }).click();
  await expect(bodyRows(page).filter({ hasText: first.name })).toContainText('Chờ kích hoạt');
  await bodyRows(page).filter({ hasText: second.name }).getByRole('button', { name: 'Mở', exact: true }).click();
  await confirmDialog(page).getByRole('button', { name: 'Xác nhận' }).click();
  await expect(message(page, 'Không thể kích hoạt tài khoản: địa chỉ email đã được một tài khoản đang hoạt động khác sử dụng.')).toBeVisible();
});

test(title('TC_ADM_39'), async ({ page }) => {
  const staff = await createStaff('locked');
  await openUsers(page);
  await (await findUser(page, staff.email)).getByRole('button', { name: 'Mở', exact: true }).click();
  await confirmDialog(page).getByRole('button', { name: 'Xác nhận' }).click();
  differsFromWorkbook("The message is 'Lưu thông tin thành công.' instead of 'Đã kích hoạt tài khoản.'");
  await expect(message(page, /Đã kích hoạt tài khoản\.|Lưu thông tin thành công\./)).toBeVisible();
  await expect(bodyRows(page).filter({ hasText: staff.email })).toContainText('Chờ kích hoạt');
  await waitForLink(staff.email, 'activate');
});

test(title('TC_ADM_42'), async ({ page }) => {
  const staff = await createStaff('active');
  await openUsers(page);
  await (await findUser(page, staff.email)).getByRole('button', { name: /Đổi Email/ }).click();
  const box = page.getByPlaceholder('Nhập địa chỉ email mới *');
  await box.fill('bad-email');
  let requests = 0;
  page.on('request', (request) => { if (request.url().includes('/change-email')) requests += 1; });
  await page.getByRole('button', { name: 'Gửi liên kết xác nhận' }).click();
  const isStoppedByBrowser = await box.evaluate((element) => !(element as HTMLInputElement).validity.valid && !(element as HTMLInputElement).form?.noValidate);
  if (!isStoppedByBrowser) {
    differsFromWorkbook('The page itself refuses the address with a message, instead of the browser.');
    await expect(message(page, /[Ee]mail.*không hợp lệ/)).toBeVisible();
  }
  expect(requests, 'requests sent').toBe(0);
});

test(title('TC_ADM_50'), async ({ page }) => {
  const staff = await createStaff('locked');
  await openUsers(page);
  await (await findUser(page, staff.email)).getByTitle('Xóa tài khoản chưa kích hoạt').click();
  await expect(confirmDialog(page)).toContainText('Xóa tài khoản');
  await confirmDialog(page).getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(message(page, `Đã xóa tài khoản ${staff.email}.`)).toBeVisible();
  await expect(bodyRows(page).filter({ hasText: staff.email })).toHaveCount(0);
});

// ---- Staff import ----

test(title('TC_ADM_51'), async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/users/import');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: /Tải.*mẫu/ }).first().click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('Mau_Nhan_Su_SAWP.xlsx');
  expect((await downloadedBytes(download)).length).toBeGreaterThan(0);
});

test(title('TC_ADM_52'), async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/users/import');
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') });
  await expect(page.getByText('Vui lòng chọn Excel file định dạng .xlsx!').first()).toBeVisible();
});

test(title('TC_ADM_53'), async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/users/import');
  const xlsxType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  let serverErrors = 0;
  page.on('response', (response) => { if (response.status() >= 500) serverErrors += 1; });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'broken.xlsx', mimeType: xlsxType, buffer: Buffer.from('abcd') });
  await expect(page.getByText(/Tệp không hợp lệ, không đúng định dạng hoặc vượt quá dung lượng cho phép\.|Không đọc được Excel file \(\.xlsx\)\./).first()).toBeVisible();
  expect(serverErrors).toBe(0);
});

test(title('TC_ADM_55'), async ({ page }) => {
  await openCreateForm(page);
  const account = { ...goodAccount(), name: 'Nguyễn Thị Hoa', role: 'OfficeStaff', enableNow: true };
  await fillAccount(page, account);
  await submitAccount(page);
  await expect(confirmDialog(page)).toContainText('Bạn sắp kích hoạt tài khoản với vai trò "OfficeStaff". Vui lòng xác nhận.');
  await confirmDialog(page).getByRole('button', { name: 'Xác nhận' }).click();
  await expect(message(page, 'Tạo tài khoản người dùng thành công.')).toBeVisible();
  await expect(await findUser(page, account.email)).toContainText('Chờ kích hoạt');
  await waitForLink(account.email, 'activate');
});

const LINKED_DATA_HINT = 'Không thể thay đổi vai trò của tài khoản đã có dữ liệu liên kết.';
const FIXED_ROLES = [{ id: 'TC_ADM_71', email: 'parent1@gmail.com' }, { id: 'TC_ADM_73', email: 'teacher1@sawp.edu.vn' }];
for (const fixed of FIXED_ROLES) {
  test(title(fixed.id), async ({ page }) => {
    await openUsers(page);
    const row = await findUser(page, fixed.email);
    const button = row.getByRole('button', { name: 'Quyền' });
    await expect(button).toBeDisabled();
    await expect(button).toHaveAttribute('title', LINKED_DATA_HINT);
    if (fixed.id === 'TC_ADM_71') await expect(row.getByRole('button', { name: /Sửa hồ sơ nhân sự/ })).toHaveCount(0);
  });
}

test(title('TC_ADM_72'), async ({ page }) => {
  await openUsers(page);
  const row = await findUser(page, 'admin@sawp.edu.vn');
  await expect(row.getByTitle('Không thể tự sửa vai trò của chính mình')).toBeDisabled();
  await expect(row.getByTitle('Không thể tự khóa tài khoản đang đăng nhập')).toBeDisabled();
  await expect(row.getByRole('button', { name: 'Hồ sơ', exact: true })).toBeEnabled();
});

test(title('TC_ADM_76'), async ({ page }) => {
  const staff = await createStaff('pending');
  await waitForLink(staff.email, 'activate');
  const before = (await messagesTo(staff.email)).length;
  await openUsers(page);
  await (await findUser(page, staff.email)).getByTitle('Gửi lại liên kết kích hoạt qua email').click();
  await expect(message(page, `Đã gửi lại liên kết kích hoạt tới ${staff.email}.`)).toBeVisible();
  await expect.poll(async () => (await messagesTo(staff.email)).length).toBeGreaterThan(before);
});

// ---- Parent accounts, read-only ----

test(title('TC_ADM_81'), async ({ page }) => {
  await createParent({ pending: true });
  await login(page, 'admin');
  await page.goto('/admin/account-requests');
  const section = page.getByRole('region', { name: 'Tài khoản Giáo vụ đã tạo' });
  await expect(section.locator('tbody tr').first()).toBeVisible();
  for (const column of ['Ngày tạo', 'Người tạo', 'Người giám hộ', 'Email', 'Học sinh', 'Trạng thái']) {
    await expect(section.locator('th', { hasText: column }).first()).toBeVisible();
  }
  await expect(section.getByRole('button', { name: /Tạo|Duyệt|Từ chối/ })).toHaveCount(0);
});

test(title('TC_ADM_82'), async ({ page }) => {
  const parent = await createParent({ pending: true });
  await login(page, 'admin');
  await page.goto('/admin/account-requests');
  await expect(bodyRows(page).nth(1)).toBeVisible();
  const search = page.getByLabel('Tìm tài khoản đã tạo');
  await search.fill(parent.guardianName);
  await search.press('Enter');
  await expect(bodyRows(page)).toHaveCount(1);
  await expect(bodyRows(page)).toContainText(parent.email);
  await search.fill('');
  await search.press('Enter');
  await expect(bodyRows(page).nth(1)).toBeVisible();
});

test(title('TC_ADM_84'), async ({ page }) => {
  await openUsers(page);
  await (await findUser(page, 'parent1@gmail.com')).getByRole('button', { name: 'Hồ sơ', exact: true }).click();
  const profile = page.getByRole('dialog').or(page.locator('.card').filter({ hasText: 'HS001' })).last();
  await expect(profile).toContainText('Trần Văn Nam');
  for (const code of ['HS001', 'HS031', 'HS077']) await expect(profile).toContainText(code);
  await expect(profile.locator('input, textarea')).toHaveCount(0);
  await expect(profile.getByRole('button', { name: /Lưu|Sửa/ })).toHaveCount(0);
});

// ---- Audit entries of the account flows ----

test(title('TC_ADM_91'), async ({ page, openAs }) => {
  await openAs('teacher1');
  await openAudit(page);
  await searchAudit(page, 'teacher1@sawp.edu.vn');
  await expect(bodyRows(page).filter({ hasText: 'Đăng nhập hệ thống' }).first()).toContainText('teacher1@sawp.edu.vn');
});

test(title('TC_ADM_92'), async ({ page }) => {
  await page.goto('/login');
  await page.locator('input').first().fill('teacher1@sawp.edu.vn');
  await page.locator('input[type="password"]').fill('Wrong@123');
  await page.locator('button[type="submit"]').click();
  await expect(message(page, 'Email hoặc mật khẩu không chính xác.')).toBeVisible();
  await openAudit(page);
  const entry = bodyRows(page).filter({ hasText: 'Đăng nhập thất bại' }).first();
  await expect(entry).toContainText('Người dùng chưa đăng nhập');
  await entry.getByRole('button', { name: 'Xem chi tiết' }).click();
  const dialog = page.getByRole('dialog').last();
  await expect(dialog).toContainText('teacher1@sawp.edu.vn');
  await expect(dialog).not.toContainText('Wrong@123');
  await expect(dialog).not.toContainText('WrongPassword');
});

test(title('TC_ADM_93'), async ({ page }) => {
  const parent = await createParent({ pending: true });
  await openAudit(page);
  const entry = bodyRows(page).filter({ hasText: 'Tạo tài khoản phụ huynh' }).first();
  await expect(entry).toContainText('giaovu@sawp.edu.vn');
  await entry.getByRole('button', { name: 'Xem chi tiết' }).click();
  const dialog = page.getByRole('dialog').last();
  await dialog.getByRole('button', { name: /Xem dữ liệu kỹ thuật/ }).click();
  for (const text of ['GuardianId', 'CreationId', parent.email]) await expect(dialog).toContainText(text);
});

test(title('TC_ADM_94'), async ({ page }) => {
  note(test, 'deviation', 'The absence and its contact note are made through the API.');
  const noteText = `Đã gọi phụ huynh ${newIdentity().word}`;
  const student = await recordAbsenceWithNote(noteText);
  await openAudit(page);
  const entry = bodyRows(page).filter({ hasText: /[Gg]hi chú liên hệ/ }).first();
  await entry.getByRole('button', { name: 'Xem chi tiết' }).click();
  const dialog = page.getByRole('dialog').last();
  await dialog.getByRole('button', { name: /Xem dữ liệu kỹ thuật/ }).click();
  await expect(dialog).toContainText(String(student.recordId));
  await expect(dialog).not.toContainText(noteText);
});
