#!/usr/bin/env bash
# Builds an AppImage with uruntime (https://github.com/VHSgunzo/uruntime) and a DwarFS image.
#   1. electron-builder writes the unpacked app to dist/linux-unpacked
#   2. this script wraps it in an AppDir (AppRun, .desktop, icon)
#   3. uruntime's built-in mkdwarfs packs the AppDir behind the runtime
#   4. latest-linux.yml goes next to it for the in-app updater (upload both; scripts/release.sh does)
# Output: dist/ellies-learning-games-<version>-x86_64.AppImage and dist/latest-linux.yml
set -euo pipefail

URUNTIME_VERSION="${URUNTIME_VERSION:-v0.8.5}"
ARCH="$(uname -m)"
cd "$(dirname "$0")/.."
ROOT="$PWD"

NAME="ellies-learning-games"
VERSION="$(node -p "require('./package.json').version")"
OUT="$ROOT/dist/$NAME-$VERSION-$ARCH.AppImage"
APPDIR="$ROOT/dist/AppDir"

# 1. Unpacked Electron app
npx electron-builder --linux dir
UNPACKED="$ROOT/dist/linux-unpacked"
[ -x "$UNPACKED/$NAME" ] || { echo "Expected $UNPACKED/$NAME" >&2; exit 1; }

# 2. AppDir
rm -rf "$APPDIR"
mkdir -p "$APPDIR"
cp -a "$UNPACKED/." "$APPDIR/"
cp app/icon.png "$APPDIR/$NAME.png"
ln -s "$NAME.png" "$APPDIR/.DirIcon"

# electron-updater reads this to name its download cache; without it, downloading an update fails.
# (updater.js sets the feed itself, so the repo here is only a fallback.)
cat > "$APPDIR/resources/app-update.yml" <<EOF
provider: github
owner: elvishcraftsman
repo: ellies-learning-games
updaterCacheDirName: $NAME-updater
EOF

cat > "$APPDIR/$NAME.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Ellie's Learning Games
Comment=Number-learning games for young children
Exec=$NAME %U
Icon=$NAME
Categories=Education;Game;KidsGame;
Terminal=false
StartupWMClass=Ellie's Learning Games
EOF

cat > "$APPDIR/AppRun" <<'EOF'
#!/bin/sh
HERE="$(dirname "$(readlink -f "$0")")"
# When electron-updater installs an update on quit, it runs the new AppImage once with this set
# and waits for it to exit (electron-builder's own AppRun does the same).
[ "${APPIMAGE_EXIT_AFTER_INSTALL:-}" = true ] && exit 0
# Chromium's sandbox needs unprivileged user namespaces. Where the system blocks them
# (Ubuntu 24.04+ AppArmor, Debian's userns_clone=0) and the setuid helper can't be used
# (it never can inside an AppImage), Electron aborts unless the sandbox is turned off.
if [ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null)" = 1 ] ||
   [ "$(cat /proc/sys/kernel/unprivileged_userns_clone 2>/dev/null)" = 0 ] ||
   [ "$(cat /proc/sys/user/max_user_namespaces 2>/dev/null)" = 0 ]; then
  set -- --no-sandbox "$@"
fi
exec "$HERE/ellies-learning-games" "$@"
EOF
chmod +x "$APPDIR/AppRun"

# 3. uruntime (cached in .uruntime/)
RUNTIME="$ROOT/.uruntime/uruntime-appimage-dwarfs-$ARCH-$URUNTIME_VERSION"
if [ ! -x "$RUNTIME" ]; then
  mkdir -p "$ROOT/.uruntime"
  curl -fSL -o "$RUNTIME.part" \
    "https://github.com/VHSgunzo/uruntime/releases/download/$URUNTIME_VERSION/uruntime-appimage-dwarfs-$ARCH"
  chmod +x "$RUNTIME.part"
  mv "$RUNTIME.part" "$RUNTIME"
fi

rm -f "$OUT"
"$RUNTIME" --appimage-mkdwarfs -f \
  --set-owner 0 --set-group 0 \
  --no-history --no-create-timestamp \
  --compression zstd:level=22 -S26 -B8 \
  --header "$RUNTIME" \
  -i "$APPDIR" -o "$OUT"
chmod +x "$OUT"

# 4. Update manifest for electron-updater: version, file name, size and sha512 of the AppImage.
node "$ROOT/scripts/write-update-manifest.js" "$OUT" "$VERSION"

echo
echo "Built $OUT ($(du -h "$OUT" | cut -f1))"
echo "      $ROOT/dist/latest-linux.yml"
