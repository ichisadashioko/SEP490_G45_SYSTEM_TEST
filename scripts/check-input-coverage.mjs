// Checks that every input control of the web client is listed in input_coverage.tsv with the tests that cover it.
//
//   node scripts/check-input-coverage.mjs
//
// It counts the controls (text boxes, text areas, lists, date boxes, file boxes) in each source file of the client. A file
// that is not listed, or whose number of controls has changed, is reported: write a test for the new control, then update
// the line of the file. The list says which tests to look at; it does not prove that a test checks every value.
// SAWP_CODE_DIR is the folder of the application's code (default: code).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS_FOLDER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CODE_FOLDER = process.env.SAWP_CODE_DIR ?? path.join(TESTS_FOLDER, 'code');
const CLIENT_FOLDER = path.join(CODE_FOLDER, 'sawp-frontend/src');
const LIST_FILE = path.join(TESTS_FOLDER, 'input_coverage.tsv');

// The tags of an input control, the app's own components included. Matches "<input " and "<DateInput\n", not "<InputProbe".
const CONTROL_TAG = /<(input|textarea|select|CustomSelect|DateInput|DatePickerPill|DirectFileUploader|FileDropZone|PasswordInput)(?=[\s/>])/g;

function sourceFilesIn(folder) {
  const files = [];
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const entryPath = path.join(folder, entry.name);
    if (entry.isDirectory()) files.push(...sourceFilesIn(entryPath));
    if (entry.isFile() && entry.name.endsWith('.tsx') && !entry.name.includes('.test.')) files.push(entryPath);
  }
  return files;
}

/** The number of controls per source file, for the files that have any. */
function countControls() {
  const counts = new Map();
  for (const file of sourceFilesIn(CLIENT_FOLDER)) {
    const found = fs.readFileSync(file, 'utf8').match(CONTROL_TAG);
    if (found) counts.set(path.relative(CLIENT_FOLDER, file), found.length);
  }
  return counts;
}

/** The listed files: number of controls and covering tests. */
function readList() {
  const listed = new Map();
  const lines = fs.readFileSync(LIST_FILE, 'utf8').split('\n');
  const headerLines = 1;
  for (const line of lines.slice(headerLines)) {
    if (line.trim() === '') continue;
    const [file, count, tests] = line.split('\t');
    listed.set(file, { count: Number(count), tests: (tests ?? '').trim() });
  }
  return listed;
}

/** The titles of all specs, to see that a covering test exists. */
function allSpecText() {
  const folder = path.join(TESTS_FOLDER, 'specs');
  let text = '';
  for (const name of fs.readdirSync(folder)) text += fs.readFileSync(path.join(folder, name), 'utf8');
  return text;
}

const counts = countControls();
const listed = readList();
const specText = allSpecText();
const problems = [];
let total = 0;
for (const [file, count] of counts) {
  total += count;
  const line = listed.get(file);
  if (!line) problems.push(`${file}: ${count} controls, not in the list`);
  else if (line.count !== count) problems.push(`${file}: ${count} controls, the list says ${line.count}`);
  else if (line.tests === '') problems.push(`${file}: no covering test in the list`);
}
for (const [file, line] of listed) {
  if (!counts.has(file)) problems.push(`${file}: in the list, but it has no controls any more`);
  for (const id of line.tests.split(',')) {
    const testId = id.trim();
    if (testId !== '' && !testId.startsWith('(') && !specText.includes(testId)) problems.push(`${file}: no spec has the test ${testId}`);
  }
}
if (process.argv.includes('--counts')) {
  for (const [file, count] of [...counts].sort()) console.log(`${file}\t${count}`);
}
if (problems.length > 0) {
  console.error(`Input coverage: ${problems.length} finding(s)\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`Input coverage: all ${total} controls in ${counts.size} files are listed.`);
