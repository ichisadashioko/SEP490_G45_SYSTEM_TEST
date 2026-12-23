# Common Feature

66 test cases. Validate the features shared by every actor (SRS UC-01–UC-05, UC-45–UC-46, BR-01–BR-05) from the user interface: login with valid / invalid / inactive accounts (by e-mail only), session expiry and route protection, self-service forgot password by e-mail link (MSG56–MSG59), reset and activation links, first-login password change of the initial System Administrator, profile view and update, change password with policy validation (≥ 8 characters, upper, lower, digit, special), notification bell and logout with token invalidation. Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Login & Session Handling (TC01 - TC14)

### TC_COM_01 Login with valid credentials

- **Type:** Normal
- **Pre-conditions:** Account teacher1 active
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Enter the e-mail 'teacher1@sawp.edu.vn' (placeholder 'vd: ten.ban@truong.edu.vn') and the password 'Password@123'.
3. Click 'Đăng nhập ngay'.
4. Verify the toast and the landing page.

**Expected results**

- Toast 'Đăng nhập thành công.'
- Redirected to /dashboard showing the user's name and role; the sidebar shows the group 'Giáo viên chủ nhiệm'; audit log 'Đăng nhập hệ thống'

### TC_COM_03 Login with a wrong password

- **Type:** Abnormal
- **Pre-conditions:** Account teacher1 active
- **Results in the workbook:** round 1 Passed (2026-11-04); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Enter the e-mail 'teacher1@sawp.edu.vn' and password 'Wrong@123'.
3. Click 'Đăng nhập ngay'.
4. Verify the toast.

**Expected results**

- Toast 'Email hoặc mật khẩu không chính xác.'; the user stays on /login and no token is stored; audit log 'Đăng nhập thất bại' (reason WrongPassword)

### TC_COM_04 Login with a non-existent e-mail address

- **Type:** Abnormal
- **Pre-conditions:** E-mail not in database
- **Results in the workbook:** round 1 Passed (2026-11-05); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Enter the e-mail 'nobody99@sawp.edu.vn' and password 'Password@123'.
3. Click 'Đăng nhập ngay'.
4. Verify the toast.

**Expected results**

- Toast 'Email hoặc mật khẩu không chính xác.' - the message does not reveal whether the e-mail or the password is wrong (same wording and response time for an unknown e-mail, OVR-46)

### TC_COM_05 Login with empty e-mail and password

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Leave both fields empty.
3. Click 'Đăng nhập ngay'.
4. Verify the toast.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.'; nothing is submitted

### TC_COM_06 Login with an e-mail but without a password

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-07); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Enter the e-mail 'teacher1@sawp.edu.vn' and leave the password empty.
3. Click 'Đăng nhập ngay'.
4. Verify the toast.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.'

### TC_COM_07 Login with a whitespace-only e-mail

- **Type:** Boundary
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-08); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Enter three spaces ('   ') as the e-mail and 'Password@123' as the password.
3. Click 'Đăng nhập ngay'.
4. Verify the toast.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.' because the e-mail is trimmed to empty

### TC_COM_60 Login is refused after 5 failed attempts for the same e-mail (BR-82, OVR-33)

- **Type:** Boundary
- **Pre-conditions:** Use a disposable account; the counter is per e-mail address, case-insensitive
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Open http://localhost:5173/login.
2. Enter an existing e-mail and the wrong password 5 times within 15 minutes.
3. Then enter the CORRECT password.

**Expected results**

- From the 6th attempt the toast is 'Bạn đã đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.', also with the correct password, for 15 minutes; a restart of the backend clears the counter; audit reason TooManyFailedSignIns

### TC_COM_08 Login with a deactivated account and the correct password

- **Type:** Abnormal
- **Pre-conditions:** A Teacher or Parent account deactivated beforehand in Admin \> 'Quản lý tài khoản' (e.g. a disposable teacher account)
- **Results in the workbook:** round 1 Passed (2026-11-09); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Enter the e-mail of the deactivated account and its correct password 'Password@123'.
3. Click 'Đăng nhập ngay' and verify the toast.

**Expected results**

