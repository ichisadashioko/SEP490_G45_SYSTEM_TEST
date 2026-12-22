#!/usr/bin/env bash
# (Re)starts the SAWP API on :5299 in the Development environment, on the real clock.
# To move the school clock afterwards, use scripts/set-clock.sh.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
CODE_DIR="${SAWP_CODE_DIR:-$HERE/code}"
BACKEND="$CODE_DIR/SAWP.Backend"
LOG="${SAWP_LOG_DIR:-/tmp}/sawp-api.log"
mkdir -p "$HERE/results"

PID="$(ss -ltnp 2>/dev/null | awk '/:5299 /{print $NF}' | sed -E 's/.*pid=([0-9]+).*/\1/' | head -1 || true)"
if [ -n "${PID:-}" ]; then kill "$PID"; sleep 2; fi

# build, then run the dll
( cd "$BACKEND" && dotnet build API/API.csproj -v q -nologo >/dev/null )
DLL="$(ls "$BACKEND"/API/bin/Debug/net8.0/API.dll)"

cd "$BACKEND/API"
ASPNETCORE_ENVIRONMENT=Development ASPNETCORE_URLS=http://localhost:5299 nohup dotnet "$DLL" >"$LOG" 2>&1 &
for _ in $(seq 1 90); do
  curl -fs -o /dev/null http://localhost:5299/swagger/index.html && { echo "API ready (log: $LOG)"; exit 0; }
  sleep 2
done
echo "API did not come up, see $LOG" >&2; exit 1
