# Admin Feature

55 test cases. Validate System Admin features: role-based menu and dashboard, user account management (create with name / e-mail / phone / single-role rules, activate / deactivate, role editor, activation e-mail, e-mail change, delete), staff import, read-only parent account list and audit log viewing (UC-58). Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Navigation & Dashboard (TC01)

### TC_ADM_01 Admin sees all staff menus after login

- **Type:** Normal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Expand every group of the left sidebar.
3. Verify the menu items.

**Expected results**

- Sidebar shows 'Tổng quan' and the group 'Quản trị hệ thống' (Quản lý tài khoản, Danh sách nhân sự, Tài khoản phụ huynh, Nhật ký hệ thống); there is no 'Cấu hình hệ thống' (OVR-68)
- No Parent, Teacher, Office Staff, School Board or Service Staff menu group

## 2. System Administration - Account Management, Roles & Activation (SRS UC-53, UC-60) (TC02 - TC18)

### TC_ADM_02 Search and filter the user list

- **Type:** Normal
- **Pre-conditions:** Several users exist
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) ('Quản lý Tài khoản & Phân quyền').
3. Enter 'teacher' in 'Tìm theo họ tên, email, SĐT...', choose the role filter 'Giáo viên' (list 'Tất cả vai trò') and the status 'Đang hoạt động' (list 'Mọi trạng thái').

**Expected results**

- Only active accounts with role Teacher whose data matches 'teacher' are listed

### TC_ADM_03 Search users with a keyword that matches nobody

- **Type:** Abnormal
- **Pre-conditions:** Several users exist
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users).
3. Enter 'zzzzzz' in the search box.

**Expected results**

- The list shows the empty state 'Không có dữ liệu phù hợp để hiển thị.'

### TC_ADM_04 Create a Teacher account without activating it, with a staff code

- **Type:** Normal
- **Pre-conditions:** E-mail 'giaovien.moi@sawp.edu.vn' and staff code 'GV900' not used yet
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter 'Họ và tên' 'Lê Thu Trang', 'Email' 'giaovien.moi@sawp.edu.vn', 'Số điện thoại' '0905123456', 'Mã nhân viên' 'GV900' (required for a Teacher), choose the role 'Giáo viên' and tick 'Kích hoạt tài khoản ngay' (the hint reads 'Tài khoản sẽ ở trạng thái Chờ kích hoạt và gửi ngay liên kết đặt mật khẩu tới email trên.').
4. Click 'Tạo tài khoản' and confirm the dialog 'Kích hoạt tài khoản ngay'.

**Expected results**

- Toast 'Tạo tài khoản người dùng thành công.'
- The account is listed with status 'Chờ kích hoạt' and an activation e-mail with a link is sent to the address (if it cannot be sent: 'Không thể gửi email lúc này. Vui lòng thử lại sau.'); audit log 'Tạo tài khoản mới'

### TC_ADM_05 Create a user account with missing required fields

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Leave 'Họ và tên' and 'Email' empty.
4. Click 'Tạo tài khoản'.

**Expected results**

- Toast 'Vui lòng nhập họ và tên.' (the first wrong field; then 'Vui lòng nhập địa chỉ email.'); no account is created

### TC_ADM_06 Create a user account with an existing e-mail

- **Type:** Abnormal
- **Pre-conditions:** teacher1@sawp.edu.vn exists
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter 'Họ và tên' 'Giáo Viên Trùng', 'Email' 'teacher1@sawp.edu.vn', 'Mã nhân viên' 'GV901' and the role 'Giáo viên'.
4. Click 'Tạo tài khoản'.

**Expected results**

- Toast 'Email đã được một tài khoản đang hoạt động khác sử dụng.'; no account is created

### TC_ADM_07 Create a Parent account directly from the user screen

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Read the role options of the form.

**Expected results**

- The form offers only staff roles (Giáo viên, Giáo vụ, Ban Giám Hiệu, Nhân viên Bếp; no Parent and no Admin) so a Parent account cannot be created here

### TC_ADM_08 Change the roles of a staff account

- **Type:** Normal
- **Pre-conditions:** A disposable staff account exists (do not use a demo teacher with class data)
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users), search the account and click 'Phân quyền vai trò'.
3. Choose another staff role (e.g. 'Nhân viên Bếp') and click 'Lưu vai trò'.

**Expected results**

