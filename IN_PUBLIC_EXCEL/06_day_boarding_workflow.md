# Day Boarding Workflow

60 test cases. Validate the Day Boarding Service Management workflow (SRS 1.2.5) end-to-end: Service Staff configures service days, cutoff (06:00–11:00) and menu (≤ 250 characters); the registration window opens; parent views the menu, registers / cancels monthly lunch before the cutoff; the system confirms or rejects (closed day, cutoff, duplicate, approved leave); a daily class boarding roster is generated after absence deductions; Service Staff finalizes (locks) and unlocks the day with a reason, restores meals after the cutoff with a reason, and the history and reports (≤ 92 days) are available. Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Configure Monthly Boarding Period, Cutoff & Menu (TC01 - TC10)

### TC_BDS_01 Configure a serving week with cutoff and menu

- **Type:** Normal
- **Pre-conditions:** Logged in as Service Staff; a weekly menu exists (e.g. created in 'Thiết kế & Áp dụng Thực đơn tuần'); the week has no locked day
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary) and pick a future weekday.
3. Click 'Cấu hình ngày'; in '1. TRẠNG THÁI PHỤC VỤ TRONG NGÀY' choose 'Đang mở phục vụ'; '2. HẠN ĐĂNG KÝ / HỦY SUẤT ĂN' = 08:15.
4. In '3. CHỌN BỘ THỰC ĐƠN TUẦN ÁP DỤNG' choose a weekly menu (the preview shows its dishes) and tick 'Áp dụng cho toàn bộ tuần học đang chọn'.
5. Click 'Lưu cấu hình phục vụ'.

**Expected results**

- Toast 'Đã cập nhật cấu hình cho 5 ngày trong tuần!' (N = the open school days of the week; holidays and locked days are skipped)
- The 5 days are saved as serving with cutoff 08:15 and the chosen menu; audit log records the change (BR-27)

### TC_BDS_02 Configure a cutoff time of exactly 06:00 (earliest allowed)

- **Type:** Boundary
- **Pre-conditions:** Date is a future weekday, not locked
- **Results in the workbook:** round 1 Passed (2026-11-03); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary), pick a future serving weekday in 'Chọn ngày xem suất ăn' and click 'Cấu hình ngày' (dialog 'Cấu hình Ngày Phục Vụ Bán Trú').
3. Keep 'Đang mở phục vụ'; set '2. HẠN ĐĂNG KÝ / HỦY SUẤT ĂN' = 06:00.
4. Click 'Lưu cấu hình phục vụ'.

**Expected results**

- The configuration is saved (toast 'Đã cập nhật cấu hình ngày phục vụ!' style success) and the day shows the cutoff 06:00 ('Hạn hủy suất: 06:00')

### TC_BDS_03 Configure a cutoff time of 05:59 (before the allowed range)

- **Type:** Boundary
- **Pre-conditions:** Date is a future weekday
- **Results in the workbook:** round 1 Passed (2026-11-04); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary), pick a future serving weekday in 'Chọn ngày xem suất ăn' and click 'Cấu hình ngày' (dialog 'Cấu hình Ngày Phục Vụ Bán Trú').
3. Set '2. HẠN ĐĂNG KÝ / HỦY SUẤT ĂN' = 05:59.
4. Click 'Lưu cấu hình phục vụ'.

**Expected results**

- Toast 'Giờ chốt suất ăn phải nằm trong khoảng 06:00 đến 11:00 (trước giờ ăn trưa).'; nothing is saved

### TC_BDS_04 Configure a cutoff time of exactly 11:00 (latest allowed)

- **Type:** Boundary
- **Pre-conditions:** Date is a future weekday
- **Results in the workbook:** round 1 Passed (2026-11-05); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary), pick a future serving weekday in 'Chọn ngày xem suất ăn' and click 'Cấu hình ngày' (dialog 'Cấu hình Ngày Phục Vụ Bán Trú').
3. Keep 'Đang mở phục vụ'; set '2. HẠN ĐĂNG KÝ / HỦY SUẤT ĂN' = 11:00.
4. Click 'Lưu cấu hình phục vụ'.

**Expected results**

- The configuration is saved (toast 'Đã cập nhật cấu hình ngày phục vụ!' style success) and the day shows the cutoff 11:00 ('Hạn hủy suất: 11:00')

### TC_BDS_05 Configure a cutoff time of 11:01 (after the allowed range)

