# Leave Request Workflow

59 test cases. Validate the Student Leave Request and Attendance Sync workflow (SRS 1.2.3) end-to-end: parent selects a linked child and submits a leave form (start date not in the past, reason 5–500 characters, ≤ 5 attachments of PDF / JPG / PNG ≤ 10 MB, ≤ 30 school days / 60 calendar days, no overlap), routine requests (≤ 3 school days) are decided by the homeroom teacher, longer requests (\> 3 school days) are endorsed by the teacher and decided by the School Board, the more-information loop, withdrawal of an approved leave before the cutoff, and approval flags excused absence on the roster, deducts boarding meals and notifies the parent. Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Select Active Child & Submit Leave Form (TC01 - TC27)

### TC_LEV_01 Submit a one-day full-day leave request with attachment

- **Type:** Normal
- **Pre-conditions:** HS001 has no leave on that day and is registered for lunch; the day is before the school-year end
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select 'Học sinh' = HS001; 'Từ ngày' = 'Đến ngày' = a school day next week (e.g. 2027-01-11); 'Buổi nghỉ' = 'Cả ngày'.
4. Enter 'Lý do xin nghỉ học' = 'Cháu bị sốt 38.5 độ, gia đình xin phép cho cháu nghỉ để đi khám'.
5. Attach 'giay\_kham\_benh.pdf' (300 KB) in 'Tài liệu đính kèm'.
6. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Toast 'Đã gửi đơn xin nghỉ thành công! GVCN sẽ sớm xem xét.'
- The request is listed with status 'Chờ GVCN duyệt', 1 school day, 'Buổi nghỉ: Cả ngày' and the attachment under 'Minh chứng:'
- The request takes effect at once (OVR-74): HS001's lunch of that day is cancelled when it is before the cutoff and the day counts as unexcused absence until approved
- teacher1 receives the notification 'Đơn xin nghỉ học mới' (BR-42)

### TC_LEV_59 The meal is cancelled and the day is unexcused as soon as the request is sent (OVR-74)

- **Type:** Normal
- **Pre-conditions:** HS001 registered for lunch tomorrow
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Send a full-day request for HS001 for tomorrow before the lunch cutoff; read the card on 'Đơn xin nghỉ học' ('Bán trú:').
4. Login as teacher1 and open tomorrow's attendance sheet of 1A (/teacher/attendance).
5. Login as kitchen1 and open /service/headcount?tab=students for tomorrow.

**Expected results**

- The 'Bán trú:' line reads 'Đã tự động hủy trước 08:15'
- The attendance sheet suggests 'Vắng không phép' for HS001 with the badge 'Phụ huynh xin nghỉ – Chưa xem xét' (amber); no record exists until the Teacher saves
- HS001's lunch of tomorrow is 'Đã hủy trong ngày' with the reason from the leave request

### TC_LEV_60 Teacher opens the leave request from the attendance sheet

- **Type:** Normal
- **Pre-conditions:** A leave request of a child of 1A exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open /teacher/attendance, class 1A, the day of a leave request.
3. Click the badge 'Phụ huynh xin nghỉ – …' of the child, then 'Xử lý đơn'.

**Expected results**

- The popup shows the dates, session, reason, lunch, sender's phone (number, copy, Zalo buttons), review notes and attachments; 'Xử lý đơn' opens /teacher/leave-requests/\<id\> with the request number as title and a 'Quay lại' button (no list or filters)

### TC_LEV_02 Submit a morning-only leave that keeps the boarding meal

- **Type:** Normal
- **Pre-conditions:** HS001 is registered for lunch on that day
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS001; 'Từ ngày' = 'Đến ngày' = a school day next week; 'Buổi nghỉ' = 'Buổi sáng'; tick 'Vẫn giữ suất ăn bán trú (nghỉ sáng, trưa vào trường ăn và học chiều)'.
4. Enter 'Lý do xin nghỉ học' = 'Cháu đi tiêm phòng buổi sáng, trưa vào ăn bán trú để học chiều'.
5. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Request created with 'Buổi nghỉ: Buổi sáng'; the 'Bán trú:' line says the meal is kept (the registration of that day stays active and is not cancelled)

### TC_LEV_03 Keep the boarding meal when the child has no meal registration

- **Type:** Abnormal
- **Pre-conditions:** HS031 has no registration on the chosen day
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select a child without a boarding registration on the chosen day (e.g. HS077), 'Buổi nghỉ' = 'Buổi sáng', tick 'Vẫn giữ suất ăn bán trú …'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Error 'Học sinh chưa đăng ký suất ăn bán trú trong các ngày xin nghỉ nên không thể chọn giữ suất ăn.'; nothing is submitted

