// OVR-25 – UC-67 Create Parent Accounts: Office Staff create Parent accounts directly from guardian records; there is
// no account request and no approval (UC-68 removed). The System Administrator reads a list of the created accounts.
// Requirements: UC-67 (N1, A1, A2, E1-E3), BR-63, BR-64, BR-66, BR-67, BR-68, BR-76, MSG60, MSG131, MSG135, MSG139,
// MSG325. No Jira issue covers OVR-25 (SSAWP-153 was the request-and-review flow it replaces).
// OVR-21 and OVR-63 – UC-11 A2, BR-69: Office Staff change a Parent account's email with no review; the link goes to
// the new address and, once it is confirmed, the old address is told (MSG340). Jira SSAWP-154 (email changes only by
// the school, confirmed by link).
// Needs MailHog (:1025 / :8025) for the activation emails.
//
// Every run creates its own students and guardian records (unique codes, names and emails), so it also passes on a
// used database.
import { request as pwRequest, type Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { confirmDialog, login, note, toasts } from '../lib/ui';
import { apiAs, API } from '../lib/api';
import { messagesTo, waitForLink } from '../lib/mailhog';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36);

/**
 * A word made of letters only, from the run id, so that every run has its own guardian names. Person names allow
 * Vietnamese letters only (BR-78), and the run id also holds digits: each digit becomes the letter at that place in
 * the alphabet (0 → a, 1 → b, ...).
 */
function lettersOnly(text: string): string {
  const alphabet = 'abcdefghij';
  let word = '';
  for (const character of text) {
    const isDigit = character >= '0' && character <= '9';
    if (isDigit) {
      word += alphabet[Number(character)];
    } else {
      word += character;
    }
  }
  return word.charAt(0).toUpperCase() + word.slice(1);
}

const runWord = lettersOnly(run);
const mail = (n: string) => `pa_${n}_${run}@example.test`;

/** The guardian records of this run: two that can get an account, one with a staff email, one without email. */
const G = {
  a: { name: `Phụ Huynh An ${runWord}`, email: mail('a') },
  b: { name: `Phụ Huynh Bình ${runWord}`, email: mail('b') },
  staff: { name: `Phụ Huynh Giáo ${runWord}`, email: 'teacher1@sawp.edu.vn' },   // email of a staff account (BR-68)
  none: { name: `Phụ Huynh Không ${runWord}`, email: '' },
  imported: { name: `Phụ Huynh Nhập ${runWord}`, email: mail('i') },
};
const PASSWORD = 'Parent@2026';

// SRS 4.2 texts
const MSG60_TWO = 'Đã tạo 2 tài khoản phụ huynh; liên kết kích hoạt đã được gửi qua email.';
const MSG325_TWO = 'Tạo 2 tài khoản phụ huynh? Hãy đối chiếu email của từng người giám hộ với phiếu nhập học trước khi xác nhận.';
const MSG08 = 'Lưu thông tin thành công.';

/** Guardian record ids of this run, by key of G. */
const guardianIds: Record<string, number> = {};

test.beforeAll(async () => {
  // Set-up: one student per guardian record, created with the student form API (no accounts are created)
  const office = await apiAs('office1');
  // The staff email is the same in every run: a record of an earlier run is used with its stored name (OVR-67)
  const staffRecords = (await (await office.get(`/api/students/guardian-records?search=${G.staff.email}`)).json()).data as { fullName: string; email?: string }[];
  const earlierStaffRecord = staffRecords.find((record) => record.email === G.staff.email);
  if (earlierStaffRecord) {
    G.staff.name = earlierStaffRecord.fullName;
  }
  let n = 0;
  for (const [key, g] of Object.entries(G)) {
    n++;
    const res = await office.post('/api/students', {
      data: {
        studentCode: `HS${run}P${n}`.toUpperCase(), fullName: `Học Sinh Thứ ${lettersOnly(String(n))}`,
        dateOfBirth: '2019-01-01', gender: 'Nam',
        initialGuardian: {
          fullName: g.name, email: g.email || undefined, phoneNumber: '091234567' + n,
          address: '12 Phố Huế, Hà Nội', relationship: 2, isPrimaryContact: true,
        },
      },
    });
    expect(res.status(), await res.text()).toBe(200);
  }
  // The guardian record ids (the staff-email record may be one of an earlier run: same email, same record)
  for (const [key, g] of Object.entries(G)) {
    const search = g.email || g.name;
    const list = await office.get(`/api/account-requests/guardians-without-account/paged?search=${encodeURIComponent(search)}&pageSize=50`);
    const items = (await list.json()).data.items as { guardianId: number; fullName: string; email?: string }[];
    const found = items.find((i) => (g.email ? i.email === g.email : i.fullName === g.name));
    expect(found, `guardian record of ${key}`).toBeTruthy();
    guardianIds[key] = found!.guardianId;
  }
});

