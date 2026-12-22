#!/usr/bin/env bash
# Sets the school clock of a running API (Development only) through POST /api/dev/clock; the web client follows it.
# The clock keeps ticking from the given time until it is set again, reset, or the API restarts.
#   scripts/set-clock.sh HH:MM [YYYY-MM-DD]   school time (Vietnam); the date defaults to today
#   scripts/set-clock.sh real                 back to the real clock
# SAWP_API chooses the API (default http://localhost:5299).
set -euo pipefail
CLOCK_URL="${SAWP_API:-http://localhost:5299}/api/dev/clock"
TIME="${1:?usage: set-clock.sh HH:MM [YYYY-MM-DD] | real}"
if [ "$TIME" = "real" ]; then
  curl --silent --show-error --fail --noproxy '*' -X DELETE "$CLOCK_URL"
else
  DATE="${2:-$(TZ=Asia/Ho_Chi_Minh date +%F)}"
  curl --silent --show-error --fail --noproxy '*' -X POST -H 'Content-Type: application/json' \
    -d "{\"schoolTime\":\"${DATE}T${TIME}:00\"}" "$CLOCK_URL"
fi
echo
