const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Zoom
  getZoom:    ()      => ipcRenderer.invoke('zoom:get'),
  setZoom:    (level) => ipcRenderer.invoke('zoom:set', level),
  resetZoom:  ()      => ipcRenderer.invoke('zoom:reset'),

  // Actualizaciones
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),

  // Diagnóstico / Desarrollador
  getAppInfo:   () => ipcRenderer.invoke('app:getInfo'),
  getLogs:      () => ipcRenderer.invoke('app:getLogs'),
  openUserData: () => ipcRenderer.invoke('app:openUserData'),
  selectFolder: () => ipcRenderer.invoke('dialog:selectFolder'),

  // Carpeta local persistente de imágenes DUI
  getCustomDuiFolder:    () => ipcRenderer.invoke('dui:getCustomFolder'),
  selectCustomDuiFolder: () => ipcRenderer.invoke('dui:selectCustomFolder'),
  clearCustomDuiFolder:  () => ipcRenderer.invoke('dui:clearCustomFolder'),

  // Environment flag
  isElectron: true,
});
