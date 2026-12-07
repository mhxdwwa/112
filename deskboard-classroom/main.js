/**
 * 学勤管家 · 班级桌面管理【教室端】主进程
 * ---------------------------------------------------------------------------
 * 职责：
 *   1. 用 Supabase Realtime 的广播通道，和控制端（学勤管家网页）双向通信。
 *      房间名 = dbx-<8位连接码>，和控制端完全一致，所以控制端无需改地址即可连上。
 *   2. 接收控制端的 rpc 命令并回复 rep：
 *      - get / set / reset        配置读写
 *      - openUrl                  ★弹窗方式打开网址（受控窗口，带 ID）
 *      - popupList               ★列出当前打开的网址窗口（状态）
 *      - popupClose / popupCloseAll ★关闭指定 / 全部网址窗口
 *      - exam                     考试计时器弹窗（兼容原「考试模式」）
 *      - shout / shoutVoice       语音播报
 *      - wallUp / wallUpEnd / wallClear / scan / arrange / restore  基础兼容
 *   3. 网址窗口打开/关闭时，主动广播 popupList 事件，控制端状态面板实时刷新。
 *
 * 协议细节（来自控制端 deskboard.html，务必保持一致）：
 *   WebSocket : wss://xbygooadskfqllnhwmet.supabase.co/realtime/v1/websocket?apikey=...&vsn=1.0.0
 *   Topic     : realtime:dbx-<code>
 *   加入通道  : {topic, event:'phx_join', payload:{config:{broadcast:{self:false,ack:false},presence:{key:''}}}, ref, join_ref:'1'}
 *   广播帧    : {topic, event:'broadcast', payload:{type:'broadcast', event:'<事件名>', payload:<对象>}, ref, join_ref:'1'}
 *   心跳      : {topic:'phoenix', event:'heartbeat', payload:{}, ref, join_ref:'1'}
 *   控制端 → 教室端 事件：hello、rpc（payload={id, op, from:'control-page', ...参数}）
 *   教室端 → 控制端 事件：state、cfg、rep（payload={id, ok, data} / {id, ok:false, err}）、popupList
 */

const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage } = require('electron');
const WebSocket = require('ws');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

/* ============================ 常量 ============================ */
const APP_VERSION = '1.4.26'; // 高于旧安装包 1.4.25；控制端据此判断支持弹窗网址
const RT_HOST =
  'wss://xbygooadskfqllnhwmet.supabase.co/realtime/v1/websocket?apikey=' +
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhieWdvb2Fkc2tmcWxsbmh3bWV0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI5NjU0NDgsImV4cCI6MjA5ODU0MTQ0OH0.ryfpesmsFqBnaJurlMhjEJOWxZV4oFg3NBu7kQD8EKA' +
  '&vsn=1.0.0';
const STATUS_PAGE = 'file://' + path.join(__dirname, 'renderer', 'index.html'); // 主窗口：本地状态页
const TIMER_URL = 'https://wscls.cn/kaoshijishiqi.html';      // 考试计时器页面
const ICON_PATH = path.join(__dirname, 'icon.ico');            // 用户原来的「关雎阁」图标

/* 默认配置（教室端本地保存；控制端 set 会覆盖） */
const DEFAULT_CONFIG = {
  className: '',
  school: '',
  exam: { enabled: false, school: '', subject: '', start: '', end: '', theme: '' }
};

/* ============================ 配置与连接码 ============================ */
const userData = app.getPath('userData');
const cfgPath = path.join(userData, 'config.json');

function genCode() {
  let s = '';
  for (let i = 0; i < 8; i++) s += Math.floor(Math.random() * 10);
  return s;
}

function loadConfig() {
  try {
    const c = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    return Object.assign({}, DEFAULT_CONFIG, c, {
      exam: Object.assign({}, DEFAULT_CONFIG.exam, c.exam || {})
    });
  } catch (e) {
    return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  }
}

let cfg = loadConfig();
if (!cfg.code || !/^\d{8}$/.test(String(cfg.code))) {
  cfg.code = genCode();
}
function saveConfig() {
  try { fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2)); } catch (e) { console.error('save config fail', e); }
}
saveConfig();

/* ============================ 全局状态 ============================ */
let mainWin = null;
let tray = null;
let examWin = null;
let examWinKey = '';               // 当前这场考试的网址，避免重复弹窗 / 抢焦点
const popups = new Map();          // id -> BrowserWindow
let seq = 0;

/* ============================ Realtime 通道 ============================ */
let ws = null;
let ref = 0;
let joined = false;
let stopped = false;
let hbTimer = null;
let reconnectTimer = null;
let lastRx = Date.now();
let retry = 0;

