// Every box of the Office Staff forms on students, guardians, classes, school years and the school calendar (no Jira key).
// Requirements: UC-07 create a student, UC-08 update, UC-10 and UC-11 guardians, UC-15 school year, UC-17 class, UC-20 calendar;
// OVR-15 guardian fields, OVR-16 names, BR-37 class capacity, BR-79 age.
//   IN_STU_01  create student: the student's boxes (code, name, date of birth, address)
//   IN_STU_02  create student: the guardian's boxes, every error at once, and the "same address" button
//   IN_STU_03  create student: the longest values of every box are saved
//   IN_STU_04  update student: name, date of birth, address and the special-support note
//   IN_STU_05  duplicate code: the new code box
//   IN_STU_06  guardian search and the new guardian form on the student page
//   IN_CLS_01  create class: name and capacity
//   IN_CLS_02  edit class: name and capacity
//   IN_CLS_03  new school year: the two dates
//   IN_CAL_01  school calendar: month, date range and note
// Students are its own; it creates one class and deletes it, so run it on a database copy.
import type { Page } from '@playwright/test';
import { expect, test } from '../lib/fixtures';
import { chooseOption, confirmDialog, fillDate, fillNewStudentGuardian, login, note } from '../lib/ui';
import { apiAs } from '../lib/api';
import { addDays, today } from '../lib/data';
import {
  expectDateBoxRefusesOtherText, expectDateBoxRefusesRange, expectTypingStopsAt, IMAGE_SCRIPT_TEXT,
  INPUT_TEST_TIMEOUT_MS, InputProbe, lettersOf, nameOf,
  SCRIPT_TEXT, sentenceOf,
  pressButton,
} from '../lib/input-probe';

const RUN = Date.now().toString(36).slice(-6).toUpperCase();
test.describe.configure({ timeout: INPUT_TEST_TIMEOUT_MS });
/** 31/12/2020 from "2020-12-31": the way the date boxes show and take a day. */
const shown = (isoDate: string) => isoDate.split('-').reverse().join('/');
/** A birth date of a 7-year-old: inside the usual age, so no age warning. */
const BIRTH_DATE = `${Number(today().slice(0, 4)) - 7}-03-15`;

async function openCreateForm(page: Page) {
  await login(page, 'office1');
  await page.goto('/students/new');
  await expect(page.locator('#new-student-code')).toBeVisible();
}
/** Fills the student's part with good values; the test then replaces one of them. */
async function fillGoodStudent(page: Page, code: string) {
  await page.locator('#new-student-code').fill(code);
  await page.locator('#new-student-name').fill('Học Sinh Kiểm Thử');
  await fillDate(page.locator('#new-student-dob'), BIRTH_DATE);
  await page.locator('#new-student-address').fill('');
  await fillNewStudentGuardian(page);
}
const saveStudent = (page: Page) => () => pressButton(page.getByRole('button', { name: 'Lưu hồ sơ học sinh' }));

