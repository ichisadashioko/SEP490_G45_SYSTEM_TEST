// Jira SSAWP-155 – OVR-10 (code/docs/srs-overrides.md; revises OVR-01): contact note instead of the absence notice.
// Requirements: UC-21 A1, UC-22, UC-23 A1 / A2 / E2,
// BR-62, MSG55 "Đã lưu ghi chú liên hệ gia đình.", MSG319, MSG01, MSG09.
//
// - SAWP never notifies a Parent of an absence: no absence-notice column or button, no notification.
// - The homeroom Teacher records a contact note on an unexcused absence [Ghi chú liên hệ] (MSG55); a wrong note is marked
//   superseded by its author [Đánh dấu không còn hiệu lực] with a reason of 5–500 characters (MSG319) and stays visible.
// - Office Staff list the unexcused absences without a contact note in effect (superseded notes do not count) and may
//   record a note themselves.
// - Notes are never shown to Parents (checked through the API); UC-22 corrections are Office Staff only.
//
// Works on class 1A, morning, of the latest past school day with a saved sheet (the note has no deadline), so it also runs
// on a weekend. The student is picked at run time: an unexcused absence with no note in effect, or else a present student
// without leave whom Office Staff correct to unexcused through the API (set-up, recorded as a deviation).
import type { APIRequestContext, Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { chooseOption, login, note, toasts } from '../lib/ui';
import { apiAs } from '../lib/api';
import { addDays, today, apiNow } from '../lib/data';

const MSG01 = 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.';
const MSG09 = 'Không thể thực hiện thao tác với trạng thái hiện tại.';
const MSG55 = 'Đã lưu ghi chú liên hệ gia đình.';
const MSG319 = 'Đã đánh dấu ghi chú liên hệ không còn hiệu lực.';
const CLASS = '1A';
const SESSION = 'Morning';

type Note = { id: number; createdByName: string | null; isSuperseded: boolean; supersedeReason: string | null; canSupersede: boolean };
type Entry = {
  studentId: number; studentCode: string; fullName: string; recordId: number | null; status: string | null;
  leave: { status: string } | null; contactNotes: Note[];
};
type Target = { code: string; name: string; studentId: number; recordId: number; guardian: string };

test.describe.configure({ mode: 'serial' });

let office: APIRequestContext;
let classId = 0;
let day = '';            // the school day used (yyyy-MM-dd)
let target: Target;
let presentRecordId = 0; // a record that is not an unexcused absence
const setupNotes: string[] = [];

const inEffect = (e: Entry) => (e.contactNotes ?? []).filter((n) => !n.isSuperseded).length;

async function sheet(date = day): Promise<{ isSchoolDay: boolean; entries: Entry[] }> {
  return (await (await office.get(`/api/attendance/classes/${classId}/sheet?date=${date}&session=${SESSION}`)).json()).data;
}
const entryOf = async (code: string) => (await sheet()).entries.find((e) => e.studentCode === code)!;
async function notesOf(recordId: number, api = office): Promise<Note[]> {
  return (await (await api.get(`/api/attendance/records/${recordId}/contact-notes`)).json()).data;
}
async function followUpIds(api = office): Promise<number[]> {
  const res = await api.get(`/api/attendance/absences-without-contact-note?from=${day}&to=${day}&classId=${classId}`);
  return ((await res.json()).data as any[]).map((a) => a.recordId);
}
/** Notifications of `user` that name `studentName` (null when the guardian has no account). */
async function notificationsAbout(user: string, studentName: string): Promise<number | null> {
  let api: APIRequestContext;
  try { api = await apiAs(user); } catch { return null; }
  const body = await (await api.get('/api/notifications?page=1&size=100')).json();
  await api.dispose();
  return ((body.data?.items ?? []) as any[]).filter((n) => String(n.content).includes(studentName)).length;
}

/** Opens the attendance page on class 1A, the chosen day, morning. */
async function openSheet(page: Page) {
  await page.goto(`/teacher/attendance?date=${day}&session=${SESSION}&classId=${classId}`);
  // the date field shows dd/mm/yyyy (DateInput)
  await expect(page.locator('#attendance-date')).toHaveValue(ddmmyyyy(day));
  await expect(page.locator('.roster-table')).toBeVisible();
}
/** dd/mm/yyyy, as the date fields (DateInput) show and take it. */
const ddmmyyyy = (iso: string) => iso.split('-').reverse().join('/');
/** Sets both dates of the Office Staff list to the test day ("to" first, because "from" may not pass it). */
async function setFollowUpRange(page: Page) {
  for (const id of ['#follow-up-to', '#follow-up-from']) {
    await page.locator(id).fill(ddmmyyyy(day));
    await page.locator(id).blur();
  }
}
const row = (page: Page, code: string) => page.locator('.roster-table tbody tr', { hasText: code });
const contactButton = (page: Page, name: string) => page.getByRole('button', { name: `Ghi chú liên hệ của ${name}` }).first();
const modal = (page: Page) => page.getByTestId('contact-notes-modal');

test.beforeAll(async () => {
  office = await apiAs('office1');
  const classes = (await (await office.get(`/api/attendance/my-classes?date=${today()}&session=${SESSION}`)).json()).data as any[];
  classId = classes.find((c) => c.className === CLASS)?.classId ?? 0;
  if (!classId) return;
  // the latest past school day (up to three weeks back) whose 1A morning sheet has saved records
  for (let i = 1; i <= 21 && !day; i++) {
    const d = addDays(today(), -i);
    const s = await sheet(d);
    if (s?.isSchoolDay && s.entries.some((e) => e.recordId)) day = d;
  }
  if (!day) return;
  const entries = (await sheet()).entries;
  const pick = (e: Entry): Target => ({
    code: e.studentCode, name: e.fullName, studentId: e.studentId, recordId: e.recordId!, guardian: `ph_${e.studentCode.toLowerCase()}`,
  });
  // HS001 belongs to parent1 and is used by other specs
  const unexcused = entries.find((e) => e.studentCode !== 'HS001' && e.recordId && e.status === 'UnexcusedAbsence' && inEffect(e) === 0);
  const present = entries.filter((e) => e.studentCode !== 'HS001' && e.recordId && e.status === 'Present' && !e.leave);
  if (unexcused) {
    target = pick(unexcused);
  } else if (present.length > 0) {
    const e = present.shift()!;
    const res = await office.patch(`/api/attendance/records/${e.recordId}/correction`, {
      data: { status: 'UnexcusedAbsence', remarks: null, correctionReason: 'Test setup: absence for the contact note test' },
    });
    expect(res.ok(), `set-up correction of ${e.studentCode}: ${await res.text()}`).toBeTruthy();
    setupNotes.push(`Office Staff corrected ${e.studentCode} on ${day} to UnexcusedAbsence through the API`);
    target = pick(e);
  }
  presentRecordId = present[0]?.recordId ?? 0;
});

test.beforeEach(() => {
  test.skip(!classId, `class ${CLASS} is missing in the active school year`);
  test.skip(!day, `no past school day with a saved ${CLASS} morning sheet in the last three weeks`);
  test.skip(!target, `class ${CLASS} has no unexcused absence and no present student without leave on ${day}`);
  for (const s of setupNotes) note(test, 'deviation', s);
  note(test, 'data', `class ${CLASS}, ${day} ${SESSION}, student ${target.code} (record ${target.recordId})`);
});

test('OVR10_01 [SSAWP-155] UC-23, BR-62: the sheet has a family contact column and no absence notice', async ({ page }) => {
  await login(page, 'teacher1');
  await openSheet(page);
  await expect(page.getByRole('columnheader', { name: 'Thông báo vắng' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Gửi thông báo vắng/ })).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: 'Liên hệ GĐ' })).toBeVisible();          // the header is short since 29/11/2026
  await expect(row(page, target.code)).toContainText('Chưa liên hệ');                  // the cell's text since 29/11/2026
  await expect(contactButton(page, target.name)).toBeEnabled();
  // the removed endpoint is gone
  const old = await office.post(`/api/attendance/records/${target.recordId}/absence-notice`);
  expect([404, 405]).toContain(old.status());
});

