// Jira SSAWP-TBD – UC-21 Import Class Assignments into a Draft school year (OVR-06), reviewed class by class:
// UC-15 (E2, A2), UC-16 A2, BR-15, BR-16, BR-17, BR-70, BR-72; messages MSG48, MSG49, MSG63.
// Result files (check result, refused rows, import result) as in the student and staff imports.
// OVR-13 all or nothing: a file with refused rows cannot be confirmed; the fixed file is imported again.
// OVR-56: one mode – a re-import replaces the Draft's classes and class assignments (no Merge).
// OVR-53: values checked as typed (BR-77), every warning acknowledged before confirming.
// OVR-73: the sheets have ASCII names, "Lop" and "HocSinh".
// CI69_10: many age warnings are grouped by their text on the preview (BR-79, OVR-23).
// Before confirming there is one download, the whole file with its errors marked (one mode, OVR-56).
// CI69_11: many refused rows are grouped by sheet and column; the warnings tick box is shown only on a file
// without errors (OVR-13: the errors are fixed first).
//
// File: one .xlsx with sheets "Lop" (Class name, Grade, Homeroom teacher code) and "HocSinh" (Student code,
// Full name, Class name). The spec creates its own Draft school year (set-up through the API), works only inside it and
// discards it at the end, so it also passes on a used database. CI69_08 checks the parent view after the placement
// feature (plans and the publishing step) was removed. It never activates the year: that would archive the
// seeded active year that the other specs use (activation itself is covered by the unit tests).
import type { APIRequestContext, Page } from '@playwright/test';
import { downloadedBytes } from '../lib/downloads';
import { test, expect } from '../lib/fixtures';
import { login, note, toasts } from '../lib/ui';
import { apiAs } from '../lib/api';
import { buildXlsxSheets, xlsxText } from '../lib/xlsx';

test.describe.configure({ mode: 'serial' });

const JIRA = 'SSAWP-TBD';
const CLASSES_HEADER = ['Class name', 'Grade', 'Homeroom teacher code'];
const STUDENTS_HEADER = ['Student code', 'Full name', 'Class name'];

type Student = { id: number; studentCode: string; fullName: string; dateOfBirth?: string; currentClassName?: string | null };
let office: APIRequestContext;
let year: { id: number; yearName: string };
let students: Student[] = [];
let teacherCode: string | undefined;
let teacherCode2: string | undefined;

const importFile = (classes: string[][], studentRows: string[][]) => ({
  name: `class_import_${Date.now()}.xlsx`,
  mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  buffer: buildXlsxSheets([
    { name: 'Lop', rows: [CLASSES_HEADER, ...classes] },
    { name: 'HocSinh', rows: [STUDENTS_HEADER, ...studentRows] },
  ]),
});

async function draftClasses() {
  const body = await (await office.get(`/api/classes?schoolYearId=${year.id}`)).json();
  return (body.data ?? []) as { id: number; className: string; enrolledCount: number; isReviewed: boolean; homeroomTeacherStaffCode?: string }[];
}

async function openYear(page: Page) {
  await login(page, 'office1');
  await page.goto('/classes');
  // The year picker is the app's CustomSelect (a combobox with a listbox), not a native <select>
  await page.getByRole('combobox').filter({ hasText: /Năm học/ }).first().click();
  await page.getByRole('option', { name: new RegExp(`Năm học ${year.yearName}`) }).click();
  await expect(page.getByTestId('draft-year-banner')).toContainText(year.yearName);
}

async function openImport(page: Page, file: ReturnType<typeof importFile>) {
  await page.getByRole('button', { name: /Nhập xếp lớp từ Excel file/ }).first().click();
  await page.getByLabel('Excel file dữ liệu xếp lớp').setInputFiles(file);
  await page.getByRole('button', { name: 'Kiểm tra Excel file' }).click();
  await expect(page.getByTestId('class-import-preview')).toBeVisible();
}

/** Opens every group of the refused rows, as Office Staff would click them, so the rows under them can be read. */
async function openErrorGroups(page: Page) {
  const groups = page.getByTestId('class-import-error-group');
  const count = await groups.count();
  for (let i = 0; i < count; i++) {
    if ((await groups.nth(i).getAttribute('open')) === null) {
      await groups.nth(i).locator('summary').click();
    }
  }
}

