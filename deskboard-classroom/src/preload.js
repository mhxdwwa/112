'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('deskboard', {
  getConfig: () => ipcRenderer.invoke('cfg:get'),
  saveConfig: (cfg) => ipcRenderer.invoke('cfg:save', cfg),
  resetConfig: () => ipcRenderer.invoke('cfg:reset'),
  openFolder: () => ipcRenderer.invoke('cfg:openFolder'),
  openEditor: () => ipcRenderer.invoke('ui:openEditor'),
  closeEditor: () => ipcRenderer.invoke('ui:closeEditor'),
  quit: () => ipcRenderer.invoke('app:quit'),
  info: () => ipcRenderer.invoke('app:info'),
  onUpdate: (cb) => {
    const handler = (_e, cfg) => cb(cfg);
    ipcRenderer.on('cfg:update', handler);
    return () => ipcRenderer.removeListener('cfg:update', handler);
  },
  onMode: (cb) => {
    const handler = (_e, mode) => cb(mode);
    ipcRenderer.on('ui:mode', handler);
    return () => ipcRenderer.removeListener('ui:mode', handler);
  },
  onIcons: (cb) => {
    const handler = (_e, info) => cb(info);
    ipcRenderer.on('ui:icons', handler);
    return () => ipcRenderer.removeListener('ui:icons', handler);
  },
  onDebug: (cb) => {
    const handler = (_e, on) => cb(on);
    ipcRenderer.on('ui:debug', handler);
    return () => ipcRenderer.removeListener('ui:debug', handler);
  },
  onWallpaper: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('ui:wallpaper', handler);
    return () => ipcRenderer.removeListener('ui:wallpaper', handler);
  },
  scanIcons: () => ipcRenderer.invoke('icons:scan'),
  wallpaper: () => ipcRenderer.invoke('wallpaper:get'),
  // 背景图在渲染进程完成解码后叫主进程重新截图设壁纸（隐藏窗口 capturePage 的时序兜底）
  requestWallpaper: () => ipcRenderer.invoke('wallpaper:render')
});
