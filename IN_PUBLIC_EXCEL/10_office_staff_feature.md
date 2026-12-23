# Office Staff Feature

57 test cases. Validate Office Staff-facing features not covered by the workflow sheets: role-based menu and dashboard, student list search / filter / pagination, student profile view, class roster and student removal, creation of parent accounts, parent e-mail change, school calendar, school notices, audit log viewing (UC-58) and route protection. Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Navigation, Dashboard & Route Protection (TC01 - TC03)

### TC_OFS_01 Office Staff sees the Office menus after login

- **Type:** Normal
- **Pre-conditions:** Logged in as Office Staff
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-25)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Expand every group of the left sidebar.
3. Verify the menu items.

**Expected results**

- Sidebar shows 'Báo cáo suất ăn Bếp' (4 sub-items) and the group 'Giáo vụ & Văn phòng' (Hồ sơ học sinh, Lớp học & Xếp lớp, Tài khoản phụ huynh, Xử lý đơn hành chính, Theo dõi chuyên cần, Sổ liên lạc lớp, Lịch năm học & Học bù, Nhật ký hệ thống, Phát thông báo trường)
- No Admin or Board-only menu (Quản lý tài khoản, Danh sách nhân sự, Phê duyệt đơn cấp trường) is displayed

### TC_OFS_02 Office Staff opens a page that belongs to another role (/admin/users)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Office Staff
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/admin/users.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown

### TC_OFS_03 Office Staff opens a page that belongs to another role (/board/requests)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Office Staff
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/board/requests.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown

## 2. Student List & Profile (UC-06, UC-08, UC-12) (TC04 - TC08)

### TC_OFS_04 Search students by code or full name

- **Type:** Normal
- **Pre-conditions:** Demo students HS001-HS200 exist
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /students.
3. Type 'HS001' in 'Tìm theo Mã học sinh hoặc Họ tên...', then clear it and type the student's name.
4. Verify the list after each search.

**Expected results**

- The list shows only HS001 after each search

### TC_OFS_05 Filter students by class

- **Type:** Normal
- **Pre-conditions:** Class 1A has 26 students
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /students.
3. Select class '1A' in the 'Tất cả các lớp' filter.
4. Verify the list.

**Expected results**

- Only the students placed in class 1A are listed (26 in the demo data)

### TC_OFS_06 Student filter with no matching result

- **Type:** Abnormal
- **Pre-conditions:** No student matches the keyword 'ZZZ-NO-MATCH'
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /students.
3. Type 'ZZZ-NO-MATCH' in the search box.
4. Verify the page.

**Expected results**

- The page shows 'Không tìm thấy học sinh theo điều kiện lọc. Bạn có thể thêm học sinh mới hoặc nhập dữ liệu hàng loạt từ Excel.'

### TC_OFS_07 Navigate between student list pages

- **Type:** Normal
- **Pre-conditions:** More than one page of students (200 in the demo data)
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /students.
3. Click 'Trang sau →', then '← Trang trước'; try also 'Số học sinh mỗi trang'.
4. Verify the rows and the label 'Trang x / y'.

**Expected results**

- The next page shows the following set of students and the previous-page button returns to the first set; the previous button is disabled on page 1

### TC_OFS_08 View the student profile detail

- **Type:** Normal
- **Pre-conditions:** Student HS001 exists
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-25)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /students and click 'Xem chi tiết hồ sơ' on HS001.
3. Verify the detail view.

**Expected results**

- The detail view of HS001 (the same view for every role, OVR-48) opens with the code, name, gender, date of birth (DD/MM/YYYY), class, guardian and status

## 3. Class Roster & Placement History (TC09 - TC12)

### TC_OFS_09 Open the class detail and view its roster

- **Type:** Normal
- **Pre-conditions:** Class 1A has 26 students
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and open the detail of class 1A.
3. Verify the roster.

**Expected results**

- The class detail lists the 26 students of class 1A with their codes and names

### TC_OFS_10 Remove a student from a class

