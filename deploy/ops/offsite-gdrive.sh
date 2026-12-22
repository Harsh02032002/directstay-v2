#!/usr/bin/env bash
# backup.sh hook (enabled by offsite-setup.sh): copies one finished backup to the encrypted Google Drive folder,
# checks the copy, keeps the monthly copy, and removes old copies there.
#
#   offsite-gdrive.sh /root/directstay-backups/daily/<file>.sql.gz
#
# Kept on Google Drive: daily 31 days, monthly 370 days, predeploy 15 days, manual 31 days.
set -Eeuo pipefail
HERE="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
# shellcheck source=common.sh
. "$HERE/common.sh"

f="${1:-}"
[ -f "$f" ] || die "usage: offsite-gdrive.sh <backup .sql.gz file>"
REMOTE="${DS_OFFSITE_REMOTE:-gdrive-crypt:}"
name="$(basename "$f")"
tag="$(basename "$(dirname "$f")")"
case "$tag" in daily|predeploy|manual) ;; *) die "unexpected backup folder '$tag'" ;; esac
RC=(rclone --retries 3 --low-level-retries 10 --stats 0 --bwlimit "${DS_OFFSITE_BWLIMIT:-4M}" --drive-use-trash=false)

files=("$f")
for x in "${f%.sql.gz}.counts.tsv" "$f.sha256"; do [ -f "$x" ] && files+=("$x"); done
for x in "${files[@]}"; do
  ds_low "${RC[@]}" copyto "$x" "$REMOTE$tag/$(basename "$x")"
done
# Compares the uploaded (encrypted) file with the local one without downloading it.
ds_low "${RC[@]}" cryptcheck "$(dirname "$f")" "$REMOTE$tag" --one-way --include "$name" >/dev/null 2>&1 \
  || die "copy of $name on Google Drive does not match the local file"

# backup.sh hard-links the first daily backup of each month into monthly/: keep that one longer on Drive too.
if [ "$tag" = daily ] && [ -f "$DS_BACKUP_ROOT/monthly/$name" ]; then
  for x in "${files[@]}"; do
    "${RC[@]}" copyto "$REMOTE$tag/$(basename "$x")" "${REMOTE}monthly/$(basename "$x")"
  done
fi

days=31
case "$tag" in predeploy) days=15 ;; esac
"${RC[@]}" delete "$REMOTE$tag" --min-age "${days}d" 2>/dev/null || true
"${RC[@]}" delete "${REMOTE}monthly" --min-age 370d 2>/dev/null || true

free="$(rclone about "${DS_GDRIVE_REMOTE:-gdrive}:" 2>/dev/null | sed -n 's/^Free: *//p' || true)"
log "copied $name to Google Drive ($tag)${free:+, Drive free space: $free}"
