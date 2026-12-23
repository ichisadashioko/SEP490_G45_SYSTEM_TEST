// Sheet "1. Student & Class Workflow" of the System Test workbook: the cases on school years, classes, homeroom teachers
// and rosters. The class import has its own file.
// The demo data already has the school years 2026-2027 (Active) and 2027-2028 (Bản nháp), so the cases create other
// years (2028 to 2031) and discard them afterwards.
import type { Locator, Page } from '@playwright/test';
import { apiAs } from '../lib/api';
import { expect, test } from '../lib/fixtures';
import { pressButton } from '../lib/input-probe';
import { chooseOption, confirmDialog, fillDate } from '../lib/ui';
import { BEFORE_CUTOFF, SCHOOL_DAY, differsFromWorkbook, message, setSchoolClock, title } from './cases';
import { createClass, createStudent, dataOf, demoStudents, newestAuditLogs } from './people';
import {
  SchoolYear, addClass, chooseYear, classCard, classesOf, createYear, deleteYear, giveTeacher, openClasses, placeStudents,
  schoolYears, yearBox, yearStarting,
} from './school_years';

const ACTIVE_YEAR_ID = 1;
/** The draft year of the class cases. */
const TEST_YEAR = 2028;
let draftYear: SchoolYear;

test.beforeAll(async () => {
  await setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF);
  draftYear = await createYear(TEST_YEAR);
});
test.afterAll(async () => {
  await deleteYear(TEST_YEAR);
});

// ---------------------------------------------------------------------------------------------------------------
// School years
// ---------------------------------------------------------------------------------------------------------------
async function openYearForm(page: Page) {
  await openClasses(page, ACTIVE_YEAR_ID);
  await page.getByRole('button', { name: '+ Năm học mới' }).click();
  await expect(page.locator('#school-year-start')).toBeVisible();
}
async function sendYear(page: Page, startDate: string, endDate: string) {
  await fillDate(page.locator('#school-year-start'), startDate);
  await fillDate(page.locator('#school-year-end'), endDate);
  await pressButton(page.getByRole('button', { name: 'Khởi tạo năm học' }));
}
const yearForm = (page: Page) => page.getByRole('dialog').filter({ has: page.locator('#school-year-start') });
const countYears = async () => (await schoolYears()).length;

const REFUSED_YEARS = [
  { id: 'TC_SPC_03', start: '2029-05-31', end: '2028-09-01', error: 'Ngày bắt đầu phải trước ngày kết thúc năm học.' },
  { id: 'TC_SPC_04', start: '2030-12-03', end: '2031-01-30', error: 'Thời lượng năm học quá ngắn (tối thiểu 60 ngày). Vui lòng kiểm tra lại ngày.' },
  { id: 'TC_SPC_05', start: '2031-09-01', end: '2032-11-26', error: 'Thời lượng năm học không được vượt quá 15 tháng (tối đa 450 ngày). Vui lòng kiểm tra lại năm bắt đầu/kết thúc.' },
  { id: 'TC_SPC_06', start: '2027-06-01', end: '2028-05-31', error: "Khoảng thời gian bị chồng lấn với năm học '" },
  { id: 'TC_SPC_134', start: '2028-09-01', end: '2030-05-31', error: 'Năm của ngày kết thúc (2030) phải bằng năm của ngày bắt đầu (2028) + 1, để tên năm học là 2028-2029.' },
  { id: 'TC_SPC_135', start: '2032-09-01', end: '2033-05-31', error: 'Năm bắt đầu năm học phải nằm trong khoảng từ 2021 đến 2031.' },
];
for (const refused of REFUSED_YEARS) {
  test(title(refused.id), async ({ page }) => {
    const before = await countYears();
    await openYearForm(page);
    await sendYear(page, refused.start, refused.end);
    if (refused.id === 'TC_SPC_06') differsFromWorkbook("The dates also overlap the draft year 2027-2028 of the demo data, and the error names that one.");
    await expect(yearForm(page)).toContainText(refused.error);
    expect(await countYears(), 'no school year is created').toBe(before);
  });
}

