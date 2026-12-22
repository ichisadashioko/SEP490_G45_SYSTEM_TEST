// Jira SSAWP-179, SSAWP-346 - failed sign-ins are limited per email address entered (OVR-33, BR-82, UC-01).
//   OVR33_01  after 5 failed sign-ins for one email address, the next sign-in shows MSG332, which names no waiting
//             time (OVR-33 amended 11/12/2026), with HTTP 429, and the refusal is written to the audit log
//   OVR33_02  another email address is not affected
// Every run uses its own made-up email addresses, so no demo account is ever locked and the spec passes on a used
// database. The correct-password case (still refused while locked), the clearing after a successful sign-in and the
// per-client limit of link requests are covered by the unit tests (AuthServiceTests OVR33_...): from this machine
// every spec shares one client address, so spending its link requests here would make other specs fail.
import { request } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { note, toasts } from '../lib/ui';
import { API, apiAs } from '../lib/api';

const MSG02 = 'Email hoặc mật khẩu không chính xác.';
const MSG332 = 'Bạn đã đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.';

// The default limit (SignInLimit:MaxFailures)
const MAX_FAILURES = 5;

const run = Date.now().toString(36).toLowerCase();

async function signInOnThePage(page: import('@playwright/test').Page, email: string, password: string): Promise<string> {
  await page.goto('/login');
  await page.locator('input').first().fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  return toasts(page);
}

test('OVR33_01 [SSAWP-179] after 5 failed sign-ins the address is refused with MSG332 and the refusal is logged', async ({ page }) => {
  // Six sign-ins through the page, each waiting for its message
  test.setTimeout(90_000);
  const email = `khoa_${run}@example.test`;

  for (let attempt = 1; attempt <= MAX_FAILURES; attempt++) {
    expect(await signInOnThePage(page, email, 'Wrong@12345'), `attempt ${attempt}`).toContain(MSG02);
  }

  expect(await signInOnThePage(page, email, 'Wrong@12345')).toContain(MSG332);
  await expect(page).toHaveURL(/\/login/);

  // The API answers 429 Too Many Requests, like the link-request limit (MSG58)
  const anon = await request.newContext({ baseURL: API });
  const refusedByApi = await anon.post('/api/auth/login', { data: { email, password: 'Wrong@12345' } });
  expect(refusedByApi.status()).toBe(429);
  expect((await refusedByApi.json()).code).toBe('MSG332');

  // The refusal is in the audit log with its reason (checked through the API: the page shows the same entry)
  const admin = await apiAs('admin');
  const res = await admin.get('/api/system/audit-logs', { params: { pageSize: 50, action: 'USER_LOGIN_FAILED', search: email } });
  const entries = (await res.json()).data.items as { newValues: string }[];
  const refusals = entries.filter((entry) => entry.newValues.includes('TooManyFailedSignIns'));
  expect(refusals, 'one entry for each refused sign-in: the page and the API call').toHaveLength(2);
});

test('OVR33_02 [SSAWP-346] a locked address does not lock another address', async ({ page }) => {
  const lockedEmail = `khoa2_${run}@example.test`;
  const otherEmail = `khac_${run}@example.test`;
  note(test, 'deviation', 'The failures that lock the first address are sent through the API as set-up; OVR33_01 drives them on the page.');
  const anon = await request.newContext({ baseURL: API });
  for (let attempt = 1; attempt <= MAX_FAILURES; attempt++) {
    await anon.post('/api/auth/login', { data: { email: lockedEmail, password: 'Wrong@12345' } });
  }
  const locked = await anon.post('/api/auth/login', { data: { email: lockedEmail, password: 'Wrong@12345' } });
  expect(locked.status(), 'the first address is locked').toBe(429);

  expect(await signInOnThePage(page, otherEmail, 'Wrong@12345')).toContain(MSG02);
});