- **Type:** Normal
- **Pre-conditions:** Class 1A has 26 students (re-add the student after the test)
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and open the detail of class 1A.
3. Click the remove button of a student, and confirm 'Gỡ học sinh khỏi lớp' \> 'Gỡ khỏi lớp'.
4. Verify the toast and the roster.

**Expected results**

- Toast 'Đã gỡ học sinh khỏi lớp!', the roster shows 25 students and the student becomes unplaced; audit log 'Rút học sinh khỏi lớp'

### TC_OFS_68 Office Staff opens the read-only contact book of a class

- **Type:** Normal
- **Pre-conditions:** Logged in as Office Staff
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Sổ liên lạc lớp' (/contact-book) and select a class.

**Expected results**

- The posts and evaluations of the class are shown read-only: no post, pin, delete or comment control (OVR-44)

### TC_OFS_69 Office Staff opens the attendance monitoring page and the lunch reports

- **Type:** Normal
- **Pre-conditions:** Logged in as Office Staff
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Theo dõi chuyên cần' (/teacher/attendance) and 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất'.

**Expected results**

- The pages open; attendance corrections are available only through the Office flows (unlock / adjust), and the lunch buttons 'Cấu hình ngày' and 'Chốt Suất' are not offered to Office Staff (only Service Staff operate the lunch service)

## 4. Audit Logs (TC13)

### TC_OFS_17 Office Staff views the audit logs

- **Type:** Normal
- **Pre-conditions:** Audit entries exist
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-25)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Nhật ký hệ thống' (/system/audit-logs).
3. Select 'Hồ sơ học sinh' in the filter 'Tất cả mục quản lý'.

**Expected results**

- The table 'Thời gian / Người thực hiện / Hoạt động / Mục liên quan / Chi tiết' lists only student entries, newest first, with Vietnamese action labels (e.g. 'Thêm hồ sơ học sinh', 'Cập nhật hồ sơ học sinh')

## 5. Broadcast Notifications (UC-58) - not executed (TC14 - TC17)

### TC_OFS_18 Office Staff broadcasts a notification with an empty title

- **Type:** Abnormal
- **Pre-conditions:** Broadcast page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Phát thông báo trường' (/notifications/broadcast) ('Phát Thông báo Chung'), choose a test class as recipient, leave the title empty and click 'Phát thông báo ngay'.

**Expected results**

- The browser's own required-field check stops the form ('Please fill out this field.' under the title box); nothing is sent

### TC_OFS_19 Office Staff broadcasts a notification with a script tag in the title

- **Type:** Abnormal
- **Pre-conditions:** Broadcast page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Choose a test class, enter the title '\<script\>x\</script\>' and valid content, click 'Phát thông báo ngay'.

**Expected results**

- HTML in the title is not refused by the server: it is sent and shown as plain text in the history list (an earlier notice titled '\<b\>KT\</b\>' is listed there) and never rendered or executed

### TC_OFS_20 Office Staff broadcasts a notification whose content has 451 characters

- **Type:** Boundary
- **Pre-conditions:** Broadcast page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Choose a test class, enter a valid title and paste 451 characters in the content.
3. Click 'Phát thông báo ngay'.

**Expected results**

- The content box accepts at most 450 characters (the typed 451st is dropped, counter 450/450); the form is not sent beyond the limit

### TC_OFS_21 Office Staff broadcasts to a role with no role selected

- **Type:** Abnormal
- **Pre-conditions:** Broadcast page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Choose recipient type 'Theo vai trò (Phụ huynh / GVCN / Nhân viên...)' without choosing a role and send.

**Expected results**

- The role box has a default value 'Phụ huynh', so a role is always selected and an empty role cannot be sent; with a valid title and content the notice goes to that role only (toast 'Đã gửi thông báo tới N người nhận.'), never to the whole school

## 6. Parent Account Creation by Office Staff (UC-52, OVR-25, BR-64, BR-76) (TC18 - TC28)

### TC_OFS_22 Office Staff opens the 'Tài khoản phụ huynh' page

