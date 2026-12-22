#!/usr/bin/env bash
# Runs the clock-dependent cases (specs/08_timed.spec.ts), setting the school clock through scripts/set-clock.sh:
#   phase "before": clock 07:30 on a freshly reset DB          phase "after": clock 08:20, same DB
# Afterwards the clock is set back to real time.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"; cd "$HERE"
[ -d node_modules ] || PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install
curl -fs -o /dev/null http://localhost:5173/login || { echo "start the Vite dev server first (or run scripts/run-all.sh once)" >&2; exit 1; }
mkdir -p results
scripts/reset-db.sh
trap 'scripts/set-clock.sh real' EXIT   # back to the real clock, also when a step fails
scripts/set-clock.sh 07:30
SAWP_PHASE=before npx playwright test specs/08_timed.spec.ts 2>&1 | tee results/run-timed-before.log || true
python3 summarize.py | tee results/summary-timed-before.txt
scripts/set-clock.sh 08:20
SAWP_PHASE=after npx playwright test specs/08_timed.spec.ts 2>&1 | tee results/run-timed-after.log || true
python3 summarize.py | tee results/summary-timed-after.txt
