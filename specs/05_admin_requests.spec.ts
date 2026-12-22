// Jira SSAWP-43 … SSAWP-51  (TC_ADR_06, _08, _21, _22, _31 … _35): class-transfer and document requests.
// Most steps in the Jira cases call the API through Swagger; the scripts do the same (request context, not Swagger UI).
import { test, expect } from '../lib/fixtures';
import { chooseOption, login, note, toasts } from '../lib/ui';
import { apiAs } from '../lib/api';
import { addDays, childId, createDocumentRequest, createTransferRequest, endorseDocument, fileBuffer, notificationsOf, today, uploadRequestFile } from '../lib/data';

/** Unique per run: only one open document request per student and type is allowed (PR #28). */
const RUN = Date.now().toString(36);
const docType = (tc: string) => `Giấy xác nhận học sinh đang theo học (${tc} ${RUN})`;

/** Board page: finds the card of `requestNumber` (cards are plain divs) and opens "Phê duyệt / Từ chối". */
async function openDecision(page: import('@playwright/test').Page, requestNumber: string) {
  const card = page.getByText(requestNumber).first().locator('xpath=ancestor::div[.//button[contains(., "Phê duyệt / Từ chối")]][1]');
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: /Phê duyệt \/ Từ chối/ }).click();
}

test('TC_ADR_06 [SSAWP-43] class-transfer request for a student without a class', async () => {
  // Needs a class-less student linked to parent1. Parents no longer send link requests (OVR-02, SSAWP-116) and Office
  // Staff linking a guardian record (UC-10) is not built yet (SSAWP-126), so there is no supported way to set this up.
  test.skip(true, 'blocked: no way to link a class-less student to parent1 until UC-10 Link or Unlink Guardian is built (SSAWP-126)');
});