test(title('TC_SPC_01'), async ({ page }) => {
  const START_YEAR = 2029;
  await deleteYear(START_YEAR);
  await openYearForm(page);
  await fillDate(page.locator('#school-year-start'), '2029-09-01');
  await fillDate(page.locator('#school-year-end'), '2030-05-31');
  await expect(page.locator('#school-year-name')).toHaveValue('2029-2030');
  await pressButton(page.getByRole('button', { name: 'Khởi tạo năm học' }));
  await expect(message(page, "Đã khởi tạo năm học '2029-2030' thành công!")).toBeVisible();
  await chooseYear(page, '2029-2030');
  await expect(yearBox(page)).toContainText('Năm học 2029-2030 (Bản nháp)');
  await expect(page.locator('.class-card')).toHaveCount(0);
  expect(await newestAuditLogs()).toContain('SCHOOL_YEAR_CREATE');
  await deleteYear(START_YEAR);
});

const LONGEST_AND_SHORTEST_YEARS = [
  { id: 'TC_SPC_37', startYear: 2029, start: '2029-11-02', end: '2030-01-01', name: '2029-2030' },
  { id: 'TC_SPC_38', startYear: 2030, start: '2030-09-01', end: '2031-11-25', name: '2030-2031' },
];
for (const limit of LONGEST_AND_SHORTEST_YEARS) {
  test(title(limit.id), async ({ page }) => {
    await deleteYear(limit.startYear);
    await openYearForm(page);
    await sendYear(page, limit.start, limit.end);
    await expect(message(page, `Đã khởi tạo năm học '${limit.name}' thành công!`)).toBeVisible();
    expect((await yearStarting(limit.startYear))?.status).toBe('Draft');
    await deleteYear(limit.startYear);
  });
}

const YEARS_WITHOUT_A_DATE = [
  { id: 'TC_SPC_131', box: '#school-year-start', text: '', error: 'Vui lòng chọn ngày bắt đầu năm học.' },
  { id: 'TC_SPC_132', box: '#school-year-end', text: '', error: 'Vui lòng chọn ngày kết thúc năm học.' },
  { id: 'TC_SPC_133', box: '#school-year-start', text: '2028-09-01', error: 'Ngày không hợp lệ: hãy nhập theo dạng DD/MM/YYYY' },
];
for (const wrong of YEARS_WITHOUT_A_DATE) {
  test(title(wrong.id), async ({ page }) => {
    const before = await countYears();
    await openYearForm(page);
    await page.locator(wrong.box).fill(wrong.text);
    await page.locator(wrong.box).blur();
    await pressButton(page.getByRole('button', { name: 'Khởi tạo năm học' }));
    await expect(yearForm(page)).toContainText(wrong.error);
    expect(await countYears(), 'no school year is created').toBe(before);
  });
}

test(title('TC_SPC_136'), async ({ page }) => {
  await openYearForm(page);
  const name = page.locator('#school-year-name');
  await expect(name).not.toBeEditable();
  await fillDate(page.locator('#school-year-start'), '2028-09-01');
  await fillDate(page.locator('#school-year-end'), '2029-05-31');
  await expect(name).toHaveValue('2028-2029');
});

const deleteYearWindow = (page: Page, yearName: string) => page.getByRole('dialog').filter({ hasText: `Xác nhận xóa năm học "${yearName}"` });

test(title('TC_SPC_48'), async ({ page }) => {
  const START_YEAR = 2029;
  const year = await createYear(START_YEAR);
  await openClasses(page, year.id);
  await page.getByRole('button', { name: 'Xóa năm học' }).click();
  await deleteYearWindow(page, year.yearName).getByRole('button', { name: 'Xác nhận xóa' }).click();
  await expect(message(page, `Đã xóa năm học "${year.yearName}" thành công!`)).toBeVisible();
  await expect(yearBox(page)).not.toContainText(year.yearName);
  expect(await yearStarting(START_YEAR)).toBeUndefined();
  expect(await newestAuditLogs()).toContain('SCHOOL_YEAR_DELETE');
});

