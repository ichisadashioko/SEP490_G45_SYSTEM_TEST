// Draft school years, their classes and the Excel files of the student and class imports, for the student and class cases.
import type { Page } from '@playwright/test';
import { apiAs } from '../lib/api';
import { expect } from '../lib/fixtures';
import { chooseOption, login } from '../lib/ui';
import { XlsxCell, buildXlsx, buildXlsxSheets } from '../lib/xlsx';
import { dataOf } from './people';

export type SchoolYear = { id: number; yearName: string; startDate: string; endDate: string; status: string };
export type ClassOfYear = {
  id: number; className: string; capacity: number; enrolledCount: number; isReviewed: boolean;
  homeroomTeacherStaffCode: string | null; homeroomTeacherName: string | null;
};

export async function schoolYears(): Promise<SchoolYear[]> {
  const office = await apiAs('office1');
  return dataOf(await office.get('/api/classes/school-years'));
}
/** The school year that starts in this calendar year, or undefined. */
export async function yearStarting(startYear: number): Promise<SchoolYear | undefined> {
  return (await schoolYears()).find((year) => year.yearName.startsWith(`${startYear}-`));
}
export async function classesOf(schoolYearId: number): Promise<ClassOfYear[]> {
  const office = await apiAs('office1');
  return dataOf(await office.get(`/api/classes?schoolYearId=${schoolYearId}`));
}

/** Discards a draft year with everything in it. A year with placed students is refused, so they are taken out first. */
export async function deleteYear(startYear: number) {
  const office = await apiAs('office1');
  const year = await yearStarting(startYear);
  if (year === undefined) return;
  for (const group of await classesOf(year.id)) {
    const roster = await dataOf(await office.get(`/api/classes/${group.id}/roster`));
    const studentIds: number[] = [];
    for (const student of roster.students) studentIds.push(student.studentId);
    if (studentIds.length === 0) continue;
    await dataOf(await office.post(`/api/classes/${group.id}/remove-students-batch`, { data: { studentIds } }));
  }
  await dataOf(await office.delete(`/api/classes/school-years/${year.id}?force=true`));
}

/** A draft year without classes, from 1 September to 31 May; an older one of the same years is discarded first. */
export async function createYear(startYear: number): Promise<SchoolYear> {
  await deleteYear(startYear);
  const office = await apiAs('office1');
  return dataOf(await office.post('/api/classes/school-years', {
    data: { yearName: `${startYear}-${startYear + 1}`, startDate: `${startYear}-09-01`, endDate: `${startYear + 1}-05-31` },
  }));
}

/** A class of a school year; the grade is the first character of the name. */
export async function addClass(schoolYearId: number, className: string, capacity = 35): Promise<ClassOfYear> {
  const office = await apiAs('office1');
  return dataOf(await office.post('/api/classes', { data: { schoolYearId, className, grade: Number(className.charAt(0)), capacity } }));
}
export async function placeStudents(classId: number, studentIds: number[]) {
  const office = await apiAs('office1');
  await dataOf(await office.post(`/api/classes/${classId}/assign-students`, { data: { studentIds, ageWarningsAcknowledged: true } }));
}
/** Makes the first teacher without a class in this year the homeroom teacher of the class. */
export async function giveTeacher(schoolYearId: number, classId: number): Promise<{ fullName: string; staffCode: string }> {
  const office = await apiAs('office1');
  const teachers = await dataOf(await office.get(`/api/classes/eligible-teachers?schoolYearId=${schoolYearId}`));
  const free = teachers.find((teacher: { hasActiveHomeroom: boolean }) => !teacher.hasActiveHomeroom);
  await dataOf(await office.post(`/api/classes/${classId}/assign-homeroom-teacher`, { data: { teacherUserId: free.userId, staffProfileId: free.staffProfileId } }));
  return free;
}

/** Signs in as Office Staff and opens the classes of a school year. */
export async function openClasses(page: Page, schoolYearId: number) {
  await login(page, 'office1');
  await page.goto(`/classes?schoolYearId=${schoolYearId}`);
  await expect(yearBox(page)).toBeVisible();
}
export const yearBox = (page: Page) => page.getByRole('combobox', { name: /Năm học/ }).first();
export async function chooseYear(page: Page, yearName: string) {
  await chooseOption(page, yearBox(page), new RegExp(`Năm học ${yearName}`));
}
export const classCard = (page: Page, className: string) => page.locator('.class-card').filter({ hasText: `Lớp ${className}` });

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** A class import file: rows of "Lop" (name, grade, teacher code) and of "HocSinh" (student code, full name, class). */
export function classFile(classes: XlsxCell[][], students: XlsxCell[][], name = 'xep_lop.xlsx') {
  return {
    name, mimeType: XLSX_TYPE,
    buffer: buildXlsxSheets([
      { name: 'Lop', rows: [['Class name', 'Grade', 'Homeroom teacher code'], ...classes] },
      { name: 'HocSinh', rows: [['Student code', 'Full name', 'Class name'], ...students] },
    ]),
  };
}

/** The columns of the student import template. */
export const STUDENT_COLUMNS = [
  'Mã học sinh (*)', 'Họ và tên (*)', 'Ngày sinh (dd/MM/yyyy) (*)', 'Giới tính (Nam/Nữ) (*)', 'Họ tên phụ huynh (*)',
  'SĐT phụ huynh (10 số) (SĐT hoặc Email *)', 'Quan hệ (Bố/Mẹ/Người giám hộ) (*)', 'Email phụ huynh (SĐT hoặc Email *)',
  'Địa chỉ thường trú (học sinh và phụ huynh) (*)',
];
export function studentFile(rows: XlsxCell[][], columns: XlsxCell[] = STUDENT_COLUMNS, name = 'hoc_sinh.xlsx') {
  return { name, mimeType: XLSX_TYPE, buffer: buildXlsx([columns, ...rows]) };
}

/** The import previews show the values of the file as marked keys, without the quotes the workbook writes around them. */
export function withoutQuotes(text: string): string {
  return text.replaceAll("'", '');
}
