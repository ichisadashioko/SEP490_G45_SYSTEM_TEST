// Workbook sheet "Contact Book Workflow" (05_contact_book_workflow.md): class posts, comments and reactions, and the weekly
// evaluations of class 1A (homeroom teacher1). The parent is a disposable one with a child of 1A; posts and evaluations that
// a case only needs as a start are made through the API.
import type { Locator, Page } from '@playwright/test';
import { apiAs } from '../lib/api';
import { fileBuffer, notificationsOf } from '../lib/data';
import { expect, test } from '../lib/fixtures';
import { SCRIPT_TEXT, expectTypingStopsAt, pressButton } from '../lib/input-probe';
import { chooseOption, confirmDialog, login, note } from '../lib/ui';
import { BEFORE_CUTOFF, RUN, SCHOOL_DAY, differsFromWorkbook, message, setSchoolClock, title } from './cases';
import { CLASS_1A, NewStudent, PDF_FILE, createParent, dataOf } from './people';

test.describe.configure({ timeout: 90_000 });
test.beforeEach(() => setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF));

const JPEG = 'image/jpeg';
const MEGABYTE = 1024 * 1024;
const jpegOf = (name: string, bytes: number) => ({ name, mimeType: JPEG, buffer: fileBuffer(name, bytes) });
const FILE_REFUSED = 'Tệp không hợp lệ, không đúng định dạng hoặc vượt quá dung lượng cho phép.';
const POSTED = 'Bài viết lớp học đã được đăng tải thành công.';
const TITLE_REFUSED = 'Tiêu đề bài viết phải từ 5 đến 200 ký tự.';
const CONTENT_REFUSED = 'Nội dung bài viết phải từ 10 đến 5000 ký tự.';
const CONTENT = 'Nội dung thông báo hợp lệ cho lớp.';

let family: NewStudent | undefined;
/** The disposable parent of a 1A student, made once per worker (class 1A has few free places). */
async function familyOf1A(): Promise<NewStudent> {
  if (family === undefined) family = await createParent({ classId: CLASS_1A });
  return family;
}

// ---- Class posts ----

type Post = { id: number; title: string };
let postsMade = 0;
async function createPost(options: { isPinned?: boolean; allowComments?: boolean } = {}): Promise<Post> {
  postsMade += 1;
  const heading = `Bài kiểm thử ${RUN} ${Date.now() % 1_000_000} ${postsMade}`;
  const post = await dataOf(await (await apiAs('teacher1')).post('/api/contact-book/posts', {
    data: { classId: CLASS_1A, title: heading, content: CONTENT, category: 'General', isPinned: false, allowComments: true, ...options },
  }));
  return { id: post.id, title: heading };
}
async function addComment(account: string, post: Post, content: string): Promise<number> {
  const comment = await dataOf(await (await apiAs(account)).post(`/api/contact-book/posts/${post.id}/comments`, { data: { content } }));
  return comment.id;
}
async function postTitles(): Promise<string[]> {
  const posts: Post[] = await dataOf(await (await apiAs('teacher1')).get(`/api/contact-book/classes/${CLASS_1A}/posts`));
  return posts.map((post) => post.title);
}

async function openFeed(page: Page) {
  await login(page, 'teacher1');
  await page.goto('/teacher/contact-book');
  await expect(page.getByRole('button', { name: 'Đăng bài viết mới' })).toBeVisible();
}
async function openPostForm(page: Page): Promise<Locator> {
  await openFeed(page);
  await page.getByRole('button', { name: 'Đăng bài viết mới' }).click();
  const window = page.getByRole('dialog').filter({ hasText: 'Đăng bài viết mới cho lớp' });
  await expect(window).toBeVisible();
  return window;
}
const titleBox = (window: Locator) => window.getByPlaceholder(/^Ví dụ: Chuẩn bị dụng cụ/);
const contentBox = (window: Locator) => window.getByPlaceholder(/^Nhập nội dung dặn dò/);
const publish = (window: Locator) => pressButton(window.getByRole('button', { name: 'Đăng bài ngay' }));
/** The card of a post in the feed of the Teacher or the parent. */
const cardOf = (page: Page, heading: string) => page.locator('.cb-post-card, article').filter({ has: page.locator('h3', { hasText: heading }) }).first();

