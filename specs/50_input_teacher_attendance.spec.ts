// Every box of the Teacher's screens and of the attendance screens (no Jira key). Requirements: UC-21 to UC-25 attendance,
// UC-23 contact notes, UC-29 leave review, UC-46 to UC-48 contact book; BR-62 contact notes.
//   IN_TEA_01  class post: title, content, outside link and files at and past their limits
//   IN_TEA_02  evaluation: note and private reminder at and past their limits
//   IN_TEA_03  comment of the homeroom Teacher
//   IN_TEA_04  leave review: reason of a rejection, request for more information, note to the School Board
//   IN_TEA_05  leave review: too long a note to the School Board
//   IN_ATT_01  attendance sheet: date box, remark box, reason of a supplemented past day (Office Staff)
//   IN_ATT_02  correction of a record: remark and reason
//   IN_ATT_03  contact note: time, channel, outcome and text; reason of a note marked as not valid
//   IN_ATT_04  request to take attendance again, and the answer of Office Staff
//   IN_ATT_05  attendance summary: date range and student search; follow-up list: date range
import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from '../lib/fixtures';
import { chooseOption, fillDate, login, note } from '../lib/ui';
import { apiAs } from '../lib/api';
import { addDays, addWeekdays, createLeave, fileBuffer, nextWeekday, today } from '../lib/data';
import {
  expectTypingStopsAt, IMAGE_SCRIPT_TEXT, INPUT_TEST_TIMEOUT_MS, InputProbe, SCRIPT_TEXT, sentenceOf,
  pressButton,
} from '../lib/input-probe';

test.describe.configure({ timeout: INPUT_TEST_TIMEOUT_MS });

const RUN = Date.now().toString(36);
const MEGABYTE = 1024 * 1024;
const MSG01 = 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.';
const shown = (isoDate: string) => isoDate.split('-').reverse().join('/');
const nothing = async () => {};