### TC_LEV_58 Keep-meal option on a full-day request

- **Type:** Abnormal
- **Pre-conditions:** HS001 is registered for lunch
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS001, one school day next week, 'Buổi nghỉ' = 'Cả ngày'.
4. Look for the tick 'Vẫn giữ suất ăn bán trú …'; if it is forced, submit with it ticked.

**Expected results**

- The option applies only to a morning leave: for a full-day or afternoon request it is not offered, and the server refuses it with 'Tùy chọn giữ suất ăn bán trú chỉ áp dụng cho đơn nghỉ buổi sáng (trưa học sinh vào trường ăn để học buổi chiều).'

### TC_LEV_04 Submit a leave request with an empty reason

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS001, dates = a school day next week, 'Buổi nghỉ' = 'Cả ngày', leave 'Lý do xin nghỉ học' empty.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Toast 'Vui lòng nhập lý do xin nghỉ học.'; nothing is submitted (BR-24)

### TC_LEV_05 Submit a leave request with a 4-character reason

- **Type:** Boundary
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS031; 'Từ ngày' = 'Đến ngày' = a school day next week; 'Lý do xin nghỉ học' = 'Ốm ạ' (4 characters).
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Toast 'Lý do xin nghỉ học phải có độ dài từ 5 đến 500 ký tự.'; nothing is submitted

### TC_LEV_06 Submit a leave request with a 5-character reason

- **Type:** Boundary
- **Pre-conditions:** No overlapping leave of HS031 on that day
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS031; 'Từ ngày' = 'Đến ngày' = a school day next week that HS031 has no leave on; 'Lý do xin nghỉ học' = 'Ốm ạ.' (5 characters).
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Request accepted: toast 'Đã gửi đơn xin nghỉ thành công! GVCN sẽ sớm xem xét.' (for a class without a homeroom teacher the toast is 'Đã gửi đơn xin nghỉ thành công! Lớp hiện chưa có GVCN nên đơn đã được chuyển thẳng tới Ban Giám Hiệu xem xét.')

### TC_LEV_07 Submit a leave request with a 501-character reason

- **Type:** Boundary
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS031; one school day next week; 'Lý do xin nghỉ học' = 501 characters ('a' × 501, pasted).
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Toast 'Lý do xin nghỉ học phải có độ dài từ 5 đến 500 ký tự.' (the server refuses the same text)

### TC_LEV_08 Submit a leave request whose start date is after the end date

- **Type:** Abnormal
- **Pre-conditions:** Validate date range
- **Results in the workbook:** round 1 Passed (2026-11-01); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS001; 'Từ ngày' = a school day next week + 1; 'Đến ngày' = the previous school day; 'Lý do xin nghỉ học' = 'Việc gia đình'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Toast 'Ngày bắt đầu nghỉ không được lớn hơn ngày kết thúc.' (the 'Đến ngày' picker also has the start date as its minimum); nothing is submitted

### TC_LEV_09 Submit a leave request whose start date is in the past (yesterday)

- **Type:** Abnormal
- **Pre-conditions:** Retroactive leave is no longer allowed
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS031; 'Từ ngày' = 'Đến ngày' = yesterday; 'Lý do xin nghỉ học' = 'Bổ sung đơn nghỉ ốm hôm qua'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Toast 'Không thể xin nghỉ học cho ngày trong quá khứ.' (the date picker blocks past days); nothing is submitted

### TC_LEV_10 Submit a leave request that starts today

- **Type:** Boundary
- **Pre-conditions:** Today is a school day; no overlapping leave of HS031
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS031; 'Từ ngày' = 'Đến ngày' = today (a school day); 'Lý do xin nghỉ học' = 'Cháu đau bụng đột xuất'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Request accepted (start date = today is allowed); the lunch of today is cancelled only if the request is sent before the cutoff (default 08:15), otherwise the meal stays and the toast/lunch line says it is not cancelled ('Không hủy suất (sau 08:15 hoặc không đăng ký)')

### TC_LEV_11 Submit a leave request that ends after the school-year end date

- **Type:** Abnormal
- **Pre-conditions:** Active year 2026-2027 ends 30/06/2027; the demo clock must be near the year end (otherwise use the clock-shift tool) or the date cannot be reached
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS001; 'Từ ngày' = the last school day before the end of the year (30/06/2027); 'Đến ngày' = a date after 30/06/2027; 'Lý do xin nghỉ học' = 'Về quê dài ngày'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- The date picker stops at the end of the school year; a forced date gives toast 'Thời gian xin nghỉ không được vượt quá ngày kết thúc năm học hiện tại (30/06/2027).'