test('IN_STU_01 [UC-07, OVR-16] create student: code, name, date of birth and address', async ({ page }) => {
  await openCreateForm(page);
  const probe = new InputProbe(page);
  const save = saveStudent(page);
  const code = page.locator('#new-student-code');
  const name = page.locator('#new-student-name');
  const goodCode = `HSI1${RUN}`;
  await fillGoodStudent(page, goodCode);

  await probe.blockedByBrowser('an empty code', code, () => code.fill(''), save);
  const wrongCodes = [
    { label: 'nothing after HS', text: 'HS' },
    { label: 'small letters', text: 'hs2026001' },
    { label: 'another prefix', text: 'SV2026001' },
    { label: 'a space inside', text: 'HS 2026' },
    { label: 'an accented letter', text: 'HSĐ01' },
    { label: '31 characters', text: `HS${'1'.repeat(29)}` },
    { label: 'script text', text: SCRIPT_TEXT },
  ];
  for (const wrong of wrongCodes) {
    await probe.refuses({ label: `code: ${wrong.label}`, message: "không hợp lệ (bắt đầu bằng 'HS'", fill: () => code.fill(wrong.text) }, save);
  }
  await probe.refuses({ label: 'code: spaces only', message: 'Vui lòng nhập Mã học sinh.', fill: () => code.fill('   ') }, save);
  await code.fill(goodCode);

  await probe.blockedByBrowser('an empty name', name, () => name.fill(''), save);
  const wrongNames = [
    { label: 'spaces only', text: '   ', message: 'Vui lòng nhập họ và tên học sinh.' },
    { label: 'one word', text: 'An', message: 'ít nhất 2 từ' },
    { label: 'digits', text: 'Nguyễn Văn 2', message: 'không được chứa chữ số' },
    { label: 'a tab inside', text: 'Nguyễn\tAn', message: 'khoảng trắng liền nhau, dấu tab' },
    { label: '101 characters', text: nameOf(101), message: 'không được dài quá 100 ký tự' },
    { label: 'script text', text: IMAGE_SCRIPT_TEXT, message: 'không được chứa thẻ HTML' },
  ];
  for (const wrong of wrongNames) {
    await probe.refuses({ label: `name: ${wrong.label}`, message: wrong.message, fill: () => name.fill(wrong.text) }, save);
  }
  await name.fill('Học Sinh Kiểm Thử');

  await expectDateBoxRefusesOtherText(page, 'new-student-dob');
  await expectDateBoxRefusesRange(page, 'new-student-dob', shown(addDays(today(), 1)), /^Ngày phải từ 01\/01\/1920 đến /);
  await expectDateBoxRefusesRange(page, 'new-student-dob', '31/12/1919', /^Ngày phải từ 01\/01\/1920 đến /);
  await probe.refuses({
    label: 'date of birth: saved while the box holds no date', message: 'Vui lòng chọn ngày sinh',
    fill: () => page.locator('#new-student-dob').fill('31/02/2020'),
  }, save);
  const dateBox = page.locator('#new-student-dob');
  await probe.blockedByBrowser('an empty date of birth', dateBox, () => dateBox.fill(''), save);
  await fillDate(dateBox, BIRTH_DATE);

  const address = page.locator('#new-student-address');
  await probe.refusedByServer({ label: 'address: script text', message: /[Đđ]ịa chỉ/, fill: () => address.fill(SCRIPT_TEXT) }, save);
  await probe.refusedByServer({ label: 'address: 201 characters', message: /[Đđ]ịa chỉ.*200 ký tự/, fill: () => address.fill(sentenceOf(201)) }, save);

  const office = await apiAs('office1');
  const found = await (await office.get(`/api/students/check-duplicate?studentCode=${goodCode}`)).json().catch(() => ({}));
  expect(found.data?.isDuplicate ?? false, 'none of the refused forms created the student').toBe(false);
});

