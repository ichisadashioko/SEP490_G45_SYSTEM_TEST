// Workbook sheet "Admin Request Workflow" (04_admin_request_workflow.md): class transfers, school documents and other
// requests, from the parent's form through Office Staff and the School Board to the result. Each case has its own disposable
// parent with a child of 1B (the workbook names parent1 with HS001 and HS031); a transfer goes to a class made for the cases.
import type { Locator, Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { apiAs } from '../lib/api';
import { addDays, addWeekdays, notificationsOf, uploadRequestFile } from '../lib/data';
import { expect, test } from '../lib/fixtures';
import { SCRIPT_TEXT, expectDateBoxRefusesRange, pressButton } from '../lib/input-probe';
import { chooseOption, confirmDialog, fillDate, login, note } from '../lib/ui';
import { BEFORE_CUTOFF, SCHOOL_DAY, bodyRows, differsFromWorkbook, expectNoAccess, message, setSchoolClock, sideMenu, title } from './cases';
import {
  CLASS_1B, NewClass, NewRequest, NewStudent, PDF_FILE, createClass, createParent, createStudent, dataOf, decide, forwardToBoard,
  sendDocumentRequest, sendOtherRequest, sendTransferRequest,
} from './people';

test.describe.configure({ timeout: 90_000 });
test.beforeEach(() => setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF));

const shown = (isoDate: string) => isoDate.split('-').reverse().join('/');
const NEXT_MONDAY = '2026-12-21';
const NO_TAGS = "không được chứa thẻ HTML, ký tự '<', '>' hoặc mã kịch bản.";
const STUDYING = 'Giấy xác nhận học sinh đang theo học';
const FINISHED_PROGRAMME = 'Giấy xác nhận hoàn thành chương trình';

let sharedTarget: NewClass | undefined;
/** A class of grade 1 with free places, made once per worker. */
async function targetClass(): Promise<NewClass> {
  if (sharedTarget === undefined) sharedTarget = await createClass();
  return sharedTarget;
}

/** Presses a submit button that must not send the form: the browser's own check stops it, or the page shows the message. */
async function expectNotSent(page: Page, box: Locator, press: () => Promise<void>, expected: string) {
  const isStoppedByBrowser = await box.evaluate((element) => {
    const field = element as HTMLTextAreaElement;
    return field.form !== null && !field.form.noValidate && !field.checkValidity();
  });
  await press();
  if (isStoppedByBrowser) {
    differsFromWorkbook("The browser's own check of the required box stops the form before the message of the page.");
    await expect(box).toBeFocused();
    return;
  }
  await expect(message(page, expected)).toBeVisible();
}

// ---- The parent's forms ----

const TRANSFER_FORM = 'Xin Chuyển Lớp';
const DOCUMENT_FORM = 'Xin Cấp Giấy Tờ / Chứng Nhận';
const OTHER_FORM = 'Loại Đơn Khác';
async function openForm(page: Page, account: string, form: string) {
  await login(page, account);
  await page.goto('/parent/requests');
  await page.getByRole('button', { name: form }).first().click();
}
const sendButton = (page: Page, name: string) => () => pressButton(page.getByRole('button', { name, exact: true }));
const formBox = (page: Page) => page.locator('form textarea').first();
/** The card of a request in the parent's list. */
const card = (page: Page, request: { requestNumber: string }) => page.locator('.request-card-hover', { hasText: request.requestNumber });
async function openOwnRequest(page: Page, account: string, request: NewRequest): Promise<Locator> {
  await login(page, account);
  await page.goto('/parent/requests');
  await expect(card(page, request)).toBeVisible();
  return card(page, request);
}
type OwnRequest = NewRequest & { status: string };
async function requestsOf(account: string): Promise<OwnRequest[]> {
  return dataOf(await (await apiAs(account)).get('/api/requests/my-requests'));
}
async function statusOf(account: string, request: NewRequest): Promise<string> {
  return (await requestsOf(account)).find((own) => own.id === request.id)!.status;
}

const chooseTarget = (page: Page, name: string) => chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Chọn lớp mục tiêu' }), new RegExp(`^${name} — `));
const sendTransfer = (page: Page) => sendButton(page, 'Gửi đơn xin chuyển lớp')();

test(title('TC_ADR_01'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1B });
  const target = await targetClass();
  await openForm(page, parent.email, TRANSFER_FORM);
  await expect(page.locator('main')).toContainText(/LỚP HIỆN TẠI:\s*1B/);
  await chooseTarget(page, target.name);
  await formBox(page).fill('Gia đình có nguyện vọng chuyển lớp để thuận tiện đưa đón cùng anh trai');
  await page.locator('input[type="file"]').first().setInputFiles({ ...PDF_FILE, name: 'xac_nhan_cu_tru.pdf' });
  await expect(page.locator('form')).toContainText('xac_nhan_cu_tru.pdf');
  await sendTransfer(page);
  differsFromWorkbook("The message may be the server's 'Đã gửi yêu cầu hành chính.' instead of the page's own text.");
  await expect(message(page, /Đã gửi (đơn xin chuyển lớp thành công!|yêu cầu hành chính\.)/)).toBeVisible();
  const own = card(page, (await requestsOf(parent.email))[0]);
  for (const text of ['Chuyển Lớp', 'Lộ trình chuyển lớp:', '1B', target.name]) await expect(own).toContainText(text);
  await expect(own).toContainText(/[Cc]hờ giáo vụ tiếp nhận/i);
  expect(await notificationsOf('office1')).toContain('Yêu cầu chuyển lớp mới');
});

test(title('TC_ADR_03'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1B });
  await openForm(page, parent.email, TRANSFER_FORM);
  await formBox(page).fill('Thuận tiện đưa đón');
  await sendTransfer(page);
  differsFromWorkbook("The browser asks for a choice in the list, so the message 'Vui lòng chọn lớp muốn chuyển tới.' does not appear.");
  const isFormComplete = await page.locator('form').first().evaluate((form: HTMLFormElement) => form.checkValidity());
  expect(isFormComplete, 'the browser stops the form').toBe(false);
  expect(await requestsOf(parent.email)).toHaveLength(0);
});