### TC_LEV_12 Submit a leave request that contains only weekend days

- **Type:** Abnormal
- **Pre-conditions:** No make-up day on that weekend
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS001; 'Từ ngày' = next Saturday; 'Đến ngày' = next Sunday; 'Lý do xin nghỉ học' = 'Đi chơi cuối tuần'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- The form shows 'Ngày cuối tuần / nghỉ lễ: Chỉ được chấp thuận nếu là ngày học bù theo lịch nhà trường.'; on submit toast 'Khoảng ngày chọn không có ngày học nào theo lịch nhà trường. Vui lòng chọn ngày học hợp lệ.'

### TC_LEV_13 Submit a leave request with exactly 30 school days

- **Type:** Boundary
- **Pre-conditions:** No overlap for HS001; the range has exactly 30 school days and at most 60 calendar days
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS001; choose 'Từ ngày' and 'Đến ngày' so that the range holds exactly 30 school days (the form shows 'Nghỉ 30 ngày học'); 'Lý do xin nghỉ học' = 'Gia đình ra nước ngoài thăm thân'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Request accepted and routed to the teacher, who must forward it to the School Board (more than 3 school days; 30 school days is the allowed maximum, the 60-calendar-day limit still applies)

### TC_LEV_14 Submit a leave request with 31 school days

- **Type:** Boundary
- **Pre-conditions:** The range has 31 school days and at most 60 calendar days
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS001; choose a range with 31 school days (the form shows 'Nghỉ 31 ngày học'); 'Lý do xin nghỉ học' = 'Gia đình ra nước ngoài thăm thân'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Error 'Tổng số ngày học xin nghỉ không được vượt quá 30 ngày học.'; nothing is submitted

### TC_LEV_15 Submit a leave request that spans more than 60 calendar days

- **Type:** Abnormal
- **Pre-conditions:** No overlap with existing leaves of HS001 in the range
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS001; choose a range of 61 calendar days or more without overlaps; 'Lý do xin nghỉ học' = 'Về quê dài ngày'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Error 'Khoảng thời gian xin nghỉ không được vượt quá 60 ngày lịch.'; nothing is submitted

### TC_LEV_16 Submit a leave that overlaps an active request

- **Type:** Abnormal
- **Pre-conditions:** HS001 has a waiting or approved request on one day of the range
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS001; choose a range that includes a day with a waiting or approved request of HS001; 'Lý do xin nghỉ học' = 'Về quê'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Error 'Học sinh đã có đơn xin nghỉ trùng khoảng thời gian này đang chờ duyệt hoặc đã duyệt.'; nothing is submitted (BR-24)

### TC_LEV_17 Submit a leave request that starts the day after another leave of the same child

- **Type:** Boundary
- **Pre-conditions:** A waiting request of HS031 exists for the day before
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS031; 'Từ ngày' = 'Đến ngày' = the school day after the day of an existing waiting request of HS031; 'Lý do xin nghỉ học' = 'Tiếp tục nghỉ ốm'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Request accepted (adjacent days do not overlap)

### TC_LEV_18 Attach valid PDF / JPG / PNG files to a leave request

- **Type:** Normal
- **Pre-conditions:** Files prepared
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. In 'Tài liệu đính kèm' choose 'giay\_kham.pdf' (300 KB), 'anh\_toa\_thuoc.jpg' (1 MB) and 'don\_xin\_phep.png' (2 MB).

**Expected results**

- Toast 'Đã tải lên: giay\_kham.pdf' (and the same for the other two files); the 3 files are listed with a preview and can be removed with 'Xóa ảnh / tệp này'

### TC_LEV_19 Attach a file of exactly 10 MB

- **Type:** Boundary
- **Pre-conditions:** File of exactly 10 MB prepared
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. In 'Tài liệu đính kèm' choose 'scan\_10mb.pdf' (exactly 10 MB = 10,485,760 bytes).

**Expected results**

- The file is accepted: toast 'Đã tải lên: scan\_10mb.pdf'

### TC_LEV_20 Upload an attachment larger than 10MB

- **Type:** Boundary
- **Pre-conditions:** File validation
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. In 'Tài liệu đính kèm' choose 'scan\_benh\_an.pdf' (12 MB).

**Expected results**

- Toast 'Tệp "scan\_benh\_an.pdf" vượt quá giới hạn 10MB.'; the file is not uploaded (BR-50)

### TC_LEV_21 Attach a file of an unsupported type

- **Type:** Abnormal
- **Pre-conditions:** File prepared
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. In 'Tài liệu đính kèm' choose 'don\_nghi.docx'.

