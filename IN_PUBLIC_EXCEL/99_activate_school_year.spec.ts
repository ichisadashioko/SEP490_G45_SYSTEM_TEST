// One case of the sheet "1. Student & Class Workflow": activating a school year archives the active one with its classes,
// and an archived year cannot be activated again. So this case runs last, and the database copy is of no use afterwards.
import { expect, test } from '../lib/fixtures';
import { confirmDialog } from '../lib/ui';
import { BEFORE_CUTOFF, SCHOOL_DAY, message, setSchoolClock, title } from './cases';
import { createStudent, newestAuditLogs } from './people';
import { addClass, classCard, createYear, giveTeacher, openClasses, placeStudents, schoolYears, yearBox } from './school_years';

test(title('TC_SPC_159'), async ({ page }) => {
  await setSchoolClock(SCHOOL_DAY, BEFORE_CUTOFF);
  const year = await createYear(2028);
  const CLASS_NAMES = ['3A', '3B'];
  for (const className of CLASS_NAMES) {
    const group = await addClass(year.id, className);
    await giveTeacher(year.id, group.id);
    await placeStudents(group.id, [(await createStudent()).id]);
  }
  await openClasses(page, year.id);
  for (const className of CLASS_NAMES) {
    await classCard(page, className).getByRole('button', { name: 'Đánh dấu đã rà soát' }).click();
    await expect(message(page, `Đã đánh dấu Lớp ${className} là Đã rà soát.`)).toBeVisible();
  }
  await expect(page.getByTestId('draft-year-banner')).toContainText('Đã rà soát 2 / 2 lớp');
  await page.getByRole('button', { name: 'Kích hoạt năm học' }).click();
  await confirmDialog(page).getByRole('button', { name: 'Kích hoạt', exact: true }).click();
  await expect(message(page, `Đã kích hoạt năm học ${year.yearName}.`)).toBeVisible();
  await expect(yearBox(page)).toContainText('(Hiện tại)');
  const years = await schoolYears();
  expect(years.find((other) => other.id === year.id)?.status).toBe('Active');
  expect(years.find((other) => other.yearName === '2026-2027')?.status).toBe('Archived');
  expect(await newestAuditLogs()).toContain('SCHOOL_YEAR_ACTIVATE');
});
