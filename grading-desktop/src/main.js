'use strict';

const { app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const updater = require('./updater');

let mainWindow = null;
let netWin = null;

function log(...args) {
  const line = '[' + new Date().toLocaleTimeString('zh-CN', { hour12: false }) + '] ' + args.map(String).join(' ');
  try {
    const dir = path.join(app.getPath('userData'), 'logs');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, 'main.log'), line + '\n', 'utf8');
  } catch (e) { /* ignore file log errors */ }
}

function waitForComplete(win, timeoutMs) {
  return new Promise((resolve) => {
    if (!win || win.isDestroyed()) return resolve();
    if (!win.webContents.isLoading()) return resolve();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { win.webContents.removeListener('did-finish-load', finish); } catch (e) { /* ignore */ }
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs || 15000);
    win.webContents.once('did-finish-load', finish);
  });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 880,
    minWidth: 1040,
    minHeight: 700,
    title: '学勤自动阅卷',
    icon: path.join(__dirname, '..', 'resources', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: false,
      nodeIntegration: false,
      sandbox: false
    }
  });
  mainWindow.loadURL('https://wscls.cn/grading/?desktop=1');
  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    log('main page failed', code, desc, url);
    dialog.showMessageBox(mainWindow, {
      type: 'error', title: '学勤自动阅卷',
      message: '无法打开自动阅卷页面', detail: '请检查网络后重新打开软件。\n' + (desc || '')
    }).catch(() => {});
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
    if (netWin && !netWin.isDestroyed()) netWin.destroy();
  });
}

