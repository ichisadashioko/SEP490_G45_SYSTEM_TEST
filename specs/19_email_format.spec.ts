// Email format check (no Jira issue): the backend checks email addresses with the EmailValidation library and also
// refuses a quoted local part and an IP address domain; the frontend checks the format with the browser's own
// <input type="email"> rule plus a dot in the domain. UC-66 E1 (MSG01) on the forgot-password page.
// Every run uses its own address for the accepted case, so the spec also passes on a used database.
import { request } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { toasts } from '../lib/ui';
import { API } from '../lib/api';

const MSG01 = 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.';
const MSG56 = 'Nếu địa chỉ email đã được đăng ký, một đường liên kết sẽ được gửi đến hộp thư của bạn. Vui lòng kiểm tra email.';
const FORGOT_PASSWORD_PATH = '/api/auth/forgot-password';

// Addresses both the frontend and the backend refuse, each with the reason
const REFUSED_ADDRESSES = [
  'an@school', //               no dot in the domain
  'an @example.com', //         space
  'a@b@example.com', //         two "@"
  'nguyễn@example.com', //      letter outside ASCII
  '"a b"@example.com', //       quoted local part
  'user@[127.0.0.1]', //        IP address instead of a domain
];

const run = Date.now().toString(36);

for (const address of REFUSED_ADDRESSES) {
  test(`EMAIL_01 [UC-66 E1] the forgot-password page refuses ${address} without calling the API`, async ({ page }) => {
    let apiCalled = false;
    page.on('request', (sentRequest) => {
      if (sentRequest.url().includes(FORGOT_PASSWORD_PATH)) {
        apiCalled = true;
      }
    });

    await page.goto('/forgot-password');
    await page.locator('#forgot-email').fill(address);
    await page.locator('#btn-forgot-submit').click();

    expect(await toasts(page)).toContain(MSG01);
    expect(apiCalled, 'the check runs in the browser').toBe(false);
  });
}

test('EMAIL_02 [UC-66] the forgot-password page accepts a well-formed address', async ({ page }) => {
  await page.goto('/forgot-password');
  await page.locator('#forgot-email').fill(`pw_email_${run}@example.test`);
  await page.locator('#btn-forgot-submit').click();

  expect(await toasts(page)).toContain(MSG56);
});

test('EMAIL_03 [UC-66 E1] the API refuses the same addresses (MSG01) and accepts a well-formed one', async () => {
  const api = await request.newContext({ baseURL: API });

  for (const address of REFUSED_ADDRESSES) {
    const response = await api.post(FORGOT_PASSWORD_PATH, { data: { email: address } });
    const body = await response.json();
    expect(body.success, `${address} is refused`).toBe(false);
    expect(body.message, `${address} gets MSG01`).toBe(MSG01);
  }

  const accepted = await api.post(FORGOT_PASSWORD_PATH, { data: { email: `pw_email_api_${run}@example.test` } });
  const acceptedBody = await accepted.json();
  expect(acceptedBody.success).toBe(true);

  await api.dispose();
});
