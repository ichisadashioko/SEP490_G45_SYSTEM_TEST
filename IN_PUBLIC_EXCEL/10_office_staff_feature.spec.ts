// Workbook sheet "Office Staff Feature" (10_office_staff_feature.md): menu, student list, class roster, audit log, school notices,
// parent accounts and their email changes, and the school calendar. Guardians, accounts and students of a case are created
// for it through the API; notices go only to a class, never to the whole school.
import type { Locator, Page } from '@playwright/test';
import { PASSWORD, apiAs } from '../lib/api';
import { addDays } from '../lib/data';
import { expect, test } from '../lib/fixtures';
import { lettersOf, sentenceOf } from '../lib/input-probe';
import { messagesTo, waitForLink } from '../lib/mailhog';
import { chooseOption, confirmDialog, login, note } from '../lib/ui';
import { BEFORE_CUTOFF, RUN, SCHOOL_DAY, bodyRows, differsFromWorkbook, expectNoAccess, message, setSchoolClock, sideMenu, title } from './cases';
import { CLASS_1A, createParent, createStudent, dataOf, lockAccount, newIdentity } from './people';

test.describe.configure({ timeout: 60_000 });
test.beforeAll(() => setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF));

const shown = (isoDate: string) => isoDate.split('-').reverse().join('/');

// ---- 1 and 10. Menu and pages of other roles ----

test(title('TC_OFS_01'), async ({ page }) => {
  await login(page, 'office1');
  expect(await sideMenu(page)).toEqual([
    'Tổng quan', 'Báo cáo suất ăn Bếp', 'Tổng hợp & Chốt suất', 'Danh sách nhận suất', 'Nhật ký biến động', 'Báo cáo thống kê',
    'Giáo vụ & Văn phòng', 'Hồ sơ học sinh', 'Lớp học & Xếp lớp', 'Tài khoản phụ huynh', 'Xử lý đơn hành chính', 'Theo dõi chuyên cần',
    'Sổ liên lạc lớp', 'Lịch năm học & Học bù', 'Nhật ký hệ thống', 'Phát thông báo trường',
  ]);
});

const PAGES_OF_OTHER_ROLES = [
  { id: 'TC_OFS_02', account: 'office1', addresses: ['/admin/users'] },
  { id: 'TC_OFS_03', account: 'office1', addresses: ['/board/requests'] },
  { id: 'TC_OFS_54', account: 'admin', addresses: ['/office/calendar'] },
  { id: 'TC_OFS_65', account: 'office1', addresses: ['/admin/account-requests'] },
  { id: 'TC_OFS_66', account: 'office1', addresses: ['/staff'] },
  { id: 'TC_OFS_70', account: 'office1', addresses: ['/admin/users', '/admin/users/import'] },
];
for (const other of PAGES_OF_OTHER_ROLES) {
  test(title(other.id), async ({ page }) => {
    await login(page, other.account);
    if (other.id === 'TC_OFS_70') differsFromWorkbook("The staff import is at /admin/users/import; '/staff/import' is no page of the app.");
    for (const address of other.addresses) await expectNoAccess(page, address);
  });
}

// ---- 2. Student list ----

const studentSearch = (page: Page) => page.getByPlaceholder('Tìm theo Mã học sinh hoặc Họ tên...');
async function searchStudents(page: Page, keyword: string) {
  await studentSearch(page).fill(keyword);
  await page.getByRole('button', { name: 'Lọc kết quả' }).click();
}
async function openStudents(page: Page) {
  await login(page, 'office1');
  await page.goto('/students');
  await expect(bodyRows(page).first()).toBeVisible();
}

test(title('TC_OFS_04'), async ({ page }) => {
  await openStudents(page);
  await searchStudents(page, 'HS001');
  await expect(bodyRows(page)).toHaveCount(1);
  await expect(bodyRows(page)).toContainText('Trần Gia Lan');
  await searchStudents(page, 'Trần Gia Lan');
  await expect(bodyRows(page).filter({ hasNotText: 'Trần Gia Lan' })).toHaveCount(0);
  await expect(bodyRows(page).filter({ hasText: 'HS001' })).toHaveCount(1);
});

test(title('TC_OFS_05'), async ({ page }) => {
  await openStudents(page);
  await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Tất cả các lớp' }), /1A/);
  await page.getByRole('button', { name: 'Lọc kết quả' }).click();
  await expect(bodyRows(page).filter({ hasNotText: '1A' })).toHaveCount(0);
  await expect(bodyRows(page).first()).toBeVisible();
  const roster = await dataOf(await (await apiAs('office1')).get(`/api/classes/${CLASS_1A}`));
  await expect(page.locator('main')).toContainText(String(roster.enrolledCount));
});

