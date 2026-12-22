// Clock-dependent cases (kitchen cutoff 08:15): TC_LEV_16 [SSAWP-31], TC_LEV_33 [SSAWP-42], TC_ATT_24 [SSAWP-21], TC_ATT_25 [SSAWP-22].
// Run through scripts/run-timed.sh, which sets the school clock through the development endpoint /api/dev/clock:
//   phase "before": school clock 07:30 (before the cutoff)   phase "after": school clock 08:20 (same database).
// Without that script every test here skips itself.
import { APIRequestContext } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { note } from '../lib/ui';
import { apiAs } from '../lib/api';
import { childId, childName, createLeave, CUTOFF, reviewLeave, today, vnMinutes } from '../lib/data';

const PHASE = process.env.SAWP_PHASE ?? '';
const clock = () => `${String(Math.floor(vnMinutes() / 60)).padStart(2, '0')}:${String(vnMinutes() % 60).padStart(2, '0')}`;
const before = () => test.skip(PHASE !== 'before' || vnMinutes() >= CUTOFF, `needs SAWP_PHASE=before and API clock before 08:15 (phase "${PHASE}", clock ${clock()}); run scripts/run-timed.sh`);
const after = () => test.skip(PHASE !== 'after' || vnMinutes() < CUTOFF, `needs SAWP_PHASE=after and API clock after 08:15 (phase "${PHASE}", clock ${clock()}); run scripts/run-timed.sh`);

/**
 * Submits today's morning sheet of class `classId`. The API wants every student of the class, so the others get the
 * status already saved, or else the sheet's own `suggestedStatus` (Present, or excused when an approved leave exists);
 * `code` gets `status`.
 */
async function setStatus(api: APIRequestContext, classId: number, code: string, status: 1 | 2 | 3 | 4) {
  const d = today();
  const sheet = (await (await api.get(`/api/attendance/classes/${classId}/sheet?date=${d}&session=1`)).json()).data;
  expect(sheet?.isSchoolDay, `${d} must be a school day`).toBeTruthy();
  const num = (n: string) => ({ Present: 1, ExcusedAbsence: 2, UnexcusedAbsence: 3, Late: 4 } as Record<string, number>)[n] ?? 1;
  const list = sheet.entries as any[];
  expect(list.some((x) => x.studentCode === code), `${code} on the sheet of class ${classId}`).toBeTruthy();
  const entries = list.map((e) => (e.studentCode === code
    ? { studentId: e.studentId, status, remarks: status === 2 ? 'Vắng có phép' : 'Có mặt' }
    : { studentId: e.studentId, status: num(e.status ?? e.suggestedStatus ?? 'Present'), remarks: e.remarks }));
  const res = await api.put(`/api/attendance/classes/${classId}/sheet`, { data: { date: d, session: 1, entries } });
  const body = await res.json();
  expect(res.status(), JSON.stringify(body)).toBe(200);
  return body.data as { lunchDeductedCount: number; lunchRestoredCount: number; lunchRestoreSkippedCount: number; warnings: string[] };
}

/**
 * Gives the student an active lunch for today, as the Parent registers it. The demo data has no registrations after its
 * demo day, and one student in five has none at all. Skips the test when today takes no registrations.
 */
async function ensureLunchToday(parentUser: string, code: string) {
  const parent = await apiAs(parentUser);
  const studentId = await childId(parent, code);
  const isRegistered = async () => {
    const month = today().slice(0, 7);
    const schedule = (await (await parent.get(`/api/lunch/student-schedule?studentId=${studentId}&month=${month}`)).json()).data;
    const day = (schedule.days as any[]).find((x) => x.date.slice(0, 10) === today());
    return day?.isRegistered === true;
  };
  if (!(await isRegistered())) {
    await parent.post('/api/lunch/register-batch', { data: { studentId, dates: [today()] } });
  }
  test.skip(!(await isRegistered()), `${code} has no lunch today and cannot be registered`);
}

/**
 * An excused absence needs an approved leave: the student's own parent files it for this morning, the homeroom teacher
 * approves it. The leave keeps the lunch, so it is the attendance sheet that cancels the meal (BR-74).
 */
async function approvedLeaveThatKeepsLunch(code: string, parentUser: string) {
  const leave = await createLeave({ code, start: today(), session: 1, keepLunch: true, as: parentUser, reason: 'Cháu đi khám buổi sáng' });
  const r = await reviewLeave('teacher1', leave.id, { isApproved: true });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
}

