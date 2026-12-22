// OVR-30 – UC-08 A2 / E2, BR-81, MSG326–MSG328: Office Staff delete a student created by mistake, only while it has no
// history; a student with history is refused and kept.
// OVR-54 – UC-53 A6, BR-64, BR-68, BR-77, MSG338: the staff import warns about an email of a guardian record, and the
// warning is acknowledged before confirming. The account form (UC-53 step 3) takes the optional staff code, position and
// department, refuses a staff code already in use, and takes an email that only a Disabled account uses (BR-64, A5).
// OVR-66 – UC-53 step 3, A6, A8, BR-83, MSG342, MSG343, MSG47: a Teacher account needs a staff code in the fixed
// format (form and import), and the System Administrator corrects the staff code and position afterwards.
// OVR-65 – UC-10 A2, MSG118, MSG341: unlinking a guardian who has a Parent account warns that the account will no
// longer see the student.
// No Jira issue covers these decisions.
import { test, expect } from '../lib/fixtures';
import { rowMessages, rowMessagesText } from '../lib/import-groups';
import { confirmDialog, login, note, toasts } from '../lib/ui';
import { apiAs } from '../lib/api';
import { buildXlsxSheets } from '../lib/xlsx';

const run = Date.now().toString(36);

/** A word made of letters only from the run id (person names allow letters only, BR-78). */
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

/** Set-up: a new student with its own guardian, created through the student form API; returns the student id. */
async function createStudent(code: string, guardianName: string, guardianEmail: string): Promise<number> {
  const office = await apiAs('office1');
  const res = await office.post('/api/students', {
    data: {
      studentCode: code, fullName: `Học Sinh Nhầm ${runWord}`, dateOfBirth: '2019-01-01', gender: 'Nam',
      initialGuardian: {
        fullName: guardianName, email: guardianEmail, phoneNumber: '0912345678',
        address: '12 Phố Huế, Hà Nội', relationship: 2, isPrimaryContact: true,
      },
    },
  });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()).data.id;
}

test('OVR30_01 UC-08 A2: Office Staff delete a student created by mistake (MSG326, MSG327)', async ({ page }) => {
  const code = `HS${run}X1`.toUpperCase();
  const studentId = await createStudent(code, `Phụ Huynh Nhầm ${runWord}`, `xoa_${run}@example.test`);

  await login(page, 'office1');
  await page.goto(`/students/${studentId}`);
  await page.getByRole('button', { name: 'Xóa học sinh' }).click();
  const dialog = confirmDialog(page);
  await expect(dialog).toContainText(`Xóa hồ sơ học sinh ${code}`);
  await expect(dialog).toContainText('thao tác này không thể hoàn tác');
  await dialog.getByRole('button', { name: 'Xóa học sinh' }).click();
  expect(await toasts(page)).toContain(`Đã xóa hồ sơ học sinh ${code}.`);
  await expect(page).toHaveURL(/\/students$/);

  // Gone, with its own guardian record (checked through the API)
  const office = await apiAs('office1');
  expect((await office.get(`/api/students/${studentId}`)).ok()).toBe(false);
  const guardians = await office.get(`/api/students/guardian-records?search=${encodeURIComponent(`xoa_${run}@example.test`)}`);
  expect(JSON.stringify(await guardians.json())).not.toContain(`xoa_${run}@example.test`);
});

test('OVR30_02 UC-08 E2: a student with history is not deleted (MSG328)', async ({ page }) => {
  // A student who already has a class in the active year (read through the API)
  // Earlier runs add students without a class, so the search goes through the pages until one is found
  const office = await apiAs('office1');
  type ListedStudent = { id: number; studentCode: string; currentClassName?: string };
  const maxPages = 20;
  let placed: ListedStudent | undefined;
  for (let pageIndex = 1; pageIndex <= maxPages && !placed; pageIndex++) {
    const list = await office.get(`/api/students?pageIndex=${pageIndex}&pageSize=100`);
    const items = ((await list.json()).data?.items ?? []) as ListedStudent[];
    if (items.length === 0) break;
    placed = items.find((s) => s.currentClassName);
  }
  test.skip(!placed, 'no student with a class in the active school year');

  await login(page, 'office1');
  await page.goto(`/students/${placed!.id}`);
  await page.getByRole('button', { name: 'Xóa học sinh' }).click();
  await confirmDialog(page).getByRole('button', { name: 'Xóa học sinh' }).click();
  const shown = await toasts(page);
  expect(shown).toContain(`Không thể xóa học sinh ${placed!.studentCode}`);
  expect(shown).toContain('xếp lớp');
  expect((await office.get(`/api/students/${placed!.id}`)).ok()).toBe(true);
});