- **Type:** Normal
- **Pre-conditions:** Guardians without an account exist
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Tài khoản phụ huynh' (/office/account-requests).
3. Verify the tabs and the create button.

**Expected results**

- Three tabs are shown: 'Phụ huynh chưa có tài khoản' (default), 'Tài khoản đã tạo' and 'Đổi email phụ huynh'
- The button 'Tạo tài khoản (0)' is disabled while no guardian is ticked; the search box 'Tìm theo tên, email, mã hoặc tên học sinh' filters the list

### TC_OFS_23 Create parent accounts for two selected guardians

- **Type:** Normal
- **Pre-conditions:** Two guardians without an account, with e-mail and linked students
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Tài khoản phụ huynh' (/office/account-requests), tab 'Phụ huynh chưa có tài khoản'.
3. Tick two guardians that have a valid e-mail and manage at least one student, then click 'Tạo tài khoản (2)'.
4. In the dialog 'Tạo tài khoản phụ huynh' read the confirmation text, check the e-mail box 'Email nhận liên kết kích hoạt (sửa nếu sai)' and click 'Tạo tài khoản'.

**Expected results**

- The dialog shows 'Tạo 2 tài khoản phụ huynh? Hãy đối chiếu email của từng người giám hộ với phiếu nhập học trước khi xác nhận.' and lists each guardian with the e-mail
- After 'Tạo tài khoản' the toast reports the created accounts and the activation links are e-mailed (when the e-mail server is configured); the accounts then appear in 'Tài khoản đã tạo' with 'Chờ kích hoạt'

### TC_OFS_24 Create a parent account for exactly one guardian (smallest selection)

- **Type:** Boundary
- **Pre-conditions:** A guardian without an account exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Tài khoản phụ huynh' (/office/account-requests).
3. Tick a single guardian and verify the button label.
4. Click 'Tạo tài khoản (1)' and confirm.

**Expected results**

- The button changes from disabled to enabled 'Tạo tài khoản (1)'
- The result reports 1 account created and the activation e-mail is sent

### TC_OFS_25 Guardian without an e-mail address cannot be selected

- **Type:** Abnormal
- **Pre-conditions:** A guardian without e-mail exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /office/account-requests and find a guardian whose profile has no e-mail.
3. Try to tick the row.

**Expected results**

- The row shows the reason 'Hồ sơ người giám hộ chưa có email.' and cannot be ticked; no account is created

### TC_OFS_26 Guardian whose e-mail belongs to a staff account cannot be selected

- **Type:** Abnormal
- **Pre-conditions:** Guardian with a staff e-mail exists (prepare through the test data)
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /office/account-requests and find a guardian whose e-mail equals the e-mail of a staff account (e.g. teacher1@sawp.edu.vn).
3. Try to tick the row.

**Expected results**

- The row shows 'Email thuộc một tài khoản nhân sự; tài khoản phụ huynh cần một email khác. Hãy sửa email trong hồ sơ người giám hộ rồi gửi lại.' and cannot be ticked

### TC_OFS_27 Guardian whose e-mail is already used by another account cannot be selected

- **Type:** Abnormal
- **Pre-conditions:** Two guardians share an e-mail with an existing account
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /office/account-requests and find a guardian whose e-mail is already the login e-mail of another account.
3. Try to tick the row.

**Expected results**

- The row shows MSG136 'Email đã được dùng cho một tài khoản khác.' and cannot be ticked

### TC_OFS_28 Guardian who manages no student on the application cannot be selected

- **Type:** Abnormal
- **Pre-conditions:** A guardian without an active student exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /office/account-requests and find a guardian whose students are all inactive or not linked.
3. Try to tick the row.

**Expected results**

- The row shows 'Người giám hộ không quản lý học sinh nào trên ứng dụng.' and cannot be ticked

### TC_OFS_29 Two selected guardians use the same e-mail

- **Type:** Abnormal
- **Pre-conditions:** Two guardians with the same e-mail exist
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Tài khoản phụ huynh' (/office/account-requests) and tick two guardians that have the same e-mail address.
3. Click 'Tạo tài khoản (2)' and confirm.

