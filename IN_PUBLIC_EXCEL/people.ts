// Disposable students, parents, staff accounts and administrative requests for the workbook cases. Everything is created
// through the API with names and codes of this run, so a case never changes the shared demo accounts.
import { API, PASSWORD, apiAs } from '../lib/api';
import { childId, fileBuffer, uploadRequestFile } from '../lib/data';
import { expect } from '../lib/fixtures';
import { waitForLink } from '../lib/mailhog';
import { RUN } from './cases';

export const CLASS_1A = 1;
export const CLASS_1B = 2;
export const CLASS_1C = 3;

/** The start of the student codes that these cases create; such students may be moved or removed by other cases. */
const DISPOSABLE_CODE_START = 'HSKT';

/** How many people this run made so far: makes every name, code and address different. */
let madeSoFar = 0;

/** A capitalised word of letters only (person names allow no digits): 1 gives "Bun", 23 gives "Cdun". */
function wordOf(value: number): string {
  const LETTERS = 'abcdeghikl';
  let word = '';
  for (const digit of String(value)) word += LETTERS[Number(digit)];
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}un`;
}

/** Something new for every call: { number, word, code, email }. */
export function newIdentity() {
  madeSoFar += 1;
  // A new worker process starts counting from 1 again, so the time is part of the value
  const value = Date.now() % 1_000_000_000 + madeSoFar;
  return { word: wordOf(value), code: `KT${value}`, email: `kt_${RUN}_${value}@example.test` };
}

type AnswerOfApi = { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<any> };
/** The data of an answer that must be a success. */
export async function dataOf(answer: AnswerOfApi) {
  expect(answer.ok(), `${answer.status()} ${await answer.text()}`).toBeTruthy();
  return (await answer.json()).data;
}

export type NewStudent = { id: number; code: string; name: string; guardianId: number; guardianName: string; email: string };

/** Takes some disposable students of earlier cases out of a class without free places, so another one fits in. */
export async function makeRoom(classId: number) {
  const STUDENTS_TO_REMOVE = 5;
  const office = await apiAs('office1');
  const group = await dataOf(await office.get(`/api/classes/${classId}`));
  if (group.enrolledCount < group.capacity) return;
  const roster = await dataOf(await office.get(`/api/classes/${classId}/roster`));
  const studentIds: number[] = [];
  for (const student of roster.students) {
    if (student.studentCode.startsWith(DISPOSABLE_CODE_START)) studentIds.push(student.studentId);
  }
  studentIds.sort((first, second) => first - second);
  if (studentIds.length === 0) return;
  await dataOf(await office.post(`/api/classes/${classId}/remove-students-batch`, { data: { studentIds: studentIds.slice(0, STUDENTS_TO_REMOVE) } }));
}

/** A student of six years with one guardian record; placed in a class when classId is given. */
export async function createStudent(options: { classId?: number; email?: string; withoutEmail?: boolean } = {}): Promise<NewStudent> {
  const office = await apiAs('office1');
  const identity = newIdentity();
  const name = `Trần Thử ${identity.word}`;
  const guardianName = `Phạm Hộ ${identity.word}`;
  const email = options.email ?? identity.email;
  const guardian: Record<string, unknown> = {
    fullName: guardianName, phoneNumber: '0912345699', address: '12 Phố Huế, Hà Nội', relationship: 2, isPrimaryContact: true,
  };
  if (!options.withoutEmail) guardian.email = email;
  const created = await dataOf(await office.post('/api/students', {
    data: { studentCode: `HS${identity.code}`, fullName: name, dateOfBirth: '2020-03-15', gender: 'Nam', residentialArea: '12 Phố Huế, Hà Nội', initialGuardian: guardian },
  }));
  if (options.classId !== undefined) {
    await makeRoom(options.classId);
    await dataOf(await office.post(`/api/classes/${options.classId}/assign-students`, { data: { studentIds: [created.id], ageWarningsAcknowledged: true } }));
  }
  return { id: created.id, code: `HS${identity.code}`, name, guardianId: created.guardians[0].guardianId, guardianName, email };
}

/** Sets the password of an account from the link in its email. */
export async function setPasswordFromLink(link: string, password = PASSWORD) {
  const token = decodeURIComponent(link.split('token=')[1]);
  const answer = await fetch(`${API}/api/auth/password-link/set-password`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token, newPassword: password, confirmPassword: password }),
  });
  expect(answer.ok, await answer.text()).toBeTruthy();
}

/** A student and an account of the guardian. The account can sign in with the usual test password unless it stays pending. */
export async function createParent(options: { classId?: number; pending?: boolean } = {}): Promise<NewStudent> {
  const student = await createStudent({ classId: options.classId });
  const office = await apiAs('office1');
  await dataOf(await office.post('/api/account-requests', { data: { guardianIds: [student.guardianId] } }));
  const link = await waitForLink(student.email, 'activate');
  if (!options.pending) await setPasswordFromLink(link);
  return student;
}

export type NewStaff = { id: number; email: string; name: string; staffCode: string };

/** A staff account: 'locked' (never enabled), 'pending' (waits for its link) or 'active' (signs in with the test password). */
export async function createStaff(state: 'locked' | 'pending' | 'active', role = 'Teacher'): Promise<NewStaff> {
  const admin = await apiAs('admin');
  const identity = newIdentity();
  const name = `Đỗ Nhân ${identity.word}`;
  const enableNow = state !== 'locked';
  const created = await dataOf(await admin.post('/api/admin/users', {
    data: { email: identity.email, fullName: name, roles: [role], enableNow, staffCode: identity.code },
  }));
  if (state === 'active') await setPasswordFromLink(await waitForLink(identity.email, 'activate'));
  return { id: created.id, email: identity.email, name, staffCode: identity.code };
}

export async function lockAccount(id: number) {
  const admin = await apiAs('admin');
  await dataOf(await admin.patch(`/api/admin/users/${id}/status`, { data: { isActive: false } }));
}

export type NewRequest = { id: number; requestNumber: string };

async function requestOf(account: string, requestNumber: string): Promise<NewRequest> {
  const parent = await apiAs(account);
  const requests = await dataOf(await parent.get('/api/requests/my-requests'));
  for (const request of requests) {
    if (request.requestNumber === requestNumber) return { id: request.id, requestNumber };
  }
  throw new Error(`${requestNumber} is not in the parent's list`);
}

