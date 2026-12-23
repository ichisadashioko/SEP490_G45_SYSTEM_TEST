// Workbook sheet "Day Boarding Workflow" (06_day_boarding_workflow.md): service days, registration and cancellation of
// lunches, the kitchen's daily count, the lock of a day, reports, dishes and weekly menus. Every case takes a service day of
// its own from March 2027 on and a disposable parent with a child of 1A, so cases never change each other's lunches.
import type { Download, Locator, Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { apiAs } from '../lib/api';
import { addDays, createLeave, notificationsOf } from '../lib/data';
import { expect, test } from '../lib/fixtures';
import { SCRIPT_TEXT, pressButton } from '../lib/input-probe';
import { chooseOption, login, note } from '../lib/ui';
import { CLASS_1A, lunchOf, registerLunch } from './attendance';
import { BEFORE_CUTOFF, SCHOOL_DAY, bodyRows, differsFromWorkbook, expectNoAccess, message, setSchoolClock, title } from './cases';
import { NewStudent, createParent, dataOf, newIdentity } from './people';

test.describe.configure({ timeout: 90_000 });
test.beforeEach(() => setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF));

const shown = (isoDate: string) => isoDate.split('-').reverse().join('/');
const USUAL_CUTOFF = '08:15';
const PAST_CUTOFF = 'Đã quá thời hạn đăng ký hoặc hủy ăn trưa cho ngày này.';

type ServiceDay = { date: string; isServing: boolean; cutoffTime: string; isLocked: boolean; remarks?: string };
/** The days that cases of this worker already took. */
const takenDays: string[] = [];

/** Serving, unlocked days with the usual cutoff and without any lunch, one after another in the same week, from March 2027 on. */
async function freeServiceDays(count = 1): Promise<string[]> {
  const kitchen = await apiAs('kitchen1');
  const days: ServiceDay[] = await dataOf(await kitchen.get('/api/lunch/service-days?from=2027-03-01&to=2027-05-28'));
  let found: string[] = [];
  for (const day of days) {
    const date = day.date.slice(0, 10);
    const isUsual = day.isServing && !day.isLocked && day.cutoffTime.startsWith(USUAL_CUTOFF);
    if (!isUsual || takenDays.includes(date)) continue;
    const board = await dataOf(await kitchen.get(`/api/lunch/live-board?date=${date}`));
    if (board.studentMeals.length > 0) continue;
    const isNextDay = found.length > 0 && addDays(found[found.length - 1], 1) === date;
    found = isNextDay ? [...found, date] : [date];
    if (found.length === count) {
      takenDays.push(...found);
      return found;
    }
  }
  throw new Error(`No ${count} free service days in a row on this database copy.`);
}
async function serviceDay(date: string): Promise<ServiceDay> {
  const kitchen = await apiAs('kitchen1');
  const days: ServiceDay[] = await dataOf(await kitchen.get(`/api/lunch/service-days?from=${date}&to=${date}`));
  return days[0];
}
async function setServiceDay(date: string, isServing: boolean, cutoffTime = USUAL_CUTOFF, remarks?: string) {
  const kitchen = await apiAs('kitchen1');
  await dataOf(await kitchen.put('/api/lunch/service-days', { data: { dates: [date], isServing, cutoffTime, remarks } }));
}
async function lockByApi(date: string) {
  const kitchen = await apiAs('kitchen1');
  await dataOf(await kitchen.post('/api/lunch/lock-day', { data: { date, notes: 'Chốt để kiểm thử' } }));
}

// ---- The kitchen's screen ----

type Tab = 'summary' | 'students' | 'logs' | 'report';
async function openBoard(page: Page, date: string | null, tab: Tab = 'summary') {
  await login(page, 'kitchen1');
  await page.goto(`/service/headcount?tab=${tab}`);
  const box = page.getByLabel('Chọn ngày xem suất ăn');
  await expect(box).toBeVisible();
  if (date === null) return;
  await box.fill(date);
  await expect(box).toHaveValue(date);
  await page.waitForLoadState('networkidle');
}
const cutoffBox = (page: Page) => page.locator('#cfg-cutoff');
async function openConfiguration(page: Page, date: string) {
  await openBoard(page, date);
  await page.getByRole('button', { name: 'Cấu hình ngày' }).click();
  await expect(page.getByRole('dialog')).toContainText('Cấu hình Ngày Phục Vụ Bán Trú');
}
const saveConfiguration = (page: Page) => pressButton(page.getByRole('button', { name: 'Lưu cấu hình phục vụ' }));
const chooseNoService = (page: Page) => page.getByRole('dialog').getByRole('button', { name: /^(Nghỉ phục vụ|Tạm nghỉ phục vụ)/ }).click();
const CONFIGURED = /cấu hình ngày phục vụ|Đã lưu|thành công/;

test(title('TC_BDS_01'), async ({ page }) => {
  note(test, 'deviation', 'The weekly menu is made through the API.');
  const week = await freeServiceDays(5);
  const menu = await createMenu();
  await openConfiguration(page, week[0]);
  await cutoffBox(page).fill('08:15');
  await chooseOption(page, page.locator('#cfg-template-select'), new RegExp(menu.name));
  await expect(page.getByRole('dialog')).toContainText(menu.dishName);
  await page.getByRole('dialog').getByText('Áp dụng cho toàn bộ tuần học đang chọn').click();
  await saveConfiguration(page);
  differsFromWorkbook("With a weekly menu the message reads 'Đã áp dụng thực đơn tuần cho N ngày học'.");
  await expect(message(page, /Đã áp dụng thực đơn tuần cho \d+ ngày học/)).toBeVisible();
  for (const date of week) {
    const day = await serviceDay(date);
    expect(day.isServing, date).toBe(true);
    expect(day.cutoffTime, date).toContain('08:15');
  }
});