**Expected results**

- Toast 'Tệp "don\_nghi.docx" không đúng định dạng! Chỉ chấp nhận tệp PDF, JPG hoặc PNG.'; the file is not uploaded

### TC_LEV_22 Attach 5 files to a leave request (maximum)

- **Type:** Boundary
- **Pre-conditions:** 5 valid files prepared
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123) at http://localhost:5173/login.
2. Open 'Gửi đơn xin nghỉ mới'.
3. Choose 5 valid files one after another.
4. Submit the request.

**Expected results**

- All 5 attachments are saved and the request is submitted

### TC_LEV_23 Attach a 6th file to a leave request

- **Type:** Boundary
- **Pre-conditions:** 6 valid files prepared
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Choose 5 valid files, then try to add a 6th file (the zone 'Bấm để thêm ảnh / tài liệu khác (Tối đa 5 tệp)' disappears at 5/5, so feed the 6th file to the file input by script).

**Expected results**

- Toast 'Chỉ được đính kèm tối đa 5 tệp / ảnh minh chứng.'; the 6th file is not added

### TC_LEV_24 Parent cancels a pending leave request

- **Type:** Normal
- **Pre-conditions:** Leave in Submitted status
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Submit a leave request for HS031 for a school day next week (reason 'Việc gia đình').
3. On that request click 'Hủy đơn này' and confirm 'Xác nhận hủy đơn' in the dialog 'Xác nhận hủy đơn xin nghỉ học'.

**Expected results**

- Toast 'Đã hủy đơn thành công.'; status 'Đã hủy'; the date becomes available for a new request
- The lunch cancelled when the request was sent is given back for the days that are still before the cutoff (OVR-74); choosing 'Giữ lại đơn' keeps the request unchanged

## 2. Review Routine Leave Request (≤ 3 school days) - Teacher Decision (TC28 - TC39)

### TC_LEV_25 Three-day leave (exactly the threshold) is handled as a routine request

- **Type:** Boundary
- **Pre-conditions:** No overlap for HS001
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS001; 3 school days (e.g. Wed–Fri); 'Lý do xin nghỉ học' = 'Gia đình có việc riêng'; read the form hint.
4. Click 'Gửi đơn xin nghỉ'.
5. Login as teacher1 and open the request.

**Expected results**

- Form hint 'Nghỉ 3 ngày học: GVCN trực tiếp xem xét và phê duyệt.'
- Toast 'Đã gửi đơn xin nghỉ thành công! GVCN sẽ sớm xem xét.'
- The Teacher sees 'Phê duyệt đơn' directly (no escalation: the threshold is more than 3 school days)

### TC_LEV_26 Teacher sees new routine requests of the homeroom class

- **Type:** Normal
- **Pre-conditions:** Leave 2026-11-10 pending
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Duyệt đơn xin nghỉ' (/teacher/leave-requests). Default tab is 'Chờ GVCN xử lý'.
3. Open the HS001 request of the day that was just sent.

**Expected results**

- The card shows 'Lớp 1A', 'Phụ huynh gửi:', 'Thời gian:', 'Buổi:', 'Bán trú:', 'Lý do phụ huynh trình bày:' and 'Xem minh chứng của phụ huynh'; buttons 'Từ chối', 'Yêu cầu bổ sung' and 'Phê duyệt đơn' are available (no forward button for a request of at most 3 school days)

### TC_LEV_27 Teacher approves a routine leave request

- **Type:** Normal
- **Pre-conditions:** A waiting one-day request of HS001 exists
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Duyệt đơn xin nghỉ' (/teacher/leave-requests).
3. Open the waiting HS001 request and click 'Phê duyệt đơn'.
4. Confirm in the dialog 'GVCN xác nhận phê duyệt' (text 'GVCN xác nhận PHÊ DUYỆT đơn \<code\> xin nghỉ 1 ngày học …') with 'Xác nhận phê duyệt'.
5. Login as parent1 and open the notifications and /parent/leave-requests.

**Expected results**

- Toast 'GVCN đã phê duyệt đơn thành công! \<meal note\>' (the meal note says the meal was cancelled when the request was sent)
- Status 'Đã phê duyệt'; reviewer note '\[GVCN phê duyệt\]: GVCN đồng ý cho học sinh nghỉ học.'
- The days count as 'Vắng có phép' on the attendance sheet and the parent's calendar; no attendance record is written before the Teacher saves the sheet (BR-26), but when the Teacher has already marked the child present on that day the Teacher gets the alert 'Kiểm tra điểm danh trùng đơn xin nghỉ'
- Parent notified 'Đơn xin nghỉ/vắng học đã được chấp thuận.'

