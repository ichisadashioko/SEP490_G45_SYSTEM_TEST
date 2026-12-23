# Attendance Workflow

60 test cases. Validate the Daily Attendance Tracking workflow (SRS 1.2.2) end-to-end: teacher opens the class roster and records morning/afternoon attendance (remark ≤ 500 characters, excused absence rules), past-day supplement and single-record adjustment with a reason (5–500 characters), absences are followed up with a contact note (no automatic parent alert), the day-boarding manifest is adjusted before the meal cutoff, Service Staff receives the finalized daily headcount, the class summary matrix (≤ 31 days) and the parent daily attendance journal. Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Verify In-class Attendance & Open Class Roster (TC01 - TC02)

### TC_ATT_01 Teacher opens the attendance screen and sees assigned classes

- **Type:** Normal
- **Pre-conditions:** Today is a school day; demo data: teacher1 is homeroom teacher of 1A
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-09); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Điểm danh & Chuyên cần' (/teacher/attendance).
3. Open the 'LỚP HỌC' dropdown; keep 'NGÀY ĐIỂM DANH' = today and 'BUỔI HỌC' = 'Buổi sáng'.

**Expected results**

- The dropdown lists only the classes assigned to teacher1 (homeroom 1A, marked '· Chủ nhiệm'); the roster of 1A loads its students (26 in the demo data) with status 'Chưa điểm danh' (BR-07)

### TC_ATT_02 Teacher with no assigned class opens attendance

- **Type:** Abnormal
- **Pre-conditions:** A Teacher account without a class exists
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-09); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Create a Teacher account without a homeroom class (Admin \> 'Quản lý tài khoản').
3. Login as that teacher and open /teacher/attendance.

**Expected results**

- Message 'Không có lớp được phân công' is shown; no roster is loaded

## 2. Record Attendance Status Directly & Update Master Attendance Register (TC03 - TC10)

### TC_ATT_03 Record full-present morning attendance

- **Type:** Normal
- **Pre-conditions:** 1A not yet recorded today
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-09); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Điểm danh & Chuyên cần' (/teacher/attendance), choose class '1A', 'NGÀY ĐIỂM DANH' = today, 'BUỔI HỌC' = 'Buổi sáng'.
3. Click 'Đánh dấu 'Có mặt' cho tất cả học sinh chưa điểm danh'.
4. Click 'Lưu điểm danh', then 'Lưu' in the dialog 'Xác nhận lưu điểm danh'.

**Expected results**

- Dialog 'Xác nhận lưu điểm danh' ('Bạn có chắc chắn muốn thực hiện thao tác này?') with 'Lần lưu này không thay đổi suất ăn nào.'
- Toast 'Đã lưu điểm danh.'; the panel 'Kết quả lưu điểm danh gần nhất' shows 'Đã trừ 0 suất ăn do vắng có phép' and 'Khôi phục 0 suất ăn'
- Summary bar: every student 'Có mặt', 'Chưa điểm danh' = 0; one attendance record per student saved for (date, Morning) with the recorder teacher1

### TC_ATT_04 Record mixed statuses with remarks

- **Type:** Normal
- **Pre-conditions:** 1A roster loaded
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Điểm danh & Chuyên cần' (/teacher/attendance), choose class '1A', 'NGÀY ĐIỂM DANH' = today, 'BUỔI HỌC' = 'Buổi sáng'.
3. Set the first student = 'Đi muộn' with Ghi chú 'Đến muộn 10 phút do trời mưa'; set the second student = 'Vắng K.phép' with Ghi chú 'Không liên lạc được phụ huynh'.
4. Click 'Đánh dấu 'Có mặt' cho tất cả học sinh chưa điểm danh'.
5. Click 'Lưu điểm danh', then 'Lưu' in the dialog 'Xác nhận lưu điểm danh'.

**Expected results**

- Toast 'Đã lưu điểm danh.'; summary bar: Đi muộn 1, Vắng không phép 1, all others Có mặt
- No notification is sent to the parents (OVR-10: recording attendance never notifies parents); the panel 'Kết quả lưu điểm danh gần nhất' shows 'Đã trừ 0 suất ăn do vắng có phép' because an unexcused absence does not cancel the meal

### TC_ATT_05 Save attendance while some students are not marked

- **Type:** Abnormal
- **Pre-conditions:** 1A roster loaded
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Điểm danh & Chuyên cần' (/teacher/attendance), choose class '1A', 'NGÀY ĐIỂM DANH' = today, 'BUỔI HỌC' = 'Buổi sáng'.
3. Mark all students except two, leave those two on 'Chưa điểm danh'.
4. Click 'Lưu điểm danh'.

