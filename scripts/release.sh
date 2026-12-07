#!/usr/bin/env bash
#
# release.sh: build the AppImage and publish it to GitHub Releases (same flow as River Bible's build.sh).
#
#   npm run release                 interactive: shows the current version, asks for the next one,
#                                   builds, then commits + tags + pushes + creates the GitHub release
#   bash scripts/release.sh --no-publish     build only (asks for a version, then puts package.json back)
#   bash scripts/release.sh --version 0.3.0  skip the version prompt
#   bash scripts/release.sh --yes            skip the confirmation prompts
#
# Needs node + npm, git, curl and, for publishing, the GitHub CLI (`gh auth login`).
# On Silverblue, run it inside your toolbox.
#
# Uploads dist/ellies-learning-games-<version>-x86_64.AppImage and dist/latest-linux.yml.
# The app reads latest-linux.yml from the newest release to find updates, so both must be there.

set -euo pipefail
cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.."

REPO="elvishcraftsman/ellies-learning-games"
APP_NAME="Ellie's Learning Games"
PUBLISH=1
ASSUME_YES=0
NEXT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --no-publish) PUBLISH=0 ;;
    --yes|-y)     ASSUME_YES=1 ;;
    --version)    NEXT="${2:-}"; shift ;;
    -h|--help)    sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *)            echo "Unknown option: $1 (try --help)" >&2; exit 1 ;;
  esac
  shift
done

say()  { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
die()  { printf '\033[31mError: %s\033[0m\n' "$*" >&2; exit 1; }
confirm() {
  [ "$ASSUME_YES" = 1 ] && return 0
  local ans; read -r -p "$1 [y/N] " ans
  [[ "$ans" =~ ^[Yy]$ ]]
}

# ---------------------------------------------------------------- preflight
for tool in node npm git curl; do
  command -v "$tool" >/dev/null || die "'$tool' is not installed (on Silverblue, run this inside your toolbox)."
done
if [ "$PUBLISH" = 1 ]; then
  command -v gh >/dev/null || die "GitHub CLI 'gh' is not installed. Install it, or use --no-publish."
  gh auth status >/dev/null 2>&1 || die "Not logged in to GitHub. Run: gh auth login"
  if ! git diff --quiet || ! git diff --cached --quiet; then
    die "You have uncommitted changes. Commit or stash them first, so the release tag matches what gets built (or use --no-publish)."
  fi
  branch="$(git rev-parse --abbrev-ref HEAD)"
  [ "$branch" = main ] || confirm "You are on '$branch', not 'main'. Release from here anyway?" || exit 1
  git fetch --quiet origin
  [ -z "$(git rev-list 'HEAD..@{u}' 2>/dev/null || true)" ] || die "Your branch is behind origin. Pull first."
fi

# The speech model and recorded voice are gitignored downloads, so a fresh checkout would ship without them.
if [ ! -f app/models/vosk-model-small-en-us.tar.gz ]; then
  echo "The offline speech model isn't in app/models/, so this build would have no voice answers."
  confirm "Build without it? (No: run 'npm run fetch-model' first)" || exit 1
fi

say "Installing dependencies"
npm ci
# npm may skip Electron's install script, which leaves `npm start` with no Electron binary.
[ -x node_modules/electron/dist/electron ] || node node_modules/electron/install.js

# ---------------------------------------------------------------- version
CURRENT="$(node -p "require('./package.json').version")"
LATEST_RELEASE="none yet"
[ "$PUBLISH" = 1 ] && LATEST_RELEASE="$(gh release view --repo "$REPO" --json tagName -q .tagName 2>/dev/null || echo 'none yet')"

# semver is already installed (electron-updater and electron-builder use it).
bump() { node -e "console.log(require('semver').inc(process.argv[1], process.argv[2]) || '')" "$CURRENT" "$1"; }
PATCH="$(bump patch)"; MINOR="$(bump minor)"; MAJOR="$(bump major)"

say "Version"
echo "  package.json version : $CURRENT"
echo "  latest GitHub release: $LATEST_RELEASE"
if [ -z "$NEXT" ]; then
  echo
  echo "  What should the next version be?"
  echo "    1) patch  -> $PATCH"
  echo "    2) minor  -> $MINOR"
  echo "    3) major  -> $MAJOR"
  echo "    or type a version, e.g. 0.3.0 or 0.3.0-beta.1 (pre-releases are not offered as updates)"
  read -r -p "  Next version: " choice
  case "$choice" in
    1) NEXT="$PATCH" ;; 2) NEXT="$MINOR" ;; 3) NEXT="$MAJOR" ;;
    *) NEXT="${choice#v}" ;;
  esac
fi
node -e "
  const s = require('semver'), [cur, next] = process.argv.slice(1);
  if (!s.valid(next)) { console.error('\"' + next + '\" is not a valid version (expected MAJOR.MINOR.PATCH).'); process.exit(1); }
  if (!s.gt(next, cur)) { console.error('Version ' + next + ' is not higher than the current ' + cur + '.'); process.exit(1); }
" "$CURRENT" "$NEXT" || exit 1

TAG="v$NEXT"
if [ "$PUBLISH" = 1 ]; then
  git rev-parse -q --verify "refs/tags/$TAG" >/dev/null && die "Tag $TAG already exists locally."
  git ls-remote --exit-code --tags origin "$TAG" >/dev/null 2>&1 && die "Tag $TAG already exists on GitHub."
  confirm "Build and publish $APP_NAME $NEXT to GitHub?" || exit 1
else
  confirm "Build $APP_NAME $NEXT (no publish)?" || exit 1
fi

# Bump package.json + package-lock.json; put them back if anything fails before the release commit.
RELEASED=0
restore_version() { [ "$RELEASED" = 1 ] || git checkout -- package.json package-lock.json 2>/dev/null || true; }
trap restore_version EXIT
npm version "$NEXT" --no-git-tag-version >/dev/null

# ---------------------------------------------------------------- build
say "Building the AppImage"
bash scripts/build-appimage.sh
OUT="dist/ellies-learning-games-$NEXT-$(uname -m).AppImage"
[ -s "$OUT" ] || die "Expected $OUT"
grep -q "^version: $NEXT$" dist/latest-linux.yml || die "dist/latest-linux.yml doesn't match $NEXT"

if [ "$PUBLISH" = 0 ]; then
  echo "Skipping publish (--no-publish). package.json goes back to $CURRENT."
  exit 0
fi

# ---------------------------------------------------------------- publish
say "Publishing $TAG"
git add package.json package-lock.json
git commit -m "Release $TAG"
git tag -a "$TAG" -m "$APP_NAME $NEXT"
RELEASED=1   # the commit exists now, so keep the new version

PRE_FLAG=()
[[ "$NEXT" == *-* ]] && PRE_FLAG=(--prerelease)

git push origin HEAD "$TAG"
gh release create "$TAG" "$OUT" dist/latest-linux.yml \
  --repo "$REPO" --verify-tag \
  --title "$APP_NAME $NEXT" --generate-notes \
  ${PRE_FLAG[@]+"${PRE_FLAG[@]}"}

say "Done: https://github.com/$REPO/releases/tag/$TAG"
