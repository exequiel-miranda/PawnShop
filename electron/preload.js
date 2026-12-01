const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Zoom
  getZoom:    ()      => ipcRenderer.invoke('zoom:get'),
  setZoom:    (level) => ipcRenderer.invoke('zoom:set', level),
  resetZoom:  ()      => ipcRenderer.invoke('zoom:reset'),

  // Actualizaciones
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),

  // Environment flag
  isElectron: true,
});