- Toast 'Đã cập nhật vai trò và quyền truy cập.'; the account shows the new role (one role per account, OVR-69); audit log 'Cập nhật phân quyền'

### TC_ADM_09 Remove all roles of an account

- **Type:** Abnormal
- **Pre-conditions:** teacher2 exists
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users), search a disposable staff account and click 'Phân quyền vai trò'.
3. Untick every role and click 'Lưu vai trò'.

**Expected results**

- An error 'Vai trò không hợp lệ.' / 'Vui lòng chọn đúng một vai trò.' is shown; the roles are unchanged

### TC_ADM_10 Combine the Parent role with another role

- **Type:** Abnormal
- **Pre-conditions:** teacher2 exists and has no linked data
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users), search a disposable staff account, click 'Phân quyền vai trò' and read the role options.

**Expected results**

- The role editor offers no Parent option (a Parent account is created by Office Staff from the guardian profile)

### TC_ADM_12 Lock a user account

- **Type:** Normal
- **Pre-conditions:** A disposable active account exists (e.g. a test teacher account)
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users), search the account.
3. Click 'Khóa tài khoản' and confirm 'Bạn có chắc chắn muốn thực hiện thao tác này?'.
4. Login with the e-mail of that account and password 'Password@123'.

**Expected results**

- Toast 'Đã vô hiệu hóa tài khoản người dùng.'; the status becomes 'Đã khóa'
- Login is refused with 'Tài khoản hiện không hoạt động. Vui lòng liên hệ quản trị viên.'; audit log 'Tạm khóa tài khoản'

### TC_ADM_13 Administrator deactivates the account in use

- **Type:** Abnormal
- **Pre-conditions:** Logged in as admin
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users), search 'admin' and look at the lock button of the own account.

**Expected results**

- The button is disabled ('Không thể tự khóa tài khoản đang đăng nhập')

### TC_ADM_95 Admin opens the staff directory (read-only)

- **Type:** Normal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Danh sách nhân sự' (/staff) ('Danh bạ Cán bộ, Giáo viên & Nhân viên').
3. Search by name, staff code or department; filter 'Tất cả vai trò' and 'Tất cả trạng thái' (Đang công tác / Chờ kích hoạt / Đã khóa).

**Expected results**

- The table shows 'Họ và tên', 'Vai trò', 'Chức vụ / Phòng ban', 'Lớp chủ nhiệm', 'Liên hệ', 'Trạng thái' and filters correctly; with none: 'Không có dữ liệu phù hợp để hiển thị.'

### TC_ADM_96 Create a Teacher account without a staff code

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter a valid name and e-mail, choose the role 'Giáo viên' and leave 'Mã nhân viên' empty.
4. Click 'Tạo tài khoản'.

**Expected results**

- Toast 'Tài khoản Giáo viên cần có mã nhân viên.'; no account is created

### TC_ADM_97 Create an account with an invalid or duplicate staff code

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter a Teacher with the staff code 'gv1' (lower case) and submit; then use the staff code 'GV001' that already exists.

**Expected results**

- First: 'Mã nhân viên phải bắt đầu bằng chữ cái in hoa, chỉ gồm chữ cái in hoa không dấu, chữ số, dấu gạch ngang (-) và gạch dưới (\_), từ 3 đến 30 ký tự.'; then "Mã nhân viên 'GV001' đã có trong hệ thống."; no account is created

### TC_ADM_98 Edit the staff profile (code, position, department)

- **Type:** Normal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users), click 'Sửa hồ sơ nhân sự' on a staff account, change 'Chức vụ' and 'Tổ / Bộ phận' and save.

**Expected results**

- The changes are saved and shown in /staff; audit log 'Sửa hồ sơ nhân sự'; a Parent account has no such button ('Chỉ sửa được hồ sơ nhân sự của tài khoản nhân sự.')

### TC_ADM_99 Change the login e-mail of a staff account through the confirmation link

- **Type:** Normal
- **Pre-conditions:** E-mail server configured
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users), click 'Đổi email đăng nhập (gửi link xác nhận qua email mới)' on a disposable staff account, enter a new e-mail ('Nhập địa chỉ email mới \*') and click 'Gửi liên kết xác nhận'.
3. Open the link in the new mailbox (/confirm-email-change) and confirm.

**Expected results**