test(title('TC_SPC_137'), async ({ page }) => {
  await openClasses(page, ACTIVE_YEAR_ID);
  await expect(page.getByRole('button', { name: '+ Năm học mới' })).toBeVisible();
  await expect(page.getByRole('button', { name: '+ Thêm lớp học' })).toBeVisible();
  differsFromWorkbook("The button 'Xóa năm học' is shown for the Active year but disabled; the workbook says that it is not there.");
  await expect(page.getByRole('button', { name: 'Xóa năm học' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Kích hoạt năm học' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nhập xếp lớp từ Excel file' })).toHaveCount(0);
});

test(title('TC_SPC_138'), async ({ page }) => {
  const START_YEAR = 2029;
  const year = await createYear(START_YEAR);
  const group = await addClass(year.id, '1A');
  await addClass(year.id, '2A');
  const student = await createStudent();
  await placeStudents(group.id, [student.id]);
  await openClasses(page, year.id);

  await page.getByRole('button', { name: 'Xóa năm học' }).click();
  const window = deleteYearWindow(page, year.yearName);
  await expect(window).toContainText(`Cảnh báo: Năm học ${year.yearName} hiện đang có 2 lớp học!`);
  await expect(window).toContainText('Xóa năm học sẽ xóa toàn bộ 2 lớp học nháp và dữ liệu xếp lớp nháp bên trong. Thao tác này không thể hoàn tác.');
  await window.getByRole('button', { name: 'Hủy' }).click();
  await expect(window).toBeHidden();
  expect(await yearStarting(START_YEAR)).toBeDefined();

  // A placed student stops the delete
  await page.getByRole('button', { name: 'Xóa năm học' }).click();
  await window.getByRole('button', { name: 'Xác nhận xóa' }).click();
  await expect(message(page, 'Không thể xóa năm học vì đang có học sinh phân công vào các lớp trong năm học này.')).toBeVisible();

  const office = await apiAs('office1');
  await dataOf(await office.post(`/api/classes/${group.id}/remove-students-batch`, { data: { studentIds: [student.id] } }));
  await openClasses(page, year.id);
  await page.getByRole('button', { name: 'Xóa năm học' }).click();
  await window.getByRole('button', { name: 'Xác nhận xóa' }).click();
  await expect(message(page, `Đã xóa năm học "${year.yearName}" thành công!`)).toBeVisible();
  expect(await yearStarting(START_YEAR)).toBeUndefined();
});

// ---------------------------------------------------------------------------------------------------------------
// Classes
// ---------------------------------------------------------------------------------------------------------------
const newClassWindow = (page: Page) => page.getByRole('dialog').filter({ hasText: 'Thêm lớp học đơn lẻ' });
async function sendClass(page: Page, className: string, capacity: number | null, grade = '1') {
  await page.getByRole('button', { name: '+ Thêm lớp học' }).first().click();
  const window = newClassWindow(page);
  await chooseOption(page, window.getByRole('combobox'), new RegExp(`Khối ${grade}`));
  await window.locator('input[type="text"]').fill(className);
  if (capacity !== null) await window.locator('input[type="number"]').fill(String(capacity));
  await pressButton(window.getByRole('button', { name: 'Tạo lớp học' }));
}
async function classNamed(schoolYearId: number, className: string) {
  return (await classesOf(schoolYearId)).find((group) => group.className === className);
}
/** Free names of the draft year, so that every case has its own class. */
const takenNames = new Set<string>();
async function newDraftClass(grade: number, capacity = 35) {
  const LETTERS = 'ABCDEGHIKLMNOPQRSTUVX';
  const existing = await classesOf(draftYear.id);
  for (const letter of LETTERS) {
    const name = `${grade}${letter}`;
    if (takenNames.has(name) || existing.some((group) => group.className === name)) continue;
    takenNames.add(name);
    return addClass(draftYear.id, name, capacity);
  }
  throw new Error(`No free class name of grade ${grade} is left in ${draftYear.yearName}.`);
}
async function removeClass(schoolYearId: number, className: string) {
  const group = await classNamed(schoolYearId, className);
  if (group === undefined) return;
  const office = await apiAs('office1');
  await dataOf(await office.delete(`/api/classes/${group.id}`));
}

