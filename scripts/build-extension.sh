#!/usr/bin/env bash
# Zip the Chrome extension into public/downloads for profile download.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="$ROOT/public/downloads"
ZIP="$OUT_DIR/daily-league-extension.zip"
mkdir -p "$OUT_DIR"
rm -f "$ZIP"
(
  cd "$ROOT"
  zip -r -q "$ZIP" extension \
    -x "extension/**/.DS_Store" \
    -x "extension/**/__tests__/*" \
    -x "extension/**/*.test.js"
)
echo "Wrote $ZIP ($(wc -c < "$ZIP") bytes)"
