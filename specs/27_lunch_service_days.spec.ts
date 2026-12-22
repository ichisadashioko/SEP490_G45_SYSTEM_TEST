// OVR-58 – UC-32, BR-28: Service Staff alone set the lunch service days and the daily cutoff (the parents' deadline to
// register or cancel), for one day or a whole week, on the kitchen page [Cấu hình ngày]. The System Administrator's
// copy of this setting was removed (spec 26 checks that its endpoints are gone).
// No Jira issue covers OVR-58.
//
// The spec changes the cutoff of one future serving day and puts the day back as it was afterwards. A later cutoff is
// used on purpose: an earlier one notifies the Parents (OVR-59, MSG339).
import { test, expect } from '../lib/fixtures';
import { login, toasts } from '../lib/ui';
import { apiAs } from '../lib/api';
import { apiNow } from '../lib/data';

test.describe.configure({ mode: 'serial' });

/** A cutoff later than the default 08:15, inside the allowed 06:00–11:00. */
const LATER_CUTOFF = '08:45';
/** A cutoff outside the allowed hours (before 06:00). */
const TOO_EARLY_CUTOFF = '05:30';

/** The day the spec changes, and how it was before, to put it back. */
type ServiceDay = { date: string; isServing: boolean; cutoffTime: string; isLocked: boolean; remarks?: string };
let target: ServiceDay | null = null;

/** yyyy-mm-dd of a date some days from today. */
function daysFromToday(days: number): string {
  const day = apiNow();
  day.setDate(day.getDate() + days);
  const month = String(day.getMonth() + 1).padStart(2, '0');
  const date = String(day.getDate()).padStart(2, '0');
  return `${day.getFullYear()}-${month}-${date}`;
}

test.beforeAll(async () => {
  // Set-up through the API: the first serving, unlocked day one to four weeks ahead
  const kitchen = await apiAs('kitchen1');
  const res = await kitchen.get(`/api/lunch/service-days?from=${daysFromToday(7)}&to=${daysFromToday(28)}`);
  const days = (await res.json()).data as ServiceDay[];
  for (const day of days ?? []) {
    if (day.isServing && !day.isLocked) {
      target = { ...day, date: day.date.slice(0, 10) };
      break;
    }
  }
});

test.afterAll(async () => {
  if (!target) return;
  // Put the day back as it was
  const kitchen = await apiAs('kitchen1');
  await kitchen.put('/api/lunch/service-days', {
    data: { dates: [target.date], isServing: target.isServing, cutoffTime: target.cutoffTime, remarks: target.remarks },
  });
});

async function openDayConfiguration(page: import('@playwright/test').Page, date: string) {
  await login(page, 'kitchen1');
  await page.goto('/service/headcount');
  await page.getByLabel('Chọn ngày xem suất ăn').fill(date);
  await page.getByRole('button', { name: /Cấu hình ngày/ }).click();
  await expect(page.locator('#cfg-cutoff')).toBeVisible();
}

test('OVR58_01 UC-32: Service Staff set a later cutoff for a serving day; Parents get the same deadline (BR-28)', async ({ page }) => {
  test.skip(!target, 'no serving, unlocked day one to four weeks ahead');
  await openDayConfiguration(page, target!.date);
  await page.locator('#cfg-cutoff').fill(LATER_CUTOFF);
  await page.getByRole('button', { name: 'Lưu cấu hình phục vụ' }).click();
  expect(await toasts(page)).toMatch(/Đã lưu cấu hình/);
  await expect(page.getByText(`Giờ chốt suất ăn trong ngày: ${LATER_CUTOFF.replace(':', 'h')}`)).toBeVisible();

  // The Parent's lunch calendar reads the same deadline (checked through the API as parent1)
  const parent = await apiAs('parent1');
  const days = (await (await parent.get(`/api/lunch/service-days?from=${target!.date}&to=${target!.date}`)).json()).data as ServiceDay[];
  expect(days[0].cutoffTime).toBe(LATER_CUTOFF);
});

test('OVR58_02 UC-32: a cutoff outside 06:00–11:00 is refused and the day keeps its cutoff', async ({ page }) => {
  test.skip(!target, 'no serving, unlocked day one to four weeks ahead');
  await openDayConfiguration(page, target!.date);
  await page.locator('#cfg-cutoff').fill(TOO_EARLY_CUTOFF);
  await page.getByRole('button', { name: 'Lưu cấu hình phục vụ' }).click();
  expect(await toasts(page)).toMatch(/06:00/);

  const kitchen = await apiAs('kitchen1');
  const days = (await (await kitchen.get(`/api/lunch/service-days?from=${target!.date}&to=${target!.date}`)).json()).data as ServiceDay[];
  expect(days[0].cutoffTime).not.toBe(TOO_EARLY_CUTOFF);
});

test('OVR58_03 only Service Staff change the service days (OVR-19)', async () => {
  // Refused roles, checked through the API (no other role has a screen for it)
  const day = target ? target.date : daysFromToday(14);
  for (const account of ['admin', 'office1', 'board1', 'teacher1', 'parent1']) {
    const api = await apiAs(account);
    const res = await api.put('/api/lunch/service-days', { data: { dates: [day], isServing: true, cutoffTime: LATER_CUTOFF } });
    expect(res.status(), account).toBe(403);
  }
});
