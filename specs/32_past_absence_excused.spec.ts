// A past unexcused absence may become excused when a contact note exists, decided 08/12/2026:
// - OVR-20 (UC-22 A3 and E2, BR-23, MSG79): Office Staff correct a past day's Unexcused absence to Excused absence only
//   when the record has a contact note in effect; the correction keeps its reason (BR-22) and the excused absence its
//   remark (BR-23). Without a note in effect the correction is refused with MSG79 and the record stays unexcused.
// - Contact note dialog (UC-23 A1, code/docs/ui-guidelines.md "Modals and pages"): the dialog stays open after a save; Esc
//   then closes it without asking to discard, while typed but unsaved text still asks first.
// No Jira issue covers this decision.
//
// Works on class 1A, morning, of the latest past school day with a saved sheet, so it also runs on a weekend. The
// student is picked at run time: an unexcused absence with no note at all, or else a present student without leave
// whom Office Staff correct to unexcused through the API (set-up, recorded as a deviation).
import type { APIRequestContext, Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { chooseOption, login, note, toasts } from '../lib/ui';
import { apiAs } from '../lib/api';
import { addDays, today } from '../lib/data';

const MSG55 = 'Đã lưu ghi chú liên hệ gia đình.';
const MSG79 = 'Chỉ được chuyển buổi vắng của ngày đã qua sang Vắng có phép khi buổi vắng đó có ghi chú liên hệ gia đình còn hiệu lực.';
const CLASS = '1A';
const SESSION = 'Morning';
const REMARK = 'Gia đình báo qua điện thoại';
const REASON = 'Theo ghi chú liên hệ: mẹ đã báo em bị sốt trong ngày';

type Note = { id: number; isSuperseded: boolean };
type Entry = {
  studentId: number; studentCode: string; fullName: string; recordId: number | null; status: string | null;
  remarks: string | null; leave: { status: string } | null; contactNotes: Note[];
};
type Target = { code: string; name: string; recordId: number };

test.describe.configure({ mode: 'serial' });

let office: APIRequestContext;
let classId = 0;
let day = '';            // the past school day used (yyyy-MM-dd)
let target: Target;
const setupNotes: string[] = [];

async function sheet(date = day): Promise<{ isSchoolDay: boolean; entries: Entry[] }> {
  return (await (await office.get(`/api/attendance/classes/${classId}/sheet?date=${date}&session=${SESSION}`)).json()).data;
}
const entryOf = async (code: string) => (await sheet()).entries.find((e) => e.studentCode === code)!;
async function notesOf(recordId: number): Promise<Note[]> {
  return (await (await office.get(`/api/attendance/records/${recordId}/contact-notes`)).json()).data;
}

/** dd/mm/yyyy, as the date fields (DateInput) show and take it. */
const ddmmyyyy = (iso: string) => iso.split('-').reverse().join('/');
/** Opens the attendance page on class 1A, the chosen past day, morning. */
async function openSheet(page: Page) {
  await page.goto(`/teacher/attendance?date=${day}&session=${SESSION}&classId=${classId}`);
  await expect(page.locator('#attendance-date')).toHaveValue(ddmmyyyy(day));
  await expect(page.locator('.roster-table')).toBeVisible();
}
const row = (page: Page, code: string) => page.locator('.roster-table tbody tr', { hasText: code });
const notesDialog = (page: Page) => page.getByTestId('contact-notes-modal');
const discardQuestion = (page: Page) => page.getByRole('alertdialog', { name: 'Bỏ các thay đổi chưa lưu?' });

/** Office Staff open the correction form of the target, choose Excused absence and save it with a remark and reason. */
async function correctToExcused(page: Page) {
  await row(page, target.code).getByRole('button', { name: 'Sửa' }).click();
  const form = page.getByRole('dialog').filter({ hasText: 'Điều Chỉnh Bản Ghi Điểm Danh' });
  await expect(form).toBeVisible();
  await form.getByRole('radio', { name: 'Vắng có phép' }).click();
  await form.locator('#correct-remarks').fill(REMARK);
  await form.locator('#correct-reason').fill(REASON);
  await form.getByRole('button', { name: 'Lưu điều chỉnh' }).click();
}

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
  const pick = (e: Entry): Target => ({ code: e.studentCode, name: e.fullName, recordId: e.recordId! });
  // HS001 belongs to parent1 and is used by other specs; the student must have no note yet, superseded ones included
  const unexcused = entries.find((e) => e.studentCode !== 'HS001' && e.recordId && e.status === 'UnexcusedAbsence'
    && (e.contactNotes ?? []).length === 0 && !e.leave);
  const present = entries.find((e) => e.studentCode !== 'HS001' && e.recordId && e.status === 'Present' && !e.leave);
  if (unexcused) {
    target = pick(unexcused);
  } else if (present) {
    const res = await office.patch(`/api/attendance/records/${present.recordId}/correction`, {
      data: { status: 'UnexcusedAbsence', remarks: null, correctionReason: 'Test setup: absence for the excuse test' },
    });
    expect(res.ok(), `set-up correction of ${present.studentCode}: ${await res.text()}`).toBeTruthy();
    setupNotes.push(`Office Staff corrected ${present.studentCode} on ${day} to UnexcusedAbsence through the API`);
    target = pick(present);
  }
});

