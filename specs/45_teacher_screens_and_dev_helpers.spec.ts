// Review fixes of 18/12/2026 (no Jira key): the Teacher's roster and attendance sheet, the classes page's school year
// address, and the development-only helpers.
//  - ROSTER_01  "In danh sách" prints every student of the class (not a blank page, not only the shown page).
//  - ROSTER_02  the roster uses the shared phone buttons (compact) and body-size text.
//  - ATT_01     pressing a student's name on the attendance sheet opens the parents' contact details.
//  - ATT_02     the save confirmation describes the lunch truthfully (no "no newly excused student" sentence when the
//               save cancels a lunch).
//  - YEAR_01    the classes page keeps the shown school year in the address.
//  - YEAR_02    a newly created school year is the one shown afterwards.
//  - ATT_03     the student's avatar opens the same popup, which shows the student's basic details, a link to the
//               full record and one close button (the X).
//  - ROSTER_03  the roster's student record has one close button and opens from ?studentId=.
//  - ROSTER_04  a hand-made ?studentId= (letters, 0, -1, no such id, another class's student, script text) opens
//               nothing, tells the Teacher and is removed from the address.
//  - PROFILE_01 a Parent's emptied phone box clears the number on the account and the guardian record; an emptied
//               address is refused. Every error of the profile form is shown under its field, not in a toast.
//  - YEAR_05    a ?schoolYearId= that names no school year opens the current year with a notice.
//  - YEAR_03    the new school year form shows each error under its field, not in a toast; its name is read-only
//               and follows the years of the two dates.
//  - YEAR_04    its dates are typed and shown as DD/MM/YYYY in an English browser too; other text is an error.
//  - DATE_01/02 the leave form and the student form read DD/MM/YYYY in an English browser; wrong or out-of-range dates
//               get an error under the box.
//  - LEAVE_01   the Parent's leave form offers "keep the lunch" only when the child has lunch on the chosen days.
//  - ATTACH_01  the leave attachment preview covers the whole screen, not the list it was opened from.
//  - CONFIRM_01 deleting a contact book comment asks with the app's dialog, not the browser's box.
//  - PROD_01    a production build has no sample accounts box and Tab does not fill example values.
//  - DEV_01     in development (npm run dev), Tab fills an empty box with its example once.
// Pressing buttons and creating a year change data, so run it on a database copy:
//   scripts/run-on-copy.sh specs/45_teacher_screens_and_dev_helpers.spec.ts
import { expect, test } from '../lib/fixtures';
import { apiAs } from '../lib/api';
import { confirmDialog, login, note, toasts, fillDate } from '../lib/ui';
import { fileBuffer, nextWeekday, today } from '../lib/data';

// Each test opens its own page and data, so one failure does not stop the others

test('ROSTER_01 the roster prints every student of the class', async ({ page }) => {
  await login(page, 'teacher1');
  await page.goto('/teacher/roster');
  await page.getByRole('button', { name: /In danh sách/ }).waitFor();
  const teacher = await apiAs('teacher1');
  const roster = (await (await teacher.get('/api/classes/my-homeroom-class')).json()).data;
  test.skip(!roster, 'teacher1 has no homeroom class');
  const studentCount = roster.students.length as number;

  await page.emulateMedia({ media: 'print' });
  const printedRows = await page.locator('body > .print-sheet tbody tr').count();
  const printedText = await page.evaluate(() => document.body.innerText);
  await page.emulateMedia({ media: 'screen' });

  expect(printedRows, 'every student is on the printed sheet').toBe(studentCount);
  expect(printedText).toContain(`Danh sách lớp ${roster.className}`);
  expect(printedText, 'the screen (menus, buttons) is not printed').not.toContain('Điểm danh ngay');
});

test('ROSTER_02 the roster uses the shared phone buttons and body-size text', async ({ page }) => {
  await login(page, 'teacher1');
  await page.goto('/teacher/roster');
  const firstContact = page.locator('.desktop-table-wrap [data-testid="phone-contact"]').first();
  await firstContact.waitFor();
  await expect(firstContact).toHaveClass(/phone-contact--compact/);
  await expect(firstContact.getByRole('button', { name: /Sao chép số điện thoại/ })).toBeVisible();
  await expect(firstContact.getByRole('link', { name: /Nhắn Zalo/ })).toBeVisible();
  const nameSize = await page.locator('.desktop-table-wrap tbody tr td:nth-child(3) strong').first()
    .evaluate((element) => parseFloat(window.getComputedStyle(element).fontSize));
  const bodySize = await page.evaluate(() => parseFloat(window.getComputedStyle(document.body).fontSize));
  expect(nameSize, 'student names use the body text size').toBeGreaterThanOrEqual(bodySize);
});

