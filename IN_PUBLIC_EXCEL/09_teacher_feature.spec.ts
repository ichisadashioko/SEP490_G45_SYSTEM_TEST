// Workbook sheet "Teacher Feature" (09_teacher_feature.md): menu, dashboard, the pages of other roles, the homeroom roster and
// the posts of the class. teacher1 is the homeroom teacher of 1A; teacher14 has no homeroom class.
import type { Page } from '@playwright/test';
import { apiAs } from '../lib/api';
import { expect, test } from '../lib/fixtures';
import { chooseOption, confirmDialog, login, note } from '../lib/ui';
import { BEFORE_CUTOFF, RUN, SCHOOL_DAY, bodyRows, expectNoAccess, message, setSchoolClock, sideMenu, title } from './cases';

test.beforeAll(() => setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF));

const CLASS_1A = 1;
const CLASS_1C = 3;

async function openRoster(page: Page) {
  await login(page, 'teacher1');
  await page.goto('/teacher/roster');
  await expect(bodyRows(page).first()).toBeVisible();
}
const rosterSearch = (page: Page) => page.getByPlaceholder('Tìm tên, mã học sinh, tên phụ huynh, SĐT...');

/** "Tìm thấy: 3 / 26 học sinh" gives { found: 3, all: 26 }. */
async function rosterCounter(page: Page): Promise<{ found: number; all: number }> {
  const text = await page.getByText('Tìm thấy:').innerText();
  // The numbers of the counter. Matches: "3" and "26" in "Tìm thấy: 3 / 26 học sinh"     Does not match: "học sinh"
  const NUMBERS = /\d+/g;
  const [found, all] = text.match(NUMBERS) ?? [];
  return { found: Number(found), all: Number(all) };
}

/** Posts in class 1A as its homeroom teacher and returns the post's title. */
async function createPost(name: string): Promise<{ id: number; heading: string }> {
  note(test, 'deviation', 'The post is created through the API.');
  const teacher = await apiAs('teacher1');
  const heading = `${name} ${RUN}`;
  const answer = await teacher.post('/api/contact-book/posts', { data: { classId: CLASS_1A, title: heading, content: 'Nội dung kiểm thử.', isPinned: false } });
  const body = await answer.json();
  expect(answer.ok(), JSON.stringify(body)).toBeTruthy();
  return { id: body.data.id, heading };
}

/** The card of a post: the smallest block that holds its title and its own delete button. */
function postCard(page: Page, heading: string) {
  return page.locator('.card, article').filter({ hasText: heading }).filter({ has: page.getByTitle('Xóa bài viết') }).last();
}

test(title('TC_TCH_01'), async ({ page }) => {
  await login(page, 'teacher1');
  expect(await sideMenu(page)).toEqual([
    'Tổng quan', 'Giáo viên chủ nhiệm', 'Lớp chủ nhiệm', 'Bán trú lớp học', 'Điểm danh & Chuyên cần', 'Duyệt đơn xin nghỉ', 'Sổ liên lạc lớp',
  ]);
});

test(title('TC_TCH_02'), async ({ page }) => {
  await login(page, 'teacher1');
  await page.getByRole('heading', { name: 'Lớp chủ nhiệm', exact: true }).click();
  await expect(page).toHaveURL(/\/teacher\/roster$/);
  await page.goto('/dashboard');
  await page.getByRole('heading', { name: 'Điểm danh hằng ngày', exact: true }).click();
  await expect(page).toHaveURL(/\/teacher\/attendance/);
});

const PAGES_OF_OTHER_ROLES = [
  { id: 'TC_TCH_03', address: '/classes' },
  { id: 'TC_TCH_04', address: '/admin/users' },
  { id: 'TC_TCH_05', address: '/system/audit-logs' },
  { id: 'TC_TCH_14', address: '/staff' },
  { id: 'TC_TCH_15', address: '/office/calendar' },
  { id: 'TC_TCH_16', address: '/notifications/broadcast' },
];
for (const other of PAGES_OF_OTHER_ROLES) {
  test(title(other.id), async ({ page }) => {
    await login(page, 'teacher1');
    await expectNoAccess(page, other.address);
  });
}

test(title('TC_TCH_06'), async ({ page }) => {
  await openRoster(page);
  const all = (await rosterCounter(page)).all;
  const student = bodyRows(page).filter({ hasText: 'HS001' });
  await rosterSearch(page).fill('HS001');
  const cells = await student.locator('td').allInnerTexts();
  const studentName = cells[2].trim();
  for (const keyword of [studentName, 'HS001', 'Trần Văn Nam', '0912345678']) {
    await test.step(keyword, async () => {
      await rosterSearch(page).fill(keyword);
      await expect(student).toHaveCount(1);
      await expect(bodyRows(page)).toHaveCount((await rosterCounter(page)).found);
      expect((await rosterCounter(page)).found).toBeLessThan(all);
    });
  }
  await rosterSearch(page).fill('');
  expect((await rosterCounter(page)).found).toBe(all);
});