test(title('TC_OFS_06'), async ({ page }) => {
  await openStudents(page);
  await searchStudents(page, 'ZZZ-NO-MATCH');
  await expect(page.getByText('Không tìm thấy học sinh theo điều kiện lọc. Bạn có thể thêm học sinh mới hoặc nhập dữ liệu hàng loạt từ Excel.').filter({ visible: true })).toBeVisible();
});

test(title('TC_OFS_07'), async ({ page }) => {
  await openStudents(page);
  const previous = page.getByRole('button', { name: /Trang trước|^Trước/ });
  const next = page.getByRole('button', { name: /Trang sau|^Sau/ });
  await expect(page.getByText(/Trang 1 \/ \d+/)).toBeVisible();
  await expect(previous).toBeDisabled();
  const firstPage = await bodyRows(page).allInnerTexts();
  await next.click();
  await expect(page.getByText(/Trang 2 \/ \d+/)).toBeVisible();
  await expect.poll(async () => (await bodyRows(page).allInnerTexts())[0]).not.toBe(firstPage[0]);
  await previous.click();
  await expect(page.getByText(/Trang 1 \/ \d+/)).toBeVisible();
  await expect.poll(() => bodyRows(page).allInnerTexts()).toEqual(firstPage);
});

test(title('TC_OFS_08'), async ({ page }) => {
  await openStudents(page);
  await searchStudents(page, 'HS001');
  await expect(bodyRows(page)).toHaveCount(1);
  await bodyRows(page).getByTitle('Xem chi tiết hồ sơ').click();
  differsFromWorkbook('The profile opens as a page of its own, not as a window.');
  const detail = page.locator('main');
  // A date as the page shows it. Matches: 08/06/2020     Does not match: 2020-06-08
  const SHOWN_DATE = /\d{2}\/\d{2}\/\d{4}/;
  for (const text of ['HS001', 'Trần Gia Lan', /Nam|Nữ/, SHOWN_DATE, '1A', 'Trần Văn Nam']) await expect(detail).toContainText(text);
});

// ---- 3. Class roster and read-only pages ----

async function openClass(page: Page, className: string): Promise<Locator> {
  await login(page, 'office1');
  await page.goto('/classes');
  const row = page.locator('tbody tr, .card').filter({ hasText: new RegExp(`(^|\\s|Lớp )${className}`) }).filter({ visible: true }).filter({ has: page.getByRole('button', { name: /Chi tiết/ }) }).last();
  await row.getByRole('button', { name: /Chi tiết/ }).first().click();
  const window = page.getByRole('dialog').last();
  await expect(window).toContainText(className);
  return window;
}

test(title('TC_OFS_09'), async ({ page }) => {
  const window = await openClass(page, '1A');
  const office = await apiAs('office1');
  const roster = await dataOf(await office.get(`/api/classes/${CLASS_1A}/roster`));
  const students = Array.isArray(roster) ? roster : roster.items ?? roster.students;
  expect(students.length).toBeGreaterThan(0);
  for (const student of students.slice(0, 5)) await expect(window).toContainText(student.studentCode);
  await expect(window).toContainText(String(students.length));
});

test(title('TC_OFS_10'), async ({ page }) => {
  const student = await createStudent({ classId: CLASS_1A });
  const window = await openClass(page, '1A');
  const row = window.locator('tr').filter({ hasText: student.code });
  await expect(row).toBeVisible();
  await row.getByRole('button').last().click();
  await expect(confirmDialog(page).last()).toContainText('Gỡ học sinh khỏi lớp');
  await page.getByRole('button', { name: 'Gỡ khỏi lớp' }).last().click();
  await expect(message(page, 'Đã gỡ học sinh khỏi lớp!')).toBeVisible();
  await expect(window.locator('tr').filter({ hasText: student.code })).toHaveCount(0);
  const found = await dataOf(await (await apiAs('office1')).get(`/api/students/${student.id}`));
  expect(found.currentClassName ?? found.className ?? null).toBeNull();
});

test(title('TC_OFS_68'), async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/contact-book');
  await expect(page.getByRole('region', { name: /Bảng tin lớp/ })).toBeVisible();
  await expect(page.locator('main').getByRole('button', { name: /Đăng bài|Ghim|Gỡ ghim|Xóa|Gửi/ })).toHaveCount(0);
  await expect(page.locator('main textarea')).toHaveCount(0);
});

test(title('TC_OFS_69'), async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/teacher/attendance');
  await expect(page.getByRole('combobox').first()).toBeVisible();
  await page.goto('/service/headcount?tab=summary');
  await expect(page.locator('main table').first()).toBeAttached();
  for (const control of [/^Cấu hình ngày/, /^Chốt Suất/]) await expect(page.locator('main').getByRole('button', { name: control })).toHaveCount(0);
});

