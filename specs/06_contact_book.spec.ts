// Jira SSAWP-52 … SSAWP-68  (TC_CTB_04 … TC_CTB_24): class feed (posts, reactions, comments) and weekly student evaluations.
// Posts / evaluations are set up and driven through the API (as the Swagger-based Jira steps do); the parent feed is also opened in the UI.
import { APIRequestContext } from '@playwright/test';
import { test, expect } from '../lib/fixtures';
import { confirmDialog, login, note, toasts } from '../lib/ui';
import { apiAs } from '../lib/api';
import { childId, fileBuffer, notificationsOf, apiNow, today } from '../lib/data';

const file = (name: string, mime: string, bytes: number) => ({ file: { name, mimeType: mime, buffer: fileBuffer(name, bytes) } });
const CLASS_1A = 1;

async function newPost(teacher: APIRequestContext, over: Record<string, unknown> = {}) {
  const res = await teacher.post('/api/contact-book/posts', {
    data: { classId: CLASS_1A, title: `Bài đăng ${Date.now()}`, content: 'Mang đủ đồ', category: 'Activity', isPinned: true, allowComments: true, ...over },
  });
  const body = await res.json();
  expect(res.ok(), JSON.stringify(body)).toBeTruthy();
  return body.data as { id: number; title: string };
}
async function weekEvaluation(teacher: APIRequestContext, code: string, week: number, over: Record<string, unknown> = {}) {
  const parent = await apiAs('parent1');
  const studentId = code === 'HS002' ? 2 : await childId(parent, code);
  return teacher.post('/api/contact-book/evaluations', {
    data: { studentId, classId: CLASS_1A, evaluationDate: apiNow().toISOString().slice(0, 10), weekNumber: week, rating: 'Good', badges: [], teacherNote: 'Em chăm chỉ, cần luyện viết thêm', ...over },
  });
}

test('TC_CTB_04 [SSAWP-52] publish a post with a 5 MB attachment', async () => {
  note(test, 'expected', 'Jira gives no expected result; inferred: exactly 5 MB is accepted'); note(test, 'method', 'API upload');
  const teacher = await apiAs('teacher1');
  const res = await teacher.post('/api/contact-book/upload-attachment', { multipart: file('ngoai_khoa.jpg', 'image/jpeg', 5 * 1024 * 1024) });
  expect(res.status(), await res.text()).toBe(200);
  const up = (await res.json()).data;
  await newPost(teacher, { title: 'hoạt động ngoại khóa', content: 'Mang đủ đồ', attachments: [{ fileUrl: up.url, fileName: up.fileName, fileType: up.fileType, fileSizeBytes: up.fileSize }] });
});

test('TC_CTB_05 [SSAWP-53] attachment larger than 5 MB', async () => {
  note(test, 'expected', 'inferred: refused (4xx)'); note(test, 'method', 'API upload');
  const teacher = await apiAs('teacher1');
  const res = await teacher.post('/api/contact-book/upload-attachment', { multipart: file('video_hoat_dong.jpg', 'image/jpeg', 6 * 1024 * 1024) });
  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
});

test('TC_CTB_06 [SSAWP-54] unsupported attachment type', async () => {
  note(test, 'expected', 'inferred: refused (4xx)'); note(test, 'method', 'API upload');
  const teacher = await apiAs('teacher1');
  const res = await teacher.post('/api/contact-book/upload-attachment', { multipart: file('setup.exe', 'application/octet-stream', 2048) });
  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
});

test('TC_CTB_08 [SSAWP-55] parent opens the class feed of a linked child', async ({ page }) => {
  note(test, 'expected', 'Jira gives no expected result; inferred: published post is visible in the feed');
  const teacher = await apiAs('teacher1');
  const post = await newPost(teacher, { title: 'Họp phụ huynh đầu kỳ' });
  await login(page, 'parent1');
  await page.goto('/parent/contact-book');
  await page.getByText(/Class Feed|Bảng tin/i).first().click({ timeout: 3000 }).catch(() => undefined);
  await expect(page.locator('body')).toContainText(post.title);
});

