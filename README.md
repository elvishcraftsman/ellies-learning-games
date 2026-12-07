# Ellie's Learning Games

Number-learning games for young children, hosted by Ellie the elephant, as an Electron desktop app for Linux. The games are plain web code, so the same code can later be wrapped for Android with Capacitor.

- **Number Rescue**: animals creep toward numbers; answer the number to save it. 6 levels.
- **Number Rocket**: answer the planet's number to blast off; quick answers mean faster flights. Every trip takes a random route past random scenery, and higher levels unlock wilder ones: loop-the-loops and asteroids to weave through (level 2), black holes and a friendly UFO escort (3), nebulas and meteor showers (4), and wormholes (5). From level 3, wrong answers make the engine sputter and an empty boost means a slow limp. 5 levels.
- **Lantern Maze**: the player's own animal walks dark tunnels by lantern light. It walks corridors on its own and stops at every fork, where each path has a numbered sign; answering a number sends it that way. The lantern lights the first stretch of each path, so a dead end can often be spotted before choosing. A wrong turn walks it a little way in, then a door swings shut behind it with a number on it; answering that number opens the door, and it walks back to the same fork, where that path now stays shut and the child chooses again. After two wrong turns in a row, Ellie sniffs out the right way (the sign glows green; can be turned off). Gems lie along the right route, and a treasure chest at the way out opens when it's reached. 5 levels: bigger mazes, a dimmer lantern, and less of each path lit.

- **Cargo Crane** (counting): count the crates on the dock and answer with one number. The crane lifts one notch per count, lighting one crate each time. The right number lifts them just high enough to clear the ship's rail; too few and the load bumps the ship's side and comes back down; too many and it goes too high and the crates tumble (back onto the dock on level 1, into the sea after that). Every three loads the ship sounds its horn and sails off, and another comes in. Levels 4 and 5 use a catapult instead: too few lands short, too many flies right past the ship (and startles a seagull). Crates come in rows, piles, dice patterns and, on the top level, stacks of five. 5 levels, up to 20 crates.
- **Bucket Brigade** (counting): count the buckets and answer with one number. Ellie sprays one bucket per count. Too few leaves some empty (the flowers droop, the pig stays thirsty, the campfire keeps burning); too many keeps spraying past the last bucket and spills on whatever is there: a happy duck, a soggy cat, or the picnic. The right number waters the garden, fills the pig's trough or puts out the campfire. 5 levels, up to 20 buckets.