/** A document request of a parent; the type is new by default, because one open request per type is allowed. */
export async function sendDocumentRequest(account = 'parent1', code = 'HS001', documentType = `Giấy xác nhận ${newIdentity().code}`): Promise<NewRequest> {
  const parent = await apiAs(account);
  const number = await dataOf(await parent.post('/api/requests/document', {
    data: { studentId: await childId(parent, code), documentType, numberOfCopies: 1, purpose: 'Nộp hồ sơ bảo hiểm' },
  }));
  return requestOf(account, number);
}

export async function sendOtherRequest(account = 'parent1', code = 'HS001', heading = `Kiến nghị ${newIdentity().code}`): Promise<NewRequest> {
  const parent = await apiAs(account);
  const number = await dataOf(await parent.post('/api/requests/other', {
    data: { studentId: await childId(parent, code), title: heading, content: 'Nội dung kiến nghị để kiểm thử.' },
  }));
  return requestOf(account, number);
}

export async function sendTransferRequest(account: string, code: string, targetClassId: number): Promise<NewRequest> {
  const parent = await apiAs(account);
  const number = await dataOf(await parent.post('/api/requests/class-transfer', {
    data: { studentId: await childId(parent, code), targetClassId, transferReason: 'Gia đình chuyển nơi ở gần lớp mới.' },
  }));
  return requestOf(account, number);
}

/** Office Staff forward the request to the School Board. */
export async function forwardToBoard(kind: 'document' | 'transfer', id: number, effectiveDate?: string) {
  const office = await apiAs('office1');
  if (kind === 'transfer') {
    await dataOf(await office.post(`/api/requests/${id}/endorse-transfer`, { data: { staffRecommendation: 'Đủ điều kiện chuyển lớp.', effectiveDate } }));
    return;
  }
  const documentFileUrl = await uploadRequestFile(office);
  await dataOf(await office.post(`/api/requests/${id}/endorse-document`, { data: { staffEndorsement: 'Đủ điều kiện cấp giấy.', documentFileUrl } }));
}

