# DirectStay ops: backups and updates without downtime

Scripts for the VPS. They only touch the DirectStay MySQL container (`ds-mysql`), the DirectStay folders
(`/var/www/directstay-v2`, `/var/www/directstay-staging` and their build folders), the DirectStay pm2 processes
and `/root/directstay-backups`. They never touch Apache, the host MariaDB (Moodle/LMS) or any other website.
Backups and builds run at the lowest CPU and disk priority.

| Script | What it does |
| --- | --- |
| `backup.sh` | Consistent backup of the live database (no table locks). Checks the file, keeps 30 daily + 12 monthly. Copies the app `.env` when it changes. |
| `restore-test.sh` | Loads a backup into a throw-away database `directstay_restoretest`, checks every table's row count, then drops it. |
| `deploy.sh live\|staging` | Builds the new version in a separate folder while the site keeps running, then switches in one step. Restarts the server only if its code changed. Puts the old version back by itself if the app is not healthy for 15 s. Live: backup first, only 22:00–07:00 IST. |
| `rollback.sh live\|staging` | Puts back the version from before the last deploy. Running it again goes forward again. |
| `offsite-setup.sh` | One-time: encrypted Google Drive folder for off-server copies (see below). |
| `offsite-gdrive.sh` | Called by `backup.sh` after each backup: uploads, checks the copy, removes old copies on Drive. |

Settings (paths, pm2 names, ports, database names, time window) are at the top of `common.sh` and can be
overridden in `/root/directstay-ops/ops.conf`.

## Install (VPS, as root)

Copies the scripts without changing the live checkout:

```bash
mkdir -p /root/directstay-ops && cd /var/www/directstay-v2 && git fetch origin claude/ops-backup-deploy && for f in common.sh release-lib.sh backup.sh restore-test.sh deploy.sh rollback.sh offsite-setup.sh offsite-gdrive.sh README.md; do git show FETCH_HEAD:deploy/ops/$f > /root/directstay-ops/$f; done && chmod 700 /root/directstay-ops/*.sh
```

## Nightly backup (cron)

`/etc/cron.d/directstay-backup`, for a server clock in IST (check with `timedatectl`):

```
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
30 2 * * * root /root/directstay-ops/backup.sh >> /var/log/directstay-backup.log 2>&1
45 3 1 * * root /root/directstay-ops/restore-test.sh >> /var/log/directstay-backup.log 2>&1
```

For a server clock in UTC use `0 21 * * *` and `15 22 1 * *` (same IST times).

## Off-server copy on Google Drive (encrypted)

Every backup is encrypted on the VPS with rclone `crypt` and then copied to the folder `directstay-backups` on
Google Drive. Google sees only encrypted files and names. Drive keeps daily copies 31 days, monthly 370 days,
predeploy 15 days. rclone gets the `drive.file` scope: it can only see files it created.

1. Install rclone (pinned release, checksum checked):
   ```bash
   cd /tmp && curl -fsSLO https://github.com/rclone/rclone/releases/download/v1.68.2/rclone-v1.68.2-linux-amd64.deb && echo "ee138bbc507deb8d2a854aec1a5128e5de0a4069102f2a4a17e62d80e45b0eb2  rclone-v1.68.2-linux-amd64.deb" | sha256sum -c && dpkg -i rclone-v1.68.2-linux-amd64.deb
   ```
2. Google login (the VPS has no browser):
   `rclone config create gdrive drive scope=drive.file`, then `rclone config reconnect gdrive:`, answer `n`.
   It prints `rclone authorize "drive" "..."`: run that on a PC with a browser and rclone 1.68.2, log in with the
   Google account that should hold the backups, and paste the token it prints back into the VPS.
   If asked about a Shared Drive, answer `n`.
3. `/root/directstay-ops/offsite-setup.sh`: creates the encrypted remote, tests an upload, turns on the hook and
   prints the encryption password once. Without that password the Drive copies cannot be opened.

`backup.sh` calls `/root/directstay-ops/offsite.sh` (a link to `offsite-gdrive.sh`) with each finished file;
a failed upload is logged as a warning and `backup.sh` exits with code 3 (the local backup is kept).

Getting a backup back from Drive on a new machine: set up the `gdrive` remote again (step 2), add the crypt
remote with the saved password (`rclone config create gdrive-crypt crypt remote=gdrive:directstay-backups
password=<saved password> --obscure`), then `rclone copy gdrive-crypt:daily/<file>.sql.gz .`.

## Restoring a backup into the live database

Only in an emergency, after stopping the app, and never without a fresh backup of the current state:

```bash
/root/directstay-ops/backup.sh --tag manual
pm2 stop directstay-v2
gzip -dc /root/directstay-backups/daily/<file>.sql.gz | docker exec -i ds-mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot directstay_prod'
pm2 start directstay-v2
```

Login sessions are not in backups (users log in again after a restore).
