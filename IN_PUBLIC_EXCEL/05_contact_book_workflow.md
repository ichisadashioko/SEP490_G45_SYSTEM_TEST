# Contact Book Workflow

45 test cases. Validate the Home-School Communication & Contact Book workflow (SRS 1.2.6, UC-61–UC-64, BR-56–BR-61): homeroom teacher publishes class feed posts (title 5–200, content 10–5000 characters, photos, documents, pin, lock comments) and records weekly conduct evaluations (remarks 10–1500, private reminder ≤ 500, week 1–52, one evaluation per student per week); linked parents read the class feed, like and comment (≤ 1000 characters), review evaluations, send feedback and acknowledge (sign) the evaluation, which then becomes read-only. Version 1.7 (2026-12-21): procedures and expected results aligned with the current UI and code (srs-overrides OVR-01…OVR-79); obsolete cases removed and missing cases added.

## 1. Teacher Creates, Publishes & Edits a Class Post (TC01 - TC16)

### TC_CTB_01 Open the new class post form

- **Type:** Normal
- **Pre-conditions:** teacher1 homeroom of 1A
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').

**Expected results**

- The dialog shows the post category, 'Tiêu đề bài viết (\*)', 'Nội dung chi tiết (\*)', the upload zone 'Tải lên tệp đính kèm (Ảnh hoặc PDF / Word / Excel ≤ 5MB)', 'Đính kèm liên kết ngoài (Video YouTube / Ảnh / Tài liệu Drive)', and the ticks 'Ghim bài viết lên đầu trang' and 'Cho phép phụ huynh bình luận'

### TC_CTB_02 Publish a class post with photos and options

- **Type:** Normal
- **Pre-conditions:** teacher1 homeroom of 1A
- **Results in the workbook:** round 1 Passed (2026-11-03); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. Choose a category; 'Tiêu đề bài viết' = 'Thông báo họp phụ huynh cuối học kỳ I'; 'Nội dung chi tiết' = 'Kính mời quý phụ huynh dự họp lúc 8h00 Chủ nhật tuần sau tại phòng P101'.
5. Upload the photos 'hop\_ph\_1.jpg' (1.2 MB) and 'hop\_ph\_2.jpg' (1.5 MB) and the document 'ke\_hoach\_hop.pdf' (800 KB).
6. Tick 'Ghim bài viết lên đầu trang' and 'Cho phép phụ huynh bình luận'.
7. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Đăng bài viết lên bảng tin lớp thành công.'; the post is pinned at the top of the 1A feed ('Tin quan trọng đã ghim') with its attachments
- In-app notifications 'Thông báo mới từ lớp 1A' / 'GVCN vừa đăng bài: "\<title\>"' go to the verified guardians of 1A (BR-42)

### TC_CTB_03 Publish a post with an empty title

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-04); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. Leave 'Tiêu đề bài viết' empty; 'Nội dung chi tiết' = 'Nhắc nhở mang áo khoác'.
5. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Tiêu đề bài viết phải từ 5 đến 200 ký tự.' (the server also answers 'Tiêu đề và nội dung bài viết không được để trống.'); the post is not saved

### TC_CTB_04 Publish a post with a 4-character title

- **Type:** Boundary
- **Pre-conditions:** Teacher is homeroom of 1A
- **Results in the workbook:** round 1 Passed (2026-11-05); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. 'Tiêu đề bài viết' = 'Lễ 1' (4 characters); 'Nội dung chi tiết' = 'Thông báo lịch lễ khai giảng của lớp.'.
5. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Tiêu đề bài viết phải từ 5 đến 200 ký tự.'; nothing is published

### TC_CTB_05 Publish a post with a 5-character title

- **Type:** Boundary
- **Pre-conditions:** Teacher is homeroom of 1A
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. 'Tiêu đề bài viết' = 'Lịch1' (5 characters); 'Nội dung chi tiết' = 'Thông báo lịch dã ngoại của lớp.'.
5. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Đăng bài viết lên bảng tin lớp thành công.'

### TC_CTB_06 Publish a post with a 200-character title

- **Type:** Boundary
- **Pre-conditions:** Teacher is homeroom of 1A
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. 'Tiêu đề bài viết' = exactly 200 characters ('a' × 200); 'Nội dung chi tiết' = 'Nội dung thông báo hợp lệ cho lớp.'.
5. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Đăng bài viết lên bảng tin lớp thành công.'

