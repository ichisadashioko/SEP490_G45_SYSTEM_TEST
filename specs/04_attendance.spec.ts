// TC_ATT_24 and TC_ATT_25 need the school clock around 08:15: see 08_timed.spec.ts (scripts/run-timed.sh).
// Jira SSAWP-19 … SSAWP-24  (TC_ATT_02, _13, _24, _25, _30, _31): attendance sheet and office-staff corrections.
import { test, expect } from '../lib/fixtures';
import { login, note } from '../lib/ui';
import { apiAs } from '../lib/api';
import { addDays, CUTOFF, today, vnMinutes } from '../lib/data';

const clock = () => `${Math.floor(vnMinutes() / 60)}:${String(vnMinutes() % 60).padStart(2, '0')}`;

test('TC_ATT_02 [SSAWP-19] teacher with no assigned class opens attendance', async () => {
  test.skip(true, 'blocked: needs a Teacher account without a class ("teacher2"). The seed has none and the app has no account-creation UI/API (Admin UC-53…60 not implemented, SSAWP-97).');
});

test('TC_ATT_13 [SSAWP-20] record attendance on a non-school day (Saturday)', async ({ page }) => {
  // The most recent past Saturday that is not a school day: the school calendar may make a Saturday a make-up school
  // day ("Ngày học bù"). Future dates are refused earlier ("Không thể điểm danh cho ngày tương lai.").
  const office = await apiAs('office1');
  const cls = (await (await office.get(`/api/attendance/my-classes?date=${today()}&session=1`)).json()).data?.find((c: any) => c.className === '1A')?.classId ?? 1;
  const SATURDAY = 6;
  const WEEKS_TO_LOOK_BACK = 8;
  let d = '';
  let candidate = addDays(today(), -1);
  for (let week = 0; week < WEEKS_TO_LOOK_BACK && d === ''; ) {
    if (new Date(candidate + 'T00:00:00Z').getUTCDay() === SATURDAY) {
      const sheet = (await (await office.get(`/api/attendance/classes/${cls}/sheet?date=${candidate}&session=1`)).json()).data;
      if (sheet && sheet.isSchoolDay === false) d = candidate;
      week++;
    }
    candidate = addDays(candidate, -1);
  }
  test.skip(d === '', `every Saturday of the last ${WEEKS_TO_LOOK_BACK} weeks is a make-up school day`);
  await login(page, 'teacher1');
  // The class and date pickers are the app's CustomSelect and DateInput; the page also takes them from its address
  await page.goto(`/teacher/attendance?date=${d}&session=Morning&classId=${cls}`);
  await expect(page.locator('body')).toContainText('Ngày đã chọn không phải ngày học.');
  const saves = page.getByRole('button', { name: /Lưu|Gửi|Chốt/ });
  for (const b of await saves.all()) await expect(b).toBeDisabled();                       // "controls disabled"
  // A teacher may only record today, so for a past Saturday the API answers "locked" (MSG19) before it checks the
  // school day; the SRS does not say which check comes first. Office Staff may record past days, so their request
  // reaches the school-day check (UC-21 E1 -> MSG01).
  note(test, 'deviation', 'API part sent as office1: as teacher1 a past day is refused first with MSG19 (record locked)');
  // A past-day sheet by Office Staff needs a correction reason (5 to 500 characters), checked before the school day
  const res = await office.put(`/api/attendance/classes/${cls}/sheet`, { data: { date: d, session: 1, entries: [], correctionReason: 'Kiểm tra ngày nghỉ' } });
  const body = await res.text();
  expect(res.status()).toBeGreaterThanOrEqual(400);                                           // API must refuse
  expect(body).toContain('Ngày đã chọn không phải ngày học.');                                // MSG01
});

// How many days back a recorded morning is looked for: the demo data ends on the demo day, so a run on a later date
// (the real clock) looks further back than one week
const DAYS_LOOKED_BACK = 45;

/** HS005's morning record of the last school day that has one (from the class sheet, which exposes recordId). */
async function latestRecordOf(code: string) {
  const office = await apiAs('office1');
  let d = addDays(today(), -1);
  for (let i = 0; i < DAYS_LOOKED_BACK; i++, d = addDays(d, -1)) {
    const sheet = (await (await office.get(`/api/attendance/classes/1/sheet?date=${d}&session=1`)).json()).data;
    const e = sheet?.isSchoolDay && sheet.entries?.find((x: any) => x.studentCode === code && x.recordId);
    if (e) return { office, id: e.recordId as number };
  }
  throw new Error(`no attendance record for ${code} in the last ${DAYS_LOOKED_BACK} days`);
}

test('TC_ATT_30 [SSAWP-23] Office Staff corrects a locked attendance record with a reason', async () => {
  const { office, id } = await latestRecordOf('HS005');
  const reason = 'GVCN xác nhận nhập nhầm, học sinh có mặt cả buổi';
  const res = await office.patch(`/api/attendance/records/${id}/correction`, { data: { status: 1, remarks: 'Có mặt', correctionReason: reason } });
  expect(res.status(), await res.text()).toBe(200);
  const items = ((await (await office.get('/api/system/audit-logs?pageSize=100')).json()).data.items as any[]).filter((l) => l.action === 'ATTENDANCE_CORRECT' && String(l.entityId) === String(id));
  expect(items.length, 'audit log entry ATTENDANCE_CORRECT for the record').toBeGreaterThan(0);
  const nv = JSON.parse(items[0].newValues), ov = JSON.parse(items[0].oldValues);
  expect(nv.CorrectionReason).toBe(reason);
  expect(nv.Status).toBe('Present');
  expect(ov.Status).toBeTruthy();                                                          // old status recorded
});

test('TC_ATT_31 [SSAWP-24] correction with a reason shorter than 5 characters', async () => {
  note(test, 'expected', 'Jira gives no expected result; inferred from DTO comment "required, 5..500": request refused with 4xx');
  const { office, id } = await latestRecordOf('HS005');
  const res = await office.patch(`/api/attendance/records/${id}/correction`, { data: { status: 1, correctionReason: 'Sai' } });
  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
});