test('OVR10_02 [SSAWP-155] UC-23 A1 / E2: the homeroom Teacher records a contact note (MSG01, then MSG55); no parent notification', async ({ page }) => {
  const before = await notificationsAbout(target.guardian, target.name);
  if (before === null) note(test, 'deviation', `guardian account ${target.guardian} not found: parent notification check skipped`);
  await login(page, 'teacher1');
  await openSheet(page);
  await contactButton(page, target.name).click();
  await expect(modal(page)).toBeVisible();
  await expect(page.getByTestId('contact-notes-empty')).toBeVisible();

  await page.getByRole('button', { name: 'Lưu ghi chú' }).click();                  // nothing chosen
  expect(await toasts(page)).toContain(MSG01);
  expect((await notesOf(target.recordId)).length, 'MSG01 saves nothing').toBe(0);

  await chooseOption(page, page.locator('#contact-note-channel'), 'Điện thoại');   // CustomSelect, not a <select>
  await chooseOption(page, page.locator('#contact-note-outcome'), 'Không liên hệ được');
  await page.locator('#contact-note-text').fill('Gọi điện cho phụ huynh, không nghe máy.');
  await page.getByRole('button', { name: 'Lưu ghi chú' }).click();
  expect(await toasts(page)).toContain(MSG55);
  await expect(modal(page).getByTestId('contact-note')).toHaveCount(1);
  await expect(modal(page).getByTestId('contact-note').first()).toContainText('Không liên hệ được');
  await expect(modal(page).getByTestId('contact-note').first()).toContainText('Gọi điện cho phụ huynh, không nghe máy.');
  await page.keyboard.press('Escape');
  await expect(row(page, target.code)).toContainText('Đã liên hệ (1)');

  const notes = await notesOf(target.recordId);
  expect(notes).toHaveLength(1);
  expect(notes[0].isSuperseded).toBe(false);
  const logs = (await (await office.get('/api/system/audit-logs?pageSize=50&action=ATTENDANCE_CONTACT_NOTE_CREATE')).json()).data.items as any[];
  expect(logs.some((l) => String(l.entityId) === String(notes[0].id)), 'audit entry ATTENDANCE_CONTACT_NOTE_CREATE').toBeTruthy();
  if (before !== null) expect(await notificationsAbout(target.guardian, target.name), 'no parent notification').toBe(before);
});