- Toast 'Tài khoản hiện không hoạt động. Vui lòng liên hệ quản trị viên.'; no token is issued (the status is shown only after the correct password, OVR-46)

### TC_COM_09 Login with a 256-character password

- **Type:** Boundary
- **Pre-conditions:** Account teacher1 active
- **Results in the workbook:** round 1 Passed (2026-11-10); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Enter the e-mail 'teacher1@sawp.edu.vn' and a 256-character password (e.g. the string 'Aa@1' repeated 64 times).
3. Click 'Đăng nhập ngay'.
4. Verify the toast.

**Expected results**

- Toast 'Email hoặc mật khẩu không chính xác.'; the system does not crash or return an unexpected error

### TC_COM_10 Password field is masked

- **Type:** Normal
- **Pre-conditions:** Login page loaded
- **Results in the workbook:** round 1 Passed (2026-11-11); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Type 'Password@123' in the password field.
3. Verify the display, then click the eye button ('Hiện mật khẩu') and click it again ('Ẩn mật khẩu').

**Expected results**

- The characters are masked by default; the eye button shows the text and hides it again, keeping the typed value and the caret position; the button does not submit the form

### TC_COM_69 The show / hide password eye button works on every password field

- **Type:** Normal
- **Pre-conditions:** Not logged in
- **Results in the workbook:** round 1 Pending

**Procedure**

1. On the login page, the profile 'Đổi mật khẩu tài khoản' dialog, /change-password and the activation / reset page, click the eye button of each password field with the keyboard (Tab, Enter / Space).

**Expected results**

- Each field has its own toggle ('Hiện mật khẩu' / 'Ẩn mật khẩu', aria-pressed); the value and the caret are kept; the button never submits the form

### TC_COM_11 Open a protected page without logging in

- **Type:** Abnormal
- **Pre-conditions:** No active session
- **Results in the workbook:** round 1 Passed (2026-11-12); round 2 Passed (2026-11-20)

**Procedure**

1. Make sure no user is logged in (log out or clear the stored session).
2. Open http://localhost:5173/parent/requests directly.
3. Verify the redirect.

**Expected results**

- The user is redirected to /login and the page content is not displayed

### TC_COM_12 Unknown URL redirects to the login page

- **Type:** Normal
- **Pre-conditions:** Logged in session
- **Results in the workbook:** round 1 Passed (2026-11-13); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/abc-unknown.
3. Verify the redirect.

**Expected results**

- The application redirects to /login (the login page then forwards a user who is still logged in to /dashboard)

### TC_COM_13 Open a page of another role

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Parent
- **Results in the workbook:** round 1 Passed (2026-11-14); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/students.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; no student data is shown

## 2. Forgot Password - Self-service Recovery Link by E-mail (MSG56 - MSG59) (TC15 - TC23)

### TC_COM_14 Open the forgot-password page from the login page

- **Type:** Normal
- **Pre-conditions:** Login page loaded
- **Results in the workbook:** round 1 Passed (2026-11-14); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Click the link 'Quên mật khẩu?' below the login form.
3. Verify the page.

**Expected results**

- The page /forgot-password opens with a form 'Quên mật khẩu', an e-mail field (placeholder 'vd: ten@truong.edu.vn'), the button 'Gửi liên kết' and the link 'Quay lại đăng nhập'

### TC_COM_15 Request a recovery link with a registered e-mail address

- **Type:** Normal
- **Pre-conditions:** parent2@gmail.com is an active account; the e-mail server is configured (docs/EMAIL\_SERVER\_SETUP.md)
- **Results in the workbook:** round 1 Passed (2026-11-15); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/forgot-password.
2. Enter 'parent2@gmail.com'.
3. Click 'Gửi liên kết'.

**Expected results**

- Toast 'Nếu địa chỉ email đã được đăng ký, một đường liên kết sẽ được gửi đến hộp thư của bạn. Vui lòng kiểm tra email.'; the page shows the 'sent' state and the e-mail with the reset link is delivered; audit log 'USER\_PASSWORD\_LINK\_REQUEST' (result LinkSent)

### TC_COM_16 Request a recovery link with an e-mail address that is not registered

