import { expect, Locator, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { PASSWORD, loginName } from './api';

/** Logs in through the login page (Vietnamese UI). */
export async function login(page: Page, account: string, password = PASSWORD) {
  // Sign out first: the login page sends a signed-in user straight to the dashboard, so a second login() in the
  // same test (e.g. as another account) would find no login form. A new page (about:blank) has no session yet.
  const pageShowsTheApp = page.url().startsWith('http');
  if (pageShowsTheApp) {
    await logout(page);
  }
  await page.goto('/login');
  await page.locator('input').first().fill(loginName(account));
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await expect(page).not.toHaveURL(/\/login/);
}

export async function logout(page: Page) {
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
}

/** Text of all react-hot-toast toasts currently visible. */
export async function toasts(page: Page, timeout = 6000): Promise<string> {
  const t = page.locator('[role="status"]');
  await t.first().waitFor({ state: 'visible', timeout }).catch(() => undefined);
  await page.waitForTimeout(1200); // let follow-up toasts (e.g. result after a validation toast) appear
  return (await t.allInnerTexts()).join(' | ');
}

/**
 * Picks an option of the app's CustomSelect: a combobox button that opens a listbox (not a native <select>).
 * `combobox` is the dropdown's locator; `option` is the option's visible text (a string or a pattern).
 */
export async function chooseOption(page: Page, combobox: Locator, option: string | RegExp) {
  await combobox.click();
  await page.getByRole('option', { name: option }).first().click();
}

/**
 * Sets a list's PaginationBar ("Mỗi trang:") to its largest page size, so a row of a long list (a used database)
 * is on the first page.
 */
export async function showLargestPage(page: Page) {
  await page.locator('label', { hasText: 'Mỗi trang:' }).getByRole('combobox').first().click();
  await page.getByRole('option').last().click();
}

/** Opens the header notification bell and returns the dropdown text. */
export async function bellText(page: Page): Promise<string> {
  await page.getByRole('button', { name: /^Thông báo/ }).click();
  await page.waitForTimeout(800);
  return await page.locator('body').innerText();
}

/** Marks a test with how its expected result was obtained. */
export function note(test: { info(): { annotations: { type: string; description?: string }[] } }, type: string, description: string) {
  test.info().annotations.push({ type, description });
}

/**
 * The app's own confirmation dialog (ConfirmDialog / useConfirm), which replaces the browser's window.confirm.
 * Answer it with `.getByRole('button', { name: … })`: the confirm text, or 'Hủy'.
 */
export function confirmDialog(page: Page) {
  return page.locator('dialog.dialog[open]');
}

/**
 * Fills the guardian section of the "Thêm hồ sơ học sinh mới" form (OVR-15: name, relationship, address and a phone
 * number or an email). Pass '' to leave a field empty.
 */
export async function fillNewStudentGuardian(
  page: Page,
  g: { name?: string; phone?: string; email?: string; address?: string } = {},
) {
  await page.getByPlaceholder('Nguyễn Văn Nam').fill(g.name ?? 'Phụ Huynh Mẫu');
  await page.getByPlaceholder('0912345678').fill(g.phone ?? '0912345678');
  if (g.email !== undefined) await page.getByPlaceholder('ten@example.com').fill(g.email);
  await page.getByPlaceholder('Địa chỉ liên hệ của phụ huynh').fill(g.address ?? '12 Phố Huế, Hà Nội');
}

/**
 * Types an ISO date ("2026-09-01") into the app's date box (DateInput) the way a user does, day first: "01/09/2026".
 * The box's calendar picker is a hidden input[type="date"]; tests type in the visible text box instead.
 */
export async function fillDate(box: Locator, isoDate: string) {
  await box.fill(isoDate.split('-').reverse().join('/'));
  await box.blur();
}

/** WCAG 2.2 AA rule tags checked by axe (code/docs/ui-guidelines.md). */
const WCAG_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/** The smallest font size allowed for visible text, in CSS pixels (--fs-xs). */
const MIN_FONT_SIZE_PX = 12;

/**
 * Checks the page against the UI guideline: axe's WCAG 2.2 AA rules (text contrast and the rest) find nothing, and
 * no visible text is smaller than 12 px. Call it after the page has loaded its data.
 */
export async function expectReadable(page: Page) {
  const axeResult = await new AxeBuilder({ page }).withTags(WCAG_AA_TAGS).analyze();
  const problems: string[] = [];
  for (const violation of axeResult.violations) {
    for (const node of violation.nodes) {
      problems.push(`${violation.id}: ${node.target.join(' ')} – ${node.failureSummary ?? ''}`);
    }
  }

  const tooSmallTexts = await page.evaluate((minimumPx) => {
    const found: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let textNode = walker.nextNode();
    while (textNode) {
      const text = (textNode.textContent ?? '').trim();
      const element = textNode.parentElement;
      if (text !== '' && element) {
        const style = window.getComputedStyle(element);
        const box = element.getBoundingClientRect();
        const isVisible = style.visibility !== 'hidden' && style.display !== 'none' && box.width > 0 && box.height > 0;
        const sizePx = parseFloat(style.fontSize);
        if (isVisible && sizePx < minimumPx) {
          found.push(`${sizePx}px: "${text.slice(0, 40)}"`);
        }
      }
      textNode = walker.nextNode();
    }
    return found;
  }, MIN_FONT_SIZE_PX);
  for (const text of tooSmallTexts) {
    problems.push(`text below ${MIN_FONT_SIZE_PX}px – ${text}`);
  }

  expect(problems, problems.join('\n')).toEqual([]);
}

/**
 * Fails when the page scrolls sideways or an element sticks out of the screen with no scroll box of its own around it
 * (WCAG 1.4.10 Reflow; code/docs/ui-guidelines.md, "Small screens"). A wide table inside an overflow-x: auto box is fine.
 */
export async function expectNoSidewaysScroll(page: Page) {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const screenWidth = window.innerWidth;
    // One pixel of rounding is allowed
    const tolerancePx = 1;

    const pageWidth = document.scrollingElement ? document.scrollingElement.scrollWidth : screenWidth;
    if (pageWidth > screenWidth + tolerancePx) {
      found.push(`the page is ${pageWidth}px wide on a ${screenWidth}px screen (sideways scroll)`);
    }

    /**
     * True when the element sits in a box that scrolls sideways and that box itself fits on the screen. A box that only
     * hides or clips its overflow does not count: content cut off on a phone is the bug this check looks for.
     */
    function isInsideFittingScrollBox(element: Element): boolean {
      let ancestor = element.parentElement;
      while (ancestor && ancestor !== document.body) {
        const overflowX = window.getComputedStyle(ancestor).overflowX;
        const scrolls = overflowX === 'auto' || overflowX === 'scroll';
        if (scrolls) {
          const box = ancestor.getBoundingClientRect();
          const boxFits = box.left >= -tolerancePx && box.right <= screenWidth + tolerancePx;
          if (boxFits) return true;
        }
        ancestor = ancestor.parentElement;
      }
      return false;
    }

    /** True inside a fixed box (the closed phone menu parked off-screen, toasts): it never makes the page scroll. */
    function isInsideFixedBox(element: Element): boolean {
      let current: Element | null = element;
      while (current && current !== document.body) {
        if (window.getComputedStyle(current).position === 'fixed') return true;
        current = current.parentElement;
      }
      return false;
    }

    const reported: Element[] = [];
    for (const element of Array.from(document.body.querySelectorAll('*'))) {
      // Decorative shapes are hidden from assistive technology and may be clipped
      if (element.closest('[aria-hidden="true"]')) continue;
      const style = window.getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      const sticksOut = box.right > screenWidth + tolerancePx || box.left < -tolerancePx;
      if (!sticksOut) continue;
      if (isInsideFittingScrollBox(element)) continue;
      if (isInsideFixedBox(element)) continue;
      // Report the outermost element only: its children stick out because it does
      let parentReported = false;
      for (const earlier of reported) {
        if (earlier.contains(element)) parentReported = true;
      }
      if (parentReported) continue;
      reported.push(element);
      let name = element.tagName.toLowerCase();
      if (typeof element.className === 'string' && element.className.trim() !== '') {
        name = name + '.' + element.className.trim().replaceAll(' ', '.');
      }
      const text = (element.textContent ?? '').trim().slice(0, 40);
      found.push(`${name} spans ${Math.round(box.left)}..${Math.round(box.right)}px: "${text}"`);
    }
    return found;
  });
  expect(problems, problems.join('\n')).toEqual([]);
}

/**
 * The attendance sheet shows 15 students a page: goes back to page 1, then forward until the student's status buttons
 * show, and scrolls to them. Unsaved choices of other pages stay (they live in the sheet's draft, not in the page).
 */
export async function showStudentOnSheet(page: Page, fullName: string) {
  const previous = page.getByRole('button', { name: 'Trước' });
  const next = page.getByRole('button', { name: 'Sau' });
  const group = page.getByRole('radiogroup', { name: `Trạng thái của ${fullName}` });
  // Wait for the sheet itself (after a reload or a back navigation it loads again)
  await expect(page.getByRole('radiogroup').first()).toBeVisible();
  while ((await previous.count()) > 0 && (await previous.isEnabled())) {
    await previous.click();
  }
  for (let pageNumber = 1; pageNumber <= 10; pageNumber++) {
    if (await group.isVisible()) break;
    const hasNextPage = (await next.count()) > 0 && (await next.isEnabled());
    if (!hasNextPage) break;
    await next.click();
  }
  await expect(group).toBeVisible();
  await group.scrollIntoViewIfNeeded();
}
