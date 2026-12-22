// A student's age is a warning, never a refusal, decided 08/12/2026:
// - OVR-23 (BR-79; UC-07, UC-08, UC-09, UC-16, UC-69; MSG98, MSG99, MSG324): the age for a school year is its start year
//   minus the year of birth; the standard age of Grade g is g + 5. Without a grade (student form, student import) an age
//   outside 6–10 is MSG98; with a grade (class assignment, class import, a student who has a class) an older student is
//   MSG99 and a younger one MSG324, each naming the gap. Office Staff acknowledge the warning before anything is saved,
//   and the audit entry records the acknowledged warnings. Only a date of birth in the future is an error.
// No Jira issue covers this decision.
//
// Every run uses its own student codes. The students it creates are deleted at the end (UC-08 A2: a student without
// history); the class assignment is made in a Draft school year, whose assignment is deleted when the student is
// removed from the class. Checks of the audit log go through the API (the audit log is not shown to Office Staff).
import type { APIRequestContext, Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { rowMessagesText } from '../lib/import-groups';
import { chooseOption, fillNewStudentGuardian, login, note, toasts, fillDate } from '../lib/ui';
import { apiAs } from '../lib/api';
import { buildXlsx } from '../lib/xlsx';
import { apiNow } from '../lib/data';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36).toUpperCase();
const FORM_CODE = `HS${run}AG`;
const IMPORT_CODE = `HS${run}AI`;
const NAME = 'Nguyễn Văn Kiểm';
const IMPORT_NAME = 'Trần Thị Kiểm';

const NOT_ACKNOWLEDGED = 'Vui lòng đánh dấu đã kiểm tra cảnh báo độ tuổi trước khi lưu.';
const ACKNOWLEDGE_ONE = 'Tôi đã kiểm tra hồ sơ của trường về độ tuổi của học sinh này.';
const acknowledgeMany = (count: number) => `Tôi đã kiểm tra ${count} cảnh báo về độ tuổi với hồ sơ của trường.`;

/** MSG98 with its age filled in. */
const msg98 = (age: number) =>
  `Học sinh ${age} tuổi, ngoài độ tuổi chuẩn của học sinh tiểu học (6–10 tuổi). Kiểm tra hồ sơ của trường trước khi nhập.`;
/** MSG99 (older than the grade) or MSG324 (younger) for an age in a grade. */
function gradeWarning(age: number, grade: number): string {
  const standardAge = grade + 5;
  if (age > standardAge) {
    return `Học sinh lớn hơn độ tuổi chuẩn của Khối ${grade} ${age - standardAge} tuổi. Kiểm tra hồ sơ của trường (vào lớp 1 muộn, quyết định của Chủ tịch UBND cấp xã hoặc lưu ban).`;
  }
  return `Học sinh nhỏ hơn độ tuổi chuẩn của Khối ${grade} ${standardAge - age} tuổi; chỉ có thể do học vượt lớp theo quyết định của Hiệu trưởng.`;
}

type SchoolYear = { id: number; yearName: string; status?: string; startDate?: string };
type ClassItem = { id: number; className: string; grade: number; capacity: number; enrolledCount?: number; enrolledStudentsCount?: number };
type AgeWarning = { MessageCode: string; StudentCode: string; Age: number; Grade: number | null; GapYears: number | null };

let office: APIRequestContext;
let activeStartYear = 0;
let formStudentId = 0;
const createdStudentIds: number[] = [];
let draftPlacement: { classId: number; studentId: number } | null = null;

/** The birth date that makes a student the given age in the active school year (born on 1 March). */
const bornForAge = (age: number) => `${activeStartYear - age}-03-01`;

async function studentIdOf(code: string): Promise<number> {
  const body = await (await office.get(`/api/students?searchTerm=${code}&pageIndex=1&pageSize=5`)).json();
  const found = (body.data?.items ?? []).find((s: { studentCode: string }) => s.studentCode === code);
  expect(found, `student ${code}`).toBeTruthy();
  return found.id;
}