test('IN_STU_02 [UC-07, OVR-15] create student: the guardian boxes, every error at once, and the "same address" button', async ({ page }) => {
  await openCreateForm(page);
  const probe = new InputProbe(page);
  const save = saveStudent(page);
  await fillGoodStudent(page, `HSI2${RUN}`);
  const name = page.locator('#new-guardian-name');
  const phone = page.locator('#new-guardian-phone');
  const email = page.locator('#new-guardian-email');
  const address = page.locator('#new-guardian-address');

  await probe.refuses({ label: 'guardian name: empty', message: 'Vui lòng nhập Họ tên phụ huynh.', fill: () => name.fill('') }, save);
  await probe.refuses({ label: 'guardian name: a role in brackets', message: "ký tự '(' không hợp lệ", fill: () => name.fill('Nguyễn Văn Nam (bố)') }, save);
  await name.fill('Phụ Huynh Mẫu');
  await probe.refuses({ label: 'guardian address: empty', message: 'Vui lòng nhập Địa chỉ của phụ huynh.', fill: () => address.fill('') }, save);
  await address.fill('12 Phố Huế, Hà Nội');

  await probe.refuses({ label: 'neither phone nor email', message: 'Vui lòng nhập SĐT hoặc Email của phụ huynh (ít nhất một).', fill: () => phone.fill('') }, save);
  const phoneError = 'Số điện thoại phải gồm đúng 10 chữ số';
  for (const wrong of ['091234567', '1912345678', '09123abc78', '0912 34567']) {
    await probe.refuses({ label: `guardian phone: ${wrong}`, message: phoneError, fill: () => phone.fill(wrong) }, save);
  }
  await expectTypingStopsAt(phone, 10);
  await phone.fill('0912345678');

  await probe.blockedByBrowser('guardian email without @', email, () => email.fill('phuhuynh.example.test'), save);
  await probe.refuses({ label: 'guardian email: no dot after the @', message: 'Email người giám hộ không hợp lệ.', fill: () => email.fill('phuhuynh@example') }, save);
  await email.fill('');

  await probe.refuses({
    label: 'four wrong boxes at once', message: 'Có 4 lỗi cần sửa',
    fill: async () => {
      await page.locator('#new-student-code').fill('X1');
      await name.fill('');
      await phone.fill('12');
      await address.fill('');
    },
  }, save);

  await test.step('"Giống địa chỉ học sinh" copies the address of the student', async () => {
    const copyButton = page.getByRole('button', { name: 'Giống địa chỉ học sinh' });
    await page.locator('#new-student-address').fill('   ');
    await expect(copyButton, 'nothing to copy').toBeDisabled();
    await page.locator('#new-student-address').fill('5 Phố Vọng, Hà Nội');
    await copyButton.click();
    await expect(address).toHaveValue('5 Phố Vọng, Hà Nội');
  });
});

test('IN_STU_03 [UC-07] create student: the longest values of every box are saved as typed', async ({ page }) => {
  await openCreateForm(page);
  const probe = new InputProbe(page);
  // 30 characters, the longest code; the run suffix keeps it unique
  const longestCode = `HS${RUN}`.padEnd(30, '9');
  const longestAddress = sentenceOf(200);
  await probe.accepts({
    label: 'a 30-character code, 100-character names, a 200-character address', message: 'thành công',
    fill: async () => {
      await fillGoodStudent(page, longestCode);
      await page.locator('#new-student-name').fill(nameOf(100));
      await page.locator('#new-student-address').fill(longestAddress);
      await page.locator('#new-guardian-name').fill(nameOf(100));
      await chooseOption(page, page.locator('#new-student-gender'), 'Nữ');
      await chooseOption(page, page.locator('#new-guardian-relationship'), 'Người giám hộ');
    },
  }, saveStudent(page));

  const office = await apiAs('office1');
  const list = (await (await office.get(`/api/students?keyword=${longestCode}&pageIndex=1&pageSize=10`)).json()).data;
  const saved = (list.items as { studentCode: string; fullName: string; gender: string }[]).find((s) => s.studentCode === longestCode);
  expect(saved, 'the student is in the list').toBeTruthy();
  expect(saved!.fullName).toBe(nameOf(100));
});

/** Creates a student through the API and opens its page. */
async function openOwnStudent(page: Page, suffix: string): Promise<{ id: number; code: string }> {
  const office = await apiAs('office1');
  const code = `HS${suffix}${RUN}`;
  const created = await (await office.post('/api/students', {
    data: {
      studentCode: code, fullName: 'Học Sinh Cập Nhật', dateOfBirth: BIRTH_DATE, gender: 'Nam', residentialArea: 'Hà Nội',
      initialGuardian: { fullName: 'Phụ Huynh Mẫu', phoneNumber: '0912345678', address: '12 Phố Huế, Hà Nội', relationship: 1, isPrimaryContact: true },
    },
  })).json();
  expect(created.success, JSON.stringify(created)).toBeTruthy();
  await login(page, 'office1');
  await page.goto(`/students/${created.data.id}`);
  return { id: created.data.id, code };
}

