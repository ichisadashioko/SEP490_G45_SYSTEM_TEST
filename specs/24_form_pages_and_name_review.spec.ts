// Jira SSAWP-589 (UI guideline follow-up) – form pages and safe popups, OVR-18 (a student is created without a class),
// OVR-17 option (the student import re-cases names for review).
//  - Large forms are pages: create student, student import, class import, staff import, student detail.
//  - A popup never closes on a click outside it, and asks before throwing away typed input (Esc, X, "Quay lại").
//  - On a phone (below 640 px) a popup fills the screen: its close button stays on screen and its body scrolls, so the
//    last button is reachable (MODAL_03, the change password popup of the profile).
//  - The create-student form has no class field (OVR-18).
//  - "Tự động chuẩn hóa viết hoa họ tên": the import returns the file with re-cased names for review; nothing is saved.
import { downloadedBytes } from '../lib/downloads';
import { expect, test } from '../lib/fixtures';
import { rowMessages } from '../lib/import-groups';
import { expectNoSidewaysScroll, fillDate, login } from '../lib/ui';
import { buildXlsx, xlsxText, type XlsxCell } from '../lib/xlsx';

const run = Date.now().toString(36).slice(-5).toUpperCase();
const DISCARD_TEXT = 'Bạn đã nhập thông tin chưa lưu';

test('OVR18_01 the create-student form is a page without a class field [SSAWP-589] [OVR-18]', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Thêm học sinh mới/ }).first().click();

  await expect(page).toHaveURL(/\/students\/new$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Thêm hồ sơ học sinh mới' })).toBeVisible();
  await expect(page.getByText('Học sinh được xếp lớp sau khi tạo hồ sơ')).toBeVisible();
  // No class choice of any kind on the form
  await expect(page.getByLabel(/Lớp/)).toHaveCount(0);
  await expect(page.getByText(/Xếp vào lớp|Chọn lớp/)).toHaveCount(0);
});

test('MODAL_01 a page form asks before throwing away typed input [SSAWP-589]', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students/new');
  await page.getByLabel('Họ và tên (*)').fill('Nguyễn Văn Thử');

  // "Quay lại" asks first; "Tiếp tục chỉnh sửa" keeps the input
  await page.getByRole('button', { name: 'Quay lại' }).click();
  await expect(page.getByRole('alertdialog')).toContainText(DISCARD_TEXT);
  await page.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByLabel('Họ và tên (*)')).toHaveValue('Nguyễn Văn Thử');

  // Esc asks too; a second Esc cancels the question
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  // Leaving on purpose goes back to the list
  await page.getByRole('button', { name: 'Quay lại' }).click();
  await page.getByRole('button', { name: 'Bỏ thay đổi và thoát' }).click();
  await expect(page).toHaveURL(/\/students$/);
});

test('MODAL_02 a popup does not close on a click outside it and asks before discarding input [SSAWP-589]', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/classes');
  const openButton = page.getByRole('button', { name: /Năm học mới/ });
  test.skip(await openButton.count() === 0, 'The account cannot create a school year here');
  await openButton.first().click();
  const dialog = page.getByRole('dialog', { name: 'Khởi tạo Năm học mới' });
  await expect(dialog).toBeVisible();

  // A click on the dark area outside the box leaves the popup open
  await page.mouse.click(5, 5);
  await expect(dialog).toBeVisible();

  // With typed input, Esc asks first (the name of the year is read-only, so a date is typed)
  await fillDate(dialog.locator('#school-year-start'), '2099-09-01');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toContainText(DISCARD_TEXT);
  await page.getByRole('button', { name: 'Bỏ thay đổi và thoát' }).click();
  await expect(dialog).toHaveCount(0);
});