- **Type:** Boundary
- **Pre-conditions:** Date is a future weekday
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary), pick a future serving weekday in 'Chọn ngày xem suất ăn' and click 'Cấu hình ngày' (dialog 'Cấu hình Ngày Phục Vụ Bán Trú').
3. Set '2. HẠN ĐĂNG KÝ / HỦY SUẤT ĂN' = 11:01.
4. Click 'Lưu cấu hình phục vụ'.

**Expected results**

- Toast 'Giờ chốt suất ăn phải nằm trong khoảng 06:00 đến 11:00 (trước giờ ăn trưa).'; nothing is saved

### TC_BDS_06 Closing reason of exactly 250 characters

- **Type:** Boundary
- **Pre-conditions:** Date is a future weekday, not locked; no registration on that day (otherwise meals are cancelled)
- **Results in the workbook:** round 1 Passed (2026-11-07); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary), pick a future serving weekday in 'Chọn ngày xem suất ăn' and click 'Cấu hình ngày' (dialog 'Cấu hình Ngày Phục Vụ Bán Trú').
3. Choose 'Tạm nghỉ phục vụ'; in '3. LÝ DO NGHỈ PHỤC VỤ BÁN TRÚ (GỬI THÔNG BÁO PHỤ HUYNH)' enter 250 characters ('a' × 250).
4. Click 'Lưu cấu hình phục vụ'.

**Expected results**

- The configuration is saved; the day is shown as closed with the 250-character reason

### TC_BDS_07 Closing reason of 251 characters

- **Type:** Boundary
- **Pre-conditions:** Date is a future weekday
- **Results in the workbook:** round 1 Passed (2026-11-08); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary), pick a future serving weekday in 'Chọn ngày xem suất ăn' and click 'Cấu hình ngày' (dialog 'Cấu hình Ngày Phục Vụ Bán Trú').
3. Choose 'Tạm nghỉ phục vụ'; enter 251 characters ('a' × 251) in the closing reason.
4. Click 'Lưu cấu hình phục vụ'.

**Expected results**

- Toast 'Ghi chú không được vượt quá 250 ký tự.' (server: 'Ghi chú / thực đơn không được vượt quá 250 ký tự.'); nothing is saved

### TC_BDS_08 Close service on a holiday

- **Type:** Normal
- **Pre-conditions:** The date is a future weekday
- **Results in the workbook:** round 1 Passed (2026-11-09); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary); pick a future weekday (e.g. a public holiday).
3. Click 'Cấu hình ngày'; choose 'Tạm nghỉ phục vụ'; enter the reason 'Nghỉ lễ Ngày Nhà giáo Việt Nam'; leave 'Áp dụng cho toàn bộ tuần học đang chọn' unticked.
4. Click 'Lưu cấu hình phục vụ'.

**Expected results**

- The day is saved as closed ('Đóng dịch vụ ngày'); parents cannot register this date (BR-30; error 'Dịch vụ ăn trưa không khả dụng cho ngày đã chọn.' / 'Ngày dd/MM/yyyy không phục vụ ăn trưa.')

### TC_BDS_09 Closing a day automatically cancels the existing registrations

- **Type:** Normal
- **Pre-conditions:** HS001 and HS031 registered for the day
- **Results in the workbook:** round 1 Passed (2026-11-10); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary), pick a future serving weekday in 'Chọn ngày xem suất ăn' and click 'Cấu hình ngày' (dialog 'Cấu hình Ngày Phục Vụ Bán Trú').
3. Choose 'Tạm nghỉ phục vụ' for a day on which HS001 and HS031 are registered; enter the reason 'Nghỉ đột xuất do mất điện'.
4. Click 'Lưu cấu hình phục vụ'.

**Expected results**

- Message 'Đã cập nhật cấu hình ngày phục vụ và tự động hủy 2 suất ăn đã đăng ký.'
- Parents receive 'Thông báo hủy suất ăn do đóng ngày phục vụ' (link to /parent/lunch)
- The meal-change log records the automatic cancellation

### TC_BDS_10 Change the configuration of a day that is already locked

- **Type:** Abnormal
- **Pre-conditions:** Day locked
- **Results in the workbook:** round 1 Passed (2026-11-11); round 2 Passed (2026-11-20); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Tổng hợp & Chốt suất' for a day that has been finalized ('Đã chốt suất (08:15)').
3. Click 'Cấu hình ngày' and save any change.