const REFUSED_TRANSFERS = [
  { id: 'TC_ADR_04', reason: '', expected: 'Vui lòng nhập lý do xin chuyển lớp.' },
  { id: 'TC_ADR_05', reason: 'Gần.', expected: 'Lý do xin chuyển lớp phải có độ dài từ 5 đến 1000 ký tự.' },
  { id: 'TC_ADR_07', reason: SCRIPT_TEXT, expected: `Lý do xin chuyển lớp ${NO_TAGS}` },
];
for (const refused of REFUSED_TRANSFERS) {
  test(title(refused.id), async ({ page }) => {
    const parent = await createParent({ classId: CLASS_1B });
    const target = await targetClass();
    await openForm(page, parent.email, TRANSFER_FORM);
    await chooseTarget(page, target.name);
    await formBox(page).fill(refused.reason);
    await expectNotSent(page, formBox(page), () => sendTransfer(page), refused.expected);
    expect(await requestsOf(parent.email)).toHaveLength(0);
  });
}

/** The smallest class the school may have. */
const SMALLEST_CLASS = 26;
/** Puts new students into a new class until it has only this many free places. */
async function fillUpTo(group: NewClass, freePlaces: number) {
  const students = [];
  for (let count = freePlaces; count < SMALLEST_CLASS; count += 1) students.push(await createStudent());
  const studentIds = students.map((student) => student.id);
  await dataOf(await (await apiAs('office1')).post(`/api/classes/${group.id}/assign-students`, { data: { studentIds } }));
}
async function fullClass(): Promise<NewClass> {
  const group = await createClass(SMALLEST_CLASS);
  await fillUpTo(group, 0);
  return group;
}

test(title('TC_ADR_08'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1B });
  const full = await fullClass();
  await openForm(page, parent.email, TRANSFER_FORM);
  await page.getByRole('combobox').filter({ hasText: 'Chọn lớp mục tiêu' }).click();
  const option = page.getByRole('option', { name: new RegExp(`^${full.name} — `) });
  await expect(option).toContainText('[ĐÃ ĐỦ SĨ SỐ - KHÔNG THỂ CHỌN]');
  await expect(option).toBeDisabled();
  const api = await apiAs(parent.email);
  const answer = await api.post('/api/requests/class-transfer', { data: { studentId: parent.id, targetClassId: full.id, transferReason: 'Thuận tiện đưa đón' } });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toContain('Không thể nộp đơn xin chuyển tới lớp này.');
});

const typeBox = (page: Page) => page.locator('form').getByRole('combobox').first();
const sendDocument = (page: Page) => sendButton(page, 'Gửi đơn xin cấp giấy tờ')();

test(title('TC_ADR_12'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1B });
  await openForm(page, parent.email, DOCUMENT_FORM);
  await chooseOption(page, typeBox(page), STUDYING);
  await formBox(page).fill('Bổ sung hồ sơ xin trợ cấp phúc lợi tại cơ quan phụ huynh');
  await sendDocument(page);
  await expect(message(page, /Đã gửi (đơn xin cấp giấy tờ thành công!|yêu cầu hành chính\.)/)).toBeVisible();
  const own = card(page, (await requestsOf(parent.email))[0]);
  for (const text of ['Cấp Giấy Tờ', STUDYING, 'Bổ sung hồ sơ xin trợ cấp phúc lợi']) await expect(own).toContainText(text);
  await expect(own).toContainText(/chờ giáo vụ tiếp nhận/i);
  expect(await notificationsOf('office1')).toContain('Yêu cầu cấp giấy tờ / chứng nhận mới');
});

const REFUSED_DOCUMENTS = [
  { id: 'TC_ADR_13', type: FINISHED_PROGRAMME, purpose: '', expected: 'Vui lòng nhập mục đích xin cấp giấy tờ.' },
  { id: 'TC_ADR_14', type: STUDYING, purpose: 'Học.', expected: 'Mục đích xin cấp giấy tờ phải có độ dài từ 5 đến 1000 ký tự.' },
  { id: 'TC_ADR_15', type: STUDYING, purpose: '<b>xin học bổng</b>', expected: `Mục đích xin cấp giấy tờ ${NO_TAGS}` },
];
for (const refused of REFUSED_DOCUMENTS) {
  test(title(refused.id), async ({ page }) => {
    const parent = await createParent({ classId: CLASS_1B });
    await openForm(page, parent.email, DOCUMENT_FORM);
    await chooseOption(page, typeBox(page), refused.type);
    await formBox(page).fill(refused.purpose);
    await expectNotSent(page, formBox(page), () => sendDocument(page), refused.expected);
    expect(await requestsOf(parent.email)).toHaveLength(0);
  });
}

test(title('TC_ADR_72'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1B });
  await sendDocumentRequest(parent.email, parent.code, STUDYING);
  await openForm(page, parent.email, DOCUMENT_FORM);
  await chooseOption(page, typeBox(page), STUDYING);
  await expect(page.getByText('Đang có đơn xin cấp cùng loại giấy tờ chờ xử lý')).toBeVisible();
  await expect(page.locator('main')).toContainText(`Học sinh này hiện đang có đơn xin cấp "${STUDYING}" đang trong quá trình xét duyệt.`);
  await expect(page.getByRole('button', { name: 'Gửi đơn xin cấp giấy tờ' })).toBeDisabled();
});

const titleBox = (page: Page) => page.getByPlaceholder(/^Ví dụ: Đơn xin bảo lưu/);
const sendOther = (page: Page) => sendButton(page, 'Gửi đơn khác')();
const OTHER_CONTENT = 'Phụ huynh cần bảng tóm tắt quá trình học tập của con để nộp hồ sơ.';

test(title('TC_ADR_19'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1B });
  await openForm(page, parent.email, OTHER_FORM);
  await titleBox(page).fill('Xin xác nhận lịch sử học tập');
  await formBox(page).fill(OTHER_CONTENT);
  await sendOther(page);
  await expect(message(page, /Đã gửi (đơn thành công!|yêu cầu hành chính\.)/)).toBeVisible();
  const own = card(page, (await requestsOf(parent.email))[0]);
  for (const text of ['Loại Đơn Khác', 'Xin xác nhận lịch sử học tập']) await expect(own).toContainText(text);
  await expect(own).toContainText(/chờ giáo vụ tiếp nhận/i);
  expect(await notificationsOf('office1')).toContain('Yêu cầu / Kiến nghị khác mới');
});

const REFUSED_OTHERS = [
  { id: 'TC_ADR_20', heading: 'Xin.', content: OTHER_CONTENT, expected: 'Tiêu đề loại đơn khác phải có độ dài từ 5 đến 150 ký tự.' },
  { id: 'TC_ADR_21', heading: 'Xin xác nhận lịch sử học tập', content: '', expected: 'Vui lòng nhập nội dung chi tiết đơn.' },
  { id: 'TC_ADR_59', heading: '<b>x</b> yêu cầu', content: OTHER_CONTENT, expected: `Tiêu đề loại đơn khác ${NO_TAGS}` },
];
for (const refused of REFUSED_OTHERS) {
  test(title(refused.id), async ({ page }) => {
    const parent = await createParent({ classId: CLASS_1B });
    await openForm(page, parent.email, OTHER_FORM);
    await titleBox(page).fill(refused.heading);
    await formBox(page).fill(refused.content);
    const wrongBox = refused.content === '' ? formBox(page) : titleBox(page);
    await expectNotSent(page, wrongBox, () => sendOther(page), refused.expected);
    expect(await requestsOf(parent.email)).toHaveLength(0);
  });
}

