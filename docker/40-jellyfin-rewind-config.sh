#!/bin/sh
# Runs as part of the nginx image's entrypoint (/docker-entrypoint.d/) and
# writes config.js from environment variables, so a pre-built image can be
# reconfigured without rebuilding it. See README.md for details.
#
#   TARGET_YEAR         year to generate the Rewind for, e.g. 2026
#   DEFAULT_SERVER_URL  Jellyfin server URL pre-filled on the login page
#   LOCK_SERVER_URL     true/false, only allow connecting to DEFAULT_SERVER_URL
#
# Unset or empty variables keep the build-time defaults. If none are set,
# the existing config.js is left untouched (so it can also be mounted).

set -eu

CONFIG_FILE=/usr/share/nginx/html/config.js

entrypoint_log() {
  if [ -z "${NGINX_ENTRYPOINT_QUIET_LOGS:-}" ]; then
    echo "$0: $*"
  fi
}

fail() {
  echo "$0: ERROR: $*" >&2
  exit 1
}

TARGET_YEAR="${TARGET_YEAR:-}"
DEFAULT_SERVER_URL="${DEFAULT_SERVER_URL:-}"
LOCK_SERVER_URL="${LOCK_SERVER_URL:-}"

if [ -z "$TARGET_YEAR$DEFAULT_SERVER_URL$LOCK_SERVER_URL" ]; then
  entrypoint_log "no runtime configuration set, keeping $CONFIG_FILE"
  exit 0
fi

entries=""
add_entry() {
  entries="$entries  $1: $2,
"
}

# quote a value as a JavaScript string literal
js_string() {
  printf '"%s"' "$(printf '%s' "$1" | tr -d '\r\n' | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g')"
}

if [ -n "$TARGET_YEAR" ]; then
  case "$TARGET_YEAR" in
    [0-9][0-9][0-9][0-9]) add_entry targetYear "$TARGET_YEAR" ;;
    *) fail "TARGET_YEAR must be a four-digit year, got '$TARGET_YEAR'" ;;
  esac
fi

if [ -n "$DEFAULT_SERVER_URL" ]; then
  add_entry defaultServerUrl "$(js_string "$DEFAULT_SERVER_URL")"
fi

if [ -n "$LOCK_SERVER_URL" ]; then
  case "$(printf '%s' "$LOCK_SERVER_URL" | tr '[:upper:]' '[:lower:]')" in
    true | 1 | yes | on) add_entry lockServerUrl true ;;
    false | 0 | no | off) add_entry lockServerUrl false ;;
    *) fail "LOCK_SERVER_URL must be true or false, got '$LOCK_SERVER_URL'" ;;
  esac
fi

config="// generated from environment variables on container start, changes will be overwritten
window.__JELLYFIN_REWIND_CONFIG__ = {
${entries}};"

printf '%s\n' "$config" >"$CONFIG_FILE" || fail "could not write $CONFIG_FILE"
# drop stale precompressed copies, in case gzip_static/brotli_static get enabled
rm -f "$CONFIG_FILE.gz" "$CONFIG_FILE.br"

entrypoint_log "wrote $CONFIG_FILE:
$config"
