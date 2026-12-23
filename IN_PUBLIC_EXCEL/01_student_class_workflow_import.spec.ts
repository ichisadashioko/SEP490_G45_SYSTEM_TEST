// Sheet "1. Student & Class Workflow" of the System Test workbook: the cases on the class import of a draft school year.
// They work in the draft year 2029-2030, which they create and discard; the demo draft 2027-2028 is not touched.
import type { Page } from '@playwright/test';
import { apiAs } from '../lib/api';
import { downloadedBytes } from '../lib/downloads';
import { expect, test } from '../lib/fixtures';
import { XlsxCell, buildXlsxSheets, xlsxText } from '../lib/xlsx';
import { BEFORE_CUTOFF, SCHOOL_DAY, differsFromWorkbook, message, setSchoolClock, title } from './cases';
import { createStaff, createStudent, dataOf, demoStudents, newestAuditLogs } from './people';
import { SchoolYear, classCard, classFile, classesOf, createYear, deleteYear, openClasses, withoutQuotes } from './school_years';

const ACTIVE_YEAR_ID = 1;
const IMPORT_YEAR = 2029;
type ActiveStudent = { id: number; studentCode: string; fullName: string };
let year: SchoolYear;
let students: ActiveStudent[] = [];
/** The homeroom teacher of 1A in the demo data. */
const TEACHER_CODE = 'GV001';

test.beforeAll(async () => {
  await setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF);
  year = await createYear(IMPORT_YEAR);
  students = await demoStudents();
});
test.afterAll(async () => {
  await deleteYear(IMPORT_YEAR);
});

type ImportFile = { name: string; mimeType: string; buffer: Buffer };
const importFileBox = (page: Page) => page.getByLabel('Excel file dữ liệu xếp lớp');
const checkButton = (page: Page) => page.getByRole('button', { name: 'Kiểm tra Excel file' });
async function openImport(page: Page) {
  await openClasses(page, year.id);
  await page.getByRole('button', { name: 'Nhập xếp lớp từ Excel file' }).first().click();
  await expect(checkButton(page)).toBeVisible();
}
async function checkFile(page: Page, file: ImportFile) {
  await importFileBox(page).setInputFiles(file);
  await checkButton(page).click();
}
/** Opens the import, checks the file and waits for the preview. */
async function previewOf(page: Page, classes: XlsxCell[][], studentRows: XlsxCell[][]) {
  await openImport(page);
  await checkFile(page, classFile(classes, studentRows));
  await expect(page.getByTestId('class-import-preview')).toBeVisible();
}
const preview = (page: Page) => page.getByTestId('class-import-preview');
const confirmButton = (page: Page) => page.getByRole('button', { name: /^Xác nhận nhập/ });
async function expectCounts(page: Page, goodClasses: number, wrongClasses: number, goodStudents: number, wrongStudents: number) {
  // The app writes "1 row" and "2 rows"
  const rows = (count: number) => `${count} rows?`;
  await expect(preview(page)).toContainText(new RegExp(`Sheet Lop: ${rows(goodClasses)} hợp lệ, ${rows(wrongClasses)} lỗi`));
  await expect(preview(page)).toContainText(new RegExp(`Sheet HocSinh: ${rows(goodStudents)} hợp lệ, ${rows(wrongStudents)} lỗi`));
}
async function expectErrors(page: Page, errors: string[]) {
  const groups = page.getByTestId('class-import-error-group');
  for (let index = 0; index < await groups.count(); index++) {
    if (await groups.nth(index).getAttribute('open') === null) await groups.nth(index).locator('summary').click();
  }
  for (const error of errors) {
    await expect(page.getByTestId('class-import-errors')).toContainText(withoutQuotes(error));
  }
}
const DISABLED_CONFIRM = "The button 'Xác nhận nhập …' stays on the page but is disabled while the file has an error.";
async function expectNothingToConfirm(page: Page) {
  differsFromWorkbook(DISABLED_CONFIRM);
  await expect(confirmButton(page)).toBeDisabled();
}
async function confirmImport(page: Page) {
  const warnings = page.getByTestId('class-import-warnings-acknowledged');
  if (await warnings.count() > 0) await warnings.check();
  await confirmButton(page).click();
  await expect(page.getByTestId('class-import-result')).toBeVisible();
}
const summaryRow = (page: Page, className: string) => page.getByTestId('class-import-classes').locator('tbody tr').filter({ hasText: className });

