// Every box Office Staff and the School Board fill when they handle a request or send a notice (no Jira key).
// Requirements: UC-41 review a request, UC-42 decide, UC-50 broadcast a notification, UC-54 email change of a Parent.
//   IN_REV_01  document review: more information, rejection, note and file for the School Board
//   IN_REV_02  document review, issued by the office: number, date, note and file
//   IN_REV_03  transfer review: opinion, effective date, more information, rejection
//   IN_REV_04  decision of the School Board: reason, returned text, signed file
//   IN_REV_05 to 08  texts longer than the database keeps: a message, not a server error
//   IN_NOT_01  broadcast: title, content and class
//   IN_NOT_02  broadcast: the link box takes only an address inside SAWP
//   IN_NOT_03  broadcast: too long a link
//   IN_PMC_01  email change of a Parent account: the new address
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../lib/fixtures';
import { chooseOption, login, note } from '../lib/ui';
import { apiAs } from '../lib/api';
import { addDays, createDocumentRequest, createTransferRequest, endorseDocument, fileBuffer, today } from '../lib/data';
import {
  expectDateBoxRefusesOtherText, expectDateBoxRefusesRange, expectTypingStopsAt, INPUT_TEST_TIMEOUT_MS, InputProbe, lettersOf,
  pressButton, SCRIPT_TEXT, sentenceOf,
} from '../lib/input-probe';

test.describe.configure({ timeout: INPUT_TEST_TIMEOUT_MS });

const RUN = Date.now().toString(36);
const REQUEST_SEARCH = 'Tìm theo tên học sinh, mã đơn, phụ huynh...';
const shown = (isoDate: string) => isoDate.split('-').reverse().join('/');
const nothing = async () => {};
const pdf = { name: 'giay_xac_nhan.pdf', mimeType: 'application/pdf', buffer: fileBuffer('a.pdf', 2048) };