test('IN_STU_04 [UC-08] update student: name, date of birth, address and the special-support note', async ({ page }) => {
  const student = await openOwnStudent(page, 'I4');
  await page.getByRole('button', { name: 'Chỉnh sửa' }).click();
  const probe = new InputProbe(page);
  const save = () => pressButton(page.getByRole('button', { name: 'Lưu thay đổi' }));
  const form = page.locator('form', { has: page.locator('#edit-student-dob') });
  const name = form.locator('input[type="text"]').first();

  await probe.blockedByBrowser('an empty name', name, () => name.fill(''), save);
  await probe.refuses({ label: 'name: one word', message: 'ít nhất 2 từ', fill: () => name.fill('An') }, save);
  await probe.refuses({ label: 'name: 101 characters', message: 'không được dài quá 100', fill: () => name.fill(nameOf(101)) }, save);
  await probe.refuses({ label: 'name: script text', message: 'không được chứa thẻ HTML', fill: () => name.fill(SCRIPT_TEXT) }, save);
  await name.fill('Học Sinh Cập Nhật');

  await expectDateBoxRefusesOtherText(page, 'edit-student-dob');
  await expectDateBoxRefusesRange(page, 'edit-student-dob', shown(addDays(today(), 1)), /^Ngày phải từ 01\/01\/1920 đến /);
  await fillDate(page.locator('#edit-student-dob'), BIRTH_DATE);

  const address = form.getByPlaceholder('Số nhà, đường, phường/xã, quận/huyện...');
  await probe.refusedByServer({ label: 'address: 201 characters', message: /200 ký tự/, fill: () => address.fill(sentenceOf(201)) }, save);
  await probe.refusedByServer({ label: 'address: script text', message: /thẻ HTML/, fill: () => address.fill(SCRIPT_TEXT) }, save);
  await address.fill('Hà Nội');

  const supportNote = form.getByPlaceholder('Ghi chú hỗ trợ đặc biệt...');
  await form.getByRole('checkbox').first().check();
  await probe.refusedByServer({ label: 'support note: 251 characters', message: /250 ký tự/, fill: () => supportNote.fill(sentenceOf(251)) }, save);
  await probe.refusedByServer({ label: 'support note: script text', message: /thẻ HTML/, fill: () => supportNote.fill(IMAGE_SCRIPT_TEXT) }, save);

  await probe.accepts({
    label: 'the longest name, address and note', message: 'Đã cập nhật hồ sơ học sinh thành công!',
    fill: async () => {
      await name.fill(nameOf(100));
      await address.fill(sentenceOf(200));
      await supportNote.fill(sentenceOf(250));
    },
  }, save);
  const office = await apiAs('office1');
  const saved = (await (await office.get(`/api/students/${student.id}`)).json()).data;
  expect(saved.fullName).toBe(nameOf(100));
  expect(saved.residentialArea).toBe(sentenceOf(200));
  expect(saved.specialNeedsNotes).toBe(sentenceOf(250));
});

test('IN_STU_05 [UC-07 A1] duplicate code: the new code box', async ({ page }) => {
  await openCreateForm(page);
  const probe = new InputProbe(page);
  await fillGoodStudent(page, 'HS003');
  await page.locator('#new-student-code').blur();
  await expect(page.getByRole('alert').filter({ hasText: /tồn tại/ }), 'the box warns as soon as it is left').toBeVisible();
  await saveStudent(page)();
  await page.getByText('Đổi mã học sinh (Rename)').or(page.getByRole('radio').last()).first().click();
  const newCode = page.getByPlaceholder('Nhập mã học sinh mới (VD: HS2026999)');
  const confirm = () => pressButton(page.getByRole('button', { name: 'Xác nhận xử lý' }));

  await probe.refuses({ label: 'empty', message: 'Vui lòng nhập mã học sinh mới!', fill: () => newCode.fill('') }, confirm);
  await probe.refuses({ label: 'spaces only', message: 'Vui lòng nhập mã học sinh mới!', fill: () => newCode.fill('   ') }, confirm);
  await newCode.fill('hs9x');
  await expect(newCode, 'the box writes capital letters').toHaveValue('HS9X');
  const wrongCodes = [
    { label: 'another prefix', text: 'SV001' },
    { label: 'a space inside', text: 'HS 01' },
    { label: '31 characters', text: `HS${'1'.repeat(29)}` },
    { label: 'script text', text: SCRIPT_TEXT },
  ];
  for (const wrong of wrongCodes) {
    await probe.refusedByServer({ label: wrong.label, message: /[Mm]ã học sinh/, fill: () => newCode.fill(wrong.text) }, confirm);
  }
});