const REFUSED_FILE = 'Tệp không hợp lệ, không đúng định dạng hoặc vượt quá dung lượng cho phép.';
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** A workbook with exactly these sheets. */
function sheetsFile(sheets: { name: string; rows: XlsxCell[][] }[]): ImportFile {
  return { name: 'sai_mau.xlsx', mimeType: XLSX_TYPE, buffer: buildXlsxSheets(sheets) };
}

test(title('TC_SPC_65'), async ({ page }) => {
  await openImport(page);
  await expect(page).toHaveURL(new RegExp(`/classes/import\\?schoolYearId=${year.id}`));
  const main = page.locator('main');
  for (const text of [
    'Nhập xếp lớp từ Excel file', `Năm học ${year.yearName} (Bản nháp)`, 'Lop', 'HocSinh', 'Chọn Excel file (.xlsx)',
    'Mỗi lần nhập, Excel file thay thế toàn bộ lớp và xếp lớp của năm học Bản nháp.',
  ]) await expect(main).toContainText(text);
  for (const button of ['Quay lại', 'Tải Excel file mẫu', 'Hủy', 'Kiểm tra Excel file']) {
    await expect(page.getByRole('button', { name: button }).first()).toBeVisible();
  }
  await expect(page.getByRole('radio'), 'no choice of a mode').toHaveCount(0);
});

test(title('TC_SPC_66'), async ({ page }) => {
  await openImport(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải Excel file mẫu' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Mau_Xep_Lop_SAWP.xlsx');
  const text = xlsxText(await downloadedBytes(file));
  for (const sheet of ['Lop', 'HocSinh', 'HuongDan']) expect(text).toContain(`name="${sheet}"`);
  for (const cell of ['Class name', 'Grade', 'Homeroom teacher code', 'Student code', 'Full name', 'HƯỚNG DẪN NHẬP DỮ LIỆU XẾP LỚP']) {
    expect(text).toContain(cell);
  }
});