- The dialog 'Đổi email: \<name\>' shows the current e-mail and the field 'Nhập địa chỉ email mới \*'; the real flow needs SMTP (toast 'Đã gửi liên kết xác nhận tới email mới.'); after confirmation the account logs in with the new e-mail; audit logs 'Đổi email đăng nhập' and 'Báo email cũ về việc đổi email'

### TC_ADM_100 The role-permission screen no longer exists

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/admin/config in the address bar.

**Expected results**

- /admin/config redirects to /login or /dashboard (no such page, OVR-68)

## 3. Audit Logs (TC19 - TC23)

### TC_ADM_32 Admin views the old and new values of an audit entry

- **Type:** Normal
- **Pre-conditions:** Update entries exist
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /system/audit-logs and click a row of an update action.

**Expected results**

- The detail panel shows 'Thời gian', 'Người thực hiện', 'Hoạt động', 'Mục liên quan' and the old and new values (OldValues / NewValues) of the change

### TC_ADM_33 Search the audit logs by keyword

- **Type:** Normal
- **Pre-conditions:** Audit entries exist
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /system/audit-logs.
3. Enter 'giaovu@sawp.edu.vn' in 'Tìm theo tên người thực hiện, nội dung...'.

**Expected results**

- Only entries performed by the Office Staff account (or containing the keyword) are listed

### TC_ADM_34 Search the audit logs with a keyword that matches nothing

- **Type:** Abnormal
- **Pre-conditions:** Audit entries exist
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /system/audit-logs.
3. Enter 'zzzzzzzz' in the search box.

**Expected results**

- The table shows the empty state 'Không có dữ liệu phù hợp để hiển thị.'

### TC_ADM_35 Jump to an invalid page number in the audit logs

- **Type:** Abnormal
- **Pre-conditions:** Audit entries exist
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /system/audit-logs.
3. Enter 0 in the field 'Số trang' and confirm.

**Expected results**

- Toast 'Vui lòng nhập số trang hợp lệ.'; the current page is unchanged

### TC_ADM_36 First page of the audit logs

- **Type:** Boundary
- **Pre-conditions:** More than one page of entries
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /system/audit-logs (page 1) with more than 10 entries; try also the selector '10 dòng / trang' / '20 dòng / trang' / '50 dòng / trang'.

**Expected results**

- The buttons 'Trang đầu' and 'Trang trước' are disabled; 'Trang sau' / 'Trang cuối' are enabled when more than one page exists

## 4. Account Lifecycle & Email Rules (OVR-07, OVR-08, OVR-03) (TC24 - TC30)

### TC_ADM_37 Admin creates a Teacher account without activating it

- **Type:** Normal
- **Pre-conditions:** Admin account active
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter a new name, e-mail, staff code 'GV902', role 'Giáo viên' and leave 'Kích hoạt tài khoản ngay' unticked (hint: 'Mặc định tài khoản được tạo ở trạng thái Vô hiệu hóa (chưa gửi email). Bạn có thể bật kích hoạt sau.').
4. Click 'Tạo tài khoản' and search the new account.

**Expected results**

- Toast 'Tạo tài khoản người dùng thành công.'; the new account is listed as 'Đã khóa' (OVR-07), not able to login until Admin activates it

### TC_ADM_38 Create a second account whose e-mail is used only by a Disabled account (OVR-08)

- **Type:** Boundary
- **Pre-conditions:** Account A exists and is Disabled
- **Results in the workbook:** round 1 Failed (2026-12-08)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'. (twice).
3. Create account A with e-mail 'zz@example.com' (stays disabled), then create account B with the same e-mail and a different name.

**Expected results**

- Account B is created as disabled (OVR-08: the e-mail must be unique only among accounts that are not locked); activating one of them while the other is active gives 'Không thể kích hoạt tài khoản: địa chỉ email đã được một tài khoản đang hoạt động khác sử dụng.'

### TC_ADM_39 Admin activates a locked account that has no password yet

- **Type:** Normal
- **Pre-conditions:** A Disabled account without password exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users), choose a locked account and click 'Kích hoạt tài khoản'.

**Expected results**

- Toast 'Đã kích hoạt tài khoản.'; the account becomes 'Chờ kích hoạt' and an activation link is e-mailed (OVR-03); if the mail server is unreachable the toast 'Không gửi được email kích hoạt.' is shown but the status still changes