test(title('TC_SPC_47'), async ({ page }) => {
  await removeClass(draftYear.id, '3Y');
  await openClasses(page, draftYear.id);
  await sendClass(page, '3Y', 35, '3');
  await expect(message(page, "Đã tạo lớp '3Y' thành công!")).toBeVisible();
  const remove = classCard(page, '3Y').getByRole('button', { name: 'Xóa' });
  await expect(remove).toHaveAttribute('title', 'Xóa lớp học (chỉ khi sĩ số = 0)');
  await remove.click();
  const window = page.getByRole('dialog').filter({ hasText: 'Xác nhận xóa Lớp 3Y' });
  await window.getByRole('button', { name: 'Xác nhận xóa' }).click();
  await expect(message(page, 'Đã xóa lớp 3Y thành công!')).toBeVisible();
  await expect(classCard(page, '3Y')).toHaveCount(0);
  expect(await newestAuditLogs()).toContain('CLASS_DELETE');
});

for (const wrong of [{ id: 'TC_SPC_119', name: '1Z', capacity: 25 }, { id: 'TC_SPC_121', name: '1Y', capacity: 40 }]) {
  test(title(wrong.id), async ({ page }) => {
    await removeClass(draftYear.id, wrong.name);
    await openClasses(page, draftYear.id);
    await sendClass(page, wrong.name, wrong.capacity);
    await expect(message(page, 'Sĩ số mỗi lớp phải từ 26 đến 39 học sinh.')).toBeVisible();
    expect(await classNamed(draftYear.id, wrong.name)).toBeUndefined();
  });
}

test(title('TC_SPC_120'), async ({ page }) => {
  await removeClass(draftYear.id, '1Z');
  await openClasses(page, draftYear.id);
  await sendClass(page, '1Z', 26);
  await expect(message(page, "Đã tạo lớp '1Z' thành công!")).toBeVisible();
  await expect(classCard(page, '1Z')).toContainText('0 / 26 em');
  expect(await newestAuditLogs()).toContain('CLASS_CREATE');
});

const editWindow = (page: Page) => page.getByRole('dialog').filter({ hasText: 'Sĩ số tối đa (25–40)' });
async function sendCapacity(page: Page, className: string, capacity: number): Promise<Locator> {
  await classCard(page, className).getByRole('button', { name: 'Sửa' }).click();
  const box = editWindow(page).locator('input[type="number"]');
  await box.fill(String(capacity));
  await pressButton(editWindow(page).getByRole('button', { name: 'Lưu thay đổi' }));
  return box;
}

for (const wrong of [{ id: 'TC_SPC_122', capacity: 24 }, { id: 'TC_SPC_123', capacity: 41 }]) {
  test(title(wrong.id), async ({ page }) => {
    const group = await newDraftClass(1);
    await openClasses(page, draftYear.id);
    const box = await sendCapacity(page, group.className, wrong.capacity);
    expect(await box.evaluate((input: HTMLInputElement) => input.checkValidity()), 'the browser refuses the number').toBe(false);
    expect((await classNamed(draftYear.id, group.className))?.capacity).toBe(35);
  });
}

test(title('TC_SPC_124'), async ({ page }) => {
  const group = await newDraftClass(1);
  await openClasses(page, draftYear.id);
  await sendCapacity(page, group.className, 39);
  await expect(message(page, `Đã cập nhật Lớp ${group.className} thành công!`)).toBeVisible();
  await expect(classCard(page, group.className)).toContainText('0 / 39 em');
  expect(await newestAuditLogs()).toContain('CLASS_UPDATE');
});

const REFUSED_NAMES = [
  { id: 'TC_SPC_125', name: '<b>1Z</b>', error: 'Tên lớp học không được chứa thẻ HTML hoặc ký tự đặc biệt!' },
  { id: 'TC_SPC_161', name: '2B', error: "Tên lớp '2B' không khớp với Khối 1. Quy tắc đặt tên: Khối (1) + 1 chữ cái phân lớp" },
];
for (const wrong of REFUSED_NAMES) {
  test(title(wrong.id), async ({ page }) => {
    const before = (await classesOf(draftYear.id)).length;
    await openClasses(page, draftYear.id);
    await sendClass(page, wrong.name, 35);
    await expect(message(page, wrong.error)).toBeVisible();
    expect((await classesOf(draftYear.id)).length).toBe(before);
  });
}