test('IN_STU_06 [UC-10, OVR-15] guardian search and new guardian form on the student page', async ({ page }) => {
  note(test, 'deviation', 'The student is set to Inactive through the API: the only guardian of an active student cannot be unlinked.');
  const student = await openOwnStudent(page, 'I6');
  const inactive = await (await apiAs('office1')).put(`/api/students/${student.id}`, {
    data: {
      fullName: 'Học Sinh Cập Nhật', dateOfBirth: BIRTH_DATE, gender: 'Nam', residentialArea: 'Hà Nội', isSpecialNeeds: false,
      status: 'Inactive', allowAgeException: false,
    },
  });
  expect(inactive.ok(), await inactive.text()).toBeTruthy();
  await page.reload();
  const section = page.getByLabel('Người giám hộ');
  const probe = new InputProbe(page);
  await section.getByRole('button', { name: /^Sửa liên hệ/ }).first().click();
  const occupation = section.getByPlaceholder('Nghề nghiệp');
  const saveContact = () => pressButton(section.getByRole('button', { name: /Lưu liên hệ/ }));
  await probe.refusedByServer({ label: 'contact edit: occupation of 101 characters', message: /100 ký tự/, fill: () => occupation.fill(sentenceOf(101)) }, saveContact);
  await probe.refusedByServer({ label: 'contact edit: occupation with script text', message: /HTML/, fill: () => occupation.fill(SCRIPT_TEXT) }, saveContact);
  await section.getByRole('button', { name: 'Hủy', exact: true }).click();

  // A student has one guardian, so the first is unlinked before another can be added
  await section.getByRole('button', { name: /^Gỡ liên kết/ }).click();
  await confirmDialog(page).getByRole('button', { name: 'Gỡ liên kết' }).click();
  await section.getByRole('button', { name: 'Thêm người giám hộ' }).click();
  const link = () => pressButton(section.locator('#btn-link-guardian'));
  const search = section.locator('#guardian-search');
  const find = () => pressButton(section.getByRole('button', { name: 'Tìm', exact: true }));

  for (const tooShort of ['', ' ', 'a', ' a ']) {
    await probe.refuses({ label: `search text "${tooShort}"`, message: 'Nhập ít nhất 2 ký tự để tìm.', fill: () => search.fill(tooShort) }, find);
  }
  await probe.refuses({ label: 'linking without a chosen record', message: 'Vui lòng chọn một hồ sơ người giám hộ.', fill: () => search.fill('') }, link);
  for (const hostile of [SCRIPT_TEXT, "' OR '1'='1", 'zz%qq', lettersOf(500)]) {
    await test.step(`search text ${hostile.slice(0, 30)} finds nothing`, async () => {
      await search.fill(hostile);
      await search.press('Enter');
      await page.waitForLoadState('networkidle');
      await expect(section.locator('input[name="guardian-pick"]')).toHaveCount(0);
      probe.expectNoProblem(hostile);
    });
  }
  await search.fill('parent1@gmail.com');
  await search.press('Enter');
  await expect(section.locator('input[name="guardian-pick"]').first(), 'an email finds its record').toBeVisible();

  await section.getByRole('button', { name: 'Tạo hồ sơ mới' }).click();
  const box = {
    name: section.locator('#new-guardian-name'), phone: section.locator('#new-guardian-phone'),
    email: section.locator('#new-guardian-email'), address: section.locator('#new-guardian-address'),
  };
  const fill = async (name: string, phone: string, email: string, address: string) => {
    await box.name.fill(name);
    await box.phone.fill(phone);
    await box.email.fill(email);
    await box.address.fill(address);
  };
  await probe.refuses({ label: 'everything empty', message: 'Có 3 lỗi cần sửa', fill: () => fill('', '', '', '') }, link);
  await probe.refuses({ label: 'phone of 11 digits', message: 'Số điện thoại phải gồm đúng 10 chữ số', fill: () => fill('Phạm Văn Hùng', '09123456789', '', 'Hà Nội') }, link);
  await probe.refuses({ label: 'malformed email', message: 'Email người giám hộ không hợp lệ.', fill: () => fill('Phạm Văn Hùng', '', 'hung@@example.test', 'Hà Nội') }, link);
  await probe.refuses({ label: 'name in small letters', message: 'gợi ý: Phạm Văn Hùng', fill: () => fill('phạm văn hùng', '0912345678', '', 'Hà Nội') }, link);
  await probe.refusedByServer({ label: 'address with script text', message: /[Đđ]ịa chỉ/, fill: () => fill('Phạm Văn Hùng', '0912345678', '', SCRIPT_TEXT) }, link);
  await probe.refusedByServer({ label: 'address of 1,000 characters', message: /[Đđ]ịa chỉ/, fill: () => fill('Phạm Văn Hùng', '0912345678', '', sentenceOf(1000)) }, link);

});

