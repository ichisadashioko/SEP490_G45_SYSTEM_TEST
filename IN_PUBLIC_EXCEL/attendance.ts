// Attendance set-up for the workbook cases: takes the attendance of a class through the API.
import { apiAs } from '../lib/api';
import { addDays, addWeekdays, apiNow } from '../lib/data';
import { SCHOOL_DAY, setSchoolClock } from './cases';
import { dataOf } from './people';

export type Status = 'Present' | 'Late' | 'ExcusedAbsence' | 'UnexcusedAbsence';
export type SheetEntry = { studentId: number; studentCode: string; fullName: string; recordId: number; status: Status | null; leave: { id: number } | null; hasLunch: boolean };

export async function sheetEntries(account: string, classId: number, date: string, session = 'Morning'): Promise<SheetEntry[]> {
  const api = await apiAs(account);
  return (await dataOf(await api.get(`/api/attendance/classes/${classId}/sheet?date=${date}&session=${session}`))).entries;
}

/** Everyone present except the students named in `others`; returns the saved entries. */
export async function takeAttendance(account: string, classId: number, date: string, others: Record<number, Status> = {}): Promise<SheetEntry[]> {
  const api = await apiAs(account);
  const entries: { studentId: number; status: Status; remarks: string | null }[] = [];
  for (const student of await sheetEntries(account, classId, date)) {
    entries.push({ studentId: student.studentId, status: others[student.studentId] ?? 'Present', remarks: null });
  }
  await dataOf(await api.put(`/api/attendance/classes/${classId}/sheet`, { data: { date, session: 'Morning', entries, correctionReason: 'Điểm danh kiểm thử' } }));
  return sheetEntries(account, classId, date);
}

const CLASS_3A_ID = 5;
const TEACHER_OF_3A = 'teacher6@sawp.edu.vn';

/** An unexcused absence of the first student of 3A on SCHOOL_DAY, with a contact note of the homeroom teacher. */
export async function recordAbsenceWithNote(noteText: string): Promise<SheetEntry> {
  const absent = (await sheetEntries(TEACHER_OF_3A, CLASS_3A_ID, SCHOOL_DAY))[0];
  const saved = await takeAttendance(TEACHER_OF_3A, CLASS_3A_ID, SCHOOL_DAY, { [absent.studentId]: 'UnexcusedAbsence' });
  const record = saved.find((entry) => entry.studentId === absent.studentId);
  if (record === undefined) throw new Error('The absence was not saved.');
  const teacher = await apiAs(TEACHER_OF_3A);
  await dataOf(await teacher.post(`/api/attendance/records/${record.recordId}/contact-notes`, {
    data: { contactedAt: apiNow().toISOString(), channel: 'Phone', outcome: 'Reached', note: noteText },
  }));
  return record;
}

export type ClassOfTeacher = { id: number; name: string; teacher: string };
/** The classes whose homeroom teacher signs in with the usual test password. */
export const CLASS_1A: ClassOfTeacher = { id: 1, name: '1A', teacher: 'teacher1@sawp.edu.vn' };
export const CLASS_2A: ClassOfTeacher = { id: 4, name: '2A', teacher: 'teacher4@sawp.edu.vn' };
export const CLASS_3A: ClassOfTeacher = { id: CLASS_3A_ID, name: '3A', teacher: TEACHER_OF_3A };

/** The first Monday of the days that the cases take: the demo data has no attendance from here on. */
const FIRST_FREE_DAY = '2027-01-04';

/** For each class, how many days from FIRST_FREE_DAY on are known to be taken, so the next search starts after them. */
const takenDays = new Map<number, number>();

/** The first weekday from FIRST_FREE_DAY on which the class has no saved attendance and no leave request, in either session. */
export async function freeDay(classId: number): Promise<string> {
  const MOST_DAYS = 90;
  const office = await apiAs('office1');
  for (let count = takenDays.get(classId) ?? 0; count < MOST_DAYS; count++) {
    const day = addDays(FIRST_FREE_DAY, count);
    if (addWeekdays(addDays(day, -1), 1) !== day) continue; // a Saturday or a Sunday
    let isFree = true;
    for (const session of ['Morning', 'Afternoon']) {
      const sheet = await dataOf(await office.get(`/api/attendance/classes/${classId}/sheet?date=${day}&session=${session}`));
      for (const entry of sheet.entries) {
        if (entry.recordId !== null || entry.leave !== null) isFree = false;
      }
    }
    if (!isFree) continue;
    takenDays.set(classId, count);
    return day;
  }
  throw new Error(`Class ${classId} has no free school day left on this database copy.`);
}

/** A free day of the class as "today", early in the morning or at another time. */
export async function startFreeDay(classId: number, time = '07:00:00'): Promise<string> {
  const day = await freeDay(classId);
  await setSchoolClock(day, time);
  return day;
}

/** The Service Staff register lunches of a student. */
export async function registerLunch(studentId: number, dates: string[]) {
  const kitchen = await apiAs('kitchen1');
  await dataOf(await kitchen.post('/api/lunch/register-batch', { data: { studentId, dates } }));
}

export type Lunch = { studentCode: string; isActive: boolean; cancellationReason?: string | null };
/** The lunch of a student on the kitchen's list of the day; undefined when there is none. */
export async function lunchOf(studentCode: string, date: string): Promise<Lunch | undefined> {
  const kitchen = await apiAs('kitchen1');
  const board = await dataOf(await kitchen.get(`/api/lunch/live-board?date=${date}`));
  return board.studentMeals.find((meal: Lunch) => meal.studentCode === studentCode);
}
