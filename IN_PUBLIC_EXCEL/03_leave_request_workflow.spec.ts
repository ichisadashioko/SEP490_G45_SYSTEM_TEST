// Workbook sheet "Leave Request Workflow" (03_leave_request_workflow.md): the parent's request, the decision of the homeroom
// Teacher or the School Board, and the effect on lunches and attendance. Each case has its own disposable parent and child
// (the workbook names parent1 with HS001 and HS031), so requests of different cases never overlap. Today is Monday 14/12/2026.
import type { Locator, Page } from '@playwright/test';
import { apiAs } from '../lib/api';
import { addDays, addWeekdays, createLeave, fileBuffer, notificationsOf } from '../lib/data';
import { expect, test } from '../lib/fixtures';
import { SCRIPT_TEXT, UploadFile, expectDateBoxRefusesRange, pressButton } from '../lib/input-probe';
import { confirmDialog, fillDate, login, note, showStudentOnSheet } from '../lib/ui';
import { CLASS_1A, CLASS_3A, ClassOfTeacher, lunchOf, registerLunch, sheetEntries, startFreeDay } from './attendance';
import { BEFORE_CUTOFF, SCHOOL_DAY, differsFromWorkbook, expectNoAccess, message, setSchoolClock, sideMenu, title } from './cases';
import { NewStudent, createClass, createParent, dataOf } from './people';

test.describe.configure({ timeout: 90_000 });
test.beforeEach(() => setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF));

const shown = (isoDate: string) => isoDate.split('-').reverse().join('/');
const TOMORROW = addWeekdays(SCHOOL_DAY, 1);
/** A Monday four weeks ahead, for requests that need a day "next week" or later. */
const LATER = '2027-01-11';
const BAD_REASON = 'Lý do xin nghỉ học phải có độ dài từ 5 đến 500 ký tự.';
const NOTE_FOR_BOARD = 'Đã liên hệ phụ huynh xác nhận lý do, kính chuyển BGH phê duyệt';

// ---- The parent's form ----

/** The request was sent: the app has a shorter message than the workbook. */
async function expectSent(page: Page) {
  differsFromWorkbook("The message reads 'Đã gửi đơn xin nghỉ/vắng học.', not 'Đã gửi đơn xin nghỉ thành công! GVCN sẽ sớm xem xét.'.");
  await expect(message(page, 'Đã gửi đơn xin nghỉ/vắng học.')).toBeVisible();
}

const startBox = (page: Page) => page.locator('#leave-start-date');
const endBox = (page: Page) => page.locator('#leave-end-date');
const reasonBox = (page: Page) => page.locator('#leave-reason');
const send = (page: Page) => pressButton(page.getByRole('button', { name: 'Gửi đơn xin nghỉ', exact: true }));

async function openForm(page: Page, account: string) {
  await login(page, account);
  await page.goto('/parent/leave-requests');
  await page.getByRole('button', { name: 'Gửi đơn xin nghỉ mới' }).first().click();
  await expect(reasonBox(page)).toBeVisible();
}
async function chooseDays(page: Page, start: string, end = start) {
  await fillDate(startBox(page), start);
  await fillDate(endBox(page), end);
}
const card = (page: Page, text: string) => page.locator('.card', { hasText: text }).first();

type OwnLeave = { id: number; requestNumber: string; status: string; startDate: string; reason: string };
async function leavesOf(account: string): Promise<OwnLeave[]> {
  const parent = await apiAs(account);
  const data = await dataOf(await parent.get('/api/leaverequests/my/paged?pageIndex=1&pageSize=50'));
  return Array.isArray(data) ? data : data.items;
}

test(title('TC_LEV_01'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await registerLunch(parent.id, [LATER]);
  await openForm(page, parent.email);
  await chooseDays(page, LATER);
  await page.getByRole('button', { name: 'Cả ngày', exact: true }).click();
  await reasonBox(page).fill('Cháu bị sốt 38.5 độ, gia đình xin phép cho cháu nghỉ để đi khám');
  await page.locator('#leave-file-input').setInputFiles({ name: 'giay_kham_benh.pdf', mimeType: 'application/pdf', buffer: fileBuffer('a.pdf', 300 * 1024) });
  await expect(message(page, 'Đã tải lên: giay_kham_benh.pdf')).toBeVisible();
  await send(page);
  await expectSent(page);
  const leave = (await leavesOf(parent.email))[0];
  const own = card(page, leave.requestNumber);
  for (const text of ['Chờ GVCN duyệt', '1 ngày học', 'Cả ngày', 'Xem minh chứng 1']) await expect(own).toContainText(text);
  expect((await lunchOf(parent.code, LATER))?.isActive, 'the lunch is cancelled at once').toBe(false);
  expect(await notificationsOf('teacher1')).toContain(leave.requestNumber);
});

test(title('TC_LEV_59'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await registerLunch(parent.id, [TOMORROW]);
  await openForm(page, parent.email);
  await chooseDays(page, TOMORROW);
  await reasonBox(page).fill('Cháu bị sốt');
  await send(page);
  await expectSent(page);
  const leave = (await leavesOf(parent.email))[0];
  await expect(card(page, leave.requestNumber)).toContainText('Đã tự động hủy trước 08h15');
  const entry = (await sheetEntries('teacher1', CLASS_1A.id, TOMORROW)).find((student) => student.studentId === parent.id)! as Awaited<ReturnType<typeof sheetEntries>>[number] & { suggestedStatus: string };
  expect(entry.recordId, 'no record yet').toBeNull();
  expect(entry.suggestedStatus).toBe('UnexcusedAbsence');
  await login(page, 'teacher1');
  await page.goto(`/teacher/attendance?date=${TOMORROW}&session=Morning&classId=${CLASS_1A.id}`);
  const next = page.getByRole('button', { name: 'Sau', exact: true });
  await expect(page.locator('.roster-table tbody tr').first()).toBeVisible();
  const row = page.locator('.roster-table tbody tr', { hasText: parent.code });
  while ((await row.count()) === 0 && (await next.isEnabled())) await next.click();
  await expect(row).toContainText('Phụ huynh xin nghỉ – Chưa xem xét');
  const lunch = await lunchOf(parent.code, TOMORROW);
  expect(lunch?.isActive).toBe(false);
});

