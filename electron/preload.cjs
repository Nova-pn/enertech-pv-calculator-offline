const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('enertechDesktop', {
  isDesktop: true,
  getVersion: () => ipcRenderer.invoke('enertech:get-version'),
  checkForUpdate: () => ipcRenderer.invoke('enertech:check-update'),
  onUpdateStatus: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('enertech:update-status', listener);
    return () => ipcRenderer.removeListener('enertech:update-status', listener);
  },
});