test('OVR10_03 [SSAWP-155] UC-23 A2: an absence with a note in effect is not on the Office Staff list', async ({ page }) => {
  expect(await followUpIds(), 'API list').not.toContain(target.recordId);
  await login(page, 'office1');
  await page.goto('/teacher/attendance');
  await page.getByRole('tab', { name: 'Chưa liên hệ phụ huynh' }).click();
  await setFollowUpRange(page);
  await chooseOption(page, page.locator('#follow-up-class'), `Lớp ${CLASS}`);
  await expect(page.getByTestId('absence-follow-up')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId(`follow-up-row-${target.recordId}`)).toHaveCount(0);
});

test('OVR10_04 [SSAWP-155] UC-23 A1 / E2: the author marks the note superseded (MSG01, then MSG319); it stays visible', async ({ page }) => {
  await login(page, 'teacher1');
  await openSheet(page);
  await contactButton(page, target.name).click();
  const item = modal(page).getByTestId('contact-note').first();
  await item.getByRole('button', { name: 'Đánh dấu không còn hiệu lực' }).click();
  await item.locator('textarea').fill('abc');                                         // shorter than 5 characters
  await item.getByRole('button', { name: 'Xác nhận' }).click();
  expect(await toasts(page)).toContain(MSG01);
  expect((await notesOf(target.recordId))[0].isSuperseded).toBe(false);

  await item.locator('textarea').fill('Ghi nhầm học sinh khác.');
  await item.getByRole('button', { name: 'Xác nhận' }).click();
  expect(await toasts(page)).toContain(MSG319);
  await expect(item).toHaveAttribute('data-superseded', 'true');
  await expect(item).toContainText('Không còn hiệu lực');
  await expect(item.getByTestId('contact-note-superseded-info')).toContainText('Ghi nhầm học sinh khác.');
  await expect(item.getByRole('button', { name: 'Đánh dấu không còn hiệu lực' })).toHaveCount(0);  // cannot be undone or repeated
  await page.keyboard.press('Escape');
  await expect(row(page, target.code)).toContainText('Chưa liên hệ');                  // the cell's text since 29/11/2026

  const [n] = await notesOf(target.recordId);
  expect(n.isSuperseded).toBe(true);
  expect(n.supersedeReason).toBe('Ghi nhầm học sinh khác.');
  const again = await office.post(`/api/attendance/contact-notes/${n.id}/supersede`, { data: { reason: 'Đánh dấu lần nữa' } });
  expect(again.status(), 'already superseded').toBe(409);
  expect(await again.text()).toContain(MSG09);
});