test(title('TC_LEV_60'), async ({ page }) => {
  const day = await startFreeDay(CLASS_1A.id);
  const parent = await createParent({ classId: CLASS_1A.id });
  const leave = await createLeave({ as: parent.email, code: parent.code, start: day });
  await login(page, 'teacher1');
  await page.goto(`/teacher/attendance?date=${day}&session=Morning&classId=${CLASS_1A.id}`);
  await showStudentOnSheet(page, parent.name);
  await page.getByRole('button', { name: `Phụ huynh xin nghỉ – Chưa xem xét: mở đơn ${leave.requestNumber}` }).first().click();
  const window = page.getByRole('dialog').filter({ hasText: 'Đơn xin nghỉ học' });
  for (const text of [leave.requestNumber, shown(day), 'Cả ngày', 'Việc gia đình', 'Bán trú:', parent.guardianName]) await expect(window).toContainText(text);
  await window.getByRole('button', { name: 'Xử lý đơn' }).click();
  await expect(page).toHaveURL(new RegExp(`/teacher/leave-requests/${leave.id}`));
  await expect(page.getByRole('heading', { name: `Đơn xin nghỉ ${leave.requestNumber}` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Quay lại' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Chờ GVCN xử lý' })).toHaveCount(0);
});

const KEEP_LUNCH = 'Vẫn giữ suất ăn bán trú (nghỉ sáng, trưa vào trường ăn và học chiều)';
test(title('TC_LEV_02'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await registerLunch(parent.id, [LATER]);
  await openForm(page, parent.email);
  await chooseDays(page, LATER);
  await page.getByRole('button', { name: 'Buổi sáng', exact: true }).click();
  await page.locator('label', { hasText: KEEP_LUNCH }).getByRole('checkbox').check();
  await reasonBox(page).fill('Cháu đi tiêm phòng buổi sáng, trưa vào ăn bán trú để học chiều');
  await send(page);
  await expectSent(page);
  const leave = (await leavesOf(parent.email))[0];
  await expect(card(page, leave.requestNumber)).toContainText('Buổi sáng');
  await expect(card(page, leave.requestNumber)).toContainText('Giữ suất ăn theo yêu cầu');
  expect((await lunchOf(parent.code, LATER))?.isActive).toBe(true);
});

/** The server refuses to keep the lunch of a request. */
async function expectKeepLunchRefused(parent: NewStudent, session: number, expected: string) {
  const api = await apiAs(parent.email);
  const answer = await api.post('/api/leaverequests', {
    data: { studentId: parent.id, startDate: LATER, endDate: LATER, session, keepLunchService: true, reason: 'Cháu đi khám buổi sáng' },
  });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toContain(expected);
  expect(await leavesOf(parent.email)).toHaveLength(0);
}
const MORNING = 1;
const FULL_DAY = 3;

test(title('TC_LEV_03'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await openForm(page, parent.email);
  await chooseDays(page, LATER);
  await page.getByRole('button', { name: 'Buổi sáng', exact: true }).click();
  differsFromWorkbook('The form does not offer the option without a lunch registration; the server refuses it with the message of the case.');
  await expect(page.getByText('Học sinh chưa đăng ký suất ăn bán trú trong các ngày xin nghỉ, nên không có tùy chọn giữ suất ăn.')).toBeVisible();
  await expect(page.getByText(KEEP_LUNCH)).toHaveCount(0);
  await expectKeepLunchRefused(parent, MORNING, 'Học sinh chưa đăng ký suất ăn bán trú trong các ngày xin nghỉ nên không thể chọn giữ suất ăn.');
});

test(title('TC_LEV_58'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await registerLunch(parent.id, [LATER]);
  await openForm(page, parent.email);
  await chooseDays(page, LATER);
  for (const session of ['Cả ngày', 'Buổi chiều']) {
    await page.getByRole('button', { name: session, exact: true }).click();
    await expect(page.getByText(KEEP_LUNCH), session).toHaveCount(0);
  }
  await expectKeepLunchRefused(parent, FULL_DAY, 'Tùy chọn giữ suất ăn bán trú chỉ áp dụng cho đơn nghỉ buổi sáng (trưa học sinh vào trường ăn để học buổi chiều).');
});

const REFUSED_REASONS = [
  { id: 'TC_LEV_04', reason: '', expected: 'Vui lòng nhập lý do xin nghỉ học.' },
  { id: 'TC_LEV_05', reason: 'Ốm ạ', expected: BAD_REASON },
  { id: 'TC_LEV_48', reason: `${SCRIPT_TEXT} nghỉ khám`, expected: "Lý do xin nghỉ học không được chứa thẻ HTML, ký tự '<', '>' hoặc mã kịch bản." },
];
for (const refused of REFUSED_REASONS) {
  test(title(refused.id), async ({ page }) => {
    const parent = await createParent({ classId: CLASS_1A.id });
    await openForm(page, parent.email);
    await chooseDays(page, LATER);
    await reasonBox(page).fill(refused.reason);
    await send(page);
    await expect(message(page, refused.expected)).toBeVisible();
    expect(await leavesOf(parent.email)).toHaveLength(0);
  });
}

test(title('TC_LEV_07'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await openForm(page, parent.email);
  await chooseDays(page, LATER);
  await reasonBox(page).fill('a'.repeat(500));
  await reasonBox(page).press('End');
  await reasonBox(page).pressSequentially('a');
  expect((await reasonBox(page).inputValue()).length).toBe(500);
  differsFromWorkbook('The box stops at 500 characters, so the message cannot come up; the server refuses 501 characters with it.');
  const api = await apiAs(parent.email);
  const answer = await api.post('/api/leaverequests', { data: { studentId: parent.id, startDate: LATER, endDate: LATER, session: FULL_DAY, reason: 'a'.repeat(501) } });
  expect(answer.status()).toBe(400);
  expect(await answer.text()).toContain('từ 5 đến 500 ký tự');
});

test(title('TC_LEV_06'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await openForm(page, parent.email);
  await chooseDays(page, LATER);
  await reasonBox(page).fill('Ốm ạ.');
  await send(page);
  await expectSent(page);
});

