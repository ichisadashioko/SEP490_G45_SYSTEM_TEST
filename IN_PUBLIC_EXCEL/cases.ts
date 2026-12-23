// What the automated cases of the System Test workbook share (IN_PUBLIC_EXCEL/*.spec.ts).
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { API } from '../lib/api';
import { expect, test } from '../lib/fixtures';

type WorkbookCase = { id: string; description: string };
const CASES_FILE = path.join(__dirname, 'test_cases.json');
const descriptions = new Map<string, string>();
for (const workbookCase of JSON.parse(fs.readFileSync(CASES_FILE, 'utf8')) as WorkbookCase[]) {
  descriptions.set(workbookCase.id, workbookCase.description);
}

/** The test title of a case: its id and its description in the workbook. */
export function title(id: string): string {
  const description = descriptions.get(id);
  if (description === undefined) throw new Error(`${id} is not in test_cases.json`);
  return `${id} ${description}`;
}

/** A case that no test can check: it is listed in the report as skipped, with the reason. */
export function notAutomated(id: string, reason: string) {
  test.skip(title(id), { annotation: { type: 'not automated', description: reason } }, () => {});
}

export const NO_ACCESS = 'Bạn không có quyền truy cập trang này.';

/** A page of another role: the message, the way back to the dashboard. */
export async function expectNoAccess(page: Page, address: string) {
  await page.goto(address);
  await expect(message(page, NO_ACCESS), `the message for ${address}`).toBeVisible();
  await expect(page, address).toHaveURL(/\/dashboard$/);
}

/** A pop-up message that contains the text. */
export function message(page: Page, text: string | RegExp) {
  return page.locator('[role="status"]').filter({ hasText: text }).first();
}

/** Letters and digits that differ in every run, for names and codes that must be new. */
export const RUN = Date.now().toString(36);

/** The address of the demo database's API. These cases change accounts, classes and requests, so they never run there. */
const DEMO_API_PORT = ':5299';
if (API.includes(DEMO_API_PORT)) {
  throw new Error('The workbook cases change a lot of data: run them on a database copy with scripts/run-excel-cases.sh.');
}

/** A Monday of the demo data: every class has lunch registrations on this day. */
export const SCHOOL_DAY = '2026-12-14';
export const BEFORE_CUTOFF = '07:00:00';
export const AFTER_CUTOFF = '09:00:00';

/** Moves the school clock of the API under test (a development-only address), so a case has the day and hour it needs. */
export async function setSchoolClock(date: string, time: string) {
  const answer = await fetch(`${API}/api/dev/clock`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ schoolTime: `${date}T${time}` }),
  });
  if (!answer.ok) throw new Error(`The school clock was not moved: ${answer.status}`);
}

/** Opens every closed group of the side menu and returns the texts of its groups and items. */
export async function sideMenu(page: Page): Promise<string[]> {
  const menu = page.locator('nav.sidebar-nav');
  await expect(menu).toBeVisible();
  const closedGroups = menu.locator('button[aria-expanded="false"]');
  while (await closedGroups.count() > 0) {
    await closedGroups.first().click();
  }
  const entries: string[] = [];
  for (const text of await menu.locator('a, button').allInnerTexts()) entries.push(text.trim());
  return entries;
}

/** The visible rows of the tables of the page (some lists have a hidden copy for phones). */
export function bodyRows(page: Page) {
  return page.locator('tbody tr').filter({ visible: true });
}

/** The app does what the case asks, but in another way than the workbook writes (another label, another message). */
export function differsFromWorkbook(difference: string) {
  test.info().annotations.push({ type: 'differs from the workbook', description: difference });
}
