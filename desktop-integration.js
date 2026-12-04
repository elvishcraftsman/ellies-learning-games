// desktop-integration.js: put Ellie's Learning Games in the app menu when run as an AppImage
// (same approach as River Bible).
//
// On every start of the packaged AppImage this makes sure two files exist and are current:
//   ~/.local/share/applications/ellies-learning-games.desktop   (Exec = the AppImage that is running)
//   ~/.local/share/icons/hicolor/512x512/apps/ellies-learning-games.png
// The updater calls it again with the new file's path when an update renames the AppImage.
// Moving the AppImage is fixed up the next time it is run. Nothing happens when running from
// source. Set ELLIES_NO_DESKTOP_INTEGRATION=1 to opt out.

const { app } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const APP_ID = 'ellies-learning-games';

// Desktop Entry spec, two layers: inside a quoted Exec argument \ " ` $ are backslash-escaped and a
// literal % is %%; then the file's string-value layer doubles every backslash again.
function quoteExecArg(p) {
  const arg = p.replace(/([\\"`$])/g, '\\$1').replace(/%/g, '%%');
  return '"' + arg.replace(/\\/g, '\\\\') + '"';
}

function buildDesktopEntry(appImagePath) {
  return [
    '[Desktop Entry]',
    'Type=Application',
    "Name=Ellie's Learning Games",
    'Comment=Number-learning games for young children',
    `Exec=${quoteExecArg(appImagePath)} %U`,
    `TryExec=${appImagePath}`,
    `Icon=${APP_ID}`,
    'Terminal=false',
    'Categories=Education;Game;KidsGame;',
    // X11 window class (Electron uses the product name); on Wayland, package.json's desktopName matches.
    "StartupWMClass=Ellie's Learning Games",
    '',
  ].join('\n');
}

// Writes only when the content differs, via a temp file + rename so a crash never leaves half a file.
function writeIfChanged(dest, data) {
  try {
    if (Buffer.compare(fs.readFileSync(dest), Buffer.from(data)) === 0) return false;
  } catch { /* missing: write it */ }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, dest);
  return true;
}

function installDesktopIntegration(appImage = process.env.APPIMAGE) {
  if (!app.isPackaged || !appImage || process.platform !== 'linux') return;
  if (process.env.ELLIES_NO_DESKTOP_INTEGRATION) return;
  try {
    const dataHome = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');

    // The icon sits at the root of the AppImage, next to the executable (see scripts/build-appimage.sh).
    const iconSrc = path.join(path.dirname(process.execPath), `${APP_ID}.png`);
    const iconDest = path.join(dataHome, 'icons', 'hicolor', '512x512', 'apps', `${APP_ID}.png`);
    let iconChanged = false;
    if (fs.existsSync(iconSrc)) iconChanged = writeIfChanged(iconDest, fs.readFileSync(iconSrc));

    const desktopDir = path.join(dataHome, 'applications');
    if (writeIfChanged(path.join(desktopDir, `${APP_ID}.desktop`), buildDesktopEntry(appImage))) {
      execFile('update-desktop-database', [desktopDir], { timeout: 10000 }, () => {});
    }
    // Best effort: refresh the icon cache so the icon shows without logging out.
    if (iconChanged) {
      execFile('gtk-update-icon-cache', ['-f', '-t', path.join(dataHome, 'icons', 'hicolor')], { timeout: 10000 }, () => {});
    }
  } catch (err) {
    console.warn('Desktop integration skipped:', err && err.message ? err.message : err);
  }
}

module.exports = { installDesktopIntegration, buildDesktopEntry, quoteExecArg };
