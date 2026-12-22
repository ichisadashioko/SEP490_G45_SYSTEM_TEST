#!/usr/bin/env node
// Fetches the Google Fonts of the web client once and keeps them in font-cache/ (git-ignored), so that no test browser
// needs the internet. lib/font-cache.ts answers the browser's font requests from that folder.
//
// Usage: node scripts/cache-fonts.mjs
// Uses the shell's proxy settings (HTTPS_PROXY), through curl. Run it again when the font link in
// code/sawp-frontend/index.html changes.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS_FOLDER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEX_HTML = path.resolve(process.env.SAWP_CODE_DIR ?? path.join(TESTS_FOLDER, 'code'), 'sawp-frontend/index.html');
const CACHE_FOLDER = path.join(TESTS_FOLDER, 'font-cache');

// Google sends each browser the format it supports, so the request must look like the Chromium of the tests (woff2 files)
const CHROMIUM_USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36';

// The address of a font stylesheet in double quotes.
// Matches: "https://fonts.googleapis.com/css2?family=Outfit:wght@600&display=swap"
// Does not match: "https://fonts.googleapis.com" (the preconnect link, which has no path)
const STYLESHEET_ADDRESS = /"(https:\/\/fonts\.googleapis\.com\/[^"]+)"/g;

// The address of a font file inside a stylesheet.
// Matches: url(https://fonts.gstatic.com/s/outfit/v11/abc.woff2)     Does not match: url(/local/font.woff2)
const FONT_FILE_ADDRESS = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g;

function download(address) {
  return execFileSync('curl', ['-sSf', '--max-time', '60', '-A', CHROMIUM_USER_AGENT, address], { maxBuffer: 20_000_000 });
}

/** Every address the pattern finds, each one once. */
function findAddresses(text, pattern) {
  const addresses = new Set();
  for (const match of text.matchAll(pattern)) {
    addresses.add(match[1].replaceAll('&amp;', '&'));
  }
  return [...addresses];
}

const stylesheetAddresses = findAddresses(fs.readFileSync(INDEX_HTML, 'utf8'), STYLESHEET_ADDRESS);
if (stylesheetAddresses.length === 0) {
  console.error(`No Google Fonts stylesheet found in ${INDEX_HTML}.`);
  process.exit(1);
}

fs.mkdirSync(CACHE_FOLDER, { recursive: true });
const index = {}; // address -> file name and content type
let totalBytes = 0;

function keep(address, fileName, contentType, content) {
  fs.writeFileSync(path.join(CACHE_FOLDER, fileName), content);
  index[address] = { file: fileName, contentType };
  totalBytes += content.length;
}

for (let i = 0; i < stylesheetAddresses.length; i++) {
  const stylesheet = download(stylesheetAddresses[i]);
  keep(stylesheetAddresses[i], `stylesheet-${i + 1}.css`, 'text/css; charset=utf-8', stylesheet);

  const fontAddresses = findAddresses(stylesheet.toString('utf8'), FONT_FILE_ADDRESS);
  for (let j = 0; j < fontAddresses.length; j++) {
    console.log(`[${j + 1}/${fontAddresses.length}] ${fontAddresses[j]}`);
    keep(fontAddresses[j], path.basename(new URL(fontAddresses[j]).pathname), 'font/woff2', download(fontAddresses[j]));
  }
}

// Written last: the tests use the cache only when this file exists, so a broken download is never used
fs.writeFileSync(path.join(CACHE_FOLDER, 'index.json'), JSON.stringify(index, null, 2));
console.log(`Kept ${Object.keys(index).length} files (${Math.round(totalBytes / 1024)} KB) in ${CACHE_FOLDER}`);