**Expected results**

- Toast 'Còn 2 học sinh chưa điểm danh.'; the confirm dialog does not open and nothing is saved

### TC_ATT_06 Save a remark of exactly 500 characters

- **Type:** Boundary
- **Pre-conditions:** Remark length limit 500
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Điểm danh & Chuyên cần' (/teacher/attendance), choose class '1A', 'NGÀY ĐIỂM DANH' = today, 'BUỔI HỌC' = 'Buổi sáng'.
3. For one student enter a 500-character remark ('a' × 500); mark everyone (Click 'Đánh dấu 'Có mặt' cho tất cả học sinh chưa điểm danh').
4. Click 'Lưu điểm danh', then 'Lưu' in the dialog 'Xác nhận lưu điểm danh'.

**Expected results**

- Toast 'Đã lưu điểm danh.'; the remark is stored in full (500 characters)

### TC_ATT_07 Save a remark of 501 characters (above the limit)

- **Type:** Boundary
- **Pre-conditions:** 1A roster loaded
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Điểm danh & Chuyên cần' (/teacher/attendance), choose class '1A', 'NGÀY ĐIỂM DANH' = today, 'BUỔI HỌC' = 'Buổi sáng'.
3. For one student enter a 501-character remark ('a' × 501); mark everyone.
4. Click 'Lưu điểm danh', then 'Lưu' in the dialog 'Xác nhận lưu điểm danh'.

**Expected results**

- Error 'Ghi chú không được vượt quá 500 ký tự.'; nothing is saved (the field may also stop typing at 500)

### TC_ATT_08 Record afternoon attendance separately from morning

- **Type:** Normal
- **Pre-conditions:** Morning already recorded
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/attendance, class '1A', today, 'BUỔI HỌC' = 'Buổi chiều'.
3. Mark one student = 'Vắng K.phép', the others 'Có mặt'.
4. Click 'Lưu điểm danh', then 'Lưu' in the dialog 'Xác nhận lưu điểm danh'.

**Expected results**

- Toast 'Đã lưu điểm danh.'; afternoon records are saved independently of the morning session (one record per student/date/session); lunch registrations are NOT changed by afternoon attendance (the panel shows 'Đã trừ 0 suất ăn do vắng có phép')

### TC_ATT_09 Record attendance for a future date

- **Type:** Abnormal
- **Pre-conditions:** Date = tomorrow
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open class '1A' and set 'NGÀY ĐIỂM DANH' = tomorrow.
3. Try to mark and save.

**Expected results**

- Banner 'Chưa thể điểm danh cho ngày trong tương lai.'; controls are disabled; the server refuses a direct call with 'Không thể điểm danh cho ngày tương lai.'

### TC_ATT_10 Record attendance on a non-school day

- **Type:** Abnormal
- **Pre-conditions:** Date is weekend
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open class '1A' and set 'NGÀY ĐIỂM DANH' = a Saturday or Sunday (e.g. the next Saturday that is in the past).

**Expected results**

- Banner 'Ngày đã chọn không phải ngày học.'; controls are disabled; the server answers the same text

## 3. Absence Detected & Real-time Absence Alert to Parent (TC11)

### TC_ATT_13 Approved leave pre-fills 'Vắng có phép' on the roster; a waiting request pre-fills 'Vắng không phép'

- **Type:** Normal
- **Pre-conditions:** Leave requests for today exist (OVR-74)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. As Parent (parent1@gmail.com) send a leave request for HS001 for today (Đơn xin nghỉ học) and, as the homeroom Teacher or the Board, approve a second child's request for today.
3. Open the attendance sheet of the class, today, 'Buổi sáng'.
4. Click the leave badge of each child.

**Expected results**

- The child with an approved request is pre-selected 'Vắng có phép' with the remark naming the request; the badge reads 'Phụ huynh xin nghỉ – Đã duyệt'
- The child with a waiting request is pre-selected 'Vắng không phép' (badge '… – Chưa xem xét' / 'Chờ BGH duyệt'), a rejected one 'Đơn không duyệt'
- The badge is a button that opens the request on the same page (dates, session, reason, lunch, review notes); no attendance record exists before the Teacher saves (BR-26); on the day the Teacher may still mark the child 'Có mặt'

## 4. Deduct Absent Students from Day Boarding Manifest (TC12 - TC14)

### TC_ATT_14 Unexcused absence does not cancel the meal