for (const accepted of [{ id: 'TC_BDS_02', time: '06:00' }, { id: 'TC_BDS_04', time: '11:00' }]) {
  test(title(accepted.id), async ({ page }) => {
    const [date] = await freeServiceDays();
    await openConfiguration(page, date);
    await cutoffBox(page).fill(accepted.time);
    await saveConfiguration(page);
    await expect(message(page, CONFIGURED)).toBeVisible();
    await expect(page.getByText(`Hạn hủy suất: ${accepted.time.replace(':', 'h')}`)).toBeVisible();
    await setServiceDay(date, true);
  });
}
for (const refused of [{ id: 'TC_BDS_03', time: '05:59' }, { id: 'TC_BDS_05', time: '11:01' }]) {
  test(title(refused.id), async ({ page }) => {
    const [date] = await freeServiceDays();
    await openConfiguration(page, date);
    await cutoffBox(page).fill(refused.time);
    await saveConfiguration(page);
    await expect(message(page, 'Giờ chốt suất ăn phải nằm trong khoảng 06:00 đến 11:00 (trước giờ ăn trưa).')).toBeVisible();
    expect((await serviceDay(date)).cutoffTime).toContain(USUAL_CUTOFF);
  });
}

test(title('TC_BDS_06'), async ({ page }) => {
  const [date] = await freeServiceDays();
  await openConfiguration(page, date);
  await chooseNoService(page);
  await page.locator('#cfg-remarks').fill('a'.repeat(250));
  await saveConfiguration(page);
  await expect(message(page, CONFIGURED)).toBeVisible();
  await expect(page.getByText('Đóng dịch vụ ngày')).toBeVisible();
  expect((await serviceDay(date)).remarks).toContain('a'.repeat(250));
  await setServiceDay(date, true);
});

test(title('TC_BDS_07'), async ({ page }) => {
  const [date] = await freeServiceDays();
  await openConfiguration(page, date);
  await chooseNoService(page);
  const reason = page.locator('#cfg-remarks');
  await reason.fill('a'.repeat(250));
  await reason.press('End');
  await reason.pressSequentially('a');
  expect((await reason.inputValue()).length).toBe(250);
  differsFromWorkbook('The box stops at 250 characters, so the message cannot come up; the server refuses 251 characters with it.');
  const kitchen = await apiAs('kitchen1');
  const answer = await kitchen.put('/api/lunch/service-days', { data: { dates: [date], isServing: false, cutoffTime: USUAL_CUTOFF, remarks: 'a'.repeat(251) } });
  expect(answer.status()).toBe(400);
  expect(await answer.text()).toContain('Ghi chú / thực đơn không được vượt quá 250 ký tự.');
  expect((await serviceDay(date)).isServing).toBe(true);
});

test(title('TC_BDS_08'), async ({ page }) => {
  const [date] = await freeServiceDays();
  const parent = await createParent({ classId: CLASS_1A.id });
  await openConfiguration(page, date);
  await chooseNoService(page);
  await page.locator('#cfg-remarks').fill('Nghỉ lễ Ngày Nhà giáo Việt Nam');
  await saveConfiguration(page);
  await expect(message(page, CONFIGURED)).toBeVisible();
  await expect(page.getByText('Đóng dịch vụ ngày')).toBeVisible();
  const api = await apiAs(parent.email);
  const answer = await api.post('/api/lunch/register-batch', { data: { studentId: parent.id, dates: [date] } });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toMatch(/không khả dụng cho ngày đã chọn|không phục vụ ăn trưa/);
  await setServiceDay(date, true);
});

test(title('TC_BDS_09'), async ({ page }) => {
  const [date] = await freeServiceDays();
  const parent = await createParent({ classId: CLASS_1A.id });
  const second = await createParent({ classId: CLASS_1A.id });
  for (const student of [parent, second]) await registerLunch(student.id, [date]);
  await openConfiguration(page, date);
  await chooseNoService(page);
  await page.locator('#cfg-remarks').fill('Nghỉ đột xuất do mất điện');
  await saveConfiguration(page);
  await expect(message(page, 'tự động hủy 2 suất ăn đã đăng ký.')).toBeVisible();
  expect((await lunchOf(parent.code, date))?.isActive ?? false).toBe(false);
  expect(await notificationsOf(parent.email)).toContain('Thông báo hủy suất ăn do đóng ngày phục vụ');
  await setServiceDay(date, true);
});

/** A free service day that the kitchen has locked; the school clock stands at that day. */
async function lockedDay(time = '08:30:00'): Promise<string> {
  const [date] = await freeServiceDays();
  await setSchoolClock(date, time);
  await lockByApi(date);
  return date;
}

test(title('TC_BDS_10'), async ({ page }) => {
  const date = await lockedDay();
  await openConfiguration(page, date);
  await cutoffBox(page).fill('09:00');
  await saveConfiguration(page);
  await expect(message(page, /đã chốt sổ bán trú\. Vui lòng mở khóa trước khi thay đổi cấu hình\./)).toBeVisible();
});

// ---- The parent's screen ----

async function openLunch(page: Page, parent: NewStudent, date: string) {
  await login(page, parent.email);
  await page.goto(`/parent/lunch?studentId=${parent.id}&month=${date.slice(0, 7)}`);
  await expect(page.locator('#parent-lunch-month')).toHaveValue(date.slice(0, 7));
  await expect(page.getByText('NGÀY NHÀ TRƯỜNG PHỤC VỤ')).toBeVisible();
}
/** The box of a day in the month calendar: its first line is the day number alone. */
function calendarDay(page: Page, date: string): Locator {
  const dayNumber = String(Number(date.slice(8, 10)));
  const number = page.locator('main span', { hasText: new RegExp(`^${dayNumber}$`) }).filter({ visible: true });
  // span (number) > div (left part of the top line) > div (top line) > the box
  return number.locator('xpath=../../..').filter({ hasText: /Nghỉ|Đăng ký|Đã đăng ký|Đang chọn|Đã hủy|Đã khóa/ }).first();
}
async function register(page: Page, dates: string[]) {
  for (const date of dates) await calendarDay(page, date).click();
  await page.getByRole('button', { name: `Đăng ký ngay (${dates.length} ngày)` }).click();
}
const confirmRegistration = (page: Page) => page.getByRole('dialog').getByRole('button', { name: /^Xác nhận đăng ký \(\d+ ngày\)$/ }).click();
/** The line of a day in the list of registered and cancelled days. */
const listedDay = (page: Page, date: string) => bodyRows(page).filter({ hasText: shown(date) });