### TC_CTB_07 Publish a post with a 201-character title

- **Type:** Boundary
- **Pre-conditions:** Teacher is homeroom of 1A
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. 'Tiêu đề bài viết' = 201 characters ('a' × 201); 'Nội dung chi tiết' = 'Nội dung thông báo hợp lệ cho lớp.'.
5. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Tiêu đề bài viết phải từ 5 đến 200 ký tự.'; nothing is published

### TC_CTB_08 Publish a post with an empty notice content

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. 'Tiêu đề bài viết' = 'Nhắc nhở mang áo khoác'; leave 'Nội dung chi tiết' empty.
5. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Nội dung bài viết phải từ 10 đến 5000 ký tự.' (server: 'Tiêu đề và nội dung bài viết không được để trống.'); the dialog stays open and no post is saved

### TC_CTB_09 Publish a post with a 9-character content

- **Type:** Boundary
- **Pre-conditions:** Teacher is homeroom of 1A
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. 'Tiêu đề bài viết' = 'Thông báo họp phụ huynh'; 'Nội dung chi tiết' = 'Họp 8h30.' (9 characters).
5. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Nội dung bài viết phải từ 10 đến 5000 ký tự.'

### TC_CTB_10 Publish a post with a 10-character content

- **Type:** Boundary
- **Pre-conditions:** Teacher is homeroom of 1A
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. 'Tiêu đề bài viết' = 'Thông báo họp phụ huynh'; 'Nội dung chi tiết' = 'Họp 8h30!!' (10 characters).
5. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Đăng bài viết lên bảng tin lớp thành công.'

### TC_CTB_11 Publish a post with a 5001-character content

- **Type:** Boundary
- **Pre-conditions:** Teacher is homeroom of 1A
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. 'Tiêu đề bài viết' = 'Thông báo dài'; 'Nội dung chi tiết' = 5001 characters ('a' × 5001).
5. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Nội dung bài viết phải từ 10 đến 5000 ký tự.'

### TC_CTB_12 Publish a post with a 5MB attachment

- **Type:** Boundary
- **Pre-conditions:** Attachment limit 5MB
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. 'Tiêu đề bài viết' = 'hoạt động ngoại khóa', 'Nội dung chi tiết' = 'Mang đủ đồ dùng cá nhân'; upload 'ngoai\_khoa.jpg' of exactly 5 MB.
5. Click 'Đăng bài ngay'.

**Expected results**

- The post is published (toast 'Đăng bài viết lên bảng tin lớp thành công.'); the attachment of exactly 5 MB is accepted

### TC_CTB_13 Publish a post with an attachment larger than 5MB

- **Type:** Boundary
- **Pre-conditions:** Attachment limit 5MB
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. 'Tiêu đề bài viết' = 'Video hoạt động'; upload 'video\_hoat\_dong.jpg' (6 MB).
5. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Tệp không hợp lệ, không đúng định dạng hoặc vượt quá dung lượng cho phép.'; the file is not attached and the post is not saved with it (BR-50)

### TC_CTB_14 Publish a post with an unsupported attachment type

- **Type:** Abnormal
- **Pre-conditions:** File validation
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. Upload 'setup.exe' in 'Tải lên tệp đính kèm'.
5. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Tệp không hợp lệ, không đúng định dạng hoặc vượt quá dung lượng cho phép.'; the file is rejected (BR-50)

### TC_CTB_15 Teacher edits a published post

- **Type:** Normal
- **Pre-conditions:** Own published post exists
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. On one of the own posts click the edit button ('Chỉnh sửa bài viết'; dialog 'Chỉnh sửa bài viết lớp').
4. Change 'Tiêu đề bài viết' to 'Thông báo họp phụ huynh (cập nhật)' and click 'Lưu thay đổi'.

**Expected results**

- Toast 'Cập nhật bài viết thành công.'; the feed shows the new title; the same rules (title 5–200, content 10–5000) apply on update

### TC_CTB_51 Attach more than 10 files or links to a post

