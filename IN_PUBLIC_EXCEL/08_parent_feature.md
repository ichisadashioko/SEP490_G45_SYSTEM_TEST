# Parent Feature

12 test cases. Validate Parent-facing features not covered by the workflow sheets: role-based menu and dashboard, switching between linked children, linked-children profile page, guardian contact update (UC-11), profile validation and route protection. Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Navigation, Dashboard, Linked Children & Route Protection (TC01 - TC07)

### TC_PAR_01 Parent sees only Parent menus after login

- **Type:** Normal
- **Pre-conditions:** Logged in as Parent
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Expand the sidebar.
3. Verify the menu items.

**Expected results**

- Sidebar shows 'Tổng quan' and the group 'Cổng phụ huynh' (Hồ sơ các con, Sổ liên lạc điện tử, Đăng ký bán trú, Đơn xin nghỉ học, Chuyên cần của con, Gửi đơn & Giấy tờ)
- No staff menu (students, classes, approvals, meal reports) is displayed; the header shows the child selector 'Bé:'

### TC_PAR_02 Parent dashboard shortcut cards

- **Type:** Normal
- **Pre-conditions:** Logged in as Parent
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. On /dashboard click the cards 'Hồ sơ các con', 'Đăng ký & Lịch bán trú' ('Mở lịch bán trú →') and 'Chuyên cần của con' ('Xem chuyên cần →') one by one.
3. Verify the page opened by each card.

**Expected results**

- Each card opens the matching page (/parent/children, /parent/lunch, /parent/attendance); no Teacher or Office card is displayed

### TC_PAR_03 Switch the active child in the header selector

- **Type:** Normal
- **Pre-conditions:** parent1 is linked to HS001 (class 1A), HS031 (class 1B) and HS077 (class 2A)
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open /parent/attendance (the selector 'Bé:' shows the first child).
3. Open 'Chọn học sinh theo dõi' and select another child (e.g. HS031).
4. Verify the page data.

**Expected results**

- The page reloads with the attendance data of the newly selected child and the selector shows that child's name and class

### TC_PAR_04 The child selector only offers the children linked to the parent

- **Type:** Normal
- **Pre-conditions:** parent1 is linked to HS001, HS031 and HS077
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open the child selector 'Chọn học sinh theo dõi' in the header.

**Expected results**

- Only HS001, HS031 and HS077 are listed; children of other families are never shown (BR-06)

### TC_PAR_05 Parent opens 'Hồ sơ các con' and sees every linked child

- **Type:** Normal
- **Pre-conditions:** parent1 is linked to HS001, HS031 and HS077
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Hồ sơ các con' (/parent/children).

**Expected results**

- One card per linked child (HS001 - 1A, HS031 - 1B, HS077 - 2A) with the name, the relationship badge, 'Mã định danh', 'Ngày sinh', 'Khối', 'Lớp', 'GVCN' with the teacher's phone and the buttons 'Xem chuyên cần' and the lunch link; a child without a class shows 'Lớp của học sinh sẽ hiển thị tại đây khi nhà trường kích hoạt năm học có kết quả xếp lớp.'; an account without children shows 'Bạn chưa liên kết với hồ sơ học sinh nào'

### TC_PAR_06 Parent opens a page that belongs to another role (/students)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Parent
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/students.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown

### TC_PAR_07 Parent opens a page that belongs to another role (/board/requests)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Parent
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/board/requests.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown

## 2. Guardian Contact Update (UC-11) (TC08 - TC12)

### TC_PAR_08 Parent profile shows the guardian section

- **Type:** Normal
- **Pre-conditions:** parent1 has guardian data seeded (address, occupation)
- **Results in the workbook:** round 1 Passed; round 2 Passed (2026-11-25)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open /profile.
3. Verify the page content.

**Expected results**

- The profile shows 'Họ và tên', 'Số điện thoại', the read-only e-mail, the address and 'Nghề nghiệp / Đơn vị công tác' and the table 'Danh sách học sinh phụ trách' (Mã HS, Họ và tên con, Lớp học, Ngày sinh, Mối quan hệ, Liên hệ chính)

### TC_PAR_09 Parent updates address and occupation

- **Type:** Normal
- **Pre-conditions:** Logged in as Parent
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open /profile.
3. Enter the address '12 Nguyễn Trãi, Thanh Xuân, Hà Nội' and the occupation 'Kỹ sư phần mềm'.
4. Click 'Lưu thay đổi' and verify the toast.

**Expected results**

- Toast 'Cập nhật thông tin thành công.'; the new address and occupation remain after reloading the page (restore the original values afterwards)

### TC_PAR_10 Parent updates the profile with an empty full name

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Parent
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open /profile and clear 'Họ và tên'.
3. Click 'Lưu thay đổi'.

**Expected results**

- The error 'Vui lòng nhập họ và tên.' is shown under the name box; no request is sent and the profile is unchanged

### TC_PAR_11 A Parent opens the staff-only pages of the boarding and attendance menus

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Parent
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/service/headcount, /teacher/attendance and /contact-book one after another.

**Expected results**

- Each URL shows the toast 'Bạn không có quyền truy cập trang này.' and redirects to /dashboard

### TC_PAR_12 A Parent reads only the pages of the own children

- **Type:** Normal
- **Pre-conditions:** parent1 has data on both children
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open /parent/contact-book, /parent/leave-requests, /parent/lunch and /parent/requests while the selector shows HS001, then switch the selector to HS031.

**Expected results**

- The contact book, lunch registration, attendance and request pages show the data of the selected child only; /parent/leave-requests lists the leave requests of all linked children (each card carries the child's name and class) and the selector only sets the default child of the new-request form
