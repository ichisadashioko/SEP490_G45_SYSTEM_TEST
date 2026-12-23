// Every value a user may change in the address bar (no Jira key): parameters after "?", ids in the path, unknown addresses,
// and addresses of another role. Requirements: UC-01 sign in, UC-06 new password link, BR-01 access by role.
//   IN_URL_01  pages opened by an emailed link: missing, wrong and hostile tokens
//   IN_URL_02  every parameter and id with wrong, hostile and very long values: the page stands and says what is missing
//   IN_URL_03  unknown addresses, signed out and signed in
//   IN_URL_04  every page of every other role is refused
//   IN_URL_05  every page asks for a sign-in when nobody is signed in
//   IN_URL_06  the month box of the child's attendance page: emptied, and text in the address
// Specs 45 (ROSTER_04, YEAR_01, YEAR_05) cover ?studentId of the roster and ?schoolYearId of the classes page. No data changes.
import type { Page } from '@playwright/test';
import { expect, test } from '../lib/fixtures';
import { login } from '../lib/ui';
import { ROLE_SCREENS } from '../lib/screens';
import { INPUT_TEST_TIMEOUT_MS, InputProbe, lettersOf } from '../lib/input-probe';

test.describe.configure({ timeout: INPUT_TEST_TIMEOUT_MS });

const LINK_ERROR = 'Liên kết không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.';
const HOSTILE_VALUES = ['', 'abc', '0', '-1', '1.5', '999999999', '99999999999999999999', '<script>alert(1)</script>', "' OR '1'='1", '../../etc/passwd', '%00', lettersOf(1000)];
/** Texts a page shows when a calculation got something that is no number or no date. */
const BROKEN_VALUE = /\bNaN\b|undefined|Invalid Date|\[object Object\]/;

/** The page shows its content, and none of the texts of a failed calculation. */
async function expectPageStands(page: Page, probe: InputProbe, label: string) {
  await page.waitForLoadState('networkidle');
  await expect(page.locator('body'), `${label}: the page is not blank`).toContainText(/\p{L}{2,}/u);
  const text = await page.locator('body').innerText();
  expect(text.match(BROKEN_VALUE)?.[0] ?? null, `${label}: a broken value on the page`).toBeNull();
  probe.expectNoProblem(label);
}

test('IN_URL_01 [UC-06 E3] pages opened by an emailed link: missing, wrong and hostile tokens', async ({ page }) => {
  const probe = new InputProbe(page);
  for (const address of ['/activate', '/reset-password']) {
    for (const query of ['', '?token=', '?token=abc', `?token=${encodeURIComponent('<script>alert(1)</script>')}`, `?token=${lettersOf(2000)}`, '?other=1']) {
      await test.step(`${address}${query.slice(0, 40)}`, async () => {
        await page.goto(`${address}${query}`);
        const newPassword = page.locator('#new-password');
        const banner = page.getByText(LINK_ERROR).first();
        await expect(newPassword.or(banner).first()).toBeVisible();
        if (await newPassword.isVisible()) {
          await newPassword.fill('Abc@12345');
          await page.locator('#confirm-password').fill('Abc@12345');
          await page.locator('#btn-set-password').click();
        }
        await expect(banner).toBeVisible();
        probe.expectNoProblem(address + query);
      });
    }
  }
  for (const query of ['', '?token=', '?token=abc', `?token=${lettersOf(2000)}`]) {
    await test.step(`/confirm-email-change${query.slice(0, 40)}`, async () => {
      await page.goto(`/confirm-email-change${query}`);
      await expect(page.getByText(/không hợp lệ|hết hạn/).first()).toBeVisible();
      probe.expectNoProblem(query);
    });
  }
  await page.goto('/login?expired=1');
  await expect(page.getByText('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')).toBeVisible();
  await page.goto('/login?expired=%3Cscript%3E');
  await expect(page.getByText('Phiên đăng nhập đã hết hạn.')).toHaveCount(0);
});

/** Every address with a value in it; {value} is replaced by the hostile values. */
const ADDRESSES = [
  { account: 'parent1', address: '/parent/attendance?studentId={value}' },
  { account: 'parent1', address: '/parent/attendance?month={value}' },
  { account: 'parent1', address: '/parent/lunch?studentId={value}' },
  { account: 'parent1', address: '/parent/lunch?month={value}' },
  { account: 'parent1', address: '/parent/lunch?openRegister={value}' },
  { account: 'parent1', address: '/parent/contact-book?lunchRegistrationMonth={value}' },
  { account: 'office1', address: '/office/account-requests?guardianIds={value}' },
  { account: 'office1', address: '/office/account-requests?guardianIds=1&source={value}&ref={value}' },
  { account: 'office1', address: '/office/account-requests?tab={value}' },
  { account: 'office1', address: '/contact-book?classId={value}' },
  { account: 'office1', address: '/classes/import?schoolYearId={value}' },
  { account: 'office1', address: '/students/{value}' },
  { account: 'teacher1', address: '/teacher/leave-requests/{value}' },
  { account: 'teacher1', address: '/teacher/leave-requests?requestId={value}' },
  { account: 'teacher1', address: '/teacher/attendance?classId={value}' },
  { account: 'teacher1', address: '/teacher/attendance?date={value}' },
  { account: 'teacher1', address: '/teacher/attendance?session={value}' },
  { account: 'kitchen1', address: '/service/headcount?tab={value}' },
];