- **Type:** Normal
- **Pre-conditions:** Before the lunch cutoff; a student has an active lunch registration
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Pre-condition: a student has an active lunch registration today and no leave request.
3. Open 'Giáo viên chủ nhiệm' \> 'Điểm danh & Chuyên cần' (/teacher/attendance), choose class '1A', 'NGÀY ĐIỂM DANH' = today, 'BUỔI HỌC' = 'Buổi sáng'. Mark that student 'Vắng K.phép', the others 'Có mặt'.
4. Click 'Lưu điểm danh', then 'Lưu' in the dialog 'Xác nhận lưu điểm danh'.
5. Login as kitchen1 and open 'Báo cáo suất ăn Bếp' \> 'Danh sách nhận suất' (/service/headcount?tab=students) for today.

**Expected results**

- The panel 'Kết quả lưu điểm danh gần nhất' shows 'Đã trừ 0 suất ăn do vắng có phép'; the student's lunch stays 'Đang còn hiệu lực (Thực ăn)' (only an excused absence cancels the meal, the kitchen still cooks for an unexcused absence)

### TC_ATT_15 Excused absence before the cutoff cancels the meal

- **Type:** Normal
- **Pre-conditions:** Before the lunch cutoff (default 08:15)
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Pre-condition: a student has an active lunch registration today and no approved leave.
3. Open 'Giáo viên chủ nhiệm' \> 'Điểm danh & Chuyên cần' (/teacher/attendance), choose class '1A', 'NGÀY ĐIỂM DANH' = today, 'BUỔI HỌC' = 'Buổi sáng'. Mark that student 'Vắng có phép' with the remark 'Xin phép ngoài hệ thống' (at least 5 characters when no approved request exists), the others 'Có mặt'.
4. Click 'Lưu điểm danh' and read the dialog 'Xác nhận lưu điểm danh', then confirm 'Lưu'.
5. Open /service/headcount?tab=students as kitchen1.

**Expected results**

- The dialog lists under 'Suất ăn bán trú:' 'Hủy suất ăn hôm nay của 1 học sinh vắng có phép mới (chỉ khi còn trước giờ chốt suất ăn; sau giờ chốt, suất ăn vẫn giữ).'
- The panel shows 'Đã trừ 1 suất ăn do vắng có phép'; the student's lunch is 'Đã hủy trong ngày' with the reason 'Vắng (có phép) – điểm danh dd/MM'
- Without the remark the save is refused: 'Học sinh \<code\>: vắng có phép chưa có đơn duyệt trên hệ thống cần nhập ghi chú tối thiểu 5 ký tự (ví dụ: Xin phép ngoài hệ thống).'

### TC_ATT_16 No absence keeps the full boarding manifest

- **Type:** Normal
- **Pre-conditions:** Before 08:15
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Điểm danh & Chuyên cần' (/teacher/attendance), choose class '1A', 'NGÀY ĐIỂM DANH' = today, 'BUỔI HỌC' = 'Buổi sáng'. Record 1A morning with all 'Có mặt' before the cutoff.
3. Login as kitchen1 and check 1A on 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary).

**Expected results**

- 1A 'Thực ăn' equals 'Đăng ký' for the class (no deduction; the save dialog said 'Lần lưu này không thay đổi suất ăn nào.')

## 5. Receive Finalized Daily Meal Headcount (Service Staff) (TC15 - TC17)

### TC_ATT_17 Service Staff sees the headcount after attendance deductions

- **Type:** Normal
- **Pre-conditions:** Attendance recorded
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary) for today.
3. Compare the row of class 1A with the registrations of 1A.

**Expected results**

- Row 1A: 'Đăng ký' = active registrations before cancellations, 'Đã hủy' includes the cancellations made by leave requests and excused absences, 'Thực ăn' = 'Đăng ký' − 'Đã hủy'; the total of 'Thực ăn' over all classes is the number of meals to cook (BR-32)

### TC_ATT_18 Service Staff finalizes (locks) the daily meal list

- **Type:** Normal
- **Pre-conditions:** Today is a serving day
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /service/headcount?tab=summary for today (a serving day) and click 'Chốt Suất (08:15)'.
3. In the dialog 'Chốt số liệu Bán trú lúc 08:15' enter the note 'Chốt suất ngày, đủ suất lớp 1A' and click 'Xác nhận chốt số liệu'.

**Expected results**

- Toast 'Đã chốt số liệu suất ăn gửi nhà bếp thành công (Mốc 08:15)!'; the button becomes 'Đã chốt suất (08:15) • \<name\>' and the day is locked ('Bảng số liệu đã được chốt và gửi sang nhà bếp')