test(title('TC_ADR_22'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1B });
  const request = await sendDocumentRequest(parent.email, parent.code);
  const own = await openOwnRequest(page, parent.email, request);
  await own.getByTitle('Hủy đơn này khi Giáo vụ chưa trình BGH').click();
  await expect(confirmDialog(page)).toContainText(`Bạn có chắc chắn muốn hủy đơn "${request.requestNumber}" không?`);
  await confirmDialog(page).getByRole('button').last().click();
  await expect(message(page, 'Đã hủy đơn thành công!')).toBeVisible();
  await expect(own).toContainText(/đã hủy/i);
  await expect(own.getByTitle('Hủy đơn này khi Giáo vụ chưa trình BGH')).toHaveCount(0);
  expect(await notificationsOf('office1')).toContain('Phụ huynh đã hủy đơn');
});

// ---- Requests at a later step, made through the API ----

type Sent = { parent: NewStudent; request: NewRequest; target?: NewClass };
async function sentTransfer(target?: NewClass): Promise<Sent & { target: NewClass }> {
  const parent = await createParent({ classId: CLASS_1B });
  const group = target ?? await targetClass();
  return { parent, target: group, request: await sendTransferRequest(parent.email, parent.code, group.id) };
}
async function transferAtBoard(effectiveDate = NEXT_MONDAY, target?: NewClass) {
  const sent = await sentTransfer(target);
  await forwardToBoard('transfer', sent.request.id, effectiveDate);
  return sent;
}
async function approvedTransfer(effectiveDate: string, target?: NewClass) {
  const sent = await transferAtBoard(effectiveDate, target);
  await decide('transfer', sent.request.id, 'approve', effectiveDate);
  return sent;
}
async function sentDocument(type?: string): Promise<Sent> {
  const parent = await createParent({ classId: CLASS_1B });
  return { parent, request: await sendDocumentRequest(parent.email, parent.code, type) };
}
async function documentAtBoard(): Promise<Sent> {
  const sent = await sentDocument();
  await forwardToBoard('document', sent.request.id);
  return sent;
}
async function sentOther(): Promise<Sent> {
  const parent = await createParent({ classId: CLASS_1B });
  return { parent, request: await sendOtherRequest(parent.email, parent.code) };
}
const AMENDMENT = 'Cần bổ sung giấy xác nhận thay đổi nơi cư trú do công an xã cấp';
async function returnedTransfer() {
  const sent = await sentTransfer();
  const office = await apiAs('office1');
  await dataOf(await office.post(`/api/requests/${sent.request.id}/request-amendment`, { data: { amendmentNotes: AMENDMENT } }));
  return sent;
}

test(title('TC_ADR_23'), async ({ page }) => {
  const sent = await documentAtBoard();
  const own = await openOwnRequest(page, sent.parent.email, sent.request);
  await expect(own).toContainText(/trình (BGH|Ban Giám Hiệu)|BGH/i);
  await expect(own.getByTitle('Hủy đơn này khi Giáo vụ chưa trình BGH')).toHaveCount(0);
});

// ---- Office Staff ----

/** The row of a request in the list of Office Staff or the School Board. */
async function findRow(page: Page, account: string, address: string, request: NewRequest): Promise<Locator> {
  await login(page, account);
  await page.goto(address);
  await page.getByPlaceholder('Tìm theo tên học sinh, mã đơn, phụ huynh...').fill(request.requestNumber);
  await expect(page.getByText(request.requestNumber).filter({ visible: true }).first()).toBeVisible();
  return bodyRows(page).filter({ hasText: request.requestNumber });
}
/** Office Staff open the review window of a request. */
async function openReview(page: Page, request: NewRequest): Promise<Locator> {
  const row = await findRow(page, 'office1', '/office/requests', request);
  await row.getByRole('button', { name: /Thẩm định hồ sơ|Chờ bổ sung|Sửa & Trình lại/ }).first().click();
  const window = page.getByRole('dialog').last();
  await expect(window).toBeVisible();
  return window;
}
const textOf = (window: Locator) => window.locator('textarea').first();

test(title('TC_ADR_24'), async ({ page }) => {
  const sent = await sentTransfer();
  const row = await findRow(page, 'office1', '/office/requests', sent.request);
  for (const column of ['MÃ ĐƠN & NGÀY', 'HỌC SINH & LỚP', 'LOẠI ĐƠN & CHI TIẾT', 'TRẠNG THÁI', 'THAO TÁC']) await expect(page.locator('th', { hasText: column })).toBeVisible();
  await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Tất cả trạng thái' }), 'Chờ thẩm định');
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Thẩm định hồ sơ' }).click();
  const window = page.getByRole('dialog').last();
  for (const text of ['Thẩm định Đơn Xin Chuyển Lớp', 'LỘ TRÌNH ĐIỀU CHUYỂN:', '1B', sent.target.name, 'Gia đình chuyển nơi ở gần lớp mới.']) await expect(window).toContainText(text);
  await expect(window).toContainText(/Còn \d+ chỗ/);
});

const ASK_TRANSFER = /Yêu cầu bổ sung|yêu cầu bổ sung/;
test(title('TC_ADR_25'), async ({ page }) => {
  const sent = await sentTransfer();
  const window = await openReview(page, sent.request);
  await window.getByRole('button', { name: ASK_TRANSFER }).first().click();
  await textOf(window).fill(AMENDMENT);
  await pressButton(window.getByRole('button', { name: 'Gửi thông báo yêu cầu bổ sung' }));
  await expect(message(page, 'Đã gửi yêu cầu bổ sung hồ sơ tới phụ huynh!')).toBeVisible();
  await expect(await findRow(page, 'office1', '/office/requests', sent.request)).toContainText(/bổ sung/i);
  const own = await openOwnRequest(page, sent.parent.email, sent.request);
  await expect(own).toContainText(AMENDMENT);
  await expect(own.getByRole('button', { name: /Bổ sung hồ sơ/ })).toBeVisible();
  expect(await notificationsOf(sent.parent.email)).toContain('Giáo vụ đã gửi yêu cầu bổ sung hồ sơ');
});