### TC_LEV_61 Parent cancels a waiting request before the cutoff and gets the meal back

- **Type:** Normal
- **Pre-conditions:** HS001 registered for lunch tomorrow
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A and HS077 in 2A) at http://localhost:5173/login.
2. Send a request for tomorrow (HS001 with a lunch registration); check the lunch is cancelled.
3. Click 'Hủy đơn này' and confirm 'Xác nhận hủy đơn'.
4. Check the lunch of tomorrow as kitchen1.

**Expected results**

- Toast 'Đã hủy đơn thành công.'; the lunch of tomorrow is registered again ('Đã hủy đơn xin nghỉ học và khôi phục suất ăn bán trú của các ngày chưa qua giờ chốt.'); after the cutoff only Service Staff can restore a meal

### TC_LEV_28 Approving a leave with 'Vẫn giữ suất ăn bán trú' keeps the meal

- **Type:** Normal
- **Pre-conditions:** Request with KeepLunchService
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Duyệt đơn xin nghỉ' (/teacher/leave-requests).
3. Approve the HS001 morning-only request that keeps the lunch ('Vẫn giữ suất ăn bán trú').
4. Check HS001's lunch for that day on /service/headcount?tab=students (or 'Bán trú lớp học').

**Expected results**

- Request approved; the morning shows 'Vắng có phép'; the lunch registration of that day stays active (note 'Suất ăn bán trú được giữ nguyên theo yêu cầu trên đơn.')

### TC_LEV_29 Teacher asks the parent for more information

- **Type:** Normal
- **Pre-conditions:** Pending routine request of 1A
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Duyệt đơn xin nghỉ' (/teacher/leave-requests).
3. Open a waiting routine request of 1A and click 'Yêu cầu bổ sung'.
4. Enter 'Vui lòng bổ sung giấy khám của bệnh viện' in 'Nội dung yêu cầu bổ sung (5–500 ký tự)' and click 'Gửi yêu cầu bổ sung'.

**Expected results**

- Toast 'Đã gửi yêu cầu bổ sung thông tin tới phụ huynh.'
- Status 'Chờ PH bổ sung'; the processing log ('Nhật ký xử lý') shows '\[GVCN yêu cầu bổ sung\]: …'; the parent is notified 'Đơn xin nghỉ học cần bổ sung thông tin'

### TC_LEV_30 Teacher asks for more information with a 4-character note

- **Type:** Boundary
- **Pre-conditions:** Pending routine request of 1A
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Duyệt đơn xin nghỉ' (/teacher/leave-requests).
3. Open a waiting routine request of 1A, click 'Yêu cầu bổ sung' and enter 'Giấy' (4 characters).
4. Click 'Gửi yêu cầu bổ sung'.

**Expected results**

- Toast 'Nội dung yêu cầu bổ sung bắt buộc từ 5 đến 500 ký tự.'; status unchanged

### TC_LEV_31 Parent amends and resubmits a request that needs more information

- **Type:** Normal
- **Pre-conditions:** Request in NeedMoreInfo
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Đơn xin nghỉ học' and the request with status 'Chờ PH bổ sung' (the form shows 'Yêu cầu bổ sung từ nhà trường:').
3. Upload 'giay\_kham\_benh\_vien.pdf' and click 'Cập nhật & Gửi lại'.

**Expected results**

- Toast 'Đã cập nhật và gửi lại đơn xin nghỉ thành công!'; the status returns to 'Chờ GVCN duyệt' and the teacher is notified 'Phụ huynh đã cập nhật đơn xin nghỉ học'; the meal of the new days is cancelled again if needed (OVR-74)

### TC_LEV_32 Resubmit a request that needs a medical file without attaching a file

- **Type:** Abnormal
- **Pre-conditions:** Request in NeedMoreInfo with attachment required
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open the request that the teacher returned asking for a medical certificate (the note mentions giấy khám / bệnh viện / đơn thuốc).
3. Click 'Cập nhật & Gửi lại' without attaching a file.

**Expected results**

- Toast 'Đơn được yêu cầu bổ sung giấy khám / tệp minh chứng. Vui lòng đính kèm tệp trước khi gửi lại.'

### TC_LEV_33 Teacher rejects a leave request without a reason

- **Type:** Abnormal
- **Pre-conditions:** Leave pending
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Duyệt đơn xin nghỉ' (/teacher/leave-requests).
3. Open a waiting HS001 request and click 'Từ chối'.
4. In 'Từ chối đơn xin nghỉ học' leave 'Lý do từ chối (5–500 ký tự) \*' empty and click 'Xác nhận từ chối'.

