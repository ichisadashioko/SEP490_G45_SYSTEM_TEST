# Admin Request Workflow

63 test cases. Validate the Administrative Requests workflow (SRS 1.2.4) end-to-end: parent selects a linked child and request type (Class Transfer / School Document / Other), the system validates (reason / purpose 5–1000 characters, no HTML, copies 1–10, target class) and routes to Office Staff, Office Staff verifies and either requests amendment (parent resubmits), rejects, issues the document directly or endorses (effective date, capacity check / document draft), the School Board approves, rejects or asks for amendment, approved transfers are applied with class history preserved and approved documents are signed, issued and downloadable. Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Select Active Child, Choose Request Type & Submit Class Transfer (TC01 - TC06)

### TC_ADR_01 Submit a class transfer request with attachment

- **Type:** Normal
- **Pre-conditions:** HS031 is in class 1B (Active year); 1C has free places
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. In the header child selector choose HS031 (class 1B) and click 'Xin Chuyển Lớp' (LỚP HIỆN TẠI: 1B).
4. In 'Chọn lớp muốn chuyển tới' select '1C' (same grade).
5. Enter 'Lý do xin chuyển lớp' = 'Gia đình có nguyện vọng chuyển lớp để thuận tiện đưa đón cùng anh trai'.
6. Attach 'xac\_nhan\_cu\_tru.pdf' under 'Tệp minh chứng đính kèm (nếu có):' and click 'Gửi đơn xin chuyển lớp'.

**Expected results**

- Toast 'Đã gửi đơn xin chuyển lớp thành công!'; the request appears in 'Danh sách đơn đã gửi' with type 'Chuyển Lớp', status 'Chờ giáo vụ tiếp nhận' and 'Lộ trình chuyển lớp: 1B → 1C'
- Office Staff is notified 'Yêu cầu chuyển lớp mới' (BR-42)

### TC_ADR_03 Submit a class transfer without choosing a target class

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. In the header child selector choose HS031 (class 1B) and click 'Xin Chuyển Lớp' (LỚP HIỆN TẠI: 1B).
4. Leave '-- Chọn lớp mục tiêu (Cùng Khối) --'; enter the reason 'Thuận tiện đưa đón'.
5. Click 'Gửi đơn xin chuyển lớp'.

**Expected results**

- Toast 'Vui lòng chọn lớp muốn chuyển tới.'; nothing is submitted

### TC_ADR_04 Submit a class transfer with an empty reason

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. In the header child selector choose HS031 (class 1B) and click 'Xin Chuyển Lớp' (LỚP HIỆN TẠI: 1B).
4. Select '1C' and leave the reason empty.
5. Click 'Gửi đơn xin chuyển lớp'.

**Expected results**

- Toast 'Vui lòng nhập lý do xin chuyển lớp.'; nothing is submitted

### TC_ADR_05 Submit a class transfer with a 4-character reason

- **Type:** Boundary
- **Pre-conditions:** HS031 in class 1B
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. In the header child selector choose HS031 (class 1B) and click 'Xin Chuyển Lớp' (LỚP HIỆN TẠI: 1B).
4. Select '1C'; enter the reason 'Gần.' (4 characters).
5. Click 'Gửi đơn xin chuyển lớp'.

**Expected results**

- Toast 'Lý do xin chuyển lớp phải có độ dài từ 5 đến 1000 ký tự.'; nothing is submitted

### TC_ADR_07 Submit a class transfer whose reason contains HTML

- **Type:** Abnormal
- **Pre-conditions:** HS031 is in class 1B
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. In the header child selector choose HS031 (class 1B) and click 'Xin Chuyển Lớp' (LỚP HIỆN TẠI: 1B).
4. Select '1C'; enter the reason '\<script\>alert(1)\</script\>'.
5. Click 'Gửi đơn xin chuyển lớp'.

**Expected results**

- Toast 'Lý do xin chuyển lớp không được chứa thẻ HTML, ký tự '\<', '\>' hoặc mã kịch bản.'; no request is created and no script runs

### TC_ADR_08 Submit a class transfer to a class that is already full

- **Type:** Abnormal
- **Pre-conditions:** Class 1D (grade 1) is full (35/35); HS031 is in 1B (grade 1)
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. In the header child selector choose HS031 (class 1B) and click 'Xin Chuyển Lớp' (LỚP HIỆN TẠI: 1B).
4. Open 'Chọn lớp muốn chuyển tới' and look for the full class of the same grade (1D, 35/35 in the demo data).
5. Try to select it and submit with a valid reason.

**Expected results**

- The full class is shown '\[ĐÃ ĐỦ SĨ SỐ - KHÔNG THỂ CHỌN\]' and cannot be selected; a forced request is refused with 'Lớp \<name\> hiện đã đủ sĩ số (35/35). Vui lòng chọn lớp khác.' (server: '… Không thể nộp đơn xin chuyển tới lớp này.')

## 2. Fill & Submit School Document / Other-type Request & Cancel Pending Request (TC07 - TC16)

### TC_ADR_12 Submit a school document request