for (const entry of ADDRESSES) {
  test(`IN_URL_02 wrong values in the address: ${entry.address} (${entry.account})`, async ({ page }) => {
    await login(page, entry.account);
    const probe = new InputProbe(page);
    for (const value of HOSTILE_VALUES) {
      await test.step(`"${value.slice(0, 30)}"`, async () => {
        await page.goto(entry.address.replaceAll('{value}', encodeURIComponent(value)));
        await expect(page.locator('main').getByRole('heading').or(page.getByRole('alert')).first()).toBeVisible();
        await expectPageStands(page, probe, `${entry.address} with "${value.slice(0, 30)}"`);
      });
    }
  });
}

test('IN_URL_02 [UC-33] an unknown tab of the meal board shows a tab, not an empty page', async ({ page }) => {
  await login(page, 'kitchen1');
  await page.goto('/service/headcount?tab=khong-co');
  // The first tab has the count per class; without any tab nothing is below the page's buttons
  await expect(page.getByRole('button', { name: 'Xuất CSV ngày' })).toBeVisible();
});

test('IN_URL_02 [UC-09, UC-18] a student or school year that does not exist is named', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students/abc');
  await expect(page.getByRole('alert').filter({ hasText: 'Mã hồ sơ học sinh không hợp lệ.' })).toBeVisible();
  await page.goto('/students/999999999');
  await expect(page.getByText('Không tìm thấy hồ sơ học sinh.').first()).toBeVisible();
  await page.goto('/classes/import?schoolYearId=abc');
  await expect(page.getByRole('alert').filter({ hasText: 'Không tìm thấy năm học để nhập xếp lớp.' })).toBeVisible();
});

const UNKNOWN_ADDRESSES = ['/khong-co-trang', '/students/1/edit/abc', '/admin', '/%3Cscript%3E', '//example.test', '/login/abc'];

test('IN_URL_03 unknown addresses lead to a page of SAWP, signed out and signed in', async ({ page }) => {
  const probe = new InputProbe(page);
  const origin = new URL(test.info().project.use.baseURL ?? 'http://localhost:5173').origin;
  for (const address of UNKNOWN_ADDRESSES) {
    await page.goto(`${origin}${address}`);
    await expect(page, address).toHaveURL(/\/login$/);
  }
  await login(page, 'office1');
  for (const address of UNKNOWN_ADDRESSES) {
    await page.goto(`${origin}${address}`);
    await expect(page, address).toHaveURL(/\/(login|dashboard)$/);
    expect(new URL(page.url()).origin, 'still in SAWP').toBe(origin);
    probe.expectNoProblem(address);
  }
});

const SHARED_ADDRESSES = ['/dashboard', '/profile'];

/** Addresses of another role that a role may open too (BR-01; the School Board reads, and handles its own part). */
const ALSO_ALLOWED: Record<string, string[]> = {
  office1: ['/teacher/attendance', '/service/headcount', '/system/audit-logs'],
  board1: ['/teacher/attendance', '/teacher/leave-requests', '/service/headcount', '/students', '/classes', '/system/audit-logs', '/staff', '/notifications/broadcast', '/contact-book'],
  admin: ['/staff'],
};

for (const account of ['parent1', 'teacher1', 'office1', 'board1', 'kitchen1', 'admin']) {
  test(`IN_URL_04 [BR-01] pages of the other roles are refused: ${account}`, async ({ page }) => {
    const own = new Set<string>();
    for (const screen of ROLE_SCREENS) if (screen.account === account) own.add(screen.path.split('?')[0]);
    const others = new Set<string>();
    for (const screen of ROLE_SCREENS) {
      const address = screen.path.split('?')[0];
      const isAllowed = own.has(address) || SHARED_ADDRESSES.includes(address) || (ALSO_ALLOWED[account] ?? []).includes(address);
      if (!isAllowed) others.add(address);
    }
    await login(page, account);
    const probe = new InputProbe(page);
    const opened: string[] = [];
    for (const address of others) {
      await page.goto(address);
      await page.waitForLoadState('networkidle');
      if (new URL(page.url()).pathname === address) opened.push(address);
      probe.expectNoProblem(address);
    }
    expect(opened, 'pages of another role that opened').toEqual([]);
  });
}

test('IN_URL_05 [BR-01] every page asks for a sign-in when nobody is signed in', async ({ page }) => {
  const addresses = new Set<string>();
  for (const screen of ROLE_SCREENS) addresses.add(screen.path);
  addresses.add('/change-password');
  for (const address of addresses) {
    await page.goto(address);
    await expect(page, address).toHaveURL(/\/login/);
  }
});

test('IN_URL_06 [UC-24] the month box of the child attendance page can be emptied', async ({ page }) => {
  await login(page, 'parent1');
  await page.goto('/parent/attendance');
  const probe = new InputProbe(page);
  const month = page.locator('#month');
  await expect(month).toBeVisible();
  for (const other of ['2026-01', '1900-01', '9999-12']) {
    await month.fill(other);
    await expectPageStands(page, probe, `month ${other}`);
  }
  await month.fill('');
  await expectPageStands(page, probe, 'an emptied month box');
});
