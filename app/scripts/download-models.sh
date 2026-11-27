#!/usr/bin/env bash
# ============================================================
# Homunculus — one-time model setup
# ============================================================
# Fetches the MediaPipe Pose Landmarker (lite) model into
# public/models/ so the app can see you without a network.
# Already vendored in this repo? This script exits immediately.
set -euo pipefail
cd "$(dirname "$0")/.."

mkdir -p public/models
URL="https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"
OUT="public/models/pose_landmarker_lite.task"

if [ -s "$OUT" ] && [ "$(wc -c < "$OUT" | tr -d ' ')" -gt 1000000 ]; then
  echo "Pose model already present: $OUT ($(wc -c < "$OUT" | tr -d ' ') bytes)"
  exit 0
fi

echo "Downloading pose_landmarker_lite.task (~5.5 MB) ..."
curl -fL --retry 3 -o "$OUT" "$URL"
echo "Done: $OUT ($(wc -c < "$OUT" | tr -d ' ') bytes)"
echo "Tip: also run 'npm install' so the MediaPipe WASM runtime gets copied into your build."
