// Every search box and list filter of the app, with texts that match, texts that match nothing and hostile texts (no Jira
// key). Requirements: UC-09 student list, UC-17 classes, UC-41 requests, UC-52 audit log, UC-54 accounts, UC-33 meal board.
//   IN_SEA_xx  one test per search box: a known text is found (also with spaces around it and in capital letters); text of
//              no row, wildcards, SQL, script text and 500 characters find nothing and break nothing; an emptied box shows the
//              list again
//   IN_SEA_15  adding students to a class: search box and choice boxes; IN_SEA_16 class details: choice boxes
//   IN_FIL_01  every choice of every list filter opens without an error
//   IN_FIL_02  audit log: dates and the page number box
//   IN_FIL_03  search boxes that open a list of choices (attendance class)
// It changes no data.
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../lib/fixtures';
import { login } from '../lib/ui';
import { addDays, today } from '../lib/data';
import { checkSearchBox, INPUT_TEST_TIMEOUT_MS, InputProbe } from '../lib/input-probe';

test.describe.configure({ timeout: INPUT_TEST_TIMEOUT_MS });

type SearchScreen = {
  id: string;
  title: string;
  account: string;
  path: string;
  /** Opens the part of the page with the box, when it is not there at once. */
  open?: (page: Page) => Promise<void>;
  box: (page: Page) => Locator;
  /** How the search starts; without it the list follows the typing. */
  submit?: 'enter';
  rows: (page: Page) => Locator;
  known: string;
};
const tableRows = (page: Page) => page.locator('tbody tr');

const SEARCH_SCREENS: SearchScreen[] = [
  {
    id: 'IN_SEA_01', title: 'student list (UC-09)', account: 'office1', path: '/students', known: 'HS001', submit: 'enter',
    box: (page) => page.getByPlaceholder('Tìm theo Mã học sinh hoặc Họ tên...'), rows: tableRows,
  },
  {
    id: 'IN_SEA_02', title: 'user accounts (UC-54)', account: 'admin', path: '/admin/users', known: 'teacher1@sawp.edu.vn', submit: 'enter',
    box: (page) => page.getByPlaceholder('Tìm theo họ tên, email, SĐT...'), rows: tableRows,
  },
  {
    id: 'IN_SEA_03', title: 'staff directory (UC-16)', account: 'board1', path: '/staff', known: 'teacher1@sawp.edu.vn',
    box: (page) => page.getByPlaceholder('Tìm theo tên, mã NV, phòng ban, SĐT, email...'), rows: tableRows,
  },
  {
    id: 'IN_SEA_04', title: 'homeroom roster (UC-19)', account: 'teacher1', path: '/teacher/roster', known: 'HS001',
    box: (page) => page.getByPlaceholder('Tìm tên, mã học sinh, tên phụ huynh, SĐT...'), rows: tableRows,
  },
  {
    id: 'IN_SEA_05', title: 'lunch list of the class (UC-37)', account: 'teacher1', path: '/teacher/boarding', known: 'HS001',
    box: (page) => page.getByPlaceholder('Tìm học sinh theo mã hoặc tên').or(page.getByLabel('Tìm học sinh theo mã hoặc tên')).first(), rows: tableRows,
  },
  {
    id: 'IN_SEA_06', title: 'meal board, students (UC-33)', account: 'kitchen1', path: '/service/headcount?tab=students', known: 'HS001',
    box: (page) => page.getByPlaceholder('Tìm tên hoặc mã học sinh...'), rows: tableRows,
  },
  {
    id: 'IN_SEA_09', title: 'attendance summary, student (UC-25)', account: 'teacher1', path: '/teacher/attendance', known: 'HS001',
    open: async (page) => page.getByRole('tab', { name: 'Thống kê chuyên cần' }).click(),
    box: (page) => page.getByLabel('Tìm học sinh trong báo cáo'), rows: tableRows,
  },
];

for (const screen of SEARCH_SCREENS) {
  test(`${screen.id} [${screen.title}] search box: found, not found and hostile texts`, async ({ page }) => {
    await login(page, screen.account);
    await page.goto(screen.path);
    if (screen.open) await screen.open(page);
    const box = screen.box(page);
    await expect(box).toBeVisible();
    const probe = new InputProbe(page);
    await checkSearchBox(page, probe, {
      box, rows: screen.rows(page), known: screen.known,
      submit: screen.submit === 'enter' ? () => box.press('Enter') : undefined,
    });
  });
}