test(title('TC_CTB_01'), async ({ page }) => {
  const window = await openPostForm(page);
  for (const text of ['Tiêu đề bài viết', 'Nội dung chi tiết', 'Tải lên tệp đính kèm', '≤ 5MB', 'Đính kèm liên kết ngoài (Video YouTube / Ảnh / Tài liệu Drive)']) await expect(window).toContainText(text);
  await expect(window.getByRole('combobox')).toBeVisible();
  await expect(window.getByLabel('Ghim bài viết lên đầu trang')).toBeVisible();
  await expect(window.getByLabel('Cho phép phụ huynh bình luận')).toBeVisible();
});

test(title('TC_CTB_02'), async ({ page }) => {
  const parent = await familyOf1A();
  const heading = `Thông báo họp phụ huynh cuối học kỳ I ${RUN}`;
  const window = await openPostForm(page);
  await titleBox(window).fill(heading);
  await contentBox(window).fill('Kính mời quý phụ huynh dự họp lúc 8h00 Chủ nhật tuần sau tại phòng P101');
  await window.locator('input[type="file"]').setInputFiles([jpegOf('hop_ph_1.jpg', 1.2 * MEGABYTE), jpegOf('hop_ph_2.jpg', 1.5 * MEGABYTE), { ...PDF_FILE, name: 'ke_hoach_hop.pdf' }]);
  for (const name of ['hop_ph_1.jpg', 'hop_ph_2.jpg', 'ke_hoach_hop.pdf']) await expect(window).toContainText(name);
  await window.getByLabel('Ghim bài viết lên đầu trang').check();
  await window.getByLabel('Cho phép phụ huynh bình luận').check();
  await publish(window);
  await expect(message(page, POSTED)).toBeVisible();
  const post = cardOf(page, heading);
  await expect(post).toContainText('Đã ghim');
  await expect(post).toContainText('ke_hoach_hop.pdf');
  const notices = await notificationsOf(parent.email);
  expect(notices).toContain('Thông báo mới từ lớp 1A');
  expect(notices).toContain(heading);
});

const REFUSED_POSTS = [
  { id: 'TC_CTB_03', heading: '', content: 'Nhắc nhở mang áo khoác', expected: TITLE_REFUSED },
  { id: 'TC_CTB_04', heading: 'Lễ 1', content: 'Thông báo lịch lễ khai giảng của lớp.', expected: TITLE_REFUSED },
  { id: 'TC_CTB_07', heading: 'a'.repeat(201), content: CONTENT, expected: TITLE_REFUSED },
  { id: 'TC_CTB_08', heading: 'Nhắc nhở mang áo khoác', content: '', expected: CONTENT_REFUSED },
  { id: 'TC_CTB_09', heading: 'Thông báo họp phụ huynh', content: 'Họp 8h30.', expected: CONTENT_REFUSED },
  { id: 'TC_CTB_11', heading: 'Thông báo dài', content: 'a'.repeat(5001), expected: CONTENT_REFUSED },
];
for (const refused of REFUSED_POSTS) {
  test(title(refused.id), async ({ page }) => {
    const before = (await postTitles()).length;
    const window = await openPostForm(page);
    await titleBox(window).fill(refused.heading);
    await contentBox(window).fill(refused.content);
    await publish(window);
    await expect(message(page, refused.expected)).toBeVisible();
    await expect(window).toBeVisible();
    expect((await postTitles()).length).toBe(before);
  });
}

const ACCEPTED_POSTS = [
  { id: 'TC_CTB_05', heading: 'Lịch1', content: 'Thông báo lịch dã ngoại của lớp.' },
  { id: 'TC_CTB_06', heading: 'a'.repeat(200), content: CONTENT },
  { id: 'TC_CTB_10', heading: 'Thông báo họp phụ huynh', content: 'Họp 8h30!!' },
];
for (const accepted of ACCEPTED_POSTS) {
  test(title(accepted.id), async ({ page }) => {
    const window = await openPostForm(page);
    await titleBox(window).fill(accepted.heading);
    await contentBox(window).fill(accepted.content);
    await publish(window);
    await expect(message(page, POSTED)).toBeVisible();
    expect(await postTitles()).toContain(accepted.heading);
  });
}