**Expected results**

- Error 'Ngày (dd/MM/yyyy) đã chốt sổ bán trú. Vui lòng mở khóa trước khi thay đổi cấu hình.'

## 2. Open Registration Window - Parent Views Menu & Submits Monthly Registration (TC11 - TC17)

### TC_BDS_11 Parent views the monthly boarding calendar and menu

- **Type:** Normal
- **Pre-conditions:** Service days configured
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đăng ký bán trú' (/parent/lunch); select the child HS001 in 'Chọn học sinh' and a month in 'Chọn tháng'.

**Expected results**

- The calendar of 'Bán Trú Của Con' shows the serving days with the menu, the cutoff ('Hạn chốt'), weekends / holidays as not serving and make-up Saturdays ('Ngày học bù theo lịch nhà trường'); past or locked days cannot be selected; the cards 'NGÀY NHÀ TRƯỜNG PHỤC VỤ', 'ĐÃ ĐĂNG KÝ CÒN HIỆU LỰC' and 'SUẤT ĐÃ HỦY TRONG THÁNG' show the counts

### TC_BDS_12 Register several days with standard meal

- **Type:** Normal
- **Pre-conditions:** The chosen days are before their cutoff
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đăng ký bán trú' (/parent/lunch) for HS001; select 5 open serving days after today.
3. Click 'Đăng ký ngay (5 ngày)'; the dialog 'Xác nhận Đăng ký Bán trú' shows the one-standard-meal notice (no meal-type choice, OVR-14) and 'Lưu ý mốc thay đổi suất ăn:'.
4. Click 'Xác nhận đăng ký (5 ngày)'.

**Expected results**

- Toast 'Đăng ký ăn trưa thành công. (5 ngày)'
- The days show as registered; notification 'Xác nhận đăng ký bán trú' lists the days (BR-42); Service Staff is notified 'Phụ huynh đăng ký bán trú cho học sinh'

### TC_BDS_13 Register all remaining open days of the month

- **Type:** Normal
- **Pre-conditions:** Open days remain
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đăng ký bán trú' (/parent/lunch) for HS031; click 'Chọn tất cả ngày còn mở (N)'.
3. Click 'Đăng ký ngay (N ngày)' and 'Xác nhận đăng ký (N ngày)'.

**Expected results**

- All open serving days of the month (not weekends, not past cutoffs, not closed) are registered; toast 'Đăng ký ăn trưa thành công. (N ngày)'; when none is left the toast is 'Không còn ngày phục vụ nào đang mở để đăng ký thêm trong tháng này.'

### TC_BDS_20 Parent registers a day on which the service is closed

- **Type:** Abnormal
- **Pre-conditions:** Day closed by Service Staff
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đăng ký bán trú' (/parent/lunch) for HS001; try to select a day marked closed ('Không phục vụ').

**Expected results**

- The closed day is not selectable

### TC_BDS_21 Registration is rejected after the day-specific cutoff has passed

- **Type:** Boundary
- **Pre-conditions:** Day-specific cutoff
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary), pick the day in 'Chọn ngày xem suất ăn' and click 'Cấu hình ngày' (dialog 'Cấu hình Ngày Phục Vụ Bán Trú').
3. Keep 'Đang mở phục vụ', set the cutoff 07:30 and save.
4. Login as parent1 after 07:30 on that day (use the clock-shift tool) and try to register HS031 for that day.

**Expected results**

- The cutoff 07:30 is saved; the parent's registration is refused with 'Đã quá thời hạn đăng ký (07:30) cho ngày dd/MM/yyyy.'

### TC_BDS_22 Parent registers a day after the cutoff time has passed

- **Type:** Abnormal
- **Pre-conditions:** Time is after the cutoff
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đăng ký bán trú' (/parent/lunch) for HS031 after the cutoff time of today (e.g. after 08:15).
3. Select today (if selectable) and click 'Đăng ký ngay'.

**Expected results**

- Error 'Đã quá thời hạn đăng ký hoặc hủy ăn trưa cho ngày này.' (or 'Đã quá thời hạn đăng ký (08:15) cho ngày dd/MM/yyyy.'); nothing is registered

### TC_BDS_23 Parent registers a day that is already covered by an approved leave