**Expected results**

- Row error 'Email này xuất hiện hai lần trong danh sách đã chọn.'; the failed row is reported as '{họ tên}: {lý do} – không tạo tài khoản.' and no account is created for it

### TC_OFS_33 Search the list of created parent accounts

- **Type:** Normal
- **Pre-conditions:** Parent accounts were created
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Tài khoản phụ huynh' (/office/account-requests) and switch to the tab 'Tài khoản đã tạo'.
3. Enter part of the guardian name or e-mail of an account created in this session in 'Tìm theo tên người giám hộ hoặc email'.

**Expected results**

- Only the matching accounts are listed with guardian, e-mail, students, 'Trạng thái' and 'Ngày tạo'

### TC_OFS_34 Resend the activation link of an account that is waiting for activation

- **Type:** Normal
- **Pre-conditions:** A parent account in PendingActivation exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the tab 'Tài khoản đã tạo' and click 'Gửi lại liên kết kích hoạt' on a row with status 'Chờ kích hoạt'.
3. Confirm.

**Expected results**

- Toast 'Lưu thông tin thành công.' (or the server message) and a new activation e-mail is sent to the guardian; if the mail server is down: 'Không gửi được email kích hoạt; Giáo vụ có thể gửi lại liên kết.'

### TC_OFS_36 Resend the activation link with a corrected e-mail that is invalid

- **Type:** Abnormal
- **Pre-conditions:** A parent account in PendingActivation exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the tab 'Tài khoản đã tạo', choose 'Gửi lại liên kết kích hoạt' of a pending account and correct the e-mail to 'abc'.
3. Confirm.

**Expected results**

- Error 'Email không hợp lệ.'; the e-mail of the account is not changed

## 7. Parent E-mail Change (OVR-05, MSG340) (TC29 - TC36)

### TC_OFS_38 Office Staff changes the login e-mail of a parent account

- **Type:** Normal
- **Pre-conditions:** A guardian with an active account exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Tài khoản phụ huynh' (/office/account-requests), tab 'Đổi email phụ huynh' (list 'Phụ huynh đã có tài khoản').
3. Choose a guardian that has an account, enter the 'Email mới' 'phuhuynh.moi@example.com' and click 'Gửi liên kết xác nhận'.

**Expected results**

- Success text 'Đã gửi liên kết xác nhận đổi email tới phuhuynh.moi@example.com.'
- The column 'Đổi email đang chờ xác nhận' shows the new address until it is confirmed; the row offers 'Gửi lại liên kết'

### TC_OFS_39 The parent confirms the e-mail change and the old address is notified

- **Type:** Normal
- **Pre-conditions:** E-mail change requested in the previous case
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Open the confirmation link that was sent to the new e-mail (/confirm-email-change?token=…) and click 'Xác nhận đổi sang email mới'.
2. Login with the new e-mail and the parent's password.
3. Check the old mailbox.

**Expected results**

- Toast 'Đã xác nhận thay đổi email đăng nhập.'; the e-mail is changed and login works with the new e-mail
- The old address receives the notice 'SAWP - Email đăng nhập đã được thay đổi'; the audit log records 'Đổi email đăng nhập' and 'Báo email cũ về việc đổi email'

### TC_OFS_40 Change the e-mail of a guardian to an invalid format

- **Type:** Abnormal
- **Pre-conditions:** A guardian with an account exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the tab 'Đổi email phụ huynh', choose a guardian and enter 'abc@' as the new e-mail.
3. Click 'Gửi liên kết xác nhận'.

**Expected results**

- Browser-native validation blocks the form: bubble "Please enter a part following '@'. 'abc@' is incomplete."; nothing is sent and the e-mail is unchanged

### TC_OFS_41 Change the e-mail of a guardian to the current e-mail

- **Type:** Boundary
- **Pre-conditions:** A guardian with an account exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the tab 'Đổi email phụ huynh', choose a guardian and enter the current e-mail.
3. Click 'Gửi liên kết xác nhận'.