test(title('TC_CTB_12'), async ({ page }) => {
  const heading = `Hoạt động ngoại khóa ${RUN}`;
  const window = await openPostForm(page);
  await titleBox(window).fill(heading);
  await contentBox(window).fill('Mang đủ đồ dùng cá nhân');
  await window.locator('input[type="file"]').setInputFiles(jpegOf('ngoai_khoa.jpg', 5 * MEGABYTE));
  await expect(window).toContainText('ngoai_khoa.jpg');
  await publish(window);
  await expect(message(page, POSTED)).toBeVisible();
  differsFromWorkbook('The picture is a button with its file name on the post, not a preview.');
  await expect(cardOf(page, heading).getByRole('button', { name: 'ngoai_khoa.jpg' })).toBeVisible();
});

for (const refused of [
  { id: 'TC_CTB_13', file: jpegOf('video_hoat_dong.jpg', 6 * MEGABYTE) },
  { id: 'TC_CTB_14', file: { name: 'setup.exe', mimeType: 'application/octet-stream', buffer: fileBuffer('setup.exe', 2048) } },
]) {
  test(title(refused.id), async ({ page }) => {
    const window = await openPostForm(page);
    await titleBox(window).fill(`Tệp bị từ chối ${RUN}`);
    await window.locator('input[type="file"]').setInputFiles(refused.file);
    await expect(message(page, FILE_REFUSED)).toBeVisible();
    await expect(window).not.toContainText(refused.file.name);
  });
}

test(title('TC_CTB_15'), async ({ page }) => {
  const post = await createPost();
  await openFeed(page);
  await cardOf(page, post.title).getByTitle('Chỉnh sửa bài viết').click();
  const window = page.getByRole('dialog').filter({ hasText: 'Chỉnh sửa bài viết lớp' });
  const save = () => pressButton(window.getByRole('button', { name: 'Lưu thay đổi' }));
  await titleBox(window).fill('Lễ 1');
  await save();
  await expect(message(page, TITLE_REFUSED)).toBeVisible();
  const heading = `Thông báo họp phụ huynh (cập nhật) ${RUN}`;
  await titleBox(window).fill(heading);
  await save();
  await expect(message(page, 'Cập nhật bài viết thành công.')).toBeVisible();
  await expect(page.locator('.cb-post-title', { hasText: heading })).toBeVisible();
  expect(await postTitles()).not.toContain(post.title);
});

test(title('TC_CTB_51'), async ({ page }) => {
  const TOO_MANY = 'Mỗi bài viết chỉ được đính kèm tối đa 10 tệp hoặc liên kết.';
  const window = await openPostForm(page);
  const files = [];
  for (let number = 1; number <= 10; number += 1) files.push({ ...PDF_FILE, name: `tai_lieu_${number}.pdf` });
  await window.locator('input[type="file"]').setInputFiles(files);
  await expect(window).toContainText('tai_lieu_10.pdf');
  await window.locator('input[type="file"]').setInputFiles({ ...PDF_FILE, name: 'tai_lieu_11.pdf' });
  await expect(message(page, TOO_MANY)).toBeVisible();
  await expect(window).not.toContainText('tai_lieu_11.pdf');
});

// ---- The parent's feed ----

async function openParentFeed(page: Page, account: string) {
  await login(page, account);
  await page.goto('/parent/contact-book');
  await expect(page.getByRole('button', { name: /Bảng tin lớp/ })).toBeVisible();
}
const commentBox = (post: Locator) => post.getByPlaceholder('Viết lời nhắn / bình luận cho lớp...');
const sendComment = (post: Locator) => post.getByRole('button', { name: 'Gửi', exact: true });

test(title('TC_CTB_16'), async ({ page }) => {
  const parent = await familyOf1A();
  const older = await createPost();
  const newer = await createPost();
  await openFeed(page);
  await cardOf(page, older.title).getByTitle('Ghim lên đầu').click();
  await expect(message(page, 'Đã cập nhật trạng thái ghim.')).toBeVisible();
  await openParentFeed(page, parent.email);
  await expect(page.locator('main')).toContainText('Tin quan trọng đã ghim');
  const pinned = await cardOf(page, older.title).boundingBox();
  const unpinned = await cardOf(page, newer.title).boundingBox();
  expect(pinned!.y, 'the pinned post is above the newer one').toBeLessThan(unpinned!.y);
});

test(title('TC_CTB_17'), async ({ page }) => {
  const parent = await familyOf1A();
  const post = await createPost();
  await openParentFeed(page, parent.email);
  const text = 'a'.repeat(1000);
  await commentBox(cardOf(page, post.title)).fill(text);
  await sendComment(cardOf(page, post.title)).click();
  await expect(message(page, 'Đã gửi bình luận')).toBeVisible();
  await expect(cardOf(page, post.title)).toContainText(text);
});