test(title('TC_SPC_160'), async ({ page }) => {
  const before = (await classesOf(draftYear.id)).length;
  await openClasses(page, draftYear.id);
  await sendClass(page, '', 35);
  const box = newClassWindow(page).locator('input[type="text"]');
  if (await box.evaluate((input: HTMLInputElement) => input.required)) {
    differsFromWorkbook('The browser asks for the name of an empty box; the message of the app comes for a name of spaces.');
    expect(await box.evaluate((input: HTMLInputElement) => input.validity.valueMissing)).toBe(true);
    await box.fill('   ');
    await pressButton(newClassWindow(page).getByRole('button', { name: 'Tạo lớp học' }));
  }
  await expect(message(page, 'Vui lòng nhập tên lớp học (Ví dụ: 4D)!')).toBeVisible();
  expect((await classesOf(draftYear.id)).length).toBe(before);
});

test(title('TC_SPC_162'), async ({ page }) => {
  const group = await newDraftClass(1);
  await openClasses(page, draftYear.id);
  await sendClass(page, group.className, 35);
  await expect(message(page, `Lớp ${group.className} đã tồn tại trong năm học ${draftYear.yearName}.`)).toBeVisible();
  const sameName = (await classesOf(draftYear.id)).filter((other) => other.className === group.className);
  expect(sameName).toHaveLength(1);
});

/** Codes of active students of the demo data, for classes with many students. */
async function activeStudentIds(count: number): Promise<number[]> {
  const placed = new Set<number>();
  const office = await apiAs('office1');
  for (const group of await classesOf(draftYear.id)) {
    const roster = await dataOf(await office.get(`/api/classes/${group.id}/roster`));
    for (const student of roster.students) placed.add(student.studentId);
  }
  const ids: number[] = [];
  for (const student of await demoStudents()) if (!placed.has(student.id) && ids.length < count) ids.push(student.id);
  expect(ids).toHaveLength(count);
  return ids;
}
test(title('TC_SPC_163'), async ({ page }) => {
  const STUDENTS = 27;
  const group = await newDraftClass(4);
  await placeStudents(group.id, await activeStudentIds(STUDENTS));
  await openClasses(page, draftYear.id);
  await sendCapacity(page, group.className, STUDENTS);
  await expect(message(page, `Đã cập nhật Lớp ${group.className} thành công!`)).toBeVisible();
  await expect(editWindow(page)).toHaveCount(0);
  await sendCapacity(page, group.className, STUDENTS - 1);
  await expect(message(page, `Không thể giảm sĩ số tối đa (${STUDENTS - 1}) nhỏ hơn số học sinh hiện tại (${STUDENTS}).`)).toBeVisible();
  expect((await classNamed(draftYear.id, group.className))?.capacity).toBe(STUDENTS);
});

