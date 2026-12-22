#!/usr/bin/env bash
# Put back the version that ran before the last deploy.sh (website, server bundle, packages, git checkout) and
# restart the app. Running it a second time goes forward to the newer version again.
#
#   rollback.sh live
#   rollback.sh staging
#
# The database is not changed. To go back to a database backup see deploy/ops/README.md.
set -Eeuo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
. "$HERE/common.sh"
# shellcheck source=release-lib.sh
. "$HERE/release-lib.sh"

[ $# -ge 1 ] || { sed -n '2,9p' "$0"; exit 1; }
ds_load_target "$1"
exec 8>"/tmp/directstay-deploy-$TARGET.lock"
flock -n 8 || die "a deploy of $TARGET is running"
ds_pm2_field exec >/dev/null || die "pm2 process '$PM2_NAME' not found"
ds_rollback_release || die "rollback finished but the app is not healthy: check 'pm2 logs $PM2_NAME'"
echo "$(ds_now) rollback $TARGET to $(git -C "$APP_DIR" rev-parse HEAD)" >> "$DS_STATE_DIR/history.log"
log "ROLLED BACK $TARGET to $(git -C "$APP_DIR" log -1 --format='%h %s')"
