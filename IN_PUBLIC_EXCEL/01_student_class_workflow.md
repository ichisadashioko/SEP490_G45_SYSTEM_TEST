# Student & Class Workflow

136 test cases. Validate the Student Profile & Class Placement workflow (SRS 1.2.1) end-to-end: school-year and class initialization (YYYY-YYYY name, 60–450 day duration, class capacity 26–39), single / bulk student profile creation with validation (student code 3–30 characters, name, date of birth, age for grade, guardian contact), duplicate student-code resolution (merge / overwrite / rename), homeroom teacher assignment and removal, student class assignment, teacher roster review, and class / school-year deletion rules. Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Initialize Academic Year, Grades & Target Classes (TC01 - TC17)

### TC_SPC_01 Create a new school year (name is filled automatically from the dates)

- **Type:** Normal
- **Pre-conditions:** Logged in as Office Staff; only the demo year 2026-2027 (01/09/2026 - 30/06/2027) exists
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. Leave the defaults or type 'Ngày bắt đầu' '01/09/2027' and 'Ngày kết thúc' '31/05/2028'. The read-only 'Tên năm học' shows '2027-2028'.
4. Click 'Khởi tạo năm học'.
5. Verify the school-year dropdown at the top of /classes.

**Expected results**

- Toast 'Đã khởi tạo năm học '2027-2028' thành công!'
- The dropdown lists 'Năm học 2027-2028 (Bản nháp)' (status Bản nháp, 0 classes); audit log action 'Tạo năm học mới' is recorded

### TC_SPC_03 Create a school year whose start date is after the end date

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. Type 'Ngày bắt đầu' '31/05/2029' and 'Ngày kết thúc' '01/09/2028'.
4. Click 'Khởi tạo năm học'.

**Expected results**

- Inline error under the dates 'Ngày bắt đầu phải trước ngày kết thúc năm học.' (BR-14); no school year is created

### TC_SPC_04 Create a school year shorter than 60 days

- **Type:** Boundary
- **Pre-conditions:** Form validation; no year starts in 2028
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. Type 'Ngày bắt đầu' '03/12/2028' and 'Ngày kết thúc' '30/01/2029' (58 days; the end year must be the start year + 1).
4. Click 'Khởi tạo năm học'.

**Expected results**

- Inline error 'Thời lượng năm học quá ngắn (tối thiểu 60 ngày). Vui lòng kiểm tra lại ngày.'; no school year is created

### TC_SPC_37 Create a school year of exactly 60 days (minimum duration)

- **Type:** Boundary
- **Pre-conditions:** No school year starts in 2029
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. Type 'Ngày bắt đầu' '02/11/2029' and 'Ngày kết thúc' '01/01/2030' (60 days). The read-only name shows '2029-2030'.
4. Click 'Khởi tạo năm học'.

**Expected results**

- Accepted: toast 'Đã khởi tạo năm học '2029-2030' thành công!' (60 days is not shorter than the minimum); the year is listed as Bản nháp

### TC_SPC_38 Create a school year of exactly 450 days (maximum duration)

- **Type:** Boundary
- **Pre-conditions:** No school year starts in 2030
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. Type 'Ngày bắt đầu' '01/09/2030' and 'Ngày kết thúc' '25/11/2031' (450 days). The read-only name shows '2030-2031'.
4. Click 'Khởi tạo năm học'.

**Expected results**

- Accepted: toast 'Đã khởi tạo năm học '2030-2031' thành công!'

### TC_SPC_05 Create a school year longer than 450 days (451 days)

- **Type:** Boundary
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. Type 'Ngày bắt đầu' '01/09/2031' and 'Ngày kết thúc' '26/11/2032' (451 days).
4. Click 'Khởi tạo năm học'.

**Expected results**

- Inline error 'Thời lượng năm học không được vượt quá 15 tháng (tối đa 450 ngày). Vui lòng kiểm tra lại năm bắt đầu/kết thúc.'; no school year is created

### TC_SPC_06 Create a school year whose period overlaps an existing school year

- **Type:** Abnormal
- **Pre-conditions:** School year 2026-2027 (01/09/2026 - 30/06/2027) exists and no other year overlaps 06/2027 - 05/2028
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. Type 'Ngày bắt đầu' '01/06/2027' and 'Ngày kết thúc' '31/05/2028' (the year 2026-2027 runs until 30/06/2027).
4. Click 'Khởi tạo năm học'.

**Expected results**

- Inline error 'Khoảng thời gian bị chồng lấn với năm học '2026-2027' …'; no school year is created

### TC_SPC_131 Create a school year without a start date

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. Clear the field 'Ngày bắt đầu' and keep a valid 'Ngày kết thúc' '31/05/2029'.
4. Click 'Khởi tạo năm học'.

**Expected results**

- Inline error 'Vui lòng chọn ngày bắt đầu năm học.'; no school year is created

### TC_SPC_132 Create a school year without an end date

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. Keep a valid 'Ngày bắt đầu' '01/09/2028' and clear the field 'Ngày kết thúc'.
4. Click 'Khởi tạo năm học'.

**Expected results**

- Inline error 'Vui lòng chọn ngày kết thúc năm học.'; no school year is created

### TC_SPC_133 Type a date in a wrong format in the school-year form

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. In 'Ngày bắt đầu' type '2028-09-01' (year first) and leave the field.
4. Click 'Khởi tạo năm học'.

**Expected results**

- Inline error 'Ngày không hợp lệ: hãy nhập theo dạng DD/MM/YYYY, ví dụ 01/09/2027.'; no school year is created

### TC_SPC_134 Create a school year whose end year is not start year + 1

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. Type 'Ngày bắt đầu' '01/09/2028' and 'Ngày kết thúc' '31/05/2030'.
4. Click 'Khởi tạo năm học'.

**Expected results**

- Inline error 'Năm của ngày kết thúc (2030) phải bằng năm của ngày bắt đầu (2028) + 1, để tên năm học là 2028-2029.'; no school year is created

### TC_SPC_135 Create a school year that starts more than 5 years from the current year

- **Type:** Boundary
- **Pre-conditions:** Form validation; current year 2026
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. Type 'Ngày bắt đầu' '01/09/2032' and 'Ngày kết thúc' '31/05/2033' (current year 2026).
4. Click 'Khởi tạo năm học'.

**Expected results**

- Inline error 'Năm bắt đầu năm học phải nằm trong khoảng từ 2021 đến 2031.'; no school year is created

### TC_SPC_136 The school-year name field cannot be edited

- **Type:** Normal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and click '+ Năm học mới'.
3. Click the field 'Tên năm học'/\#school-year-name and try to type; then change 'Ngày bắt đầu' to '01/09/2028'.

**Expected results**

- The name field is read-only; its value follows the start date and becomes '2028-2029' (end date year 2029)

### TC_SPC_47 Delete an empty class that has no data

- **Type:** Normal
- **Pre-conditions:** Draft year 2027-2028 exists (see TC\_SPC\_01); class 3Y does not exist yet
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028'; click '+ Thêm lớp học', choose Khối '3', Tên lớp '3Y', Sĩ số tối đa '35' and click 'Tạo lớp học' (toast 'Đã tạo lớp '3Y' thành công!').
3. On the card 'Lớp 3Y' (0 students, no teacher) hover 'Xóa' (tooltip 'Xóa lớp học (chỉ khi sĩ số = 0)') and click it.
4. In the dialog 'Xác nhận xóa Lớp 3Y' click 'Xác nhận xóa'.

**Expected results**

- Toast 'Đã xóa lớp 3Y thành công!'; the card 'Lớp 3Y' disappears from the list
- Audit log action 'Xóa lớp học' is recorded

### TC_SPC_48 Delete an unused school year

- **Type:** Normal
- **Pre-conditions:** Draft year 2029-2030 exists, has no classes and is not the Active year
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and select the Draft year '2029-2030' (created by TC\_SPC\_37, no classes).
3. Click 'Xóa năm học'.
4. In the confirm dialog click 'Xác nhận xóa'.

**Expected results**

- Toast 'Đã xóa năm học "2029-2030" thành công!'; the year disappears from the dropdown
- Audit log action 'Xóa năm học' is recorded

### TC_SPC_137 Delete a school year that is Active

- **Type:** Abnormal
- **Pre-conditions:** School year 2026-2027 is Active
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and select 'Năm học 2026-2027 (Hiện tại)'.
3. Check the action buttons under the page title.

**Expected results**

- The Active year shows only '+ Năm học mới' and '+ Thêm lớp học' in the header: there is no 'Xóa năm học', 'Kích hoạt năm học' or 'Nhập xếp lớp từ Excel file' button (they exist only for a Draft year)

### TC_SPC_138 Delete a Draft school year that already has classes

- **Type:** Normal
- **Pre-conditions:** Draft year with classes exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and select a Draft year that has classes (e.g. '2027-2028' with 13 classes).
3. Click 'Xóa năm học'.
4. Click 'Hủy', then repeat step 3 and click 'Xác nhận xóa'.

**Expected results**

- Dialog 'Xác nhận xóa năm học "2027-2028"' with 'Cảnh báo: Năm học 2027-2028 hiện đang có 13 lớp học! Xóa năm học sẽ xóa toàn bộ 13 lớp học nháp và dữ liệu xếp lớp nháp bên trong. Thao tác này không thể hoàn tác.' and the buttons 'Hủy' / 'Xác nhận xóa' (N = number of classes of the year)
- 'Hủy' closes the dialog and keeps the year; 'Xác nhận xóa' deletes the year with its draft classes (toast 'Đã xóa năm học "2027-2028" thành công!'). If a student is still placed in a class or attendance exists the delete is refused ('Không thể xóa năm học vì đang có học sinh phân công vào các lớp trong năm học này.' / '…đã có dữ liệu điểm danh phát sinh.')

## 2. Import / Create Master Student Profiles (TC18 - TC49)

### TC_SPC_10 Create a single student profile with guardian information