- **Type:** Boundary
- **Pre-conditions:** Logged in as Teacher
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Click 'Đăng bài viết mới' (dialog 'Đăng bài viết mới cho lớp').
4. Attach 10 files / links, then try to add an 11th.
5. Click 'Đăng bài ngay'.

**Expected results**

- Toast 'Mỗi bài viết chỉ được đính kèm tối đa 10 tệp hoặc liên kết.'; a file name longer than 150 characters gives 'Tên tệp không được vượt quá 150 ký tự.'

## 2. Parent Reads Class Feed & Interacts (TC17 - TC20)

### TC_CTB_16 Pinned post is displayed first in the parent feed

- **Type:** Normal
- **Pre-conditions:** Teacher pinned a post of 1A
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Pin an older post of 1A: click 'Ghim lên đầu' on it (toast 'Đã cập nhật trạng thái ghim.').
3. Login as parent1 and open 'Cổng phụ huynh' \> 'Sổ liên lạc điện tử' (/parent/contact-book).

**Expected results**

- The pinned post is shown under 'Tin quan trọng đã ghim' above 'Bảng tin gần đây' and the newer unpinned posts (the list can be collapsed with 'Thu gọn')

### TC_CTB_17 Parent comments with exactly 1000 characters

- **Type:** Boundary
- **Pre-conditions:** Post with comments enabled
- **Results in the workbook:** round 1 Failed (2026-11-26); round 2 Failed (2026-11-28); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Sổ liên lạc điện tử' (/parent/contact-book), a post with comments enabled.
3. Enter a comment of exactly 1000 characters ('a' × 1000) in 'Viết lời nhắn / bình luận cho lớp...' and send.

**Expected results**

- Toast 'Đã gửi bình luận'; the comment is shown in full (the limit is 1000 characters)

### TC_CTB_18 Parent comments with 1001 characters

- **Type:** Boundary
- **Pre-conditions:** Post with comments enabled
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A) at http://localhost:5173/login.
2. Open /parent/contact-book, a post with comments enabled.
3. Enter a comment of 1001 characters ('a' × 1001) and send.

**Expected results**

- Error 'Bình luận không được vượt quá 1000 ký tự.'; the comment is not saved

### TC_CTB_19 Teacher locks and unlocks comments of a post

- **Type:** Normal
- **Pre-conditions:** Post with comments enabled
- **Results in the workbook:** round 1 Passed (2026-11-06); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. On a post with comments enabled click 'Khóa bình luận'.
4. Click the same button again ('Mở bình luận').

**Expected results**

- First click: toast 'Đã khóa bình luận cho bài viết.'; the parent cannot comment on it ('Bài viết này hiện đã tắt tính năng bình luận.')
- Second click: toast 'Đã mở bình luận cho bài viết.'; parents can comment again

## 3. Teacher Records Student Evaluation & Conduct Badges (TC21 - TC33)

### TC_CTB_20 Teacher submits a weekly evaluation

- **Type:** Normal
- **Pre-conditions:** teacher1 is homeroom of 1A; HS001 has no evaluation for the chosen week
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Sổ nhận xét', pick the week in 'Chọn tuần học:'.
3. Click 'Viết nhận xét' on HS001; 'Đánh giá nề nếp' = '⭐⭐⭐ Tích cực'; choose the badges '🌟 Phát biểu sôi nổi' and '💪 Nỗ lực tiến bộ'; 'Lời nhận xét của giáo viên' = 'Con tiến bộ rõ trong giờ Tiếng Việt, cần rèn thêm chữ viết'.
4. Click 'Lưu & Gửi phiếu nhận xét'.

**Expected results**

- Toast 'Đã lưu và gửi phiếu đánh giá rèn luyện của học sinh.'; the row shows 'Chờ phụ huynh xác nhận'
- The evaluation is saved and the private notification 'Phiếu nhận xét tuần N của em \<name\>' goes only to the verified guardians of HS001

### TC_CTB_21 Evaluation form contains no numeric grades

- **Type:** Normal
- **Pre-conditions:** Grade-free policy
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Sổ nhận xét', pick the week in 'Chọn tuần học:'.
3. Open the evaluation dialog ('Nhận xét nề nếp - Tuần N') of any 1A student.

**Expected results**

- Only the conduct rating (Tích cực / Đạt / Cần lưu ý), the badges, the remarks and the private reminder ('Dặn dò riêng') are offered; no score or ranking field (BR-60)