/** The acknowledged age warnings of the latest audit entry of an action that mentions the code. */
async function acknowledgedWarnings(action: string, code: string): Promise<AgeWarning[]> {
  const response = await office.get('/api/system/audit-logs', { params: { pageSize: 20, action, search: code } });
  const items = (await response.json()).data.items as { newValues?: string }[];
  expect(items.length, `${action} entry for ${code}`).toBeGreaterThan(0);
  const values = JSON.parse(items[0].newValues ?? '{}');
  return (values.AcknowledgedAgeWarnings ?? values.acknowledgedAgeWarnings ?? []) as AgeWarning[];
}

test.beforeAll(async () => {
  office = await apiAs('office1');
  const years = ((await (await office.get('/api/classes/school-years')).json()).data ?? []) as SchoolYear[];
  const active = years.find((y) => y.status === 'Active');
  activeStartYear = Number((active?.startDate ?? active?.yearName ?? '2026').slice(0, 4));
});

test.afterAll(async () => {
  // Leaves nothing behind: the Draft-year assignment first, then the students (no history, UC-08 A2)
  if (draftPlacement) {
    await office.delete(`/api/classes/${draftPlacement.classId}/remove-student/${draftPlacement.studentId}`);
  }
  for (const id of createdStudentIds) {
    await office.delete(`/api/students/${id}`);
  }
});

test('OVR23_01 UC-07: a student aged 12 is saved only after the MSG98 warning is acknowledged, and it is audited', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students/new');
  await page.locator('#new-student-code').fill(FORM_CODE);
  await page.locator('#new-student-name').fill(NAME);
  await fillDate(page.locator('#new-student-dob'), bornForAge(12));
  await page.locator('#new-student-address').fill('12 Phố Huế, Hà Nội');
  await fillNewStudentGuardian(page, { name: 'Nguyễn Văn Bố', phone: '0912345678' });
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();

  // Not saved: the warning names the age; saving again without the tick is refused on the page
  const warning = page.getByTestId('create-student-age-warning');
  await expect(warning).toContainText(msg98(12));
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();
  expect(await toasts(page)).toContain(NOT_ACKNOWLEDGED);

  await warning.getByRole('checkbox', { name: ACKNOWLEDGE_ONE }).check();
  await page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }).click();
  await expect(page).toHaveURL(/\/students$/);

  formStudentId = await studentIdOf(FORM_CODE);
  createdStudentIds.push(formStudentId);
  note(test, 'method: API', 'audit entry read through the API (the audit log is not shown to Office Staff)');
  const recorded = await acknowledgedWarnings('STUDENT_CREATE', FORM_CODE);
  expect(recorded).toHaveLength(1);
  expect(recorded[0]).toMatchObject({ MessageCode: 'MSG98', StudentCode: FORM_CODE, Age: 12 });
});

test('OVR23_02 UC-08: a changed date of birth asks again (age 4); an edit that keeps it asks nothing', async ({ page }) => {
  test.skip(!formStudentId, 'needs the student of OVR23_01');
  await login(page, 'office1');
  await page.goto(`/students/${formStudentId}`);
  await page.getByRole('button', { name: 'Chỉnh sửa' }).click();
  await fillDate(page.locator('#edit-student-dob'), bornForAge(4));
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();

  const warning = page.getByTestId('edit-student-age-warning');
  await expect(warning).toContainText(msg98(4));
  await warning.getByRole('checkbox', { name: ACKNOWLEDGE_ONE }).check();
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  expect(await toasts(page)).toContain('Đã cập nhật hồ sơ học sinh thành công!');

  // The date of birth did not change, so no warning: the edit is saved at once
  await page.getByRole('button', { name: 'Chỉnh sửa' }).click();
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  expect(await toasts(page)).toContain('Đã cập nhật hồ sơ học sinh thành công!');
  await expect(page.getByTestId('edit-student-age-warning')).toHaveCount(0);

  // Two update entries (saved within a second of each other, so their order is not checked): the date change recorded
  // MSG98 (age 4), the edit that kept the date recorded no warning
  note(test, 'method: API', 'audit entries read through the API');
  const response = await office.get('/api/system/audit-logs', { params: { pageSize: 50, action: 'STUDENT_UPDATE' } });
  const entries = ((await response.json()).data.items as { entityId?: string; newValues?: string }[])
    .filter((e) => e.entityId === String(formStudentId))
    .map((e) => JSON.parse(e.newValues ?? '{}'));
  const warningsOf = (values: { AcknowledgedAgeWarnings?: AgeWarning[] }) => values.AcknowledgedAgeWarnings ?? [];
  expect(entries).toHaveLength(2);
  const withWarning = entries.filter((values) => warningsOf(values).length > 0);
  expect(withWarning).toHaveLength(1);
  expect(warningsOf(withWarning[0])).toEqual([expect.objectContaining({ MessageCode: 'MSG98', StudentCode: FORM_CODE, Age: 4 })]);
});