**Expected results**

- Toast 'Lý do từ chối bắt buộc từ 5 đến 500 ký tự.'; the request stays waiting

### TC_LEV_34 Teacher rejects a request with a 4-character reason

- **Type:** Boundary
- **Pre-conditions:** Pending routine request of 1A
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Duyệt đơn xin nghỉ' (/teacher/leave-requests).
3. Open a waiting routine request of 1A and click 'Từ chối'.
4. Enter 'Khác' (4 characters) and click 'Xác nhận từ chối'.

**Expected results**

- Toast 'Lý do từ chối bắt buộc từ 5 đến 500 ký tự.'; status unchanged

### TC_LEV_35 Teacher rejects a leave request with a reason

- **Type:** Normal
- **Pre-conditions:** Leave pending
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Duyệt đơn xin nghỉ' (/teacher/leave-requests).
3. Open a waiting request and click 'Từ chối'.
4. Enter 'Tuần này có bài khảo sát chất lượng, đề nghị phụ huynh cho cháu đi học đầy đủ' and click 'Xác nhận từ chối'.
5. Login as parent1 and check the notifications.

**Expected results**

- Toast 'Giáo viên đã từ chối đơn và gửi thông báo đến phụ huynh.'; status 'Đã từ chối'; note '\[GVCN từ chối\]: …'
- Parent notified 'Đơn xin nghỉ/vắng học không được chấp thuận.' with the reason
- The days stay 'Vắng không phép' and the meal that was cancelled when the request was sent stays cancelled (message 'Đơn bị từ chối. Các buổi nghỉ vẫn ghi nhận vắng không phép; suất ăn đã hủy giữ nguyên.')

## 3. Escalated Leave (\> 3 school days) - Teacher Endorse & School Board Decision (TC40 - TC46)

### TC_LEV_36 Submit a four-day leave request (above the escalation threshold)

- **Type:** Boundary
- **Pre-conditions:** No overlap
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS001; 4 school days (e.g. Mon–Thu); 'Buổi nghỉ' = 'Cả ngày'; 'Lý do xin nghỉ học' = 'Gia đình về quê dự đám cưới người thân'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Form hint 'Nghỉ 4 ngày học: GVCN xác nhận & chuyển Ban Giám Hiệu duyệt.'
- Toast 'Đã gửi đơn nghỉ dài ngày! GVCN sẽ xác nhận và chuyển Ban Giám Hiệu phê duyệt.'; status 'Chờ GVCN chuyển BGH'

### TC_LEV_37 Leave request of a class without homeroom teacher goes directly to the School Board

- **Type:** Normal
- **Pre-conditions:** A class without homeroom teacher exists (none in the demo data: unassign one first); a parent account linked to a child of that class
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Make sure a class has no homeroom teacher (e.g. unassign the homeroom of 1C as Office Staff in /classes) and submit a leave request for a child of that class.
3. Login as hieutruong (Board) and open 'Duyệt đơn xin nghỉ', tab 'Chờ BGH duyệt'.

**Expected results**

- The Parent sees 'Chờ BGH duyệt (lớp chưa có GVCN)'; the request appears in the School Board tab with 'chưa có GVCN' and can be approved with 'BGH Phê duyệt'

### TC_LEV_38 Teacher endorses and forwards the request to the School Board

- **Type:** Normal
- **Pre-conditions:** 4-day leave pending
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Duyệt đơn xin nghỉ' (/teacher/leave-requests). Open the 4-day HS001 request (it shows the badge 'Đơn dài ngày').
3. Click 'Xác nhận & Chuyển Ban Giám Hiệu'; enter 'Ý kiến của GVCN' = 'Đã liên hệ phụ huynh xác nhận lý do, kính chuyển BGH phê duyệt'.
4. Click 'Chuyển Ban Giám Hiệu'.

**Expected results**

- Toast 'Đã xác nhận yêu cầu và chuyển lên Ban Giám Hiệu thành công!'
- Status 'Chờ BGH duyệt'; note '\[Ý kiến GVCN\]: …'
- The Board is notified 'Đơn nghỉ dài ngày cần duyệt (\> 3 ngày học)'; the parent is notified 'Đơn xin nghỉ học đã chuyển Ban Giám Hiệu'

### TC_LEV_39 Teacher cannot decide an escalated leave request

- **Type:** Abnormal
- **Pre-conditions:** Leave UnderReview
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Duyệt đơn xin nghỉ' (/teacher/leave-requests). Look at the forwarded request.

**Expected results**