### TC_CTB_22 Submit an evaluation without the teacher remarks

- **Type:** Abnormal
- **Pre-conditions:** Form validation
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Sổ nhận xét', pick the week in 'Chọn tuần học:'.
3. Click 'Viết nhận xét' for a student, keep the rating and the badges, leave 'Lời nhận xét của giáo viên' empty.
4. Click 'Lưu & Gửi phiếu nhận xét'.

**Expected results**

- Toast 'Lời nhận xét của giáo viên phải từ 10 đến 1500 ký tự.'; the evaluation is not saved and no notification is sent

### TC_CTB_23 Submit an evaluation with a 9-character teacher remark

- **Type:** Boundary
- **Pre-conditions:** HS012 has no evaluation this week
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Sổ nhận xét', pick the week in 'Chọn tuần học:'.
3. Click 'Viết nhận xét' on HS012; rating 'Tích cực'; remarks 'Ngoan lắm' (9 characters).
4. Click 'Lưu & Gửi phiếu nhận xét'.

**Expected results**

- Toast 'Lời nhận xét của giáo viên phải từ 10 đến 1500 ký tự.'; nothing is saved

### TC_CTB_24 Submit an evaluation with a 10-character teacher remark

- **Type:** Boundary
- **Pre-conditions:** HS012 has no evaluation this week
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Sổ nhận xét', pick the week in 'Chọn tuần học:'.
3. Click 'Viết nhận xét' on HS012; rating 'Tích cực'; remarks 'Ngoan lắm!' (10 characters).
4. Click 'Lưu & Gửi phiếu nhận xét'.

**Expected results**

- Toast 'Đã lưu và gửi phiếu đánh giá rèn luyện của học sinh.'

### TC_CTB_54 Teacher finalizes one evaluation and the whole week

- **Type:** Normal
- **Pre-conditions:** Evaluations of the week exist
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Sổ nhận xét', pick the week in 'Chọn tuần học:'.
3. On a saved evaluation click 'Chốt' (or 'Chốt nhận xét' in its dialog).
4. Click 'Chốt nhận xét Tuần N' above the table.

**Expected results**

- Toasts 'Đã chốt phiếu nhận xét.' and 'Đã chốt K phiếu nhận xét của tuần N.'; a finalized evaluation shows 'Đã chốt nhận xét' and cannot be edited until 'Mở khóa nhận xét'

### TC_CTB_55 Teacher unlocks a finalized evaluation, but not an acknowledged one

- **Type:** Abnormal
- **Pre-conditions:** A finalized and an acknowledged evaluation exist
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Sổ nhận xét', pick the week in 'Chọn tuần học:'.
3. Open a finalized evaluation and click 'Mở khóa nhận xét'.
4. Repeat on an evaluation that the parent acknowledged.

**Expected results**

- First: toast 'Đã mở khóa phiếu nhận xét để chỉnh sửa.' and the evaluation shows 'Chốt' / 'Sửa nhận xét' again; second (acknowledged by the parent, 'Đã xác nhận'): no 'Mở khóa nhận xét' button is offered, only 'Xem chi tiết' (OVR-42)

### TC_CTB_56 Parent acknowledges the weekly evaluation with a feedback

- **Type:** Normal
- **Pre-conditions:** An evaluation 'Chờ phụ huynh xác nhận' exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A) at http://localhost:5173/login.
2. Open 'Cổng phụ huynh' \> 'Sổ liên lạc điện tử' (/parent/contact-book), the evaluation 'Phiếu nhận xét rèn luyện & nề nếp' of HS001.
3. Enter the feedback 'Gia đình đã đọc nhận xét, cảm ơn cô' (at most 500 characters) and click the acknowledge button.

**Expected results**

- Toast 'Đã xác nhận tiếp nhận thông tin và gửi phản hồi thành công.'; the evaluation shows 'Đã xác nhận' with the parent's name and time; the Teacher is notified; a feedback of more than 500 characters is refused (counter x/500)

### TC_CTB_25 Submit an evaluation with a 1500-character teacher remark