- **Type:** Normal
- **Pre-conditions:** Student code HS201 does not exist (demo data uses HS001-HS200)
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS201', Họ và tên 'Nguyễn Minh Khôi', Ngày sinh '12/04/2020' (DD/MM/YYYY), Giới tính 'Nam', Địa chỉ thường trú '25 Đường số 3, Phường Bến Nghé' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh' (no ID card number; the e-mail is optional when a phone is given).
5. Click 'Lưu hồ sơ học sinh'.
6. Search 'HS201' in 'Tìm theo Mã học sinh hoặc Họ tên...'.

**Expected results**

- Toast 'Tạo hồ sơ học sinh thành công!'
- HS201 is listed with 'Chưa xếp lớp'; the profile shows guardian Nguyễn Văn Tâm as the primary guardian (BR-12, BR-13)
- Audit log action 'Thêm hồ sơ học sinh' is recorded (BR-11)

### TC_SPC_11 Create a student without the required student code and full name

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Leave Mã học sinh and Họ và tên empty; enter Ngày sinh '12/04/2020'.
4. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- The browser stops the submit on the first empty required field (native 'Please fill out this field' at Mã học sinh); no request is sent and no record is created. With only spaces typed in Mã học sinh the toast 'Mã học sinh không được để trống.'/code-rule message is shown instead

### TC_SPC_49 Create a student whose code has exactly 3 characters

- **Type:** Boundary
- **Pre-conditions:** Code HS1 not used
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS1', Họ và tên 'Lê Thảo Vy', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nữ', Địa chỉ thường trú '25 Đường số 3, Phường Bến Nghé' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- Toast 'Tạo hồ sơ học sinh thành công!'; the code 'HS1' is stored as typed (codes must start with 'HS' and are never changed to upper case automatically)

### TC_SPC_50 Create a student whose code has only 2 characters

- **Type:** Boundary
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS', Họ và tên 'Lê Thảo Vy', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nữ', Địa chỉ thường trú '25 Đường số 3, Phường Bến Nghé' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- Toast 'Mã học sinh 'HS' không hợp lệ (bắt đầu bằng 'HS', 3–30 ký tự, chỉ gồm chữ in hoa không dấu, chữ số, '-' hoặc '\_', không khoảng trắng).' (it may be shown inside 'Có N lỗi cần sửa: …'); no record is created

### TC_SPC_51 Create a student whose code has 31 characters

- **Type:** Boundary
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS0123456789012345678901234567A', Họ và tên 'Lê Thảo Vy', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nữ', Địa chỉ thường trú '25 Đường số 3, Phường Bến Nghé' (the form has no class field). (31 characters)
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- Toast 'Mã học sinh 'HS0123456789012345678901234567A' không hợp lệ (bắt đầu bằng 'HS', 3–30 ký tự, …)'; no record is created

### TC_SPC_139 Create a student whose code has exactly 30 characters

- **Type:** Boundary
- **Pre-conditions:** Code not used
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS012345678901234567890123456A', Họ và tên 'Lê Thảo Vy', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nữ', Địa chỉ thường trú '25 Đường số 3, Phường Bến Nghé' (the form has no class field). (30 characters)
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- Toast 'Tạo hồ sơ học sinh thành công!'; the student is stored with the 30-character code

### TC_SPC_140 Create a student whose code is in lower case or contains a space

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'hs202', Họ và tên 'Lê Thảo Vy', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nữ', Địa chỉ thường trú '25 Đường số 3, Phường Bến Nghé' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.
6. Repeat with Mã học sinh 'HS 202'.

**Expected results**

- Both attempts: toast 'Mã học sinh '…' không hợp lệ (bắt đầu bằng 'HS', 3–30 ký tự, chỉ gồm chữ in hoa không dấu, chữ số, '-' hoặc '\_', không khoảng trắng).'; the code is checked as typed and never corrected to upper case; no record is created

### TC_SPC_52 Create a student whose full name contains digits

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS202', Họ và tên 'Nguyễn Văn 123', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- Toast 'Họ và tên học sinh chỉ được chứa chữ cái tiếng Việt và khoảng trắng, không được chứa chữ số hoặc ký tự đặc biệt (ký tự '1' không hợp lệ).'; no record is created

### TC_SPC_141 Create a student whose full name is not capitalised or has one word

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS202', Họ và tên 'nguyễn văn an', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.
6. Repeat with Họ và tên 'An'.

**Expected results**

- First attempt: toast 'Họ và tên học sinh phải viết hoa chữ cái đầu của mỗi từ (gợi ý: Nguyễn Văn An).' (the name is never capitalised silently, OVR-17). Second attempt: 'Họ và tên học sinh phải gồm ít nhất họ và tên (ít nhất 2 từ).'; no record is created

### TC_SPC_142 Create a student whose full name contains an HTML tag

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS202', Họ và tên '\<b\>Nguyễn Văn An\</b\>', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- Toast 'Họ và tên học sinh không được chứa thẻ HTML.'; no record is created

### TC_SPC_53 Create a student with a date of birth in the future

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS203', Họ và tên 'Nguyễn Văn An', Ngày sinh 'tomorrow's date' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field).
4. Leave the date field.

**Expected results**

- Inline error under Ngày sinh 'Ngày phải từ 01/01/1920 đến \<today DD/MM/YYYY\>.' (e.g. 'đến 21/12/2026'); saving is refused and no record is created

### TC_SPC_55 Create a student aged 5 (below the standard age range)

- **Type:** Boundary
- **Pre-conditions:** Code HS203 not used; current year 2026
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS203', Họ và tên 'Nguyễn Văn An', Ngày sinh '15/06/2021' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field). (age counted by year of birth: 2026 − 2021 = 5)
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.
6. Tick 'Tôi đã kiểm tra hồ sơ của trường về độ tuổi của học sinh này.' and click 'Lưu hồ sơ học sinh' again.

**Expected results**

- Inline warning 'Cảnh báo độ tuổi Học sinh 5 tuổi, ngoài độ tuổi chuẩn của học sinh tiểu học (6–10 tuổi). Kiểm tra hồ sơ của trường trước khi nhập.' with the checkbox
- First save without the tick: toast 'Vui lòng đánh dấu đã kiểm tra cảnh báo độ tuổi trước khi lưu.' and nothing is saved
- After ticking: toast 'Tạo hồ sơ học sinh thành công!' (an age outside 6–10 is a warning, never an error, BR-79)

### TC_SPC_54 Create a student aged exactly 6 (youngest standard age)

- **Type:** Boundary
- **Pre-conditions:** Code HS204 not used; current year 2026
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS204', Họ và tên 'Phạm Gia Hân', Ngày sinh '15/06/2020' (DD/MM/YYYY), Giới tính 'Nữ' (the form has no class field). (2026 − 2020 = 6)
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- No age warning is shown; toast 'Tạo hồ sơ học sinh thành công!'

### TC_SPC_56 Create a student aged 16 (above the standard age range)

- **Type:** Boundary
- **Pre-conditions:** Code HS205 not used; current year 2026
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS205', Họ và tên 'Nguyễn Văn An', Ngày sinh '10/03/2010' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field). (2026 − 2010 = 16)
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.
6. Tick the age-check box and click 'Lưu hồ sơ học sinh' again.

**Expected results**

- Warning 'Cảnh báo độ tuổi Học sinh 16 tuổi, ngoài độ tuổi chuẩn của học sinh tiểu học (6–10 tuổi). …'; saving without the tick is refused ('Vui lòng đánh dấu đã kiểm tra cảnh báo độ tuổi trước khi lưu.'); with the tick the profile is created

### TC_SPC_143 Create a student aged exactly 10 (oldest standard age)

- **Type:** Boundary
- **Pre-conditions:** Code HS206 not used; current year 2026
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS206', Họ và tên 'Trần Gia Bảo', Ngày sinh '10/03/2016' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field). (2026 − 2016 = 10)
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- No age warning is shown; toast 'Tạo hồ sơ học sinh thành công!'

### TC_SPC_144 Create a student aged 11 (just above the standard age range)

- **Type:** Boundary
- **Pre-conditions:** Code HS207 not used; current year 2026
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS207', Họ và tên 'Trần Gia Bảo', Ngày sinh '10/03/2015' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field). (2026 − 2015 = 11)
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- Warning 'Cảnh báo độ tuổi Học sinh 11 tuổi, ngoài độ tuổi chuẩn …' and the checkbox; saving without the tick shows 'Vui lòng đánh dấu đã kiểm tra cảnh báo độ tuổi trước khi lưu.'

### TC_SPC_58 Create a student with an invalid guardian phone number

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS208', Họ và tên 'Nguyễn Văn An', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '090512345' (9 digits), Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Hà Nội'.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- Toast 'Số điện thoại phải gồm đúng 10 chữ số (bắt đầu bằng số 0, ví dụ: 0912345678).'; no record is created

### TC_SPC_59 Create a student with a guardian name made of spaces only

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS209', Họ và tên 'Nguyễn Văn An', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field).
4. Type only spaces in Họ tên phụ huynh and enter Số điện thoại liên hệ '0905123456', Địa chỉ phụ huynh 'Hà Nội'. (When the field is left completely empty the browser blocks the submit with its native 'required' message.)
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- Toast 'Vui lòng nhập Họ tên phụ huynh.'; no record is created

### TC_SPC_12 Download the student import template

- **Type:** Normal
- **Pre-conditions:** Logged in as Office Staff
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /students and click 'Mẫu Excel' (or open 'Nhập Excel' and use the template link 'Tải mẫu Excel chuẩn SAWP').
3. Save the downloaded file.
4. Open the downloaded file.

**Expected results**

- Toast 'Đã tải Excel file mẫu thành công!'
- File 'Mau\_Danh\_Sach\_Hoc\_Sinh\_SAWP.xlsx' with 9 columns: 'Mã học sinh (\*)', 'Họ và tên (\*)', 'Ngày sinh (dd/MM/yyyy) (\*)', 'Giới tính (Nam/Nữ) (\*)', 'Họ tên phụ huynh (\*)', 'SĐT phụ huynh (10 số) (SĐT hoặc Email \*)', 'Quan hệ (Bố/Mẹ/Người giám hộ) (\*)', 'Email phụ huynh (SĐT hoặc Email \*)', 'Địa chỉ thường trú (học sinh và phụ huynh) (\*)' (no class column, no guardian ID card column)