- The Teacher can open the request but has no decision buttons ('Phê duyệt đơn' / 'Từ chối'): only the School Board decides it (the server refuses with 'Chỉ Ban Giám Hiệu mới có quyền phê duyệt hoặc từ chối đơn xin nghỉ trên 3 ngày học.')

### TC_LEV_40 School Board approves the escalated leave

- **Type:** Normal
- **Pre-conditions:** Leave UnderReview
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Ban giám hiệu' \> 'Duyệt đơn xin nghỉ' (/teacher/leave-requests); the default tab is 'Chờ BGH duyệt'.
3. Open the HS001 4-day request and click 'BGH Phê duyệt'.
4. Confirm in 'Ban Giám Hiệu xác nhận phê duyệt' with 'Xác nhận phê duyệt'.

**Expected results**

- Toast 'Ban Giám Hiệu đã phê duyệt đơn thành công! \<meal note\>'
- Status 'Đã phê duyệt' with note '\[BGH phê duyệt\]: Ban Giám Hiệu đồng ý phê duyệt đơn xin nghỉ học.'
- The 4 days count as 'Vắng có phép' on the attendance sheet (no attendance records are written until the Teacher saves); the lunch of those days was already cancelled when the request was sent
- Parent notified of the approval

### TC_LEV_41 School Board rejects an escalated leave with a reason

- **Type:** Normal
- **Pre-conditions:** 4-day leave UnderReview
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Submit HS031's leave for 4 school days (reason 'Đi du lịch cùng gia đình'); the homeroom Teacher of HS031 forwards it.
3. Open 'Duyệt đơn xin nghỉ' \> tab 'Chờ BGH duyệt', open the request, click 'BGH Từ chối', enter 'Thời gian nghỉ trùng đợt kiểm tra định kỳ, đề nghị sắp xếp lại lịch' and click 'Xác nhận từ chối'.

**Expected results**

- Toast 'Ban Giám Hiệu đã từ chối đơn và gửi thông báo đến phụ huynh.'; status 'Đã từ chối'; note '\[BGH từ chối\]: …'
- Parent notified 'Đơn xin nghỉ/vắng học không được chấp thuận. Đơn xin nghỉ 4 ngày học của con bạn (\<name\>) đã bị Ban Giám Hiệu từ chối. Lý do: …'
- The days stay 'Vắng không phép' and the cancelled meals stay cancelled

### TC_LEV_42 School Board rejects without a reason

- **Type:** Abnormal
- **Pre-conditions:** Leave UnderReview
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a request in 'Chờ BGH duyệt' and click 'BGH Từ chối'.
3. Leave the reason empty and click 'Xác nhận từ chối'.

**Expected results**

- Toast 'Lý do từ chối bắt buộc từ 5 đến 500 ký tự.'; the request stays waiting

## 4. Flag Excused Absence on Daily Roster & Notify Parent (TC47 - TC51)

### TC_LEV_43 Parent sees excused days on the attendance calendar

- **Type:** Normal
- **Pre-conditions:** An approved request exists for a day whose attendance was saved
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Chuyên cần của con' (/parent/attendance), child HS001, month of an approved leave day.

**Expected results**

- The approved leave days are shown as 'Vắng có phép' once the Teacher has saved the sheet; waiting or rejected days show as 'Vắng không phép'

### TC_LEV_44 Parent tracks the processing history of a leave request

- **Type:** Normal
- **Pre-conditions:** Leave processed
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Đơn xin nghỉ học' and expand the 4-day HS001 request.

**Expected results**

- The card shows the processing timeline (Phụ huynh gửi đơn → GVCN chuyển Ban Giám Hiệu → Ban Giám Hiệu phê duyệt), 'Ý kiến phản hồi:' and the 'Bán trú:' line of the request

### TC_LEV_45 Parent cancels a request that is already approved

- **Type:** Abnormal
- **Pre-conditions:** Approved request exists
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Đơn xin nghỉ học' and look at an approved request.
3. Look for 'Hủy đơn này' (shown only while the request waits).

**Expected results**

- No 'Hủy đơn này' button on an approved request (it has 'Thu hồi đơn đã duyệt')

### TC_LEV_46 Parent withdraws an approved leave request before the lunch cutoff

- **Type:** Normal
- **Pre-conditions:** Approved request for tomorrow
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Đơn xin nghỉ học', an approved request that starts tomorrow and click 'Thu hồi đơn đã duyệt'.
3. In the dialog 'Thu hồi đơn xin nghỉ đã duyệt' enter a reason (optional) and click 'Xác nhận thu hồi đơn'.

**Expected results**

