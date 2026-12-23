// Every box of the Parent's forms (no Jira key). Requirements: UC-28 leave request, UC-36 school lunch, UC-40 class
// transfer, document and other requests, UC-48 evaluation feedback and comments; BR-43 leave dates.
//   IN_PAR_01  leave request: reason, dates out of range, a period without a school day
//   IN_PAR_02  leave request: attachments (type, content, size, number of files)
//   IN_PAR_03  class transfer: target class, wished date, reason, attachment
//   IN_PAR_04  document request: purpose at and past its limits
//   IN_PAR_05  other request: title and content at and past their limits, attachments, then a valid request
//   IN_PAR_06  send back a returned request: purpose, number of copies, extra note
//   IN_PAR_07  lunch page: child, month and cancellation reason
//   IN_PAR_08  contact book: comment and feedback boxes
//   IN_PAR_09  taking back an approved leave: the optional reason stops at 500 characters
//   IN_PAR_10  returned request: the reason of a refusal by the server is shown
import type { Page } from '@playwright/test';
import { expect, test } from '../lib/fixtures';
import { chooseOption, fillDate, login, note } from '../lib/ui';
import { apiAs } from '../lib/api';
import { addDays, addWeekdays, childId, createDocumentRequest, createLeave, fileBuffer, nextWeekday, reviewLeave, today } from '../lib/data';
import {
  expectDateBoxRefusesOtherText, expectDateBoxRefusesRange, expectTypingStopsAt, IMAGE_SCRIPT_TEXT, INPUT_TEST_TIMEOUT_MS,
  InputProbe, SCRIPT_TEXT,
  sentenceOf, UploadFile,
  pressButton,
} from '../lib/input-probe';

const RUN = Date.now().toString(36);
test.describe.configure({ timeout: INPUT_TEST_TIMEOUT_MS });
const MEGABYTE = 1024 * 1024;
const shown = (isoDate: string) => isoDate.split('-').reverse().join('/');

/** Texts refused by the shared free-text rule, for a box that takes `min` to `max` characters. */
function wrongTexts(min: number, max: number) {
  const lengthMessage = `phải có độ dài từ ${min} đến ${max} ký tự`;
  const codeMessage = 'không được chứa thẻ HTML';
  return [
    { label: 'spaces only', text: ' '.repeat(min + 1), message: 'Vui lòng nhập' },
    { label: `${min - 1} characters`, text: 'a'.repeat(min - 1), message: lengthMessage },
    { label: 'long enough only with its spaces', text: `  ${'a'.repeat(min - 1)}  `, message: lengthMessage },
    { label: 'script text', text: SCRIPT_TEXT, message: codeMessage },
    { label: 'image script text', text: `Xin phép ${IMAGE_SCRIPT_TEXT}`, message: codeMessage },
    { label: 'a script address', text: 'javascript:alert(1)', message: codeMessage },
    { label: 'an encoded tag', text: 'Xin phép &lt;b&gt;', message: codeMessage },
    { label: 'a single <', text: 'Cháu sốt < 38 độ', message: codeMessage },
  ];
}

async function openLeaveForm(page: Page) {
  await login(page, 'parent1');
  await page.goto('/parent/leave-requests');
  await page.getByRole('button', { name: 'Gửi đơn xin nghỉ mới' }).first().click();
  await expect(page.locator('#leave-reason')).toBeVisible();
}
const sendLeave = (page: Page) => () => pressButton(page.getByRole('button', { name: 'Gửi đơn xin nghỉ', exact: true }));

