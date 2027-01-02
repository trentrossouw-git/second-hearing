#!/usr/bin/env bash
# End-to-end check: the real Worker (cf dev, local D1, every migration), covering
# reading the lists, changing them, and who may.
#
#   npm run test:e2e     (port 5174 must be free)
set -euo pipefail
cd "$(dirname "$0")/../../.."
PORT=5174
TMP=$(mktemp -d)
export E2E_STATE="$TMP/state"
# cf starts the server as a grandchild; killing only the npx wrapper leaves it
# holding the port for the next run.
killtree() {
  local pid=$1 child
  for child in $(pgrep -P "$pid" 2>/dev/null); do killtree "$child"; done
  kill "$pid" 2>/dev/null || true
}
cleanup() {
  [[ -n "${SERVER_PID:-}" ]] && killtree "$SERVER_PID"
  rm -rf "$TMP"
}
if curl -s --noproxy localhost --max-time 2 localhost:$PORT/ >/dev/null; then
  echo "Something is already running on port $PORT. Stop it first." >&2
  exit 1
fi
trap cleanup EXIT
trap 'exit 130' INT TERM

export CI=1 CF_TELEMETRY_DISABLED=1
node api/scripts/d1.mjs migrate --local --persist-to "$E2E_STATE" >/dev/null
# --mode e2e swaps the edit key for a known one, so .dev.vars isn't needed.
npx cf dev --mode e2e -- --port $PORT --strictPort > "$TMP/server.log" 2>&1 &
SERVER_PID=$!
for _ in $(seq 1 60); do curl -sf --noproxy localhost localhost:$PORT/api/health >/dev/null && break; sleep 0.5; done

node api/scripts/e2e/drive.mjs "http://localhost:$PORT" || { status=$?; echo; tail -n 40 "$TMP/server.log"; exit "$status"; }
