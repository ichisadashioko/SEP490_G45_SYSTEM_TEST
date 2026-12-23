// Workbook sheet "Attendance Workflow" (02_attendance_workflow.md): the attendance sheet, its effect on lunches, corrections,
// contact notes and requests to unlock a sheet. Every case that saves attendance takes a school day of January 2027 or later
// on which its class has no attendance yet and moves the school clock there.
import type { Locator, Page } from '@playwright/test';
import { apiAs } from '../lib/api';
import { addDays, addWeekdays, apiNow, createLeave, notificationsOf } from '../lib/data';
import { expect, test } from '../lib/fixtures';
import { SCRIPT_TEXT, pressButton } from '../lib/input-probe';
import { chooseOption, confirmDialog, fillDate, login, note, showStudentOnSheet } from '../lib/ui';
import { CLASS_1A, CLASS_2A, CLASS_3A, ClassOfTeacher, SheetEntry, Status, lunchOf, registerLunch, sheetEntries, startFreeDay, takeAttendance } from './attendance';
import { bodyRows, differsFromWorkbook, message, setSchoolClock, title } from './cases';
import { createParent, createStaff, dataOf, newestAuditLogs } from './people';

test.describe.configure({ timeout: 90_000 });

const MSG01 = 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.';
const SAVED = 'Đã lưu điểm danh.';
const CORRECTED = 'Đã điều chỉnh bản ghi điểm danh thành công.';
const BAD_REASON = 'Vui lòng nhập lý do điều chỉnh từ 5 đến 500 ký tự.';
const shown = (isoDate: string) => isoDate.split('-').reverse().join('/');

// ---- The attendance sheet ----

async function openSheet(page: Page, account: string, group: ClassOfTeacher, date: string, session = 'Morning') {
  await login(page, account);
  await page.goto(`/teacher/attendance?date=${date}&session=${session}&classId=${group.id}`);
  await expect(page.locator('#attendance-date')).toHaveValue(shown(date));
  await expect(page.locator('.roster-table')).toBeVisible();
}
const rowOf = (page: Page, student: SheetEntry) => page.locator('.roster-table tbody tr', { hasText: student.studentCode });
/** Turns the pages of the sheet until the student's row shows. */
async function showRow(page: Page, student: SheetEntry): Promise<Locator> {
  const next = page.getByRole('button', { name: 'Sau', exact: true });
  await expect(page.locator('.roster-table tbody tr').first()).toBeVisible();
  while ((await rowOf(page, student).count()) === 0 && (await next.isEnabled())) await next.click();
  await expect(rowOf(page, student)).toBeVisible();
  return rowOf(page, student);
}
/** Marks one student; the label is the one of the button. */
async function mark(page: Page, student: SheetEntry, label: string) {
  await showStudentOnSheet(page, student.fullName);
  const row = await showRow(page, student);
  await row.getByRole('radio', { name: label }).click();
  await expect(row.getByRole('radio', { name: label })).toHaveAttribute('aria-checked', 'true');
}
const remarkOf = (page: Page, student: SheetEntry) => page.locator(`#remarks-${student.studentId}`);
const markOthersPresent = (page: Page) => page.getByTitle("Đánh dấu 'Có mặt' cho tất cả học sinh chưa điểm danh").click();
const pressSave = (page: Page) => pressButton(page.locator('#btn-save-attendance'));
/** Saves the sheet and confirms the window; returns the text of the window. */
async function save(page: Page): Promise<string> {
  await pressSave(page);
  await expect(confirmDialog(page)).toContainText('Xác nhận lưu điểm danh');
  const text = await confirmDialog(page).innerText();
  await confirmDialog(page).getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(message(page, SAVED)).toBeVisible();
  return text;
}
const lastResult = (page: Page) => page.getByRole('region', { name: 'Kết quả lưu' }).or(page.getByLabel('Kết quả lưu')).first();

type StatusCount = { present: number; late: number; excused: number; unexcused: number; missing: number };
async function savedCount(group: ClassOfTeacher, date: string, session = 'Morning'): Promise<StatusCount> {
  const count: StatusCount = { present: 0, late: 0, excused: 0, unexcused: 0, missing: 0 };
  for (const entry of await sheetEntries('office1', group.id, date, session)) {
    if (entry.status === 'Present') count.present += 1;
    else if (entry.status === 'Late') count.late += 1;
    else if (entry.status === 'ExcusedAbsence') count.excused += 1;
    else if (entry.status === 'UnexcusedAbsence') count.unexcused += 1;
    else count.missing += 1;
  }
  return count;
}

test(title('TC_ATT_01'), async ({ page }) => {
  const day = await startFreeDay(CLASS_1A.id);
  await openSheet(page, CLASS_1A.teacher, CLASS_1A, day);
  await page.locator('#attendance-class').click();
  await expect(page.getByRole('option')).toHaveCount(1);
  await expect(page.getByRole('option')).toContainText('Lớp 1A');
  await expect(page.getByRole('option')).toContainText('· Chủ nhiệm');
  await page.keyboard.press('Escape');
  const students = await sheetEntries('office1', CLASS_1A.id, day);
  expect(students.every((student) => student.status === null)).toBeTruthy();
  await expect(page.locator('main')).toContainText(new RegExp(`Chưa điểm danh\\s*:?\\s*${students.length}|${students.length}\\s*Chưa điểm danh`));
});

test(title('TC_ATT_02'), async ({ page }) => {
  const teacher = await createStaff('active');
  await login(page, teacher.email);
  await page.goto('/teacher/attendance');
  await expect(page.locator('#attendance-class')).toContainText('Không có lớp được phân công');
  await expect(page.locator('.roster-table')).toHaveCount(0);
});

test(title('TC_ATT_03'), async ({ page }) => {
  const day = await startFreeDay(CLASS_1A.id);
  await openSheet(page, CLASS_1A.teacher, CLASS_1A, day);
  await markOthersPresent(page);
  const question = await save(page);
  expect(question).toContain('Lần lưu này không thay đổi suất ăn nào.');
  await expect(lastResult(page)).toContainText('Đã trừ 0 suất ăn do vắng có phép');
  await expect(lastResult(page)).toContainText('Khôi phục 0 suất ăn');
  const count = await savedCount(CLASS_1A, day);
  expect(count.missing).toBe(0);
  expect(count.present).toBe((await sheetEntries('office1', CLASS_1A.id, day)).length);
  await expect(page.locator('main')).toContainText('bởi Nguyễn Mai Hương');
});

test(title('TC_ATT_04'), async ({ page }) => {
  const day = await startFreeDay(CLASS_1A.id);
  const [late, absent] = await sheetEntries('office1', CLASS_1A.id, day);
  await openSheet(page, CLASS_1A.teacher, CLASS_1A, day);
  await mark(page, late, 'Đi muộn');
  await remarkOf(page, late).fill('Đến muộn 10 phút do trời mưa');
  await mark(page, absent, 'Vắng K.phép');
  await remarkOf(page, absent).fill('Không liên lạc được phụ huynh');
  await markOthersPresent(page);
  const before = await notificationsOf('parent1');
  await save(page);
  await expect(lastResult(page)).toContainText('Đã trừ 0 suất ăn do vắng có phép');
  const count = await savedCount(CLASS_1A, day);
  expect({ late: count.late, unexcused: count.unexcused, missing: count.missing }).toEqual({ late: 1, unexcused: 1, missing: 0 });
  expect(await notificationsOf('parent1'), 'the parent gets no notification').toBe(before);
});

