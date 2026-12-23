# School Board Feature

21 test cases. Validate School Board-facing features not covered by the workflow sheets: role-based menu and dashboard, proposal counters, status tabs, type filter and search of the approval page, proposal detail, issued document download, audit log viewing and route protection. Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Navigation, Dashboard & Route Protection (TC01 - TC03)

### TC_SBD_01 School Board sees the Board menus after login

- **Type:** Normal
- **Pre-conditions:** Logged in as School Board
- **Results in the workbook:** round 1 Pending; round 2 Passed (2026-11-20)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Expand every group of the left sidebar.
3. Verify the menu items.

**Expected results**

- Sidebar shows 'Tổng quan', the group 'Báo cáo suất ăn Bếp' and the group 'Ban giám hiệu' (Hồ sơ học sinh, Lớp học & Xếp lớp, Phê duyệt đơn cấp trường, Duyệt đơn xin nghỉ, Theo dõi chuyên cần, Sổ liên lạc lớp, Danh sách bán trú, Báo cáo bán trú, Danh sách nhân sự, Nhật ký hệ thống, Phát thông báo trường)
- No Parent, Teacher, Office-only (Xử lý đơn hành chính, Tài khoản phụ huynh, Lịch năm học) or Admin menu is displayed

### TC_SBD_02 School Board opens the student records read-only

- **Type:** Normal
- **Pre-conditions:** Logged in as School Board
- **Results in the workbook:** round 1 Passed (2026-11-03); round 2 Passed (2026-11-21)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/students.

**Expected results**

- The page opens read-only: the Board reads the student records (menu 'Hồ sơ học sinh') but has no create / import / edit control (OVR-48)

### TC_SBD_03 School Board opens a page that belongs to another role (/office/requests)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as School Board
- **Results in the workbook:** round 1 Passed (2026-11-04); round 2 Passed (2026-11-20)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/office/requests.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown

## 2. Approval Page Overview, Filters, Detail & Document Download (TC04 - TC15)

### TC_SBD_04 Proposal counters match the status tabs

- **Type:** Normal
- **Pre-conditions:** Seeded proposals wait for the Board (a transfer of HS002 to 1B and a document of HS002 endorsed by Office) and at least one approved / rejected proposal exists
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-20)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Phê duyệt đơn cấp trường' (/board/requests).
3. Compare the counters 'ĐƠN CHỜ BGH DUYỆT', 'ĐÃ PHÊ DUYỆT', 'ĐÃ TỪ CHỐI', 'TỔNG SỐ HỒ SƠ' with the tab badges 'Chờ BGH duyệt', 'Đã trả Giáo vụ sửa', 'Đã phê duyệt', 'Đã từ chối', 'Tất cả hồ sơ'.

**Expected results**

- Every counter equals the badge of its tab and the total equals the sum of all states

### TC_SBD_21 School Board approves a transfer proposal with an effective date

- **Type:** Normal
- **Pre-conditions:** A seeded transfer is waiting for the Board
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /board/requests, tab 'Chờ BGH duyệt', 'Phê duyệt / Từ chối' on the transfer of HS002 to 1B.
3. Choose the approval, adjust 'Ngày có hiệu lực chính thức' and confirm.

**Expected results**

- The proposal moves to 'Đã phê duyệt' with the effective date; Office Staff can apply it from that date ('Áp dụng chuyển lớp'); the Board has no option to return a transfer to the Office

### TC_SBD_05 Open the Approved tab

- **Type:** Normal
- **Pre-conditions:** At least one approved proposal exists
- **Results in the workbook:** round 1 Passed (2026-11-03); round 2 Passed (2026-11-21)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /board/requests and click the tab 'Đã phê duyệt'.
3. Verify the list.

**Expected results**

- Only approved proposals are listed and their count equals the tab badge

### TC_SBD_06 Open the Rejected tab

- **Type:** Normal
- **Pre-conditions:** At least one rejected proposal exists
- **Results in the workbook:** round 1 Passed (2026-11-04); round 2 Passed (2026-11-22)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /board/requests and click the tab 'Đã từ chối'.
3. Verify the list.

**Expected results**

- Only rejected proposals are listed and their count equals the tab badge; with none: 'Không có hồ sơ nào bị từ chối'

### TC_SBD_07 Open the All records tab

- **Type:** Normal
- **Pre-conditions:** Proposals exist
- **Results in the workbook:** round 1 Passed (2026-11-05); round 2 Passed (2026-11-23)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /board/requests and click the tab 'Tất cả hồ sơ'.
3. Verify the list.

**Expected results**

- All proposals of every state are listed and the count equals 'TỔNG SỐ HỒ SƠ'

### TC_SBD_08 Filter the approval page by 'Đề xuất Chuyển lớp'

- **Type:** Normal
- **Pre-conditions:** Proposals of both types exist
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-24)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Phê duyệt đơn cấp trường' (/board/requests).
3. Choose the type filter 'Đề xuất Chuyển lớp' (other options 'Đề xuất Cấp giấy tờ', 'Loại đơn khác', 'Tất cả loại đề xuất').

**Expected results**

- Only class-transfer proposals are listed; the status counters keep showing the totals of all proposals

### TC_SBD_09 Filter the approval page by 'Đề xuất Cấp giấy tờ'

- **Type:** Normal
- **Pre-conditions:** Proposals of both types exist
- **Results in the workbook:** round 1 Passed (2026-11-07); round 2 Passed (2026-11-25)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /board/requests.
3. Choose the type filter 'Đề xuất Cấp giấy tờ'.

**Expected results**

- Only document-issuance proposals are listed

### TC_SBD_10 Search proposals by request code, student or parent

