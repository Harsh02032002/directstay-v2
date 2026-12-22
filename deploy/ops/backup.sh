#!/usr/bin/env bash
# Consistent backup of one DirectStay MySQL database, read-only for the database.
#
#   backup.sh                         # nightly backup of the live database (tag "daily")
#   backup.sh --tag predeploy         # called by deploy.sh before every live update
#   backup.sh --db directstay_admintest --tag manual
#
# Output, in $DS_BACKUP_ROOT/<tag>/ (root-only folder):
#   <db>-<tag>-<time>.sql.gz     mysqldump of every table (one consistent snapshot, no table locks)
#   <db>-<tag>-<time>.counts.tsv row count of every table, taken right after the dump
#   <db>-<tag>-<time>.sql.gz.sha256
# Daily backups are kept for $DS_KEEP_DAILY days and the first one of each month for $DS_KEEP_MONTHLY months.
# The app's .env (and Firebase key file) are copied to $DS_BACKUP_ROOT/config/ when they change.
# Restore check: restore-test.sh. Nothing here writes to any database.
set -Eeuo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
. "$HERE/common.sh"

DB="" TAG="daily" APP_FOR_CONFIG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --db) DB="${2:-}"; shift 2 ;;
    --tag) TAG="${2:-}"; shift 2 ;;
    --app-dir) APP_FOR_CONFIG="${2:-}"; shift 2 ;;
    -h|--help) sed -n '2,15p' "$0"; exit 0 ;;
    *) die "unknown option: $1" ;;
  esac
done
DB="${DB:-$LIVE_DB}"
ds_valid_name "$DB" || die "bad database name"
case "$TAG" in daily|predeploy|manual) ;; *) die "tag must be daily, predeploy or manual" ;; esac
[ -n "$APP_FOR_CONFIG" ] || { [ "$DB" = "$LIVE_DB" ] && APP_FOR_CONFIG="$LIVE_APP_DIR"; } || true

exec 9>"/tmp/directstay-backup-${DB}.lock"
flock -n 9 || die "another backup of $DB is running"

umask 077
mkdir -p "$DS_BACKUP_ROOT/$TAG" "$DS_BACKUP_ROOT/monthly" "$DS_BACKUP_ROOT/config"
chmod 700 "$DS_BACKUP_ROOT"

ds_require_container
ds_db_exists "$DB" || die "database $DB not found in $DS_MYSQL_CONTAINER"

# Disk: at least 1 GB free and twice the size of the last backup of this database.
last="$(ls -1t "$DS_BACKUP_ROOT"/*/"$DB"-*.sql.gz 2>/dev/null | head -n1 || true)"
last_mb=0; [ -n "$last" ] && last_mb=$(( $(stat -c %s "$last") / 1048576 + 1 ))
need_mb=$(( last_mb * 2 > 1024 ? last_mb * 2 : 1024 ))
free_mb="$(ds_free_mb "$DS_BACKUP_ROOT")"
[ "$free_mb" -ge "$need_mb" ] || die "only ${free_mb} MB free on the backup disk, need ${need_mb} MB"

mapfile -t TABLES < <(ds_mysql -N -B -e "SELECT table_name FROM information_schema.tables WHERE table_schema='$DB' AND table_type='BASE TABLE' ORDER BY table_name")
[ "${#TABLES[@]}" -gt 0 ] || die "database $DB has no tables"
SCHEMA_ONLY=()
for t in $DS_BACKUP_SCHEMA_ONLY; do
  grep -qx -- "$t" <<< "$(printf '%s\n' "${TABLES[@]}")" && SCHEMA_ONLY+=("$t")
done
IGNORE_ARGS=()
for t in "${SCHEMA_ONLY[@]}"; do IGNORE_ARGS+=("--ignore-table=$DB.$t"); done

base="$DB-$TAG-$(ds_stamp)"
out="$DS_BACKUP_ROOT/$TAG/$base.sql.gz"
part="$out.partial"
trap 'rm -f "$part"' EXIT
start=$(date +%s)
log "backup $DB -> $out (${#TABLES[@]} tables, structure only: ${SCHEMA_ONLY[*]:-none})"

DUMP_OPTS=(--single-transaction --quick --routines --triggers --events --hex-blob --no-tablespaces
  --set-gtid-purged=OFF --default-character-set=utf8mb4)
dump() {
  docker exec "$DS_MYSQL_CONTAINER" sh -c \
    'MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; export MYSQL_PWD; if command -v nice >/dev/null 2>&1; then exec nice -n 10 mysqldump -uroot "$@"; else exec mysqldump -uroot "$@"; fi' \
    sh "$@"
}
{
  dump "${DUMP_OPTS[@]}" "${IGNORE_ARGS[@]}" "$DB"
  if [ "${#SCHEMA_ONLY[@]}" -gt 0 ]; then
    dump --no-data --skip-routines --skip-events --skip-triggers --set-gtid-purged=OFF --no-tablespaces \
      --default-character-set=utf8mb4 "$DB" "${SCHEMA_ONLY[@]}"
  fi
} | ds_low gzip -6 > "$part"