test('TC_CTB_09 [SSAWP-56] parent likes a class post', async () => {
  note(test, 'expected', 'inferred: reaction count increases and survives reload'); note(test, 'method', 'API');
  const teacher = await apiAs('teacher1'); const parent = await apiAs('parent1');
  const post = await newPost(teacher);
  expect((await parent.post(`/api/contact-book/posts/${post.id}/reactions`, { data: { reactionType: 'Heart' } })).status()).toBe(200);
  const feed = (await (await parent.get(`/api/contact-book/classes/${CLASS_1A}/posts`)).json()).data as any[];
  const p = feed.find((x) => x.id === post.id);
  expect(p.userHasReacted).toBe(true);
  expect(p.reactionCount).toBeGreaterThanOrEqual(1);
});

test('TC_CTB_10 [SSAWP-57] parent comments on a class post', async () => {
  note(test, 'expected', 'inferred: comment saved and listed'); note(test, 'method', 'API');
  const teacher = await apiAs('teacher1'); const parent = await apiAs('parent1');
  const post = await newPost(teacher);
  const res = await parent.post(`/api/contact-book/posts/${post.id}/comments`, { data: { content: 'Gia đình sẽ tham dự đầy đủ, cảm ơn cô.' } });
  expect(res.status(), await res.text()).toBe(200);
  const feed = (await (await parent.get(`/api/contact-book/classes/${CLASS_1A}/posts`)).json()).data as any[];
  expect(JSON.stringify(feed.find((x) => x.id === post.id).comments)).toContain('Gia đình sẽ tham dự đầy đủ');
});

test('TC_CTB_11 [SSAWP-58] parent submits an empty comment', async () => {
  note(test, 'expected', 'inferred: refused (4xx)'); note(test, 'method', 'API');
  const teacher = await apiAs('teacher1'); const parent = await apiAs('parent1');
  const post = await newPost(teacher);
  const res = await parent.post(`/api/contact-book/posts/${post.id}/comments`, { data: { content: '' } });
  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
});

test('TC_CTB_12 [SSAWP-59] comment on a post with comments disabled', async () => {
  note(test, 'expected', 'inferred: refused (4xx)'); note(test, 'method', 'API');
  const teacher = await apiAs('teacher1'); const parent = await apiAs('parent1');
  const post = await newPost(teacher, { title: 'Lịch thi đua tuần 12', allowComments: false });
  const res = await parent.post(`/api/contact-book/posts/${post.id}/comments`, { data: { content: 'Em xin phép hỏi lịch' } });
  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
});

test('TC_CTB_13 [SSAWP-60] parent opens the feed of a class with no linked child', async () => {
  note(test, 'expected', 'inferred: forbidden (403) / refused'); note(test, 'method', 'API');
  const parent = await apiAs('parent1');
  const res = await parent.get('/api/contact-book/classes/3/posts');                      // 1C
  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
});

test('TC_CTB_14 [SSAWP-61] OVR-42 BR-58 UC-62 A1: the homeroom teacher removes a parent\'s inappropriate comment', async ({ page }) => {
  note(test, 'expected', 'inferred: comment deleted (MSG298)'); note(test, 'method', 'post and comment set up through the API; removal in the UI');
  const teacher = await apiAs('teacher1'); const parent = await apiAs('parent1');
  const post = await newPost(teacher);
  const commentText = `bình luận không phù hợp ${Date.now()}`;
  const created = await parent.post(`/api/contact-book/posts/${post.id}/comments`, { data: { content: commentText } });
  expect(created.ok(), await created.text()).toBeTruthy();

  await login(page, 'teacher1');
  await page.goto('/teacher/contact-book');
  // The comment row holds the text and, for the homeroom teacher, a delete button (OVR-42)
  const commentRow = page.locator('div', { hasText: commentText }).filter({ has: page.getByRole('button', { name: 'Xóa bình luận' }) }).last();
  await expect(commentRow).toBeVisible();
  // The app's confirmation dialog asks first (MSG45), not the browser's own box
  await commentRow.getByRole('button', { name: 'Xóa bình luận' }).click();
  await confirmDialog(page).getByRole('button', { name: 'Xóa', exact: true }).click();
  expect(await toasts(page)).toContain('Đã xóa bình luận.');                                 // MSG298
  await expect(page.getByText(commentText)).toHaveCount(0);

  const feed = (await (await teacher.get(`/api/contact-book/classes/${CLASS_1A}/posts`)).json()).data as any[];
  expect(JSON.stringify(feed.find((x) => x.id === post.id).comments)).not.toContain(commentText);
});

