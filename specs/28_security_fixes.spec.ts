// Security fixes of 10/12/2026:
// - OVR-24 (BR-80): within SAWP no one creates a System Administrator account or grants the role (UC-53 A5).
// - OVR-40 (BR-65): the System Administrator does not reset other users' passwords (UC-60 removed).
// - OVR-61 (BR-47): the [Hồ sơ] window only shows the profile an account is linked to; the link never changes.
// - OVR-26 (BR-62): the audit entry of a new contact note holds no note text.
// - OVR-45 (UC-34): only Service Staff restore a cancelled meal.
// - OVR-51 (UC-47): a whole-school notice reaches the five school roles, never the System Administrator or the sender.
// No Jira issue covers these decisions.
import { test, expect } from '../lib/fixtures';
import { login, note, toasts } from '../lib/ui';
import { apiAs } from '../lib/api';
import { addDays, today, apiNow } from '../lib/data';

const run = Date.now().toString(36);

/** The [Hồ sơ] button of the first account row (found by its tooltip: the sidebar also has "Hồ sơ cá nhân"). */
function profileButton(page: import('@playwright/test').Page) {
  return page.locator('button[title="Xem hồ sơ người giám hộ hoặc nhân sự liên kết với tài khoản"]').first();
}

/** The list rows of User Account Management, once loaded. */
async function openUserAccounts(page: import('@playwright/test').Page) {
  await login(page, 'admin');
  await page.goto('/admin/users');
  await expect(page.getByRole('heading', { name: 'Quản lý Tài khoản & Phân quyền' })).toBeVisible();
  await expect(profileButton(page)).toBeVisible();
}

test('OVR24_01 BR-80: the account form offers no System Administrator role, and the API refuses it', async ({ page }) => {
  await openUserAccounts(page);
  await page.getByRole('button', { name: 'Tạo tài khoản' }).first().click();
  const roleChoices = page.locator('input[type="radio"][name="newRole"]');
  await expect(roleChoices.first()).toBeVisible();
  const values = await roleChoices.evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));
  expect(values).not.toContain('Admin');
  expect(values).not.toContain('Parent');

  // The API refuses it too (checked directly: the form no longer offers it)
  const admin = await apiAs('admin');
  const res = await admin.post('/api/admin/users', {
    data: { email: `qt_${run}@example.test`, fullName: 'Quản Trị Thử', roles: ['Admin'], enableNow: false },
  });
  expect(res.status()).toBe(400);
  expect(await res.text()).toContain('Vai trò Quản trị hệ thống chỉ do đơn vị vận hành SAWP cấp hoặc thu hồi, ngoài giao diện SAWP.');
  expect(await res.text()).not.toContain('BR-80'); // no requirement ids in user-facing text
});

test('OVR40_01 BR-65: no password reset button for the System Administrator; the endpoint is gone', async ({ page }) => {
  await openUserAccounts(page);
  await expect(page.getByRole('button', { name: /^MK$/ })).toHaveCount(0);

  const admin = await apiAs('admin');
  const res = await admin.post('/api/admin/users/2/reset-password', { data: { newPassword: 'Temp@12345' } });
  expect([404, 405]).toContain(res.status());
});

test('OVR61_01 BR-47: the [Hồ sơ] window only shows the linked profile; the link cannot be changed', async ({ page }) => {
  await openUserAccounts(page);
  await profileButton(page).click();
  const dialog = page.getByRole('dialog', { name: 'Hồ sơ liên kết' });
  await expect(dialog).toContainText('không đổi liên kết');
  await expect(dialog.getByRole('combobox')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: /Lưu liên kết|Gỡ liên kết/ })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Đóng' }).last().click();

  const admin = await apiAs('admin');
  const res = await admin.put('/api/admin/users/2/profile-link', { data: { profileType: 'Guardian', profileId: 1 } });
  expect([404, 405]).toContain(res.status());
});

test('OVR26_01 BR-62: the audit entry of a new contact note holds no note text', async () => {
  note(test, 'deviation', 'The note is recorded through the API as set-up (spec 09 drives the contact note screens); the check is the audit entry, which no screen shows raw.');
  const office = await apiAs('office1');
  // Set-up: an unexcused absence of the last three weeks with no contact note in effect
  const res = await office.get(`/api/attendance/absences-without-contact-note?from=${addDays(today(), -21)}&to=${today()}`);
  const absences = ((await res.json()).data ?? []) as { recordId: number }[];
  test.skip(absences.length === 0, 'no unexcused absence without a contact note in the last three weeks');

  const noteText = `Kiểm thử nhật ký ${run}: phụ huynh báo con bị sốt`;
  const created = await office.post(`/api/attendance/records/${absences[0].recordId}/contact-notes`, {
    data: { contactedAt: apiNow().toISOString(), channel: 'Phone', outcome: 'Reached', note: noteText },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const noteId = String((await created.json()).data.id);

  // The audit entry of that note (read by the System Administrator, who must not see the text)
  const admin = await apiAs('admin');
  const logs = await admin.get('/api/system/audit-logs?action=ATTENDANCE_CONTACT_NOTE_CREATE&pageSize=20');
  const items = ((await logs.json()).data?.items ?? []) as { entityId?: string; newValues?: string }[];
  const entry = items.find((item) => item.entityId === noteId);
  expect(entry, 'the audit entry of the new note').toBeTruthy();
  expect(entry!.newValues ?? '').not.toContain(noteText);
  expect(entry!.newValues ?? '').not.toContain('"Note"');
  expect(entry!.newValues ?? '').toContain(`"AttendanceRecordId":${absences[0].recordId}`);
});

test('OVR45_01 UC-34: only Service Staff restore a meal', async () => {
  // Refused roles, checked through the API (no other role has a restore button)
  const restore = { studentId: 1, date: '2026-12-31', reason: 'Kiểm thử' };
  for (const account of ['teacher1', 'office1', 'admin']) {
    const api = await apiAs(account);
    expect((await api.post('/api/lunch/restore-meal', { data: restore })).status(), account).toBe(403);
  }
});

test('OVR51_01 UC-47: a whole-school notice reaches the school roles, not the System Administrator or the sender', async ({ page }) => {
  const title = `Kiểm thử thông báo toàn trường ${run}`;
  await login(page, 'office1');
  await page.goto('/notifications/broadcast');
  // The scope list (CustomSelect) shows the selected option's text; "Toàn trường" is the default
  await expect(page.getByText(/Toàn trường \(Phụ huynh và nhân sự nhà trường/).first()).toBeVisible();
  await expect(page.getByText('Tất cả tài khoản đang hoạt động')).toHaveCount(0);
  await page.getByPlaceholder('Ví dụ: Lịch nghỉ Lễ & Họp phụ huynh học kỳ I').fill(title);
  await page.getByPlaceholder('Nhập nội dung ngắn gọn, rõ ràng gửi tới phụ huynh/cán bộ...').fill('Nội dung kiểm thử.');
  await page.getByRole('button', { name: 'Phát thông báo ngay' }).click();
  expect(await toasts(page)).toMatch(/Đã phát thông báo|người nhận/);

  // Who received it (other users' notifications, read through the API)
  const received = async (account: string) => {
    const api = await apiAs(account);
    const body = await (await api.get('/api/notifications?page=1&size=50')).json();
    return JSON.stringify(body).includes(title);
  };
  expect(await received('teacher1'), 'a Teacher').toBe(true);
  expect(await received('parent1'), 'a Parent').toBe(true);
  expect(await received('admin'), 'the System Administrator').toBe(false);
  expect(await received('office1'), 'the sender').toBe(false);
});