test(title('TC_BDS_11'), async ({ page }) => {
  const [date] = await freeServiceDays();
  await openLunch(page, await createParent({ classId: CLASS_1A.id }), date);
  const content = page.locator('main');
  for (const text of ['NGÀY NHÀ TRƯỜNG PHỤC VỤ', 'ĐÃ ĐĂNG KÝ CÒN HIỆU LỰC', 'SUẤT ĐÃ HỦY TRONG THÁNG']) await expect(content).toContainText(text);
  await expect(calendarDay(page, date)).toContainText('+ Đăng ký');
  await expect(calendarDay(page, date)).toContainText(USUAL_CUTOFF);
  // A Sunday of the month is a day without lunch
  let sunday = `${date.slice(0, 7)}-01`;
  while (new Date(`${sunday}T00:00:00Z`).getUTCDay() !== 0) sunday = addDays(sunday, 1);
  await expect(calendarDay(page, sunday)).toContainText('Nghỉ');
});

test(title('TC_BDS_12'), async ({ page }) => {
  const days = await freeServiceDays(5);
  const parent = await createParent({ classId: CLASS_1A.id });
  await openLunch(page, parent, days[0]);
  const isOneMonth = days[0].slice(0, 7) === days[4].slice(0, 7);
  test.skip(!isOneMonth, 'the five free days are in two months');
  await register(page, days);
  const window = page.getByRole('dialog').filter({ hasText: 'Xác nhận Đăng ký Bán trú' });
  await expect(window).toContainText('một suất ăn chung cho tất cả học sinh');
  await expect(window).toContainText('Lưu ý mốc thay đổi suất ăn:');
  await confirmRegistration(page);
  await expect(message(page, 'Đăng ký ăn trưa thành công. (5 ngày)')).toBeVisible();
  for (const date of days) await expect(calendarDay(page, date)).toContainText('Đã đăng ký');
  expect(await notificationsOf(parent.email)).toContain('Xác nhận đăng ký bán trú');
  expect(await notificationsOf('kitchen1')).toContain('Phụ huynh đăng ký bán trú cho học sinh');
});

test(title('TC_BDS_13'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1A.id });
  // A month that no other case takes days of
  const month = '2027-06-01';
  await openLunch(page, parent, month);
  const all = page.getByRole('button', { name: /^Chọn tất cả ngày còn mở \(\d+\)$/ });
  const count = Number(/\d+/.exec(await all.innerText())![0]);
  expect(count).toBeGreaterThan(0);
  await all.click();
  await page.getByRole('button', { name: `Đăng ký ngay (${count} ngày)` }).click();
  await confirmRegistration(page);
  await expect(message(page, `Đăng ký ăn trưa thành công. (${count} ngày)`)).toBeVisible();
  differsFromWorkbook('When no open day is left the button is switched off, so the message of the case cannot come up.');
  await expect(page.getByRole('button', { name: 'Chọn tất cả ngày còn mở (0)' })).toBeDisabled();
});

test(title('TC_BDS_20'), async ({ page }) => {
  const [date] = await freeServiceDays();
  await setServiceDay(date, false, USUAL_CUTOFF, 'Nghỉ bếp');
  await openLunch(page, await createParent({ classId: CLASS_1A.id }), date);
  await expect(calendarDay(page, date)).toContainText('Nghỉ');
  await calendarDay(page, date).click();
  await expect(page.getByRole('button', { name: /^Đăng ký ngay/ })).toHaveCount(0);
  await setServiceDay(date, true);
});

/** A day after its cutoff: it cannot be chosen on the page, and the server refuses it. */
async function expectTooLate(page: Page, parent: NewStudent, date: string, expected: RegExp) {
  await openLunch(page, parent, date);
  await expect(calendarDay(page, date)).toContainText('Đã khóa');
  await calendarDay(page, date).click();
  await expect(page.getByRole('button', { name: /^Đăng ký ngay/ })).toHaveCount(0);
  const api = await apiAs(parent.email);
  const answer = await api.post('/api/lunch/register-batch', { data: { studentId: parent.id, dates: [date] } });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toMatch(expected);
}

test(title('TC_BDS_21'), async ({ page }) => {
  const [date] = await freeServiceDays();
  const parent = await createParent({ classId: CLASS_1A.id });
  await openConfiguration(page, date);
  await cutoffBox(page).fill('07:30');
  await saveConfiguration(page);
  await expect(message(page, CONFIGURED)).toBeVisible();
  await setSchoolClock(date, '07:45:00');
  await expectTooLate(page, parent, date, new RegExp(`Đã quá thời hạn đăng ký \\(07:30\\) cho ngày ${shown(date)}\\.`));
});

test(title('TC_BDS_22'), async ({ page }) => {
  const [date] = await freeServiceDays();
  const parent = await createParent({ classId: CLASS_1A.id });
  await setSchoolClock(date, '09:00:00');
  await expectTooLate(page, parent, date, /Đã quá thời hạn đăng ký/);
});

test(title('TC_BDS_23'), async ({ page }) => {
  const [date] = await freeServiceDays();
  const parent = await createParent({ classId: CLASS_1A.id });
  const leave = await createLeave({ as: parent.email, code: parent.code, start: date });
  const teacher = await apiAs(CLASS_1A.teacher);
  await dataOf(await teacher.put(`/api/leaverequests/${leave.id}/review`, { data: { isApproved: true, status: 'Approved', reviewerNotes: 'Đồng ý' } }));
  await openLunch(page, parent, date);
  await expect(calendarDay(page, date)).toContainText('Nghỉ học (đã duyệt)');
  await calendarDay(page, date).click();
  await expect(message(page, 'Ngày này học sinh đang có đơn xin nghỉ đã được phê duyệt. Vui lòng thu hồi đơn xin nghỉ trước khi đăng ký lại suất ăn.')).toBeVisible();
  expect(await lunchOf(parent.code, date)).toBeUndefined();
});

/** The parent opens the cancellation window of a registered day. */
async function openCancellation(page: Page): Promise<{ parent: NewStudent; date: string }> {
  const [date] = await freeServiceDays();
  const parent = await createParent({ classId: CLASS_1A.id });
  await registerLunch(parent.id, [date]);
  await openLunch(page, parent, date);
  await listedDay(page, date).getByRole('button', { name: 'Hủy đăng ký' }).click();
  await expect(page.getByRole('dialog')).toContainText('Hủy đăng ký suất ăn bán trú');
  return { parent, date };
}