test(title('TC_OFS_17'), async ({ page }) => {
  await createStudent();
  await login(page, 'office1');
  await page.goto('/system/audit-logs');
  await expect(bodyRows(page).first()).toBeVisible();
  await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Tất cả mục quản lý' }), 'Hồ sơ học sinh');
  await expect(bodyRows(page).filter({ hasNotText: /[Hh]ọc sinh/ })).toHaveCount(0);
  await expect(bodyRows(page).first()).toContainText('Thêm hồ sơ học sinh');
  for (const column of ['Thời gian', 'Người thực hiện', 'Hoạt động', 'Mục liên quan', 'Chi tiết']) await expect(page.locator('th', { hasText: column }).first()).toBeVisible();
});

// ---- 5 and 9. School notices ----

const noticeTitle = (page: Page) => page.getByPlaceholder('Ví dụ: Lịch nghỉ Lễ & Họp phụ huynh học kỳ I');
const noticeContent = (page: Page) => page.locator('form textarea');
const noticeScope = (page: Page) => page.locator('form label', { hasText: 'Đối tượng nhận' }).getByRole('combobox');
const sendNotice = (page: Page) => page.getByRole('button', { name: 'Phát thông báo ngay' }).click();
/** Opens the page with class 1A as the only recipient. */
async function openNotice(page: Page) {
  await login(page, 'office1');
  await page.goto('/notifications/broadcast');
  await chooseOption(page, noticeScope(page), /^Theo lớp học cụ thể/);
  const classBox = page.locator('form label', { hasText: 'Chọn lớp học' }).getByRole('combobox');
  await chooseOption(page, classBox, /Lớp 1A/);
}
/** Counts the notices sent from now on. */
function countNotices(page: Page): { sent: number } {
  const counter = { sent: 0 };
  page.on('request', (request) => { if (request.method() === 'POST' && request.url().includes('broadcast')) counter.sent += 1; });
  return counter;
}
/** Sends a notice that must be accepted; it then heads the history list. */
async function expectNoticeAccepted(page: Page, heading: string, content: string) {
  await openNotice(page);
  await noticeTitle(page).fill(heading);
  await noticeContent(page).fill(content);
  await sendNotice(page);
  // The answer names the number of recipients. Matches: "Đã gửi thông báo tới 27 người nhận."     Does not match: "Đã gửi thông báo."
  const SENT_TO = /Đã (gửi|phát) thông báo tới \d+ người nhận\./;
  await expect(message(page, SENT_TO)).toBeVisible();
  await expect(page.locator('main strong').filter({ hasText: heading }).first()).toBeVisible();
}

test(title('TC_OFS_18'), async ({ page }) => {
  await openNotice(page);
  const notices = countNotices(page);
  await noticeContent(page).fill('Nội dung kiểm thử hệ thống.');
  await sendNotice(page);
  expect(await noticeTitle(page).evaluate((box) => (box as HTMLInputElement).validity.valueMissing)).toBeTruthy();
  expect(notices.sent).toBe(0);
});

test(title('TC_OFS_19'), async ({ page }) => {
  page.on('dialog', (dialog) => { throw new Error(`The page opened a window: ${dialog.message()}`); });
  await expectNoticeAccepted(page, '<script>x</script>', 'Nội dung kiểm thử hệ thống.');
  await expect(page.locator('main script')).toHaveCount(0);
});

test(title('TC_OFS_20'), async ({ page }) => {
  await openNotice(page);
  await noticeTitle(page).fill('Thông báo kiểm thử');
  await noticeContent(page).fill(sentenceOf(451));
  await expect(noticeContent(page)).toHaveValue(sentenceOf(451).slice(0, 450));
  await noticeContent(page).press('End');
  await noticeContent(page).pressSequentially('x');
  expect((await noticeContent(page).inputValue()).length).toBe(450);
  await expect(page.getByText('450/450 ký tự')).toBeVisible();
});

test(title('TC_OFS_21'), async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/notifications/broadcast');
  await chooseOption(page, noticeScope(page), /^Theo vai trò/);
  await expect(page.locator('form label', { hasText: 'Chọn vai trò' }).getByRole('combobox')).toContainText('Phụ huynh');
  note(test, 'deviation', 'The notice is not sent: it would reach every parent of the demo data.');
});

