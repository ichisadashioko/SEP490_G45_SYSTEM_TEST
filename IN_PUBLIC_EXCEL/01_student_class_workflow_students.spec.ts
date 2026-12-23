// Sheet "1. Student & Class Workflow" of the System Test workbook: the cases on student profiles, the student import,
// duplicate codes and guardians. The cases on classes and on the class import are in the two files next to this one.
// The cases use students of their own instead of HS001 and HS002, so the demo students keep their data.
import type { Locator, Page } from '@playwright/test';
import { apiAs } from '../lib/api';
import { addDays } from '../lib/data';
import { downloadedBytes } from '../lib/downloads';
import { expect, test } from '../lib/fixtures';
import { rowMessagesText } from '../lib/import-groups';
import { pressButton } from '../lib/input-probe';
import { chooseOption, confirmDialog, fillDate, login } from '../lib/ui';
import { XlsxCell, xlsxText } from '../lib/xlsx';
import { BEFORE_CUTOFF, SCHOOL_DAY, differsFromWorkbook, message, setSchoolClock, title } from './cases';
import { CLASS_1A, NewStudent, createStudent, dataOf, newIdentity, newestAuditLogs, sendDocumentRequest } from './people';
import { STUDENT_COLUMNS, studentFile, withoutQuotes } from './school_years';

test.beforeAll(async () => {
  await setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF);
});

const TODAY_SHOWN = SCHOOL_DAY.split('-').reverse().join('/');
const PHONE_ERROR = 'Số điện thoại phải gồm đúng 10 chữ số (bắt đầu bằng số 0, ví dụ: 0912345678).';
const CODE_RULE = "không hợp lệ (bắt đầu bằng 'HS', 3–30 ký tự, chỉ gồm chữ in hoa không dấu, chữ số, '-' hoặc '_', không khoảng trắng).";
const DUPLICATE_TOAST = 'Mã học sinh đã tồn tại trong hệ thống. Đang chuyển sang màn hình giải quyết trùng lặp.';
const TICK_AGE_TOAST = 'Vui lòng đánh dấu đã kiểm tra cảnh báo độ tuổi trước khi lưu.';
/** The student was saved: the app shows its general message for a saved record. */
async function expectCreated(page: Page) {
  differsFromWorkbook("The message reads 'Lưu thông tin thành công.', not 'Tạo hồ sơ học sinh thành công!'.");
  await expect(message(page, 'Lưu thông tin thành công.')).toBeVisible();
}
const newCode = () => `HS${newIdentity().code}`;

// ---------------------------------------------------------------------------------------------------------------
// The form "Thêm hồ sơ học sinh mới"
// ---------------------------------------------------------------------------------------------------------------
type StudentForm = {
  code: string; name: string; birthDate: string; address: string;
  guardianName: string; guardianPhone: string; guardianEmail: string;
  /** undefined: the button 'Giống địa chỉ học sinh' */
  guardianAddress: string | undefined;
};
async function fillStudentForm(page: Page, values: Partial<StudentForm> = {}): Promise<StudentForm> {
  const form: StudentForm = {
    code: newCode(), name: 'Lê Thảo Vy', birthDate: '2019-05-20', address: '25 Đường số 3, Phường Bến Nghé',
    guardianName: 'Nguyễn Văn Tâm', guardianPhone: '0905123456', guardianEmail: '', guardianAddress: undefined, ...values,
  };
  await page.goto('/students/new');
  await page.locator('#new-student-code').fill(form.code);
  await page.locator('#new-student-name').fill(form.name);
  await fillDate(page.locator('#new-student-dob'), form.birthDate);
  await page.locator('#new-student-address').fill(form.address);
  await page.locator('#new-guardian-name').fill(form.guardianName);
  await page.locator('#new-guardian-phone').fill(form.guardianPhone);
  await page.locator('#new-guardian-email').fill(form.guardianEmail);
  if (form.guardianAddress === undefined) {
    await page.getByRole('button', { name: 'Giống địa chỉ học sinh' }).click();
  } else {
    await page.locator('#new-guardian-address').fill(form.guardianAddress);
  }
  return form;
}
const saveStudent = (page: Page) => pressButton(page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }));

type FoundStudent = { id: number; studentCode: string; fullName: string; dateOfBirth: string; currentClassName: string | null };
async function studentWithCode(code: string): Promise<FoundStudent | undefined> {
  const office = await apiAs('office1');
  const found = await dataOf(await office.get(`/api/students?keyword=${encodeURIComponent(code)}&pageIndex=1&pageSize=20`));
  return found.items.find((student: FoundStudent) => student.studentCode === code);
}
async function expectNoStudent(code: string) {
  expect(await studentWithCode(code), `no student ${code} was created`).toBeUndefined();
}
async function searchStudent(page: Page, code: string): Promise<Locator> {
  await page.goto('/students');
  await page.getByPlaceholder('Tìm theo Mã học sinh hoặc Họ tên...').fill(code);
  await page.getByRole('button', { name: 'Lọc kết quả' }).click();
  const row = page.locator('tbody tr').filter({ hasText: code }).first();
  await expect(row).toBeVisible();
  return row;
}

test(title('TC_SPC_10'), async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: 'Thêm học sinh mới' }).click();
  await expect(page.locator('#new-student-code')).toBeVisible();
  const form = await fillStudentForm(page, { name: 'Nguyễn Minh Khôi', birthDate: '2020-04-12' });
  await saveStudent(page);
  await expectCreated(page);
  const row = await searchStudent(page, form.code);
  await expect(row).toContainText('Chưa xếp lớp');
  await row.getByTitle('Xem chi tiết hồ sơ').click();
  await expect(page.getByLabel('Người giám hộ', { exact: true }).first()).toContainText(form.guardianName);
  expect(await newestAuditLogs()).toContain('STUDENT_CREATE');
});