test(title('TC_BDS_25'), async ({ page }) => {
  const { parent, date } = await openCancellation(page);
  await page.locator('#cancel-lunch-reason').fill('Cháu đi khám răng buổi trưa');
  await page.getByRole('button', { name: 'Xác nhận hủy suất ăn' }).click();
  await expect(message(page, 'Đã hủy đăng ký ăn trưa.')).toBeVisible();
  await expect(listedDay(page, date)).toContainText('Phụ huynh hủy trực tiếp');
  await expect(listedDay(page, date).getByRole('button', { name: 'Đăng ký lại' })).toBeVisible();
  expect(await notificationsOf(parent.email)).toContain('Đã hủy đăng ký suất ăn bán trú');
  await openBoard(page, date, 'logs');
  await expect(bodyRows(page).filter({ hasText: parent.code })).toContainText('Phụ huynh báo hủy');
});

test(title('TC_BDS_26'), async ({ page }) => {
  const { parent, date } = await openCancellation(page);
  const reason = page.locator('#cancel-lunch-reason');
  await reason.fill('a'.repeat(300));
  await reason.press('End');
  await reason.pressSequentially('a');
  expect((await reason.inputValue()).length).toBe(300);
  differsFromWorkbook('The box stops at 300 characters, so the message cannot come up; the server refuses 301 characters with it.');
  const api = await apiAs(parent.email);
  const answer = await api.post('/api/lunch/cancel', { data: { studentId: parent.id, date, reason: 'a'.repeat(301) } });
  expect(answer.status()).toBe(400);
  expect(await answer.text()).toContain('Lý do hủy suất ăn không được vượt quá 300 ký tự.');
  expect((await lunchOf(parent.code, date))?.isActive).toBe(true);
});

/** The page offers no cancellation of the day and the server refuses it. */
async function expectNoCancellation(page: Page, parent: NewStudent, date: string) {
  await openLunch(page, parent, date);
  await expect(listedDay(page, date)).toContainText(/Đã qua hạn|Đã khóa/);
  await expect(listedDay(page, date).getByRole('button', { name: 'Hủy đăng ký' })).toHaveCount(0);
  const api = await apiAs(parent.email);
  const answer = await api.post('/api/lunch/cancel', { data: { studentId: parent.id, date, reason: 'Cháu ốm' } });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toContain(PAST_CUTOFF);
  expect((await lunchOf(parent.code, date))?.isActive).toBe(true);
}

test(title('TC_BDS_27'), async ({ page }) => {
  const [date] = await freeServiceDays();
  const parent = await createParent({ classId: CLASS_1A.id });
  await registerLunch(parent.id, [date]);
  await setSchoolClock(date, '09:00:00');
  await expectNoCancellation(page, parent, date);
});

async function cancelByApi(parent: NewStudent, date: string) {
  const api = await apiAs(parent.email);
  await dataOf(await api.post('/api/lunch/cancel', { data: { studentId: parent.id, date, reason: 'Cháu đi khám răng' } }));
}

test(title('TC_BDS_29'), async ({ page }) => {
  const [date] = await freeServiceDays();
  const parent = await createParent({ classId: CLASS_1A.id });
  await registerLunch(parent.id, [date]);
  await cancelByApi(parent, date);
  await openLunch(page, parent, date);
  await listedDay(page, date).getByRole('button', { name: 'Đăng ký lại' }).click();
  await confirmRegistration(page);
  await expect(message(page, 'Đăng ký ăn trưa thành công. (1 ngày)')).toBeVisible();
  const kitchen = await apiAs('kitchen1');
  const board = await dataOf(await kitchen.get(`/api/lunch/live-board?date=${date}`));
  expect(board.studentMeals.filter((meal: { studentCode: string }) => meal.studentCode === parent.code)).toHaveLength(1);
});

test(title('TC_BDS_87'), async ({ page }) => {
  const days = await freeServiceDays(2);
  test.skip(days[0].slice(0, 7) !== days[1].slice(0, 7), 'the two free days are in two months');
  await openLunch(page, await createParent({ classId: CLASS_1A.id }), days[0]);
  await register(page, days);
  const window = page.getByRole('dialog').filter({ hasText: 'Xác nhận Đăng ký Bán trú' });
  await expect(window).toContainText('một suất ăn chung cho tất cả học sinh');
  await expect(window).toContainText('Lưu ý mốc thay đổi suất ăn:');
  await expect(window.locator('select, textarea, input, [role="combobox"]')).toHaveCount(0);
  await expect(window.getByRole('button', { name: 'Xác nhận đăng ký (2 ngày)' })).toBeVisible();
});

// ---- The kitchen's daily lists ----

type BusyDay = { date: string; eating: NewStudent; cancelled: NewStudent };
/** A service day with one lunch that stays and one that the parent cancelled. */
async function busyDay(): Promise<BusyDay> {
  const [date] = await freeServiceDays();
  const eating = await createParent({ classId: CLASS_1A.id });
  const cancelled = await createParent({ classId: CLASS_1A.id });
  for (const parent of [eating, cancelled]) await registerLunch(parent.id, [date]);
  await cancelByApi(cancelled, date);
  return { date, eating, cancelled };
}
const chooseStatus = (page: Page, name: string) => chooseOption(page, page.getByRole('combobox').filter({ hasText: /Đang còn hiệu lực|Đã hủy trong ngày|Tất cả bản ghi/ }), name);

test(title('TC_BDS_30'), async ({ page }) => {
  const day = await busyDay();
  await openBoard(page, day.date, 'students');
  for (const column of ['Mã HS', 'Họ và tên học sinh', 'Lớp', 'Khay ăn', 'Trạng thái', 'Ghi chú / Lý do hủy']) await expect(page.locator('th', { hasText: column }).first()).toBeVisible();
  await expect(page.locator('th').filter({ hasText: /[Dd]ị ứng|[Cc]hế độ ăn/ })).toHaveCount(0);
  await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Tất cả các lớp' }), /1A/);
  await expect(bodyRows(page)).toHaveCount(1);
  await expect(bodyRows(page)).toContainText(day.eating.code);
  await chooseStatus(page, 'Đã hủy trong ngày');
  await expect(bodyRows(page)).toContainText(day.cancelled.code);
  await chooseStatus(page, 'Tất cả bản ghi đăng ký');
  await expect(bodyRows(page)).toHaveCount(2);
  await page.getByPlaceholder('Tìm tên hoặc mã học sinh...').fill(day.eating.code);
  await expect(bodyRows(page)).toHaveCount(1);
});