In the counting games Ellie can count out loud as each crate is lifted or bucket filled ("one, two, three…"), on the first two levels by default (**Ellie counts out loud while it happens** in the game's settings: first two levels, always, or never). The child still answers with just one number. Tapping a crate or bucket puts a number on it, to help keep track while counting, and after two wrong tries Ellie counts them together with the child (both can be turned off).

Children can answer three ways: the on-screen keypad, the keyboard's number keys, or by **saying the number** (offline speech recognition). Numbers can be **shown, spoken, or both** ("Hear it" hides the digit, so the child has to know what "seven" looks like). Numbers can appear in **12 different fonts**, including school handwriting styles, which can be turned off.

## Running it

On Fedora Silverblue, run these inside a toolbox (`toolbox create`, then `toolbox enter`) so Node and npm are available:

```bash
npm install
npm start
```

### Turn on voice answers (one-time, about 40 MB)

```bash
npm run fetch-model
```

This downloads Vosk's small English model into `app/models/`. Then switch on **Listen for spoken numbers** in a game's settings. The microphone stays on while that game is being played, and is muted automatically while the app itself is speaking so it doesn't hear its own voice. The game screen shows what it heard ("I heard 7") so you can spot misheard numbers.

### Give it a friendlier voice (optional)

Out of the box, the app speaks numbers with the system voice (speech-dispatcher, which GNOME's screen reader also uses). For a much nicer voice, record clips with Piper, an offline voice generator:

```bash
npm run make-voice                       # default voice: en_US-amy-medium
bash scripts/make-voice.sh en_US-lessac-medium   # or pick another
```

This writes about 110 short WAV files and a `manifest.json` into `app/voice/`. The app uses them automatically when they're there.

### Try it in a browser

`npm run web` serves `app/` at http://localhost:8080. Everything works there except that progress is saved in the browser instead of a file.

### Background music

Music plays on every screen and can be switched off per player (**Background music** in settings). It quietens while the app is talking, and plays softer while the microphone is listening. Out of the box the app plays its own gentle built-in tunes (no files needed). For real recorded music, run:

```bash
npm run fetch-music
```

This downloads four CC0 (public domain) loops from OpenGameArt.org into `app/music/` and writes the credits to `app/music/CREDITS.md`. To use your own tracks instead, put them in `app/music/` and list them in `app/music/manifest.json`, e.g. `{"home":"home.ogg","rescue":"rescue.mp3","rocket":"rocket.ogg","maze":"maze.ogg"}`.

### Build an AppImage

`npm run dist` writes `dist/ellies-learning-games-<version>-x86_64.AppImage` and `dist/latest-linux.yml`, built with [uruntime](https://github.com/VHSgunzo/uruntime) and a DwarFS image (`scripts/build-appimage.sh`). The runtime is downloaded once into `.uruntime/`; set `URUNTIME_VERSION` to pin a different release. Run `npm run fetch-model` and/or `npm run make-voice` first if the AppImage should include voice answers or recorded voice clips. (A Flatpak is a later step.)

### Publish a release

`npm run release` (inside the toolbox, with `gh auth login` done once) shows the current version and the latest GitHub release, asks for the next version, builds the AppImage, then commits, tags, pushes and creates the GitHub release with the AppImage and `latest-linux.yml`. It warns if the speech model is missing. `bash scripts/release.sh --no-publish` builds without publishing; `--version 0.3.0` and `--yes` skip the prompts.

### What the AppImage does on its own

- **Menu entry and icon:** every time it starts, it writes `~/.local/share/applications/ellies-learning-games.desktop` (pointing at wherever the AppImage is now) and the icon in `~/.local/share/icons/`. Set `ELLIES_NO_DESKTOP_INTEGRATION=1` to stop that.
- **Updates:** it checks the GitHub releases a few seconds after every start, and every 6 hours while open. In **Settings → Updates**:
  - **Install automatically** (default): downloads in the background and installs when the app closes.
  - **Ask first**: only downloads when you say so.
  - **Don't check**: no checks unless you press **Check now**.

  When there's something to do, a small button appears in the bottom-right corner ("New version" or "Restart to update"), so you don't have to open Settings. It hides while a game is being played. The update replaces the AppImage with the new version's file and fixes the menu entry to match. **Update source** can point at another GitHub repository, or at any web folder holding `latest-linux.yml` and the AppImage.

On systems that block unprivileged user namespaces (Ubuntu 24.04 and later), Chromium's sandbox can't start. The AppImage detects this and adds `--no-sandbox` by itself. When running from source there, use `npm start -- --no-sandbox`.

## Players and levels

- Each player has their own settings and progress, saved in `~/.config/Ellie's Learning Games/data.json`.
- A level counts as **mastered** when the last 20 answers have at least 18 right **and** every number in the level has been answered correctly at least twice. Then the next level unlocks. Numbers that still need practice come up a little more often.
- **Move up automatically** (player setting, on by default): the game jumps to the next level once a level is mastered. With it off, the child is offered the choice.
- **Choose any level** (player setting, off by default): lets the child pick levels they haven't reached yet.
- Settings aren't locked behind a parent gate yet.

## How the code is laid out

```
main.js, preload.js      Electron: app:// file serving, data file, microphone permission
updater.js               AppImage self-update (electron-updater), status sent to the page
desktop-integration.js   Menu entry + icon for the AppImage
app/index.html           Screens: who's playing, lobby, level picker, play
app/js/main.js           The app shell: screens, settings, level-up flow
app/js/core/
  input.js               Keypad + keyboard + spoken numbers -> answers (handles two-digit typing)
  voice.js               Vosk speech recognition, limited to number words
  speech.js              Speaking: recorded clips if present, else the system voice
  levels.js              Mastery rules
  fonts.js               The 12 number fonts
  store.js               Players and progress
  sfx.js, art.js         Sound effects, animal sprites, icons, Ellie
  music.js               Background music: your files, or built-in tunes
  avatars.js             The list of player avatars
app/js/games/            One file per game (rescue.js, rocket.js, maze.js, crane.js, buckets.js); space.js has the rocket's
                         routes and scenery; count.js has what the counting games share (layouts, tap-to-count, counting options)
app/icon.svg, icon.png   The app icon: Ellie, made of three triangles
app/fonts/               Bundled fonts and their licences
app/avatars/             33 animal avatars: Microsoft Fluent Emoji, flat style (MIT)
app/music/               Optional music files (see Background music)
app/vendor/vosk.js       vosk-browser 0.0.8 (Apache-2.0)
scripts/                 fetch-model.sh, make-voice.sh, fetch-music.sh, build-appimage.sh, release.sh
```

### Adding a game

A game is a module that exports `{ id, title, theme, tag, art(), levels[], options[], defaults, create(ctx) }`. Each level needs at least a `range: [low, high]`. `create(ctx)` draws into `ctx.stage` and returns:

- `targets()`: the numbers that can be answered right now
- `answer(n)` and `wrong(n)`
- `frame(dt, paused)`, called every animation frame
- `destroy()`
- `twoDigit`: true when numbers can go above 9

A game can also set `common: ['voice', 'hint']` to show only some of the shared options (the counting games leave out "How the numbers are given", since their answer is a count, not a numeral).

The shell supplies these on `ctx`:

- `pick(exclude)`: a number from the level, favouring ones that still need practice
- `font()`: the font to show the next number in
- `say(parts)`: speak a number or phrase
- `record(n, ok)`: log an answer toward mastery
- `hud(items)`, `party(text, words)`, `sfx`, and `targetsChanged()`

Keypad, keyboard and voice input all come for free. Add the module to `GAMES` in `app/js/main.js`.

## Ellie

Ellie is three triangles. Her face and trunk form an isosceles triangle whose top side has length *a* and whose two long sides are 2*a*. Each ear is a 45-45-90 triangle with legs of length *a*; its long side lies against the upper part of the face, with the right angle pointing outward, and the ears are raised by 0.12*a* so their tips peek above the head (the `lift` argument). The geometry lives in `ellieTris()` in `app/js/core/art.js`. The icon, the lobby logo, the level-up messages and the maze explorer are all drawn from it.
