# Test cases of the public System Test workbook

The 664 test cases of `SEP490_G45_Report5_3_System_Test.xlsx` (Report 5.3, version 1.7, 2026-12-21), as text. They are
manual test cases, automated in the `*.spec.ts` files of the same number: every id has a test there.

- Source SHA-256: `de0529cf1c65f6a6f6ae1f4ccafb3ed8dce945804acafadd1eec1ee1360b27a6`
- `test_cases.json`: every case with its sheet, row, section and results; cell texts are unchanged, the testers' names are left out.
- One Markdown file per sheet, for reading.
- The evidence pictures of the workbook are not copied.

## Run the tests

`../scripts/run-excel-cases.sh` runs every case on a copy of the demo database, never on the demo database itself;
add file names or `-g TC_PAR_01` to run a part. `99_activate_school_year.spec.ts` runs last: it closes the school year.

- Where the app does what a case asks with another label or message, the test checks the app and notes the difference
  (annotation `differs from the workbook`).
- Where the app contradicts a case, the test fails: each such failure is a finding.
- A case that no test can check is listed as skipped, with the reason (annotation `not automated`).

`python3 check_coverage.py` lists every id that has no test.

**The ids are not those of `../specs/`.** The specs use an older numbering, so the same id often means another case:
`TC_ADR_08` is a transfer to a full class here, and an attachment over 15 MB in spec 05. Compare the descriptions,
never the ids alone. Use case, rule and message ids are quoted as they stand in the workbook.

| Sheet | File | Cases | Normal | Abnormal | Boundary |
|---|---|---|---|---|---|
| Student & Class Workflow | [01_student_class_workflow.md](01_student_class_workflow.md) | 136 | 31 | 73 | 32 |
| Attendance Workflow | [02_attendance_workflow.md](02_attendance_workflow.md) | 60 | 24 | 24 | 12 |
| Leave Request Workflow | [03_leave_request_workflow.md](03_leave_request_workflow.md) | 59 | 22 | 22 | 15 |
| Admin Request Workflow | [04_admin_request_workflow.md](04_admin_request_workflow.md) | 63 | 20 | 35 | 8 |
| Contact Book Workflow | [05_contact_book_workflow.md](05_contact_book_workflow.md) | 45 | 17 | 10 | 18 |
| Day Boarding Workflow | [06_day_boarding_workflow.md](06_day_boarding_workflow.md) | 60 | 26 | 19 | 15 |
| Common Feature | [07_common_feature.md](07_common_feature.md) | 66 | 25 | 32 | 9 |
| Parent Feature | [08_parent_feature.md](08_parent_feature.md) | 12 | 8 | 4 | 0 |
| Teacher Feature | [09_teacher_feature.md](09_teacher_feature.md) | 18 | 7 | 8 | 3 |
| Office Staff Feature | [10_office_staff_feature.md](10_office_staff_feature.md) | 57 | 20 | 24 | 13 |
| Service Staff Feature | [11_service_staff_feature.md](11_service_staff_feature.md) | 12 | 5 | 5 | 2 |
| School Board Feature | [12_school_board_feature.md](12_school_board_feature.md) | 21 | 16 | 5 | 0 |
| Admin Feature | [13_admin_feature.md](13_admin_feature.md) | 55 | 27 | 21 | 7 |
| **Total** | | 664 | 248 | 282 | 134 |

Results written in the workbook:

| Round | Passed | Failed | Pending | Empty |
|---|---|---|---|---|
| 1 | 451 | 43 | 170 | 0 |
| 2 | 350 | 32 | 33 | 249 |
| 3 | 6 | 0 | 263 | 395 |

## Test environment (from the workbook)

1. Backend Server: ASP.NET Core 8 Web API (Clean/Onion Architecture, JWT auth, EF Core 8) at http://localhost:5299 (Swagger: /swagger; proxied by Vite as /api)

2. Database: Microsoft SQL Server database re-seeded with the demo data (SAWP.Backend/Infrastructure/Data/SeedData/demo-data.yaml): accounts admin@, hieutruong@ (School Board), giaovu@ (Office Staff), teacher1@ … teacherN@, kitchen1@sawp.edu.vn and parent1@gmail.com … parent4@gmail.com (all with password Password@123); school year 2026-2027 (Active); classes 1A, 1B, 1C, 2A, 3A, 4A, 5A, 1D, each with a homeroom teacher; students HS001–HS200 with guardians (HS195–HS200 not placed in a class)

3. Web Client Staff (Office Staff, Teacher, Service Staff, School Board, Admin): React 19 + TypeScript + Vite at http://localhost:5173

4. Web Client Parent Portal: same SPA, Parent role at http://localhost:5173

5. Browsers: Google Chrome 130+, Microsoft Edge 130 (an SMTP server must be configured for the cases that send e-mail: forgot password, activation, e-mail change)
