#!/usr/bin/env bash
# Update DirectStay without taking the site down.
#
#   deploy.sh staging                 # test site (admin.directstay.online): its current branch, any time
#   deploy.sh live                    # directstay.online: origin/main, only at night, backup first
#   deploy.sh live --ref <commit>     # a specific commit (must be newer than the running one)
#   options: --now (allow a live update outside the night window)  --no-backup  --yes (do not ask)
#
# How: the new version is built in a separate build folder at low CPU priority while the site keeps running.
# Only when the build is complete and checked, the website folder is swapped in a single rename, and the server
# restarts only if its code or packages changed. Old website files stay for 7 days so open browser tabs keep
# working. If the app is not healthy afterwards, the previous version is put back automatically.
# Manual undo: rollback.sh <target>.
set -Eeuo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
. "$HERE/common.sh"
# shellcheck source=release-lib.sh
. "$HERE/release-lib.sh"

[ $# -ge 1 ] || { sed -n '2,13p' "$0"; exit 1; }
ds_load_target "$1"; shift
NOW=0 YES=0
while [ $# -gt 0 ]; do
  case "$1" in
    --ref) TARGET_REF="${2:-}"; shift 2 ;;
    --now) NOW=1; shift ;;
    --no-backup) BACKUP_BEFORE=0; shift ;;
    --yes|-y) YES=1; shift ;;
    -h|--help) sed -n '2,13p' "$0"; exit 0 ;;
    *) die "unknown option: $1" ;;
  esac
done

mkdir -p "$DS_STATE_DIR"
exec 8>"/tmp/directstay-deploy-$TARGET.lock"
flock -n 8 || die "another deploy of $TARGET is running"
BUILD_LOG="$DS_STATE_DIR/$TARGET-build.log"
T_START=$(date +%s)

