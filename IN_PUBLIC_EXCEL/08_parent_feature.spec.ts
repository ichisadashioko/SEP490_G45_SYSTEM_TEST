// Workbook sheet "Parent Feature" (08_parent_feature.md): menu, dashboard, the child selector, the pages of other roles, and
// the parent's own profile. parent1 has three children: HS001 (1A), HS031 (1B) and HS077 (2A).
import type { Page } from '@playwright/test';
import { apiAs } from '../lib/api';
import { childName } from '../lib/data';
import { expect, test } from '../lib/fixtures';
import { login } from '../lib/ui';
import { BEFORE_CUTOFF, SCHOOL_DAY, differsFromWorkbook, expectNoAccess, message, setSchoolClock, sideMenu, title } from './cases';

test.beforeAll(() => setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF));

const childSelector = (page: Page) => page.getByRole('combobox', { name: 'Chọn học sinh theo dõi' });

/** Chooses a child in the header by the child's name. */
async function chooseChild(page: Page, name: string) {
  await childSelector(page).click();
  await page.getByRole('option', { name: new RegExp(name) }).click();
  await expect(childSelector(page)).toContainText(name);
}

test(title('TC_PAR_01'), async ({ page }) => {
  await login(page, 'parent1');
  expect(await sideMenu(page)).toEqual([
    'Tổng quan', 'Cổng phụ huynh', 'Hồ sơ các con', 'Sổ liên lạc điện tử', 'Đăng ký bán trú', 'Đơn xin nghỉ học',
    'Chuyên cần của con', 'Gửi đơn & Giấy tờ',
  ]);
  await expect(page.locator('header.layout-header').getByText('Bé:')).toBeVisible();
  await expect(childSelector(page)).toBeVisible();
});

test(title('TC_PAR_02'), async ({ page }) => {
  await login(page, 'parent1');
  const cards = [
    { heading: 'Hồ sơ các con', address: /\/parent\/children$/ },
    { heading: 'Đăng ký & Lịch bán trú', address: /\/parent\/lunch/ },
    { heading: 'Chuyên cần của con', address: /\/parent\/attendance/ },
  ];
  for (const card of cards) {
    await page.goto('/dashboard');
    await page.getByRole('heading', { name: card.heading, exact: true }).click();
    await expect(page, card.heading).toHaveURL(card.address);
  }
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Chuyên cần của con', exact: true })).toBeVisible();
  for (const staffCard of ['Lớp chủ nhiệm', 'Điểm danh hằng ngày', 'Hồ sơ học sinh', 'Quản lý tài khoản']) {
    await expect(page.getByRole('heading', { name: staffCard, exact: true })).toHaveCount(0);
  }
});

test(title('TC_PAR_03'), async ({ page }) => {
  const parent = await apiAs('parent1');
  const first = await childName(parent, 'HS001');
  const second = await childName(parent, 'HS031');
  await login(page, 'parent1');
  await page.goto('/parent/attendance');
  await chooseChild(page, first);
  const content = page.locator('main');
  await expect(content).toContainText(first);
  await chooseChild(page, second);
  await expect(childSelector(page)).toContainText('1B');
  await expect(content).toContainText(second);
  await expect(content).not.toContainText(first);
});

test(title('TC_PAR_04'), async ({ page }) => {
  const parent = await apiAs('parent1');
  await login(page, 'parent1');
  await childSelector(page).click();
  const options = page.getByRole('option');
  await expect(options).toHaveCount(3);
  for (const code of ['HS001', 'HS031', 'HS077']) {
    await expect(options.filter({ hasText: await childName(parent, code) })).toHaveCount(1);
  }
});

test(title('TC_PAR_05'), async ({ page }) => {
  await login(page, 'parent1');
  await page.goto('/parent/children');
  const children = [{ code: 'HS001', className: '1A' }, { code: 'HS031', className: '1B' }, { code: 'HS077', className: '2A' }];
  for (const child of children) {
    const card = page.locator('main .card').filter({ hasText: child.code }).last();
    for (const label of ['Mã định danh', 'Ngày sinh', 'Khối', 'Lớp', 'GVCN', child.className]) {
      await expect(card, `${child.code}: ${label}`).toContainText(label);
    }
    await expect(card.getByRole('button', { name: /chuyên cần/i }).or(card.getByRole('link', { name: /chuyên cần/i }))).toBeVisible();
    await expect(card.getByRole('button', { name: /bán trú|cơm/i }).or(card.getByRole('link', { name: /bán trú|cơm/i })).first()).toBeVisible();
  }
});