test('IN_CLS_01 [UC-17, BR-37] create class: name and capacity', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/classes');
  await page.getByRole('button', { name: /Thêm lớp học/ }).first().click();
  const dialog = page.getByRole('dialog');
  const probe = new InputProbe(page);
  const save = () => pressButton(dialog.getByRole('button', { name: 'Tạo lớp học' }));
  const name = dialog.locator('input[type="text"]');
  const capacity = dialog.locator('input[type="number"]');

  await chooseOption(page, dialog.getByRole('combobox'), /Khối 4/);
  await expect(name, 'the name follows the grade').toHaveValue('4D');
  for (const blank of ['', '   ']) {
    await probe.refuses({ label: `name: "${blank}"`, message: 'Vui lòng nhập tên lớp học', fill: () => name.fill(blank) }, save);
  }
  await probe.refuses({ label: 'name: script text', message: 'không được chứa thẻ HTML', fill: () => name.fill(SCRIPT_TEXT) }, save);
  for (const wrong of ['3A', '4', '4AB', 'A4', '4 A', '4Đ', '4-A']) {
    await probe.refuses({ label: `name: ${wrong}`, message: 'không khớp với Khối 4', fill: () => name.fill(wrong) }, save);
  }
  await name.fill('4Z');
  // 25 and 40 are inside the box's own limits, but not inside the school's rule (BR-37: 26 to 39)
  for (const wrong of ['', '0', '-30', '24', '25', '40', '41', '1000000']) {
    await probe.refuses({ label: `capacity "${wrong}"`, message: 'Sĩ số mỗi lớp phải từ 26 đến 39 học sinh.', fill: () => capacity.fill(wrong) }, save);
  }
  await probe.refusedSomewhere({ label: 'capacity 30.5', message: /[Ss]ĩ số|không hợp lệ|hợp lệ/, fill: () => capacity.fill('30.5') }, save);

  const office = await apiAs('office1');
  const year = (await (await office.get('/api/classes/school-years/active')).json()).data;
  const existing = (await (await office.get(`/api/classes?schoolYearId=${year.id}`)).json()).data as { id: number; className: string }[];
  test.skip(existing.some((c) => c.className === '4Z'), 'class 4Z is left from an earlier run');
  await probe.accepts({
    label: 'the smallest capacity, 26, and a name in small letters', message: "Đã tạo lớp '4Z' thành công!",
    fill: async () => {
      await name.fill('4z');
      await capacity.fill('26');
    },
  }, save);
});

