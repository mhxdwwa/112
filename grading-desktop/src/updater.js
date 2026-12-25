'use strict';

const { app, dialog } = require('electron');

let autoUpdater = null;
let initialized = false;
let checking = false;
let manualCheck = false;
let logFn = () => {};

function log(...args) { try { logFn.apply(null, args); } catch (e) { /* ignore */ } }

function promptInstall(info) {
  dialog.showMessageBox({
    type: 'info',
    buttons: ['立即重启安装', '稍后（退出时自动安装）'],
    defaultId: 0,
    cancelId: 1,
    title: '学勤自动阅卷 · 自动更新',
    message: '新版本 v' + ((info && info.version) || '') + ' 已下载完成',
    detail: '点击“立即重启安装”会立即更新并重新打开软件；选择“稍后”则会在关闭软件时自动安装。'
  }).then((r) => {
    if (r.response === 0 && autoUpdater) {
      setImmediate(() => { try { autoUpdater.quitAndInstall(false, true); } catch (e) { log('quitAndInstall failed', e && e.message); } });
    }
  }).catch(() => {});
}

function initUpdater(logger) {
  if (initialized) return;
  logFn = typeof logger === 'function' ? logger : log;
  if (!app.isPackaged) { log('update disabled in dev mode'); return; }
  try { ({ autoUpdater } = require('electron-updater')); } catch (e) { log('electron-updater missing', e && e.message); return; }
  initialized = true;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('error', (err) => {
    checking = false;
    log('update error', err && err.message);
    if (manualCheck) {
      manualCheck = false;
      dialog.showMessageBox({ type: 'warning', title: '检查更新失败', message: '自动更新检查失败', detail: '请检查网络后稍后重试。' }).catch(() => {});
    }
  });
  autoUpdater.on('checking-for-update', () => { checking = true; });
  autoUpdater.on('update-not-available', (info) => {
    checking = false;
    log('update: latest', info && info.version);
    if (manualCheck) {
      manualCheck = false;
      dialog.showMessageBox({ type: 'info', title: '检查更新', message: '当前已是最新版本', detail: '当前版本 v' + app.getVersion() }).catch(() => {});
    }
  });
  autoUpdater.on('update-available', (info) => {
    log('update available', info && info.version);
    if (manualCheck) {
      manualCheck = false;
      dialog.showMessageBox({ type: 'info', title: '发现新版本', message: '发现新版本 v' + ((info && info.version) || ''), detail: '正在后台下载，下载完成后会提示您重启安装。' }).catch(() => {});
    }
  });
  autoUpdater.on('update-downloaded', (info) => { checking = false; log('update downloaded', info && info.version); promptInstall(info); });
  setTimeout(() => checkForUpdates(false), 8000);
  setInterval(() => checkForUpdates(false), 4 * 60 * 60 * 1000);
}

async function checkForUpdates(manual) {
  if (!initialized || !autoUpdater) return;
  if (checking) return;
  manualCheck = !!manual;
  try { await autoUpdater.checkForUpdates(); }
  catch (e) {
    checking = false;
    log('update check failed', e && e.message);
    if (manual) {
      manualCheck = false;
      dialog.showMessageBox({ type: 'warning', title: '检查更新失败', message: '无法连接更新服务器', detail: (e && e.message) || String(e) }).catch(() => {});
    }
  }
}

module.exports = { initUpdater, checkForUpdatesManual: () => checkForUpdates(true) };