/** Finds the request by its number and opens its review popup. */
async function openReview(page: Page, address: string, requestNumber: string, button: RegExp): Promise<Locator> {
  await page.goto(address);
  await page.getByPlaceholder(REQUEST_SEARCH).fill(requestNumber);
  await expect(page.getByText(requestNumber).filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('button', { name: button }).filter({ visible: true }).first().click();
  const dialog = page.getByRole('dialog').last();
  await expect(dialog).toBeVisible();
  return dialog;
}

/** An empty required box: stopped by the browser when the form has its own check, else refused with the message. */
async function expectEmptyRefused(probe: InputProbe, box: Locator, message: string, submit: () => Promise<void>) {
  const isCheckedByBrowser = await box.evaluate((element) => {
    const form = (element as HTMLTextAreaElement).form;
    return (element as HTMLTextAreaElement).required && form !== null && !form.noValidate;
  });
  if (isCheckedByBrowser) {
    await probe.blockedByBrowser('an empty box', box, () => box.fill(''), submit);
  } else {
    await probe.refuses({ label: 'an empty box', message, fill: () => box.fill('') }, submit);
  }
}

test('IN_REV_01 [UC-41] document review: more information, rejection, note and file for the School Board', async ({ page }) => {
  const request = await createDocumentRequest('HS001', 'Nộp hồ sơ bảo hiểm', `Giấy xác nhận (thẩm định ${RUN})`);
  await login(page, 'office1');
  const dialog = await openReview(page, '/office/requests', request.requestNumber, /Thẩm định hồ sơ/);
  const probe = new InputProbe(page);
  const text = dialog.locator('textarea').first();

  await dialog.getByRole('button', { name: 'Yêu cầu phụ huynh bổ sung' }).click();
  const ask = () => pressButton(dialog.getByRole('button', { name: 'Gửi thông báo yêu cầu bổ sung' }));
  await expectEmptyRefused(probe, text, 'Vui lòng nhập nội dung yêu cầu bổ sung (tối thiểu 5 ký tự).', ask);
  for (const wrong of ['      ', 'abcd', '  abcd  ']) {
    await probe.refuses({ label: `more information "${wrong}"`, message: 'Vui lòng nhập nội dung yêu cầu bổ sung (tối thiểu 5 ký tự).', fill: () => text.fill(wrong) }, ask);
  }

  await dialog.getByRole('button', { name: 'Từ chối tiếp nhận' }).click();
  const reject = () => pressButton(dialog.getByRole('button', { name: 'Xác nhận từ chối đơn' }));
  await expectEmptyRefused(probe, text, 'Vui lòng nhập lý do từ chối (tối thiểu 5 ký tự).', reject);
  for (const wrong of ['      ', 'abcd']) {
    await probe.refuses({ label: `rejection "${wrong}"`, message: 'Vui lòng nhập lý do từ chối (tối thiểu 5 ký tự).', fill: () => text.fill(wrong) }, reject);
  }

  await dialog.getByRole('button', { name: 'Tải tệp & Trình BGH' }).click();
  const forward = () => pressButton(dialog.getByRole('button', { name: 'Trình Ban Giám Hiệu duyệt' }));
  await probe.refuses({ label: 'note: 4 characters', message: 'Vui lòng nhập ghi chú / ý kiến xác thực của giáo vụ (tối thiểu 5 ký tự).', fill: () => text.fill('abcd') }, forward);
  await probe.refuses({ label: 'no file', message: 'Vui lòng tải lên tệp văn bản (PDF hoặc Ảnh)', fill: () => text.fill('Hồ sơ đầy đủ, đề nghị ký.') }, forward);
  const picker = dialog.locator('input[type="file"]');
  await probe.refuses({ label: 'a Word file', message: 'không đúng định dạng', fill: nothing },
    () => picker.setInputFiles({ name: 'du_thao.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('abc') }));
  await probe.accepts({ label: 'a PDF file', message: 'Đã tải lên 1 tệp thành công!', fill: nothing }, () => picker.setInputFiles(pdf));
  await probe.accepts({ label: 'note and file', message: 'Đã gửi hồ sơ và tệp đính kèm lên Ban Giám Hiệu', fill: nothing }, forward);
});

test('IN_REV_02 [UC-41 A2] document issued by the office: number, date, note and file', async ({ page }) => {
  // A type the office may issue itself; the form names the types that only the School Board signs
  const request = await createDocumentRequest('HS001', 'Làm thẻ xe buýt', `Giấy giới thiệu làm thẻ xe buýt ${RUN}`);
  await login(page, 'office1');
  const dialog = await openReview(page, '/office/requests', request.requestNumber, /Thẩm định hồ sơ/);
  const direct = dialog.getByRole('button', { name: /^(Phát hành trực tiếp|BGH ký duyệt.*)$/ });
  test.skip(/BGH ký duyệt/.test((await direct.textContent()) ?? ''), 'only the School Board signs this type of document');
  await direct.click();
  const probe = new InputProbe(page);
  const issue = () => pressButton(dialog.getByRole('button', { name: 'Phát hành trực tiếp ngay' }));
  await probe.refuses({ label: 'no file', message: 'Vui lòng tải lên tệp văn bản đã xác nhận/đóng dấu', fill: nothing }, issue);
  await expectDateBoxRefusesOtherText(page, 'document-issue-date');
  await expectDateBoxRefusesRange(page, 'document-issue-date', shown(addDays(today(), 1)), /^Ngày /);
  await expectDateBoxRefusesRange(page, 'document-issue-date', shown(addDays(today(), -1)), /^Ngày /);
  await page.locator('#document-issue-date').fill(shown(today()));
  await dialog.locator('input[type="file"]').setInputFiles(pdf);
  await expect(page.locator('[role="status"]').filter({ hasText: 'Đã tải lên 1 tệp thành công!' }).first()).toBeVisible();
  const number = dialog.getByPlaceholder('Ví dụ: SAWP-GXN-2026-0045');
  await probe.accepts({ label: 'a number, the date of today and a file', message: 'Tài liệu/giấy xác nhận đã được xử lý và phát hành.', fill: () => number.fill(`GXN-${RUN}`) }, issue);
});

test('IN_REV_03 [UC-41] transfer review: opinion, effective date, more information, rejection', async ({ page }) => {
  note(test, 'deviation', 'The transfer request is created through the API for a child without one.');
  const office = await apiAs('office1');
  const year = (await (await office.get('/api/classes/school-years/active')).json()).data;
  const classes = (await (await office.get(`/api/classes?schoolYearId=${year.id}`)).json()).data as { id: number; className: string; grade: number }[];
  let requestNumber = '';
  const accounts = ['parent1', 'parent2', 'parent3'];
  for (const account of accounts) {
    const parent = await apiAs(account);
    const children = (await (await parent.get('/api/guardians/my-children')).json()).data as { studentCode: string; className?: string }[];
    for (const child of children) {
      const target = classes.find((c) => String(c.grade) === child.className?.charAt(0) && c.className !== child.className);
      if (!target || requestNumber) continue;
      const created = await createTransferRequest(child.studentCode, target.id, account);
      if (created.status < 300) requestNumber = created.requestNumber;
    }
  }
  test.skip(!requestNumber, 'no child can get a new class transfer request');

  await login(page, 'office1');
  const dialog = await openReview(page, '/office/requests', requestNumber, /Thẩm định hồ sơ/);
  const probe = new InputProbe(page);
  const text = dialog.locator('textarea').first();
  await dialog.getByRole('button', { name: /Hồ sơ hợp lệ & Trình BGH duyệt/ }).click();
  const forward = () => pressButton(dialog.getByRole('button', { name: 'Gửi đề xuất lên Ban Giám Hiệu' }));
  const opinionError = 'Vui lòng nhập ý kiến đề xuất chuyên môn của giáo vụ (tối thiểu 5 ký tự).';
  await expectEmptyRefused(probe, text, opinionError, forward);
  for (const wrong of ['     ', 'abcd']) await probe.refuses({ label: `opinion "${wrong}"`, message: opinionError, fill: () => text.fill(wrong) }, forward);
  await text.fill('Đủ điều kiện chuyển lớp.');
  await expectDateBoxRefusesOtherText(page, 'proposed-effective-date');
  await expectDateBoxRefusesRange(page, 'proposed-effective-date', shown(addDays(today(), -1)), /^Ngày phải từ .* trở đi\.$/);
  await page.locator('#proposed-effective-date').fill(shown(addDays(today(), 7)));

  await dialog.getByRole('button', { name: /Yêu cầu bổ sung/ }).click();
  const ask = () => pressButton(dialog.getByRole('button', { name: 'Gửi thông báo yêu cầu bổ sung' }));
  await expectEmptyRefused(probe, text, 'Vui lòng nhập nội dung yêu cầu phụ huynh bổ sung.', ask);
  await probe.refuses({ label: 'more information: spaces', message: 'Vui lòng nhập nội dung yêu cầu phụ huynh bổ sung.', fill: () => text.fill('     ') }, ask);
  await probe.refusedSomewhere({ label: 'more information: 4 characters', message: /ký tự/, fill: () => text.fill('abcd') }, ask);

  await dialog.getByRole('button', { name: /Từ chối tiếp nhận/ }).click();
  const reject = () => pressButton(dialog.getByRole('button', { name: 'Xác nhận từ chối đơn' }));
  await expectEmptyRefused(probe, text, 'Vui lòng nhập lý do từ chối tiếp nhận đơn.', reject);
  await probe.refuses({ label: 'rejection: spaces', message: 'Vui lòng nhập lý do từ chối tiếp nhận đơn.', fill: () => text.fill('     ') }, reject);
  await probe.refusedSomewhere({ label: 'rejection: 4 characters', message: /ký tự/, fill: () => text.fill('abcd') }, reject);
  // The request is finished, so that the child can have another one
  await probe.accepts({ label: 'a rejection reason', message: 'Yêu cầu không được phê duyệt.', fill: () => text.fill('Đơn kiểm thử, không xử lý.') }, reject);
});

test('IN_REV_04 [UC-42] decision of the School Board: reason, returned text and signed file', async ({ page }) => {
  const office = await apiAs('office1');
  const request = await createDocumentRequest('HS001', 'Nộp hồ sơ bảo hiểm', `Giấy xác nhận (BGH ${RUN})`);
  const endorsed = await endorseDocument(office, request.id);
  expect(endorsed.ok(), await endorsed.text()).toBeTruthy();
  await login(page, 'board1');
  const dialog = await openReview(page, '/board/requests', request.requestNumber, /Phê duyệt \/ Từ chối/);
  const probe = new InputProbe(page);
  const text = dialog.locator('textarea').first();
  const choose = (index: number) => dialog.locator('input[name="decision"]').nth(index).check({ force: true });
  const approveChoice = 0;
  const returnChoice = 1;
  const rejectChoice = 2;

  await choose(rejectChoice);
  const reject = () => pressButton(dialog.getByRole('button', { name: 'Xác nhận Từ chối' }));
  await expectEmptyRefused(probe, text, 'Bắt buộc phải nhập lý do từ chối (tối thiểu 5 ký tự)', reject);
  for (const wrong of ['      ', 'abcd']) {
    await probe.refuses({ label: `rejection "${wrong}"`, message: 'Bắt buộc phải nhập lý do từ chối (tối thiểu 5 ký tự)', fill: () => text.fill(wrong) }, reject);
  }
  await choose(returnChoice);
  const sendBack = () => pressButton(dialog.getByRole('button', { name: 'Trả về Giáo vụ chỉnh sửa' }));
  await expectEmptyRefused(probe, text, 'Vui lòng nhập nội dung yêu cầu Giáo vụ chỉnh sửa / gửi lại', sendBack);
  for (const wrong of ['      ', 'abcd']) {
    await probe.refuses({ label: `returned text "${wrong}"`, message: 'Vui lòng nhập nội dung yêu cầu Giáo vụ chỉnh sửa / gửi lại', fill: () => text.fill(wrong) }, sendBack);
  }
  await choose(approveChoice);
  const approve = () => pressButton(dialog.getByRole('button', { name: 'Xác nhận Phê duyệt' }));
  await probe.refuses({ label: 'no signed file', message: 'Vui lòng tải lên tệp văn bản đã gắn chữ ký số / đóng dấu', fill: nothing }, approve);
  await probe.refuses({ label: 'a Word file', message: 'không đúng định dạng', fill: nothing },
    () => dialog.locator('input[type="file"]').setInputFiles({ name: 'ky.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('abc') }));
  await choose(rejectChoice);
  await probe.accepts({ label: 'a rejection reason', message: /./, fill: () => text.fill('Đơn kiểm thử, không xử lý.') }, reject);
});

const TOO_LONG = 5000;

test('IN_REV_05 [UC-41] document review: too long a question to the Parent is refused with a message', async ({ page }) => {
  const request = await createDocumentRequest('HS001', 'Nộp hồ sơ bảo hiểm', `Giấy xác nhận (câu hỏi dài ${RUN})`);
  await login(page, 'office1');
  const dialog = await openReview(page, '/office/requests', request.requestNumber, /Thẩm định hồ sơ/);
  await dialog.getByRole('button', { name: 'Yêu cầu phụ huynh bổ sung' }).click();
  await new InputProbe(page).refusedByServer(
    { label: 'more information: 5,000 characters', message: /ký tự/, fill: () => dialog.locator('textarea').first().fill(sentenceOf(TOO_LONG)) },
    () => pressButton(dialog.getByRole('button', { name: 'Gửi thông báo yêu cầu bổ sung' })),
  );
});

test('IN_REV_06 [UC-41] document review: too long a rejection reason is refused with a message', async ({ page }) => {
  const request = await createDocumentRequest('HS001', 'Nộp hồ sơ bảo hiểm', `Giấy xác nhận (từ chối dài ${RUN})`);
  await login(page, 'office1');
  const dialog = await openReview(page, '/office/requests', request.requestNumber, /Thẩm định hồ sơ/);
  await dialog.getByRole('button', { name: 'Từ chối tiếp nhận' }).click();
  await new InputProbe(page).refusedByServer(
    { label: 'rejection: 5,000 characters', message: /ký tự/, fill: () => dialog.locator('textarea').first().fill(sentenceOf(TOO_LONG)) },
    () => pressButton(dialog.getByRole('button', { name: 'Xác nhận từ chối đơn' })),
  );
});

test('IN_REV_07 [UC-41 A2] document issued by the office: too long a document number is refused with a message', async ({ page }) => {
  const request = await createDocumentRequest('HS001', 'Làm thẻ xe buýt', `Giấy giới thiệu (số dài ${RUN})`);
  await login(page, 'office1');
  const dialog = await openReview(page, '/office/requests', request.requestNumber, /Thẩm định hồ sơ/);
  await dialog.getByRole('button', { name: 'Phát hành trực tiếp', exact: true }).click();
  await dialog.locator('input[type="file"]').setInputFiles(pdf);
  await expect(page.locator('[role="status"]').filter({ hasText: 'Đã tải lên 1 tệp thành công!' }).first()).toBeVisible();
  await new InputProbe(page).refusedByServer(
    { label: 'document number of 500 characters', message: /ký tự/, fill: () => dialog.getByPlaceholder('Ví dụ: SAWP-GXN-2026-0045').fill(lettersOf(500)) },
    () => pressButton(dialog.getByRole('button', { name: 'Phát hành trực tiếp ngay' })),
  );
});

test('IN_REV_08 [UC-42] decision of the School Board: too long a rejection reason is refused with a message', async ({ page }) => {
  const request = await createDocumentRequest('HS001', 'Nộp hồ sơ bảo hiểm', `Giấy xác nhận (BGH từ chối dài ${RUN})`);
  const endorsed = await endorseDocument(await apiAs('office1'), request.id);
  expect(endorsed.ok(), await endorsed.text()).toBeTruthy();
  await login(page, 'board1');
  const dialog = await openReview(page, '/board/requests', request.requestNumber, /Phê duyệt \/ Từ chối/);
  const rejectChoice = 2;
  await dialog.locator('input[name="decision"]').nth(rejectChoice).check({ force: true });
  await new InputProbe(page).refusedByServer(
    { label: 'rejection: 5,000 characters', message: /ký tự/, fill: () => dialog.locator('textarea').first().fill(sentenceOf(TOO_LONG)) },
    () => pressButton(dialog.getByRole('button', { name: 'Xác nhận Từ chối' })),
  );
});

/** Opens the notice form for one class, so that a sent test notice reaches few accounts. */
async function openBroadcast(page: Page) {
  await login(page, 'office1');
  await page.goto('/notifications/broadcast');
  await chooseOption(page, page.getByRole('combobox').first(), /^Theo lớp học cụ thể/);
  return {
    title: page.getByPlaceholder('Ví dụ: Lịch nghỉ Lễ & Họp phụ huynh học kỳ I'),
    content: page.getByPlaceholder(/^Nhập nội dung ngắn gọn/),
    link: page.locator('form input[type="text"]').last(),
    classBox: page.getByRole('combobox').nth(1),
    send: () => pressButton(page.getByRole('button', { name: 'Phát thông báo ngay' })),
  };
}

test('IN_NOT_01 [UC-50] broadcast: title, content and class', async ({ page }) => {
  const form = await openBroadcast(page);
  const probe = new InputProbe(page);
  await form.content.fill('Nội dung thông báo kiểm thử.');
  const titleError = 'Tiêu đề thông báo phải từ 5 đến 150 ký tự.';
  for (const wrong of ['     ', 'abcd', '  abcd  ']) await probe.refuses({ label: `title "${wrong}"`, message: titleError, fill: () => form.title.fill(wrong) }, form.send);
  await expectEmptyRefused(probe, form.title, titleError, form.send);
  await expectTypingStopsAt(form.title, 150);
  await form.title.fill(`Kiểm thử ${RUN}`);

  const contentError = 'Nội dung thông báo phải từ 5 đến 450 ký tự.';
  for (const wrong of ['     ', 'abcd']) await probe.refuses({ label: `content "${wrong}"`, message: contentError, fill: () => form.content.fill(wrong) }, form.send);
  await expectEmptyRefused(probe, form.content, contentError, form.send);
  if ((await form.content.getAttribute('maxlength')) === null) {
    await probe.refuses({ label: 'content: 451 characters', message: contentError, fill: () => form.content.fill(sentenceOf(451)) }, form.send);
  } else {
    await expectTypingStopsAt(form.content, 450);
  }
});

test('IN_NOT_02 [UC-50] broadcast: the link box takes only an address inside SAWP', async ({ page }) => {
  // The link opens when a reader selects the notice, so an outside or script address must not reach the readers
  const form = await openBroadcast(page);
  const probe = new InputProbe(page);
  await form.classBox.click();
  await page.getByRole('option').last().click();
  await form.title.fill(`Kiểm thử liên kết ${RUN}`);
  await form.content.fill('Thông báo kiểm thử ô liên kết.');
  for (const wrong of ['javascript:alert(1)', 'https://example.test/gia-mao', '//example.test/gia-mao', SCRIPT_TEXT]) {
    await probe.refusedSomewhere({
      label: `link ${wrong}`, message: /[Ll]iên kết|[Đđ]ường dẫn|không hợp lệ/,
      fill: async () => {
        await form.title.fill(`Kiểm thử liên kết ${RUN}`);
        await form.content.fill('Thông báo kiểm thử ô liên kết.');
        await form.link.fill(wrong);
      },
    }, form.send);
  }
});

test('IN_NOT_03 [UC-50] broadcast: too long a link is refused with a message', async ({ page }) => {
  const form = await openBroadcast(page);
  await form.classBox.click();
  await page.getByRole('option').last().click();
  await form.title.fill(`Kiểm thử liên kết dài ${RUN}`);
  await form.content.fill('Thông báo kiểm thử ô liên kết.');
  await new InputProbe(page).refusedSomewhere(
    { label: 'a link of 501 characters', message: /[Ll]iên kết|[Đđ]ường dẫn|ký tự|không hợp lệ/, fill: () => form.link.fill(`/${lettersOf(500)}`) }, form.send,
  );
});

test('IN_PMC_01 [UC-54] email change of a Parent account: the new address', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/office/account-requests?tab=email-change');
  const probe = new InputProbe(page);
  const search = page.getByLabel('Tìm phụ huynh đã có tài khoản').or(page.getByPlaceholder('Tìm phụ huynh đã có tài khoản')).first();
  await search.fill('parent1@gmail.com');
  await search.press('Enter');
  await page.getByRole('row', { name: /parent1@gmail\.com/ }).getByRole('button', { name: 'Đổi email', exact: true }).click();
  const email = page.locator('#parent-new-email');
  const send = page.locator('#btn-send-email-change');
  for (const wrong of ['', '   ', 'phuhuynh', 'a@b', 'a@@example.test', SCRIPT_TEXT]) {
    await test.step(`new address "${wrong}"`, async () => {
      await email.fill(wrong);
      if (await send.isDisabled()) return;
      await send.click();
      await expect(page.getByText('Email không hợp lệ.').first()).toBeVisible();
      probe.expectNoProblem(wrong);
    });
  }
  await email.fill('teacher1@sawp.edu.vn');
  await send.click();
  await expect(page.getByText(/đã (được sử dụng|tồn tại|có tài khoản)/i).first(), 'an address in use').toBeVisible();
});