- **Type:** Normal
- **Pre-conditions:** parent1 linked to HS001
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. Choose child HS001 and click 'Xin Cấp Giấy Tờ / Chứng Nhận'.
4. Select 'Loại giấy tờ / chứng nhận cần cấp' = 'Giấy xác nhận học sinh đang theo học'.
5. Enter 'Mục đích sử dụng' = 'Bổ sung hồ sơ xin trợ cấp phúc lợi tại cơ quan phụ huynh'.
6. Click 'Gửi đơn xin cấp giấy tờ'.

**Expected results**

- Toast 'Đã gửi đơn xin cấp giấy tờ thành công!' (the form has no number-of-copies field any more; one copy is requested)
- The request is listed with 'Loại tài liệu yêu cầu', 'Mục đích', status 'Chờ giáo vụ tiếp nhận'; Office Staff is notified 'Yêu cầu cấp giấy tờ / chứng nhận mới'

### TC_ADR_13 Submit a document request with an empty purpose

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. Choose child HS001 and click 'Xin Cấp Giấy Tờ / Chứng Nhận'.
4. Select 'Giấy xác nhận hoàn thành chương trình', leave the purpose empty.
5. Click 'Gửi đơn xin cấp giấy tờ'.

**Expected results**

- The browser blocks the submit on the required field (tooltip 'Please fill out this field.'), or the toast 'Vui lòng nhập mục đích xin cấp giấy tờ.'; nothing is submitted

### TC_ADR_14 Submit a document request with a 4-character purpose

- **Type:** Boundary
- **Pre-conditions:** parent1 linked to HS001
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. Choose child HS001 and click 'Xin Cấp Giấy Tờ / Chứng Nhận'.
4. Select a document type; purpose 'Học.' (4 characters).
5. Click 'Gửi đơn xin cấp giấy tờ'.

**Expected results**

- Toast 'Mục đích xin cấp giấy tờ phải có độ dài từ 5 đến 1000 ký tự.'

### TC_ADR_15 Submit a document request whose purpose contains HTML

- **Type:** Abnormal
- **Pre-conditions:** parent1 linked to HS001
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. Choose child HS001 and click 'Xin Cấp Giấy Tờ / Chứng Nhận'.
4. Select a document type; purpose '\<b\>xin học bổng\</b\>'.
5. Click 'Gửi đơn xin cấp giấy tờ'.

**Expected results**

- Toast 'Mục đích xin cấp giấy tờ không được chứa thẻ HTML, ký tự '\<', '\>' hoặc mã kịch bản.'

### TC_ADR_72 Submit a second request for the same document type while one is processing

- **Type:** Abnormal
- **Pre-conditions:** HS001 has no unfinished request of that type
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. Choose child HS001 and click 'Xin Cấp Giấy Tờ / Chứng Nhận'.
4. Send a request for 'Giấy xác nhận học sinh đang theo học' and, while it is not finished, send the same type again for HS001.

**Expected results**

- The form shows the red banner 'Đang có đơn xin cấp cùng loại giấy tờ chờ xử lý' ('Học sinh này hiện đang có đơn xin cấp "Giấy xác nhận học sinh đang theo học" đang trong quá trình xét duyệt. Quý phụ huynh vui lòng chờ kết quả đơn trước đó hoặc chọn loại giấy tờ khác cần thiết.') and the button 'Gửi đơn xin cấp giấy tờ' is disabled; no second request is created

### TC_ADR_19 Submit an 'other type' request

- **Type:** Normal
- **Pre-conditions:** parent1 linked to HS001
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. Click the tab 'Loại Đơn Khác' (button 'Gửi đơn khác' at the bottom).
4. Enter the title 'Xin xác nhận lịch sử học tập' and the content 'Phụ huynh cần bảng tóm tắt quá trình học tập của con để nộp hồ sơ.'.
5. Click 'Gửi đơn khác'.

**Expected results**

- Toast 'Đã gửi đơn thành công!'; the request appears under 'Danh sách đơn đã gửi' with type 'Loại Đơn Khác', status 'Chờ giáo vụ tiếp nhận'; Office Staff is notified 'Yêu cầu / Kiến nghị khác mới'

### TC_ADR_20 Submit an "other type" request with a 4-character title

- **Type:** Boundary
- **Pre-conditions:** parent1 linked to HS001
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. Open the tab 'Loại Đơn Khác'; enter the title 'Xin.' (4 characters) and a valid content.
4. Click 'Gửi đơn khác'.

**Expected results**

- Toast 'Tiêu đề loại đơn khác phải có độ dài từ 5 đến 150 ký tự.'

### TC_ADR_21 Submit an "other type" request with empty detail content

- **Type:** Abnormal
- **Pre-conditions:** parent1 linked to HS001
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. Open the tab 'Loại Đơn Khác'; enter the title 'Xin xác nhận lịch sử học tập' and leave the content empty.
4. Click 'Gửi đơn khác'.

**Expected results**

- Toast 'Vui lòng nhập nội dung chi tiết đơn.' (a content shorter than 5 or longer than 1000 characters gives 'Nội dung chi tiết đơn phải có độ dài từ 5 đến 1000 ký tự.')