- **Type:** Normal
- **Pre-conditions:** E-mail not registered
- **Results in the workbook:** round 1 Passed (2026-11-16); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/forgot-password.
2. Enter 'khong.ton.tai@truong.edu.vn'.
3. Click the submit button.

**Expected results**

- The same toast as in TC\_COM\_15 is shown (the system does not reveal whether the e-mail exists) and no e-mail is sent; the audit entry has the result NoAccount

### TC_COM_17 Request a recovery link with an empty e-mail address

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-17); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/forgot-password.
2. Leave the e-mail field empty.
3. Click 'Gửi liên kết'.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.'; no request is sent

### TC_COM_18 Request a recovery link with an invalid e-mail format

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-18); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/forgot-password.
2. Enter 'abc@' and click 'Gửi liên kết'.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.'; no request is sent

### TC_COM_19 Open the reset page with an invalid token

- **Type:** Abnormal
- **Pre-conditions:** None
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/reset-password?token=invalid-token-123.

**Expected results**

- The page shows the invalid-link state with the text 'Liên kết không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.' and the button 'Yêu cầu liên kết mới'; no password form is available; audit log 'USER\_LINK\_REJECTED' (reason UnknownLink)

### TC_COM_61 Request recovery links more than 3 times for the same e-mail

- **Type:** Boundary
- **Pre-conditions:** Not logged in
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Open /forgot-password and send the form 4 times within 15 minutes with the same registered e-mail.

**Expected results**

- The 4th request shows 'Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau ít phút.'; no further e-mail is sent; audit result TooManyRequests

### TC_COM_62 Reset the password through the recovery link and login with it

- **Type:** Normal
- **Pre-conditions:** The e-mail server is configured
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Request a recovery link for parent4@gmail.com on /forgot-password.
2. Open the link in the e-mail (page 'Đặt mật khẩu mới'), enter 'Reset@4567' twice and click 'Đặt mật khẩu'.
3. Login with the new password; open the same link again.

**Expected results**

- Toast 'Đổi mật khẩu thành công.'; the login works with the new password and the old one is refused; reopening the used link shows 'Liên kết không hợp lệ hoặc đã hết hạn…' (audit reason AlreadyUsed)

### TC_COM_63 System Administrator accounts get no recovery link

- **Type:** Abnormal
- **Pre-conditions:** Not logged in
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Open /forgot-password, enter admin@sawp.edu.vn and send.

**Expected results**

- The same neutral toast as for any e-mail is shown, but no e-mail is sent (BR-04); audit result NoLinkForAccount. Note: when no e-mail server is configured (local run) the toast is 'Không thể gửi email lúc này. Vui lòng thử lại sau.' for every e-mail, the admin one included

## 3. Profile Management (UC-02, UC-03) (TC24 - TC32)

### TC_COM_20 Open the profile page from the user menu

- **Type:** Normal
- **Pre-conditions:** Logged in session
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Click 'Hồ sơ cá nhân' in the sidebar footer.
3. Verify the page at /profile.

**Expected results**

- The profile shows the role badge, 'Họ và tên', 'Số điện thoại', the read-only e-mail, 'Trạng thái tài khoản' ('Đang hoạt động'), 'Ngày tham gia' and, for a Teacher, the homeroom class; for a Parent the address, occupation and the table 'Danh sách học sinh phụ trách'

### TC_COM_21 Update full name and phone number

- **Type:** Normal
- **Pre-conditions:** Logged in as teacher1 (original: 'Nguyễn Mai Hương', 0987654321 - restore after the test)
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-21)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /profile.
3. Change 'Họ và tên' to 'Nguyễn Mai Hương Lan' and the phone number to '0909123456' (the e-mail field is read-only).
4. Click 'Lưu thay đổi' and verify the toast and the header.

**Expected results**

- Toast 'Cập nhật thông tin thành công.'; the new values are displayed and the name in the header is refreshed immediately

### TC_COM_22 Update the profile with an empty full name

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /profile and clear 'Họ và tên', leaving the other fields unchanged.
3. Click 'Lưu thay đổi'.

**Expected results**

- The error 'Vui lòng nhập họ và tên.' is shown under the name box (aria-invalid, focus moves to it); no request is sent and the profile is unchanged