test('IN_CLS_02 [UC-17, BR-37] edit class: name and capacity', async ({ page }) => {
  const office = await apiAs('office1');
  const year = (await (await office.get('/api/classes/school-years/active')).json()).data;
  const readClasses = async () => (await (await office.get(`/api/classes?schoolYearId=${year.id}`)).json()).data as { id: number; className: string; capacity: number }[];
  let own = (await readClasses()).find((c) => c.className === '4Z');
  if (!own) {
    const created = await (await office.post('/api/classes', { data: { schoolYearId: year.id, className: '4Z', grade: 4, capacity: 30 } })).json();
    expect(created.success, JSON.stringify(created)).toBeTruthy();
    own = created.data;
  }
  try {
    await login(page, 'office1');
    await page.goto('/classes');
    await page.getByRole('button', { name: 'Khối 4', exact: true }).click();
    const card = page.locator('.card', { hasText: '4Z' }).filter({ has: page.getByRole('button', { name: 'Sửa', exact: true }) }).last();
    await card.getByRole('button', { name: 'Sửa', exact: true }).click();
    const dialog = page.getByRole('dialog');
    const probe = new InputProbe(page);
    const save = () => pressButton(dialog.getByRole('button', { name: 'Lưu thay đổi' }));
    const name = dialog.locator('input[type="text"]');
    const capacity = dialog.locator('input[type="number"]');
    await probe.blockedByBrowser('an empty name', name, () => name.fill(''), save);
    await probe.refuses({ label: 'name: another grade', message: 'không khớp với Khối 4', fill: () => name.fill('5Z') }, save);
    await probe.refuses({ label: 'name: script text', message: 'không được chứa thẻ HTML', fill: () => name.fill(SCRIPT_TEXT) }, save);
    await name.fill('4Z');
    await probe.blockedByBrowser('capacity 24', capacity, () => capacity.fill('24'), save);
    await probe.refuses({ label: 'capacity 40', message: 'từ 26 đến 39 học sinh', fill: () => capacity.fill('40') }, save);
    await probe.refusedByServer({ label: 'name: a class that exists', message: /4A/, fill: async () => {
      await capacity.fill('30');
      await name.fill('4A');
    } }, save);
    await probe.accepts({ label: 'the largest capacity, 39', message: /thành công/, fill: async () => {
      await name.fill('4Z');
      await capacity.fill('39');
    } }, save);
    expect((await readClasses()).find((c) => c.className === '4Z')?.capacity).toBe(39);
  } finally {
    await office.delete(`/api/classes/${own!.id}`);
  }
});

test('IN_CLS_03 [UC-15] new school year: the two dates', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/classes');
  await page.getByRole('button', { name: /Năm học mới/ }).first().click();
  const dialog = page.getByRole('dialog');
  const probe = new InputProbe(page);
  const thisYear = Number(today().slice(0, 4));
  const start = dialog.locator('#school-year-start');
  const end = dialog.locator('#school-year-end');
  const cases = [
    { label: 'both empty', start: '', end: '', box: 'start', message: 'Vui lòng chọn ngày bắt đầu năm học.' },
    { label: 'the end before the start', start: `01/09/${thisYear + 5}`, end: `31/05/${thisYear + 5}`, box: 'end', message: 'Ngày bắt đầu phải trước ngày kết thúc năm học.' },
    { label: 'the same day twice', start: `01/09/${thisYear + 5}`, end: `01/09/${thisYear + 5}`, box: 'end', message: 'Ngày bắt đầu phải trước ngày kết thúc năm học.' },
    { label: 'more than 5 years ahead', start: `01/09/${thisYear + 6}`, end: `31/05/${thisYear + 7}`, box: 'start', message: 'Năm bắt đầu năm học phải nằm trong khoảng' },
    { label: 'more than 5 years ago', start: `01/09/${thisYear - 6}`, end: `31/05/${thisYear - 5}`, box: 'start', message: 'Năm bắt đầu năm học phải nằm trong khoảng' },
    { label: 'both dates in one year', start: `01/01/${thisYear + 5}`, end: `31/12/${thisYear + 5}`, box: 'end', message: 'phải bằng năm của ngày bắt đầu' },
    { label: 'under 60 days', start: `15/12/${thisYear + 5}`, end: `15/01/${thisYear + 6}`, box: 'end', message: 'tối thiểu 60 ngày' },
    { label: 'over 450 days', start: `01/01/${thisYear + 5}`, end: `31/12/${thisYear + 6}`, box: 'end', message: 'tối đa 450 ngày' },
  ];
  for (const wrong of cases) {
    await test.step(wrong.label, async () => {
      await start.fill(wrong.start);
      await end.fill(wrong.end);
      await end.blur();
      await dialog.getByRole('button', { name: /Khởi tạo năm học/ }).click();
      await expect(dialog.locator(`#school-year-${wrong.box}-error`)).toContainText(wrong.message);
      probe.expectNoProblem(wrong.label);
    });
  }
  await test.step('text that is no date is kept and named', async () => {
    await start.fill('31/02/2030');
    await dialog.getByRole('button', { name: /Khởi tạo năm học/ }).click();
    await expect(start).toHaveValue('31/02/2030');
    await expect(start).toHaveAttribute('aria-invalid', 'true');
  });
  await test.step('dates inside an existing school year', async () => {
    const office = await apiAs('office1');
    const year = (await (await office.get('/api/classes/school-years/active')).json()).data;
    await start.fill(shown(year.startDate.slice(0, 10)));
    await end.fill(shown(year.endDate.slice(0, 10)));
    await dialog.getByRole('button', { name: /Khởi tạo năm học/ }).click();
    await expect(dialog.locator('#school-year-start-error')).toContainText('bị chồng lấn với năm học');
  });
});