test('ATT_01 pressing a student on the attendance sheet shows the parents\' contact details', async ({ page }) => {
  await login(page, 'teacher1');
  await page.goto('/teacher/attendance');
  // The accessible name starts with the visible name and code (WCAG 2.5.3): "<name> <code>, liên hệ phụ huynh"
  const nameButton = page.getByRole('button', { name: /, liên hệ phụ huynh$/ }).first();
  const shown = await nameButton.waitFor({ timeout: 15_000 }).then(() => true).catch(() => false);
  test.skip(!shown, 'no attendance sheet for teacher1 on this day (not a school day)');
  const label = (await nameButton.getAttribute('aria-label')) ?? '';
  const visibleText = (await nameButton.innerText()).replace(/\s+/g, ' ').trim();
  // Label in name: every word the button shows is in its accessible name
  for (const word of visibleText.split(' ')) expect(label).toContain(word);
  // The label is "<full name> <student code>, liên hệ phụ huynh": drop the suffix and the code
  const studentName = label.replace(/, liên hệ phụ huynh$/, '').replace(/ \S+$/, '');
  await nameButton.click();
  const dialog = page.getByRole('dialog', { name: new RegExp(`Liên hệ phụ huynh: ${studentName}`) });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId('parent-contact-list')).toBeVisible();
  await expect(dialog.getByTestId('phone-contact').first()).toBeVisible();
});

test('ATT_02 the save confirmation describes the lunch truthfully', async ({ page }) => {
  await login(page, 'teacher1');
  await page.goto('/teacher/attendance');
  const saveButton = page.getByRole('button', { name: /^Lưu điểm danh|^Lưu$/ }).first();
  const editable = await saveButton.isEnabled({ timeout: 15_000 }).catch(() => false);
  test.skip(!editable, 'the sheet of teacher1 cannot be edited now (not a school day, or locked)');
  // As a Teacher would: fill the unmarked students as present first (saving needs every student marked)
  const quickFill = page.getByRole('button', { name: /Điền nhanh: Có mặt/ });
  if (await quickFill.isEnabled().catch(() => false)) await quickFill.click();
  // Mark the first student who is not absent as excused absent; it is never saved (the dialog is cancelled)
  const excusedButtons = page.locator('.roster-desktop-wrap').getByRole('radio', { name: /Vắng có phép/ });
  const count = await excusedButtons.count();
  let marked = false;
  for (let index = 0; index < count; index++) {
    const button = excusedButtons.nth(index);
    if ((await button.getAttribute('aria-checked')) === 'true' || !(await button.isEnabled())) continue;
    await button.click();
    marked = true;
    break;
  }
  test.skip(!marked, 'every student is already excused absent');
  await saveButton.click();
  const dialog = page.getByRole('dialog', { name: /Xác nhận lưu điểm danh/ });
  await expect(dialog).toBeVisible();
  const text = await dialog.innerText();
  note(test, 'dialog', text.replace(/\s+/g, ' '));
  expect(text).not.toContain('Không có học sinh vắng có phép mới cần trừ suất ăn');
  expect(text).toMatch(/Suất ăn bán trú:|Lần lưu này không thay đổi suất ăn nào/);
  await dialog.getByRole('button', { name: /Hủy|Đóng/ }).first().click();
});

test('YEAR_01 the classes page keeps the shown school year in the address', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/classes');
  await expect(page).toHaveURL(/schoolYearId=\d+/);
  const office = await apiAs('office1');
  const years = (await (await office.get('/api/classes/school-years')).json()).data as { id: number }[];
  test.skip(years.length < 2, 'only one school year');
  const current = Number(new URL(page.url()).searchParams.get('schoolYearId'));
  const other = years.find((year) => year.id !== current);
  await page.goto(`/classes?schoolYearId=${other?.id}`);
  await page.reload();
  await expect(page).toHaveURL(new RegExp(`schoolYearId=${other?.id}`));
});