test('TC_ADR_08 [SSAWP-44] upload an attachment larger than 15 MB', async () => {
  note(test, 'expected', 'Jira gives no expected result; inferred: upload refused (4xx)');
  const parent = await apiAs('parent1');
  const res = await parent.post('/api/requests/upload-attachment', {
    multipart: { file: { name: 'ho_so_scan.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(16 * 1024 * 1024, 0x25) } },
  });
  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
});

// Office Staff give the day a transfer takes effect when they endorse it (not in the past): a week from the school day
const EFFECTIVE_DATE = () => addDays(today(), 7);

// The statuses of a request that is finished: a student may have only one class transfer that is not (MSG09)
const FINISHED_STATUSES = ['Completed', 'Rejected', 'Cancelled'];

type ActiveClass = { id: number; className: string; grade: number; capacity: number; enrolledCount: number; status: string };

/**
 * A child of parent1 with no open class transfer, and another class of the child's grade to move to (with at least
 * `minimumEnrolment` students). The demo data gives some children an open transfer, so the test picks one without.
 */
async function transferCase(minimumEnrolment = 0): Promise<{ code: string; target: ActiveClass } | null> {
  const office = await apiAs('office1');
  const parent = await apiAs('parent1');
  const requests = ((await (await parent.get('/api/requests/my-requests')).json()).data ?? []) as { requestType: string; status: string; studentCode: string }[];
  const busy = new Set<string>();
  for (const request of requests) {
    if (request.requestType === 'ClassTransfer' && !FINISHED_STATUSES.includes(request.status)) busy.add(request.studentCode);
  }
  const year = (await (await office.get('/api/classes/school-years/active')).json()).data;
  const children = ((await (await parent.get('/api/guardians/my-children')).json()).data ?? []) as { studentCode: string; className?: string | null }[];
  for (const child of children) {
    if (busy.has(child.studentCode) || !child.className) continue;
    const grade = Number(child.className.charAt(0));
    const classes = ((await (await office.get(`/api/classes?schoolYearId=${year.id}&grade=${grade}`)).json()).data ?? []) as ActiveClass[];
    const target = classes.find((c) => c.className !== child.className && c.enrolledCount >= minimumEnrolment);
    if (target) return { code: child.studentCode, target };
  }
  return null;
}

// BR-37 accepts a class capacity of 26 to 39 only, so a class is made "full" by lowering its capacity to its current
// enrolment; this needs a class with at least this many students.
const SMALLEST_ALLOWED_CAPACITY = 26;

test('TC_ADR_21 [SSAWP-45] endorse a transfer whose target class is full', async () => {
  note(test, 'expected', 'Jira gives no expected result; inferred: the transfer to the full class is refused (at submission or endorsement)');
  note(test, 'method', 'API; the full class is a class of the child\'s grade with its capacity lowered to its enrolment, restored afterwards');
  const office = await apiAs('office1');
  const parent = await apiAs('parent1');
  // A child of parent1 without an open transfer, and another class of its grade with enough students to be made full
  const found = await transferCase(SMALLEST_ALLOWED_CAPACITY);
  test.skip(found === null, 'no child of parent1 without an open transfer has a class of its grade that can be made full');
  const target = found!.target;
  const studentId = await childId(parent, found!.code);
  const originalCapacity = target.capacity as number;
  const fill = await office.put(`/api/classes/${target.id}`, { data: { className: target.className, grade: target.grade, capacity: target.enrolledCount, status: target.status } });
  expect(fill.status(), await fill.text()).toBe(200);
  try {
    const submitted = await parent.post('/api/requests/class-transfer', { data: { studentId, targetClassId: target.id, transferReason: 'Gia đình chuyển nơi ở' } });
    if (submitted.status() >= 400) {
      // BR-37 is already checked when the parent submits, so the request never reaches the endorse step
      const body = JSON.stringify(await submitted.json());
      expect(submitted.status()).toBeLessThan(500);
      expect(body).toContain('đã đủ sĩ số');
      note(test, 'deviation', 'refused at submission (BR-37), not at endorsement');
      return;
    }
    const requestNumber = (await submitted.json()).data as string;
    const mine = (await (await parent.get('/api/requests/my-requests')).json()).data as any[];
    const request = mine.find((r) => r.requestNumber === requestNumber);
    const endorse = await office.post(`/api/requests/${request.id}/endorse-transfer`, { data: { staffRecommendation: 'Đề xuất chuyển', effectiveDate: EFFECTIVE_DATE() } });
    expect(endorse.status()).toBeGreaterThanOrEqual(400);
    expect(endorse.status()).toBeLessThan(500);
  } finally {
    await office.put(`/api/classes/${target.id}`, { data: { className: target.className, grade: target.grade, capacity: originalCapacity, status: target.status } });
  }
});

test('TC_ADR_22 [SSAWP-46] endorse a transfer that is already with the School Board', async () => {
  note(test, 'expected', 'Jira gives no expected result; inferred: refused (4xx) because status is UnderReview');
  const office = await apiAs('office1');
  const found = await transferCase();
  test.skip(found === null, 'no child of parent1 without an open transfer has another class of its grade');
  const t = await createTransferRequest(found!.code, found!.target.id);
  expect(t.status).toBeLessThan(300);
  const endorsed = await office.post(`/api/requests/${t.id}/endorse-transfer`, { data: { staffRecommendation: 'Đề xuất chuyển', effectiveDate: EFFECTIVE_DATE() } });
  expect(endorsed.status(), await endorsed.text()).toBe(200);
  const again = await office.post(`/api/requests/${t.id}/endorse-transfer`, { data: { staffRecommendation: 'Gửi lại', effectiveDate: EFFECTIVE_DATE() } });
  expect(again.status()).toBeGreaterThanOrEqual(400);
  expect(again.status()).toBeLessThan(500);
});

test('TC_ADR_31 [SSAWP-47] endorse a document without the document file', async () => {
  // UC-41: the Office Staff must attach the document file (PDF / image) for the School Board to review and sign; a typed draft is no longer accepted.
  note(test, 'expected', 'inferred: refused with MSG01 (file required); accepted once the file is uploaded');
  note(test, 'method', 'API only: the Jira steps use the UI dialog, which is not driven');
  const office = await apiAs('office1');
  const d = await createDocumentRequest('HS001', 'Nộp hồ sơ bảo hiểm', docType('TC_ADR_31'));
  const refused = await office.post(`/api/requests/${d.id}/endorse-document`, { data: { staffEndorsement: 'Đủ điều kiện cấp giấy', documentContentDraft: '' } });
  expect(refused.status()).toBe(400);
  expect(await refused.text()).toContain('tải lên tệp văn bản');
  const res = await endorseDocument(office, d.id);
  expect(res.status(), await res.text()).toBe(200);
});

test('TC_ADR_32 [SSAWP-48] endorse a document without staff opinion', async () => {
  // UC-41: the staff opinion is required (at least 5 characters).
  note(test, 'expected', 'inferred: refused with MSG01 when the opinion is empty or shorter than 5 characters'); note(test, 'method', 'API');
  const office = await apiAs('office1');
  const d = await createDocumentRequest('HS001', 'Nộp hồ sơ bảo hiểm', docType('TC_ADR_32'));
  for (const staffEndorsement of ['', 'ok']) {
    const res = await endorseDocument(office, d.id, { staffEndorsement });
    expect(res.status(), await res.text()).toBe(400);
    expect(await res.text()).toContain('tối thiểu 5 ký tự');
  }
});

test('TC_ADR_33 [SSAWP-49] School Board approves, signs and issues the document', async ({ page }) => {
  note(test, 'method', 'the Board uploads the signed file in the decision dialog (required before a document is issued)');
  const office = await apiAs('office1');
  const d = await createDocumentRequest('HS001', 'Nộp hồ sơ bảo hiểm', docType('TC_ADR_33'));
  expect((await endorseDocument(office, d.id)).status()).toBe(200);
  await login(page, 'board1');
  await page.goto('/board/requests');
  await chooseOption(page, page.getByRole('combobox', { name: /Tất cả loại đề xuất/ }), 'Đề xuất Cấp giấy tờ');
  await page.getByPlaceholder('Tìm theo tên học sinh, mã đơn, phụ huynh...').fill(d.requestNumber);
  await openDecision(page, d.requestNumber);
  await expect(page.locator('body')).toContainText('TẢI VỀ ĐỂ KÝ SỐ');                     // the file Office Staff sent up
  await page.getByRole('radio', { name: 'PHÊ DUYỆT', exact: true }).check();
  await page.locator('input[type="file"]').last().setInputFiles({ name: 'van_ban_da_ky.pdf', mimeType: 'application/pdf', buffer: fileBuffer('van_ban_da_ky.pdf', 2048) });
  await expect(page.locator('body')).toContainText('van_ban_da_ky.pdf');
  await page.getByRole('button', { name: 'Xác nhận Phê duyệt' }).click();
  expect(await toasts(page)).toContain('Đã phê duyệt và phát hành văn bản chính thức!');
  const parent = await apiAs('parent1');
  const info = JSON.stringify(await (await parent.get(`/api/requests/${d.id}`)).json());
  expect(info).toMatch(/SAWP-20[0-9]{2}-[0-9A-F]{6}/);                                        // certificate number
  expect(await notificationsOf('parent1')).toContain('Tài liệu / Giấy xác nhận đã được phát hành'); // MSG36
});

test('TC_ADR_34 [SSAWP-50] parent downloads the issued document', async () => {
  note(test, 'expected', 'Jira gives no expected result; inferred: download returns a non-empty file'); note(test, 'method', 'API download (button "Tải văn bản điện tử" not clicked); document issued through the board-decision API with a signed file');
  const office = await apiAs('office1');
  const board = await apiAs('board1');
  const d = await createDocumentRequest('HS001', 'Nộp hồ sơ bảo hiểm', docType('TC_ADR_34'));
  await endorseDocument(office, d.id);
  // A document is issued only with the signed file the Board uploads
  const signedDocumentUrl = await uploadRequestFile(office, 'van_ban_da_ky.pdf');
  const decision = await board.post(`/api/requests/${d.id}/board-decision`, { data: { isApproved: true, decisionNotes: 'Đồng ý', signedDocumentUrl } });
  expect(decision.status(), await decision.text()).toBe(200);
  const parent = await apiAs('parent1');
  const res = await parent.get(`/api/requests/${d.id}/download-document`);
  expect(res.status()).toBe(200);
  expect((await res.body()).length).toBeGreaterThan(100);
});

test('TC_ADR_35 [SSAWP-51] School Board rejects a document request', async ({ page }) => {
  note(test, 'expected', 'Jira gives no expected result; inferred: request becomes Rejected and keeps the reason');
  const office = await apiAs('office1');
  const d = await createDocumentRequest('HS001', 'Nộp cho cơ quan công tác', docType('TC_ADR_35'));
  await endorseDocument(office, d.id);
  const reason = 'Loại giấy tờ không phù hợp mục đích sử dụng, đề nghị chọn Giấy xác nhận học sinh đang theo học';
  await login(page, 'board1');
  await page.goto('/board/requests');
  await page.getByPlaceholder('Tìm theo tên học sinh, mã đơn, phụ huynh...').fill(d.requestNumber);
  await openDecision(page, d.requestNumber);
  await page.getByRole('radio', { name: 'TỪ CHỐI', exact: true }).check();
  await page.locator('textarea').fill(reason);
  await page.getByRole('button', { name: 'Xác nhận Từ chối' }).click();
  expect(await toasts(page)).toContain('Đã từ chối đơn yêu cầu');
  const parent = await apiAs('parent1');
  const info = JSON.stringify(await (await parent.get(`/api/requests/${d.id}`)).json());
  expect(info).toMatch(/Rejected|"status":3/);
  expect(info).toContain('Loại giấy tờ không phù hợp');
});