### TC_COM_23 Update the profile with a whitespace-only full name

- **Type:** Boundary
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /profile and replace 'Họ và tên' with three spaces.
3. Click 'Lưu thay đổi'.

**Expected results**

- The error 'Vui lòng nhập họ và tên.' is shown under the name box because the value is trimmed to empty

### TC_COM_64 Profile errors are shown under each field, all at once

- **Type:** Abnormal
- **Pre-conditions:** Restore nothing (nothing is saved)
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open /profile; change 'Họ và tên' to 'Nam' (one word), the phone to '12' and the address to '\<b\>x\</b\>'.
3. Click 'Lưu thay đổi'.

**Expected results**

- Three errors appear under their boxes at the same time (name: needs at least 2 words; phone: 'Số điện thoại không hợp lệ (cần gồm 10 chữ số và bắt đầu bằng số 0).'; address: "Địa chỉ không được chứa thẻ HTML hoặc ký tự '\<', '\>'."); the focus moves to the first wrong box; typing in a box removes its error; nothing is saved

### TC_COM_65 Profile name must start each word with a capital letter

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Teacher
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /profile and change 'Họ và tên' to 'NGUYỄN MAI HƯƠNG' (or 'nguyễn mai hương').
3. Click 'Lưu thay đổi'.

**Expected results**

- The error under the name box says 'Họ và tên phải viết hoa chữ cái đầu của mỗi từ (gợi ý: Nguyễn Mai Hương).'; the name is not changed automatically

### TC_COM_66 A Parent clears the phone number but cannot clear the address

- **Type:** Boundary
- **Pre-conditions:** Disposable parent account
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open /profile; empty 'Số điện thoại' and click 'Lưu thay đổi'; reload.
3. Empty the address box and save.

**Expected results**

- The phone is cleared (still empty after the reload, also on the child's guardian record); the empty address is refused with 'Vui lòng nhập địa chỉ.' (OVR-15); restore the phone afterwards

### TC_COM_67 Confirm an e-mail change through the link sent to the new address

- **Type:** Normal
- **Pre-conditions:** E-mail server configured
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Admin or Office changes the login e-mail of a test account (a link is e-mailed to the new address).
2. Open the link /confirm-email-change?token=… and click 'Xác nhận đổi sang email mới'.
3. Login with the new e-mail; check the old mailbox.

**Expected results**

- Page 'Xác nhận đổi email' shows the account, 'Email cũ' and 'Email mới'; toast 'Đã xác nhận thay đổi email đăng nhập.'; the new e-mail logs in, the old one no longer does; the old address receives the notice 'SAWP - Email đăng nhập đã được thay đổi'; an invalid or used link shows the MSG57 text

### TC_COM_25 Updated profile persists after logout and login

- **Type:** Normal
- **Pre-conditions:** Restore the phone number afterwards
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-22)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Update the phone number on /profile to '0909123456' and save.
3. Click 'Đăng xuất', login again as teacher1.
4. Open /profile and verify the phone number.

**Expected results**

- The updated phone number '0909123456' is still displayed after logging in again

## 4. Change Password & Temporary Password (UC-04) (TC33 - TC48)

### TC_COM_26 Change the password with valid data

- **Type:** Normal
- **Pre-conditions:** Disposable account parent4@gmail.com (password 'Password@123')
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open 'Hồ sơ cá nhân' (/profile) and click 'Đổi mật khẩu tài khoản' (dialog 'Đổi mật khẩu tài khoản').
3. Enter the current password 'Password@123', the new password 'NewPass@456' and the same confirmation.
4. Click 'Cập nhật mật khẩu' and verify the toast.

**Expected results**

- Toast 'Đổi mật khẩu thành công.' and the dialog closes; audit log 'USER\_CHANGE\_PASSWORD'

### TC_COM_27 Login with the old password after a password change

- **Type:** Normal
- **Pre-conditions:** Password of parent4@gmail.com changed to 'NewPass@456' in TC\_COM\_26
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Enter 'parent4@gmail.com' and the OLD password 'Password@123'; click 'Đăng nhập ngay' and verify the toast.
3. Login again with 'parent4@gmail.com' and the NEW password 'NewPass@456'.