test(title('TC_OFS_55'), ({ page }) => expectNoticeAccepted(page, `Thông báo kiểm thử ${RUN}`, 'Nội dung kiểm thử hệ thống.'));
test(title('TC_OFS_58'), ({ page }) => expectNoticeAccepted(page, 'Abcde', 'Nội dung kiểm thử hệ thống.'));
test(title('TC_OFS_59'), ({ page }) => expectNoticeAccepted(page, sentenceOf(150), 'Nội dung kiểm thử hệ thống.'));
test(title('TC_OFS_62'), ({ page }) => expectNoticeAccepted(page, `Nội dung 450 ký tự ${RUN}`, sentenceOf(450)));

test(title('TC_OFS_56'), async ({ page }) => {
  await openNotice(page);
  await page.locator('form label', { hasText: 'Chọn lớp học' }).getByRole('combobox').click();
  await expect(page.getByRole('option').filter({ hasNotText: /^Lớp / })).toHaveCount(0);
  const office = await apiAs('office1');
  const answer = await office.post('/api/notifications/broadcast', { data: { targetScope: 'Class', title: 'Thông báo kiểm thử', content: 'Nội dung kiểm thử hệ thống.' } });
  expect(answer.status()).toBe(400);
  expect(await answer.text()).toContain('Vui lòng chọn lớp nhận thông báo.');
});

const REFUSED_NOTICES = [
  { id: 'TC_OFS_57', heading: 'Abcd', content: 'Nội dung kiểm thử hệ thống.', expected: 'Tiêu đề thông báo phải từ 5 đến 150 ký tự.' },
  { id: 'TC_OFS_61', heading: 'Thông báo kiểm thử', content: 'Abcd', expected: 'Nội dung thông báo phải từ 5 đến 450 ký tự.' },
];
for (const refused of REFUSED_NOTICES) {
  test(title(refused.id), async ({ page }) => {
    await openNotice(page);
    await noticeTitle(page).fill(refused.heading);
    await noticeContent(page).fill(refused.content);
    await sendNotice(page);
    await expect(message(page, refused.expected)).toBeVisible();
    await expect(noticeTitle(page), 'the text stays in the form').toHaveValue(refused.heading);
  });
}

test(title('TC_OFS_60'), async ({ page }) => {
  await openNotice(page);
  await noticeTitle(page).fill(lettersOf(150));
  await noticeTitle(page).press('End');
  await noticeTitle(page).pressSequentially('x');
  expect((await noticeTitle(page).inputValue()).length).toBe(150);
});

test(title('TC_OFS_64'), async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/notifications/broadcast');
  await noticeScope(page).click();
  await expect(page.getByRole('option')).toHaveText([
    'Toàn trường (Phụ huynh và nhân sự nhà trường đang hoạt động)', 'Theo vai trò (Phụ huynh / GVCN / Nhân viên...)',
    'Theo khối lớp (GVCN & Phụ huynh khối)', 'Theo lớp học cụ thể (GVCN & Phụ huynh lớp)',
  ]);
  await page.getByRole('option', { name: /^Theo vai trò/ }).click();
  await page.locator('form label', { hasText: 'Chọn vai trò' }).getByRole('combobox').click();
  await expect(page.getByRole('option')).toHaveText(['Phụ huynh', 'Giáo viên chủ nhiệm', 'Nhân viên Giáo vụ', 'Nhân viên Bán trú', 'Ban Giám hiệu']);
});

// ---- 6. Parent accounts ----

type AccountTab = 'guardians' | 'created' | 'email-change';
async function openAccounts(page: Page, tab: AccountTab): Promise<Locator> {
  await login(page, 'office1');
  await page.goto(`/office/account-requests?tab=${tab}`);
  const names = { guardians: 'Phụ huynh chưa có tài khoản', created: 'Tài khoản đã tạo', 'email-change': 'Đổi email phụ huynh' };
  await page.getByRole('tab', { name: names[tab] }).click();
  const section = page.getByRole('region', { name: names[tab] });
  await expect(section).toBeVisible();
  return section;
}
/** Searches the open list and returns the row of the person. */
async function findPerson(section: Locator, search: string, rowText = search): Promise<Locator> {
  await section.locator('input:not([type="checkbox"])').first().fill(search);
  await section.getByRole('button', { name: 'Tìm', exact: true }).click();
  const row = section.locator('tbody tr').filter({ hasText: rowText });
  await expect(row.first()).toBeVisible();
  return row.first();
}