test('YEAR_05 a hand-made ?schoolYearId= that names no school year shows the current year and says so', async ({ page }) => {
  const office = await apiAs('office1');
  const years = (await (await office.get('/api/classes/school-years')).json()).data as { id: number; isActive: boolean; startDate: string }[];
  test.skip(years.length === 0, 'no school year');
  const newest = [...years].sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  const shownByDefault = years.find((year) => year.isActive) ?? newest;
  const unknownId = Math.max(...years.map((year) => year.id)) + 1000;

  await login(page, 'office1');
  const notice = 'Không tìm thấy năm học này; đang hiển thị năm học hiện tại.';
  for (const value of [String(unknownId), 'abc', '0', '-1', '1.5', '<script>alert(1)</script>']) {
    await page.goto(`/classes?schoolYearId=${encodeURIComponent(value)}&tab=keep`);
    await expect(page.getByText(notice).first(), `notice for ${value}`).toBeVisible();
    // The address now names the year on screen, and other parameters stay
    await expect(page).toHaveURL(new RegExp(`schoolYearId=${shownByDefault.id}(&|$)`));
    await expect(page).toHaveURL(/tab=keep/);
  }

  // An empty value names nothing: the current year, without a notice
  await page.goto('/classes?schoolYearId=');
  await expect(page).toHaveURL(new RegExp(`schoolYearId=${shownByDefault.id}`));
  expect(await toasts(page, 1500)).not.toContain(notice);
});

test('YEAR_02 a newly created school year is the one shown afterwards', async ({ page }) => {
  const office = await apiAs('office1');
  const years = (await (await office.get('/api/classes/school-years')).json()).data as { yearName: string; startDate: string; endDate: string }[];
  // A start year the form accepts (at most five years from the school's current year) whose dates no stored year
  // touches, so the name and dates are free. Years left by other runs may fill the later years.
  const currentYear = Number(today().slice(0, 4));
  const LATEST_ALLOWED_START_YEAR = currentYear + 5;
  let startYear = 0;
  for (let candidate = currentYear + 1; candidate <= LATEST_ALLOWED_START_YEAR; candidate++) {
    const start = `${candidate}-09-01`;
    const end = `${candidate + 1}-05-31`;
    const overlaps = years.some((year) => year.startDate.slice(0, 10) <= end && start <= year.endDate.slice(0, 10));
    if (!overlaps) {
      startYear = candidate;
      break;
    }
  }
  test.skip(startYear === 0, `every start year up to ${LATEST_ALLOWED_START_YEAR} is taken by a stored school year`);
  const yearName = `${startYear}-${startYear + 1}`;

  await login(page, 'office1');
  await page.goto('/classes');
  await page.getByRole('button', { name: /Năm học mới/ }).first().click();
  const dialog = page.getByRole('dialog');
  await fillDate(dialog.locator('#school-year-start'), `${startYear}-09-01`);
  await fillDate(dialog.locator('#school-year-end'), `${startYear + 1}-05-31`);
  // The name is read-only and follows the two dates
  await expect(dialog.locator('#school-year-name')).toHaveValue(yearName);
  await expect(dialog.locator('#school-year-name')).toHaveAttribute('readonly', '');
  await dialog.getByRole('button', { name: /Khởi tạo năm học/ }).click();
  await expect(page.getByText(new RegExp(`Đã khởi tạo năm học '${yearName}'`))).toBeVisible();

  const after = (await (await office.get('/api/classes/school-years')).json()).data as { id: number; yearName: string }[];
  const created = after.find((year) => year.yearName === yearName);
  expect(created, 'the year was created').toBeTruthy();
  await expect(page).toHaveURL(new RegExp(`schoolYearId=${created?.id}`));
  await expect(page.getByRole('combobox').filter({ hasText: yearName }).first()).toBeVisible();
  await office.delete(`/api/classes/school-years/${created?.id}?force=true`);
});

test('ATT_03 the student avatar opens the popup with the student details and one close button', async ({ page }) => {
  await login(page, 'teacher1');
  await page.goto('/teacher/attendance');
  const avatar = page.locator('.roster-desktop-wrap [data-testid^="student-avatar-"]').first();
  const shown = await avatar.waitFor({ timeout: 15_000 }).then(() => true).catch(() => false);
  test.skip(!shown, 'no attendance sheet for teacher1 on this day (not a school day)');
  await avatar.click();
  const dialog = page.getByRole('dialog', { name: /^Liên hệ phụ huynh: / });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId('student-basics')).toContainText('Ngày sinh');
  await expect(dialog.getByTestId('parent-contact-list')).toBeVisible();
  // One way to close: the X of the dialog; no second "Đóng" button at the bottom
  await expect(dialog.getByRole('button', { name: 'Đóng', exact: true })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Đóng hộp thoại' })).toHaveCount(1);
  // The info button opens the full record on the homeroom roster
  await dialog.getByRole('button', { name: 'Xem hồ sơ học sinh' }).click();
  await expect(page).toHaveURL(/\/teacher\/roster/);
  await expect(page.getByRole('dialog').first()).toBeVisible();
});

