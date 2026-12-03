#!/usr/bin/env bash
# Optional: downloads a set of CC0 (public domain) music loops from OpenGameArt.org into app/music/.
# Without them the app plays its own gentle built-in tunes. You can also drop in your own files
# and list them in app/music/manifest.json, e.g. {"home":"home.ogg","rescue":"rescue.mp3"}.
set -uo pipefail
cd "$(dirname "$0")/.."
mkdir -p app/music
F=https://opengameart.org/sites/default/files
# theme | file | title | author
TRACKS="home|menumusicloop-tiggo.ogg|Menu music loop (Tiggo)|qubodup
rescue|flowerbed_fields.ogg|Flowerbed Fields [Loop]|Zane Little Music
rocket|levelmusicloop-tigrun.ogg|Level music loop (Tigrun)|qubodup
maze|happy_adveture.mp3|Happy Adventure (Loop)|TinyWorlds"
entries=(); credits="# Music credits\n\nAll tracks are CC0 (public domain) from OpenGameArt.org.\n\n"
while IFS='|' read -r theme file title author; do
  ext=${file##*.}; out="app/music/$theme.$ext"
  if curl -L --fail -s -o "$out" "$F/$file"; then
    echo "Got $theme: $title by $author"; entries+=("\"$theme\":\"$theme.$ext\""); credits+="- $theme: \"$title\" by $author\n"
  else
    rm -f "$out"; echo "Could not download $file (that game keeps its built-in tune)"
  fi
done <<< "$TRACKS"
(IFS=,; echo "{${entries[*]}}") > app/music/manifest.json
printf "$credits" > app/music/CREDITS.md
echo "Wrote app/music/manifest.json"