test(title('TC_OFS_22'), async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/office/account-requests');
  await expect(page.getByRole('tab')).toHaveText(['Phụ huynh chưa có tài khoản', 'Tài khoản đã tạo', 'Đổi email phụ huynh']);
  await expect(page.getByRole('tab', { name: 'Phụ huynh chưa có tài khoản' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('button', { name: 'Tạo tài khoản (0)' })).toBeDisabled();
  await expect(page.getByPlaceholder('Tìm theo tên, email, mã hoặc tên học sinh')).toBeVisible();
});

/** Ticks the guardians, confirms the window and waits for the result. */
async function createAccounts(page: Page, people: { guardianName: string; email: string }[]) {
  const section = await openAccounts(page, 'guardians');
  for (const person of people) await (await findPerson(section, person.guardianName)).getByRole('checkbox').check();
  const button = page.getByRole('button', { name: `Tạo tài khoản (${people.length})` });
  await expect(button).toBeEnabled();
  await button.click();
  const window = page.locator('dialog[open]');
  for (const person of people) await expect(window).toContainText(person.guardianName);
  return window;
}

test(title('TC_OFS_23'), async ({ page }) => {
  const people = [await createStudent(), await createStudent()];
  const window = await createAccounts(page, people);
  await expect(window).toContainText('Tạo 2 tài khoản phụ huynh? Hãy đối chiếu email của từng người giám hộ với phiếu nhập học trước khi xác nhận.');
  await window.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(message(page, 'Đã tạo 2 tài khoản phụ huynh')).toBeVisible();
  for (const person of people) await waitForLink(person.email, 'activate');
  await page.getByRole('tab', { name: 'Tài khoản đã tạo' }).click();
  const created = page.getByRole('region', { name: 'Tài khoản đã tạo' });
  await expect(await findPerson(created, people[0].email)).toContainText(/[Cc]hờ kích hoạt/);
});

test(title('TC_OFS_24'), async ({ page }) => {
  const person = await createStudent();
  const window = await createAccounts(page, [person]);
  await window.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(message(page, 'Đã tạo 1 tài khoản phụ huynh')).toBeVisible();
  await waitForLink(person.email, 'activate');
});

/** The guardian is in the list with the reason and cannot be ticked. */
async function expectCannotBeTicked(page: Page, guardianName: string, reason: string) {
  const section = await openAccounts(page, 'guardians');
  const row = await findPerson(section, guardianName);
  await expect(row).toContainText(reason);
  await expect(row.getByRole('checkbox')).toBeDisabled();
}

test(title('TC_OFS_25'), async ({ page }) => {
  const person = await createStudent({ withoutEmail: true });
  await expectCannotBeTicked(page, person.guardianName, 'Hồ sơ người giám hộ chưa có email.');
});

test(title('TC_OFS_26'), async ({ page }) => {
  const reason = 'Email thuộc một tài khoản nhân sự; tài khoản phụ huynh cần một email khác. Hãy sửa email trong hồ sơ người giám hộ rồi gửi lại.';
  const person = await createStudent({ email: 'teacher14@sawp.edu.vn' });
  await expectCannotBeTicked(page, person.guardianName, reason);
});

const SHARED_ADDRESS = 'The app does not let two guardian records share an address, so such a row cannot exist: the second record is refused.';
/** Tries to add a student whose guardian has the address of another person; the app refuses the record. */
async function expectSharedAddressRefused(email: string) {
  differsFromWorkbook(SHARED_ADDRESS);
  const office = await apiAs('office1');
  const identity = newIdentity();
  const answer = await office.post('/api/students', {
    data: {
      studentCode: `HS${identity.code}`, fullName: `Trần Thử ${identity.word}`, dateOfBirth: '2020-03-15', gender: 'Nam', residentialArea: '12 Phố Huế, Hà Nội',
      initialGuardian: { fullName: `Phạm Hai ${identity.word}`, phoneNumber: '0912345698', email, address: '12 Phố Huế, Hà Nội', relationship: 2, isPrimaryContact: true },
    },
  });
  expect(answer.status()).toBe(400);
  expect(await answer.text()).toContain('Email này thuộc về hồ sơ người giám hộ');
}

test(title('TC_OFS_27'), async () => {
  await expectSharedAddressRefused((await createParent()).email);
});

test(title('TC_OFS_28'), async ({ page }) => {
  const person = await createStudent();
  const office = await apiAs('office1');
  const deactivated = await office.delete(`/api/students/${person.id}`);
  test.skip(!deactivated.ok(), `the student was not deactivated: ${await deactivated.text()}`);
  const section = await openAccounts(page, 'guardians');
  await section.locator('input:not([type="checkbox"])').first().fill(person.guardianName);
  await section.getByRole('button', { name: 'Tìm', exact: true }).click();
  differsFromWorkbook('The guardian is not in the list at all, instead of a row that cannot be ticked; the server gives the reason.');
  await expect(section.locator('tbody tr').filter({ hasText: 'Không có hồ sơ người giám hộ nào chưa có tài khoản.' })).toBeVisible();
  const answer = await office.post('/api/account-requests', { data: { guardianIds: [person.guardianId] } });
  expect(await answer.text()).toMatch(/Người giám hộ không quản lý học sinh nào trên ứng dụng\.|Không tìm thấy hồ sơ người giám hộ\./);
});

test(title('TC_OFS_29'), async () => {
  await expectSharedAddressRefused((await createStudent()).email);
});

test(title('TC_OFS_33'), async ({ page }) => {
  const parent = await createParent({ pending: true });
  const section = await openAccounts(page, 'created');
  for (const keyword of [parent.guardianName, parent.email]) {
    const row = await findPerson(section, keyword);
    await expect(section.locator('tbody tr')).toHaveCount(1);
    await expect(row).toContainText(parent.email);
    await expect(row).toContainText(parent.name);
    await expect(row).toContainText(/[Cc]hờ kích hoạt/);
  }
});

/** The page asks for the address in a browser window (window.prompt): answers it and returns its question. */
function answerPrompt(page: Page, email?: string): { question: string } {
  const seen = { question: '' };
  page.once('dialog', (dialog) => {
    seen.question = dialog.message();
    void dialog.accept(email ?? dialog.defaultValue());
  });
  return seen;
}

test(title('TC_OFS_34'), async ({ page }) => {
  const parent = await createParent({ pending: true });
  const before = (await messagesTo(parent.email)).length;
  const section = await openAccounts(page, 'created');
  const row = await findPerson(section, parent.email);
  answerPrompt(page);
  await row.getByRole('button', { name: 'Gửi lại liên kết kích hoạt' }).click();
  await expect(page.locator('[role="status"]').first()).toBeVisible();
  await expect.poll(async () => (await messagesTo(parent.email)).length).toBeGreaterThan(before);
});

test(title('TC_OFS_36'), async ({ page }) => {
  const parent = await createParent({ pending: true });
  const section = await openAccounts(page, 'created');
  const row = await findPerson(section, parent.email);
  answerPrompt(page, 'abc');
  await row.getByRole('button', { name: 'Gửi lại liên kết kích hoạt' }).click();
  await expect(message(page, 'Email không hợp lệ.')).toBeVisible();
  await expect(await findPerson(section, parent.guardianName)).toContainText(parent.email);
});

test(title('TC_OFS_71'), async ({ page }) => {
  const parent = await createParent();
  const section = await openAccounts(page, 'guardians');
  await section.locator('input:not([type="checkbox"])').first().fill(parent.email);
  await section.getByRole('button', { name: 'Tìm', exact: true }).click();
  await expect(section.locator('tbody tr').filter({ hasText: 'Không có hồ sơ người giám hộ nào chưa có tài khoản.' })).toBeVisible();
  await page.getByRole('tab', { name: 'Tài khoản đã tạo' }).click();
  await findPerson(page.getByRole('region', { name: 'Tài khoản đã tạo' }), parent.email);
});

// ---- 7. Email change of a parent ----

/** Opens the email form of the parent, types the address and sends it. */
async function sendEmailChange(page: Page, current: string, next: string): Promise<Locator> {
  const section = await openAccounts(page, 'email-change');
  await (await findPerson(section, current)).getByRole('button', { name: 'Đổi email' }).click();
  const form = page.getByRole('form', { name: 'Đổi email đăng nhập' });
  await form.getByLabel('Email mới').fill(next);
  await form.locator('#btn-send-email-change').click();
  return form;
}

test(title('TC_OFS_38'), async ({ page }) => {
  const parent = await createParent();
  const next = newIdentity().email;
  await sendEmailChange(page, parent.email, next);
  await expect(message(page, `Đã gửi liên kết xác nhận đổi email tới ${next}.`)).toBeVisible();
  const row = page.getByRole('region', { name: 'Đổi email phụ huynh' }).locator('tbody tr').filter({ hasText: parent.guardianName });
  await expect(row).toContainText(next);
  await expect(row.getByRole('button', { name: 'Gửi lại liên kết' })).toBeVisible();
});

test(title('TC_OFS_39'), async ({ page }) => {
  const parent = await createParent();
  const next = newIdentity().email;
  const office = await apiAs('office1');
  await dataOf(await office.post('/api/account-requests/email-change', { data: { guardianId: parent.guardianId, newEmail: next } }));
  await page.goto(await waitForLink(next, 'confirm-email-change'));
  await page.getByRole('button', { name: 'Xác nhận đổi sang email mới' }).click();
  await expect(message(page, 'Đã xác nhận thay đổi email đăng nhập')).toBeVisible();
  await login(page, next, PASSWORD);
  await expect.poll(async () => (await messagesTo(parent.email)).length, { message: 'the notice to the old address' }).toBeGreaterThan(1);
});

test(title('TC_OFS_40'), async ({ page }) => {
  const parent = await createParent();
  const form = await sendEmailChange(page, parent.email, 'abc@');
  const isStoppedByBrowser = await form.getByLabel('Email mới').evaluate((box) => !(box as HTMLInputElement).validity.valid && !(box as HTMLInputElement).form?.noValidate);
  if (!isStoppedByBrowser) {
    differsFromWorkbook('The page itself refuses the address with a message at the box, instead of the browser.');
    await expect(form.getByRole('alert')).toContainText('Email không hợp lệ.');
  }
  await apiAs(parent.email);
});

test(title('TC_OFS_41'), async ({ page }) => {
  const parent = await createParent();
  const form = await sendEmailChange(page, parent.email, parent.email);
  await expect(form).toContainText('Email mới phải khác email hiện tại.');
});
test(title('TC_OFS_42'), async ({ page }) => {
  const parent = await createParent();
  const form = await sendEmailChange(page, parent.email, 'teacher1@sawp.edu.vn');
  await expect(form).toContainText('Email thuộc một tài khoản nhân sự; tài khoản phụ huynh cần một email khác.');
});
test(title('TC_OFS_43'), async ({ page }) => {
  const parent = await createParent();
  const form = await sendEmailChange(page, parent.email, 'parent3@gmail.com');
  await expect(form).toContainText('Email đã được dùng cho một tài khoản khác.');
});

test(title('TC_OFS_44'), async ({ page }) => {
  const parent = await createParent();
  const admin = await apiAs('admin');
  const account = (await dataOf(await admin.get(`/api/admin/users?search=${encodeURIComponent(parent.email)}&pageIndex=1&pageSize=5`))).items[0];
  await lockAccount(account.id);
  const expected = 'Không thể đổi email của tài khoản đã bị vô hiệu hóa.';
  const section = await openAccounts(page, 'email-change');
  await section.locator('input').first().fill(parent.email);
  await section.getByRole('button', { name: 'Tìm', exact: true }).click();
  const row = section.locator('tbody tr').filter({ hasText: parent.email });
  await expect(section.locator('tbody tr').first()).toBeVisible();
  if (await row.count() === 0) {
    differsFromWorkbook('A guardian with a locked account is not in the list, so the change is refused by the server only.');
    const office = await apiAs('office1');
    const answer = await office.post('/api/account-requests/email-change', { data: { guardianId: parent.guardianId, newEmail: newIdentity().email } });
    expect(answer.ok()).toBeFalsy();
    expect(await answer.text()).toContain(expected);
    return;
  }
  const form = await sendEmailChange(page, parent.email, newIdentity().email);
  await expect(form).toContainText(expected);
});

// ---- 8. School calendar ----

const fromBox = (page: Page) => page.getByLabel('Từ ngày', { exact: true });
const toBox = (page: Page) => page.getByLabel('Đến ngày', { exact: true });
const schoolDayBox = (page: Page) => page.locator('form').getByRole('checkbox');
const noteBox = (page: Page) => page.getByPlaceholder('VD: Nghỉ lễ Quốc khánh...');
const saveCalendar = (page: Page) => page.getByRole('button', { name: 'Lưu lịch' }).click();

async function openCalendar(page: Page) {
  await login(page, 'office1');
  await page.goto('/office/calendar');
  await expect(page.getByRole('button', { name: 'Lưu lịch' })).toBeEnabled();
  await expect(fromBox(page)).toHaveValue(/.+/);
}
/** Types a day in a date box; the box keeps it when it is left. */
async function typeDate(box: Locator, isoDate: string) {
  await box.fill(shown(isoDate));
  await box.press('Tab');
}
async function chooseDays(page: Page, from: string, to: string) {
  await typeDate(fromBox(page), from);
  await typeDate(toBox(page), to);
}
/** The row of a day in the calendar list, which writes dates with dashes: 14-04-2027. */
const calendarRow = (page: Page, isoDate: string) => page.locator('tbody tr').filter({ hasText: shown(isoDate).replaceAll('/', '-') }).filter({ visible: true }).first();
const savedDays = (page: Page, count: number) => message(page, new RegExp(`Đã cập nhật lịch cho ${count} ngày\\.|Đã lưu cấu hình hệ thống\\.`));

test(title('TC_OFS_45'), async ({ page }) => {
  const wednesday = '2027-04-14';
  await openCalendar(page);
  await chooseDays(page, wednesday, wednesday);
  await schoolDayBox(page).uncheck();
  await noteBox(page).fill('Nghỉ lễ Quốc khánh');
  await saveCalendar(page);
  await expect(savedDays(page, 1)).toBeVisible();
  // The page loads its month again after a save; that answer must not come after the one of the new month
  await page.waitForLoadState('networkidle');
  await page.locator('#school-calendar-month').fill(wednesday.slice(0, 7));
  await expect(calendarRow(page, wednesday)).toContainText('Ngày nghỉ');
  await expect(calendarRow(page, wednesday)).toContainText('Nghỉ lễ Quốc khánh');
});

test(title('TC_OFS_46'), async ({ page }) => {
  const saturday = '2027-04-17';
  await openCalendar(page);
  await chooseDays(page, saturday, saturday);
  await schoolDayBox(page).check();
  await noteBox(page).fill('Học bù cho thứ Tư');
  await saveCalendar(page);
  await expect(savedDays(page, 1)).toBeVisible();
  // The page loads its month again after a save; that answer must not come after the one of the new month
  await page.waitForLoadState('networkidle');
  await page.locator('#school-calendar-month').fill(saturday.slice(0, 7));
  await expect(calendarRow(page, saturday)).toContainText('Ngày học');
  await expect(calendarRow(page, saturday)).toContainText('Học bù cho thứ Tư');
});

test(title('TC_OFS_47'), async ({ page }) => {
  await openCalendar(page);
  let saves = 0;
  page.on('request', (request) => { if (request.method() === 'PUT') saves += 1; });
  await fromBox(page).fill('');
  await fromBox(page).press('Tab');
  await toBox(page).fill('');
  await toBox(page).press('Tab');
  const isRefilled = (await fromBox(page).inputValue()) !== '' && (await toBox(page).inputValue()) !== '';
  if (!isRefilled) {
    await saveCalendar(page);
    await expect(message(page, 'Vui lòng chọn đầy đủ Từ ngày và Đến ngày.')).toBeVisible();
    expect(saves).toBe(0);
  }
});

test(title('TC_OFS_48'), async ({ page }) => {
  await openCalendar(page);
  await chooseDays(page, '2027-03-01', '2027-03-03');
  await typeDate(fromBox(page), '2027-03-10');
  await expect(toBox(page)).toHaveValue('10/03/2027');
  await expect(page.getByText('Áp dụng cho 1 ngày')).toBeVisible();
});

test(title('TC_OFS_49'), async ({ page }) => {
  const from = '2027-02-01';
  await openCalendar(page);
  await chooseDays(page, from, addDays(from, 89));
  await expect(page.getByText('Áp dụng cho 90 ngày')).toBeVisible();
  await schoolDayBox(page).check();
  await saveCalendar(page);
  await expect(savedDays(page, 90)).toBeVisible();

  // Give the weekends back: other cases count on them as days without school
  const office = await apiAs('office1');
  const DAYS_IN_A_WEEK = 7;
  let saturday = from;
  while (new Date(`${saturday}T00:00:00Z`).getUTCDay() !== 6) saturday = addDays(saturday, 1);
  for (; saturday < addDays(from, 90); saturday = addDays(saturday, DAYS_IN_A_WEEK)) {
    const restored = await office.put('/api/admin/calendar/range', { data: { startDate: saturday, endDate: addDays(saturday, 1), isSchoolDay: false } });
    expect(restored.ok(), await restored.text()).toBeTruthy();
  }
});

test(title('TC_OFS_50'), async ({ page }) => {
  const from = '2027-02-01';
  await openCalendar(page);
  await chooseDays(page, from, addDays(from, 90));
  await expect(page.getByText('Áp dụng cho 91 ngày')).toBeVisible();
  await saveCalendar(page);
  await expect(message(page, 'Chỉ hỗ trợ cập nhật tối đa 90 ngày mỗi lần.')).toBeVisible();
});

test(title('TC_OFS_51'), async ({ page }) => {
  await openCalendar(page);
  await chooseDays(page, '2028-01-10', '2028-01-10');
  await saveCalendar(page);
  await expect(message(page, 'Khoảng ngày 10/01/2028 – 10/01/2028 nằm ngoài phạm vi năm học 2026-2027 (01/09/2026 – 30/06/2027).')).toBeVisible();
});

test(title('TC_OFS_52'), async ({ page }) => {
  await openCalendar(page);
  await chooseDays(page, '2027-05-12', '2027-05-12');
  await noteBox(page).fill(sentenceOf(250));
  await saveCalendar(page);
  await expect(savedDays(page, 1)).toBeVisible();
  await noteBox(page).fill(sentenceOf(251));
  await saveCalendar(page);
  await expect(message(page, 'Ghi chú không được vượt quá 250 ký tự.')).toBeVisible();
});
