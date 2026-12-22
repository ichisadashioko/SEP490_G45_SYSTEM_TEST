# SAWP system tests

Playwright system (UI) tests of **SAWP**, the School Administration and Workflow Platform for a Vietnamese primary school
(SEP490 G45 capstone project). The tests drive the web client in Chromium against a running API and database. The
application itself is in [NguyenNHA1702/G45_SAWP](https://github.com/NguyenNHA1702/G45_SAWP).

## What you need

- Linux with Bash, curl, Python 3 and `ss` (the scripts use them; the specs themselves need only Node).
- Node.js 22 or later.
- The .NET SDK that the application asks for.
- SQL Server on `localhost:1433`, with the `sa` login, and `sqlcmd`.
- [MailHog](https://github.com/mailhog/MailHog) on `:1025` / `:8025`, for the specs that read emails.

## Set up

Get the application into `code/` (git ignores that folder). If you have it somewhere else, set `SAWP_CODE_DIR` to its folder.

```bash
git clone https://github.com/NguyenNHA1702/G45_SAWP code
(cd code/sawp-frontend && npm install)
npm install
npx playwright install chromium      # or set SAWP_CHROME to a Chromium you already have
node scripts/cache-fonts.mjs         # keeps the web client's Google Fonts in font-cache/
```

Then put the connection string of your SQL Server into `code/SAWP.Backend/API/appsettings.Local.json` (start from
`appsettings.Local.example.json` there):

```
Server=localhost,1433;Database=SAWP_DB;User Id=sa;Password=<your password>;TrustServerCertificate=True;
```

`scripts/reset-db.sh` does not read that file. Give it the same string in the environment variable
`ConnectionStrings__DefaultConnection`.

## Run

> **The tests change data, and `run-all.sh`, `run-timed.sh` and `reset-db.sh` drop the database named in the connection
> string.** Use a development database only.

```bash
scripts/run-all.sh                             # drops and seeds the database, then runs every spec
scripts/run-all.sh specs/03_leave.spec.ts      # one spec (the database is still reset first)
SKIP_RESET=1 scripts/run-all.sh specs/04_attendance.spec.ts    # keeps the current data
scripts/run-fast.sh                            # built web client, no traces, some specs side by side; no reset
scripts/run-on-copy.sh                         # as run-fast.sh, on a copy of SAWP_DB that is dropped at the end
scripts/run-timed.sh                           # the cases that depend on the 08:15 kitchen cutoff
scripts/start-api.sh                           # builds and starts the API on :5299
scripts/set-clock.sh 07:30 2026-12-14          # moves the school clock of the API; "real" puts it back
npx playwright show-report results/html        # report with screenshots and traces
```

`start-api.sh` and `reset-db.sh` stop whatever program listens on port 5299. `run-on-copy.sh` expects SQL Server to keep its
data in `/var/opt/mssql/data`, as it does on Linux, and the login in `appsettings.Local.json`.

| Variable | Meaning | Default |
|---|---|---|
| `SAWP_CODE_DIR` | folder of the application | `code` |
| `SAWP_WEB`, `SAWP_API` | addresses of the web client and the API | `http://localhost:5173`, `http://localhost:5299` |
| `SAWP_MAILHOG` | address of MailHog | see `lib/mailhog.ts` |
| `SAWP_CHROME`, `SAWP_CHROME_ARGS` | Chromium program, extra flags | Playwright's Chromium, none |
| `SAWP_PROXY`, `SAWP_PROXY_BYPASS` | proxy of the browser | none |
| `SAWP_WORKERS` | browsers at the same time in the parallel group of `run-fast.sh` | 2 |
| `SAWP_TEST_TIMEOUT_MS`, `SAWP_RUN_TIMEOUT_MS` | time limit of one test, of the whole run | 25 s, 10 min |
| `SAWP_LOG_DIR` | folder of the API and web client logs | `/tmp` |

## Accounts

The tests sign in with the demo accounts that the application seeds in Development (`lib/api.ts`). They exist only in a
development database. All names, phone numbers and email addresses in the test data are made up.

## The specs

| Spec | What it checks |
|---|---|
| `00_smoke` | signing in works |
| `02_school_setup` | school year, classes made in one step, student codes, teacher roster |
| `03_leave` | leave requests, review by the Teacher and the School Board, effect on meals |
| `04_attendance` | attendance sheet, corrections by Office Staff |
| `05_admin_requests` | class transfer and school document requests |
| `06_contact_book` | class feed and evaluations |
| `07_boarding` | day-boarding export and class lunch list |
| `08_timed` | cases before and after the 08:15 kitchen cutoff (`scripts/run-timed.sh`) |
| `09_contact_note` | the homeroom Teacher's contact note on an unexcused absence |
| `10_account_links` | account activation and password recovery by emailed link |
| `11_guardian_records` | guardian records, matching, linking to students |
| `12_parent_accounts` | Parent accounts made from guardian records |
| `13_account_roles` | one initial role per new account |
| `14_class_import` | class setup from an Excel file |
| `15_import_validation` | strict validation in the student import and the guardian form |
| `16_import_results` | import previews: results, grouped errors, the marked file |
| `17_guardian_required` | a student always has a guardian with an address and a contact |
| `18_person_names` | rules for person names |
| `19_email_format` | rules for email addresses |
| `20_sign_in_email` | sign-in by email address only, no username |
| `21_sign_in_audit` | audit log entries of sign-in, password and link events |
| `22_lunch_one_meal` | one standard lunch for every registered student |
| `23_ui_readability` | WCAG 2.2 AA rules (axe) and text size on every screen |
| `24_form_pages_and_name_review` | large forms as pages, popups, name casing in the import |
| `25_screen_sizes` | every screen at the smallest size it supports |
| `26_school_operations_cleanup` | school calendar page and system configuration |
| `27_lunch_service_days` | lunch cutoff of a single serving day |
| `28_security_fixes` | actions each role must not have |
| `29_student_delete_and_staff_import` | deleting a student made by mistake, staff import, staff codes |
| `30_one_role_per_account` | an account has exactly one role |
| `31_sign_in_limit` | limit on failed sign-ins |
| `32_past_absence_excused` | a past absence becomes excused once a contact note exists |
| `33_contact_book_read_only` | read-only contact book for Office Staff and the School Board |
| `34_age_warning` | a student's age gives a warning, never a refusal |
| `35_student_update_import` | update-only student import |
| `36_wrong_device_clock` | a device with a wrong clock or time zone |
| `37_class_assignment_search` | search while assigning students to a class |
| `38_leave_takes_effect_when_sent` | a leave request takes effect when it is sent |
| `39_password_visibility` | show / hide button of every password field |
| `40_file_drop` | dragging a file onto the import pages |
| `41_import_progress` | progress line while a file is checked, 5 MB limit |
| `42_phone_contact` | call, copy and Zalo buttons of phone numbers |
| `43_action_buttons` | every button and link of every screen has an effect (run with `scripts/run-on-copy.sh`) |
| `44_long_values` | values at their length limits in tables (run with `scripts/run-on-copy.sh`) |
| `45_teacher_screens_and_dev_helpers` | Teacher screens on a phone, development helpers |
| `46_confirm_dialog_long_list` | a confirmation with a long list stays inside the window |

## Reading the specs

- `UC-xx` (use case), `BR-xx` (business rule) and `MSGxx` (message) are ids of the project's requirements document. The use
  cases were renumbered on 14/12/2026 and older specs still use the earlier numbers, so go by the description beside an id.
- `OVR-xx` are later decisions, explained in `code/docs/srs-overrides.md`. `SSAWP-xx` are Jira issues of the team.
- Interface texts and test data are Vietnamese, as in the application.
- The specs take "today" from the school clock of the API (`code/docs/dev-clock.md`), not from the computer.
- A new spec runs alone until it is added to `lib/run-groups.ts`: do that only when it uses its own data or only reads.
- Each test notes its expected result and any deviation as Playwright annotations, shown in the report.