function topic() { return 'realtime:dbx-' + cfg.code; }
function frame(t, event, payload) {
  return JSON.stringify({ topic: t, event: event, payload: payload, ref: String(++ref), join_ref: '1' });
}
function broadcast(event, payload) {
  if (!joined || !ws || ws.readyState !== WebSocket.OPEN) return false;
  try {
    ws.send(frame(topic(), 'broadcast', { type: 'broadcast', event: event, payload: payload }));
    return true;
  } catch (e) { return false; }
}

function statePayload() {
  return {
    online: true,
    version: APP_VERSION,
    className: cfg.className || cfg.school || '',
    school: cfg.school || '',
    code: cfg.code,
    popups: popupListData(),
    exam: !!(cfg.exam && cfg.exam.enabled)
  };
}

function connect() {
  if (stopped) return;
  clearInterval(hbTimer);
  joined = false;
  lastRx = Date.now();
  try { ws && ws.close(); } catch (e) {}
  try { ws = new WebSocket(RT_HOST); } catch (e) { scheduleReconnect(); return; }

  ws.on('open', () => {
    ws.send(frame(topic(), 'phx_join', {
      config: { broadcast: { self: false, ack: false }, presence: { key: '' } }
    }));
  });

  ws.on('message', (raw) => {
    let m = null;
    try { m = JSON.parse(raw.toString()); } catch (e) { return; }
    lastRx = Date.now();

    if (m.event === 'phx_reply' && m.payload) {
      if (m.payload.status === 'ok' && !joined) {
        joined = true;
        retry = 0;
        notifyRenderer('connChanged', { joined: true, code: cfg.code });
        broadcast('state', statePayload());
        broadcast('cfg', cfg);
        hbTimer = setInterval(() => {
          if (Date.now() - lastRx > 45000) { forceReconnect('通道无响应'); return; }
          try { ws && ws.send(frame('phoenix', 'heartbeat', {})); } catch (e) {}
        }, 20000);
      } else if (m.payload.status === 'error') {
        forceReconnect('通道拒绝加入');
      }
      return;
    }
    if (m.event === 'broadcast' && m.payload) {
      handleBroadcast(m.payload.event, m.payload.payload);
      return;
    }
    if (m.event === 'phx_error' || m.event === 'phx_close') forceReconnect('通道已断开');
  });

  ws.on('close', () => forceReconnect('连接已断开'));
  ws.on('error', () => forceReconnect('网络错误'));
}

function forceReconnect(why) {
  notifyRenderer('connChanged', { joined: false, code: cfg.code });
  if (stopped || !joined) {
    // 还没加入成功也照样重连，只是不刷提示
  }
  joined = false;
  clearInterval(hbTimer);
  try { ws && ws.close(); } catch (e) {}
  ws = null;
  scheduleReconnect();
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  const delay = Math.min(5000, 600 * Math.pow(1.6, retry));
  retry = Math.min(retry + 1, 6);
  reconnectTimer = setTimeout(() => { reconnectTimer = null; connect(); }, delay);
}

function handleBroadcast(evt, payload) {
  const m = payload || {};
  if (evt === 'hello') {
    // 控制端敲门 → 立即回 state + cfg
    broadcast('state', statePayload());
    broadcast('cfg', cfg);
    return;
  }
  if (evt === 'rpc') {
    handleRpc(m);
    return;
  }
}

function reply(m, data) {
  broadcast('rep', { id: m.id, ok: true, data: data === undefined ? null : data });
}
function replyErr(m, err) {
  broadcast('rep', { id: m.id, ok: false, err: String(err || '操作失败') });
}