test('OVR54_01 UC-53 A6: the staff import warns about the email of a guardian record (MSG338) and keeps the row', async ({ page }) => {
  const guardianName = `Phụ Huynh Kiêm ${runWord}`;
  const sharedEmail = `kiem_${run}@example.test`;
  await createStudent(`HS${run}X2`.toUpperCase(), guardianName, sharedEmail);

  const header = ['Họ và tên (*)', 'Email (*)', 'SĐT (10 số)', 'Vai trò (*)', 'Mã nhân viên', 'Chức vụ', 'Tổ / Bộ phận'];
  const file = buildXlsxSheets([{ name: 'NhanSu', rows: [header, [`Giáo Viên Kiêm ${runWord}`, sharedEmail, '', 'Giáo viên', `GV${run}W`.toUpperCase(), '', '']] }]);

  await login(page, 'admin');
  await page.goto('/admin/users/import');
  await page.getByLabel('Excel file nhân sự').setInputFiles({ name: `nhan_su_${run}.xlsx`, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: file });
  // The row is still to be created; the warning is in the grouped warnings under the preview counters
  await expect(page.getByLabel('Xem trước Excel file nhân sự')).toContainText('Tạo mới');
  await expect.poll(() => rowMessagesText(page, sharedEmail)).toContain(`Email này đang là email của người giám hộ ${guardianName}`);
  await expect.poll(() => rowMessagesText(page, sharedEmail)).not.toContain('đã có trong hệ thống');
  await expect(page.getByTestId('import-errors')).toHaveCount(0);

  // BR-77: the file is confirmed only after the warning is acknowledged (nothing is imported here)
  const confirmButton = page.getByRole('button', { name: 'Xác nhận nhập 1 tài khoản' });
  await expect(confirmButton).toBeDisabled();
  await page.getByRole('checkbox', { name: /Tôi đã đọc 1 row có cảnh báo/ }).check();
  await expect(confirmButton).toBeEnabled();
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
});