# Row counts right after the dump (at night nothing else is writing, so they match the dump).
{
  sql=""
  for t in "${TABLES[@]}"; do
    [ -n "$sql" ] && sql+=" UNION ALL "
    sql+="SELECT '$t', COUNT(*) FROM \`$DB\`.\`$t\`"
  done
  ds_mysql -N -B -e "$sql"
} > "${out%.sql.gz}.counts.tsv"
# Structure-only tables are restored empty.
for t in "${SCHEMA_ONLY[@]}"; do
  sed -i "s/^$t\t.*/$t\t0/" "${out%.sql.gz}.counts.tsv"
done

# Verify before keeping the file.
gzip -t "$part" || die "backup file is damaged (gzip test failed)"
done_marks="$(gzip -dc "$part" | grep -c '^-- Dump completed' || true)"
want_marks=$(( ${#SCHEMA_ONLY[@]} > 0 ? 2 : 1 ))
[ "$done_marks" -eq "$want_marks" ] || die "mysqldump did not finish ($done_marks of $want_marks parts complete)"
created="$(gzip -dc "$part" | grep -c '^CREATE TABLE ' || true)"
[ "$created" -eq "${#TABLES[@]}" ] || die "backup has $created tables, database has ${#TABLES[@]}"
mv -f "$part" "$out"
trap - EXIT
( cd "$(dirname "$out")" && sha256sum "$(basename "$out")" > "$(basename "$out").sha256" )

# Monthly copy: the first daily backup of each month (hard link, so it costs no extra space).
if [ "$TAG" = "daily" ]; then
  month="$(TZ="$DS_TZ" date +%Y%m)"
  if ! ls "$DS_BACKUP_ROOT/monthly/$DB-daily-$month"*.sql.gz >/dev/null 2>&1; then
    for f in "$out" "${out%.sql.gz}.counts.tsv" "$out.sha256"; do
      ln -f "$f" "$DS_BACKUP_ROOT/monthly/" 2>/dev/null || cp -p "$f" "$DS_BACKUP_ROOT/monthly/"
    done
    log "kept as the monthly backup for $month"
  fi
fi

case "$TAG" in
  daily) ds_prune "$DS_BACKUP_ROOT/daily" "$DS_KEEP_DAILY" "$DB-daily-*.sql.gz"
         ds_prune "$DS_BACKUP_ROOT/monthly" "$DS_KEEP_MONTHLY" "$DB-daily-*.sql.gz" ;;
  predeploy) ds_prune "$DS_BACKUP_ROOT/predeploy" "$DS_KEEP_PREDEPLOY" "$DB-predeploy-*.sql.gz" ;;
  manual) ds_prune "$DS_BACKUP_ROOT/manual" "$DS_KEEP_MANUAL" "$DB-manual-*.sql.gz" ;;
esac

# App settings file(s): copied only when changed. They hold passwords, so they stay in this root-only folder.
if [ -n "$APP_FOR_CONFIG" ] && [ -f "$APP_FOR_CONFIG/.env" ]; then
  cfg_new="$(sha256sum < "$APP_FOR_CONFIG/.env" | cut -c1-64)"
  cfg_last="$(ls -1 "$DS_BACKUP_ROOT/config"/env-* 2>/dev/null | sort | tail -n1 || true)"
  if [ -z "$cfg_last" ] || [ "$(sha256sum < "$cfg_last" | cut -c1-64)" != "$cfg_new" ]; then
    cfg_copy="$DS_BACKUP_ROOT/config/env-$(ds_stamp)"
    cp -p "$APP_FOR_CONFIG/.env" "$cfg_copy" && chmod 600 "$cfg_copy"
    log "app .env changed: copy saved in $DS_BACKUP_ROOT/config/"
  fi
  fb="$(sed -n 's/^FIREBASE_SERVICE_ACCOUNT_PATH=//p' "$APP_FOR_CONFIG/.env" | tail -n1 | tr -d '"'"'"'\r')"
  if [ -n "$fb" ]; then
    case "$fb" in /*) ;; *) fb="$APP_FOR_CONFIG/$fb" ;; esac
    if [ -f "$fb" ] && ! cmp -s "$fb" "$DS_BACKUP_ROOT/config/firebase-service-account.json" 2>/dev/null; then
      cp -p "$fb" "$DS_BACKUP_ROOT/config/firebase-service-account.json"
      chmod 600 "$DS_BACKUP_ROOT/config/firebase-service-account.json"
    fi
  fi
  ds_prune "$DS_BACKUP_ROOT/config" "$DS_KEEP_CONFIG" "env-*"
fi

size="$(du -h "$out" | cut -f1)"
log "done in $(( $(date +%s) - start ))s: $out ($size, ${#TABLES[@]} tables)"

if [ -x "$DS_OFFSITE_HOOK" ]; then
  if "$DS_OFFSITE_HOOK" "$out"; then log "off-server copy done"; else log "WARNING: off-server copy failed"; exit 3; fi
fi