**Expected results**

- Refused with 'Email mới phải khác email hiện tại.'

### TC_OFS_42 Change the e-mail of a guardian to the e-mail of a staff account

- **Type:** Abnormal
- **Pre-conditions:** A guardian with an account exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the tab 'Đổi email phụ huynh', choose a guardian and enter 'teacher1@sawp.edu.vn'.
3. Submit.

**Expected results**

- Refused with 'Email thuộc một tài khoản nhân sự; tài khoản phụ huynh cần một email khác. …'

### TC_OFS_43 Change the e-mail of a guardian to an e-mail already used by another account

- **Type:** Abnormal
- **Pre-conditions:** Two parent accounts exist
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the tab 'Đổi email phụ huynh', choose a guardian and enter the e-mail of another parent account.
3. Submit.

**Expected results**

- Refused with MSG136 'Email đã được dùng cho một tài khoản khác.'

### TC_OFS_44 Change the e-mail of a guardian whose account is deactivated

- **Type:** Abnormal
- **Pre-conditions:** A deactivated parent account exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the tab 'Đổi email phụ huynh', choose a guardian whose account is deactivated and enter a new valid e-mail.
3. Submit.

**Expected results**

- Refused with 'Không thể đổi email của tài khoản đã bị vô hiệu hóa.'

### TC_OFS_71 Parent accounts of the same guardian cannot be created twice

- **Type:** Boundary
- **Pre-conditions:** Logged in as Office Staff
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Tài khoản phụ huynh' (/office/account-requests) and look for a guardian who already has an account in the tab 'Phụ huynh chưa có tài khoản'.

**Expected results**

- A guardian with an account is not in the list (it appears in 'Tài khoản đã tạo')

## 8. School Calendar & Make-up Days (UC-20, moved from the Admin sheet - OVR-19) (TC37 - TC45)

### TC_OFS_45 Mark a weekday as a holiday

- **Type:** Normal
- **Pre-conditions:** Date inside the active school year
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lịch năm học & Học bù' (/office/calendar).
3. Choose 'Từ ngày' = 'Đến ngày' = a future Wednesday, untick 'Là ngày học chính thức (bỏ tích = ngày nghỉ)', enter the note 'Nghỉ lễ Quốc khánh' and click 'Lưu lịch'.

**Expected results**

- Toast 'Đã cập nhật lịch cho 1 ngày.' (or 'Đã lưu cấu hình.'); the day is shown as 'Ngày nghỉ' with its note in the calendar of its month; audit log 'Cập nhật lịch năm học'

### TC_OFS_46 Mark a Saturday as a make-up school day

- **Type:** Normal
- **Pre-conditions:** Date inside the active school year
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lịch năm học & Học bù' (/office/calendar).
3. Choose 'Từ ngày' = 'Đến ngày' = a future Saturday, tick 'Là ngày học chính thức', enter the note 'Học bù cho thứ Tư' and click 'Lưu lịch'.

**Expected results**

- Toast 'Đã cập nhật lịch cho 1 ngày.'; the Saturday is shown as 'Ngày học' (make-up day) in the calendar and in the parents' lunch calendar ('Ngày học bù theo lịch nhà trường')

### TC_OFS_47 Save the calendar without selecting the dates

- **Type:** Abnormal
- **Pre-conditions:** Calendar page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lịch năm học & Học bù' (/office/calendar).
3. Clear 'Từ ngày' and 'Đến ngày' and click 'Lưu lịch'.

**Expected results**

- The date pickers cannot be emptied in the UI (they refill with the previous valid date), so this state cannot be produced; if both dates were empty the toast 'Vui lòng chọn đầy đủ Từ ngày và Đến ngày.' would be shown

### TC_OFS_48 Save the calendar with the end date before the start date

- **Type:** Abnormal
- **Pre-conditions:** Calendar page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lịch năm học & Học bù' (/office/calendar).
3. Choose 'Từ ngày' later than 'Đến ngày' and click 'Lưu lịch'.

**Expected results**