test('OVR23_03 UC-16 E2: assigning the student to a Draft-year class shows MSG99 or MSG324; acknowledged, it is assigned and audited', async ({ page }) => {
  test.skip(!formStudentId, 'needs the student of OVR23_01');
  // Run-time data: a Draft school year with a class that has room and whose grade gives this student a warning
  const years = ((await (await office.get('/api/classes/school-years')).json()).data ?? []) as SchoolYear[];
  let choice: { year: SchoolYear; cls: ClassItem; expected: string } | null = null;
  for (const year of years.filter((y) => y.status === 'Draft')) {
    const startYear = Number((year.startDate ?? year.yearName).slice(0, 4));
    const age = startYear - (activeStartYear - 4);
    const body = await (await office.get(`/api/classes?schoolYearId=${year.id}`)).json();
    const classes = (body.data?.items ?? body.data ?? []) as ClassItem[];
    for (const cls of classes) {
      const enrolled = cls.enrolledCount ?? cls.enrolledStudentsCount ?? 0;
      const hasRoom = enrolled < cls.capacity;
      const differsFromGrade = age !== cls.grade + 5;
      if (hasRoom && differsFromGrade && !choice) {
        choice = { year, cls, expected: gradeWarning(age, cls.grade) };
      }
    }
  }
  test.skip(!choice, 'needs a Draft school year with a class that has room');
  const { year, cls, expected } = choice!;

  await login(page, 'office1');
  await page.goto('/classes');
  await chooseOption(page, page.getByRole('combobox', { name: /Năm học/ }).first(), new RegExp(year.yearName));
  await page.locator('.class-card', { hasText: `Lớp ${cls.className}` }).getByRole('button', { name: 'Chi tiết lớp' }).click();
  await page.getByRole('button', { name: /Xếp thêm học sinh/ }).click();
  await page.getByPlaceholder('Tìm theo mã học sinh hoặc họ tên...').fill(FORM_CODE);
  await page.locator('tr', { hasText: FORM_CODE }).getByRole('checkbox').check();
  await page.getByRole('button', { name: /Xác nhận xếp 1 học sinh/ }).click();

  // Nothing assigned yet: the warning names the student, the grade and the gap
  const warning = page.getByTestId('assign-age-warning');
  await expect(warning).toContainText(`${NAME} (${FORM_CODE}): ${expected}`);
  await page.getByRole('button', { name: /Xác nhận xếp 1 học sinh/ }).click();
  expect(await toasts(page)).toContain('Vui lòng đánh dấu đã kiểm tra cảnh báo độ tuổi trước khi xếp lớp.');

  await warning.getByRole('checkbox', { name: acknowledgeMany(1) }).check();
  await page.getByRole('button', { name: /Xác nhận xếp 1 học sinh/ }).click();
  expect(await toasts(page)).toContain(`Đã xếp 1 học sinh vào lớp ${cls.className}!`);
  draftPlacement = { classId: cls.id, studentId: formStudentId };

  note(test, 'method: API', 'audit entry read through the API');
  const recorded = await acknowledgedWarnings('CLASS_ASSIGN_STUDENTS', FORM_CODE);
  expect(recorded).toHaveLength(1);
  expect(recorded[0]).toMatchObject({ StudentCode: FORM_CODE, Grade: cls.grade });
  expect(['MSG99', 'MSG324']).toContain(recorded[0].MessageCode);
});