test(title('TC_LEV_08'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await openForm(page, parent.email);
  await fillDate(startBox(page), addDays(LATER, 1));
  differsFromWorkbook("The box 'Đến ngày' refuses an earlier day itself, so the message of the case cannot come up; the server refuses such dates.");
  await expectDateBoxRefusesRange(page, 'leave-end-date', shown(LATER), /^Ngày phải từ /);
  const api = await apiAs(parent.email);
  const answer = await api.post('/api/leaverequests', { data: { studentId: parent.id, startDate: addDays(LATER, 1), endDate: LATER, session: FULL_DAY, reason: 'Việc gia đình' } });
  expect(answer.ok()).toBeFalsy();
  expect(await leavesOf(parent.email)).toHaveLength(0);
});

test(title('TC_LEV_09'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  const yesterday = addDays(SCHOOL_DAY, -1);
  await openForm(page, parent.email);
  await expectDateBoxRefusesRange(page, 'leave-start-date', shown(yesterday), /^Ngày phải từ /);
  const api = await apiAs(parent.email);
  const answer = await api.post('/api/leaverequests', { data: { studentId: parent.id, startDate: yesterday, endDate: yesterday, session: FULL_DAY, reason: 'Bổ sung đơn nghỉ ốm hôm qua' } });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toMatch(/quá khứ/);
});

test(title('TC_LEV_10'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await registerLunch(parent.id, [SCHOOL_DAY]);
  await setSchoolClock(SCHOOL_DAY, '09:00:00');
  await openForm(page, parent.email);
  await chooseDays(page, SCHOOL_DAY);
  await reasonBox(page).fill('Cháu đau bụng đột xuất');
  await send(page);
  await expectSent(page);
  const leave = (await leavesOf(parent.email))[0];
  await expect(card(page, leave.requestNumber)).toContainText('Không hủy suất (sau 08h15 hoặc không đăng ký)');
  expect((await lunchOf(parent.code, SCHOOL_DAY))?.isActive, 'after the cutoff the lunch stays').toBe(true);
});

test(title('TC_LEV_11'), async ({ page }) => {
  await setSchoolClock('2027-06-14', '07:00:00');
  const parent = await createParent({ classId: CLASS_1A.id });
  await openForm(page, parent.email);
  await fillDate(startBox(page), '2027-06-30');
  await expectDateBoxRefusesRange(page, 'leave-end-date', '01/07/2027', /30\/06\/2027/);
  const api = await apiAs(parent.email);
  const answer = await api.post('/api/leaverequests', { data: { studentId: parent.id, startDate: '2027-06-30', endDate: '2027-07-02', session: FULL_DAY, reason: 'Về quê dài ngày' } });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toContain('30/06/2027');
});

test(title('TC_LEV_12'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  const saturday = '2027-01-16';
  await openForm(page, parent.email);
  await chooseDays(page, saturday, addDays(saturday, 1));
  await reasonBox(page).fill('Đi chơi cuối tuần');
  await expect(page.getByText('Ngày cuối tuần / nghỉ lễ:')).toBeVisible();
  await expect(page.getByText('Chỉ được chấp thuận nếu là ngày học bù theo lịch nhà trường.')).toBeVisible();
  await send(page);
  await expect(message(page, 'Khoảng ngày chọn không có ngày học nào theo lịch nhà trường. Vui lòng chọn ngày học hợp lệ.')).toBeVisible();
});

/** The dates of a range with this many school days by the school calendar. */
async function rangeOfSchoolDays(count: number): Promise<{ start: string; end: string }> {
  const start = '2027-03-01';
  const office = await apiAs('office1');
  const days = await dataOf(await office.get('/api/admin/calendar?schoolYearId=1&month=2027-03'));
  const calendar = new Map<string, boolean>();
  const LONGEST_RANGE = 59;
  for (const month of ['2027-03', '2027-04']) {
    const answer = month === '2027-03' ? days : await dataOf(await office.get(`/api/admin/calendar?schoolYearId=1&month=${month}`));
    for (const day of Array.isArray(answer) ? answer : answer.items ?? []) calendar.set(day.date.slice(0, 10), day.isSchoolDay);
  }
  let found = 0;
  for (let offset = 0; offset <= LONGEST_RANGE; offset++) {
    const day = addDays(start, offset);
    const isWeekday = addWeekdays(addDays(day, -1), 1) === day;
    if (calendar.get(day) ?? isWeekday) found += 1;
    if (found === count) return { start, end: day };
  }
  throw new Error(`No range of ${count} school days within ${LONGEST_RANGE} days.`);
}

test(title('TC_LEV_13'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  const range = await rangeOfSchoolDays(30);
  await openForm(page, parent.email);
  await chooseDays(page, range.start, range.end);
  await reasonBox(page).fill('Gia đình ra nước ngoài thăm thân');
  await expect(page.getByText('Nghỉ 30 ngày học:')).toBeVisible();
  await send(page);
  await expect(message(page, 'Đã gửi đơn nghỉ dài ngày! GVCN sẽ xác nhận và chuyển Ban Giám Hiệu phê duyệt.')).toBeVisible();
  await expect(card(page, (await leavesOf(parent.email))[0].requestNumber)).toContainText('Chờ GVCN chuyển BGH');
});

test(title('TC_LEV_14'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  const range = await rangeOfSchoolDays(31);
  await openForm(page, parent.email);
  await chooseDays(page, range.start, range.end);
  await reasonBox(page).fill('Gia đình ra nước ngoài thăm thân');
  await expect(page.getByText('Nghỉ 31 ngày học:')).toBeVisible();
  await send(page);
  await expect(message(page, 'Tổng số ngày học xin nghỉ không được vượt quá 30 ngày học.')).toBeVisible();
  expect(await leavesOf(parent.email)).toHaveLength(0);
});

test(title('TC_LEV_15'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await openForm(page, parent.email);
  const start = '2027-03-01';
  const sixtyFirstDay = '2027-04-30';
  await fillDate(startBox(page), start);
  differsFromWorkbook('The date box refuses the 61st day itself, so the message of the case cannot come up; the server refuses the days too.');
  await expectDateBoxRefusesRange(page, 'leave-end-date', shown(sixtyFirstDay), /^Ngày phải từ 01\/03\/2027 đến 29\/04\/2027/);
  const api = await apiAs(parent.email);
  const answer = await api.post('/api/leaverequests', { data: { studentId: parent.id, startDate: start, endDate: sixtyFirstDay, session: FULL_DAY, reason: 'Về quê dài ngày' } });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toContain('không được vượt quá 60 ngày lịch');
  expect(await leavesOf(parent.email)).toHaveLength(0);
});

