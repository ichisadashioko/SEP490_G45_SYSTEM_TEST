// Read-only contact book for Office Staff and the School Board, decided 09/12/2026:
// - OVR-44 (UC-62 A3, UC-63 A5, BR-57): Office Staff and the School Board open [Sổ liên lạc lớp], choose any class and
//   read its class feed (posts, attachments, comments) and its weekly evaluations, with the private note to the Parent
//   and the Parent's acknowledgement and feedback. They never post, comment, react, pin, lock, remove, write, finalize,
//   unlock or acknowledge; Office Staff no longer upload attachments.
// No Jira issue covers this decision.
//
// Set-up through the API (recorded as deviations): the homeroom Teacher of 1A posts a notice, parent1 comments on it,
// and the Teacher writes this week's evaluation for a 1A student that has none yet (or an existing one is used).
import type { APIRequestContext, Page } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { chooseOption, login, note } from '../lib/ui';
import { apiAs } from '../lib/api';
import { fileBuffer, apiNow } from '../lib/data';

const CLASS = '1A';
const run = Date.now().toString(36);
const POST_TITLE = `Thông báo tham quan ${run}`;
const COMMENT_TEXT = `Gia đình đã nhận thông báo ${run}`;
const TEACHER_NOTE = `Em ngoan, chăm phát biểu trong giờ học ${run}`;
const PRIVATE_NOTE = `Nhắc gia đình bọc lại vở Toán ${run}`;

test.describe.configure({ mode: 'serial' });

let teacher: APIRequestContext;
let classId = 0;
let postId = 0;
let currentWeek = 0;
let evaluatedStudent = { code: '', name: '' };
let evaluationTexts = { teacherNote: TEACHER_NOTE, privateNote: PRIVATE_NOTE };
const setupNotes: string[] = [];

/**
 * The study week of today in the active school year, as the app computes it (`computeSchoolWeeks`): week 1 starts on
 * the Monday of the week that holds the school year's first day.
 */
function weekOfToday(schoolYearStart: string): number {
  const start = new Date(schoolYearStart);
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const daysBackToMonday = (startDay.getDay() + 6) % 7;
  const week1Monday = new Date(startDay);
  week1Monday.setDate(startDay.getDate() - daysBackToMonday);
  const now = apiNow();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const millisecondsPerDay = 86_400_000;
  const daysSinceWeek1 = Math.floor((today.getTime() - week1Monday.getTime()) / millisecondsPerDay);
  return Math.floor(daysSinceWeek1 / 7) + 1;
}

/** The menu entry [Sổ liên lạc lớp] of a role's menu group, opening the group first when it is folded. */
async function contactBookMenuEntry(page: Page, groupName: string) {
  const entry = page.getByRole('link', { name: 'Sổ liên lạc lớp' }).first();
  if (!(await entry.isVisible())) {
    await page.getByRole('button', { name: groupName }).first().click();
  }
  await expect(entry).toBeVisible();
  return entry;
}

/** Opens the read-only contact book on class 1A. */
async function openClassContactBook(page: Page) {
  await page.goto(`/contact-book?classId=${classId}`);
  await expect(page.getByRole('heading', { name: 'Sổ liên lạc lớp' })).toBeVisible();
  await expect(page.locator('#contact-book-class')).toContainText(`Lớp ${CLASS}`);
}

test.beforeAll(async () => {
  teacher = await apiAs('teacher1');
  const office = await apiAs('office1');
  const year = (await (await office.get('/api/classes/school-years/active')).json()).data;
  if (!year) return;
  currentWeek = weekOfToday(year.startDate);
  const classes = (await (await office.get(`/api/classes?schoolYearId=${year.id}`)).json()).data as any[];
  classId = classes.find((c) => c.className === CLASS)?.id ?? 0;
  if (!classId) return;

  // A post of the homeroom Teacher, with a comment of parent1 (the guardian of a 1A student)
  const post = await teacher.post('/api/contact-book/posts', {
    data: { classId, title: POST_TITLE, content: 'Lớp đi tham quan bảo tàng vào thứ Sáu.', category: 'Announcement', isPinned: false, allowComments: true },
  });
  expect(post.ok(), await post.text()).toBeTruthy();
  postId = (await post.json()).data.id;
  const parent = await apiAs('parent1');
  const comment = await parent.post(`/api/contact-book/posts/${postId}/comments`, { data: { content: COMMENT_TEXT } });
  expect(comment.ok(), await comment.text()).toBeTruthy();
  setupNotes.push(`teacher1 posted "${POST_TITLE}" to ${CLASS} and parent1 commented, through the API`);

  // This week's evaluation: an existing one, or a new one for a student who has none
  const roster = (await (await teacher.get(`/api/contact-book/classes/${classId}/evaluations/roster?weekNumber=${currentWeek}`)).json()).data as any[];
  const withEvaluation = roster.find((r) => r.evaluation);
  const withoutEvaluation = roster.find((r) => !r.evaluation);
  if (withEvaluation) {
    evaluatedStudent = { code: withEvaluation.studentCode, name: withEvaluation.studentName };
    evaluationTexts = { teacherNote: withEvaluation.evaluation.teacherNote, privateNote: withEvaluation.evaluation.privateRemind ?? '' };
    setupNotes.push(`used the existing week ${currentWeek} evaluation of ${withEvaluation.studentCode}`);
  } else if (withoutEvaluation) {
    const created = await teacher.post('/api/contact-book/evaluations', {
      data: {
        studentId: withoutEvaluation.studentId, classId, evaluationDate: apiNow().toISOString().slice(0, 10),
        weekNumber: currentWeek, rating: 'Excellent', badges: ['🤝 Giúp đỡ bạn bè'], teacherNote: TEACHER_NOTE, privateRemind: PRIVATE_NOTE,
      },
    });
    expect(created.ok(), await created.text()).toBeTruthy();
    evaluatedStudent = { code: withoutEvaluation.studentCode, name: withoutEvaluation.studentName };
    setupNotes.push(`teacher1 wrote the week ${currentWeek} evaluation of ${withoutEvaluation.studentCode} through the API`);
  }
});

