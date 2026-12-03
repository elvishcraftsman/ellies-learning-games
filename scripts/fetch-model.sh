#!/usr/bin/env bash
# Downloads the small offline English speech model (~40 MB) used for "say the number".
set -euo pipefail
cd "$(dirname "$0")/.."
NAME=vosk-model-small-en-us-0.15
OUT=app/models/vosk-model-small-en-us.tar.gz
[ -f "$OUT" ] && { echo "Model already installed: $OUT"; exit 0; }
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
echo "Downloading $NAME ..."
curl -L --fail -o "$TMP/m.zip" "https://alphacephei.com/vosk/models/$NAME.zip"
python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])" "$TMP/m.zip" "$TMP"
mkdir -p app/models
tar -C "$TMP" -czf "$OUT" "$NAME"
echo "Installed $OUT"