/**
 * The group of refused rows that has a row with this text (e.g. its class name or student code) and this error. A row
 * with errors in two columns is in two groups, so both are named.
 */
const errorGroupOf = (page: Page, rowText: string, errorText: string) =>
  page.getByTestId('class-import-error-group')
    .filter({ has: page.locator('li', { hasText: rowText }) })
    .filter({ hasText: errorText });

const classCard = (page: Page, className: string) => page.locator('.class-card', { hasText: `Lớp ${className}` });

/**
 * UC-21 step 4 (OVR-23, OVR-53): the warnings – a student whose age differs from the standard age of the class's grade
 * (BR-79), a class over its capacity, a class without students – are acknowledged with one tick box before the import
 * (never a refused row). The picked students are 6–10 in the Draft year, so some of them are older or younger than
 * Grade 1 or 2 and the box shows; it is ticked when it is there.
 */
async function acknowledgeWarnings(page: Page, confirmButton: RegExp) {
  await expect(page.getByRole('button', { name: confirmButton })).toBeVisible();
  const box = page.getByTestId('class-import-warnings-acknowledged');
  if ((await box.count()) > 0) {
    await box.check();
  }
}

test.beforeAll(async () => {
  office = await apiAs('office1');

  // Set-up: a Draft school year, the first free one after the active year (UC-15 step 2: a new year is saved as
  // Draft). A year far ahead would make every seeded student too old for the grades the spec uses.
  const years = ((await (await office.get('/api/classes/school-years')).json()).data ?? []) as { yearName: string; status?: string }[];
  const startOf = (y: { yearName: string }) => Number(y.yearName.slice(0, 4));
  const taken = new Set(years.map(startOf));
  let start = (startOf(years.find((y) => y.status === 'Active') ?? { yearName: '2026' }) || 2026) + 1;
  while (taken.has(start)) start++;
  const created = await (await office.post('/api/classes/school-years', {
    data: { yearName: `${start}-${start + 1}`, startDate: `${start}-09-01`, endDate: `${start + 1}-05-31` },
  })).json();
  expect(created.success, JSON.stringify(created)).toBeTruthy();
  expect(created.data.status).toBe('Draft');
  year = { id: created.data.id, yearName: created.data.yearName };

  // Run-time data: four active students whose age fits Grades 1 and 2 in the Draft year (6–10 years, BR-15), and
  // one active Teacher's staff code
  const list = await (await office.get('/api/students?status=Active&pageIndex=1&pageSize=200')).json();
  students = ((list.data?.items ?? []) as Student[])
    .filter((s) => s.dateOfBirth && start - Number(s.dateOfBirth.slice(0, 4)) >= 6 && start - Number(s.dateOfBirth.slice(0, 4)) <= 10)
    .slice(0, 4);
  const teachers = ((await (await office.get(`/api/classes/eligible-teachers?schoolYearId=${year.id}`)).json()).data ?? []) as { staffCode?: string }[];
  const codes = [...new Set(teachers.map((t) => t.staffCode).filter((c): c is string => !!c))];
  [teacherCode, teacherCode2] = codes;
});

test.afterAll(async () => {
  // Leaves nothing behind if a test failed before the discard test (UC-15 A2). A Draft year with classes is deleted
  // only with force, so without it a failed run left its year and the next run picked a later year
  if (year) await office.delete(`/api/classes/school-years/${year.id}?force=true`);
});

/** Clicks a download button of the import dialog and returns the file, checking its name. */
async function downloadFile(page: Page, button: RegExp, fileName: string): Promise<Buffer> {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: button }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe(fileName);
  return await downloadedBytes(download);
}

test(`CI69_01 [${JIRA}] template download (UC-21 step 1)`, async ({ page }) => {
  await openYear(page);
  await page.getByRole('button', { name: /Nhập xếp lớp từ Excel file/ }).first().click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải Excel file mẫu' }).click();
  expect((await download).suggestedFilename()).toBe('Mau_Xep_Lop_SAWP.xlsx');
});