test(title('TC_CTB_18'), async ({ page }) => {
  const parent = await familyOf1A();
  const post = await createPost();
  await openParentFeed(page, parent.email);
  await commentBox(cardOf(page, post.title)).fill('a'.repeat(1001));
  await sendComment(cardOf(page, post.title)).click();
  await expect(message(page, 'Bình luận không được vượt quá 1000 ký tự.')).toBeVisible();
  await expect(cardOf(page, post.title)).toContainText('0 bình luận');
});

const COMMENTS_LOCKED = 'Bài viết này hiện đã tắt tính năng bình luận.';
test(title('TC_CTB_19'), async ({ page }) => {
  const parent = await familyOf1A();
  const post = await createPost();
  await openFeed(page);
  await cardOf(page, post.title).getByTitle('Khóa bình luận').click();
  await expect(message(page, 'Đã khóa bình luận cho bài viết.')).toBeVisible();
  const comment = { data: { content: 'Gia đình đã nhận thông tin' } };
  const asParent = await apiAs(parent.email);
  expect((await asParent.post(`/api/contact-book/posts/${post.id}/comments`, comment)).ok()).toBeFalsy();
  await cardOf(page, post.title).getByTitle('Mở bình luận').click();
  await expect(message(page, 'Đã mở bình luận cho bài viết.')).toBeVisible();
  expect((await asParent.post(`/api/contact-book/posts/${post.id}/comments`, comment)).ok()).toBeTruthy();
});

test(title('TC_CTB_30'), async ({ page }) => {
  const parent = await familyOf1A();
  const post = await createPost();
  await openParentFeed(page, parent.email);
  const text = `Gia đình sẽ tham dự đầy đủ ${RUN}`;
  await commentBox(cardOf(page, post.title)).fill(text);
  await sendComment(cardOf(page, post.title)).click();
  await expect(message(page, 'Đã gửi bình luận')).toBeVisible();
  await expect(cardOf(page, post.title)).toContainText(text);
  expect(await notificationsOf('teacher1')).toContain(`Bình luận mới từ Phụ huynh em ${parent.name}`);
});

test(title('TC_CTB_31'), async ({ page }) => {
  const parent = await familyOf1A();
  const post = await createPost();
  await openParentFeed(page, parent.email);
  const send = sendComment(cardOf(page, post.title));
  await expect(send).toBeDisabled();
  await commentBox(cardOf(page, post.title)).fill('   ');
  await expect(send).toBeDisabled();
});

test(title('TC_CTB_32'), async ({ page }) => {
  page.on('dialog', (dialog) => { throw new Error(`The page opened a window: ${dialog.message()}`); });
  const parent = await familyOf1A();
  const post = await createPost();
  await openParentFeed(page, parent.email);
  await commentBox(cardOf(page, post.title)).fill(SCRIPT_TEXT);
  await sendComment(cardOf(page, post.title)).click();
  await expect(message(page, 'Đã gửi bình luận')).toBeVisible();
  await expect(cardOf(page, post.title).getByText(SCRIPT_TEXT, { exact: true })).toBeVisible();
});

test(title('TC_CTB_33'), async ({ page }) => {
  const parent = await familyOf1A();
  const post = await createPost({ allowComments: false });
  await openParentFeed(page, parent.email);
  await expect(cardOf(page, post.title)).toContainText(COMMENTS_LOCKED);
  await expect(commentBox(cardOf(page, post.title))).toHaveCount(0);
});

test(title('TC_CTB_36'), async ({ page }) => {
  const parent = await familyOf1A();
  const post = await createPost();
  await openParentFeed(page, parent.email);
  const card = cardOf(page, post.title);
  await expect(card).toContainText('(0 cảm xúc)');
  await card.getByRole('button', { name: /Thả tim/ }).click();
  await expect(card).toContainText('(1 cảm xúc)');
});

test(title('TC_CTB_37'), async ({ page }) => {
  const parent = await familyOf1A();
  const post = await createPost();
  await dataOf(await (await apiAs(parent.email)).post(`/api/contact-book/posts/${post.id}/reactions`, { data: { reactionType: 'Heart' } }));
  await openParentFeed(page, parent.email);
  const card = cardOf(page, post.title);
  await expect(card).toContainText('(1 cảm xúc)');
  await card.getByRole('button', { name: /Thả tim/ }).click();
  await expect(card).toContainText('(0 cảm xúc)');
});

test(title('TC_CTB_42'), async ({ page }) => {
  const post = await createPost();
  await openFeed(page);
  await cardOf(page, post.title).getByTitle('Xóa bài viết').click();
  await expect(confirmDialog(page)).toContainText('Bạn có chắc chắn muốn');
  await confirmDialog(page).getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(message(page, 'Đã xóa bài viết.')).toBeVisible();
  await expect(page.locator('.cb-post-title', { hasText: post.title })).toHaveCount(0);
  expect(await postTitles()).not.toContain(post.title);
});

test(title('TC_CTB_52'), async ({ page }) => {
  const parent = await familyOf1A();
  const post = await createPost();
  const text = `Bình luận không phù hợp ${RUN}`;
  const commentId = await addComment(parent.email, post, text);
  for (const other of ['teacher3@sawp.edu.vn', 'parent2']) {
    const answer = await (await apiAs(other)).delete(`/api/contact-book/comments/${commentId}`);
    expect(answer.ok(), `${other} must not delete the comment`).toBeFalsy();
  }
  await openFeed(page);
  await cardOf(page, post.title).locator('.cb-comment-item', { hasText: text }).getByTitle('Xóa bình luận').click();
  await confirmDialog(page).getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(message(page, 'Đã xóa bình luận.')).toBeVisible();
  await openParentFeed(page, parent.email);
  await expect(cardOf(page, post.title)).toBeVisible();
  await expect(page.locator('main')).not.toContainText(text);
});

test(title('TC_CTB_53'), async ({ page }) => {
  const post = await createPost();
  const text = 'Cảm ơn phụ huynh đã phản hồi';
  await openFeed(page);
  await cardOf(page, post.title).getByPlaceholder('Viết bình luận / phản hồi phụ huynh...').fill(text);
  await sendComment(cardOf(page, post.title)).click();
  await expect(message(page, 'Đã gửi bình luận.')).toBeVisible();
  const own = cardOf(page, post.title).locator('.cb-comment-item', { hasText: text });
  await own.getByTitle('Xóa bình luận').click();
  await confirmDialog(page).getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(message(page, 'Đã xóa bình luận.')).toBeVisible();
  await expect(own).toHaveCount(0);
});

// ---- Weekly evaluations ----

/** SCHOOL_DAY (14/12/2026) is in week 16: week 1 starts on Monday 31/08/2026. */
const CURRENT_WEEK = 16;
const REMARK = 'Con tiến bộ rõ trong giờ Tiếng Việt, cần rèn thêm chữ viết';
const SAVED = 'Đã lưu và gửi phiếu nhận xét rèn luyện của học sinh.';
const REMARK_REFUSED = 'Lời nhận xét của giáo viên phải từ 10 đến 1500 ký tự.';

type RosterRow = { studentId: number; studentName: string; studentCode: string; evaluation: { id: number; teacherNote: string } | null };
async function rosterOf(week: number): Promise<RosterRow[]> {
  return dataOf(await (await apiAs('teacher1')).get(`/api/contact-book/classes/${CLASS_1A}/evaluations/roster?weekNumber=${week}`));
}
type Place = { week: number; student: RosterRow };
/** The newest week with a student without evaluation: any student of 1A, or only the given one. */
async function freeEvaluation(studentId?: number): Promise<Place> {
  for (let week = CURRENT_WEEK; week >= 1; week -= 1) {
    for (const student of await rosterOf(week)) {
      if (student.evaluation === null && (studentId === undefined || student.studentId === studentId)) return { week, student };
    }
  }
  throw new Error('Every student of 1A has an evaluation in every week up to now.');
}
async function writeEvaluation(place: Place): Promise<number> {
  const saved = await dataOf(await (await apiAs('teacher1')).post('/api/contact-book/evaluations', {
    data: { studentId: place.student.studentId, classId: CLASS_1A, weekNumber: place.week, rating: 'Excellent', badges: ['🌟 Phát biểu sôi nổi'], teacherNote: REMARK, privateRemind: 'Nhắc con mang áo ấm' },
  }));
  return saved.id;
}
async function openWeek(page: Page, week: number) {
  await login(page, 'teacher1');
  await page.goto('/teacher/contact-book');
  await page.getByRole('button', { name: /^Sổ nhận xét/ }).click();
  if (week === CURRENT_WEEK) return;
  await chooseOption(page, page.locator('main').getByRole('combobox').first(), new RegExp(`Tuần ${week}(?!\\d)`));
}
const evaluationRow = (page: Page, place: Place) => page.locator('tr', { hasText: place.student.studentCode }).first();
async function openEvaluation(page: Page, place: Place): Promise<Locator> {
  await openWeek(page, place.week);
  await evaluationRow(page, place).getByRole('button', { name: 'Viết nhận xét' }).click();
  const window = page.getByRole('dialog').filter({ hasText: `Nhận xét nề nếp - Tuần ${place.week}` });
  await expect(window).toBeVisible();
  return window;
}
const remarkBox = (window: Locator) => window.getByPlaceholder(/^Ghi nhận xét về nề nếp/);
const reminderBox = (window: Locator) => window.getByPlaceholder(/^Ví dụ: Nhắc phụ huynh/);
const save = (window: Locator) => pressButton(window.getByRole('button', { name: 'Lưu & Gửi phiếu nhận xét' }));

