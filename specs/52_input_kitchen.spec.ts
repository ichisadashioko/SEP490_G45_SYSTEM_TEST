// Every box of the Service Staff screens (no Jira key). Requirements: UC-32 service days, UC-33 meal count and lock, UC-34
// menus and dishes, UC-35 report; BR-28 cutoff time.
//   IN_KIT_01  service day: cutoff time at and past its limits, and the reason of a day without lunch
//   IN_KIT_02  notice of the registration period: month and extra note
//   IN_KIT_03  dish library: one dish, name at and past its limits
//   IN_KIT_04  dish library: many dishes, one per line
//   IN_KIT_05  weekly menu: name, description, quick dish, and a menu without dishes
//   IN_KIT_06  meal report: range of dates
//   IN_KIT_07  locking and unlocking a day: note and reason
//   IN_KIT_08  applying a weekly menu: dates and cutoff time
//   IN_KIT_09  restoring a cancelled meal: the reason
// It adds dishes of its own, so run it on a database copy.
import type { Page } from '@playwright/test';
import { expect, test } from '../lib/fixtures';
import { chooseOption, login, note } from '../lib/ui';
import { apiAs } from '../lib/api';
import { addDays, addWeekdays, childId, today } from '../lib/data';
import { expectTypingStopsAt, IMAGE_SCRIPT_TEXT, INPUT_TEST_TIMEOUT_MS, InputProbe, lettersOf, sentenceOf, pressButton } from '../lib/input-probe';

test.describe.configure({ timeout: INPUT_TEST_TIMEOUT_MS });

const RUN = Date.now().toString(36);
const nothing = async () => {};
type ServiceDay = { date: string; isServing: boolean; cutoffTime: string; isLocked: boolean; remarks?: string };

/** The first serving, unlocked day three to eight weeks ahead. */
async function openServiceDay(): Promise<ServiceDay | undefined> {
  const kitchen = await apiAs('kitchen1');
  const response = await kitchen.get(`/api/lunch/service-days?from=${addDays(today(), 21)}&to=${addDays(today(), 56)}`);
  const days = (await response.json()).data as ServiceDay[];
  return days.find((day) => day.isServing && !day.isLocked);
}
async function openBoard(page: Page) {
  await login(page, 'kitchen1');
  await page.goto('/service/headcount');
  await expect(page.getByLabel('Chọn ngày xem suất ăn')).toBeVisible();
}

test('IN_KIT_01 [UC-32, BR-28] service day: cutoff time at and past its limits, and the reason of a day without lunch', async ({ page }) => {
  const day = await openServiceDay();
  test.skip(!day, 'no serving, unlocked day three to eight weeks ahead');
  const kitchen = await apiAs('kitchen1');
  try {
    await openBoard(page);
    const probe = new InputProbe(page);
    const picker = page.getByLabel('Chọn ngày xem suất ăn');
    const openConfiguration = async () => {
      await picker.fill(day!.date.slice(0, 10));
      await page.waitForLoadState('networkidle');
      await page.getByRole('button', { name: /Cấu hình ngày/ }).click();
      await expect(page.locator('#cfg-cutoff')).toBeVisible();
    };
    await openConfiguration();
    const cutoff = page.locator('#cfg-cutoff');
    const save = () => pressButton(page.getByRole('button', { name: 'Lưu cấu hình phục vụ' }));
    for (const wrong of ['', '05:59', '11:01', '00:00', '23:59']) {
      await probe.refuses({ label: `cutoff "${wrong}"`, message: 'Giờ chốt suất ăn phải nằm trong khoảng 06:00 đến 11:00', fill: () => cutoff.fill(wrong) }, save);
    }
    for (const edge of ['06:00', '11:00']) {
      if (!(await cutoff.isVisible())) await openConfiguration();
      await probe.accepts({ label: `cutoff ${edge}`, message: /Đã lưu|thành công/, fill: () => cutoff.fill(edge) }, save);
      await expect(cutoff).toBeHidden();
    }
    await openConfiguration();
    await page.getByRole('button', { name: /^Nghỉ phục vụ/ }).click();
    await expectTypingStopsAt(page.locator('#cfg-remarks'), 250);
  } finally {
    await kitchen.put('/api/lunch/service-days', { data: { dates: [day!.date], isServing: true, cutoffTime: day!.cutoffTime, remarks: day!.remarks } });
  }
});

