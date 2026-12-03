const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('native', {
  load: () => ipcRenderer.invoke('store:load'),
  save: s => ipcRenderer.invoke('store:save', s),
  saveSync: s => ipcRenderer.sendSync('store:saveSync', s),
});
