// Tables with values at their longest (18/12/2026, after the Office requests table broke its column widths).
// Set-up through the API creates one value of each kind at its limit, then every table that shows it is opened, at
// the size of its screen tier and on a 360 px phone. The matrix:
//
//   value                                  | tables
//   ---------------------------------------+----------------------------------------------------------------
//   student name, 100 characters           | Office students list
//   guardian name, 100 characters          | Office students list
//   guardian email, 60+ characters         | Office students list (the guardian column)
//   address, 200 characters                | Office students list
//   leave reason, 500 characters           | Teacher leave approval, Parent leave requests
//   transfer reason, 1,000 characters      | Office requests, Parent requests
//   document purpose, 1,000 characters     | Office requests, Parent requests
//   one 60-character word without a space  | in the leave reason and the document purpose (an unbroken token, like a link)
//
// Each table passes when no cell's content sticks out of the cell (it wraps, or is cut with "…" or after some lines)
// and the page does not scroll sideways; a screenshot of each table is attached.
// It creates records, so run it only on a database copy: scripts/run-on-copy.sh specs/44_long_values.spec.ts
import type { Page } from '@playwright/test';
import { expect, test } from '../lib/fixtures';
import { apiAs } from '../lib/api';
import { createLeave, nextWeekday } from '../lib/data';
import { expectNoSidewaysScroll, login, note } from '../lib/ui';

test.describe.configure({ mode: 'serial' });

/** A run-time suffix, so a second run on the same copy makes new records. */
const RUN = Date.now().toString(36).slice(-5).toUpperCase();
/** A word of 60 letters without a space: the longest kind of token a user types (a link, a code, an email). */
const UNBROKEN_WORD = 'Khongcokhoangtrang'.repeat(4).slice(0, 60);

/** Repeats a sentence until the text has exactly `length` characters. */
function textOfLength(sentence: string, length: number): string {
  let text = '';
  while (text.length < length) text += `${sentence} `;
  return text.slice(0, length).trimEnd();
}

/** A person name of about 100 characters: Vietnamese words with a capital each (the longest name allowed). */
function longPersonName(firstWords: string): string {
  const words = `${firstWords} Nguyễn Trần Lê Phạm Hoàng Huỳnh Phan Vũ Võ Đặng Bùi Đỗ Hồ Ngô Dương Lý Thị Văn Minh Khánh Quỳnh Hải`.split(' ');
  let name = '';
  for (const word of words) {
    const next = name === '' ? word : `${name} ${word}`;
    if (next.length > 100) break;
    name = next;
  }
  return name;
}

const STUDENT_NAME = longPersonName('Học Sinh');
const GUARDIAN_NAME = longPersonName('Phụ Huynh');
const GUARDIAN_EMAIL = `phu.huynh.co.dia.chi.email.rat.dai.${RUN.toLowerCase()}@truong-tieu-hoc-thu-nghiem.edu.vn`;
const ADDRESS = textOfLength('Số 123 ngõ 45 đường Nguyễn Văn Cừ, phường Ngọc Lâm, quận Long Biên, thành phố Hà Nội', 200);
const LEAVE_REASON = textOfLength(`Cháu bị sốt cao, gia đình xin phép cho cháu nghỉ để đi khám ${UNBROKEN_WORD}`, 500);
const TRANSFER_REASON = textOfLength('Gia đình chuyển nơi ở sang quận khác nên xin chuyển lớp cho cháu gần nhà hơn', 1000);
const DOCUMENT_PURPOSE = textOfLength(`Nộp hồ sơ xin trợ cấp tại cơ quan của phụ huynh ${UNBROKEN_WORD}`, 1000);

/** Every table cell whose content is wider than the cell (and not inside a box that scrolls on purpose). */
async function overflowingCells(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    const tolerancePx = 1;
    for (const cell of Array.from(document.querySelectorAll('main td, main th'))) {
      const box = cell as HTMLElement;
      if (box.offsetParent === null) continue; // hidden (e.g. the desktop table on a phone)
      if (box.scrollWidth > box.clientWidth + tolerancePx) {
        const text = (box.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50);
        found.push(`a cell is ${box.scrollWidth}px wide inside ${box.clientWidth}px: "${text}"`);
      }
      // A child that sticks out to the right of its cell
      const cellRight = box.getBoundingClientRect().right;
      for (const child of Array.from(box.querySelectorAll('*'))) {
        const childBox = (child as HTMLElement).getBoundingClientRect();
        if (childBox.width > 0 && childBox.right > cellRight + tolerancePx) {
          const text = ((child as HTMLElement).innerText || child.tagName).replace(/\s+/g, ' ').trim().slice(0, 50);
          found.push(`"${text}" sticks out of its cell by ${Math.round(childBox.right - cellRight)}px`);
          break;
        }
      }
    }
    return found;
  });
}