const STUDENT_HEADER = ['Mã học sinh (*)', 'Họ và tên (*)', 'Ngày sinh (dd/MM/yyyy) (*)', 'Giới tính (Nam/Nữ) (*)', 'Họ tên phụ huynh (*)',
  'SĐT phụ huynh (10 số) (SĐT hoặc Email *)', 'Quan hệ (Bố/Mẹ/Người giám hộ) (*)', 'Email phụ huynh (SĐT hoặc Email *)', 'Địa chỉ thường trú (học sinh và phụ huynh) (*)'];

async function uploadStudents(page: Page, buffer: Buffer) {
  await page.getByRole('button', { name: /Nhập Excel/ }).click();
  await page.getByRole('radio', { name: /Chỉ thêm mới/ }).check();
  await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles({
    name: `age_${run}.xlsx`, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer,
  });
  await expect(page.locator('table.data-table', { hasText: 'Hồ sơ phụ huynh' })).toBeVisible();
}

test('OVR23_04 UC-09: an imported student aged 11 is a warning row; the import waits for the tick box, then records the warning', async ({ page }) => {
  const birthDate = `01/03/${activeStartYear - 11}`;
  await login(page, 'office1');
  await page.goto('/students');
  await uploadStudents(page, buildXlsx([STUDENT_HEADER,
    [IMPORT_CODE, IMPORT_NAME, birthDate, 'Nữ', 'Trần Văn Bố', '0912345679', 'Bố', '', 'Số 3 Phố Huế, Hà Nội']]));

  // The row is valid with a warning (never an error), and the confirm button waits for the acknowledgement
  const row = page.locator('table.data-table tbody tr', { hasText: IMPORT_CODE });
  await expect(row).toContainText('Cảnh báo độ tuổi – chờ kiểm tra');
  await expect.poll(() => rowMessagesText(page, IMPORT_CODE)).toContain(msg98(11));
  const confirm = page.getByRole('button', { name: 'Xác nhận nhập 1 học sinh' });
  await expect(confirm).toBeDisabled();

  await page.getByRole('checkbox', { name: acknowledgeMany(1) }).check();
  await expect(row).toContainText('Cảnh báo độ tuổi – đã kiểm tra');
  await confirm.click();
  await expect(page.getByText('Học sinh đã nhập: 1')).toBeVisible();

  createdStudentIds.push(await studentIdOf(IMPORT_CODE));
  note(test, 'method: API', 'audit entry read through the API');
  const recorded = await acknowledgedWarnings('STUDENT_BULK_IMPORT', IMPORT_CODE);
  expect(recorded).toHaveLength(1);
  expect(recorded[0]).toMatchObject({ MessageCode: 'MSG98', StudentCode: IMPORT_CODE, Age: 11 });
});

test('OVR23_05 BR-79: only a date of birth in the future is an error (MSG104); the API refuses an unacknowledged warning', async () => {
  note(test, 'method: API', 'the refusal without acknowledgement is what the screens rely on; checked directly');
  const guardian = { fullName: 'Lê Văn Bố', phoneNumber: '0912345670', address: '5 Phố Huế, Hà Nội', relationship: 1, isPrimaryContact: true };
  const future = new Date(apiNow().getTime() + 2 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const futureResponse = await office.post('/api/students', {
    data: { studentCode: `HS${run}AF`, fullName: 'Lê Văn Tương', dateOfBirth: future, gender: 'Nam', initialGuardian: guardian },
  });
  expect(futureResponse.status()).toBe(400);
  expect(JSON.stringify(await futureResponse.json())).toContain('Ngày sinh không hợp lệ (không thể là ngày trong tương lai).');

  const oldResponse = await office.post('/api/students', {
    data: { studentCode: `HS${run}AO`, fullName: 'Lê Văn Lớn', dateOfBirth: bornForAge(20), gender: 'Nam', initialGuardian: guardian },
  });
  expect(oldResponse.status()).toBe(400);
  const body = await oldResponse.json();
  expect(body.code).toBe('MSG98');
  expect(body.errors).toEqual([msg98(20)]);
});
