// updater.js: AppImage self-update for the Electron main process (same approach as River Bible).
//
// The mode is an app-wide setting kept in data.json under `app.updates`:
//   'auto' (default)  check on every start (and every 6 hours), download in the background,
//                     install when the app quits; a corner button offers "Restart to update" sooner
//   'ask'             check on every start, but only download when someone taps the corner button
//   'off'             never check on its own ("Check now" in Settings still works)
// `app.updateUrl` optionally points somewhere other than this project's GitHub Releases:
//   https://github.com/<owner>/<repo>   that repo's Releases
//   any other https:// URL              a folder holding latest-linux.yml (scripts/build-appimage.sh writes it)
//
// Only the AppImage build can update itself (electron-updater swaps the .AppImage file).
// Running from source just reports 'unsupported' and never touches the network.
// No native dialogs: the page shows the status (corner button + Settings), so a child mid-game
// never gets a popup.

const { app, BrowserWindow } = require('electron');
const { installDesktopIntegration } = require('./desktop-integration');

const DEFAULT_FEED = { provider: 'github', owner: 'elvishcraftsman', repo: 'ellies-learning-games' };
const RECHECK_MS = 6 * 60 * 60 * 1000;
const STARTUP_DELAY_MS = 5000;
const MODES = ['auto', 'ask', 'off'];

let autoUpdater = null;
let checking = false, downloading = false;
let status = { state: 'idle', current: app.getVersion() };

const isSupported = () => app.isPackaged && !!process.env.APPIMAGE;

function setStatus(next) {
  status = { current: app.getVersion(), ...next };
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('updater:status', status);
  }
}
const firstLine = err => (err && err.message ? err.message : String(err)).split('\n')[0];

function normalize(config) {
  const c = config || {};
  return { mode: MODES.includes(c.mode) ? c.mode : 'auto', url: typeof c.url === 'string' ? c.url : '' };
}

// Settings' "update source" text -> an electron-updater feed, or null if it can't be used.
function parseCustomUrl(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  let url;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : 'https://' + text); } catch { return null; }
  const localhost = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && localhost)) return null;
  if (url.hostname === 'github.com' || url.hostname === 'www.github.com') {
    const [owner, repo] = url.pathname.split('/').filter(Boolean);
    return owner && repo ? { provider: 'github', owner, repo: repo.replace(/\.git$/, '') } : null;
  }
  return { provider: 'generic', url: url.origin + url.pathname.replace(/\/[^/]*\.ya?ml$/i, '').replace(/\/+$/, '') };
}
const resolveFeed = c => (c.url.trim() ? parseCustomUrl(c.url) : DEFAULT_FEED);

function getUpdater() {
  if (autoUpdater) return autoUpdater;
  ({ autoUpdater } = require('electron-updater')); // lazy, so running from source never loads it
  autoUpdater.autoDownload = false;          // we decide per mode
  autoUpdater.autoInstallOnAppQuit = true;   // a downloaded update installs when the app closes
  autoUpdater.allowPrerelease = false;
  autoUpdater.logger = console;

  autoUpdater.on('download-progress', p => setStatus({ state: 'downloading', version: status.version, percent: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', info => { downloading = false; setStatus({ state: 'ready', version: info.version }); });
  // The new AppImage is saved under its own versioned name and the old one is deleted, so point
  // the menu entry at the new file right away (otherwise it would be broken until the next launch).
  autoUpdater.on('appimage-filename-updated', file => installDesktopIntegration(file));
  autoUpdater.on('error', err => {
    checking = false; downloading = false;
    setStatus({ state: 'error', version: status.version, message: firstLine(err) });
  });
  return autoUpdater;
}

async function download() {
  if (!isSupported() || downloading || status.state === 'ready') return status;
  downloading = true;
  setStatus({ state: 'downloading', version: status.version, percent: 0 });
  try { await getUpdater().downloadUpdate(); } // progress/result arrive through the events above
  catch (err) { downloading = false; setStatus({ state: 'error', version: status.version, message: firstLine(err) }); }
  return status;
}

// manual = someone pressed "Check now": runs even in 'off' mode.
async function checkForUpdates(config, { manual = false } = {}) {
  if (!isSupported()) { setStatus({ state: 'unsupported' }); return status; }
  const c = normalize(config);
  if (checking || downloading || status.state === 'ready') return status;
  if (c.mode === 'off' && !manual) { setStatus({ state: 'disabled' }); return status; }
  const feed = resolveFeed(c);
  if (!feed) { setStatus({ state: 'error', message: 'The update source is not a valid web address.' }); return status; }

  checking = true;
  setStatus({ state: 'checking' });
  try {
    const updater = getUpdater();
    updater.setFeedURL(feed);
    const result = await updater.checkForUpdates();
    checking = false;
    const info = result && result.updateInfo;
    if (result && result.isUpdateAvailable && info) {
      setStatus({ state: 'available', version: info.version });
      if (c.mode === 'auto') download();
    } else {
      setStatus({ state: 'current' });
    }
  } catch (err) {
    checking = false;
    setStatus({ state: 'error', message: firstLine(err) });
  }
  return status;
}

// Quit, swap in the new AppImage and start it again.
function install() {
  if (status.state !== 'ready') return false;
  setImmediate(() => autoUpdater.quitAndInstall(true, true));
  return true;
}

// getConfig is read fresh each time, so a change in Settings applies to the next check.
function startBackgroundChecks(getConfig) {
  if (!isSupported()) { setStatus({ state: 'unsupported' }); return; }
  const run = () => checkForUpdates(getConfig()).catch(() => {});
  setTimeout(run, STARTUP_DELAY_MS);
  setInterval(run, RECHECK_MS).unref();
}

const getStatus = () => (isSupported() ? status : { state: 'unsupported', current: app.getVersion() });

module.exports = { checkForUpdates, download, install, startBackgroundChecks, getStatus, parseCustomUrl, normalize };