- **Type:** Abnormal
- **Pre-conditions:** HS001 has an approved leave on the day
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đăng ký bán trú' (/parent/lunch) for HS001; select a day on which HS001 has an approved leave request.
3. Click 'Đăng ký ngay'.

**Expected results**

- Toast 'Ngày này học sinh đang có đơn xin nghỉ đã được phê duyệt. Vui lòng thu hồi đơn xin nghỉ trước khi đăng ký lại suất ăn.'

## 3. Cancel Daily Registration Before Cutoff (TC18 - TC21)

### TC_BDS_25 Cancel a future day registration

- **Type:** Normal
- **Pre-conditions:** 2026-11-12 registered
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đăng ký bán trú' (/parent/lunch) for HS001; click the cancel control of a registered future day (dialog 'Hủy đăng ký suất ăn bán trú', 'Trước giờ chốt 08:15').
3. Enter 'Lý do hủy suất ăn' = 'Cháu đi khám răng buổi trưa' and click 'Xác nhận hủy suất ăn'.

**Expected results**

- Toast 'Đã hủy đăng ký ăn trưa.'; the day shows cancelled ('Đã hủy') with the option to register again; the kitchen log shows 'Phụ huynh hủy trực tiếp'; notification 'Đã hủy đăng ký suất ăn bán trú'

### TC_BDS_26 Cancel a registration with a 301-character reason

- **Type:** Boundary
- **Pre-conditions:** HS001 registered for a future day
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đăng ký bán trú' (/parent/lunch) for HS001; open the cancel dialog of a registered future day.
3. Enter a reason of 301 characters and click 'Xác nhận hủy suất ăn'.

**Expected results**

- Error 'Lý do hủy suất ăn không được vượt quá 300 ký tự.'; the registration stays active

### TC_BDS_27 Parent cancels a registration after the cutoff time has passed

- **Type:** Abnormal
- **Pre-conditions:** Time is after the cutoff; HS001 registered today
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đăng ký bán trú' (/parent/lunch) for HS001 after the cutoff time of today; try to cancel today's registration.

**Expected results**

- Error 'Đã quá thời hạn đăng ký hoặc hủy ăn trưa cho ngày này.'; the registration stays (only Service Staff restore, OVR-45)

### TC_BDS_29 Re-register a previously cancelled day

- **Type:** Normal
- **Pre-conditions:** 2026-11-12 cancelled
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đăng ký bán trú' (/parent/lunch) for HS001; on a cancelled future day (shown 'Đã hủy') select it again and register ('Đăng ký ngay (1 ngày)' \> 'Xác nhận đăng ký (1 ngày)').

**Expected results**

- Toast 'Đăng ký ăn trưa thành công. (1 ngày)'; the cancelled record is re-activated (no second row) (BR-29)

## 4. Generate Daily Class Boarding Roster (Deduct Absences) & Review Dietary Warnings (TC22 - TC24)

### TC_BDS_30 Service Staff views the daily student meal list by class

- **Type:** Normal
- **Pre-conditions:** Registrations exist
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Danh sách nhận suất' (/service/headcount?tab=students) for a past or today's serving day.
3. In 'Tất cả các lớp' choose class 1A and in the status filter 'Đang còn hiệu lực (Thực ăn)' (other options 'Đã hủy trong ngày', 'Tất cả bản ghi đăng ký').

**Expected results**

- The table shows STT, Mã HS, 'Họ và tên học sinh', Lớp, 'Khay ăn', 'Trạng thái' and 'Ghi chú / Lý do hủy'; only lunch-related data is shown (BR-08); there is no diet or allergy column (OVR-14); the search box 'Tìm tên hoặc mã học sinh...' filters the rows

### TC_BDS_31 Daily headcount excludes cancellations and leave/attendance deductions

- **Type:** Normal
- **Pre-conditions:** Attendance/leave processed today
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary) for today after attendance and leave approvals.
3. Compare each class row: 'Tổng Đăng Ký', 'Đã Hủy', 'Thực Nấu'.

**Expected results**

- 'Thực nấu' = 'Tổng đăng ký' − 'Đã hủy' for each class (the cards show 'TỔNG SUẤT THỰC NẤU' = Σ and 'TỔNG ĐÃ HỦY HỢP LỆ' = Σ); cancellations come from parents, leave requests and excused absences only (an unexcused absence does not cancel a meal) (BR-32)

### TC_BDS_32 Service Staff reviews the meal change log