test('ROSTER_03 the student record on the roster has one close button and opens from the address', async ({ page }) => {
  const teacher = await apiAs('teacher1');
  const roster = (await (await teacher.get('/api/classes/my-homeroom-class')).json()).data;
  test.skip(!roster || roster.students.length === 0, 'teacher1 has no homeroom class with students');
  const student = roster.students[0] as { studentId: number; fullName: string };
  await login(page, 'teacher1');
  await page.goto(`/teacher/roster?studentId=${student.studentId}`);
  const dialog = page.getByRole('dialog').first();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(student.fullName);
  await expect(dialog.getByRole('button', { name: 'Đóng', exact: true })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Đóng hộp thoại' })).toHaveCount(1);
  // The parameter is removed once used, so a reload does not open the record again
  await expect(page).not.toHaveURL(/studentId=/);
});

// What a reviewer may type into the address bar instead of a real student id. Each is refused with a message, opens
// nothing and is removed from the address; the roster stays usable.
const STUDENT_NOT_IN_CLASS_TEXT = 'Không tìm thấy học sinh này trong lớp chủ nhiệm của bạn.';

test('ROSTER_04 a hand-made ?studentId= never opens a record that is not of the class', async ({ page }) => {
  const teacher = await apiAs('teacher1');
  const roster = (await (await teacher.get('/api/classes/my-homeroom-class')).json()).data;
  test.skip(!roster || roster.students.length === 0, 'teacher1 has no homeroom class with students');
  const classStudentIds = new Set<number>(roster.students.map((s: { studentId: number }) => s.studentId));

  // A real student of another class: the server refuses it too, but the page must not even ask for it
  const office = await apiAs('office1');
  const students = (await (await office.get('/api/students?pageIndex=1&pageSize=200')).json()).data?.items ?? [];
  const otherClassStudent = students.find((s: { id: number }) => !classStudentIds.has(s.id));
  const largestId = Math.max(...students.map((s: { id: number }) => s.id), ...classStudentIds);

  const badValues: Array<{ label: string; value: string }> = [
    { label: 'letters', value: 'abc' },
    { label: 'empty', value: '' },
    { label: 'zero', value: '0' },
    { label: 'negative', value: '-1' },
    { label: 'decimal', value: '1.5' },
    { label: 'exponent', value: '1e3' },
    { label: 'no such student', value: String(largestId + 100000) },
    { label: 'past the 32-bit range', value: '99999999999999999999' },
    { label: 'script text', value: '<script>alert(1)</script>' },
    { label: 'SQL text', value: "1' OR '1'='1" },
  ];
  if (otherClassStudent) {
    badValues.push({ label: 'student of another class', value: String(otherClassStudent.id) });
  } else {
    note(test, 'deviation', 'No student outside teacher1\'s class was found; that case was not tried.');
  }

  await login(page, 'teacher1');
  const profileRequests: string[] = [];
  page.on('request', (request) => {
    if (/\/api\/students\/[^/?]+(\?|$)/.test(request.url())) profileRequests.push(request.url());
  });

  for (const bad of badValues) {
    await test.step(`${bad.label}: "${bad.value}"`, async () => {
      profileRequests.length = 0;
      await page.goto(`/teacher/roster?studentId=${encodeURIComponent(bad.value)}&tab=keep`);
      await expect(page.getByText(STUDENT_NOT_IN_CLASS_TEXT).first(), 'the Teacher is told').toBeVisible();
      await expect(page.getByRole('dialog'), 'no record opens').toHaveCount(0);
      await expect(page, 'the bad value is removed from the address').not.toHaveURL(/studentId=/);
      await expect(page, 'other parameters stay').toHaveURL(/tab=keep/);
      await expect(page.getByRole('button', { name: /In danh sách/ }), 'the roster still works').toBeVisible();
      expect(profileRequests, 'no student record was asked for').toEqual([]);
    });
  }

  await test.step('a real student of the class, with spaces around the id, still opens', async () => {
    const student = roster.students[0] as { studentId: number; fullName: string };
    await page.goto(`/teacher/roster?studentId=${encodeURIComponent(` ${student.studentId} `)}`);
    await expect(page.getByRole('dialog').first()).toContainText(student.fullName);
    await expect(page.getByText(STUDENT_NOT_IN_CLASS_TEXT)).toHaveCount(0);
  });
});

test('PROFILE_01 a Parent empties the phone box: the number is cleared on the account and the guardian record', async ({ page }) => {
  const parent = await apiAs('parent1');
  const before = (await (await parent.get('/api/auth/profile')).json()).data;
  const child = before.guardianProfile?.children?.[0] as { studentId: number } | undefined;
  test.skip(!before.guardianProfile || !child, 'parent1 has no guardian record with a child');
  const originalPhone = before.phoneNumber as string | null;
  const originalAddress = before.guardianProfile.address as string;
  test.skip(!originalPhone, 'parent1 has no phone to clear');

  try {
    await login(page, 'parent1');
    await page.goto('/profile');
    const phoneBox = page.locator('#profile-phone');
    await expect(phoneBox).toHaveValue(originalPhone!);

    // An emptied address is refused with its reason; nothing is saved
    await page.locator('#profile-address').fill('');
    await page.getByRole('button', { name: /Lưu thay đổi/ }).click();
    // The reason is shown under the address box (not in a toast), the box is marked and gets the focus
    const addressBox = page.locator('#profile-address');
    await expect(page.locator('#profile-address-error')).toHaveText('Vui lòng nhập địa chỉ.');
    await expect(addressBox).toHaveAttribute('aria-invalid', 'true');
    await expect(addressBox).toHaveAttribute('aria-describedby', 'profile-address-error');
    await expect(addressBox).toBeFocused();
    expect(await toasts(page, 1500), 'the reason is not a toast').not.toContain('Vui lòng nhập địa chỉ.');
    // A wrong phone and name get their own errors too, all at once
    await page.locator('#profile-fullname').fill('an');
    await phoneBox.fill('12');
    await page.getByRole('button', { name: /Lưu thay đổi/ }).click();
    await expect(page.locator('#profile-fullname-error')).toBeVisible();
    await expect(page.locator('#profile-phone-error')).toBeVisible();
    await expect(page.locator('#profile-address-error')).toBeVisible();
    await expect(page.locator('#profile-fullname')).toBeFocused();
    // Changing a field removes its error
    await page.locator('#profile-fullname').fill(before.fullName as string);
    await expect(page.locator('#profile-fullname-error')).toHaveCount(0);
    await addressBox.fill(originalAddress);
    await expect(page.locator('#profile-address-error')).toHaveCount(0);

    // An emptied phone is saved as empty
    await phoneBox.fill('');
    await page.getByRole('button', { name: /Lưu thay đổi/ }).click();
    await expect(page.getByText('Cập nhật thông tin thành công.').first()).toBeVisible();
    await page.reload();
    await expect(page.locator('#profile-phone'), 'the account has no phone after a reload').toHaveValue('');

    // The guardian record that the school sees follows the Parent's profile
    const office = await apiAs('office1');
    const student = (await (await office.get(`/api/students/${child!.studentId}`)).json()).data;
    const ownRecord = (student.guardians ?? []).find((g: { userId: number | null }) => g.userId === before.userId);
    expect(ownRecord, 'parent1 is a guardian of the child').toBeTruthy();
    expect(ownRecord.phoneNumber ?? '', 'the guardian record has no phone either').toBe('');
  } finally {
    // Put the number back so other tests and the demo keep it
    await parent.put('/api/auth/profile', {
      data: { fullName: before.fullName, phoneNumber: originalPhone, address: originalAddress, occupation: before.guardianProfile?.occupation ?? '' },
    });
  }
});

test('YEAR_03 the new school year form shows each error under its field; the name follows the dates', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/classes');
  await page.getByRole('button', { name: /Năm học mới/ }).first().click();
  const dialog = page.getByRole('dialog');
  const name = dialog.getByLabel(/Tên năm học/);
  const start = dialog.getByLabel(/Ngày bắt đầu năm học/);
  const end = dialog.getByLabel(/Ngày kết thúc năm học/);

  // The name cannot be typed in; it is the years of the two dates
  await expect(name).toHaveAttribute('readonly', '');
  const startYear = Number((await name.inputValue()).slice(0, 4));
  await fillDate(end, `${startYear + 2}-05-31`);
  await expect(name).toHaveValue(`${startYear}-${startYear + 2}`);

  // An end year that is not the start year + 1 is refused under the end date; an empty end date too
  await dialog.getByRole('button', { name: /Khởi tạo năm học/ }).click();
  await expect(dialog.locator('#school-year-end-error')).toContainText(`phải bằng năm của ngày bắt đầu (${startYear}) + 1`);
  await expect(end).toHaveAttribute('aria-invalid', 'true');
  await end.fill('');
  await dialog.getByRole('button', { name: /Khởi tạo năm học/ }).click();
  await expect(dialog.locator('#school-year-end-error')).toHaveText(/ngày kết thúc/);
  await expect(name, 'no name while a date is missing').toHaveValue('');
  // No toast carries the errors
  await expect(page.locator('[role="status"]').filter({ hasText: /ngày kết thúc/ })).toHaveCount(0);

  // A right end date drops the error and gives the name back
  await fillDate(end, `${startYear + 1}-05-31`);
  await expect(dialog.locator('#school-year-end-error')).toHaveCount(0);
  await expect(name).toHaveValue(`${startYear}-${startYear + 1}`);
  await expect(start).toHaveValue(`01/09/${startYear}`);
});