test(title('TC_ATT_05'), async ({ page }) => {
  const day = await startFreeDay(CLASS_3A.id);
  const students = await sheetEntries('office1', CLASS_3A.id, day);
  await openSheet(page, CLASS_3A.teacher, CLASS_3A, day);
  const leftOut = 2;
  for (const student of students.slice(leftOut)) await mark(page, student, 'Có mặt');
  await pressSave(page);
  await expect(message(page, 'Còn 2 học sinh chưa điểm danh.')).toBeVisible();
  await expect(confirmDialog(page)).toHaveCount(0);
  expect((await savedCount(CLASS_3A, day)).missing).toBe(students.length);
});

test(title('TC_ATT_06'), async ({ page }) => {
  const day = await startFreeDay(CLASS_3A.id);
  const student = (await sheetEntries('office1', CLASS_3A.id, day))[0];
  await openSheet(page, CLASS_3A.teacher, CLASS_3A, day);
  await markOthersPresent(page);
  await showRow(page, student);
  await remarkOf(page, student).fill('a'.repeat(500));
  await save(page);
  const saved = (await sheetEntries('office1', CLASS_3A.id, day)).find((entry) => entry.studentId === student.studentId) as SheetEntry & { remarks: string };
  expect(saved.remarks).toBe('a'.repeat(500));
});

test(title('TC_ATT_07'), async ({ page }) => {
  const day = await startFreeDay(CLASS_3A.id);
  const students = await sheetEntries('office1', CLASS_3A.id, day);
  await openSheet(page, CLASS_3A.teacher, CLASS_3A, day);
  await showRow(page, students[0]);
  await remarkOf(page, students[0]).pressSequentially('ab');
  await remarkOf(page, students[0]).fill('a'.repeat(500));
  await remarkOf(page, students[0]).press('End');
  await remarkOf(page, students[0]).pressSequentially('a');
  expect((await remarkOf(page, students[0]).inputValue()).length, 'the box stops at 500').toBe(500);
  const teacher = await apiAs(CLASS_3A.teacher);
  const entries = students.map((student) => ({ studentId: student.studentId, status: 'Present', remarks: student === students[0] ? 'a'.repeat(501) : null }));
  const answer = await teacher.put(`/api/attendance/classes/${CLASS_3A.id}/sheet`, { data: { date: day, session: 'Morning', entries } });
  expect(answer.status()).toBe(400);
  expect(await answer.text()).toContain('500 ký tự');
  expect((await savedCount(CLASS_3A, day)).missing).toBe(students.length);
});

test(title('TC_ATT_08'), async ({ page }) => {
  const day = await startFreeDay(CLASS_3A.id);
  const student = (await takeAttendance(CLASS_3A.teacher, CLASS_3A.id, day))[0];
  await registerLunch(student.studentId, [day]);
  await openSheet(page, CLASS_3A.teacher, CLASS_3A, day, 'Afternoon');
  await mark(page, student, 'Vắng K.phép');
  await markOthersPresent(page);
  await save(page);
  await expect(lastResult(page)).toContainText('Đã trừ 0 suất ăn do vắng có phép');
  expect((await savedCount(CLASS_3A, day, 'Afternoon')).unexcused).toBe(1);
  expect((await savedCount(CLASS_3A, day)).unexcused, 'the morning stays').toBe(0);
  expect((await lunchOf(student.studentCode, day))?.isActive).toBe(true);
});

/** The sheet shows the notice, has no save button that works, and the server refuses the day. */
async function expectDayRefused(page: Page, date: string, notice: string, serverText: RegExp) {
  await login(page, CLASS_1A.teacher);
  await page.goto(`/teacher/attendance?date=${date}&session=Morning&classId=${CLASS_1A.id}`);
  await expect(page.locator('main')).toContainText(notice);
  await expect(page.locator('#btn-save-attendance:enabled')).toHaveCount(0);
  const students = await sheetEntries('office1', CLASS_1A.id, date);
  const teacher = await apiAs(CLASS_1A.teacher);
  const answer = await teacher.put(`/api/attendance/classes/${CLASS_1A.id}/sheet`, {
    data: { date, session: 'Morning', entries: [{ studentId: students[0].studentId, status: 'Present' }] },
  });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toMatch(serverText);
}

test(title('TC_ATT_09'), async ({ page }) => {
  await setSchoolClock('2026-12-14', '07:00:00');
  await expectDayRefused(page, '2026-12-15', 'Chưa thể điểm danh cho ngày trong tương lai.', /Không thể điểm danh cho ngày tương lai|Chưa thể điểm danh cho ngày trong tương lai/);
});
test(title('TC_ATT_10'), async ({ page }) => {
  // The Saturday is "today": for a weekend day in the past the server names the lock of past days first
  await setSchoolClock('2026-12-12', '07:00:00');
  await expectDayRefused(page, '2026-12-12', 'Ngày đã chọn không phải ngày học.', /không phải (là )?ngày học/);
});

test(title('TC_ATT_13'), async ({ page }) => {
  note(test, 'deviation', 'Two disposable parents of 1A send the requests through the API; the Teacher approves one of them there.');
  const day = await startFreeDay(CLASS_1A.id);
  const approved = await createParent({ classId: CLASS_1A.id });
  const waiting = await createParent({ classId: CLASS_1A.id });
  const approvedLeave = await createLeave({ as: approved.email, code: approved.code, start: day });
  const waitingLeave = await createLeave({ as: waiting.email, code: waiting.code, start: day });
  const teacher = await apiAs(CLASS_1A.teacher);
  await dataOf(await teacher.put(`/api/leaverequests/${approvedLeave.id}/review`, { data: { isApproved: true, status: 'Approved', reviewerNotes: 'Đồng ý' } }));
  const students = await sheetEntries('office1', CLASS_1A.id, day);
  const cases = [
    { code: approved.code, chosen: 'Vắng có phép', badge: 'Phụ huynh xin nghỉ – Đã duyệt', number: approvedLeave.requestNumber },
    { code: waiting.code, chosen: 'Vắng K.phép', badge: 'Phụ huynh xin nghỉ – Chưa xem xét', number: waitingLeave.requestNumber },
  ];
  await openSheet(page, CLASS_1A.teacher, CLASS_1A, day);
  for (const expected of cases) {
    const student = students.find((entry) => entry.studentCode === expected.code)!;
    expect(student.recordId, 'no record before the Teacher saves').toBeNull();
    await showStudentOnSheet(page, student.fullName);
    const row = await showRow(page, student);
    await expect(row.getByRole('radio', { name: expected.chosen })).toHaveAttribute('aria-checked', 'true');
    await row.getByRole('button', { name: `${expected.badge}: mở đơn ${expected.number}` }).click();
    const window = page.getByTestId('leave-quick-view');
    for (const text of ['Thời gian:', 'Lý do:', 'Bán trú:', expected.code]) await expect(window).toContainText(text);
    await page.keyboard.press('Escape');
    await expect(window).toHaveCount(0);
  }
});

// ---- Attendance and lunches ----