test('OVR54_02 UC-53 step 3, A5, BR-64: the account form saves the staff code and position, refuses a code in use, and takes the email of a Disabled account', async ({ page }) => {
  // Set-up through the API: a Disabled account whose email the new account reuses (an account disabled for a wrong
  // role is created again with the same address, UC-53 A5)
  note(test, 'deviation', 'The Disabled account is created through the API; both accounts are deleted at the end (never activated).');
  const admin = await apiAs('admin');
  const reusedEmail = `taolai_${run}@example.test`;
  const oldAccount = await (await admin.post('/api/admin/users', {
    data: { email: reusedEmail, fullName: `Nhân Viên Cũ ${runWord}`, roles: ['OfficeStaff'], enableNow: false },
  })).json();
  expect(oldAccount.success, JSON.stringify(oldAccount)).toBeTruthy();
  const staffCode = `GV${run}`.toUpperCase();
  const accountIds: number[] = [oldAccount.data.id];

  try {
    await login(page, 'admin');
    await page.goto('/admin/users');
    const fillForm = async (name: string, email: string) => {
      await page.getByRole('button', { name: 'Tạo tài khoản' }).first().click();
      const form = page.locator('form', { hasText: 'Tạo tài khoản mới' });
      await form.getByPlaceholder('Họ và tên *').fill(name);
      await form.getByPlaceholder('Email *').fill(email);
      await form.getByLabel('Mã nhân viên').fill(staffCode);
      await form.getByLabel('Chức vụ').fill('Giáo viên chủ nhiệm');
      await form.getByRole('button', { name: 'Tạo tài khoản' }).click();
      return form;
    };

    // The new account takes the email of the Disabled account and keeps the staff code and position as typed
    const createdResponse = page.waitForResponse((r) => r.url().endsWith('/api/admin/users') && r.request().method() === 'POST');
    await fillForm(`Giáo Viên Mới ${runWord}`, reusedEmail);
    const createdBody = await (await createdResponse).json();
    if (createdBody?.data?.id) accountIds.push(createdBody.data.id); // deleted at the end even if a check below fails
    expect(await toasts(page)).toContain('Tạo tài khoản người dùng thành công.'); // MSG38
    note(test, 'method: API', 'the saved staff code and position are read through the API');
    const found = await (await admin.get(`/api/admin/users?search=${encodeURIComponent(reusedEmail)}&pageIndex=1&pageSize=10`)).json();
    const created = (found.data.items as { id: number; email: string; staffCode?: string; position?: string }[])
      .find((u) => u.email === reusedEmail && u.staffCode === staffCode);
    expect(created, JSON.stringify(found.data.items)).toBeTruthy();
    expect(created!.position).toBe('Giáo viên chủ nhiệm');

    // A second account with the same staff code is refused with the reason, and nothing is created
    const form = await fillForm(`Giáo Viên Trùng ${runWord}`, `trungma_${run}@example.test`);
    expect(await toasts(page)).toContain(`Mã nhân viên '${staffCode}' đã có trong hệ thống.`);
    await expect(form).toBeVisible();
  } finally {
    for (const id of accountIds) {
      await admin.delete(`/api/admin/users/${id}`);
    }
  }
});

test('BR16_01 UC-15: a homeroom Teacher must be an enabled Teacher account (checked by the server)', async () => {
  // The picker lists only enabled Teachers, so the refusal is checked through the API (it cannot be reached in the UI)
  note(test, 'method: API', 'the refusal of a non-Teacher and of a not yet activated Teacher is checked through the API');
  const admin = await apiAs('admin');
  const office = await apiAs('office1');
  const classes = (await (await office.get('/api/classes')).json()).data as { id: number }[];
  test.skip(!classes || classes.length === 0, 'no class in the active school year');
  const classId = classes[0].id;
  const before = (await (await office.get(`/api/classes/${classId}`)).json()).data;

  const pending = await (await admin.post('/api/admin/users', {
    data: { email: `gvcho_${run}@example.test`, fullName: `Giáo Viên Chờ ${runWord}`, roles: ['Teacher'], enableNow: false, staffCode: `GV${run}C`.toUpperCase() },
  })).json();
  const service = await (await admin.post('/api/admin/users', {
    data: { email: `bep_${run}@example.test`, fullName: `Nhân Viên Bếp ${runWord}`, roles: ['ServiceStaff'], enableNow: false },
  })).json();
  try {
    const notEnabled = await office.post(`/api/classes/${classId}/assign-homeroom-teacher`, {
      data: { staffProfileId: 0, teacherUserId: pending.data.id },
    });
    expect(notEnabled.status()).toBe(400);
    expect(await notEnabled.text()).toContain('Tài khoản của giáo viên chưa được kích hoạt hoặc đã bị khóa.');

    const notATeacher = await office.post(`/api/classes/${classId}/assign-homeroom-teacher`, {
      data: { staffProfileId: 0, teacherUserId: service.data.id },
    });
    expect(notATeacher.status()).toBe(400);
    expect(await notATeacher.text()).toContain('Hồ sơ được chọn không phải tài khoản Giáo viên.');

    const after = (await (await office.get(`/api/classes/${classId}`)).json()).data;
    expect(after.homeroomTeacherId ?? null).toBe(before.homeroomTeacherId ?? null);
  } finally {
    await admin.delete(`/api/admin/users/${pending.data.id}`);
    await admin.delete(`/api/admin/users/${service.data.id}`);
  }
});