test(title('TC_BDS_31'), async ({ page }) => {
  const day = await busyDay();
  const third = await createParent({ classId: CLASS_1A.id });
  await registerLunch(third.id, [day.date]);
  await createLeave({ as: third.email, code: third.code, start: day.date });
  await openBoard(page, day.date);
  const cells = await bodyRows(page).filter({ hasText: 'Lớp 1A' }).locator('td').allInnerTexts();
  // The columns are: class, grade, registered, cancelled, to cook
  expect([Number(cells[2]), Number(cells[3]), Number(cells[4])]).toEqual([3, 2, 1]);
  await expect(page.locator('main')).toContainText(/THỰC NẤU \(BÀN GIAO BẾP\)\s*1\s*khẩu phần/);
});

test(title('TC_BDS_32'), async ({ page }) => {
  const day = await busyDay();
  const third = await createParent({ classId: CLASS_1A.id });
  await registerLunch(third.id, [day.date]);
  await createLeave({ as: third.email, code: third.code, start: day.date });
  await openBoard(page, day.date, 'logs');
  for (const column of ['Thời gian', 'Học sinh & Lớp', 'Loại biến động', 'Lý do / Căn cứ', 'Mốc chốt']) await expect(page.locator('th', { hasText: column }).first()).toBeVisible();
  const kind = page.getByRole('combobox').filter({ hasText: /Tất cả|Tự hủy từ đơn|Phụ huynh báo hủy/ }).last();
  await chooseOption(page, kind, 'Phụ huynh báo hủy');
  await expect(bodyRows(page)).toHaveCount(1);
  await expect(bodyRows(page)).toContainText(day.cancelled.code);
  await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Phụ huynh báo hủy' }), 'Tự hủy từ đơn xin nghỉ');
  await expect(bodyRows(page)).toHaveCount(1);
  await expect(bodyRows(page)).toContainText(third.code);
  await page.getByPlaceholder('Tìm tên, mã học sinh, lớp hoặc lý do...').fill('khong co ai');
  await expect(page.getByText('Không có biến động nào trong ngày').filter({ visible: true }).first()).toBeVisible();
});

// ---- Locking and unlocking a day ----

const lockButton = (page: Page) => page.getByRole('button', { name: 'Chốt Suất (08h15)', exact: true });
const LOCKED = 'Đã chốt số liệu suất ăn gửi nhà bếp thành công';
async function openLock(page: Page): Promise<string> {
  const [date] = await freeServiceDays();
  await setSchoolClock(date, '08:30:00');
  await openBoard(page, date);
  await lockButton(page).click();
  await expect(page.getByRole('dialog')).toContainText('Chốt số liệu Bán trú lúc 08h15');
  return date;
}
for (const accepted of [{ id: 'TC_BDS_33', text: 'Gửi bếp: 1A 28 suất, 1B 27 suất, 1C 28 suất' }, { id: 'TC_BDS_90', text: '' }]) {
  test(title(accepted.id), async ({ page }) => {
    const date = await openLock(page);
    await page.locator('#lock-notes').fill(accepted.text);
    await page.getByRole('button', { name: 'Xác nhận chốt số liệu' }).click();
    await expect(page.getByText(LOCKED).first()).toBeVisible();
    await expect(page.getByText(/^Đã chốt suất \(08h15\) • /)).toBeVisible();
    expect((await serviceDay(date)).isLocked).toBe(true);
  });
}

test(title('TC_BDS_34'), async ({ page }) => {
  const [date] = await freeServiceDays();
  await openBoard(page, date);
  await expect(lockButton(page)).toBeDisabled();
  await expect(lockButton(page)).toHaveAttribute('title', 'Chỉ được chốt suất cho ngày hôm nay hoặc ngày đã qua');
});

test(title('TC_BDS_35'), async ({ page }) => {
  const date = await lockedDay();
  await openBoard(page, date);
  await expect(page.getByText(/^Đã chốt suất \(08h15\)/)).toBeVisible();
  await expect(lockButton(page)).toHaveCount(0);
});

test(title('TC_BDS_36'), async ({ page }) => {
  const date = await openLock(page);
  const box = page.locator('#lock-notes');
  await box.fill('a'.repeat(250));
  await box.press('End');
  await box.pressSequentially('a');
  expect((await box.inputValue()).length).toBe(250);
  differsFromWorkbook('The box stops at 250 characters, so the message cannot come up; the server refuses 251 characters with it.');
  const kitchen = await apiAs('kitchen1');
  const answer = await kitchen.post('/api/lunch/lock-day', { data: { date, notes: 'a'.repeat(251) } });
  expect(answer.status()).toBe(400);
  expect(await answer.text()).toContain('Ghi chú chốt suất không được vượt quá 250 ký tự.');
  expect((await serviceDay(date)).isLocked).toBe(false);
});

test(title('TC_BDS_37'), async ({ page }) => {
  const [date] = await freeServiceDays();
  const registered = await createParent({ classId: CLASS_1A.id });
  const other = await createParent({ classId: CLASS_1A.id });
  await registerLunch(registered.id, [date]);
  await setSchoolClock(date, '07:30:00');
  await lockByApi(date);
  await expectNoCancellation(page, registered, date);
  await expectTooLate(page, other, date, /Đã quá thời hạn đăng ký/);
});

/** After the cutoff the kitchen opens the window that restores a cancelled lunch. */
async function openRestore(page: Page): Promise<BusyDay> {
  const day = await busyDay();
  await setSchoolClock(day.date, '09:00:00');
  await openBoard(page, day.date, 'students');
  await chooseStatus(page, 'Đã hủy trong ngày');
  await bodyRows(page).filter({ hasText: day.cancelled.code }).getByRole('button', { name: 'Khôi phục suất' }).click();
  await expect(page.getByRole('dialog')).toContainText(`Khôi phục suất ăn: ${day.cancelled.name}`);
  return day;
}
const confirmRestore = (page: Page) => pressButton(page.getByRole('dialog').locator('button.btn--primary'));