test.describe('in an English browser', () => {
  // A browser's own date box shows MM/DD/YYYY in English; the form must still read and show DD/MM/YYYY
  test.use({ locale: 'en-US' });

  test('YEAR_04 the school year dates are DD/MM/YYYY whatever the browser language; other text is an error under the box', async ({ page }) => {
    await login(page, 'office1');
    await page.goto('/classes');
    await page.getByRole('button', { name: /Năm học mới/ }).first().click();
    const dialog = page.getByRole('dialog');
    const start = dialog.getByLabel(/Ngày bắt đầu năm học/);
    const end = dialog.getByLabel(/Ngày kết thúc năm học/);

    // The suggested dates are shown day first: 01/09 and 31/05
    await expect(start).toHaveValue(/^01\/09\/\d{4}$/);
    await expect(end).toHaveValue(/^31\/05\/\d{4}$/);
    await expect(start).toHaveAttribute('placeholder', 'dd/mm/yyyy');

    // Month first (05/31/2028) is not a date in DD/MM/YYYY: kept as typed and refused under the box
    await end.fill('05/31/2028');
    await dialog.getByLabel(/Tên năm học/).click();
    await expect(end, 'the typed text is not changed').toHaveValue('05/31/2028');
    await dialog.getByRole('button', { name: /Khởi tạo năm học/ }).click();
    await expect(dialog.locator('#school-year-end-error')).toHaveText('Ngày không hợp lệ: hãy nhập theo dạng DD/MM/YYYY, ví dụ 01/09/2027.');
    await expect(end).toHaveAttribute('aria-invalid', 'true');

    // Day first is read as typed; dashes are read too and shown with slashes
    await end.fill('31/05/2028');
    await expect(dialog.locator('#school-year-end-error')).toHaveCount(0);
    await start.fill('1-9-2027');
    await dialog.getByLabel(/Tên năm học/).click();
    await expect(start).toHaveValue('01/09/2027');
  });

  test('DATE_01 the leave form reads DD/MM/YYYY; month-first text and a past day get an error under the box', async ({ page }) => {
    await login(page, 'parent1');
    await page.goto('/parent/leave-requests');
    await page.getByRole('button', { name: 'Gửi đơn xin nghỉ mới' }).first().click();
    const start = page.locator('#leave-start-date');
    await expect(start).toHaveValue(today().split('-').reverse().join('/'));

    // Month first: not a date in DD/MM/YYYY; the text stays and the box says why
    await start.fill('12/31/2026');
    await expect(start).toHaveValue('12/31/2026');
    await expect(page.locator('#leave-start-date-date-error')).toHaveText('Ngày không hợp lệ: hãy nhập theo dạng DD/MM/YYYY.');
    await expect(start).toHaveAttribute('aria-invalid', 'true');

    // A day before today is outside the allowed range
    await start.fill('01/01/2020');
    await expect(page.locator('#leave-start-date-date-error')).toContainText('Ngày phải từ ');

    // The school's today, typed day first, clears the error
    await start.fill(today().split('-').reverse().join('/'));
    await expect(page.locator('#leave-start-date-date-error')).toHaveCount(0);
  });

  test('DATE_02 the student form reads the date of birth day first', async ({ page }) => {
    await login(page, 'office1');
    await page.goto('/students');
    await page.getByRole('button', { name: /Thêm học sinh mới/ }).first().click();
    const dateOfBirth = page.locator('#new-student-dob');
    await expect(dateOfBirth).toHaveAttribute('placeholder', 'dd/mm/yyyy');
    await dateOfBirth.fill('15/03/2020');
    await dateOfBirth.blur();
    await expect(dateOfBirth).toHaveValue('15/03/2020');
    await expect(page.locator('#new-student-dob-date-error')).toHaveCount(0);
    await dateOfBirth.fill('03/15/2020');
    await expect(page.locator('#new-student-dob-date-error')).toHaveText('Ngày không hợp lệ: hãy nhập theo dạng DD/MM/YYYY.');
  });
});