test('IN_KIT_02 [UC-31] notice of the registration period: month and extra note', async ({ page }) => {
  await openBoard(page);
  await page.getByRole('button', { name: /Thông báo ĐK tháng/ }).click();
  const probe = new InputProbe(page);
  const month = page.locator('#notify-target-month');
  const send = () => pressButton(page.getByRole('button', { name: 'Gửi thông báo tới Phụ huynh' }));
  await probe.refuses({ label: 'no month', message: 'Vui lòng chọn tháng áp dụng hợp lệ (YYYY-MM).', fill: () => month.fill('') }, send);
  await expectTypingStopsAt(page.locator('#notify-custom-msg'), 300);
  await page.locator('#notify-custom-msg').fill('');
  await probe.refusedByServer({ label: 'a month long past', message: /[Tt]háng|hợp lệ/, fill: () => month.fill('2001-01') }, send);
  await probe.refusedByServer({ label: 'a month years ahead', message: /[Tt]háng|hợp lệ/, fill: () => month.fill('2099-12') }, send);
});

test('IN_KIT_03 [UC-34] dish library: one dish, its name at and past its limits', async ({ page }) => {
  await openBoard(page);
  await page.getByRole('button', { name: /Thư viện món/ }).click();
  const dialog = page.getByRole('dialog');
  const probe = new InputProbe(page);
  const name = dialog.locator('#dish-lib-name');
  const save = () => pressButton(dialog.getByRole('button', { name: 'Thêm vào thư viện' }));
  for (const blank of ['', '     ']) await probe.refuses({ label: `name "${blank}"`, message: 'Vui lòng nhập tên món ăn.', fill: () => name.fill(blank) }, save);
  for (const wrong of ['Canh <b>chua</b>', 'Cơm < 5', IMAGE_SCRIPT_TEXT]) {
    await probe.refuses({ label: `name ${wrong}`, message: 'Tên món ăn không được chứa ký tự "<" hoặc ">".', fill: () => name.fill(wrong) }, save);
  }
  await expectTypingStopsAt(name, 120);
  const longest = `Món ${RUN} ${lettersOf(120 - 5 - RUN.length)}`;
  await probe.accepts({ label: 'a name of 120 characters', message: /[Đđ]ã thêm|thành công/, fill: () => name.fill(longest) }, save);
  await probe.refusedSomewhere({ label: 'the same name in capital letters', message: /đã (có|tồn tại)/, fill: () => name.fill(longest.toUpperCase()) }, save);

  const search = dialog.locator('#dish-lib-search');
  await search.fill(RUN.toUpperCase());
  await expect(dialog.getByText(longest).first(), 'found without regard to capital letters').toBeVisible();
  await search.fill('zzqqkhongco');
  await expect(dialog.getByText(longest)).toHaveCount(0);
});

