// Every action control does something (18/12/2026, after "In danh sách" on the Teacher roster printed blank pages).
// Each screen of lib/screens.ts is opened for its role, and every visible, enabled button and link in the page
// content (not the side menu or the header) is pressed once, on a freshly opened page each time. A control passes when
// pressing it has an effect that can be seen or measured:
//  - the address changes, a dialog or popover opens, the page content changes, a request is sent, a file is
//    downloaded or a new tab opens;
//  - a print starts, and the page that would be printed has text on it (not blank).
// A control with no effect, a script error on the page or a blank print is a finding, and the test fails.
// Links to other sites (tel:, Zalo, YouTube) are not followed; they only need an address.
//
// Pressing buttons changes data (a quick fill, a save), so run this spec only on a database copy:
//   scripts/run-on-copy.sh specs/43_action_buttons.spec.ts
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../lib/fixtures';
import { login, note } from '../lib/ui';
import { ROLE_SCREENS, waitUntilLoaded, type Screen } from '../lib/screens';

test.describe.configure({ mode: 'parallel' });
test.use({ viewport: { width: 1280, height: 800 } });

/** The page content, without the side menu and the header. */
const CONTENT = 'main.layout-content';
/** The controls that are pressed: buttons, links and elements that act as buttons. */
const CONTROLS = `${CONTENT} button, ${CONTENT} a[href], ${CONTENT} [role="button"]`;
// A native <select> is not pressed: it opens the system's list, outside the page
/** Most controls pressed on one screen (a long table has the same row buttons many times). */
const MAX_CONTROLS_PER_SCREEN = 40;
/** How many times the same label is pressed on one screen (e.g. "Chi tiết" on each row: the first two are enough). */
const MAX_SAME_LABEL = 2;
/** Rows of a table or list whose controls are pressed: every row has the same buttons, the first two are enough. */
const MAX_ROWS = 2;
/** A row of a table or a list, whose controls repeat in every row. */
const ROW = 'tbody tr, li, .mobile-item-card, [role="row"]';
/** Time given to a control to show its effect after it is pressed, in milliseconds. */
const EFFECT_WAIT_MS = 900;
/** Longest wait until a control can be pressed, in milliseconds. */
const PRESS_TIMEOUT_MS = 8000;
/** Least number of characters a printed page must have to count as not blank. */
const MIN_PRINTED_CHARACTERS = 20;

/** Labels of controls that are not pressed, with the reason. */
const SKIPPED_LABELS: { label: RegExp; reason: string }[] = [
  { label: /đăng xuất/i, reason: 'signs out' },
];

type Control = { label: string; sameLabelIndex: number };
type Effect = { kind: string; detail: string };

/** A short, readable name of a control: its text, or its screen reader label, or its title. */
async function labelOf(control: Locator): Promise<string> {
  return control.evaluate((element) => {
    const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
    const aria = element.getAttribute('aria-label') ?? '';
    const title = element.getAttribute('title') ?? '';
    return (text || aria || title || element.tagName.toLowerCase()).slice(0, 60);
  });
}

/** The visible, enabled controls of the page content, each named by its label and its place among equal labels. */
async function listControls(page: Page): Promise<Control[]> {
  const controls: Control[] = [];
  const seen = new Map<string, number>();
  const all = page.locator(CONTROLS);
  const count = await all.count();
  for (let index = 0; index < count; index++) {
    const control = all.nth(index);
    if (!(await control.isVisible()) || !(await control.isEnabled())) continue;
    if (await isCurrentChoice(control)) continue;
    const rowIndex = await control.evaluate((element, rowSelector) => {
      const row = element.closest(rowSelector);
      if (!row || !row.parentElement) return 0;
      return Array.prototype.indexOf.call(row.parentElement.children, row);
    }, ROW);
    if (rowIndex >= MAX_ROWS) continue;
    const label = await labelOf(control);
    const sameLabelIndex = seen.get(label) ?? 0;
    seen.set(label, sameLabelIndex + 1);
    if (sameLabelIndex >= MAX_SAME_LABEL) continue;
    controls.push({ label, sameLabelIndex });
    if (controls.length >= MAX_CONTROLS_PER_SCREEN) break;
  }
  return controls;
}

/**
 * True for a control that shows the current choice (the open tab, the selected status, the current page): pressing it
 * again rightly changes nothing.
 */