- The UI does not allow 'Đến ngày' to be earlier than 'Từ ngày': choosing a later 'Từ ngày' moves 'Đến ngày' to the same day, so only a 1-day range is saved; the toast 'Đến ngày phải lớn hơn hoặc bằng Từ ngày.' is not reachable from the UI

### TC_OFS_49 Save the calendar for a range of exactly 90 days

- **Type:** Boundary
- **Pre-conditions:** Range inside the school year
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lịch năm học & Học bù' (/office/calendar).
3. Choose a range of exactly 90 days inside the school year, choose a status and click 'Lưu lịch'.

**Expected results**

- All 90 days are saved ('Đã cập nhật lịch cho 90 ngày.')

### TC_OFS_50 Save the calendar for a range of 91 days

- **Type:** Boundary
- **Pre-conditions:** Calendar page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lịch năm học & Học bù' (/office/calendar).
3. Choose a range of 91 days, choose a status and click 'Lưu lịch'.

**Expected results**

- Toast 'Chỉ hỗ trợ cập nhật tối đa 90 ngày mỗi lần.' (label shows 'Áp dụng cho 91 ngày'); nothing is saved

### TC_OFS_51 Save the calendar for dates outside the school year

- **Type:** Abnormal
- **Pre-conditions:** Active year 2026-2027
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lịch năm học & Học bù' (/office/calendar).
3. Choose a date after the end date of the active school year, choose a status and click 'Lưu lịch'.

**Expected results**

- Error toast 'Khoảng ngày 10/01/2028 – 10/01/2028 nằm ngoài phạm vi năm học 2026–2027 (01/09/2026 – 30/06/2027).'; nothing is saved

### TC_OFS_52 Calendar note of 250 and 251 characters

- **Type:** Boundary
- **Pre-conditions:** Calendar page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lịch năm học & Học bù' (/office/calendar).
3. Enter a note of exactly 250 characters on a valid date and click 'Lưu lịch'.
4. Repeat with a note of 251 characters.

**Expected results**

- 250 characters: saved
- 251 characters: refused with 'Ghi chú không được vượt quá 250 ký tự.'

### TC_OFS_54 Admin tries to open the school calendar page

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/office/calendar.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown (the System Administrator runs no school calendar)

## 9. School Notices - Boundaries & Recipients (UC-58, OVR-51) - test design, not executed against real recipients (TC46 - TC54)

### TC_OFS_55 Office Staff sends a notice to one test class

- **Type:** Normal
- **Pre-conditions:** A test class with a test parent account exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Phát thông báo trường' (/notifications/broadcast) ('Phát Thông báo Chung'), choose 'Theo lớp học cụ thể (GVCN & Phụ huynh lớp)' and a test class as the only recipient.
3. Enter the title 'Thông báo kiểm thử' and the content 'Nội dung kiểm thử hệ thống.' and click 'Phát thông báo ngay'.

**Expected results**

- Accepted: toast 'Đã gửi thông báo tới N người nhận.' (N = the active parents and the homeroom teacher of the class); the notice appears in the history list beside the form

### TC_OFS_56 Send a notice to a class without choosing a class

- **Type:** Abnormal
- **Pre-conditions:** Broadcast page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Phát thông báo trường' (/notifications/broadcast) ('Phát Thông báo Chung').
3. Choose 'Theo lớp học cụ thể', leave the class empty, enter a valid title and content and send.

**Expected results**

- The class box always holds a class (the first class is pre-selected), so a notice cannot be sent without a class from the UI; the server answers 'Vui lòng chọn lớp nhận thông báo.' for an empty class

### TC_OFS_57 Notice title of 4 characters

- **Type:** Boundary
- **Pre-conditions:** Broadcast page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Phát thông báo trường' (/notifications/broadcast) ('Phát Thông báo Chung'), choose 'Theo lớp học cụ thể' and a test class as the only recipient.
3. Enter the title 'Abcd' (4 characters) and valid content, then click 'Phát thông báo ngay'.

**Expected results**