test(title('TC_SPC_164'), async ({ page }) => {
  const withStudent = await newDraftClass(2);
  await placeStudents(withStudent.id, [(await createStudent()).id]);
  const withTeacher = await newDraftClass(2);
  await giveTeacher(draftYear.id, withTeacher.id);
  await openClasses(page, draftYear.id);
  differsFromWorkbook("The button 'Xóa' of a class with students is disabled, so the refusal of the server is checked by a direct request.");
  const deleteWithStudent = classCard(page, withStudent.className).getByRole('button', { name: 'Xóa' });
  await expect(deleteWithStudent).toHaveAttribute('title', 'Không thể xóa vì lớp đang có 1 học sinh');
  await expect(deleteWithStudent).toBeDisabled();
  const deleteWithTeacher = classCard(page, withTeacher.className).getByRole('button', { name: 'Xóa' });
  await expect(deleteWithTeacher).toHaveAttribute('title', 'Vui lòng gỡ GVCN trước khi xóa lớp');
  await deleteWithTeacher.click();
  await expect(message(page, `Lớp ${withTeacher.className} đang có Giáo viên chủ nhiệm phân công. Vui lòng gỡ GVCN trước khi xóa lớp.`)).toBeVisible();

  const office = await apiAs('office1');
  const firstAnswer = await office.delete(`/api/classes/${withStudent.id}`);
  expect(firstAnswer.ok()).toBe(false);
  expect(await firstAnswer.text()).toContain('Không thể xóa lớp học vì lớp đang có 1 học sinh. Chỉ có thể xóa lớp học khi sĩ số bằng 0.');
  const secondAnswer = await office.delete(`/api/classes/${withTeacher.id}`);
  expect(secondAnswer.ok()).toBe(false);
  expect(await secondAnswer.text()).toContain('Không thể xóa lớp học vì lớp đang có Giáo viên chủ nhiệm phân công. Vui lòng gỡ GVCN trước khi xóa lớp.');
});

// ---------------------------------------------------------------------------------------------------------------
// Homeroom teachers and students of a class
// ---------------------------------------------------------------------------------------------------------------
const teacherWindow = (page: Page, className: string) => page.getByRole('dialog').filter({ hasText: `Phân công GVCN: Lớp ${className}` });
async function chooseTeacher(page: Page, window: Locator, staffCode: string) {
  await window.getByRole('combobox').first().click();
  await page.getByPlaceholder('Tìm theo tên hoặc mã GV...').fill(staffCode);
  await page.getByRole('option', { name: new RegExp(`\\(${staffCode}\\)`) }).click();
}
async function freeTeacher(): Promise<{ fullName: string; staffCode: string }> {
  const office = await apiAs('office1');
  const teachers = await dataOf(await office.get(`/api/classes/eligible-teachers?schoolYearId=${draftYear.id}`));
  return teachers.find((teacher: { hasActiveHomeroom: boolean }) => !teacher.hasActiveHomeroom);
}

test(title('TC_SPC_25'), async ({ page }) => {
  const group = await newDraftClass(3);
  const teacher = await freeTeacher();
  await openClasses(page, draftYear.id);
  await classCard(page, group.className).getByRole('button', { name: '+ Gán' }).click();
  const window = teacherWindow(page, group.className);
  await chooseTeacher(page, window, teacher.staffCode);
  await window.getByRole('button', { name: 'Lưu phân công' }).click();
  await expect(message(page, `Phân công GVCN cho lớp ${group.className} thành công!`)).toBeVisible();
  await expect(classCard(page, group.className)).toContainText(teacher.fullName);
  await expect(classCard(page, group.className).getByRole('button', { name: 'Đổi' })).toBeVisible();
  expect(await newestAuditLogs()).toContain('CLASS_ASSIGN_HOMEROOM_TEACHER');
});

test(title('TC_SPC_26'), async ({ page }) => {
  const first = await newDraftClass(3);
  const teacher = await giveTeacher(draftYear.id, first.id);
  const second = await newDraftClass(3);
  await openClasses(page, draftYear.id);
  await classCard(page, second.className).getByRole('button', { name: '+ Gán' }).click();
  const window = teacherWindow(page, second.className);
  await chooseTeacher(page, window, teacher.staffCode);
  await window.getByRole('button', { name: 'Lưu phân công' }).click();
  await expect(message(page, 'Giáo viên này đã được phân công chủ nhiệm cho một lớp khác trong cùng năm học.')).toBeVisible();
  expect((await classNamed(draftYear.id, second.className))?.homeroomTeacherName).toBeNull();
});

test(title('TC_SPC_151'), async ({ page }) => {
  const group = await newDraftClass(3);
  await giveTeacher(draftYear.id, group.id);
  await openClasses(page, draftYear.id);
  await classCard(page, group.className).getByRole('button', { name: 'Đổi' }).click();
  await teacherWindow(page, group.className).getByRole('button', { name: 'Gỡ GVCN' }).click();
  await confirmDialog(page).getByRole('button', { name: 'Gỡ', exact: true }).click();
  await expect(message(page, `Đã gỡ GVCN của lớp ${group.className} thành công!`)).toBeVisible();
  await expect(classCard(page, group.className).getByRole('button', { name: '+ Gán' })).toBeVisible();
  expect(await newestAuditLogs()).toContain('CLASS_UNASSIGN_HOMEROOM_TEACHER');
});