test(`CI69_02 [${JIRA}] preview lists classes, valid and invalid rows; duplicates rejected; cancel imports nothing (UC-21 step 3, E4, A1)`, async ({ page }) => {
  test.skip(students.length < 4, 'needs four active students');
  const [s1, s2, s3, s4] = students;
  await openYear(page);
  // Duplicates: class 4A twice, the second teacher's code twice (5A, 5B), student s4 twice – none of these rows is imported
  const dupTeacherRows = teacherCode2 ? [['5A', '5', teacherCode2], ['5B', '5', teacherCode2]] : [];
  await openImport(page, importFile(
    [['1A', '1', teacherCode ?? ''], ['2A', '2', ''], ['2B', '3', ''], ['4A', '4', ''], ['4a', '4', ''], ...dupTeacherRows],
    [[s1.studentCode, '', '1A'], [s2.studentCode, '', '1A'], [s3.studentCode, '', '2A'], ['ZZ_UNKNOWN_999', '', '1A'], [s1.studentCode.toLowerCase() + 'x', '', '9Z'],
      [s4.studentCode, '', '2A'], [s4.studentCode, '', '4A']],
  ));

  const classes = page.getByTestId('class-import-classes');
  await expect(classes.locator('tbody tr', { hasText: '1A' })).toContainText('2 / 35');
  await expect(classes.locator('tbody tr', { hasText: '1A' })).toContainText('Lớp mới');
  await expect(classes.locator('tbody tr', { hasText: '2A' })).toContainText('1 / 35');
  const errors = page.getByTestId('class-import-errors');
  await openErrorGroups(page);
  await expect(errorGroupOf(page, '2B', 'không hợp lệ với Khối 3')).toBeVisible();            // BR-15
  await expect(errorGroupOf(page, 'ZZ_UNKNOWN_999', 'Không tìm thấy học sinh')).toBeVisible(); // BR-10
  await expect(errorGroupOf(page, '9Z', 'Lớp 9Z không có ở sheet Lop')).toBeVisible();
  // The values from the file (class 9Z, sheet Lop) are styled as keys inside the error text
  const textOf9Z = errorGroupOf(page, '9Z', 'Lớp 9Z không có ở sheet Lop').locator('.import-errors__text', { hasText: '9Z' });
  await expect(textOf9Z.locator('.import-key')).toHaveText(['9Z', 'Lop']);
  // Each row names its own value as typed: 4A on row 5, 4a on row 6 (which also must be written 4A, OVR-53)
  // exact / regular expressions: Playwright's text matching ignores letter case otherwise, and row 6 says "Lớp 4a"
  await expect(errors.getByText('Lớp 4A xuất hiện nhiều lần ở sheet Lop (rows 5, 6).', { exact: true })).toHaveCount(1);
  await expect(errors.getByText('Tên lớp 4a phải viết hoa chữ cái phân lớp: 4A.', { exact: true })).toHaveCount(1);
  await expect(errorGroupOf(page, s4.studentCode, 'xuất hiện nhiều lần ở sheet HocSinh')).toBeVisible();
  if (teacherCode2) {
    // Both rows of the repeated teacher code are refused
    const teacherGroup = page.getByTestId('class-import-error-group').filter({ hasText: `Mã giáo viên ${teacherCode2} xuất hiện nhiều lần` });
    await expect(teacherGroup).toContainText('Row 7');
    await expect(teacherGroup).toContainText('Row 8');
  } else {
    note(test, 'deviation', 'only one active teacher: the duplicated teacher code part is not checked');
  }
  await expect(classes.locator('tbody tr', { hasText: '4A' })).toHaveCount(0);
  // OVR-13 all or nothing: the file has refused rows, so it cannot be confirmed
  await expect(page.getByRole('button', { name: /Xác nhận nhập 5 rows?/ })).toBeDisabled();

  await page.getByRole('button', { name: 'Hủy' }).click();
  expect(await draftClasses()).toHaveLength(0);
});

