#!/usr/bin/env bash
# Shared settings and helpers for the DirectStay ops scripts (backup, restore test, deploy, rollback).
# Sourced, not run. Every path and name below can be overridden in /root/directstay-ops/ops.conf
# (or in the file named by DS_OPS_CONF).
#
# These scripts only touch: the DirectStay MySQL container, the DirectStay app/build folders, the
# DirectStay pm2 processes and the backup folder. They never touch Apache, the host MariaDB (Moodle/LMS)
# or any other website on the server.

DS_OPS_CONF="${DS_OPS_CONF:-/root/directstay-ops/ops.conf}"
# shellcheck disable=SC1090
[ -f "$DS_OPS_CONF" ] && . "$DS_OPS_CONF"

: "${DS_MYSQL_CONTAINER:=ds-mysql}"
: "${DS_BACKUP_ROOT:=/root/directstay-backups}"
: "${DS_STATE_DIR:=/root/directstay-ops/state}"
: "${DS_TZ:=Asia/Kolkata}"
# Live updates are allowed only in this local-time window (hours, 24h clock). Outside it deploy.sh needs --now.
: "${DS_NIGHT_FROM:=22}"
: "${DS_NIGHT_TO:=7}"
# Seconds to wait for the app to answer /api/ready after a restart before the update is undone.
: "${DS_READY_TIMEOUT:=120}"
# After it is ready, the app must stay up this many seconds without pm2 restarting it (catches crash-after-start).
: "${DS_STABLE_SECS:=15}"

: "${LIVE_APP_DIR:=/var/www/directstay-v2}"
: "${LIVE_BUILD_DIR:=/var/www/directstay-build}"
: "${LIVE_PM2:=directstay-v2}"
: "${LIVE_PORT:=3006}"
: "${LIVE_DB:=directstay_prod}"
: "${LIVE_REF:=origin/main}"

: "${STAGING_APP_DIR:=/var/www/directstay-staging}"
: "${STAGING_BUILD_DIR:=/var/www/directstay-staging-build}"
: "${STAGING_PM2:=directstay-staging}"
: "${STAGING_PORT:=3007}"
: "${STAGING_DB:=directstay_admintest}"
# Empty: the branch the staging folder is on (its upstream, e.g. origin/claude/extend-stay-late-checkout).
: "${STAGING_REF:=}"

# Tables whose rows are not business data: login tokens (must not sit in backup files) and temporary copies of
# API replies. Their structure is still backed up, so a restore creates them empty.
: "${DS_BACKUP_SCHEMA_ONLY:=doc_pms_sessions doc_idempotency_keys}"
: "${DS_KEEP_DAILY:=30}"
: "${DS_KEEP_MONTHLY:=12}"
: "${DS_KEEP_PREDEPLOY:=10}"
: "${DS_KEEP_MANUAL:=10}"
: "${DS_KEEP_CONFIG:=10}"
# Optional: an executable that copies one finished backup file off this server (called with the file path).
: "${DS_OFFSITE_HOOK:=/root/directstay-ops/offsite.sh}"

ds_now() { TZ="$DS_TZ" date '+%Y-%m-%d %H:%M:%S'; }
ds_stamp() { TZ="$DS_TZ" date '+%Y%m%d-%H%M%S'; }
log() { printf '[%s] %s\n' "$(ds_now)" "$*"; }
die() { printf '[%s] ERROR: %s\n' "$(ds_now)" "$*" >&2; exit 1; }

# Run nice/ionice when present so backups and builds yield the CPU and disk to live traffic and other sites.
ds_low() {
  if command -v ionice >/dev/null 2>&1; then nice -n 19 ionice -c3 "$@"; else nice -n 19 "$@"; fi
}

ds_require_container() {
  command -v docker >/dev/null 2>&1 || die "docker not found"
  local running
  running="$(docker inspect -f '{{.State.Running}}' "$DS_MYSQL_CONTAINER" 2>/dev/null || true)"
  [ "$running" = "true" ] || die "MySQL container '$DS_MYSQL_CONTAINER' is not running"
  docker exec "$DS_MYSQL_CONTAINER" sh -c 'test -n "$MYSQL_ROOT_PASSWORD"' \
    || die "MYSQL_ROOT_PASSWORD is not set inside '$DS_MYSQL_CONTAINER'"
}

# mysql client inside the container. The root password is read from the container's own environment and passed
# through MYSQL_PWD, so it never appears in a command line, a log line or this script.
ds_mysql() {
  docker exec -i "$DS_MYSQL_CONTAINER" sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot --default-character-set=utf8mb4 "$@"' sh "$@"
}

ds_db_exists() {
  [ "$(ds_mysql -N -B -e "SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name='$1'")" = "1" ]
}

ds_valid_name() { [[ "$1" =~ ^[A-Za-z0-9_]+$ ]]; }

# Free space in MB on the filesystem holding $1.
ds_free_mb() { df -Pm "$1" | awk 'NR==2 {print $4}'; }

# Keep the newest $2 files matching glob $3 in folder $1 (names start with a sortable timestamp part).
ds_prune() {
  local dir="$1" keep="$2" pattern="$3"
  [ -d "$dir" ] || return 0
  # shellcheck disable=SC2012,SC2086  # $pattern is a glob on purpose; names are script-generated
  ls -1 "$dir"/$pattern 2>/dev/null | sort | head -n "-$keep" | while IFS= read -r old; do
    rm -f -- "$old" "${old%.sql.gz}.counts.tsv" "${old}.sha256"
  done
}

# shellcheck disable=SC2034  # these are read by the scripts that source this file
ds_load_target() {
  case "${1:-}" in
    live)
      APP_DIR="$LIVE_APP_DIR"; BUILD_DIR="$LIVE_BUILD_DIR"; PM2_NAME="$LIVE_PM2"; PORT="$LIVE_PORT"
      DB_NAME="$LIVE_DB"; TARGET_REF="$LIVE_REF"; NIGHT_ONLY=1; BACKUP_BEFORE=1 ;;
    staging)
      APP_DIR="$STAGING_APP_DIR"; BUILD_DIR="$STAGING_BUILD_DIR"; PM2_NAME="$STAGING_PM2"; PORT="$STAGING_PORT"
      DB_NAME="$STAGING_DB"; TARGET_REF="$STAGING_REF"; NIGHT_ONLY=0; BACKUP_BEFORE=0 ;;
    *) die "target must be 'live' or 'staging'" ;;
  esac
  TARGET="$1"
  [ "$APP_DIR" != "$BUILD_DIR" ] || die "app folder and build folder must differ"
}

# Wait until /api/ready answers "ready" on the target port. $1 = seconds.
ds_wait_ready() {
  local secs="$1" i body
  for ((i = 0; i < secs * 2; i++)); do
    body="$(curl -s -m 3 "http://127.0.0.1:${PORT}/api/ready" 2>/dev/null || true)"
    case "$body" in *'"ready"'*) return 0 ;; esac
    sleep 0.5
  done
  return 1
}

# The web build id the running server reports, and the one in the web folder on disk.
ds_served_build() { curl -s -m 5 "http://127.0.0.1:${PORT}/api/version" | sed -n 's/.*"buildId":"\([^"]*\)".*/\1/p'; }
ds_disk_build() { grep -o '/assets/index-[^"'"'"' ?]*\.js' "$1/index.html" 2>/dev/null | head -n1 | sed 's|/assets/||'; }