### TC_ADR_22 Parent cancels a pending request

- **Type:** Normal
- **Pre-conditions:** A pending request exists
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open /parent/requests, 'Danh sách đơn đã gửi' and click 'Hủy đơn này khi Giáo vụ chưa trình BGH' on a request with status 'Chờ giáo vụ tiếp nhận'.
3. In the dialog 'Hủy đơn' ('Bạn có chắc chắn muốn hủy đơn "REQ-…" không?') confirm.

**Expected results**

- Toast 'Đã hủy đơn thành công!'; the status becomes 'Đã hủy đơn' and the cancel button disappears; Office Staff is notified 'Phụ huynh đã hủy đơn'

### TC_ADR_23 Parent cancels a request that was already submitted to the School Board

- **Type:** Abnormal
- **Pre-conditions:** Request UnderReview
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open /parent/requests and look at a request with status 'Đang trình BGH duyệt'.

**Expected results**

- No cancel button is shown on the request; the status is unchanged

## 3. Review Request & Verify Student Records - Amendment Loop (TC17 - TC25)

### TC_ADR_24 Office Staff sees routed requests

- **Type:** Normal
- **Pre-conditions:** Requests submitted
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Xử lý đơn hành chính' (/office/requests); filter 'Tất cả trạng thái' = 'Chờ thẩm định'.
3. Open the HS031 transfer request with 'Thẩm định hồ sơ'.

**Expected results**

- The table ('MÃ ĐƠN & NGÀY', 'HỌC SINH & LỚP', 'LOẠI ĐƠN & CHI TIẾT', 'TRẠNG THÁI', 'THAO TÁC') lists the new requests; the dialog 'Thẩm định Đơn Xin Chuyển Lớp' shows 'LỘ TRÌNH ĐIỀU CHUYỂN: 1B → 1C' with the target-class capacity ('Còn N chỗ trống'), the parent's reason and the attachment

### TC_ADR_25 Office Staff requests amendment from the parent

- **Type:** Normal
- **Pre-conditions:** Request in 'Chờ thẩm định'
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the HS031 transfer with 'Thẩm định hồ sơ' and choose 'Hồ sơ chưa đủ / Yêu cầu bổ sung'.
3. Enter 'Cần bổ sung giấy xác nhận thay đổi nơi cư trú do công an xã cấp'.
4. Click 'Gửi thông báo yêu cầu bổ sung'.
5. Login as parent1 and open 'Gửi đơn & Giấy tờ'.

**Expected results**

- Toast 'Đã gửi yêu cầu bổ sung hồ sơ tới phụ huynh!'; the Office list shows 'Yêu cầu bổ sung hồ sơ' (card 'CẦN BỔ SUNG')
- The parent card shows the amendment note, the button 'Bổ sung hồ sơ & Nộp lại' and a notification 'Giáo vụ yêu cầu bổ sung hồ sơ'

### TC_ADR_26 Request amendment with empty content

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the transfer \> 'Hồ sơ chưa đủ / Yêu cầu bổ sung'; leave the content empty and click 'Gửi thông báo yêu cầu bổ sung'.

**Expected results**

- Toast 'Vui lòng nhập nội dung yêu cầu phụ huynh bổ sung.' (or the browser's required-field tooltip); nothing is sent

### TC_ADR_27 Office Staff requests amendment twice for the same request

- **Type:** Abnormal
- **Pre-conditions:** Request waiting for parent amendment
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a request that is already in status 'Yêu cầu bổ sung hồ sơ'.
3. Try to send another amendment request.

**Expected results**

- Error 'Đơn này đã được gửi yêu cầu bổ sung trước đó. Vui lòng đợi phụ huynh hoàn tất và nộp lại hồ sơ.' (the tab shows 'Xem / Cập nhật yêu cầu bổ sung')

### TC_ADR_28 Office Staff tries to endorse while waiting for amendment

- **Type:** Abnormal
- **Pre-conditions:** Amendment pending
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-13); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the HS031 transfer (status 'Yêu cầu bổ sung hồ sơ') with 'Thẩm định hồ sơ' \> 'Hồ sơ hợp lệ & Trình BGH duyệt'.

**Expected results**

- The dialog says 'Hồ sơ đang chờ phụ huynh bổ sung, chưa thể trình BGH'; the submit shows 'Đơn đang chờ phụ huynh bổ sung hồ sơ. Chưa thể trình Ban Giám Hiệu.'

### TC_ADR_29 Parent updates information and resubmits

- **Type:** Normal
- **Pre-conditions:** Amendment pending
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-13); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. On the HS031 transfer card click 'Bổ sung hồ sơ & Nộp lại' (dialog 'Bổ sung hồ sơ & Nộp lại').
3. Update the reason to 'Gia đình đã chuyển nơi ở về xã mới từ 01/11/2026, gửi kèm giấy xác nhận cư trú' and attach 'xac\_nhan\_cu\_tru\_cong\_an.pdf'.
4. Click 'Xác nhận & Nộp lại'.

**Expected results**

