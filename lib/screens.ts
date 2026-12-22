// Every screen of the app, by role, for the screen-wide system tests: readability (spec 23) and mobile reflow (spec 25).
// Add a screen here whenever a route is added.
import type { Page } from '@playwright/test';
import { apiAs } from './api';

/**
 * The device each screen is built for (code/docs/ui-guidelines.md, "Small screens"; decided 08/12/2026):
 * - phone: sign-in pages, the Parent portal and the Teacher's daily screens; 360 x 640, and still fits at 320 px wide;
 * - tablet: the Service Staff meal board (a kitchen tablet); 768 x 1024;
 * - desktop: Office Staff, School Board and System Administrator work; 1024 x 768.
 */
export type ScreenTier = 'phone' | 'tablet' | 'desktop';

/** The smallest screen of each tier, in CSS pixels. */
export const TIER_VIEWPORT: Record<ScreenTier, { width: number; height: number }> = {
  phone: { width: 360, height: 640 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1024, height: 768 },
};

/** WCAG 1.4.10 Reflow: a phone screen must still fit, without a sideways scroll, at this width. */
export const REFLOW_WIDTH = 320;

// One entry per screen: its tier, the account that opens it (none for the sign-in pages), its address, and a text that
// shows the page has loaded (optional; without it the test waits for the page's first heading).
export type Screen = { title: string; tier: ScreenTier; account?: string; path: string; loadedText?: string };

export const SIGN_IN_SCREENS: Screen[] = [
  { title: 'Login', tier: 'phone', path: '/login' },
  { title: 'Forgot password', tier: 'phone', path: '/forgot-password' },
];

export const ROLE_SCREENS: Screen[] = [
  // Parent
  { title: 'Parent dashboard', tier: 'phone', account: 'parent1', path: '/dashboard' },
  { title: 'Parent children', tier: 'phone', account: 'parent1', path: '/parent/children' },
  { title: 'Parent attendance', tier: 'phone', account: 'parent1', path: '/parent/attendance' },
  { title: 'Parent leave requests', tier: 'phone', account: 'parent1', path: '/parent/leave-requests' },
  { title: 'Parent administrative requests', tier: 'phone', account: 'parent1', path: '/parent/requests' },
  { title: 'Parent lunch calendar', tier: 'phone', account: 'parent1', path: '/parent/lunch', loadedText: 'Nhà trường phục vụ một suất ăn chung' },
  { title: 'Parent contact book', tier: 'phone', account: 'parent1', path: '/parent/contact-book' },
  { title: 'Parent profile', tier: 'phone', account: 'parent1', path: '/profile' },
  // Teacher
  { title: 'Teacher dashboard', tier: 'phone', account: 'teacher1', path: '/dashboard' },
  { title: 'Teacher attendance', tier: 'phone', account: 'teacher1', path: '/teacher/attendance' },
  { title: 'Teacher leave approval', tier: 'phone', account: 'teacher1', path: '/teacher/leave-requests' },
  { title: 'Teacher contact book', tier: 'phone', account: 'teacher1', path: '/teacher/contact-book' },
  { title: 'Teacher homeroom roster', tier: 'phone', account: 'teacher1', path: '/teacher/roster' },
  { title: 'Teacher class lunch list', tier: 'phone', account: 'teacher1', path: '/teacher/boarding', loadedText: 'Danh sách bán trú lớp' },
  // Office Staff
  { title: 'Office dashboard', tier: 'desktop', account: 'office1', path: '/dashboard' },
  { title: 'Office students', tier: 'desktop', account: 'office1', path: '/students' },
  { title: 'Office create student page', tier: 'desktop', account: 'office1', path: '/students/new', loadedText: 'Học sinh được xếp lớp sau khi tạo hồ sơ' },
  { title: 'Office student import page', tier: 'desktop', account: 'office1', path: '/students/import', loadedText: 'Tự động chuẩn hóa viết hoa họ tên' },
  { title: 'Office classes', tier: 'desktop', account: 'office1', path: '/classes' },
  { title: 'Office administrative requests', tier: 'desktop', account: 'office1', path: '/office/requests' },
  { title: 'Office parent accounts', tier: 'desktop', account: 'office1', path: '/office/account-requests' },
  { title: 'Office school calendar', tier: 'desktop', account: 'office1', path: '/office/calendar' },
  { title: 'Office broadcast notifications', tier: 'desktop', account: 'office1', path: '/notifications/broadcast' },
  { title: 'Office audit log', tier: 'desktop', account: 'office1', path: '/system/audit-logs' },
  { title: 'Office meal board', tier: 'desktop', account: 'office1', path: '/service/headcount' },
  { title: 'Office class contact book', tier: 'desktop', account: 'office1', path: '/contact-book', loadedText: 'Xem bảng tin lớp và sổ nhận xét học sinh của mọi lớp' },
  // School Board
  { title: 'Board dashboard', tier: 'desktop', account: 'board1', path: '/dashboard' },
  { title: 'Board approvals', tier: 'desktop', account: 'board1', path: '/board/requests' },
  { title: 'Board staff list', tier: 'desktop', account: 'board1', path: '/staff' },
  { title: 'Board students', tier: 'desktop', account: 'board1', path: '/students' },
  { title: 'Board class contact book', tier: 'desktop', account: 'board1', path: '/contact-book', loadedText: 'Xem bảng tin lớp và sổ nhận xét học sinh của mọi lớp' },
  // Service Staff
  { title: 'Service Staff meal board', tier: 'tablet', account: 'kitchen1', path: '/service/headcount', loadedText: 'Một suất ăn chung cho tất cả học sinh' },
  // System Administrator
  { title: 'Admin users', tier: 'desktop', account: 'admin', path: '/admin/users' },
  { title: 'Admin staff import page', tier: 'desktop', account: 'admin', path: '/admin/users/import' },
  { title: 'Admin parent accounts', tier: 'desktop', account: 'admin', path: '/admin/account-requests' },
  { title: 'Admin configuration', tier: 'desktop', account: 'admin', path: '/admin/config' },
  { title: 'Admin audit log', tier: 'desktop', account: 'admin', path: '/system/audit-logs' },
];

/** Waits until the screen shows its data: the given text, or else the first heading of the page. */
export async function waitUntilLoaded(page: Page, screen: Screen) {
  if (screen.loadedText) {
    await page.getByText(screen.loadedText).first().waitFor();
  } else {
    await page.locator('h1, h2').first().waitFor();
  }
  // Let the lists that load after the heading arrive before measuring
  await page.waitForLoadState('networkidle');
}

/** Address of one student's record page (any student), or null when the database has none. */
export async function studentRecordPath(): Promise<string | null> {
  const office = await apiAs('office1');
  const found = await (await office.get('/api/students?pageIndex=1&pageSize=1')).json();
  const students = found.data?.items ?? [];
  if (students.length === 0) return null;
  return `/students/${students[0].id}`;
}

/** Address of the class import page for the first school year, or null when there is none. */
export async function classImportPath(): Promise<string | null> {
  const office = await apiAs('office1');
  const years = await (await office.get('/api/classes/school-years')).json();
  const yearList = years.data ?? [];
  if (!Array.isArray(yearList) || yearList.length === 0) return null;
  return `/classes/import?schoolYearId=${yearList[0].id}`;
}