test('LEAVE_01 the leave form offers keeping the lunch only when the child has lunch on those days', async ({ page }) => {
  const parent = await apiAs('parent1');
  const children = (await (await parent.get('/api/guardians/my-children')).json()).data as { studentId: number }[];
  test.skip(children.length === 0, 'parent1 has no child');
  await login(page, 'parent1');
  await page.goto('/parent/leave-requests');
  await page.getByRole('button', { name: /Gửi đơn xin nghỉ mới/ }).click();
  await page.getByRole('button', { name: 'Buổi sáng', exact: true }).click();
  const keepBox = page.getByRole('checkbox', { name: /Vẫn giữ suất ăn bán trú/ });
  const unavailable = page.getByTestId('keep-lunch-unavailable');
  await expect(keepBox.or(unavailable)).toBeVisible();
  // The form starts on today's date: compare with the lunch schedule of every child for today
  const todayDate = today();
  let childrenWithLunch = 0;
  for (const child of children) {
    const schedule = (await (await parent.get(`/api/lunch/student-schedule?studentId=${child.studentId}&month=${todayDate.slice(0, 7)}`)).json()).data;
    const day = (schedule?.days ?? []).find((d: { date: string }) => d.date.slice(0, 10) === todayDate);
    if (day?.isRegistered) childrenWithLunch++;
  }
  note(test, 'children with lunch today', `${childrenWithLunch} of ${children.length}`);
  if (childrenWithLunch === children.length) await expect(keepBox).toBeVisible();
  if (childrenWithLunch === 0) {
    await expect(unavailable).toBeVisible();
    await expect(keepBox).toHaveCount(0);
  }
});