test(title('TC_ADR_26'), async ({ page }) => {
  const sent = await sentTransfer();
  const window = await openReview(page, sent.request);
  await window.getByRole('button', { name: ASK_TRANSFER }).first().click();
  await expectNotSent(page, textOf(window), () => pressButton(window.getByRole('button', { name: 'Gửi thông báo yêu cầu bổ sung' })), 'Vui lòng nhập nội dung yêu cầu phụ huynh bổ sung.');
  expect(await statusOf(sent.parent.email, sent.request)).toBe('Submitted');
});

test(title('TC_ADR_27'), async ({ page }) => {
  const sent = await returnedTransfer();
  await expect(await findRow(page, 'office1', '/office/requests', sent.request)).toContainText(/bổ sung/i);
  const office = await apiAs('office1');
  const again = await office.post(`/api/requests/${sent.request.id}/request-amendment`, { data: { amendmentNotes: 'Bổ sung thêm giấy tờ' } });
  expect(again.ok()).toBeFalsy();
  expect(await again.text()).toContain('Đơn này đã được gửi yêu cầu bổ sung trước đó. Vui lòng đợi phụ huynh hoàn tất và nộp lại hồ sơ.');
});

test(title('TC_ADR_28'), async ({ page }) => {
  const sent = await returnedTransfer();
  const window = await openReview(page, sent.request);
  await expect(window).toContainText('HỒ SƠ ĐANG CHỜ PHỤ HUYNH BỔ SUNG');
  await expect(window).toContainText('Phụ huynh chưa nộp lại nên bạn không thể gửi lên Ban Giám Hiệu');
  const office = await apiAs('office1');
  const answer = await office.post(`/api/requests/${sent.request.id}/endorse-transfer`, { data: { staffRecommendation: 'Đủ điều kiện', effectiveDate: NEXT_MONDAY } });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toMatch(/bổ sung/);
});

test(title('TC_ADR_29'), async ({ page }) => {
  const sent = await returnedTransfer();
  const own = await openOwnRequest(page, sent.parent.email, sent.request);
  await own.getByRole('button', { name: /Bổ sung hồ sơ/ }).click();
  const window = page.getByRole('dialog', { name: /Bổ sung hồ sơ & Nộp lại/ });
  await window.locator('textarea').first().fill('Gia đình đã chuyển nơi ở về xã mới từ 01/11/2026, gửi kèm giấy xác nhận cư trú');
  await window.locator('input[type="file"]').setInputFiles({ ...PDF_FILE, name: 'xac_nhan_cu_tru_cong_an.pdf' });
  await expect(window).toContainText('xac_nhan_cu_tru_cong_an.pdf');
  await window.getByRole('button', { name: 'Xác nhận & Nộp lại' }).click();
  await expect(message(page, 'Đã nộp lại hồ sơ thành công! Giáo vụ sẽ kiểm tra lại.')).toBeVisible();
  expect(await statusOf(sent.parent.email, sent.request)).toBe('Submitted');
  expect(await notificationsOf('office1')).toContain('Phụ huynh đã cập nhật & nộp lại hồ sơ');
});

async function openRejection(page: Page, request: NewRequest): Promise<Locator> {
  const window = await openReview(page, request);
  await window.getByRole('button', { name: /Từ chối tiếp nhận/ }).first().click();
  return window;
}
const confirmRejection = (window: Locator) => pressButton(window.getByRole('button', { name: 'Xác nhận từ chối đơn' }));
const REJECTED = /Đã từ chối tiếp nhận đơn thành công!|Yêu cầu không được phê duyệt\./;

test(title('TC_ADR_31'), async ({ page }) => {
  const sent = await sentTransfer();
  const window = await openRejection(page, sent.request);
  await textOf(window).fill('Hồ sơ không thuộc thẩm quyền của nhà trường');
  await confirmRejection(window);
  await expect(message(page, REJECTED)).toBeVisible();
  expect(await statusOf(sent.parent.email, sent.request)).toBe('Rejected');
  const notices = await notificationsOf(sent.parent.email);
  expect(notices).toContain('Yêu cầu hành chính bị từ chối tiếp nhận');
  expect(notices).toContain('Hồ sơ không thuộc thẩm quyền của nhà trường');
});

test(title('TC_ADR_32'), async ({ page }) => {
  const sent = await sentTransfer();
  const window = await openRejection(page, sent.request);
  await expectNotSent(page, textOf(window), () => confirmRejection(window), 'Vui lòng nhập lý do từ chối tiếp nhận đơn.');
  expect(await statusOf(sent.parent.email, sent.request)).toBe('Submitted');
});

test(title('TC_ADR_33'), async ({ page }) => {
  const sent = await transferAtBoard();
  const row = await findRow(page, 'office1', '/office/requests', sent.request);
  await expect(row).toContainText(/trình BGH/i);
  await expect(row.getByRole('button', { name: /Từ chối|Thẩm định/ })).toHaveCount(0);
  await row.getByRole('button', { name: 'Xem đề xuất' }).click();
  const window = page.getByRole('dialog').last();
  await expect(window).toBeVisible();
  await expect(window.getByRole('button', { name: 'Xác nhận từ chối đơn' })).toHaveCount(0);
});

// ---- Class transfer to the School Board ----

const dateBox = (page: Page) => page.locator('#proposed-effective-date');
async function openEndorsement(page: Page, request: NewRequest): Promise<Locator> {
  const window = await openReview(page, request);
  await window.getByRole('button', { name: /Hồ sơ hợp lệ & Trình BGH duyệt/ }).click();
  await expect(dateBox(page)).toBeVisible();
  return window;
}
const endorse = (window: Locator) => pressButton(window.getByRole('button', { name: 'Gửi đề xuất lên Ban Giám Hiệu' }));
const ENDORSED = 'Đã gửi đề xuất chuyển lớp lên Ban Giám Hiệu phê duyệt!';

for (const accepted of [{ id: 'TC_ADR_34', date: null }, { id: 'TC_ADR_37', date: SCHOOL_DAY }]) {
  test(title(accepted.id), async ({ page }) => {
    const sent = await sentTransfer();
    const window = await openEndorsement(page, sent.request);
    if (accepted.date === null) await expect(dateBox(page)).toHaveValue(shown(NEXT_MONDAY));
    else await fillDate(dateBox(page), accepted.date);
    await textOf(window).fill('Lớp 1C còn chỗ; hồ sơ cư trú hợp lệ. Đề xuất BGH phê duyệt');
    await endorse(window);
    await expect(message(page, ENDORSED)).toBeVisible();
    expect(await statusOf(sent.parent.email, sent.request)).toBe('UnderReview');
    expect(await notificationsOf('board1')).toContain('Đề xuất chuyển lớp chờ phê duyệt');
  });
}

