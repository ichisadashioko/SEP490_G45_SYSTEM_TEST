/** Answers the Google Fonts requests of the web client from font-cache/ (filled once by scripts/cache-fonts.mjs). */
import fs from 'node:fs';
import path from 'node:path';

import type { Route } from '@playwright/test';

type CachedFile = { file: string; contentType: string };

const CACHE_FOLDER = path.resolve(__dirname, '../font-cache');
const INDEX_FILE = path.join(CACHE_FOLDER, 'index.json');

/** False until scripts/cache-fonts.mjs has run once on this computer. */
export const FONTS_ARE_CACHED = fs.existsSync(INDEX_FILE);

// The two hosts of Google Fonts
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

const cachedFiles: Record<string, CachedFile> = FONTS_ARE_CACHED ? JSON.parse(fs.readFileSync(INDEX_FILE, 'utf8')) : {};

/** Sends the cached font file, or ends the request: the tests never wait for a host on the internet. */
export async function answerFromFontCache(route: Route) {
  const address = route.request().url();
  const cachedFile = cachedFiles[address];
  if (cachedFile) {
    await route.fulfill({
      path: path.join(CACHE_FOLDER, cachedFile.file),
      contentType: cachedFile.contentType,
      // Browsers load a font from another site only when that site allows it
      headers: { 'Access-Control-Allow-Origin': '*' },
    });
    return;
  }
  if (FONTS_ARE_CACHED && FONT_HOSTS.includes(new URL(address).hostname)) {
    console.warn(`Font not in font-cache/: ${address}. Run node scripts/cache-fonts.mjs again.`);
  }
  await route.abort();
}