# ---------- checks (nothing is changed yet) ----------
for c in git npm node pm2 curl flock; do command -v "$c" >/dev/null 2>&1 || die "$c not found"; done
git -C "$APP_DIR" rev-parse --git-dir >/dev/null 2>&1 || die "$APP_DIR is not a git checkout"
pm2_exec="$(ds_pm2_field exec)" || die "pm2 process '$PM2_NAME' not found"
case "$pm2_exec" in
  "$APP_DIR"/apps/api/dist/*) ;;
  *) die "pm2 process '$PM2_NAME' runs '$pm2_exec', not a file in $APP_DIR/apps/api/dist" ;;
esac
kill_timeout="$(ds_pm2_field kill_timeout || true)"
if [ -n "$kill_timeout" ] && [ "$kill_timeout" -lt 30000 ] 2>/dev/null; then
  log "NOTE: pm2 kill_timeout of $PM2_NAME is ${kill_timeout} ms; the app needs up to ~35 s to finish saves on restart"
fi

if [ "$NIGHT_ONLY" = 1 ] && [ "$NOW" = 0 ]; then
  hour=$((10#$(TZ="$DS_TZ" date +%H)))
  if [ "$DS_NIGHT_FROM" -le "$DS_NIGHT_TO" ]; then
    in_window=$(( hour >= DS_NIGHT_FROM && hour < DS_NIGHT_TO ))
  else # window crosses midnight, e.g. 22 -> 7
    in_window=$(( hour >= DS_NIGHT_FROM || hour < DS_NIGHT_TO ))
  fi
  if [ "$in_window" != 1 ]; then
    die "live updates run only between ${DS_NIGHT_FROM}:00 and ${DS_NIGHT_TO}:00 ($DS_TZ). Use --now only in an emergency."
  fi
fi

if ds_wait_ready 5; then was_healthy=1; else was_healthy=0; log "WARNING: $TARGET is not answering /api/ready right now"; fi

log "fetching code"
git -C "$APP_DIR" fetch -q --prune origin
if [ -z "$TARGET_REF" ]; then
  TARGET_REF="$(git -C "$APP_DIR" rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null)" \
    || die "the app folder's branch has no upstream; pass --ref"
fi
OLD_SHA="$(git -C "$APP_DIR" rev-parse HEAD)"
NEW_SHA="$(git -C "$APP_DIR" rev-parse --verify -q "$TARGET_REF^{commit}")" || die "unknown ref $TARGET_REF"
git -C "$APP_DIR" merge-base --is-ancestor "$OLD_SHA" "$NEW_SHA" \
  || die "$TARGET_REF ($NEW_SHA) does not contain the running commit $OLD_SHA; refusing (use rollback.sh to go back)"

log "$TARGET: $(git -C "$APP_DIR" log -1 --format='%h %s' "$OLD_SHA")"
log "  ->    $(git -C "$APP_DIR" log -1 --format='%h %s' "$NEW_SHA")"
if [ "$YES" = 0 ]; then
  [ -t 0 ] || die "not a terminal; pass --yes"
  read -r -p "Deploy this to $TARGET? [y/N] " ans
  [ "$ans" = y ] || [ "$ans" = Y ] || die "cancelled"
fi

if [ "$BACKUP_BEFORE" = 1 ]; then
  "$HERE/backup.sh" --db "$DB_NAME" --tag predeploy --app-dir "$APP_DIR" || die "backup failed; nothing was changed"
fi

# ---------- build in the separate folder (site keeps running) ----------
if [ ! -d "$BUILD_DIR/.git" ]; then
  [ ! -e "$BUILD_DIR" ] || die "$BUILD_DIR exists but is not a git checkout"
  log "creating build folder $BUILD_DIR"
  git clone -q --no-checkout "$APP_DIR" "$BUILD_DIR"
  git -C "$BUILD_DIR" remote set-url origin "$(git -C "$APP_DIR" remote get-url origin)"
fi
git -C "$BUILD_DIR" fetch -q origin "$NEW_SHA" 2>/dev/null || git -C "$BUILD_DIR" fetch -q origin
git -C "$BUILD_DIR" checkout -q -f --detach "$NEW_SHA"
git -C "$BUILD_DIR" clean -q -ffdx -e node_modules -e .ds-lock-hash
# Build-time settings (VITE_* keys) come from the app folder's .env files.
( cd "$APP_DIR" && find . -maxdepth 3 -name '.env*' ! -name '.env.example' ! -path '*/node_modules/*' -type f ) |
  while IFS= read -r f; do mkdir -p "$BUILD_DIR/$(dirname "$f")"; ln -sfn "$APP_DIR/${f#./}" "$BUILD_DIR/${f#./}"; done

lock_hash="$(sha256sum < "$BUILD_DIR/package-lock.json" | cut -c1-64)"
old_lock="$(git -C "$APP_DIR" show "$OLD_SHA:package-lock.json" | sha256sum | cut -c1-64)"
DEPS_CHANGED=0; [ "$old_lock" = "$lock_hash" ] || DEPS_CHANGED=1
if [ "$DEPS_CHANGED" = 1 ] && ! command -v rsync >/dev/null 2>&1; then
  die "packages changed in this update and rsync is not installed (apt-get install -y rsync); nothing was changed"
fi
: > "$BUILD_LOG"
if [ ! -d "$BUILD_DIR/node_modules" ] || [ "$(cat "$BUILD_DIR/.ds-lock-hash" 2>/dev/null)" != "$lock_hash" ]; then
  log "installing packages in the build folder (low priority)"
  ( cd "$BUILD_DIR" && ds_low npm ci --no-audit --no-fund ) >> "$BUILD_LOG" 2>&1 \
    || { tail -n 30 "$BUILD_LOG"; die "npm ci failed; nothing was changed (log: $BUILD_LOG)"; }
  echo "$lock_hash" > "$BUILD_DIR/.ds-lock-hash"
fi
log "building (low priority, the site keeps running)"
t_build=$(date +%s)
( cd "$BUILD_DIR" && ds_low npm run build ) >> "$BUILD_LOG" 2>&1 \
  || { tail -n 30 "$BUILD_LOG"; die "build failed; nothing was changed (log: $BUILD_LOG)"; }
log "build done in $(( $(date +%s) - t_build ))s"

NEW_WEB="$BUILD_DIR/apps/web/dist"
new_build="$(ds_disk_build "$NEW_WEB")"
grep -q 'id="root"' "$NEW_WEB/index.html" 2>/dev/null || die "new website has no index.html; nothing was changed"
[ -n "$new_build" ] && [ -f "$NEW_WEB/assets/$new_build" ] || die "new website is missing its main script; nothing was changed"
server_file="$(basename "$pm2_exec")"
[ -f "$BUILD_DIR/apps/api/dist/$server_file" ] || die "new build has no apps/api/dist/$server_file; nothing was changed"
node --check "$BUILD_DIR/apps/api/dist/$server_file" || die "new server bundle does not parse; nothing was changed"

# ---------- switch ----------
SERVER_CHANGED=0
for f in "$BUILD_DIR"/apps/api/dist/*; do
  [ -f "$f" ] || continue
  cmp -s "$f" "$APP_DIR/apps/api/dist/$(basename "$f")" || SERVER_CHANGED=1
done
[ "$was_healthy" = 1 ] || SERVER_CHANGED=1

# Each step below is recorded, so a failure undoes exactly what this run changed and nothing older.
SW_GIT=0 SW_WEB=0 SW_DEPS=() SW_FILES=() SW_NEWFILES=()
undo_switch() {
  trap - ERR; set +e
  local f
  if [ "$SW_GIT" = 0 ]; then
    log "git could not move $APP_DIR to $NEW_SHA (local edits in the way?); nothing was switched"
    exit 1
  fi
  log "update failed after switching started; putting the previous version back"
  if [ "$SW_WEB" = 1 ]; then ds_swap "$WEB/dist"
  elif [ ! -d "$WEB/dist" ] && [ -d "$WEB/dist.prev" ]; then mv "$WEB/dist.prev" "$WEB/dist"; fi
  for f in "${SW_FILES[@]}"; do ds_swap "$f"; done
  for f in "${SW_NEWFILES[@]}"; do rm -f "$f"; done
  for f in "${SW_DEPS[@]}"; do ds_swap "$APP_DIR/$f"; done
  if [ "$SW_GIT" = 1 ]; then
    if git -C "$APP_DIR" symbolic-ref -q HEAD >/dev/null; then git -C "$APP_DIR" reset -q --keep "$OLD_SHA"
    else git -C "$APP_DIR" checkout -q --detach "$OLD_SHA"; fi
  fi
  { echo "OLD_SHA=$OLD_SHA"; echo "NEW_SHA=$NEW_SHA"; echo "DEPS_CHANGED=$DEPS_CHANGED"; echo "AT=$(ds_now)"; echo "KIND=failed"; } > "$(ds_state_file)"
  echo "$(ds_now) FAILED deploy $TARGET $OLD_SHA -> $NEW_SHA, undone" >> "$DS_STATE_DIR/history.log"
  if ds_reload_and_check 1; then log "previous version restored and healthy"; else log "PREVIOUS VERSION NOT HEALTHY: check 'pm2 logs $PM2_NAME'"; fi
  exit 1
}
trap undo_switch ERR
WEB="$APP_DIR/apps/web"

# Source checkout first: if git refuses (local edits in the way), nothing else has been switched.
if git -C "$APP_DIR" symbolic-ref -q HEAD >/dev/null; then
  git -C "$APP_DIR" merge -q --ff-only "$NEW_SHA"
else
  git -C "$APP_DIR" checkout -q --detach "$NEW_SHA"
fi
SW_GIT=1

if [ "$DEPS_CHANGED" = 1 ]; then
  log "packages changed: updating node_modules (old copy kept as node_modules.prev)"
  while IFS= read -r d; do
    rm -rf "${APP_DIR:?}/${d:?}.prev"
    if [ -d "$APP_DIR/$d" ]; then cp -al "$APP_DIR/$d" "$APP_DIR/$d.prev"; else mkdir -p "$APP_DIR/$d.prev"; fi
    SW_DEPS+=("$d")
    if [ -d "$BUILD_DIR/$d" ]; then
      mkdir -p "$APP_DIR/$d"
      ds_low rsync -a --delete "$BUILD_DIR/$d/" "$APP_DIR/$d/"
    else
      rm -rf "${APP_DIR:?}/${d:?}"
    fi
  done < <(ds_node_module_dirs)
fi

for f in "$BUILD_DIR"/apps/api/dist/*; do
  [ -f "$f" ] || continue
  dst="$APP_DIR/apps/api/dist/$(basename "$f")"
  cp -p "$f" "$dst.new"
  rm -f "$dst.prev"
  if [ -f "$dst" ]; then cp -p "$dst" "$dst.prev"; SW_FILES+=("$dst"); else SW_NEWFILES+=("$dst"); fi
  mv -f "$dst.new" "$dst"
done

rm -rf "$WEB/dist.new"
cp -a "$NEW_WEB" "$WEB/dist.new"
if [ -d "$WEB/dist/assets" ]; then
  # Keep last week's script files so browser tabs opened on the old version can still load their pages.
  find "$WEB/dist/assets" -maxdepth 1 -type f -mtime -7 -print0 |
    while IFS= read -r -d '' f; do [ -e "$WEB/dist.new/assets/${f##*/}" ] || cp -p "$f" "$WEB/dist.new/assets/"; done
fi
rm -rf "$WEB/dist.prev"
if [ -d "$WEB/dist" ]; then mv "$WEB/dist" "$WEB/dist.prev"; fi
mv "$WEB/dist.new" "$WEB/dist"
SW_WEB=1
log "website switched to $new_build"

if [ "$SERVER_CHANGED" = 1 ] || [ "$DEPS_CHANGED" = 1 ]; then
  ds_reload_and_check 1
else
  log "server code unchanged: no restart needed"
  ds_reload_and_check 0
fi
trap - ERR
{ echo "OLD_SHA=$OLD_SHA"; echo "NEW_SHA=$NEW_SHA"; echo "DEPS_CHANGED=$DEPS_CHANGED"; echo "AT=$(ds_now)"; echo "KIND=deploy"; } > "$(ds_state_file)"

echo "$(ds_now) deploy $TARGET $OLD_SHA -> $NEW_SHA server_restart=$SERVER_CHANGED packages=$DEPS_CHANGED" >> "$DS_STATE_DIR/history.log"
log "DEPLOYED $TARGET $(git -C "$APP_DIR" log -1 --format='%h %s') in $(( $(date +%s) - T_START ))s"
log "undo with: $HERE/rollback.sh $TARGET"