test(title('TC_CTB_20'), async ({ page }) => {
  const parent = await familyOf1A();
  const place = await freeEvaluation(parent.id);
  const window = await openEvaluation(page, place);
  await window.getByRole('button', { name: /Tích cực/ }).first().click();
  for (const badge of ['Phát biểu sôi nổi', 'Nỗ lực tiến bộ']) {
    const button = window.getByRole('button', { name: new RegExp(badge) });
    if (!(await button.innerText()).startsWith('✓')) await button.click();
  }
  await remarkBox(window).fill(REMARK);
  await save(window);
  await expect(message(page, SAVED)).toBeVisible();
  await expect(evaluationRow(page, place)).toContainText(/Chờ (phụ huynh|PH) xác nhận/i);
  const noticeTitle = `Phiếu nhận xét tuần ${place.week} của em ${parent.name}`;
  expect(await notificationsOf(parent.email)).toContain(noticeTitle);
  expect(await notificationsOf('parent2')).not.toContain(noticeTitle);
});

test(title('TC_CTB_21'), async ({ page }) => {
  const window = await openEvaluation(page, await freeEvaluation());
  for (const text of ['Đánh giá nề nếp', '⭐⭐⭐ Tích cực', '⭐⭐ Đạt yêu cầu', '⭐ Cần nhắc nhở', 'Huy hiệu', 'Dặn dò riêng']) await expect(window).toContainText(text);
  await expect(window.locator('input[type="number"]')).toHaveCount(0);
  await expect(window).not.toContainText(/Điểm số|Xếp hạng|Điểm:/);
});

for (const refused of [{ id: 'TC_CTB_22', remark: '' }, { id: 'TC_CTB_23', remark: 'Ngoan lắm' }]) {
  test(title(refused.id), async ({ page }) => {
    const place = await freeEvaluation();
    const window = await openEvaluation(page, place);
    await remarkBox(window).fill(refused.remark);
    await save(window);
    await expect(message(page, REMARK_REFUSED)).toBeVisible();
    expect((await freeEvaluation(place.student.studentId)).week).toBe(place.week);
  });
}

for (const accepted of [
  { id: 'TC_CTB_24', remark: 'Ngoan lắm!', reminder: '' },
  { id: 'TC_CTB_25', remark: 'a'.repeat(1500), reminder: '' },
  { id: 'TC_CTB_27', remark: REMARK, reminder: 'a'.repeat(500) },
]) {
  test(title(accepted.id), async ({ page }) => {
    const place = await freeEvaluation();
    const window = await openEvaluation(page, place);
    await window.getByRole('button', { name: /Tích cực/ }).first().click();
    await remarkBox(window).fill(accepted.remark);
    await reminderBox(window).fill(accepted.reminder);
    await save(window);
    await expect(message(page, SAVED)).toBeVisible();
    const saved = (await rosterOf(place.week)).find((row) => row.studentId === place.student.studentId);
    expect(saved!.evaluation!.teacherNote).toBe(accepted.remark);
  });
}

