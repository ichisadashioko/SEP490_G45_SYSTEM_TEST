// Workbook sheet "School Board Feature" (12_school_board_feature.md): menu, read-only pages, the approval page with its tabs
// and filters, and the audit log. The requests a case needs are created through the API.
import type { Page } from '@playwright/test';
import { downloadedBytes } from '../lib/downloads';
import { addDays } from '../lib/data';
import { expect, test } from '../lib/fixtures';
import { chooseOption, login, note, showLargestPage } from '../lib/ui';
import { BEFORE_CUTOFF, SCHOOL_DAY, bodyRows, differsFromWorkbook, expectNoAccess, message, setSchoolClock, sideMenu, title } from './cases';
import { CLASS_1A, CLASS_1B, createParent, decide, forwardToBoard, makeRoom, sendDocumentRequest, sendTransferRequest, type NewRequest } from './people';

test.describe.configure({ timeout: 60_000 });

let waitingTransfer: NewRequest;
let waitingDocument: NewRequest;
let issuedDocument: NewRequest;
let rejectedDocument: NewRequest;
let child: Awaited<ReturnType<typeof createParent>>;

test.beforeAll(async () => {
  await setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF);
  child = await createParent({ classId: CLASS_1A });
  await makeRoom(CLASS_1B);
  waitingTransfer = await sendTransferRequest(child.email, child.code, CLASS_1B);
  await forwardToBoard('transfer', waitingTransfer.id, addDays(SCHOOL_DAY, 7));
  waitingDocument = await sendDocumentRequest(child.email, child.code);
  await forwardToBoard('document', waitingDocument.id);
  issuedDocument = await sendDocumentRequest(child.email, child.code);
  await forwardToBoard('document', issuedDocument.id);
  await decide('document', issuedDocument.id, 'approve');
  rejectedDocument = await sendDocumentRequest(child.email, child.code);
  await forwardToBoard('document', rejectedDocument.id);
  await decide('document', rejectedDocument.id, 'reject');
});
test.beforeEach(() => note(test, 'deviation', 'The proposals of the case are created and forwarded through the API.'));

const TABS = ['Chờ BGH duyệt', 'Đã trả Giáo vụ sửa', 'Đã phê duyệt', 'Đã từ chối', 'Tất cả hồ sơ'];
const tab = (page: Page, name: string) => page.locator('button[aria-pressed]').filter({ hasText: name });
const cards = (page: Page) => page.locator('.request-card-hover');
const search = (page: Page) => page.getByPlaceholder('Tìm theo tên học sinh, mã đơn, phụ huynh...');
const typeFilter = (page: Page) => page.getByRole('combobox').filter({ hasText: /loại đề xuất|Đề xuất Chuyển lớp|Đề xuất Cấp giấy tờ|Loại đơn khác/ });

async function openApprovals(page: Page) {
  await login(page, 'board1');
  await page.goto('/board/requests');
  await expect(cards(page).first()).toBeVisible();
}
/** The number in the badge of a tab. */
async function badgeOf(page: Page, name: string): Promise<number> {
  return Number(await tab(page, name).locator('span').last().innerText());
}
/** Opens a tab and checks that it lists as many proposals as its badge says, all with the status. */
async function expectTabLists(page: Page, name: string, status: string | null) {
  await tab(page, name).click();
  await expect(tab(page, name)).toHaveAttribute('aria-pressed', 'true');
  await expect(cards(page).first()).toBeVisible();
  await showLargestPage(page);
  const total = await badgeOf(page, name);
  expect(total, 'fits on the largest page').toBeLessThanOrEqual(50);
  await expect(cards(page)).toHaveCount(total);
  if (status !== null) {
    for (const card of await cards(page).all()) await expect(card).toContainText(status);
  }
}