### TC_ADM_41 Admin locks another account

- **Type:** Normal
- **Pre-conditions:** A non-admin account exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users), search a disposable active or pending account and click 'Khóa tài khoản', confirm.

**Expected results**

- Confirmation 'Khóa tài khoản' then toast 'Đã vô hiệu hóa tài khoản người dùng.'; the status becomes 'Đã khóa'; current sessions are invalidated

### TC_ADM_42 Admin changes an e-mail to an invalid format

- **Type:** Abnormal
- **Pre-conditions:** An Active/Pending staff account exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the e-mail change window of a staff account ('Đổi email đăng nhập (gửi link xác nhận qua email mới)') and enter 'bad-email', click 'Gửi liên kết xác nhận'.

**Expected results**

- The browser's native e-mail validation blocks the submit (the field is type=email: 'Please include an '@' in the email address.'); no request is sent and nothing is changed (the server message 'Địa chỉ email mới không hợp lệ.' is only a fallback)

### TC_ADM_47 Create an account with an e-mail longer than 254 characters

- **Type:** Boundary
- **Pre-conditions:** Admin account active
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter an e-mail of 245 characters before '@example.com' and the other fields valid.
4. Click 'Tạo tài khoản'.

**Expected results**

- Toast 'Email không hợp lệ.'; no account is created

### TC_ADM_50 Admin deletes an account that has no data

- **Type:** Normal
- **Pre-conditions:** A Disabled account without any data exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users), search the locked test account created in TC\_ADM\_37 and click 'Xóa tài khoản chưa kích hoạt'.
3. Confirm the dialog 'Xóa tài khoản'.

**Expected results**

- Confirm dialog 'Xóa tài khoản'; toast 'Đã xóa tài khoản \<e-mail\>.'; the account disappears from the list; audit log 'Xóa tài khoản chưa kích hoạt'

## 5. Staff Import (UC-55, UC-56) (TC31 - TC33)

### TC_ADM_51 Download the staff import template

- **Type:** Normal
- **Pre-conditions:** Admin account active
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /admin/users/import ('Nhập tài khoản nhân sự từ Excel') and click 'Tải Excel file mẫu'.

**Expected results**

- The template 'Mau\_Nhan\_Su\_SAWP.xlsx' is downloaded by the browser (no toast is shown)

### TC_ADM_52 Upload a non-.xlsx file to the staff import

- **Type:** Abnormal
- **Pre-conditions:** Admin account active
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /admin/users/import and choose a text file named bad.txt.

**Expected results**

- Toast 'Vui lòng chọn Excel file định dạng .xlsx!'; nothing is read

### TC_ADM_53 Upload a corrupted .xlsx file to the staff import

- **Type:** Abnormal
- **Pre-conditions:** Admin account active
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /admin/users/import and upload a 4-byte file named broken.xlsx.

**Expected results**

- Error 'Tệp không hợp lệ, không đúng định dạng hoặc vượt quá dung lượng cho phép.' / 'Không đọc được Excel file (.xlsx).' without a server error

## 6. Account Creation Rules (OVR-07, OVR-40, BR-80) (TC34 - TC44)

### TC_ADM_55 Create a staff account and enable it immediately

- **Type:** Normal
- **Pre-conditions:** E-mail 'hoa.nguyen@sawp.edu.vn' not used yet
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter 'Nguyễn Thị Hoa', 'hoa.nguyen@sawp.edu.vn', role 'Giáo vụ' and tick 'Kích hoạt tài khoản ngay'.
4. Click 'Tạo tài khoản' and confirm the dialog.

**Expected results**

- The confirmation reads 'Bạn sắp kích hoạt tài khoản với vai trò "Giáo vụ". Vui lòng xác nhận.'
- Toast 'Tạo tài khoản người dùng thành công.'; the account is listed with status 'Chờ kích hoạt' and an activation e-mail is sent

### TC_ADM_56 The create form offers only the staff roles

- **Type:** Normal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Read the role options.

**Expected results**

- Radio buttons offer Giáo viên, Giáo vụ, Ban Giám Hiệu and Nhân viên Bếp only (no Parent and no Admin); there is no username field; the fields 'Mã nhân viên', 'Chức vụ' and 'Tổ / Bộ phận' are offered (staff code required only for a Teacher)

