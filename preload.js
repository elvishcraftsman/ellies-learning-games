const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('native', {
  load: () => ipcRenderer.invoke('store:load'),
  save: s => ipcRenderer.invoke('store:save', s),
  saveSync: s => ipcRenderer.sendSync('store:saveSync', s),
  // App updates (AppImage only; see updater.js)
  updates: {
    status: () => ipcRenderer.invoke('updater:status'),
    check: config => ipcRenderer.invoke('updater:check', config),
    download: () => ipcRenderer.invoke('updater:download'),
    install: () => ipcRenderer.invoke('updater:install'),
    onStatus: cb => {
      const listener = (e, s) => cb(s);
      ipcRenderer.on('updater:status', listener);
      return () => ipcRenderer.removeListener('updater:status', listener);
    },
  },
});
