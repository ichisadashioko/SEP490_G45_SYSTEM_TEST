// Spec 41 – a turning spinner while the server reads and checks an Excel file (student, staff and class imports).
// No Jira issue. Requirement: UC-10, UC-21, UC-54 A6 (the import previews). A large file takes a few seconds on the
// server; the screen said nothing meanwhile. Each test holds the server's answer for a moment (the request is
// answered by the real API, only later), checks that the progress line shows with its words and a turning icon, and
// that it is gone once the answer arrives. Previews save nothing; the class test uses an empty Draft year (made and
// deleted when there is none).
import type { Page, Route } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { login, note } from '../lib/ui';
import { apiAs } from '../lib/api';
import { buildXlsx, buildXlsxSheets } from '../lib/xlsx';
import { emptyDraftYear } from '../lib/draft-year';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
// How long the server's answer is held back, so the progress line can be checked
const HOLD_ANSWER_MS = 2500;
const CHECKING_TEXT = 'Đang đọc và kiểm tra Excel file…';

/** Answers requests to the URL pattern with the real API's answer, but only after a delay. */
async function holdAnswers(page: Page, urlPattern: RegExp) {
  await page.route(urlPattern, async (route: Route) => {
    const answer = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, HOLD_ANSWER_MS));
    await route.fulfill({ response: answer });
  });
}

/** The progress line is shown with its words and its icon turns. */
async function expectProgress(page: Page) {
  const progress = page.getByTestId('import-progress');
  await expect(progress).toBeVisible();
  await expect(progress).toContainText(CHECKING_TEXT);
  await expect(progress).toHaveAttribute('role', 'status');
  const animation = await progress.locator('svg').evaluate((icon) => getComputedStyle(icon).animationName);
  expect(animation, 'the icon turns').toBe('spin');
  await test.info().attach('import-progress', { body: await page.screenshot(), contentType: 'image/png' });
}

test('IMP_PROGRESS_01 UC-10: the student import shows a spinner while the file is checked', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students/import');
  await page.getByRole('radio', { name: /Chỉ thêm mới/ }).check();
  await holdAnswers(page, /\/api\/students\/import\/parse/);
  await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles({
    name: 'hoc_sinh.xlsx', mimeType: XLSX_TYPE,
    buffer: buildXlsx([['Mã học sinh (*)'], ['HS2027999']]),
  });
  await expectProgress(page);
  await expect(page.getByTestId('import-progress')).toHaveCount(0, { timeout: 10_000 });
});

test('IMP_PROGRESS_02 UC-54 A6: the staff import shows a spinner while the file is checked', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/users/import');
  await holdAnswers(page, /\/api\/admin\/staff\/import\/preview/);
  await page.getByLabel('Excel file nhân sự', { exact: true }).setInputFiles({
    name: 'nhan_su.xlsx', mimeType: XLSX_TYPE,
    buffer: buildXlsx([['Họ và tên (*)', 'Email (*)', 'SĐT (10 số)', 'Vai trò (*)', 'Mã nhân viên', 'Chức vụ', 'Tổ / Bộ phận'],
      ['Nguyễn Văn An', 'an.progress@truong.edu.vn', '', 'Giáo vụ / Văn phòng', '', '', '']]),
  });
  await expectProgress(page);
  await expect(page.getByTestId('import-progress')).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole('table', { name: 'Xem trước Excel file nhân sự' })).toBeVisible();
});

test('IMP_PROGRESS_03 UC-21: the class import shows a spinner while the file is checked', async ({ page }) => {
  // An empty Draft year after the active one: an existing one is used as it is, otherwise one is made and deleted
  const office = await apiAs('office1');
  const year = await emptyDraftYear(office);
  try {
    await login(page, 'office1');
    await page.goto('/classes');
    await page.getByRole('combobox').filter({ hasText: /Năm học/ }).first().click();
    await page.getByRole('option', { name: new RegExp(`Năm học ${year.yearName}`) }).click();
    await page.getByRole('button', { name: /Nhập xếp lớp từ Excel file/ }).first().click();
    await page.getByLabel('Excel file dữ liệu xếp lớp').setInputFiles({
      name: 'xep_lop.xlsx', mimeType: XLSX_TYPE,
      buffer: buildXlsxSheets([
        { name: 'Lop', rows: [['Class name', 'Grade', 'Homeroom teacher code'], ['1A', '1', '']] },
        { name: 'HocSinh', rows: [['Student code', 'Full name', 'Class name']] },
      ]),
    });
    await holdAnswers(page, /\/import\/preview/);
    await page.getByRole('button', { name: 'Kiểm tra Excel file' }).click();
    await expectProgress(page);
    await expect(page.getByTestId('class-import-preview')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('import-progress')).toHaveCount(0);
  } finally {
    if (year.made) await office.delete(`/api/classes/school-years/${year.id}?force=true`);
  }
});

// A file over 5 MB: the web client refuses it before uploading, and the server gives the same reason when it is sent
// anyway (before, the student and staff imports answered with a meaningless "Giá trị của trường 'Dữ liệu' …").
const FILE_TOO_LARGE_TEXT = 'Chỉ hỗ trợ Excel file (.xlsx) không quá 5 MB.';
// Just over 5 MB: the size the imports refuse
const OVER_LIMIT_BYTES = 5 * 1024 * 1024 + 64 * 1024;

test('IMP_SIZE_01 UC-10: a file over 5 MB is refused in the browser, before any upload', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students/import');
  await page.getByRole('radio', { name: /Chỉ thêm mới/ }).check();
  let uploads = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/students/import/parse')) uploads = uploads + 1;
  });
  await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles({
    name: 'qua_lon.xlsx', mimeType: XLSX_TYPE, buffer: Buffer.alloc(OVER_LIMIT_BYTES, 65),
  });
  await expect(page.getByText(FILE_TOO_LARGE_TEXT)).toBeVisible();
  expect(uploads, 'nothing was sent to the server').toBe(0);
});

test('IMP_SIZE_02 UC-10, UC-54 A6: the server refuses a file over 5 MB with the same reason', async () => {
  note(test, 'method: API', 'the file is sent without the web client, which would refuse it before uploading');
  const big = { name: 'qua_lon.xlsx', mimeType: XLSX_TYPE, buffer: Buffer.alloc(OVER_LIMIT_BYTES, 65) };
  const office = await apiAs('office1');
  const student = await office.post('/api/students/import/parse', { multipart: { file: big, mode: 'New' } });
  expect(student.status()).toBe(400);
  expect((await student.json()).errors).toContain(FILE_TOO_LARGE_TEXT);
  const admin = await apiAs('admin');
  const staff = await admin.post('/api/admin/staff/import/preview', { multipart: { file: big } });
  expect(staff.status()).toBe(400);
  expect((await staff.json()).errors).toContain(FILE_TOO_LARGE_TEXT);
});