test(title('TC_LEV_16'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await createLeave({ as: parent.email, code: parent.code, start: addDays(LATER, 1) });
  await openForm(page, parent.email);
  await chooseDays(page, LATER, addDays(LATER, 2));
  await reasonBox(page).fill('Về quê');
  await send(page);
  await expect(message(page, 'Học sinh đã có đơn xin nghỉ trùng khoảng thời gian này đang chờ duyệt hoặc đã duyệt.')).toBeVisible();
  expect(await leavesOf(parent.email)).toHaveLength(1);
});

test(title('TC_LEV_17'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await createLeave({ as: parent.email, code: parent.code, start: LATER });
  await openForm(page, parent.email);
  await chooseDays(page, addDays(LATER, 1));
  await reasonBox(page).fill('Tiếp tục nghỉ ốm');
  await send(page);
  await expectSent(page);
  expect(await leavesOf(parent.email)).toHaveLength(2);
});

// ---- Attachments ----

const KILOBYTE = 1024;
const MEGABYTE = 1024 * KILOBYTE;
const REMOVE_FILE = 'Xóa ảnh / tệp này';
function pdf(name: string, bytes: number): UploadFile {
  return { name, mimeType: 'application/pdf', buffer: fileBuffer('a.pdf', bytes) };
}
const attach = (page: Page, files: UploadFile | UploadFile[]) => page.locator('#leave-file-input').setInputFiles(files);

test(title('TC_LEV_18'), async ({ page }) => {
  await openForm(page, (await createParent({ classId: CLASS_1A.id })).email);
  const files: UploadFile[] = [
    pdf('giay_kham.pdf', 300 * KILOBYTE),
    { name: 'anh_toa_thuoc.jpg', mimeType: 'image/jpeg', buffer: fileBuffer('a.jpg', MEGABYTE) },
    { name: 'don_xin_phep.png', mimeType: 'image/png', buffer: fileBuffer('a.png', 2 * MEGABYTE) },
  ];
  for (const file of files) {
    await attach(page, file);
    await expect(message(page, `Đã tải lên: ${file.name}`)).toBeVisible();
  }
  await expect(page.getByTitle(REMOVE_FILE)).toHaveCount(3);
  await pressButton(page.getByTitle(REMOVE_FILE).first());
  await expect(page.getByTitle(REMOVE_FILE)).toHaveCount(2);
});

test(title('TC_LEV_19'), async ({ page }) => {
  await openForm(page, (await createParent({ classId: CLASS_1A.id })).email);
  await attach(page, pdf('scan_10mb.pdf', 10 * MEGABYTE));
  await expect(message(page, 'Đã tải lên: scan_10mb.pdf')).toBeVisible();
});

