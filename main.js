// Electron main process: serves app/ over a private app:// scheme (so fetch, ES modules,
// the microphone and the speech model all work), stores data in a JSON file, and grants mic access.
const { app, BrowserWindow, protocol, net, ipcMain, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const updater = require('./updater');
const { installDesktopIntegration } = require('./desktop-integration');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
// Lets the system voice (speech-dispatcher) speak numbers when no recorded clips are installed.
app.commandLine.appendSwitch('enable-speech-dispatcher');

const ROOT = path.join(__dirname, 'app');
const dataFile = () => path.join(app.getPath('userData'), 'data.json');
function readData() { try { return JSON.parse(fs.readFileSync(dataFile(), 'utf8')); } catch { return null; } }
function writeData(s) {
  JSON.parse(s); // never write something that isn't valid JSON
  const f = dataFile();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f + '.tmp', s);
  fs.renameSync(f + '.tmp', f);
}

// App-wide update settings live in data.json under `app` (the page writes them; see Settings).
function updateConfig() {
  const a = (readData() || {}).app || {};
  return updater.normalize({ mode: a.updates, url: a.updateUrl });
}

app.whenReady().then(() => {
  installDesktopIntegration();
  protocol.handle('app', async req => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(ROOT, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
    if (!file.startsWith(ROOT + path.sep)) return new Response('Forbidden', { status: 403 });
    if (!fs.existsSync(file)) return new Response('Not found', { status: 404 });
    if (req.method === 'HEAD') return new Response(null, { status: 200 });
    return net.fetch(pathToFileURL(file).toString());
  });
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media'));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === 'media');

  ipcMain.handle('store:load', () => readData());
  ipcMain.handle('store:save', (e, s) => { writeData(s); return true; });
  ipcMain.on('store:saveSync', (e, s) => { try { writeData(s); e.returnValue = true; } catch { e.returnValue = false; } });
  ipcMain.handle('updater:status', () => updater.getStatus());
  ipcMain.handle('updater:check', (e, config) => updater.checkForUpdates(config, { manual: true }));
  ipcMain.handle('updater:download', () => updater.download());
  ipcMain.handle('updater:install', () => updater.install());

  const win = new BrowserWindow({
    width: 1200, height: 900, minWidth: 420, minHeight: 600,
    title: "Ellie's Learning Games", backgroundColor: '#47b8ff', autoHideMenuBar: true,
    icon: path.join(ROOT, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  });
  win.loadURL('app://local/index.html');
  updater.startBackgroundChecks(updateConfig);
});
app.on('window-all-closed', () => app.quit());
