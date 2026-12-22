// Reads the messages of one file row from the grouped boxes of an import preview (ImportMessageGroups.tsx).
//
// The student, staff and class imports list their errors, warnings and notes grouped by sheet and column: a group's
// line says where ("Column SĐT phụ huynh"), and its text when every row of the group has the same text; the rows are
// listed under it ("Row 3 HS2026003 Nguyễn Văn A: …"). A row with errors in three columns is in three groups.
//
// rowMessages() returns one entry per message of the row: the box it is in (import-errors, import-warnings,
// import-notes, class-import-errors), the group line and the row line. The groups do not have to be open: the text of a
// closed <details> element is read as well.
import type { Page } from '@playwright/test';

/** One entry per message of the row whose line (or shared group text) holds the identifier, e.g. a student code. */
export async function rowMessages(page: Page, identifier: string): Promise<string[]> {
  return page.evaluate((wanted) => {
    const entries: string[] = [];
    const groups = document.querySelectorAll('.import-errors__group');
    for (const group of Array.from(groups)) {
      const box = group.closest('.import-errors');
      const boxName = box?.getAttribute('data-testid') ?? '';
      const summary = group.querySelector('summary');
      const groupLine = (summary?.textContent ?? '').replace(/\s+/g, ' ').trim();
      const rowLines = group.querySelectorAll('.import-errors__list > li');
      for (const rowLine of Array.from(rowLines)) {
        // A long value is shortened on screen; its whole text is in the title of its key
        const titles: string[] = [];
        for (const key of Array.from(rowLine.querySelectorAll('[title]'))) {
          titles.push(key.getAttribute('title') ?? '');
        }
        const rowText = `${rowLine.textContent ?? ''} ${titles.join(' ')}`.replace(/\s+/g, ' ').trim();
        // A message about the identifier's own cell leaves the identifier out of the row line: the text quotes it,
        // on the row line or, when shared, on the group line
        if (rowText.includes(wanted) || groupLine.includes(wanted)) {
          entries.push(`[${boxName}] ${groupLine} | ${rowText}`);
        }
      }
    }
    return entries;
  }, identifier);
}

/** All the messages of the row as one text, for toContain checks. */
export async function rowMessagesText(page: Page, identifier: string): Promise<string> {
  const entries = await rowMessages(page, identifier);
  return entries.join('\n');
}
