// Jira: none yet - one initial role when the System Administrator creates an account.
// Requirements: UC-53 (step 3 "selects an initial role", E1 -> MSG01), BR-46; OVR-04 / BR-68 (a staff account is
// never a Parent account, so Parent is never combined with another role).
//
// Every run creates its own staff account (unique email), so the spec also passes on a used database.
import { test, expect } from '../lib/fixtures';
import { login, toasts } from '../lib/ui';
import { apiAs } from '../lib/api';

test.describe.configure({ mode: 'serial' });

const MSG38 = 'Tạo tài khoản người dùng thành công.';

const run = Date.now().toString(36);
// A valid person name (OVR-16, OVR-17)
const staff = { email: `pwrole_${run}@example.test`, fullName: 'Phạm Thị Vai', staffCode: `GVROLE${run}`.toUpperCase() };

test('ROLE_01 [UC-53] Create form allows exactly one initial role (UC-53, BR-46)', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  const form = page.locator('form', { hasText: 'Tạo tài khoản mới' });

  // Roles are a single choice: no role checkboxes, one radio checked by default. The only checkbox of the form is
  // "Kích hoạt tài khoản ngay" (OVR-07).
  await expect(form.locator('input[type="checkbox"][name="newRole"]')).toHaveCount(0);
  await expect(form.locator('input[type="checkbox"]')).toHaveCount(1);
  const radios = form.locator('input[type="radio"][name="newRole"]');
  expect(await radios.count()).toBeGreaterThan(1);
  await expect(form.locator('input[type="radio"][name="newRole"]:checked')).toHaveCount(1);

  // Picking a second role replaces the first
  await form.locator('input[type="radio"][name="newRole"]:not([value="Teacher"])').first().check();
  await form.locator('input[type="radio"][value="Teacher"]').check();
  await expect(form.locator('input[type="radio"][name="newRole"]:checked')).toHaveCount(1);
  await expect(form.locator('input[type="radio"][value="Teacher"]')).toBeChecked();

  await form.getByPlaceholder('Họ và tên *').fill(staff.fullName);
  await form.getByPlaceholder('Email *').fill(staff.email);
  await form.getByLabel('Mã nhân viên').fill(staff.staffCode);                     // OVR-66: a Teacher needs a staff code
  await form.getByRole('button', { name: 'Tạo tài khoản' }).click();
  expect(await toasts(page)).toContain(MSG38);

  await page.getByPlaceholder('Tìm theo họ tên, email, SĐT...').fill(staff.email);
  const row = page.locator('tbody tr', { hasText: staff.email });
  await expect(row).toContainText('Teacher');
  await expect(row).not.toContainText('Admin');
});

test('ROLE_02 [UC-53] API refuses a new account with several roles or none with MSG01 (UC-53 E1)', async () => {
  // The UI can no longer send this; the API check guards other clients.
  const admin = await apiAs('admin');
  for (const roles of [['Teacher', 'Office'], []]) {
    const res = await admin.post('/api/Admin/users', {
      data: { email: `pwbad_${run}_${roles.length}@example.test`, fullName: 'Trần Văn Sai', roles },
    });
    const body = await res.json();
    expect(body.success, JSON.stringify(body)).toBe(false);
    expect(body.code).toBe('MSG01');
    expect(body.errors.join(' '), 'refused for its roles, not for another field').toContain('vai trò');
  }
});

test('ROLE_03 [OVR-04] Edit roles never combines Parent with a staff role (BR-68)', async ({ page }) => {
  // Uses the Teacher account created by ROLE_01
  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByPlaceholder('Tìm theo họ tên, email, SĐT...').fill(staff.email);
  await page.getByRole('button', { name: 'Lọc' }).click();
  const row = page.locator('tbody tr', { hasText: staff.email });
  await expect(row).toBeVisible();
  await row.getByTitle('Phân quyền vai trò').click();
  // The role editor of a staff account lists the staff roles only: Parent is not offered at all (OVR-04)
  // One role per account (OVR-50): the editor offers the roles as radio buttons
  const roleOptions = page.locator('label', { has: page.locator('input[type="radio"]') });
  await expect(roleOptions.filter({ hasText: /^\s*Teacher/ })).toHaveCount(1);
  await expect(roleOptions.filter({ hasText: /^\s*Parent/ })).toHaveCount(0);

  const admin = await apiAs('admin');
  const list = await (await admin.get('/api/Admin/users', { params: { search: staff.email } })).json();
  const id = (list.data.items ?? list.data).find((u: any) => u.email === staff.email).id;
  const res = await (await admin.put(`/api/Admin/users/${id}/roles`, { data: { roles: ['Teacher', 'Parent'] } })).json();
  expect(res.success).toBe(false);
  expect(res.code).toBe('MSG01');
});