- **Type:** Boundary
- **Pre-conditions:** HS013 has no evaluation this week
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Sổ nhận xét', pick the week in 'Chọn tuần học:'.
3. Click 'Viết nhận xét' on HS013; rating 'Tích cực'; remarks of exactly 1500 characters ('a' × 1500).
4. Click 'Lưu & Gửi phiếu nhận xét'.

**Expected results**

- Toast 'Đã lưu và gửi phiếu đánh giá rèn luyện của học sinh.'

### TC_CTB_26 Submit an evaluation with a 1501-character teacher remark

- **Type:** Boundary
- **Pre-conditions:** HS014 has no evaluation this week
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Sổ nhận xét', pick the week in 'Chọn tuần học:'.
3. Click 'Viết nhận xét' on HS014; rating 'Tích cực'; remarks of 1501 characters ('a' × 1501).
4. Click 'Lưu & Gửi phiếu nhận xét'.

**Expected results**

- Toast 'Lời nhận xét của giáo viên phải từ 10 đến 1500 ký tự.'

### TC_CTB_27 Submit an evaluation with a 500-character private reminder

- **Type:** Boundary
- **Pre-conditions:** HS015 has no evaluation this week
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Sổ nhận xét', pick the week in 'Chọn tuần học:'.
3. Click 'Viết nhận xét' on HS015; rating 'Tích cực'; valid remarks; 'Dặn dò riêng' of exactly 500 characters.
4. Click 'Lưu & Gửi phiếu nhận xét'.

**Expected results**

- Toast 'Đã lưu và gửi phiếu đánh giá rèn luyện của học sinh.'

### TC_CTB_28 Submit an evaluation with a 501-character private reminder

- **Type:** Boundary
- **Pre-conditions:** HS016 has no evaluation this week
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Sổ nhận xét', pick the week in 'Chọn tuần học:'.
3. Click 'Viết nhận xét' on HS016; rating 'Tích cực'; valid remarks; 'Dặn dò riêng' of 501 characters.
4. Click 'Lưu & Gửi phiếu nhận xét'.

**Expected results**

- Toast 'Dặn dò riêng tối đa 500 ký tự.'

### TC_CTB_29 Submit an evaluation for a future week

- **Type:** Abnormal
- **Pre-conditions:** Current school week known
- **Results in the workbook:** round 1 Passed (2026-11-02); round 2 Passed (2026-11-22); round 3 Pending (2026-12-15)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Sổ nhận xét', pick a future week in 'Chọn tuần học:'. (the option shows '(Chưa đến)').
3. Click 'Viết nhận xét' on HS017; rating 'Tích cực'; remarks 'Em ngoan, học tốt môn Toán.'.
4. Click 'Lưu & Gửi phiếu nhận xét'.

**Expected results**

- The future week is marked '(Chưa đến)'; saving is refused with 'Không thể nhận xét cho tuần tương lai (hiện tại là tuần \<n\>).'

## 4. Comments, Reactions & Class Access Control (TC34 - TC42)

### TC_CTB_30 Parent comments on a class post

- **Type:** Normal
- **Pre-conditions:** A published post of the child's class (1A for HS001)
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A) at http://localhost:5173/login.
2. Open /parent/contact-book of a class where the parent has a child (e.g. HS077's class 2A) and post a short comment.

**Expected results**

- Toast 'Đã gửi bình luận'; the comment is listed under the post; the Teacher receives 'Bình luận mới từ Phụ huynh em \<name\>'

### TC_CTB_31 Parent posts an empty comment

- **Type:** Abnormal
- **Pre-conditions:** A published post of 2A
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A) at http://localhost:5173/login.
2. Open a post and click send with an empty comment box.

**Expected results**

- The send button 'Gửi' stays disabled while the comment box is empty; nothing is posted

### TC_CTB_32 Parent posts a comment containing a script tag

- **Type:** Abnormal
- **Pre-conditions:** A published post of 2A
- **Results in the workbook:** round 1 Failed (2026-12-08)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A) at http://localhost:5173/login.
2. Enter the comment '\<script\>alert(1)\</script\>' and send.

**Expected results**

- The comment is accepted and shown as plain text (the tag is escaped, no script runs)

### TC_CTB_33 Parent comments on a post whose comments are locked

- **Type:** Abnormal
- **Pre-conditions:** Comments locked
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A) at http://localhost:5173/login.
2. Teacher locks the comments of a post; the parent opens the post and tries to comment.