test(title('TC_BDS_38'), async ({ page }) => {
  const day = await openRestore(page);
  await page.getByRole('dialog').locator('textarea').fill('Phụ huynh gọi báo cháu vẫn ăn trưa');
  await confirmRestore(page);
  await expect(message(page, `Đã khôi phục suất ăn cho ${day.cancelled.name}!`)).toBeVisible();
  expect((await lunchOf(day.cancelled.code, day.date))?.isActive).toBe(true);
  await openBoard(page, day.date, 'logs');
  await expect(bodyRows(page).filter({ hasText: day.cancelled.code }).filter({ hasText: 'Khôi phục suất' })).toHaveCount(1);
  let notices = '';
  for (const account of ['kitchen1', day.cancelled.email, 'office1', CLASS_1A.teacher]) notices += await notificationsOf(account);
  expect(notices).toContain('Cảnh báo: Khôi phục suất ăn sau giờ chốt');
});

test(title('TC_BDS_39'), async ({ page }) => {
  const day = await openRestore(page);
  await confirmRestore(page);
  await expect(message(page, 'Lý do khôi phục suất ăn phải từ 5 đến 250 ký tự.')).toBeVisible();
  expect((await lunchOf(day.cancelled.code, day.date))?.isActive).toBe(false);
});

async function openUnlock(page: Page): Promise<string> {
  const date = await lockedDay();
  await openBoard(page, date);
  await page.getByRole('button', { name: 'Mở khóa ngày' }).click();
  await expect(page.getByRole('dialog')).toContainText(`Mở khóa ngày bán trú (${shown(date)})`);
  return date;
}
const confirmUnlock = (page: Page) => pressButton(page.getByRole('button', { name: 'Xác nhận mở khóa' }));

test(title('TC_BDS_41'), async ({ page }) => {
  const date = await openUnlock(page);
  await page.getByRole('dialog').locator('textarea').fill('Chốt nhầm số liệu lớp 1B');
  await confirmUnlock(page);
  await expect(message(page, `Đã mở khóa ngày bán trú ${shown(date)} thành công.`)).toBeVisible();
  await expect(lockButton(page)).toBeEnabled();
  expect((await serviceDay(date)).isLocked).toBe(false);
});
test(title('TC_BDS_42'), async ({ page }) => {
  const date = await openUnlock(page);
  await confirmUnlock(page);
  await expect(message(page, 'Bắt buộc phải nhập lý do mở khóa ngày bán trú.')).toBeVisible();
  expect((await serviceDay(date)).isLocked).toBe(true);
});

// ---- Reports ----

/** A demo day with many lunches; it is over at the usual date of the cases. */
const PAST_DAY = '2026-12-04';

test(title('TC_BDS_45'), async ({ page }) => {
  await openBoard(page, PAST_DAY);
  await expect(bodyRows(page).filter({ hasText: 'Lớp 1A' })).toBeVisible();
  await page.getByRole('button', { name: 'Xem danh sách học sinh' }).click();
  await expect(bodyRows(page).first()).toContainText('HS');
  differsFromWorkbook('A past day that was never locked can still be locked or configured by the kitchen; the history is shown in full.');
});

const fromBox = (page: Page) => page.getByLabel('Chọn từ ngày báo cáo');
const toBox = (page: Page) => page.getByLabel('Chọn đến ngày báo cáo');
async function openReport(page: Page) {
  await login(page, 'kitchen1');
  await page.goto('/service/headcount?tab=report');
  await expect(fromBox(page)).toBeVisible();
  await page.waitForLoadState('networkidle');
}
const loadReport = (page: Page) => pressButton(page.getByRole('button', { name: 'Tải báo cáo' }));

test(title('TC_BDS_46'), async ({ page }) => {
  await openReport(page);
  await toBox(page).fill(SCHOOL_DAY);
  await fromBox(page).fill(addDays(SCHOOL_DAY, -91));
  await loadReport(page);
  for (const text of ['NGÀY PHỤC VỤ', 'TỔNG SUẤT THỰC NẤU', 'TỔNG ĐÃ HỦY HỢP LỆ', 'Tổng Đăng Ký', 'Đã Hủy', 'Thực Nấu']) await expect(page.locator('main')).toContainText(text);
  await expect(message(page, /92 ngày/)).toHaveCount(0);
  await expect(bodyRows(page).first()).toContainText('Lớp');
});
test(title('TC_BDS_47'), async ({ page }) => {
  await openReport(page);
  await toBox(page).fill(SCHOOL_DAY);
  differsFromWorkbook('The app counts the days between the two dates, so a range of 93 days on the calendar (1 to 93) is still accepted.');
  await fromBox(page).fill(addDays(SCHOOL_DAY, -93));
  await loadReport(page);
  await expect(message(page, 'Khoảng thời gian báo cáo tối đa 92 ngày.')).toBeVisible();
});
test(title('TC_BDS_48'), async ({ page }) => {
  await openReport(page);
  await toBox(page).fill(addDays(SCHOOL_DAY, -5));
  await fromBox(page).fill(SCHOOL_DAY);
  differsFromWorkbook('The boxes keep the range in order themselves, so the message cannot come up; the server refuses such a range.');
  expect(await toBox(page).inputValue() >= await fromBox(page).inputValue()).toBeTruthy();
  const kitchen = await apiAs('kitchen1');
  const answer = await kitchen.get(`/api/lunch/report?from=${SCHOOL_DAY}&to=${addDays(SCHOOL_DAY, -5)}`);
  expect(answer.status()).toBe(400);
});
test(title('TC_BDS_49'), async ({ page }) => {
  await openReport(page);
  await fromBox(page).fill('');
  await toBox(page).fill('');
  differsFromWorkbook('The date boxes put their day back when they are cleared, so the message cannot come up; without dates the server reports the current month.');
  await expect(fromBox(page)).toHaveValue(/.+/);
  await expect(toBox(page)).toHaveValue(/.+/);
});

async function textOf(download: Download): Promise<string> {
  return readFileSync(await download.path(), 'utf8');
}
async function pressAndDownload(page: Page, button: Locator): Promise<string> {
  const waiting = page.waitForEvent('download');
  await button.click();
  return textOf(await waiting);
}