- **Type:** Normal
- **Pre-conditions:** Proposals of HS001 / HS002 and their parents exist
- **Results in the workbook:** round 1 Passed (2026-11-08); round 2 Passed (2026-11-26)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /board/requests and click 'Tất cả hồ sơ'.
3. Type a request code, then a student name, then a parent name in 'Tìm theo tên học sinh, mã đơn, phụ huynh...' (one value at a time).
4. Verify the list.

**Expected results**

- The list is filtered to the matching proposals after each search

### TC_SBD_11 Search proposals with no matching result

- **Type:** Abnormal
- **Pre-conditions:** No proposal matches the keyword 'ZZZ-NO-MATCH'
- **Results in the workbook:** round 1 Passed (2026-11-09); round 2 Passed (2026-11-27)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /board/requests and click 'Tất cả hồ sơ'.
3. Type 'ZZZ-NO-MATCH' in the search box.
4. Verify the page.

**Expected results**

- No proposal is listed and the empty state 'Không tìm thấy hồ sơ nào phù hợp' with the hint 'Hãy thay đổi bộ lọc tìm kiếm hoặc trạng thái để xem các đơn khác.' is displayed

### TC_SBD_12 View the detail of a proposal

- **Type:** Normal
- **Pre-conditions:** A transfer proposal waiting for the Board exists (seed: HS002 to 1B)
- **Results in the workbook:** round 1 Passed (2026-11-10); round 2 Passed (2026-11-28)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /board/requests and click 'Xem chi tiết' on the transfer proposal.
3. Verify the dialog.

**Expected results**

- The dialog shows the student ('HỌC SINH:'), the path 'LỘ TRÌNH CHUYỂN:', the parent's reason and the opinion of the Office staff in read-only form, and the decision section 'QUYẾT ĐỊNH PHÊ DUYỆT CỦA BAN GIÁM HIỆU:'

### TC_SBD_13 Download the issued official document

- **Type:** Normal
- **Pre-conditions:** An approved document request with an issued file exists
- **Results in the workbook:** round 1 Passed (2026-11-11); round 2 Passed (2026-11-29)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /board/requests, tab 'Đã phê duyệt', a document request that has been issued.
3. Click the download button.

**Expected results**

- Toast 'Đã tải văn bản chính thức thành công!' and the signed file is downloaded

### TC_SBD_14 Download a document of a proposal that has no attached file

- **Type:** Abnormal
- **Pre-conditions:** A proposal without attachment exists
- **Results in the workbook:** round 1 Passed (2026-11-12); round 2 Passed (2026-11-30)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /board/requests and open a proposal that has no attached file.
3. Verify the card.

**Expected results**

- A proposal without a file has no download button; if the download is requested anyway the toast is 'Đơn này chưa có tệp văn bản đính kèm.'

## 3. Audit Logs (TC16 - TC18)

### TC_SBD_15 School Board views the audit logs

- **Type:** Normal
- **Pre-conditions:** Audit entries exist
- **Results in the workbook:** round 1 Passed (2026-11-25); round 2 Passed (2026-11-20)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Ban giám hiệu' \> 'Nhật ký hệ thống' (/system/audit-logs).
3. Type a keyword (e.g. a student name or an action label such as 'chuyển lớp') in 'Tìm theo tên người thực hiện, nội dung...' and use 'Lọc theo hành động'.

**Expected results**

- Only entries matching the keyword are listed; clicking a row shows the old / new values; the actions are shown with Vietnamese labels (e.g. 'Thực thi chuyển lớp')

### TC_SBD_19 School Board opens the read-only contact book of a class

- **Type:** Normal
- **Pre-conditions:** Logged in as School Board
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Ban giám hiệu' \> 'Sổ liên lạc lớp' (/contact-book) and select a class.

**Expected results**

- The posts and evaluations of the class are shown read-only: no 'Đăng bài viết mới', pin, delete or comment control (OVR-44)

### TC_SBD_20 School Board reads the kitchen boarding pages

- **Type:** Abnormal
- **Pre-conditions:** Logged in as School Board
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Danh sách bán trú' (/service/headcount) and 'Báo cáo bán trú'.

**Expected results**

- The summary, student list, log and report are readable; the buttons 'Cấu hình ngày', 'Chốt Suất', 'Mở khóa ngày' and 'Khôi phục suất' are not available (only Service Staff operate the lunch service, OVR-45/58)

## 4. Staff List, School Notices & Route Scope (OVR-35, OVR-51) (TC19 - TC21)

### TC_SBD_16 School Board opens the staff list (read-only)

- **Type:** Normal
- **Pre-conditions:** Staff accounts exist
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Ban giám hiệu' \> 'Danh sách nhân sự' (/staff).

**Expected results**

- The staff list opens with search and filters; there is no create, edit, import or delete control (staff are maintained by the Admin)

### TC_SBD_17 School Board opens the school notice page

- **Type:** Normal
- **Pre-conditions:** Logged in as School Board
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Ban giám hiệu' \> 'Phát thông báo trường' (/notifications/broadcast). Do NOT send anything.

**Expected results**

- The page opens with the recipient options 'Toàn trường', 'Theo vai trò', 'Theo khối lớp' and 'Theo lớp học cụ thể' (test design only: no real notice is sent)

### TC_SBD_18 School Board opens the school calendar editor (/office/calendar)

- **Type:** Abnormal
- **Pre-conditions:** Logged in as School Board
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open http://localhost:5173/office/calendar.

**Expected results**

- Toast 'Bạn không có quyền truy cập trang này.' and the user is redirected to /dashboard; the page content is not shown (only Office Staff edits the calendar)
