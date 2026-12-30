const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("sonoraDesktop", {
  isElectron: true,
  getBackendConfig: () => ipcRenderer.invoke("sonora:getBackendConfig"),
  openAudioDialog: () => ipcRenderer.invoke("sonora:openAudioDialog"),
});