### TC_ATT_19 Attendance change after the day is locked does not alter meals

- **Type:** Boundary
- **Pre-conditions:** Meal day locked
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Pre-condition: today's meal list is locked by the kitchen.
3. Open class '1A' today, change one student to 'Vắng K.phép' (or 'Vắng có phép') and save.

**Expected results**

- Attendance is saved; no lunch is cancelled or restored because the kitchen already locked the day (the server warns 'Bếp đã chốt suất lúc 08:15, không tự động hủy suất ăn.' / 'Sổ bếp đã khóa, không tự động hủy suất ăn.')

## 6. Attendance Edit Lock, Past-day Supplement, Correction & Review (Class Matrix, Parent View) (TC18 - TC27)

### TC_ATT_20 Teacher tries to edit attendance of a past day

- **Type:** Abnormal
- **Pre-conditions:** Yesterday recorded
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open class '1A' with 'NGÀY ĐIỂM DANH' = yesterday (school day, already recorded).

**Expected results**

- The sheet is read-only for the Teacher (past day is locked): 'Bản ghi điểm danh đã bị khóa. Vui lòng liên hệ Giáo vụ nếu cần điều chỉnh.' (BR-21, BR-22); the Teacher can ask the Office to unlock the sheet ('Yêu cầu Giáo vụ điểm danh lại')

### TC_ATT_21 Adjust a single attendance record of today with a reason after submission

- **Type:** Normal
- **Pre-conditions:** 1A submitted today; one student is marked 'Vắng không phép'
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Theo dõi chuyên cần' (/teacher/attendance), class '1A', today (already submitted by the Teacher); Click 'Sửa' on the student's row (dialog 'Điều Chỉnh Bản Ghi Điểm Danh').
3. Change 'Điều chỉnh trạng thái của \<name\>' from 'Vắng không phép' to 'Có mặt' and enter the reason 'Giáo viên chấm nhầm dòng học sinh' in 'Lý do điều chỉnh'.
4. Click 'Lưu điều chỉnh'.

**Expected results**

- Toast 'Đã điều chỉnh bản ghi điểm danh thành công.'; the record changes to 'Có mặt' and the counters update; the change is stored with the reason (audit log 'Điều chỉnh điểm danh', BR-45)

### TC_ATT_22 Adjust a single attendance record without a reason

- **Type:** Abnormal
- **Pre-conditions:** 1A submitted today (the student is 'Có mặt')
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/attendance, class '1A', today (already submitted); Click 'Sửa' on the student's row (dialog 'Điều Chỉnh Bản Ghi Điểm Danh').
3. Change the status to 'Đi muộn' and leave 'Lý do điều chỉnh' empty.
4. Click 'Lưu điều chỉnh'.

**Expected results**

- Toast 'Vui lòng nhập lý do điều chỉnh từ 5 đến 500 ký tự.'; the record is unchanged

### TC_ATT_23 Adjust a record without changing anything

- **Type:** Abnormal
- **Pre-conditions:** 1A submitted today (the student is 'Có mặt')
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/attendance, class '1A', today; Click 'Sửa' on the student's row (dialog 'Điều Chỉnh Bản Ghi Điểm Danh').
3. Keep the same status and remark, enter the reason 'Kiểm tra lại sổ giấy' and click 'Lưu điều chỉnh'.

**Expected results**

- Error 'Không có thay đổi nào để cập nhật.'; the record is unchanged

### TC_ATT_24 Teacher opens the class attendance summary matrix tab

- **Type:** Normal
- **Pre-conditions:** 1A has attendance data this month
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/attendance, class '1A' and switch the view 'Chế độ xem điểm danh' from 'Hằng Ngày' to the summary tab 'Tổng hợp chuyên cần'.
3. Select 'Từ ngày' = first day of this month and 'Đến ngày' = today (at most 31 days in the daily matrix mode).

**Expected results**

- Cards 'SỐ NGÀY HỌC', 'TỈ LỆ CHUYÊN CẦN', 'KHOẢNG THỜI GIAN' and 'Tổng lượt điểm danh' are shown
- Table columns 'Học sinh', 'Có mặt', 'Đi muộn', 'Vắng có phép', 'Vắng K.phép', 'Chưa ĐD', 'Tỉ lệ', 'Chi tiết' with one row per student; a range of more than 31 days in the daily matrix gives 'Chế độ ma trận theo ngày hỗ trợ tối đa 31 ngày. Vui lòng thu hẹp khoảng thời gian.'

### TC_ATT_25 Search a student by name or code on the attendance roster