### TC_SPC_13 Import a valid student Excel file in the mode 'Chỉ thêm mới'

- **Type:** Normal
- **Pre-conditions:** HS301–HS303 do not exist
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare 'import\_hs\_valid.xlsx' from the template with 3 rows (Mã học sinh \| Họ và tên \| Ngày sinh \| Giới tính \| Họ tên phụ huynh \| SĐT phụ huynh \| Quan hệ \| Email phụ huynh \| Địa chỉ):
   HS301 \| Lê Bảo An \| 15/01/2020 \| Nữ \| Lê Văn Hòa \| 0903111222 \| Bố \| (blank) \| 12 Lê Lợi, Quận 1
   HS302 \| Phạm Đức Huy \| 03/06/2020 \| Nam \| Phạm Thị Thu \| 0903111333 \| Mẹ \| (blank) \| 8 Nguyễn Trãi, Quận 5
   HS303 \| Võ Gia Hân \| 22/10/2020 \| Nữ \| Võ Văn Lực \| 0903111444 \| Bố \| (blank) \| 21 Hai Bà Trưng, Quận 3
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ thêm mới'.
4. Choose the file in 'Excel file hồ sơ học sinh' and read the preview 'Bảng xem trước dữ liệu nhập'.
5. Click 'Xác nhận nhập 3 học sinh'.

**Expected results**

- Toast 'Đã phân tích 3 dữ liệu từ Excel!'; the preview lists 3 rows without errors and the confirm button reads 'Xác nhận nhập 3 học sinh'
- After confirming: toast 'Nhập thành công 3 học sinh mới vào hệ thống!' and the panel 'Kết quả nhập dữ liệu'; HS301–HS303 exist with their guardians (no class, no user account)
- Audit log action 'Nhập học sinh từ Excel' is recorded

### TC_SPC_14 Import a file that is not .xlsx

- **Type:** Abnormal
- **Pre-conditions:** File validation
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ thêm mới'.
3. Select the file 'danh\_sach\_hs.txt'.

**Expected results**

- Toast 'Vui lòng chọn Excel file định dạng .xlsx!'; the file is not read

### TC_SPC_15 Import a file with a missing student code or full name

- **Type:** Abnormal
- **Pre-conditions:** Import file prepared
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare 'import\_hs\_missing.xlsx' (template, other columns valid) with rows:
   (blank code) \| Ngô Văn Bình \| 02/02/2020 \| Nam
   HS305 \| (blank name) \| 03/03/2020 \| Nữ
   HS306 \| Đỗ Minh Tâm \| 04/04/2020 \| Nam
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ thêm mới'.
4. Choose the file in 'Excel file hồ sơ học sinh' and read the preview 'Bảng xem trước dữ liệu nhập'.

**Expected results**

- Errors are listed per row: 'Thiếu mã học sinh.' for the first row and 'Thiếu họ và tên học sinh.' for the second
- The import is all or nothing: a toast like 'Lỗi ở 2 rows: chưa có dữ liệu nào được nhập…' appears, the confirm button is not offered, and not even the valid row HS306 is created

### TC_SPC_16 Import a file that has a header but no data rows

- **Type:** Boundary
- **Pre-conditions:** Import file prepared
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare 'import\_hs\_empty.xlsx' containing only the header row of the template.
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ thêm mới'.
4. Select the file.

**Expected results**

- Error 'Không có bản ghi hợp lệ nào để nhập.'; nothing can be confirmed

### TC_SPC_17 Import a file with a student code duplicated inside the file

- **Type:** Abnormal
- **Pre-conditions:** Import file prepared
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare 'import\_hs\_dupfile.xlsx' with two rows using the code 'HS307' (names 'Lê Bảo An' and 'Phạm Đức Huy', other columns valid).
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ thêm mới'.
4. Choose the file in 'Excel file hồ sơ học sinh' and read the preview 'Bảng xem trước dữ liệu nhập'.

**Expected results**

- Error on the duplicated rows 'Mã học sinh 'HS307' bị trùng lặp trong Excel file.'; no student is created (all or nothing)

### TC_SPC_61 Import a file with an invalid gender value

- **Type:** Abnormal
- **Pre-conditions:** Template downloaded
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare a file from the template where row 2 has Giới tính 'Khác'.
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ thêm mới'.
4. Choose the file in 'Excel file hồ sơ học sinh' and read the preview 'Bảng xem trước dữ liệu nhập'.

**Expected results**

- Row 2 is refused with "Giới tính 'Khác' không hợp lệ (chỉ chấp nhận đúng 'Nam' hoặc 'Nữ')."; the preview offers no confirm button and nothing is imported

### TC_SPC_62 Import a file whose Quan hệ column has an invalid value

- **Type:** Abnormal
- **Pre-conditions:** Template downloaded
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare a file from the template where row 2 has Quan hệ 'Chú' (the file has no class column any more).
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ thêm mới'.
4. Choose the file in 'Excel file hồ sơ học sinh' and read the preview 'Bảng xem trước dữ liệu nhập'.

**Expected results**

- Row 2 is refused with "Quan hệ 'Chú' không hợp lệ (chấp nhận: Bố, Mẹ, Người giám hộ)."; nothing is imported

### TC_SPC_63 Import a file with an invalid date of birth

- **Type:** Abnormal
- **Pre-conditions:** Template downloaded
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare a file from the template where row 2 has Ngày sinh '31/02/2020' typed as text and row 3 has '2020-05-01'.
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ thêm mới'.
4. Choose the file in 'Excel file hồ sơ học sinh' and read the preview 'Bảng xem trước dữ liệu nhập'.

**Expected results**

- Both rows are refused with "Ngày sinh '…' không đúng định dạng bắt buộc dd/MM/yyyy (không dùng dd-MM-yyyy hoặc chữ)."; nothing is imported

### TC_SPC_64 Import a file mixing valid and invalid rows

- **Type:** Abnormal
- **Pre-conditions:** Template downloaded
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare a file with 3 valid rows and 2 invalid rows (one invalid gender, one student code that already exists in SAWP, e.g. HS001).
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ thêm mới'.
4. Choose the file in 'Excel file hồ sơ học sinh' and read the preview 'Bảng xem trước dữ liệu nhập'.

**Expected results**

- The invalid rows are listed with their reasons ("Giới tính '…' không hợp lệ…" and "Mã học sinh 'HS001' đã tồn tại trong hệ thống (chế độ Chỉ thêm mới).")
- Toast 'Lỗi ở 2 rows: chưa có dữ liệu nào được nhập…': the import is all or nothing, so even the 3 valid rows are not created; fix the file and import it again

### TC_SPC_147 Import with the mode 'Chỉ thêm mới' without choosing a mode first

- **Type:** Abnormal
- **Pre-conditions:** Import dialog open
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /students and click 'Nhập Excel'.
3. Try to choose the file without selecting 'Chỉ thêm mới' or 'Chỉ cập nhật'.

**Expected results**

- Toast 'Vui lòng chọn chế độ nhập: Chỉ thêm mới hoặc Chỉ cập nhật.'; the file is not read

### TC_SPC_148 Update existing students with the mode 'Chỉ cập nhật'

- **Type:** Normal
- **Pre-conditions:** HS001 exists with a primary guardian
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare 'update\_hs.xlsx' from the template with one row: HS001 \| (blank name) \| (blank) \| (blank) \| (blank) \| 0912345678 \| (blank) \| (blank) \| (blank) (empty cells mean 'no change').
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ cập nhật'.
4. Choose the file in 'Excel file hồ sơ học sinh' and read the preview 'Bảng xem trước dữ liệu nhập'.
5. Click 'Xác nhận cập nhật 1 học sinh'.

**Expected results**

- The preview shows HS001 as an update of the guardian phone; after the confirm the toast reports the update, the HS001 guardian phone is '0912345678' and the other fields are unchanged; audit log is recorded

### TC_SPC_149 Update a student code that does not exist in the mode 'Chỉ cập nhật'

- **Type:** Abnormal
- **Pre-conditions:** Update mode
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare a file with the row HS999999 \| Nguyễn Văn An \| …
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ cập nhật'.
4. Choose the file in 'Excel file hồ sơ học sinh' and read the preview 'Bảng xem trước dữ liệu nhập'.

**Expected results**

- Row refused with "Mã học sinh 'HS999999' chưa có trong SAWP: chế độ Chỉ cập nhật chỉ sửa học sinh đã có."; nothing is updated

### TC_SPC_150 Import a student file with an extra column that is not in the template

- **Type:** Abnormal
- **Pre-conditions:** Old/changed template file prepared
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare a file made from the template with an extra column 'CCCD phụ huynh (12 số) (\*)' added after the last column.
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ thêm mới'.
4. Select the file.

**Expected results**

- The file is refused as a whole with "Column J có tiêu đề 'CCCD phụ huynh (12 số) (\*)' không có trong mẫu (mẫu có 9 columns)." and 'Excel file không đúng Mẫu Excel: hãy tải Mẫu Excel mới nhất và giữ nguyên tên, thứ tự các column.'; no row is read

## 3. Duplicate Student Identifier Detected & Resolve / Merge Profile (TC50 - TC56)

### TC_SPC_18 Create a student with an existing student code

- **Type:** Abnormal
- **Pre-conditions:** HS001 exists (demo data: Hoàng Thị Mai, class 1A)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS001', Họ và tên 'Hoàng Thị Mai', Ngày sinh '15/03/2020' (DD/MM/YYYY), Giới tính 'Nữ' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh'.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- Toast 'Mã học sinh đã tồn tại trong hệ thống. Đang chuyển sang màn hình giải quyết trùng lặp.'
- Dialog 'Xung đột dữ liệu' / 'Phát hiện trùng mã định danh … Mã học sinh HS001 đã tồn tại trong hệ thống với tên Hoàng Thị Mai (Trạng thái: Active)' with the options 'Hợp nhất hồ sơ (Merge)' (Khuyên dùng), 'Ghi đè thông tin (Overwrite)', 'Đổi mã học sinh mới (Rename)' and the buttons 'Hủy bỏ' / 'Xác nhận xử lý'; no new record yet (BR-09)

