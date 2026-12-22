// OVR-74 (no Jira key) – a leave request takes effect when it is sent (UC-22, UC-26, UC-27):
//   OVR74_01  the meal of the day is cancelled at submission; the Teacher's sheet shows Vắng không phép and a link
//   OVR74_02  the Teacher opens the request from the sheet on a phone; unsaved choices survive closing it and a reload
//   OVR74_03  the Teacher handles the request on its own page from the sheet, approves it, goes back: Vắng có phép
//   OVR74_04  the Parent's rules card is short points; the popup's phone calls, copies and opens Zalo
//   OVR74_05  the request button sits above the remark (both kept), on a phone card and in the desktop table; nothing on
//             the sheet scrolls sideways (phone 360 px, desktop 1280 px). A rejected request next to the contact note
//             button needs a second, overlapping request, so this spec does not cover that case.
//
// The spec moves the school clock (development endpoint /api/dev/clock) to 07:30 of the next school day, before the
// 08:15 cutoff and on a day whose sheet nobody has saved yet, and gives the real clock back at the end. Run it on its
// own (not in parallel with other specs). Set-up through the API: the Parent's request.
import { APIRequestContext, Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { login, note, showStudentOnSheet } from '../lib/ui';
import { API, apiAs } from '../lib/api';
import { addWeekdays, childId, createLeave, reviewLeave, today } from '../lib/data';

test.describe.configure({ mode: 'serial' });
// The Teacher takes attendance on a phone
test.use({ viewport: { width: 360, height: 640 } });

const CLASS_1A = 1;
const STUDENT = 'HS001';       // parent1's child in class 1A, homeroom Teacher teacher1
const OTHER_STUDENT = 'HS002'; // a classmate without a leave request
const BEFORE_CUTOFF = '07:30';

type Entry = { studentCode: string; fullName: string; recordId: number | null; status: string | null };

let schoolDay = '';
let leave: { id: number; requestNumber: string } | null = null;
let studentName = '';
let otherName = '';

async function setSchoolClock(api: APIRequestContext, day: string, time: string) {
  const res = await api.post(`${API}/api/dev/clock`, { data: { schoolTime: `${day}T${time}:00` } });
  expect(res.ok(), 'the API must run in Development to move its clock').toBeTruthy();
}

async function sheetEntries(api: APIRequestContext): Promise<{ isSchoolDay: boolean; entries: Entry[] }> {
  const body = await (await api.get(`/api/attendance/classes/${CLASS_1A}/sheet?date=${schoolDay}&session=1`)).json();
  return body.data;
}

async function openSheet(page: Page) {
  await page.goto(`/teacher/attendance?classId=${CLASS_1A}&date=${schoolDay}`);
  await expect(page.getByRole('radiogroup').first()).toBeVisible();
  await showStudentOnSheet(page, studentName);
}

const statusRadio = (page: Page, fullName: string, label: string) =>
  page.getByRole('radiogroup', { name: `Trạng thái của ${fullName}` }).getByRole('radio', { name: label });

/** Leave requests that still block their days: a new request on such a day is refused (MSG24). */
const ENDED_LEAVE_STATUSES = ['Rejected', 'Cancelled'];
/** How many weekdays ahead the spec looks for a free school day. */
const MAX_WEEKDAYS_AHEAD = 20;

/** True when STUDENT already has a waiting or approved leave request on the day (e.g. one of an earlier spec). */
async function hasLeaveOn(parent: APIRequestContext, day: string): Promise<boolean> {
  const studentId = await childId(parent, STUDENT);
  const body = await (await parent.get(`/api/leaverequests/my/paged?studentId=${studentId}&pageIndex=1&pageSize=100`)).json();
  const requests = body.data.items as { startDate: string; endDate: string; status: string }[];
  for (const request of requests) {
    const coversDay = request.startDate.slice(0, 10) <= day && day <= request.endDate.slice(0, 10);
    if (coversDay && !ENDED_LEAVE_STATUSES.includes(request.status)) return true;
  }
  return false;
}

test.beforeAll(async () => {
  const teacher = await apiAs('teacher1');
  const parentOfStudent = await apiAs('parent1');
  // The next school day whose morning sheet of 1A is still empty, without a leave request of the student, at 07:30.
  // Counted from today as it is now: the clock moves with every candidate
  const firstDay = today();
  for (let ahead = 1; ahead <= MAX_WEEKDAYS_AHEAD && schoolDay === ''; ahead++) {
    const candidate = addWeekdays(firstDay, ahead);
    if (await hasLeaveOn(parentOfStudent, candidate)) continue;
    await setSchoolClock(teacher, candidate, BEFORE_CUTOFF);
    schoolDay = candidate;
    const sheet = await sheetEntries(teacher);
    const nothingSaved = sheet.entries.every((e) => e.recordId === null);
    if (!sheet.isSchoolDay || !nothingSaved) schoolDay = '';
  }
  const sheet = await sheetEntries(teacher);
  studentName = sheet.entries.find((e) => e.studentCode === STUDENT)?.fullName ?? '';
  otherName = sheet.entries.find((e) => e.studentCode === OTHER_STUDENT)?.fullName ?? '';
});

test.afterAll(async () => {
  const parent = await apiAs('parent1');
  if (leave) {
    // Leaves nothing behind: an approved request is withdrawn (gives the meal back), a waiting one cancelled
    const withdrawn = await parent.post(`/api/leaverequests/${leave.id}/withdraw`, { data: { reason: 'Dọn dữ liệu kiểm thử' } });
    if (!withdrawn.ok()) await parent.post(`/api/leaverequests/${leave.id}/cancel`);
  }
  await parent.delete(`${API}/api/dev/clock`);
});

test('OVR74_01 sending a leave request cancels the meal and the sheet shows Vắng không phép with a link', async ({ page }) => {
  test.skip(schoolDay === '' || studentName === '' || otherName === '', 'needs a school day with an empty sheet of 1A, and HS001 and HS002 in 1A');
  note(test, 'clock', `school clock ${schoolDay} ${BEFORE_CUTOFF} (through /api/dev/clock)`);
  const parent = await apiAs('parent1');
  const studentId = await childId(parent, STUDENT);
  const schedule = async () =>
    ((await (await parent.get(`/api/lunch/student-schedule?studentId=${studentId}&month=${schoolDay.slice(0, 7)}`)).json()).data.days as
      { date: string; isRegistered: boolean; cancellationSource?: string }[]).find((d) => d.date.slice(0, 10) === schoolDay);
  // Set-up: the child eats at school that day (a registration through the Parent's API when there is none yet)
  if (!(await schedule())?.isRegistered) {
    await parent.post('/api/lunch/register-batch', { data: { studentId, dates: [schoolDay] } });
  }
  const lunchBefore = await schedule();

  leave = await createLeave({ code: STUDENT, start: schoolDay, session: 3, reason: 'Cháu sốt, nghỉ ở nhà' });

  if (lunchBefore?.isRegistered) {
    const lunchAfter = await schedule();
    expect(lunchAfter?.isRegistered, 'the meal is cancelled when the request is sent').toBe(false);
    expect(lunchAfter?.cancellationSource).toBe('Leave');
  } else {
    note(test, 'deviation', `${STUDENT} has no lunch on ${schoolDay}: the meal part is not checked`);
  }

  await login(page, 'teacher1');
  await openSheet(page);
  await expect(statusRadio(page, studentName, 'Vắng K.phép')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator(`[data-testid="leave-badge-${leave.id}"]:visible`)).toContainText('Phụ huynh xin nghỉ – Chưa xem xét');
  // Pre-filled is not saved: the sheet says so until the Teacher saves it
  await expect(page.getByTestId('attendance-not-saved')).toBeVisible();
});

test('OVR74_02 the Teacher opens the request on a phone and keeps the unsaved choices', async ({ page }) => {
  test.skip(leave === null, 'needs the request of OVR74_01');
  await login(page, 'teacher1');
  await openSheet(page);

  // An unsaved choice for another student
  await showStudentOnSheet(page, otherName);
  await statusRadio(page, otherName, 'Đi muộn').click();
  await expect(statusRadio(page, otherName, 'Đi muộn')).toHaveAttribute('aria-checked', 'true');

  // The quick link opens the request on the same page
  await showStudentOnSheet(page, studentName);
  await page.locator(`[data-testid="leave-badge-${leave!.id}"]:visible`).click();
  const view = page.getByTestId('leave-quick-view');
  await expect(view).toContainText('Cháu sốt, nghỉ ở nhà');
  await expect(view).toContainText(studentName);
  // The dialog closes with its X; it has no second close button
  await expect(view.getByRole('button', { name: 'Quay lại điểm danh' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Đóng hộp thoại' }).click();
  await expect(view).toBeHidden();
  await showStudentOnSheet(page, otherName);
  await expect(statusRadio(page, otherName, 'Đi muộn')).toHaveAttribute('aria-checked', 'true');

  // Leaving the page (or the phone reloading it) does not lose the choice either
  await page.reload();
  await expect(page.getByTestId('attendance-draft-restored')).toContainText('1 học sinh');
  await showStudentOnSheet(page, otherName);
  await expect(statusRadio(page, otherName, 'Đi muộn')).toHaveAttribute('aria-checked', 'true');
  await showStudentOnSheet(page, studentName);
  await expect(statusRadio(page, studentName, 'Vắng K.phép')).toHaveAttribute('aria-checked', 'true');
});

test('OVR74_03 the Teacher handles the request from the sheet, approves it and goes back to an updated sheet', async ({ page }) => {
  test.skip(leave === null, 'needs the request of OVR74_01');
  await login(page, 'teacher1');
  await openSheet(page);

  // From the sheet to the leave request page, the request at the top of the list
  await page.locator(`[data-testid="leave-badge-${leave!.id}"]:visible`).click();
  await page.getByRole('button', { name: 'Xử lý đơn' }).click();
  // The request on its own page: no status filters, a back button
  await expect(page).toHaveURL(new RegExp(`/teacher/leave-requests/${leave!.id}$`));
  await expect(page.getByRole('button', { name: 'Chờ GVCN xử lý' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: new RegExp(leave!.requestNumber) })).toBeVisible();
  const card = page.getByTestId(`leave-request-${leave!.id}`);
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: /Phê duyệt đơn/ }).click();
  await page.getByRole('button', { name: 'Xác nhận phê duyệt' }).click();
  await expect(card).toContainText('Đã phê duyệt');

  // Back to the sheet: it loads again and shows the approved request
  await page.goBack();
  await showStudentOnSheet(page, studentName);
  await expect(statusRadio(page, studentName, 'Vắng có phép')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator(`[data-testid="leave-badge-${leave!.id}"]:visible`)).toContainText('Phụ huynh xin nghỉ – Đã duyệt');
});

test('OVR74_04 the Parent reads short rules; the Teacher can copy the phone or open Zalo', async ({ page }) => {
  test.skip(leave === null, 'needs the request of OVR74_01');
  await login(page, 'parent1');
  await page.goto('/parent/leave-requests');
  const rules = page.getByTestId('leave-rules');
  await expect(rules.locator('li')).toHaveCount(5);
  await expect(rules).toContainText('Gửi đơn trước giờ chốt');

  await login(page, 'teacher1');
  await openSheet(page);
  await page.locator(`[data-testid="leave-badge-${leave!.id}"]:visible`).click();
  const phone = page.getByTestId('leave-quick-view').getByTestId('phone-contact');
  await expect(phone.getByRole('link', { name: /^Gọi / })).toHaveAttribute('href', /^tel:\d+$/);
  await expect(phone.getByRole('button', { name: /Sao chép số điện thoại/ })).toBeVisible();
  await expect(phone.getByRole('link', { name: /Nhắn Zalo/ })).toHaveAttribute('href', /^https:\/\/zalo\.me\/\d+$/);
  await expect(page.getByTestId('leave-quick-view')).not.toContainText('Điểm danh chưa lưu');
});

/** How far an element's content is wider than its box, in pixels (0 when nothing scrolls sideways). */
async function sidewaysOverflow(page: Page, selector: string): Promise<number> {
  return page.locator(selector).first().evaluate((element) => element.scrollWidth - element.clientWidth);
}

test('OVR74_05 the request button sits above the remark, on a phone and on a desktop, without scrolling sideways', async ({ page }) => {
  test.skip(leave === null, 'needs the request of OVR74_01');
  await login(page, 'teacher1');

  // Phone: the request, then the remark, in the student's card
  await openSheet(page);
  const card = page.locator('.roster-mobile-card').filter({ has: page.getByTestId(`leave-badge-${leave!.id}`) });
  await expect(card.getByTestId(`leave-badge-${leave!.id}`)).toBeVisible();
  await expect(card.getByRole('textbox', { name: `Ghi chú cho ${studentName}` })).toBeVisible();
  const badgeBox = await card.getByTestId(`leave-badge-${leave!.id}`).boundingBox();
  const remarkBox = await card.getByRole('textbox', { name: `Ghi chú cho ${studentName}` }).boundingBox();
  expect(remarkBox!.y, 'the remark is under the request').toBeGreaterThan(badgeBox!.y + badgeBox!.height - 1);
  expect(await card.evaluate((element) => element.scrollWidth - element.clientWidth), 'the card does not scroll sideways').toBeLessThanOrEqual(0);

  // Desktop 1280 px: the request above the remark in one cell; the table fits without scrolling sideways
  await page.setViewportSize({ width: 1280, height: 800 });
  await openSheet(page);
  const row = page.locator('.roster-table tbody tr').filter({ has: page.getByTestId(`leave-badge-${leave!.id}`) });
  await expect(row.getByTestId(`leave-badge-${leave!.id}`)).toBeVisible();
  await expect(row.getByRole('textbox', { name: `Ghi chú cho ${studentName}` })).toBeVisible();
  expect(await sidewaysOverflow(page, '.roster-desktop-wrap > div'), 'the table does not scroll sideways at 1280 px').toBeLessThanOrEqual(0);
});