export type BoardChoice = 'approve' | 'return' | 'reject';
export async function decide(kind: 'document' | 'transfer', id: number, choice: BoardChoice, effectiveDate?: string) {
  const board = await apiAs('board1');
  const decision: Record<string, unknown> = {
    isApproved: choice === 'approve', returnToStaff: choice === 'return', decisionNotes: 'Quyết định để kiểm thử.', effectiveDate,
  };
  if (kind === 'document' && choice === 'approve') decision.signedDocumentUrl = await uploadRequestFile(board, 'da_ky.pdf');
  await dataOf(await board.post(`/api/requests/${id}/board-decision`, { data: decision }));
}

/** A small file the app accepts as a PDF. */
export const PDF_FILE = { name: 'giay_xac_nhan.pdf', mimeType: 'application/pdf', buffer: fileBuffer('a.pdf', 2048) };

export type NewClass = { id: number; name: string };
/** The letters of the classes of grade 1 that these cases create; 1A to 1D and 1F belong to the demo data or other cases. */
const FREE_LETTERS = 'EGHIKLMNOPQRSTUVXY';
/** Counts the reused classes, from a random start, so that two runs side by side rarely take the same one. */
let reusedClasses = Math.floor(Math.random() * FREE_LETTERS.length);

/** A class of an earlier case without its students, with the given capacity. */
async function reuseClass(group: { id: number; className: string }, capacity: number): Promise<NewClass> {
  const office = await apiAs('office1');
  const roster = await dataOf(await office.get(`/api/classes/${group.id}/roster`));
  const studentIds: number[] = [];
  for (const student of roster.students) studentIds.push(student.studentId);
  if (studentIds.length > 0) {
    await dataOf(await office.post(`/api/classes/${group.id}/remove-students-batch`, { data: { studentIds } }));
  }
  await dataOf(await office.put(`/api/classes/${group.id}`, { data: { className: group.className, grade: 1, capacity } }));
  return { id: group.id, name: group.className };
}

/** An empty class of grade 1 in the active school year with the first free name (1E, 1G and so on), or one of an earlier case. */
export async function createClass(capacity = 35): Promise<NewClass> {
  const office = await apiAs('office1');
  const year = await dataOf(await office.get('/api/classes/school-years/active'));
  const classes: { id: number; className: string }[] = await dataOf(await office.get(`/api/classes?schoolYearId=${year.id}`));
  for (const letter of FREE_LETTERS) {
    const name = `1${letter}`;
    if (classes.some((group) => group.className === name)) continue;
    const created = await dataOf(await office.post('/api/classes', { data: { schoolYearId: year.id, className: name, grade: 1, capacity } }));
    return { id: created.id, name };
  }
  reusedClasses++;
  const reusedName = `1${FREE_LETTERS[reusedClasses % FREE_LETTERS.length]}`;
  const reused = classes.find((group) => group.className === reusedName);
  if (reused === undefined) throw new Error(`Class ${reusedName} was not found.`);
  return reuseClass(reused, capacity);
}

/** The Active students of the school without the disposable ones of other cases, which may change meanwhile. */
export async function demoStudents(): Promise<{ id: number; studentCode: string; fullName: string }[]> {
  const office = await apiAs('office1');
  const PAGE_SIZE = 100;
  const found: { id: number; studentCode: string; fullName: string }[] = [];
  for (let pageIndex = 1; ; pageIndex++) {
    const answer = await dataOf(await office.get(`/api/students?status=Active&pageIndex=${pageIndex}&pageSize=${PAGE_SIZE}`));
    for (const student of answer.items) if (!student.studentCode.startsWith(DISPOSABLE_CODE_START)) found.push(student);
    if (answer.items.length < PAGE_SIZE) return found;
  }
}

/** The newest entries of the audit log as readable text (the log keeps its values as JSON inside JSON). */
export async function newestAuditLogs(count = 20): Promise<string> {
  const admin = await apiAs('admin');
  const page = await dataOf(await admin.get(`/api/system/audit-logs?pageIndex=1&pageSize=${count}`));
  const lines: string[] = [];
  for (const entry of page.items) {
    const values = entry.newValues === null ? '' : JSON.stringify(JSON.parse(entry.newValues));
    lines.push(`${entry.action} ${entry.entityName} ${entry.entityId} ${entry.userEmail} ${values}`);
  }
  return lines.join('\n');
}