### TC_SPC_19 Import a row whose student code already exists in the database

- **Type:** Abnormal
- **Pre-conditions:** HS002 exists
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare 'import\_hs\_dupdb.xlsx' with one valid row whose Mã học sinh is 'HS002'.
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ thêm mới'.
4. Choose the file in 'Excel file hồ sơ học sinh' and read the preview 'Bảng xem trước dữ liệu nhập'.

**Expected results**

- Row refused with "Mã học sinh 'HS002' đã tồn tại trong hệ thống (chế độ Chỉ thêm mới)."; nothing is imported and the existing student HS002 is not changed

### TC_SPC_20 Resolve a duplicate by merging profile data

- **Type:** Normal
- **Pre-conditions:** HS001 exists
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS001', Họ và tên 'Hoàng Thị Mai', Ngày sinh '15/03/2020' (DD/MM/YYYY), Giới tính 'Nữ', Địa chỉ thường trú '15 Lê Thánh Tôn, Phường Bến Nghé' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh' and click 'Lưu hồ sơ học sinh' (the duplicate dialog opens).
5. In the dialog 'Xung đột dữ liệu' select 'Hợp nhất hồ sơ (Merge)' and click 'Xác nhận xử lý'.
6. Open the HS001 profile ('Xem chi tiết hồ sơ').

**Expected results**

- Toast 'Xử lý trùng lặp hồ sơ thành công!'; no new student is created
- HS001 keeps its code and is updated with the non-empty submitted fields; audit log action 'Xử lý trùng hồ sơ học sinh' records old/new values

### TC_SPC_21 Resolve a duplicate by overwriting profile data

- **Type:** Normal
- **Pre-conditions:** HS002 exists
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS002', Họ và tên 'Nguyễn An Nhiên', Ngày sinh '21/05/2020' (DD/MM/YYYY), Giới tính 'Nữ' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh' and click 'Lưu hồ sơ học sinh'.
5. In the dialog 'Xung đột dữ liệu' select 'Ghi đè thông tin (Overwrite)' and click 'Xác nhận xử lý'.
6. Open the HS002 profile.

**Expected results**

- Toast 'Xử lý trùng lặp hồ sơ thành công!'; HS002 now has the submitted date of birth 21/05/2020; the change is recorded in the audit log

### TC_SPC_22 Resolve a duplicate by renaming to a new student code

- **Type:** Normal
- **Pre-conditions:** HS999 does not exist
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS001', Họ và tên 'Hoàng Thị Mai', Ngày sinh '10/01/2021' (DD/MM/YYYY), Giới tính 'Nữ' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh' and click 'Lưu hồ sơ học sinh'.
5. In the dialog select 'Đổi mã học sinh mới (Rename)' and enter 'HS999' in the new code field, then click 'Xác nhận xử lý'.

**Expected results**

- Toast 'Xử lý trùng lặp hồ sơ thành công!'; a new profile HS999 is created; HS001 is unchanged

### TC_SPC_23 Rename a duplicate without entering a new code

- **Type:** Abnormal
- **Pre-conditions:** Duplicate dialog open
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS001', Họ và tên 'Hoàng Thị Mai', Ngày sinh '15/03/2020' (DD/MM/YYYY), Giới tính 'Nữ' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh' and click 'Lưu hồ sơ học sinh'.
5. Select 'Đổi mã học sinh mới (Rename)', leave the new code empty and click 'Xác nhận xử lý'.

**Expected results**

- Toast 'Vui lòng nhập mã học sinh mới!'; nothing is saved

### TC_SPC_24 Rename a duplicate to another existing code

- **Type:** Abnormal
- **Pre-conditions:** HS001 and HS002 exist
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS001', Họ và tên 'Hoàng Thị Mai', Ngày sinh '15/03/2020' (DD/MM/YYYY), Giới tính 'Nữ' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh' and click 'Lưu hồ sơ học sinh'.
5. Select Rename, enter the new code 'HS002' and click 'Xác nhận xử lý'.

**Expected results**

- Error "Mã học sinh mới 'HS002' cũng đã tồn tại."; nothing is saved

## 4. Assign Students to Classes & Designate Homeroom Teachers (TC57 - TC63)

### TC_SPC_25 Assign a homeroom teacher to a class

- **Type:** Normal
- **Pre-conditions:** Draft year 2027-2028 has class 3Y without a homeroom teacher; teacher GV014 has no class in that year
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and choose the Draft year '2027-2028 (Bản nháp)'.
3. On the card of a class that has no homeroom teacher (e.g. class '3Y' with 'GV CHỦ NHIỆM' empty) click '+ Gán'.
4. In the dialog 'Phân công GVCN: Lớp 3Y' search 'Tìm theo tên hoặc mã GV...' and choose an active teacher who leads no class (e.g. GV014).
5. Click 'Lưu phân công'.

**Expected results**

- Toast 'Phân công GVCN cho lớp 3Y thành công!'
- The card shows the teacher under GV CHỦ NHIỆM (button 'Đổi'); audit log action 'Phân công GVCN' is recorded (BR-16); the teacher gets a notification

### TC_SPC_26 Assign a teacher who is already homeroom of another class in the same year

- **Type:** Abnormal
- **Pre-conditions:** Another class of the same year already has that teacher
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and choose the Draft year '2027-2028 (Bản nháp)'.
3. On a class card click 'Đổi' / '+ Gán'.
4. Choose a teacher who is already homeroom of another class of the same year (e.g. the teacher of 1A).
5. Click 'Lưu phân công'.

**Expected results**

- Error 'Giáo viên này đã được phân công chủ nhiệm cho một lớp khác trong cùng năm học.' (BR-16); nothing is changed

### TC_SPC_151 Remove the homeroom teacher of a class

- **Type:** Normal
- **Pre-conditions:** Class has a homeroom teacher
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and choose the Draft year '2027-2028 (Bản nháp)'.
3. On a card that shows a teacher click 'Đổi', then click 'Gỡ GVCN' in the dialog 'Phân công GVCN: Lớp X'.

**Expected results**

- Toast 'Đã gỡ GVCN của lớp X thành công!'; the card shows 'GV CHỦ NHIỆM' empty with the button '+ Gán'; audit log action 'Gỡ phân công GVCN'

### TC_SPC_152 Assign a homeroom teacher without choosing a teacher

- **Type:** Abnormal
- **Pre-conditions:** Class has no homeroom teacher
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and choose the Draft year '2027-2028 (Bản nháp)'.
3. Click '+ Gán' on a class without teacher.
4. Click 'Lưu phân công' without choosing a teacher.

**Expected results**

- Toast 'Vui lòng chọn một giáo viên!'; nothing is saved

### TC_SPC_27 Assign an unplaced student to a class

- **Type:** Normal
- **Pre-conditions:** Demo data: class 1A has 26/35 students and HS195 is unplaced
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose 'Năm học 2026-2027 (Hiện tại)'.
3. On the card of a class with free seats (e.g. '1A', 26/35) click 'Bổ sung HS'.
4. In the dialog 'Xếp học sinh vào Lớp 1A' search 'HS195' (unplaced in the demo data) and tick the student.
5. Click 'Xác nhận xếp 1 học sinh'.
6. Open 'Chi tiết lớp' of 1A.

**Expected results**

- Toast 'Đã xếp 1 học sinh vào lớp 1A!'
- 1A becomes 27/35; HS195 no longer appears in the unplaced list; audit log action 'Xếp học sinh vào lớp'

### TC_SPC_57 Assign a student whose age does not fit the grade

- **Type:** Abnormal
- **Pre-conditions:** An unplaced student of an unusual age exists
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Lớp học & Xếp lớp' (/classes) and choose the Draft year '2027-2028 (Bản nháp)'.
3. On a Grade 3 class card click 'Bổ sung HS' and tick a student whose age is far from the grade (e.g. a student born in 2021, age 5).
4. Click 'Xác nhận xếp 1 học sinh'.

**Expected results**

- Warning 'Cảnh báo: …' with the checkbox 'Tôi đã kiểm tra…' in the dialog (an age that does not fit the grade is a warning, BR-79); without ticking, toast 'Vui lòng đánh dấu đã kiểm tra cảnh báo độ tuổi trước khi xếp lớp.' and nothing is saved; after ticking the student is placed

### TC_SPC_28 Assign a student to a class that has reached its maximum capacity

- **Type:** Boundary
- **Pre-conditions:** Demo data: class 1D has 35/35 students; HS196 is unplaced
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose 'Năm học 2026-2027 (Hiện tại)'.
3. On the card of class '1D' (35 / 35 em, 'Còn 0 chỗ') click 'Bổ sung HS'.
4. Try to tick one unplaced student (e.g. HS196).
5. If the tick is possible, click 'Xác nhận xếp 1 học sinh'.

**Expected results**

- The dialog 'Xếp học sinh vào Lớp 1D' shows 'Sức chứa còn lại: 0/35'; selecting one student gives 'Số lượng chọn (1) vượt quá sức chứa còn lại (0 chỗ)!'; if the request reaches the server it is refused with 'Lớp 1D đã đạt hoặc vượt quá sĩ số tối đa (35). Hiện có 35 học sinh.'; no assignment is saved

## 5. Import Class Assignments from File - UC-69 (TC64 - TC103)

### TC_SPC_65 Open the class import page of a Draft school year

- **Type:** Normal
- **Pre-conditions:** Draft school year 2027-2028 exists
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose 'Năm học 2027-2028 (Bản nháp)'.
3. Click 'Nhập xếp lớp từ Excel file' under the page title.

**Expected results**