- Toast 'Đã thu hồi đơn và khôi phục suất ăn (nếu có) thành công!'
- The excused-absence marking of the future days is removed and the cancelled meals are restored for days before the cutoff
- Teacher notified 'Phụ huynh đã thu hồi đơn nghỉ đã duyệt'

### TC_LEV_47 Parent withdraws an approved request after all days passed the cutoff

- **Type:** Abnormal
- **Pre-conditions:** Approved request in the past
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open the approved request whose days are all in the past or already past the cutoff.
3. Click 'Thu hồi đơn đã duyệt'.

**Expected results**

- The withdrawal is refused: 'Tất cả các ngày trong đơn đã qua giờ chốt hoặc đã bị khóa, không thể thu hồi đơn đã duyệt.'

## 5. Review Permissions, Notifications & Input Safety (TC52 - TC57)

### TC_LEV_48 Submit a leave request with a script tag in the reason

- **Type:** Abnormal
- **Pre-conditions:** Parent linked to HS077
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đơn xin nghỉ học' (/parent/leave-requests) and click 'Gửi đơn xin nghỉ mới'.
3. Select HS077; one school day next week; 'Lý do xin nghỉ học' = '\<script\>alert(1)\</script\> nghỉ khám'.
4. Click 'Gửi đơn xin nghỉ'.

**Expected results**

- Toast 'Lý do xin nghỉ học không được chứa thẻ HTML, ký tự '\<', '\>' hoặc mã kịch bản.'; nothing is submitted and no script runs

### TC_LEV_50 Teacher approves a one-day leave request of the homeroom class

- **Type:** Normal
- **Pre-conditions:** A pending one-day request of HS001
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Duyệt đơn xin nghỉ' (/teacher/leave-requests).
3. Open the waiting request of HS001 (1A) and approve it.

**Expected results**

- Toast 'GVCN đã phê duyệt đơn thành công! …'; the parent is notified 'Đơn xin nghỉ/vắng học đã được chấp thuận.'

### TC_LEV_51 Parent is notified when the teacher decides the request

- **Type:** Normal
- **Pre-conditions:** A request was just approved
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A and HS077 in 2A) at http://localhost:5173/login.
2. After the teacher decided a request, open the notification bell as the parent.

**Expected results**

- The unread count increases by 1 and the notification of the decision is listed

### TC_LEV_52 Teacher of another class reviews the request

- **Type:** Abnormal
- **Pre-conditions:** A request of HS001 (1A) exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Teacher (teacher9@sawp.edu.vn / Password@123, homeroom of 4A) at http://localhost:5173/login.
2. Open /teacher/leave-requests/\<id\> of a request of HS001 (class 1A) directly in the address bar.

**Expected results**

- The request cannot be opened by a teacher of another class: the page shows 'Không tìm thấy đơn xin nghỉ này'; the request stays waiting

### TC_LEV_54 Another parent opens the detail of a leave request

- **Type:** Abnormal
- **Pre-conditions:** A request of parent1 exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent2@gmail.com / Password@123) at http://localhost:5173/login.
2. Login as parent2@gmail.com and open /parent/leave-requests.

**Expected results**

- The leave requests of HS001 are not listed for parent2

### TC_LEV_55 Teacher reviews a request that was already processed

- **Type:** Abnormal
- **Pre-conditions:** An approved request exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open the same waiting request (/teacher/leave-requests/\<id\>) in two browser tabs.
3. Approve it in the first tab, then approve it in the second tab.

**Expected results**

- The second decision is refused: 'Đơn đã được xử lý trước đó với trạng thái: Approved.'; the first decision is kept

## 6. Review Endpoint Access (OVR-60) (TC58 - TC59)

### TC_LEV_56 Office Staff reviews a leave request

- **Type:** Abnormal
- **Pre-conditions:** A pending leave request exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the sidebar of 'Giáo vụ & Văn phòng' and look for 'Duyệt đơn xin nghỉ'; then open /teacher/leave-requests in the address bar.

**Expected results**

- Office Staff take no part in the leave review (OVR-60): the menu has no leave review entry and /teacher/leave-requests redirects to /dashboard with 'Bạn không có quyền truy cập trang này.'

### TC_LEV_57 Admin reviews a leave request

- **Type:** Abnormal
- **Pre-conditions:** A pending leave request exists
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the sidebar of 'Quản trị hệ thống' and look for the leave requests; then open /teacher/leave-requests in the address bar.

**Expected results**

- The Administrator neither sees nor decides leave requests (OVR-19, OVR-60): no menu entry and /teacher/leave-requests redirects to /dashboard with 'Bạn không có quyền truy cập trang này.'