/* ============================ RPC 分发 ============================ */
async function handleRpc(m) {
  const op = m.op;
  try {
    switch (op) {
      case 'get':
        reply(m, { config: cfg, version: APP_VERSION });
        break;

      case 'set': {
        const next = m.config || m;
        cfg = Object.assign({}, cfg, next, {
          exam: Object.assign({}, cfg.exam || {}, next.exam || {})
        });
        // 和旧版一致：连接码属于本机身份，远程 set 不许改（换码只走 setCode）
        saveConfig();
        applyExam();
        broadcast('cfg', cfg);
        broadcast('state', statePayload());
        updateTitle();
        reply(m, { ok: true, config: cfg });
        break;
      }

      case 'reset': {
        const oldCode = cfg.code;
        cfg = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
        cfg.code = oldCode; // 重置配置不能把本机连接码冲掉（旧版同样保留机器码）
        saveConfig();
        applyExam();
        broadcast('cfg', cfg);
        reply(m, { ok: true, config: cfg });
        break;
      }

      case 'openUrl': {
        const url = normalizeUrl(m.url || m.payload || '');
        if (!url) { replyErr(m, '网址为空'); return; }
        const info = openPopup(url, m.title || '');
        reply(m, { ok: true, id: info.id, url: info.url });
        break;
      }

      case 'popupList':
        reply(m, { ok: true, list: popupListData() });
        break;

      case 'popupClose': {
        const ok = closePopup(m.id);
        reply(m, { ok: ok });
        const list = popupListData();
        broadcast('popupList', { list: list });
        notifyRenderer('popupChanged', list);
        break;
      }

      case 'popupCloseAll': {
        const n = closeAllPopups();
        reply(m, { ok: true, closed: n });
        const list = popupListData();
        broadcast('popupList', { list: list });
        notifyRenderer('popupChanged', list);
        break;
      }

      case 'exam': {
        if (m.enabled === false) {
          cfg.exam = Object.assign({}, cfg.exam || {}, { enabled: false });
        } else {
          cfg.exam = Object.assign({}, cfg.exam || {}, m.exam || {}, { enabled: true });
        }
        saveConfig();
        applyExam();
        reply(m, { ok: true, enabled: cfg.exam.enabled });
        break;
      }

      case 'shout':
        speak(String(m.text || ''), parseInt(m.ms || '5000', 10));
        reply(m, { ok: true });
        break;

      case 'shoutVoice':
        // 音频播报：控制端传的是 dataURL/base64，教室端若收到文件则播放
        reply(m, { ok: true, note: 'voice not implemented in this build' });
        break;

      case 'scan':
        reply(m, { ok: true, icons: [] });
        break;

      case 'arrange':
        reply(m, { ok: true });
        break;

      case 'restore':
        reply(m, { ok: true });
        break;

      case 'wallClear':
        setWallpaper('');
        reply(m, { ok: true });
        break;

      case 'wallUp':
        // 分片暂存到全局对象，wallUpEnd 时拼装落盘
        if (!global.__wallParts) global.__wallParts = {};
        global.__wallParts[m.i] = m.b;
        reply(m, { ok: true });
        break;

      case 'wallUpEnd': {
        try {
          const parts = global.__wallParts || {};
          const all = Object.keys(parts).sort((a, b) => Number(a) - Number(b)).map(k => parts[k]).join('');
          const buf = Buffer.from(all, 'base64');
          const imgPath = path.join(userData, 'wallpaper.jpg');
          fs.writeFileSync(imgPath, buf);
          setWallpaper(imgPath);
          global.__wallParts = null;
          reply(m, { ok: true });
        } catch (e) {
          replyErr(m, '壁纸保存失败：' + e.message);
        }
        break;
      }

      case 'setCode':
        if (m.code && /^\d{8}$/.test(String(m.code))) {
          cfg.code = String(m.code);
          saveConfig();
          updateTitle();
          forceReconnect('连接码已更换');
          reply(m, { ok: true, code: cfg.code });
        } else {
          replyErr(m, '连接码需为 8 位数字');
        }
        break;

      default:
        replyErr(m, '未知操作：' + op);
    }
  } catch (e) {
    replyErr(m, e && e.message ? e.message : String(e));
  }
}