- **Type:** Normal
- **Pre-conditions:** 1A summary loaded
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/attendance, class '1A', summary tab 'Tổng hợp chuyên cần'.
3. Enter a student code (e.g. 'HS023') in 'Tìm tên hoặc mã HS...'.

**Expected results**

- Only the row of that student is displayed; clearing the box restores the full roster

### TC_ATT_66 Teacher opens the parents' contact dialog from the attendance sheet

- **Type:** Normal
- **Pre-conditions:** Class 1A has students with guardians
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/attendance, class '1A', today.
3. Click the name (or code or avatar) of a student.

**Expected results**

- The dialog 'Liên hệ phụ huynh: \<name\>' shows the class, date of birth, gender and the special-support note, then each guardian (primary first) with the relationship, phone buttons and e-mail, and the button 'Xem hồ sơ học sinh' that opens /teacher/roster?studentId=…

### TC_ATT_67 Unsaved attendance choices are restored after a reload

- **Type:** Normal
- **Pre-conditions:** 1A not saved today
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /teacher/attendance, class '1A', today, change the status of two students without saving.
3. Reload the page (or go to another page and come back).

**Expected results**

- The notice 'Đã khôi phục điểm danh chưa lưu của 2 học sinh. Kiểm tra lại rồi bấm Lưu.' is shown and the two choices are restored (the draft is kept in the browser for 12 hours and removed after a save); the save state reads 'Chưa lưu thay đổi' until the sheet is saved

### TC_ATT_26 Parent reviews the child's monthly attendance

- **Type:** Normal
- **Pre-conditions:** parent1 linked to HS001
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open 'Chuyên cần của con' (/parent/attendance), child HS001, 'Chọn Tháng' = current month.

**Expected results**

- Calendar shows HS001 statuses per day using the legend 'Có mặt', 'Đi muộn', 'Vắng có phép', 'Vắng không phép', 'Chưa có dữ liệu / Ngày nghỉ'
- Section 'Nhật ký chuyên cần từng ngày' lists each day with columns 'Buổi sáng', 'Buổi chiều', 'Đơn nghỉ', 'Ghi chú'
- Only the linked child's data is shown (BR-06)

### TC_ATT_27 Parent opens the daily attendance journal of the child

- **Type:** Normal
- **Pre-conditions:** parent1 linked to HS001
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123).
2. Open 'Chuyên cần của con' (/parent/attendance), child HS001, month = November 2026.
3. Scroll to the end of the page and click a day (e.g. 13) looking for 'Nhật ký chuyên cần từng ngày'.
4. Open 'Chuyên cần của con' (/parent/attendance), child HS001, 'Chọn Tháng' = current month.
5. Scroll to 'Nhật ký chuyên cần từng ngày'.

**Expected results**

- Each recorded day shows morning / afternoon status, the leave request code in 'Đơn nghỉ' and the teacher remark in 'Ghi chú'

## 7. Absence Contact Notes (OVR-10, UC-23) (TC28 - TC41)

### TC_ATT_28 Office Staff records a contact note for an absent student

- **Type:** Normal
- **Pre-conditions:** An unexcused absence without a contact note exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Theo dõi chuyên cần', open the list of unexcused absences without a contact note (panel of follow-up) and choose an absence of a student (e.g. HS094).
3. Open 'Liên hệ' and add a note: hình thức 'Điện thoại', kết quả liên hệ one of the listed outcomes, thời điểm liên hệ now, nội dung 'Đã gọi cho phụ huynh, cháu ốm'.

**Expected results**