test(title('TC_ADR_35'), async ({ page }) => {
  const sent = await sentTransfer();
  const window = await openEndorsement(page, sent.request);
  await textOf(window).fill('');
  await expectNotSent(page, textOf(window), () => endorse(window), 'Vui lòng nhập ý kiến đề xuất chuyên môn của giáo vụ (tối thiểu 5 ký tự).');
  expect(await statusOf(sent.parent.email, sent.request)).toBe('Submitted');
});

test(title('TC_ADR_36'), async ({ page }) => {
  const sent = await sentTransfer();
  const window = await openEndorsement(page, sent.request);
  await textOf(window).fill('Đủ điều kiện chuyển lớp.');
  await dateBox(page).fill('');
  await dateBox(page).press('Tab');
  await expectNotSent(page, dateBox(page), () => endorse(window), 'Vui lòng chọn ngày có hiệu lực chuyển lớp (không được để trống).');
  expect(await statusOf(sent.parent.email, sent.request)).toBe('Submitted');
});

test(title('TC_ADR_38'), async ({ page }) => {
  const sent = await sentTransfer();
  await openEndorsement(page, sent.request);
  await expectDateBoxRefusesRange(page, 'proposed-effective-date', shown(addDays(SCHOOL_DAY, -1)), /^Ngày phải từ .* trở đi\.$/);
  const office = await apiAs('office1');
  const answer = await office.post(`/api/requests/${sent.request.id}/endorse-transfer`, { data: { staffRecommendation: 'Đủ điều kiện', effectiveDate: addDays(SCHOOL_DAY, -1) } });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toContain('quá khứ');
});

test(title('TC_ADR_39'), async ({ page }) => {
  const sent = await transferAtBoard();
  const row = await findRow(page, 'office1', '/office/requests', sent.request);
  await row.getByRole('button', { name: 'Xem đề xuất' }).click();
  const window = page.getByRole('dialog').last();
  await expect(window).toBeVisible();
  differsFromWorkbook("The button 'Gửi đề xuất lên Ban Giám Hiệu' is still in the window; pressing it only shows the message of the case.");
  await expect(window.getByRole('button', { name: 'Hồ sơ hợp lệ & Trình BGH duyệt' })).toBeDisabled();
  await pressButton(window.getByRole('button', { name: 'Gửi đề xuất lên Ban Giám Hiệu' }));
  await expect(message(page, 'Đơn này đã được trình Ban Giám Hiệu xem xét.')).toBeVisible();
  const office = await apiAs('office1');
  const answer = await office.post(`/api/requests/${sent.request.id}/endorse-transfer`, { data: { staffRecommendation: 'Đủ điều kiện', effectiveDate: NEXT_MONDAY } });
  expect(answer.ok()).toBeFalsy();
});

// ---- The School Board's decision ----

async function openDecision(page: Page, request: NewRequest): Promise<Locator> {
  await login(page, 'board1');
  await page.goto('/board/requests');
  await page.getByPlaceholder('Tìm theo tên học sinh, mã đơn, phụ huynh...').fill(request.requestNumber);
  await expect(page.getByText(request.requestNumber).filter({ visible: true }).first()).toBeVisible();
  const card = page.locator('.request-card-hover').filter({ hasText: request.requestNumber });
  await card.getByRole('button', { name: /Phê duyệt \/ Từ chối/ }).click();
  const window = page.getByRole('dialog').last();
  await expect(window).toBeVisible();
  return window;
}
const choose = (window: Locator, choice: 'PHÊ DUYỆT' | 'TỪ CHỐI' | 'YÊU CẦU GIÁO VỤ TRÌNH LẠI') =>
  window.locator('label').filter({ hasText: new RegExp(`^\\s*${choice}`) }).locator('input[name="decision"]').check({ force: true });
const approve = (window: Locator) => pressButton(window.getByRole('button', { name: 'Xác nhận Phê duyệt' }));
const reject = (window: Locator) => pressButton(window.getByRole('button', { name: 'Xác nhận Từ chối' }));
const officialDate = (page: Page) => page.locator('#board-effective-date');

test(title('TC_ADR_75'), async ({ page }) => {
  const sent = await transferAtBoard();
  const window = await openDecision(page, sent.request);
  await expect(window).toContainText('PHÊ DUYỆT');
  await expect(window).toContainText('TỪ CHỐI');
  await expect(window.getByText('YÊU CẦU GIÁO VỤ TRÌNH LẠI')).toHaveCount(0);
});

test(title('TC_ADR_41'), async ({ page }) => {
  const sent = await transferAtBoard();
  const window = await openDecision(page, sent.request);
  await expect(window).toContainText('Ban Giám Hiệu Xét Duyệt Chuyển Lớp');
  await expect(window).toContainText('Đủ điều kiện chuyển lớp.');
  await expect(window).toContainText('Ngày Giáo vụ đề xuất hiệu lực');
  await choose(window, 'PHÊ DUYỆT');
  await textOf(window).fill('Đồng ý theo đề xuất của phòng Giáo vụ');
  await approve(window);
  await expect(message(page, 'Đã duyệt đơn chuyển lớp! Hồ sơ đã được chuyển tới Giáo vụ để thực thi phân lớp.')).toBeVisible();
  await expect(await findRow(page, 'office1', '/office/requests', sent.request)).toContainText(/BGH đã duyệt|Chờ thực thi/i);
  expect(await notificationsOf('office1')).toContain('BGH đã duyệt đơn chuyển lớp');
});

test(title('TC_ADR_76'), async ({ page }) => {
  const sent = await transferAtBoard();
  const window = await openDecision(page, sent.request);
  await choose(window, 'PHÊ DUYỆT');
  await expect(officialDate(page)).toHaveValue(shown(NEXT_MONDAY));
  await expectDateBoxRefusesRange(page, 'board-effective-date', shown(addDays(SCHOOL_DAY, -3)), /^Ngày phải từ /);
  const later = addWeekdays(NEXT_MONDAY, 2);
  await fillDate(officialDate(page), later);
  await approve(window);
  await expect(message(page, /Đã duyệt đơn chuyển lớp!/)).toBeVisible();
  const row = await findRow(page, 'office1', '/office/requests', sent.request);
  await expect(row.getByRole('button', { name: `Chờ hiệu lực (${shown(later)})` })).toBeVisible();
});