const REFUSED_FILES = [
  { id: 'TC_LEV_20', file: pdf('scan_benh_an.pdf', 12 * MEGABYTE), expected: 'Tệp "scan_benh_an.pdf" vượt quá giới hạn 10MB.' },
  {
    id: 'TC_LEV_21', file: { name: 'don_nghi.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('abc') },
    expected: 'Tệp "don_nghi.docx" không đúng định dạng! Chỉ chấp nhận tệp PDF, JPG hoặc PNG.',
  },
];
for (const refused of REFUSED_FILES) {
  test(title(refused.id), async ({ page }) => {
    await openForm(page, (await createParent({ classId: CLASS_1A.id })).email);
    await attach(page, refused.file);
    await expect(message(page, refused.expected)).toBeVisible();
    await expect(page.getByTitle(REMOVE_FILE)).toHaveCount(0);
  });
}

async function attachFive(page: Page) {
  for (let number = 1; number <= 5; number++) {
    await attach(page, pdf(`minh_chung_${number}.pdf`, KILOBYTE));
    await expect(page.getByTitle(REMOVE_FILE)).toHaveCount(number);
  }
}
test(title('TC_LEV_22'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await openForm(page, parent.email);
  await chooseDays(page, LATER);
  await reasonBox(page).fill('Cháu đi khám bệnh');
  await attachFive(page);
  await send(page);
  await expectSent(page);
  const own = card(page, (await leavesOf(parent.email))[0].requestNumber);
  await expect(own.getByRole('button', { name: /^Xem minh chứng \d$/ })).toHaveCount(5);
});
test(title('TC_LEV_23'), async ({ page }) => {
  await openForm(page, (await createParent({ classId: CLASS_1A.id })).email);
  await attachFive(page);
  await attach(page, pdf('minh_chung_6.pdf', KILOBYTE));
  await expect(message(page, 'Chỉ được đính kèm tối đa 5 tệp / ảnh minh chứng.')).toBeVisible();
  await expect(page.getByTitle(REMOVE_FILE)).toHaveCount(5);
});

// ---- Taking a waiting request back ----

test(title('TC_LEV_24'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  const leave = await createLeave({ as: parent.email, code: parent.code, start: LATER });
  await login(page, parent.email);
  await page.goto('/parent/leave-requests');
  const own = card(page, leave.requestNumber);
  await own.getByRole('button', { name: 'Hủy đơn này' }).click();
  await page.getByRole('button', { name: 'Giữ lại đơn' }).click();
  await expect(own).toContainText('Chờ GVCN duyệt');
  await own.getByRole('button', { name: 'Hủy đơn này' }).click();
  await expect(confirmDialog(page)).toContainText('Xác nhận hủy đơn xin nghỉ học');
  await page.getByRole('button', { name: 'Xác nhận hủy đơn' }).click();
  await expect(message(page, 'Đã hủy đơn thành công.')).toBeVisible();
  await expect(own).toContainText('Đã hủy');
  await createLeave({ as: parent.email, code: parent.code, start: LATER });
});

test(title('TC_LEV_61'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await registerLunch(parent.id, [TOMORROW]);
  const leave = await createLeave({ as: parent.email, code: parent.code, start: TOMORROW });
  expect((await lunchOf(parent.code, TOMORROW))?.isActive).toBe(false);
  await login(page, parent.email);
  await page.goto('/parent/leave-requests');
  await card(page, leave.requestNumber).getByRole('button', { name: 'Hủy đơn này' }).click();
  await page.getByRole('button', { name: 'Xác nhận hủy đơn' }).click();
  await expect(message(page, 'Đã hủy đơn thành công.')).toBeVisible();
  expect((await lunchOf(parent.code, TOMORROW))?.isActive, 'the lunch is back').toBe(true);
});

// ---- The Teacher's decision ----

type Sent = { parent: NewStudent; leave: { id: number; requestNumber: string } };
async function sentLeave(start = LATER, end = start, group: ClassOfTeacher = CLASS_1A): Promise<Sent> {
  const parent = await createParent({ classId: group.id });
  return { parent, leave: await createLeave({ as: parent.email, code: parent.code, start, end }) };
}
type Choice = 'approve' | 'reject' | 'moreInfo' | 'forward';
/** Decides through the API, as set-up of a later step. */
async function decideByApi(account: string, id: number, choice: Choice, notes = 'Ghi chú để kiểm thử') {
  const api = await apiAs(account);
  await dataOf(await api.put(`/api/leaverequests/${id}/review`, { data: {
    isApproved: choice === 'approve', isForwardToSchoolBoard: choice === 'forward', isRequestMoreInfo: choice === 'moreInfo', reviewerNotes: notes,
  } }));
}
async function openReview(page: Page, account: string, leave: Sent['leave']): Promise<Locator> {
  await login(page, account);
  await page.goto(`/teacher/leave-requests/${leave.id}`);
  const own = card(page, leave.requestNumber);
  await expect(own).toBeVisible();
  return own;
}
async function statusOf(sent: Sent): Promise<string> {
  return (await leavesOf(sent.parent.email)).find((leave) => leave.id === sent.leave.id)!.status;
}

test(title('TC_LEV_25'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await openForm(page, parent.email);
  await chooseDays(page, addDays(LATER, 2), addDays(LATER, 4));
  await reasonBox(page).fill('Gia đình có việc riêng');
  await expect(page.locator('body')).toContainText('Nghỉ 3 ngày học: GVCN trực tiếp xem xét và phê duyệt.');
  await send(page);
  await expectSent(page);
  const own = await openReview(page, 'teacher1', (await leavesOf(parent.email))[0]);
  await expect(own.getByRole('button', { name: 'Phê duyệt đơn' })).toBeVisible();
  await expect(own.getByRole('button', { name: /Chuyển Ban Giám Hiệu/ })).toHaveCount(0);
});

test(title('TC_LEV_26'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await openForm(page, parent.email);
  await chooseDays(page, LATER);
  await reasonBox(page).fill('Cháu đi khám bệnh');
  await attach(page, pdf('giay_kham.pdf', KILOBYTE));
  await expect(message(page, 'Đã tải lên: giay_kham.pdf')).toBeVisible();
  await send(page);
  await expectSent(page);
  const leave = (await leavesOf(parent.email))[0];
  await login(page, 'teacher1');
  await page.goto('/teacher/leave-requests');
  await expect(page.getByRole('button', { name: 'Chờ GVCN xử lý' })).toBeVisible();
  const own = await openReview(page, 'teacher1', leave);
  for (const text of ['Lớp 1A', 'Phụ huynh gửi:', 'Thời gian:', 'Buổi:', 'Bán trú:', 'Lý do phụ huynh trình bày:', 'Xem minh chứng của phụ huynh']) await expect(own).toContainText(text);
  for (const button of ['Từ chối', 'Yêu cầu bổ sung', 'Phê duyệt đơn']) await expect(own.getByRole('button', { name: button })).toBeVisible();
  await expect(own.getByRole('button', { name: /Chuyển Ban Giám Hiệu/ })).toHaveCount(0);
});

/** The Teacher approves the open request in the confirmation window. */
async function approve(page: Page, own: Locator) {
  await own.getByRole('button', { name: 'Phê duyệt đơn' }).click();
  await expect(confirmDialog(page)).toContainText('GVCN xác nhận phê duyệt');
  await page.getByRole('button', { name: 'Xác nhận phê duyệt' }).click();
}

for (const id of ['TC_LEV_27', 'TC_LEV_50']) {
  test(title(id), async ({ page }) => {
    const sent = await sentLeave();
    const own = await openReview(page, 'teacher1', sent.leave);
    await approve(page, own);
    await expect(message(page, 'GVCN đã phê duyệt đơn thành công!')).toBeVisible();
    expect(await statusOf(sent)).toBe('Approved');
    expect(await notificationsOf(sent.parent.email)).toContain('Đơn xin nghỉ/vắng học đã được chấp thuận.');
    if (id === 'TC_LEV_50') return;
    const entry = (await sheetEntries('teacher1', CLASS_1A.id, LATER)).find((student) => student.studentId === sent.parent.id)! as { recordId: number | null; suggestedStatus?: string };
    expect(entry.recordId, 'no record before the Teacher saves').toBeNull();
    expect(entry.suggestedStatus).toBe('ExcusedAbsence');
    await login(page, sent.parent.email);
    await page.goto('/parent/leave-requests');
    await expect(card(page, sent.leave.requestNumber)).toContainText('Đã phê duyệt');
    await expect(card(page, sent.leave.requestNumber)).toContainText('[GVCN phê duyệt]: GVCN đồng ý cho học sinh nghỉ học.');
  });
}

test(title('TC_LEV_28'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await registerLunch(parent.id, [LATER]);
  const leave = await createLeave({ as: parent.email, code: parent.code, start: LATER, session: MORNING, keepLunch: true });
  const own = await openReview(page, 'teacher1', leave);
  await expect(own).toContainText('Phụ huynh chọn GIỮ SUẤT ĂN');
  await approve(page, own);
  await expect(message(page, 'GVCN đã phê duyệt đơn thành công!')).toBeVisible();
  expect((await lunchOf(parent.code, LATER))?.isActive).toBe(true);
});

const askForMore = async (page: Page, own: Locator, text: string) => {
  await own.getByRole('button', { name: 'Yêu cầu bổ sung' }).click();
  await page.locator('#more-info-notes').fill(text);
  await pressButton(page.getByRole('button', { name: 'Gửi yêu cầu bổ sung' }));
};
const MEDICAL_NOTE = 'Vui lòng bổ sung giấy khám của bệnh viện';

test(title('TC_LEV_29'), async ({ page }) => {
  const sent = await sentLeave();
  await askForMore(page, await openReview(page, 'teacher1', sent.leave), MEDICAL_NOTE);
  await expect(message(page, 'Đã gửi yêu cầu bổ sung thông tin tới phụ huynh.')).toBeVisible();
  const own = await openReview(page, 'teacher1', sent.leave);
  await expect(own).toContainText('Chờ PH bổ sung');
  await expect(own).toContainText(`[GVCN yêu cầu bổ sung]: ${MEDICAL_NOTE}`);
  expect(await notificationsOf(sent.parent.email)).toContain('Đơn xin nghỉ học cần bổ sung thông tin');
});

test(title('TC_LEV_30'), async ({ page }) => {
  const sent = await sentLeave();
  await askForMore(page, await openReview(page, 'teacher1', sent.leave), 'Giấy');
  await expect(message(page, 'Nội dung yêu cầu bổ sung bắt buộc từ 5 đến 500 ký tự.')).toBeVisible();
  expect(await statusOf(sent)).toBe('Submitted');
});

/** The parent opens a request that the Teacher returned for a medical paper. */
async function openReturned(page: Page): Promise<Sent> {
  const sent = await sentLeave();
  await decideByApi('teacher1', sent.leave.id, 'moreInfo', MEDICAL_NOTE);
  await login(page, sent.parent.email);
  await page.goto('/parent/leave-requests');
  await card(page, sent.leave.requestNumber).getByRole('button', { name: 'Bổ sung & Gửi lại' }).click();
  await expect(page.getByRole('dialog')).toContainText('Yêu cầu bổ sung từ nhà trường:');
  return sent;
}
const sendAgain = (page: Page) => pressButton(page.getByRole('button', { name: 'Cập nhật & Gửi lại', exact: true }));

test(title('TC_LEV_31'), async ({ page }) => {
  const sent = await openReturned(page);
  await attach(page, pdf('giay_kham_benh_vien.pdf', KILOBYTE));
  await expect(message(page, 'Đã tải lên: giay_kham_benh_vien.pdf')).toBeVisible();
  await sendAgain(page);
  await expect(message(page, 'Đã cập nhật và gửi lại đơn xin nghỉ học thành công.')).toBeVisible();
  await expect(card(page, sent.leave.requestNumber)).toContainText('Chờ GVCN duyệt');
  expect(await notificationsOf('teacher1')).toContain('Phụ huynh đã cập nhật đơn xin nghỉ học');
});

test(title('TC_LEV_32'), async ({ page }) => {
  const sent = await openReturned(page);
  await sendAgain(page);
  await expect(message(page, 'Đơn được yêu cầu bổ sung giấy khám / tệp minh chứng. Vui lòng đính kèm tệp trước khi gửi lại.')).toBeVisible();
  expect(await statusOf(sent)).toBe('NeedMoreInfo');
});

const reject = async (page: Page, own: Locator, button: string, reason: string) => {
  await own.getByRole('button', { name: button, exact: true }).click();
  await page.locator('#reject-reason').fill(reason);
  await pressButton(page.getByRole('button', { name: 'Xác nhận từ chối' }));
};
for (const refused of [{ id: 'TC_LEV_33', reason: '' }, { id: 'TC_LEV_34', reason: 'Khác' }]) {
  test(title(refused.id), async ({ page }) => {
    const sent = await sentLeave();
    await reject(page, await openReview(page, 'teacher1', sent.leave), 'Từ chối', refused.reason);
    await expect(message(page, 'Lý do từ chối bắt buộc từ 5 đến 500 ký tự.')).toBeVisible();
    expect(await statusOf(sent)).toBe('Submitted');
  });
}

test(title('TC_LEV_35'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await registerLunch(parent.id, [LATER]);
  const leave = await createLeave({ as: parent.email, code: parent.code, start: LATER });
  const reason = 'Tuần này có bài khảo sát chất lượng, đề nghị phụ huynh cho cháu đi học đầy đủ';
  await reject(page, await openReview(page, 'teacher1', leave), 'Từ chối', reason);
  await expect(message(page, 'Giáo viên đã từ chối đơn và gửi thông báo đến phụ huynh.')).toBeVisible();
  const own = await openReview(page, 'teacher1', leave);
  await expect(own).toContainText('Đã từ chối');
  await expect(own).toContainText(`[GVCN từ chối]: ${reason}`);
  const notices = await notificationsOf(parent.email);
  expect(notices).toContain('Đơn xin nghỉ/vắng học không được chấp thuận.');
  expect(notices).toContain(reason);
  expect((await lunchOf(parent.code, LATER))?.isActive, 'the lunch stays cancelled').toBe(false);
});

// ---- Long requests: Teacher, then School Board ----

const FOUR_DAYS_END = addDays(LATER, 3);
test(title('TC_LEV_36'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  await openForm(page, parent.email);
  await chooseDays(page, LATER, FOUR_DAYS_END);
  await reasonBox(page).fill('Gia đình về quê dự đám cưới người thân');
  await expect(page.locator('body')).toContainText('Nghỉ 4 ngày học: GVCN xác nhận & chuyển Ban Giám Hiệu duyệt.');
  await send(page);
  await expect(message(page, 'Đã gửi đơn nghỉ dài ngày! GVCN sẽ xác nhận và chuyển Ban Giám Hiệu phê duyệt.')).toBeVisible();
  await expect(card(page, (await leavesOf(parent.email))[0].requestNumber)).toContainText('Chờ GVCN chuyển BGH');
});

test(title('TC_LEV_37'), async ({ page }) => {
  note(test, 'deviation', 'A new class of grade 1 without a homeroom teacher is made through the API for the case.');
  const group = await createClass();
  const parent = await createParent({ classId: group.id });
  const leave = await createLeave({ as: parent.email, code: parent.code, start: LATER });
  await login(page, parent.email);
  await page.goto('/parent/leave-requests');
  await expect(card(page, leave.requestNumber)).toContainText('Chờ BGH duyệt (lớp chưa có GVCN)');
  await login(page, 'board1');
  await page.goto('/teacher/leave-requests');
  await expect(page.getByRole('button', { name: 'Chờ BGH duyệt' })).toBeVisible();
  const own = await openReview(page, 'board1', leave);
  await expect(own).toContainText('chưa có GVCN');
  await own.getByRole('button', { name: 'BGH Phê duyệt' }).click();
  await page.getByRole('button', { name: 'Xác nhận phê duyệt' }).click();
  await expect(message(page, 'Ban Giám Hiệu đã phê duyệt đơn thành công!')).toBeVisible();
});
test(title('TC_LEV_38'), async ({ page }) => {
  const sent = await sentLeave(LATER, FOUR_DAYS_END);
  const own = await openReview(page, 'teacher1', sent.leave);
  await expect(own).toContainText('4 ngày học');
  await own.getByRole('button', { name: 'Xác nhận & Chuyển Ban Giám Hiệu' }).click();
  await expect(page.getByRole('dialog')).toContainText('Đơn dài ngày');
  await page.locator('#forward-notes').fill(NOTE_FOR_BOARD);
  await page.getByRole('button', { name: 'Chuyển Ban Giám Hiệu', exact: true }).click();
  await expect(message(page, 'Đã xác nhận yêu cầu và chuyển lên Ban Giám Hiệu thành công!')).toBeVisible();
  const after = await openReview(page, 'teacher1', sent.leave);
  await expect(after).toContainText('Chờ BGH duyệt');
  await expect(after).toContainText(`[Ý kiến GVCN]: ${NOTE_FOR_BOARD}`);
  expect(await notificationsOf('board1')).toContain('Đơn nghỉ dài ngày cần duyệt (> 3 ngày học)');
  expect(await notificationsOf(sent.parent.email)).toContain('Đơn xin nghỉ học đã chuyển Ban Giám Hiệu');
});

/** A request of four school days that the Teacher forwarded to the School Board. */
async function forwardedLeave(): Promise<Sent> {
  const sent = await sentLeave(LATER, FOUR_DAYS_END);
  await decideByApi('teacher1', sent.leave.id, 'forward', NOTE_FOR_BOARD);
  return sent;
}

test(title('TC_LEV_39'), async ({ page }) => {
  const sent = await forwardedLeave();
  const own = await openReview(page, 'teacher1', sent.leave);
  await expect(own.getByRole('button', { name: /Phê duyệt|Từ chối/ })).toHaveCount(0);
  const teacher = await apiAs('teacher1');
  const answer = await teacher.put(`/api/leaverequests/${sent.leave.id}/review`, { data: { isApproved: true, reviewerNotes: 'Đồng ý' } });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toContain('Chỉ Ban Giám Hiệu mới có quyền phê duyệt hoặc từ chối đơn xin nghỉ trên 3 ngày học.');
});

test(title('TC_LEV_40'), async ({ page }) => {
  const sent = await forwardedLeave();
  const own = await openReview(page, 'board1', sent.leave);
  await own.getByRole('button', { name: 'BGH Phê duyệt' }).click();
  await expect(confirmDialog(page)).toContainText('Ban Giám Hiệu xác nhận phê duyệt');
  await page.getByRole('button', { name: 'Xác nhận phê duyệt' }).click();
  await expect(message(page, 'Ban Giám Hiệu đã phê duyệt đơn thành công!')).toBeVisible();
  const after = await openReview(page, 'board1', sent.leave);
  await expect(after).toContainText('Đã phê duyệt');
  await expect(after).toContainText('[BGH phê duyệt]: Ban Giám Hiệu đồng ý phê duyệt đơn xin nghỉ học.');
  expect(await notificationsOf(sent.parent.email)).toContain('Đơn xin nghỉ/vắng học đã được chấp thuận.');
  const entry = (await sheetEntries('teacher1', CLASS_1A.id, FOUR_DAYS_END)).find((student) => student.studentId === sent.parent.id)! as { suggestedStatus?: string };
  expect(entry.suggestedStatus).toBe('ExcusedAbsence');
});

test(title('TC_LEV_41'), async ({ page }) => {
  const sent = await forwardedLeave();
  const reason = 'Thời gian nghỉ trùng đợt kiểm tra định kỳ, đề nghị sắp xếp lại lịch';
  await reject(page, await openReview(page, 'board1', sent.leave), 'BGH Từ chối', reason);
  await expect(message(page, 'Ban Giám Hiệu đã từ chối đơn và gửi thông báo đến phụ huynh.')).toBeVisible();
  const after = await openReview(page, 'board1', sent.leave);
  await expect(after).toContainText('Đã từ chối');
  await expect(after).toContainText(`[BGH từ chối]: ${reason}`);
  const notices = await notificationsOf(sent.parent.email);
  expect(notices).toContain('Đơn xin nghỉ/vắng học không được chấp thuận.');
  expect(notices).toContain('Ban Giám Hiệu từ chối');
  expect(notices).toContain(reason);
});

test(title('TC_LEV_42'), async ({ page }) => {
  const sent = await forwardedLeave();
  await reject(page, await openReview(page, 'board1', sent.leave), 'BGH Từ chối', '');
  await expect(message(page, 'Lý do từ chối bắt buộc từ 5 đến 500 ký tự.')).toBeVisible();
  expect(await statusOf(sent)).toBe('UnderReview');
});

// ---- The parent's view of decided requests ----

test(title('TC_LEV_43'), async ({ page }) => {
  const day = await startFreeDay(CLASS_3A.id);
  const approved = await sentLeave(day, day, CLASS_3A);
  const waiting = await sentLeave(day, day, CLASS_3A);
  await decideByApi(CLASS_3A.teacher, approved.leave.id, 'approve');
  const teacher = await apiAs(CLASS_3A.teacher);
  const entries = [];
  for (const student of await sheetEntries(CLASS_3A.teacher, CLASS_3A.id, day)) {
    const suggested = (student as typeof student & { suggestedStatus: string }).suggestedStatus;
    entries.push({ studentId: student.studentId, status: suggested ?? 'Present', remarks: null });
  }
  await dataOf(await teacher.put(`/api/attendance/classes/${CLASS_3A.id}/sheet`, { data: { date: day, session: 'Morning', entries } }));
  for (const child of [{ sent: approved, expected: 'Vắng có phép' }, { sent: waiting, expected: /Vắng (K\.phép|không phép)/ }]) {
    await login(page, child.sent.parent.email);
    await page.goto('/parent/attendance');
    await page.locator('#month').fill(day.slice(0, 7));
    await expect(page.locator(`#att-row-${day}`)).toContainText(child.expected);
  }
});

test(title('TC_LEV_44'), async ({ page }) => {
  const sent = await forwardedLeave();
  await decideByApi('board1', sent.leave.id, 'approve', 'Đồng ý');
  await login(page, sent.parent.email);
  await page.goto('/parent/leave-requests');
  const own = card(page, sent.leave.requestNumber);
  for (const text of ['Lịch sử xử lý đơn:', 'Phụ huynh gửi đơn', 'GVCN chuyển Ban Giám Hiệu', 'Ban Giám Hiệu phê duyệt', 'Ý kiến phản hồi:', 'Bán trú:']) await expect(own, text).toContainText(text);
});

async function approvedLeave(day: string, withLunch = false): Promise<Sent> {
  const parent = await createParent({ classId: CLASS_1A.id });
  if (withLunch) await registerLunch(parent.id, [day]);
  const leave = await createLeave({ as: parent.email, code: parent.code, start: day });
  await decideByApi('teacher1', leave.id, 'approve');
  return { parent, leave };
}

test(title('TC_LEV_45'), async ({ page }) => {
  const sent = await approvedLeave(LATER);
  await login(page, sent.parent.email);
  await page.goto('/parent/leave-requests');
  const own = card(page, sent.leave.requestNumber);
  await expect(own.getByRole('button', { name: 'Thu hồi đơn đã duyệt' })).toBeVisible();
  await expect(own.getByRole('button', { name: 'Hủy đơn này' })).toHaveCount(0);
});

test(title('TC_LEV_46'), async ({ page }) => {
  const sent = await approvedLeave(TOMORROW, true);
  await login(page, sent.parent.email);
  await page.goto('/parent/leave-requests');
  await card(page, sent.leave.requestNumber).getByRole('button', { name: 'Thu hồi đơn đã duyệt' }).click();
  await expect(page.getByRole('dialog')).toContainText('Thu hồi đơn xin nghỉ đã duyệt');
  await page.locator('#withdraw-reason').fill('Cháu đã hết sốt');
  await page.getByRole('button', { name: 'Xác nhận thu hồi đơn' }).click();
  await expect(message(page, /[Tt]hu hồi đơn/)).toBeVisible();
  await expect(card(page, sent.leave.requestNumber)).toContainText('Đã thu hồi');
  expect((await lunchOf(sent.parent.code, TOMORROW))?.isActive, 'the lunch is back').toBe(true);
  expect(await notificationsOf('teacher1')).toContain('Phụ huynh đã thu hồi đơn nghỉ đã duyệt');
});

test(title('TC_LEV_47'), async ({ page }) => {
  const sent = await approvedLeave(TOMORROW);
  await setSchoolClock(addWeekdays(TOMORROW, 1), '09:00:00');
  await login(page, sent.parent.email);
  await page.goto('/parent/leave-requests');
  await expect(card(page, sent.leave.requestNumber)).toContainText('Đã phê duyệt');
  differsFromWorkbook("The button 'Thu hồi đơn đã duyệt' is not there for such a request; the refusal of the case is the answer of the server.");
  await expect(card(page, sent.leave.requestNumber).getByRole('button', { name: 'Thu hồi đơn đã duyệt' })).toHaveCount(0);
  const answer = await (await apiAs(sent.parent.email)).post(`/api/leaverequests/${sent.leave.id}/withdraw`, { data: { reason: 'Cháu đã hết sốt' } });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toContain('Tất cả các ngày trong đơn đã qua giờ chốt hoặc đã bị khóa, không thể thu hồi đơn đã duyệt.');
  expect(await statusOf(sent)).toBe('Approved');
});

test(title('TC_LEV_51'), async ({ page }) => {
  const sent = await sentLeave();
  await login(page, sent.parent.email);
  const bell = page.getByRole('button', { name: /^Thông báo, / });
  const before = Number(((await bell.getAttribute('aria-label')) ?? '').replace('Thông báo, ', '').replace(' chưa đọc', ''));
  await decideByApi('teacher1', sent.leave.id, 'approve');
  await page.reload();
  await expect(bell).toHaveAccessibleName(`Thông báo, ${before + 1} chưa đọc`);
  await bell.click();
  await expect(page.locator('.notif-dropdown')).toContainText('Đơn xin nghỉ/vắng học đã được chấp thuận.');
});

// ---- Who may see and decide ----

test(title('TC_LEV_52'), async ({ page }) => {
  const sent = await sentLeave();
  await login(page, 'teacher9@sawp.edu.vn');
  await page.goto(`/teacher/leave-requests/${sent.leave.id}`);
  await expect(page.locator('main')).toContainText('Không tìm thấy đơn xin nghỉ này');
  expect(await statusOf(sent)).toBe('Submitted');
});

test(title('TC_LEV_54'), async ({ page }) => {
  const sent = await sentLeave();
  await login(page, 'parent2');
  await page.goto('/parent/leave-requests');
  await expect(page.getByRole('button', { name: 'Gửi đơn xin nghỉ mới' }).first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('main')).not.toContainText(sent.leave.requestNumber);
  const other = await apiAs('parent2');
  expect([403, 404]).toContain((await other.get(`/api/leaverequests/${sent.leave.id}`)).status());
});

test(title('TC_LEV_55'), async ({ page, openAs }) => {
  const sent = await sentLeave();
  const first = await openReview(page, 'teacher1', sent.leave);
  const secondPage = await openAs('teacher1');
  await secondPage.goto(`/teacher/leave-requests/${sent.leave.id}`);
  const second = card(secondPage, sent.leave.requestNumber);
  await expect(second.getByRole('button', { name: 'Phê duyệt đơn' })).toBeVisible();
  await approve(page, first);
  await expect(message(page, 'GVCN đã phê duyệt đơn thành công!')).toBeVisible();
  await approve(secondPage, second);
  await expect(message(secondPage, 'Đơn đã được xử lý trước đó với trạng thái: Approved.')).toBeVisible();
});

for (const other of [{ id: 'TC_LEV_56', account: 'office1' }, { id: 'TC_LEV_57', account: 'admin' }]) {
  test(title(other.id), async ({ page }) => {
    await login(page, other.account);
    for (const entry of await sideMenu(page)) expect(entry).not.toMatch(/xin nghỉ/);
    await expectNoAccess(page, '/teacher/leave-requests');
  });
}