test(title('TC_BDS_91'), async ({ page }) => {
  await openBoard(page, PAST_DAY);
  const daily = await pressAndDownload(page, page.getByRole('button', { name: 'Xuất CSV ngày' }));
  await expect(message(page, 'Đã xuất file CSV tổng hợp ngày!')).toBeVisible();
  expect(daily).toContain('BẢNG TỔNG HỢP SUẤT ĂN BÁN TRÚ THEO NGÀY');
  await openReport(page);
  await toBox(page).fill(SCHOOL_DAY);
  await fromBox(page).fill('2026-12-01');
  await loadReport(page);
  await expect(bodyRows(page).first()).toContainText('Lớp');
  const period = await pressAndDownload(page, page.getByRole('button', { name: 'Xuất CSV', exact: true }));
  await expect(message(page, 'Đã xuất file CSV báo cáo thống kê suất ăn.')).toBeVisible();
  expect(period).toContain('BÁO CÁO THỐNG KÊ SUẤT ĂN BÁN TRÚ THEO KỲ');
});

test(title('TC_BDS_89'), async ({ page }) => {
  const day = await busyDay();
  await openBoard(page, day.date, 'students');
  await chooseStatus(page, 'Tất cả bản ghi đăng ký');
  await expect(bodyRows(page)).toHaveCount(2);
  const list = await pressAndDownload(page, page.getByRole('button', { name: 'Xuất CSV DS' }));
  await expect(message(page, 'Đã xuất danh sách vận hành bán trú (.csv) thành công.')).toBeVisible();
  for (const text of ['Mã HS', 'Họ và tên', 'Lớp', 'Trạng thái', 'Ghi chú', day.eating.code, day.cancelled.code]) expect(list).toContain(text);
});

// ---- Dishes ----

const newDishName = () => `Cá hồi áp chảo ${newIdentity().word}`;
const MAIN_DISH = 'MainDish';
/** A dish of the main group. */
async function createDish(name = newDishName()): Promise<{ id: number; name: string }> {
  const kitchen = await apiAs('kitchen1');
  const saved = await dataOf(await kitchen.post('/api/lunch/dishes', { data: { name, category: MAIN_DISH, isActive: true } }));
  return { id: saved.id, name };
}
type NewMenu = { id: number; name: string; dishName: string };
/** A weekly menu with one new dish on every weekday. */
async function createMenu(): Promise<NewMenu> {
  const dish = await createDish();
  const name = `Thực đơn Tuần ${newIdentity().word}`;
  const kitchen = await apiAs('kitchen1');
  const items = [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, dishId: dish.id }));
  const saved = await dataOf(await kitchen.post('/api/lunch/menu-templates', { data: { name, isActive: true, items } }));
  return { id: saved.id, name, dishName: dish.name };
}

async function openDishes(page: Page): Promise<Locator> {
  await openBoard(page, null);
  await page.getByRole('button', { name: 'Thư viện món' }).click();
  const window = page.getByRole('dialog').filter({ hasText: 'Thư Viện Món Ăn Bán Trú' });
  await expect(window.locator('#dish-lib-name')).toBeVisible();
  return window;
}
async function saveDish(window: Locator, name: string) {
  await window.locator('#dish-lib-name').fill(name);
  await pressButton(window.getByRole('button', { name: 'Thêm vào thư viện' }));
}
const findDish = (window: Locator, name: string) => window.locator('#dish-lib-search').fill(name);

test(title('TC_BDS_50'), async ({ page }) => {
  const window = await openDishes(page);
  const name = newDishName();
  await saveDish(window, name);
  await expect(message(page, 'Đã thêm món ăn mới vào thư viện.')).toBeVisible();
  await findDish(window, name);
  await expect(window.getByText(name).first()).toBeVisible();
  await expect(window).toContainText(/\d+ món đang dùng/);
});

test(title('TC_BDS_51'), async ({ page }) => {
  const dish = await createDish();
  const window = await openDishes(page);
  await findDish(window, dish.name);
  await window.getByRole('button', { name: `Sửa món ${dish.name}` }).click();
  const newName = newDishName();
  await window.locator('#dish-lib-name').fill(newName);
  await window.getByRole('button', { name: 'Lưu cập nhật' }).click();
  await expect(message(page, 'Đã cập nhật thông tin món ăn.')).toBeVisible();
  await findDish(window, newName);
  await expect(window.getByText(newName).first()).toBeVisible();
});

test(title('TC_BDS_52'), async ({ page }) => {
  await saveDish(await openDishes(page), '');
  await expect(message(page, 'Vui lòng nhập tên món ăn.')).toBeVisible();
});

test(title('TC_BDS_53'), async ({ page }) => {
  const window = await openDishes(page);
  const box = window.locator('#dish-lib-name');
  await box.fill('a'.repeat(120));
  await box.press('End');
  await box.pressSequentially('a');
  expect((await box.inputValue()).length).toBe(120);
  const kitchen = await apiAs('kitchen1');
  const answer = await kitchen.post('/api/lunch/dishes', { data: { name: 'a'.repeat(300), category: MAIN_DISH, isActive: true } });
  expect(answer.status()).toBe(400);
  expect(await answer.text()).toContain('Tên món ăn không được để trống và tối đa 120 ký tự.');
});

test(title('TC_BDS_54'), async ({ page }) => {
  await saveDish(await openDishes(page), SCRIPT_TEXT);
  await expect(message(page, 'Tên món ăn không được chứa ký tự "<" hoặc ">".')).toBeVisible();
});

test(title('TC_BDS_55'), async ({ page }) => {
  const dish = await createDish();
  await saveDish(await openDishes(page), dish.name);
  await expect(message(page, `Món ăn "${dish.name}" đã tồn tại trong thư viện.`)).toBeVisible();
});