test(title('TC_ADR_42'), async ({ page }) => {
  const sent = await transferAtBoard();
  const window = await openDecision(page, sent.request);
  await choose(window, 'TỪ CHỐI');
  await expectNotSent(page, textOf(window), () => reject(window), 'Bắt buộc phải nhập lý do từ chối (tối thiểu 5 ký tự) để thông báo tới phụ huynh.');
  expect(await statusOf(sent.parent.email, sent.request)).toBe('UnderReview');
});

test(title('TC_ADR_43'), async ({ page }) => {
  const sent = await transferAtBoard();
  const reason = 'Lớp 1B đang thực hiện thí điểm chương trình, chưa tiếp nhận thêm học sinh giữa kỳ';
  const window = await openDecision(page, sent.request);
  await choose(window, 'TỪ CHỐI');
  await textOf(window).fill(reason);
  await reject(window);
  await expect(message(page, 'Đã từ chối đơn yêu cầu và lưu vào nhật ký hệ thống.')).toBeVisible();
  const own = await openOwnRequest(page, sent.parent.email, sent.request);
  await expect(own).toContainText(/không phê duyệt|không được phê duyệt/i);
  await expect(own).toContainText(reason);
  expect(await notificationsOf(sent.parent.email)).toContain('Yêu cầu hành chính không được phê duyệt');
});

const sendBack = (window: Locator) => pressButton(window.getByRole('button', { name: 'Trả về Giáo vụ chỉnh sửa' }));
test(title('TC_ADR_44'), async ({ page }) => {
  const sent = await documentAtBoard();
  const window = await openDecision(page, sent.request);
  await choose(window, 'YÊU CẦU GIÁO VỤ TRÌNH LẠI');
  await textOf(window).fill('Bổ sung ý kiến về mục đích sử dụng văn bản');
  await sendBack(window);
  await expect(message(page, 'Đã trả hồ sơ về cho bộ phận Giáo vụ chỉnh sửa và trình lại!')).toBeVisible();
  const row = await findRow(page, 'office1', '/office/requests', sent.request);
  await expect(row).toContainText(/BGH yêu cầu (trình lại|chỉnh sửa)/i);
  await expect(row.getByRole('button', { name: /lại/ }).first()).toBeVisible();
  const notices = await notificationsOf('office1');
  expect(notices).toContain('BGH yêu cầu chỉnh sửa & trình lại hồ sơ');
  expect(notices).toContain('Bổ sung ý kiến về mục đích sử dụng văn bản');
});

test(title('TC_ADR_45'), async ({ page }) => {
  const sent = await documentAtBoard();
  const window = await openDecision(page, sent.request);
  await choose(window, 'YÊU CẦU GIÁO VỤ TRÌNH LẠI');
  await expectNotSent(page, textOf(window), () => sendBack(window), 'Vui lòng nhập nội dung yêu cầu Giáo vụ chỉnh sửa / gửi lại (tối thiểu 5 ký tự).');
  expect(await statusOf(sent.parent.email, sent.request)).toBe('UnderReview');
});

test(title('TC_ADR_46'), async ({ page }) => {
  page.on('dialog', (dialog) => { throw new Error(`The page opened a window: ${dialog.message()}`); });
  const sent = await transferAtBoard();
  const window = await openDecision(page, sent.request);
  await choose(window, 'PHÊ DUYỆT');
  await textOf(window).fill('<img src=x onerror=alert(1)>');
  await approve(window);
  await expect(message(page, "Ghi chú / Lý do quyết định không được chứa thẻ HTML hoặc ký tự '<', '>'.")).toBeVisible();
  expect(await statusOf(sent.parent.email, sent.request)).toBe('UnderReview');
});

// ---- Applying a transfer ----

const APPLY = 'Áp dụng chuyển lớp';
async function classOf(account: string, code: string): Promise<string> {
  const children = await dataOf(await (await apiAs(account)).get('/api/guardians/my-children'));
  for (const child of children) if (child.studentCode === code) return child.className ?? child.currentClassName;
  throw new Error(`${code} is not a child of the account.`);
}

test(title('TC_ADR_47'), async ({ page }) => {
  const sent = await approvedTransfer(SCHOOL_DAY);
  const row = await findRow(page, 'office1', '/office/requests', sent.request);
  await row.getByRole('button', { name: APPLY }).click();
  await expect(confirmDialog(page)).toContainText(`sang lớp ${sent.target.name}`);
  await confirmDialog(page).getByRole('button').last().click();
  await expect(message(page, /chuyển lớp/)).toBeVisible();
  await expect(row).toContainText(/Đã chuyển lớp|Đã hoàn tất/i);
  expect(await classOf(sent.parent.email, sent.parent.code)).toContain(sent.target.name);
  expect(await notificationsOf(sent.parent.email)).toContain('Đã cập nhật chuyển lớp thành công');
  await login(page, 'office1');
  await page.goto(`/students/${sent.parent.id}`);
  await expect(page.locator('main')).toContainText(`Lớp ${sent.target.name}`);
  await page.getByRole('button', { name: 'Lịch sử học sinh' }).click();
  await expect(page.locator('main')).toContainText('1B');
});

test(title('TC_ADR_77'), async ({ page }) => {
  const sent = await approvedTransfer(NEXT_MONDAY);
  const row = await findRow(page, 'office1', '/office/requests', sent.request);
  const button = row.getByRole('button', { name: `Chờ hiệu lực (${shown(NEXT_MONDAY)})` });
  await expect(button).toBeDisabled();
  await expect(button).toHaveAttribute('title', `Chỉ được áp dụng chuyển lớp từ ngày hiệu lực ${shown(NEXT_MONDAY)}`);
});

test(title('TC_ADR_78'), async ({ page }) => {
  note(test, 'deviation', 'The target class has one free place, which another student takes through the API after the approval.');
  const target = await createClass(SMALLEST_CLASS);
  await fillUpTo(target, 1);
  const sent = await approvedTransfer(SCHOOL_DAY, target);
  await createStudent({ classId: target.id });
  const row = await findRow(page, 'office1', '/office/requests', sent.request);
  await row.getByRole('button', { name: APPLY }).click();
  await confirmDialog(page).getByRole('button').last().click();
  await expect(message(page, `Lớp ${target.name} đã đủ sĩ số (${SMALLEST_CLASS}/${SMALLEST_CLASS}). Không thể thực thi chuyển lớp.`)).toBeVisible();
  expect(await classOf(sent.parent.email, sent.parent.code)).toContain('1B');
});