- **Type:** Normal
- **Pre-conditions:** Changes occurred today
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Nhật ký biến động' (/service/headcount?tab=logs) for today; filter each type.

**Expected results**

- Entries listed with 'Thời gian', 'Học sinh & Lớp', 'Loại biến động' ('Tự hủy từ đơn xin nghỉ' / 'Phụ huynh báo hủy' / 'Khôi phục suất ăn'), 'Lý do / Căn cứ', 'Mốc chốt'; the search box 'Tìm tên, mã học sinh, lớp hoặc lý do...' filters them

## 5. Finalize Daily Meal Headcount, Unlock / Exceptional Restore, Prepare Meals, Reports & Archive Records (TC25 - TC40)

### TC_BDS_33 Finalize (lock) the daily headcount

- **Type:** Normal
- **Pre-conditions:** Today serving
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary) for today and click 'Chốt Suất (08:15)'.
3. In the dialog 'Chốt số liệu Bán trú lúc 08:15' enter the note 'Gửi bếp: 1A 28 suất, 1B 27 suất, 1C 28 suất'.
4. Click 'Xác nhận chốt số liệu'.

**Expected results**

- Toast 'Đã chốt số liệu suất ăn gửi nhà bếp thành công (Mốc 08:15)!' (server: 'Đã chốt danh sách suất ăn gửi nhà bếp thành công (mốc 08:15)'); the day is locked and the button reads 'Đã chốt suất (08:15) • \<name\>'

### TC_BDS_90 Finalize the day without any registration is allowed / kitchen finalize note is optional

- **Type:** Normal
- **Pre-conditions:** Today is a serving day not yet finalized
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary) for today and click 'Chốt Suất (08:15)'; leave the note empty; click 'Xác nhận chốt số liệu'.

**Expected results**

- The day is finalized (the note is optional) and the button reads 'Đã chốt suất (08:15)'

### TC_BDS_34 Lock a future day

- **Type:** Abnormal
- **Pre-conditions:** Tomorrow is a serving day
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary) and pick tomorrow.

**Expected results**

- The button 'Chốt Suất' is disabled (hint 'Chỉ được chốt suất cho ngày hôm nay hoặc ngày đã qua')

### TC_BDS_35 Lock a day that is already locked

- **Type:** Abnormal
- **Pre-conditions:** Today locked
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Tổng hợp & Chốt suất' for today (already finalized).

**Expected results**

- The button shows 'Đã chốt suất' and cannot be used again

### TC_BDS_36 Lock a day with a 251-character note

- **Type:** Boundary
- **Pre-conditions:** Today is serving and not locked
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary) for today, click 'Chốt Suất (08:15)'.
3. Enter the note with 251 characters ('a' × 251).
4. Click 'Xác nhận chốt số liệu'.

**Expected results**

- Error 'Ghi chú chốt suất không được vượt quá 250 ký tự.'; the day is not locked

### TC_BDS_37 Parent registers or cancels after the day is locked

- **Type:** Abnormal
- **Pre-conditions:** Day locked
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Pre-condition: today is finalized by the kitchen (even before 08:15).
3. Open 'Cổng phụ huynh' \> 'Đăng ký bán trú' (/parent/lunch); try to cancel HS001's registration today and to register HS031 today.

**Expected results**

- Both are refused with 'Đã quá thời hạn đăng ký hoặc hủy ăn trưa cho ngày này.' (BR-28)

### TC_BDS_38 Service Staff restores a cancelled meal after the cutoff with a reason

- **Type:** Normal
- **Pre-conditions:** Cutoff passed; a cancelled registration exists
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Danh sách nhận suất' for today, status 'Đã hủy trong ngày', find a cancelled student.
3. Click 'Khôi phục suất' (dialog 'Khôi phục suất ăn: \<name\>'), enter the reason 'Phụ huynh gọi báo cháu vẫn ăn trưa' and confirm.

**Expected results**

- Toast 'Đã khôi phục suất ăn cho \<name\>!'; the meal counts again in the headcount
- The warning notification 'Cảnh báo: Khôi phục suất ăn sau giờ chốt' with the reason is written; the log shows 'Khôi phục suất ăn'

### TC_BDS_39 Service Staff restores a meal after the cutoff without a reason

- **Type:** Abnormal
- **Pre-conditions:** Cutoff passed; a cancelled registration exists
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Danh sách nhận suất' for today, a student whose registration was cancelled.
3. Click 'Khôi phục suất', leave the reason empty and confirm.