test(title('TC_PAR_06'), async ({ page }) => {
  await login(page, 'parent1');
  await expectNoAccess(page, '/students');
});

test(title('TC_PAR_07'), async ({ page }) => {
  await login(page, 'parent1');
  await expectNoAccess(page, '/board/requests');
});

test(title('TC_PAR_08'), async ({ page }) => {
  await login(page, 'parent1');
  await page.goto('/profile');
  await expect(page.getByLabel('Họ và tên')).toHaveValue(/.+/);
  await expect(page.getByLabel('Số điện thoại')).toBeEditable();
  const email = page.locator('input[value="parent1@gmail.com"]');
  await expect(email).toHaveValue('parent1@gmail.com');
  await expect(email).not.toBeEditable();
  await expect(page.locator('#profile-address')).toBeEditable();
  differsFromWorkbook("The occupation box is labelled 'NGHỀ NGHIỆP'.");
  await expect(page.locator('#profile-occupation')).toBeEditable();
  await expect(page.getByText('Danh sách học sinh phụ trách')).toBeVisible();
  for (const column of ['Mã HS', 'Họ và tên con', 'Lớp học', 'Ngày sinh', 'Mối quan hệ', 'Liên hệ chính']) {
    await expect(page.getByRole('region', { name: 'Danh sách học sinh phụ trách' }).locator('th', { hasText: column })).toBeVisible();
  }
});

test(title('TC_PAR_09'), async ({ page }) => {
  await login(page, 'parent1');
  await page.goto('/profile');
  const address = page.locator('#profile-address');
  const occupation = page.locator('#profile-occupation');
  await expect(address).toHaveValue(/.+/);
  const before = { address: await address.inputValue(), occupation: await occupation.inputValue() };
  const save = page.getByRole('button', { name: 'Lưu thay đổi' });
  await address.fill('12 Nguyễn Trãi, Thanh Xuân, Hà Nội');
  await occupation.fill('Kỹ sư phần mềm');
  await save.click();
  await expect(message(page, 'Cập nhật thông tin thành công.')).toBeVisible();
  await page.reload();
  await expect(address).toHaveValue('12 Nguyễn Trãi, Thanh Xuân, Hà Nội');
  await expect(occupation).toHaveValue('Kỹ sư phần mềm');
  await address.fill(before.address);
  await occupation.fill(before.occupation);
  await save.click();
  await expect(message(page, 'Cập nhật thông tin thành công.')).toBeVisible();
});

test(title('TC_PAR_10'), async ({ page }) => {
  await login(page, 'parent1');
  await page.goto('/profile');
  const name = page.getByLabel('Họ và tên');
  await expect(name).toHaveValue(/.+/);
  const before = await name.inputValue();
  let savedRequests = 0;
  page.on('request', (request) => { if (request.method() === 'PUT') savedRequests += 1; });
  await name.fill('');
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.locator('main').getByText('Vui lòng nhập họ và tên.')).toBeVisible();
  expect(savedRequests, 'requests sent').toBe(0);
  await page.reload();
  await expect(name).toHaveValue(before);
});

test(title('TC_PAR_11'), async ({ page }) => {
  await login(page, 'parent1');
  for (const address of ['/service/headcount', '/teacher/attendance', '/contact-book']) await expectNoAccess(page, address);
});

test(title('TC_PAR_12'), async ({ page }) => {
  const parent = await apiAs('parent1');
  const first = await childName(parent, 'HS001');
  const second = await childName(parent, 'HS031');
  await login(page, 'parent1');
  const content = page.locator('main');
  await test.step('/parent/leave-requests lists every child', async () => {
    await page.goto('/parent/leave-requests');
    const requests = (await (await parent.get('/api/leaverequests/my/paged?page=1&pageSize=50')).json()).data;
    const childrenWithLeave = new Set<string>();
    for (const leave of requests.items) childrenWithLeave.add(leave.studentName);
    for (const name of childrenWithLeave) await expect(content).toContainText(name);
  });
  for (const address of ['/parent/contact-book', '/parent/requests', '/parent/attendance', '/parent/lunch']) {
    await test.step(address, async () => {
      await page.goto(address);
      await chooseChild(page, first);
      await expect(content, `${address} of the first child`).toContainText(first);
      await chooseChild(page, second);
      await expect(content, `${address} of the second child`).toContainText(second);
      await expect(content, `${address} no longer shows the first child`).not.toContainText(first);
    });
  }
});