function guardianRow(page: Page, text: string) {
  return page.getByLabel('Phụ huynh chưa có tài khoản').locator('tbody tr', { hasText: text });
}

async function searchGuardians(page: Page, text: string) {
  await page.getByPlaceholder(/Tìm theo tên/).fill(text);
  await page.getByRole('button', { name: 'Tìm', exact: true }).click();
}

test('OVR25_01 UC-67 step 3, E1: the checks of every row, a staff email refused (BR-64, BR-68)', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/office/account-requests');
  await expect(page.getByRole('heading', { name: 'Tài khoản phụ huynh' })).toBeVisible();
  await searchGuardians(page, runWord);
  await expect(guardianRow(page, G.a.name)).toContainText('Đủ điều kiện');
  await expect(guardianRow(page, G.none.name)).toContainText('chưa có email');
  await expect(guardianRow(page, G.none.name).getByRole('checkbox')).toBeDisabled();

  await searchGuardians(page, G.staff.email);
  const staffRow = guardianRow(page, G.staff.email).first();
  await expect(staffRow).toContainText('tài khoản nhân sự');
  await expect(staffRow.getByRole('checkbox')).toBeDisabled();
});

test('OVR25_02 UC-67 N1: Office Staff confirm (MSG325) and the accounts are created at once, no approval (MSG60, BR-63, BR-66)', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/office/account-requests');
  await searchGuardians(page, runWord);
  await guardianRow(page, G.a.name).getByRole('checkbox').check();
  await guardianRow(page, G.b.name).getByRole('checkbox').check();
  const since = Date.now() - 5000;
  await page.locator('#btn-create-accounts').click();

  const dialog = confirmDialog(page);
  await expect(dialog).toContainText(MSG325_TWO);
  await expect(dialog).toContainText(G.a.email);
  await dialog.getByRole('button', { name: 'Tạo tài khoản' }).click();
  expect(await toasts(page)).toContain(MSG60_TWO);

  const result = page.getByLabel('Kết quả tạo tài khoản');
  await expect(result.locator('tbody tr', { hasText: G.a.name })).toContainText('Đã tạo, chờ kích hoạt');
  await expect(result.locator('tbody tr', { hasText: G.b.name })).toContainText('Đã tạo, chờ kích hoạt');
  await searchGuardians(page, runWord);
  await expect(guardianRow(page, G.a.name)).toHaveCount(0);

  // The account (checked through the API, the Office Staff screens do not show it): email as login, Pending
  // Activation, no password, Parent role (BR-63)
  const admin = await apiAs('admin');
  const users = (await (await admin.get(`/api/admin/users?search=${encodeURIComponent(G.a.email)}&pageSize=5`)).json()).data.items as any[];
  expect(users).toHaveLength(1);
  expect(users[0].status).toBe('PendingActivation');
  expect(users[0].roles).toEqual(['Parent']);
  const link = await waitForLink(G.a.email, 'activate', since);

  // The holder activates the account and sees the child linked through the guardian record (BR-66)
  await page.goto(link);
  await page.locator('#new-password').fill(PASSWORD);
  await page.locator('#confirm-password').fill(PASSWORD);
  await page.locator('#btn-set-password').click();
  expect(await toasts(page)).toContain('Đổi mật khẩu thành công.');
  const parent = await apiAs(G.a.email, PASSWORD);
  const children = JSON.stringify(await (await parent.get('/api/guardians/my-children')).json());
  expect(children).toContain(`HS${run}P1`.toUpperCase());
});