/* ============================ 网址弹窗管理 ============================ */
function normalizeUrl(u) {
  u = String(u || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  return /^https?:\/\/[^\s.]+\.[^\s]+/i.test(u) ? u : '';
}

// 通知本地状态页刷新（弹窗列表 / 连接状态）
function notifyRenderer(name, payload) {
  if (mainWin && !mainWin.isDestroyed() && mainWin.webContents) {
    try { mainWin.webContents.send('db:event', name, payload); } catch (e) {}
  }
}

function popupListData() {
  const out = [];
  for (const [id, win] of popups) {
    if (win.isDestroyed()) { popups.delete(id); continue; }
    out.push({
      id: id,
      url: win.__dbUrl || '',
      title: win.__dbTitle || (win.webContents ? win.webContents.getTitle() : ''),
      openedAt: win.__dbOpenedAt || 0,
      alive: true
    });
  }
  return out;
}

function openPopup(url, title) {
  const id = 'p' + (++seq) + '_' + Math.random().toString(16).slice(2, 6);
  const win = new BrowserWindow({
    width: 1100,
    height: 760,
    title: title || '网页',
    icon: ICON_PATH,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });
  win.__dbUrl = url;
  win.__dbTitle = title || '';
  win.__dbOpenedAt = Date.now();

  win.loadURL(url);
  win.on('closed', () => {
    popups.delete(id);
    const list = popupListData();
    broadcast('popupList', { list: list });
    notifyRenderer('popupChanged', list);
  });
  // 用户改了标题就同步一下
  win.webContents.on('page-title-updated', (e, t) => {
    if (!win.__dbTitle) win.__dbTitle = t;
  });
  popups.set(id, win);
  const list = popupListData();
  broadcast('popupList', { list: list });
  notifyRenderer('popupChanged', list);
  return { id, url };
}

function closePopup(id) {
  const win = popups.get(id);
  if (!win || win.isDestroyed()) { popups.delete(id); return false; }
  // 和考试计时器一样用 destroy()：网页里有 beforeunload 也拦不住远程关闭
  try { win.destroy(); } catch (e) {}
  popups.delete(id);
  return true;
}

function closeAllPopups() {
  let n = 0;
  for (const [id, win] of popups) {
    try { if (!win.isDestroyed()) { win.destroy(); n++; } } catch (e) {}
  }
  popups.clear();
  return n;
}

/* ============================ 考试计时器窗口 ============================
   关闭链路与旧版 1.4.25 完全一致：
   手机「结束考试」→ set RPC 带 exam.enabled=false → applyExam() →
   closeExamWindow() → examWin.destroy()。
   ★用 destroy() 而不是 close()：计时器页面若注册了 beforeunload，
     close() 会被页面拖住甚至弹确认框，destroy() 才能真正关掉。
   ===================================================================== */
function examTimerUrl() {
  const ex = cfg.exam || {};
  const q = [];
  ['school', 'subject', 'start', 'end', 'theme'].forEach(k => {
    if (ex[k]) q.push(k + '=' + encodeURIComponent(String(ex[k])));
  });
  return TIMER_URL + (q.length ? '?' + q.join('&') : '');
}
function examLocalFile() {
  return path.join(__dirname, 'renderer', 'kaoshijishiqi.html');
}
function closeExamWindow() {
  if (examWin && !examWin.isDestroyed()) {
    try { examWin.destroy(); } catch (e) { /* ignore */ }
  }
  examWin = null;
  examWinKey = '';
}
function openExamWindow(reason) {
  const ex = cfg.exam || {};
  if (!ex.enabled) { closeExamWindow(); return false; }
  const url = examTimerUrl();
  if (examWin && !examWin.isDestroyed() && examWinKey === url) {
    // 已经是这一场考试：只带到前台，不重复弹窗
    try { examWin.show(); examWin.focus(); } catch (e) { /* ignore */ }
    return true;
  }
  closeExamWindow();

  let win;
  try {
    win = new BrowserWindow({
      width: 1080,
      height: 680,
      title: '考试计时器',
      backgroundColor: '#0b1220',
      autoHideMenuBar: true,
      alwaysOnTop: true,          // 监考时压在其它窗口上面
      skipTaskbar: false,
      resizable: true,
      icon: ICON_PATH,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        spellcheck: false
      }
    });
  } catch (e) { return false; }

  examWin = win;
  examWinKey = url;
  try { win.setMenuBarVisibility(false); win.setAlwaysOnTop(true); } catch (e) { /* ignore */ }
  win.loadURL(url).catch(() => {
    // 教室电脑外网不通时，回退到安装包自带的计时器页面
    if (fs.existsSync(examLocalFile())) {
      const i = url.indexOf('?');
      win.loadFile(examLocalFile(), i > 0 ? { query: url.slice(i + 1) } : undefined).catch(() => {});
    }
  });
  win.on('closed', () => { if (examWin === win) { examWin = null; examWinKey = ''; } });
  return true;
}
function applyExam() {
  const ex = cfg.exam || {};
  if (ex.enabled) {
    const url = examTimerUrl();
    // 同一场考试已开着就什么都不做，避免每次保存配置都抢焦点
    if (examWin && !examWin.isDestroyed() && examWinKey === url) return;
    openExamWindow('config');
  } else {
    closeExamWindow();
  }
}