**Expected results**

- Toast 'Lý do khôi phục suất ăn phải từ 5 đến 250 ký tự.' (server: 'Bắt buộc phải nhập lý do khi khôi phục suất ăn sau giờ chốt.')

### TC_BDS_41 Unlock a locked day with a reason

- **Type:** Normal
- **Pre-conditions:** Day locked
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary) for a locked day and click 'Mở khóa ngày'.
3. In the dialog 'Mở khóa ngày bán trú (dd/MM/yyyy)' enter the reason 'Chốt nhầm số liệu lớp 1B' and confirm.

**Expected results**

- Toast 'Đã mở khóa ngày bán trú dd/MM/yyyy thành công.'; the day can be configured and registered again

### TC_BDS_42 Unlock a locked day without a reason

- **Type:** Abnormal
- **Pre-conditions:** Day locked
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Tổng hợp & Chốt suất' for a locked day and click 'Mở khóa ngày'.
3. Leave the reason empty and confirm.

**Expected results**

- Toast 'Bắt buộc phải nhập lý do mở khóa ngày bán trú.'; the day stays locked

### TC_BDS_45 Historical lunch data remains queryable

- **Type:** Normal
- **Pre-conditions:** Past data exists
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /service/headcount?tab=summary and pick a past date.

**Expected results**

- The past day's headcount, class table and logs are displayed read-only (BR-55)

### TC_BDS_46 Generate the lunch report for exactly 92 days

- **Type:** Boundary
- **Pre-conditions:** Lunch data exists
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo thống kê' (/service/headcount?tab=report).
3. Select 'Từ ngày' and 'Đến ngày' so that the range is 92 days.

**Expected results**

- The report is generated: cards 'NGÀY PHỤC VỤ', 'TỔNG SUẤT THỰC NẤU', 'TỔNG ĐÃ HỦY HỢP LỆ' and the table by grade 'Tổng Đăng Ký', 'Đã Hủy', 'Thực Nấu'

### TC_BDS_47 Generate the lunch report for 93 days

- **Type:** Boundary
- **Pre-conditions:** Lunch data exists
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo thống kê'.
3. Select 'Từ ngày' and 'Đến ngày' so that the range is 93 days.

**Expected results**

- Toast 'Khoảng thời gian báo cáo tối đa 92 ngày.'; no report is generated

### TC_BDS_48 Generate the lunch report with the start date after the end date

- **Type:** Abnormal
- **Pre-conditions:** Report tab opened
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo thống kê'.
3. Select 'Từ ngày' later than 'Đến ngày' and load.

**Expected results**

- Toast 'Từ ngày phải trước hoặc bằng Đến ngày.'

### TC_BDS_49 Generate the lunch report without dates

- **Type:** Abnormal
- **Pre-conditions:** Report tab opened
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo thống kê'.
3. Clear 'Từ ngày' and 'Đến ngày' and load.

**Expected results**

- Toast 'Vui lòng chọn đầy đủ Từ ngày và Đến ngày.'

### TC_BDS_91 Export the daily class summary and the period report to CSV

- **Type:** Normal
- **Pre-conditions:** Data exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. On 'Tổng hợp & Chốt suất' click 'Xuất CSV ngày'; on 'Báo cáo thống kê' click 'Xuất CSV'.

**Expected results**

- Toasts 'Đã xuất file CSV tổng hợp ngày!' / 'Đã xuất file CSV báo cáo thống kê suất ăn.'; the files hold the headers 'BẢNG TỔNG HỢP SUẤT ĂN BÁN TRÚ THEO NGÀY' and 'BÁO CÁO THỐNG KÊ SUẤT ĂN BÁN TRÚ THEO KỲ'; with no data: 'Chưa có dữ liệu báo cáo để xuất CSV.'

## 6. Dish Library & Weekly Menu Templates (UC-33, UC-34) (TC41 - TC54)

### TC_BDS_50 Service Staff adds a dish

- **Type:** Normal
- **Pre-conditions:** Dish library opened
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Tổng hợp & Chốt suất' \> 'Quản lý Thư viện món ăn' (dialog 'Thư Viện Món Ăn Bán Trú').
3. Choose 'Chọn cách thêm món ăn' = add one dish; enter the name 'Cá hồi áp chảo sốt cam' and the group 'Món mặn chính'; click 'Thêm vào thư viện'.