test('OVR66_01 UC-53 step 3, E3, BR-83: a Teacher account needs a staff code in the fixed format (MSG343, MSG342)', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).first().click();
  const form = page.locator('form', { hasText: 'Tạo tài khoản mới' });
  await form.getByPlaceholder('Họ và tên *').fill(`Giáo Viên Thiếu Mã ${runWord}`);
  await form.getByPlaceholder('Email *').fill(`thieuma_${run}@example.test`);
  // The role is Teacher by default: the code field says it is required
  await expect(form.getByLabel('Mã nhân viên')).toHaveAttribute('placeholder', /Mã nhân viên \*/);

  await form.getByRole('button', { name: 'Tạo tài khoản' }).click();
  expect(await toasts(page)).toContain('Tài khoản Giáo viên cần có mã nhân viên.'); // MSG343

  await form.getByLabel('Mã nhân viên').fill('gv 01');
  await form.getByRole('button', { name: 'Tạo tài khoản' }).click();
  expect(await toasts(page)).toContain('Mã nhân viên phải bắt đầu bằng chữ cái in hoa'); // MSG342
  await expect(form).toBeVisible(); // nothing was created
  await form.getByRole('button', { name: 'Hủy' }).click();
});

test('OVR66_02 UC-53 A8, BR-83: the System Administrator corrects the staff code and position (MSG47)', async ({ page }) => {
  note(test, 'deviation', 'The Teacher account is created through the API (Disabled) and deleted at the end (never activated).');
  const admin = await apiAs('admin');
  const email = `suama_${run}@example.test`;
  const oldCode = `GV${run}A`.toUpperCase();
  const newCode = `GV${run}B`.toUpperCase();
  const created = await (await admin.post('/api/admin/users', {
    data: { email, fullName: `Giáo Viên Sửa Mã ${runWord}`, roles: ['Teacher'], enableNow: false, staffCode: oldCode },
  })).json();
  expect(created.success, JSON.stringify(created)).toBeTruthy();

  try {
    await login(page, 'admin');
    await page.goto('/admin/users');
    await page.getByPlaceholder('Tìm theo họ tên, email, SĐT...').fill(email);
    await page.getByPlaceholder('Tìm theo họ tên, email, SĐT...').press('Enter');
    await page.getByRole('button', { name: `Sửa hồ sơ nhân sự ${email}` }).click();
    const dialog = page.getByRole('form', { name: 'Sửa hồ sơ nhân sự' });
    await expect(dialog.getByLabel('Mã nhân viên *')).toHaveValue(oldCode);

    // A wrong format is refused before anything is saved
    await dialog.getByLabel('Mã nhân viên *').fill('gv-01');
    await dialog.getByRole('button', { name: 'Lưu' }).click();
    expect(await toasts(page)).toContain('Mã nhân viên phải bắt đầu bằng chữ cái in hoa'); // MSG342

    await dialog.getByLabel('Mã nhân viên *').fill(newCode);
    await dialog.getByLabel('Chức vụ').fill('Tổ trưởng chuyên môn');
    await dialog.getByRole('button', { name: 'Lưu' }).click();
    expect(await toasts(page)).toContain('Cập nhật thông tin thành công.'); // MSG47
    await expect(dialog).toHaveCount(0);

    note(test, 'method: API', 'the saved staff code and position are read through the API');
    const found = await (await admin.get(`/api/admin/users?search=${encodeURIComponent(email)}&pageIndex=1&pageSize=10`)).json();
    const account = (found.data.items as { email: string; staffCode?: string; position?: string }[]).find((u) => u.email === email);
    expect(account?.staffCode).toBe(newCode);
    expect(account?.position).toBe('Tổ trưởng chuyên môn');
  } finally {
    await admin.delete(`/api/admin/users/${created.data.id}`);
  }
});