test(title('TC_SPC_11'), async ({ page }) => {
  await login(page, 'office1');
  await fillStudentForm(page, { code: '', name: '', birthDate: '2020-04-12' });
  await saveStudent(page);
  const code = page.locator('#new-student-code');
  expect(await code.evaluate((box: HTMLInputElement) => box.validity.valueMissing), 'the browser asks for the code').toBe(true);
  await expect(page).toHaveURL(/\/students\/new$/);
  await code.fill('   ');
  await page.locator('#new-student-name').fill('Lê Thảo Vy');
  await saveStudent(page);
  differsFromWorkbook("The message reads 'Vui lòng nhập Mã học sinh.', not 'Mã học sinh không được để trống.'.");
  await expect(message(page, 'Vui lòng nhập Mã học sinh.')).toBeVisible();
});

test(title('TC_SPC_49'), async ({ page }) => {
  // The first code of three characters that no student has yet
  const LAST_CHARACTERS = '123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let code = '';
  for (const last of LAST_CHARACTERS) {
    code = `HS${last}`;
    if (await studentWithCode(code) === undefined) break;
  }
  await login(page, 'office1');
  await fillStudentForm(page, { code });
  await saveStudent(page);
  await expectCreated(page);
  expect(await studentWithCode(code)).toBeDefined();
});

const REFUSED_CODES: { id: string; codes: string[] }[] = [
  { id: 'TC_SPC_50', codes: ['HS'] },
  { id: 'TC_SPC_51', codes: ['HS0123456789012345678901234567A'] },
  { id: 'TC_SPC_140', codes: ['hs202', 'HS 202'] },
];
for (const refused of REFUSED_CODES) {
  test(title(refused.id), async ({ page }) => {
    await login(page, 'office1');
    for (const code of refused.codes) {
      await fillStudentForm(page, { code });
      await saveStudent(page);
      await expect(message(page, `Mã học sinh '${code}' ${CODE_RULE}`)).toBeVisible();
      await expect(page).toHaveURL(/\/students\/new$/);
      await expectNoStudent(code);
    }
  });
}

test(title('TC_SPC_139'), async ({ page }) => {
  const LONGEST_CODE = 30;
  const code = newCode().padEnd(LONGEST_CODE, 'A');
  await login(page, 'office1');
  await fillStudentForm(page, { code });
  await saveStudent(page);
  await expectCreated(page);
  expect(await studentWithCode(code)).toBeDefined();
});

const REFUSED_VALUES: { id: string; attempts: { values: Partial<StudentForm>; error: string }[] }[] = [
  {
    id: 'TC_SPC_52',
    attempts: [{ values: { name: 'Nguyễn Văn 123' }, error: "Họ và tên học sinh chỉ được chứa chữ cái tiếng Việt và khoảng trắng, không được chứa chữ số hoặc ký tự đặc biệt (ký tự '1' không hợp lệ)." }],
  },
  {
    id: 'TC_SPC_141',
    attempts: [
      { values: { name: 'nguyễn văn an' }, error: 'Họ và tên học sinh phải viết hoa chữ cái đầu của mỗi từ (gợi ý: Nguyễn Văn An).' },
      { values: { name: 'An' }, error: 'Họ và tên học sinh phải gồm ít nhất họ và tên (ít nhất 2 từ).' },
    ],
  },
  { id: 'TC_SPC_142', attempts: [{ values: { name: '<b>Nguyễn Văn An</b>' }, error: 'Họ và tên học sinh không được chứa thẻ HTML.' }] },
  { id: 'TC_SPC_58', attempts: [{ values: { guardianPhone: '090512345', guardianAddress: 'Hà Nội' }, error: PHONE_ERROR }] },
  { id: 'TC_SPC_59', attempts: [{ values: { guardianName: '   ', guardianAddress: 'Hà Nội' }, error: 'Vui lòng nhập Họ tên phụ huynh.' }] },
  { id: 'TC_SPC_130', attempts: [{ values: { guardianPhone: '', guardianAddress: 'Hà Nội' }, error: 'Vui lòng nhập SĐT hoặc Email của phụ huynh (ít nhất một).' }] },
];
for (const refused of REFUSED_VALUES) {
  test(title(refused.id), async ({ page }) => {
    await login(page, 'office1');
    for (const attempt of refused.attempts) {
      const form = await fillStudentForm(page, attempt.values);
      await saveStudent(page);
      await expect(message(page, attempt.error)).toBeVisible();
      await expectNoStudent(form.code);
    }
  });
}

test(title('TC_SPC_53'), async ({ page }) => {
  await login(page, 'office1');
  const form = await fillStudentForm(page, { birthDate: addDays(SCHOOL_DAY, 1) });
  await expect(page.locator('main')).toContainText(`Ngày phải từ 01/01/1920 đến ${TODAY_SHOWN}.`);
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).press('Enter');
  await expect(page).toHaveURL(/\/students\/new$/);
  await expectNoStudent(form.code);
});

