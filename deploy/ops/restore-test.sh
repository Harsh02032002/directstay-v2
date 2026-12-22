#!/usr/bin/env bash
# Proves a backup can be restored: loads it into a throw-away database, compares every table's row count with
# the counts saved at backup time, then drops the throw-away database. The live database is only read for its
# table list; nothing is written to it.
#
#   restore-test.sh                       # newest daily backup of the live database
#   restore-test.sh /root/directstay-backups/daily/directstay_prod-daily-20261223-023000.sql.gz
#   restore-test.sh --keep FILE           # keep the restored copy (database directstay_restoretest) to inspect
#
# Run it at night: loading a large backup uses CPU and disk for a few minutes.
set -Eeuo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
. "$HERE/common.sh"

KEEP=0 FILE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --keep) KEEP=1; shift ;;
    -h|--help) sed -n '2,11p' "$0"; exit 0 ;;
    *) FILE="$1"; shift ;;
  esac
done
TEST_DB="${DS_RESTORE_TEST_DB:-directstay_restoretest}"
# Hard guard: this script drops TEST_DB, so it may only ever be a *_restoretest database.
[[ "$TEST_DB" =~ ^[A-Za-z0-9_]+_restoretest$ ]] || die "restore test database must end with _restoretest"
[ "$TEST_DB" != "$LIVE_DB" ] && [ "$TEST_DB" != "$STAGING_DB" ] || die "refusing to use an app database"

if [ -z "$FILE" ]; then
  FILE="$(ls -1 "$DS_BACKUP_ROOT"/daily/"$LIVE_DB"-daily-*.sql.gz 2>/dev/null | sort | tail -n1 || true)"
  [ -n "$FILE" ] || die "no daily backup found in $DS_BACKUP_ROOT/daily"
fi
[ -f "$FILE" ] || die "file not found: $FILE"
COUNTS="${FILE%.sql.gz}.counts.tsv"
[ -f "$COUNTS" ] || die "row-count file missing: $COUNTS"

exec 9>/tmp/directstay-restore-test.lock
flock -n 9 || die "another restore test is running"
ds_require_container

if [ -f "$FILE.sha256" ]; then
  ( cd "$(dirname "$FILE")" && sha256sum -c --quiet "$(basename "$FILE").sha256" ) || die "checksum does not match: file changed or damaged"
fi
gzip -t "$FILE" || die "backup file is damaged"

need_mb=$(( $(gzip -l "$FILE" | awk 'NR==2 {print $2}') / 1048576 * 3 + 512 ))
free_mb="$(docker exec "$DS_MYSQL_CONTAINER" df -Pm /var/lib/mysql | awk 'NR==2 {print $4}')"
[ "$free_mb" -ge "$need_mb" ] || die "only ${free_mb} MB free for MySQL, need about ${need_mb} MB"

cleanup() {
  if [ "$KEEP" = 0 ]; then ds_mysql -e "DROP DATABASE IF EXISTS \`$TEST_DB\`" || true; fi
}
trap cleanup EXIT

start=$(date +%s)
log "restoring $(basename "$FILE") into $TEST_DB"
ds_mysql -e "DROP DATABASE IF EXISTS \`$TEST_DB\`; CREATE DATABASE \`$TEST_DB\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci"
gzip -dc "$FILE" | docker exec -i "$DS_MYSQL_CONTAINER" sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; export MYSQL_PWD; if command -v nice >/dev/null 2>&1; then exec nice -n 10 mysql -uroot --default-character-set=utf8mb4 "$1"; else exec mysql -uroot --default-character-set=utf8mb4 "$1"; fi' \
  sh "$TEST_DB"
log "restored in $(( $(date +%s) - start ))s; comparing row counts"

sql=""
while IFS=$'\t' read -r t _; do
  [ -n "$t" ] || continue
  [ -n "$sql" ] && sql+=" UNION ALL "
  sql+="SELECT '$t', COUNT(*) FROM \`$TEST_DB\`.\`$t\`"
done < "$COUNTS"
restored="$(ds_mysql -N -B -e "$sql" 2>&1)" || die "a table from the backup is missing after restore: $restored"

bad=0 total=0 rows=0
while IFS=$'\t' read -r t want; do
  [ -n "$t" ] || continue
  got="$(printf '%s\n' "$restored" | awk -F'\t' -v t="$t" '$1==t {print $2}')"
  total=$((total + 1)); rows=$((rows + ${got:-0}))
  if [ "${got:-x}" != "$want" ]; then
    bad=$((bad + 1)); log "MISMATCH $t: backup time $want rows, restored ${got:-missing}"
  fi
done < "$COUNTS"

if [ "$bad" -eq 0 ]; then
  log "RESTORE TEST PASSED: $total tables, $rows rows, all counts match ($(basename "$FILE"))"
else
  log "RESTORE TEST FAILED: $bad of $total tables differ"
  exit 2
fi
[ "$KEEP" = 1 ] && log "kept restored copy in database $TEST_DB (drop it when done)"
exit 0