- The button 'Nhập xếp lớp từ Excel file' is shown for the Draft year (not for the Active year)
- The page /classes/import?schoolYearId=N opens: title 'Nhập xếp lớp từ Excel file', 'Năm học 2027-2028 (Bản nháp)', the text about the 2 sheets 'Lop' and 'HocSinh', 'Mỗi lần nhập, Excel file thay thế toàn bộ lớp và xếp lớp của năm học Bản nháp.', the buttons 'Quay lại', 'Tải Excel file mẫu', the drop area 'Chọn Excel file (.xlsx)', 'Hủy' and 'Kiểm tra Excel file' (no choice of mode 'Gộp'/'Thay thế')

### TC_SPC_66 Download the class assignment import template

- **Type:** Normal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Click 'Tải Excel file mẫu'.
4. Save and open the downloaded file.

**Expected results**

- File 'Mau\_Xep\_Lop\_SAWP.xlsx' is downloaded
- The workbook has the sheets 'Lop' (Class name, Grade, Homeroom teacher code), 'HocSinh' (Student code, Full name, Class name) and 'HuongDan' ('HƯỚNG DẪN NHẬP DỮ LIỆU XẾP LỚP') with sample rows

### TC_SPC_67 Open the class import function on an Active school year

- **Type:** Abnormal
- **Pre-conditions:** School year 2026-2027 is Active
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose 'Năm học 2026-2027 (Hiện tại)'.
3. Check the buttons under the page title.
4. Open /classes/import?schoolYearId=1 directly in the address bar (the id of the Active year) and check the page.

**Expected results**

- Only '+ Năm học mới' and '+ Thêm lớp học' are shown; there is no 'Nhập xếp lớp từ Excel file', 'Kích hoạt năm học' or 'Xóa năm học' button
- The page /classes/import?schoolYearId=1 does not allow an upload for the Active year

### TC_SPC_68 Import a class file that is not .xlsx

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'danh\_sach\_lop.csv' (CSV text, not Excel) and click 'Kiểm tra Excel file'.

**Expected results**

- Toast 'Vui lòng chọn Excel file (.xlsx).' or the refusal 'Tệp không hợp lệ, không đúng định dạng hoặc vượt quá dung lượng cho phép.'; the file is not read

### TC_SPC_69 Import a class .xlsx file larger than 5 MB

- **Type:** Boundary
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F05\_qua\_5MB.xlsx' (5.5 MB) and click 'Kiểm tra Excel file'.

**Expected results**

- Toast 'Tệp không hợp lệ, không đúng định dạng hoặc vượt quá dung lượng cho phép.' with the detail about the 5 MB limit; the file is not read

### TC_SPC_70 Import a corrupted class .xlsx file

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F03\_hong.xlsx' (a plain text file renamed to .xlsx) and click 'Kiểm tra Excel file'.

**Expected results**

- Toast 'Tệp không hợp lệ, không đúng định dạng hoặc vượt quá dung lượng cho phép. Không đọc được Excel file (.xlsx).' (verified); no preview is shown

### TC_SPC_71 Import a class file without the 'HocSinh' sheet

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F06\_thieu\_trang\_HocSinh.xlsx' that only has the sheet 'Lop' and click 'Kiểm tra Excel file'.

**Expected results**

- Toast with the detail "Excel file thiếu sheet 'HocSinh'."; no preview is shown (a file without 'Lop' gives "Excel file thiếu sheet 'Lop'.")

### TC_SPC_72 Import a class file whose 'Lop' sheet has no 'Grade' column

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F07\_thieu\_cot\_Grade.xlsx' whose sheet 'Lop' only has 'Class name' and 'Homeroom teacher code', then click 'Kiểm tra Excel file'.

**Expected results**

- Toast with the detail 'Sheet Lop thiếu column bắt buộc: Grade.'; no preview is shown

### TC_SPC_73 Import a class file that has headers but no data rows

- **Type:** Boundary
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F15\_rong.xlsx' (sheets Lop and HocSinh with the header row only) and click 'Kiểm tra Excel file'.

**Expected results**

- The preview shows 'Sheet Lop: 0 rows hợp lệ, 0 rows lỗi' and 'Sheet HocSinh: 0 rows hợp lệ, 0 rows lỗi'; the confirm button 'Xác nhận nhập 0 rows' is not usable and nothing is imported

### TC_SPC_74 Import a valid class assignment file into a Draft school year

- **Type:** Normal
- **Pre-conditions:** Draft year 2029-2030 has no classes; HS190–HS194 and GV001 are Active
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2029-2030 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N). (an empty Draft year)
3. Choose 'F01\_hop\_le.xlsx': Lop = 1A (Grade 1, GV001), 1B (1), 2A (2), 5A (5); HocSinh = HS194, HS193 → 1A, HS192 → 1B, HS191 → 2A, HS190 → 5A (students that are Active). Click 'Kiểm tra Excel file'.
4. Check the preview, tick the box 'Tôi đã kiểm tra N cảnh báo ở trên với hồ sơ của trường.' if warnings are shown, then click 'Xác nhận nhập 9 rows'.
5. Go back to /classes and look at the class cards.

**Expected results**

- Preview: 'Sheet Lop: 4 rows hợp lệ, 0 rows lỗi', 'Sheet HocSinh: 5 rows hợp lệ, 0 rows lỗi'; table 'Danh sách lớp sau khi nhập' lists 1A 2/35 with the teacher of GV001, 1B 1/35, 2A 1/35, 5A 1/35, all 'Lớp mới'
- After the confirm the 4 classes exist in the Draft year with the students placed and the homeroom teacher of 1A assigned; all classes are 'Chưa rà soát' ('Đã rà soát 0 / 4 lớp'); audit log action 'Nhập xếp lớp từ tệp'

### TC_SPC_75 Cancel the class import at the preview step

- **Type:** Normal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F01\_hop\_le.xlsx' and click 'Kiểm tra Excel file'.
4. At the preview click 'Hủy'.
5. Check the class list of the school year.

**Expected results**

- The page closes/returns without importing
- The school year still shows its previous classes (nothing is written by a preview)

### TC_SPC_76 Import a class file with the same class name on two rows

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F08\_trung\_ma.xlsx': Lop = 3A (3, GV001), 3A (3), 3B (3), 3C (3). Click 'Kiểm tra Excel file'.

**Expected results**

- Both rows of class 3A are refused with 'Lớp 3A xuất hiện nhiều lần ở sheet Lop (rows 2, 3).'; the title says 'Lỗi ở … rows – chưa có dữ liệu nào được nhập; sửa Excel file rồi nhập lại toàn bộ' and nothing can be confirmed

### TC_SPC_77 Import a class file with the same homeroom teacher code on two classes

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F08\_trung\_ma.xlsx' where GV001 is on 3A and on 3B and click 'Kiểm tra Excel file'.

**Expected results**

- Both rows are refused with 'Mã giáo viên GV001 xuất hiện nhiều lần ở sheet Lop (rows 2, 4).' (one homeroom class per teacher, BR-16)

### TC_SPC_78 Import classes with grade 0 and grade 6 (outside 1–5)

- **Type:** Boundary
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F09\_sai\_khoi.xlsx' with rows 4A (Grade 0) and 4B (Grade 6) and click 'Kiểm tra Excel file'.

**Expected results**

- Both rows are refused: "Khối lớp '0' không hợp lệ: phải là một chữ số từ 1 đến 5." and "Khối lớp '6' không hợp lệ: phải là một chữ số từ 1 đến 5."; they are listed under 'Rows lỗi' with the file download to fix them

### TC_SPC_79 Import classes with grade 1 and grade 5 (lowest and highest valid grade)

- **Type:** Boundary
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F09\_sai\_khoi.xlsx' with rows 1A (Grade 1) and 5A (Grade 5) and click 'Kiểm tra Excel file'.

**Expected results**

- Rows 1A and 5A are valid and appear in 'Danh sách lớp sau khi nhập' ('Sheet Lop: 2 rows hợp lệ, 0 rows lỗi'); both show 0/35 and the warning 'Lớp 1A chưa có học sinh nào.' / 'Lớp 5A chưa có học sinh nào.'

### TC_SPC_80 Import a class with a non-numeric or empty grade

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F09\_sai\_khoi.xlsx' with rows 4C (Grade 'abc') and 4D (Grade empty) and click 'Kiểm tra Excel file'.

**Expected results**

- 4C is refused with "Khối lớp 'abc' không hợp lệ: phải là một chữ số từ 1 đến 5."; 4D is refused with 'Thiếu khối lớp (Grade).'

### TC_SPC_81 Import a class whose name does not match its grade, has a lower-case letter or an HTML tag

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F09\_sai\_khoi.xlsx' with rows 2B (Grade 3), 3c (Grade 3) and '3\<b\>' (Grade 3), then click 'Kiểm tra Excel file'.
4. Open the error list.

**Expected results**

- 2B is refused: the name does not fit 'Khối 3' (message 'Tên lớp '2B' không hợp lệ với Khối 3…')
- 3c is refused with "Tên lớp '3c' phải viết hoa chữ cái phân lớp: 3A." style message (the section letter must be upper case; nothing is corrected silently)
- '3\<b\>' is refused as an invalid class name (no HTML or special characters)

### TC_SPC_82 Import a class with an unknown homeroom teacher code

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content); no staff has code GV999
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F10\_giao\_vien.xlsx' with row 1A (Grade 1, teacher GV999) and a HocSinh row HS194 → 1A, then click 'Kiểm tra Excel file'.

**Expected results**

- Row 1A is refused with 'Không tìm thấy giáo viên có mã nhân viên GV999.'; the HocSinh row that refers to 1A is refused with 'Lớp 1A không hợp lệ ở sheet Lop.'

### TC_SPC_83 Import a class whose homeroom code belongs to a non-teacher account or differs in letter case

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F10\_giao\_vien.xlsx' with rows 2A (teacher = staff code of the Service Staff, e.g. NV001), 4A (teacher = code of the School Board account) and 5A (teacher 'gv001' in lower case), then click 'Kiểm tra Excel file'.

**Expected results**

- 2A and 4A are refused with 'Mã nhân viên NV001 không phải tài khoản Giáo viên.' (and the same for the Board code); 5A is refused with "Mã nhân viên 'gv001' khác chữ hoa, chữ thường với mã trong hồ sơ: GV001." (codes are checked as typed)