- Toast 'Đã nộp lại hồ sơ thành công! Giáo vụ sẽ kiểm tra lại.'; the request returns to 'Chờ giáo vụ tiếp nhận'; Office Staff is notified 'Phụ huynh đã cập nhật & nộp lại hồ sơ'

### TC_ADR_31 Office Staff rejects a request with a reason

- **Type:** Normal
- **Pre-conditions:** Request in Submitted status
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a request in 'Chờ thẩm định' with 'Thẩm định hồ sơ' and choose 'Từ chối tiếp nhận (Không hợp lệ)'.
3. Enter the reason 'Hồ sơ không thuộc thẩm quyền của nhà trường' and click 'Xác nhận từ chối đơn'.

**Expected results**

- Toast 'Đã từ chối tiếp nhận đơn thành công!'; status 'Không phê duyệt'; the parent is notified 'Yêu cầu hành chính bị từ chối tiếp nhận' with the reason

### TC_ADR_32 Office Staff rejects a request without a reason

- **Type:** Abnormal
- **Pre-conditions:** Request in Submitted status
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a request in 'Chờ thẩm định' and choose 'Từ chối tiếp nhận (Không hợp lệ)'.
3. Leave the reason empty and click 'Xác nhận từ chối đơn'.

**Expected results**

- Toast 'Vui lòng nhập lý do từ chối tiếp nhận đơn.' (server: 'Vui lòng nhập lý do từ chối đơn (tối thiểu 5 ký tự).')

### TC_ADR_33 Office Staff rejects a request that is already under Board review

- **Type:** Abnormal
- **Pre-conditions:** Request UnderReview (đơn id 42)
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open /office/requests and look at the transfer in status 'Đang trình BGH duyệt'.

**Expected results**

- Only 'Xem' actions are available; there is no 'Từ chối' action (rejecting is possible only in 'Chờ thẩm định' or 'BGH yêu cầu chỉnh sửa')

## 4. Class Transfer - Check Target Capacity, School Board Decision & Apply Transfer (TC26 - TC44)

### TC_ADR_34 Office Staff endorses a class transfer with a recommendation

- **Type:** Normal
- **Pre-conditions:** Request resubmitted
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-13); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the resubmitted HS031 transfer \> 'Hồ sơ hợp lệ & Trình BGH duyệt'.
3. Enter 'Ngày đề xuất chuyển lớp (có hiệu lực)' = next Monday (default) and the opinion 'Lớp 1C còn chỗ; hồ sơ cư trú hợp lệ. Đề xuất BGH phê duyệt'.
4. Click 'Gửi đề xuất lên Ban Giám Hiệu'.

**Expected results**

- Toast 'Đã gửi đề xuất chuyển lớp lên Ban Giám Hiệu phê duyệt!'
- Status 'Đang trình BGH duyệt'; the proposed effective date and the target class capacity are stored; the Board is notified 'Đề xuất chuyển lớp chờ phê duyệt'

### TC_ADR_35 Endorse a transfer with an empty recommendation

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-13); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a pending transfer \> 'Hồ sơ hợp lệ & Trình BGH duyệt'; leave the opinion empty.
3. Click 'Gửi đề xuất lên Ban Giám Hiệu'.

**Expected results**

- Toast 'Vui lòng nhập ý kiến đề xuất chuyên môn của giáo vụ (tối thiểu 5 ký tự).'

### TC_ADR_36 Endorse a class transfer without an effective date

- **Type:** Abnormal
- **Pre-conditions:** Pending class-transfer request
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed; round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a pending class-transfer request \> 'Hồ sơ hợp lệ & Trình BGH duyệt'.
3. Enter a valid opinion and leave the effective date empty.
4. Click 'Gửi đề xuất lên Ban Giám Hiệu'.

**Expected results**

- Toast 'Vui lòng chọn ngày có hiệu lực chuyển lớp (không được để trống).'

### TC_ADR_75 Class transfer cannot be returned to the Office by the School Board

- **Type:** Abnormal
- **Pre-conditions:** A transfer is 'Đang trình BGH duyệt'
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a transfer in 'Chờ BGH duyệt' \> 'Phê duyệt / Từ chối'.
3. Look for the option 'YÊU CẦU GIÁO VỤ TRÌNH LẠI'.

**Expected results**

- The option 'YÊU CẦU GIÁO VỤ TRÌNH LẠI' is available only for document and other-type requests; for a transfer only Phê duyệt (the effective date can be adjusted directly) or Từ chối is offered

### TC_ADR_37 Endorse a class transfer with the effective date = today

- **Type:** Boundary
- **Pre-conditions:** Pending class-transfer request; target class has room
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed; round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a pending class-transfer request \> 'Hồ sơ hợp lệ & Trình BGH duyệt'.
3. Enter a valid opinion and effective date = today.
4. Click 'Gửi đề xuất lên Ban Giám Hiệu'.

**Expected results**

- Accepted: toast 'Đã gửi đề xuất chuyển lớp lên Ban Giám Hiệu phê duyệt!' (today is the minimum of the date picker)

### TC_ADR_38 Endorse a class transfer with the effective date = yesterday

