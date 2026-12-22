// Confirmation with a long list (20/12/2026, no Jira key): Office Staff create Parent accounts for many guardians at
// once (UC-14, MSG325). The confirmation lists every chosen guardian; with 85 of them it used to open scrolled to the
// bottom, the title and the question out of view and the list several screens long. Now the dialog stays inside the
// window, its title, question and buttons are always visible, and the list scrolls in its own box.
//  - LONG_CONFIRM_01  desktop 1280 x 800
//  - LONG_CONFIRM_02  phone 360 x 740
// Nothing is created: the dialog is cancelled.
import { expect, test } from '../lib/fixtures';
import { confirmDialog, login, note } from '../lib/ui';

/** Pages of 25 guardians whose boxes are ticked: enough for a list of several screens. */
const PAGES_TO_TICK = 4;

const SIZES = [
  { id: 'LONG_CONFIRM_01', name: 'desktop', width: 1280, height: 800 },
  { id: 'LONG_CONFIRM_02', name: 'phone', width: 360, height: 740 },
];

for (const size of SIZES) {
  test(`${size.id} the Parent accounts confirmation with many guardians keeps its question and buttons in view (${size.name})`, async ({ page }) => {
    // Ticking about 85 boxes over several pages takes about 25 s on a quiet computer
    test.setTimeout(90_000);
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, 'office1');
    await page.goto('/office/account-requests');

    // Tick every guardian that can get an account, page after page (the choice is kept across pages)
    let ticked = 0;
    for (let pageNumber = 1; pageNumber <= PAGES_TO_TICK; pageNumber++) {
      const boxes = page.locator('input[type="checkbox"][aria-label^="Chọn "]:visible:not(:disabled)');
      await boxes.first().waitFor({ timeout: 15_000 }).catch(() => undefined);
      const count = await boxes.count();
      for (let index = 0; index < count; index++) {
        const box = boxes.nth(index);
        if (!(await box.isChecked())) {
          await box.check();
          ticked++;
        }
      }
      const next = page.getByRole('button', { name: /^Sau$/ }).first();
      if (!(await next.isEnabled().catch(() => false))) break;
      await next.click();
      await page.waitForTimeout(800);
    }
    test.skip(ticked < 30, `only ${ticked} guardians can get an account: too few for a long list`);
    note(test, 'guardians chosen', String(ticked));

    await page.getByRole('button', { name: /Tạo tài khoản \(/ }).first().click();
    const dialog = confirmDialog(page);
    await expect(dialog).toBeVisible();
    const list = dialog.getByRole('list', { name: 'Người giám hộ sẽ được tạo tài khoản' });
    await expect(list.getByRole('listitem')).toHaveCount(ticked);

    const inWindow = async (element: ReturnType<typeof dialog.locator>) =>
      element.evaluate((node) => {
        const box = node.getBoundingClientRect();
        return box.top >= 0 && box.bottom <= window.innerHeight;
      });
    expect(await inWindow(dialog.locator('.dialog__title')), 'the title is in view').toBe(true);
    expect(await inWindow(dialog.getByText(/^Tạo \d+ tài khoản phụ huynh\?/)), 'the question (MSG325) is in view').toBe(true);
    expect(await inWindow(dialog.getByRole('button', { name: 'Tạo tài khoản', exact: true })), 'the confirm button is in view').toBe(true);
    expect(await inWindow(dialog.getByRole('button', { name: 'Hủy', exact: true })), 'the cancel button is in view').toBe(true);

    // The list scrolls in its own box, which the keyboard can reach
    const listBox = await list.evaluate((node) => ({ height: node.clientHeight, scrollHeight: node.scrollHeight, tabIndex: (node as HTMLElement).tabIndex }));
    expect(listBox.scrollHeight, 'the list is longer than its box').toBeGreaterThan(listBox.height);
    expect(listBox.height, 'the list box is at most 40 % of the window').toBeLessThanOrEqual(Math.ceil(size.height * 0.4) + 2);
    expect(listBox.tabIndex, 'the list box can be focused').toBe(0);
    await page.screenshot({ path: test.info().outputPath(`long-confirm-${size.name}.png`) });

    // Nothing is created
    await dialog.getByRole('button', { name: 'Hủy', exact: true }).click();
    await expect(dialog).toHaveCount(0);
  });
}