test('ATTACH_01 the leave attachment preview covers the whole screen', async ({ page }) => {
  const parent = await apiAs('parent1');
  const upload = await parent.post('/api/leaverequests/upload-attachment', {
    multipart: { file: { name: 'giay-kham.png', mimeType: 'image/png', buffer: fileBuffer('giay-kham.png', 2048) } },
  });
  const uploaded = await upload.json();
  test.skip(!upload.ok(), `upload refused: ${JSON.stringify(uploaded)}`);
  const children = (await (await parent.get('/api/guardians/my-children')).json()).data as { studentId: number }[];
  const start = nextWeekday(5);
  const created = await parent.post('/api/leaverequests', {
    data: { studentId: children[0].studentId, startDate: start, endDate: start, session: 3, keepLunchService: false,
      reason: 'Cháu đi khám răng định kỳ theo lịch hẹn của nha sĩ', doctorNoteAttachmentUrl: uploaded.data.url },
  });
  test.skip(!created.ok(), `leave refused: ${await created.text()}`);

  await page.setViewportSize({ width: 1280, height: 800 });
  await login(page, 'parent1');
  await page.goto('/parent/leave-requests');
  await page.getByRole('button', { name: /minh chứng 1/i }).first().click();
  const preview = page.getByRole('dialog', { name: /Minh chứng 1/ });
  await expect(preview).toBeVisible();
  const box = await preview.boundingBox();
  expect(box, 'the preview layer is drawn').toBeTruthy();
  expect(Math.round(box!.x)).toBe(0);
  expect(Math.round(box!.y)).toBe(0);
  expect(Math.round(box!.width)).toBe(1280);
  expect(Math.round(box!.height)).toBe(800);
  expect(await preview.evaluate((element) => element.parentElement === document.body), 'rendered under <body>').toBe(true);
  // A click outside the picture does not close it; the X does
  await page.mouse.click(5, 5);
  await expect(preview).toBeVisible();
  await preview.getByRole('button', { name: 'Đóng' }).click();
  await expect(preview).toHaveCount(0);
});

