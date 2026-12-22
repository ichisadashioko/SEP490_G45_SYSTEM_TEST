import { APIRequestContext, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { API, apiAs } from './api';

/**
 * Hands out distinct school weekdays (Mon–Fri) in the future, so leave requests created by different tests never overlap.
 * The sequence starts at a random day 2–10 weeks after the school clock's today and continues across tests and worker
 * restarts. It starts again when the stored day is in the past or too close to the end of the school year (30/06/2027).
 * Use scripts/reset-db.sh (which also clears the cursor) for a guaranteed clean run.
 */
const CURSOR_FILE = path.join(__dirname, '..', 'results', '.date-cursor');
const isWeekend = (d: Date) => [0, 6].includes(d.getUTCDay());
/** The last day the sequence may continue from: a later one could push a leave request past the school year. */
const LAST_DAY_TO_CONTINUE_FROM = '2027-06-01';

/** The cursor lives in a file because Playwright restarts the worker (and its module state) after every failed test. */
function loadCursor(): Date {
  let stored = '';
  try { stored = fs.readFileSync(CURSOR_FILE, 'utf8').trim(); } catch { /* first call of the run */ }
  if (stored >= today() && stored <= LAST_DAY_TO_CONTINUE_FROM) {
    return new Date(stored + 'T00:00:00Z');
  }
  const daysAhead = 14 + Math.floor(Math.random() * 56);
  return new Date(addDays(today(), daysAhead) + 'T00:00:00Z');
}
export function nextWeekday(span = 1): string {
  const cursor = loadCursor();
  do { cursor.setUTCDate(cursor.getUTCDate() + 1); } while (isWeekend(cursor));
  const start = cursor.toISOString().slice(0, 10);
  for (let i = 1; i < span; i++) { do { cursor.setUTCDate(cursor.getUTCDate() + 1); } while (isWeekend(cursor)); }
  cursor.setUTCDate(cursor.getUTCDate() + 1); // gap day so consecutive requests are not adjacent
  fs.mkdirSync(path.dirname(CURSOR_FILE), { recursive: true });
  fs.writeFileSync(CURSOR_FILE, cursor.toISOString().slice(0, 10));
  return start;
}
/** The date `n` weekdays (Mon–Fri) after `iso`; with nextWeekday(span), addWeekdays(start, span - 1) is the last reserved day. */
export function addWeekdays(iso: string, n: number) {
  const d = new Date(iso + 'T00:00:00Z');
  for (let i = 0; i < n; ) { d.setUTCDate(d.getUTCDate() + 1); if (!isWeekend(d)) i++; }
  return d.toISOString().slice(0, 10);
}
export function addDays(iso: string, n: number) {
  const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}
/**
 * Seconds between the school clock of the API and the real clock, read from the development endpoint
 * /api/dev/clock; 0 = real time. Read at every call (the clock can be moved during a run, for example by
 * scripts/set-clock.sh), and with curl because the date helpers are used in places that cannot wait.
 */
export function clockOffsetSec(): number {
  const output = execFileSync('curl', ['--silent', '--fail', '--noproxy', '*', `${API}/api/dev/clock`], { encoding: 'utf8' });
  return JSON.parse(output).offsetSeconds;
}
/** "Now" as the API sees it (the school clock). */
export const apiNow = () => new Date(Date.now() + clockOffsetSec() * 1000);
export const today = () => apiNow().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });

/** Current school clock (Vietnam) as minutes since midnight. */
export function vnMinutes() {
  const [h, m] = apiNow().toLocaleTimeString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }).split(':').map(Number);
  return h * 60 + m;
}
export const CUTOFF = 8 * 60 + 15; // 08:15 kitchen cutoff (appsettings School:LunchCutoffTime)

export async function childId(parent: APIRequestContext, code: string): Promise<number> {
  const r = await (await parent.get('/api/guardians/my-children')).json();
  const c = (r.data as any[]).find((x) => x.studentCode === code);
  if (!c) throw new Error(`parent has no linked child ${code}`);
  return c.studentId;
}

/** Full name of one of parent1's children (the demo seed decides the name; specs never hard-code it). */
export async function childName(parent: APIRequestContext, code: string): Promise<string> {
  const r = await (await parent.get('/api/guardians/my-children')).json();
  const c = (r.data as any[]).find((x) => x.studentCode === code);
  if (!c) throw new Error(`parent has no linked child ${code}`);
  return c.fullName;
}
/** True when parent1 has a child with this code (the demo seed links only HS001 to parent1). */
export async function hasChild(parent: APIRequestContext, code: string): Promise<boolean> {
  const r = await (await parent.get('/api/guardians/my-children')).json();
  return (r.data as any[]).some((x) => x.studentCode === code);
}