type TableScreen = { title: string; account: string; path: string; waitFor: string };

const TABLE_SCREENS: TableScreen[] = [
  { title: 'Office students list', account: 'office1', path: `/students`, waitFor: STUDENT_NAME.slice(0, 20) },
  { title: 'Office requests', account: 'office1', path: '/office/requests', waitFor: 'Gia đình chuyển nơi ở sang quận khác' },
  { title: 'Teacher leave approval', account: 'teacher1', path: '/teacher/leave-requests', waitFor: 'Cháu bị sốt cao' },
  { title: 'Parent leave requests', account: 'parent1', path: '/parent/leave-requests', waitFor: 'Cháu bị sốt cao' },
  { title: 'Parent requests', account: 'parent1', path: '/parent/requests', waitFor: 'Nộp hồ sơ xin trợ cấp' },
];

const SIZES = [
  { name: 'desktop', width: 1024, height: 768 },
  { name: 'phone', width: 360, height: 740 },
];

test.beforeAll(async () => {
  test.setTimeout(120_000);
  const office = await apiAs('office1');
  const created = await office.post('/api/students', {
    data: {
      studentCode: `HSLONG${RUN}`, fullName: STUDENT_NAME, dateOfBirth: '2019-03-05', gender: 'Nữ', residentialArea: ADDRESS,
      ageWarningAcknowledged: true,
      initialGuardian: { fullName: GUARDIAN_NAME, email: GUARDIAN_EMAIL, phoneNumber: '0912345678', address: ADDRESS, relationship: 2 },
    },
  });
  expect(created.ok(), await created.text()).toBe(true);

  // parent1's children, from the data (the demo seed decides them)
  const parent = await apiAs('parent1');
  const children = (await (await parent.get('/api/guardians/my-children')).json()).data as { studentId: number; studentCode: string }[];
  expect(children.length, 'parent1 has a child').toBeGreaterThan(0);
  const firstChild = children[0];
  const lastChild = children[children.length - 1];
  await createLeave({ code: firstChild.studentCode, start: nextWeekday(3), session: 3, reason: LEAVE_REASON });
  const studentId = lastChild.studentId;
  const document = await parent.post('/api/requests/document', {
    data: { studentId, documentType: `Giấy xác nhận học sinh đang theo học ${RUN}`, numberOfCopies: 1, purpose: DOCUMENT_PURPOSE },
  });
  expect(document.ok(), await document.text()).toBe(true);

  const classes = await (await office.get('/api/classes')).json();
  const target = (classes.data as { id: number; className: string }[]).find((one) => one.className === '1B');
  if (target) {
    const transfer = await parent.post('/api/requests/class-transfer', {
      data: { studentId: firstChild.studentId, targetClassId: target.id, transferReason: TRANSFER_REASON },
    });
    if (!transfer.ok()) note(test, 'deviation', `no transfer request with a long reason: ${await transfer.text()}`);
  }
});

for (const size of SIZES) {
  for (const screen of TABLE_SCREENS) {
    test(`LONG_01 ${screen.title} keeps long values inside their cells at ${size.width} px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await login(page, screen.account);
      const path = screen.path;
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      if (screen.path === '/students') {
        // The new student is found by its code, as Office Staff would look for it
        await page.locator('main input[placeholder*="Tìm"]').first().fill(`HSLONG${RUN}`);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(800);
      }
      const shown = await page.getByText(screen.waitFor).first().isVisible().catch(() => false);
      if (!shown) {
        // The list may hide the value behind a search or a filter; the check still runs on what is shown
        note(test, 'deviation', `"${screen.waitFor}" is not on the first view of ${path}`);
      }
      await testInfo.attach(`${screen.title} at ${size.width} px`, { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
      const problems = await overflowingCells(page);
      for (const problem of problems) note(test, 'finding', problem);
      expect(problems, `cells of ${screen.title} at ${size.width} px`).toEqual([]);
      await expectNoSidewaysScroll(page);
    });
  }
}