/** Boxes whose list may be empty in the demo data: only that no text breaks the page. */
const OTHER_SEARCH_BOXES: { id: string; title: string; account: string; path: string; placeholder?: string; label?: string }[] = [
  { id: 'IN_SEA_07', title: 'parent accounts already created (UC-55)', account: 'office1', path: '/office/account-requests?tab=created', label: 'Tìm tài khoản đã tạo' },
  { id: 'IN_SEA_08', title: 'parent accounts already created, System Administrator (UC-55)', account: 'admin', path: '/admin/account-requests', label: 'Tìm tài khoản đã tạo' },
  { id: 'IN_SEA_10', title: 'requests of Office Staff (UC-41)', account: 'office1', path: '/office/requests', placeholder: 'Tìm theo tên học sinh, mã đơn, phụ huynh...' },
  { id: 'IN_SEA_11', title: 'requests of the School Board (UC-42)', account: 'board1', path: '/board/requests', placeholder: 'Tìm theo tên học sinh, mã đơn, phụ huynh...' },
  { id: 'IN_SEA_12', title: 'meal change log (UC-33)', account: 'kitchen1', path: '/service/headcount?tab=logs', placeholder: 'Tìm tên, mã học sinh, lớp hoặc lý do...' },
  { id: 'IN_SEA_13', title: 'audit log (UC-52)', account: 'admin', path: '/system/audit-logs', placeholder: 'Tìm theo tên người thực hiện, nội dung...' },
  { id: 'IN_SEA_14', title: 'parent records without an account (UC-55)', account: 'office1', path: '/office/account-requests', placeholder: 'Tìm theo tên, email, mã hoặc tên học sinh' },
];
const HOSTILE_TEXTS = ['zzqqkhongco', '%', '_', "' OR '1'='1", '<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '\\', '[', '(((', '😊', 'a'.repeat(500), '   ', ''];

for (const screen of OTHER_SEARCH_BOXES) {
  test(`${screen.id} [${screen.title}] search box: no text breaks the page`, async ({ page }) => {
    await login(page, screen.account);
    await page.goto(screen.path);
    const box = (screen.label ? page.getByLabel(screen.label) : page.getByPlaceholder(screen.placeholder ?? ''));
    await expect(box).toBeVisible();
    const probe = new InputProbe(page);
    for (const text of HOSTILE_TEXTS) {
      await test.step(`"${text.slice(0, 30)}"`, async () => {
        await box.fill(text);
        await box.press('Enter');
        await page.waitForLoadState('networkidle');
        await expect(box, 'the page still stands').toHaveValue(text);
        probe.expectNoProblem(text);
      });
    }
  });
}

const FILTER_SCREENS = [
  { account: 'office1', path: '/students' },
  { account: 'office1', path: '/staff' },
  { account: 'office1', path: '/classes' },
  { account: 'office1', path: '/office/requests' },
  { account: 'office1', path: '/office/calendar' },
  { account: 'office1', path: '/contact-book' },
  { account: 'board1', path: '/board/requests' },
  { account: 'admin', path: '/admin/users' },
  { account: 'admin', path: '/system/audit-logs' },
  { account: 'teacher1', path: '/teacher/roster' },
  { account: 'teacher1', path: '/teacher/contact-book' },
  { account: 'teacher1', path: '/teacher/attendance' },
  { account: 'kitchen1', path: '/service/headcount?tab=students' },
  { account: 'kitchen1', path: '/service/headcount?tab=logs' },
  { account: 'parent1', path: '/parent/attendance' },
];

for (const screen of FILTER_SCREENS) {
  test(`IN_FIL_01 every choice of every list filter opens without an error: ${screen.account} ${screen.path}`, async ({ page }) => {
    await login(page, screen.account);
    await page.goto(screen.path);
    await page.waitForLoadState('networkidle');
    const probe = new InputProbe(page);
    // A long list (e.g. every class) is checked at its first choices: they all go through the same code
    const mostChoices = 8;
    const filters = page.locator('main').getByRole('combobox');
    const filterCount = await filters.count();
    for (let i = 0; i < filterCount; i++) {
      // Opened again for each filter: the last choice of the one before may leave an empty list without its page-size box
      if (i > 0) {
        await page.goto(screen.path);
        await page.waitForLoadState('networkidle');
      }
      const filter = filters.nth(i);
      if (!(await filter.isVisible()) || !(await filter.isEnabled())) continue;
      await filter.click();
      const choiceCount = Math.min(await page.getByRole('option').count(), mostChoices);
      await page.keyboard.press('Escape');
      for (let choice = 0; choice < choiceCount; choice++) {
        if ((await filters.count()) <= i || !(await filters.nth(i).isVisible())) break;
        await filters.nth(i).click();
        const option = page.getByRole('option').nth(choice);
        const label = (await option.textContent()) ?? '';
        if ((await option.getAttribute('aria-disabled')) === 'true') {
          await page.keyboard.press('Escape');
          continue;
        }
        await option.click();
        await page.waitForLoadState('networkidle');
        probe.expectNoProblem(`filter ${i + 1}, choice "${label}"`);
      }
    }
    await expect(page.getByRole('heading').first(), 'the page still stands').toBeVisible();
  });
}

test('IN_FIL_02 [UC-52] audit log: dates and the page number box', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/system/audit-logs');
  const probe = new InputProbe(page);
  const from = page.locator('#audit-from-date');
  const to = page.locator('#audit-to-date');
  for (const box of [from, to]) {
    for (const wrong of ['31/02/2026', 'abc', '2026-01-01']) {
      await box.fill(wrong);
      await box.blur();
      await expect(box, wrong).toHaveAttribute('aria-invalid', 'true');
    }
    await box.fill('');
  }
  await test.step('a range the wrong way round breaks nothing', async () => {
    await from.fill(today().split('-').reverse().join('/'));
    await to.fill(addDays(today(), -10).split('-').reverse().join('/'));
    await to.blur();
    await page.waitForLoadState('networkidle');
    probe.expectNoProblem('a range the wrong way round');
    await from.fill('');
    await to.fill('');
    await to.blur();
    await page.waitForLoadState('networkidle');
  });

  const jump = page.getByLabel('Số trang');
  const go = page.getByRole('button', { name: 'Đi tới' });
  if (await jump.count() === 0) return;
  await jump.fill('');
  await expect(go, 'no page number').toBeDisabled();
  for (const number of ['0', '-5', '999999', '1.5']) {
    await test.step(`page ${number}`, async () => {
      await jump.fill(number);
      if (await go.isEnabled()) await go.click();
      await page.waitForLoadState('networkidle');
      probe.expectNoProblem(`page ${number}`);
      await expect(jump).toBeVisible();
    });
  }
});

test('IN_FIL_03 [UC-21] the class box of the attendance page: typing narrows the choices', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/teacher/attendance');
  await page.waitForLoadState('networkidle');
  await page.locator('#attendance-class').click();
  const search = page.locator('input:focus');
  await search.fill('1A');
  await expect(page.getByRole('option', { name: /1A/ }).first()).toBeVisible();
  for (const text of ['zzqqkhongco', "' OR '1'='1", '<script>alert(1)</script>', '((']) {
    await search.fill(text);
    await expect(page.getByRole('option')).toHaveCount(0);
    await expect(page.getByText('Không tìm thấy kết quả phù hợp')).toBeVisible();
  }
});

/** Opens the class list of Office Staff. */
async function openClasses(page: Page) {
  await login(page, 'office1');
  await page.goto('/classes');
  await expect(page.getByRole('button', { name: 'Chi tiết lớp' }).first()).toBeVisible();
}

test('IN_SEA_15 [UC-18] adding students to a class: search box and the boxes of the students', async ({ page }) => {
  await openClasses(page);
  await page.getByRole('button', { name: 'Bổ sung HS' }).and(page.locator(':enabled')).first().click();
  const dialog = page.getByRole('dialog');
  const box = dialog.getByPlaceholder('Tìm theo mã học sinh hoặc họ tên...');
  const chosen = dialog.getByText(/^Đã chọn: \d+$/);
  const rows = dialog.locator('tbody tr');
  const probe = new InputProbe(page);
  await expect(chosen).toHaveText('Đã chọn: 0');
  for (const text of HOSTILE_TEXTS) {
    await box.fill(text);
    await page.waitForTimeout(500); // the list follows the typing after 0.3 s
    probe.expectNoProblem(text.slice(0, 30));
  }
  await box.fill('zzqqkhongco');
  await expect(dialog.getByText(/^Không có học sinh nào chưa được phân lớp/)).toBeVisible();
  await box.fill('');
  const isAnyone = await rows.first().waitFor({ timeout: 4_000 }).then(() => true, () => false);
  test.skip(!isAnyone, 'every student has a class, so there is nobody to choose');
  await rows.first().getByRole('checkbox').check();
  await expect(chosen).toHaveText('Đã chọn: 1');
  await rows.first().getByRole('checkbox').uncheck();
  await expect(chosen).toHaveText('Đã chọn: 0');
});

test('IN_SEA_16 [UC-17] class details: the boxes that choose students', async ({ page }) => {
  await openClasses(page);
  await page.getByRole('button', { name: 'Chi tiết lớp' }).first().click();
  const dialog = page.getByRole('dialog');
  const students = dialog.locator('tbody').getByRole('checkbox');
  const all = dialog.getByTitle('Chọn / Bỏ chọn tất cả học sinh');
  await expect(students.first()).toBeVisible();
  const total = await students.count();
  await all.check();
  await expect(dialog.getByRole('button', { name: `Gỡ ${total} học sinh đã chọn` })).toBeVisible();
  await students.first().uncheck();
  await expect(all).not.toBeChecked();
  await all.check();
  await all.uncheck();
  await expect(dialog.getByRole('button', { name: /^Gỡ \d+ học sinh đã chọn$/ })).toHaveCount(0);
});
