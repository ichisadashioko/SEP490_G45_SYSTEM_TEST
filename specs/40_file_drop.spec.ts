// No Jira issue yet. The Excel imports take a file dragged onto their file box (shared FileDropZone), as well as a file
// chosen with the picker:
//   UC-21 class import (Office Staff, Draft school year), UC-10 student import (Office Staff),
//   staff account import (Administrator).
// A dropped file goes through the same checks as a chosen one: one file, .xlsx only; the student import still asks for
// the import mode first (OVR-13). Only previews are made: nothing is imported, so the spec passes on a used database.
// The class import needs a Draft school year: the spec creates its own through the API and deletes it at the end.
import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { login, note, toasts } from '../lib/ui';
import { apiAs } from '../lib/api';
import { buildXlsx, buildXlsxSheets } from '../lib/xlsx';

test.describe.configure({ mode: 'serial' });

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const run = Date.now().toString(36).toUpperCase();

let office: APIRequestContext;
let year: { id: number; yearName: string } | undefined;

interface DroppedFile {
  name: string;
  type: string;
  bytes: Buffer;
}

/**
 * Drags files onto a drop box as a browser does: dragenter, dragover, then drop, with the files in a DataTransfer made in
 * the page. Checks that the box is highlighted while a file is over it.
 */
async function dropFiles(page: Page, zone: Locator, files: DroppedFile[]) {
  const filesForPage = files.map((f) => ({ name: f.name, type: f.type, base64: f.bytes.toString('base64') }));
  const dataTransfer = await page.evaluateHandle((list) => {
    const transfer = new DataTransfer();
    for (const item of list) {
      const text = atob(item.base64);
      const bytes = new Uint8Array(text.length);
      for (let i = 0; i < text.length; i++) {
        bytes[i] = text.charCodeAt(i);
      }
      transfer.items.add(new File([bytes], item.name, { type: item.type }));
    }
    return transfer;
  }, filesForPage);
  await zone.dispatchEvent('dragenter', { dataTransfer });
  await zone.dispatchEvent('dragover', { dataTransfer });
  await expect(zone).toHaveClass(/file-drop--dragging/);
  await expect(zone).toContainText('Thả Excel file vào đây');
  await zone.dispatchEvent('drop', { dataTransfer });
  await expect(zone).not.toHaveClass(/file-drop--dragging/);
}

const textFile = (): DroppedFile => ({ name: 'ghi_chu.txt', type: 'text/plain', bytes: Buffer.from('not a workbook') });

test.beforeAll(async () => {
  office = await apiAs('office1');
});

test.afterAll(async () => {
  if (year) await office.delete(`/api/classes/school-years/${year.id}?force=true`);
});