- Toast 'Đã lưu ghi chú liên hệ gia đình.' and the note appears on the record (parents' phone buttons are shown above the notes)

### TC_ATT_29 Contact note with a contact time in the future

- **Type:** Boundary
- **Pre-conditions:** Absence record exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. In the contact-note dialog set the contact time two days ahead and save.

**Expected results**

- Error 'Thời điểm liên hệ không được ở trong tương lai.' (compared with the school clock, 5 minutes tolerance); a contact time more than 7 days before the absence gives 'Thời điểm liên hệ không được trước ngày vắng học quá 7 ngày.'

### TC_ATT_30 Contact note with an empty content

- **Type:** Abnormal
- **Pre-conditions:** Absence record exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. In the contact-note dialog leave the content empty and save.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.' and the note is not saved (the content box is empty)

### TC_ATT_31 Contact note with a 501-character content

- **Type:** Boundary
- **Pre-conditions:** Absence record exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. In the contact-note dialog enter a 501-character content and save.

**Expected results**

- Toast 'Nội dung ghi chú không được vượt quá 500 ký tự.' and the note is not saved

### TC_ATT_32 Contact note containing a script tag

- **Type:** Abnormal
- **Pre-conditions:** Absence record exists
- **Results in the workbook:** round 1 Failed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. In the contact-note dialog enter the content '\<script\>alert(1)\</script\>' and save.

**Expected results**

- Toast 'Đã lưu ghi chú liên hệ gia đình.'; the content is stored and shown as plain text '\<script\>alert(1)\</script\>' (never executed, nothing runs in the page)

### TC_ATT_33 Contact note without a contact channel

- **Type:** Abnormal
- **Pre-conditions:** Absence record exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. In the contact-note dialog leave the contact channel (hình thức liên hệ) unselected and save.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.' and the note is not saved (the channel box stays '-- Chọn --')

### TC_ATT_68 Contact note without a contact outcome

- **Type:** Abnormal
- **Pre-conditions:** An unexcused absence exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. In the contact-note dialog choose the channel but leave the outcome (kết quả liên hệ) unselected and save.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.' and the note is not saved (the outcome box stays '-- Chọn --')

### TC_ATT_35 Office Staff marks a contact note as no longer valid

- **Type:** Normal
- **Pre-conditions:** A valid note exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. On the note choose 'Đánh dấu không còn hiệu lực' and enter a reason of 5–500 characters.

**Expected results**

- Toast 'Đã đánh dấu ghi chú không còn hiệu lực.'; the note shows the badge 'Không còn hiệu lực', is struck through and shows who marked it, when, and the reason; it stays in the history

### TC_ATT_36 Supersede reason shorter than 5 characters

- **Type:** Boundary
- **Pre-conditions:** A valid note exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Enter the reason 'abc' when marking a note as no longer valid.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.' (the reason must have 5-500 characters) and the note stays valid

### TC_ATT_37 Supersede reason of 501 characters

- **Type:** Boundary
- **Pre-conditions:** A valid note exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Enter a reason of 501 characters when marking a note as no longer valid.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.' (the reason must have 5-500 characters) and the note stays valid

### TC_ATT_38 Supersede reason left empty

- **Type:** Abnormal
- **Pre-conditions:** A valid note exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Leave the reason empty when marking a note as no longer valid.

**Expected results**

- Toast 'Vui lòng kiểm tra và nhập đầy đủ thông tin hợp lệ.' (the reason must have 5-500 characters) and the note stays valid

### TC_ATT_39 Mark an already superseded note again

- **Type:** Abnormal
- **Pre-conditions:** A superseded note exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Supersede the same note a second time.

**Expected results**

- A superseded note shows no 'Đánh dấu không còn hiệu lực' button any more, so it cannot be marked a second time in the UI (the server answers 'Không thể thực hiện thao tác với trạng thái hiện tại.' for a repeated request)

### TC_ATT_40 Teacher adds a contact note on another class's absence record

- **Type:** Abnormal
- **Pre-conditions:** Absence record of 2A exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Teacher (teacher13@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Add a contact note to the absence record 10903 of class 2A.

**Expected results**

- In the UI a Teacher cannot reach the absence records of another class (the Teacher has no 'Chưa liên hệ phụ huynh' tab and the class list holds only the own class); a direct request answers 403 MSG10

### TC_ATT_43 Recording attendance does not notify the parent automatically (OVR-10)

- **Type:** Normal
- **Pre-conditions:** Guardian account activated
- **Results in the workbook:** round 1 Failed (2026-11-26)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Save an absent status in the class attendance sheet.
3. Login as the guardian (parent1@gmail.com) and open the notification bell.

**Expected results**

- No absence notification is created and there is no 'Gửi thông báo vắng' action; the panel 'Kết quả lưu điểm danh gần nhất' shows only the lunch lines. The Teacher reaches the parents by phone from the contact dialog and records the call as a contact note (UC-23)

## 8. Re-attendance Requests (UC-24) (TC42 - TC51)

### TC_ATT_45 Teacher requests re-attendance for a future date

- **Type:** Boundary
- **Pre-conditions:** Homeroom of 2A
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Teacher (teacher4@sawp.edu.vn / Password@123, homeroom of 2A) at http://localhost:5173/login.
2. Request re-attendance for a date three days ahead.

**Expected results**

- For a future date the sheet is read-only with the notice 'Chưa thể điểm danh cho ngày trong tương lai. Bảng điểm danh đang ở chế độ chỉ xem.' and the button to request re-attendance is not offered (the server answers 'Không thể yêu cầu điểm danh lại cho ngày trong tương lai.')

### TC_ATT_46 Teacher requests re-attendance with an empty reason

- **Type:** Abnormal
- **Pre-conditions:** Homeroom of 2A
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Teacher (teacher4@sawp.edu.vn / Password@123, homeroom of 2A) at http://localhost:5173/login.
2. Send the request with an empty reason.

**Expected results**

- Toast 'Vui lòng nhập lý do yêu cầu điểm danh lại (tối thiểu 5 ký tự).' and the request is not sent

### TC_ATT_47 Teacher requests re-attendance with a 600-character reason

- **Type:** Boundary
- **Pre-conditions:** Homeroom of 2A
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Teacher (teacher4@sawp.edu.vn / Password@123, homeroom of 2A) at http://localhost:5173/login.
2. Send the request with a 600-character reason.

**Expected results**

- Toast 'Vui lòng nhập lý do yêu cầu điểm danh lại (từ 5 đến 500 ký tự).' and the request is not sent

### TC_ATT_48 Teacher requests re-attendance with HTML in the reason

- **Type:** Abnormal
- **Pre-conditions:** Homeroom of 2A
- **Results in the workbook:** round 1 Failed (2026-12-08)

**Procedure**

1. Login as Teacher (teacher4@sawp.edu.vn / Password@123, homeroom of 2A) at http://localhost:5173/login.
2. Send the request with reason '\<b\>sai\</b\> điểm danh'.

**Expected results**

- Toast 'Đã gửi yêu cầu mở khóa điểm danh tới Phòng Giáo vụ.'; the reason is stored and shown as plain text ('\<b\>sai\</b\> điểm danh', never rendered as HTML); the banner 'Đang chờ Giáo vụ mở khóa.' appears

### TC_ATT_49 Teacher requests re-attendance for a class they do not teach

- **Type:** Abnormal
- **Pre-conditions:** Homeroom of 2A only
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28); round 3 Passed (2026-12-15)

**Procedure**

1. Login as Teacher (teacher4@sawp.edu.vn / Password@123, homeroom of 2A) at http://localhost:5173/login.
2. Send the request for class 1 (not 2A).

**Expected results**

- In the UI the class list of the Teacher holds only the own homeroom class; a request sent for another class answers 403 MSG10 'Bạn không có quyền truy cập hoặc thực hiện thao tác này.'

### TC_ATT_50 Office Staff rejects a re-attendance request with a reason

- **Type:** Normal
- **Pre-conditions:** A pending request exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Theo dõi chuyên cần', the panel 'Yêu cầu mở khóa điểm danh từ Giáo viên', choose the pending request of the class and click 'Từ chối'; in the dialog 'Từ chối yêu cầu mở khóa điểm danh' enter a reason of 5–500 characters and click 'Xác nhận từ chối'.

**Expected results**

- Toast 'Đã từ chối yêu cầu mở khóa điểm danh.'; the request leaves the pending list and the Teacher is notified

### TC_ATT_69 Office Staff unlocks the attendance sheet of a class for the Teacher

- **Type:** Normal
- **Pre-conditions:** A past day with attendance exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Theo dõi chuyên cần', class 1A, a past day with data.
3. Click 'Mở khóa bảng điểm danh' and confirm 'Mở khóa' in the dialog.
4. Login as the homeroom Teacher and open the same day and session.

**Expected results**

- Dialog 'Mở khóa bảng điểm danh' → toast 'Đã mở khóa bảng điểm danh lớp 1A cho giáo viên.' and the class appears in the panel 'Yêu cầu mở khóa điểm danh từ Giáo viên' with 'Đang mở khóa cho GV'; the Teacher can then edit and save the whole sheet; Office Staff can lock it again with 'Khóa lại'

### TC_ATT_51 Reject a re-attendance request without a reason

- **Type:** Abnormal
- **Pre-conditions:** A pending request exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28); round 3 Passed (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Reject with an empty reason.

**Expected results**

- Toast 'Vui lòng nhập lý do từ chối từ 5 đến 500 ký tự.'; the request stays pending

### TC_ATT_52 Reject a re-attendance request with a 600-character reason

- **Type:** Boundary
- **Pre-conditions:** A pending request exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Reject with a 600-character reason.

**Expected results**

- Toast 'Vui lòng nhập lý do từ chối từ 5 đến 500 ký tự.'; the request stays pending

### TC_ATT_53 Reject an already processed request

- **Type:** Abnormal
- **Pre-conditions:** A rejected request exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Reject the same request again.

**Expected results**

- After the first rejection the request leaves the pending list, so the 'Từ chối' button is no longer offered for it in the UI; a repeated request answers 409 'Chỉ có thể từ chối yêu cầu đang chờ xử lý.'

## 9. Office Staff Attendance Correction (UC-22, OVR-10) (TC52 - TC60)

### TC_ATT_54 Teacher corrects an attendance record directly (not allowed)

- **Type:** Abnormal
- **Pre-conditions:** Absence record 10903 exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Login as the homeroom Teacher and open today's submitted sheet or a past day.
3. Look for the button 'Sửa' on a student row and for 'Yêu cầu Giáo vụ điểm danh lại'.

**Expected results**

- The Teacher has no 'Sửa' button (only Office Staff correct records one by one); the Teacher asks the Office with 'Yêu cầu Giáo vụ điểm danh lại'; re-saving today's submitted sheet answers 'Bảng điểm danh hôm nay đã được giáo viên nộp. Vui lòng dùng chức năng điều chỉnh từng bản ghi kèm lý do.'

### TC_ATT_55 Office Staff corrects a past attendance record with a reason

- **Type:** Normal
- **Pre-conditions:** Record 10903 is Unexcused
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Theo dõi chuyên cần', class 2A, a past school day, and click 'Sửa' on an unexcused absence; correct it to 'Có mặt' with the reason 'Phụ huynh có giấy xác nhận, GV ghi nhầm' and click 'Lưu điều chỉnh'.

**Expected results**

- Toast 'Đã lưu điểm danh.' (on a past day whose sheet is not unlocked: 'Đã điều chỉnh bản ghi điểm danh thành công.') and the status changes to 'Có mặt'; the parent is not notified (OVR-10)

### TC_ATT_56 Correct a record without changing anything

- **Type:** Abnormal
- **Pre-conditions:** Record already Present
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Submit the same status again with a reason.

**Expected results**

- Error 'Không có thay đổi nào để cập nhật.'

### TC_ATT_57 Correct a record without a reason

- **Type:** Abnormal
- **Pre-conditions:** Record 10903 exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Submit with an empty reason.

**Expected results**

- Toast 'Vui lòng nhập lý do điều chỉnh từ 5 đến 500 ký tự.' (server: 'Lý do điều chỉnh bắt buộc từ 5 đến 500 ký tự.')

### TC_ATT_58 Correct a record with a 3-character reason

- **Type:** Boundary
- **Pre-conditions:** Record 10903 exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Submit with reason 'abc'.

**Expected results**

- Toast 'Vui lòng nhập lý do điều chỉnh từ 5 đến 500 ký tự.' (server: 'Lý do điều chỉnh bắt buộc từ 5 đến 500 ký tự.')

### TC_ATT_59 Correct a record with an unknown status

- **Type:** Abnormal
- **Pre-conditions:** Record 10903 exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Submit status 9.

**Expected results**

- Error 'Trạng thái điểm danh không hợp lệ.'

### TC_ATT_60 Correct a record with 501 characters of remarks

- **Type:** Boundary
- **Pre-conditions:** Record 10903 exists
- **Results in the workbook:** round 1 Failed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Submit remarks of 501 characters with a valid reason.

**Expected results**

- Error 'Ghi chú không được vượt quá 500 ký tự.'; nothing is changed

### TC_ATT_61 Correct a past-day unexcused absence to 'Vắng có phép' (OVR-20)

- **Type:** Abnormal
- **Pre-conditions:** Record 10903 is a past day
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Theo dõi chuyên cần', a past school day, click 'Sửa' on an unexcused absence that has NO contact note in effect; choose 'Vắng có phép' with a valid reason and save.
3. Repeat after adding a contact note (Liên hệ) to that absence.

**Expected results**

- First attempt: refused with 'Chỉ được chuyển buổi vắng của ngày đã qua sang Vắng có phép khi buổi vắng đó có ghi chú liên hệ gia đình còn hiệu lực.'; after the note (not marked 'không còn hiệu lực') the correction is accepted ('Đã điều chỉnh bản ghi điểm danh thành công.'); the meal of that past day is not changed (BR-74)

### TC_ATT_62 Office Staff opens the attendance history of a student

- **Type:** Normal
- **Pre-conditions:** Student 94 exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Theo dõi chuyên cần', the summary tab, and click 'Chi tiết' of a student (dialog 'Chi Tiết Chuyên Cần Học Sinh', tab 'Cá nhân').

**Expected results**

- The attendance history of the student is shown (statuses per day with remarks)
