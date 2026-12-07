#!/usr/bin/env bash
# build.sh: make a new release of Ellie's Learning Games.
#
#   ./build.sh                 asks for the next version, builds the AppImage, then commits,
#                              tags, pushes and publishes the GitHub release
#   ./build.sh --no-publish    build only; package.json goes back to the current version
#   ./build.sh --version 0.4.0 skip the version prompt
#   ./build.sh --yes           skip the confirmation prompts
#
# Everything happens in scripts/release.sh; this is a shortcut to it.
exec bash "$(dirname "$(readlink -f "$0")")/scripts/release.sh" "$@"