function ensureNetWindow(forceOpen) {
  if (netWin && !netWin.isDestroyed()) {
    if (forceOpen) { netWin.show(); netWin.focus(); }
    return netWin;
  }
  netWin = new BrowserWindow({
    width: 1320,
    height: 900,
    title: '七天网络（请在本窗口登录并进入阅卷题组）',
    icon: path.join(__dirname, '..', 'resources', 'icon.png'),
    webPreferences: {
      partition: 'persist:xq-sevennet',
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  netWin.loadURL('https://yj5.7net.cc/');
  netWin.on('closed', () => { netWin = null; });
  return netWin;
}

const PAGE_HELPERS = `
  const __drop = new Set(['tz', 't', 'multiple']);
  function __collect() {
    const out = new URLSearchParams();
    for (const src of [location.search, location.hash]) {
      const qi = src.indexOf('?');
      if (qi < 0) continue;
      try {
        const sp = new URLSearchParams(src.slice(qi + 1));
        sp.forEach((v, k) => { if (v !== '' && !out.has(k)) out.set(k, v); });
      } catch (e) {}
    }
    return out;
  }
  function __base() {
    const p = __collect();
    for (const k of __drop) p.delete(k);
    return p.toString();
  }
  function __cookie(name) {
    for (const part of (document.cookie || '').split(';')) {
      const i = part.indexOf('=');
      if (i < 0) continue;
      if (part.slice(0, i).trim() === name) {
        const raw = part.slice(i + 1).trim();
        try { return decodeURIComponent(raw); } catch (e) { return raw; }
      }
    }
    return '';
  }
  async function __req(path, params, opts) {
    opts = opts || {};
    const base = __base();
    if (!base) throw new Error('当前七天网络页面缺少考试参数（ru/examGuid 等），请先在窗口里进入要批阅的题组页面。');
    const extra = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') extra.set(k, v); });
    const qs = [base, extra.toString()].filter(Boolean).join('&');
    const url = location.origin + path + '?' + qs;
    const headers = {};
    const init = { method: opts.method || 'GET', credentials: 'include', headers };
    if (opts.body) {
      headers['Content-Type'] = 'application/json';
      const token = __cookie('7netticket');
      if (token) headers['token'] = token;
      init.body = JSON.stringify(opts.body);
    }
    const resp = await fetch(url, init);
    let data = null;
    try { data = await resp.json(); } catch (e) {}
    if (!resp.ok) throw new Error('七天网络接口 HTTP ' + resp.status + (data && data.message ? '：' + data.message : ''));
    if (data && typeof data.status === 'number' && data.status !== 200) throw new Error(data.message || ('接口返回 status=' + data.status));
    return data;
  }
  function __abs(u) { try { return new URL(u, location.origin).href; } catch (e) { return u; } }
`;

async function runInNet(code) {
  await waitForComplete(netWin, 12000);
  return netWin.webContents.executeJavaScript(code, true);
}

async function handleRpc(method, params) {
  params = params || {};
  if (!netWin || netWin.isDestroyed()) {
    ensureNetWindow(true);
    const err = new Error('已打开七天网络登录窗口：请在该窗口完成登录并进入要批阅的题组页面，然后回到本窗口再次点击“开始自动阅卷”。');
    err.code = 'NEED_LOGIN';
    throw err;
  }
  const current = netWin.webContents.getURL();
  if (!/^https:\/\/yj5?\.7net\.cc\//.test(current)) {
    netWin.show(); netWin.focus();
    const err = new Error('请在七天网络窗口中完成登录并进入要批阅的题组页面。');
    err.code = 'NEED_LOGIN';
    throw err;
  }
  if (method === 'SCAN') {
    return runInNet(`(async()=>{ ${PAGE_HELPERS} const r = await __req('/yj-api/Review/ReviewConfig', { tz: ${JSON.stringify(String(params.tz || ''))} }); return { config: r.data || {}, origin: location.origin, href: location.href }; })()`);
  }
  if (method === 'NEXT') {
    return runInNet(`(async()=>{ ${PAGE_HELPERS} const r = await __req('/yj-api/Review/ReviewData', { tz: ${JSON.stringify(String(params.tz || ''))}, start: 0, length: 1 }); const list = (r.data && r.data.list) || []; const item = list[0] || null; if (item && item.image) { item.image.url = __abs(item.image.url); item.image.url2 = __abs(item.image.url2); } return { item }; })()`);
  }
  if (method === 'PAPER') {
    return runInNet(`(async()=>{ ${PAGE_HELPERS} const r = await __req('/yj-api/Paper/PaperImg', { responseGuid: ${JSON.stringify(String(params.responseGuid || ''))}, tz: ${JSON.stringify(String(params.tz || ''))} }); const d = r.data || {}; const abs = __abs(d.imgUrl); let dataUrl = ''; if (abs) { try { const blob = await fetch(abs, { credentials: 'include' }).then(x => x.blob()); dataUrl = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); }); } catch (e) {} } return { imgUrl: abs, imgDataUrl: dataUrl, rect: d.rect || '' }; })()`);
  }
  if (method === 'SAVE') {
    return runInNet(`(async()=>{ ${PAGE_HELPERS} const body = { regions: [{ regionGuid: ${JSON.stringify(String(params.regionGuid || ''))}, scores: ${JSON.stringify(params.scores || {})}, errType: '' }] }; const r = await __req('/yj-api/Review/BatchSaveReview', { tz: ${JSON.stringify(String(params.tz || ''))} }, { method: 'POST', body }); return { response: r }; })()`);
  }
  throw new Error('未知操作：' + method);
}

function buildMenu() {
  const template = [
    {
      label: '软件',
      submenu: [
        { label: '检查更新', click: () => updater.checkForUpdatesManual() },
        { type: 'separator' },
        { label: '打开七天网络窗口', click: () => ensureNetWindow(true) },
        { type: 'separator' },
        { label: '退出', role: 'quit' }
      ]
    },
    {
      label: '编辑',
      submenu: [{ label: '撤销', role: 'undo' }, { label: '复制', role: 'copy' }, { label: '粘贴', role: 'paste' }, { label: '全选', role: 'selectAll' }]
    },
    { label: '视图', submenu: [{ label: '刷新', role: 'reload' }, { label: '放大', role: 'zoomIn' }, { label: '缩小', role: 'zoomOut' }, { label: '实际大小', role: 'resetZoom' }, { type: 'separator' }, { label: '开发者工具', role: 'toggleDevTools' }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) { mainWindow.show(); mainWindow.focus(); }
  });

  app.whenReady().then(() => {
    buildMenu();
    createMainWindow();
    ipcMain.handle('xq-rpc', async (_evt, payload) => {
      try {
        return await handleRpc(payload && payload.method, payload && payload.params);
      } catch (e) {
        log('rpc failed', payload && payload.method, e && e.message);
        throw e;
      }
    });
    updater.initUpdater(log);
  });

  app.on('window-all-closed', () => {
    if (netWin && !netWin.isDestroyed()) netWin.destroy();
    app.quit();
  });
}
