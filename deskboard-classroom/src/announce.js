'use strict';

/* ==========================================================================
   DeskBoard · 喊话横幅

   一块透明、鼠标穿透、不进任务栏、不抢焦点的小窗口，只在喊话时出现。
   为什么不画进壁纸：壁纸重画一次要 3 秒，喊话必须"按下去就出现"。
   ========================================================================== */

const { BrowserWindow, screen } = require('electron');
const path = require('path');

let win = null;
let hideTimer = null;
let lastText = '';
let lastAt = 0;

const DEFAULT_MS = 15000;
const MAX_MS = 10 * 60 * 1000;

function ensure() {
  if (win && !win.isDestroyed()) return win;

  const d = screen.getPrimaryDisplay();
  const b = d.bounds;
  const w = Math.round(b.width * 0.8);
  const h = Math.max(220, Math.min(420, Math.round(b.height * 0.3)));

  win = new BrowserWindow({
    width: w,
    height: h,
    x: Math.round(b.x + (b.width - w) / 2),
    y: Math.round(b.y + b.height * 0.24),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    show: false,
    alwaysOnTop: true,
    acceptFirstMouse: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      spellcheck: false,
      devTools: false
    }
  });

  // 不抢焦点、不挡鼠标：点穿到桌面（图标、右键全部正常）
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true });
  win.setSkipTaskbar(true);
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  win.loadFile(path.join(__dirname, 'announce.html'));
  win.on('closed', () => { win = null; });
  return win;
}

function run(js) {
  if (!win || win.isDestroyed()) return;
  win.webContents.executeJavaScript(js).catch(() => {});
}

function show(text, ms, accent, opts) {
  const body = String(text || '').trim().slice(0, 160);
  if (!body) return false;

  // 同一句话连点两次（1.2 秒内）不重复弹，避免手抖
  const now = Date.now();
  if (body === lastText && now - lastAt < 1200) return true;
  lastText = body;
  lastAt = now;

  const o = opts || {};
  const w = ensure();
  const duration = Math.max(3000, Math.min(MAX_MS, parseInt(ms, 10) || DEFAULT_MS));
  const payload = {
    text: body,
    accent: accent || '#2f6d8f',
    speak: o.voice !== false,
    rate: parseFloat(o.rate) || 0.95
  };

  const go = () => {
    if (!win || win.isDestroyed()) return;
    run('window.__shout(' + JSON.stringify(payload) + ')');
    if (!win.isVisible()) win.showInactive();
    win.setAlwaysOnTop(true, 'screen-saver');
  };

  if (w.webContents.isLoading()) {
    w.webContents.once('did-finish-load', go);
  } else {
    go();
  }

  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => hide(), duration);
  return true;
}

/* 语音喊话：不写文字，只弹一个带波形的声音图标，播完自动收 */
function showVoice(audio, dur, accent) {
  const data = String(audio || '');
  if (!data) return false;

  const w = ensure();
  const seconds = Math.max(1, Math.min(120, Math.round(Number(dur) || 0)));
  const payload = { audio: data, accent: accent || '#2f6d8f' };

  const go = () => {
    if (!win || win.isDestroyed()) return;
    run('window.__voice(' + JSON.stringify(payload) + ')');
    if (!win.isVisible()) win.showInactive();
    win.setAlwaysOnTop(true, 'screen-saver');
  };

  if (w.webContents.isLoading()) w.webContents.once('did-finish-load', go);
  else go();

  clearTimeout(hideTimer);
  /* 音频播完渲染进程会自己收；这里再兜一层，避免某些解码失败时横幅一直挂着 */
  hideTimer = setTimeout(() => hide(), seconds * 1000 + 2500);
  return true;
}

function hide() {
  clearTimeout(hideTimer);
  hideTimer = null;
  if (!win || win.isDestroyed()) return;
  run('window.__stopSpeak()');
  run('window.__hide()');
  setTimeout(() => {
    if (win && !win.isDestroyed()) win.hide();
  }, 340);
}

function destroy() {
  clearTimeout(hideTimer);
  hideTimer = null;
  if (win && !win.isDestroyed()) {
    try { win.destroy(); } catch (e) { /* ignore */ }
  }
  win = null;
}

function visible() {
  return !!(win && !win.isDestroyed() && win.isVisible());
}

module.exports = { show, showVoice, hide, destroy, visible };
