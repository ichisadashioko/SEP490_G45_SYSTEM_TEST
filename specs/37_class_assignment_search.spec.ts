// The popup that assigns students to a class (UC-16) shows the result of the latest search (no Jira key).
// Every change of the search text sends a new request. When the answer to the first, unfiltered request arrives after the
// search result, it must not replace it. The test delays that first answer. It only reads: nobody is assigned.
import { test, expect } from '../lib/fixtures';
import { chooseOption, login, note } from '../lib/ui';
import { apiAs } from '../lib/api';

/** How long the first answer is held back: longer than the search needs (300 ms typing delay and its own answer). */
const FIRST_ANSWER_DELAY_MS = 2_500;

type SchoolYear = { id: number; yearName: string; status: string };
type ClassItem = { id: number; className: string };
type EligibleStudent = { studentCode: string };

test('UC16_SEARCH_01: a late answer to an older request does not replace the search result', async ({ page }) => {
  note(test, 'deviation', 'the first answer of the server is delayed on purpose');

  // Run-time data: a class whose school year has at least two students without a class
  const office = await apiAs('office1');
  const years = ((await (await office.get('/api/classes/school-years')).json()).data ?? []) as SchoolYear[];
  let choice: { year: SchoolYear; cls: ClassItem; studentCode: string } | null = null;
  for (const year of years) {
    if (choice || year.status === 'Archived') continue;
    const classesBody = await (await office.get(`/api/classes?schoolYearId=${year.id}`)).json();
    const classes = (classesBody.data?.items ?? classesBody.data ?? []) as ClassItem[];
    if (classes.length === 0) continue;
    const eligibleBody = await (await office.get(`/api/classes/${classes[0].id}/eligible-students/paged?pageIndex=1&pageSize=5`)).json();
    const eligible = (eligibleBody.data?.items ?? []) as EligibleStudent[];
    if (eligible.length >= 2) {
      choice = { year, cls: classes[0], studentCode: eligible[0].studentCode };
    }
  }
  test.skip(!choice, 'needs a class and two students without a class in the same school year');
  const { year, cls, studentCode } = choice!;

  let requestCount = 0;
  let firstAnswerArrived = false;
  await page.route('**/eligible-students/**', async (route) => {
    requestCount++;
    const isFirstRequest = requestCount === 1;
    if (isFirstRequest) {
      await new Promise((resolve) => setTimeout(resolve, FIRST_ANSWER_DELAY_MS));
    }
    const answer = await route.fetch();
    await route.fulfill({ response: answer });
    if (isFirstRequest) {
      firstAnswerArrived = true;
    }
  });

  await login(page, 'office1');
  await page.goto('/classes');
  await chooseOption(page, page.getByRole('combobox', { name: /Năm học/ }).first(), new RegExp(year.yearName));
  await page.locator('.class-card', { hasText: `Lớp ${cls.className}` }).getByRole('button', { name: 'Chi tiết lớp' }).click();
  await page.getByRole('button', { name: /Xếp thêm học sinh/ }).click();
  await page.getByPlaceholder('Tìm theo mã học sinh hoặc họ tên...').fill(studentCode);

  const studentRows = page.locator('table.data-table', { hasText: 'Chọn' }).locator('tbody tr');
  await expect(studentRows).toHaveCount(1);
  await expect(studentRows.first()).toContainText(studentCode);

  // The old, unfiltered answer arrives now: the search result stays
  await expect.poll(() => firstAnswerArrived).toBe(true);
  await page.waitForTimeout(500);
  await expect(studentRows).toHaveCount(1);
  await expect(studentRows.first()).toContainText(studentCode);
});