test(title('TC_TCH_07'), async ({ page }) => {
  await openRoster(page);
  await rosterSearch(page).fill('HS001');
  await expect(bodyRows(page)).toHaveCount(1);
  await expect(bodyRows(page)).toContainText('HS001');
  expect((await rosterCounter(page)).found).toBe(1);
});

test(title('TC_TCH_08'), async ({ page }) => {
  await openRoster(page);
  const all = (await rosterCounter(page)).all;
  await rosterSearch(page).fill('zzzzzz');
  await expect(page.getByText('Không tìm thấy học sinh nào phù hợp với bộ lọc tìm kiếm.').filter({ visible: true })).toBeVisible();
  expect(await rosterCounter(page)).toEqual({ found: 0, all });
  await rosterSearch(page).fill('');
  expect(await rosterCounter(page)).toEqual({ found: all, all });
});

test(title('TC_TCH_09'), async ({ page }) => {
  await openRoster(page);
  await chooseOption(page, page.locator('label', { hasText: 'Mỗi trang:' }).getByRole('combobox'), '50');
  const gender = page.getByRole('combobox', { name: 'Lọc theo giới tính' });
  await chooseOption(page, gender, 'Chỉ học sinh Nữ');
  const { found, all } = await rosterCounter(page);
  await expect(bodyRows(page)).toHaveCount(found);
  for (const row of await bodyRows(page).all()) await expect(row.locator('td').nth(4)).toHaveText('Nữ');
  await chooseOption(page, gender, 'Tất cả giới tính');
  await expect(bodyRows(page)).toHaveCount(all);
});

test(title('TC_TCH_10'), async ({ page }) => {
  await openRoster(page);
  await expect(bodyRows(page)).toHaveCount(10);
  const pageSize = page.locator('label', { hasText: 'Mỗi trang:' }).getByRole('combobox');
  await pageSize.click();
  await expect(page.getByRole('option')).toHaveText(['10', '20', '50', '100']);
  await page.getByRole('option', { name: '50' }).click();
  await expect(bodyRows(page)).toHaveCount((await rosterCounter(page)).all);
});

test(title('TC_TCH_11'), async ({ page }) => {
  const post = await createPost('Bài để ghim');
  await login(page, 'teacher1');
  await page.goto('/teacher/contact-book');
  await postCard(page, post.heading).getByRole('button', { name: 'Ghim', exact: true }).click();
  await expect(message(page, 'Đã cập nhật trạng thái ghim.')).toBeVisible();
  await expect(page.getByText('Tin quan trọng đã ghim')).toBeVisible();
  await expect(postCard(page, post.heading).getByRole('button', { name: 'Gỡ ghim' })).toBeVisible();
});

test(title('TC_TCH_12'), async ({ page }) => {
  const post = await createPost('Bài để gỡ ghim');
  const teacher = await apiAs('teacher1');
  expect((await teacher.post(`/api/contact-book/posts/${post.id}/pin`)).ok()).toBeTruthy();
  await login(page, 'teacher1');
  await page.goto('/teacher/contact-book');
  await postCard(page, post.heading).getByRole('button', { name: 'Gỡ ghim' }).click();
  await expect(message(page, 'Đã cập nhật trạng thái ghim.')).toBeVisible();
  await expect(postCard(page, post.heading).getByRole('button', { name: 'Ghim', exact: true })).toBeVisible();
});

test(title('TC_TCH_13'), async ({ page }) => {
  const post = await createPost('Bài để xóa');
  await login(page, 'teacher1');
  await page.goto('/teacher/contact-book');
  await postCard(page, post.heading).getByTitle('Xóa bài viết').click();
  const dialog = confirmDialog(page);
  await expect(dialog).toContainText('Xóa bài viết');
  await dialog.getByRole('button', { name: /Xóa/ }).click();
  await expect(message(page, 'Đã xóa bài viết.')).toBeVisible();
  await expect(page.locator('main').getByText(post.heading)).toHaveCount(0);
});

test(title('TC_TCH_17'), async ({ page }) => {
  const heading = `Bài của lớp 1C ${RUN}`;
  note(test, 'deviation', 'Class 1C stands for 1B, whose teacher has another password in the demo data. The post is created through the API by its homeroom teacher.');
  const otherTeacher = await apiAs('teacher3@sawp.edu.vn');
  const created = await otherTeacher.post('/api/contact-book/posts', { data: { classId: CLASS_1C, title: heading, content: 'Nội dung kiểm thử.', isPinned: false } });
  expect(created.ok(), await created.text()).toBeTruthy();
  await login(page, 'teacher1');
  await page.goto('/teacher/contact-book');
  await expect(page.locator('main')).toContainText('1A');
  await expect(page.locator('main').getByText(heading)).toHaveCount(0);
  const teacher = await apiAs('teacher1');
  expect((await teacher.get(`/api/contact-book/classes/${CLASS_1C}/posts`)).status(), 'the server refuses the other class').toBe(403);
});

test(title('TC_TCH_18'), async ({ page }) => {
  await login(page, 'teacher14@sawp.edu.vn');
  await page.goto('/teacher/roster');
  await expect(page.getByText('Bạn chưa được phân công làm Chủ nhiệm lớp nào')).toBeVisible();
});