test('OVR25_03 UC-67 A1, A2: Tài khoản đã tạo shows each status; resend the link to a corrected email (UC-11 A1)', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/office/account-requests?tab=created');
  const list = page.getByLabel('Tài khoản đã tạo');
  await list.getByLabel('Tìm tài khoản đã tạo').fill(runWord);
  await list.getByRole('button', { name: 'Tìm' }).click();
  const rowA = list.locator('tbody tr', { hasText: G.a.name });
  await expect(rowA).toContainText('Đã kích hoạt');
  await expect(rowA.getByRole('button', { name: /Gửi lại liên kết kích hoạt/ })).toHaveCount(0);

  const corrected = mail('b2');
  const since = Date.now() - 5000;
  const rowB = list.locator('tbody tr', { hasText: G.b.name });
  await expect(rowB).toContainText('Đã tạo, chờ kích hoạt');
  page.once('dialog', (d) => d.accept(corrected));
  await rowB.getByRole('button', { name: /Gửi lại liên kết kích hoạt/ }).click();
  expect(await toasts(page)).toContain(MSG08);
  await waitForLink(corrected, 'activate', since);
  await expect(rowB).toContainText(corrected);
});

test('OVR25_04 UC-67 E1: a selection where no row can be created saves nothing and says why per row (MSG139)', async ({ page }) => {
  note(test, 'deviation', 'The guardian is put in the selection through the page address (as the student guardians section does), since the list does not let a guardian that fails a check be ticked.');
  await login(page, 'office1');
  await page.goto(`/office/account-requests?guardianIds=${guardianIds.none}`);
  expect(await toasts(page)).toContain(`${G.none.name}: Hồ sơ người giám hộ chưa có email – không tạo tài khoản.`);
  await expect(confirmDialog(page)).toHaveCount(0);

  const office = await apiAs('office1');
  const created = await office.get(`/api/account-requests/created/paged?search=${encodeURIComponent(G.none.name)}`);
  expect((await created.json()).data.totalCount).toBe(0);
});

test('OVR25_05 UC-67 step 1 from the import result: the creation records the import as its source (UC-09 A4)', async ({ page }) => {
  note(test, 'deviation', 'Opens the address that the student import result button opens, instead of importing a file (the import has its own specs).');
  await login(page, 'office1');
  await page.goto(`/office/account-requests?guardianIds=${guardianIds.imported}&source=Import&ref=hoc_sinh_${run}.xlsx`);
  const dialog = confirmDialog(page);
  await expect(dialog).toContainText('Tạo 1 tài khoản phụ huynh?');
  await dialog.getByRole('button', { name: 'Tạo tài khoản' }).click();
  expect(await toasts(page)).toContain('Đã tạo 1 tài khoản phụ huynh');
});

test('OVR25_06 OVR-25: the System Administrator reads the created accounts, read only; the review is gone', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/account-requests');
  await expect(page.getByRole('heading', { name: 'Tài khoản phụ huynh' })).toBeVisible();
  const list = page.getByLabel('Tài khoản Giáo vụ đã tạo');
  await list.getByLabel('Tìm tài khoản đã tạo').fill(runWord);
  await list.getByRole('button', { name: 'Tìm' }).click();
  await expect(list.locator('tbody tr', { hasText: G.a.name })).toContainText('Đã kích hoạt');
  await expect(list.locator('tbody tr', { hasText: G.imported.name })).toContainText('Từ kết quả nhập Excel');
  await expect(list.locator('tbody').getByRole('button')).toHaveCount(0);
  await expect(list.locator('tbody').getByRole('checkbox')).toHaveCount(0);

  // Endpoints (checked through the API): the review endpoints are gone; only Office Staff create accounts
  const admin = await apiAs('admin');
  expect((await admin.get('/api/account-requests/review/paged')).status()).toBe(404);
  expect((await admin.post('/api/account-requests/1/decisions', { data: { approveAllValid: true } })).status()).toBe(404);
  expect((await admin.post('/api/account-requests', { data: { guardianIds: [guardianIds.b] } })).status()).toBe(403);
  for (const user of ['teacher1', 'parent1']) {
    const api = await apiAs(user);
    expect((await api.get('/api/account-requests/created/paged')).status(), user).toBe(403);
    expect((await api.post('/api/account-requests', { data: { guardianIds: [guardianIds.b] } })).status(), user).toBe(403);
  }
  const anon = await pwRequest.newContext({ baseURL: API });
  expect((await anon.get('/api/account-requests/created/paged')).status()).toBe(401);
});

// ---- OVR-21, OVR-63: Office Staff change a Parent account's email, with no review ----