test(`CI69_03 [${JIRA}] import creates Not reviewed classes, current classes unchanged (UC-21 steps 4-6, BR-72, MSG48/MSG49)`, async ({ page }) => {
  test.skip(students.length < 4, 'needs four active students');
  const [s1, s2, s3] = students;
  await openYear(page);
  await openImport(page, importFile(
    [['1A', '1', teacherCode ?? ''], ['2A', '2', '']],
    [[s1.studentCode, s1.fullName, '1A'], [s2.studentCode, '', '1A'], [s3.studentCode, '', '2A'], ['ZZ_UNKNOWN_999', '', '1A']],
  ));

  // One mode (OVR-56): every import replaces the Draft and nothing is imported while a row is refused, so there is one
  // file before confirming: the whole file with its errors marked. No check-result or refused-rows file: the refused
  // rows alone, imported again, would replace the Draft with only those rows.
  await expect(page.getByRole('button', { name: /Tải kết quả kiểm tra|Tải các dòng lỗi/ })).toHaveCount(0);
  const markedBytes = await downloadFile(page, /Tải Excel file đã đánh dấu lỗi/, 'Xep_lop_danh_dau_loi.xlsx');
  const marked = xlsxText(markedBytes);
  expect(marked).toContain('Không tìm thấy học sinh có mã ZZ_UNKNOWN_999.');
  expect(marked, 'valid rows stay in the file, so the fixed file is the whole file').toContain(s3.studentCode);
  expect(marked, 'no notes on what the import would do with a row').not.toContain('Kiểm tra:');
  // The marked file is read again as it is (its "Kết quả" column is allowed): the same error, the same rows
  await page.getByRole('button', { name: 'Chọn Excel file khác' }).click();
  await page.getByLabel('Excel file dữ liệu xếp lớp').setInputFiles({
    name: 'Xep_lop_danh_dau_loi.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: markedBytes,
  });
  await page.getByRole('button', { name: 'Kiểm tra Excel file' }).click();
  await expect(page.getByTestId('class-import-preview')).toBeVisible();
  await expect(page.getByTestId('class-import-errors')).toContainText('Lỗi ở 1 row');
  await openErrorGroups(page);
  await expect(page.getByTestId('class-import-errors')).toContainText('ZZ_UNKNOWN_999');

  // OVR-13: the file cannot be confirmed while a row is refused; the fixed file is imported again
  await expect(page.getByRole('button', { name: /Xác nhận nhập 5 rows?/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Chọn Excel file khác' }).click();
  await page.getByLabel('Excel file dữ liệu xếp lớp').setInputFiles(importFile(
    [['1A', '1', teacherCode ?? ''], ['2A', '2', '']],
    [[s1.studentCode, s1.fullName, '1A'], [s2.studentCode, '', '1A'], [s3.studentCode, '', '2A']],
  ));
  await page.getByRole('button', { name: 'Kiểm tra Excel file' }).click();
  await acknowledgeWarnings(page, /Xác nhận nhập 5 rows?/);
  await page.getByRole('button', { name: /Xác nhận nhập 5 rows?/ }).click();

  const result = page.getByTestId('class-import-result');
  await expect(result).toContainText('Lớp tạo mới: 2');
  await expect(result).toContainText('Học sinh được xếp lớp: 3');
  await expect(result).toContainText('Rows bị bỏ qua: 0');
  const done = xlsxText(await downloadFile(page, /Tải kết quả nhập/, 'Ket_qua_xep_lop.xlsx'));
  expect(done).toContain('Đã nhập row này.');
  expect(done).not.toContain('Không nhập row này.');
  const t = await toasts(page);
  expect(t).toContain('Nhập dữ liệu hoàn tất');            // MSG48
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();

  await expect(classCard(page, '1A')).toContainText('Chưa rà soát');
  await expect(classCard(page, '1A')).toContainText('2 / 35');
  const classes = await draftClasses();
  expect(classes.map((c) => c.className).sort()).toEqual(['1A', '2A']);
  if (teacherCode) expect(classes.find((c) => c.className === '1A')?.homeroomTeacherStaffCode).toBe(teacherCode);

  // BR-72: the Draft assignment does not change the student's current class
  note(test, 'method: API', 'current class of the imported student read through the API (not visible on this screen)');
  const after = (await (await office.get(`/api/students/${s1.id}`)).json()).data as Student;
  expect(after.currentClassName ?? null).toBe(s1.currentClassName ?? null);
});

test(`CI69_04 [${JIRA}] activation refused while a class is Not reviewed (UC-15 E2, MSG63)`, async ({ page }) => {
  test.skip(students.length < 4, 'needs four active students');
  await openYear(page);
  await page.getByRole('button', { name: /Kích hoạt năm học/ }).click();
  await page.getByRole('button', { name: 'Kích hoạt', exact: true }).click();
  expect(await toasts(page)).toContain('Không thể kích hoạt năm học');
  const years = (await (await office.get('/api/classes/school-years')).json()).data as { id: number; status: string }[];
  expect(years.find((y) => y.id === year.id)?.status).toBe('Draft');
});

test(`CI69_05 [${JIRA}] mark reviewed, then a re-import replaces the Draft and resets only the changed classes (UC-16 A2, UC-21 A2, OVR-56)`, async ({ page }) => {
  test.skip(students.length < 4, 'needs four active students');
  const [s1, s2, s3, s4] = students;
  await openYear(page);
  for (const name of ['1A', '2A']) {
    await classCard(page, name).getByRole('button', { name: /Đánh dấu đã rà soát/ }).click();
    await expect(classCard(page, name)).toContainText('Đã rà soát');
  }
  await expect(page.getByTestId('draft-year-banner')).toContainText('2 / 2');

  // Re-import: the file lists every class and student; s2 moves 1A -> 2A, s4 is new in 2A
  await openImport(page, importFile(
    [['1A', '1', teacherCode ?? ''], ['2A', '2', '']],
    [[s1.studentCode, '', '1A'], [s2.studentCode, '', '2A'], [s3.studentCode, '', '2A'], [s4.studentCode, '', '2A']],
  ));
  await expect(page.getByTestId('class-import-replaces')).toContainText('thay thế');
  await expect(page.getByRole('radio')).toHaveCount(0); // no Merge / Replace choice any more
  const diff = page.getByTestId('class-import-diff');
  await expect(diff).toContainText(`${s2.studentCode}: 1A → 2A`);
  await expect(diff).toContainText(`${s4.studentCode} → 2A`);
  await expect(diff).toContainText('Lớp bị xóa: không có');
  await expect(diff).toContainText('Học sinh bị gỡ khỏi lớp: 0');
  await acknowledgeWarnings(page, /Xác nhận nhập 6 rows?/);
  await page.getByRole('button', { name: /Xác nhận nhập 6 rows?/ }).click();
  await expect(page.getByTestId('class-import-result')).toContainText('Học sinh chuyển lớp: 1');
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();

  const classes = await draftClasses();
  expect(classes.find((c) => c.className === '1A')).toMatchObject({ enrolledCount: 1, isReviewed: false });
  expect(classes.find((c) => c.className === '2A')).toMatchObject({ enrolledCount: 3, isReviewed: false });
});

test(`CI69_06 [${JIRA}] re-import preview shows the classes and students that would be removed (UC-21 A2, OVR-56)`, async ({ page }) => {
  test.skip(students.length < 4, 'needs four active students');
  const [s1] = students;
  await openYear(page);
  await openImport(page, importFile([['1A', '1', '']], [[s1.studentCode, '', '1A']]));
  await expect(page.getByTestId('class-import-diff')).toContainText('Lớp bị xóa: 2A');
  await expect(page.getByTestId('class-import-classes').locator('tbody tr', { hasText: '2A' })).toContainText('Sẽ bị xóa');
  await page.getByRole('button', { name: 'Hủy' }).click();
  expect((await draftClasses()).map((c) => c.className).sort()).toEqual(['1A', '2A']); // cancelled: nothing changed
});

test(`CI69_09 [${JIRA}] values checked as typed, errors marked in their cell, class warnings acknowledged (UC-21, BR-77, OVR-53)`, async ({ page }) => {
  test.skip(students.length < 4, 'needs four active students');
  const [s1, s2, s3, s4] = students;
  await openYear(page);
  // A lower-case class letter, a student code in another letter case than the record, and a class name typed by mistake
  // that is far too long
  const longClassName = 'fashfuoihqweuir' + 'h'.repeat(65);
  // A pasted note as the class name: two spaces in a row, a space before the full stop, and the sheet names inside it
  const pastedClassName = 'x  Lop HocSinh .';
  await openImport(page, importFile(
    [['1a', '1', ''], ['2A', '2', '']],
    [[s1.studentCode.toLowerCase(), '', '2A'], [s2.studentCode, '', '2A'], [s3.studentCode, s3.fullName, longClassName],
      [s4.studentCode, '', pastedClassName]],
  ));
  const errors = page.getByTestId('class-import-errors');
  await openErrorGroups(page);

  // The row of the long class name: only its student code and name next to the row number, the long value once, in
  // the error text, shortened in the middle (the whole value on hover); the box does not grow sideways
  const longRow = errors.locator('li', { hasText: 'fashfuoihqwe' });
  await expect(longRow).toHaveCount(1);
  await expect(longRow).toHaveText(`Row 4 ${s3.studentCode} ${s3.fullName}: Lớp fashfuoihqwe…hhhhhhhh không có ở sheet Lop.`);
  await expect(longRow.locator('.import-key', { hasText: 'fashfuoihqwe…hhhhhhhh' })).toHaveAttribute('title', longClassName);
  expect(await errors.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBeTruthy();

  // The pasted value is one key, exactly as typed: its spaces are not tidied and the sheet names inside it are not
  // marked on their own; only the sheet name after it in the sentence is
  const pastedRow = errors.locator('li', { hasText: s4.studentCode });
  await expect(pastedRow).toHaveCount(1);
  const keysOfText = await pastedRow.locator('.import-errors__text .import-key').evaluateAll(
    (elements) => elements.map((element) => element.textContent),
  );
  expect(keysOfText).toEqual([pastedClassName, 'Lop']);
  await test.info().attach('long value shortened', { body: await errors.screenshot(), contentType: 'image/png' });
  await expect(errors.getByText('Tên lớp 1a phải viết hoa chữ cái phân lớp: 1A.', { exact: true })).toHaveCount(1);
  if (s1.studentCode.toLowerCase() !== s1.studentCode) {
    await expect(errors).toContainText(`mã trong hồ sơ: ${s1.studentCode}`);
  } else {
    note(test, 'deviation', 'the picked student code has no letters: the letter case part is not checked');
  }
  // The marked file names the column of each error, so its cell is marked
  const marked = xlsxText(await downloadFile(page, /Tải Excel file đã đánh dấu lỗi/, 'Xep_lop_danh_dau_loi.xlsx'));
  expect(marked).toContain("Lỗi – Class name: Tên lớp '1a' phải viết hoa chữ cái phân lớp: 1A.");

  // The fixed file has a class without students: the tick box must be ticked before the import can be confirmed
  await page.getByRole('button', { name: 'Chọn Excel file khác' }).click();
  await page.getByLabel('Excel file dữ liệu xếp lớp').setInputFiles(importFile(
    [['1A', '1', ''], ['2A', '2', ''], ['3A', '3', '']],
    [[s1.studentCode, '', '2A'], [s2.studentCode, '', '2A']],
  ));
  await page.getByRole('button', { name: 'Kiểm tra Excel file' }).click();
  await expect(page.getByTestId('class-import-warnings')).toContainText('Lớp 3A chưa có học sinh nào.');
  // The class name in the warning is styled as a key
  await expect(page.getByTestId('class-import-class-warnings').locator('.import-key', { hasText: '3A' })).toBeVisible();
  const confirm = page.getByRole('button', { name: /Xác nhận nhập 5 rows?/ });
  await expect(confirm).toBeDisabled();
  await page.getByTestId('class-import-warnings-acknowledged').check();
  await expect(confirm).toBeEnabled();
  await page.getByRole('button', { name: 'Hủy' }).click();
  expect((await draftClasses()).map((c) => c.className).sort()).toEqual(['1A', '2A']); // cancelled: nothing changed
});

test(`CI69_10 [${JIRA}] many age warnings are grouped by their text, not listed one sentence per student (UC-21 step 4, BR-79, OVR-23)`, async ({ page }) => {
  // Every active student of the Draft year's age range in one Grade 1 class: most of them are older than Grade 1,
  // so the preview has one age warning per student. The screen shows each warning text once with its number of
  // students, the students under it by class (closed when there are many), and a capacity warning for the class.
  const list = await (await office.get('/api/students?status=Active&pageIndex=1&pageSize=1000')).json();
  const start = Number(year.yearName.slice(0, 4));
  const everyone = ((list.data?.items ?? []) as Student[])
    .filter((s) => s.dateOfBirth && start - Number(s.dateOfBirth.slice(0, 4)) >= 6 && start - Number(s.dateOfBirth.slice(0, 4)) <= 10);
  test.skip(everyone.length < 40, 'needs at least 40 active students aged 6-10 in the Draft year');
  note(test, 'method: API', 'the students of the file are read through the API for set-up');

  await openYear(page);
  await openImport(page, importFile(
    [['1A', '1', '']],
    everyone.map((s) => [s.studentCode, '', '1A']),
  ));

  const box = page.getByTestId('class-import-warnings');
  await expect(box).toBeVisible();
  await expect(page.getByTestId('class-import-class-warnings')).toContainText(`Lớp 1A có ${everyone.length} học sinh, vượt sĩ số tối đa 35.`);

  // The age warnings: "N học sinh có độ tuổi khác ..." and one group per warning text, far fewer groups than students
  const ages = page.getByTestId('class-import-age-warnings');
  const intro = (await ages.locator('p').first().textContent()) ?? '';
  const ageWarningCount = Number(intro.split(' ')[0]);
  expect(ageWarningCount).toBeGreaterThan(5);
  const groups = ages.getByTestId('class-import-age-warning-group');
  const groupCount = await groups.count();
  expect(groupCount).toBeGreaterThan(0);
  expect(groupCount).toBeLessThan(ageWarningCount);

  // The student counts of the groups add up to the age warnings, and every group starts closed
  let studentsInGroups = 0;
  for (let i = 0; i < groupCount; i++) {
    const summary = (await groups.nth(i).locator('summary').textContent()) ?? '';
    const countText = summary.slice(summary.lastIndexOf('(') + 1, summary.lastIndexOf(' học sinh)'));
    studentsInGroups = studentsInGroups + Number(countText);
    expect(await groups.nth(i).getAttribute('open')).toBeNull();
  }
  expect(studentsInGroups).toBe(ageWarningCount);

  // The whole warnings box stays short instead of one line per student
  const height = (await box.boundingBox())?.height ?? 0;
  expect(height).toBeLessThan(120 + groupCount * 60);

  // Opening a group shows its students by class
  await groups.first().locator('summary').click();
  await expect(groups.first().getByRole('region')).toContainText('Lớp 1A');
  await test.info().attach('grouped age warnings', { body: await box.screenshot(), contentType: 'image/png' });

  // The acknowledgement still counts every warning: the age warnings and the capacity warning
  await expect(page.getByTestId('class-import-warnings-acknowledged').locator('xpath=..'))
    .toContainText(`Tôi đã kiểm tra ${ageWarningCount + 1} cảnh báo`);
  await page.getByRole('button', { name: 'Hủy' }).click();
});

test(`CI69_11 [${JIRA}] many refused rows are grouped by sheet and column; no warnings tick box until the errors are fixed (UC-21, OVR-13, OVR-53)`, async ({ page }) => {
  test.skip(students.length < 1, 'needs one active student');
  const [s1] = students;
  const ROWS_WITHOUT_CODE = 300;
  await openYear(page);
  // 300 students without a student code, and class 2A without students (a class warning)
  const rowsWithoutCode: string[][] = [];
  for (let i = 0; i < ROWS_WITHOUT_CODE; i++) {
    rowsWithoutCode.push(['', `Học Sinh Số ${i + 1}`, '1A']);
  }
  await openImport(page, importFile([['1A', '1', ''], ['2A', '2', '']], rowsWithoutCode));

  // One group for the column, its error text once and its number of rows, closed
  const errors = page.getByTestId('class-import-errors');
  await expect(errors).toContainText(`Lỗi ở ${ROWS_WITHOUT_CODE} rows`);
  const groups = page.getByTestId('class-import-error-group');
  await expect(groups).toHaveCount(1);
  const summary = groups.first().locator('summary');
  await expect(summary).toContainText('Sheet HocSinh, column Student code: Thiếu mã học sinh (Student code).');
  // The sheet and column names are styled as keys, apart from the text around them
  await expect(summary.locator('.import-key')).toHaveText(['HocSinh', 'Student code']);
  await expect(page.getByTestId('class-import-preview').locator('.card .import-key')).toHaveText(['Lop', 'HocSinh']);
  await expect(groups.first().locator('summary')).toContainText(`(${ROWS_WITHOUT_CODE} rows)`);
  expect(await groups.first().getAttribute('open')).toBeNull();
  // The errors box (title, download, one group line) stays short instead of one line per row
  expect((await errors.boundingBox())?.height ?? 0).toBeLessThan(200);

  // Selecting the group's text to copy it does not open the group; a plain click does
  const summaryBox = (await summary.boundingBox())!;
  const middle = summaryBox.y + summaryBox.height / 2;
  await page.mouse.move(summaryBox.x + 30, middle);
  await page.mouse.down();
  await page.mouse.move(summaryBox.x + 300, middle, { steps: 5 });
  await page.mouse.up();
  expect(await page.evaluate(() => window.getSelection()?.toString().length ?? 0)).toBeGreaterThan(0);
  expect(await groups.first().getAttribute('open')).toBeNull();

  // Opened, the rows scroll inside their own box
  await groups.first().locator('summary').click();
  const rows = groups.first().getByRole('region');
  // Only what identifies the row: the code is the missing cell, so the row shows its number and the name as typed
  await expect(rows.locator('li').first()).toHaveText('Row 2 Học Sinh Số 1');
  const scrolls = await rows.evaluate((element) => element.scrollHeight > element.clientHeight);
  expect(scrolls).toBeTruthy();
  expect((await rows.boundingBox())?.height ?? 0).toBeLessThanOrEqual(201);
  await test.info().attach('grouped refused rows', { body: await errors.screenshot(), contentType: 'image/png' });

  // The warning is still listed, but it cannot be acknowledged while the file has errors
  await expect(page.getByTestId('class-import-warnings')).toContainText('Lớp 2A chưa có học sinh nào.');
  await expect(page.getByTestId('class-import-warnings-acknowledged')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Xác nhận nhập/ })).toBeDisabled();

  // The fixed file has no errors: the tick box comes back for the same warning
  await page.getByRole('button', { name: 'Chọn Excel file khác' }).click();
  await page.getByLabel('Excel file dữ liệu xếp lớp').setInputFiles(importFile([['1A', '1', ''], ['2A', '2', '']], [[s1.studentCode, '', '1A']]));
  await page.getByRole('button', { name: 'Kiểm tra Excel file' }).click();
  await expect(page.getByTestId('class-import-errors')).toHaveCount(0);
  await expect(page.getByTestId('class-import-warnings')).toContainText('Lớp 2A chưa có học sinh nào.');
  await expect(page.getByTestId('class-import-warnings-acknowledged')).toBeVisible();
  await page.getByRole('button', { name: 'Hủy' }).click();
});

test(`CI69_08 [${JIRA}] parent sees the current class without a publishing step (placement feature removed, OVR-06)`, async ({ page }) => {
  // The child's class of the active year is shown directly; a Draft year's classes never reach the parent (BR-72)
  const parent = await apiAs('parent1');
  const children = ((await (await parent.get('/api/guardians/my-children')).json()).data ?? []) as { currentClassName?: string | null }[];
  const withClass = children.find((c) => c.currentClassName);
  test.skip(!withClass, 'parent1 has no child with a current class');
  note(test, 'method: API', 'the expected class name is read through the API for set-up');
  await login(page, 'parent1');
  await page.goto('/parent/children');
  await expect(page.getByText(`Lớp ${withClass!.currentClassName}`, { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Đã công bố kết quả xếp lớp')).toHaveCount(0);
});

test(`CI69_07 [${JIRA}] discard the Draft school year (UC-15 A2)`, async ({ page }) => {
  await openYear(page);
  await page.getByRole('button', { name: /Xóa năm học/ }).click();
  await page.getByRole('button', { name: 'Xác nhận xóa' }).click();
  expect(await toasts(page)).toContain('thành công');
  const years = (await (await office.get('/api/classes/school-years')).json()).data as { id: number }[];
  expect(years.some((y) => y.id === year.id)).toBeFalsy();
});