**Expected results**

- Old password: toast 'Email hoặc mật khẩu không chính xác.'
- New password: login succeeds ('Đăng nhập thành công.')

### TC_COM_28 Change the password with a wrong current password

- **Type:** Abnormal
- **Pre-conditions:** Disposable account parent4@gmail.com (password reset to 'Password@123')
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open 'Hồ sơ cá nhân' (/profile) and click 'Đổi mật khẩu tài khoản' (dialog 'Đổi mật khẩu tài khoản').
3. Enter the wrong current password 'Wrong@123', the new password 'NewPass@456' and the same confirmation.
4. Click 'Cập nhật mật khẩu'.

**Expected results**

- Toast 'Email hoặc mật khẩu không chính xác.'; the password is not changed; audit log 'USER\_CHANGE\_PASSWORD\_FAILED' (reason WrongCurrentPassword)

### TC_COM_29 Change the password with empty fields

- **Type:** Abnormal
- **Pre-conditions:** Disposable account parent4@gmail.com
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open 'Hồ sơ cá nhân' (/profile) and click 'Đổi mật khẩu tài khoản' (dialog 'Đổi mật khẩu tài khoản').
3. Leave all three fields empty and click 'Cập nhật mật khẩu'.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.'

### TC_COM_30 New password shorter than 8 characters

- **Type:** Abnormal
- **Pre-conditions:** Disposable account parent4@gmail.com
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open 'Hồ sơ cá nhân' (/profile) and click 'Đổi mật khẩu tài khoản' (dialog 'Đổi mật khẩu tài khoản').
3. Enter the current password 'Password@123', the new password 'Abc@12' (6 characters) and the same confirmation.
4. Click 'Cập nhật mật khẩu'.

**Expected results**

- Toast 'Mật khẩu mới phải có tối thiểu 8 ký tự.'; the password is not changed

### TC_COM_31 Change the password to a password of 7 characters

- **Type:** Boundary
- **Pre-conditions:** Disposable account parent4@gmail.com
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open 'Hồ sơ cá nhân' (/profile) and click 'Đổi mật khẩu tài khoản' (dialog 'Đổi mật khẩu tài khoản').
3. Enter the current password 'Password@123', the new password 'Pass@12' (7 characters) and the same confirmation.
4. Click 'Cập nhật mật khẩu'.

**Expected results**

- Toast 'Mật khẩu mới phải có tối thiểu 8 ký tự.'; the password is not changed

### TC_COM_32 Change the password to a password of exactly 8 characters

- **Type:** Boundary
- **Pre-conditions:** Disposable account parent4@gmail.com (password 'Password@123'); policy BR-02
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open 'Hồ sơ cá nhân' (/profile) and click 'Đổi mật khẩu tài khoản' (dialog 'Đổi mật khẩu tài khoản').
3. Enter the current password 'Password@123', the new password 'Abcd@123' (8 characters meeting the policy) and the same confirmation.
4. Click 'Cập nhật mật khẩu'.

**Expected results**

- Toast 'Đổi mật khẩu thành công.'

### TC_COM_33 New password without an uppercase letter

- **Type:** Abnormal
- **Pre-conditions:** Disposable account parent4@gmail.com (password 'Password@123'); policy BR-02
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open 'Hồ sơ cá nhân' (/profile) and click 'Đổi mật khẩu tài khoản' (dialog 'Đổi mật khẩu tài khoản').
3. Enter the current password 'Password@123', the new password 'password@123' (no uppercase letter) and the same confirmation.
4. Click 'Cập nhật mật khẩu'.

**Expected results**

- Toast 'Mật khẩu mới chưa đáp ứng yêu cầu hoặc xác nhận mật khẩu không khớp.'; the password is not changed (BR-02); the checklist 'Yêu cầu độ mạnh mật khẩu (bắt buộc)' in the dialog marks the missing rule

### TC_COM_34 Change the password to a new password without a lowercase letter

