import { expect, Locator, Page, test } from '@playwright/test';

/**
 * Helpers of the input specs (47 to 54): each one types a value into a box, presses the button and checks what the user is
 * told, that a refused value is never sent to the server, and that no value breaks the page. The specs press a button with
 * the Enter key: after a few refusals the messages at the edge of the page lie over the button and would catch the mouse.
 */

/** Text that a page must show as plain text and never run. It opens a browser alert when it is run. */
export const SCRIPT_TEXT = '<script>alert(1)</script>';
/** The same through an image that fails to load: it runs in pages that insert text as HTML. */
export const IMAGE_SCRIPT_TEXT = '<img src=x onerror=alert(1)>';
/** Text that changes a query when it is pasted into the SQL instead of sent as a value. */
export const SQL_TEXT = "' OR '1'='1";

/** A word of the given length without a space, made of one letter. */
export function lettersOf(length: number): string {
  return 'a'.repeat(length);
}

/** A sentence of exactly the given length, with spaces between its words and none at its ends. */
export function sentenceOf(length: number): string {
  const words = 'Gia đình đề nghị nhà trường xem xét ';
  const repeated = words.repeat(Math.ceil(length / words.length) + 1);
  const sentence = repeated.slice(0, length);
  // A space at the end would be trimmed by the form and make the text one character too short
  return sentence.endsWith(' ') ? `${sentence.slice(0, length - 1)}n` : sentence;
}

/** A person name of exactly the given length: two-letter words, each starting with a capital letter. */
export function nameOf(length: number): string {
  const repeated = 'An '.repeat(Math.ceil(length / 3) + 1).slice(0, length);
  return repeated.endsWith(' ') ? `${repeated.slice(0, length - 2)}na` : repeated;
}

/** The input specs press the button many times in one test, so they get more time than the usual test. */
export const INPUT_TEST_TIMEOUT_MS = 240_000;

const WRITING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

export type RefusedInput = {
  /** What is wrong with the value, shown as the step name. */
  label: string;
  /** Types the value(s). */
  fill: () => Promise<void>;
  /** The text the user must read. */
  message: string | RegExp;
};

/** Presses a button with the Enter key once it can be used: a form keeps its button off while it still loads or saves. */
export async function pressButton(button: Locator) {
  await expect(button).toBeEnabled();
  await button.press('Enter');
}

/** Watches one page while values are typed into it. Create it after the sign-in. */
export class InputProbe {
  /** Requests that change data, as "POST /api/students". */
  private writes: string[] = [];
  /** What must never happen: script errors, server errors and browser alerts. */
  private problems: string[] = [];

  constructor(private readonly page: Page) {
    page.on('request', (request) => {
      const address = new URL(request.url());
      if (WRITING_METHODS.includes(request.method()) && address.pathname.startsWith('/api/')) {
        this.writes.push(`${request.method()} ${address.pathname}`);
      }
    });
    page.on('response', (response) => {
      const smallestServerError = 500;
      if (response.status() >= smallestServerError) {
        this.problems.push(`server error ${response.status()} from ${response.request().method()} ${response.url()}`);
      }
    });
    page.on('pageerror', (error) => this.problems.push(`page error: ${error.message}`));
    page.on('dialog', (dialog) => {
      this.problems.push(`the browser showed "${dialog.message()}"`);
      void dialog.dismiss();
    });
  }

  /** Marks the messages on screen as read, so that the next check only sees new ones. */
  private async markMessagesAsRead() {
    this.writes = [];
    // A message under the mouse pointer never disappears, so the pointer waits in the corner of the page
    await this.page.mouse.move(0, 0);
    await this.page.locator('[role="status"]').evaluateAll((messages) => {
      for (const message of messages) message.setAttribute('data-read', message.textContent ?? '');
    });
  }

  /**
   * Whether a message with this text is on screen, `new` or `old`. The forms use one pop-up again and again for their
   * errors, so a pop-up that was read before counts as new once its text has changed.
   */
  private async hasMessage(age: 'new' | 'old', expected: string | RegExp): Promise<boolean> {
    const messages = await this.page.locator('[role="status"]').evaluateAll((elements) =>
      elements.map((element) => ({ text: element.textContent ?? '', readText: element.getAttribute('data-read') })));
    for (const message of messages) {
      const isOld = message.readText === message.text;
      const isExpected = typeof expected === 'string' ? message.text.includes(expected) : expected.test(message.text);
      if (isExpected && isOld === (age === 'old')) return true;
    }
    return false;
  }