test.beforeEach(() => {
  test.skip(!classId, `class ${CLASS} is missing in the active school year`);
  for (const s of setupNotes) note(test, 'deviation', s);
});

test('OVR44_01 UC-62 A3, BR-57: Office Staff read the class feed of any class, with no way to change it', async ({ page }) => {
  await login(page, 'office1');
  await (await contactBookMenuEntry(page, 'Giáo vụ & Văn phòng')).click();
  await expect(page).toHaveURL(/\/contact-book/);
  await chooseOption(page, page.locator('#contact-book-class'), new RegExp(`^Lớp ${CLASS}( ·|$)`));
  await expect(page.locator('#contact-book-class')).toContainText(`Lớp ${CLASS}`);

  const post = page.getByTestId('read-only-post').filter({ hasText: POST_TITLE });
  await expect(post).toBeVisible();
  await expect(post.getByTestId('read-only-comment').filter({ hasText: COMMENT_TEXT })).toBeVisible();
  // BR-57: nothing on the page posts, comments, reacts, pins, locks or removes
  await expect(page.getByRole('button', { name: /Đăng bài viết mới/ })).toHaveCount(0);
  await expect(post.getByRole('button')).toHaveCount(0);
  await expect(post.locator('input, textarea')).toHaveCount(0);
});

test('OVR44_02 UC-63 A5, BR-57: the School Board read a weekly evaluation with the private note to the Parent', async ({ page }) => {
  test.skip(!evaluatedStudent.code, `no student in ${CLASS} for a week ${currentWeek} evaluation`);
  await login(page, 'board1');
  await expect(await contactBookMenuEntry(page, 'Ban giám hiệu')).toHaveAttribute('href', '/contact-book');
  await openClassContactBook(page);
  await page.getByRole('button', { name: 'Sổ nhận xét học sinh' }).click();
  await expect(page.locator('#contact-book-week')).toContainText(`Tuần ${currentWeek}`);

  const row = page.getByTestId(`evaluation-row-${evaluatedStudent.code}`);
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: `Xem chi tiết nhận xét của ${evaluatedStudent.name}` }).click();
  const details = page.getByTestId('evaluation-details');
  await expect(details).toContainText(evaluationTexts.teacherNote);
  if (evaluationTexts.privateNote) await expect(details).toContainText(evaluationTexts.privateNote);
  await expect(details).toContainText('Xác nhận của phụ huynh');
  // BR-57: the details only show; no field, no write, finalize or unlock action
  await expect(details.locator('input, textarea, select')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Lưu|Chốt|Mở khóa|Xác nhận/ })).toHaveCount(0);
  // One close button: the dialog's X
  await page.getByRole('button', { name: 'Đóng hộp thoại' }).click();
  await expect(details).toHaveCount(0);
});

test('OVR44_03 BR-57: Office Staff and the School Board read through the API but never change the contact book', async () => {
  const office = await apiAs('office1');
  const board = await apiAs('board1');
  for (const [name, api] of [['Office Staff', office], ['School Board', board]] as const) {
    expect((await api.get(`/api/contact-book/classes/${classId}/posts`)).status(), `${name} reads the feed`).toBe(200);
    expect((await api.post('/api/contact-book/posts', { data: { classId, title: 'Không được đăng', content: 'x', category: 'General' } })).status(), `${name} posts`).toBe(403);
    expect((await api.post(`/api/contact-book/posts/${postId}/comments`, { data: { content: 'Không được bình luận' } })).status(), `${name} comments`).toBe(403);
    expect((await api.post(`/api/contact-book/posts/${postId}/reactions`, { data: { reactionType: 'Heart' } })).status(), `${name} reacts`).toBe(403);
  }
  // OVR-44: only Teachers upload attachments now
  const upload = await office.post('/api/contact-book/upload-attachment', {
    multipart: { file: { name: 'thong_bao.png', mimeType: 'image/png', buffer: fileBuffer('thong_bao.png', 1024) } },
  });
  expect(upload.status(), 'Office Staff upload').toBe(403);
  const teacherUpload = await teacher.post('/api/contact-book/upload-attachment', {
    multipart: { file: { name: 'thong_bao.png', mimeType: 'image/png', buffer: fileBuffer('thong_bao.png', 1024) } },
  });
  expect(teacherUpload.status(), `Teacher upload: ${await teacherUpload.text()}`).toBe(200);
});