test(title('TC_SPC_152'), async ({ page }) => {
  const group = await newDraftClass(3);
  await openClasses(page, draftYear.id);
  await classCard(page, group.className).getByRole('button', { name: '+ Gán' }).click();
  differsFromWorkbook("The button 'Lưu phân công' is disabled until a teacher is chosen, so the message 'Vui lòng chọn một giáo viên!' cannot appear.");
  await expect(teacherWindow(page, group.className).getByRole('button', { name: 'Lưu phân công' })).toBeDisabled();
  expect((await classNamed(draftYear.id, group.className))?.homeroomTeacherName).toBeNull();
});

const placeWindow = (page: Page, className: string) => page.getByRole('dialog').filter({ hasText: `Xếp học sinh vào Lớp ${className}` });
async function tickStudent(page: Page, className: string, code: string): Promise<Locator> {
  await classCard(page, className).getByRole('button', { name: 'Bổ sung HS' }).click();
  const window = placeWindow(page, className);
  await window.getByPlaceholder('Tìm theo mã học sinh hoặc họ tên...').fill(code);
  await window.locator('tbody tr').filter({ hasText: code }).getByRole('checkbox').check();
  return window;
}

test(title('TC_SPC_27'), async ({ page }) => {
  const student = await createStudent();
  const group = await createClass();
  await openClasses(page, ACTIVE_YEAR_ID);
  const window = await tickStudent(page, group.name, student.code);
  await window.getByRole('button', { name: 'Xác nhận xếp 1 học sinh' }).click();
  await expect(message(page, `Đã xếp 1 học sinh vào lớp ${group.name}!`)).toBeVisible();
  await expect(classCard(page, group.name)).toContainText('1 / 35 em');
  await classCard(page, group.name).getByRole('button', { name: 'Chi tiết lớp' }).click();
  await expect(page.getByRole('dialog').filter({ hasText: `Chi tiết Lớp ${group.name}` })).toContainText(student.code);
  expect(await newestAuditLogs()).toContain('CLASS_ASSIGN_STUDENTS');
  await page.keyboard.press('Escape');
  await classCard(page, group.name).getByRole('button', { name: 'Bổ sung HS' }).click();
  await placeWindow(page, group.name).getByPlaceholder('Tìm theo mã học sinh hoặc họ tên...').fill(student.code);
  await expect(placeWindow(page, group.name).locator('tbody tr').filter({ hasText: student.code }), 'no longer without a class').toHaveCount(0);
});

test(title('TC_SPC_57'), async ({ page }) => {
  // Born in 2020: 8 years old in 2028, the usual age of grade 3 and not of grade 5
  const student = await createStudent();
  const group = await newDraftClass(5);
  await openClasses(page, draftYear.id);
  const window = await tickStudent(page, group.className, student.code);
  const confirm = window.getByRole('button', { name: 'Xác nhận xếp 1 học sinh' });
  await confirm.click();
  await expect(window).toContainText('Tôi đã kiểm tra 1 cảnh báo về độ tuổi với hồ sơ của trường.');
  await confirm.click();
  await expect(message(page, 'Vui lòng đánh dấu đã kiểm tra cảnh báo độ tuổi trước khi xếp lớp.')).toBeVisible();
  expect((await classNamed(draftYear.id, group.className))?.enrolledCount).toBe(0);
  await window.getByRole('checkbox', { name: /Tôi đã kiểm tra 1 cảnh báo/ }).check();
  await confirm.click();
  await expect(message(page, `Đã xếp 1 học sinh vào lớp ${group.className}!`)).toBeVisible();
});

