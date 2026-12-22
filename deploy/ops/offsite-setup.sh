#!/usr/bin/env bash
# One-time setup of the off-server backup copy on Google Drive, encrypted on this server before upload.
#
# Before running: the rclone remote "gdrive" (Google Drive, scope drive.file) must exist and be logged in:
#   rclone config create gdrive drive scope=drive.file
#   rclone config reconnect gdrive:          (answer n, run the printed "rclone authorize" on a PC with a browser)
#
#   offsite-setup.sh
#
# What it does: creates the rclone remote "gdrive-crypt" (folder directstay-backups on that Drive) with a new
# random password, prints the password ONCE, proves a test file can be uploaded, read back and deleted, then
# turns on the backup.sh hook so every backup is copied there. Google only ever stores encrypted files and
# file names. Without the password the copies on Drive cannot be opened, so keep it somewhere safe.
set -Eeuo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
. "$HERE/common.sh"

DRIVE="${DS_GDRIVE_REMOTE:-gdrive}"
CRYPT="${DS_OFFSITE_REMOTE:-gdrive-crypt:}"; CRYPT="${CRYPT%%:*}"
FOLDER="${DS_GDRIVE_FOLDER:-directstay-backups}"

command -v rclone >/dev/null 2>&1 || die "rclone is not installed"
remotes="$(rclone listremotes)"
grep -qx "$DRIVE:" <<< "$remotes" || die "rclone remote '$DRIVE' not found: do the Google Drive login first"
rclone lsd "$DRIVE:" >/dev/null 2>&1 || die "cannot open Google Drive through '$DRIVE' (login not finished or expired)"
if grep -qx "$CRYPT:" <<< "$remotes"; then
  die "'$CRYPT' already exists; not touching it (its password protects the existing copies)"
fi

conf="$(rclone config file | tail -n1)"
pw="$(tr -dc 'A-Za-z0-9' < /dev/urandom | head -c 32 || true)"
[ "${#pw}" -eq 32 ] || die "could not generate a password"
obscured="$(printf '%s\n' "$pw" | rclone obscure -)"
umask 077
printf '\n[%s]\ntype = crypt\nremote = %s:%s\nfilename_encryption = standard\ndirectory_name_encryption = true\npassword = %s\n' \
  "$CRYPT" "$DRIVE" "$FOLDER" "$obscured" >> "$conf"
chmod 600 "$conf"

# Round trip: upload, read back, compare, delete.
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
head -c 65536 /dev/urandom > "$tmp/setup-test.bin"
rclone copyto "$tmp/setup-test.bin" "$CRYPT:setup-test/setup-test.bin"
rclone copyto "$CRYPT:setup-test/setup-test.bin" "$tmp/back.bin"
cmp -s "$tmp/setup-test.bin" "$tmp/back.bin" || die "test file read back from Google Drive is different"
rclone purge "$CRYPT:setup-test" --drive-use-trash=false
log "test upload to Google Drive ($DRIVE:$FOLDER, encrypted) worked"

ln -sfn "$HERE/offsite-gdrive.sh" "$DS_OFFSITE_HOOK"
log "backup.sh will now copy every backup to Google Drive ($DS_OFFSITE_HOOK -> offsite-gdrive.sh)"

cat <<EOF

================================================================================
 BACKUP PASSWORD (shown only this once):

     $pw

 Save it in a password manager or on paper kept safe. Do not send it on
 WhatsApp or email. Without it the backups on Google Drive cannot be opened
 if this server is lost.
================================================================================
EOF