for (const tooLong of [{ id: 'TC_CTB_26', limit: 1500, box: remarkBox, field: 'teacherNote' }, { id: 'TC_CTB_28', limit: 500, box: reminderBox, field: 'privateRemind' }]) {
  test(title(tooLong.id), async ({ page }) => {
    differsFromWorkbook(`The box takes no more than ${tooLong.limit} characters, so the message cannot come up; the server refuses the longer text too.`);
    const place = await freeEvaluation();
    const window = await openEvaluation(page, place);
    await expectTypingStopsAt(tooLong.box(window), tooLong.limit);
    const evaluation = { studentId: place.student.studentId, classId: CLASS_1A, weekNumber: place.week, rating: 'Excellent', badges: [], teacherNote: REMARK };
    const answer = await (await apiAs('teacher1')).post('/api/contact-book/evaluations', { data: { ...evaluation, [tooLong.field]: 'a'.repeat(tooLong.limit + 1) } });
    expect(answer.ok()).toBeFalsy();
    expect(answer.status(), 'refused, not a server error').toBeLessThan(500);
  });
}

test(title('TC_CTB_29'), async ({ page }) => {
  differsFromWorkbook('The option of a future week is marked "(Chưa đến)" and cannot be chosen; the server refuses it too.');
  await openWeek(page, CURRENT_WEEK);
  await page.locator('main').getByRole('combobox').first().click();
  const nextWeek = page.getByRole('option', { name: new RegExp(`Tuần ${CURRENT_WEEK + 1}(?!\\d)`) });
  await expect(nextWeek).toContainText('(Chưa đến)');
  await expect(nextWeek).toBeDisabled();
  const student = (await rosterOf(CURRENT_WEEK))[0];
  const answer = await (await apiAs('teacher1')).post('/api/contact-book/evaluations', {
    data: { studentId: student.studentId, classId: CLASS_1A, weekNumber: CURRENT_WEEK + 1, rating: 'Excellent', badges: [], teacherNote: 'Em ngoan, học tốt môn Toán.' },
  });
  expect(answer.ok()).toBeFalsy();
  expect(await answer.text()).toContain('tuần tương lai');
});

test(title('TC_CTB_54'), async ({ page }) => {
  note(test, 'deviation', 'The evaluations are unlocked through the API first: the app locks those of past weeks by the real date, not by the school clock.');
  const teacher = await apiAs('teacher1');
  const first = await freeEvaluation((await createParent({ classId: CLASS_1A })).id);
  await teacher.post(`/api/contact-book/evaluations/${await writeEvaluation(first)}/unlock`, { data: {} });
  const secondStudent = (await rosterOf(first.week)).find((row) => row.evaluation === null);
  if (secondStudent !== undefined) {
    const secondId = await writeEvaluation({ week: first.week, student: secondStudent });
    await teacher.post(`/api/contact-book/evaluations/${secondId}/unlock`, { data: {} });
  }
  await openWeek(page, first.week);
  await evaluationRow(page, first).getByRole('button', { name: 'Chốt', exact: true }).click();
  await expect(message(page, 'Đã chốt phiếu nhận xét.')).toBeVisible();
  await expect(evaluationRow(page, first)).toContainText('Đã chốt nhận xét');
  await expect(evaluationRow(page, first).getByRole('button', { name: 'Sửa nhận xét' })).toHaveCount(0);
  await expect(evaluationRow(page, first).getByRole('button', { name: 'Mở khóa nhận xét' })).toBeVisible();
  if (secondStudent === undefined) return;
  await page.getByRole('button', { name: `Chốt nhận xét Tuần ${first.week}` }).click();
  const question = confirmDialog(page);
  if (await question.isVisible()) await question.getByRole('button').last().click();
  await expect(message(page, new RegExp(`Đã chốt \\d+ phiếu nhận xét của tuần ${first.week}\\.`))).toBeVisible();
});

test(title('TC_CTB_55'), async ({ page }) => {
  const parent = await familyOf1A();
  const teacher = await apiAs('teacher1');
  const finalized = await freeEvaluation(parent.id);
  const finalizedId = await writeEvaluation(finalized);
  await dataOf(await teacher.post(`/api/contact-book/evaluations/${finalizedId}/finalize`, { data: {} }));
  await openWeek(page, finalized.week);
  await evaluationRow(page, finalized).getByRole('button', { name: 'Mở khóa nhận xét' }).click();
  await expect(message(page, 'Đã mở khóa phiếu nhận xét để chỉnh sửa.')).toBeVisible();
  for (const name of ['Chốt', 'Sửa nhận xét']) await expect(evaluationRow(page, finalized).getByRole('button', { name, exact: true })).toBeVisible();
  await dataOf(await (await apiAs(parent.email)).post(`/api/contact-book/evaluations/${finalizedId}/acknowledge`, { data: { parentFeedback: 'Cảm ơn cô' } }));
  await openWeek(page, finalized.week);
  await expect(evaluationRow(page, finalized).getByRole('button', { name: 'Xem chi tiết' })).toBeVisible();
  await expect(evaluationRow(page, finalized).getByRole('button', { name: 'Mở khóa nhận xét' })).toHaveCount(0);
});