test('CONFIRM_01 deleting a contact book comment asks with the app dialog', async ({ page }) => {
  let browserBoxShown = false;
  page.on('dialog', async (box) => {
    browserBoxShown = true;
    await box.dismiss();
  });
  await login(page, 'teacher1');
  await page.goto('/teacher/contact-book');
  const deleteButton = page.getByRole('button', { name: 'Xóa bình luận' }).first();
  const hasComment = await deleteButton.waitFor({ timeout: 10_000 }).then(() => true).catch(() => false);
  test.skip(!hasComment, 'no comment to delete in teacher1\'s contact book');
  await deleteButton.click();
  await expect(confirmDialog(page)).toBeVisible();
  await confirmDialog(page).getByRole('button', { name: 'Hủy' }).click();
  expect(browserBoxShown, 'no browser confirm box').toBe(false);
});

test('PROD_01 a production build has no sample accounts and no Tab fill', async ({ page }) => {
  test.skip(!process.env.SAWP_FAST, 'only the production build of scripts/run-fast.sh shows this (Vite development keeps the helpers)');
  await page.goto('/login');
  await page.getByRole('button', { name: /Đăng nhập/ }).first().waitFor();
  await expect(page.locator('.demo-accounts-box')).toHaveCount(0);
  const html = await page.content();
  expect(html).not.toContain('Password@123');

  await login(page, 'teacher1');
  await page.goto('/teacher/contact-book');
  await page.getByRole('button', { name: /Đăng bài viết mới/ }).first().click();
  // Found by its placeholder: the build removes the data-dev-fill attribute that development uses
  const linkBox = page.getByPlaceholder(/^https:\/\/\.\.\. \(Ví dụ: Link video YouTube/).first();
  const present = await linkBox.waitFor({ timeout: 10_000 }).then(() => true).catch(() => false);
  test.skip(!present, 'the contact book post form is not open for teacher1');
  await expect(linkBox, 'the build removed the helper attribute').not.toHaveAttribute('data-dev-fill', /.*/);
  expect(await page.locator('[data-dev-fill]').count(), 'no helper attribute anywhere on the page').toBe(0);
  await linkBox.focus();
  await page.keyboard.press('Tab');
  await expect(linkBox).toHaveValue('');
});

test('DEV_01 in development, Tab fills an empty box with its example once, then moves on', async ({ page }) => {
  test.skip(Boolean(process.env.SAWP_FAST), 'the production build of scripts/run-fast.sh has no development helpers');
  await page.goto('/login');
  await expect(page.locator('.demo-accounts-box'), 'development shows the sample accounts').toHaveCount(1);
  // The sign-in email turns the helper off: its example address is not an account
  const email = page.locator('#email');
  await email.waitFor();
  // The helper is loaded after the page starts (a dynamic import)
  await page.waitForTimeout(1000);
  await email.focus();
  await page.keyboard.press('Tab');
  await expect(email, 'the helper is off for the sign-in email').toHaveValue('');

  // The contact book's link box gives its own value, a YouTube link
  await login(page, 'teacher1');
  await page.goto('/teacher/contact-book');
  await page.getByRole('button', { name: /Đăng bài viết mới/ }).first().click();
  const linkBox = page.locator('input[data-dev-fill^="https://"]').first();
  const present = await linkBox.waitFor({ timeout: 10_000 }).then(() => true).catch(() => false);
  test.skip(!present, 'the contact book post form is not open for teacher1');
  await page.waitForTimeout(1000);
  await linkBox.focus();
  await page.keyboard.press('Tab');
  await expect(linkBox, 'the first Tab fills the example').toHaveValue('https://www.youtube.com/watch?v=uMqx8NNT4xY');
  await expect(linkBox, 'the first Tab fills and keeps the focus').toBeFocused();
  await page.keyboard.press('Tab');
  await expect(linkBox, 'the next Tab moves on as usual').not.toBeFocused();

  // A free-text box without an example placeholder has its own value too (20/12/2026): the post's details
  const details = page.getByPlaceholder(/^Nhập nội dung dặn dò chi tiết/).first();
  await details.focus();
  await page.keyboard.press('Tab');
  await expect(details, 'the details box fills its own value').toHaveValue(/^Ngày mai lớp học môn Mỹ thuật/);
  // Nothing is posted: the form is left open and the page is closed with the test
});