  /**
   * Presses the button and waits for the message. When the same message is still on screen from the check before, a new one
   * cannot be told apart from it: then the old one is left to disappear and the button is pressed once more.
   */
  private async submitAndRead(expected: string | RegExp, submit: () => Promise<void>) {
    const wasOnScreen = await this.hasMessage('old', expected);
    await submit();
    const waitForNew = async (timeout: number) =>
      expect.poll(() => this.hasMessage('new', expected), { message: `the user reads: ${expected}`, timeout }).toBe(true);
    if (!wasOnScreen) {
      await waitForNew(10_000);
      return;
    }
    try {
      await waitForNew(1_500);
    } catch {
      await expect.poll(() => this.hasMessage('old', expected), { message: 'the message before disappears', timeout: 20_000 }).toBe(false);
      await submit();
      await waitForNew(10_000);
    }
  }

  /** The page did not break: no script ran, no server error, no page error. */
  expectNoProblem(label: string) {
    expect(this.problems, label).toEqual([]);
  }

  /** The value is refused in the browser: the message is shown and nothing is sent. */
  async refuses(input: RefusedInput, submit: () => Promise<void>) {
    await test.step(`refused: ${input.label}`, async () => {
      await input.fill();
      await this.markMessagesAsRead();
      await this.submitAndRead(input.message, submit);
      expect(this.writes, `nothing is sent for ${input.label}`).toEqual([]);
      this.expectNoProblem(input.label);
    });
  }

  /** The value is sent, and the server refuses it with a message (never with a server error). */
  async refusedByServer(input: RefusedInput, submit: () => Promise<void>) {
    await test.step(`refused by the server: ${input.label}`, async () => {
      await input.fill();
      await this.markMessagesAsRead();
      await this.submitAndRead(input.message, submit);
      expect(this.writes.length, `${input.label} reaches the server`).toBeGreaterThan(0);
      this.expectNoProblem(input.label);
    });
  }

  /** The value is refused with a message; whether the page or the server says it does not matter. */
  async refusedSomewhere(input: RefusedInput, submit: () => Promise<void>) {
    await test.step(`refused by the page or the server: ${input.label}`, async () => {
      await input.fill();
      await this.markMessagesAsRead();
      await this.submitAndRead(input.message, submit);
      this.expectNoProblem(input.label);
    });
  }

  /** The browser's own form check stops the value (a required box, a number outside min / max, a malformed email). */
  async blockedByBrowser(label: string, box: Locator, fill: () => Promise<void>, submit: () => Promise<void>) {
    await test.step(`stopped by the form check: ${label}`, async () => {
      await fill();
      await this.markMessagesAsRead();
      const isValid = await box.evaluate((element) => (element as HTMLInputElement).checkValidity());
      expect(isValid, `the box is marked as wrong for ${label}`).toBe(false);
      await submit();
      // A sent request would appear at once; the wait is short because nothing should happen
      await this.page.waitForTimeout(300);
      expect(this.writes, `nothing is sent for ${label}`).toEqual([]);
      this.expectNoProblem(label);
    });
  }

  /** The value is accepted: it is sent and the message of success is shown. */
  async accepts(input: RefusedInput, submit: () => Promise<void>) {
    await test.step(`accepted: ${input.label}`, async () => {
      await input.fill();
      await this.markMessagesAsRead();
      // A value that is accepted can be sent only once, so an earlier message with the same text has to go first
      await expect.poll(() => this.hasMessage('old', input.message), { message: 'the message before disappears', timeout: 20_000 }).toBe(false);
      await this.submitAndRead(input.message, submit);
      expect(this.writes.length, `${input.label} is sent`).toBeGreaterThan(0);
      this.expectNoProblem(input.label);
    });
  }
}