/** Saves a student outside the usual age: the warning, the refusal without the tick, then the save with it. */
async function saveWithAgeWarning(page: Page, birthDate: string, age: number, saveInTheEnd: boolean) {
  await login(page, 'office1');
  const form = await fillStudentForm(page, { birthDate });
  await saveStudent(page);
  const warning = page.getByTestId('create-student-age-warning').or(page.locator('#create-student-age-warning')).first();
  await expect(warning).toContainText(`Học sinh ${age} tuổi, ngoài độ tuổi chuẩn của học sinh tiểu học (6–10 tuổi).`);
  await expect(page.locator('main')).toContainText('Tôi đã kiểm tra hồ sơ của trường về độ tuổi của học sinh này.');
  await saveStudent(page);
  await expect(message(page, TICK_AGE_TOAST)).toBeVisible();
  await expectNoStudent(form.code);
  if (!saveInTheEnd) return;
  await page.getByRole('checkbox', { name: /Tôi đã kiểm tra hồ sơ của trường/ }).check();
  await saveStudent(page);
  await expectCreated(page);
  expect(await studentWithCode(form.code)).toBeDefined();
}
test(title('TC_SPC_55'), async ({ page }) => {
  await saveWithAgeWarning(page, '2021-06-15', 5, true);
});
test(title('TC_SPC_56'), async ({ page }) => {
  await saveWithAgeWarning(page, '2010-03-10', 16, true);
});
test(title('TC_SPC_144'), async ({ page }) => {
  await saveWithAgeWarning(page, '2015-03-10', 11, false);
});

for (const usualAge of [{ id: 'TC_SPC_54', birthDate: '2020-06-15' }, { id: 'TC_SPC_143', birthDate: '2016-03-10' }]) {
  test(title(usualAge.id), async ({ page }) => {
    await login(page, 'office1');
    const form = await fillStudentForm(page, { birthDate: usualAge.birthDate });
    await saveStudent(page);
    // Saved at the first press: an age warning would have stopped it
    await expectCreated(page);
    expect(await studentWithCode(form.code)).toBeDefined();
  });
}

test(title('TC_SPC_145'), async ({ page }) => {
  await login(page, 'office1');
  const form = await fillStudentForm(page, { guardianAddress: '   ' });
  await saveStudent(page);
  await expect(message(page, 'Vui lòng nhập Địa chỉ của phụ huynh.')).toBeVisible();
  await expectNoStudent(form.code);
  await page.locator('#new-guardian-address').fill('');
  await page.getByRole('button', { name: 'Giống địa chỉ học sinh' }).click();
  await expect(page.locator('#new-guardian-address')).toHaveValue(form.address);
});

test(title('TC_SPC_146'), async ({ page }) => {
  await login(page, 'office1');
  const form = await fillStudentForm(page, { guardianPhone: '', guardianEmail: 'tam.nguyen@', guardianAddress: 'Hà Nội' });
  await saveStudent(page);
  const isRefusedByBrowser = await page.locator('#new-guardian-email').evaluate((box: HTMLInputElement) => box.validity.typeMismatch);
  expect(isRefusedByBrowser, 'the browser refuses the address').toBe(true);
  await expectNoStudent(form.code);
});

// ---------------------------------------------------------------------------------------------------------------
// The student import
// ---------------------------------------------------------------------------------------------------------------
const ADD_ONLY = 'Chỉ thêm mới';
const UPDATE_ONLY = 'Chỉ cập nhật';
const WRONG_TEMPLATE = 'Excel file không đúng Mẫu Excel: hãy tải Mẫu Excel mới nhất và giữ nguyên tên, thứ tự các column.';

async function openStudentImport(page: Page, mode: string | null) {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: 'Nhập Excel' }).click();
  if (mode !== null) await page.getByRole('radio', { name: new RegExp(mode) }).check();
}
const fileBox = (page: Page) => page.locator('input[type="file"][accept=".xlsx"]');
/** A good row of the import file; some of its cells can be replaced. */
function goodRow(code: string, name = 'Lê Bảo An', replaced: { column: number; value: XlsxCell }[] = []): XlsxCell[] {
  const row: XlsxCell[] = [code, name, '15/01/2020', 'Nữ', 'Lê Văn Hòa', '0903111222', 'Bố', '', '12 Lê Lợi, Quận 1'];
  for (const cell of replaced) row[cell.column] = cell.value;
  return row;
}
const NAME_COLUMN = 1;
const BIRTH_DATE_COLUMN = 2;
const GENDER_COLUMN = 3;
const RELATIONSHIP_COLUMN = 6;

async function expectRowError(page: Page, identifier: string, error: string) {
  await expect.poll(async () => withoutQuotes(await rowMessagesText(page, identifier))).toContain(withoutQuotes(error));
}
async function expectNothingToConfirm(page: Page) {
  await expect(page.getByRole('button', { name: /^Xác nhận (nhập|cập nhật)/ }).and(page.locator(':enabled'))).toHaveCount(0);
}
const TAKEN_CODE_TEXT = "The error reads '… đã tồn tại trong cơ sở dữ liệu hệ thống.', not '… đã tồn tại trong hệ thống (chế độ Chỉ thêm mới).'.";
const DISABLED_CONFIRM = "The button 'Xác nhận nhập …' stays on the page but is disabled; the workbook says that it is not offered.";

test(title('TC_SPC_12'), async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Mẫu Excel' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Mau_Danh_Sach_Hoc_Sinh_SAWP.xlsx');
  await expect(message(page, 'Đã tải Excel file mẫu thành công!')).toBeVisible();
  const text = xlsxText(await downloadedBytes(file));
  for (const column of STUDENT_COLUMNS) expect(text).toContain(column);
  for (const removed of ['CCCD', 'Lớp học (*)']) expect(text).not.toContain(`${removed}</`);
});