test('MODAL_03 on a phone a popup fills the screen and its last button can be reached [SSAWP-589]', async ({ page }) => {
  await login(page, 'parent1');
  await page.goto('/profile');

  // Phone tier: 360 x 640, and the 320 px reflow width
  for (const width of [360, 320]) {
    const screen = { width, height: 640 };
    await page.setViewportSize(screen);
    await page.getByRole('button', { name: 'Đổi mật khẩu tài khoản' }).click();
    const popup = page.locator('.modal-box');
    await expect(popup).toBeVisible();

    const box = await popup.boundingBox();
    expect(box, `popup at ${width} px`).not.toBeNull();
    if (box !== null) {
      expect(Math.round(box.x)).toBe(0);
      expect(Math.round(box.y)).toBe(0);
      expect(Math.round(box.width)).toBe(screen.width);
      expect(Math.round(box.height)).toBe(screen.height);
    }
    await expect(page.getByRole('button', { name: 'Đóng hộp thoại' })).toBeInViewport({ ratio: 1 });

    // The body scrolls inside the popup: the submit button comes fully on screen
    const submit = page.getByRole('button', { name: 'Cập nhật mật khẩu' });
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeInViewport({ ratio: 1 });
    // The button row wraps instead of pushing a button past the popup's edge
    const cancel = page.getByRole('button', { name: 'Hủy bỏ' });
    await expect(cancel).toBeInViewport({ ratio: 1 });
    const cancelBox = await cancel.boundingBox();
    const bodyBox = await page.locator('.modal-content-body').boundingBox();
    expect(cancelBox).not.toBeNull();
    expect(bodyBox).not.toBeNull();
    if (cancelBox !== null && bodyBox !== null) {
      // The popup body hides what sticks out, so the button must start inside it
      expect(cancelBox.x).toBeGreaterThanOrEqual(bodyBox.x);
    }
    await expectNoSidewaysScroll(page);

    await page.getByRole('button', { name: 'Đóng hộp thoại' }).click();
    await expect(popup).toHaveCount(0);
  }

  // A desktop keeps the centred popup of its own width
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('button', { name: 'Đổi mật khẩu tài khoản' }).click();
  const desktopBox = await page.locator('.modal-box').boundingBox();
  expect(desktopBox).not.toBeNull();
  if (desktopBox !== null) {
    expect(desktopBox.width).toBeLessThan(1280);
    expect(desktopBox.x).toBeGreaterThan(0);
  }
});

test('FORMPAGE_01 the student import opens as a page [SSAWP-589]', async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Nhập Excel/ }).click();
  await expect(page).toHaveURL(/\/students\/import$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Nhập danh sách học sinh từ Excel' })).toBeVisible();
});

const STUDENT_HEADER = ['Mã học sinh (*)', 'Họ và tên (*)', 'Ngày sinh (dd/MM/yyyy) (*)', 'Giới tính (Nam/Nữ) (*)', 'Họ tên phụ huynh (*)',
  'SĐT phụ huynh (10 số) (SĐT hoặc Email *)', 'Quan hệ (Bố/Mẹ/Người giám hộ) (*)', 'Email phụ huynh (SĐT hoặc Email *)', 'Địa chỉ thường trú (học sinh và phụ huynh) (*)'];

test('OVR17_OPT_01 the import option re-cases student and guardian names into a file for review [SSAWP-589] [OVR-17]', async ({ page }) => {
  const studentCode = `HSN${run}`;
  const row: XlsxCell[] = [studentCode, 'nguyễn văn an', '10/01/2020', 'Nam', 'TRẦN THỊ BÌNH', '0912345678', 'Mẹ',
    `n${run.toLowerCase()}@example.test`, 'Hà Nội'];

  await login(page, 'office1');
  await page.goto('/students/import');
  await page.getByRole('radio', { name: /Chỉ thêm mới/ }).check();
  await page.getByLabel(/Tự động chuẩn hóa viết hoa họ tên/).check();

  const downloadPromise = page.waitForEvent('download');
  await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles({
    name: `name_case_${run}.xlsx`, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: buildXlsx([STUDENT_HEADER, row]),
  });
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('Hoc_sinh_chuan_hoa_ho_ten.xlsx');
  const file = await downloadedBytes(download);
  await test.info().attach('name-case-review.xlsx', { body: file, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const text = xlsxText(file);
  expect(text).toContain('Nguyễn Văn An');
  expect(text).toContain('Trần Thị Bình');
  expect(text).toContain("từ 'nguyễn văn an' thành 'Nguyễn Văn An'");
  expect(text).toContain('Kết quả');

  // The next steps are shown, and no preview: nothing was checked for saving yet
  await expect(page.getByTestId('name-case-review-steps')).toContainText('Bỏ chọn');
  await expect(page.locator('table.data-table', { hasText: 'Hồ sơ phụ huynh' })).toHaveCount(0);

  // The reviewed file, imported again with the option off, passes the check (re-cased names are valid)
  await page.getByLabel(/Tự động chuẩn hóa viết hoa họ tên/).uncheck();
  await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles({
    name: 'Hoc_sinh_chuan_hoa_ho_ten.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: file,
  });
  const preview = page.locator('table.data-table', { hasText: 'Hồ sơ phụ huynh' });
  await expect(preview).toBeVisible();
  await expect(preview).toContainText('Nguyễn Văn An');
  await expect.poll(async () => (await rowMessages(page, studentCode)).filter((m) => !m.startsWith('[import-notes]')).length).toBe(0);
});