// OVR-74: the meal is cancelled when the Parent sends the request, before any approval
test('TC_LEV_16 [SSAWP-31] sending a leave request before the cutoff cancels today\'s boarding meal (OVR-74)', async () => {
  before();
  note(test, 'method', `API; school clock ${clock()} (set through /api/dev/clock)`);
  const kitchen = await apiAs('kitchen1');
  const head0 = JSON.stringify((await (await kitchen.get(`/api/lunch/headcount?date=${today()}`)).json()).data);
  await createLeave({ start: today(), reason: 'Cháu nôn sốt sáng nay' });
  const parent = await apiAs('parent1');
  const sched = (await (await parent.get(`/api/lunch/student-schedule?studentId=${await childId(parent, 'HS001')}&month=${today().slice(0, 7)}`)).json()).data;
  const day = (sched.days as any[]).find((x) => x.date.slice(0, 10) === today());
  expect(day.isRegistered).toBe(false);                                                   // lunch inactive
  expect(day.cancellationSource).toBe('Leave');                                           // UI label "Tự hủy từ đơn xin nghỉ" (label not checked)
  expect(JSON.stringify((await (await kitchen.get(`/api/lunch/headcount?date=${today()}`)).json()).data)).not.toBe(head0); // headcount changed
});

// UC-21 A2: a meal cancelled by the leave request does not come back by itself; the Teacher is warned (MSG75) and
// Service Staff restore it
test('TC_LEV_33 [SSAWP-42] student attends despite an approved leave (before the cutoff)', async () => {
  before();
  note(test, 'method', 'API; HS031 / office1 used instead of HS001 / teacher1 because TC_LEV_16 already uses HS001 today');
  await ensureLunchToday('parent1', 'HS031');
  const leave = await createLeave({ code: 'HS031', start: today(), reason: 'Cháu sốt nhẹ' });
  const r = await reviewLeave('board1', leave.id, { isApproved: true });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const res = await setStatus(await apiAs('office1'), 2, 'HS031', 1);                    // class 1B: HS031 -> Present
  expect(res.warnings.join(' | ')).toContain('có đơn nghỉ đã hủy suất ăn nhưng thực tế đi học.');
  expect(res.lunchRestoredCount).toBe(0);
  expect(res.lunchRestoreSkippedCount).toBe(1);
});

test('TC_ATT_24 [SSAWP-21] restore the meal when absent is corrected to present before the cutoff', async () => {
  before();
  note(test, 'method', 'API; HS002 (parent2) instead of HS008, whose parent has no account; an approved leave that keeps the lunch allows "Vắng có phép"');
  await ensureLunchToday('parent2', 'HS002');
  await approvedLeaveThatKeepsLunch('HS002', 'parent2');
  const teacher = await apiAs('teacher1');
  const absent = await setStatus(teacher, 1, 'HS002', 2);                                 // sheet: Vắng có phép
  expect(absent.lunchDeductedCount).toBe(1);
  const present = await setStatus(teacher, 1, 'HS002', 1);                                // corrected to Có mặt at 07:30
  expect(present.lunchRestoredCount).toBe(1);
  expect(present.lunchRestoreSkippedCount).toBe(0);
});

test('TC_ATT_25 [SSAWP-22] part 1 (before 08:15): meal of an absent student is deducted (set-up)', async () => {
  before();
  note(test, 'method', 'set-up half of TC_ATT_25 with HS003 (parent3) instead of HS008, whose parent has no account (TC_ATT_24 uses HS002): approved leave + Vắng có phép before the cutoff');
  await ensureLunchToday('parent3', 'HS003');
  await approvedLeaveThatKeepsLunch('HS003', 'parent3');
  const res = await setStatus(await apiAs('teacher1'), 1, 'HS003', 2);
  expect(res.lunchDeductedCount).toBe(1);
});

test('TC_ATT_25 [SSAWP-22] part 2 (after 08:15): restore is skipped after the kitchen cutoff', async () => {
  after();
  note(test, 'method', 'API (HS003 instead of HS008); Jira expects UI panel "Không khôi phục được 1 suất (nhà bếp đã chốt)" and the warning of the student\'s name');
  const studentName = await childName(await apiAs('parent3'), 'HS003');
  const res = await setStatus(await apiAs('teacher1'), 1, 'HS003', 1);
  expect(res.lunchRestoreSkippedCount).toBe(1);
  expect(res.lunchRestoredCount).toBe(0);
  expect(res.warnings.join(' | ')).toContain(`${studentName}: Bếp đã chốt suất lúc 08:15, không khôi phục được suất ăn.`);
});
