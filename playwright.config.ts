import { defineConfig } from '@playwright/test';

import { CHROME, CHROME_ARGS, FAST } from './lib/chromium';
import { PARALLEL_SPEC_FILES } from './lib/run-groups';

// SAWP_GROUP (set by scripts/run-fast.sh): 'parallel' runs only the specs that do not disturb each other, with several
// workers; 'sequential' runs all the others, one at a time. Not set: every spec, one at a time.
const GROUP = process.env.SAWP_GROUP ?? '';
// Each group keeps its own report and failure files; otherwise the second group would erase those of the first
const GROUP_SUFFIX = GROUP === '' ? '' : `-${GROUP}`;

// SAWP_EXCEL_CASES=1: run the automated cases of the System Test workbook (IN_PUBLIC_EXCEL/*.spec.ts) instead of the
// specs, one at a time. They change a lot of data: use scripts/run-excel-cases.sh, which runs them on a database copy.
const EXCEL_CASES = process.env.SAWP_EXCEL_CASES === '1';
// Matches no file: the parallel group of run-fast.sh has nothing to do while running the workbook's cases
const NO_FILES = '**/*';

function testDirOf(): string {
  if (EXCEL_CASES) return './IN_PUBLIC_EXCEL';
  return './specs';
}

function testMatchOf(): string | string[] {
  if (GROUP === 'parallel' && !EXCEL_CASES) return PARALLEL_SPEC_FILES;
  return '**/*.spec.ts';
}

function testIgnoreOf(): string | string[] {
  if (EXCEL_CASES && GROUP === 'parallel') return NO_FILES;
  if (EXCEL_CASES) return [];
  if (GROUP === 'sequential') return PARALLEL_SPEC_FILES;
  return [];
}
// Two workers: on a 4-core machine a third one used more memory and saved no time (measured 13/12/2026)
const DEFAULT_WORKERS = 2;
const PARALLEL_WORKERS = Number(process.env.SAWP_WORKERS ?? DEFAULT_WORKERS);

export default defineConfig({
  testDir: testDirOf(),
  testMatch: testMatchOf(),
  testIgnore: testIgnoreOf(),
  // Time budgets: the app and the database answer in well under a second, so a test that needs more than these
  // limits is broken or hanging; it fails fast instead of holding the run for a minute. The slowest passing test
  // takes about 11 s. Raise a single test with test.setTimeout(...), or all of them with SAWP_TEST_TIMEOUT_MS.
  timeout: Number(process.env.SAWP_TEST_TIMEOUT_MS ?? 25_000), // one test, set-up included
  expect: { timeout: 5_000 },                                  // one assertion (auto-retried until then)
  globalTimeout: Number(process.env.SAWP_RUN_TIMEOUT_MS ?? 120 * 60_000), // whole run (more than 500 tests)
  fullyParallel: false,
  // Tests share one database and change it: one at a time, except the group of specs that keep to their own data
  workers: GROUP === 'parallel' ? PARALLEL_WORKERS : 1,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'results/results.json' }], ['html', { open: 'never', outputFolder: `results/html${GROUP_SUFFIX}` }]],
  outputDir: `results/artifacts${GROUP_SUFFIX}`,
  use: {
    baseURL: process.env.SAWP_WEB ?? 'http://localhost:5173',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    // A trace records every step of every test and costs about half of the CPU time, so the fast mode has none. Run a
    // failed spec again without SAWP_FAST to get its trace.
    screenshot: FAST ? 'only-on-failure' : 'on',
    trace: FAST ? 'off' : 'retain-on-failure',
    acceptDownloads: true,
    actionTimeout: 8_000,       // one click / fill / select
    navigationTimeout: 15_000,  // one page load
    launchOptions: { executablePath: CHROME, args: CHROME_ARGS },
  },
});