- **Type:** Boundary
- **Pre-conditions:** Pending class-transfer request
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed; round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a pending class-transfer request \> 'Hồ sơ hợp lệ & Trình BGH duyệt'.
3. Enter a valid opinion and effective date = yesterday.
4. Click 'Gửi đề xuất lên Ban Giám Hiệu'.

**Expected results**

- Toast 'Ngày có hiệu lực chuyển lớp không được là ngày trong quá khứ.' (the date picker blocks past days)

### TC_ADR_39 Endorse a class transfer that is already submitted to the School Board

- **Type:** Abnormal
- **Pre-conditions:** Request UnderReview
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed; round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open /office/requests and look at the transfer already in 'Đang trình BGH duyệt'.

**Expected results**

- The page shows 'Đơn này đã được trình Ban Giám Hiệu xem xét.' and offers no endorse action again

### TC_ADR_41 School Board approves a class transfer

- **Type:** Normal
- **Pre-conditions:** Request UnderReview
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-13); round 3 Pending (2026-12-15)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Ban giám hiệu' \> 'Phê duyệt đơn cấp trường' (/board/requests); filter 'Tất cả loại đề xuất' = 'Đề xuất Chuyển lớp'.
3. Open the HS031 transfer with 'Phê duyệt / Từ chối' (dialog 'Ban Giám Hiệu Xét Duyệt Chuyển Lớp'); read the Office opinion and 'Ngày Giáo vụ đề xuất hiệu lực'.
4. Choose 'PHÊ DUYỆT', keep the effective date (or change 'Ngày có hiệu lực chính thức'), note 'Đồng ý theo đề xuất của phòng Giáo vụ'.
5. Click 'Xác nhận Phê duyệt'.

**Expected results**

- Toast 'Đã duyệt đơn chuyển lớp! Hồ sơ đã được chuyển tới Giáo vụ để thực thi phân lớp.'
- The card shows 'KẾT QUẢ: BAN GIÁM HIỆU ĐÃ PHÊ DUYỆT'; the request is 'BGH đã duyệt (Chờ thực thi)' on the Office list
- Office Staff is notified 'BGH đã duyệt đơn chuyển lớp'

### TC_ADR_76 School Board changes the effective date of a transfer when approving

- **Type:** Boundary
- **Pre-conditions:** A transfer is 'Đang trình BGH duyệt'
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a transfer in 'Chờ BGH duyệt' \> 'Phê duyệt / Từ chối'; choose 'PHÊ DUYỆT'.
3. Set 'Ngày có hiệu lực chính thức' to a later school day and approve; then try a past date.

**Expected results**

- The helper text shows 'Mặc định theo ngày đề xuất của Giáo vụ (dd/MM/yyyy).'; the official date is saved and used by the Office 'Áp dụng chuyển lớp' button; a past date gives 'Ngày có hiệu lực chuyển lớp không được là ngày trong quá khứ.'

### TC_ADR_42 School Board rejects without a reason

- **Type:** Abnormal
- **Pre-conditions:** Request UnderReview
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-13); round 3 Pending (2026-12-15)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a request in 'Chờ BGH duyệt' \> 'Phê duyệt / Từ chối'; choose 'TỪ CHỐI' with the note empty.
3. Click 'Xác nhận Từ chối'.

**Expected results**

- Toast 'Bắt buộc phải nhập lý do từ chối (tối thiểu 5 ký tự) để thông báo tới phụ huynh.'

### TC_ADR_43 School Board rejects a class transfer with a reason

- **Type:** Normal
- **Pre-conditions:** Request UnderReview
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-13); round 3 Pending (2026-12-15)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a transfer in 'Chờ BGH duyệt' \> 'Phê duyệt / Từ chối'; choose 'TỪ CHỐI'.
3. Enter 'Lớp 1B đang thực hiện thí điểm chương trình, chưa tiếp nhận thêm học sinh giữa kỳ' and click 'Xác nhận Từ chối'.
4. Login as parent1 and open the request.

**Expected results**

- Toast 'Đã từ chối đơn yêu cầu và lưu vào nhật ký hệ thống.'; status 'Không phê duyệt' (the audit log records the decision with actor and time, BR-35)
- The parent card shows the Board reason and the notification 'Yêu cầu hành chính không được phê duyệt'

### TC_ADR_44 School Board returns a document request to the Office for amendment

- **Type:** Normal
- **Pre-conditions:** A document request is 'Đang trình BGH duyệt'
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed; round 3 Pending (2026-12-15)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Ban giám hiệu' \> 'Phê duyệt đơn cấp trường' (/board/requests); open a document request (Đề xuất Cấp giấy tờ) \> 'Phê duyệt / Từ chối'.
3. Choose 'YÊU CẦU GIÁO VỤ TRÌNH LẠI', enter 'Bổ sung ý kiến về mục đích sử dụng văn bản' and click 'Trả về Giáo vụ chỉnh sửa'.

**Expected results**

- Toast 'Đã trả hồ sơ về cho bộ phận Giáo vụ chỉnh sửa và trình lại!'; status 'BGH yêu cầu trình lại'; Office Staff is notified 'BGH yêu cầu chỉnh sửa & trình lại hồ sơ' with the note; the button 'Gửi lại Ban Giám Hiệu' is offered