test(title('TC_SPC_13'), async ({ page }) => {
  const codes = [newCode(), newCode(), newCode()];
  await openStudentImport(page, ADD_ONLY);
  await fileBox(page).setInputFiles(studentFile([
    goodRow(codes[0], 'Lê Bảo An'), goodRow(codes[1], 'Phạm Đức Huy'), goodRow(codes[2], 'Võ Gia Hân'),
  ]));
  differsFromWorkbook("The message reads 'Đã phân tích 3 rows dữ liệu từ Excel!', not 'Đã phân tích 3 dữ liệu từ Excel!'.");
  await expect(message(page, 'Đã phân tích 3 rows dữ liệu từ Excel!')).toBeVisible();
  await expect(page.locator('table.data-table').filter({ hasText: codes[2] })).toBeVisible();
  const recordWarnings = page.getByTestId('import-record-warnings-acknowledged');
  if (await recordWarnings.count() > 0) await recordWarnings.check();
  await page.getByRole('button', { name: 'Xác nhận nhập 3 học sinh' }).click();
  differsFromWorkbook("The message reads 'Nhập dữ liệu hoàn tất. Vui lòng kiểm tra kết quả các bản ghi thành công và lỗi.', not 'Nhập thành công 3 học sinh mới vào hệ thống!'.");
  await expect(message(page, 'Nhập dữ liệu hoàn tất.')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Kết quả nhập dữ liệu' })).toContainText('Học sinh đã nhập: 3');
  for (const code of codes) {
    const student = await studentWithCode(code);
    expect(student?.studentCode).toBe(code);
    expect(student?.currentClassName ?? null, 'no class').toBeNull();
  }
  expect(await newestAuditLogs()).toContain('STUDENT_BULK_IMPORT');
});

test(title('TC_SPC_14'), async ({ page }) => {
  await openStudentImport(page, ADD_ONLY);
  await fileBox(page).setInputFiles({ name: 'danh_sach_hs.txt', mimeType: 'text/plain', buffer: Buffer.from('HS301;Lê Bảo An') });
  await expect(message(page, 'Vui lòng chọn Excel file định dạng .xlsx!')).toBeVisible();
  await expect(page.locator('table.data-table').filter({ hasText: 'Hồ sơ phụ huynh' })).toHaveCount(0);
});

test(title('TC_SPC_15'), async ({ page }) => {
  const withoutName = newCode();
  const good = newCode();
  await openStudentImport(page, ADD_ONLY);
  await fileBox(page).setInputFiles(studentFile([
    goodRow('', 'Ngô Văn Bình'), goodRow(withoutName, ''), goodRow(good, 'Đỗ Minh Tâm'),
  ]));
  await expect(message(page, 'Lỗi ở 2 rows: chưa có dữ liệu nào được nhập')).toBeVisible();
  await expect(page.getByTestId('import-errors')).toContainText('Thiếu mã học sinh.');
  await expect(page.getByTestId('import-errors')).toContainText('Thiếu họ và tên học sinh.');
  differsFromWorkbook(DISABLED_CONFIRM);
  await expectNothingToConfirm(page);
  await expectNoStudent(good);
});

test(title('TC_SPC_16'), async ({ page }) => {
  await openStudentImport(page, ADD_ONLY);
  await fileBox(page).setInputFiles(studentFile([]));
  differsFromWorkbook("The error reads 'Tệp Excel không có dòng dữ liệu hợp lệ nào.', not 'Không có bản ghi hợp lệ nào để nhập.'.");
  await expect(page.getByTestId('import-file-errors')).toContainText('Tệp Excel không có dòng dữ liệu hợp lệ nào.');
  await expectNothingToConfirm(page);
});

test(title('TC_SPC_17'), async ({ page }) => {
  const code = newCode();
  await openStudentImport(page, ADD_ONLY);
  await fileBox(page).setInputFiles(studentFile([goodRow(code, 'Lê Bảo An'), goodRow(code, 'Phạm Đức Huy')]));
  await expectRowError(page, code, `Mã học sinh '${code}' bị trùng lặp trong Excel file.`);
  await expectNothingToConfirm(page);
  await expectNoStudent(code);
});

test(title('TC_SPC_61'), async ({ page }) => {
  const code = newCode();
  await openStudentImport(page, ADD_ONLY);
  await fileBox(page).setInputFiles(studentFile([goodRow(code, 'Lê Bảo An', [{ column: GENDER_COLUMN, value: 'Khác' }])]));
  await expectRowError(page, code, "Giới tính 'Khác' không hợp lệ (chỉ chấp nhận đúng 'Nam' hoặc 'Nữ').");
  await expectNothingToConfirm(page);
  await expectNoStudent(code);
});

test(title('TC_SPC_62'), async ({ page }) => {
  const code = newCode();
  await openStudentImport(page, ADD_ONLY);
  await fileBox(page).setInputFiles(studentFile([goodRow(code, 'Lê Bảo An', [{ column: RELATIONSHIP_COLUMN, value: 'Chú' }])]));
  await expectRowError(page, code, "Quan hệ 'Chú' không hợp lệ (chấp nhận: Bố, Mẹ, Người giám hộ).");
  await expectNothingToConfirm(page);
  await expectNoStudent(code);
});

test(title('TC_SPC_63'), async ({ page }) => {
  const WRONG_DATES = ['31/02/2020', '2020-05-01'];
  const codes = [newCode(), newCode()];
  await openStudentImport(page, ADD_ONLY);
  await fileBox(page).setInputFiles(studentFile([
    goodRow(codes[0], 'Lê Bảo An', [{ column: BIRTH_DATE_COLUMN, value: WRONG_DATES[0] }]),
    goodRow(codes[1], 'Phạm Đức Huy', [{ column: BIRTH_DATE_COLUMN, value: WRONG_DATES[1] }]),
  ]));
  for (let row = 0; row < codes.length; row++) {
    await expectRowError(page, codes[row], `Ngày sinh '${WRONG_DATES[row]}' không đúng định dạng bắt buộc dd/MM/yyyy (không dùng dd-MM-yyyy hoặc chữ).`);
  }
  await expectNothingToConfirm(page);
});

test(title('TC_SPC_64'), async ({ page }) => {
  const codes = [newCode(), newCode(), newCode()];
  const wrongGender = newCode();
  await openStudentImport(page, ADD_ONLY);
  await fileBox(page).setInputFiles(studentFile([
    goodRow(codes[0], 'Lê Bảo An'), goodRow(codes[1], 'Phạm Đức Huy'), goodRow(codes[2], 'Võ Gia Hân'),
    goodRow(wrongGender, 'Đỗ Minh Tâm', [{ column: GENDER_COLUMN, value: 'Khác' }]), goodRow('HS001', 'Hoàng Thị Mai'),
  ]));
  await expect(message(page, 'Lỗi ở 2 rows: chưa có dữ liệu nào được nhập')).toBeVisible();
  await expectRowError(page, wrongGender, "Giới tính 'Khác' không hợp lệ");
  differsFromWorkbook(TAKEN_CODE_TEXT);
  await expectRowError(page, 'HS001', "Mã học sinh 'HS001' đã tồn tại trong cơ sở dữ liệu hệ thống.");
  await expectNothingToConfirm(page);
  for (const code of codes) await expectNoStudent(code);
});

test(title('TC_SPC_147'), async ({ page }) => {
  await openStudentImport(page, null);
  await fileBox(page).setInputFiles(studentFile([goodRow(newCode())]));
  await expect(message(page, 'Vui lòng chọn chế độ nhập: Chỉ thêm mới hoặc Chỉ cập nhật.')).toBeVisible();
  await expect(page.locator('table.data-table').filter({ hasText: 'Hồ sơ phụ huynh' })).toHaveCount(0);
});

test(title('TC_SPC_148'), async ({ page }) => {
  const student = await createStudent();
  await openStudentImport(page, UPDATE_ONLY);
  await fileBox(page).setInputFiles(studentFile([[student.code, '', '', '', '', '0912345678', '', '', '']]));
  await expect(page.locator('table.data-table').filter({ hasText: student.code })).toBeVisible();
  const recordWarnings = page.getByTestId('import-record-warnings-acknowledged');
  if (await recordWarnings.count() > 0) await recordWarnings.check();
  await page.getByRole('button', { name: 'Xác nhận cập nhật 1 học sinh' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Kết quả nhập dữ liệu' })).toContainText('Học sinh đã cập nhật: 1');
  const profile = await profileOf(student.id);
  expect(profile.guardians[0].phoneNumber).toBe('0912345678');
  expect(profile.fullName).toBe(student.name);
  expect(profile.guardians[0].email).toBe(student.email);
  expect(await newestAuditLogs()).toContain('STUDENT_BULK_IMPORT');
});

test(title('TC_SPC_149'), async ({ page }) => {
  await openStudentImport(page, UPDATE_ONLY);
  await fileBox(page).setInputFiles(studentFile([goodRow('HS999999', 'Nguyễn Văn An')]));
  await expectRowError(page, 'HS999999', "Mã học sinh 'HS999999' chưa có trong SAWP: chế độ Chỉ cập nhật chỉ sửa học sinh đã có.");
  await expectNothingToConfirm(page);
});

test(title('TC_SPC_150'), async ({ page }) => {
  await openStudentImport(page, ADD_ONLY);
  await fileBox(page).setInputFiles(studentFile([goodRow(newCode())], [...STUDENT_COLUMNS, 'CCCD phụ huynh (12 số) (*)']));
  const errors = page.getByTestId('import-file-errors');
  await expect(errors).toContainText('CCCD phụ huynh (12 số) (*)');
  await expect(errors).toContainText('không có trong mẫu (mẫu có 9 columns).');
  await expect(page.locator('body')).toContainText(WRONG_TEMPLATE);
  await expectNothingToConfirm(page);
});

test(title('TC_SPC_129'), async ({ page }) => {
  const swapped = [...STUDENT_COLUMNS];
  swapped[0] = STUDENT_COLUMNS[NAME_COLUMN];
  swapped[NAME_COLUMN] = STUDENT_COLUMNS[0];
  await openStudentImport(page, ADD_ONLY);
  await fileBox(page).setInputFiles(studentFile([goodRow(newCode())], swapped));
  await expect(page.getByTestId('import-file-errors')).toContainText('các column bị đổi thứ tự');
  await expect(page.locator('body')).toContainText(WRONG_TEMPLATE);
  await expectNothingToConfirm(page);
});

test(title('TC_SPC_19'), async ({ page }) => {
  const before = await studentWithCode('HS002');
  await openStudentImport(page, ADD_ONLY);
  await fileBox(page).setInputFiles(studentFile([goodRow('HS002', 'Lê Bảo An')]));
  differsFromWorkbook(TAKEN_CODE_TEXT);
  await expectRowError(page, 'HS002', "Mã học sinh 'HS002' đã tồn tại trong cơ sở dữ liệu hệ thống.");
  await expectNothingToConfirm(page);
  expect((await studentWithCode('HS002'))?.fullName).toBe(before?.fullName);
});

// ---------------------------------------------------------------------------------------------------------------
// A code that is taken already
// ---------------------------------------------------------------------------------------------------------------
const duplicateWindow = (page: Page) => page.getByRole('dialog').filter({ hasText: 'Phát hiện trùng mã định danh' });
/** Saves the form with the code of a student who exists already and returns the window that opens. */
async function openDuplicate(page: Page, existing: NewStudent, values: Partial<StudentForm> = {}): Promise<Locator> {
  await login(page, 'office1');
  await fillStudentForm(page, { code: existing.code, name: existing.name, birthDate: '2020-03-15', ...values });
  await saveStudent(page);
  await expect(message(page, DUPLICATE_TOAST)).toBeVisible();
  await expect(duplicateWindow(page)).toBeVisible();
  return duplicateWindow(page);
}
/** The duplicate was resolved: the app shows its general message for a saved record. */
async function expectResolved(page: Page) {
  differsFromWorkbook("The message reads 'Lưu thông tin thành công.', not 'Xử lý trùng lặp hồ sơ thành công!'.");
  await expect(message(page, 'Lưu thông tin thành công.')).toBeVisible();
}
const chooseSolution = (window: Locator, name: RegExp) => window.getByRole('radio', { name }).check();
const resolve = (window: Locator) => pressButton(window.getByRole('button', { name: 'Xác nhận xử lý' }));
async function profileOf(studentId: number) {
  const office = await apiAs('office1');
  return dataOf(await office.get(`/api/students/${studentId}`));
}

test(title('TC_SPC_18'), async ({ page }) => {
  const existing = await createStudent();
  const window = await openDuplicate(page, existing);
  await expect(window).toContainText(`Mã học sinh ${existing.code} đã tồn tại trong hệ thống với tên ${existing.name}`);
  for (const choice of ['Hợp nhất hồ sơ (Merge)', 'Ghi đè thông tin (Overwrite)', 'Đổi mã học sinh mới (Rename)', 'Khuyên dùng']) {
    await expect(window).toContainText(choice);
  }
  await expect(window.getByRole('button', { name: 'Hủy bỏ' })).toBeVisible();
  await expect(window.getByRole('button', { name: 'Xác nhận xử lý' })).toBeVisible();
});

test(title('TC_SPC_20'), async ({ page }) => {
  const existing = await createStudent();
  const NEW_ADDRESS = '15 Lê Thánh Tôn, Phường Bến Nghé';
  const window = await openDuplicate(page, existing, { address: NEW_ADDRESS });
  await chooseSolution(window, /Hợp nhất hồ sơ/);
  await resolve(window);
  await expectResolved(page);
  const profile = await profileOf(existing.id);
  expect(profile.studentCode).toBe(existing.code);
  expect(profile.residentialArea).toBe(NEW_ADDRESS);
  expect(await newestAuditLogs()).toContain('STUDENT_RESOLVE_DUPLICATE');
});

test(title('TC_SPC_21'), async ({ page }) => {
  const existing = await createStudent();
  const window = await openDuplicate(page, existing, { birthDate: '2020-05-21' });
  await chooseSolution(window, /Ghi đè thông tin/);
  await resolve(window);
  await expectResolved(page);
  expect((await profileOf(existing.id)).dateOfBirth).toContain('2020-05-21');
  expect(await newestAuditLogs()).toContain('STUDENT_RESOLVE_DUPLICATE');
});

test(title('TC_SPC_22'), async ({ page }) => {
  const existing = await createStudent();
  const window = await openDuplicate(page, existing, { birthDate: '2020-01-10' });
  const code = newCode();
  await chooseSolution(window, /Đổi mã học sinh mới/);
  await window.getByPlaceholder('Nhập mã học sinh mới (VD: HS2026999)').fill(code);
  await resolve(window);
  await expectResolved(page);
  expect(await studentWithCode(code)).toBeDefined();
  expect((await profileOf(existing.id)).dateOfBirth, 'the first student is unchanged').toContain('2020-03-15');
});

test(title('TC_SPC_23'), async ({ page }) => {
  const window = await openDuplicate(page, await createStudent());
  await chooseSolution(window, /Đổi mã học sinh mới/);
  await resolve(window);
  await expect(message(page, 'Vui lòng nhập mã học sinh mới!')).toBeVisible();
  await expect(window).toBeVisible();
});

test(title('TC_SPC_24'), async ({ page }) => {
  const other = await createStudent();
  const window = await openDuplicate(page, await createStudent());
  await chooseSolution(window, /Đổi mã học sinh mới/);
  await window.getByPlaceholder('Nhập mã học sinh mới (VD: HS2026999)').fill(other.code);
  await resolve(window);
  await expect(message(page, `Mã học sinh mới '${other.code}' cũng đã tồn tại.`)).toBeVisible();
  expect((await profileOf(other.id)).fullName).toBe(other.name);
});

test(title('TC_SPC_110'), async ({ page }) => {
  await login(page, 'office1');
  const form = await fillStudentForm(page);
  await saveStudent(page);
  await expectCreated(page);
  await fillStudentForm(page, { code: form.code });
  await saveStudent(page);
  await expect(message(page, DUPLICATE_TOAST)).toBeVisible();
  await expect(duplicateWindow(page)).toBeVisible();
});

// ---------------------------------------------------------------------------------------------------------------
// The student's page and the guardian
// ---------------------------------------------------------------------------------------------------------------
async function openStudent(page: Page, student: { code: string; id: number }) {
  await login(page, 'office1');
  await (await searchStudent(page, student.code)).getByTitle('Xem chi tiết hồ sơ').click();
  await expect(page).toHaveURL(new RegExp(`/students/${student.id}`));
}
async function openStudentForm(page: Page, student: NewStudent) {
  await openStudent(page, student);
  await page.getByRole('button', { name: 'Chỉnh sửa' }).first().click();
  await expect(page.locator('#edit-student-dob')).toBeVisible();
}
/** The box under the label 'Họ và tên (*)' of the edit form. */
const editedName = (page: Page) => page.locator('form').filter({ has: page.locator('#edit-student-dob') }).locator('input[type="text"]').first();
const saveChanges = (page: Page) => pressButton(page.getByRole('button', { name: 'Lưu thay đổi' }));

test(title('TC_SPC_103'), async ({ page }) => {
  const student = await createStudent();
  await openStudentForm(page, student);
  const newName = `${student.name} Anh`;
  await editedName(page).fill(newName);
  await saveChanges(page);
  await expect(message(page, 'Đã cập nhật hồ sơ học sinh thành công!')).toBeVisible();
  await expect(page.locator('main')).toContainText(newName);
  await expect(await searchStudent(page, student.code)).toContainText(newName);
  expect(await newestAuditLogs()).toContain('STUDENT_UPDATE');
});

test(title('TC_SPC_104'), async ({ page }) => {
  const student = await createStudent();
  await openStudentForm(page, student);
  await editedName(page).fill('');
  await saveChanges(page);
  expect(await editedName(page).evaluate((box: HTMLInputElement) => box.validity.valueMissing), 'the browser asks for the name').toBe(true);
  expect((await profileOf(student.id)).fullName).toBe(student.name);
});

test(title('TC_SPC_105'), async ({ page }) => {
  const student = await createStudent();
  await openStudentForm(page, student);
  await fillDate(page.locator('#edit-student-dob'), addDays(SCHOOL_DAY, 30));
  await expect(page.locator('main')).toContainText(`Ngày phải từ 01/01/1920 đến ${TODAY_SHOWN}.`);
  await saveChanges(page);
  await expect(message(page, 'Vui lòng chọn ngày sinh của học sinh.')).toBeVisible();
  expect((await profileOf(student.id)).dateOfBirth).toContain('2020-03-15');
});

test(title('TC_SPC_106'), async ({ page }) => {
  const student = await createStudent();
  await openStudentForm(page, student);
  await editedName(page).fill('<b>Zz</b>');
  await saveChanges(page);
  await expect(message(page, 'Họ và tên học sinh không được chứa thẻ HTML.')).toBeVisible();
  expect((await profileOf(student.id)).fullName).toBe(student.name);
});

test(title('TC_SPC_108'), async ({ page }) => {
  const student = await createStudent();
  await openStudent(page, student);
  differsFromWorkbook("The status is changed with the list 'Đổi trạng thái học sinh' of the student page, outside the edit form.");
  await chooseOption(page, page.getByRole('combobox', { name: 'Đổi trạng thái học sinh' }), 'Ngừng hoạt động (Inactive)');
  await confirmDialog(page).getByRole('button', { name: 'Chuyển trạng thái' }).click();
  await page.getByRole('button', { name: 'Kích hoạt hồ sơ (Active)' }).click();
  await expect(message(page, `Đã kích hoạt hồ sơ học sinh ${student.name} (Active)!`)).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Đổi trạng thái học sinh' })).toContainText('Đang học (Active)');
  expect(await newestAuditLogs()).toContain('STUDENT_ACTIVATE');
});

test(title('TC_SPC_109'), async ({ page }) => {
  await sendDocumentRequest('parent1', 'HS001');
  const student = await studentWithCode('HS001');
  await openStudent(page, { code: 'HS001', id: student!.id });
  await page.getByRole('tab', { name: 'Lịch sử học sinh' }).or(page.getByRole('button', { name: 'Lịch sử học sinh' })).first().click();
  const main = page.locator('main');
  await expect(main).toContainText('Quá trình xếp lớp');
  await expect(main).toContainText('Lớp 1A');
  await expect(main).toContainText('Đang học');
  await expect(main).toContainText(/Đơn từ & yêu cầu hành chính \([1-9]/);
  // The change lines need a student who was changed
  const changed = await createStudent({ classId: CLASS_1A });
  await openStudent(page, changed);
  await page.getByRole('tab', { name: 'Lịch sử học sinh' }).or(page.getByRole('button', { name: 'Lịch sử học sinh' })).first().click();
  await expect(main).toContainText('Chưa có đơn từ nào.');
  await expect(main).toContainText('bởi ');
});

const guardians = (page: Page) => page.getByLabel('Người giám hộ', { exact: true }).first();
async function openGuardianForm(page: Page, student: NewStudent) {
  await openStudent(page, student);
  await page.getByRole('button', { name: `Sửa liên hệ ${student.guardianName}` }).click();
  await expect(page.getByPlaceholder('Họ và tên *')).toBeVisible();
}
const saveGuardian = (page: Page) => pressButton(page.getByRole('button', { name: 'Lưu liên hệ' }));

test(title('TC_SPC_111'), async ({ page }) => {
  const student = await createStudent();
  await openGuardianForm(page, student);
  await page.getByPlaceholder('Nghề nghiệp').fill('Kinh doanh tự do');
  await saveGuardian(page);
  await expect(message(page, 'Đã cập nhật thông tin liên hệ người giám hộ!')).toBeVisible();
  expect((await profileOf(student.id)).guardians[0].occupation).toBe('Kinh doanh tự do');
  expect(await newestAuditLogs()).toContain('GUARDIAN_CONTACT_UPDATE');
});

const REFUSED_GUARDIAN_VALUES = [
  { id: 'TC_SPC_112', box: 'Số điện thoại (10 số; SĐT hoặc Email *)', value: '123', error: PHONE_ERROR },
  { id: 'TC_SPC_115', box: 'Địa chỉ *', value: '<script>x</script>', error: "Địa chỉ không được chứa thẻ HTML, ký tự '<', '>' hoặc mã kịch bản." },
];
for (const refused of REFUSED_GUARDIAN_VALUES) {
  test(title(refused.id), async ({ page }) => {
    const student = await createStudent();
    const before = await profileOf(student.id);
    await openGuardianForm(page, student);
    await page.getByPlaceholder(refused.box).fill(refused.value);
    await saveGuardian(page);
    await expect(message(page, refused.error)).toBeVisible();
    expect((await profileOf(student.id)).guardians).toEqual(before.guardians);
  });
}

const VALUES_REFUSED_BY_THE_BROWSER = [
  { id: 'TC_SPC_113', box: 'Email', value: 'khong-hop-le' },
  { id: 'TC_SPC_114', box: 'Họ và tên *', value: '' },
];
for (const refused of VALUES_REFUSED_BY_THE_BROWSER) {
  test(title(refused.id), async ({ page }) => {
    const student = await createStudent();
    const before = await profileOf(student.id);
    await openGuardianForm(page, student);
    const box = page.getByPlaceholder(refused.box, { exact: true });
    await box.fill(refused.value);
    await saveGuardian(page);
    expect(await box.evaluate((input: HTMLInputElement) => input.checkValidity()), 'the browser refuses the value').toBe(false);
    expect((await profileOf(student.id)).guardians).toEqual(before.guardians);
  });
}

test(title('TC_SPC_116'), async ({ page }) => {
  const student = await createStudent();
  await openStudent(page, student);
  await page.getByRole('button', { name: `Gỡ liên kết ${student.guardianName}` }).click();
  await confirmDialog(page).getByRole('button', { name: 'Gỡ liên kết' }).click();
  await expect(message(page, 'Không thể gỡ người giám hộ chính của học sinh đang học. Hãy chọn người giám hộ chính khác trước.')).toBeVisible();
  await expect(guardians(page)).toContainText(student.guardianName);
});

/** A student without a guardian record: only then the page offers 'Thêm người giám hộ'. */
async function studentWithoutGuardian(): Promise<NewStudent> {
  const student = await createStudent();
  const office = await apiAs('office1');
  // The primary guardian of an active student cannot be taken off, so the student is Inactive for a moment
  const profile = await profileOf(student.id);
  const STATUS = { fullName: profile.fullName, dateOfBirth: profile.dateOfBirth.slice(0, 10), gender: profile.gender, residentialArea: profile.residentialArea };
  await dataOf(await office.put(`/api/students/${student.id}`, { data: { ...STATUS, status: 'Inactive' } }));
  await dataOf(await office.delete(`/api/students/${student.id}/guardians/${student.guardianId}`));
  return student;
}

test(title('TC_SPC_117'), async ({ page }) => {
  const student = await studentWithoutGuardian();
  differsFromWorkbook("The link function is offered only for a student without a guardian record, so the case uses such a student.");
  await openStudent(page, student);
  await page.locator('#btn-add-guardian').click();
  const search = page.locator('#guardian-search');
  await search.fill('x');
  await page.getByRole('button', { name: 'Tìm', exact: true }).click();
  await expect(message(page, 'Nhập ít nhất 2 ký tự để tìm.')).toBeVisible();
  await search.fill('zzzzzz');
  await page.getByRole('button', { name: 'Tìm', exact: true }).click();
  await expect(message(page, 'Không tìm thấy hồ sơ phù hợp.')).toBeVisible();
  await page.locator('#btn-link-guardian').click();
  await expect(message(page, 'Vui lòng chọn một hồ sơ người giám hộ.')).toBeVisible();
});

test(title('TC_SPC_118'), async ({ page }) => {
  // The workbook marks this case Failed: a student has one guardian at most in the app, and OVR-37 allows more
  const student = await createStudent();
  await openStudent(page, student);
  await expect(guardians(page)).toContainText(student.guardianName);
  await expect(page.locator('#btn-add-guardian'), 'a second guardian can be added').toBeVisible();
  await page.locator('#btn-add-guardian').click();
  await page.getByRole('button', { name: 'Tạo hồ sơ mới' }).click();
  await page.locator('#new-guardian-name').fill('Phạm Thị Hai');
  await page.locator('#new-guardian-phone').fill('0912345688');
  await page.getByPlaceholder('Địa chỉ *').fill('12 Phố Huế, Hà Nội');
  await page.locator('#btn-link-guardian').click();
  await expect(guardians(page)).toContainText('Phạm Thị Hai');
});

test(title('TC_SPC_36'), async ({ page }) => {
  const teacher = await apiAs('teacher1');
  const roster = await dataOf(await teacher.get(`/api/classes/${CLASS_1A}/roster`));
  await login(page, 'teacher1');
  await page.goto('/teacher/roster');
  const main = page.locator('main');
  await expect(main).toContainText('1A');
  await expect(main).toContainText(`${roster.students.length} học sinh`);
  await main.getByPlaceholder('Tìm tên, mã học sinh, tên phụ huynh, SĐT...').fill('HS001');
  const row = page.locator('tbody tr').filter({ hasText: 'HS001' }).filter({ visible: true }).first();
  const student = roster.students.find((other: { studentCode: string }) => other.studentCode === 'HS001');
  await expect(row).toContainText(student.fullName);
  await expect(row).toContainText(student.gender);
  await row.getByText(student.fullName).click();
  const profile = page.getByRole('dialog').or(main).filter({ hasText: 'Người giám hộ' }).first();
  await expect(profile).toContainText('HS001');
  await expect(page.getByRole('button', { name: 'Chỉnh sửa', exact: true }), 'read only').toHaveCount(0);
});