test(title('TC_SBD_01'), async ({ page }) => {
  await login(page, 'board1');
  const entries = await sideMenu(page);
  expect(entries).toEqual([
    'Tổng quan', 'Báo cáo suất ăn Bếp', 'Tổng hợp & Chốt suất', 'Danh sách nhận suất', 'Nhật ký biến động', 'Báo cáo thống kê',
    'Ban giám hiệu', 'Hồ sơ học sinh', 'Lớp học & Xếp lớp', 'Phê duyệt đơn cấp trường', 'Duyệt đơn xin nghỉ', 'Theo dõi chuyên cần',
    'Sổ liên lạc lớp', 'Danh sách bán trú', 'Báo cáo bán trú', 'Danh sách nhân sự', 'Nhật ký hệ thống', 'Phát thông báo trường',
  ]);
});

test(title('TC_SBD_02'), async ({ page }) => {
  await login(page, 'board1');
  await page.goto('/students');
  await expect(bodyRows(page).first()).toBeVisible();
  const editControls = page.locator('main').getByRole('button', { name: /Thêm|Nhập|Sửa|Xóa/ }).or(page.locator('main').getByRole('link', { name: /Thêm|Nhập|Sửa|Xóa/ }));
  await expect(editControls).toHaveCount(0);
});

const PAGES_OF_OTHER_ROLES = [{ id: 'TC_SBD_03', address: '/office/requests' }, { id: 'TC_SBD_18', address: '/office/calendar' }];
for (const other of PAGES_OF_OTHER_ROLES) {
  test(title(other.id), async ({ page }) => {
    await login(page, 'board1');
    await expectNoAccess(page, other.address);
  });
}

test(title('TC_SBD_04'), async ({ page }) => {
  await openApprovals(page);
  const counters = [
    { counter: 'ĐƠN CHỜ BGH DUYỆT', tab: 'Chờ BGH duyệt' }, { counter: 'ĐÃ PHÊ DUYỆT', tab: 'Đã phê duyệt' },
    { counter: 'ĐÃ TỪ CHỐI', tab: 'Đã từ chối' }, { counter: 'TỔNG SỐ HỒ SƠ', tab: 'Tất cả hồ sơ' },
  ];
  for (const pair of counters) {
    const block = page.locator('main').getByText(pair.counter, { exact: true }).locator('..');
    await expect(block, pair.counter).toContainText(String(await badgeOf(page, pair.tab)));
  }
  let sum = 0;
  for (const name of TABS.slice(0, 4)) sum += await badgeOf(page, name);
  expect(sum).toBe(await badgeOf(page, 'Tất cả hồ sơ'));
});

test(title('TC_SBD_05'), async ({ page }) => {
  await openApprovals(page);
  await expectTabLists(page, 'Đã phê duyệt', 'Ban Giám Hiệu đã phê duyệt');
});
test(title('TC_SBD_06'), async ({ page }) => {
  await openApprovals(page);
  await expectTabLists(page, 'Đã từ chối', 'Ban Giám Hiệu đã từ chối');
});
test(title('TC_SBD_07'), async ({ page }) => {
  await openApprovals(page);
  await expectTabLists(page, 'Tất cả hồ sơ', null);
});

const TYPE_FILTERS = [
  { id: 'TC_SBD_08', option: 'Đề xuất Chuyển lớp', badge: 'Đề xuất Chuyển Lớp' },
  { id: 'TC_SBD_09', option: 'Đề xuất Cấp giấy tờ', badge: 'Đề xuất Cấp Giấy Tờ' },
];
for (const filter of TYPE_FILTERS) {
  test(title(filter.id), async ({ page }) => {
    await openApprovals(page);
    const totalBefore = await badgeOf(page, 'Tất cả hồ sơ');
    await chooseOption(page, typeFilter(page), filter.option);
    const otherBadge = filter.badge === 'Đề xuất Chuyển Lớp' ? /Đề xuất Cấp Giấy Tờ/i : /Đề xuất Chuyển Lớp/;
    await expect(cards(page).filter({ hasText: otherBadge })).toHaveCount(0);
    await expect(cards(page).first()).toBeVisible();
    for (const card of await cards(page).all()) await expect(card).toContainText(new RegExp(filter.badge, 'i'));
    expect(await badgeOf(page, 'Tất cả hồ sơ'), 'the counters keep the totals').toBe(totalBefore);
  });
}