test(title('TC_ADR_48'), async ({ page }) => {
  const sent = await transferAtBoard(SCHOOL_DAY);
  const row = await findRow(page, 'office1', '/office/requests', sent.request);
  await expect(row).toContainText(/trình BGH/i);
  await expect(row.getByRole('button', { name: APPLY })).toHaveCount(0);
  const answer = await (await apiAs('office1')).post(`/api/requests/${sent.request.id}/execute-transfer`, { data: {} });
  expect(answer.ok()).toBeFalsy();
  expect(await classOf(sent.parent.email, sent.parent.code)).toContain('1B');
});

test(title('TC_ADR_49'), async ({ page }) => {
  const sent = await approvedTransfer(SCHOOL_DAY);
  const office = await apiAs('office1');
  await dataOf(await office.post(`/api/requests/${sent.request.id}/execute-transfer`, { data: {} }));
  const row = await findRow(page, 'office1', '/office/requests', sent.request);
  await expect(row).toContainText(/Đã chuyển lớp|Đã hoàn tất/i);
  await expect(row.getByRole('button', { name: APPLY })).toHaveCount(0);
  const again = await office.post(`/api/requests/${sent.request.id}/execute-transfer`, { data: {} });
  expect(again.ok()).toBeFalsy();
});

// ---- Documents ----

const signedFile = { ...PDF_FILE, name: 'giay_xac_nhan_da_ky_so.pdf' };
async function upload(page: Page, window: Locator, file: typeof PDF_FILE) {
  await window.locator('input[type="file"]').first().setInputFiles(file);
  await expect(message(page, 'Đã tải lên 1 tệp thành công!')).toBeVisible();
}

test(title('TC_ADR_50'), async ({ page }) => {
  const sent = await sentDocument(STUDYING);
  const window = await openReview(page, sent.request);
  await window.getByRole('button', { name: 'Tải tệp & Trình BGH' }).click();
  await upload(page, window, { ...PDF_FILE, name: 'giay_xac_nhan_hs001.pdf' });
  await textOf(window).fill('Hồ sơ học sinh đầy đủ, thông tin khớp sổ đăng bộ; đề nghị Ban Giám hiệu ký xác nhận');
  await pressButton(window.getByRole('button', { name: 'Trình Ban Giám Hiệu duyệt' }));
  await expect(message(page, 'Đã gửi hồ sơ và tệp đính kèm lên Ban Giám Hiệu phê duyệt!')).toBeVisible();
  expect(await statusOf(sent.parent.email, sent.request)).toBe('UnderReview');
  expect(await notificationsOf('board1')).toContain('Hồ sơ xin cấp giấy tờ chờ phê duyệt');
});

test(title('TC_ADR_51'), async ({ page }) => {
  const sent = await documentAtBoard();
  const window = await openDecision(page, sent.request);
  await expect(window).toContainText('Ban Giám Hiệu Phê Duyệt Cấp Văn Bản');
  await choose(window, 'PHÊ DUYỆT');
  await upload(page, window, signedFile);
  await approve(window);
  await expect(message(page, 'Đã phê duyệt và phát hành văn bản chính thức!')).toBeVisible();
  const own = await openOwnRequest(page, sent.parent.email, sent.request);
  await expect(own).toContainText('VĂN BẢN ĐÃ ĐƯỢC KÝ DUYỆT & PHÁT HÀNH CHÍNH THỨC!');
  expect(await notificationsOf(sent.parent.email)).toContain('Tài liệu / Giấy xác nhận đã được phát hành');
});

test(title('TC_ADR_52'), async ({ page }) => {
  const sent = await documentAtBoard();
  const window = await openDecision(page, sent.request);
  await choose(window, 'PHÊ DUYỆT');
  await approve(window);
  await expect(message(page, 'Vui lòng tải lên tệp văn bản đã gắn chữ ký số / đóng dấu (PDF hoặc Ảnh) trước khi phê duyệt phát hành.')).toBeVisible();
  expect(await statusOf(sent.parent.email, sent.request)).toBe('UnderReview');
});

async function openDirectIssue(page: Page): Promise<Sent & { window: Locator }> {
  const sent = await sentDocument(STUDYING);
  const window = await openReview(page, sent.request);
  await window.getByRole('button', { name: 'Phát hành trực tiếp', exact: true }).click();
  await expect(page.locator('#document-issue-date')).toBeVisible();
  return { ...sent, window };
}
const issue = (window: Locator) => pressButton(window.getByRole('button', { name: 'Phát hành trực tiếp ngay' }));

test(title('TC_ADR_53'), async ({ page }) => {
  const sent = await openDirectIssue(page);
  await upload(page, sent.window, { ...PDF_FILE, name: 'giay_xac_nhan_da_dong_dau.pdf' });
  await page.locator('#document-issue-date').fill(shown(SCHOOL_DAY));
  await textOf(sent.window).fill('Đã đóng dấu tại văn phòng');
  await issue(sent.window);
  differsFromWorkbook("The message is the server's 'Tài liệu/giấy xác nhận đã được xử lý và phát hành.'");
  await expect(message(page, /Đã phát hành văn bản trực tiếp thành công!|Tài liệu\/giấy xác nhận đã được xử lý và phát hành\./)).toBeVisible();
  await expect(await findRow(page, 'office1', '/office/requests', sent.request)).toContainText(/Đã phát hành|Đã hoàn tất/i);
  expect(await notificationsOf(sent.parent.email)).toMatch(/đã được phát hành/);
});

test(title('TC_ADR_79'), async ({ page }) => {
  const sent = await sentDocument(FINISHED_PROGRAMME);
  const window = await openReview(page, sent.request);
  const direct = window.getByRole('button', { name: /BGH ký duyệt \(Không cấp trực tiếp\)/ });
  await expect(direct).toBeVisible();
  if (await direct.isEnabled()) {
    differsFromWorkbook('The locked option can be pressed, but only shows why it is locked.');
    await direct.click();
    await expect(message(page, 'Loại văn bản này thuộc thẩm quyền của Ban Giám Hiệu. Giáo vụ vui lòng trình BGH ký duyệt.')).toBeVisible();
  }
  await expect(page.locator('#document-issue-date')).toHaveCount(0);
  for (const choice of ['Tải tệp & Trình BGH', 'Yêu cầu phụ huynh bổ sung', 'Từ chối tiếp nhận']) await expect(window.getByRole('button', { name: choice })).toBeEnabled();
});