test('OVR10_05 [SSAWP-155] UC-23 A2: back on the list after the only note is superseded; Office Staff record a note there', async ({ page }) => {
  expect(await followUpIds(), 'superseded notes do not count').toContain(target.recordId);
  await login(page, 'office1');
  await page.goto('/teacher/attendance');
  await page.getByRole('tab', { name: 'Chưa liên hệ phụ huynh' }).click();
  await setFollowUpRange(page);
  await chooseOption(page, page.locator('#follow-up-class'), `Lớp ${CLASS}`);
  const listed = page.getByTestId(`follow-up-row-${target.recordId}`);
  await expect(listed).toBeVisible();
  await expect(listed).toContainText('1 ghi chú không còn hiệu lực');

  await listed.getByRole('button', { name: `Ghi chú liên hệ của ${target.name}` }).click();
  await expect(modal(page).getByTestId('contact-note')).toHaveCount(1);              // the superseded note is still shown
  await chooseOption(page, page.locator('#contact-note-channel'), 'Zalo');
  await chooseOption(page, page.locator('#contact-note-outcome'), /^Liên hệ được$/);
  await page.locator('#contact-note-text').fill('Phụ huynh báo em bị sốt, đã nhắc làm đơn xin nghỉ.');
  await page.getByRole('button', { name: 'Lưu ghi chú' }).click();
  expect(await toasts(page)).toContain(MSG55);
  await expect(modal(page).getByTestId('contact-note')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(listed).toHaveCount(0);
  expect(await followUpIds()).not.toContain(target.recordId);
});

test('OVR10_06 [SSAWP-155] BR-62: notes never reach Parents; School Board only views; refused cases', async () => {
  // a note on a record that is not an unexcused absence -> MSG09
  if (presentRecordId) {
    const res = await office.post(`/api/attendance/records/${presentRecordId}/contact-notes`, {
      data: { contactedAt: apiNow().toISOString(), channel: 'Phone', outcome: 'Reached', note: 'Không áp dụng' },
    });
    expect(res.status(), 'present record').toBe(409);
    expect(await res.text()).toContain(MSG09);
  } else note(test, 'deviation', 'no present record on that day: the MSG09 check for a non-absence was skipped');
  // a missing field -> MSG01
  const missing = await office.post(`/api/attendance/records/${target.recordId}/contact-notes`, { data: { channel: 'Phone' } });
  expect(missing.status()).toBe(400);
  // the API returns the code MSG01 with the field details as message / errors (app-wide convention)
  expect((await missing.json()).code).toBe('MSG01');

  // a contact before the day of the absence is accepted (the family called ahead, the note is recorded later)
  const early = await office.post(`/api/attendance/records/${target.recordId}/contact-notes`, {
    data: { contactedAt: `${addDays(day, -1)}T03:00:00Z`, channel: 'Phone', outcome: 'Reached', note: 'Phụ huynh báo trước một ngày' },
  });
  expect(early.status(), `contact before the absence day: ${await early.text()}`).toBe(200);

  // two users mark the same note superseded at the same time -> one succeeds, the other gets MSG09
  const extra = (await (await office.post(`/api/attendance/records/${target.recordId}/contact-notes`, {
    data: { contactedAt: apiNow().toISOString(), channel: 'Other', outcome: 'NotReached', note: 'Ghi chú để thử đánh dấu đồng thời' },
  })).json()).data;
  const [r1, r2] = await Promise.all([
    office.post(`/api/attendance/contact-notes/${extra.id}/supersede`, { data: { reason: 'Đánh dấu bởi Giáo vụ' } }),
    office.post(`/api/attendance/contact-notes/${extra.id}/supersede`, { data: { reason: 'Đánh dấu lần thứ hai' } }),
  ]);
  expect([r1.status(), r2.status()].sort(), 'exactly one supersede wins').toEqual([200, 409]);

  const board = await apiAs('board1');
  const seen = await notesOf(target.recordId, board);
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.every((n) => !n.canSupersede), 'School Board cannot mark notes').toBeTruthy();
  const boardPost = await board.post(`/api/attendance/records/${target.recordId}/contact-notes`, {
    data: { contactedAt: apiNow().toISOString(), channel: 'Phone', outcome: 'Reached', note: 'Không được phép' },
  });
  expect(boardPost.status(), 'School Board records no note').toBe(403);
  expect((await board.get(`/api/attendance/absences-without-contact-note?from=${day}&to=${day}`)).status(), 'list is Office Staff only').toBe(403);
  await board.dispose();

  for (const user of ['admin', target.guardian, 'parent1']) {
    let api: APIRequestContext;
    try { api = await apiAs(user); } catch { note(test, 'deviation', `account ${user} not found: skipped`); continue; }
    expect((await api.get(`/api/attendance/records/${target.recordId}/contact-notes`)).status(), `${user} may not read notes`).toBe(403);
    if (user !== 'admin') {
      // the Parent's own attendance view carries no contact notes
      const hist = await api.get(`/api/attendance/students/${target.studentId}/history?from=${day}&to=${day}`);
      expect(await hist.text(), `${user}: no notes in the student history`).not.toMatch(/contactNote|Gọi điện cho phụ huynh/i);
    }
    await api.dispose();
  }
});

test('OVR10_07 [SSAWP-155] UC-22: only Office Staff correct an attendance record (not Teacher, not System Administrator)', async () => {
  for (const user of ['teacher1', 'admin']) {
    const api = await apiAs(user);
    const res = await api.patch(`/api/attendance/records/${target.recordId}/correction`, {
      data: { status: 'Present', remarks: null, correctionReason: 'Không được phép sửa' },
    });
    expect(res.status(), `${user} must be refused`).toBe(403);
    await api.dispose();
  }
  expect((await entryOf(target.code)).status).toBe('UnexcusedAbsence');
});