test('TC_CTB_16 [SSAWP-62] evaluation without the required conduct rating', async () => {
  note(test, 'expected', 'inferred: refused (4xx)'); note(test, 'method', 'API (the Jira form field "Conduct Rating" maps to `rating`)');
  const teacher = await apiAs('teacher1');
  const res = await weekEvaluation(teacher, 'HS002', 10, { rating: '' });
  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
});

/** one fixed week per test (a student can have one evaluation per week); re-runs on the same DB collide – use scripts/reset-db.sh */
// The school weeks the evaluation tests use, one each: weeks up to the current one (the server refuses a future week)
// that have no evaluation of HS001 yet (a second one in a week is refused). Found before the tests, because the demo
// data already evaluates many weeks and the current week depends on the school clock.
const WEEK = { CTB_17: 0, CTB_18: 0, CTB_20: 0, CTB_21: 0, CTB_22: 0, CTB_24: 0 };
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const DAYS_PER_WEEK = 7;

test.beforeAll(async () => {
  const office = await apiAs('office1');
  const parent = await apiAs('parent1');
  const year = (await (await office.get('/api/classes/school-years/active')).json()).data as { startDate: string };
  // Week 1 starts on the Monday of the week the school year starts in, as the server counts (EContactBookService)
  const start = new Date(`${year.startDate.slice(0, 10)}T00:00:00Z`);
  const daysSinceMonday = (start.getUTCDay() + 6) % 7;
  const week1Monday = start.getTime() - daysSinceMonday * MILLISECONDS_PER_DAY;
  const now = new Date(`${today()}T00:00:00Z`).getTime();
  const currentWeek = Math.max(1, Math.floor((now - week1Monday) / (DAYS_PER_WEEK * MILLISECONDS_PER_DAY)) + 1);
  const studentId = await childId(parent, 'HS001');
  const listed = await (await parent.get(`/api/contact-book/students/${studentId}/evaluations`)).json();
  const items = (listed.data?.items ?? listed.data ?? []) as { weekNumber: number }[];
  const taken = new Set(items.map((item) => item.weekNumber));
  const free: number[] = [];
  for (let week = currentWeek; week >= 1 && free.length < Object.keys(WEEK).length; week--) {
    if (!taken.has(week)) free.push(week);
  }
  const names = Object.keys(WEEK) as (keyof typeof WEEK)[];
  names.forEach((name, index) => { WEEK[name] = free[index] ?? 0; });
});

/** The week of a test; the test is skipped when no free school week was left for it. */
function weekFor(name: keyof typeof WEEK): number {
  test.skip(WEEK[name] === 0, 'no school week up to the current one is free of an HS001 evaluation');
  return WEEK[name];
}

test('TC_CTB_17 [SSAWP-63] second evaluation for the same student and week', async () => {
  note(test, 'expected', 'Jira gives no expected result; inferred: second submission is refused (4xx) – ambiguity: could be an update');
  const teacher = await apiAs('teacher1');
  const w = weekFor('CTB_17');
  expect((await weekEvaluation(teacher, 'HS001', w)).status()).toBe(200);
  const again = await weekEvaluation(teacher, 'HS001', w, { rating: 'Excellent' });
  expect(again.status()).toBeGreaterThanOrEqual(400);
  expect(again.status()).toBeLessThan(500);
});