test('IN_PAR_01 [UC-28, BR-43] leave request: reason, dates out of range and a period without a school day', async ({ page }) => {
  await openLeaveForm(page);
  const probe = new InputProbe(page);
  const send = sendLeave(page);
  const reason = page.locator('#leave-reason');
  const start = page.locator('#leave-start-date');
  const end = page.locator('#leave-end-date');
  const day = nextWeekday(40);
  await fillDate(start, day);
  await fillDate(end, day);

  await probe.refuses({ label: 'an empty reason', message: 'Vui lòng nhập', fill: () => reason.fill('') }, send);
  for (const wrong of wrongTexts(5, 500)) {
    await probe.refuses({ label: `reason: ${wrong.label}`, message: wrong.message, fill: () => reason.fill(wrong.text) }, send);
  }
  await expectTypingStopsAt(reason, 500);
  await reason.fill('Cháu bị sốt nhẹ, gia đình xin phép cho cháu nghỉ học.');

  await expectDateBoxRefusesOtherText(page, 'leave-start-date');
  await expectDateBoxRefusesRange(page, 'leave-start-date', shown(addDays(today(), -1)), /^Ngày phải từ /);
  await expectDateBoxRefusesRange(page, 'leave-start-date', shown(addDays(today(), 366)), /^Ngày phải từ /);
  await probe.refuses({
    label: 'no dates', message: 'Vui lòng chọn ngày bắt đầu và ngày kết thúc nghỉ.',
    fill: async () => {
      await start.fill('');
      await end.fill('');
    },
  }, send);

  let sunday = addDays(today(), 14);
  while (new Date(`${sunday}T00:00:00Z`).getUTCDay() !== 0) sunday = addDays(sunday, 1);
  await probe.refuses({
    label: 'a Sunday only', message: 'không có ngày học nào theo lịch nhà trường',
    fill: async () => {
      await fillDate(start, sunday);
      await fillDate(end, sunday);
    },
  }, send);
  await expectDateBoxRefusesRange(page, 'leave-end-date', shown(addDays(sunday, -1)), /^Ngày phải từ /);
});