- Toast 'Tiêu đề thông báo phải từ 5 đến 150 ký tự.'; nothing is sent

### TC_OFS_58 Notice title of exactly 5 characters

- **Type:** Boundary
- **Pre-conditions:** Broadcast page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Phát thông báo trường' (/notifications/broadcast) ('Phát Thông báo Chung'), choose 'Theo lớp học cụ thể' and a test class as the only recipient.
3. Enter the title 'Abcde' (5 characters) and valid content, then send.

**Expected results**

- Accepted: toast 'Đã gửi thông báo tới N người nhận.' (N = the active parents and the homeroom teacher of the class); the notice appears in the history list beside the form

### TC_OFS_59 Notice title of exactly 150 characters

- **Type:** Boundary
- **Pre-conditions:** Broadcast page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Phát thông báo trường' (/notifications/broadcast) ('Phát Thông báo Chung'), choose 'Theo lớp học cụ thể' and a test class as the only recipient.
3. Enter a title of exactly 150 characters and valid content, then send.

**Expected results**

- Accepted: toast 'Đã gửi thông báo tới N người nhận.' (N = the active parents and the homeroom teacher of the class); the notice appears in the history list beside the form

### TC_OFS_60 Notice title of 151 characters

- **Type:** Boundary
- **Pre-conditions:** Broadcast page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Phát thông báo trường' (/notifications/broadcast) ('Phát Thông báo Chung'), choose 'Theo lớp học cụ thể' and a test class as the only recipient.
3. Paste a title of 151 characters (the field keeps at most 150) and valid content, then send.

**Expected results**

- The title box keeps at most 150 characters (the 151st typed character is dropped); the form is not sent

### TC_OFS_61 Notice content of 4 characters

- **Type:** Boundary
- **Pre-conditions:** Broadcast page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Phát thông báo trường' (/notifications/broadcast) ('Phát Thông báo Chung'), choose 'Theo lớp học cụ thể' and a test class as the only recipient.
3. Enter a valid title and the content 'Abcd' (4 characters), then send.

**Expected results**

- Toast 'Nội dung thông báo phải từ 5 đến 450 ký tự.'; nothing is sent

### TC_OFS_62 Notice content of exactly 450 characters

- **Type:** Boundary
- **Pre-conditions:** Broadcast page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Phát thông báo trường' (/notifications/broadcast) ('Phát Thông báo Chung'), choose 'Theo lớp học cụ thể' and a test class as the only recipient.
3. Enter a valid title and a content of exactly 450 characters (counter 450/450), then send.

**Expected results**

- Accepted: toast 'Đã gửi thông báo tới N người nhận.' (N = the active parents and the homeroom teacher of the class); the notice appears in the history list beside the form

### TC_OFS_64 Recipient options of the school notice page

- **Type:** Normal
- **Pre-conditions:** Broadcast page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Phát thông báo trường' (/notifications/broadcast) ('Phát Thông báo Chung') and open the recipient selector.

**Expected results**

- The options are 'Toàn trường (Phụ huynh và nhân sự nhà trường đang hoạt động)', 'Theo vai trò (Phụ huynh / GVCN / Nhân viên...)' (roles Phụ huynh, Giáo viên chủ nhiệm, Nhân viên Giáo vụ, Nhân viên Bán trú, Ban Giám hiệu; no Admin), 'Theo khối lớp (GVCN & Phụ huynh khối)' and 'Theo lớp học cụ thể (GVCN & Phụ huynh lớp)'; do NOT send the 'Toàn trường' option in this test

## 10. Route Protection after the Role Changes (TC55 - TC57)

### TC_OFS_65 Office Staff opens the Admin's parent account page (/admin/account-requests)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Office Staff
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/admin/account-requests.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown (Office Staff use /office/account-requests)

### TC_OFS_66 Office Staff opens the staff list (/staff)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Office Staff
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/staff.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown (only School Board and Admin may open it)

### TC_OFS_70 Office Staff cannot create or edit staff accounts

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Office Staff
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/admin/users and /staff/import.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown
