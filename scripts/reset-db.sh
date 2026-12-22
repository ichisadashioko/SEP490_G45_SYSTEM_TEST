#!/usr/bin/env bash
# Drops the SAWP_DB database and restarts the API (scripts/start-api.sh) so that migrations + demo seed run again.
# Needs: sqlcmd; the connection string is read from code/SAWP.Backend/API/appsettings.Development.json; the API is (re)started on :5299.
set -euo pipefail
SQLCMD="${SQLCMD:-$(command -v sqlcmd || echo /opt/mssql-tools18/bin/sqlcmd)}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
CODE_DIR="${SAWP_CODE_DIR:-$HERE/code}"
BACKEND="$CODE_DIR/SAWP.Backend"
# Connection string: env ConnectionStrings__DefaultConnection, else ConnectionStrings:DefaultConnection of the API's appsettings.Development.json.
CS="${ConnectionStrings__DefaultConnection:-}"
if [ -z "$CS" ]; then
  CS="$(python3 -c "import json,sys;print(json.load(open(sys.argv[1],encoding='utf-8-sig'))['ConnectionStrings']['DefaultConnection'])" "$BACKEND/API/appsettings.Development.json" 2>/dev/null || true)"
fi
[ -n "$CS" ] || { echo "No connection string: set ConnectionStrings:DefaultConnection in $BACKEND/API/appsettings.Development.json (or export ConnectionStrings__DefaultConnection)" >&2; exit 1; }
PW="$(sed -E 's/.*Password=([^;]*);.*/\1/' <<<"$CS")"
DB="$(sed -E 's/.*Database=([^;]*);.*/\1/' <<<"$CS")"

# stop the API (listening on 5299) first so the database can be dropped
PID="$(ss -ltnp 2>/dev/null | awk '/:5299 /{print $NF}' | sed -E 's/.*pid=([0-9]+).*/\1/' | head -1 || true)"
if [ -n "${PID:-}" ]; then kill "$PID"; sleep 2; fi

"$SQLCMD" -S localhost,1433 -U sa -P "$PW" -C -Q "IF DB_ID('$DB') IS NOT NULL BEGIN ALTER DATABASE [$DB] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [$DB]; END"
rm -f "$(dirname "$0")/../results/.date-cursor"
exec "$(dirname "$0")/start-api.sh"
