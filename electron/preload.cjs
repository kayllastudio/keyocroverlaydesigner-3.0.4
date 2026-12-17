const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopApp", {
  isDesktop: true,
  platform: process.platform,
  openExternal: (url) => ipcRenderer.invoke("desktop:open-external", url),
  openConfigFile: () => ipcRenderer.invoke("desktop:open-config"),
  getServerInfo: () => ipcRenderer.invoke("desktop:server-info"),
  getTrialStatus: () => ipcRenderer.invoke("desktop:trial-status"),
  activateLicense: (key) => ipcRenderer.invoke("desktop:activate-license", key),
  openActivation: () => ipcRenderer.invoke("desktop:open-activation"),
  launchStudio: () => ipcRenderer.invoke("desktop:launch-studio"),
  copyText: (text) => ipcRenderer.invoke("desktop:copy-text", text),
  getCameraAccessStatus: () => ipcRenderer.invoke("desktop:get-camera-access"),
  openCameraPrivacySettings: () => ipcRenderer.invoke("desktop:open-camera-privacy"),
});