/** The kitchen's receipt list of the day with this student. */
async function openReceiptList(page: Page, date: string, student: SheetEntry): Promise<Locator> {
  await login(page, 'kitchen1');
  await page.goto('/service/headcount?tab=students');
  await page.getByLabel('Chọn ngày xem suất ăn').fill(date);
  await page.getByLabel('Chọn ngày xem suất ăn').press('Tab');
  await chooseOption(page, page.getByRole('combobox').filter({ hasText: /Đang còn hiệu lực/ }), 'Tất cả bản ghi đăng ký');
  await page.getByPlaceholder('Tìm tên hoặc mã học sinh...').fill(student.studentCode);
  const row = bodyRows(page).filter({ hasText: student.studentCode });
  await expect(row).toBeVisible();
  return row;
}

test(title('TC_ATT_14'), async ({ page }) => {
  const day = await startFreeDay(CLASS_1A.id);
  const student = (await sheetEntries('office1', CLASS_1A.id, day))[2];
  await registerLunch(student.studentId, [day]);
  await openSheet(page, CLASS_1A.teacher, CLASS_1A, day);
  await mark(page, student, 'Vắng K.phép');
  await markOthersPresent(page);
  await save(page);
  await expect(lastResult(page)).toContainText('Đã trừ 0 suất ăn do vắng có phép');
  await expect(await openReceiptList(page, day, student)).toContainText('Thực ăn');
});

test(title('TC_ATT_15'), async ({ page }) => {
  const day = await startFreeDay(CLASS_3A.id);
  const student = (await sheetEntries('office1', CLASS_3A.id, day))[1];
  await registerLunch(student.studentId, [day]);
  await openSheet(page, CLASS_3A.teacher, CLASS_3A, day);
  await mark(page, student, 'Vắng có phép');
  await markOthersPresent(page);
  await showRow(page, student);
  await remarkOf(page, student).fill('');
  await pressSave(page);
  await confirmDialog(page).getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(message(page, `Học sinh ${student.studentCode}: vắng có phép chưa có đơn duyệt trên hệ thống cần nhập ghi chú tối thiểu 5 ký tự (ví dụ: Xin phép ngoài hệ thống).`)).toBeVisible();
  await remarkOf(page, student).fill('Xin phép ngoài hệ thống');
  const question = await save(page);
  expect(question).toContain('Hủy suất ăn hôm nay của 1 học sinh vắng có phép mới (chỉ khi còn trước giờ chốt suất ăn; sau giờ chốt, suất ăn vẫn giữ).');
  await expect(lastResult(page)).toContainText('Đã trừ 1 suất ăn do vắng có phép');
  const row = await openReceiptList(page, day, student);
  await expect(row).toContainText('Đã hủy');
  await expect(row).toContainText(`Vắng (có phép) – điểm danh ${shown(day).slice(0, 5)}`);
});

/** The numbers of a class in the kitchen's table: registered, cancelled, to cook. */
async function mealsOfClass(page: Page, date: string, className: string): Promise<number[]> {
  await login(page, 'kitchen1');
  await page.goto('/service/headcount?tab=summary');
  await page.getByLabel('Chọn ngày xem suất ăn').fill(date);
  await page.getByLabel('Chọn ngày xem suất ăn').press('Tab');
  const row = bodyRows(page).filter({ hasText: `Lớp ${className}` });
  await expect(row).toHaveCount(1);
  const cells = await row.locator('td').allInnerTexts();
  // The columns are: class, grade, registered, cancelled, to cook
  return [Number(cells[2]), Number(cells[3]), Number(cells[4])];
}

test(title('TC_ATT_16'), async ({ page }) => {
  const day = await startFreeDay(CLASS_1A.id);
  const students = await sheetEntries('office1', CLASS_1A.id, day);
  for (const student of students.slice(0, 3)) await registerLunch(student.studentId, [day]);
  await openSheet(page, CLASS_1A.teacher, CLASS_1A, day);
  await markOthersPresent(page);
  expect(await save(page)).toContain('Lần lưu này không thay đổi suất ăn nào.');
  const [registered, cancelled, cooked] = await mealsOfClass(page, day, '1A');
  expect(registered).toBeGreaterThanOrEqual(3);
  expect(cancelled).toBe(0);
  expect(cooked).toBe(registered);
});

test(title('TC_ATT_17'), async ({ page }) => {
  note(test, 'deviation', 'The lunches, the leave request and the attendance are made through the API.');
  const day = await startFreeDay(CLASS_1A.id);
  const parent = await createParent({ classId: CLASS_1A.id });
  const students = await sheetEntries('office1', CLASS_1A.id, day);
  await registerLunch(parent.id, [day]);
  for (const student of students.slice(0, 3)) await registerLunch(student.studentId, [day]);
  await createLeave({ as: parent.email, code: parent.code, start: day });
  const teacher = await apiAs(CLASS_1A.teacher);
  const entries = students.map((student) => {
    if (student === students[0]) return { studentId: student.studentId, status: 'ExcusedAbsence', remarks: 'Xin phép ngoài hệ thống' };
    if (student.studentId === parent.id) return { studentId: student.studentId, status: 'UnexcusedAbsence', remarks: null };
    return { studentId: student.studentId, status: 'Present', remarks: null };
  });
  await dataOf(await teacher.put(`/api/attendance/classes/${CLASS_1A.id}/sheet`, { data: { date: day, session: 'Morning', entries } }));
  const [registered, cancelled, cooked] = await mealsOfClass(page, day, '1A');
  expect(cancelled, 'the leave request and the excused absence').toBe(2);
  expect(cooked).toBe(registered - cancelled);
  const kitchen = await apiAs('kitchen1');
  const board = await dataOf(await kitchen.get(`/api/lunch/live-board?date=${day}`));
  let sum = 0;
  for (const group of board.classBreakdowns) sum += group.actualCount;
  expect(board.totalActiveToCook).toBe(sum);
});

