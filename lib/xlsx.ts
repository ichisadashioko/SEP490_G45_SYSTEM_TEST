import * as zlib from 'node:zlib';

/**
 * Minimal .xlsx writer for test data (one sheet; text cells, and number cells for a value given as a number, as Excel
 * stores a typed "001200123456" in a cell not formatted as Text), so the specs need no spreadsheet package.
 * Builds the zip by hand with uncompressed ("stored") entries and zlib.crc32 (Node 22+).
 */
export type XlsxCell = string | number;

export function buildXlsx(rows: XlsxCell[][]): Buffer {
  return buildXlsxSheets([{ name: 'DanhSachHocSinh', rows }]);
}

/** Same as buildXlsx, with several named sheets (e.g. the UC-69 class import file: "Classes" and "Students"). */
/**
 * The sheets each built workbook was made from, so a file can be shown
 * without reading the .xlsx back.
 */
const sheetsOfWorkbook = new WeakMap<Buffer, { name: string; rows: XlsxCell[][] }[]>();

/** The sheets a workbook of buildXlsx or buildXlsxSheets was made from; undefined for any other buffer. */
export function sheetsOf(workbook: Buffer): { name: string; rows: XlsxCell[][] }[] | undefined {
  return sheetsOfWorkbook.get(workbook);
}

export function buildXlsxSheets(sheets: { name: string; rows: XlsxCell[][] }[]): Buffer {
  const workbook = buildWorkbook(sheets);
  sheetsOfWorkbook.set(workbook, sheets);
  return workbook;
}

