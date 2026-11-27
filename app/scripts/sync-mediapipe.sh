#!/usr/bin/env bash
# ============================================================
# Homunculus — vendor the MediaPipe WASM runtime into public/
# ============================================================
# Copies the wasm files matching the installed @mediapipe/tasks-vision
# npm package into public/vendor/mediapipe/wasm so both `npm run dev`
# and the production build serve them same-origin. Idempotent.
set -euo pipefail
cd "$(dirname "$0")/.."

SRC="node_modules/@mediapipe/tasks-vision/wasm"
DEST="public/vendor/mediapipe/wasm"

if [ ! -d "$SRC" ]; then
  echo "MediaPipe not installed yet — run 'npm install' first." >&2
  exit 1
fi

mkdir -p "$DEST"
cp -R "$SRC"/. "$DEST"/
echo "Vendored MediaPipe wasm into $DEST:"
ls -1 "$DEST"