- **Type:** Abnormal
- **Pre-conditions:** Disposable account parent4@gmail.com (password 'Password@123'); policy BR-02
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open 'Hồ sơ cá nhân' (/profile) and click 'Đổi mật khẩu tài khoản' (dialog 'Đổi mật khẩu tài khoản').
3. Enter the current password 'Password@123', the new password 'PASSWORD@123' (no lowercase letter) and the same confirmation.
4. Click 'Cập nhật mật khẩu'.

**Expected results**

- Toast 'Mật khẩu mới chưa đáp ứng yêu cầu hoặc xác nhận mật khẩu không khớp.'; the password is not changed (BR-02); the checklist 'Yêu cầu độ mạnh mật khẩu (bắt buộc)' in the dialog marks the missing rule

### TC_COM_35 Change the password to a new password without a digit

- **Type:** Abnormal
- **Pre-conditions:** Disposable account parent4@gmail.com (password 'Password@123'); policy BR-02
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open 'Hồ sơ cá nhân' (/profile) and click 'Đổi mật khẩu tài khoản' (dialog 'Đổi mật khẩu tài khoản').
3. Enter the current password 'Password@123', the new password 'Password@abc' (no digit) and the same confirmation.
4. Click 'Cập nhật mật khẩu'.

**Expected results**

- Toast 'Mật khẩu mới chưa đáp ứng yêu cầu hoặc xác nhận mật khẩu không khớp.'; the password is not changed (BR-02); the checklist 'Yêu cầu độ mạnh mật khẩu (bắt buộc)' in the dialog marks the missing rule

### TC_COM_36 New password without a special character

- **Type:** Abnormal
- **Pre-conditions:** Disposable account parent4@gmail.com (password 'Password@123'); policy BR-02
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open 'Hồ sơ cá nhân' (/profile) and click 'Đổi mật khẩu tài khoản' (dialog 'Đổi mật khẩu tài khoản').
3. Enter the current password 'Password@123', the new password 'Password123' (no special character) and the same confirmation.
4. Click 'Cập nhật mật khẩu'.

**Expected results**

- Toast 'Mật khẩu mới chưa đáp ứng yêu cầu hoặc xác nhận mật khẩu không khớp.'; the password is not changed (BR-02); the checklist 'Yêu cầu độ mạnh mật khẩu (bắt buộc)' in the dialog marks the missing rule

### TC_COM_37 Confirmation does not match the new password

- **Type:** Abnormal
- **Pre-conditions:** Disposable account parent4@gmail.com
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open 'Hồ sơ cá nhân' (/profile) and click 'Đổi mật khẩu tài khoản' (dialog 'Đổi mật khẩu tài khoản').
3. Enter the current password 'Password@123', the new password 'NewPass@456' and the confirmation 'NewPass@457'.
4. Verify the inline hint, then click 'Cập nhật mật khẩu'.

**Expected results**

- Inline hint '✕ Mật khẩu xác nhận chưa khớp'
- Toast 'Mật khẩu mới chưa đáp ứng yêu cầu hoặc xác nhận mật khẩu không khớp.'

### TC_COM_38 A System Administrator account created by the deployment operator must change its temporary password at the first login

- **Type:** Normal
- **Pre-conditions:** System Administrator account created by the deployment operator with a temporary password (docs/FIRST\_ADMIN\_SETUP.md; the only temporary password left in SAWP, OVR-40)
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Login with that System Administrator account and its temporary password.
3. Verify the page after login.

**Expected results**

- The user is redirected to /change-password (page 'Đổi mật khẩu' with the fields current/temporary password, new password and confirmation) and cannot open other pages until the password is changed

### TC_COM_39 Change the temporary password with empty fields

- **Type:** Abnormal
- **Pre-conditions:** On the change-password page
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. On /change-password leave all fields empty.
2. Click 'Đổi mật khẩu'.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.'

### TC_COM_40 Change the temporary password to a password that does not meet the policy

- **Type:** Abnormal
- **Pre-conditions:** On the change-password page
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. On /change-password enter the temporary password as current password, the new password 'abc' and the same confirmation.
2. Click 'Đổi mật khẩu'.

**Expected results**

- Toast 'Mật khẩu mới chưa đáp ứng yêu cầu hoặc xác nhận mật khẩu không khớp.'