test('IN_KIT_04 [UC-34] dish library: many dishes, one per line', async ({ page }) => {
  await openBoard(page);
  await page.getByRole('button', { name: /Thư viện món/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Nhập nhiều món' }).click();
  const probe = new InputProbe(page);
  const list = dialog.locator('#dish-lib-bulk');
  const add = dialog.getByRole('button', { name: /^Thêm \d+ món vào thư viện$/ });
  for (const blank of ['', '   ', '\n\n  \n']) {
    await list.fill(blank);
    await expect(add, 'nothing to add').toBeDisabled();
  }
  const good = (suffix: string) => `Món hàng loạt ${RUN} ${suffix}`;
  await probe.refuses({ label: 'one line with a tag', message: 'Có 1 dòng vượt quá 120 ký tự hoặc chứa ký tự không hợp lệ.', fill: () => list.fill(`${good('A')}\nCanh <b>chua</b>`) }, () => add.press('Enter'));
  await probe.refuses({ label: 'one line of 121 characters', message: 'Có 1 dòng vượt quá 120 ký tự', fill: () => list.fill(`${good('A')}\n${lettersOf(121)}`) }, () => add.press('Enter'));
  const tooMany: string[] = [];
  for (let i = 1; i <= 101; i++) tooMany.push(good(String(i)));
  await probe.refuses({ label: '101 dishes', message: 'Mỗi lần chỉ nhập tối đa 100 món mới.', fill: () => list.fill(tooMany.join('\n')) }, () => add.press('Enter'));
  await list.fill([good('B'), '', `  ${good('B').toUpperCase()}  `, good('C')].join('\n'));
  await expect(dialog.getByRole('button', { name: 'Thêm 2 món vào thư viện' }), 'empty and repeated lines are not counted').toBeVisible();
  await probe.accepts({ label: 'two dishes', message: /Đã thêm 2 món|thành công/, fill: nothing }, () => add.press('Enter'));
});

test('IN_KIT_05 [UC-34] weekly menu: name, description, quick dish, and a menu without dishes', async ({ page }) => {
  await openBoard(page);
  await page.getByRole('button', { name: /Thực đơn tuần/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Tạo thực đơn tuần mới' }).click();
  const probe = new InputProbe(page);
  const name = dialog.locator('#tpl-edit-name');
  const save = () => pressButton(dialog.getByRole('button', { name: 'Lưu thực đơn tuần' }));
  for (const blank of ['', '    ']) await probe.refuses({ label: `name "${blank}"`, message: 'Vui lòng nhập tên thực đơn tuần.', fill: () => name.fill(blank) }, save);
  await expectTypingStopsAt(name, 120);
  await expectTypingStopsAt(dialog.locator('#tpl-edit-desc'), 250);
  const clearDays = dialog.getByRole('button', { name: /^Xóa món/ });
  if (await clearDays.isEnabled().catch(() => false)) note(test, 'data', 'The new menu starts with dishes, so only the empty name was refused.');
  else await probe.refuses({ label: 'no dish', message: 'Vui lòng chọn ít nhất 1 món ăn cho thực đơn tuần.', fill: () => name.fill(`Tuần ${RUN}`) }, save);

  await dialog.getByRole('button', { name: 'Thêm món mới' }).click();
  const quick = dialog.locator('#tpl-quick-dish-name');
  const addQuick = () => pressButton(dialog.getByRole('button', { name: /^Lưu & Chọn cho/ }));
  for (const blank of ['', '    ']) await probe.refuses({ label: `quick dish "${blank}"`, message: 'Vui lòng nhập tên món mới.', fill: () => quick.fill(blank) }, addQuick);
  await probe.refuses({ label: 'quick dish with a tag', message: 'không được chứa ký tự "<" hoặc ">"', fill: () => quick.fill('Canh <i>') }, addQuick);
  await expectTypingStopsAt(quick, 120);

  const search = dialog.locator('#tpl-dish-search');
  for (const text of ['zzqqkhongco', "' OR '1'='1", '%', lettersOf(300)]) {
    await search.fill(text);
    probe.expectNoProblem(text);
  }
});

test('IN_KIT_06 [UC-35] meal report: range of dates', async ({ page }) => {
  await login(page, 'kitchen1');
  await page.goto('/service/headcount?tab=report');
  const probe = new InputProbe(page);
  const from = page.getByLabel('Chọn từ ngày báo cáo');
  const to = page.getByLabel('Chọn đến ngày báo cáo');
  const load = () => pressButton(page.getByRole('button', { name: 'Tải báo cáo' }));
  await expect(from).toBeVisible();
  const lastDay = today();
  await probe.refuses({
    label: 'a range of 94 days', message: 'Khoảng thời gian báo cáo tối đa 92 ngày.',
    fill: async () => {
      await to.fill(lastDay);
      await from.fill(addDays(lastDay, -93));
    },
  }, load);
  await test.step('an end before the start moves the start', async () => {
    await from.fill(addDays(lastDay, -5));
    await to.fill(addDays(lastDay, -9));
    await expect(from).toHaveValue(addDays(lastDay, -9));
  });
  await test.step('emptied dates break nothing', async () => {
    await from.fill('');
    await to.fill('');
    await page.waitForLoadState('networkidle');
    probe.expectNoProblem('emptied dates');
  });
});

test('IN_KIT_07 [UC-33] locking and unlocking a day: note and reason', async ({ page }) => {
  const kitchen = await apiAs('kitchen1');
  const response = await kitchen.get(`/api/lunch/service-days?from=${addDays(today(), -21)}&to=${addDays(today(), -1)}`);
  const days = (await response.json()).data as ServiceDay[];
  const locked = days.find((day) => day.isServing && day.isLocked);
  const open = days.find((day) => day.isServing && !day.isLocked);
  test.skip(!locked && !open, 'no past serving day');
  await openBoard(page);
  const probe = new InputProbe(page);
  const day = (open ?? locked)!.date.slice(0, 10);
  await page.getByLabel('Chọn ngày xem suất ăn').fill(day);
  await page.waitForLoadState('networkidle');
  if (open) {
    await page.getByRole('button', { name: /^Chốt Suất/ }).click();
    await expectTypingStopsAt(page.locator('#lock-notes'), 250);
    await page.locator('#lock-notes').fill(sentenceOf(250));
    await pressButton(page.getByRole('button', { name: 'Xác nhận chốt số liệu' }));
    // Shown as a line on the page, not as a message that disappears
    await expect(page.getByText(/^Đã chốt số liệu suất ăn gửi nhà bếp thành công/)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Mở khóa ngày' }).click();
  const reason = page.getByRole('dialog').locator('textarea');
  const unlock = () => pressButton(page.getByRole('button', { name: 'Xác nhận mở khóa' }));
  for (const blank of ['', '     ']) await probe.refuses({ label: `reason "${blank}"`, message: 'Bắt buộc phải nhập lý do mở khóa ngày bán trú.', fill: () => reason.fill(blank) }, unlock);
  await expectTypingStopsAt(reason, 250);
  await probe.accepts({ label: 'a reason of 250 characters', message: 'Đã mở khóa ngày bán trú', fill: () => reason.fill(sentenceOf(250)) }, unlock);
});

test('IN_KIT_08 [UC-34] applying a weekly menu: dates and cutoff time', async ({ page }) => {
  await openBoard(page);
  await page.getByRole('button', { name: /Thực đơn tuần/ }).click();
  const dialog = page.getByRole('dialog');
  const from = dialog.getByLabel('Chọn từ ngày áp dụng thực đơn');
  const to = dialog.getByLabel('Chọn đến ngày áp dụng thực đơn');
  await expect(from).toBeVisible();
  const probe = new InputProbe(page);

  await test.step('the end never comes before the start', async () => {
    const start = addDays(today(), 60);
    const earlier = addDays(today(), 50);
    await from.fill(start);
    await expect(to).toHaveValue(start);
    await to.fill(earlier);
    await expect(from).toHaveValue(earlier);
  });
  await test.step('an emptied date box keeps its date', async () => {
    const before = await from.inputValue();
    await from.fill('');
    await expect(from).toHaveValue(before);
  });

  const cutoff = dialog.locator('#tpl-apply-cutoff');
  const apply = () => pressButton(dialog.getByRole('button', { name: 'Áp dụng thực đơn', exact: true }));
  for (const wrong of ['05:59', '11:01', '00:00', '23:59']) {
    await probe.refusedSomewhere({ label: `cutoff ${wrong}`, message: /06:00|06h00|[Gg]iờ chốt/, fill: () => cutoff.fill(wrong) }, apply);
  }
});

test('IN_KIT_09 [UC-33] restoring a cancelled meal: the reason', async ({ page }) => {
  note(test, 'deviation', 'The meal is registered and cancelled through the API as the Parent.');
  const parent = await apiAs('parent1');
  const studentId = await childId(parent, 'HS001');
  const weekdaysToTry = 5;
  let cancelledDay: string | undefined;
  for (let i = 1; i <= weekdaysToTry && !cancelledDay; i++) {
    const day = addWeekdays(today(), i);
    await parent.post('/api/lunch/register-batch', { data: { studentId, dates: [day] } });
    const cancelled = await parent.post('/api/lunch/cancel', { data: { studentId, date: day, reason: 'Kiểm thử khôi phục suất' } });
    if (cancelled.ok()) cancelledDay = day;
  }
  test.skip(!cancelledDay, 'no meal of HS001 can be cancelled in the next weekdays');

  await openBoard(page);
  await page.goto('/service/headcount?tab=students');
  await page.getByLabel('Chọn ngày xem suất ăn').fill(cancelledDay!);
  await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Đang còn hiệu lực' }), 'Đã hủy trong ngày');
  await page.getByPlaceholder('Tìm tên hoặc mã học sinh...').fill('HS001');
  const restore = page.getByRole('row', { name: /HS001/ }).getByRole('button', { name: 'Khôi phục suất' });

  await restore.click();
  const dialog = page.getByRole('dialog', { name: /Khôi phục suất ăn/ });
  const probe = new InputProbe(page);
  const reason = dialog.locator('textarea');
  const confirm = () => pressButton(dialog.getByRole('button', { name: /[Kk]hôi phục/ }));
  const message = 'Lý do khôi phục suất ăn phải từ 5 đến 250 ký tự.';
  for (const wrong of ['', '      ', 'abcd', '  abcd  ']) await probe.refuses({ label: `reason "${wrong}"`, message, fill: () => reason.fill(wrong) }, confirm);
  if ((await reason.getAttribute('maxlength')) === null) {
    await probe.refuses({ label: 'a reason of 251 characters', message, fill: () => reason.fill(sentenceOf(251)) }, confirm);
  } else {
    await expectTypingStopsAt(reason, 250);
  }
  await probe.accepts({ label: 'a reason of 250 characters', message: /[Kk]hôi phục/, fill: () => reason.fill(sentenceOf(250)) }, confirm);
});
