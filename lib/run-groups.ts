/**
 * Which specs may run at the same time (used by playwright.config.ts when SAWP_GROUP is set, see scripts/run-fast.sh).
 *
 * Every test has its own empty browser session, but all tests share one database. A spec belongs to the parallel group
 * only when it creates its own students, guardians and accounts, or only reads. A spec that uses the demo class 1A,
 * parent1's children, today's attendance, lunch, the contact book, school years, notices to everyone or the school
 * clock stays in the sequential group. A new spec is sequential until it is added here.
 */
const PARALLEL_SPECS = [
  '00_smoke',
  '10_account_links',
  '11_guardian_records',
  '12_parent_accounts',
  '13_account_roles',
  '15_import_validation',
  '16_import_results',
  '17_guardian_required',
  '18_person_names',
  '19_email_format',
  '20_sign_in_email',
  '21_sign_in_audit',
  '23_ui_readability',
  '24_form_pages_and_name_review',
  '25_screen_sizes',
  '29_student_delete_and_staff_import',
  '30_one_role_per_account',
  '31_sign_in_limit',
  '34_age_warning',
  '35_student_update_import',
  '37_class_assignment_search',
  '53_input_search_and_filters',
  '54_input_addresses',
];

export const PARALLEL_SPEC_FILES: string[] = [];
for (const name of PARALLEL_SPECS) {
  PARALLEL_SPEC_FILES.push(`**/${name}.spec.ts`);
}