/** Service Staff lock the day in the kitchen's window. */
async function lockDay(page: Page, date: string, noteText: string) {
  await login(page, 'kitchen1');
  await page.goto('/service/headcount?tab=summary');
  await page.getByLabel('Chọn ngày xem suất ăn').fill(date);
  await page.getByLabel('Chọn ngày xem suất ăn').press('Tab');
  await page.getByRole('button', { name: 'Chốt Suất (08h15)', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Chốt số liệu Bán trú lúc 08h15');
  await page.locator('#lock-notes').fill(noteText);
  await page.getByRole('button', { name: 'Xác nhận chốt số liệu' }).click();
  await expect(page.getByText('Đã chốt số liệu suất ăn gửi nhà bếp thành công (Mốc 08h15)!').first()).toBeVisible();
  await expect(page.getByText(/^Đã chốt suất \(08h15\) • /).first()).toBeVisible();
}
test(title('TC_ATT_18'), async ({ page }) => {
  const day = await startFreeDay(CLASS_1A.id, '08:30:00');
  await lockDay(page, day, 'Chốt suất ngày, đủ suất lớp 1A');
});

test(title('TC_ATT_19'), async ({ page }) => {
  const day = await startFreeDay(CLASS_3A.id);
  const student = (await sheetEntries('office1', CLASS_3A.id, day))[3];
  await registerLunch(student.studentId, [day]);
  await setSchoolClock(day, '08:30:00');
  await lockDay(page, day, 'Chốt trước khi điểm danh');
  await openSheet(page, CLASS_3A.teacher, CLASS_3A, day);
  await mark(page, student, 'Vắng có phép');
  await remarkOf(page, student).fill('Xin phép ngoài hệ thống');
  await markOthersPresent(page);
  await save(page);
  await expect(lastResult(page)).toContainText('Đã trừ 0 suất ăn do vắng có phép');
  await expect(page.locator('main')).toContainText(/Bếp đã chốt suất lúc 08:15, không tự động hủy suất ăn\.|Sổ bếp đã khóa, không tự động hủy suất ăn\./);
  expect((await lunchOf(student.studentCode, day))?.isActive).toBe(true);
});

// ---- Past days and corrections ----

type SavedDay = { date: string; students: SheetEntry[]; absent: SheetEntry };
/** Attendance of a class on a free day with one unexcused absence. With isPast the school clock then moves on by a school day. */
async function savedDay(group: ClassOfTeacher, isPast: boolean): Promise<SavedDay> {
  const date = await startFreeDay(group.id);
  const first = (await sheetEntries(group.teacher, group.id, date))[0];
  const students = await takeAttendance(group.teacher, group.id, date, { [first.studentId]: 'UnexcusedAbsence' });
  if (isPast) await setSchoolClock(addWeekdays(date, 1), '07:00:00');
  return { date, students, absent: students.find((student) => student.studentId === first.studentId)! };
}

test(title('TC_ATT_20'), async ({ page }) => {
  const day = await savedDay(CLASS_1A, true);
  await openSheet(page, CLASS_1A.teacher, CLASS_1A, day.date);
  await expect(page.locator('main')).toContainText('Bản ghi điểm danh đã bị khóa. Vui lòng liên hệ Giáo vụ nếu cần điều chỉnh.');
  await expect(page.locator('#btn-save-attendance:enabled')).toHaveCount(0);
  differsFromWorkbook("The button reads 'Yêu cầu mở khóa điểm danh lại', not 'Yêu cầu Giáo vụ điểm danh lại'.");
  await expect(page.getByRole('button', { name: 'Yêu cầu mở khóa điểm danh lại' })).toBeVisible();
});

const correctionWindow = (page: Page) => page.getByRole('dialog').filter({ hasText: 'Điều Chỉnh Bản Ghi Điểm Danh' });
async function openCorrection(page: Page, group: ClassOfTeacher, date: string, student: SheetEntry): Promise<Locator> {
  await openSheet(page, 'office1', group, date);
  await (await showRow(page, student)).getByRole('button', { name: 'Sửa' }).click();
  await expect(correctionWindow(page)).toBeVisible();
  return correctionWindow(page);
}
async function correct(page: Page, status: string | null, reason: string) {
  const window = correctionWindow(page);
  if (status !== null) await window.getByRole('radio', { name: status }).click();
  await window.locator('#correct-reason').fill(reason);
  await pressButton(window.getByRole('button', { name: 'Lưu điều chỉnh' }));
}
async function statusOf(group: ClassOfTeacher, date: string, student: SheetEntry): Promise<Status | null> {
  const entries = await sheetEntries('office1', group.id, date);
  return entries.find((entry) => entry.studentId === student.studentId)!.status;
}

test(title('TC_ATT_21'), async ({ page }) => {
  const day = await savedDay(CLASS_1A, false);
  await openCorrection(page, CLASS_1A, day.date, day.absent);
  await correct(page, 'Có mặt', 'Giáo viên chấm nhầm dòng học sinh');
  differsFromWorkbook("For today the message is 'Đã lưu điểm danh.'");
  await expect(message(page, /Đã điều chỉnh bản ghi điểm danh thành công\.|Đã lưu điểm danh\./)).toBeVisible();
  expect(await statusOf(CLASS_1A, day.date, day.absent)).toBe('Present');
  expect(await newestAuditLogs()).toContain('Giáo viên chấm nhầm dòng học sinh');
});

const REFUSED_CORRECTIONS = [
  { id: 'TC_ATT_22', isPast: false, status: 'Đi muộn', reason: '', expected: BAD_REASON },
  { id: 'TC_ATT_23', isPast: false, status: null, reason: 'Kiểm tra lại sổ giấy', expected: 'Không có thay đổi nào để cập nhật.' },
  { id: 'TC_ATT_56', isPast: true, status: null, reason: 'Kiểm tra lại sổ giấy', expected: 'Không có thay đổi nào để cập nhật.' },
  { id: 'TC_ATT_57', isPast: true, status: 'Đi muộn', reason: '', expected: BAD_REASON },
  { id: 'TC_ATT_58', isPast: true, status: 'Đi muộn', reason: 'abc', expected: BAD_REASON },
];
for (const refused of REFUSED_CORRECTIONS) {
  test(title(refused.id), async ({ page }) => {
    const day = await savedDay(CLASS_3A, refused.isPast);
    const present = day.students[1];
    await openCorrection(page, CLASS_3A, day.date, present);
    await correct(page, refused.status, refused.reason);
    await expect(message(page, refused.expected)).toBeVisible();
    expect(await statusOf(CLASS_3A, day.date, present)).toBe('Present');
  });
}

test(title('TC_ATT_54'), async ({ page }) => {
  const day = await savedDay(CLASS_1A, false);
  await openSheet(page, CLASS_1A.teacher, CLASS_1A, day.date);
  await expect(page.locator('.roster-table').getByRole('button', { name: 'Sửa' })).toHaveCount(0);
  await setSchoolClock(addWeekdays(day.date, 1), '07:00:00');
  await openSheet(page, CLASS_1A.teacher, CLASS_1A, day.date);
  await expect(page.locator('.roster-table').getByRole('button', { name: 'Sửa' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Yêu cầu mở khóa điểm danh lại' })).toBeVisible();
  await setSchoolClock(day.date, '07:30:00');
  const teacher = await apiAs(CLASS_1A.teacher);
  const entries = day.students.map((student) => ({ studentId: student.studentId, status: 'Present' }));
  const again = await teacher.put(`/api/attendance/classes/${CLASS_1A.id}/sheet`, { data: { date: day.date, session: 'Morning', entries } });
  expect(again.ok()).toBeFalsy();
  expect(await again.text()).toContain('Bảng điểm danh hôm nay đã được giáo viên nộp. Vui lòng dùng chức năng điều chỉnh từng bản ghi kèm lý do.');
});

test(title('TC_ATT_55'), async ({ page }) => {
  const day = await savedDay(CLASS_2A, true);
  await openCorrection(page, CLASS_2A, day.date, day.absent);
  await correct(page, 'Có mặt', 'Phụ huynh có giấy xác nhận, GV ghi nhầm');
  await expect(message(page, /Đã lưu điểm danh\.|Đã điều chỉnh bản ghi điểm danh thành công\./)).toBeVisible();
  expect(await statusOf(CLASS_2A, day.date, day.absent)).toBe('Present');
});

const correctByApi = async (recordId: number, data: Record<string, unknown>) => (await apiAs('office1')).patch(`/api/attendance/records/${recordId}/correction`, { data });

test(title('TC_ATT_59'), async () => {
  const day = await savedDay(CLASS_3A, true);
  const answer = await correctByApi(day.absent.recordId, { status: 9, correctionReason: 'Kiểm tra trạng thái lạ' });
  expect(answer.status()).toBe(400);
  expect(await answer.text()).toContain('Trạng thái điểm danh không hợp lệ.');
});

test(title('TC_ATT_60'), async ({ page }) => {
  const day = await savedDay(CLASS_3A, true);
  const window = await openCorrection(page, CLASS_3A, day.date, day.absent);
  await window.locator('#correct-remarks').fill('a'.repeat(500));
  await window.locator('#correct-remarks').press('End');
  await window.locator('#correct-remarks').pressSequentially('a');
  expect((await window.locator('#correct-remarks').inputValue()).length, 'the box stops at 500').toBe(500);
  const answer = await correctByApi(day.absent.recordId, { status: 'UnexcusedAbsence', remarks: 'a'.repeat(501), correctionReason: 'Kiểm tra ghi chú dài' });
  expect(answer.status()).toBe(400);
  expect(await answer.text()).toContain('Ghi chú không được vượt quá 500 ký tự.');
});

test(title('TC_ATT_61'), async ({ page }) => {
  const day = await savedDay(CLASS_3A, true);
  await openCorrection(page, CLASS_3A, day.date, day.absent);
  await correct(page, 'Vắng có phép', 'Phụ huynh đã gọi điện báo ốm');
  await expect(message(page, 'Chỉ được chuyển buổi vắng của ngày đã qua sang Vắng có phép khi buổi vắng đó có ghi chú liên hệ gia đình còn hiệu lực.')).toBeVisible();
  await addNote(day.absent.recordId, 'Phụ huynh báo cháu ốm');
  await openCorrection(page, CLASS_3A, day.date, day.absent);
  const remark = correctionWindow(page).locator('#correct-remarks');
  if ((await remark.inputValue()) === '') await remark.fill('Phụ huynh báo cháu ốm');
  await correct(page, 'Vắng có phép', 'Phụ huynh đã gọi điện báo ốm');
  await expect(message(page, new RegExp(`${CORRECTED}|${SAVED}`))).toBeVisible();
  expect(await statusOf(CLASS_3A, day.date, day.absent)).toBe('ExcusedAbsence');
});

// ---- Summaries and the parent's view ----

async function openSummary(page: Page, account: string, date: string) {
  await openSheet(page, account, CLASS_1A, date);
  await page.getByRole('tab', { name: 'Thống kê chuyên cần' }).click();
  for (const box of [{ id: '#summary-to', value: date }, { id: '#summary-from', value: `${date.slice(0, 7)}-01` }]) {
    await page.locator(box.id).fill(shown(box.value));
    await page.locator(box.id).press('Tab');
  }
  await expect(bodyRows(page).first()).toBeVisible();
}

test(title('TC_ATT_24'), async ({ page }) => {
  const day = await savedDay(CLASS_1A, false);
  await openSummary(page, CLASS_1A.teacher, day.date);
  differsFromWorkbook("The tab is called 'Thống kê chuyên cần', not 'Tổng hợp chuyên cần'.");
  const content = page.locator('main');
  for (const card of ['SỐ NGÀY HỌC', 'TỈ LỆ CHUYÊN CẦN', 'KHOẢNG THỜI GIAN', 'Tổng lượt điểm danh']) await expect(content).toContainText(card);
  for (const column of ['Học sinh', 'Có mặt', 'Đi muộn', 'Vắng có phép', 'Vắng K.phép', 'Chưa ĐD', 'Tỉ lệ', 'Chi tiết']) {
    await expect(page.locator('th').filter({ hasText: column }).filter({ visible: true }).first(), column).toBeVisible();
  }
  await page.getByRole('button', { name: 'Ma trận theo ngày' }).click();
  // A range that changes while the matrix still loads leaves the page loading for ever, so the matrix is awaited first
  await expect(content.locator('.table-scroll-cue table').filter({ visible: true }).first()).toBeVisible();
  await page.locator('#summary-from').fill(shown(addDays(day.date, -40)));
  await page.locator('#summary-from').press('Tab');
  await expect(content).toContainText('Chế độ ma trận theo ngày hỗ trợ tối đa 31 ngày. Vui lòng thu hẹp khoảng thời gian.');
});

test(title('TC_ATT_25'), async ({ page }) => {
  const day = await savedDay(CLASS_1A, false);
  await openSummary(page, CLASS_1A.teacher, day.date);
  const rowsBefore = await bodyRows(page).count();
  const search = page.getByPlaceholder('Tìm tên hoặc mã HS...');
  await search.fill(day.students[5].studentCode);
  await expect(bodyRows(page)).toHaveCount(1);
  await expect(bodyRows(page)).toContainText(day.students[5].studentCode);
  await search.fill('');
  await expect(bodyRows(page)).toHaveCount(rowsBefore);
});

test(title('TC_ATT_62'), async ({ page }) => {
  const day = await savedDay(CLASS_1A, false);
  await openSummary(page, 'office1', day.date);
  await page.getByPlaceholder('Tìm tên hoặc mã HS...').fill(day.absent.studentCode);
  await bodyRows(page).first().getByRole('button').last().click();
  const window = page.getByRole('dialog').filter({ hasText: 'Chi Tiết Chuyên Cần Học Sinh' });
  await expect(window).toContainText('Cá nhân');
  await expect(window).toContainText('Nhật ký chuyên cần từng ngày');
  await expect(window).toContainText('Vắng');
});

test(title('TC_ATT_66'), async ({ page }) => {
  const day = await startFreeDay(CLASS_1A.id);
  const student = (await sheetEntries('office1', CLASS_1A.id, day)).find((entry) => entry.studentCode === 'HS001')!;
  await openSheet(page, CLASS_1A.teacher, CLASS_1A, day);
  await showStudentOnSheet(page, student.fullName);
  await (await showRow(page, student)).getByRole('button', { name: `${student.fullName} ${student.studentCode}, liên hệ phụ huynh` }).click();
  const window = page.getByRole('dialog').filter({ hasText: `Liên hệ phụ huynh: ${student.fullName}` });
  differsFromWorkbook("The line 'Lưu ý hỗ trợ đặc biệt' is shown only for a student who has such a note; HS001 has none.");
  for (const text of ['Lớp', 'Ngày sinh', 'Giới tính', 'Trần Văn Nam', 'parent1@gmail.com']) await expect(window, text).toContainText(text);
  await window.getByRole('button', { name: 'Xem hồ sơ học sinh' }).click();
  await expect(page).toHaveURL(new RegExp(`/teacher/roster\\?studentId=${student.studentId}`));
});

test(title('TC_ATT_67'), async ({ page }) => {
  const day = await startFreeDay(CLASS_1A.id);
  const students = (await sheetEntries('office1', CLASS_1A.id, day)).slice(0, 2);
  await openSheet(page, CLASS_1A.teacher, CLASS_1A, day);
  for (const student of students) await mark(page, student, 'Đi muộn');
  await expect(page.locator('main')).toContainText('Chưa lưu thay đổi');
  page.on('dialog', (dialog) => void dialog.accept());
  await page.reload();
  await expect(page.getByTestId('attendance-draft-restored')).toHaveText(/Đã khôi phục điểm danh chưa lưu của 2 học sinh\. Kiểm tra lại rồi bấm Lưu\./);
  for (const student of students) await expect((await showRow(page, student)).getByRole('radio', { name: 'Đi muộn' })).toHaveAttribute('aria-checked', 'true');
  await markOthersPresent(page);
  await save(page);
  await page.reload();
  await expect(page.locator('.roster-table')).toBeVisible();
  await expect(page.getByTestId('attendance-draft-restored')).toHaveCount(0);
});

/** HS001 is late with a remark on a free day; then the parent's page of that month. */
async function openChildMonth(page: Page): Promise<string> {
  const day = await startFreeDay(CLASS_1A.id);
  const students = await sheetEntries(CLASS_1A.teacher, CLASS_1A.id, day);
  const teacher = await apiAs(CLASS_1A.teacher);
  const entries = students.map((student) => {
    const isChild = student.studentCode === 'HS001';
    return { studentId: student.studentId, status: isChild ? 'Late' : 'Present', remarks: isChild ? 'Đến muộn 10 phút' : null };
  });
  await dataOf(await teacher.put(`/api/attendance/classes/${CLASS_1A.id}/sheet`, { data: { date: day, session: 'Morning', entries } }));
  await login(page, 'parent1');
  await page.goto('/parent/attendance?studentId=1');
  await page.locator('#month').fill(day.slice(0, 7));
  await expect(page.locator(`#att-row-${day}`)).toBeVisible();
  return day;
}
test(title('TC_ATT_26'), async ({ page }) => {
  const day = await openChildMonth(page);
  const content = page.locator('main');
  for (const text of ['Có mặt', 'Đi muộn', 'Vắng có phép', 'Vắng không phép', 'Chưa có dữ liệu / Ngày nghỉ', 'Nhật ký chuyên cần từng ngày']) await expect(content).toContainText(text);
  for (const column of ['Buổi sáng', 'Buổi chiều', 'Đơn nghỉ', 'Ghi chú']) await expect(page.locator('th', { hasText: column })).toBeVisible();
  await expect(page.locator(`#att-row-${day}`)).toContainText('Đi muộn');
  await expect(content.getByText('Mã HS')).toHaveCount(0);
});
test(title('TC_ATT_27'), async ({ page }) => {
  const day = await openChildMonth(page);
  await expect(page.locator(`#att-row-${day}`)).toContainText('Đi muộn');
  await expect(page.locator('th', { hasText: 'Ghi chú' })).toBeVisible();
  differsFromWorkbook("The remark of the Teacher is hidden from parents (BR-51), so the 'Ghi chú' cell is empty; the workbook expects the remark there.");
  await expect(page.locator(`#att-row-${day}`)).not.toContainText('Đến muộn 10 phút');
});

test(title('TC_ATT_43'), async ({ page, openAs }) => {
  const day = await startFreeDay(CLASS_1A.id);
  const child = (await sheetEntries('office1', CLASS_1A.id, day)).find((entry) => entry.studentCode === 'HS001')!;
  const before = await notificationsOf('parent1');
  await openSheet(page, CLASS_1A.teacher, CLASS_1A, day);
  await mark(page, child, 'Vắng K.phép');
  await markOthersPresent(page);
  await save(page);
  await expect(page.getByRole('button', { name: /Gửi thông báo vắng/ })).toHaveCount(0);
  expect(await notificationsOf('parent1')).toBe(before);
  const parentPage = await openAs('parent1');
  await parentPage.getByRole('button', { name: /^Thông báo, / }).click();
  await expect(parentPage.locator('.notif-dropdown')).not.toContainText(shown(day));
});

// ---- Contact notes ----

const NOTE_TEXT = 'Đã gọi cho phụ huynh, cháu ốm';
const noteWindow = (page: Page) => page.getByTestId('contact-notes-modal');
async function addNote(recordId: number, text: string): Promise<number> {
  const office = await apiAs('office1');
  const saved = await dataOf(await office.post(`/api/attendance/records/${recordId}/contact-notes`, {
    data: { contactedAt: apiNow().toISOString(), channel: 'Phone', outcome: 'Reached', note: text },
  }));
  return saved.id;
}
async function notesOf(recordId: number): Promise<{ id: number; note: string; isSuperseded: boolean }[]> {
  return dataOf(await (await apiAs('office1')).get(`/api/attendance/records/${recordId}/contact-notes`));
}
/** Office Staff open the notes of a new unexcused absence from the follow-up list. */
async function openNotes(page: Page): Promise<SheetEntry> {
  const day = await savedDay(CLASS_3A, false);
  await login(page, 'office1');
  await page.goto('/teacher/attendance');
  await page.getByRole('tab', { name: 'Chưa liên hệ phụ huynh' }).click();
  // The list has 15 rows a page, so it is narrowed to the class and the day
  await chooseOption(page, page.locator('#follow-up-class'), `Lớp ${CLASS_3A.name}`);
  await fillDate(page.locator('#follow-up-from'), day.date);
  await page.getByTestId(`follow-up-row-${day.absent.recordId}`).getByRole('button', { name: `Ghi chú liên hệ của ${day.absent.fullName}` }).click();
  await expect(noteWindow(page)).toBeVisible();
  return day.absent;
}
type NoteChoice = { channel?: string; outcome?: string; text: string };
async function saveNote(page: Page, choice: NoteChoice) {
  if (choice.channel !== undefined) await chooseOption(page, page.locator('#contact-note-channel'), choice.channel);
  if (choice.outcome !== undefined) await chooseOption(page, page.locator('#contact-note-outcome'), choice.outcome);
  await page.locator('#contact-note-text').fill(choice.text);
  await pressButton(page.getByRole('button', { name: 'Lưu ghi chú' }));
}

for (const accepted of [{ id: 'TC_ATT_28', text: NOTE_TEXT }, { id: 'TC_ATT_32', text: SCRIPT_TEXT }]) {
  test(title(accepted.id), async ({ page }) => {
    page.on('dialog', (dialog) => { throw new Error(`The page opened a window: ${dialog.message()}`); });
    const absence = await openNotes(page);
    await saveNote(page, { channel: 'Điện thoại', outcome: 'Liên hệ được', text: accepted.text });
    await expect(message(page, 'Đã lưu ghi chú liên hệ gia đình.')).toBeVisible();
    await expect(noteWindow(page).getByTestId('contact-note')).toContainText(accepted.text);
    expect((await notesOf(absence.recordId))[0].note).toBe(accepted.text);
  });
}

const REFUSED_NOTES: { id: string; choice: NoteChoice; expected: string }[] = [
  { id: 'TC_ATT_30', choice: { channel: 'Điện thoại', outcome: 'Liên hệ được', text: '' }, expected: MSG01 },
  { id: 'TC_ATT_33', choice: { outcome: 'Liên hệ được', text: NOTE_TEXT }, expected: MSG01 },
  { id: 'TC_ATT_68', choice: { channel: 'Điện thoại', text: NOTE_TEXT }, expected: MSG01 },
];
for (const refused of REFUSED_NOTES) {
  test(title(refused.id), async ({ page }) => {
    const absence = await openNotes(page);
    await saveNote(page, refused.choice);
    await expect(message(page, refused.expected)).toBeVisible();
    expect(await notesOf(absence.recordId)).toHaveLength(0);
  });
}

test(title('TC_ATT_31'), async ({ page }) => {
  const LONGEST_NOTE = 500;
  const absence = await openNotes(page);
  differsFromWorkbook('The box takes no more than 500 characters, so the message of the case cannot come up; the server refuses a longer note.');
  const box = noteWindow(page).locator('textarea').last();
  await box.pressSequentially('abc');
  await expect(box).toHaveAttribute('maxlength', String(LONGEST_NOTE));
  const office = await apiAs('office1');
  const answer = await office.post(`/api/attendance/records/${absence.recordId}/contact-notes`, {
    data: { contactedAt: apiNow().toISOString(), channel: 'Phone', outcome: 'Reached', note: 'a'.repeat(LONGEST_NOTE + 1) },
  });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toContain('Nội dung ghi chú không được vượt quá 500 ký tự.');
  expect(await notesOf(absence.recordId)).toHaveLength(0);
});

test(title('TC_ATT_29'), async ({ page }) => {
  const absence = await openNotes(page);
  const box = page.locator('#contact-note-at');
  const today = (await box.inputValue()).slice(0, 10);
  const wrongTimes = [
    { time: `${addDays(today, 2)}T07:00`, expected: 'Thời điểm liên hệ không được ở trong tương lai.' },
    { time: `${addDays(today, -9)}T07:00`, expected: 'Thời điểm liên hệ không được trước ngày vắng học quá 7 ngày.' },
  ];
  for (const wrong of wrongTimes) {
    await box.fill(wrong.time);
    await saveNote(page, { channel: 'Điện thoại', outcome: 'Liên hệ được', text: NOTE_TEXT });
    await expect(message(page, wrong.expected)).toBeVisible();
  }
  expect(await notesOf(absence.recordId)).toHaveLength(0);
});

const MARK_INVALID = 'Đánh dấu không còn hiệu lực';
/** The notes window of an absence that has one valid note. */
async function openValidNote(page: Page): Promise<{ absence: SheetEntry; item: Locator; noteId: number }> {
  const day = await savedDay(CLASS_3A, false);
  const noteId = await addNote(day.absent.recordId, NOTE_TEXT);
  await openSheet(page, 'office1', CLASS_3A, day.date);
  await (await showRow(page, day.absent)).getByRole('button', { name: `Ghi chú liên hệ của ${day.absent.fullName}` }).click();
  return { absence: day.absent, item: noteWindow(page).getByTestId('contact-note').first(), noteId };
}
async function markInvalid(item: Locator, reason: string) {
  await item.getByRole('button', { name: MARK_INVALID }).click();
  await item.locator('textarea').fill(reason);
  await pressButton(item.getByRole('button', { name: 'Xác nhận' }));
}

test(title('TC_ATT_35'), async ({ page }) => {
  const { item } = await openValidNote(page);
  await markInvalid(item, 'Ghi nhầm học sinh khác');
  differsFromWorkbook("The message reads 'Đã đánh dấu ghi chú liên hệ không còn hiệu lực.'");
  await expect(message(page, 'Đã đánh dấu ghi chú liên hệ không còn hiệu lực.')).toBeVisible();
  await expect(item).toContainText('Không còn hiệu lực');
  await expect(item).toContainText(NOTE_TEXT);
  await expect(item.getByTestId('contact-note-superseded-info')).toContainText('Ghi nhầm học sinh khác');
  await expect(item.locator('[style*="line-through"]').first()).toBeVisible();
});

for (const refused of [{ id: 'TC_ATT_36', reason: 'abc' }, { id: 'TC_ATT_37', reason: 'a'.repeat(501) }, { id: 'TC_ATT_38', reason: '' }]) {
  test(title(refused.id), async ({ page }) => {
    const { absence, item, noteId } = await openValidNote(page);
    if (refused.id === 'TC_ATT_37') {
      await item.getByRole('button', { name: MARK_INVALID }).click();
      await item.locator('textarea').fill('a'.repeat(500));
      await item.locator('textarea').press('End');
      await item.locator('textarea').pressSequentially('a');
      expect((await item.locator('textarea').inputValue()).length).toBe(500);
      differsFromWorkbook('The box stops at 500 characters, so the message cannot come up; the server refuses 501 characters.');
      const answer = await (await apiAs('office1')).post(`/api/attendance/contact-notes/${noteId}/supersede`, { data: { reason: refused.reason } });
      expect(answer.status()).toBe(400);
    } else {
      await markInvalid(item, refused.reason);
      await expect(message(page, MSG01)).toBeVisible();
    }
    expect((await notesOf(absence.recordId))[0].isSuperseded).toBe(false);
  });
}

test(title('TC_ATT_39'), async ({ page }) => {
  const { item, noteId } = await openValidNote(page);
  await markInvalid(item, 'Ghi nhầm học sinh khác');
  await expect(item).toHaveAttribute('data-superseded', 'true');
  await expect(item.getByRole('button', { name: MARK_INVALID })).toHaveCount(0);
  const again = await (await apiAs('office1')).post(`/api/attendance/contact-notes/${noteId}/supersede`, { data: { reason: 'Đánh dấu lần nữa' } });
  expect(again.ok()).toBeFalsy();
  expect(await again.text()).toContain('Không thể thực hiện thao tác với trạng thái hiện tại.');
});

test(title('TC_ATT_40'), async ({ page }) => {
  const day = await savedDay(CLASS_3A, false);
  await login(page, CLASS_1A.teacher);
  await page.goto('/teacher/attendance');
  await expect(page.getByRole('tab', { name: 'Chưa liên hệ phụ huynh' })).toHaveCount(0);
  await page.locator('#attendance-class').click();
  await expect(page.getByRole('option').filter({ hasNotText: 'Lớp 1A' })).toHaveCount(0);
  const teacher = await apiAs(CLASS_1A.teacher);
  const answer = await teacher.post(`/api/attendance/records/${day.absent.recordId}/contact-notes`, {
    data: { contactedAt: apiNow().toISOString(), channel: 'Phone', outcome: 'Reached', note: NOTE_TEXT },
  });
  expect(answer.status()).toBe(403);
  expect(await notesOf(day.absent.recordId)).toHaveLength(0);
});

// ---- Requests to unlock a sheet ----

const UNLOCK_BUTTON = 'Yêu cầu mở khóa điểm danh lại';
/** The Teacher opens the request window of a saved past day of 2A. */
async function openUnlockRequest(page: Page): Promise<string> {
  const day = await savedDay(CLASS_2A, true);
  await openSheet(page, CLASS_2A.teacher, CLASS_2A, day.date);
  await page.getByRole('button', { name: UNLOCK_BUTTON }).click();
  await expect(page.locator('#reattend-reason')).toBeVisible();
  return day.date;
}
const sendUnlockRequest = (page: Page) => pressButton(page.getByRole('button', { name: 'Gửi yêu cầu', exact: true }));
type UnlockRequest = { id: number; reason: string; date: string; status: string };
async function unlockRequests(): Promise<UnlockRequest[]> {
  return dataOf(await (await apiAs('office1')).get('/api/attendance/reattendance-requests'));
}
async function hasRequestFor(date: string): Promise<boolean> {
  for (const request of await unlockRequests()) if (request.date.startsWith(date)) return true;
  return false;
}

test(title('TC_ATT_45'), async ({ page }) => {
  await setSchoolClock('2026-12-14', '07:00:00');
  const future = '2026-12-17';
  await login(page, CLASS_2A.teacher);
  await page.goto(`/teacher/attendance?date=${future}&session=Morning&classId=${CLASS_2A.id}`);
  await expect(page.locator('main')).toContainText('Chưa thể điểm danh cho ngày trong tương lai. Bảng điểm danh đang ở chế độ chỉ xem.');
  await expect(page.getByRole('button', { name: UNLOCK_BUTTON })).toHaveCount(0);
  const answer = await (await apiAs(CLASS_2A.teacher)).post(`/api/attendance/classes/${CLASS_2A.id}/request-reattendance`, { data: { date: future, session: 'Morning', reason: 'Xin điểm danh lại' } });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toContain('Không thể yêu cầu điểm danh lại cho ngày trong tương lai.');
});

test(title('TC_ATT_46'), async ({ page }) => {
  const date = await openUnlockRequest(page);
  await sendUnlockRequest(page);
  await expect(message(page, 'Vui lòng nhập lý do yêu cầu điểm danh lại (tối thiểu 5 ký tự).')).toBeVisible();
  expect(await hasRequestFor(date)).toBe(false);
});

test(title('TC_ATT_47'), async ({ page }) => {
  const date = await openUnlockRequest(page);
  const box = page.locator('#reattend-reason');
  await box.fill('a'.repeat(300));
  await box.press('End');
  await box.pressSequentially('a');
  expect((await box.inputValue()).length).toBe(300);
  differsFromWorkbook('The box stops at 300 characters, so the message cannot come up; the server refuses 600 characters.');
  const answer = await (await apiAs(CLASS_2A.teacher)).post(`/api/attendance/classes/${CLASS_2A.id}/request-reattendance`, { data: { date, session: 'Morning', reason: 'a'.repeat(600) } });
  expect(answer.status()).toBe(400);
  expect(await hasRequestFor(date)).toBe(false);
});

test(title('TC_ATT_48'), async ({ page }) => {
  await openUnlockRequest(page);
  await page.locator('#reattend-reason').fill('<b>sai</b> điểm danh');
  await sendUnlockRequest(page);
  await expect(message(page, 'Đã gửi yêu cầu mở khóa điểm danh')).toBeVisible();
  await expect(page.locator('main')).toContainText('<b>sai</b> điểm danh');
  await expect(page.locator('main')).toContainText('Đang chờ Giáo vụ mở khóa.');
});

test(title('TC_ATT_49'), async ({ page }) => {
  const day = await savedDay(CLASS_1A, true);
  await login(page, CLASS_2A.teacher);
  await page.goto('/teacher/attendance');
  await page.locator('#attendance-class').click();
  await expect(page.getByRole('option').filter({ hasNotText: 'Lớp 2A' })).toHaveCount(0);
  const answer = await (await apiAs(CLASS_2A.teacher)).post(`/api/attendance/classes/${CLASS_1A.id}/request-reattendance`, { data: { date: day.date, session: 'Morning', reason: 'Xin điểm danh lại' } });
  expect(answer.status()).toBe(403);
  expect(await answer.text()).toContain('Bạn không có quyền truy cập hoặc thực hiện thao tác này.');
});

const requestPanel = (page: Page) => page.getByLabel('Yêu cầu mở khóa điểm danh từ Giáo viên');
/** A waiting request of the Teacher of 2A, opened by Office Staff in the rejection window. */
async function openRejection(page: Page): Promise<{ id: number; card: Locator }> {
  const day = await savedDay(CLASS_2A, true);
  const reason = `Cần sửa điểm danh ${day.date}`;
  await dataOf(await (await apiAs(CLASS_2A.teacher)).post(`/api/attendance/classes/${CLASS_2A.id}/request-reattendance`, { data: { date: day.date, session: 'Morning', reason } }));
  const request = (await unlockRequests()).find((item) => item.reason === reason)!;
  await login(page, 'office1');
  await page.goto('/teacher/attendance');
  const card = requestPanel(page).locator('div').filter({ hasText: reason }).filter({ has: page.getByRole('button', { name: 'Từ chối' }) }).last();
  await card.getByRole('button', { name: 'Từ chối' }).click();
  await expect(page.locator('#reject-reattend-note')).toBeVisible();
  return { id: request.id, card };
}
const confirmRejection = (page: Page) => pressButton(page.getByRole('button', { name: 'Xác nhận từ chối' }));
const isWaiting = async (id: number) => (await unlockRequests()).some((request) => request.id === id && request.status === 'Pending');

for (const id of ['TC_ATT_50', 'TC_ATT_53']) {
  test(title(id), async ({ page }) => {
    const request = await openRejection(page);
    await page.locator('#reject-reattend-note').fill('Danh sách chưa khớp với sổ theo dõi');
    await confirmRejection(page);
    await expect(message(page, 'Đã từ chối yêu cầu mở khóa điểm danh.')).toBeVisible();
    await expect(request.card).toHaveCount(0);
    expect(await isWaiting(request.id)).toBe(false);
    if (id === 'TC_ATT_50') {
      expect(await notificationsOf(CLASS_2A.teacher)).toContain('Danh sách chưa khớp với sổ theo dõi');
      return;
    }
    const again = await (await apiAs('office1')).post(`/api/attendance/reattendance-requests/${request.id}/reject`, { data: { note: 'Từ chối lần nữa' } });
    expect(again.status()).toBe(409);
    expect(await again.text()).toContain('Chỉ có thể từ chối yêu cầu đang chờ xử lý.');
  });
}

test(title('TC_ATT_51'), async ({ page }) => {
  const request = await openRejection(page);
  await confirmRejection(page);
  await expect(message(page, 'Vui lòng nhập lý do từ chối từ 5 đến 500 ký tự.')).toBeVisible();
  expect(await isWaiting(request.id)).toBe(true);
});

test(title('TC_ATT_52'), async ({ page }) => {
  const request = await openRejection(page);
  const box = page.locator('#reject-reattend-note');
  await box.fill('a'.repeat(500));
  await box.press('End');
  await box.pressSequentially('a');
  expect((await box.inputValue()).length).toBe(500);
  differsFromWorkbook('The box stops at 500 characters, so the message cannot come up; the server refuses 600 characters.');
  const answer = await (await apiAs('office1')).post(`/api/attendance/reattendance-requests/${request.id}/reject`, { data: { note: 'a'.repeat(600) } });
  expect(answer.status()).toBe(400);
  expect(await isWaiting(request.id)).toBe(true);
});

test(title('TC_ATT_69'), async ({ page, openAs }) => {
  const day = await savedDay(CLASS_1A, true);
  await openSheet(page, 'office1', CLASS_1A, day.date);
  differsFromWorkbook("The button reads 'Mở khóa cả lớp cho GV chỉnh', not 'Mở khóa bảng điểm danh'.");
  await page.getByRole('button', { name: 'Mở khóa cả lớp cho GV chỉnh' }).click();
  await expect(confirmDialog(page)).toContainText('Mở khóa bảng điểm danh');
  await confirmDialog(page).getByRole('button', { name: 'Mở khóa', exact: true }).click();
  await expect(message(page, 'Đã mở khóa bảng điểm danh')).toBeVisible();
  await expect(requestPanel(page)).toContainText('Đang mở khóa cho GV');
  const teacherPage = await openAs(CLASS_1A.teacher);
  await teacherPage.goto(`/teacher/attendance?date=${day.date}&session=Morning&classId=${CLASS_1A.id}`);
  await expect(teacherPage.locator('.roster-table')).toBeVisible();
  await mark(teacherPage, day.absent, 'Đi muộn');
  await pressSave(teacherPage);
  await confirmDialog(teacherPage).getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(message(teacherPage, SAVED)).toBeVisible();
  expect(await statusOf(CLASS_1A, day.date, day.absent)).toBe('Late');
});