### TC_ADM_59 Create an account with a one-word name

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter 'Họ và tên' 'Hoa', a new valid e-mail, staff code and a role.
4. Click 'Tạo tài khoản'.

**Expected results**

- Toast 'Họ và tên phải gồm ít nhất họ và tên (ít nhất 2 từ).'; no account is created

### TC_ADM_60 Create an account with digits in the name

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter 'Họ và tên' 'Nguyễn Văn 2', a new valid e-mail, staff code and a role.
4. Click 'Tạo tài khoản'.

**Expected results**

- Toast 'Họ và tên chỉ được chứa chữ cái tiếng Việt và khoảng trắng, không được chứa chữ số hoặc ký tự đặc biệt (ký tự '2' không hợp lệ).'; no account is created

### TC_ADM_61 Create an account with a double space in the name

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter 'Họ và tên' 'Nguyễn  Văn An' (two spaces), a new valid e-mail, staff code and a role.
4. Click 'Tạo tài khoản'.

**Expected results**

- Toast 'Họ và tên không được chứa nhiều khoảng trắng liền nhau, dấu tab hoặc xuống dòng.'; no account is created

### TC_ADM_62 Create an account whose name words are not capitalised

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter 'Họ và tên' 'nguyễn văn an', a new valid e-mail, staff code and a role.
4. Click 'Tạo tài khoản'.

**Expected results**

- Toast 'Họ và tên phải viết hoa chữ cái đầu của mỗi từ (gợi ý: Nguyễn Văn An).'; no account is created

### TC_ADM_64 Create an account with a name of exactly 100 characters

- **Type:** Boundary
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter a name of exactly 100 characters made of letters and spaces, a new valid e-mail, staff code and a role.
4. Click 'Tạo tài khoản'.

**Expected results**

- Accepted: toast 'Tạo tài khoản người dùng thành công.'

### TC_ADM_67 Create an account with a 9-digit phone number

- **Type:** Boundary
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter a valid name, e-mail, staff code, role and the phone '090512345'.
4. Click 'Tạo tài khoản'.

**Expected results**

- Toast 'Số điện thoại không hợp lệ (cần gồm 10 chữ số và bắt đầu bằng số 0).'; no account is created

### TC_ADM_68 Create an account with a 10-digit phone number

- **Type:** Boundary
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter a valid name, a new e-mail, staff code, role and the phone '0905123456' (10 digits).
4. Click 'Tạo tài khoản'.

**Expected results**

- Accepted: toast 'Tạo tài khoản người dùng thành công.'

### TC_ADM_69 Create an account with an 11-digit phone number

- **Type:** Boundary
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter a valid name, e-mail, staff code, role and the phone '09051234567'.
4. Click 'Tạo tài khoản'.

**Expected results**

- Toast 'Số điện thoại không hợp lệ (cần gồm 10 chữ số và bắt đầu bằng số 0).'; no account is created

### TC_ADM_70 Create an account with a phone number that does not start with 0

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and click 'Tạo tài khoản mới'.
3. Enter a valid name, e-mail, staff code, role and the phone '1905123456'.
4. Click 'Tạo tài khoản'.

**Expected results**

- Toast 'Số điện thoại không hợp lệ (cần gồm 10 chữ số và bắt đầu bằng số 0).'; no account is created

## 7. Role Editor & Account Lifecycle (OVR-50, OVR-64) (TC45 - TC48)

### TC_ADM_71 The role editor of a Parent account only shows a notice

- **Type:** Normal
- **Pre-conditions:** A Parent account exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123).
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and search 'parent1@gmail.com'.
3. Look at the action buttons of the Parent row (hover the button 'Quyền').

**Expected results**

- The button 'Quyền' (Phân quyền vai trò) is disabled with the tooltip 'Không thể thay đổi vai trò của tài khoản đã có dữ liệu liên kết.'; the row has only 'Hồ sơ' and 'Khóa' (no 'Sửa hồ sơ nhân sự'), so the role cannot be changed

### TC_ADM_72 The role editor of the System Administrator account only shows a notice

- **Type:** Normal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123).
2. Open /admin/users and search 'admin@sawp.edu.vn'.
3. Look at the buttons 'Quyền' and 'Khóa' of the own account (hover them).

**Expected results**

- Both buttons are disabled: 'Quyền' with the tooltip 'Không thể tự sửa vai trò của chính mình' and 'Khóa' with 'Không thể tự khóa tài khoản đang đăng nhập'; only 'Hồ sơ' is available

