'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('chat', {
  info: () => ipcRenderer.invoke('chat:info'),
  list: () => ipcRenderer.invoke('chat:list'),
  send: (msg) => ipcRenderer.invoke('chat:send', msg),
  clear: () => ipcRenderer.invoke('chat:clear'),
  read: () => ipcRenderer.invoke('chat:read'),
  close: () => ipcRenderer.invoke('chat:close'),
  onUpdate: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('chat:update', handler);
    return () => ipcRenderer.removeListener('chat:update', handler);
  }
});