export type Leave = { id: number; requestNumber: string; [k: string]: any };

/** Submits a leave request through the API as parent1 (set-up helper). session: 1 morning, 2 afternoon, 3 full day. */
export async function createLeave(opts: { code?: string; start: string; end?: string; session?: number; keepLunch?: boolean; reason?: string; as?: string }): Promise<Leave> {
  const parent = await apiAs(opts.as ?? 'parent1');
  const studentId = await childId(parent, opts.code ?? 'HS001');
  const res = await parent.post('/api/leaverequests', {
    data: { studentId, startDate: opts.start, endDate: opts.end ?? opts.start, session: opts.session ?? 3, keepLunchService: opts.keepLunch ?? false, reason: opts.reason ?? 'Việc gia đình' },
  });
  const body = await res.json();
  expect(res.ok(), `create leave failed: ${JSON.stringify(body)}`).toBeTruthy();
  return body.data;
}

export async function reviewLeave(as: string, id: number, data: Record<string, unknown>) {
  const api = await apiAs(as);
  const res = await api.put(`/api/leaverequests/${id}/review`, { data });
  return { status: res.status(), body: await res.json().catch(() => ({})) };
}

export async function notificationsOf(user: string): Promise<string> {
  const api = await apiAs(user);
  const res = await api.get('/api/notifications?page=1&size=50');
  return JSON.stringify(await res.json());
}

/** Seeds a document request for `code` as parent1 and returns its numeric id (looked up via /my-requests). */
/**
 * Seeds a document request. Only one open request per student and document type is allowed (PR #28), so tests pass
 * their own `documentType` to stay independent of each other and of earlier runs.
 */
export async function createDocumentRequest(code = 'HS001', purpose = 'Nộp hồ sơ bảo hiểm', documentType = 'Giấy xác nhận học sinh đang theo học'): Promise<{ id: number; requestNumber: string }> {
  const parent = await apiAs('parent1');
  const studentId = await childId(parent, code);
  const res = await parent.post('/api/requests/document', { data: { studentId, documentType, numberOfCopies: 1, purpose } });
  const body = await res.json();
  expect(res.ok(), JSON.stringify(body)).toBeTruthy();
  return findRequest(parent, body.data);
}
export async function createTransferRequest(code: string, targetClassId: number, as = 'parent1'): Promise<{ id: number; requestNumber: string; status: number }> {
  const parent = await apiAs(as);
  const studentId = await childId(parent, code);
  const res = await parent.post('/api/requests/class-transfer', { data: { studentId, targetClassId, transferReason: 'Gia đình chuyển nơi ở' } });
  const body = await res.json();
  return { ...(res.ok() ? await findRequest(parent, body.data) : { id: 0, requestNumber: '' }), status: res.status(), ...{ body } } as any;
}
async function findRequest(parent: APIRequestContext, requestNumber: string) {
  const list = await (await parent.get('/api/requests/my-requests')).json();
  const r = (list.data as any[]).find((x) => x.requestNumber === requestNumber);
  if (!r) throw new Error(`request ${requestNumber} not found in /my-requests`);
  return { id: r.id as number, requestNumber: r.requestNumber as string };
}

/** A buffer of `bytes` bytes that starts with the magic number of the file's extension (the API checks it: UploadValidationHelper). */
export function fileBuffer(name: string, bytes: number): Buffer {
  const magic: Record<string, number[]> = {
    pdf: [0x25, 0x50, 0x44, 0x46], png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], jpg: [0xff, 0xd8, 0xff], jpeg: [0xff, 0xd8, 0xff],
  };
  const head = magic[name.split('.').pop()!.toLowerCase()] ?? [];
  const buf = Buffer.alloc(Math.max(bytes, head.length), 0x41);
  Buffer.from(head).copy(buf);
  return buf;
}

/** Uploads a small valid PDF as a request attachment (document draft file) and returns its URL. */
export async function uploadRequestFile(office: APIRequestContext, name = 'du_thao.pdf'): Promise<string> {
  const res = await office.post('/api/requests/upload-attachment', { multipart: { file: { name, mimeType: 'application/pdf', buffer: fileBuffer(name, 2048) } } });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()).data.url;
}

/** Office Staff forward a document request to the School Board (UC-41); the app now requires an uploaded file and an opinion of 5+ characters. */
export async function endorseDocument(office: APIRequestContext, id: number, over: Record<string, unknown> = {}) {
  const documentFileUrl = await uploadRequestFile(office);
  return office.post(`/api/requests/${id}/endorse-document`, { data: { staffEndorsement: 'Đủ điều kiện cấp giấy', documentFileUrl, ...over } });
}