async function isCurrentChoice(control: Locator): Promise<boolean> {
  return control.evaluate((element) => {
    for (const attribute of ['aria-selected', 'aria-checked', 'aria-pressed']) {
      if (element.getAttribute(attribute) === 'true') return true;
    }
    const current = element.getAttribute('aria-current');
    if (current !== null && current !== 'false') return true;
    const classes = ' ' + (element.getAttribute('class') ?? '') + ' ';
    return classes.includes(' active ') || classes.includes(' is-active ') || classes.includes('--active ');
  });
}

/** Finds a control again on a freshly opened page, by its label and its place among equal labels. */
async function findControl(page: Page, wanted: Control): Promise<Locator | null> {
  const all = page.locator(CONTROLS);
  const count = await all.count();
  let sameLabelIndex = 0;
  for (let index = 0; index < count; index++) {
    const control = all.nth(index);
    if (!(await control.isVisible()) || !(await control.isEnabled())) continue;
    if ((await labelOf(control)) !== wanted.label) continue;
    if (sameLabelIndex === wanted.sameLabelIndex) return control;
    sameLabelIndex += 1;
  }
  return null;
}

/** A fingerprint of what the page shows: the content's text and markup size, and the open dialogs. */
async function pageFingerprint(page: Page): Promise<string> {
  return page.evaluate((contentSelector) => {
    const content = document.querySelector(contentSelector);
    const text = content ? (content as HTMLElement).innerText : '';
    const markupSize = content ? content.innerHTML.length : 0;
    const dialogs = document.querySelectorAll('[role="dialog"], dialog[open], .modal-overlay, [role="listbox"], [role="menu"]').length;
    const bodyChildren = document.body.children.length;
    // Toasts sit outside the page content (react-hot-toast puts them under <body>)
    const toasts = Array.from(document.querySelectorAll('[role="status"], [role="alert"]')).map((toast) => toast.textContent).join('|');
    // Which controls are selected: moving a selection from one control to another keeps the markup the same size
    const selected = Array.from(content ? content.querySelectorAll('[aria-pressed="true"], [aria-checked="true"], [aria-selected="true"]') : [])
      .map((element, index) => `${index}:${(element.closest('[role="radiogroup"]')?.getAttribute('aria-label') ?? '')}:${element.textContent}`)
      .join('|');
    return `${text.length}:${markupSize}:${dialogs}:${bodyChildren}:${toasts}:${selected}:${text}`;
  }, CONTENT);
}

/** Unsaved drafts the app keeps in the browser (the attendance sheet's), cleared so that every press starts fresh. */
const STORED_DRAFT_PREFIXES = ['sawp.attendanceDraft'];

