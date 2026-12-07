'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('beep', {
  onPlay: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('beep:play', handler);
    return () => ipcRenderer.removeListener('beep:play', handler);
  }
});