### TC_ADR_45 School Board returns a document request without a note

- **Type:** Abnormal
- **Pre-conditions:** Proposal UnderReview
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed; round 3 Pending (2026-12-15)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a document request in 'Chờ BGH duyệt' \> 'Phê duyệt / Từ chối'; choose 'YÊU CẦU GIÁO VỤ TRÌNH LẠI' and leave the note empty.
3. Click 'Trả về Giáo vụ chỉnh sửa'.

**Expected results**

- Toast 'Vui lòng nhập nội dung yêu cầu Giáo vụ chỉnh sửa / gửi lại (tối thiểu 5 ký tự).'

### TC_ADR_46 School Board decision note contains HTML

- **Type:** Abnormal
- **Pre-conditions:** Proposal UnderReview
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed; round 3 Pending (2026-12-15)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a request in 'Chờ BGH duyệt' \> 'Phê duyệt / Từ chối'; choose 'PHÊ DUYỆT', enter the note '\<img src=x onerror=alert(1)\>'.
3. Click 'Xác nhận Phê duyệt'.

**Expected results**

- Error 'Ghi chú / Lý do quyết định không được chứa thẻ HTML hoặc ký tự '\<', '\>'.'; no script runs

### TC_ADR_47 Office Staff applies the approved class transfer

- **Type:** Normal
- **Pre-conditions:** An approved transfer whose effective date has been reached (use the clock-shift tool or a proposal dated today)
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-13); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Xử lý đơn hành chính' (/office/requests); filter 'Tất cả trạng thái' = 'BGH đã duyệt (Chờ thực thi)'.
3. On the HS031 transfer click 'Áp dụng chuyển lớp' (enabled from the effective date; before it the button reads 'Chờ hiệu lực (dd/mm/yyyy)').
4. Confirm 'Thực thi chuyển lớp' ('Xác nhận thực thi chuyển lớp cho học sinh \<name\> sang lớp 1C? Hệ thống sẽ tự động gán lớp mới và hoàn tất hồ sơ.').
5. Open classes 1B and 1C in /classes.

**Expected results**

- Toast 'Đã áp dụng chuyển lớp thành công cho học sinh!'
- The old 1B placement is closed with an end date and a new active 1C placement is created (history kept, BR-18, BR-38); request 'Đã hoàn tất' ('Đã chuyển lớp')
- Audit log action 'Thực thi chuyển lớp'; the parent is notified 'Đã cập nhật chuyển lớp thành công'

### TC_ADR_77 Apply a transfer before its effective date

- **Type:** Abnormal
- **Pre-conditions:** An approved transfer with a future effective date
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Xử lý đơn hành chính' (/office/requests); filter 'BGH đã duyệt (Chờ thực thi)'; look at a transfer whose effective date is in the future.

**Expected results**

- The button is disabled and reads 'Chờ hiệu lực (dd/MM/yyyy)' (hint 'Chỉ được áp dụng chuyển lớp từ ngày hiệu lực dd/MM/yyyy')

### TC_ADR_78 Apply a transfer when the target class has become full

- **Type:** Abnormal
- **Pre-conditions:** An approved transfer whose effective date was reached; target class full
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Fill the target class to its capacity after the Board approved the transfer.
3. Click 'Áp dụng chuyển lớp' and confirm.

**Expected results**

- Error 'Lớp 1C đã đủ sĩ số (35/35). Không thể thực thi chuyển lớp.'; the student stays in the old class

### TC_ADR_48 Apply a class transfer that has not been approved by the School Board

- **Type:** Abnormal
- **Pre-conditions:** Transfer UnderReview (đơn id 42, đã trình BGH)
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed; round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open /office/requests and look at the transfer in 'Đang trình BGH duyệt'.

**Expected results**

- There is no 'Áp dụng chuyển lớp' button; the transfer is not applied before the School Board approves it

### TC_ADR_49 Apply the same class transfer twice

- **Type:** Abnormal
- **Pre-conditions:** Transfer already applied
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed; round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open /office/requests and look at the transfer already applied (status 'Đã hoàn tất').

**Expected results**

- There is no apply button on the completed transfer; the placement history is not duplicated

## 5. School Document - Prepare Draft, Sign & Issue, Download (TC45 - TC54)

### TC_ADR_50 Office Staff prepares the document draft and endorses

- **Type:** Normal
- **Pre-conditions:** Document request pending
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-13); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open the HS001 document request (type under the Office authority, e.g. 'Giấy xác nhận học sinh đang theo học' or a type under 'Thủ tục Ban Giám Hiệu …') \> 'Thẩm định hồ sơ' \> 'Tải tệp & Trình BGH'.
3. Upload the draft 'giay\_xac\_nhan\_hs001.pdf' and enter the note 'Hồ sơ học sinh đầy đủ, thông tin khớp sổ đăng bộ; đề nghị Ban Giám hiệu ký xác nhận'.
4. Click 'Trình Ban Giám Hiệu duyệt'.

**Expected results**