### TC_SPC_84 Import a homeroom teacher who already leads another class of the same file's year

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F19\_gv\_trung\_lop.xlsx' whose rows give the same teacher to a new class '3B' and to an existing class of the year that the file keeps; click 'Kiểm tra Excel file'.

**Expected results**

- The conflicting row is refused with 'Giáo viên GV001 đã là giáo viên chủ nhiệm lớp 1A trong năm học này.' (or 'Mã giáo viên GV001 xuất hiện nhiều lần ở sheet Lop (rows …)' when both rows are in the file); nothing can be confirmed

### TC_SPC_85 Import a student code that does not exist

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F11\_hoc\_sinh.xlsx' with a HocSinh row HS999999 → 1A (class 1A exists in sheet Lop) and click 'Kiểm tra Excel file'.

**Expected results**

- The row is refused with 'Không tìm thấy học sinh có mã HS999999.'

### TC_SPC_86 Import a student whose full name does not match the student profile

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F11\_hoc\_sinh.xlsx' with a HocSinh row HS001 \| 'Tên Sai Lệch' \| 1A and click 'Kiểm tra Excel file'.

**Expected results**

- The row is refused with "Họ và tên 'Tên Sai Lệch' không khớp với hồ sơ học sinh HS001 (Hoàng Thị Mai)."

### TC_SPC_87 Import students with a blank full name or a name that differs from the profile only in letter case

- **Type:** Normal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F11\_hoc\_sinh.xlsx' with rows HS002 \| (profile name written in capitals) \| 1A and HS003 \| (empty full name) \| 2A, then click 'Kiểm tra Excel file'.

**Expected results**

- Both rows are accepted ('Sheet HocSinh: 2 rows hợp lệ'): the full name is optional and is only cross-checked, letter case is ignored; classes 1A and 2A show 1/35 each. A student code written in lower case (e.g. 'hs002') is refused with "Mã học sinh 'hs002' khác chữ hoa, chữ thường với mã trong hồ sơ: HS002."

### TC_SPC_88 Import a student code that appears twice in the file

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F08\_trung\_ma.xlsx' with HocSinh rows HS192 → 3C, HS192 → 3C and HS193 → 3C (3C exists in sheet Lop), then click 'Kiểm tra Excel file'.

**Expected results**

- Both HS192 rows are refused with 'Mã học sinh HS192 xuất hiện nhiều lần ở sheet HocSinh (rows 2, 3).' (BR-17); because the import is all or nothing, the HS193 row is not imported either

### TC_SPC_89 Import student rows without student code or without class name

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F11\_hoc\_sinh.xlsx' with a row whose Student code is empty and a row HS185 whose Class name is empty, then click 'Kiểm tra Excel file'.

**Expected results**

- The first row is refused with 'Thiếu mã học sinh (Student code).'; the second with 'Thiếu tên lớp (Class name).'

### TC_SPC_90 Import a student placed in a class that is not in the 'Lop' sheet

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F11\_hoc\_sinh.xlsx' with a HocSinh row HS186 → 4Z (4Z is not in sheet Lop) and click 'Kiểm tra Excel file'.

**Expected results**

- The row is refused with 'Lớp 4Z không có ở sheet Lop.' (a class missing from the file is never created implicitly)

### TC_SPC_91 Import a student placed in a class whose 'Lop' row is invalid

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F21\_mot\_phan.xlsx' with class 2A (teacher GV999, invalid) and a HocSinh row HS193 → 2A, then click 'Kiểm tra Excel file'.

**Expected results**

- The student row is refused with 'Lớp 2A không hợp lệ ở sheet Lop.' (together with the refusal of the class row)

### TC_SPC_153 Import a student placed in a class written in another letter case than in 'Lop'

- **Type:** Abnormal
- **Pre-conditions:** Draft year without classes
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose a file with class '1A' in sheet Lop and a HocSinh row HS194 → '1a', then click 'Kiểm tra Excel file'.

**Expected results**

- The row is refused with "Tên lớp '1a' phải viết đúng như ở sheet Lop."

### TC_SPC_154 Import a student who is not Active

- **Type:** Abnormal
- **Pre-conditions:** An Inactive student exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose a file with class '1A' and a HocSinh row of a student whose status is Inactive or Archived, then click 'Kiểm tra Excel file'.

**Expected results**

- The row is refused with 'Học sinh HSxxx không ở trạng thái đang học.'

### TC_SPC_92 Import 36 students into one class (above the default capacity of 35)

- **Type:** Boundary
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content); 36 Active students exist
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F12\_36\_hoc\_sinh.xlsx': Lop = 3A (Grade 3); HocSinh = 36 Active students → 3A. Click 'Kiểm tra Excel file'.
4. Tick the box 'Tôi đã kiểm tra N cảnh báo ở trên với hồ sơ của trường.'

**Expected results**

- The preview shows the class warning 'Lớp 3A có 36 học sinh, vượt sĩ số tối đa 35.' and 3A '36 / 35'
- 'Xác nhận nhập N rows' is only enabled after the box is ticked (without the tick the server answers 'Vui lòng đánh dấu đã kiểm tra các cảnh báo trước khi nhập.')

### TC_SPC_93 Import exactly 35 students into one class (capacity limit)

- **Type:** Boundary
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F13\_35\_hoc\_sinh.xlsx': Lop = 3A (Grade 3); HocSinh = 35 Active students → 3A. Click 'Kiểm tra Excel file'.

**Expected results**

- The preview shows 3A '35 / 35' and no capacity warning; 'Xác nhận nhập 36 rows' is enabled (age warnings, if any, still need the tick)

### TC_SPC_94 Import a class that has no student

- **Type:** Normal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose a file where class 5A has no row in the HocSinh sheet and click 'Kiểm tra Excel file'.

**Expected results**

- The preview shows the warning 'Lớp 5A chưa có học sinh nào.' and 5A '0 / 35'; after ticking the warning box the class can be imported

### TC_SPC_95 Import a class file in which every row is invalid

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F14\_toan\_dong\_loi.xlsx': Lop = 9X (Grade 9, teacher GV999); HocSinh = NOPE01 → 9X. Click 'Kiểm tra Excel file'.

**Expected results**

- The preview shows 'Sheet Lop: 0 rows hợp lệ, 1 rows lỗi' and 'Sheet HocSinh: 0 rows hợp lệ, 1 rows lỗi' with the reasons; nothing can be confirmed

### TC_SPC_96 Import a class file mixing valid and invalid rows

- **Type:** Abnormal
- **Pre-conditions:** Draft year 2027-2028 exists and has no class (or the class import replaces its content)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2027-2028 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F21\_mot\_phan.xlsx': Lop = 1A (valid), 2A (teacher GV999); HocSinh = HS194 → 1A, NOPE02 → 1A, HS193 → 2A. Click 'Kiểm tra Excel file'.

**Expected results**

- The preview lists the 3 invalid rows with their reasons under 'Lỗi ở 3 rows – chưa có dữ liệu nào được nhập; sửa Excel file rồi nhập lại toàn bộ'; the import is all or nothing, so class 1A and HS194 are not imported either (no 'Xác nhận nhập' button); fix the file and import again

### TC_SPC_155 Re-import a file into a Draft year that already has classes (the file replaces them)

- **Type:** Normal
- **Pre-conditions:** Draft year 2029-2030 already holds classes from TC\_SPC\_74
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2029-2030 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose 'F16\_thay\_the.xlsx': Lop = 1A (Grade 1, GV001), 3B (Grade 3); HocSinh = HS194 → 1A, HS193 → 3B. Click 'Kiểm tra Excel file'.
4. Read the notice and 'Khác biệt so với bản nháp hiện tại', then confirm.

**Expected results**

- Notice 'Năm học đã có dữ liệu xếp lớp. Excel file sẽ thay thế toàn bộ lớp và xếp lớp của bản nháp: lớp không có trong Excel file bị xóa, học sinh không có trong Excel file không còn được xếp lớp, lớp không có mã giáo viên sẽ chưa có giáo viên chủ nhiệm. Kiểm tra các khác biệt dưới đây trước khi xác nhận.'
- 'Khác biệt so với bản nháp hiện tại': Lớp thêm mới / Lớp bị xóa / Học sinh thêm vào lớp / Học sinh chuyển lớp / Học sinh bị gỡ khỏi lớp / Thay đổi giáo viên chủ nhiệm; classes absent from the file are marked 'Sẽ bị xóa', changed classes 'Có thay đổi – cần rà soát lại', unchanged ones 'Không thay đổi'
- After the confirm the draft year contains exactly the classes of the file (1A and 3B), changed classes are 'Chưa rà soát'

### TC_SPC_156 Re-import the same file: nothing changes

- **Type:** Normal
- **Pre-conditions:** A class file was imported before
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year '2029-2030 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
3. Choose the same file as in the previous import and click 'Kiểm tra Excel file'.

**Expected results**

- 'Khác biệt so với bản nháp hiện tại' shows 'không có'/0 for every item and every class is 'Không thay đổi'; reviewed classes stay 'Đã rà soát'

### TC_SPC_157 Re-import a change into a class that was already reviewed

- **Type:** Normal
- **Pre-conditions:** Draft year with imported classes
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose the Draft year '2029-2030' and click 'Đánh dấu đã rà soát' on a class.
3. Open /classes and choose the Draft year '2029-2030 (Bản nháp)'; click 'Nhập xếp lớp từ Excel file' (page /classes/import?schoolYearId=N).
4. Choose a file that moves one student of the reviewed class to another class, check the diff and confirm.

**Expected results**

- Toast 'Đã đánh dấu Lớp X là Đã rà soát.' and the badge 'Đã rà soát' after step 2
- The diff shows 'Học sinh chuyển lớp' and marks both classes 'Có thay đổi – cần rà soát lại'; after the import the changed classes are back to 'Chưa rà soát'

### TC_SPC_102 Activate a school year while classes are not reviewed