test('TC_CTB_18 [SSAWP-64] non-homeroom teacher evaluates a student', async () => {
  note(test, 'expected', 'inferred: forbidden (4xx)'); note(test, 'method', 'API');
  const teacher = await apiAs('teacher1');
  const res = await teacher.post('/api/contact-book/evaluations', { data: { studentId: 31, classId: 2, evaluationDate: apiNow().toISOString().slice(0, 10), weekNumber: weekFor('CTB_18'), rating: 'Good', badges: [], teacherNote: 'x' } });
  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
});

test('TC_CTB_20 [SSAWP-65] parent reviews the child\'s evaluation', async ({ page }) => {
  note(test, 'expected', 'Jira gives no expected result; inferred: evaluation text visible to the parent');
  const teacher = await apiAs('teacher1');
  const w = weekFor('CTB_20');
  expect((await weekEvaluation(teacher, 'HS001', w, { teacherNote: `Nhận xét tuần ${w}` })).status()).toBe(200);
  const parent = await apiAs('parent1');
  const list = JSON.stringify(await (await parent.get(`/api/contact-book/students/${await childId(parent, 'HS001')}/evaluations`)).json());
  expect(list).toContain(`Nhận xét tuần ${w}`);
  await login(page, 'parent1');
  await page.goto('/parent/contact-book');
  await page.getByRole('button', { name: /Sổ nhận xét/ }).first().click();
  await expect(page.locator('body')).toContainText(`Nhận xét tuần ${w}`);
});

test('TC_CTB_21 [SSAWP-66] parent submits feedback and acknowledges the evaluation', async () => {
  note(test, 'method', 'API');
  const teacher = await apiAs('teacher1'); const parent = await apiAs('parent1');
  const w = weekFor('CTB_21');
  const ev = (await (await weekEvaluation(teacher, 'HS001', w)).json()).data;
  const res = await parent.post(`/api/contact-book/evaluations/${ev.id}/acknowledge`, { data: { parentFeedback: 'Cảm ơn cô, gia đình sẽ kèm cháu luyện viết mỗi tối' } });
  const body = await res.json();
  expect(res.status(), JSON.stringify(body)).toBe(200);
  expect(body.message).toContain('Đã xác nhận tiếp nhận thông tin và gửi phản hồi thành công.');  // MSG53, as in the SRS
  expect(body.data.isAcknowledged).toBe(true);
  expect(body.data.parentFeedback).toContain('luyện viết mỗi tối');
  expect(await notificationsOf('teacher1')).toContain('Phụ huynh đã ký nhận phiếu nhận xét');       // MSG317, as in the SRS
});

test('TC_CTB_22 [SSAWP-67] teacher edits an acknowledged evaluation', async () => {
  note(test, 'expected', 'inferred: refused (record locked)'); note(test, 'method', 'API');
  const teacher = await apiAs('teacher1'); const parent = await apiAs('parent1');
  const w = weekFor('CTB_22');
  const ev = (await (await weekEvaluation(teacher, 'HS001', w)).json()).data;
  await parent.post(`/api/contact-book/evaluations/${ev.id}/acknowledge`, { data: { parentFeedback: 'ok' } });
  const res = await weekEvaluation(teacher, 'HS001', w, { id: ev.id, rating: 'NeedsAttention' });
  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
});

test('TC_CTB_24 [SSAWP-68] teacher reviews the parent\'s feedback', async () => {
  note(test, 'expected', 'Jira gives no expected result; inferred: parent feedback is visible to the teacher'); note(test, 'method', 'API');
  const teacher = await apiAs('teacher1'); const parent = await apiAs('parent1');
  const w = weekFor('CTB_24');
  const ev = (await (await weekEvaluation(teacher, 'HS001', w)).json()).data;
  await parent.post(`/api/contact-book/evaluations/${ev.id}/acknowledge`, { data: { parentFeedback: `Phản hồi tuần ${w}` } });
  const roster = JSON.stringify(await (await teacher.get(`/api/contact-book/classes/${CLASS_1A}/evaluations/roster?weekNumber=${w}`)).json());
  expect(roster).toContain(`Phản hồi tuần ${w}`);
});