test(`FD_01 class import takes a dropped .xlsx file and refuses another type or two files (UC-21)`, async ({ page }) => {
  // Set-up: a Draft school year, the first free one after the active year
  const years = ((await (await office.get('/api/classes/school-years')).json()).data ?? []) as { yearName: string; status?: string }[];
  const startOf = (y: { yearName: string }) => Number(y.yearName.slice(0, 4));
  const taken = new Set(years.map(startOf));
  let start = (startOf(years.find((y) => y.status === 'Active') ?? { yearName: '2026' }) || 2026) + 1;
  while (taken.has(start)) start++;
  const created = await (await office.post('/api/classes/school-years', {
    data: { yearName: `${start}-${start + 1}`, startDate: `${start}-09-01`, endDate: `${start + 1}-05-31` },
  })).json();
  expect(created.success, JSON.stringify(created)).toBeTruthy();
  year = { id: created.data.id, yearName: created.data.yearName };
  note(test, 'method: API', 'the Draft school year is created through the API for set-up');

  await login(page, 'office1');
  await page.goto('/classes');
  await page.getByRole('combobox').filter({ hasText: /Năm học/ }).first().click();
  await page.getByRole('option', { name: new RegExp(`Năm học ${year.yearName}`) }).click();
  await page.getByRole('button', { name: /Nhập xếp lớp từ Excel file/ }).first().click();
  const zone = page.getByTestId('file-drop-zone');
  await expect(zone).toContainText('Kéo thả Excel file vào đây');

  // Another type is refused with a message; nothing is chosen
  await dropFiles(page, zone, [textFile()]);
  expect(await toasts(page)).toContain('Vui lòng chọn Excel file (.xlsx).');
  await expect(page.getByTestId('file-drop-file-name')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Kiểm tra Excel file' })).toBeDisabled();

  // Two files at once are refused
  const workbook = buildXlsxSheets([
    { name: 'Lop', rows: [['Class name', 'Grade', 'Homeroom teacher code'], ['1A', '1', '']] },
    { name: 'HocSinh', rows: [['Student code', 'Full name', 'Class name']] },
  ]);
  const fileName = `xep_lop_${run}.xlsx`;
  await dropFiles(page, zone, [{ name: fileName, type: XLSX_TYPE, bytes: workbook }, textFile()]);
  expect(await toasts(page)).toContain('Vui lòng kéo thả một Excel file.');
  await expect(page.getByTestId('file-drop-file-name')).toHaveCount(0);

  // One .xlsx file is taken and checked like a chosen one
  await dropFiles(page, zone, [{ name: fileName, type: XLSX_TYPE, bytes: workbook }]);
  await expect(page.getByTestId('file-drop-file-name')).toContainText(fileName);
  await page.getByRole('button', { name: 'Kiểm tra Excel file' }).click();
  await expect(page.getByTestId('class-import-preview')).toBeVisible();
  await expect(page.getByTestId('class-import-classes')).toContainText('1A');
  await page.getByRole('button', { name: 'Hủy' }).click();
});

test(`FD_02 student import asks for the mode first, then takes a dropped file (UC-10, OVR-13)`, async ({ page }) => {
  await login(page, 'office1');
  await page.goto('/students');
  await page.getByRole('button', { name: /Nhập Excel/ }).click();
  const zone = page.getByTestId('file-drop-zone');
  const header = ['Mã học sinh (*)', 'Họ và tên (*)', 'Ngày sinh (dd/MM/yyyy) (*)', 'Giới tính (Nam/Nữ) (*)', 'Họ tên phụ huynh (*)',
    'SĐT phụ huynh (10 số) (SĐT hoặc Email *)', 'Quan hệ (Bố/Mẹ/Người giám hộ) (*)', 'Email phụ huynh (SĐT hoặc Email *)', 'Địa chỉ thường trú (học sinh và phụ huynh) (*)'];
  const row = [`HS${run}D1`, 'Học Sinh Kéo Thả', '10/01/2020', 'Nam', 'Phụ Huynh Kéo Thả', '0912345678', 'Mẹ',
    `d${run.toLowerCase()}1@example.test`, 'Hà Nội'];
  const file: DroppedFile = { name: `hoc_sinh_${run}.xlsx`, type: XLSX_TYPE, bytes: buildXlsx([header, row]) };

  // Without a mode the drop only says to choose the mode
  await dropFiles(page, zone, [file]);
  expect(await toasts(page)).toContain('Vui lòng chọn chế độ nhập');
  await expect(page.getByTestId('file-drop-file-name')).toHaveCount(0);

  await page.getByRole('radio', { name: /Chỉ thêm mới/ }).check();
  await dropFiles(page, zone, [file]);
  await expect(page.getByTestId('file-drop-file-name')).toContainText(file.name);
  await expect(page.locator('table.data-table', { hasText: 'Hồ sơ phụ huynh' })).toContainText(`HS${run}D1`);
});

test(`FD_03 staff import takes a dropped file (Administrator)`, async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: /Nhập Nhân sự/ }).click();
  const header = ['Họ và tên (*)', 'Email (*)', 'SĐT (10 số)', 'Vai trò (*)', 'Mã nhân viên', 'Chức vụ', 'Tổ / Bộ phận'];
  const row = ['Nguyễn Văn Kéo', `kt${run.toLowerCase()}@truong.edu.vn`, '', 'Giáo viên', `NV${run}D`, '', ''];
  const file: DroppedFile = { name: `nhan_su_${run}.xlsx`, type: XLSX_TYPE, bytes: buildXlsx([header, row]) };

  // Selecting the box's text to copy it does not open the file picker
  let pickerOpened = false;
  page.on('filechooser', () => {
    pickerOpened = true;
  });
  const title = page.getByTestId('file-drop-zone').getByText('Kéo thả Excel file vào đây, hoặc');
  const titleBox = (await title.boundingBox())!;
  const middle = titleBox.y + titleBox.height / 2;
  await page.mouse.move(titleBox.x + 2, middle);
  await page.mouse.down();
  await page.mouse.move(titleBox.x + titleBox.width - 2, middle, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.getSelection()?.toString().length ?? 0)).toBeGreaterThan(0);
  expect(pickerOpened, 'no file picker after selecting text').toBeFalsy();

  await dropFiles(page, page.getByTestId('file-drop-zone'), [file]);
  await expect(page.getByTestId('file-drop-file-name')).toContainText(file.name);
  const table = page.getByRole('table', { name: 'Xem trước Excel file nhân sự' });
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await expect(table).toContainText(`kt${run.toLowerCase()}@truong.edu.vn`);
  await test.info().attach('staff drop zone', { body: await page.getByTestId('file-drop-zone').screenshot(), contentType: 'image/png' });
});