- **Type:** Abnormal
- **Pre-conditions:** Draft year with classes that are not reviewed
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Pending (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose the Draft year (banner 'Đã rà soát 0 / N lớp').
3. Click 'Kích hoạt năm học' and confirm 'Kích hoạt' in the dialog.

**Expected results**

- Error 'Không thể kích hoạt năm học: năm học phải ở trạng thái Bản nháp và tất cả các lớp phải được đánh dấu Đã rà soát.' with the detail 'Các lớp chưa được rà soát: …'; the school year stays Draft and the current year is unchanged

### TC_SPC_158 Activate a Draft school year that has no class

- **Type:** Abnormal
- **Pre-conditions:** Draft year without classes
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and choose a Draft year without classes (e.g. '2030-2031').
3. Click 'Kích hoạt năm học' and confirm.

**Expected results**

- Error 'Năm học 2030-2031 chưa có lớp học nào. Vui lòng tạo ít nhất 1 lớp trước khi kích hoạt.'; the year stays Draft

### TC_SPC_159 Mark a class as reviewed and activate the school year

- **Type:** Normal
- **Pre-conditions:** All classes of the Draft year are complete
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose a Draft year whose classes all have teachers and students.
3. Click 'Đánh dấu đã rà soát' on every class card (banner 'Đã rà soát N / N lớp').
4. Click 'Kích hoạt năm học' and confirm 'Kích hoạt'.

**Expected results**

- Toast 'Đã đánh dấu Lớp X là Đã rà soát.' for each class, then toast 'Đã kích hoạt năm học …'; the year becomes 'Hiện tại', the previous Active year is archived, audit log action 'Kích hoạt năm học'

## 6. Update Class Rosters & Publish Placement / Teacher Reviews Roster (TC104)

### TC_SPC_36 Teacher reviews the homeroom class roster

- **Type:** Normal
- **Pre-conditions:** Demo data: teacher1 is homeroom teacher of 1A (2026-2027)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Lớp chủ nhiệm' (/teacher/roster).
3. Open the profile of 'HS001 - Hoàng Thị Mai'.

**Expected results**

- The roster of class 1A shows its students of the current year (26 in the demo data) with code, name, date of birth, gender and guardians; the student profile opens read-only within the teacher's own class scope (BR-07)

## 7. Student Profile Update & Guardian Maintenance (UC-09, UC-10, UC-11, OVR-11) (TC105 - TC119)

### TC_SPC_103 Office Staff edits a student profile

- **Type:** Normal
- **Pre-conditions:** Student HS001 exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. Change 'Họ và tên (\*)' to 'Hoàng Thị Mai Anh' and click 'Lưu thay đổi'.

**Expected results**

- Toast 'Đã cập nhật hồ sơ học sinh thành công!'; the profile and the student list show the new name; audit log action 'Cập nhật hồ sơ học sinh'

### TC_SPC_104 Edit a student profile with an empty full name

- **Type:** Abnormal
- **Pre-conditions:** Student exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. Clear 'Họ và tên (\*)' (or type spaces) and click 'Lưu thay đổi'.

**Expected results**

- The browser blocks the submit with the native message 'Please fill out this field.' on 'Họ và tên'; no request is sent and the profile is unchanged

### TC_SPC_105 Edit a student profile with a date of birth in the future

- **Type:** Boundary
- **Pre-conditions:** Student exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. Set 'Ngày sinh (\*)' to a date 30 days ahead and click 'Lưu thay đổi'.

**Expected results**

- Inline error 'Ngày phải từ 01/01/1920 đến 21/12/2026.' under 'Ngày sinh' and toast 'Vui lòng chọn ngày sinh của học sinh.'; nothing is saved

### TC_SPC_106 Edit a student profile with HTML in the full name

- **Type:** Abnormal
- **Pre-conditions:** Student exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. Enter '\<b\>Zz\</b\>' as 'Họ và tên (\*)' and click 'Lưu thay đổi'.

**Expected results**

- Toast 'Họ và tên học sinh không được chứa thẻ HTML.'; nothing is saved

### TC_SPC_108 Office Staff re-activates an Inactive student

- **Type:** Normal
- **Pre-conditions:** A student whose status can be changed exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. In 'Trạng thái hồ sơ' choose 'Ngừng hoạt động (Inactive)' and click 'Lưu thay đổi'; confirm 'Chuyển trạng thái' in the dialog 'Chuyển trạng thái học sinh'.
4. Click 'Kích hoạt hồ sơ (Active)'.

**Expected results**

- Toast 'Đã kích hoạt hồ sơ học sinh \<name\> (Active)!' and the status returns to 'Đang học (Active)'; audit log action 'Kích hoạt hồ sơ học sinh'

### TC_SPC_109 Office Staff opens the history of a student

- **Type:** Normal
- **Pre-conditions:** Student exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. Scroll to the sections 'Quá trình xếp lớp', 'Đơn từ' and the change history.

**Expected results**

- 'Quá trình xếp lớp' lists the classes with status 'Đang học' / 'Bản nháp' / 'Kết thúc (DD/MM/YYYY)' (or 'Chưa có dữ liệu xếp lớp.'); 'Đơn từ' lists the requests (or 'Chưa có đơn từ nào.'); the history lines show the actor ('bởi …')

### TC_SPC_110 Create a student with a code that was just created

- **Type:** Abnormal
- **Pre-conditions:** HS220 does not exist before the first attempt
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS220', Họ và tên 'Nguyễn Văn An', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456', Mối quan hệ 'Bố', Địa chỉ phụ huynh 'Giống địa chỉ học sinh' and click 'Lưu hồ sơ học sinh' (the student is created).
5. Repeat steps 2–4 with the same code HS220.

**Expected results**

- The second attempt shows the toast 'Mã học sinh đã tồn tại trong hệ thống. Đang chuyển sang màn hình giải quyết trùng lặp.' and the dialog 'Xung đột dữ liệu'; no second record is created

### TC_SPC_111 Office Staff updates the contact details of a guardian

- **Type:** Normal
- **Pre-conditions:** Student HS001 has a guardian
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. In the section 'Người giám hộ' click 'Sửa liên hệ \<name\>' of the guardian.
4. Change 'Nghề nghiệp' to 'Kinh doanh tự do' and click the save button of the guardian form.

**Expected results**

- Toast 'Đã cập nhật thông tin liên hệ người giám hộ!'; the guardian shows the new contact data; audit log action 'Cập nhật liên hệ phụ huynh'

### TC_SPC_112 Update a guardian with a 3-digit phone number

- **Type:** Boundary
- **Pre-conditions:** Student has a guardian
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. In the section 'Người giám hộ' click 'Sửa liên hệ \<name\>' of the guardian.
4. Enter the phone '123' and save.

**Expected results**

- Toast 'Số điện thoại phải gồm đúng 10 chữ số (bắt đầu bằng số 0, ví dụ: 0912345678).'; nothing is saved

### TC_SPC_113 Update a guardian with an invalid e-mail

- **Type:** Abnormal
- **Pre-conditions:** Student has a guardian without account
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. In the section 'Người giám hộ' click 'Sửa liên hệ \<name\>' of the guardian.
4. Enter the e-mail 'khong-hop-le' (a guardian without account) and save.

**Expected results**

- The browser blocks the submit with the native message "Please enter a part following '@'. 'abc@' is incomplete." (the field is type=email); nothing is saved

### TC_SPC_114 Update a guardian with an empty name

- **Type:** Abnormal
- **Pre-conditions:** Student has a guardian
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. In the section 'Người giám hộ' click 'Sửa liên hệ \<name\>' of the guardian.
4. Clear 'Họ và tên \*' (type spaces) and save.

**Expected results**

- The browser blocks the submit with the native message 'Please fill out this field.' on 'Họ và tên \*'; nothing is saved

### TC_SPC_115 Update a guardian with a script tag in the address

- **Type:** Abnormal
- **Pre-conditions:** Student has a guardian
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. In the section 'Người giám hộ' click 'Sửa liên hệ \<name\>' of the guardian.
4. Enter 'Địa chỉ \*' '\<script\>x\</script\>' and save.

**Expected results**

- Toast 'Địa chỉ không được chứa thẻ HTML, ký tự '\<', '\>' hoặc mã kịch bản.'; nothing is saved

### TC_SPC_116 Unlink the primary guardian of an active student

- **Type:** Abnormal
- **Pre-conditions:** Active student with one primary guardian
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. Click 'Gỡ liên kết' (button 'Gỡ liên kết \<name\>') on the only (primary) guardian and confirm.

**Expected results**

- Error 'Không thể gỡ người giám hộ chính của học sinh đang học. Hãy chọn người giám hộ chính khác trước.'; the guardian stays linked

### TC_SPC_117 Search a guardian that does not exist when linking

- **Type:** Abnormal
- **Pre-conditions:** Student exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. In 'Người giám hộ' open the link function, type 'x' (1 character), then type 'zzzzzz' and search; finally try to confirm without choosing a record.

**Expected results**

- 'Nhập ít nhất 2 ký tự để tìm.' for the first search; 'Không tìm thấy hồ sơ phù hợp.' for 'zzzzzz'; confirming without a choice gives toast 'Vui lòng chọn một hồ sơ người giám hộ.'

### TC_SPC_118 Link a second guardian to a student that already has one (OVR-37)

- **Type:** Boundary
- **Pre-conditions:** Student has one guardian
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Hồ sơ học sinh' (/students), search 'HS001' and click 'Xem chi tiết hồ sơ' to open the modal 'Hồ sơ học sinh'.
3. In 'Người giám hộ' add a second guardian (Họ tên \*, Số điện thoại or Email, Địa chỉ \*, 'Quan hệ với học sinh') and save.

**Expected results**

- Per OVR-37 there is no maximum number of guardians: the second guardian is linked and listed. Current app (OVR-37 not built yet): refused with 'Mỗi học sinh chỉ được liên kết tối đa 1 người giám hộ.'

## 8. Class Maintenance & Capacity Rule BR-15 (26-39) (UC-07) (TC120 - TC132)

### TC_SPC_119 Create a class with capacity 25 (rule: 26–39)

- **Type:** Boundary
- **Pre-conditions:** A Draft school year exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28); round 3 Passed (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose the Draft year '2027-2028' and click '+ Thêm lớp học' (dialog 'Thêm lớp học đơn lẻ').
3. Choose Khối lớp '1', enter Tên lớp '1Z' and Sĩ số tối đa '25', then click 'Tạo lớp học'.

**Expected results**

- Toast/inline error 'Sĩ số mỗi lớp phải từ 26 đến 39 học sinh.'; no class is created

### TC_SPC_120 Create a class with capacity 26 (lowest valid)

- **Type:** Boundary
- **Pre-conditions:** A Draft school year exists; class 1Z does not exist
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose the Draft year '2027-2028' and click '+ Thêm lớp học' (dialog 'Thêm lớp học đơn lẻ').
3. Choose Khối lớp '1', enter Tên lớp '1Z' and Sĩ số tối đa '26', then click 'Tạo lớp học'.

**Expected results**

- Toast 'Đã tạo lớp '1Z' thành công!'; the card 'Lớp 1Z' shows 'Sĩ số: 0 / 26 em'; audit log action 'Tạo lớp học mới'

### TC_SPC_121 Create a class with capacity 40 (rule: 26–39)

- **Type:** Boundary
- **Pre-conditions:** A Draft school year exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28); round 3 Passed (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose the Draft year '2027-2028' and click '+ Thêm lớp học' (dialog 'Thêm lớp học đơn lẻ').
3. Choose Khối lớp '1', enter Tên lớp '1Y' and Sĩ số tối đa '40', then click 'Tạo lớp học'.

**Expected results**

- Toast/inline error 'Sĩ số mỗi lớp phải từ 26 đến 39 học sinh.'; no class is created

### TC_SPC_122 Update a class to capacity 24

- **Type:** Boundary
- **Pre-conditions:** Test class exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28); round 3 Passed (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose the Draft year and use a class with fewer than 24 students (e.g. the empty class 1Z).
3. On the card of the class click 'Sửa' (dialog 'Sửa lớp', label 'Sĩ số tối đa (25–40)'). Enter 24 and click 'Lưu thay đổi'.

**Expected results**

- The browser blocks the submit with 'Value must be greater than or equal to 25.' (the field is min 25 / max 40, label 'Sĩ số tối đa (25–40)'); nothing is saved. Capacity 25 and 40 pass this check and are refused by the server with 'Sĩ số mỗi lớp phải từ 26 đến 39 học sinh.' (see TC\_SPC\_119/121)

### TC_SPC_123 Update a class to capacity 41

- **Type:** Boundary
- **Pre-conditions:** Test class exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28); round 3 Passed (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose the Draft year and use the test class 1Z.
3. On the card of the class click 'Sửa' (dialog 'Sửa lớp', label 'Sĩ số tối đa (25–40)'). Enter 41 and click 'Lưu thay đổi'.

**Expected results**

- The browser blocks the submit with 'Value must be less than or equal to 40.'; nothing is saved

### TC_SPC_124 Update a class to capacity 39 (highest valid)

- **Type:** Boundary
- **Pre-conditions:** Test class exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose the Draft year and use the test class 1Z.
3. On the card of the class click 'Sửa' (dialog 'Sửa lớp', label 'Sĩ số tối đa (25–40)'). Enter 39 and click 'Lưu thay đổi'.

**Expected results**

- Toast 'Đã cập nhật Lớp 1Z thành công!'; the card shows 'Sĩ số: 0 / 39 em'; audit log action 'Cập nhật thông tin lớp'

### TC_SPC_125 Create a class with HTML in the name

- **Type:** Abnormal
- **Pre-conditions:** A Draft school year exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose the Draft year '2027-2028' and click '+ Thêm lớp học' (dialog 'Thêm lớp học đơn lẻ').
3. Choose Khối lớp '1', enter Tên lớp '\<b\>1Z\</b\>' and Sĩ số tối đa '35', then click 'Tạo lớp học'.

**Expected results**

- Error 'Tên lớp học không được chứa thẻ HTML hoặc ký tự đặc biệt!'; no class is created

### TC_SPC_160 Create a class with an empty name

- **Type:** Abnormal
- **Pre-conditions:** Draft year exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose the Draft year '2027-2028' and click '+ Thêm lớp học' (dialog 'Thêm lớp học đơn lẻ').
3. Choose Khối lớp '1', leave Tên lớp empty and click 'Tạo lớp học'.

**Expected results**

- Error 'Vui lòng nhập tên lớp học (Ví dụ: 4D)!'; no class is created

### TC_SPC_161 Create a class whose name does not match the grade

- **Type:** Abnormal
- **Pre-conditions:** Draft year exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose the Draft year '2027-2028' and click '+ Thêm lớp học' (dialog 'Thêm lớp học đơn lẻ').
3. Choose Khối lớp '1', enter Tên lớp '2B' and Sĩ số tối đa '35', then click 'Tạo lớp học'.

**Expected results**

- Error "Tên lớp '2B' không khớp với Khối 1. Quy tắc đặt tên: Khối (1) + 1 chữ cái phân lớp …"; no class is created

### TC_SPC_162 Create a class that already exists in the school year

- **Type:** Abnormal
- **Pre-conditions:** Class 1Z exists in the Draft year
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose the Draft year '2027-2028' and click '+ Thêm lớp học' (dialog 'Thêm lớp học đơn lẻ').
3. Create class '1Z' (capacity 35), then repeat with Tên lớp '1Z'.

**Expected results**

- Error 'Lớp 1Z đã tồn tại trong năm học 2027-2028.'; only one class 1Z exists

### TC_SPC_163 Reduce the capacity of a class below its current number of students

- **Type:** Boundary
- **Pre-conditions:** A class with students exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, choose a class with 26 students and click 'Sửa'.
3. Enter Sĩ số tối đa '26' (equal) and save, then try with a value below the number of students (e.g. a class with 30 students and capacity 29).

**Expected results**

- Capacity equal to the roster size is accepted; a capacity below the current number gives 'Không thể giảm sĩ số tối đa (29) nhỏ hơn số học sinh hiện tại (30).'

### TC_SPC_164 Delete a class that still has students or a homeroom teacher

- **Type:** Abnormal
- **Pre-conditions:** Classes with students / teacher exist
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes and find a class with students (e.g. '1A') and a class with a homeroom teacher but no students.

**Expected results**

- Delete tooltip 'Không thể xóa vì lớp đang có N học sinh' / 'Vui lòng gỡ GVCN trước khi xóa lớp'; the delete is refused with 'Không thể xóa lớp học vì lớp đang có N học sinh. Chỉ có thể xóa lớp học khi sĩ số bằng 0.' / 'Không thể xóa lớp học vì lớp đang có Giáo viên chủ nhiệm phân công. Vui lòng gỡ GVCN trước khi xóa lớp.'

### TC_SPC_165 Remove students from a class

- **Type:** Normal
- **Pre-conditions:** A class with students exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /classes, click 'Chi tiết lớp' of a class, tick one or more students and click 'Gỡ N học sinh đã chọn', confirm 'Gỡ khỏi lớp'.

**Expected results**

- Toast 'Đã gỡ thành công N học sinh khỏi lớp!' (for one student 'Đã gỡ học sinh khỏi lớp!'); the roster and the class size shrink; the students appear in the unplaced list; audit log action 'Rút học sinh khỏi lớp'

## 9. Import Template Changes (OVR-11, OVR-15, OVR-18) (TC133 - TC136)

### TC_SPC_129 Import a student file whose header columns are swapped

- **Type:** Abnormal
- **Pre-conditions:** Template downloaded
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Prepare a file from the template in which the header cells 'Họ và tên (\*)' and 'Mã học sinh (\*)' are swapped.
3. Open /students and click 'Nhập Excel'; in the dialog 'Nhập danh sách học sinh từ Excel' choose the mode 'Chỉ thêm mới'.
4. Select the file.

**Expected results**

- The file is refused with a message that names the column and the expected header ("Column A là 'Họ và tên (\*)', nhưng theo mẫu column này phải là 'Mã học sinh (\*)' …: các column bị đổi thứ tự.") and 'Excel file không đúng Mẫu Excel: …'; no row is read

### TC_SPC_130 Create a student without any guardian phone or e-mail

- **Type:** Abnormal
- **Pre-conditions:** Student code HS210 does not exist
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS210', Họ và tên 'Nguyễn Văn An', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Địa chỉ phụ huynh 'Hà Nội' and leave Số điện thoại liên hệ and Email phụ huynh empty.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- Toast 'Vui lòng nhập SĐT hoặc Email của phụ huynh (ít nhất một).' (field labels 'SĐT hoặc Email \*'); no record is created

### TC_SPC_145 Create a student with the guardian address left blank

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS211', Họ và tên 'Nguyễn Văn An', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Số điện thoại liên hệ '0905123456' and type only spaces in Địa chỉ phụ huynh.
5. Click 'Lưu hồ sơ học sinh'.
6. Clear the field and click the button 'Giống địa chỉ học sinh' after filling Địa chỉ thường trú of the student.

**Expected results**

- First save: toast 'Vui lòng nhập Địa chỉ của phụ huynh.'; no record is created. The button copies the student's address into the guardian address field

### TC_SPC_146 Create a student with an invalid guardian e-mail

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Hồ sơ học sinh' (/students) and click 'Thêm học sinh mới'.
3. Enter Mã học sinh 'HS212', Họ và tên 'Nguyễn Văn An', Ngày sinh '20/05/2019' (DD/MM/YYYY), Giới tính 'Nam' (the form has no class field).
4. Enter Họ tên phụ huynh 'Nguyễn Văn Tâm', Email phụ huynh 'tam.nguyen@', Địa chỉ phụ huynh 'Hà Nội'.
5. Click 'Lưu hồ sơ học sinh'.

**Expected results**

- The browser blocks the submit with its native e-mail format message (the field is type=email); no request is sent and no record is created