test('IN_PAR_02 [UC-28] leave request: attachments of a wrong type, wrong content, over 10 MB, and more than five', async ({ page }) => {
  await openLeaveForm(page);
  const probe = new InputProbe(page);
  const picker = page.locator('#leave-file-input');
  const attach = async (files: UploadFile[]) => picker.setInputFiles(files);
  const nothingMore = async () => {};
  /** The file is chosen as the "submit" of the check, since choosing it uploads it at once. */
  const choose = (files: UploadFile[]) => () => attach(files);

  for (const name of ['phieu_kham.exe', 'phieu_kham.docx', 'phieu_kham.pdf.html', 'phieu_kham', 'phieu_kham.svg']) {
    await probe.refuses({ label: name, message: 'không đúng định dạng', fill: nothingMore },
      choose([{ name, mimeType: 'application/octet-stream', buffer: Buffer.from('abc') }]));
  }
  await probe.refuses({ label: 'one byte over 10 MB', message: 'vượt quá giới hạn 10MB', fill: nothingMore },
    choose([{ name: 'anh_lon.pdf', mimeType: 'application/pdf', buffer: fileBuffer('anh_lon.pdf', 10 * MEGABYTE + 1) }]));
  await probe.refusedByServer({ label: 'a program renamed to .pdf', message: /./, fill: nothingMore },
    choose([{ name: 'gia_mao.pdf', mimeType: 'application/pdf', buffer: Buffer.from('MZ this is not a PDF') }]));
  await probe.refusedByServer({ label: 'an empty file', message: /./, fill: nothingMore },
    choose([{ name: 'rong.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(0) }]));

  const sixFiles: UploadFile[] = [];
  for (let i = 1; i <= 6; i++) sixFiles.push({ name: `minh_chung_${i}.png`, mimeType: 'image/png', buffer: fileBuffer('a.png', 500) });
  await probe.accepts({ label: 'the first five of six files', message: 'Đã tải lên: minh_chung_1.png', fill: nothingMore }, choose(sixFiles));
  await expect(page.locator('[role="status"]').filter({ hasText: 'tối đa 5 tệp' }).first()).toBeVisible();
  await expect(page.getByTitle('Xóa ảnh / tệp này')).toHaveCount(5);
  // By keyboard: the messages of the uploads lie over the button
  await pressButton(page.getByTitle('Xóa ảnh / tệp này').first());
  await expect(page.getByTitle('Xóa ảnh / tệp này'), 'one file is taken away').toHaveCount(4);
  await probe.accepts({ label: 'a name with accents, spaces and signs', message: 'Đã tải lên: Giấy khám & hẹn (lần 2) #1.JPG', fill: nothingMore },
    choose([{ name: 'Giấy khám & hẹn (lần 2) #1.JPG', mimeType: 'image/jpeg', buffer: fileBuffer('a.jpg', 500) }]));
});

/** Opens a tab of the request page for a seeded Parent whose form of that kind can be sent (no such request is waiting). */
async function openRequestForm(page: Page, tab: string, sendButton: string): Promise<boolean> {
  for (const account of ['parent2', 'parent3', 'parent1']) {
    await page.goto('about:blank');
    await login(page, account);
    await page.goto('/parent/requests');
    await page.getByRole('button', { name: tab }).first().click();
    const button = page.getByRole('button', { name: sendButton });
    await expect(button).toBeVisible();
    await page.waitForLoadState('networkidle');
    if (await button.isEnabled()) return true;
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.context().clearCookies();
  }
  return false;
}

/** Checks one attachment box of the request forms (DirectFileUploader). */
async function checkRequestAttachments(page: Page, probe: InputProbe) {
  const picker = page.locator('input[type="file"]').first();
  const nothing = async () => {};
  await probe.refuses({ label: 'attachment: a Word file', message: 'không đúng định dạng', fill: nothing },
    () => picker.setInputFiles({ name: 'don.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('abc') }));
  await probe.refuses({ label: 'attachment: one byte over 10 MB', message: 'vượt quá dung lượng tối đa 10MB', fill: nothing },
    () => picker.setInputFiles({ name: 'don.pdf', mimeType: 'application/pdf', buffer: fileBuffer('don.pdf', 10 * MEGABYTE + 1) }));
  const sixFiles: UploadFile[] = [];
  for (let i = 1; i <= 6; i++) sixFiles.push({ name: `don_${i}.pdf`, mimeType: 'application/pdf', buffer: fileBuffer('a.pdf', 500) });
  await probe.refuses({ label: 'attachment: six files', message: 'Chỉ được đính kèm tối đa 5 tệp', fill: nothing }, () => picker.setInputFiles(sixFiles));
  await probe.refusedByServer({ label: 'attachment: a program renamed to .pdf', message: /./, fill: nothing },
    () => picker.setInputFiles({ name: 'don.pdf', mimeType: 'application/pdf', buffer: Buffer.from('MZ this is not a PDF') }));
}

test('IN_PAR_03 [UC-40] class transfer: target class, wished date, reason and attachment', async ({ page }) => {
  const canSend = await openRequestForm(page, 'Xin Chuyển Lớp', 'Gửi đơn xin chuyển lớp');
  test.skip(!canSend, 'every seeded Parent has a class transfer that is not finished');
  const probe = new InputProbe(page);
  const send = () => pressButton(page.getByRole('button', { name: 'Gửi đơn xin chuyển lớp' }));
  const form = page.locator('form', { has: page.locator('#transfer-effective-date') });
  const reason = form.locator('textarea');

  await reason.fill('Gia đình chuyển nơi ở.');
  await probe.blockedByBrowser('no class chosen', form, async () => {}, send);
  const classBox = form.getByRole('combobox').first();
  await classBox.click();
  const openClasses = page.getByRole('option', { disabled: false }).filter({ hasNotText: 'Chọn lớp mục tiêu' });
  test.skip((await openClasses.count()) === 0, 'no class of the grade has a free place');
  await openClasses.first().click();

  await expectDateBoxRefusesOtherText(page, 'transfer-effective-date');
  await expectDateBoxRefusesRange(page, 'transfer-effective-date', shown(addDays(today(), -1)), /^Ngày phải từ .* trở đi\.$/);
  await page.locator('#transfer-effective-date').fill('');

  await probe.blockedByBrowser('an empty reason', reason, () => reason.fill(''), send);
  const texts = [...wrongTexts(5, 1000), { label: '1,001 characters', text: sentenceOf(1001), message: 'từ 5 đến 1000 ký tự' }];
  for (const wrong of texts) await probe.refuses({ label: `reason: ${wrong.label}`, message: wrong.message, fill: () => reason.fill(wrong.text) }, send);
  await checkRequestAttachments(page, probe);
});

test('IN_PAR_04 [UC-40] document request: the purpose at and past its limits', async ({ page }) => {
  const canSend = await openRequestForm(page, 'Xin Cấp Giấy Tờ / Chứng Nhận', 'Gửi đơn xin cấp giấy tờ');
  test.skip(!canSend, 'every seeded Parent has a document request that is not finished');
  const probe = new InputProbe(page);
  const send = () => pressButton(page.getByRole('button', { name: 'Gửi đơn xin cấp giấy tờ' }));
  const form = page.locator('form', { has: page.getByRole('button', { name: 'Gửi đơn xin cấp giấy tờ' }) });
  const purpose = form.locator('textarea');
  await probe.blockedByBrowser('an empty purpose', purpose, () => purpose.fill(''), send);
  const texts = [...wrongTexts(5, 1000), { label: '1,001 characters', text: sentenceOf(1001), message: 'từ 5 đến 1000 ký tự' }];
  for (const wrong of texts) await probe.refuses({ label: `purpose: ${wrong.label}`, message: wrong.message, fill: () => purpose.fill(wrong.text) }, send);
  await checkRequestAttachments(page, probe);
});

test('IN_PAR_05 [UC-40] other request: title and content at and past their limits, then the longest valid request', async ({ page }) => {
  await login(page, 'parent1');
  await page.goto('/parent/requests');
  await page.getByRole('button', { name: 'Loại Đơn Khác' }).first().click();
  const probe = new InputProbe(page);
  const send = () => pressButton(page.getByRole('button', { name: 'Gửi đơn khác' }));
  const title = page.getByPlaceholder(/^Ví dụ: Đơn xin bảo lưu/);
  const form = page.locator('form', { has: title });
  const content = form.locator('textarea');

  await content.fill('Gia đình xin đón cháu muộn 15 phút mỗi ngày.');
  await probe.blockedByBrowser('an empty title', title, () => title.fill(''), send);
  for (const wrong of wrongTexts(5, 150)) await probe.refuses({ label: `title: ${wrong.label}`, message: wrong.message, fill: () => title.fill(wrong.text) }, send);
  await expectTypingStopsAt(title, 150);
  await title.fill('Đơn xin đón muộn');
  await probe.blockedByBrowser('an empty content', content, () => content.fill(''), send);
  for (const wrong of wrongTexts(5, 1000)) await probe.refuses({ label: `content: ${wrong.label}`, message: wrong.message, fill: () => content.fill(wrong.text) }, send);
  await expectTypingStopsAt(content, 1000);
  await checkRequestAttachments(page, probe);

  // The run id in front makes the title one of this run
  const longestTitle = `${RUN} ${sentenceOf(150 - RUN.length - 1)}`;
  await probe.accepts({
    label: 'a title of 150 and a content of 1,000 characters', message: 'Đã gửi yêu cầu hành chính.',
    fill: async () => {
      await title.fill(longestTitle);
      await content.fill(sentenceOf(1000));
    },
  }, send);
});

/** A document request that Office Staff returned to the Parent (through the API). */
async function createReturnedRequest(purposeOfTest: string) {
  const request = await createDocumentRequest('HS001', 'Nộp hồ sơ bảo hiểm', `Giấy xác nhận (${purposeOfTest} ${RUN})`);
  const office = await apiAs('office1');
  const returned = await office.post(`/api/requests/${request.id}/request-amendment`, { data: { amendmentNotes: 'Vui lòng ghi rõ cơ quan tiếp nhận.' } });
  expect(returned.ok(), await returned.text()).toBeTruthy();
  return request;
}

/** Opens the popup that sends a returned request back to the office. */
async function openReturnedRequest(page: Page, requestNumber: string) {
  await page.goto('/parent/requests');
  const card = page.getByText(requestNumber).first().locator('xpath=ancestor::div[.//button[contains(., "Bổ sung hồ sơ")]][1]');
  await card.getByRole('button', { name: /Bổ sung hồ sơ/ }).click();
  return page.getByRole('dialog', { name: /Bổ sung hồ sơ & Nộp lại/ });
}

test('IN_PAR_06 [UC-41 A1] send back a returned request: purpose, number of copies and extra note', async ({ page }) => {
  note(test, 'deviation', 'The document request is created and returned through the API.');
  const request = await createReturnedRequest('bổ sung');
  await login(page, 'parent1');
  const dialog = await openReturnedRequest(page, request.requestNumber);
  const probe = new InputProbe(page);
  const send = () => pressButton(dialog.getByRole('button', { name: 'Xác nhận & Nộp lại' }));
  const purpose = dialog.locator('textarea').first();
  const copies = dialog.locator('input[type="number"]');

  await probe.blockedByBrowser('an empty purpose', purpose, () => purpose.fill(''), send);
  await probe.refuses({ label: 'purpose: 4 characters', message: 'tối thiểu 5 ký tự', fill: () => purpose.fill('abcd') }, send);
  await probe.refuses({ label: 'purpose: spaces only', message: 'tối thiểu 5 ký tự', fill: () => purpose.fill('       ') }, send);
  await purpose.fill('Nộp hồ sơ bảo hiểm tại quận Đống Đa.');
  for (const wrong of ['0', '11', '-1', '1.5', '']) {
    await probe.blockedByBrowser(`number of copies "${wrong}"`, copies, () => copies.fill(wrong), send);
  }
  await copies.fill('2');
  await probe.accepts({
    label: 'ten copies', message: 'Đã nộp lại hồ sơ thành công!',
    fill: async () => {
      await purpose.fill('Nộp hồ sơ bảo hiểm tại quận Đống Đa.');
      await copies.fill('10');
    },
  }, send);
});

test('IN_PAR_10 [UC-41 A1] send back a returned request: the reason of a refusal by the server is shown', async ({ page }) => {
  const request = await createReturnedRequest('lý do từ chối');
  await login(page, 'parent1');
  const dialog = await openReturnedRequest(page, request.requestNumber);
  const probe = new InputProbe(page);
  await probe.refusedByServer(
    { label: 'purpose: script text', message: /HTML/, fill: () => dialog.locator('textarea').first().fill(SCRIPT_TEXT) },
    () => pressButton(dialog.getByRole('button', { name: 'Xác nhận & Nộp lại' })),
  );
});

test('IN_PAR_07 [UC-36] lunch page: child, month and cancellation reason', async ({ page }) => {
  await login(page, 'parent1');
  await page.goto('/parent/lunch');
  const probe = new InputProbe(page);
  const month = page.locator('#parent-lunch-month');
  await expect(month).not.toHaveValue('');
  const thisYear = Number(today().slice(0, 4));

  await test.step('an emptied month box keeps the month', async () => {
    const before = await month.inputValue();
    await month.fill('');
    await expect(month).toHaveValue(before);
  });
  for (const wrongYear of [thisYear - 2, thisYear + 2]) {
    await test.step(`year ${wrongYear} is outside the range`, async () => {
      const before = await month.inputValue();
      await month.fill(`${wrongYear}-05`);
      await expect(page.locator('[role="status"]').filter({ hasText: 'Chỉ có thể xem lịch bán trú trong khoảng năm' }).first()).toBeVisible();
      await expect(month).toHaveValue(before);
    });
  }
  await test.step('the first and the last month of the range are shown', async () => {
    for (const edge of [`${thisYear - 1}-01`, `${thisYear + 1}-12`]) {
      await month.fill(edge);
      await expect(month).toHaveValue(edge);
      await page.waitForLoadState('networkidle');
      probe.expectNoProblem(edge);
    }
    await month.fill(today().slice(0, 7));
  });
  await test.step('another child', async () => {
    const child = page.locator('#parent-lunch-child');
    if (await child.count() === 0) return;
    await child.click();
    await page.getByRole('option').last().click();
    await page.waitForLoadState('networkidle');
    probe.expectNoProblem('another child');
  });

  // Set-up: a lunch that can still be cancelled, on the next weekdays, for the first child
  const parent = await apiAs('parent1');
  const studentId = await childId(parent, 'HS001');
  const daysAhead = [1, 2, 3].map((count) => addWeekdays(today(), count));
  await parent.post('/api/lunch/register-batch', { data: { studentId, dates: daysAhead } });
  await page.goto(`/parent/lunch?studentId=${studentId}&month=${daysAhead[0].slice(0, 7)}`);
  const cancel = page.getByRole('button', { name: /^(Hủy|Hủy suất|Hủy đăng ký)$/ }).filter({ visible: true }).first();
  const isThere = await cancel.waitFor({ timeout: 8_000 }).then(() => true, () => false);
  if (!isThere) {
    note(test, 'data', 'No registered lunch can still be cancelled this month, so the cancellation reason box was not reached.');
    return;
  }
  await cancel.click();
  await expectTypingStopsAt(page.locator('#cancel-lunch-reason'), 300);
  await page.getByRole('button', { name: 'Giữ lại suất ăn' }).click();
});

test('IN_PAR_08 [UC-46, UC-48] contact book: comment and feedback boxes', async ({ page }) => {
  note(test, 'deviation', 'The post is created through the API by the homeroom Teacher and deleted at the end.');
  const teacher = await apiAs('teacher1');
  const parent = await apiAs('parent1');
  const children = (await (await parent.get('/api/guardians/my-children')).json()).data as { studentCode: string; className: string; classId?: number }[];
  const homeroom = ((await (await teacher.get('/api/attendance/my-classes')).json()).data as { classId: number; className: string }[])
    .find((c) => children.some((child) => child.className === c.className));
  test.skip(!homeroom, 'teacher1 has no class with a child of parent1');
  const title = `Kiểm thử ô bình luận ${RUN}`;
  const post = await (await teacher.post('/api/contact-book/posts', {
    data: { classId: homeroom!.classId, title, content: 'Bài viết để kiểm thử ô bình luận.', category: 'Activity', isPinned: false, allowComments: true },
  })).json();
  expect(post.success, JSON.stringify(post)).toBeTruthy();
  try {
    await login(page, 'parent1');
    await page.goto('/parent/contact-book');
    const article = page.locator('article, .card').filter({ hasText: title }).last();
    await expect(article).toBeVisible();
    const probe = new InputProbe(page);
    const box = article.getByPlaceholder('Viết lời nhắn / bình luận cho lớp...');
    const send = article.getByRole('button', { name: 'Gửi', exact: true });
    await expect(send, 'nothing to send').toBeDisabled();
    await box.fill('     ');
    await expect(send, 'spaces are nothing to send').toBeDisabled();
    await probe.refusedByServer({ label: 'comment of 5,000 characters', message: /ký tự/, fill: () => box.fill(sentenceOf(5000)) }, () => send.press('Enter'));
    await probe.accepts({ label: 'comment with signs, an emoji and a line of HTML-like text', message: 'Đã gửi bình luận', fill: () => box.fill(`Cảm ơn cô! 😊 5 > 3 & "tốt" ${RUN}`) }, () => box.press('Enter'));
    await expect(article.getByText(`Cảm ơn cô! 😊 5 > 3 & "tốt" ${RUN}`), 'shown as it was typed').toBeVisible();
    await expect(box).toHaveValue('');

    await page.getByRole('button', { name: /^Sổ nhận xét/ }).click();
    const feedback = page.getByPlaceholder('Nhập lời nhắn gửi cô giáo (tối đa 500 ký tự)...');
    if (await feedback.count() > 0) {
      await expectTypingStopsAt(feedback.first(), 500);
    } else {
      note(test, 'data', 'No evaluation waits for an answer, so the feedback box was not reached.');
    }
  } finally {
    await teacher.delete(`/api/contact-book/posts/${post.data.id}`);
  }
});

test('IN_PAR_09 [UC-30] taking back an approved leave: the optional reason stops at 500 characters', async ({ page }) => {
  note(test, 'deviation', 'The leave request is created and approved through the API.');
  const parent = await apiAs('parent2');
  const day = addWeekdays(nextWeekday(45), 3);
  const leave = await createLeave({ code: 'HS002', start: day, as: 'parent2' });
  const approved = await reviewLeave('teacher1', leave.id, { isApproved: true });
  test.skip(approved.status !== 200, `the leave could not be approved: ${JSON.stringify(approved.body)}`);
  await login(page, 'parent2');
  await page.goto('/parent/leave-requests');
  const card = page.locator('.card', { hasText: leave.requestNumber }).first();
  await card.getByRole('button', { name: 'Thu hồi đơn đã duyệt' }).click();
  await expectTypingStopsAt(page.locator('#withdraw-reason'), 500);
  const probe = new InputProbe(page);
  await probe.accepts({ label: 'a reason of 500 characters', message: /./, fill: () => page.locator('#withdraw-reason').fill(sentenceOf(500)) },
    () => pressButton(page.getByRole('button', { name: 'Xác nhận thu hồi đơn' })));
  const list = (await (await parent.get(`/api/leaverequests/${leave.id}`)).json()).data;
  expect(list.status, 'the leave is taken back').not.toBe('Approved');
});