const deleteDish = (window: Locator, name: string) => window.getByRole('button', { name: `Xóa hoặc ngưng dùng món ${name}` }).click();
test(title('TC_BDS_62'), async ({ page }) => {
  const menu = await createMenu();
  const window = await openDishes(page);
  await findDish(window, menu.dishName);
  await deleteDish(window, menu.dishName);
  await expect(message(page, `Món "${menu.dishName}" đang được sử dụng trong thực đơn nên đã được chuyển sang trạng thái Ngưng dùng.`)).toBeVisible();
  await expect(window.getByText('Ngưng dùng', { exact: true }).first()).toBeVisible();
});
test(title('TC_BDS_64'), async ({ page }) => {
  const dish = await createDish();
  const window = await openDishes(page);
  await findDish(window, dish.name);
  await deleteDish(window, dish.name);
  await expect(message(page, `Đã xóa món "${dish.name}" khỏi thư viện.`)).toBeVisible();
  await expect(window.getByRole('button', { name: `Sửa món ${dish.name}` })).toHaveCount(0);
});

// ---- Weekly menus ----

async function openMenus(page: Page): Promise<Locator> {
  await openBoard(page, null);
  await page.getByRole('button', { name: 'Thực đơn tuần' }).click();
  const window = page.getByRole('dialog').filter({ hasText: 'Thực Đơn Tuần' });
  await expect(window.getByRole('button', { name: 'Tạo thực đơn tuần mới' })).toBeVisible();
  return window;
}
const saveMenu = (window: Locator) => pressButton(window.getByRole('button', { name: 'Lưu thực đơn tuần' }));

test(title('TC_BDS_58'), async ({ page }) => {
  const dish = await createDish();
  const window = await openMenus(page);
  await window.getByRole('button', { name: 'Tạo thực đơn tuần mới' }).click();
  const name = `Thực đơn Tuần ${newIdentity().word}`;
  await window.locator('#tpl-edit-name').fill(name);
  await window.locator('#tpl-dish-search').fill(dish.name);
  await window.getByText(dish.name).last().click();
  await saveMenu(window);
  await expect(message(page, 'Đã tạo thực đơn tuần thành công.')).toBeVisible();
  const listed = window.getByRole('region', { name: 'Danh sách mẫu thực đơn tuần' }).or(window.getByLabel('Danh sách mẫu thực đơn tuần')).first();
  await expect(listed).toContainText(name);
  await expect(listed).toContainText('1 lượt món cấu hình');
});
for (const refused of [
  { id: 'TC_BDS_59', name: '', expected: 'Vui lòng nhập tên thực đơn tuần.' },
  { id: 'TC_BDS_60', name: 'Thực đơn không món', expected: 'Vui lòng chọn ít nhất 1 món ăn cho thực đơn tuần.' },
]) {
  test(title(refused.id), async ({ page }) => {
    const window = await openMenus(page);
    await window.getByRole('button', { name: 'Tạo thực đơn tuần mới' }).click();
    await window.locator('#tpl-edit-name').fill(refused.name);
    await saveMenu(window);
    await expect(message(page, refused.expected)).toBeVisible();
  });
}

test(title('TC_BDS_61'), async ({ page }) => {
  await createMenu();
  const window = await openMenus(page);
  const from = window.getByLabel('Chọn từ ngày áp dụng thực đơn');
  const to = window.getByLabel('Chọn đến ngày áp dụng thực đơn');
  await from.fill('2026-12-10');
  await to.fill('2026-12-05');
  await expect(from).toHaveValue('2026-12-05');
  await expect(to).toHaveValue('2026-12-05');
});

test(title('TC_BDS_63'), async ({ page }) => {
  const menu = await createMenu();
  const window = await openMenus(page);
  await window.getByRole('button', { name: `Xóa ${menu.name}` }).click();
  await expect(message(page, `Đã xóa thực đơn tuần "${menu.name}".`)).toBeVisible();
  await expect(window.getByRole('button', { name: `Xóa ${menu.name}` })).toHaveCount(0);
});

test(title('TC_BDS_93'), async ({ page }) => {
  await openBoard(page, null);
  await page.getByRole('button', { name: 'Thông báo ĐK tháng (25–28)' }).click();
  const send = () => pressButton(page.getByRole('button', { name: 'Gửi thông báo tới Phụ huynh' }));
  await page.locator('#notify-target-month').fill('2026-10');
  await send();
  await expect(message(page, 'Không thể gửi thông báo đăng ký bán trú cho tháng trong quá khứ (10/2026).')).toBeVisible();
  await page.locator('#notify-target-month').fill('2027-02');
  await page.locator('#notify-custom-msg').fill('Đề nghị phụ huynh đăng ký trước 17h00 ngày 28.');
  await send();
  await expect(message(page, /Đã gửi thông báo đăng ký bán trú tháng 02\/2027 tới \d+ phụ huynh\./)).toBeVisible();
  const kitchen = await apiAs('kitchen1');
  const answer = await kitchen.post('/api/lunch/notify-registration-window', { data: { targetMonth: '2027-02', customMessage: 'a'.repeat(301) } });
  expect(answer.status()).toBe(400);
  expect(await answer.text()).toContain('300 ký tự');
});

// ---- Live board and access ----

test(title('TC_BDS_70'), async ({ page }) => {
  await openBoard(page, SCHOOL_DAY);
  const content = page.locator('main');
  await expect(content).toContainText('Giờ chốt suất ăn trong ngày: 08h15');
  await expect(content).toContainText(/Hạn hủy suất: 08h15|Đã khóa số liệu/);
  await expect(content).toContainText(/Thực đơn trưa|sẽ tự động giảm trừ suất ăn/);
  await expect(bodyRows(page).first()).toContainText('Lớp');
});

test(title('TC_BDS_72'), async ({ page }) => {
  await login(page, 'parent1');
  await expectNoAccess(page, '/service/headcount');
});
test(title('TC_BDS_86'), async ({ page }) => {
  await login(page, 'admin');
  await expectNoAccess(page, '/parent/lunch');
});

test(title('TC_BDS_88'), async ({ page }) => {
  const week = await freeServiceDays(5);
  await openConfiguration(page, week[0]);
  await cutoffBox(page).fill('08:30');
  await page.getByRole('dialog').getByText('Áp dụng cho toàn bộ tuần học đang chọn').click();
  await saveConfiguration(page);
  await expect(message(page, /Đã cập nhật cấu hình cho \d+ ngày trong tuần!/)).toBeVisible();
  for (const date of week) expect((await serviceDay(date)).cutoffTime, date).toContain('08:30');
  for (const date of week) await setServiceDay(date, true);
});