test(title('TC_ADR_80'), async ({ page }) => {
  const sent = await sentOther();
  const window = await openReview(page, sent.request);
  await window.getByRole('button', { name: 'Phản hồi & Hoàn tất trực tiếp' }).click();
  await textOf(window).fill('');
  await pressButton(window.getByRole('button', { name: 'Gửi phản hồi & Hoàn tất' }));
  await expect(message(page, 'Vui lòng nhập ghi chú phản hồi (tối thiểu 5 ký tự) hoặc đính kèm tệp kết quả.')).toBeVisible();
  expect(await statusOf(sent.parent.email, sent.request)).toBe('Submitted');
});

test(title('TC_ADR_54'), async ({ page }) => {
  const sent = await openDirectIssue(page);
  await issue(sent.window);
  await expect(message(page, 'Vui lòng tải lên tệp văn bản đã xác nhận/đóng dấu (PDF hoặc Ảnh) để phát hành trực tiếp.')).toBeVisible();
  expect(await statusOf(sent.parent.email, sent.request)).toBe('Submitted');
});

for (const wrong of [
  { id: 'TC_ADR_55', date: addDays(SCHOOL_DAY, 1), serverText: 'tương lai' },
  { id: 'TC_ADR_56', date: addDays(SCHOOL_DAY, -1), serverText: 'trước ngày phụ huynh nộp đơn' },
]) {
  test(title(wrong.id), async ({ page }) => {
    const sent = await openDirectIssue(page);
    await upload(page, sent.window, signedFile);
    differsFromWorkbook('The date box refuses the day itself, so the message of the case cannot come up; the server refuses the date too.');
    await expectDateBoxRefusesRange(page, 'document-issue-date', shown(wrong.date), /^Ngày /);
    const office = await apiAs('office1');
    const documentFileUrl = await uploadRequestFile(office);
    const answer = await office.post(`/api/requests/${sent.request.id}/direct-issue`, { data: { certificateNumber: '15/XN-THKT', documentFileUrl, issuedDate: wrong.date, staffNotes: 'Cấp trực tiếp' } });
    expect(answer.ok()).toBeFalsy();
    expect(await answer.text()).toContain(wrong.serverText);
  });
}

test(title('TC_ADR_58'), async ({ page }) => {
  const sent = await documentAtBoard();
  await decide('document', sent.request.id, 'approve');
  const own = await openOwnRequest(page, sent.parent.email, sent.request);
  const waiting = page.waitForEvent('download');
  await own.getByRole('button', { name: /Tải (văn bản|về|xuống)/ }).first().click();
  const download = await waiting;
  differsFromWorkbook("The file is saved without the message 'Đã tải văn bản chính thức thành công!'.");
  const content = readFileSync(await download.path());
  expect(content.subarray(0, 4).toString(), 'a PDF').toBe('%PDF');
  expect(content.length).toBeGreaterThan(0);
});

// ---- Lists, other requests and access ----

test(title('TC_ADR_60'), async ({ page }) => {
  const parent = await createParent({ classId: CLASS_1B });
  await sendDocumentRequest(parent.email, parent.code);
  await sendOtherRequest(parent.email, parent.code);
  await sendTransferRequest(parent.email, parent.code, (await targetClass()).id);
  await login(page, parent.email);
  await page.goto('/parent/requests');
  await expect(page.locator('.request-card-hover')).toHaveCount(3);
  for (const kind of ['Chuyển Lớp', 'Cấp Giấy Tờ', 'Loại Đơn Khác']) {
    const typeTab = page.locator('main').getByRole('button', { name: kind, exact: true }).last();
    await expect(typeTab, `the list can be narrowed to '${kind}'`).toBeVisible();
    await typeTab.click();
    await expect(page.locator('.request-card-hover'), kind).toHaveCount(1);
    await expect(page.locator('.request-card-hover')).toContainText(kind);
  }
});

test(title('TC_ADR_61'), async ({ page }) => {
  const sent = await sentOther();
  await login(page, 'parent2');
  await page.goto('/parent/requests');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('main')).toContainText('Danh sách đơn đã gửi');
  await expect(page.locator('main')).not.toContainText(sent.request.requestNumber);
});

test(title('TC_ADR_63'), async ({ page }) => {
  await login(page, 'office1');
  for (const entry of await sideMenu(page)) expect(entry).not.toContain('Phê duyệt đơn cấp trường');
  await expectNoAccess(page, '/board/requests');
});

test(title('TC_ADR_65'), async ({ page }) => {
  const sent = await sentOther();
  const window = await openRejection(page, sent.request);
  await expectNotSent(page, textOf(window), () => confirmRejection(window), 'Vui lòng nhập lý do từ chối (tối thiểu 5 ký tự).');
  expect(await statusOf(sent.parent.email, sent.request)).toBe('Submitted');
});

test(title('TC_ADR_66'), async ({ page }) => {
  const sent = await sentOther();
  const window = await openRejection(page, sent.request);
  await textOf(window).fill('a'.repeat(1100));
  await confirmRejection(window);
  await expect(message(page, /ký tự/), 'a message about the length, as the bug note of the case expects').toBeVisible();
  expect(await statusOf(sent.parent.email, sent.request)).toBe('Submitted');
});

test(title('TC_ADR_67'), async ({ page }) => {
  const sent = await sentOther();
  const window = await openRejection(page, sent.request);
  await textOf(window).fill('<b>Từ chối</b> yêu cầu test');
  await confirmRejection(window);
  await expect(message(page, "Lý do từ chối không được chứa thẻ HTML hoặc ký tự '<', '>'.")).toBeVisible();
  expect(await statusOf(sent.parent.email, sent.request)).toBe('Submitted');
});

test(title('TC_ADR_68'), async ({ page }) => {
  const sent = await sentOther();
  const window = await openRejection(page, sent.request);
  await textOf(window).fill('Nhà trường không có dịch vụ này');
  await confirmRejection(window);
  await expect(message(page, 'Yêu cầu không được phê duyệt.')).toBeVisible();
  const own = await openOwnRequest(page, sent.parent.email, sent.request);
  await expect(own).toContainText('Nhà trường không có dịch vụ này');
});

test(title('TC_ADR_71'), async ({ page }) => {
  const sent = await sentOther();
  const office = await apiAs('office1');
  await dataOf(await office.post(`/api/requests/${sent.request.id}/staff-reject`, { data: { reason: 'Nhà trường không có dịch vụ này' } }));
  const own = await openOwnRequest(page, sent.parent.email, sent.request);
  await own.getByTitle('Xem toàn bộ lịch sử tiến trình xử lý đơn này').click();
  const window = page.getByRole('dialog').filter({ hasText: 'Lịch sử tiến trình xử lý' });
  await expect(window).toContainText('Phụ huynh đã gửi đơn');
  await expect(window).toContainText(/[Tt]ừ chối/);
  await expect(window).toContainText('Thực hiện:');
});
