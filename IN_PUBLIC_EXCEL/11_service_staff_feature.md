# Service Staff Feature

12 test cases. Validate Service Staff-facing features not covered by the Day Boarding workflow: role-based menu and dashboard, student receipt list search / filter / pagination (UC-33), meal change log search, CSV exports and route protection. Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Navigation, Dashboard & Route Protection (TC01 - TC02)

### TC_SVC_01 Service Staff opens a page that belongs to another role (/students)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Service Staff
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/students.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown

### TC_SVC_02 Service Staff opens a page that belongs to another role (/teacher/attendance)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Service Staff
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-26)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/teacher/attendance.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown

## 2. Student Receipt List (UC-33) (TC03 - TC07)

### TC_SVC_03 Search the receipt list by student name or code

- **Type:** Normal
- **Pre-conditions:** Lunch registrations exist for the day (including HS001)
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Danh sách nhận suất' (/service/headcount?tab=students) for a day with registrations.
3. Type 'HS001' in 'Tìm tên hoặc mã học sinh...', then clear it and type the student's name.
4. Verify the list.

**Expected results**

- The list shows only HS001 after each search

### TC_SVC_04 Filter the receipt list by cancelled registrations

- **Type:** Normal
- **Pre-conditions:** At least one registration cancelled on the day (e.g. HS001 cancelled by an approved leave or by the parent before the cutoff)
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-26)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Danh sách nhận suất' (/service/headcount?tab=students).
3. Select 'Đã hủy trong ngày' in the status filter (other options 'Đang còn hiệu lực (Thực ăn)' and 'Tất cả bản ghi đăng ký').
4. Verify the list.

**Expected results**

- Only registrations cancelled on the day are listed, each with the cancellation reason

### TC_SVC_05 Change the number of rows per page of the receipt list

- **Type:** Boundary
- **Pre-conditions:** More than 20 registrations for the day
- **Results in the workbook:** round 1 Passed (2026-11-27); round 2 Passed (2026-11-27)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Danh sách nhận suất' (/service/headcount?tab=students).
3. Select '20 dòng' in the page-size selector (options 10 / 20 / 50).
4. Verify the list.

**Expected results**

- The list shows up to 20 rows per page and the pagination is recalculated

### TC_SVC_06 Receipt list when the page size equals the number of rows

- **Type:** Boundary
- **Pre-conditions:** Today has lunch data; class 1B has registered students
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-28)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Danh sách nhận suất' (/service/headcount?tab=students) for today.
3. Filter the class to 1B and set the page size to 50 (the largest option).

**Expected results**

- All rows of 1B are shown on a single page and the pagination shows one page

### TC_SVC_07 Receipt list with no matching result

- **Type:** Abnormal
- **Pre-conditions:** No student matches the keyword 'ZZZ-NO-MATCH'
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-29)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Danh sách nhận suất' (/service/headcount?tab=students).
3. Type 'ZZZ-NO-MATCH' in the search box.
4. Verify the page.

**Expected results**

- The empty state 'Không tìm thấy học sinh nào khớp với điều kiện lọc.' is displayed

## 3. Meal Change Log, Reports & CSV Exports (TC08 - TC12)

### TC_SVC_08 Search the change log by reason

- **Type:** Normal
- **Pre-conditions:** Change log entries exist (e.g. a cancellation of HS001 in class 1A)
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Nhật ký biến động' (/service/headcount?tab=logs).
3. Type a reason keyword, then the student name, then the class '1A' in 'Tìm tên, mã học sinh, lớp hoặc lý do...' (one value at a time).
4. Verify the list after each search; also try the type filter 'Tự hủy từ đơn xin nghỉ' / 'Phụ huynh báo hủy' / 'Khôi phục suất ăn'.

**Expected results**

- The log is filtered to the entries matching the keyword or the type

### TC_SVC_09 Export the class meal summary to CSV

- **Type:** Normal
- **Pre-conditions:** Today has lunch data
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-26)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Tổng hợp & Chốt suất' for today.
3. Click 'Xuất CSV ngày' above the class table.

**Expected results**

- Toast 'Đã xuất file CSV tổng hợp ngày!'; the CSV downloads with one row per class shown in the table; with no data: 'Chưa có dữ liệu bảng suất ăn để xuất CSV.'

### TC_SVC_10 Export the lunch statistics report to CSV

- **Type:** Normal
- **Pre-conditions:** Lunch data exists
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-27)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo thống kê' and load a valid date range.
3. Click 'Xuất CSV'.

**Expected results**

- Toast 'Đã xuất file CSV báo cáo thống kê suất ăn.'; the file matches the table on screen; with no data: 'Chưa có dữ liệu báo cáo để xuất CSV.'

### TC_SVC_11 Service Staff opens a page that belongs to the Office or Board (/office/requests and /board/requests)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Service Staff
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/office/requests, then /board/requests, then /classes.

**Expected results**

- Each URL shows the toast 'Bạn không có quyền truy cập trang này.' and redirects to /dashboard

### TC_SVC_12 Service Staff cannot register or cancel meals for a child through the parent pages

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Service Staff
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/parent/lunch.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown
