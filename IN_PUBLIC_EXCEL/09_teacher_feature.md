# Teacher Feature

18 test cases. Validate Teacher-facing features not covered by the workflow sheets: role-based menu and dashboard, homeroom roster search / filter / page size, contact book post pin and delete, and route protection. Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Navigation, Dashboard & Route Protection (TC01 - TC05)

### TC_TCH_01 Teacher sees only Teacher menus after login

- **Type:** Normal
- **Pre-conditions:** Logged in as Teacher
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Expand the sidebar.
3. Verify the menu items.

**Expected results**

- Sidebar shows 'Tổng quan' and the group 'Giáo viên chủ nhiệm' (Lớp chủ nhiệm, Bán trú lớp học, Điểm danh & Chuyên cần, Duyệt đơn xin nghỉ, Sổ liên lạc lớp)
- No student management, class management or administrative-request menu is displayed

### TC_TCH_02 Teacher dashboard shortcut cards

- **Type:** Normal
- **Pre-conditions:** Logged in as Teacher
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. On /dashboard click the cards 'Lớp chủ nhiệm' and 'Điểm danh hằng ngày'.
3. Verify the page opened by each card.

**Expected results**

- 'Lớp chủ nhiệm' opens /teacher/roster and 'Điểm danh hằng ngày' opens /teacher/attendance

### TC_TCH_03 Teacher opens a page that belongs to another role (/classes)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Teacher
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/classes.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown

### TC_TCH_04 Teacher opens a page that belongs to another role (/admin/users)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Teacher
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/admin/users.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown

### TC_TCH_05 Teacher opens the audit logs page

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Teacher
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/system/audit-logs.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown (only Office Staff, School Board and Admin read the log)

## 2. Homeroom Roster (UC-17) (TC06 - TC10)

### TC_TCH_06 Search the roster by student name, code, guardian or phone

- **Type:** Normal
- **Pre-conditions:** teacher1 is homeroom teacher of class 1A (26 students); HS001's guardian is parent1 'Trần Văn Nam' (0912345678)
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/roster ('Lớp Chủ Nhiệm').
3. Type the student's name, then 'HS001', then the guardian name 'Trần Văn Nam', then the guardian phone '0912345678' in 'Tìm tên, mã học sinh, tên phụ huynh, SĐT...'.
4. Verify the list after each search.

**Expected results**

- The roster is filtered to HS001 after each search and returns to the full list of 1A when the box is cleared

### TC_TCH_07 Search the roster by an exact student code

- **Type:** Boundary
- **Pre-conditions:** teacher1 is homeroom of 1A (26 students)
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/roster.
3. Enter 'HS001' (an exact student code of 1A) in the search box.

**Expected results**

- Exactly one row is shown: HS001 (counter 'Tìm thấy: 1 / 26 học sinh')

### TC_TCH_08 Search the homeroom roster with a keyword that matches nobody

- **Type:** Abnormal
- **Pre-conditions:** teacher1 is homeroom of 1A (26 students)
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Lớp chủ nhiệm' (/teacher/roster).
3. Enter 'zzzzzz' in the search box.

**Expected results**

- The roster shows the empty state 'Không tìm thấy học sinh nào phù hợp với bộ lọc tìm kiếm.' with 'Tìm thấy: 0 / 26 học sinh'; clearing the box restores all students of 1A

### TC_TCH_09 Filter the roster by gender

- **Type:** Normal
- **Pre-conditions:** Class 1A of teacher1
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/roster.
3. Select 'Chỉ học sinh Nữ' in the gender filter.
4. Verify the list and the counter.

**Expected results**

- Only the female students of class 1A are listed and the counter 'Tìm thấy: N / 26 học sinh' equals the number of rows; 'Tất cả giới tính' restores the list

### TC_TCH_10 Show the whole class on one page

- **Type:** Boundary
- **Pre-conditions:** Class 1A (26 students; the default page size is 10)
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/roster.
3. Select 50 in the page-size selector of the pagination bar (options 10 / 20 / 50 / 100).
4. Verify the list.

**Expected results**

- All 26 students of class 1A are displayed on a single page

## 3. Contact Book Management (UC-61, UC-62) (TC11 - TC15)

### TC_TCH_11 Teacher pins a class post

- **Type:** Normal
- **Pre-conditions:** Class 1A feed has at least 2 posts, none pinned
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Sổ liên lạc lớp' (/teacher/contact-book).
3. Click 'Ghim' on an unpinned post.
4. Verify the toast and the feed.

**Expected results**

- Toast 'Đã cập nhật trạng thái ghim.'; the post moves under 'Tin quan trọng đã ghim' at the top and its button changes to 'Gỡ ghim'

### TC_TCH_12 Teacher unpins a class post

- **Type:** Normal
- **Pre-conditions:** A post of class 1A is pinned
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/contact-book.
3. Click 'Gỡ ghim' on the pinned post.
4. Verify the toast and the feed.

**Expected results**

- Toast 'Đã cập nhật trạng thái ghim.'; the post returns to its chronological position and its button changes to 'Ghim'

### TC_TCH_13 Teacher deletes an own post

- **Type:** Normal
- **Pre-conditions:** A post of class 1A exists (the homeroom teacher may delete any post of the own class)
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/contact-book and click 'Xóa bài viết' on a post.
3. Confirm the dialog 'Xóa bài viết'.
4. Verify the toast and the feed.

**Expected results**

- Toast 'Đã xóa bài viết.' and the post disappears from the feed

### TC_TCH_17 A Teacher reads the contact book of another class is refused

- **Type:** Abnormal
- **Pre-conditions:** teacher1 is homeroom of 1A only
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/contact-book and look at the class selector / feed.

**Expected results**

- The page shows only the own homeroom class 1A; no post of class 1B is shown

### TC_TCH_18 A Teacher without a homeroom class sees the empty state

- **Type:** Boundary
- **Pre-conditions:** A Teacher account without a homeroom class exists (e.g. teacher14@sawp.edu.vn)
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as a Teacher who is not a homeroom teacher (e.g. teacher14@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/roster.

**Expected results**

- The page shows 'Bạn chưa được phân công làm Chủ nhiệm lớp nào'

## 4. Route Scope after the Role Changes (OVR-35, OVR-19) (TC16 - TC18)

### TC_TCH_14 Teacher opens the staff list (/staff)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Teacher
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/staff.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown

### TC_TCH_15 Teacher opens the school calendar editor (/office/calendar)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Teacher
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/office/calendar.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown

### TC_TCH_16 Teacher opens the school notice page (/notifications/broadcast)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Teacher
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/notifications/broadcast.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown (only Office Staff and School Board may send notices)
