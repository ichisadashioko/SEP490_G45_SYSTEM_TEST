// One role per account, decided 10/12/2026:
// - OVR-50 (BR-73, UC-53): an account has exactly one role. The role editor offers one choice, a role change
//   with several roles is refused and the role stays, and the database refuses a second role for an account.
// No Jira issue covers this decision.
import { test, expect } from '../lib/fixtures';
import { confirmDialog, login, note } from '../lib/ui';
import { apiAs } from '../lib/api';

const run = Date.now().toString(36);

/** The roles of the account with this email, read through the API. */
async function rolesOf(email: string): Promise<string[]> {
  const admin = await apiAs('admin');
  const res = await admin.get(`/api/admin/users?search=${encodeURIComponent(email)}&pageIndex=1&pageSize=10`);
  const items = (await res.json()).data.items as { email: string; roles: string[] }[];
  const account = items.find((item) => item.email === email);
  expect(account, `account ${email}`).toBeTruthy();
  return account!.roles;
}

/** Creates a staff account that is not activated yet, so its role may still change. */
async function createStaffAccount(email: string, fullName: string, role: string, staffCode: string) {
  const admin = await apiAs('admin');
  const res = await admin.post('/api/admin/users', {
    data: { email, fullName, roles: [role], enableNow: false, staffCode },
  });
  expect(res.status(), await res.text()).toBe(200);
}

test('OVR50_01 BR-73, UC-53: the role editor offers one role, and saving leaves exactly one', async ({ page }) => {
  note(test, 'deviation', 'The account is created through the API as set-up (spec 28 drives the account form).');
  const email = `motvaitro_${run}@example.test`;
  await createStaffAccount(email, 'Một Vai Trò', 'Teacher', `GV${run}A`.toUpperCase());

  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByPlaceholder('Tìm theo họ tên, email, SĐT...').fill(email);
  await page.getByPlaceholder('Tìm theo họ tên, email, SĐT...').press('Enter');
  const row = page.locator('tr', { hasText: email });
  await row.getByRole('button', { name: /Quyền/ }).click();
  await expect(page.getByRole('heading', { name: `Phân quyền: ${email}` })).toBeVisible();

  // Radio buttons, not check boxes: picking a role clears the other one
  const choices = page.locator('input[type="radio"][name="account-role"]');
  expect(await choices.count()).toBeGreaterThan(1);
  const teacherChoice = page.locator('label', { hasText: 'Teacher' }).locator('input[type="radio"]');
  const officeChoice = page.locator('label', { hasText: 'OfficeStaff' }).locator('input[type="radio"]');
  await expect(teacherChoice).toBeChecked();
  await officeChoice.check();
  await expect(teacherChoice).not.toBeChecked();
  await expect(page.locator('input[type="radio"][name="account-role"]:checked')).toHaveCount(1);

  await page.getByRole('button', { name: 'Lưu vai trò' }).click();
  await confirmDialog(page).getByRole('button', { name: 'Xác nhận' }).click();
  await expect(page.getByRole('heading', { name: `Phân quyền: ${email}` })).toHaveCount(0);

  // The account now has the new role only (checked through the API)
  expect(await rolesOf(email)).toEqual(['OfficeStaff']);
});

test('OVR50_02 BR-73: a role change with two roles is refused and the role stays', async () => {
  const email = `haivaitro_${run}@example.test`;
  await createStaffAccount(email, 'Hai Vai Trò', 'Teacher', `GV${run}B`.toUpperCase());
  const admin = await apiAs('admin');
  const list = await admin.get(`/api/admin/users?search=${encodeURIComponent(email)}&pageIndex=1&pageSize=10`);
  const accountId = ((await list.json()).data.items as { id: number; email: string }[]).find((item) => item.email === email)!.id;

  const res = await admin.put(`/api/admin/users/${accountId}/roles`, { data: { roles: ['Teacher', 'OfficeStaff'] } });
  expect(res.status()).toBe(400);
  expect(await res.text()).toContain('Vui lòng chọn đúng một vai trò.');
  expect(await rolesOf(email)).toEqual(['Teacher']);
});