function buildWorkbook(sheets: { name: string; rows: XlsxCell[][] }[]): Buffer {
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const col = (i: number) => String.fromCharCode(65 + i); // A..Z is enough here
  const cell = (v: XlsxCell, ref: string) =>
    typeof v === 'number'
      ? `<c r="${ref}"><v>${v}</v></c>`
      : v === '' ? '' : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  const sheetXml = (rows: XlsxCell[][]) =>
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetData>' +
    rows
      .map((r, ri) =>
        `<row r="${ri + 1}">` +
        r.map((v, ci) => cell(v, `${col(ci)}${ri + 1}`)).join('') +
        '</row>')
      .join('') +
    '</sheetData></worksheet>';
  const files: Record<string, string> = {
    '[Content_Types].xml':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
      '</Types>',
    '_rels/.rels':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      sheets.map((sh, i) => `<sheet name="${esc(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
      '</sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
      '</Relationships>',
  };
  sheets.forEach((sh, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(sh.rows); });
  return zip(Object.entries(files).map(([name, text]) => ({ name, data: Buffer.from(text, 'utf8') })));
}

function zip(entries: { name: string; data: Buffer }[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const crc = zlib.crc32(e.data) >>> 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(0, 8);
    local.writeUInt32LE(0, 10); local.writeUInt32LE(crc, 14); local.writeUInt32LE(e.data.length, 18); local.writeUInt32LE(e.data.length, 22);
    local.writeUInt16LE(name.length, 26); local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10); central.writeUInt32LE(0, 12); central.writeUInt32LE(crc, 16); central.writeUInt32LE(e.data.length, 20);
    central.writeUInt32LE(e.data.length, 24); central.writeUInt16LE(name.length, 28); central.writeUInt32LE(offset, 42);
    locals.push(local, name, e.data);
    centrals.push(central, name);
    offset += local.length + name.length + e.data.length;
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

/**
 * The text of every XML part of an .xlsx file (shared strings and sheets), for checks such as "the downloaded file
 * contains the column 'Kết quả'". Reads the zip's central directory; entries are stored or deflated.
 */
export function xlsxText(file: Buffer): string {
  let eocd = file.length - 22;
  while (eocd >= 0 && file.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('Not a zip file');
  const entries = file.readUInt16LE(eocd + 10);
  let p = file.readUInt32LE(eocd + 16);
  const parts: string[] = [];
  for (let i = 0; i < entries; i++) {
    const method = file.readUInt16LE(p + 10);
    const size = file.readUInt32LE(p + 20);
    const nameLength = file.readUInt16LE(p + 28);
    const extraLength = file.readUInt16LE(p + 30);
    const commentLength = file.readUInt16LE(p + 32);
    const local = file.readUInt32LE(p + 42);
    const name = file.toString('utf8', p + 46, p + 46 + nameLength);
    p += 46 + nameLength + extraLength + commentLength;
    if (!name.endsWith('.xml')) continue;
    const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
    const data = file.subarray(start, start + size);
    parts.push((method === 8 ? zlib.inflateRawSync(data) : data).toString('utf8'));
  }
  return parts.join('\n');
}

/** Every XML part of an .xlsx file by its path in the zip (e.g. "xl/worksheets/sheet1.xml"). */
function xlsxParts(file: Buffer): Map<string, string> {
  let eocd = file.length - 22;
  while (eocd >= 0 && file.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('Not a zip file');
  const entries = file.readUInt16LE(eocd + 10);
  let p = file.readUInt32LE(eocd + 16);
  const parts = new Map<string, string>();
  for (let i = 0; i < entries; i++) {
    const method = file.readUInt16LE(p + 10);
    const size = file.readUInt32LE(p + 20);
    const nameLength = file.readUInt16LE(p + 28);
    const extraLength = file.readUInt16LE(p + 30);
    const commentLength = file.readUInt16LE(p + 32);
    const local = file.readUInt32LE(p + 42);
    const name = file.toString('utf8', p + 46, p + 46 + nameLength);
    p += 46 + nameLength + extraLength + commentLength;
    if (!name.endsWith('.xml') && !name.endsWith('.rels')) continue;
    const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
    const data = file.subarray(start, start + size);
    parts.set(name, (method === 8 ? zlib.inflateRawSync(data) : data).toString('utf8'));
  }
  return parts;
}

// A <sheet …/> element of xl/workbook.xml with its name and relationship id.
// Matches '<sheet name="HocSinh" sheetId="2" r:id="rId2"/>'; not '<sheets>'.
const WORKBOOK_SHEET = /<sheet\b[^>]*\bname="([^"]*)"[^>]*\br:id="([^"]*)"/g;
// A <Relationship …/> element of xl/_rels/workbook.xml.rels, its attributes in any order.
// Matches '<Relationship Id="rId1" Type="…" Target="worksheets/sheet1.xml"/>' and '<Relationship Target="…" Id="rId1" />'.
const RELATIONSHIP = /<Relationship\b([^>]*)>/g;
// The Id attribute of a relationship: ' Id="rId1"'.
const RELATIONSHIP_ID = /\bId="([^"]*)"/;
// The Target attribute of a relationship: ' Target="/xl/worksheets/sheet1.xml"'.
const RELATIONSHIP_TARGET = /\bTarget="([^"]*)"/;
// The start of a target written from the zip's root: "/xl/" or "xl/" in "/xl/worksheets/sheet1.xml".
const ROOT_PREFIX = /^\/?xl\//;
// One shared string <si>…</si> of xl/sharedStrings.xml (its text may be split into several <t> runs).
const SHARED_STRING = /<si>([\s\S]*?)<\/si>/g;
// The text of one <t> run: '<t>Nam</t>', '<t xml:space="preserve"> a </t>'.
const TEXT_RUN = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
// One cell <c r="B3" …>…</c> or an empty <c r="B3"/>: its reference, its attributes and its content.
const CELL = /<c\b[^>]*\br="([A-Z]+)([0-9]+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
// The type attribute of a cell: ' t="s"' (shared string), ' t="inlineStr"', ' t="str"'.
const CELL_TYPE = /\bt="([^"]*)"/;
// The value of a cell: '<v>12</v>'.
const CELL_VALUE = /<v>([\s\S]*?)<\/v>/;

/** XML text back to plain text: "&amp;" -> "&", "&lt;" -> "<", and so on. */
function unescapeXml(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/** The joined text of every <t> run in an XML fragment. */
function textRuns(fragment: string): string {
  let text = '';
  for (const run of fragment.matchAll(TEXT_RUN)) text += unescapeXml(run[1]);
  return text;
}

/** "A" -> 0, "B" -> 1, … "AA" -> 26. */
function columnIndexOfLetters(letters: string): number {
  let index = 0;
  for (const letter of letters) index = index * 26 + (letter.charCodeAt(0) - 64);
  return index - 1;
}

/**
 * The sheets of an .xlsx file, each with its rows of cell texts (as stored: dates typed as text stay text, numbers as
 * written in the file). For showing a file, not for checking imports.
 */
export function readXlsxSheets(file: Buffer): { name: string; rows: XlsxCell[][] }[] {
  const parts = xlsxParts(file);
  const shared: string[] = [];
  for (const item of (parts.get('xl/sharedStrings.xml') ?? '').matchAll(SHARED_STRING)) shared.push(textRuns(item[1]));
  const targets = new Map<string, string>();
  for (const relation of (parts.get('xl/_rels/workbook.xml.rels') ?? '').matchAll(RELATIONSHIP)) {
    const id = RELATIONSHIP_ID.exec(relation[1])?.[1];
    const target = RELATIONSHIP_TARGET.exec(relation[1])?.[1];
    if (id !== undefined && target !== undefined) targets.set(id, target.replace(ROOT_PREFIX, ''));
  }
  const sheets: { name: string; rows: XlsxCell[][] }[] = [];
  for (const sheet of (parts.get('xl/workbook.xml') ?? '').matchAll(WORKBOOK_SHEET)) {
    const xml = parts.get(`xl/${targets.get(sheet[2]) ?? ''}`) ?? '';
    const rows: XlsxCell[][] = [];
    for (const cell of xml.matchAll(CELL)) {
      const column = columnIndexOfLetters(cell[1]);
      const row = Number(cell[2]) - 1;
      const type = CELL_TYPE.exec(cell[3])?.[1] ?? '';
      const content = cell[4] ?? '';
      let text = '';
      if (type === 'inlineStr') {
        text = textRuns(content);
      } else {
        const value = CELL_VALUE.exec(content)?.[1] ?? '';
        text = type === 's' ? shared[Number(value)] ?? '' : unescapeXml(value);
      }
      while (rows.length <= row) rows.push([]);
      while (rows[row].length < column) rows[row].push('');
      rows[row][column] = text;
    }
    sheets.push({ name: unescapeXml(sheet[1]), rows });
  }
  return sheets;
}