test.beforeEach(() => {
  test.skip(!classId, `class ${CLASS} is missing in the active school year`);
  test.skip(!day, `no past school day with a saved ${CLASS} morning sheet in the last three weeks`);
  test.skip(!target, `class ${CLASS} has no unexcused absence without notes and no present student without leave on ${day}`);
  for (const s of setupNotes) note(test, 'deviation', s);
  note(test, 'data', `class ${CLASS}, ${day} ${SESSION}, student ${target.code} (record ${target.recordId})`);
});

test('OVR20_01 UC-22 E2, BR-23: without a contact note a past unexcused absence cannot be excused (MSG79)', async ({ page }) => {
  expect(await notesOf(target.recordId), 'the student starts with no contact note').toHaveLength(0);
  await login(page, 'office1');
  await openSheet(page);
  await correctToExcused(page);
  expect(await toasts(page)).toContain(MSG79);
  expect((await entryOf(target.code)).status, 'the record stays unexcused').toBe('UnexcusedAbsence');
});

test('OVR20_02 UC-23 A1: the contact note dialog asks before discarding typed text, but closes on Esc after a save', async ({ page }) => {
  await login(page, 'office1');
  await openSheet(page);
  await row(page, target.code).getByRole('button', { name: `Ghi chú liên hệ của ${target.name}` }).click();
  await expect(notesDialog(page)).toBeVisible();

  // typed but not saved: Esc asks first, and "Tiếp tục chỉnh sửa" keeps the text
  await page.locator('#contact-note-text').fill('Mẹ gọi điện báo em bị sốt, nghỉ ở nhà.');
  await page.keyboard.press('Escape');
  await expect(discardQuestion(page)).toBeVisible();
  await discardQuestion(page).getByRole('button', { name: 'Tiếp tục chỉnh sửa' }).click();
  await expect(page.locator('#contact-note-text')).toHaveValue('Mẹ gọi điện báo em bị sốt, nghỉ ở nhà.');

  await chooseOption(page, page.locator('#contact-note-channel'), 'Điện thoại');
  await chooseOption(page, page.locator('#contact-note-outcome'), /^Liên hệ được$/);
  await page.getByRole('button', { name: 'Lưu ghi chú' }).click();
  expect(await toasts(page)).toContain(MSG55);
  await expect(notesDialog(page).getByTestId('contact-note')).toHaveCount(1);

  // saved: the form is empty again, so Esc closes the dialog without the question
  await page.keyboard.press('Escape');
  await expect(discardQuestion(page)).toHaveCount(0);
  await expect(notesDialog(page)).toHaveCount(0);
  await expect(row(page, target.code)).toContainText('Đã liên hệ (1)');
});

test('OVR20_03 UC-22 A3, BR-22, BR-23: with a contact note in effect Office Staff excuse the past absence', async ({ page }) => {
  const notes = await notesOf(target.recordId);
  expect(notes.filter((n) => !n.isSuperseded), 'a note in effect from OVR20_02').toHaveLength(1);
  await login(page, 'office1');
  await openSheet(page);
  await correctToExcused(page);
  const shown = await toasts(page);
  expect(shown).not.toContain(MSG79);

  const entry = await entryOf(target.code);
  expect(entry.status, 'the record is now an excused absence').toBe('ExcusedAbsence');
  expect(entry.remarks).toBe(REMARK);
  // UC-22 A2: the contact notes stay as history after the correction
  expect(await notesOf(target.recordId)).toHaveLength(1);
  // UC-22 N1 step 5: the correction and its reason are in the audit log
  const logs = (await (await office.get('/api/system/audit-logs?pageSize=50&action=ATTENDANCE_CORRECT')).json()).data.items as any[];
  const entryOfTarget = logs.find((l) => String(l.entityId) === String(target.recordId));
  expect(entryOfTarget, 'audit entry ATTENDANCE_CORRECT for the record').toBeTruthy();
  // newValues is JSON with the Vietnamese letters escaped (\u...), so it is read as JSON, not searched as text
  const newValues = JSON.parse(String(entryOfTarget.newValues));
  expect(newValues.Status).toBe('ExcusedAbsence');
  expect(newValues.CorrectionReason).toBe(REASON);
});