### TC_COM_41 Change the temporary password successfully

- **Type:** Normal
- **Pre-conditions:** On the change-password page
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. On /change-password enter the temporary password as current password, the new password 'Admin@4567' and the same confirmation.
2. Click 'Đổi mật khẩu' and verify the page.
3. Logout and login again with the new password.

**Expected results**

- Toast 'Đổi mật khẩu thành công.'; the user is taken to /dashboard and can open the pages; the next login with the new password works without the forced change

## 5. Notifications (UC-45, UC-46) (TC49 - TC52)

### TC_COM_42 Notification bell shows the unread count

- **Type:** Normal
- **Pre-conditions:** parent1 has at least one unread notification (e.g. an absence record of HS001)
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Look at the bell icon in the header.
3. Click the bell and read the counter in the dropdown header.

**Expected results**

- The bell (aria-label 'Thông báo, N chưa đọc') and the dropdown header 'N chưa đọc' show the same unread number

### TC_COM_43 Click an unread notification

- **Type:** Normal
- **Pre-conditions:** parent1 has an unread notification with a link (e.g. absence notice of HS001)
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Click the bell and click one unread notification.
3. Verify the counter and the navigation.

**Expected results**

- The notification is marked as read and the unread counter decreases by 1
- The dropdown closes and the app navigates to the notification link when it has one

### TC_COM_68 Mark all notifications as read

- **Type:** Normal
- **Pre-conditions:** parent1 has unread notifications
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open the bell dropdown and click 'Đánh dấu tất cả đã đọc'.

**Expected results**

- All notifications become read and the unread counter is 0 (the button does nothing when the counter is already 0)

### TC_COM_44 Notification list of an account without notifications

- **Type:** Boundary
- **Pre-conditions:** An account without notifications (e.g. a newly activated Parent account)
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (any account without notifications)
2. Click the notification bell in the header.

**Expected results**

- The dropdown shows 'Không có thông báo nào.' and the unread counter is hidden

## 6. Logout & Token Invalidation (UC-05, BR-03) (TC53 - TC55)

### TC_COM_45 Logout from the user menu

- **Type:** Normal
- **Pre-conditions:** Logged in session
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Click 'Đăng xuất' in the sidebar footer.
3. Verify the toast and the page.

**Expected results**

- Toast 'Đã đăng xuất khỏi hệ thống.'; the user is redirected to /login and the stored session is removed

### TC_COM_46 Browser Back button after logout

- **Type:** Abnormal
- **Pre-conditions:** Logged out
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Click 'Đăng xuất'.
3. Click the browser Back button.
4. Verify the page.

**Expected results**

- The user is redirected to /login and no protected data is displayed

### TC_COM_47 Session with an invalid or expired token

- **Type:** Abnormal
- **Pre-conditions:** Logged in session
- **Results in the workbook:** round 1 Passed (2026-11-19); round 2 Passed (2026-11-20)

**Procedure**

1. Open http://localhost:5173/login.
2. Login as teacher1@sawp.edu.vn / Password@123.
3. In the browser developer tools replace the stored session token with the text 'abc' and reload the page.

**Expected results**