test(title('TC_SBD_10'), async ({ page }) => {
  await openApprovals(page);
  await tab(page, 'Tất cả hồ sơ').click();
  for (const keyword of [waitingTransfer.requestNumber, child.name, child.guardianName]) {
    await test.step(keyword, async () => {
      await search(page).fill(keyword);
      await expect(cards(page).filter({ hasText: waitingTransfer.requestNumber })).toBeVisible();
      await expect(cards(page).filter({ hasNotText: keyword })).toHaveCount(0);
    });
  }
});

test(title('TC_SBD_11'), async ({ page }) => {
  await openApprovals(page);
  await tab(page, 'Tất cả hồ sơ').click();
  await search(page).fill('ZZZ-NO-MATCH');
  await expect(page.getByText('Không tìm thấy hồ sơ nào phù hợp')).toBeVisible();
  await expect(page.getByText('Hãy thay đổi bộ lọc tìm kiếm hoặc trạng thái để xem các đơn khác.')).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
});

test(title('TC_SBD_12'), async ({ page }) => {
  await openApprovals(page);
  const card = cards(page).filter({ hasText: waitingTransfer.requestNumber });
  differsFromWorkbook("A waiting proposal is opened with 'Phê duyệt / Từ chối'; the window's headings are 'HỌC SINH ĐỀ NGHỊ', 'LỘ TRÌNH CHUYỂN LỚP' and 'QUYẾT ĐỊNH CỦA BAN GIÁM HIỆU'.");
  await expect(card).toContainText('HỌC SINH:');
  await expect(card).toContainText('LỘ TRÌNH CHUYỂN:');
  await card.getByRole('button', { name: 'Phê duyệt / Từ chối' }).click();
  const dialog = page.getByRole('dialog').last();
  for (const text of ['HỌC SINH ĐỀ NGHỊ:', child.name, 'LỘ TRÌNH CHUYỂN LỚP:', '1A', '1B', 'Gia đình chuyển nơi ở gần lớp mới.', 'Đủ điều kiện chuyển lớp.', 'QUYẾT ĐỊNH CỦA BAN GIÁM HIỆU:']) {
    await expect(dialog, text).toContainText(text);
  }
});

test(title('TC_SBD_13'), async ({ page }) => {
  await openApprovals(page);
  await tab(page, 'Đã phê duyệt').click();
  await search(page).fill(issuedDocument.requestNumber);
  const downloading = page.waitForEvent('download');
  await cards(page).filter({ hasText: issuedDocument.requestNumber }).getByRole('button', { name: 'Tải văn bản chính thức' }).click();
  expect((await downloadedBytes(await downloading)).length).toBeGreaterThan(0);
  differsFromWorkbook("The file is saved without the message 'Đã tải văn bản chính thức thành công!'.");
});

test(title('TC_SBD_14'), async ({ page }) => {
  await openApprovals(page);
  await tab(page, 'Tất cả hồ sơ').click();
  await search(page).fill(rejectedDocument.requestNumber);
  const card = cards(page).filter({ hasText: rejectedDocument.requestNumber });
  await expect(card).toBeVisible();
  await expect(card.getByRole('button', { name: 'Tải văn bản chính thức' })).toHaveCount(0);
});