test('OVR66_03 UC-53 A6, BR-83: a Teacher row of the staff import without a staff code is refused (MSG343)', async ({ page }) => {
  const header = ['Họ và tên (*)', 'Email (*)', 'SĐT (10 số)', 'Vai trò (*)', 'Mã nhân viên', 'Chức vụ', 'Tổ / Bộ phận'];
  const file = buildXlsxSheets([{ name: 'NhanSu', rows: [
    header,
    [`Giáo Viên Không Mã ${runWord}`, `nhapthieuma_${run}@example.test`, '', 'Giáo viên', '', '', ''],
    [`Giáo Vụ Không Mã ${runWord}`, `giaovukhongma_${run}@example.test`, '', 'Giáo vụ / Văn phòng', '', '', ''],
  ] }]);

  await login(page, 'admin');
  await page.goto('/admin/users/import');
  await page.getByLabel('Excel file nhân sự').setInputFiles({ name: `nhan_su_ma_${run}.xlsx`, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: file });
  // Only the Teacher row is refused; Office Staff may have no code
  await expect.poll(() => rowMessagesText(page, `nhapthieuma_${run}@example.test`)).toContain('Tài khoản Giáo viên cần có mã nhân viên.');
  await expect.poll(async () => (await rowMessages(page, `giaovukhongma_${run}@example.test`)).length).toBe(0);
  await expect(page.getByTestId('import-errors')).toContainText('Lỗi ở 1 row');
  await expect(page.getByRole('button', { name: 'Xác nhận nhập 2 tài khoản' })).toBeDisabled();
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
});

test('OVR65_01 UC-10 A2: unlinking a guardian with a Parent account warns that the account loses the student (MSG341)', async ({ page }) => {
  note(test, 'deviation', 'Set-up through the API: the Parent account is created and the student is set to Inactive (the only guardian of an active student cannot be unlinked; a student has one guardian until several are built).');
  const nameA = `Phụ Huynh Có Tài Khoản ${runWord}`;
  const studentName = `Học Sinh Nhầm ${runWord}`;
  const studentId = await createStudent(`HS${run}X3`.toUpperCase(), nameA, `cotk_${run}@example.test`);
  const office = await apiAs('office1');
  const profile = (await (await office.get(`/api/students/${studentId}`)).json()).data;
  const guardianA = profile.guardians.find((g: { fullName: string }) => g.fullName === nameA);
  const created = await office.post('/api/account-requests', { data: { guardianIds: [guardianA.guardianId] } });
  expect(created.ok(), await created.text()).toBeTruthy();
  const inactive = await office.put(`/api/students/${studentId}`, {
    data: {
      fullName: profile.fullName, dateOfBirth: profile.dateOfBirth.slice(0, 10), gender: profile.gender,
      residentialArea: profile.residentialArea ?? profile.address, isSpecialNeeds: profile.isSpecialNeeds ?? false,
      specialNeedsNotes: profile.specialNeedsNotes, status: 'Inactive', allowAgeException: false,
    },
  });
  expect(inactive.ok(), await inactive.text()).toBeTruthy();

  await login(page, 'office1');
  await page.goto(`/students/${studentId}`);
  await page.getByRole('button', { name: `Gỡ liên kết ${nameA}` }).click();
  const dialog = confirmDialog(page);
  await expect(dialog).toContainText(`Gỡ liên kết ${nameA} khỏi học sinh ${studentName}`);
  await expect(dialog).toContainText(`Người giám hộ ${nameA} có tài khoản phụ huynh. Sau khi gỡ liên kết, tài khoản này sẽ không còn xem được thông tin của học sinh ${studentName}.`);
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  await expect(dialog).toHaveCount(0);

  // Nothing was unlinked (checked through the API)
  const after = (await (await office.get(`/api/students/${studentId}`)).json()).data;
  expect(after.guardians.map((g: { fullName: string }) => g.fullName)).toContain(nameA);
});

test('UC10_01 UC-10, BR-12: the read-only guardian list shows the relationship in Vietnamese', async ({ page }) => {
  const guardianName = `Mẹ Học Sinh ${runWord}`;
  const studentId = await createStudent(`HS${run}X4`.toUpperCase(), guardianName, `me_${run}@example.test`);

  // The School Board sees the guardian list read-only; the guardian was linked as the mother (value 2)
  await login(page, 'board1');
  await page.goto(`/students/${studentId}`);
  const guardianRow = page.locator('div', { hasText: guardianName }).last();
  await expect(guardianRow).toContainText('Mẹ');
  await expect(page.getByText('Mother', { exact: true })).toHaveCount(0);
});
