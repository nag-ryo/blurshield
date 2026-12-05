#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
EXT_DIR="$ROOT_DIR/extension"
DIST_DIR="$ROOT_DIR/dist"
ZIP_PATH="$DIST_DIR/blurshield-v1.0.0.zip"

mkdir -p "$DIST_DIR"
rm -f "$ZIP_PATH"

(
  cd "$EXT_DIR"
  zip -r "$ZIP_PATH" . -x "*.DS_Store" -x "__MACOSX/*"
)

echo "Packaged: $ZIP_PATH"
unzip -l "$ZIP_PATH"
