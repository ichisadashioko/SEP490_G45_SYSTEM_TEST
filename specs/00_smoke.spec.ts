import { test, expect } from '../lib/fixtures';
import { login } from '../lib/ui';

test('smoke: login page opens and office1 can sign in', async ({ page }) => {
  await login(page, 'office1');
  await expect(page.locator('body')).not.toContainText('Network Error');
});
