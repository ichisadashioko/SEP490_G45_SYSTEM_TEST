// Workbook sheet "Service Staff Feature" (11_service_staff_feature.md): the pages of other roles, the receipt list, the change
// log and the CSV files of the kitchen. The lunch of the disposable child is cancelled through the API.
import type { Page } from '@playwright/test';
import { apiAs } from '../lib/api';
import { downloadedBytes } from '../lib/downloads';
import { expect, test } from '../lib/fixtures';
import { chooseOption, login, note } from '../lib/ui';
import { BEFORE_CUTOFF, SCHOOL_DAY, bodyRows, differsFromWorkbook, expectNoAccess, message, setSchoolClock, title } from './cases';
import { dataOf } from './people';

const CANCEL_REASON = 'Con đi khám răng buổi trưa';
const HS001 = { id: 1, code: 'HS001', name: 'Trần Gia Lan', className: '1A' };

test.beforeAll(async () => {
  await setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF);
  // One cancelled lunch of the day, for the list of cancelled lunches and the change log
  const parent = await apiAs('parent1');
  await parent.post('/api/lunch/cancel', { data: { studentId: HS001.id, lunchDate: SCHOOL_DAY, date: SCHOOL_DAY, reason: CANCEL_REASON } });
});

async function openTab(page: Page, tab: 'summary' | 'students' | 'logs' | 'report') {
  await login(page, 'kitchen1');
  await page.goto(`/service/headcount?tab=${tab}`);
  await expect(page.locator('main')).not.toContainText('Đang tải');
}
const receiptSearch = (page: Page) => page.getByPlaceholder('Tìm tên hoặc mã học sinh...');
const statusFilter = (page: Page) => page.getByRole('combobox').filter({ hasText: /Đang còn hiệu lực|Đã hủy trong ngày|Tất cả bản ghi/ });
const pageSize = (page: Page) => page.getByRole('combobox').filter({ hasText: / dòng$/ });

const PAGES_OF_OTHER_ROLES = [
  { id: 'TC_SVC_01', addresses: ['/students'] },
  { id: 'TC_SVC_02', addresses: ['/teacher/attendance'] },
  { id: 'TC_SVC_11', addresses: ['/office/requests', '/board/requests', '/classes'] },
  { id: 'TC_SVC_12', addresses: ['/parent/lunch'] },
];
for (const other of PAGES_OF_OTHER_ROLES) {
  test(title(other.id), async ({ page }) => {
    await login(page, 'kitchen1');
    for (const address of other.addresses) await expectNoAccess(page, address);
  });
}

test(title('TC_SVC_03'), async ({ page }) => {
  await openTab(page, 'students');
  await chooseOption(page, statusFilter(page), 'Tất cả bản ghi đăng ký');
  await receiptSearch(page).fill(HS001.code);
  await expect(bodyRows(page)).toHaveCount(1);
  await expect(bodyRows(page)).toContainText(HS001.name);
  differsFromWorkbook('Other students of the demo data have the same full name, so the search by name may list more than HS001.');
  await receiptSearch(page).fill(HS001.name);
  await expect(bodyRows(page).filter({ hasText: HS001.code })).toHaveCount(1);
  for (const row of await bodyRows(page).all()) await expect(row).toContainText(HS001.name);
});

test(title('TC_SVC_04'), async ({ page }) => {
  note(test, 'deviation', 'The lunch of HS001 is cancelled by the parent through the API.');
  await openTab(page, 'students');
  await statusFilter(page).click();
  await expect(page.getByRole('option')).toHaveText(['Đang còn hiệu lực (Thực ăn)', 'Đã hủy trong ngày', 'Tất cả bản ghi đăng ký']);
  await page.getByRole('option', { name: 'Đã hủy trong ngày' }).click();
  const cancelled = bodyRows(page);
  await expect(cancelled.filter({ hasText: HS001.code })).toContainText(CANCEL_REASON);
  for (const row of await cancelled.all()) await expect(row).toContainText('Đã hủy');
});

test(title('TC_SVC_05'), async ({ page }) => {
  await openTab(page, 'students');
  await pageSize(page).click();
  await expect(page.getByRole('option')).toHaveText(['10 dòng', '20 dòng', '50 dòng']);
  await page.getByRole('option', { name: '20 dòng' }).click();
  await expect(bodyRows(page)).toHaveCount(20);
  const total = Number(await page.locator('main').getByText(/^Hiển thị/).first().locator('strong').nth(1).innerText());
  await expect(page.getByText(`Trang 1 / ${Math.ceil(total / 20)}`)).toBeVisible();
});