test(title('TC_CTB_56'), async ({ page }) => {
  const parent = await familyOf1A();
  const place = await freeEvaluation(parent.id);
  await writeEvaluation(place);
  await login(page, parent.email);
  await page.goto('/parent/contact-book');
  await page.getByRole('button', { name: /^Sổ nhận xét/ }).click();
  const sheet = page.locator('.card').filter({ hasText: `Tuần ${place.week} ·` }).last();
  await expect(sheet).toContainText('Phiếu nhận xét rèn luyện & nề nếp');
  const feedback = sheet.getByPlaceholder(/^Nhập lời nhắn gửi cô giáo/);
  await expectTypingStopsAt(feedback, 500);
  await expect(sheet).toContainText('500/500 ký tự');
  await feedback.fill('Gia đình đã đọc nhận xét, cảm ơn cô');
  await sheet.getByRole('button', { name: /Xác nhận "Đã đọc"/ }).click();
  await expect(message(page, 'Đã xác nhận tiếp nhận thông tin và gửi phản hồi thành công.')).toBeVisible();
  await expect(sheet).toContainText(`Đã xác nhận bởi ${parent.guardianName}`);
  expect(await notificationsOf('teacher1')).toContain('Phụ huynh đã ký nhận phiếu nhận xét');
});

// ---- The read-only page of Office Staff and the School Board ----

/** An evaluated student of 1A: one that exists, or a new evaluation. */
async function evaluatedStudent(): Promise<Place> {
  for (const student of await rosterOf(CURRENT_WEEK)) if (student.evaluation !== null) return { week: CURRENT_WEEK, student };
  const place = await freeEvaluation();
  await writeEvaluation(place);
  return place;
}
async function openReadOnlyEvaluation(page: Page) {
  const place = await evaluatedStudent();
  await login(page, 'office1');
  await page.goto(`/contact-book?classId=${CLASS_1A}`);
  await page.getByRole('button', { name: 'Sổ nhận xét học sinh' }).click();
  await expect(page.getByTestId(`evaluation-row-${place.student.studentCode}`)).toBeVisible();
  return place;
}

test(title('TC_CTB_43'), async ({ page }) => {
  const place = await openReadOnlyEvaluation(page);
  await page.getByRole('button', { name: `Xem chi tiết nhận xét của ${place.student.studentName}` }).click();
  const details = page.getByTestId('evaluation-details');
  differsFromWorkbook("The part 'Phản hồi của phụ huynh' is there only after the parent has confirmed the evaluation.");
  for (const text of ['Lời nhận xét của cô giáo', 'Dặn dò riêng cho phụ huynh', 'Xác nhận của phụ huynh']) await expect(details).toContainText(text);
  await expect(details.locator('input, textarea')).toHaveCount(0);
  await expect(page.getByText('Chỉ xem').first()).toBeVisible();
});

test(title('TC_CTB_57'), async ({ page }) => {
  note(test, 'deviation', 'The posts and the comment are made through the API.');
  const parent = await familyOf1A();
  const open = await createPost();
  const locked = await createPost({ allowComments: false });
  await addComment(parent.email, open, `Gia đình đã nhận thông báo ${RUN}`);
  for (const account of ['board1', 'office1']) {
    await login(page, account);
    await page.goto(`/contact-book?classId=${CLASS_1A}`);
    const post = page.getByTestId('read-only-post').filter({ hasText: open.title });
    await expect(post.getByTestId('read-only-comment')).toContainText('Gia đình đã nhận thông báo');
    await expect(post.getByRole('button')).toHaveCount(0);
    await expect(post.locator('input, textarea')).toHaveCount(0);
    await expect(page.getByTestId('read-only-post').filter({ hasText: locked.title })).toContainText('(Đã tắt bình luận)');
  }
});

test(title('TC_CTB_48'), async ({ page }) => {
  await openReadOnlyEvaluation(page);
  await expect(page.locator('main').getByRole('button', { name: /Chốt|Viết nhận xét|Sửa nhận xét|Mở khóa/ })).toHaveCount(0);
});