test(title('TC_SPC_67'), async ({ page }) => {
  await openClasses(page, ACTIVE_YEAR_ID);
  await expect(page.getByRole('button', { name: '+ Năm học mới' })).toBeVisible();
  await expect(page.getByRole('button', { name: '+ Thêm lớp học' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nhập xếp lớp từ Excel file' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Kích hoạt năm học' })).toHaveCount(0);
  differsFromWorkbook("The button 'Xóa năm học' is shown for the Active year but disabled; the workbook says that it is not there.");
  await expect(page.getByRole('button', { name: 'Xóa năm học' })).toBeDisabled();
  await page.goto(`/classes/import?schoolYearId=${ACTIVE_YEAR_ID}`);
  await expect(page.locator('main h1')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(importFileBox(page), 'the page offers no upload for the Active year').toHaveCount(0);
});

test(title('TC_SPC_68'), async ({ page }) => {
  await openImport(page);
  await importFileBox(page).setInputFiles({ name: 'danh_sach_lop.csv', mimeType: 'text/csv', buffer: Buffer.from('1A,1,GV001') });
  await expect(page.getByText('Vui lòng chọn Excel file (.xlsx).').first()).toBeVisible();
  await expect(checkButton(page)).toBeDisabled();
});

test(title('TC_SPC_69'), async ({ page }) => {
  const TOO_LARGE_BYTES = 5.5 * 1024 * 1024;
  await openImport(page);
  await importFileBox(page).setInputFiles({ name: 'F05_qua_5MB.xlsx', mimeType: XLSX_TYPE, buffer: Buffer.alloc(TOO_LARGE_BYTES, 'PK') });
  await expect(page.getByText(/5 ?MB/).filter({ hasText: /quá|vượt/ }).first()).toBeVisible();
  differsFromWorkbook("The page refuses the file when it is chosen, so 'Kiểm tra Excel file' stays disabled.");
  await expect(checkButton(page)).toBeDisabled();
});

test(title('TC_SPC_70'), async ({ page }) => {
  await openImport(page);
  await checkFile(page, { name: 'F03_hong.xlsx', mimeType: XLSX_TYPE, buffer: Buffer.from('This is a text file, not a workbook.') });
  await expect(message(page, `${REFUSED_FILE} Không đọc được Excel file (.xlsx).`)).toBeVisible();
  await expect(preview(page)).toHaveCount(0);
});

test(title('TC_SPC_71'), async ({ page }) => {
  await openImport(page);
  await checkFile(page, sheetsFile([{ name: 'Lop', rows: [['Class name', 'Grade', 'Homeroom teacher code'], ['1A', '1', '']] }]));
  await expect(message(page, "Excel file thiếu sheet 'HocSinh'.")).toBeVisible();
  await expect(preview(page)).toHaveCount(0);
});

test(title('TC_SPC_72'), async ({ page }) => {
  await openImport(page);
  await checkFile(page, sheetsFile([
    { name: 'Lop', rows: [['Class name', 'Homeroom teacher code'], ['1A', '']] },
    { name: 'HocSinh', rows: [['Student code', 'Full name', 'Class name']] },
  ]));
  await expect(message(page, 'Sheet Lop thiếu column bắt buộc: Grade.')).toBeVisible();
  await expect(preview(page)).toHaveCount(0);
});

test(title('TC_SPC_73'), async ({ page }) => {
  await previewOf(page, [], []);
  await expectCounts(page, 0, 0, 0, 0);
  await expect(confirmButton(page)).toBeDisabled();
});

/** Classes and students of a first import: 1A (2 students, a teacher), 1B, 2A and 5A (one student each). */
const firstClasses = (): XlsxCell[][] => [['1A', '1', TEACHER_CODE], ['1B', '1', ''], ['2A', '2', ''], ['5A', '5', '']];
const firstStudents = (): XlsxCell[][] => [
  [students[0].studentCode, '', '1A'], [students[1].studentCode, '', '1A'], [students[2].studentCode, '', '1B'],
  [students[3].studentCode, '', '2A'], [students[4].studentCode, '', '5A'],
];
/** An empty import year with the classes of the first import. */
async function importFirstClasses(page: Page) {
  year = await createYear(IMPORT_YEAR);
  await previewOf(page, firstClasses(), firstStudents());
  await confirmImport(page);
}

test(title('TC_SPC_74'), async ({ page }) => {
  year = await createYear(IMPORT_YEAR);
  await previewOf(page, firstClasses(), firstStudents());
  await expectCounts(page, 4, 0, 5, 0);
  await expect(summaryRow(page, '1A')).toContainText('2 / 35');
  await expect(summaryRow(page, '1A')).toContainText(TEACHER_CODE);
  for (const className of ['1B', '2A', '5A']) await expect(summaryRow(page, className)).toContainText('1 / 35');
  for (const className of ['1A', '1B', '2A', '5A']) await expect(summaryRow(page, className)).toContainText('Lớp mới');
  await expect(confirmButton(page)).toContainText('Xác nhận nhập 9 rows');
  await confirmImport(page);
  await openClasses(page, year.id);
  await expect(page.getByTestId('draft-year-banner')).toContainText('Đã rà soát 0 / 4 lớp');
  await expect(classCard(page, '1A')).toContainText('2 / 35 em');
  const classes = await classesOf(year.id);
  expect(classes.map((group) => group.className).sort()).toEqual(['1A', '1B', '2A', '5A']);
  expect(classes.find((group) => group.className === '1A')?.homeroomTeacherStaffCode).toBe(TEACHER_CODE);
  expect(await newestAuditLogs()).toContain('CLASS_IMPORT_ASSIGNMENTS');
});

test(title('TC_SPC_75'), async ({ page }) => {
  year = await createYear(IMPORT_YEAR);
  await previewOf(page, firstClasses(), firstStudents());
  await page.getByRole('button', { name: 'Hủy' }).click();
  await expect(preview(page)).toHaveCount(0);
  expect(await classesOf(year.id), 'a preview writes nothing').toHaveLength(0);
});

test(title('TC_SPC_76'), async ({ page }) => {
  await previewOf(page, [['3A', '3', TEACHER_CODE], ['3A', '3', ''], ['3B', '3', ''], ['3C', '3', '']], []);
  await expectErrors(page, ['Lớp 3A xuất hiện nhiều lần ở sheet Lop (rows 2, 3).', 'chưa có dữ liệu nào được nhập; sửa Excel file rồi nhập lại toàn bộ']);
  await expectNothingToConfirm(page);
});

test(title('TC_SPC_77'), async ({ page }) => {
  await previewOf(page, [['3A', '3', TEACHER_CODE], ['3C', '3', ''], ['3B', '3', TEACHER_CODE]], []);
  await expectErrors(page, [`Mã giáo viên ${TEACHER_CODE} xuất hiện nhiều lần ở sheet Lop (rows 2, 4).`]);
  await expectCounts(page, 1, 2, 0, 0);
  await expectNothingToConfirm(page);
});

const WRONG_CLASS_ROWS: { id: string; classes: XlsxCell[][]; students: () => XlsxCell[][]; errors: () => string[] }[] = [
  {
    id: 'TC_SPC_78', classes: [['4A', '0', ''], ['4B', '6', '']], students: () => [],
    errors: () => ["Khối lớp '0' không hợp lệ: phải là một chữ số từ 1 đến 5.", "Khối lớp '6' không hợp lệ: phải là một chữ số từ 1 đến 5."],
  },
  {
    id: 'TC_SPC_80', classes: [['4C', 'abc', ''], ['4D', '', '']], students: () => [],
    errors: () => ["Khối lớp 'abc' không hợp lệ: phải là một chữ số từ 1 đến 5.", 'Thiếu khối lớp (Grade).'],
  },
  {
    id: 'TC_SPC_81', classes: [['2B', '3', ''], ['3c', '3', ''], ['3<b>', '3', '']], students: () => [],
    errors: () => ["Tên lớp '2B' không hợp lệ với Khối 3", "Tên lớp '3c' phải viết hoa chữ cái phân lớp: 3C.", "3<b>: Tên lớp học không được chứa thẻ HTML hoặc ký tự đặc biệt."],
  },
  {
    id: 'TC_SPC_82', classes: [['1A', '1', 'GV999']], students: () => [[students[0].studentCode, '', '1A']],
    errors: () => ['Không tìm thấy giáo viên có mã nhân viên GV999.', 'Lớp 1A không hợp lệ ở sheet Lop.'],
  },
  {
    id: 'TC_SPC_85', classes: [['1A', '1', '']], students: () => [['HS999999', '', '1A']],
    errors: () => ['Không tìm thấy học sinh có mã HS999999.'],
  },
  {
    id: 'TC_SPC_86', classes: [['1A', '1', '']], students: () => [['HS001', 'Tên Sai Lệch', '1A']],
    errors: () => {
      const student = students.find((other) => other.studentCode === 'HS001');
      return [`Họ và tên 'Tên Sai Lệch' không khớp với hồ sơ học sinh HS001 (${student?.fullName}).`];
    },
  },
  {
    id: 'TC_SPC_88', classes: [['3C', '3', '']],
    students: () => [[students[0].studentCode, '', '3C'], [students[0].studentCode, '', '3C'], [students[1].studentCode, '', '3C']],
    errors: () => [`Mã học sinh ${students[0].studentCode} xuất hiện nhiều lần ở sheet HocSinh (rows 2, 3).`],
  },
  {
    id: 'TC_SPC_89', classes: [['1A', '1', '']], students: () => [['', students[0].fullName, '1A'], [students[1].studentCode, '', '']],
    errors: () => ['Thiếu mã học sinh (Student code).', 'Thiếu tên lớp (Class name).'],
  },
  {
    id: 'TC_SPC_90', classes: [['1A', '1', '']], students: () => [[students[0].studentCode, '', '4Z']],
    errors: () => ['Lớp 4Z không có ở sheet Lop.'],
  },
  {
    id: 'TC_SPC_91', classes: [['2A', '2', 'GV999']], students: () => [[students[0].studentCode, '', '2A']],
    errors: () => ['Lớp 2A không hợp lệ ở sheet Lop.', 'Không tìm thấy giáo viên có mã nhân viên GV999.'],
  },
  {
    id: 'TC_SPC_153', classes: [['1A', '1', '']], students: () => [[students[0].studentCode, '', '1a']],
    errors: () => ["Tên lớp '1a' phải viết đúng như ở sheet Lop."],
  },
];
for (const wrong of WRONG_CLASS_ROWS) {
  test(title(wrong.id), async ({ page }) => {
    if (wrong.id === 'TC_SPC_81') {
      differsFromWorkbook("The workbook writes the hint of '3c' as '3A'; the app names the same letter in upper case, 3C.");
    }
    const before = await classesOf(year.id);
    await previewOf(page, wrong.classes, wrong.students());
    await expectErrors(page, wrong.errors());
    await expectNothingToConfirm(page);
    expect(await classesOf(year.id), 'nothing is imported').toEqual(before);
  });
}

test(title('TC_SPC_79'), async ({ page }) => {
  await previewOf(page, [['1A', '1', ''], ['5A', '5', '']], []);
  await expectCounts(page, 2, 0, 0, 0);
  for (const className of ['1A', '5A']) {
    await expect(summaryRow(page, className)).toContainText('0 / 35');
    await expect(page.getByTestId('class-import-class-warnings')).toContainText(`Lớp ${className} chưa có học sinh nào.`);
  }
});

/** The staff code of an account of this role. */
async function staffCodeOf(role: string): Promise<string> {
  return (await createStaff('active', role)).staffCode;
}
test(title('TC_SPC_83'), async ({ page }) => {
  const serviceCode = await staffCodeOf('ServiceStaff');
  const boardCode = await staffCodeOf('SchoolBoard');
  await previewOf(page, [['2A', '2', serviceCode], ['4A', '4', boardCode], ['5A', '5', 'gv001']], []);
  await expectErrors(page, [
    `Mã nhân viên ${serviceCode} không phải tài khoản Giáo viên.`, `Mã nhân viên ${boardCode} không phải tài khoản Giáo viên.`,
    "Mã nhân viên 'gv001' khác chữ hoa, chữ thường với mã trong hồ sơ: GV001.",
  ]);
  await expectNothingToConfirm(page);
});

test(title('TC_SPC_84'), async ({ page }) => {
  // The file replaces the whole draft, so a teacher can only lead two classes when the file itself says so
  await previewOf(page, [['1A', '1', TEACHER_CODE], ['3B', '3', TEACHER_CODE]], []);
  await expectErrors(page, [`Mã giáo viên ${TEACHER_CODE} xuất hiện nhiều lần ở sheet Lop (rows 2, 3).`]);
  await expectNothingToConfirm(page);
});

test(title('TC_SPC_87'), async ({ page }) => {
  await previewOf(page, [['1A', '1', ''], ['2A', '2', '']], [
    [students[0].studentCode, students[0].fullName.toUpperCase(), '1A'], [students[1].studentCode, '', '2A'],
  ]);
  await expectCounts(page, 2, 0, 2, 0);
  await expect(summaryRow(page, '1A')).toContainText('1 / 35');
  await expect(summaryRow(page, '2A')).toContainText('1 / 35');
  const lowerCaseCode = students[0].studentCode.toLowerCase();
  await previewOf(page, [['1A', '1', '']], [[lowerCaseCode, '', '1A']]);
  await expectErrors(page, [`Mã học sinh '${lowerCaseCode}' khác chữ hoa, chữ thường với mã trong hồ sơ: ${students[0].studentCode}.`]);
});

test(title('TC_SPC_154'), async ({ page }) => {
  const student = await createStudent();
  const office = await apiAs('office1');
  await dataOf(await office.put(`/api/students/${student.id}`, {
    data: { fullName: student.name, dateOfBirth: '2020-03-15', gender: 'Nam', residentialArea: '12 Phố Huế, Hà Nội', status: 'Inactive' },
  }));
  await previewOf(page, [['1A', '1', '']], [[student.code, '', '1A']]);
  await expectErrors(page, [`Học sinh ${student.code} không ở trạng thái đang học.`]);
  await expectNothingToConfirm(page);
});

/** As many rows of students of one class. */
function manyStudents(count: number, className: string): XlsxCell[][] {
  const rows: XlsxCell[][] = [];
  for (const student of students.slice(0, count)) rows.push([student.studentCode, '', className]);
  expect(rows).toHaveLength(count);
  return rows;
}
test(title('TC_SPC_92'), async ({ page }) => {
  await previewOf(page, [['3A', '3', '']], manyStudents(36, '3A'));
  await expect(page.getByTestId('class-import-class-warnings')).toContainText('Lớp 3A có 36 học sinh, vượt sĩ số tối đa 35.');
  await expect(summaryRow(page, '3A')).toContainText('36 / 35');
  await expect(confirmButton(page)).toBeDisabled();
  await page.getByTestId('class-import-warnings-acknowledged').check();
  await expect(confirmButton(page)).toBeEnabled();
});

test(title('TC_SPC_93'), async ({ page }) => {
  await previewOf(page, [['3A', '3', '']], manyStudents(35, '3A'));
  await expect(summaryRow(page, '3A')).toContainText('35 / 35');
  await expect(preview(page)).not.toContainText('vượt sĩ số tối đa');
  const warnings = page.getByTestId('class-import-warnings-acknowledged');
  if (await warnings.count() > 0) await warnings.check();
  await expect(confirmButton(page)).toBeEnabled();
  await expect(confirmButton(page)).toContainText('Xác nhận nhập 36 rows');
});

test(title('TC_SPC_94'), async ({ page }) => {
  await previewOf(page, [['5A', '5', '']], []);
  await expect(page.getByTestId('class-import-class-warnings')).toContainText('Lớp 5A chưa có học sinh nào.');
  await expect(summaryRow(page, '5A')).toContainText('0 / 35');
  await expect(confirmButton(page)).toBeDisabled();
  await page.getByTestId('class-import-warnings-acknowledged').check();
  await expect(confirmButton(page)).toBeEnabled();
});

test(title('TC_SPC_95'), async ({ page }) => {
  await previewOf(page, [['9X', '9', 'GV999']], [['NOPE01', '', '9X']]);
  await expectCounts(page, 0, 1, 0, 1);
  await expectNothingToConfirm(page);
});

test(title('TC_SPC_96'), async ({ page }) => {
  const before = await classesOf(year.id);
  await previewOf(page, [['1A', '1', ''], ['2A', '2', 'GV999']], [
    [students[0].studentCode, '', '1A'], ['NOPE02', '', '1A'], [students[1].studentCode, '', '2A'],
  ]);
  await expectErrors(page, ['Lỗi ở 3 rows – chưa có dữ liệu nào được nhập; sửa Excel file rồi nhập lại toàn bộ', 'Không tìm thấy học sinh có mã NOPE02.']);
  await expectNothingToConfirm(page);
  expect(await classesOf(year.id)).toEqual(before);
});

const difference = (page: Page) => page.getByTestId('class-import-diff');

test(title('TC_SPC_155'), async ({ page }) => {
  await importFirstClasses(page);
  await previewOf(page, [['1A', '1', TEACHER_CODE], ['3B', '3', '']], [[students[0].studentCode, '', '1A'], [students[1].studentCode, '', '3B']]);
  await expect(page.getByTestId('class-import-replaces')).toContainText('Năm học đã có dữ liệu xếp lớp. Excel file sẽ thay thế toàn bộ lớp và xếp lớp của bản nháp');
  for (const text of ['Lớp thêm mới: 3B', 'Lớp bị xóa: 1B, 2A, 5A', 'Học sinh chuyển lớp', 'Học sinh bị gỡ khỏi lớp', 'Thay đổi giáo viên chủ nhiệm']) {
    await expect(difference(page)).toContainText(text);
  }
  await expect(summaryRow(page, '1B')).toContainText('Sẽ bị xóa');
  await expect(summaryRow(page, '1A')).toContainText('Có thay đổi – cần rà soát lại');
  await confirmImport(page);
  const classes = await classesOf(year.id);
  expect(classes.map((group) => group.className).sort()).toEqual(['1A', '3B']);
  for (const group of classes) expect(group.isReviewed, group.className).toBe(false);
});

test(title('TC_SPC_156'), async ({ page }) => {
  await importFirstClasses(page);
  const office = await apiAs('office1');
  const reviewed = (await classesOf(year.id)).find((group) => group.className === '1A')!;
  await dataOf(await office.post(`/api/classes/${reviewed.id}/mark-reviewed`));
  await previewOf(page, firstClasses(), firstStudents());
  await expect(difference(page)).toContainText('Lớp thêm mới: không có');
  await expect(difference(page)).toContainText('Lớp bị xóa: không có');
  await expect(difference(page)).toContainText('Thay đổi giáo viên chủ nhiệm: 0');
  for (const className of ['1A', '1B', '2A', '5A']) await expect(summaryRow(page, className)).toContainText('Không thay đổi');
  await confirmImport(page);
  expect((await classesOf(year.id)).find((group) => group.className === '1A')?.isReviewed).toBe(true);
});

test(title('TC_SPC_157'), async ({ page }) => {
  await importFirstClasses(page);
  await openClasses(page, year.id);
  await classCard(page, '1A').getByRole('button', { name: 'Đánh dấu đã rà soát' }).click();
  await expect(message(page, 'Đã đánh dấu Lớp 1A là Đã rà soát.')).toBeVisible();
  await expect(classCard(page, '1A')).toContainText('Đã rà soát');
  const moved = firstStudents();
  moved[1] = [students[1].studentCode, '', '1B'];
  await previewOf(page, firstClasses(), moved);
  await expect(difference(page)).toContainText('Học sinh chuyển lớp: 1');
  await expect(summaryRow(page, '1A')).toContainText('Có thay đổi – cần rà soát lại');
  await expect(summaryRow(page, '1B')).toContainText('Có thay đổi – cần rà soát lại');
  await confirmImport(page);
  expect((await classesOf(year.id)).find((group) => group.className === '1A')?.isReviewed).toBe(false);
});