/** The box takes no more than `limit` characters: typing one more changes nothing. */
export async function expectTypingStopsAt(box: Locator, limit: number) {
  await box.fill('');
  // The last characters are typed key by key: fill() would pass by the box's own limit in some browsers
  await box.fill(lettersOf(limit - 1));
  await box.press('End');
  await box.pressSequentially('bc');
  const typed = await box.inputValue();
  expect(typed.length, `the box holds at most ${limit} characters`).toBe(limit);
  expect(typed.endsWith('b'), 'the character after the limit is dropped').toBe(true);
}

/** What a date box (DateInput) with its own error says for texts that are not a date it takes. */
export const NOT_A_DATE_TEXT = 'Ngày không hợp lệ: hãy nhập theo dạng DD/MM/YYYY.';

const TEXTS_THAT_ARE_NO_DATE = [
  { label: 'letters', text: 'hôm nay' },
  { label: 'a day that does not exist', text: '31/02/2026' },
  { label: 'month 13', text: '01/13/2026' },
  { label: 'day 0', text: '00/01/2026' },
  { label: 'year first', text: '2026-01-15' },
  { label: 'a two-digit year', text: '01/01/26' },
  { label: 'an unfinished date', text: '15/0' },
];

/** Types texts that are no date: each is kept as typed, marked as wrong, and gets the error under the box. */
export async function expectDateBoxRefusesOtherText(page: Page, boxId: string) {
  const box = page.locator(`#${boxId}`);
  for (const wrong of TEXTS_THAT_ARE_NO_DATE) {
    await test.step(`date box ${boxId}: ${wrong.label}`, async () => {
      await box.fill(wrong.text);
      await box.blur();
      await expect(box).toHaveValue(wrong.text);
      await expect(box).toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator(`#${boxId}-date-error`)).toHaveText(NOT_A_DATE_TEXT);
    });
  }
}

/** Types a real date outside the allowed range: the error under the box names the range. */
export async function expectDateBoxRefusesRange(page: Page, boxId: string, shownDate: string, message: RegExp) {
  const box = page.locator(`#${boxId}`);
  await box.fill(shownDate);
  await box.blur();
  await expect(box).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator(`#${boxId}-date-error`)).toHaveText(message);
}

export type SearchCheck = {
  box: Locator;
  /** Runs the search; leave it out when the list follows the typing. */
  submit?: () => Promise<void>;
  /** The rows (or cards) of the list. */
  rows: Locator;
  /** A text that at least one row of the list has. */
  known: string;
};

/** Checks one search box with texts that match, texts that match nothing and hostile texts. */
export async function checkSearchBox(page: Page, probe: InputProbe, search: SearchCheck) {
  const run = async (text: string) => {
    await search.box.fill(text);
    if (search.submit) await search.submit();
  };
  const matching = search.rows.filter({ hasText: search.known });

  await test.step(`finds "${search.known}"`, async () => {
    await run(search.known);
    await expect(matching.first()).toBeVisible();
  });
  await test.step('spaces around the text and capital letters do not matter', async () => {
    await run(`  ${search.known.toUpperCase()}  `);
    await expect(matching.first()).toBeVisible();
  });

  const textsWithoutMatch = [
    { label: 'text that no row has', text: 'zzqqxxkhongco' },
    { label: 'the wildcard % is plain text', text: 'zz%qq' },
    { label: 'the wildcard _ is plain text', text: 'zz_qq' },
    { label: 'SQL text', text: SQL_TEXT },
    { label: 'script text', text: SCRIPT_TEXT },
    { label: 'image script text', text: IMAGE_SCRIPT_TEXT },
    { label: '500 characters', text: lettersOf(500) },
  ];
  for (const other of textsWithoutMatch) {
    await test.step(`no row for ${other.label}`, async () => {
      await run(other.text);
      await expect(matching).toHaveCount(0);
      probe.expectNoProblem(other.label);
    });
  }

  await test.step('an emptied box, or spaces alone, shows the list again', async () => {
    await run('   ');
    await expect(search.rows.first()).toBeVisible();
    await run('');
    await expect(search.rows.first()).toBeVisible();
    probe.expectNoProblem('an emptied search box');
  });
}

/** A small file of a real type (it starts with the bytes of that type). */
export type UploadFile = { name: string; mimeType: string; buffer: Buffer };