/** Opens the screen and records the print calls instead of opening the browser's print dialog. */
async function openScreen(page: Page, screen: Screen) {
  if (page.url().startsWith('http')) {
    await page.evaluate((prefixes) => {
      for (const key of Object.keys(window.localStorage)) {
        if (prefixes.some((prefix) => key.startsWith(prefix))) window.localStorage.removeItem(key);
      }
    }, STORED_DRAFT_PREFIXES);
  }
  // The pointer still rests where it pressed last. Cards and buttons slide when it is over them, which would move the next
  // control while it is pressed: take the pointer away and ask the app for no motion
  await page.mouse.move(0, 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(screen.path);
  await waitUntilLoaded(page, screen);
  await page.evaluate(() => {
    const record = window as unknown as { __printCalls: number };
    record.__printCalls = 0;
    window.print = () => {
      record.__printCalls += 1;
    };
  });
}

/** The text a printer would get from the page as it is now (print styles applied). */
async function printedText(page: Page): Promise<string> {
  await page.emulateMedia({ media: 'print' });
  const text = await page.evaluate(() => document.body.innerText.trim());
  await page.emulateMedia({ media: 'screen' });
  return text;
}

/** Presses one control and returns its effects; an empty list means nothing happened. */
async function pressAndWatch(page: Page, control: Locator): Promise<{ effects: Effect[]; errors: string[] }> {
  const effects: Effect[] = [];
  const errors: string[] = [];
  const startAddress = page.url();
  const startFingerprint = await pageFingerprint(page);

  const onRequest = (request: import('@playwright/test').Request) => {
    if (request.url().includes('/api/')) effects.push({ kind: 'request', detail: `${request.method()} ${new URL(request.url()).pathname}` });
  };
  const onDownload = (download: import('@playwright/test').Download) => effects.push({ kind: 'download', detail: download.suggestedFilename() });
  const onPopup = () => effects.push({ kind: 'new tab', detail: '' });
  const onFileChooser = () => effects.push({ kind: 'file chooser', detail: '' });
  // A browser confirm or alert box (Playwright closes it); the app's own dialogs are found by the page fingerprint
  const onDialog = (dialog: import('@playwright/test').Dialog) => {
    effects.push({ kind: 'browser dialog', detail: dialog.message().slice(0, 60) });
    void dialog.dismiss().catch(() => undefined);
  };
  const onError = (error: Error) => errors.push(error.message);
  page.on('request', onRequest);
  page.on('download', onDownload);
  page.on('popup', onPopup);
  page.on('pageerror', onError);
  page.on('filechooser', onFileChooser);
  page.on('dialog', onDialog);

  try {
    await control.scrollIntoViewIfNeeded();
    await control.click({ timeout: PRESS_TIMEOUT_MS });
  } catch (error) {
    errors.push(`could not press it: ${(error as Error).message.split('\n')[0]}`);
  }
  await page.waitForTimeout(EFFECT_WAIT_MS);

  page.off('request', onRequest);
  page.off('download', onDownload);
  page.off('popup', onPopup);
  page.off('pageerror', onError);
  page.off('filechooser', onFileChooser);
  page.off('dialog', onDialog);

  if (page.url() !== startAddress) effects.push({ kind: 'address', detail: new URL(page.url()).pathname });
  const printCalls = await page.evaluate(() => (window as unknown as { __printCalls?: number }).__printCalls ?? 0).catch(() => 0);
  if (printCalls > 0) {
    const text = await printedText(page);
    if (text.length < MIN_PRINTED_CHARACTERS) {
      errors.push(`prints a blank page (${text.length} characters)`);
    } else {
      effects.push({ kind: 'print', detail: `${text.length} characters` });
    }
  }
  // The browser's own form check (a required field left empty) shows a bubble outside the page
  const invalidFields = await page.evaluate(() => document.querySelectorAll('form :invalid').length).catch(() => 0);
  if (effects.length === 0 && errors.length === 0 && invalidFields > 0) {
    effects.push({ kind: 'form check', detail: `${invalidFields} required fields` });
  }
  if (effects.length === 0 && errors.length === 0) {
    const endFingerprint = await pageFingerprint(page).catch(() => startFingerprint);
    if (endFingerprint !== startFingerprint) effects.push({ kind: 'page changed', detail: '' });
  }
  return { effects, errors };
}

/** A link to another site only needs an address; it is not followed. */
async function externalLinkProblem(control: Locator): Promise<string | null | 'not external'> {
  const href = await control.evaluate((element) => element.getAttribute('href'));
  if (href === null) return 'not external';
  const external = href.startsWith('tel:') || href.startsWith('mailto:') || href.startsWith('http');
  if (!external) return 'not external';
  const ownSite = href.startsWith('http://localhost') || href.startsWith('http://127.0.0.1');
  if (ownSite) return 'not external';
  if (href === 'tel:' || href.endsWith('zalo.me/')) return `links to an empty address (${href})`;
  return null;
}

for (const screen of ROLE_SCREENS) {
  test(`BTN_01 every action control on ${screen.title} has an effect`, async ({ page }) => {
    test.setTimeout(15 * 60 * 1000);
    await login(page, screen.account ?? '');
    await openScreen(page, screen);
    const controls = await listControls(page);
    note(test, 'controls', `${controls.length} controls pressed on ${screen.path}`);

    const findings: string[] = [];
    for (const wanted of controls) {
      const skipped = SKIPPED_LABELS.find((rule) => rule.label.test(wanted.label));
      if (skipped) {
        note(test, 'skipped', `"${wanted.label}": ${skipped.reason}`);
        continue;
      }
      await openScreen(page, screen);
      const control = await findControl(page, wanted);
      if (control === null) {
        // An earlier press changed the data (e.g. a quick fill), so this row button is gone; not a defect
        note(test, 'gone', `"${wanted.label}" #${wanted.sameLabelIndex + 1} is no longer on the page`);
        continue;
      }
      const external = await externalLinkProblem(control);
      if (external !== 'not external') {
        if (external) findings.push(`"${wanted.label}": ${external}`);
        continue;
      }
      const { effects, errors } = await pressAndWatch(page, control);
      for (const error of errors) findings.push(`"${wanted.label}": ${error}`);
      if (effects.length === 0 && errors.length === 0) findings.push(`"${wanted.label}": pressing it has no visible effect`);
      else if (effects.length > 0) note(test, 'effect', `"${wanted.label}": ${effects.map((effect) => `${effect.kind} ${effect.detail}`.trim()).join(', ')}`);
    }

    for (const finding of findings) note(test, 'finding', finding);
    expect(findings, `Controls on ${screen.title} (${screen.path}) with a problem`).toEqual([]);
  });
}