test(title('TC_SBD_21'), async ({ page }) => {
  await openApprovals(page);
  await search(page).fill(waitingTransfer.requestNumber);
  await cards(page).filter({ hasText: waitingTransfer.requestNumber }).getByRole('button', { name: 'Phê duyệt / Từ chối' }).click();
  const dialog = page.getByRole('dialog').last();
  await expect(dialog.getByText('YÊU CẦU GIÁO VỤ TRÌNH LẠI'), 'a transfer cannot be returned to the Office').toHaveCount(0);
  await dialog.locator('input[name="decision"]').first().check({ force: true });
  const effectiveDate = addDays(SCHOOL_DAY, 8).split('-').reverse().join('/');
  await dialog.locator('#board-effective-date').fill(effectiveDate);
  await dialog.locator('textarea').first().fill('Đồng ý chuyển lớp.');
  await dialog.getByRole('button', { name: 'Xác nhận Phê duyệt' }).click();
  await expect(dialog).toBeHidden();
  await tab(page, 'Đã phê duyệt').click();
  const card = cards(page).filter({ hasText: waitingTransfer.requestNumber });
  await expect(card).toContainText('Ban Giám Hiệu đã phê duyệt');
  await card.getByRole('button', { name: 'Xem chi tiết' }).click();
  await expect(page.getByRole('dialog').last()).toContainText(effectiveDate);
});

test(title('TC_SBD_15'), async ({ page }) => {
  await login(page, 'board1');
  await page.goto('/system/audit-logs');
  await expect(bodyRows(page).first()).toBeVisible();
  await page.getByPlaceholder('Tìm theo tên người thực hiện, nội dung...').fill('hieutruong');
  await page.locator('form').getByRole('button', { name: /Tìm|Lọc/ }).last().click();
  await expect(bodyRows(page).filter({ hasNotText: 'hieutruong@sawp.edu.vn' })).toHaveCount(0);
  await expect(bodyRows(page).first()).toBeVisible();
  const actionFilter = page.getByRole('combobox', { name: 'Lọc theo hành động' });
  await chooseOption(page, actionFilter, 'Đơn hành chính');
  await expect(bodyRows(page).first()).toContainText('Đơn');
  differsFromWorkbook("The old and new values open with the button 'Xem chi tiết', not with a click on the row.");
  await bodyRows(page).first().getByRole('button', { name: 'Xem chi tiết' }).click();
  await expect(page.getByRole('dialog').last()).toContainText('Nội dung thực hiện / Giá trị mới');
});

test(title('TC_SBD_19'), async ({ page }) => {
  await login(page, 'board1');
  await page.goto('/contact-book');
  await expect(page.getByRole('region', { name: /Bảng tin lớp/ })).toBeVisible();
  await expect(page.locator('main').getByRole('button', { name: /Đăng bài|Ghim|Gỡ ghim|Xóa|Gửi/ })).toHaveCount(0);
  await expect(page.locator('main textarea')).toHaveCount(0);
});

test(title('TC_SBD_20'), async ({ page }) => {
  await login(page, 'board1');
  for (const pageTab of ['summary', 'students', 'logs', 'report']) {
    await page.goto(`/service/headcount?tab=${pageTab}`);
    await expect(page.locator('main table').first()).toBeAttached();
    for (const control of ['Cấu hình ngày', 'Chốt Suất', 'Mở khóa ngày', 'Khôi phục suất']) {
      await expect(page.locator('main').getByRole('button', { name: control, exact: true }), `${pageTab}: ${control}`).toHaveCount(0);
    }
  }
});

test(title('TC_SBD_16'), async ({ page }) => {
  await login(page, 'board1');
  await page.goto('/staff');
  await expect(bodyRows(page).first()).toBeVisible();
  await page.getByPlaceholder('Tìm theo tên, mã NV, phòng ban, SĐT, email...').fill('GV001');
  await page.keyboard.press('Enter');
  await expect(bodyRows(page)).toHaveCount(1);
  await expect(page.locator('main').getByRole('button', { name: /Thêm|Tạo|Nhập|Sửa|Xóa/ })).toHaveCount(0);
});

test(title('TC_SBD_17'), async ({ page }) => {
  await login(page, 'board1');
  await page.goto('/notifications/broadcast');
  await page.locator('form label', { hasText: 'Đối tượng nhận' }).getByRole('combobox').click();
  await expect(page.getByRole('option')).toHaveText([/^Toàn trường/, /^Theo vai trò/, /^Theo khối lớp/, /^Theo lớp học cụ thể/]);
});