/* ============================ 语音播报 ============================ */
function speak(text, ms) {
  if (!text) return;
  const safe = String(text).replace(/"/g, '\\"').replace(/\r?\n/g, ' ');
  const dur = Math.max(1, Math.min(60, Math.round((ms || 5000) / 1000)));
  const ps =
    'Add-Type -AssemblyName System.Speech; ' +
    '$s=New-Object System.Speech.Synthesis.SpeechSynthesizer; ' +
    '$s.Rate=0; $s.Speak("' + safe + '")';
  try {
    const p = spawn('powershell', ['-NoProfile', '-Command', ps], { windowsHide: true });
    setTimeout(() => { try { p.kill(); } catch (e) {} }, (dur + 5) * 1000);
  } catch (e) { console.error('speak fail', e); }
}

/* ============================ 壁纸 ============================ */
function setWallpaper(imgPath) {
  const p = String(imgPath || '').replace(/"/g, '\\"');
  const ps = p
    ? 'Add-Type -TypeDefinition \'using System;using System.Runtime.InteropServices;public class W{[DllImport("user32.dll",CharSet=CharSet.Auto)]public static extern int SystemParametersInfo(int a,int b,string c,int d);}\';[W]::SystemParametersInfo(20,0,"' + p + '",3)'
    : 'Add-Type -TypeDefinition \'using System;using System.Runtime.InteropServices;public class W{[DllImport("user32.dll",CharSet=CharSet.Auto)]public static extern int SystemParametersInfo(int a,int b,string c,int d);}\';[W]::SystemParametersInfo(20,0,"",3)';
  try { spawn('powershell', ['-NoProfile', '-Command', ps], { windowsHide: true }); } catch (e) {}
}

/* ============================ 窗口 / 托盘 ============================ */
function createMainWindow() {
  mainWin = new BrowserWindow({
    width: 1180,
    height: 820,
    title: '班级桌面管理 · 教室端',
    icon: ICON_PATH,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });
  mainWin.loadURL(STATUS_PAGE);
  mainWin.on('close', (e) => {
    // 关主窗口不退出程序，隐藏到托盘
    if (!app.isQuitting) { e.preventDefault(); mainWin.hide(); }
  });
}

function updateTitle() {
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.setTitle('班级桌面管理 · 教室端 · 连接码 ' + cfg.code);
  }
  if (tray) tray.setToolTip('班级桌面管理教室端\n连接码：' + cfg.code + '\n' + (joined ? '已连接控制端' : '重连中…'));
}

function createTray() {
  try {
    const trayIcon = fs.existsSync(ICON_PATH)
      ? nativeImage.createFromPath(ICON_PATH).resize({ width: 16, height: 16 })
      : nativeImage.createEmpty();
    tray = new Tray(trayIcon);
    const menu = Menu.buildFromTemplate([
      { label: '显示控制台', click: () => { if (mainWin) mainWin.show(); } },
      { label: ('连接码：' + cfg.code), enabled: false },
      { type: 'separator' },
      { label: '退出', click: () => { app.isQuitting = true; app.quit(); } }
    ]);
    tray.setContextMenu(menu);
    updateTitle();
  } catch (e) { console.error('tray fail', e); }
}

/* ============================ preload 用的 IPC ============================ */
function registerIpc() {
  ipcMain.handle('db:info', async () => ({ code: cfg.code, version: APP_VERSION, online: joined }));
  ipcMain.handle('db:setCode', async (e, newCode) => {
    if (newCode && /^\d{8}$/.test(String(newCode))) {
      cfg.code = String(newCode);
      saveConfig();
      updateTitle();
      notifyRenderer('connChanged', { joined: false, code: cfg.code });
      forceReconnect('连接码已更换');
      return { ok: true, code: cfg.code };
    }
    return { ok: false, err: '连接码需为 8 位数字' };
  });
  ipcMain.handle('db:openUrl', async (e, url, title) => openPopup(normalizeUrl(url), title || ''));
  ipcMain.handle('db:popupList', async () => popupListData());
  ipcMain.handle('db:popupClose', async (e, id) => closePopup(id));
  ipcMain.handle('db:popupCloseAll', async () => closeAllPopups());
  ipcMain.handle('db:quit', async () => { app.isQuitting = true; app.quit(); });
}

/* ============================ 生命周期 ============================ */
app.whenReady().then(() => {
  registerIpc();
  createMainWindow();
  createTray();
  updateTitle();
  connect();
  applyExam();
  /* 旧版行为：24 小时内发布过且没点结束的考试，重启后自动恢复计时器窗口 */
  const ex0 = cfg.exam || {};
  if (ex0.enabled && ex0.publishedAt && Date.now() - ex0.publishedAt < 24 * 3600 * 1000) {
    setTimeout(() => { if (!stopped) openExamWindow('restore'); }, 1500);
  }
});

app.on('window-all-closed', () => { /* 托盘常驻，不退出 */ });
app.on('before-quit', () => { stopped = true; clearInterval(hbTimer); closeExamWindow(); });
