'use strict';

/*
 * 桌面版桥接：在 https://wscls.cn/grading/ 页面里模拟浏览器扩展的
 * chrome.runtime.sendMessage(XQ_PING) 与 chrome.runtime.connect('xq-grading')。
 * 页面不需要改动接口，只把扩展通道替换成本机 IPC。
 */
const { ipcRenderer } = require('electron');

window.__xqDesktopShell = true;
window.__xqDesktopUser = { teacherName: '本机教师', teacherId: 'DESKTOP', isTeacher: true };
window.__xqDesktopAI = (payload) => ipcRenderer.invoke('xq-ai-grade', payload || {});
window.__xqDesktopDetect = (payload) => ipcRenderer.invoke('xq-ai-detect', payload || {});
window.__xqDesktopRubric = (payload) => ipcRenderer.invoke('xq-ai-rubric', payload || {});
window.__xqDesktopAiConfig = (payload) => ipcRenderer.invoke('xq-ai-config', payload || {});
window.__xqDesktopLocalModels = (payload) => ipcRenderer.invoke('xq-local-models', payload || {});

const messageListeners = [];
const disconnectListeners = [];

function emitResult(msg) {
  for (const fn of messageListeners.slice()) {
    try { fn(msg); } catch (e) { /* ignore page handler errors */ }
  }
}

const gradingPort = {
  name: 'xq-grading',
  postMessage(msg) {
    if (!msg || msg.type !== 'RPC') return;
    ipcRenderer.invoke('xq-rpc', { method: msg.method, params: msg.params || {} })
      .then((data) => emitResult({ type: 'RPC_RESULT', id: msg.id, ok: true, data }))
      .catch((err) => emitResult({
        type: 'RPC_RESULT', id: msg.id, ok: false,
        error: (err && err.message) || String(err), code: (err && err.code) || ''
      }));
  },
  onMessage: { addListener(fn) { if (typeof fn === 'function') messageListeners.push(fn); } },
  onDisconnect: { addListener(fn) { if (typeof fn === 'function') disconnectListeners.push(fn); } },
  disconnect() {}
};

const runtimeShim = {
  sendMessage(_extensionId, msg, callback) {
    let res = { ok: false };
    if (msg && msg.type === 'XQ_PING') {
      res = { ok: true, version: '0.2.7-desktop', name: '学勤自动阅卷桌面版' };
    }
    if (typeof callback === 'function') setTimeout(() => { try { callback(res); } catch (e) { /* ignore */ } }, 0);
  },
  connect() { return gradingPort; },
  lastError: undefined
};
try {
  if (!window.chrome) window.chrome = {};
  window.chrome.runtime = runtimeShim;
} catch (e) {
  try {
    Object.defineProperty(window, 'chrome', {
      value: Object.assign({}, window.chrome, { runtime: runtimeShim }),
      configurable: true
    });
  } catch (e2) { /* page will fall back to its unsupported state */ }
}