test(title('TC_SVC_06'), async ({ page }) => {
  await openTab(page, 'students');
  await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Tất cả các lớp' }), /1B/);
  await chooseOption(page, pageSize(page), '50 dòng');
  const board = await dataOf(await (await apiAs('kitchen1')).get(`/api/lunch/live-board?date=${SCHOOL_DAY}`));
  const mealsOf1B = board.studentMeals.filter((meal: { className: string; isActive: boolean }) => meal.className === '1B' && meal.isActive);
  expect(mealsOf1B.length, 'lunches of 1B').toBeGreaterThan(0);
  await expect(bodyRows(page)).toHaveCount(mealsOf1B.length);
  await expect(page.getByText('Trang 1 / 1')).toBeVisible();
});

test(title('TC_SVC_07'), async ({ page }) => {
  await openTab(page, 'students');
  await receiptSearch(page).fill('ZZZ-NO-MATCH');
  differsFromWorkbook("The app's general empty text is shown: 'Không có dữ liệu phù hợp để hiển thị.'");
  await expect(bodyRows(page)).toHaveText('Không có dữ liệu phù hợp để hiển thị.');
});

test(title('TC_SVC_08'), async ({ page }) => {
  await openTab(page, 'logs');
  const search = page.getByPlaceholder('Tìm tên, mã học sinh, lớp hoặc lý do...');
  const entry = bodyRows(page).filter({ hasText: HS001.code });
  for (const keyword of ['khám răng', HS001.name, HS001.className]) {
    await test.step(keyword, async () => {
      await search.fill(keyword);
      await expect(entry.first()).toContainText(CANCEL_REASON);
      for (const row of await bodyRows(page).all()) await expect(row).toContainText(keyword);
    });
  }
  await search.fill('');
  const typeFilter = page.getByRole('combobox').filter({ hasText: /Tất cả biến động|Phụ huynh báo hủy|Khôi phục suất ăn/ });
  await chooseOption(page, typeFilter, 'Phụ huynh báo hủy');
  await expect(entry.first()).toBeVisible();
  await chooseOption(page, typeFilter, 'Khôi phục suất ăn');
  await expect(entry.filter({ hasText: CANCEL_REASON })).toHaveCount(0);
});

/** The lines of a CSV file without its byte order mark and without empty lines. */
function csvLines(file: Buffer): string[] {
  const lines: string[] = [];
  for (const line of file.toString('utf8').replace('\uFEFF', '').split('\n')) {
    if (line.trim() !== '') lines.push(line.trim());
  }
  return lines;
}

test(title('TC_SVC_09'), async ({ page }) => {
  await openTab(page, 'summary');
  await expect(bodyRows(page).filter({ hasText: 'Lớp 1A' }).first()).toBeVisible();
  const classes = await bodyRows(page).filter({ hasText: /Khối|\d[A-E]/ }).allInnerTexts();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Xuất CSV ngày' }).first().click();
  const file = csvLines(await downloadedBytes(await downloading));
  await expect(message(page, 'Đã xuất file CSV tổng hợp ngày!')).toBeVisible();
  for (const className of ['1A', '1B', '1C', '2A', '3A', '4A', '5A']) {
    expect(classes.some((row) => row.includes(className)), `the table has ${className}`).toBeTruthy();
    expect(file.filter((line) => line.includes(className)), `the file has one row for ${className}`).toHaveLength(1);
  }
});

test(title('TC_SVC_10'), async ({ page }) => {
  await openTab(page, 'report');
  const exportButton = page.getByRole('button', { name: /Xuất CSV/ }).first();
  await expect(exportButton).toBeVisible();
  await expect(bodyRows(page).first()).toBeVisible();
  const downloading = page.waitForEvent('download');
  await exportButton.click();
  const file = csvLines(await downloadedBytes(await downloading));
  await expect(message(page, 'Đã xuất file CSV báo cáo thống kê suất ăn.')).toBeVisible();
  for (const row of await bodyRows(page).all()) {
    const firstCell = (await row.locator('td').first().innerText()).trim();
    expect(file.join('\n'), firstCell).toContain(firstCell);
  }
});
