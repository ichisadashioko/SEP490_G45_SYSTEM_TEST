#!/usr/bin/env bash
# Full system-test run on a clean database: re-seeds SAWP_DB, makes sure the Vite dev server is up, runs every spec,
# prints a one-line-per-test summary. Usage: scripts/run-all.sh [playwright args, e.g. specs/03_leave.spec.ts]
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
CODE_DIR="${SAWP_CODE_DIR:-$HERE/code}"
cd "$HERE"
[ -d node_modules ] || PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install
[ "${SKIP_RESET:-0}" = 1 ] || scripts/reset-db.sh
if ! curl -fs -o /dev/null http://localhost:5173/login; then
  (cd "$CODE_DIR/sawp-frontend" && nohup npm run dev -- --host localhost --port 5173 >"${SAWP_LOG_DIR:-/tmp}/sawp-vite.log" 2>&1 &)
  for _ in $(seq 1 30); do curl -fs -o /dev/null http://localhost:5173/login && break; sleep 1; done
fi
mkdir -p results
npx playwright test "$@" 2>&1 | tee results/run.log || true
python3 summarize.py
