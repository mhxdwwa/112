'use strict';

/**
 * DeskBoard 自动升级通道
 * 构建时在 package.json 的 build.publish 配置了 OSS 静态更新源；
 * 运行时由 electron-updater 读取 latest.yml、后台下载并在退出/重启时完成覆盖安装。
 * 未打包（开发模式）不启用。
 */
const { app, dialog } = require('electron');

let autoUpdater = null;
let initialized = false;
let checking = false;
let manualCheck = false;
let downloadedInfo = null;
let logFn = () => {};

function log() {
  try { logFn.apply(null, arguments); } catch (e) { /* ignore */ }
}

function showDownloadedPrompt(info) {
  const version = (info && info.version) || '';
  dialog.showMessageBox({
    type: 'info',
    buttons: ['立即重启安装', '稍后（退出时自动安装）'],
    defaultId: 0,
    cancelId: 1,
    title: 'DeskBoard 自动更新',
    message: '新版本 v' + version + ' 已下载完成',
    detail: '点击“立即重启安装”会立即完成更新并重新启动，课表、配置与留言记录都会保留。选择“稍后”则会在关闭软件时自动安装。'
  }).then((r) => {
    if (r.response === 0 && autoUpdater) {
      setImmediate(() => {
        try { autoUpdater.quitAndInstall(false, true); } catch (e) { log('quitAndInstall failed', e && e.message); }
      });
    }
  }).catch(() => {});
}

function initUpdater(logger) {
  if (initialized) return;
  logFn = typeof logger === 'function' ? logger : log;
  if (!app.isPackaged) { log('update disabled in dev mode'); return; }
  try {
    ({ autoUpdater } = require('electron-updater'));
  } catch (e) {
    log('electron-updater not available', e && e.message);
    return;
  }
  initialized = true;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('error', (err) => {
    checking = false;
    log('update error', err && err.message);
    if (manualCheck) {
      manualCheck = false;
      dialog.showMessageBox({
        type: 'warning', title: '检查更新失败', message: '自动更新检查失败',
        detail: '请检查网络连接，软件稍后会自动重试。'
      }).catch(() => {});
    }
  });
  autoUpdater.on('checking-for-update', () => { checking = true; });
  autoUpdater.on('update-not-available', (info) => {
    checking = false;
    log('update: already latest', info && info.version);
    if (manualCheck) {
      manualCheck = false;
      dialog.showMessageBox({
        type: 'info', title: '检查更新', message: '当前已是最新版本',
        detail: '当前版本 v' + app.getVersion()
      }).catch(() => {});
    }
  });
  autoUpdater.on('update-available', (info) => {
    log('update available', info && info.version);
    if (manualCheck) {
      manualCheck = false;
      dialog.showMessageBox({
        type: 'info', title: '发现新版本', message: '发现新版本 v' + ((info && info.version) || ''),
        detail: '正在后台下载，下载完成后会提示您重启安装。'
      }).catch(() => {});
    }
  });
  autoUpdater.on('download-progress', (p) => {
    if (p && p.percent && Math.floor(p.percent) % 25 === 0) log('update progress', Math.round(p.percent) + '%');
  });
  autoUpdater.on('update-downloaded', (info) => {
    checking = false;
    downloadedInfo = info;
    log('update downloaded', info && info.version);
    showDownloadedPrompt(info);
  });

  // 启动 8 秒后首次检查，之后每 4 小时一次；不影响看板首屏加载
  setTimeout(() => { checkForUpdates(false); }, 8000);
  setInterval(() => { checkForUpdates(false); }, 4 * 60 * 60 * 1000);
}

async function checkForUpdates(manual) {
  if (!initialized || !autoUpdater) return;
  if (checking) return;
  manualCheck = !!manual;
  try {
    await autoUpdater.checkForUpdates();
  } catch (e) {
    checking = false;
    log('update check failed', e && e.message);
    if (manual) {
      manualCheck = false;
      dialog.showMessageBox({
        type: 'warning', title: '检查更新失败', message: '无法连接更新服务器',
        detail: (e && e.message) || String(e)
      }).catch(() => {});
    }
  }
}

function checkForUpdatesManual() { checkForUpdates(true); }
function getDownloadedInfo() { return downloadedInfo; }

module.exports = { initUpdater, checkForUpdatesManual, getDownloadedInfo };