test(title('TC_SPC_28'), async ({ page }) => {
  const CAPACITY = 26;
  const group = await newDraftClass(4, CAPACITY);
  const oneMore = await createStudent();
  await placeStudents(group.id, await activeStudentIds(CAPACITY));
  await openClasses(page, draftYear.id);
  await expect(classCard(page, group.className)).toContainText(`${CAPACITY} / ${CAPACITY} em`);
  differsFromWorkbook("The button 'Bổ sung HS' of a full class is disabled, so the window of the workbook cannot be opened; the refusal of the server is checked by a direct request.");
  await expect(classCard(page, group.className).getByRole('button', { name: 'Bổ sung HS' })).toBeDisabled();
  const office = await apiAs('office1');
  const answer = await office.post(`/api/classes/${group.id}/assign-students`, { data: { studentIds: [oneMore.id], ageWarningsAcknowledged: true } });
  expect(answer.ok()).toBe(false);
  expect(await answer.text()).toContain(`Lớp ${group.className} đã đạt hoặc vượt quá sĩ số tối đa (${CAPACITY}). Hiện có ${CAPACITY} học sinh.`);
  expect((await classNamed(draftYear.id, group.className))?.enrolledCount).toBe(CAPACITY);
});

test(title('TC_SPC_165'), async ({ page }) => {
  const group = await newDraftClass(3);
  const students = [await createStudent(), await createStudent(), await createStudent()];
  await placeStudents(group.id, students.map((student) => student.id));
  await openClasses(page, draftYear.id);
  await classCard(page, group.className).getByRole('button', { name: 'Chi tiết lớp' }).click();
  const window = page.getByRole('dialog').filter({ hasText: `Chi tiết Lớp ${group.className}` });
  for (const student of students.slice(0, 2)) {
    await window.locator('tbody tr').filter({ hasText: student.code }).getByRole('checkbox').check();
  }
  await window.getByRole('button', { name: 'Gỡ 2 học sinh đã chọn' }).click();
  await confirmDialog(page).getByRole('button', { name: 'Gỡ khỏi lớp' }).last().click();
  await expect(message(page, /Đã gỡ.*2 học sinh khỏi lớp/)).toBeVisible();
  await window.locator('tbody tr').filter({ hasText: students[2].code }).getByTitle('Gỡ học sinh này khỏi lớp').click();
  await confirmDialog(page).getByRole('button', { name: 'Gỡ khỏi lớp' }).last().click();
  await expect(message(page, 'Đã gỡ học sinh khỏi lớp!')).toBeVisible();
  expect((await classNamed(draftYear.id, group.className))?.enrolledCount).toBe(0);
  expect(await newestAuditLogs()).toContain('CLASS_REMOVE_STUDENT');
});

// ---------------------------------------------------------------------------------------------------------------
// Activation (the successful one is in 99_activate_school_year.spec.ts: it ends the demo school year)
// ---------------------------------------------------------------------------------------------------------------
async function pressActivate(page: Page) {
  await page.getByRole('button', { name: 'Kích hoạt năm học' }).click();
  await confirmDialog(page).getByRole('button', { name: 'Kích hoạt', exact: true }).click();
}

test(title('TC_SPC_102'), async ({ page }) => {
  const group = await newDraftClass(1);
  await openClasses(page, draftYear.id);
  await expect(page.getByTestId('draft-year-banner')).toContainText(/Đã rà soát 0 \/ \d+ lớp/);
  await pressActivate(page);
  await expect(message(page, 'Không thể kích hoạt năm học: năm học phải ở trạng thái Bản nháp và tất cả các lớp phải được đánh dấu Đã rà soát.')).toBeVisible();
  await expect(message(page, 'Các lớp chưa được rà soát:')).toContainText(group.className);
  expect((await yearStarting(TEST_YEAR))?.status).toBe('Draft');
});

test(title('TC_SPC_158'), async ({ page }) => {
  const year = await createYear(2030);
  await openClasses(page, year.id);
  await pressActivate(page);
  await expect(message(page, `Năm học ${year.yearName} chưa có lớp học nào. Vui lòng tạo ít nhất 1 lớp trước khi kích hoạt.`)).toBeVisible();
  expect((await yearStarting(2030))?.status).toBe('Draft');
  await deleteYear(2030);
});