/** The text of MSG340 up to the time, which differs per run. */
const MSG340_START = 'Email đăng nhập của tài khoản SAWP của bạn đã được nhà trường thay đổi lúc';
const changedEmail = mail('a2');

function parentRow(page: Page, text: string) {
  return page.getByLabel('Đổi email phụ huynh').locator('tbody tr', { hasText: text });
}

test('OVR21_01 [SSAWP-154] UC-11 A2: Office Staff change a Parent email directly; refused addresses are shown at the field (BR-64, BR-68)', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/office/account-requests?tab=email-change');
  const tab = page.getByLabel('Đổi email phụ huynh');
  await tab.getByLabel('Tìm phụ huynh đã có tài khoản').fill(G.a.email);
  await tab.getByRole('button', { name: 'Tìm' }).click();
  await parentRow(page, G.a.name).getByRole('button', { name: 'Đổi email' }).click();

  const form = page.getByLabel('Đổi email đăng nhập');
  await form.getByLabel('Email mới').fill('teacher1@sawp.edu.vn');
  await form.locator('#btn-send-email-change').click();
  await expect(form.getByRole('alert')).toContainText('Email thuộc một tài khoản nhân sự');

  const since = Date.now() - 5000;
  await form.getByLabel('Email mới').fill(changedEmail);
  await form.locator('#btn-send-email-change').click();
  expect(await toasts(page)).toContain(`Đã gửi liên kết xác nhận đổi email tới ${changedEmail}.`);
  await expect(parentRow(page, G.a.name)).toContainText(changedEmail);
  await waitForLink(changedEmail, 'confirm-email-change', since);

  // Until the link is opened the account keeps signing in with the old address (BR-69), checked through the API
  await apiAs(G.a.email, PASSWORD);
});

test('OVR63_01 [SSAWP-154] BR-69: the Parent confirms the new address; the old address gets MSG340, with no link and no new address', async ({ page }) => {
  const since = Date.now() - 60_000;
  const link = await waitForLink(changedEmail, 'confirm-email-change', since);
  await page.goto(link);
  await page.locator('#btn-confirm-email-change').click();
  expect(await toasts(page)).toContain('Đã xác nhận thay đổi email đăng nhập thành công.');

  // MSG340 to the old address (read from MailHog, the app does not show another user's mail)
  let notice = '';
  for (let attempt = 0; attempt < 20 && notice === ''; attempt++) {
    const messages = await messagesTo(G.a.email);
    const found = messages.find((m) => m.body.includes(MSG340_START));
    if (found) {
      notice = found.body;
    } else {
      await page.waitForTimeout(500);
    }
  }
  expect(notice, 'MSG340 reaches the old address').toContain('Nếu bạn không yêu cầu thay đổi này, vui lòng liên hệ ngay với nhà trường.');
  expect(notice).not.toContain(changedEmail);
  expect(notice).not.toContain('<a ');

  // The account signs in with the new address, and the guardian record changed with it (UC-11 A2)
  await apiAs(changedEmail, PASSWORD);
  await login(page, 'office1');
  await page.goto('/office/account-requests?tab=email-change');
  const tab = page.getByLabel('Đổi email phụ huynh');
  await tab.getByLabel('Tìm phụ huynh đã có tài khoản').fill(changedEmail);
  await tab.getByRole('button', { name: 'Tìm' }).click();
  await expect(parentRow(page, G.a.name).locator('td').nth(1)).toHaveText(changedEmail);
});

test('OVR21_02 [SSAWP-154] no System Administrator review: the review tab and its endpoints are gone; only Office Staff change a Parent email', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/account-requests');
  await expect(page.getByRole('heading', { name: 'Tài khoản phụ huynh' })).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(0);

  const admin = await apiAs('admin');
  expect((await admin.get('/api/account-requests/email-change/review')).status()).toBe(404);
  expect((await admin.post('/api/account-requests/email-change/1/decide', { data: { approve: true } })).status()).toBe(404);
  expect((await admin.post('/api/account-requests/email-change', { data: { guardianId: guardianIds.b, newEmail: mail('x') } })).status()).toBe(403);
  const teacher = await apiAs('teacher1');
  expect((await teacher.post('/api/account-requests/email-change', { data: { guardianId: guardianIds.b, newEmail: mail('x') } })).status()).toBe(403);
});