test('IN_CAL_01 [UC-20] school calendar: month, date range and note', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/office/calendar');
  const probe = new InputProbe(page);
  const start = page.getByRole('textbox', { name: 'Từ ngày', exact: true });
  const end = page.getByRole('textbox', { name: 'Đến ngày', exact: true });
  const noteBox = page.getByPlaceholder('VD: Nghỉ lễ Quốc khánh...');
  const save = () => pressButton(page.getByRole('button', { name: 'Lưu lịch' }));
  // The next Sunday is no school day, so saving it changes no attendance
  let sunday = addDays(today(), 1);
  while (new Date(`${sunday}T00:00:00Z`).getUTCDay() !== 0) sunday = addDays(sunday, 1);

  await probe.refuses({ label: 'a range of 91 days', message: 'tối đa 90 ngày mỗi lần', fill: async () => {
    await fillDate(start, sunday);
    await fillDate(end, addDays(sunday, 90));
  } }, save);
  await test.step('an end before the start is put back', async () => {
    const endBefore = await end.inputValue();
    await fillDate(end, addDays(sunday, -1));
    await expect(end).toHaveValue(endBefore);
  });
  await test.step('text that is no date is put back', async () => {
    await start.fill('31/02/2027');
    await start.blur();
    await expect(start).toHaveValue(shown(sunday));
  });
  await test.step('a later start moves the end with it', async () => {
    await fillDate(end, sunday);
    await fillDate(start, addDays(sunday, 7));
    await expect(end).toHaveValue(shown(addDays(sunday, 7)));
    await fillDate(start, sunday);
    await fillDate(end, sunday);
  });

  await page.getByText('Là ngày học chính thức').click();
  await probe.refusedByServer({ label: 'a note of 251 characters', message: /250 ký tự/, fill: () => noteBox.fill(sentenceOf(251)) }, save);
  await probe.refusedByServer({ label: 'a note with script text', message: /./, fill: () => noteBox.fill(SCRIPT_TEXT) }, save);
  await probe.accepts({ label: 'a note of 250 characters', message: /Đã lưu/, fill: () => noteBox.fill(sentenceOf(250)) }, save);

  await test.step('the month box shows another month and can be emptied', async () => {
    const month = page.locator('#school-calendar-month');
    await month.fill(sunday.slice(0, 7));
    await expect(page.locator('tbody tr').first()).toBeVisible();
    await month.fill('2099-01');
    await month.fill('');
    await page.waitForLoadState('networkidle');
    probe.expectNoProblem('the month box');
    await expect(page.getByRole('button', { name: 'Lưu lịch' })).toBeVisible();
  });
  await expect(confirmDialog(page)).toHaveCount(0);
});
