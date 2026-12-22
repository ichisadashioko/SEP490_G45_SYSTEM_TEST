#!/usr/bin/env bash
# Runs specs against a copy of the demo database, so the tests may create students, accounts and requests while the
# database of the live demo (SAWP_DB) stays exactly as it is.
#
# The copy SAWP_DB_TEST is restored from a backup of SAWP_DB, a second API is started on it (port SAWP_TEST_PORT,
# default 5398, Development, its own folder under results/test-api/), the specs run through scripts/run-fast.sh against
# that API, and at the end the second API is stopped and the copy dropped (also when the run fails or is stopped). The
# API on :5299 and Vite are not touched. The copy API's school clock is set to SAWP_TEST_CLOCK (e.g.
# 2026-12-01T07:30:00), or else to the clock of the API on :5299 when that one is moved (the demo data ends on the demo
# day, so specs that look for "last week" need the demo clock), or else left at the real time.
#
# Usage: scripts/run-on-copy.sh [specs/15_import_validation.spec.ts ...]   (no argument: every spec)
#   Needs SQL Server with SAWP_DB, MailHog on :1025/:8025, sqlcmd, and the API built
#   (code/SAWP.Backend/API/bin/Debug/net8.0/API.dll; scripts/start-api.sh or `dotnet build` in code/SAWP.Backend builds it).
#   Progress: the lines of run-fast.sh; the copy API's log is results/test-api/api.log.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
CODE_DIR="${SAWP_CODE_DIR:-$HERE/code}"
API_DIR="$CODE_DIR/SAWP.Backend/API"
DLL="$API_DIR/bin/Debug/net8.0/API.dll"
TEST_DIR="$HERE/results/test-api"
PORT="${SAWP_TEST_PORT:-5398}"
SOURCE_DB="SAWP_DB"
COPY_DB="SAWP_DB_TEST"
# Written and read by the SQL Server service itself, in its own data folder
BACKUP_FILE="/var/opt/mssql/data/${SOURCE_DB}_test_copy.bak"
SQLCMD="${SQLCMD:-/opt/mssql-tools18/bin/sqlcmd}"
cd "$HERE"

[ -f "$DLL" ] || { echo "No API build at $DLL: run scripts/start-api.sh or 'dotnet build' in code/SAWP.Backend first." >&2; exit 1; }
[ -f "$API_DIR/appsettings.Local.json" ] || { echo "No $API_DIR/appsettings.Local.json (connection string)." >&2; exit 1; }
if curl -s --noproxy '*' -o /dev/null "http://localhost:$PORT"; then
  echo "Port $PORT is in use: stop that server, or set SAWP_TEST_PORT." >&2
  exit 1
fi

# The SQL password comes from the API's local settings and goes to sqlcmd through the environment only (never printed)
SQLCMDPASSWORD="$(python3 -c '
import json, re, sys
settings = json.load(open(sys.argv[1]))
print(re.search(r"Password=([^;]*)", settings["ConnectionStrings"]["DefaultConnection"]).group(1))
' "$API_DIR/appsettings.Local.json")"
export SQLCMDPASSWORD
sql() { "$SQLCMD" -S localhost,1433 -U sa -C -b -h -1 -Q "SET NOCOUNT ON; $1" >/dev/null; }

# The copy API's own folder: the same settings, but the copy database, and its own file storage
echo "[copy] API folder $TEST_DIR"
rm -rf "$TEST_DIR"
mkdir -p "$TEST_DIR"
cp "$API_DIR/appsettings.json" "$API_DIR/appsettings.Development.json" "$TEST_DIR/"
python3 -c '
import json, sys
settings = json.load(open(sys.argv[1]))
connection = settings["ConnectionStrings"]["DefaultConnection"]
settings["ConnectionStrings"]["DefaultConnection"] = connection.replace("Database=" + sys.argv[3] + ";", "Database=" + sys.argv[4] + ";")
json.dump(settings, open(sys.argv[2], "w"), indent=2)
' "$API_DIR/appsettings.Local.json" "$TEST_DIR/appsettings.Local.json" "$SOURCE_DB" "$COPY_DB"
chmod 600 "$TEST_DIR/appsettings.Local.json"
if [ -d "$API_DIR/Storage" ]; then cp -r "$API_DIR/Storage" "$TEST_DIR/Storage"; else mkdir "$TEST_DIR/Storage"; fi

API_PID=""
stop_copy_api() {
  if [ -n "$API_PID" ]; then
    kill "$API_PID" 2>/dev/null || true
    wait "$API_PID" 2>/dev/null || true
    API_PID=""
  fi
}
drop_copy_db() {
  sql "IF DB_ID('$COPY_DB') IS NOT NULL BEGIN ALTER DATABASE [$COPY_DB] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [$COPY_DB]; END" || true
}
trap 'stop_copy_api; drop_copy_db; echo "[copy] API stopped, $COPY_DB dropped"' EXIT

echo "[copy] backing up $SOURCE_DB (copy only: its own backups are not affected) and restoring it as $COPY_DB"
sql "BACKUP DATABASE [$SOURCE_DB] TO DISK=N'$BACKUP_FILE' WITH COPY_ONLY, INIT"
drop_copy_db
sql "RESTORE DATABASE [$COPY_DB] FROM DISK=N'$BACKUP_FILE' WITH MOVE '$SOURCE_DB' TO '/var/opt/mssql/data/$COPY_DB.mdf', MOVE '${SOURCE_DB}_log' TO '/var/opt/mssql/data/${COPY_DB}_log.ldf'"

echo "[copy] starting the copy API on :$PORT"
(cd "$TEST_DIR" && ASPNETCORE_ENVIRONMENT=Development ASPNETCORE_URLS="http://localhost:$PORT" exec dotnet "$DLL") >>"$TEST_DIR/api.log" 2>&1 &
API_PID=$!
for _ in $(seq 1 60); do
  curl -fs --noproxy '*' -o /dev/null "http://localhost:$PORT/swagger/index.html" && break
  sleep 2
done

# The school clock: as asked, or as the API on :5299 has it when that one is moved
CLOCK="${SAWP_TEST_CLOCK:-}"
if [ -z "$CLOCK" ]; then
  # The API on :5299 may be stopped: then curl fails (code 7) and the copy keeps the real time
  CLOCK="$({ curl -s --noproxy '*' http://localhost:5299/api/dev/clock 2>/dev/null || true; } | python3 -c '
import json, sys
try:
    clock = json.load(sys.stdin)
    print(clock["schoolNow"] if clock.get("isOverridden") else "")
except Exception:
    print("")
')"
fi
if [ -n "$CLOCK" ]; then
  TOKEN="$(curl -s --noproxy '*' -X POST "http://localhost:$PORT/api/auth/login" -H 'content-type: application/json' \
    -d '{"email":"admin@sawp.edu.vn","password":"Password@123"}' | python3 -c 'import json,sys;print(json.load(sys.stdin)["data"]["token"])')"
  curl -s --noproxy '*' -o /dev/null -X POST "http://localhost:$PORT/api/dev/clock" -H "authorization: Bearer $TOKEN" \
    -H 'content-type: application/json' -d "{\"schoolTime\":\"$CLOCK\"}"
  echo "[copy] school clock of the copy API: $CLOCK"
fi

STATUS=0
SAWP_API="http://localhost:$PORT" bash scripts/run-fast.sh "$@" || STATUS=$?
exit "$STATUS"
