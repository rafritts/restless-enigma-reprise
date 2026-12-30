#!/usr/bin/env bash
# Service entrypoint. Exec'd by systemd or launchd, not by a login shell.
# PATH arrives already set. Do not prepend dirname of APP_UV_BIN or APP_NPM_BIN:
# those values may be symlinks, and dirname does not follow the link.
set -euo pipefail

APP_NAME="enigma"
DEFAULT_PORT="3510"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"

TOOLS="$HOME/.config/$APP_NAME/tools.env"
if [[ -f "$TOOLS" ]]; then
  # shellcheck disable=SC1090
  source "$TOOLS"
fi

# The service PATH wins. .env is app config and must not replace it.
_service_path="$PATH"
if [[ -f "$REPO_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$REPO_DIR/.env"
  set +a
fi
PATH="$_service_path"
export PATH

APP_PORT="${APP_PORT:-$DEFAULT_PORT}"
APP_HOST="${APP_HOST:-127.0.0.1}"
export APP_PORT APP_HOST
export NODE_ENV="${NODE_ENV:-production}"

mkdir -p "$REPO_DIR/run"
rm -f "$REPO_DIR/run/ready"

child=""
_cleanup() {
  local code=$?
  rm -f "$REPO_DIR/run/ready"
  if [[ -n "$child" ]] && kill -0 "$child" 2>/dev/null; then
    kill "$child" 2>/dev/null || true
  fi
  wait 2>/dev/null || true
  exit "$code"
}
trap _cleanup EXIT INT TERM

if [[ -n "${APP_NPM_BIN:-}" && -x "$APP_NPM_BIN" && -f "$REPO_DIR/apps/web/package.json" ]]; then
  (cd "$REPO_DIR/apps/web" && export PORT="$APP_PORT" && exec "$APP_NPM_BIN" run start -- -H "$APP_HOST" -p "$APP_PORT") &
  child=$!
else
  echo "run.sh: no app command. Set APP_NPM_BIN or run scripts/install.sh." >&2
  exit 1
fi

_ready() {
  curl -sf "http://127.0.0.1:${APP_PORT}/api/build" >/dev/null 2>&1
}

for _ in $(seq 1 60); do
  if ! kill -0 "$child" 2>/dev/null; then
    echo "run.sh: process exited early" >&2
    exit 1
  fi
  if _ready; then
    touch "$REPO_DIR/run/ready"
    echo "run.sh: ready on ${APP_HOST}:${APP_PORT}" >&2
    break
  fi
  sleep 0.5
done

if [[ ! -f "$REPO_DIR/run/ready" ]]; then
  echo "run.sh: readiness check failed" >&2
  exit 1
fi

while true; do
  if ! kill -0 "$child" 2>/dev/null; then
    echo "run.sh: process exited" >&2
    exit 1
  fi
  sleep 2
done