**Expected results**

- Toast 'Đã thêm món ăn mới vào thư viện.'; the dish is listed (counter '12 món đang dùng')

### TC_BDS_51 Service Staff edits a dish

- **Type:** Normal
- **Pre-conditions:** A test dish exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. In the dish library click 'Sửa món' on the new dish, change the name and click 'Lưu cập nhật'.

**Expected results**

- Toast 'Đã cập nhật thông tin món ăn.'; the new name is shown in the list

### TC_BDS_52 Add a dish with an empty name

- **Type:** Abnormal
- **Pre-conditions:** Dish library opened
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. In the dish library leave the name empty and click 'Thêm vào thư viện'.

**Expected results**

- Toast 'Vui lòng nhập tên món ăn.'

### TC_BDS_53 Add a dish with a 300-character name

- **Type:** Boundary
- **Pre-conditions:** Dish library opened
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. In the dish library enter a dish name of 300 characters and save.

**Expected results**

- Error 'Tên món ăn không được để trống và tối đa 120 ký tự.' (the field is limited to 120 characters)

### TC_BDS_54 Add a dish whose name contains a script tag

- **Type:** Abnormal
- **Pre-conditions:** Dish library opened
- **Results in the workbook:** round 1 Failed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. In the dish library enter the dish name '\<script\>x\</script\>' and save.

**Expected results**

- Toast 'Tên món ăn không được chứa ký tự "\<" hoặc "\>".'; the dish is not saved

### TC_BDS_55 Add a dish with an existing name

- **Type:** Abnormal
- **Pre-conditions:** Dish 'Cá hồi' exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' \> 'Thư viện món'; in the dish library add a dish named 'Cá hồi' that already exists.

**Expected results**

- Error 'Món ăn "Cá hồi" đã tồn tại trong thư viện.'

### TC_BDS_58 Service Staff creates a weekly menu template

- **Type:** Normal
- **Pre-conditions:** A test dish exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Thiết kế & Áp dụng Thực đơn tuần' (dialog 'Thực Đơn Tuần'), click 'Tạo thực đơn tuần mới'.
3. Enter the name 'Thực đơn Tuần Z' and choose at least one dish for Thứ 2; click 'Lưu thực đơn tuần'.

**Expected results**

- Toast 'Đã tạo thực đơn tuần thành công.'; the template is listed in the left list ('Thực đơn Tuần Z', 1 lượt món cấu hình)

### TC_BDS_59 Create a weekly menu template with an empty name

- **Type:** Abnormal
- **Pre-conditions:** Menu templates opened
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. In 'Tạo thực đơn tuần mới' leave the name empty and click 'Lưu thực đơn tuần'.

**Expected results**

- Toast 'Vui lòng nhập tên thực đơn tuần.'

### TC_BDS_60 Create a weekly menu template without any dish

- **Type:** Abnormal
- **Pre-conditions:** Menu templates opened
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. In 'Tạo thực đơn tuần mới' enter a name but choose no dish; click 'Lưu thực đơn tuần'.

**Expected results**

- Toast 'Vui lòng chọn ít nhất 1 món ăn cho thực đơn tuần.'

### TC_BDS_61 Apply a template with 'from' date after 'to' date

- **Type:** Boundary
- **Pre-conditions:** A template exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123).
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' \> 'Thực đơn tuần', select a template.
3. In 'TỪ NGÀY' choose 2026-12-10, then in 'ĐẾN NGÀY' choose 2026-12-05 (earlier than the from date).

**Expected results**

- The UI keeps the range valid: when 'ĐẾN NGÀY' is earlier than 'TỪ NGÀY' the other date is moved to the same day (both show 05/12/2026), so 'Áp dụng thực đơn' is never sent with from \> to. The toast 'Khoảng ngày áp dụng không hợp lệ.' is only a fallback (server: 'Khoảng ngày áp dụng thực đơn tuần không hợp lệ (tối đa 62 ngày).')

### TC_BDS_62 Delete a dish that is used by a menu template

- **Type:** Boundary
- **Pre-conditions:** Dish used in a template
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Delete the test dish ('Xóa / Ngưng dùng') while the template still contains it.

**Expected results**

- Toast 'Món "\<name\>" đang được sử dụng trong thực đơn nên đã được chuyển sang trạng thái Ngưng dùng.'; the dish is kept and shows the badge 'Ngưng dùng' (counter drops to 11 món đang dùng)

