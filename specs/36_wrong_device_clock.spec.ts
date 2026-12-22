// The web client must not depend on the clock or the time zone of the user's device (no Jira key).
// The browser is given a clock that is days off and a time zone far from Vietnam; the API keeps its own clock.
//   DEV_CLOCK_01  sign-in works although the device is days ahead of the token's expiry
//   DEV_CLOCK_02  the leave form starts on the school's today, not the device's
//   DEV_CLOCK_03  a contact note saved with the pre-filled time is accepted and records the school time
//   DEV_CLOCK_04  a token the server refuses still ends the session
import { APIRequestContext, Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { chooseOption, login, note, toasts } from '../lib/ui';
import { apiAs } from '../lib/api';
import { addDays, apiNow, today } from '../lib/data';

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

test.use({ timezoneId: 'America/New_York' });

/** Gives the page a device clock that is `days` away from real time. Call before the first page load. */
async function setDeviceClock(page: Page, days: number) {
  await page.clock.install({ time: new Date(Date.now() + days * DAY_IN_MILLISECONDS) });
  note(test, 'device', `clock ${days} days from real time, time zone America/New_York`);
}

/** How many days the page's own clock is away from real time (proves that the wrong clock is in place). */
async function deviceDaysOff(page: Page) {
  const deviceTime = await page.evaluate(() => Date.now());
  return Math.round((deviceTime - Date.now()) / DAY_IN_MILLISECONDS);
}

test('DEV_CLOCK_01: sign-in works on a device that is 3 days ahead', async ({ page }) => {
  await setDeviceClock(page, 3);
  await login(page, 'parent1');
  expect(await deviceDaysOff(page)).toBe(3);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/dashboard/);
});

for (const days of [3, -3]) {
  test(`DEV_CLOCK_02: the leave form starts on the school's today (device ${days} days off)`, async ({ page }) => {
    await setDeviceClock(page, days);
    await login(page, 'parent1');
    await page.goto('/parent/leave-requests');
    await page.getByRole('button', { name: 'Gửi đơn xin nghỉ mới' }).first().click();
    // The start date box shows the school's today, day first
    await expect(page.locator('#leave-start-date')).toHaveValue(today().split('-').reverse().join('/'));
  });
}

type Entry = { recordId: number | null; fullName: string; studentCode: string; status: string; leave: unknown };
type Absence = { classId: number; day: string; recordId: number; fullName: string };

/**
 * An unexcused morning absence of class 1A on the latest past school day with a saved sheet. When the sheet has none,
 * Office Staff correct a present student first (through the API).
 */
async function unexcusedAbsence(office: APIRequestContext): Promise<Absence | null> {
  const classes = (await (await office.get(`/api/attendance/my-classes?date=${today()}&session=1`)).json()).data as
    { classId: number; className: string }[];
  const classId = classes.find((item) => item.className === '1A')?.classId;
  for (let daysBack = 1; classId && daysBack <= 21; daysBack++) {
    const day = addDays(today(), -daysBack);
    const sheet = (await (await office.get(`/api/attendance/classes/${classId}/sheet?date=${day}&session=1`)).json()).data;
    const entries = (sheet?.entries ?? []) as Entry[];
    // HS001 belongs to parent1 and is used by other specs
    const others = entries.filter((entry) => entry.recordId && entry.studentCode !== 'HS001' && !entry.leave);
    const absent = others.find((entry) => entry.status === 'UnexcusedAbsence');
    const present = others.find((entry) => entry.status === 'Present');
    const chosen = absent ?? present;
    if (!sheet?.isSchoolDay || !chosen) continue;
    if (chosen === present) {
      const correction = await office.patch(`/api/attendance/records/${present.recordId}/correction`, {
        data: { status: 'UnexcusedAbsence', remarks: null, correctionReason: 'Test setup: absence for the clock test' },
      });
      expect(correction.ok(), await correction.text()).toBeTruthy();
      note(test, 'deviation', `Office Staff corrected ${chosen.studentCode} on ${day} to UnexcusedAbsence through the API`);
    }
    return { classId, day, recordId: chosen.recordId!, fullName: chosen.fullName };
  }
  return null;
}

test('DEV_CLOCK_03: a contact note with the pre-filled time is saved on a device that is 1 day ahead', async ({ page }) => {
  const office = await apiAs('office1');
  const target = await unexcusedAbsence(office);
  test.skip(!target, 'class 1A has no usable morning record in the last three weeks');
  if (!target) return;

  await setDeviceClock(page, 1);
  await login(page, 'office1');
  await page.goto(`/teacher/attendance?date=${target.day}&session=1&classId=${target.classId}`);
  await page.getByRole('button', { name: `Ghi chú liên hệ của ${target.fullName}` }).first().click();

  const schoolTime = apiNow().toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).replace(' ', 'T');
  const prefilled = await page.locator('#contact-note-at').inputValue();
  expect(prefilled.slice(0, 13), 'the field shows the school date and hour').toBe(schoolTime.slice(0, 13));

  const noteText = `Mẹ báo em bị ốm (kiểm tra đồng hồ thiết bị ${Date.now()}).`;
  await page.locator('#contact-note-text').fill(noteText);
  await chooseOption(page, page.locator('#contact-note-channel'), 'Điện thoại');
  await chooseOption(page, page.locator('#contact-note-outcome'), /^Liên hệ được$/);
  await page.getByRole('button', { name: 'Lưu ghi chú' }).click();
  expect(await toasts(page)).toContain('Đã lưu ghi chú liên hệ gia đình.');

  const saved = (await (await office.get(`/api/attendance/records/${target.recordId}/contact-notes`)).json()).data as
    { contactedAt: string; note: string }[];
  const newNote = saved.find((item) => item.note === noteText);
  expect(newNote, 'the new note is on the record').toBeTruthy();
  const minutesFromNow = Math.abs(new Date(newNote!.contactedAt).getTime() - apiNow().getTime()) / 60_000;
  expect(minutesFromNow, 'the saved contact time is the school time now').toBeLessThan(5);
});

test('DEV_CLOCK_04: a token the server refuses ends the session', async ({ page }) => {
  await setDeviceClock(page, -3);
  await login(page, 'parent1');
  await page.evaluate(() => {
    const parts = sessionStorage.getItem('sawp_token')!.split('.');
    sessionStorage.setItem('sawp_token', `${parts[0]}.${parts[1]}.wrong-signature`);
  });
  await page.goto('/parent/leave-requests');
  await expect(page).toHaveURL(/\/login/);
});