test('IN_TEA_01 [UC-46] class post: title, content, outside link and files at and past their limits', async ({ page }) => {
  await login(page, 'teacher1');
  await page.goto('/teacher/contact-book');
  await page.getByRole('button', { name: /Đăng bài viết mới/ }).first().click();
  const dialog = page.getByRole('dialog');
  const probe = new InputProbe(page);
  const send = () => pressButton(dialog.getByRole('button', { name: 'Đăng bài ngay' }));
  const title = dialog.locator('input[type="text"]').first();
  const content = dialog.locator('textarea');
  const link = dialog.getByPlaceholder(/^https:\/\//);
  const goodContent = 'Bài viết để kiểm thử các ô nhập liệu.';

  await content.fill(goodContent);
  for (const wrong of ['', '     ', 'abcd', '  abcd  ']) {
    const stopsInBrowser = wrong === '' && (await title.getAttribute('required')) !== null;
    if (stopsInBrowser) {
      await probe.blockedByBrowser('an empty title', title, () => title.fill(''), send);
      continue;
    }
    await probe.refuses({ label: `title "${wrong}"`, message: 'Tiêu đề bài viết phải từ 5 đến 200 ký tự.', fill: () => title.fill(wrong) }, send);
  }
  await probe.refusedSomewhere({ label: 'title: 201 characters', message: '200 ký tự', fill: () => title.fill(sentenceOf(201)) }, send)
    .catch(async (error) => {
      // A box with its own limit drops the character instead
      if ((await title.getAttribute('maxlength')) !== '200') throw error;
    });
  await title.fill(`Kiểm thử ${RUN}`);
  for (const wrong of ['     ', 'chín ký t']) {
    await probe.refuses({ label: `content "${wrong}"`, message: 'Nội dung bài viết phải từ 10 đến 5000 ký tự.', fill: () => content.fill(wrong) }, send);
  }
  if ((await content.getAttribute('maxlength')) === null) {
    await probe.refuses({ label: 'content: 5,001 characters', message: 'từ 10 đến 5000 ký tự', fill: () => content.fill(sentenceOf(5001)) }, send);
  } else {
    await expectTypingStopsAt(content, 5000);
  }
  await content.fill(goodContent);

  const linkError = 'Liên kết đính kèm không hợp lệ hoặc không an toàn.';
  for (const wrong of ['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'file:///etc/passwd', 'ftp://example.test/a.pdf', 'www.example.test', SCRIPT_TEXT, `https://example.test/${'a'.repeat(500)}`]) {
    await probe.refusedByServer({ label: `link ${wrong.slice(0, 40)}`, message: linkError, fill: () => link.fill(wrong) }, send);
  }
  await link.fill('');

  const files = dialog.locator('input[type="file"]');
  const choose = (name: string, mimeType: string, buffer: Buffer) => () => files.setInputFiles({ name, mimeType, buffer });
  await probe.refusedSomewhere({ label: 'a program', message: /./, fill: nothing }, choose('tro_choi.exe', 'application/octet-stream', Buffer.from('MZ')));
  await probe.refusedSomewhere({ label: 'one byte over 5 MB', message: /vượt quá dung lượng/, fill: nothing }, choose('lon.pdf', 'application/pdf', fileBuffer('lon.pdf', 5 * MEGABYTE + 1)));
  await probe.refusedSomewhere({ label: 'a program renamed to .pdf', message: /./, fill: nothing }, choose('gia_mao.pdf', 'application/pdf', Buffer.from('MZ not a PDF')));

  const shownTitle = `<b>${RUN}</b> 5 > 3 & "tốt" 😊`;
  await probe.accepts({
    label: 'signs, tags and an emoji in the title and the content', message: /thành công/i,
    fill: async () => {
      await title.fill(shownTitle);
      await content.fill(`${IMAGE_SCRIPT_TEXT} được hiển thị như chữ thường.`);
    },
  }, send);
  await expect(page.getByText(shownTitle).first(), 'the title is shown as it was typed').toBeVisible();
  await expect(page.getByText(IMAGE_SCRIPT_TEXT).first(), 'the content is text, not a picture').toBeVisible();
  probe.expectNoProblem('the post on the page');

  const teacher = await apiAs('teacher1');
  const classId = await homeroomOf(teacher);
  const posts = (await (await teacher.get(`/api/contact-book/classes/${classId}/posts`)).json()).data as { id: number; title: string }[];
  for (const post of posts) {
    if (post.title === shownTitle) await teacher.delete(`/api/contact-book/posts/${post.id}`);
  }
});

/** The class teacher1 takes attendance of (the homeroom class). */
async function homeroomOf(teacher: APIRequestContext): Promise<number> {
  const classes = (await (await teacher.get(`/api/attendance/my-classes?date=${today()}&session=Morning`)).json()).data as { classId: number }[];
  return classes[0].classId;
}

test('IN_TEA_02 [UC-47] evaluation: note and private reminder at and past their limits', async ({ page }) => {
  await login(page, 'teacher1');
  await page.goto('/teacher/contact-book');
  await page.getByRole('button', { name: /[Nn]hận xét|[Đđ]ánh giá/ }).first().click();
  const write = page.getByRole('button', { name: /^(Viết|Sửa) nhận xét$/ }).first();
  await expect(write).toBeVisible();
  await write.click();
  const dialog = page.getByRole('dialog');
  const probe = new InputProbe(page);
  const save = () => pressButton(dialog.getByRole('button', { name: 'Lưu & Gửi phiếu nhận xét' }));
  const noteBox = dialog.getByPlaceholder(/^Ghi nhận xét về nề nếp/);
  const reminder = dialog.getByPlaceholder(/^Ví dụ: Nhắc phụ huynh/);
  for (const wrong of ['', '            ', 'chín ký t', `   ${'a'.repeat(9)}   `]) {
    await probe.refuses({ label: `note "${wrong}"`, message: 'Lời nhận xét của giáo viên phải từ 10 đến 1500 ký tự.', fill: () => noteBox.fill(wrong) }, save);
  }
  await expectTypingStopsAt(noteBox, 1500);
  await expectTypingStopsAt(reminder, 500);
  await probe.accepts({
    label: 'a note of 1,500 and a reminder of 500 characters', message: /phiếu|thành công/,
    fill: async () => {
      await noteBox.fill(sentenceOf(1500));
      await reminder.fill(sentenceOf(500));
    },
  }, save);
});

test('IN_TEA_03 [UC-46] comment of the homeroom Teacher: blank, too long, and signs', async ({ page }) => {
  note(test, 'deviation', 'The post is created through the API and deleted at the end.');
  const teacher = await apiAs('teacher1');
  const title = `Kiểm thử bình luận ${RUN}`;
  const post = await (await teacher.post('/api/contact-book/posts', {
    data: { classId: await homeroomOf(teacher), title, content: 'Bài viết để kiểm thử ô bình luận.', category: 'Activity', isPinned: false, allowComments: true },
  })).json();
  expect(post.success, JSON.stringify(post)).toBeTruthy();
  try {
    await login(page, 'teacher1');
    await page.goto('/teacher/contact-book');
    const article = page.locator('article').filter({ hasText: title });
    const box = article.getByPlaceholder('Viết bình luận / phản hồi phụ huynh...');
    const send = article.getByRole('button', { name: 'Gửi', exact: true });
    const probe = new InputProbe(page);
    await expect(send).toBeDisabled();
    await box.fill('    ');
    await expect(send).toBeDisabled();
    await probe.refusedByServer({ label: '5,000 characters', message: /ký tự/, fill: () => box.fill(sentenceOf(5000)) }, () => send.press('Enter'));
    const text = `Cảm ơn gia đình & bé 😊 <3 ${RUN}`;
    await probe.accepts({ label: 'signs and an emoji', message: 'Đã gửi bình luận.', fill: () => box.fill(text) }, () => box.press('Enter'));
    await expect(article.getByText(text)).toBeVisible();
  } finally {
    await teacher.delete(`/api/contact-book/posts/${post.data.id}`);
  }
});

test('IN_TEA_04 [UC-29] leave review: rejection reason, request for more information, note to the School Board', async ({ page }) => {
  note(test, 'deviation', 'The leave requests are created through the API; the short one is rejected and the long one forwarded at the end.');
  const firstDay = nextWeekday(50);
  const short = await createLeave({ code: 'HS002', as: 'parent2', start: firstDay });
  const longStart = addWeekdays(firstDay, 5);
  const long = await createLeave({ code: 'HS002', as: 'parent2', start: longStart, end: addWeekdays(longStart, 4) });
  await login(page, 'teacher1');
  const probe = new InputProbe(page);

  await page.goto(`/teacher/leave-requests/${short.id}`);
  const card = () => page.locator('.card', { hasText: short.requestNumber }).first();
  await card().getByRole('button', { name: 'Yêu cầu bổ sung' }).click();
  const moreInfo = page.locator('#more-info-notes');
  const sendMoreInfo = () => pressButton(page.getByRole('button', { name: 'Gửi yêu cầu bổ sung' }));
  for (const wrong of ['', '      ', 'abcd', '  abcd  ']) {
    await probe.refuses({ label: `more information "${wrong}"`, message: 'Nội dung yêu cầu bổ sung bắt buộc từ 5 đến 500 ký tự.', fill: () => moreInfo.fill(wrong) }, sendMoreInfo);
  }
  await checkLongText(probe, moreInfo, 'more information', 500, 'từ 5 đến 500 ký tự', sendMoreInfo);
  await page.getByRole('button', { name: 'Hủy bỏ' }).click();

  await card().getByRole('button', { name: 'Từ chối', exact: true }).click();
  const rejection = page.locator('#reject-reason');
  const reject = () => pressButton(page.getByRole('button', { name: 'Xác nhận từ chối' }));
  for (const wrong of ['', '      ', 'abcd']) {
    await probe.refuses({ label: `rejection "${wrong}"`, message: 'Lý do từ chối bắt buộc từ 5 đến 500 ký tự.', fill: () => rejection.fill(wrong) }, reject);
  }
  await checkLongText(probe, rejection, 'rejection', 500, 'từ 5 đến 500 ký tự', reject);
  await probe.accepts({ label: 'a rejection reason of 500 characters', message: 'đã từ chối đơn', fill: () => rejection.fill(sentenceOf(500)) }, reject);

  await page.goto(`/teacher/leave-requests/${long.id}`);
  await page.getByRole('button', { name: 'Xác nhận & Chuyển Ban Giám Hiệu' }).click();
  const forward = page.locator('#forward-notes');
  const send = () => pressButton(page.getByRole('button', { name: 'Chuyển Ban Giám Hiệu', exact: true }));
  await probe.accepts({ label: 'an empty note (a standard text is sent)', message: 'chuyển lên Ban Giám Hiệu thành công', fill: () => forward.fill('') }, send);
});

test('IN_TEA_05 [UC-29] leave review: too long a note to the School Board is refused with a message', async ({ page }) => {
  note(test, 'deviation', 'The leave request is created through the API.');
  const start = nextWeekday(70);
  const leave = await createLeave({ code: 'HS002', as: 'parent2', start, end: addWeekdays(start, 4) });
  await login(page, 'teacher1');
  await page.goto(`/teacher/leave-requests/${leave.id}`);
  await page.getByRole('button', { name: 'Xác nhận & Chuyển Ban Giám Hiệu' }).click();
  // The note is stored with a short prefix in a column of 1,000 characters
  await checkLongText(new InputProbe(page), page.locator('#forward-notes'), 'note to the School Board', 1000, 'ký tự',
    () => pressButton(page.getByRole('button', { name: 'Chuyển Ban Giám Hiệu', exact: true })));
});

/** One character past the limit: the box drops it, or the text is refused. */
async function checkLongText(probe: InputProbe, box: import('@playwright/test').Locator, label: string, limit: number, message: string, submit: () => Promise<void>) {
  if ((await box.getAttribute('maxlength')) !== null) {
    await expectTypingStopsAt(box, limit);
    return;
  }
  await probe.refusedSomewhere({ label: `${label}: ${limit + 1} characters`, message, fill: () => box.fill(sentenceOf(limit + 1)) }, submit);
}

type SheetEntry = { studentId: number; fullName: string; studentCode: string; recordId: number | null; status: string | null; contactNotes: unknown[] | null; leave: unknown };
type Sheet = { isSchoolDay: boolean; entries: SheetEntry[] };
type ClassDay = { classId: number; date: string; sheet: Sheet };

/** The latest past school day of teacher1's class whose morning sheet passes `isWanted`. */
async function pastDay(isWanted: (sheet: Sheet) => boolean): Promise<ClassDay | null> {
  const office = await apiAs('office1');
  const classId = await homeroomOf(await apiAs('teacher1'));
  const daysBack = 40;
  for (let i = 1; i <= daysBack; i++) {
    const date = addDays(today(), -i);
    const response = await office.get(`/api/attendance/classes/${classId}/sheet?date=${date}&session=Morning`);
    const sheet = (await response.json()).data as Sheet | null;
    if (sheet?.isSchoolDay && isWanted(sheet)) return { classId, date, sheet };
  }
  return null;
}
async function openSheet(page: Page, day: ClassDay) {
  await page.goto(`/teacher/attendance?date=${day.date}&session=Morning&classId=${day.classId}`);
  await expect(page.locator('#attendance-date')).toHaveValue(shown(day.date));
  await expect(page.locator('.roster-table')).toBeVisible();
}
const rowOf = (page: Page, entry: SheetEntry) => page.locator('.roster-table tbody tr', { hasText: entry.studentCode });

/** The sheet shows 15 students a page: goes forward to the page with this student. */
async function showRow(page: Page, entry: SheetEntry) {
  const next = page.getByRole('button', { name: 'Sau', exact: true });
  await expect(page.locator('.roster-table tbody tr').first()).toBeVisible();
  while ((await rowOf(page, entry).count()) === 0 && (await next.isEnabled())) await next.click();
  await expect(rowOf(page, entry)).toBeVisible();
}

test('IN_ATT_01 [UC-21, UC-22] attendance sheet: date box, remark box and the reason of a supplemented past day', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/teacher/attendance');
  const probe = new InputProbe(page);
  const dateBox = page.locator('#attendance-date');
  await expect(dateBox).toHaveValue(shown(today()));
  for (const wrong of ['', 'hôm nay', '31/02/2026', shown(addDays(today(), 1)), '01/01/1800']) {
    await test.step(`date "${wrong}" is put back`, async () => {
      await dateBox.fill(wrong);
      await dateBox.blur();
      await expect(dateBox).toHaveValue(shown(today()));
      probe.expectNoProblem(wrong);
    });
  }

  const day = await pastDay((sheet) => sheet.entries.length > 0 && sheet.entries.every((entry) => entry.recordId === null));
  test.skip(day === null, 'every past school day of the class has attendance');
  await openSheet(page, day!);
  const remark = page.locator(`#remarks-${day!.sheet.entries[0].studentId}`);
  await expectTypingStopsAt(remark, 500);
  await remark.fill('');

  const save = () => pressButton(page.getByRole('button', { name: 'Lưu điểm danh' }));
  await probe.refuses({ label: 'students without a mark', message: 'học sinh chưa điểm danh.', fill: nothing }, save);
  await page.getByRole('button', { name: /Điền nhanh/ }).click();
  const reason = page.locator('#supplement-reason');
  for (const wrong of ['', '     ', 'abcd']) {
    await probe.refuses({ label: `reason "${wrong}"`, message: 'bắt buộc nhập lý do từ 5 đến 500 ký tự', fill: () => reason.fill(wrong) }, save);
  }
  await expectTypingStopsAt(reason, 500);
});

test('IN_ATT_02 [UC-22] correction of a record: remark and reason', async ({ page }) => {
  const day = await pastDay((sheet) => sheet.entries.some((entry) => entry.recordId !== null && entry.status === 'Present'));
  test.skip(day === null, 'no past day with a saved record');
  const entry = day!.sheet.entries.find((e) => e.recordId !== null && e.status === 'Present')!;
  await login(page, 'office1');
  await openSheet(page, day!);
  await showRow(page, entry);
  await rowOf(page, entry).getByRole('button', { name: 'Sửa' }).click();
  const form = page.getByRole('dialog').filter({ hasText: 'Điều Chỉnh Bản Ghi Điểm Danh' });
  const probe = new InputProbe(page);
  const save = () => pressButton(form.getByRole('button', { name: 'Lưu điều chỉnh' }));
  const reason = form.locator('#correct-reason');
  for (const wrong of ['', '      ', 'abcd', '  abcd  ']) {
    await probe.refuses({ label: `reason "${wrong}"`, message: 'Vui lòng nhập lý do điều chỉnh từ 5 đến 500 ký tự.', fill: () => reason.fill(wrong) }, save);
  }
  await checkLongText(probe, reason, 'reason', 500, 'từ 5 đến 500 ký tự', save);
  await reason.fill('Kiểm thử ô ghi chú');
  await checkLongText(probe, form.locator('#correct-remarks'), 'remark', 500, '500 ký tự', save);
  await probe.accepts({
    label: 'a new remark and a reason of 500 characters', message: 'Đã lưu điểm danh.',
    fill: async () => {
      await form.locator('#correct-remarks').fill(`Ghi chú kiểm thử ${RUN}`);
      await reason.fill(sentenceOf(500));
    },
  }, save);
});

test('IN_ATT_03 [UC-23, BR-62] contact note: time, channel, outcome and text; reason of a note marked as not valid', async ({ page }) => {
  note(test, 'deviation', 'A record is corrected to an unexcused absence through the API.');
  const day = await pastDay((sheet) => sheet.entries.some((entry) => entry.recordId !== null && entry.leave === null));
  test.skip(day === null, 'no past day with a saved record');
  const candidates = day!.sheet.entries.filter((e) => e.recordId !== null && e.leave === null);
  const entry = candidates[candidates.length - 1];
  const office = await apiAs('office1');
  const corrected = await office.patch(`/api/attendance/records/${entry.recordId}/correction`, {
    data: { status: 'UnexcusedAbsence', remarks: null, correctionReason: 'Test setup: absence for the contact note test' },
  });
  expect(corrected.ok(), await corrected.text()).toBeTruthy();

  await login(page, 'office1');
  await openSheet(page, day!);
  await showRow(page, entry);
  await rowOf(page, entry).getByRole('button', { name: `Ghi chú liên hệ của ${entry.fullName}` }).click();
  const dialog = page.getByTestId('contact-notes-modal');
  const probe = new InputProbe(page);
  const save = () => pressButton(dialog.getByRole('button', { name: 'Lưu ghi chú' }));
  const at = dialog.locator('#contact-note-at');
  const text = dialog.locator('#contact-note-text');
  const goodTime = await at.inputValue();

  await probe.refuses({ label: 'only the time', message: MSG01, fill: nothing }, save);
  await probe.refuses({ label: 'no channel and no outcome', message: MSG01, fill: () => text.fill('Gọi điện cho mẹ.') }, save);
  await chooseOption(page, page.locator('#contact-note-channel'), 'Điện thoại');
  await probe.refuses({ label: 'no outcome', message: MSG01, fill: nothing }, save);
  await chooseOption(page, page.locator('#contact-note-outcome'), /^Liên hệ được$/);
  await probe.refuses({ label: 'no text', message: MSG01, fill: () => text.fill('') }, save);
  await probe.refuses({ label: 'text of spaces', message: MSG01, fill: () => text.fill('      ') }, save);
  await expectTypingStopsAt(text, 500);
  await text.fill('Gọi điện cho mẹ.');
  await probe.refuses({ label: 'no time', message: MSG01, fill: () => at.fill('') }, save);
  await probe.refusedSomewhere({ label: 'a time in the future', message: /./, fill: () => at.fill(`${addDays(today(), 2)}T08:00`) }, save);
  await probe.accepts({
    label: 'a text of 500 characters', message: 'Đã lưu ghi chú liên hệ gia đình.',
    fill: async () => {
      await at.fill(goodTime);
      await text.fill(sentenceOf(500));
    },
  }, save);

  const saved = dialog.getByTestId('contact-note').first();
  await saved.getByRole('button', { name: 'Đánh dấu không còn hiệu lực' }).click();
  const reason = saved.locator('textarea');
  const markAsNotValid = () => pressButton(saved.getByRole('button', { name: /Xác nhận|Lưu/ }).last());
  for (const wrong of ['', '     ', 'abcd']) {
    await probe.refuses({ label: `reason "${wrong}"`, message: MSG01, fill: () => reason.fill(wrong) }, markAsNotValid);
  }
  await expectTypingStopsAt(reason, 500);
  await probe.accepts({ label: 'a reason of 500 characters', message: 'Đã đánh dấu ghi chú liên hệ không còn hiệu lực.', fill: () => reason.fill(sentenceOf(500)) }, markAsNotValid);
});

test('IN_ATT_04 [UC-22] request to take attendance again, and the answer of Office Staff', async ({ page, openAs }) => {
  const day = await pastDay((sheet) => sheet.entries.some((entry) => entry.recordId !== null));
  test.skip(day === null, 'no past day with a saved record');
  await login(page, 'teacher1');
  await openSheet(page, day!);
  const ask = page.locator('#btn-header-request-reattendance');
  test.skip((await ask.count()) === 0, 'the sheet already has a waiting request or is unlocked');
  await ask.click();
  const probe = new InputProbe(page);
  const reason = page.locator('#reattend-reason');
  const send = () => pressButton(page.getByRole('button', { name: 'Gửi yêu cầu', exact: true }));
  for (const wrong of ['', '      ', 'abcd']) {
    await probe.refuses({ label: `reason "${wrong}"`, message: 'Vui lòng nhập lý do yêu cầu điểm danh lại (tối thiểu 5 ký tự).', fill: () => reason.fill(wrong) }, send);
  }
  await checkLongText(probe, reason, 'reason', 300, '300 ký tự', send);
  await probe.accepts({ label: 'a reason of 300 characters', message: /gửi yêu cầu|thành công/i, fill: () => reason.fill(sentenceOf(300)) }, send);

  const officePage = await openAs('office1');
  await officePage.goto('/teacher/attendance');
  const officeProbe = new InputProbe(officePage);
  await officePage.getByRole('button', { name: 'Từ chối', exact: true }).first().click();
  const answer = officePage.locator('#reject-reattend-note');
  const refuse = () => pressButton(officePage.getByRole('button', { name: 'Xác nhận từ chối' }));
  await checkLongText(officeProbe, answer, 'answer', Number((await answer.getAttribute('maxlength')) ?? 300), 'ký tự', refuse);
  await officeProbe.accepts({ label: 'an answer', message: /từ chối/i, fill: () => answer.fill('Sổ điểm danh đã đúng, không cần mở lại.') }, refuse);
});

test('IN_ATT_05 [UC-24, UC-25] summary: date range and student search; follow-up list: date range', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/teacher/attendance');
  const probe = new InputProbe(page);
  await page.getByRole('tab', { name: 'Thống kê chuyên cần' }).or(page.getByRole('button', { name: 'Thống kê chuyên cần' })).first().click();
  const from = page.locator('#summary-from');
  const to = page.locator('#summary-to');
  await expect(from).toBeVisible();
  for (const box of [from, to]) {
    const before = await box.inputValue();
    for (const wrong of ['', 'abc', '31/02/2026']) {
      await test.step(`summary date "${wrong}" is put back`, async () => {
        await box.fill(wrong);
        await box.blur();
        await expect(box).toHaveValue(before);
      });
    }
  }
  await test.step('a range the wrong way round breaks nothing', async () => {
    await fillDate(from, addDays(today(), -3));
    await fillDate(to, addDays(today(), -10));
    await page.waitForLoadState('networkidle');
    probe.expectNoProblem('a range the wrong way round');
  });

  await page.getByRole('tab', { name: 'Chưa liên hệ phụ huynh' }).click();
  const followFrom = page.locator('#follow-up-from');
  const followTo = page.locator('#follow-up-to');
  for (const box of [followFrom, followTo]) {
    const before = await box.inputValue();
    await box.fill('99/99/9999');
    await box.blur();
    await expect(box).toHaveValue(before);
  }
  await fillDate(followFrom, addDays(today(), -400));
  await page.waitForLoadState('networkidle');
  probe.expectNoProblem('a range of 400 days');
});