### TC_BDS_63 Service Staff deletes a menu template

- **Type:** Normal
- **Pre-conditions:** A test template exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Delete the test template with 'Xóa thực đơn tuần' and confirm.

**Expected results**

- Toast 'Đã xóa thực đơn tuần "\<name\>".' (deleted immediately, no confirm dialog); the template disappears from the list

### TC_BDS_64 Service Staff deletes an unused dish

- **Type:** Normal
- **Pre-conditions:** An unused test dish exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123).
2. Open 'Thư viện món', add a new dish that is not in any menu or template, then delete it with 'Xóa / Ngưng dùng'.

**Expected results**

- Toast 'Đã xóa món "\<name\>" khỏi thư viện.'; the dish disappears from the list

### TC_BDS_93 Service Staff sends the registration-window notice to parents

- **Type:** Normal
- **Pre-conditions:** Logged in as Service Staff
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary); click 'Gửi thông báo kỳ đăng ký bán trú 25–28 cuối tháng tới toàn bộ Phụ huynh'; choose a valid month 'YYYY-MM' and an optional note; send.

**Expected results**

- Toast 'Đã gửi thông báo đăng ký bán trú tới N phụ huynh.'; a past month gives 'Không thể gửi thông báo đăng ký bán trú cho tháng trong quá khứ (MM/yyyy).'; a note over 300 characters gives 'Ghi chú bổ sung tối đa 300 ký tự.'

## 7. Kitchen Live Board & Access Control (UC-36, UC-37) (TC55 - TC56)

### TC_BDS_70 Service Staff opens the live board of a serving day

- **Type:** Normal
- **Pre-conditions:** The day is a serving day
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Báo cáo suất ăn Bếp' \> 'Tổng hợp & Chốt suất' (/service/headcount?tab=summary) and pick a serving day.

**Expected results**

- The page shows the serving state ('Đang mở phục vụ'), the lock state, the class counts and the day's menu

### TC_BDS_72 Parent opens the kitchen live board

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Parent
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Open /service/headcount in the address bar.

**Expected results**

- The page redirects to /dashboard with 'Bạn không có quyền truy cập trang này.'

## 8. Restore Meal, Registration & Report Access Rules (OVR-45, OVR-60) (TC57 - TC60)

### TC_BDS_86 Admin opens the parent lunch page

- **Type:** Abnormal
- **Pre-conditions:** Logged in as Admin
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Admin (admin@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/parent/lunch.

**Expected results**

- The user is redirected to /dashboard with a toast 'Bạn không có quyền truy cập trang này.'

### TC_BDS_87 The registration dialog offers one standard meal and no note

- **Type:** Normal
- **Pre-conditions:** Parent1 logged in; month with open days (e.g. January 2027 for HS001)
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001, HS031 and HS077) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Đăng ký bán trú' (/parent/lunch) for HS001; select two open days and click 'Đăng ký ngay (2 ngày)'.
3. Read the dialog 'Xác nhận Đăng ký Bán trú' without confirming.

**Expected results**

- The dialog shows the notice about the single standard meal and 'Lưu ý mốc thay đổi suất ăn:' with the cutoff; there is no meal-type selection and no note field; the confirm button reads 'Xác nhận đăng ký (2 ngày)'

### TC_BDS_88 Service Staff applies the cutoff time to the whole selected week

- **Type:** Normal
- **Pre-conditions:** A future week without locked days
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /service/headcount?tab=summary, pick a future week day, click 'Cấu hình ngày'.
3. Set the cutoff 08:30, tick 'Áp dụng cho toàn bộ tuần học đang chọn' and click 'Lưu cấu hình phục vụ'.

**Expected results**

- Toast 'Đã cập nhật cấu hình cho N ngày trong tuần!' (N = the open, unlocked serving days of the week; holidays are skipped); each day shows the cutoff 08:30

### TC_BDS_89 Export the student receipt list to CSV

- **Type:** Boundary
- **Pre-conditions:** Registrations exist
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Service Staff (kitchen1@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Danh sách nhận suất' and click 'Xuất CSV DS' for a day with registrations.

**Expected results**

- A CSV file with the columns Mã HS, Họ và tên, Lớp, Trạng thái, Ghi chú is downloaded and matches the table; toast 'Đã xuất danh sách vận hành bán trú (.csv) thành công.'