**Expected results**

- The comment box is replaced by the note 'Bài viết này hiện đã tắt tính năng bình luận.'; the parent cannot comment (the teacher got the toast 'Đã khóa bình luận cho bài viết.')

### TC_CTB_36 Parent reacts to a post

- **Type:** Normal
- **Pre-conditions:** A published post
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A) at http://localhost:5173/login.
2. Click the heart ('Thả tim') of a post.

**Expected results**

- The heart counter increases by 1 and the reaction is highlighted

### TC_CTB_37 Parent removes the reaction by clicking it again

- **Type:** Normal
- **Pre-conditions:** Reaction already added
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Parent (parent1@gmail.com / Password@123, guardian of HS001 in 1A) at http://localhost:5173/login.
2. Click the heart ('Thả tim') of the same post again.

**Expected results**

- The reaction is removed and the counter decreases by 1

### TC_CTB_42 Homeroom teacher deletes the own post

- **Type:** Normal
- **Pre-conditions:** A post of the teacher exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. On a post of the teacher click the delete button (dialog 'Xóa bài viết': 'Bạn có chắc chắn muốn xóa bài viết này?') and confirm.

**Expected results**

- Toast 'Đã xóa bài viết.'; the post disappears from the feed

### TC_CTB_52 Homeroom Teacher removes a parent's comment (OVR-42)

- **Type:** Normal
- **Pre-conditions:** A parent comment exists on a post of 1A
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. On a comment written by a parent click 'Xóa bình luận' and confirm the dialog 'Xóa bình luận'.

**Expected results**

- Toast 'Đã xóa bình luận.'; the comment disappears for every family; the audit log records the deletion with the Teacher as actor; another Teacher or another Parent cannot delete it

### TC_CTB_53 Teacher deletes a comment of the own

- **Type:** Normal
- **Pre-conditions:** A post of 1A exists
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as Teacher (teacher1@sawp.edu.vn / Password@123, homeroom of 1A) at http://localhost:5173/login.
2. Open 'Giáo viên chủ nhiệm' \> 'Sổ liên lạc lớp' (/teacher/contact-book), tab 'Bảng tin lớp' of class 1A.
3. Write a reply 'Cảm ơn phụ huynh đã phản hồi' under a post, then delete it with 'Xóa bình luận'.

**Expected results**

- Toast 'Đã gửi bình luận.' then 'Đã xóa bình luận.'

## 5. Evaluation Access Control (UC-62) (TC43 - TC45)

### TC_CTB_43 Office Staff views the evaluations of a student

- **Type:** Normal
- **Pre-conditions:** Student 77 has evaluations
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Giáo vụ & Văn phòng' \> 'Sổ liên lạc lớp' (/contact-book), choose a class, tab 'Sổ nhận xét học sinh', open the evaluation of a student.

**Expected results**

- The details of the evaluation are shown read-only ('Chỉ xem'): rating, badges, 'Lời nhận xét của cô giáo', 'Dặn dò riêng cho phụ huynh', 'Xác nhận của phụ huynh', 'Phản hồi của phụ huynh'; no button changes anything (OVR-44)

### TC_CTB_57 Office Staff and School Board read the class feed read-only

- **Type:** Normal
- **Pre-conditions:** Logged in as School Board
- **Results in the workbook:** round 1 Pending

**Procedure**

1. Login as School Board (hieutruong@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open 'Sổ liên lạc lớp' (/contact-book), choose a class (the list holds the classes of the active year), tab 'Bảng tin lớp'.

**Expected results**

- Posts, attachments, reaction counts and comments are shown with no post / comment / like / delete control ('(Đã tắt bình luận)' where comments are locked); Office Staff sees the same page

### TC_CTB_48 Office Staff finalizes an evaluation

- **Type:** Abnormal
- **Pre-conditions:** Evaluation 1036 exists
- **Results in the workbook:** round 1 Passed (2026-12-08)

**Procedure**

1. Login as Office Staff (giaovu@sawp.edu.vn / Password@123) at http://localhost:5173/login.
2. Open /contact-book (read-only page) and look at an evaluation.

**Expected results**

- The page is read-only: there is no 'Chốt' button (only the homeroom Teacher finalizes, OVR-44)