### TC_ADM_73 Change the role of an account that already has linked data

- **Type:** Abnormal
- **Pre-conditions:** teacher1 is homeroom teacher of 1A
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123).
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users) and search 'teacher1@sawp.edu.vn' (homeroom teacher of 1A, has linked data).
3. Look at the button 'Quyền' of this account.

**Expected results**

- The button 'Quyền' is disabled with the tooltip 'Không thể thay đổi vai trò của tài khoản đã có dữ liệu liên kết.'; the role cannot be changed (the server also rejects it with 'Không thể thay đổi vai trò của tài khoản đã có dữ liệu liên kết.')

### TC_ADM_76 Resend the activation link of an account waiting for activation

- **Type:** Normal
- **Pre-conditions:** A PendingActivation account exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users), find an account with status 'Chờ kích hoạt' and click 'Gửi lại liên kết kích hoạt qua email'.

**Expected results**

- Toast 'Đã gửi lại liên kết kích hoạt tới \<e-mail\>.' and a new activation e-mail is sent

## 8. Parent Accounts (read-only) & Linked Profile (OVR-25, OVR-56) (TC49 - TC51)

### TC_ADM_81 Admin views the parent accounts created by Office Staff

- **Type:** Normal
- **Pre-conditions:** Parent accounts were created by Office Staff
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Tài khoản phụ huynh' (/admin/account-requests).

**Expected results**

- A read-only table 'Tài khoản Giáo vụ đã tạo' with 'Ngày tạo', 'Người tạo', 'Người giám hộ', 'Email', 'Học sinh', 'Trạng thái'; there is no create, approve or reject button; with none: 'Chưa có tài khoản phụ huynh nào được tạo.'

### TC_ADM_82 Search the parent account list by guardian, e-mail or creator

- **Type:** Normal
- **Pre-conditions:** Parent accounts exist
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /admin/account-requests.
3. Enter part of a guardian name in 'Tìm theo người giám hộ, email hoặc người tạo'.

**Expected results**

- Only the matching rows are listed; clearing the box lists all rows again

### TC_ADM_84 Open the linked profile of a Parent account (read-only)

- **Type:** Normal
- **Pre-conditions:** A Parent account exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Quản trị hệ thống' \> 'Quản lý tài khoản' (/admin/users), search 'parent1@gmail.com' and click 'Hồ sơ liên kết' ('Xem hồ sơ người giám hộ hoặc nhân sự liên kết với tài khoản').

**Expected results**

- The window lists the linked guardian and students as read-only text; there is no edit or save control

## 10. Audit Entries of the New Flows (OVR-26) (TC52 - TC55)

### TC_ADM_91 A successful login is audited

- **Type:** Normal
- **Pre-conditions:** Audit logs page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Login as Teacher in another browser, then open /system/audit-logs as Admin and look for the label 'Đăng nhập hệ thống'.

**Expected results**

- An entry 'Đăng nhập hệ thống' (USER\_LOGIN) with the e-mail of the teacher and the time of the login is listed

### TC_ADM_92 A failed login is audited

- **Type:** Normal
- **Pre-conditions:** Audit logs page opened
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Try to login with a wrong password for 'teacher1@sawp.edu.vn', then open /system/audit-logs and look for 'Đăng nhập thất bại'.

**Expected results**

- An entry 'Đăng nhập thất bại' for that e-mail is listed with the reason in Vietnamese; the entry contains no password; the actor is shown as 'Người dùng chưa đăng nhập'

### TC_ADM_93 Creating parent accounts is audited

- **Type:** Normal
- **Pre-conditions:** Parent accounts were created
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /system/audit-logs and look for 'Tạo tài khoản phụ huynh'.

**Expected results**

- Entries 'Tạo tài khoản phụ huynh' are listed with the creator (Cô Phạm Thu Hà - Giáo vụ), the time, GuardianId, e-mail and CreationId in the detail

### TC_ADM_94 An absence contact note audit entry does not contain the note text

- **Type:** Normal
- **Pre-conditions:** A contact note was created by a teacher
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /system/audit-logs, look for 'Ghi chú liên hệ gia đình' and open the detail of an entry.

**Expected results**

- The entry shows who recorded a note for which student and date, but not the text of the note
