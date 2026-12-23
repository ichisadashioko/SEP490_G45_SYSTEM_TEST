#!/usr/bin/env bash
# Runs the automated cases of the System Test workbook (IN_PUBLIC_EXCEL/*.spec.ts) on a copy of the demo database.
#
# Usage: scripts/run-excel-cases.sh [IN_PUBLIC_EXCEL/08_parent_feature.spec.ts ...] [-g TC_PAR_01]   (no argument: all)
#   Needs what scripts/run-on-copy.sh needs, MailHog included.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
export SAWP_EXCEL_CASES=1
export SAWP_RUN_TIMEOUT_MS="${SAWP_RUN_TIMEOUT_MS:-7200000}"   # two hours: there are more than 600 cases
exec "$HERE/scripts/run-on-copy.sh" "$@"
