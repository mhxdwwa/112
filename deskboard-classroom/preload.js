/**
 * 教室端 preload —— 给本地状态页（renderer/index.html）用的干净接口。
 * 所有动作都通过 IPC 交给主进程执行。
 */
const { contextBridge, ipcRenderer } = require('electron');

const listeners = {};

contextBridge.exposeInMainWorld('deskboardLocal', {
  info: () => ipcRenderer.invoke('db:info'),
  popupList: () => ipcRenderer.invoke('db:popupList'),
  popupClose: (id) => ipcRenderer.invoke('db:popupClose', id),
  popupCloseAll: () => ipcRenderer.invoke('db:popupCloseAll'),
  openUrl: (url, title) => ipcRenderer.invoke('db:openUrl', url, title),
  setCode: (code) => ipcRenderer.invoke('db:setCode', code),
  quit: () => ipcRenderer.invoke('db:quit'),

  on: (name, cb) => {
    (listeners[name] = listeners[name] || []).push(cb);
    return () => {
      const arr = listeners[name] || [];
      const i = arr.indexOf(cb);
      if (i >= 0) arr.splice(i, 1);
    };
  }
});

// 主进程 → 页面：状态/配置/连接变化
ipcRenderer.on('db:event', (e, name, payload) => {
  (listeners[name] || []).slice().forEach(fn => {
    try { fn(payload); } catch (err) { console.error(err); }
  });
});
