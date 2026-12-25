#!/usr/bin/env bash
# Release switching used by deploy.sh and rollback.sh. Sourced after common.sh and ds_load_target.
#
# Layout inside the app folder after a deploy:
#   apps/web/dist          the website now served            apps/web/dist.prev        the one before
#   apps/api/dist/<file>   the server bundle now running      apps/api/dist/<file>.prev the one before
#   node_modules           packages now used                  node_modules.prev         only if packages changed
# A rollback swaps each pair, so running it again goes forward again.

ds_state_file() { echo "$DS_STATE_DIR/$TARGET.last"; }

ds_pm2_field() { # $1 = field of the pm2 process: exec | cwd | status | kill_timeout | restarts
  pm2 jlist 2>/dev/null | node -e '
    let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
      let list = []; try { list = JSON.parse(s.slice(s.indexOf("["))); } catch {}
      const p = list.find((x) => x.name === process.argv[1]);
      if (!p) process.exit(3);
      const e = p.pm2_env || {};
      const v = { exec: e.pm_exec_path, cwd: e.pm_cwd, status: e.status, kill_timeout: e.kill_timeout,
        restarts: e.restart_time }[process.argv[2]];
      process.stdout.write(String(v ?? ""));
    });' "$PM2_NAME" "$1"
}

# Swap <path> and <path>.prev (both must exist).
ds_swap() {
  local a="$1" b="$1.prev" tmp="$1.swap.$$"
  [ -e "$b" ] || return 0
  if [ -e "$a" ]; then mv "$a" "$tmp" && mv "$b" "$a" && mv "$tmp" "$b"; else mv "$b" "$a"; fi
}

ds_node_module_dirs() { # node_modules folders (relative paths) an npm workspace install can create
  local base
  for base in "$APP_DIR" "$BUILD_DIR"; do
    ( cd "$base" 2>/dev/null && ls -d node_modules apps/*/node_modules packages/*/node_modules \
        node_modules.prev apps/*/node_modules.prev packages/*/node_modules.prev 2>/dev/null ) || true
  done | sed 's/\.prev$//' | sort -u
}

ds_reload_and_check() { # restart the app (if $1 = 1) and wait until it answers with the web build on disk
  local restart="$1" want got i t0
  t0=$(date +%s)
  if [ "$restart" = 1 ]; then
    log "restarting pm2 process $PM2_NAME"
    pm2 reload "$PM2_NAME" --update-env >/dev/null || return 1
  fi
  ds_wait_ready "$DS_READY_TIMEOUT" || { log "app did not become ready in ${DS_READY_TIMEOUT}s"; return 1; }
  want="$(ds_disk_build "$APP_DIR/apps/web/dist")"
  for ((i = 0; i < 20; i++)); do
    got="$(ds_served_build)"; [ -n "$want" ] && [ "$got" = "$want" ] && break; sleep 0.5
  done
  [ "$got" = "$want" ] || { log "app serves web build '$got', expected '$want'"; return 1; }
  # Home page: retried for a few seconds (a fresh process can still be finishing its start-up), and on failure
  # the log says why (HTTP status, size, first bytes) instead of only "failed".
  local page code ok=0
  page="$(mktemp)"
  for ((i = 0; i < 15; i++)); do
    code="$(curl -s -m 10 -o "$page" -w '%{http_code}' "http://127.0.0.1:${PORT}/" 2>/dev/null || true)"
    if [ "$code" = 200 ] && grep -q 'id="root"' "$page"; then ok=1; break; fi
    sleep 1
  done
  if [ "$ok" != 1 ]; then
    log "home page check failed: HTTP ${code:-no answer}, $(wc -c < "$page") bytes; start of page:"
    head -c 300 "$page" | tr -c '[:print:]\n' ' '; echo
    rm -f "$page"
    return 1
  fi
  rm -f "$page"
  curl -sf -m 10 -o /dev/null "http://127.0.0.1:${PORT}/assets/$want" || { log "main script check failed"; return 1; }
  # Stay up: no pm2 restart and /api/ready keeps answering for DS_STABLE_SECS.
  local restarts0 status
  restarts0="$(ds_pm2_field restarts)"
  for ((i = 0; i < DS_STABLE_SECS; i++)); do
    sleep 1
    status="$(ds_pm2_field status)"
    if [ "$status" != online ] || [ "$(ds_pm2_field restarts)" != "$restarts0" ]; then
      log "app restarted or stopped ${i}s after start (pm2 status '$status'): see 'pm2 logs $PM2_NAME'"; return 1
    fi
    curl -s -m 3 "http://127.0.0.1:${PORT}/api/ready" | grep -q '"ready"' || { log "app stopped answering ${i}s after start"; return 1; }
  done
  log "app healthy and stable in $(( $(date +%s) - t0 ))s (web build $want)"
}

# Put the previous release back: web, server bundle, packages (if they changed) and the git checkout.
ds_rollback_release() {
  local f old new deps
  [ -f "$(ds_state_file)" ] || die "no release record in $(ds_state_file)"
  old="$(sed -n 's/^OLD_SHA=//p' "$(ds_state_file)")"
  new="$(sed -n 's/^NEW_SHA=//p' "$(ds_state_file)")"
  deps="$(sed -n 's/^DEPS_CHANGED=//p' "$(ds_state_file)")"
  if grep -qx 'KIND=failed' "$(ds_state_file)"; then
    die "the last deploy failed and was already undone automatically; the site runs $(git -C "$APP_DIR" log -1 --format=%h)"
  fi
  [ -d "$APP_DIR/apps/web/dist.prev" ] || die "no previous website in $APP_DIR/apps/web/dist.prev"
  log "rolling back $TARGET: $new -> $old"
  ds_swap "$APP_DIR/apps/web/dist"
  for f in "$APP_DIR"/apps/api/dist/*.prev; do [ -e "$f" ] && ds_swap "${f%.prev}"; done
  if [ "$deps" = 1 ]; then
    while IFS= read -r f; do ds_swap "$APP_DIR/$f"; done < <(ds_node_module_dirs)
  fi
  if [ -n "$old" ] && git -C "$APP_DIR" cat-file -e "$old^{commit}" 2>/dev/null; then
    if git -C "$APP_DIR" symbolic-ref -q HEAD >/dev/null; then
      git -C "$APP_DIR" reset -q --keep "$old" || log "WARNING: could not move the git checkout back to $old"
    else
      git -C "$APP_DIR" checkout -q --detach "$old" || log "WARNING: could not move the git checkout back to $old"
    fi
  fi
  # Record the swap so a second rollback goes forward again.
  { echo "OLD_SHA=$new"; echo "NEW_SHA=$old"; echo "DEPS_CHANGED=$deps"; echo "AT=$(ds_now)"; echo "KIND=rollback"; } > "$(ds_state_file)"
  ds_reload_and_check 1
}