- Toast 'Đã gửi hồ sơ và tệp đính kèm lên Ban Giám Hiệu phê duyệt!'; status 'Đang trình BGH duyệt'; the Board is notified 'Hồ sơ xin cấp giấy tờ chờ phê duyệt'

### TC_ADR_51 School Board approves, signs and issues the document

- **Type:** Normal
- **Pre-conditions:** Document UnderReview
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-13); round 3 Pending (2026-12-15)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Ban giám hiệu' \> 'Phê duyệt đơn cấp trường' (/board/requests); filter 'Đề xuất Cấp giấy tờ'; open the HS001 request with 'Phê duyệt / Từ chối' (dialog 'Ban Giám Hiệu Phê Duyệt Cấp Văn Bản').
3. Upload the signed file 'giay\_xac\_nhan\_da\_ky\_so.pdf' under 'Tải lên bản văn bản đã gắn chữ ký số / đóng dấu để phát hành (\* Bắt buộc)', choose 'PHÊ DUYỆT' and click 'Xác nhận Phê duyệt'.

**Expected results**

- Toast 'Đã phê duyệt và phát hành văn bản chính thức!'; status 'Đã phát hành văn bản' with a certificate number and the signature info 'Đã ký số và phát hành bởi Ban Giám Hiệu ngày dd/MM/yyyy HH:mm'
- The parent is notified 'Tài liệu / Giấy xác nhận đã được phát hành'

### TC_ADR_52 School Board approves a document without the signed file

- **Type:** Abnormal
- **Pre-conditions:** Document request UnderReview without signed file
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Ban giám hiệu' \> 'Phê duyệt đơn cấp trường' (/board/requests); open a document request \> 'Phê duyệt / Từ chối'.
3. Choose 'PHÊ DUYỆT' and click 'Xác nhận Phê duyệt' without uploading a signed file.

**Expected results**

- Toast 'Vui lòng tải lên tệp văn bản đã gắn chữ ký số / đóng dấu (PDF hoặc Ảnh) trước khi phê duyệt phát hành.'

### TC_ADR_53 Office Staff issues a document directly with an uploaded signed file

- **Type:** Normal
- **Pre-conditions:** Document request in Submitted status
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a document request in 'Chờ thẩm định' of a type under the Office authority (e.g. 'Giấy xác nhận học sinh đang theo học') and choose 'Phát hành trực tiếp'.
3. Upload 'giay\_xac\_nhan\_da\_dong\_dau.pdf'; 'Ngày cấp / phản hồi' = today; note 'Đã đóng dấu tại văn phòng'.
4. Click 'Phát hành trực tiếp ngay'.

**Expected results**

- Toast 'Đã phát hành văn bản trực tiếp thành công!'; the request becomes 'Đã hoàn tất' ('Đã phát hành'); the parent is notified 'Giấy xác nhận đã được phát hành' and can download the file

### TC_ADR_79 Office Staff cannot issue directly a document under the Board authority

- **Type:** Abnormal
- **Pre-conditions:** A Board-type document request in 'Chờ thẩm định'
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a request for 'Giấy xác nhận hoàn thành chương trình' (or another type under 'Thủ tục Ban Giám Hiệu phê duyệt & ký số điện tử') in 'Chờ thẩm định' with 'Thẩm định hồ sơ'.

**Expected results**

- For a Board-type document the option 'BGH ký duyệt (Không cấp trực tiếp)' is disabled (padlock); only 'Tải tệp & Trình BGH', 'Yêu cầu phụ huynh bổ sung' and 'Từ chối tiếp nhận' are available

### TC_ADR_80 Direct response to an other-type request without a note or a file

- **Type:** Abnormal
- **Pre-conditions:** A submitted other-type request
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a submitted 'other type' request \> 'Phản hồi & Hoàn tất trực tiếp'; leave the note empty and upload no file.
3. Click 'Gửi phản hồi & Hoàn tất'.

**Expected results**

- Toast 'Vui lòng nhập ghi chú phản hồi (tối thiểu 5 ký tự) hoặc đính kèm tệp kết quả.'

### TC_ADR_54 Issue a document directly without uploading the signed file

- **Type:** Abnormal
- **Pre-conditions:** Document request in Submitted status
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a document request in 'Chờ thẩm định' and choose 'Phát hành trực tiếp'.
3. Do not upload any file; click 'Phát hành trực tiếp ngay'.

**Expected results**

- Toast 'Vui lòng tải lên tệp văn bản đã xác nhận/đóng dấu (PDF hoặc Ảnh) để phát hành trực tiếp.'

### TC_ADR_55 Issue a document directly with an issue date in the future

- **Type:** Boundary
- **Pre-conditions:** Document request in Submitted status
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a document request in 'Chờ thẩm định' and choose 'Phát hành trực tiếp'.
3. Upload a PDF; issue date = tomorrow; confirm.

**Expected results**

- Toast 'Ngày cấp văn bản không được là ngày trong tương lai.' (the date picker blocks future days)

### TC_ADR_56 Issue a document directly with an issue date before the submission date