- The user is returned to /login (session expired: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'); protected pages cannot be opened

## 7. Login of Unactivated Accounts & Mobile Responsive (UC-01, NFR) (TC56 - TC58)

### TC_COM_48 Login with an account that is still waiting for activation

- **Type:** Abnormal
- **Pre-conditions:** A Parent or staff account in PendingActivation (created by an account request or by Admin, no password set yet)
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Open http://localhost:5173/login.
2. Enter the e-mail of that account and the password 'Password@123' and submit.

**Expected results**

- Login is refused with 'Email hoặc mật khẩu không chính xác.' (the account has no password yet; the holder uses the activation e-mail, OVR-46); audit reason NoPasswordYet

### TC_COM_49 Students page on a 440px wide screen

- **Type:** Normal
- **Pre-conditions:** Viewport 440px
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Set the viewport to 440x956 and open /students.

**Expected results**

- No horizontal overflow; list and filters fit the screen

### TC_COM_50 Broadcast notification page on a 440px wide screen

- **Type:** Normal
- **Pre-conditions:** Viewport 440px
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Set the viewport to 440x956 and open /notifications/broadcast ('Phát thông báo trường').

**Expected results**

- The form, counter and history list fit the screen without horizontal scrolling

## 8. Email-only Login, Read-only Profile E-mail & Account Links (OVR-09, OVR-40, OVR-46) (TC59 - TC66)

### TC_COM_51 The login form asks for an e-mail address

- **Type:** Normal
- **Pre-conditions:** Not logged in
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Open http://localhost:5173/login.

**Expected results**

- The login page shows the e-mail field with the placeholder 'vd: ten.ban@truong.edu.vn', the password field with an eye button, 'Quên mật khẩu?' and no username field

### TC_COM_52 Login with a wrong password for a deactivated account

- **Type:** Abnormal
- **Pre-conditions:** A deactivated account exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Open http://localhost:5173/login.
2. Enter the e-mail of a deactivated account and a WRONG password 'Wrong@123'.
3. Click 'Đăng nhập ngay'.

**Expected results**

- Toast 'Email hoặc mật khẩu không chính xác.' - the account status is not revealed without the correct password (OVR-46)

### TC_COM_53 The e-mail field of the profile is read-only

- **Type:** Normal
- **Pre-conditions:** Logged in session
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /profile.

**Expected results**

- The e-mail field is read-only (hint 'Email đăng nhập không thể tự sửa. Vui lòng liên hệ Quản trị viên hệ thống để được hỗ trợ.'; for a Parent 'Vui lòng liên hệ Phòng Giáo vụ nếu cần yêu cầu đổi email.'); only the name, phone (and for a Parent the address and occupation) can be edited

### TC_COM_55 Open an activation link with an invalid token

- **Type:** Abnormal
- **Pre-conditions:** None
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Open http://localhost:5173/activate?token=invalid-token-123.

**Expected results**

- The page shows 'Liên kết không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.'; the set-password form is not usable

### TC_COM_56 Set a password whose confirmation does not match

- **Type:** Abnormal
- **Pre-conditions:** A valid activation link exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Open the valid activation link of a PendingActivation account (page 'Kích hoạt tài khoản').
2. Enter 'NewPass@456' and the confirmation 'NewPass@457' and submit.

**Expected results**

- Toast 'Mật khẩu mới chưa đáp ứng yêu cầu hoặc xác nhận mật khẩu không khớp.'; the password is not saved and the account stays pending

### TC_COM_57 Set a password that does not meet the policy

- **Type:** Abnormal
- **Pre-conditions:** A valid activation link exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Open the valid activation link of a PendingActivation account.
2. Enter 'abcdefgh' with the same confirmation and submit.

**Expected results**

- Toast 'Mật khẩu mới chưa đáp ứng yêu cầu hoặc xác nhận mật khẩu không khớp.' (server: 'Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt.'); the password is not saved

### TC_COM_58 Activate an account through the e-mailed link and login

- **Type:** Normal
- **Pre-conditions:** A valid activation link exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Open the valid activation link of a PendingActivation account.
2. Enter 'NewPass@456' with the same confirmation and submit.
3. Login with the e-mail of the account and 'NewPass@456'.

**Expected results**

- Toast 'Đổi mật khẩu thành công.'; the password is saved, the account becomes Active and the login succeeds; audit log 'USER\_ACTIVATE\_BY\_LINK'

### TC_COM_59 Change the password to the current password

- **Type:** Abnormal
- **Pre-conditions:** Disposable account (do not use the shared teacher1 account)
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Parent (parent4@gmail.com / Password@123) at http://localhost:5173/login. (use a disposable account; parent1 is shared by many TCs)
2. Open 'Hồ sơ cá nhân' (/profile) and click 'Đổi mật khẩu tài khoản' (dialog 'Đổi mật khẩu tài khoản').
3. Enter 'NewPass@456' as the current, new and confirmation password.
4. Click 'Cập nhật mật khẩu'.

**Expected results**

- Toast 'Mật khẩu mới phải khác mật khẩu hiện tại.'; the password is not changed
