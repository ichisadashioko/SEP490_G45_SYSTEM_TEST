#!/usr/bin/env bash
# Runs the system tests faster and with less CPU: the built web client instead of the Vite dev server, no traces, and the
# specs that keep to their own data two at a time (lib/run-groups.ts). The other specs follow, one at a time.
# It keeps the current data: it never resets the database. Use run-all.sh for a clean run with traces.
#
# Usage: scripts/run-fast.sh [specs/17_guardian_required.spec.ts ...]     (no argument: every spec)
#   SAWP_API      API under test, default http://localhost:5299 (must be running)
#   SAWP_WORKERS  browsers at the same time in the parallel group, default 2
#   SAWP_FAST_PORT  port of the built web client, default 5181
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
CODE_DIR="${SAWP_CODE_DIR:-$HERE/code}"
FRONTEND="$CODE_DIR/sawp-frontend"
cd "$HERE"
[ -d node_modules ] || PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install

export SAWP_API="${SAWP_API:-http://localhost:5299}"
PORT="${SAWP_FAST_PORT:-5181}"
APP_DIR="$HERE/results/fast-app"
mkdir -p results

curl -fs --noproxy '*' -o /dev/null "$SAWP_API/swagger/index.html" \
  || { echo "The API does not answer on $SAWP_API: start it first (scripts/start-api.sh)." >&2; exit 1; }
if curl -s --noproxy '*' -o /dev/null "http://localhost:$PORT"; then
  echo "Port $PORT is in use: stop that server, or set SAWP_FAST_PORT." >&2
  exit 1
fi

echo "[1/3] Building the web client"
(cd "$FRONTEND" && npx vite build --outDir "$APP_DIR" --emptyOutDir >"$HERE/results/fast-build.log" 2>&1) \
  || { cat results/fast-build.log >&2; exit 1; }

# vite itself, not through npx, so that the process id is the server's own
(cd "$FRONTEND" && exec node node_modules/vite/bin/vite.js preview --config "$HERE/vite.preview.config.mjs" \
  --outDir "$APP_DIR" --host localhost --port "$PORT" --strictPort) >results/fast-preview.log 2>&1 &
PREVIEW_PID=$!
trap 'kill "$PREVIEW_PID" 2>/dev/null || true' EXIT
for _ in $(seq 1 30); do curl -fs --noproxy '*' -o /dev/null "http://localhost:$PORT" && break; sleep 0.5; done

export SAWP_FAST=1
export SAWP_WEB="http://localhost:$PORT"
export SAWP_RUN_TIMEOUT_MS="${SAWP_RUN_TIMEOUT_MS:-1800000}"   # 30 minutes per group

# Work and total time of all processors of this computer since it started, as "<work> <total>"
own_load() {
  # First line of /proc/stat: cpu user nice system idle iowait irq softirq ...
  awk '/^cpu / { total = $2+$3+$4+$5+$6+$7+$8; print total-$5-$6, total }' /proc/stat
}
# Average load in percent between two readings
load_between() {
  echo "$1 $2" | awk 'NF == 4 && $4 > $2 { printf "%d %%", 100 * ($3-$1) / ($4-$2) }'
}

FAILED=0
run_group() {
  local OWN_BEFORE OWN
  OWN_BEFORE="$(own_load)"
  # A group may have none of the specs named on the command line
  SAWP_GROUP="$1" npx playwright test --pass-with-no-tests "${@:2}" 2>&1 | tee "results/run-fast-$1.log" || FAILED=1
  OWN="$(load_between "$OWN_BEFORE" "$(own_load)")"
  echo "Processor load: $OWN" | tee -a "results/run-fast-$1.log"
  cp results/results.json "results/results-fast-$1.json" 2>/dev/null || true
}
echo "[2/3] Specs with their own data, side by side"
run_group parallel "$@"
echo "[3/3] Specs that share data, one at a time"
run_group sequential "$@"

echo
for GROUP in parallel sequential; do
  echo "$GROUP: $(grep -E '^ +[0-9]+ (passed|failed|skipped|flaky|did not run)' "results/run-fast-$GROUP.log" | tr -s ' ' | paste -sd, || true)"
  grep '^Processor load' "results/run-fast-$GROUP.log"
done
exit "$FAILED"
