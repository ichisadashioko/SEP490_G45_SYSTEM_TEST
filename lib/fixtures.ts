import { test as base, expect, Browser, BrowserContext, Page } from '@playwright/test';
import { login } from './ui';
import { ALLOW_EXTERNAL } from './chromium';
import { answerFromFontCache } from './font-cache';

// An address outside this computer.
// Matches: https://fonts.gstatic.com/s/a.woff2     Does not match: http://localhost:5173/login, http://127.0.0.1:5299/api
const EXTERNAL_ADDRESS = /^https?:\/\/(?!localhost[:/]|127\.0\.0\.1[:/])/;

/**
 * Keeps the browser off the internet: Google Fonts come from font-cache/, every other external request ends at once. The
 * page `load` event would otherwise wait for hosts that cannot be reached.
 */
export async function blockExternal(ctx: BrowserContext) {
  if (ALLOW_EXTERNAL) return; // proxy configured (lib/chromium.ts): let Google Fonts etc. load
  await ctx.route(EXTERNAL_ADDRESS, answerFromFontCache);
}

export const test = base.extend<{ openAs: (user: string) => Promise<Page> }>({
  context: async ({ context }, use) => {
    await blockExternal(context);
    await use(context);
  },
  /** Opens a second, independent browser session logged in as `user` (e.g. to check the parent's view). */
  openAs: async ({ browser }, use) => {
    const ctxs: BrowserContext[] = [];
    await use(async (user: string) => {
      const ctx = await (browser as Browser).newContext({ locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', acceptDownloads: true });
      await blockExternal(ctx);
      ctxs.push(ctx);
      const p = await ctx.newPage();
      await login(p, user);
      return p;
    });
    for (const c of ctxs) await c.close();
  },
});
export { expect };