- **Type:** Abnormal
- **Pre-conditions:** Document request in Submitted status
- **Results in the workbook:** round 1 Passed (2026-11-26); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a document request in 'Chờ thẩm định' and choose 'Phát hành trực tiếp'.
3. Upload a PDF; issue date = the day before the parent submitted the request; confirm.

**Expected results**

- Toast 'Ngày cấp văn bản không thể trước ngày phụ huynh nộp đơn.'

### TC_ADR_58 Parent downloads the issued document

- **Type:** Normal
- **Pre-conditions:** Document issued
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (11/18/2026); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open /parent/requests, the HS001 issued document card and click the download button ('Tải văn bản điện tử').
3. Open the downloaded file.

**Expected results**

- Toast 'Đã tải văn bản chính thức thành công!'; the file is the signed file uploaded by the issuer, with the certificate number

## 6. Other-type Requests, Staff Rejection & Access Control (TC55 - TC63)

### TC_ADR_59 Submit an 'other type' request with HTML in the title

- **Type:** Abnormal
- **Pre-conditions:** Parent linked to HS001
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Gửi đơn & Giấy tờ' (/parent/requests).
3. Open the tab 'Loại Đơn Khác'; enter the title '\<b\>x\</b\> yêu cầu' and a valid content.
4. Click 'Gửi đơn khác'.

**Expected results**

- Toast 'Tiêu đề loại đơn khác không được chứa thẻ HTML, ký tự '\<', '\>' hoặc mã kịch bản.'; nothing is submitted

### TC_ADR_60 Parent filters the own requests by type

- **Type:** Normal
- **Pre-conditions:** An 'other' request exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. Open 'Danh sách đơn đã gửi' and use the type tabs ('Chuyển Lớp', 'Cấp Giấy Tờ', 'Loại Đơn Khác') / filter.

**Expected results**

- Only the requests of the chosen type of the parent's children are listed

### TC_ADR_61 Another parent opens a request that is not theirs

- **Type:** Abnormal
- **Pre-conditions:** A request of parent1 exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent2@gmail.com / Password@123) at http://localhost:5173/login.
2. Login as parent2@gmail.com and open /parent/requests.

**Expected results**

- The requests of parent1 are not listed for parent2

### TC_ADR_63 Office Staff calls the School Board decision

- **Type:** Abnormal
- **Pre-conditions:** A submitted request exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. As Office Staff look at the sidebar and open /board/requests in the address bar.

**Expected results**

- Office Staff has no menu entry for /board/requests and the address redirects to /dashboard with 'Bạn không có quyền truy cập trang này.'

### TC_ADR_65 Office Staff rejects an 'other type' request without a reason

- **Type:** Abnormal
- **Pre-conditions:** A submitted 'other' request
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a submitted 'other type' request with 'Thẩm định hồ sơ' \> 'Từ chối tiếp nhận'; leave the reason empty and click 'Xác nhận từ chối đơn'.

**Expected results**

- The dialog does not submit: the browser shows the required-field tooltip ('Please fill out this field.') on the reason box; nothing is rejected

### TC_ADR_66 Office Staff rejects with a 1100-character reason

- **Type:** Boundary
- **Pre-conditions:** A submitted 'other' request
- **Results in the workbook:** round 1 Failed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a submitted 'other type' request \> 'Từ chối tiếp nhận'; enter a reason of 1100 characters.
3. Click 'Xác nhận từ chối đơn'.

**Expected results**

- Observed on the running build: no length validation message; the system answers with the generic toast 'Hệ thống gặp sự cố trong quá trình xử lý dữ liệu. Vui lòng thử lại sau.' and nothing is rejected (expected: a clear validation message about the maximum length - see bug note)

### TC_ADR_67 Office Staff rejects with HTML in the reason

- **Type:** Abnormal
- **Pre-conditions:** A submitted 'other' request
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a submitted 'other type' request \> 'Từ chối tiếp nhận'; enter the reason '\<b\>Từ chối\</b\> yêu cầu test' and confirm.

**Expected results**

- Error 'Lý do từ chối không được chứa thẻ HTML hoặc ký tự '\<', '\>'.'

### TC_ADR_68 Office Staff rejects an 'other type' request with a reason

- **Type:** Normal
- **Pre-conditions:** A submitted 'other' request
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open a submitted 'other type' request \> 'Từ chối tiếp nhận'; enter a valid reason and click 'Xác nhận từ chối đơn'.

**Expected results**

- Toast 'Yêu cầu không được phê duyệt.'; the request leaves the 'Chờ thẩm định' list (status 'Không phê duyệt'); the parent sees the reason

### TC_ADR_71 Parent opens the processing history of a request

- **Type:** Normal
- **Pre-conditions:** A processed request exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A, HS031 in 1B and HS077 in 2A) at http://localhost:5173/login.
2. On the request card of a processed request click 'Xem toàn bộ lịch sử tiến trình xử lý đơn này' (dialog 'Lịch sử tiến trình xử lý').

**Expected results**

- The timeline shows 'Phụ huynh gửi đơn …' and the following steps (e.g. 'Giáo vụ từ chối tiếp nhận') with the actor and time ('Thực hiện:')
