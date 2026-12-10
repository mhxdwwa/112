'use strict';

const { app, BrowserWindow, ipcMain, Tray, Menu, screen, nativeImage, shell, globalShortcut, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn, spawnSync } = require('child_process');
const crypto = require('crypto');
const defaults = require('./default-config');
const dutyUtil = require('./duty-util');
const { createWebServer } = require('./server');
const { machineCode, normalizeCode } = require('./machine-code');
const { createSync } = require('./sync');
const { createChatStore } = require('./chat-store');
const { badgedTrayImage } = require('./badge-icon');
const announce = require('./announce');

if (process.env.DESKBOARD_SOFTWARE_RENDER === '1') app.disableHardwareAcceleration();

const isDev = !app.isPackaged;
// 喊话的语音播报是程序主动触发的，没有"用户点击"，需要放开自动播放限制
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

/* ★反节流：传输网页（如"无尽侠客"这类 Canvas 游戏）在窗口失去焦点/被遮挡后，
   Chromium 默认会把后台页面的 requestAnimationFrame 降到约 1fps，游戏看着就"卡住"了。
   下面三个开关让后台窗口照常满帧运行；普通浏览器对标签页的节流没这么狠，所以浏览器里不卡。
   只在教室端常驻程序里开，影响范围仅限本机这几个受控窗口。 */
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
// Windows 原生遮挡检测：窗口被别的窗口压住时也会暂停渲染，一并关掉
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
const RES_DIR = isDev ? path.join(__dirname, '..', 'resources') : path.join(process.resourcesPath, 'tools');
const EMBED_PS = path.join(RES_DIR, 'embed.ps1');
const KEEP_PS = path.join(RES_DIR, 'keeper.ps1');
const ICONS_PS = path.join(RES_DIR, 'icons.ps1');
const WALL_PS = path.join(RES_DIR, 'wallpaper.ps1');
const ICON = path.join(RES_DIR, 'icon.ico');

let cfg = null;
let cfgFile = null;
let widget = null;
let tray = null;
let quitting = false;
let lastEmbedOk = null;
let lastEmbedMode = null;
let lastIcons = null;
let iconRepaintTimer = null;   // 图标挪动后防抖重画壁纸
let embedBusy = false;
let embedTimer = null;
let iconReembedBudget = 1;
let debugOverlay = false;
let lastRenderMode = null; // 上一次的显示方式（wallpaper / window），用来检测切换
let lastBoardTpl = '';     // 上一次的看板模板（compact / classic），切换时重载看板窗口
// 当前该用哪套看板模板：classic = 1.3.7 经典版，其余（含未设置）= 紧凑版
function boardTemplate() {
  try {
    return (cfg && cfg.appearance && cfg.appearance.boardTemplate === 'classic')
      ? 'classic' : 'compact';
  } catch (e) { return 'compact'; }
}
let wallpaperCustom = '';  // 用户自定义背景图（data URL，原始尺寸）
let wallpaperThumb = '';   // 自定义背景图缩略图（控制台里显示用）
let web = null;            // 本地网页控制台服务
let webUrl = '';
let sync = null;           // 远程控制通道（MQTT）
let machine = { code: '', source: 'hardware' };
let chatWin = null;        // 学生「联系班主任」留言窗口
let chatStore = null;      // 留言存储（按连接码分文件）
let chatStoreCode = '';    // 当前 chatStore 对应的连接码

const PS_EXE = (() => {
  const root = process.env.SystemRoot || process.env.windir || 'C:\\Windows';
  const p = path.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  try { if (fs.existsSync(p)) return p; } catch (e) { /* ignore */ }
  return 'powershell.exe';
})();

/* ------------------------------------------------------------------ */
/* 基础工具                                                            */
/* ------------------------------------------------------------------ */

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function merge(base, over) {
  if (!isPlainObject(base) || !isPlainObject(over)) return over === undefined ? base : over;
  const out = Object.assign({}, base);
  for (const k of Object.keys(over)) {
    const bv = base[k];
    const ov = over[k];
    if (ov === undefined) continue;
    out[k] = isPlainObject(bv) && isPlainObject(ov) ? merge(bv, ov) : ov;
  }
  return out;
}

function log(...args) {
  const line = `[${new Date().toISOString()}] ${args.join(' ')}`;
  try {
    const f = path.join(app.getPath('userData'), 'deskboard.log');
    if (fs.existsSync(f) && fs.statSync(f).size > 512 * 1024) fs.unlinkSync(f);
    fs.appendFileSync(f, line + '\r\n', 'utf8');
  } catch (e) { /* ignore */ }
  if (isDev) console.log(line);
}

/* ------------------------------------------------------------------ */
/* 配置                                                                */
/* ------------------------------------------------------------------ */

function defaultConfig() {
  return JSON.parse(JSON.stringify(defaults));
}

function loadConfig() {
  cfgFile = path.join(app.getPath('userData'), 'config.json');
  let raw = null;
  try {
    raw = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
  } catch (e) {
    raw = null;
  }
  cfg = merge(defaultConfig(), raw || {});
  normalize(cfg);
  // 旧版遗留的 theme:'light'/'dark' 会被 normalize 改成真实主题 id，
  // 必须立刻写回磁盘，否则下次读还是 'light'，界面上永远显示象牙白。
  const rawTheme = raw && raw.appearance ? raw.appearance.theme : null;
  if (!raw || (rawTheme && rawTheme !== cfg.appearance.theme)) saveConfig();
  log('config loaded from', cfgFile);
  return cfg;
}

function normalize(c) {
  c.appearance = c.appearance || {};
  const a = c.appearance;
  // 「整屏窗口」已取消：它和桌面图标抢层级、经常把图标压住，旧配置里的 window+full 一律迁移成整屏壁纸。
  // 现在只剩两种：wallpaper（整屏壁纸，无窗口）+ window+column（侧边栏）。
  if (a.renderMode === 'window' && a.layout !== 'column') a.renderMode = 'wallpaper';
  a.renderMode = a.renderMode === 'window' ? 'window' : 'wallpaper';
  a.wallpaperBg = a.wallpaperBg === 'photo' ? 'photo' : 'solid';
  a.side = a.side === 'left' ? 'left' : 'right';
  // 窗口模式只对应「侧边栏」；壁纸模式恒为整屏
  a.layout = a.renderMode === 'wallpaper' ? 'full' : 'column';
  a.width = Math.max(320, Math.min(1000, parseInt(a.width, 10) || 560));
  // 主题预设：ivory|mist|paper|sage|graphite|midnight|forest|cocoa（兼容旧的 light/dark）
  const THEMES = ['ivory', 'mist', 'paper', 'sage', 'graphite', 'midnight', 'forest', 'cocoa'];
  let th = a.theme === 'light' ? 'ivory' : a.theme === 'dark' ? 'graphite' : a.theme;
  a.theme = THEMES.includes(th) ? th : 'ivory';
  a.font = ['hei', 'song', 'kai', 'yuan'].includes(a.font) ? a.font : 'hei';
  a.density = ['compact', 'normal', 'comfy'].includes(a.density) ? a.density : 'normal';
  a.accent = /^#[0-9a-fA-F]{6}$/.test(a.accent || '') ? a.accent : '#2f6d8f';
  a.clickThrough = !!a.clickThrough;
  a.avoidIcons = a.avoidIcons !== false;
  a.showSeconds = a.showSeconds !== false;
  // 看板字号倍率（控制台滑条）：0.7 ~ 1.8，1 为标准
  const fsNum = parseFloat(a.fontScale);
  a.fontScale = isNaN(fsNum) ? 1 : Math.max(0.7, Math.min(1.8, fsNum));
  // 桌面背景图：''=不用图片（纯色/渐变主题底）；custom=用户自己上传的
  a.wallpaperImage = ['', 'geometry', 'sunrise', 'bluesky', 'window', 'track', 'snow', 'autumn', 'trackrain', 'lake', 'starry', 'custom'].includes(a.wallpaperImage)
    ? a.wallpaperImage : '';
  // 背景图浓度：0=几乎纯主题色，100=照片最清晰（默认 45，文字始终清晰可读）
  const wa = parseFloat(a.wallpaperAlpha);
  a.wallpaperAlpha = isNaN(wa) ? 45 : Math.max(0, Math.min(100, Math.round(wa)));
  // 面板透明度：0=面板几乎全透明，100=面板最实（默认原样）
  const ca = parseFloat(a.cardAlpha);
  a.cardAlpha = isNaN(ca) ? 100 : Math.max(0, Math.min(100, Math.round(ca)));
  // 自定义背景图缩略图（~360px）：随配置同步，浏览器控制台里才有自定义图预览。
  // 限定长度防止异常数据把配置撑爆；真图本体只落教室机本地盘，不进配置。
  a.wallpaperThumb = (typeof a.wallpaperThumb === 'string' && a.wallpaperThumb.length <= 200000)
    ? a.wallpaperThumb : '';
  a.wallpaperOwner = sanitizeOwner(a.wallpaperOwner);
  // 各板块文字颜色：只允许 { key: '#rrggbb' }
  // key 既可以是内置板块（courses/preview/duty/notices），也可以是自定义板块的 cm:<id>
  const secKeyOk = (k) => /^([a-z]{3,12}|cm:[\w-]{1,24})$/.test(String(k));
  if (a.secInk && typeof a.secInk === 'object' && !Array.isArray(a.secInk)) {
    const clean = {};
    for (const k of Object.keys(a.secInk)) {
      if (secKeyOk(k) && /^#[0-9a-fA-F]{6}$/.test(String(a.secInk[k]))) clean[k] = String(a.secInk[k]).toLowerCase();
    }
    a.secInk = clean;
  } else if (a.secInk !== undefined) {
    a.secInk = {};
  }
  // 各板块字号：{ key: 倍数 }，1 = 跟随全局看板字号；限制 0.5~2.2 防止脏值把某块撑爆
  if (a.secFont && typeof a.secFont === 'object' && !Array.isArray(a.secFont)) {
    const clean = {};
    for (const k of Object.keys(a.secFont)) {
      const v = parseFloat(a.secFont[k]);
      if (secKeyOk(k) && isFinite(v) && v > 0) clean[k] = Math.round(Math.max(0.5, Math.min(2.2, v)) * 100) / 100;
    }
    a.secFont = clean;
  } else if (a.secFont !== undefined) {
    a.secFont = {};
  }
  c.autoStart = c.autoStart !== false;                                    // 默认开机自启
  c.webPort = Math.max(1024, Math.min(65535, parseInt(c.webPort, 10) || 7788));
  // 远程控制：连接码（硬件推导 / 落盘锁定 / 自定义）+ 是否允许远程修改
  c.sync = isPlainObject(c.sync) ? c.sync : {};
  c.sync.custom = normalizeCode(c.sync.custom) || '';
  c.sync.locked = normalizeCode(c.sync.locked) || '';
  c.sync.enabled = c.sync.enabled !== false;
  c.sync.remoteEdit = c.sync.remoteEdit !== false;
  c.sync.voice = c.sync.voice !== false;
  const vr = parseFloat(c.sync.voiceRate);
  c.sync.voiceRate = isNaN(vr) ? 1 : Math.max(0.6, Math.min(1.6, vr));
  if (!Array.isArray(c.bell)) c.bell = defaultConfig().bell;
  // 旧配置里的大课间/午休（brk:true 的休息段）整段移除：课程表只保留上课节次。
  // 其余节次的 id 不变，课表里的引用不受影响。
  if (c.bell.some((b) => b && b.brk)) {
    c.bell = c.bell.filter((b) => b && !b.brk);
    const bellIds = new Set(c.bell.map((b) => String(b.id)));
    if (isPlainObject(c.dayTimes)) {
      Object.keys(c.dayTimes).forEach((d) => {
        const o = c.dayTimes[d];
        if (!isPlainObject(o)) return;
        Object.keys(o).forEach((k) => { if (!bellIds.has(String(k))) delete o[k]; });
      });
    }
  }
  // 分日作息：{ '1': { bellId: {start,end} }, ... }；缺的天/缺的节用 bell 里的兜底时间
  if (!isPlainObject(c.dayTimes)) c.dayTimes = {};
  if (!isPlainObject(c.timetable)) c.timetable = {};
  /* 课表模板升级：这台电脑的课表如果从来没人改过，就直接换成最新的默认课表；
     改过的（timetableCustomized）一律保留，尊重老师自己的数据。
     点「恢复示例数据」会回到 defaultConfig，自动拿最新模板。 */
  {
    const DEF = defaultConfig();
    const TV = Number(DEF.timetableVersion) || 0;
    if (!c.timetableCustomized && (Number(c.timetableVersion) || 0) < TV) {
      c.timetable = JSON.parse(JSON.stringify(DEF.timetable));
      c.timetableVersion = TV;
    } else if (!c.timetableVersion) {
      c.timetableVersion = TV;
    }
  }
  if (!c.dutyStartDate) c.dutyStartDate = defaultConfig().dutyStartDate;
  /* 学校名 / 班名换成学校的实际信息（九圩中学 · 25班）。
     只替换「还是当年示例值」的情况，老师自己填过的一律保留 —— 幂等，多跑几次结果不变。
     ★ 班级名一律原样保留（只去首尾空格）：258班、25班、初三(8)班 都合法。
       历史版本曾有「258班 → 25班」的示例值迁移，会把老师自己写的 258班 改回 25班，
       这里明确不再做任何按位数截断/替换（v1.2.24 起）。 */
  if (c.school === '市第一中学') c.school = '九圩中学';
  c.className = String(c.className == null ? '' : c.className).trim();
  if (!c.className) c.className = defaultConfig().className;
  dutyUtil.normalizeDuty(c);
  // 注：曾有一版把「宿舍/清洁区」强制设成固定分工，会挡住老师自己改成轮流。
  // 现在完全交给「值日安排」里的「方式」下拉（按天轮换 / 固定分工 / 多处轮流），不再擅自改。
  if (c.__dutyFixed125) delete c.__dutyFixed125;   // 清掉旧标记，避免以后误判
  /* 一次性调整值日类型的先后：班级（教室）值日 → 清洁区值日 → 宿舍值日。
     宿舍要列 4 个宿舍，放最后一行才不挤。只执行一次，之后按老师自己的顺序。 */
  if (!c.__dutyOrder126) {
    const rank = (n) => {
      const s = String(n || '');
      if (/班级|教室/.test(s)) return 0;
      if (/清洁|卫生区|包干/.test(s)) return 1;
      if (/宿舍/.test(s)) return 2;
      return 3;
    };
    if (Array.isArray(c.dutyTypes) && c.dutyTypes.length > 1) {
      c.dutyTypes.sort((a, b) => rank(a && a.name) - rank(b && b.name));
    }
    c.__dutyOrder126 = true;
  }
  /* 宿舍统一成「多处轮流」模型：4 个宿舍每天都做，宿舍内部再分组轮流。
     老配置里是固定分工，直接切过来也不会丢东西 —— 没配子组时看板照旧列出整个宿舍的名单。 */
  if (!c.__dormMode126) {
    (Array.isArray(c.dutyTypes) ? c.dutyTypes : []).forEach((t) => {
      if (!t || !/宿舍/.test(String(t.name || ''))) return;
      t.mode = 'dorm';
      (Array.isArray(t.groups) ? t.groups : []).forEach((g) => {
        if (!Array.isArray(g.subs)) g.subs = [];
      });
    });
    c.__dormMode126 = true;
  }
  if (!Array.isArray(c.notices)) c.notices = [];
  if (!isPlainObject(c.specialDays)) c.specialDays = {};
  // 自定义板块：标题 + 多行内容（一行一条），显示在看板末尾
  if (!Array.isArray(c.customModules)) c.customModules = [];
  c.customModules = c.customModules
    .map((m, i) => ({
      id: (m && typeof m.id === 'string' && m.id) || ('cm' + (i + 1)),
      title: (m && m.title) || '',
      text: (m && m.text) || ''
    }))
    .filter((m) => m.title || m.text);
  if (!isPlainObject(c.exam)) c.exam = { enabled: false };
  c.exam = Object.assign({}, defaultConfig().exam, c.exam);
  c.exam.enabled = !!c.exam.enabled;

  /* 板块顺序 / 显隐：必须放在 customModules 之后，
     否则算不出自定义板块的编号，会把用户排好的顺序清掉 */
  // 倒计时板块：enabled / 文案 / 月 / 日 / 单位 都做一次清洗，脏值不会把看板撑坏
  c.countdown = Object.assign({}, defaultConfig().countdown, isPlainObject(c.countdown) ? c.countdown : {});
  c.countdown.enabled = c.countdown.enabled !== false;
  c.countdown.title = String(c.countdown.title || '距离中考仅有').slice(0, 20);
  c.countdown.unit = String(c.countdown.unit || '天').slice(0, 2);
  { const m = parseInt(c.countdown.month, 10), d = parseInt(c.countdown.day, 10);
    c.countdown.month = m >= 1 && m <= 12 ? m : 6;
    c.countdown.day = d >= 1 && d <= 31 ? d : 24; }
  c.countdown = { enabled: c.countdown.enabled, title: c.countdown.title,
    month: c.countdown.month, day: c.countdown.day, unit: c.countdown.unit };

  /* 注意：preview（明日课程）必须在这个白名单里。
     以前漏了它，控制台发来的 moduleOrder 里只要含 preview 就被整条过滤掉，
     渲染器只能把明日课程重新塞回「今日课程」后面 —— 老师怎么上下调都没反应。 */
  const MOD_KEYS = ['courses', 'preview', 'countdown', 'duty', 'notices'];
  const cmIds = c.customModules.map((m, i) => 'cm:' + ((m && m.id) || ('cm' + (i + 1))));
  if (!Array.isArray(a.moduleOrder)) a.moduleOrder = MOD_KEYS.slice();
  a.moduleOrder = a.moduleOrder.filter((x) => typeof x === 'string' && (MOD_KEYS.includes(x) || cmIds.indexOf(x) >= 0));
  ['courses', 'duty', 'notices'].forEach((m) => { if (a.moduleOrder.indexOf(m) < 0) a.moduleOrder.push(m); });
  // 老配置里没有 preview：默认插在今日课程后面（而不是甩到最末尾）；老师排过就原样保留
  if (a.moduleOrder.indexOf('preview') < 0) {
    const ci = a.moduleOrder.indexOf('courses');
    a.moduleOrder.splice(ci < 0 ? a.moduleOrder.length : ci + 1, 0, 'preview');
  }
  // 倒计时同理：没有就排在「明日课程」后面
  if (a.moduleOrder.indexOf('countdown') < 0) {
    const pi = a.moduleOrder.indexOf('preview');
    a.moduleOrder.splice(pi < 0 ? a.moduleOrder.length : pi + 1, 0, 'countdown');
  }
  cmIds.forEach((m) => { if (a.moduleOrder.indexOf(m) < 0) a.moduleOrder.push(m); });
  if (!isPlainObject(a.moduleHidden)) a.moduleHidden = {};
  Object.keys(a.moduleHidden).forEach((k) => { a.moduleHidden[k] = !!a.moduleHidden[k]; });

  /* 一次性调整板块顺序：班级通知挪到「明日课程」下面（课程 → 通知 → 值日）。
     只在用的还是老默认顺序时改，老师自己排过的顺序不动。 */
  if (!c.__order126) {
    if (a.moduleOrder.join(',') === 'courses,duty,notices') {
      a.moduleOrder = ['courses', 'notices', 'duty'];
    }
    c.__order126 = true;
  }

  /* 一次性自愈：v1.2.1 之前「显示」勾选框的语义写反过（勾上＝隐藏），
     用户点过的板块会被误隐藏。升级后统一恢复成全部显示，只执行一次。 */
  if (!c.__modFix122) {
    const bad = Object.keys(a.moduleHidden).some((k) => a.moduleHidden[k]);
    a.moduleHidden = {};
    c.__modFix122 = true;
    if (bad) log('板块显隐已自愈（旧版本勾选框语义相反，已全部恢复显示）');
  }
}

function saveConfig() {
  try {
    fs.mkdirSync(path.dirname(cfgFile), { recursive: true });
    const tmp = cfgFile + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2), 'utf8');
    fs.renameSync(tmp, cfgFile);
    return true;
  } catch (e) {
    log('saveConfig failed', e.message);
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* 看板窗口                                                            */
/* ------------------------------------------------------------------ */

function widgetBounds() {
  const d = screen.getPrimaryDisplay();
  if (wallpaperMode()) {
    // 壁纸模式：按整屏渲染，最后整张图变成桌面壁纸
    const f = d.bounds;
    return { x: f.x, y: f.y, width: f.width, height: f.height };
  }
  if (cfg.appearance.layout === 'full') {
    // 铺满整屏当壁纸：用全屏尺寸，任务栏会盖住最底部
    // 内容避让图标在渲染层用 CSS 安全区完成，窗口尺寸保持不变
    const f = d.bounds;
    return { x: f.x, y: f.y, width: f.width, height: f.height };
  }
  const b = d.workArea;   // 侧边栏模式：排除任务栏，避免看板底部被任务栏压住
  const w = Math.max(320, Math.min(cfg.appearance.width, Math.max(320, b.width - 200)));
  let x = cfg.appearance.side === 'left' ? b.x : b.x + b.width - w;

  // 贴在左侧时避开桌面图标，不要压在图标的下面
  if (cfg.appearance.side === 'left' && avoidIcons() && lastIcons && lastIcons.right > 0) {
    const shifted = Math.max(b.x, lastIcons.right + 24);
    if (shifted + w <= b.x + b.width) x = shifted;
  }
  return { x, y: b.y, width: w, height: b.height };
}

function avoidIcons() {
  return cfg.appearance.avoidIcons !== false;
}

/* ------------------------------------------------------------------ */
/* 壁纸渲染模式（默认）                                                */
/*  做法：隐藏窗口按整屏尺寸渲染 → 截图成 PNG → 设为桌面壁纸。          */
/*  桌面上没有任何窗口，图标/右键/任务栏/显示桌面 全是系统原生行为。      */
/* ------------------------------------------------------------------ */

let wallBusy = false;
let wallPending = false;
let wallHash = '';
let wallTimer = null;
let wallFile = '';

function wallpaperMode() {
  return (cfg && cfg.appearance ? cfg.appearance.renderMode : 'wallpaper') !== 'window';
}

function wallFilePath() {
  if (!wallFile) wallFile = path.join(app.getPath('userData'), 'wallpaper', 'board.png');
  return wallFile;
}

// 桌面图标文字颜色：随主题明暗切换，保证图标名在任意壁纸上都清晰可读
function iconTextColor() {
  const t = (cfg && cfg.appearance && cfg.appearance.theme) || 'ivory';
  const dark = ['graphite', 'midnight', 'forest', 'cocoa', 'dark'].includes(t);
  return dark ? '255 255 255' : '20 26 34';
}

// 按渲染出的画面在「图标区」的实测亮度决定图标文字颜色：
// 照片亮 → 深色字，照片暗 → 白字。只看主题明暗会在「浅色主题 + 深色照片」
// 时把图标名变成看不清，所以直接量画面。
function iconTextFromImage(img) {
  try {
    const size = img.getSize();
    let bandEnd = (lastIcons && lastIcons.gapX) ? lastIcons.gapX : 0;
    if (!bandEnd) bandEnd = Math.round(size.width * 0.3);
    bandEnd = Math.max(48, Math.min(bandEnd, Math.round(size.width * 0.6)));
    const bmp = img.toBitmap();          // BGRA，每像素 4 字节
    const bpr = size.width * 4;
    let sum = 0, n = 0;
    for (let y = 4; y < size.height; y += 6) {
      const row = y * bpr;
      for (let x = 8; x < bandEnd - 4; x += 6) {
        const o = row + x * 4;
        sum += 0.299 * bmp[o + 2] + 0.587 * bmp[o + 1] + 0.114 * bmp[o];
        n++;
      }
    }
    if (!n) return iconTextColor();
    return (sum / n) > 150 ? '20 26 34' : '255 255 255';
  } catch (e) {
    return iconTextColor();
  }
}

function setWallpaperFile(file, iconText) {
  try {
    const args = [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
      '-WindowStyle', 'Hidden', '-File', WALL_PS, '-Path', file
    ];
    if (iconText) args.push('-IconText', iconText);
    const r = spawnSync(PS_EXE, args, { encoding: 'utf8', timeout: 20000, windowsHide: true });
    const line = String(r.stdout || '').trim().split(/\r?\n/).filter(Boolean).pop();
    if (r.stderr && String(r.stderr).trim()) log('wallpaper stderr', String(r.stderr).trim().slice(0, 200));
    return line || '(no-output)';
  } catch (e) {
    return 'ERR ' + e.message;
  }
}

function restoreWallpaper() {
  if (!fs.existsSync(WALL_PS)) return;
  try {
    spawnSync(PS_EXE, [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
      '-WindowStyle', 'Hidden', '-File', WALL_PS, '-Mode', 'restore'
    ], { timeout: 15000, windowsHide: true });
    log('wallpaper restored');
  } catch (e) { log('restore wallpaper failed', e.message); }
}

// 渲染当前画面并设为壁纸；内容没变就不重复设置（避免闪屏）
function renderWallpaper(reason, attempt) {
  const tries = attempt || 0;
  if (!wallpaperMode() || quitting || !widget || widget.isDestroyed()) return Promise.resolve(false);
  if (wallBusy) { wallPending = true; return Promise.resolve(false); }

  wallBusy = true;
  return new Promise((resolve) => {
    // 隐藏窗口的合成器不会主动重绘，capturePage 可能拿到「背景图还没画进去」的旧帧
    // （表现为壁纸偶发没照片，之后 hash 缓存把坏帧锁死）。先 invalidate 强制出帧。
    try { widget.webContents.invalidate(); } catch (e) { /* ignore */ }
    // 等一帧：配置/图标刚推给渲染进程，DOM 需要一点时间画完
    setTimeout(async () => {
      try {
        if (!widget || widget.isDestroyed()) return resolve(false);
        const t0 = Date.now();
        // 背景图是异步解码的：等它真正可用（最多再等 1.5s），否则截到的是无图帧
        try {
          await widget.webContents.executeJavaScript(
            `(async()=>{const el=document.getElementById('bgimg');
              if(!el||el.hidden||!el.style.backgroundImage)return '';
              const m=el.style.backgroundImage.match(/url\\(["']?(.*?)["']?\\)/);
              if(!m||!m[1])return '';
              await new Promise((res)=>{const im=new Image();im.onload=im.onerror=res;im.src=m[1];setTimeout(res,1500);});
              return 'ok';})()`,
            true
          );
        } catch (e) { /* 页面还没起好等异常直接跳过 */ }
        let metrics = '';
        try {
          metrics = await widget.webContents.executeJavaScript(
            `(()=>{const el=document.getElementById('bgimg');const s=getComputedStyle(document.getElementById('shell'));const d=document.getElementById('shell').dataset;
              return 'vis='+document.visibilityState
                +' bg='+(el?el.hidden+':'+String(el.style.backgroundImage).slice(0,40):'(none)')
                +' tpl='+(document.getElementById('tplcss')||{}).href
                +' has-bgimg='+document.body.classList.contains('has-bgimg');})()`,
            true
          );
        } catch (e) { metrics = 'metrics-err ' + e.message; }
        // stayHidden：隐藏窗口截图时强制渲染器出一帧新画面（否则合成器会一直回放旧帧，
        // 表现为壁纸偶发没照片 / 切模板后画面不更新，之后 hash 缓存把坏帧锁死）
        const img = await widget.webContents.capturePage(undefined, { stayHidden: true, stayAwake: true });
        const png = img.toPNG();
        const hash = crypto.createHash('md5').update(png).digest('hex');
        if (hash === wallHash) {
          log(`wallpaper[${reason}] unchanged (${Date.now() - t0}ms)`);
          resolve(false);
          // 隐藏窗口的合成器可能还在用上一帧，稍后重试一次（内容真没变时只是一次截图）
          if (reason !== 'tick' && tries < 2) {
            setTimeout(() => renderWallpaper(reason, tries + 1), 700);
          }
          return;
        }
        const file = wallFilePath();
        fs.mkdirSync(path.dirname(file), { recursive: true });
        const tmp = file + '.tmp';
        fs.writeFileSync(tmp, png);
        try { fs.renameSync(tmp, file); } catch (e) { fs.copyFileSync(tmp, file); try { fs.unlinkSync(tmp); } catch (e2) { /* ignore */ } }
        const out = setWallpaperFile(file, iconTextFromImage(img));
        wallHash = hash;
        const s = img.getSize();
        log(`wallpaper[${reason}] ${s.width}x${s.height} ${Math.round(png.length / 1024)}KB ${Date.now() - t0}ms`, metrics, out.slice(0, 200));
        resolve(true);
      } catch (e) {
        log('wallpaper failed', reason, e.message);
        resolve(false);
      } finally {
        wallBusy = false;
        if (wallPending) { wallPending = false; setTimeout(() => renderWallpaper('pending'), 60); }
      }
    }, 260);
  });
}

/* ------------------------------------------------------------------ */
/* 自定义桌面背景图                                                    */
/*   用户在控制台里选一张本地图片 → 缩放后以 data URL 送过来            */
/*   → 存到 userData/wallpaper/custom.jpg（重启后仍然有效）             */
/*   → 通过 ui:wallpaper 推给看板（看板是 file:// 页面，只能走 IPC）     */
/* ------------------------------------------------------------------ */

function sanitizeOwner(owner) {
  // 教师名做文件名安全化：只留中文/字母/数字/下划线，限 40 字
  return String(owner || '').replace(/[^\u4e00-\u9fa5A-Za-z0-9_]/g, '').slice(0, 40);
}

function customWallpaperFile(owner) {
  // 按教师账号分别存图：custom-<教师名>.jpg；无归属的走旧名 custom.jpg（兼容本机上传）
  const o = sanitizeOwner(owner);
  return path.join(app.getPath('userData'), 'wallpaper', o ? ('custom-' + o + '.jpg') : 'custom.jpg');
}

function loadCustomWallpaper() {
  wallpaperCustom = ''; wallpaperThumb = '';
  // 优先加载当前归属教师的图（config.appearance.wallpaperOwner），没有再退回旧的无归属文件
  const owner = (cfg && cfg.appearance && cfg.appearance.wallpaperOwner) || '';
  const candidates = [customWallpaperFile(owner)].concat(owner ? [customWallpaperFile('')] : []);
  for (const f of candidates) {
    try {
      if (!fs.existsSync(f)) continue;
      const b = fs.readFileSync(f);
      wallpaperCustom = 'data:image/jpeg;base64,' + b.toString('base64');
      // 缩略图没有独立生成（运行时不引入图像库），控制台里直接缩放显示同一张
      wallpaperThumb = cfg.appearance.wallpaperThumb || wallpaperCustom;
      return;
    } catch (e) {
      log('load custom wallpaper failed', f, e.message);
    }
  }
}

function saveCustomWallpaper(dataUrl, thumb, owner) {
  const m = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return { ok: false, err: '图片格式不支持' };
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length < 200) return { ok: false, err: '图片太小' };
  if (buf.length > 12 * 1024 * 1024) return { ok: false, err: '图片太大（请控制在 8MB 以内）' };
  try {
    const f = customWallpaperFile(owner);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    const tmp = f + '.tmp';
    fs.writeFileSync(tmp, buf);
    try { fs.renameSync(tmp, f); } catch (e) { fs.copyFileSync(tmp, f); try { fs.unlinkSync(tmp); } catch (e2) { /* ignore */ } }
    wallpaperCustom = String(dataUrl);
    wallpaperThumb = String(thumb || dataUrl);
    // 图随教师账号：归属者 + 缩略图随配置同步（真图不进配置）
    if (cfg && cfg.appearance) {
      cfg.appearance.wallpaperThumb = String(thumb || '');
      cfg.appearance.wallpaperOwner = sanitizeOwner(owner);
    }
    log('custom wallpaper saved', Math.round(buf.length / 1024) + 'KB', 'owner=' + (sanitizeOwner(owner) || '(本机)'));
    return { ok: true };
  } catch (e) {
    return { ok: false, err: e.message || '保存失败' };
  }
}

function clearCustomWallpaper(owner) {
  // 真删除：① 当前归属教师的图 ② 调用者本人的图 ③ 旧版无归属 custom.jpg ④ 旧版遗留的 original.*
  const dir = path.join(app.getPath('userData'), 'wallpaper');
  const targets = new Set();
  try {
    const activeOwner = sanitizeOwner((cfg && cfg.appearance && cfg.appearance.wallpaperOwner) || '');
    if (activeOwner) targets.add(customWallpaperFile(activeOwner));
    const o = sanitizeOwner(owner);
    if (o) targets.add(customWallpaperFile(o));
    targets.add(customWallpaperFile(''));          // 旧版 custom.jpg
    for (const name of ['original.jpeg', 'original.jpg', 'original.png']) {
      targets.add(path.join(dir, name));           // 旧版本地上传遗留
    }
  } catch (e) { /* ignore */ }
  let removed = 0;
  for (const f of targets) {
    try {
      if (fs.existsSync(f)) { fs.unlinkSync(f); removed++; }
    } catch (e) { log('wallpaper delete failed', f, e.message); }
  }
  wallpaperCustom = '';
  wallpaperThumb = '';
  if (cfg && cfg.appearance) {
    cfg.appearance.wallpaperThumb = '';
    cfg.appearance.wallpaperOwner = '';
  }
  if (removed) log('custom wallpaper deleted from disk:', removed, 'file(s)');
}

/* 浏览器控制台远程上传自定义壁纸：照片压缩后仍有一两百 KB 到几 MB，
   实时通道单条消息装不下 → 控制端分片发送，这里逐片收、收齐后拼回
   data URL 走 saveCustomWallpaper 落盘（与本机上传同一条保存路径）。 */
const wallUploads = new Map();
function wallUpChunk(sid, i, n, b) {
  try {
    if (!sid || typeof b !== 'string' || !b) return { ok: false, err: '分片内容为空' };
    const ni = Number(n), ii = Number(i);
    if (!Number.isInteger(ni) || ni < 1 || ni > 80) return { ok: false, err: '分片数不对' };
    if (!Number.isInteger(ii) || ii < 0 || ii >= ni) return { ok: false, err: '分片序号越界' };
    for (const [k, v] of wallUploads) if (Date.now() - v.ts > 600000) wallUploads.delete(k);
    let rec = wallUploads.get(sid);
    if (!rec) { rec = { n: ni, parts: new Array(ni).fill(''), got: 0, ts: Date.now() }; wallUploads.set(sid, rec); }
    if (rec.n !== ni) return { ok: false, err: '分片数和会话不一致，请重试' };
    if (!rec.parts[ii]) { rec.parts[ii] = b; rec.got++; }
    rec.ts = Date.now();
    return { ok: true, got: rec.got, n: rec.n };
  } catch (e) { return { ok: false, err: e.message || '接收失败' }; }
}
async function wallUpFinish(sid, n, thumb, owner) {
  try {
    const rec = wallUploads.get(sid);
    if (!rec) return { ok: false, err: '上传会话不存在（超时），请重试' };
    if (rec.got < rec.n) return { ok: false, err: '分片没收齐（' + rec.got + '/' + rec.n + '），请重试' };
    const dataUrl = 'data:image/jpeg;base64,' + rec.parts.join('');
    wallUploads.delete(sid);
    const r = saveCustomWallpaper(dataUrl, thumb, owner);
    if (!r.ok) return r;
    cfg.appearance.wallpaperImage = 'custom';
    await applyConfig();
    log('custom wallpaper <- remote ok');
    return { ok: true, config: cfg, info: appInfo() };
  } catch (e) { return { ok: false, err: e.message || '组装失败' }; }
}

// 把自定义背景图推给看板渲染进程（拿不到就说明当前没设自定义图）
function pushWallpaper() {
  if (!widget || widget.isDestroyed()) return;
  try { widget.webContents.send('ui:wallpaper', { custom: wallpaperCustom || '' }); } catch (e) { /* ignore */ }
}

function startWallpaperTick() {
  stopWallpaperTick();
  // 时钟/日期每分钟会变，20 秒巡检一次；内容没变时只是一次 40ms 的截图，开销可忽略
  // 每隔一次巡检顺带重扫一次桌面图标：图标被挪动 / 上次扫描失败时，避让能自动恢复
  let tickN = 0;
  wallTimer = setInterval(() => {
    if (quitting || !widget || widget.isDestroyed()) return;
    if (wallpaperMode()) {
      renderWallpaper('tick');
      if ((++tickN % 2) === 0) refreshIcons('tick');
    }
  }, 20000);
}

function stopWallpaperTick() {
  if (wallTimer) { clearInterval(wallTimer); wallTimer = null; }
}

/* ------------------------------------------------------------------ */
/* 考试模式                                                           */
/*  手机端「班级桌面管理 → 考试模式」点发布后，配置经 MQTT 推到本机：      */
/*  这里负责在电脑上弹出考试计时器网页（始终置顶，方便监考），            */
/*  点「结束考试」再把它关掉。桌面看板本身不受影响，继续显示常规内容。    */
/* ------------------------------------------------------------------ */

let examWin = null;
let examWinKey = '';
// 考试窗口只由「发布」动作触发：用签名(含 publishedAt)做边沿检测。
// 否则外观与行为里取消任意一个勾 → save() 下发 cfg → syncExamWindow 就会
// 把已经关掉的考试计时器重新弹出来。
let lastExamSig = null;
function examSig() {
  const ex = cfg && cfg.exam;
  if (!ex || !ex.enabled) return '';
  return examTimerUrl() + '|' + (ex.publishedAt || 0);
}

function examTimerUrl() {
  const ex = (cfg && cfg.exam) || {};
  const q = [];
  if (ex.school)  q.push('school='  + encodeURIComponent(ex.school));
  if (ex.subject) q.push('subject=' + encodeURIComponent(ex.subject));
  if (ex.start)   q.push('start='   + encodeURIComponent(ex.start));
  if (ex.end)     q.push('end='     + encodeURIComponent(ex.end));
  return 'https://wscls.cn/kaoshijishiqi.html' + (q.length ? '?' + q.join('&') : '');
}

function examLocalFile() {
  return path.join(__dirname, 'kaoshijishiqi.html');
}

function closeExamWindow() {
  if (examWin && !examWin.isDestroyed()) {
    try { examWin.destroy(); } catch (e) { /* ignore */ }
  }
  examWin = null;
  examWinKey = '';
}

function openExamWindow(reason) {
  const ex = cfg && cfg.exam;
  if (!ex || !ex.enabled) { closeExamWindow(); return false; }
  const url = examTimerUrl();
  if (examWin && !examWin.isDestroyed() && examWinKey === url) {
    // 同一场考试已经开着：只把它带到前台，不重复弹窗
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
      alwaysOnTop: true,      // 监考时压在其它窗口上面，随时能看到剩余时间
      skipTaskbar: false,
      resizable: true,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false
      }
    });
  } catch (e) {
    log('exam window create failed', e.message);
    return false;
  }
  examWin = win;
  examWinKey = url;
  try { win.setMenuBarVisibility(false); } catch (e) { /* ignore */ }
  win.loadURL(url).catch((e) => {
    log('exam window loadURL failed', e.message);
    // 线上打不开（教室电脑可能没有外网）→ 改用本机自带的计时器页面，参数照旧
    const local = examLocalFile();
    if (fs.existsSync(local)) {
      const i = url.indexOf('?');
      win.loadFile(local, i > 0 ? { query: url.slice(i + 1) } : undefined)
        .catch((e2) => log('exam window loadFile failed', e2.message));
    }
  });
  win.on('closed', () => { if (examWin === win) { examWin = null; examWinKey = ''; } });
  log('exam window opened', reason, url);
  return true;
}

// 配置应用后同步考试窗口：只在「发布状态真正发生变化」时才弹/关。
// 关键修复：外观与行为里取消任意一个勾都会 save() 下发 cfg，
// 旧逻辑每次 cfg.exam.enabled 为真就 openExamWindow，导致误弹考试窗口。
// 现在用 publishedAt 作为「这场考试的唯一标识」，只有换了新的一场才弹。
function syncExamWindow(reason) {
  const ex = cfg && cfg.exam;
  if (!ex || !ex.enabled) {
    lastExamSig = '';
    closeExamWindow();
    return;
  }
  const sig = examSig();
  if (lastExamSig === sig) return;  // 同一场考试：外观/倒计时等别处改配置一律不重弹
  lastExamSig = sig;                // 首次加载或发布了新一场 → 弹窗（openExamWindow 内部已去重）
  openExamWindow(reason);
}

// 图标位置变化后，只有在「贴左侧」时会影响窗口位置，需要重新贴合一次
function iconsChanged(prev, next) {
  if (!prev || !next) return false;
  return Math.abs((prev.right || 0) - (next.right || 0)) > 12 ||
         Math.abs((prev.gapX || 0) - (next.gapX || 0)) > 12;
}

function createWidget() {
  if (quitting) return;
  const b = widgetBounds();
  const wpMode = wallpaperMode();
  iconReembedBudget = 2;

  widget = new BrowserWindow({
    x: b.x,
    y: b.y,
    width: b.width,
    height: b.height,
    useContentSize: wpMode,   // 壁纸模式必须拿到精确的 1920x1080，否则会被工作区裁掉任务栏高度
    frame: false,
    show: false,
    skipTaskbar: true,
    focusable: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    thickFrame: false,
    roundedCorners: false,
    backgroundColor: ['graphite', 'midnight', 'forest', 'cocoa'].includes(cfg.appearance.theme)
      ? '#15181d' : '#f6f4ef',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
      spellcheck: false,
      devTools: isDev
    }
  });

  widget.setMenuBarVisibility(false);
  if (wpMode) {
    // 隐藏窗口也要精确整屏，否则截图会少掉任务栏那一条
    try { widget.setContentSize(b.width, b.height); } catch (e) { /* ignore */ }
  }
  // 双模板：加载时通过查询参数告诉渲染进程用哪套（widget-boot.js 按它挑样式/脚本）
  widget.loadFile(path.join(__dirname, 'widget.html'), {
    query: { tpl: boardTemplate() }
  });

  widget.once('ready-to-show', () => {
    if (quitting || !widget) return;
    sendConfig();
    if (lastIcons) widget.webContents.send('ui:icons', lastIcons);
    pushWallpaper();

    if (wallpaperMode()) {
      // 壁纸模式：窗口永不显示，只用来离屏渲染
      startWallpaperTick();
      renderWallpaper('startup');
      refreshIcons('startup');
      return;
    }

    try { widget.showInactive(); } catch (e) { /* ignore */ }
    embed('startup');
    startEmbedWatch();
    refreshIcons('startup');
  });

  widget.on('closed', () => {
    widget = null;
    stopEmbedWatch();
    if (!quitting) {
      log('widget closed, recreating in 1.5s');
      setTimeout(() => { if (!quitting && !widget) createWidget(); }, 1500);
    }
  });

  // Win+D 会最小化所有窗口，看板需要自己回到桌面
  widget.on('minimize', () => {
    if (quitting) return;
    setTimeout(() => {
      if (!quitting && widget && !widget.isDestroyed()) {
        try { widget.restore(); } catch (e) { /* ignore */ }
        embed('restore');
      }
    }, 80);
  });

  widget.webContents.on('render-process-gone', (_e, d) => {
    log('renderer gone:', d && d.reason);
    if (!quitting) setTimeout(() => { if (widget && !widget.isDestroyed()) widget.reload(); }, 800);
  });
}

// 配置变化 → 同时通知桌面看板和所有打开的控制台网页
function sendConfig() {
  if (widget && !widget.isDestroyed()) widget.webContents.send('cfg:update', cfg);
  push('config', cfg);
}

function push(event, payload) {
  if (web) web.push(event, payload);
}

/* ------------------------------------------------------------------ */
/* 嵌入桌面壁纸层                                                      */
/* ------------------------------------------------------------------ */

function embed(reason) {
  return new Promise((resolve) => {
    if (quitting || !widget || widget.isDestroyed() || embedBusy) return resolve(false);
    if (!fs.existsSync(EMBED_PS)) {
      log('embed script missing:', EMBED_PS);
      return resolve(false);
    }
    let hwnd = '';
    try {
      const buf = widget.getNativeWindowHandle();
      hwnd = buf.length >= 8 ? buf.readBigUInt64LE(0).toString() : String(buf.readUInt32LE(0));
    } catch (e) {
      log('getNativeWindowHandle failed', e.message);
      return resolve(false);
    }

    const b = widgetBounds();
    const args = [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
      '-WindowStyle', 'Hidden', '-File', EMBED_PS,
      '-Hwnd', hwnd,
      '-X', String(b.x), '-Y', String(b.y),
      '-WinW', String(b.width), '-WinH', String(b.height),
      '-ClickThrough', cfg.appearance.clickThrough ? '1' : '0'
    ];

    embedBusy = true;
    const ps = spawn(PS_EXE, args, { windowsHide: true });
    let out = '';
    let err = '';
    ps.stdout.on('data', (d) => { out += d.toString(); });
    ps.stderr.on('data', (d) => { err += d.toString(); });

    const done = (code) => {
      embedBusy = false;
      let res = null;
      const line = out.trim().split(/\r?\n/).filter(Boolean).pop();
      try { res = JSON.parse(line); } catch (e) { res = null; }
      const ok = !!(res && res.ok);
      lastEmbedOk = ok;
      lastEmbedMode = (res && res.mode) || lastEmbedMode;
      log(`embed[${reason}] code=${code} ok=${ok}`, JSON.stringify(res || {}).slice(0, 900), err ? ('ERR ' + err.trim().slice(0, 300)) : '');
      if (ok && res.mode === 'overlay' && res.desktop) {
        ensureKeeper(String(res.hwnd || hwnd), String(res.desktop));
        scheduleOverlayRetry();
      } else {
        stopKeeper();
        cancelOverlayRetry();
      }
      if (ok && widget && !widget.isDestroyed()) {
        widget.webContents.send('ui:mode', res.mode || '');
        if (lastIcons) widget.webContents.send('ui:icons', lastIcons);
      }
      if (ok) push('mode', res.mode || '');
      push('info', appInfo());
      if (!ok) fallbackMode();
      resolve(ok);
    };

    ps.on('error', (e) => { embedBusy = false; log('embed spawn error', e.message); fallbackMode(); resolve(false); });
    ps.on('close', done);
  });
}

// 嵌入失败时的兜底：退化为普通窗口，至少用户能看到并能找到它
function fallbackMode() {
  if (!widget || widget.isDestroyed()) return;
  try {
    widget.setSkipTaskbar(false);
    widget.setFocusable(true);
    const b = widgetBounds();
    widget.setBounds(b);
    widget.showInactive();
    log('fallback mode: normal window');
  } catch (e) {
    log('fallback failed', e.message);
  }
}

function startEmbedWatch() {
  stopEmbedWatch();
  // 40 秒巡检一次：显示器缩放变化、分辨率变化、explorer 异常后自动重新贴合
  embedTimer = setInterval(() => {
    if (quitting || !widget || widget.isDestroyed()) return;
    embed('watchdog');
  }, 40000);
}

function stopEmbedWatch() {
  if (embedTimer) { clearInterval(embedTimer); embedTimer = null; }
}

/* overlay 是兜底（会盖住图标，只是鼠标穿透），所以一旦进入 overlay
   就快速重试贴合壁纸层，2.5 秒一次，最多重试 3 分钟，贴上即停。 */
let overlayTimer = null;
let overlayTries = 0;

function scheduleOverlayRetry() {
  if (quitting) return;
  if (overlayTries >= 72) { log('overlay retry gave up'); return; }
  overlayTries++;
  cancelOverlayRetry();
  overlayTimer = setTimeout(() => {
    overlayTimer = null;
    if (quitting || !widget || widget.isDestroyed()) return;
    embed('overlay-retry');
  }, 2500);
}

function cancelOverlayRetry() {
  overlayTries = 0;
  if (overlayTimer) { clearTimeout(overlayTimer); overlayTimer = null; }
}

/* ---- 层级守护进程：保证「显示桌面」后看板仍浮在桌面之上 ---- */
let keeper = null;
let keeperKey = '';

function stopKeeper() {
  if (keeper) {
    try { keeper.kill(); } catch (e) { /* ignore */ }
    keeper = null;
  }
  keeperKey = '';
}

function ensureKeeper(hwnd, desktop) {
  const key = hwnd + ':' + desktop;
  if (keeper && keeperKey === key) return;
  stopKeeper();
  if (!fs.existsSync(KEEP_PS)) return;
  keeperKey = key;
  const proc = spawn(PS_EXE, [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
    '-WindowStyle', 'Hidden', '-File', KEEP_PS,
    '-Hwnd', hwnd, '-Desktop', desktop
  ], { windowsHide: true });
  keeper = proc;
  proc.on('exit', (code) => {
    if (keeper === proc) { keeper = null; keeperKey = ''; }
    log('keeper exited', code);
  });
  log('keeper started', key);
}

/* ------------------------------------------------------------------ */
/* 桌面图标识别（常驻小进程，冷启动一次、之后每次几十毫秒）            */
/* ------------------------------------------------------------------ */

let iconAgent = null;
let iconAgentBuf = '';
let iconPending = [];
let iconCacheFile = null;
let iconBusy = false;
let iconAgain = false;
let iconRetryTimer = null;

function startIconAgent() {
  if (isQuitting() || iconAgent) return;
  if (!fs.existsSync(ICONS_PS)) { log('icons script missing:', ICONS_PS); return; }
  try {
    iconAgent = spawn(PS_EXE, [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
      '-WindowStyle', 'Hidden', '-File', ICONS_PS, '-Serve'
    ], { windowsHide: true });
  } catch (e) {
    log('icon agent spawn failed', e.message);
    iconAgent = null;
    return;
  }
  iconAgent.stdout.setEncoding('utf8');
  iconAgent.stdout.on('data', (chunk) => {
    iconAgentBuf += chunk;
    let nl;
    while ((nl = iconAgentBuf.indexOf('\n')) >= 0) {
      const line = iconAgentBuf.slice(0, nl).trim();
      iconAgentBuf = iconAgentBuf.slice(nl + 1);
      if (!line || line[0] !== '{') continue;
      let obj = null;
      try { obj = JSON.parse(line); } catch (e) { continue; }
      if (obj.ready) continue;
      const cb = iconPending.shift();
      if (cb) cb(obj);
    }
  });
  iconAgent.on('exit', (code) => {
    log('icon agent exited', code);
    iconAgent = null;
    iconAgentBuf = '';
    const pend = iconPending;
    iconPending = [];
    for (const cb of pend) cb(null);
  });
  iconAgent.on('error', (e) => { log('icon agent error', e.message); });
  log('icon agent started');
}

function stopIconAgent() {
  if (!iconAgent) return;
  try { iconAgent.stdin.write('quit\n'); } catch (e) { /* ignore */ }
  try { iconAgent.kill(); } catch (e) { /* ignore */ }
  iconAgent = null;
}

function isQuitting() { return quitting; }

// 请求一次识别；超时或失败就退回缓存值，绝不让界面等
function scanIcons(reason, timeoutMs) {
  return new Promise((resolve) => {
    const cached = lastIcons || loadIconCache();
    if (!iconAgent) {
      resolve(cached);
      startIconAgent();
      // 起进程后补一次，第一次可能赶不上首帧
      setTimeout(() => { if (iconAgent && !isQuitting()) scanIcons('warm'); }, 900);
      return;
    }
    let settled = false;
    const t = setTimeout(() => {
      if (settled) return;
      settled = true;
      log('icons timeout', reason);
      resolve(cached);
    }, timeoutMs || 1600);

    iconPending.push((obj) => {
      if (settled) return;
      settled = true;
      clearTimeout(t);
      if (!obj || obj.ok === false) {
        log('icons failed', reason, obj && obj.error ? obj.error : '');
        resolve(cached);
        return;
      }
      resolve(obj);
    });

    try { iconAgent.stdin.write('scan\n'); }
    catch (e) {
      if (settled) return;
      settled = true;
      clearTimeout(t);
      resolve(cached);
    }
  });
}

function iconCachePath() {
  if (!iconCacheFile) iconCacheFile = path.join(app.getPath('userData'), 'icons-cache.json');
  return iconCacheFile;
}

// 向图标代理发一条命令（arrange/restore）并等回复
function iconCommand(cmd, timeoutMs) {
  return new Promise((resolve) => {
    if (!iconAgent) {
      startIconAgent();
      if (!iconAgent) return resolve(null);
    }
    let settled = false;
    const t = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(null);
    }, timeoutMs || 15000);
    iconPending.push((obj) => {
      if (settled) return;
      settled = true;
      clearTimeout(t);
      resolve(obj);
    });
    try {
      iconAgent.stdin.write(cmd + '\n');
    } catch (e) {
      if (settled) return;
      settled = true;
      clearTimeout(t);
      resolve(null);
    }
  });
}

// 整理桌面图标到屏幕左侧（先备份原位置），内容从此有整片右侧空白可用
async function arrangeIcons() {
  const r = await iconCommand('arrange', 20000);
  if (!r || r.ok === false) {
    log('arrange icons failed', r && r.error ? r.error : 'no-response');
    return { ok: false, err: (r && r.error) || '整理失败' };
  }
  log('arrange icons ok', r.arranged);
  await refreshIcons('arrange');
  return { ok: true, arranged: r.arranged || 0 };
}

// 还原上一次整理前的图标位置
async function restoreIcons() {
  const r = await iconCommand('restore', 20000);
  if (!r || r.ok === false) {
    const err = (r && r.error) || '还原失败';
    log('restore icons failed', err);
    return { ok: false, err: err === 'no-backup' ? '没有可还原的备份' : err };
  }
  log('restore icons ok', r.restored);
  await refreshIcons('restore');
  return { ok: true, restored: r.restored || 0 };
}

function loadIconCache() {
  try {
    const d = screen.getPrimaryDisplay();
    const raw = JSON.parse(fs.readFileSync(iconCachePath(), 'utf8'));
    if (!raw || !raw.icons) return null;
    // 分辨率 / 缩放变了就当缓存失效
    if (raw.sig !== displaySig(d)) return null;
    return raw.icons;
  } catch (e) {
    return null;
  }
}

function saveIconCache(info) {
  if (!info) return;
  try {
    const d = screen.getPrimaryDisplay();
    fs.writeFileSync(iconCachePath(), JSON.stringify({ sig: displaySig(d), icons: info, ts: Date.now() }), 'utf8');
  } catch (e) { /* ignore */ }
}

function displaySig(d) {
  return `${d.bounds.width}x${d.bounds.height}@${d.scaleFactor}`;
}

// 识别 → 记录 → 通知看板重排 → 需要时重新贴合（左侧栏模式）
async function refreshIcons(reason) {
  if (isQuitting()) return null;
  if (iconBusy) { iconAgain = true; return lastIcons; }
  iconBusy = true;
  const t0 = Date.now();
  let info = null;
  try {
    info = await scanIcons(reason);
  } finally {
    iconBusy = false;
  }
  if (info) {
    const prev = lastIcons;
    lastIcons = info;
    saveIconCache(info);
    log(`icons[${reason}] ${Date.now() - t0}ms`, JSON.stringify(info));
    if (widget && !widget.isDestroyed()) widget.webContents.send('ui:icons', info);
    push('icons', info);
    push('info', appInfo());
    // 贴左侧的侧边栏模式，图标位置变了要重新贴一次
    if (prev && iconReembedBudget > 0 && cfg && cfg.appearance.layout !== 'full' &&
        cfg.appearance.side === 'left' && avoidIcons() && iconsChanged(prev, info)) {
      iconReembedBudget--;
      embed('icons');
    }
    // 整屏壁纸模式：图标位置一变就得立刻重画，否则壁纸上的内容会停在旧位置、
    // 和挪过的图标叠在一起（原来只能等 40 秒的巡检，看起来就像"避让经常失效"）。
    if (prev && wallpaperMode() && avoidIcons() && iconsChanged(prev, info)) {
      clearTimeout(iconRepaintTimer);
      iconRepaintTimer = setTimeout(() => {
        iconRepaintTimer = null;
        renderWallpaper('icons-moved');
      }, 700);
    }
  } else {
    // 扫描失败（代理冷启动/超时）：3 秒后自动补扫，直到扫到为止。
    // 以前失败就到此为止，看板永远拿不到图标位置，避让会一直失效。
    if (!iconRetryTimer && !isQuitting()) {
      iconRetryTimer = setTimeout(() => {
        iconRetryTimer = null;
        refreshIcons('retry');
      }, 3000);
    }
  }
  if (iconAgain) {
    iconAgain = false;
    setTimeout(() => refreshIcons('again'), 400);
  }
  return lastIcons;
}

/* ------------------------------------------------------------------ */
/* 网页控制台                                                          */
/*                                                                     */
/* 桌面端不开任何窗口：程序启动即直接铺到壁纸层，所有内容编辑都在        */
/* http://127.0.0.1:<port>/ 这个网页里完成，保存后通过 IPC/SSE 立刻同步 */
/* ------------------------------------------------------------------ */

const EDITOR_TABS = ['basic', 'timetable', 'duty', 'notices', 'special', 'look', 'about'];

function appInfo() {
  return {
    version: app.getVersion(),
    userData: app.getPath('userData'),
    configPath: cfgFile,
    embedOk: lastEmbedOk,
    embedMode: lastEmbedMode,
    icons: lastIcons,
    debug: debugOverlay,
    webUrl: webUrl,
    // 显示方式：wallpaper=整屏壁纸（推荐）/ column=侧边栏窗口
    display: wallpaperMode() ? 'wallpaper' : 'column',
    autoStart: cfg.autoStart !== false,
    wallpaperThumb: wallpaperThumb,
    wallpaperOwner: (cfg && cfg.appearance && cfg.appearance.wallpaperOwner) || '',
    webPort: web ? web.port : 0,
    webClients: web ? web.clients : 0,
    code: machine.code,
    codeSource: machine.source,
    sync: syncStatus()
  };
}

// 网页保存 → 合并 → 写盘 → 通知看板重绘；返回最新配置给网页
// 注意：不能 merge 进旧配置，否则用户在网页里删掉的条目会「复活」
/* ==========================================================================
  ★受控网页窗口：控制台「08 传输网址」发来的网址
    渲染一律走"系统已安装的浏览器"，不再用 Electron 内置内核（内置内核写白板/跑游戏都卡）。
    · 有 Microsoft Edge → Edge 应用窗口（--app=），最流畅，独立进程、记 PID 可远程关。
    · 没有 Edge → 解析本机【默认浏览器】（注册表 UserChoice；查不到再扫描常见浏览器），
      用同一个"独立配置 + 应用窗口"方式启动，得到独立进程，照样能用手机关掉。
      Chromium 系（Chrome/360/QQ/搜狗/Brave…）走 --app=；Firefox 走 -new-window -profile -no-remote。
    · 极端情况一台浏览器都找不到 → 才回退内置 BrowserWindow（保底，仍可远程关闭、带反节流）。
    ★绝不使用 shell.openExternal()：它是在用户已开的浏览器里开标签页，共享主进程，无法单独关闭。
    三条路径都维持同一套 popupList / popupClose / popupCloseAll 协议，控制端无需改动。
    机器码 / 托盘 / 看板 / 壁纸 / 考试模式等旧版行为全部原样保留。
  ========================================================================== */
const popups = new Map();          // id -> rec（system 进程 或 builtin 窗口）
let popupSeq = 0;

function normalizeUrl(u) {
  const s = String(u || '').trim();
  return /^https?:\/\//i.test(s) ? s : '';
}

/* 常见浏览器安装路径（按优先级）。Edge 排第一，其余是"没 Edge 时的候选"。 */
const BROWSER_CANDIDATES = [
  { name: 'Edge',    engine: 'chromium', paths: [
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe' ] },
  { name: 'Chrome',  engine: 'chromium', paths: [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      '${LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe' ] },
  { name: '360极速', engine: 'chromium', paths: [
      'C:\\Program Files (x86)\\360\\360Chrome\\Chrome\\Application\\360chrome.exe',
      'C:\\Program Files\\360\\360Chrome\\Chrome\\Application\\360chrome.exe' ] },
  { name: '360安全', engine: 'chromium', paths: [
      'C:\\Program Files (x86)\\360\\360se6\\Application\\360se.exe',
      'C:\\Program Files\\360\\360se6\\Application\\360se.exe' ] },
  { name: 'QQ浏览器', engine: 'chromium', paths: [
      'C:\\Program Files (x86)\\Tencent\\QQBrowser\\QQBrowser.exe',
      'C:\\Program Files\\Tencent\\QQBrowser\\QQBrowser.exe' ] },
  { name: '搜狗浏览器', engine: 'chromium', paths: [
      'C:\\Program Files (x86)\\Sogou\\SogouExplorer\\SogouExplorer.exe',
      'C:\\Program Files\\Sogou\\SogouExplorer\\SogouExplorer.exe' ] },
  { name: 'Brave',   engine: 'chromium', paths: [
      'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
      '${LOCALAPPDATA}\\BraveSoftware\\Brave-Browser\\Application\\brave.exe' ] },
  { name: 'Firefox', engine: 'firefox', paths: [
      'C:\\Program Files\\Mozilla Firefox\\firefox.exe',
      'C:\\Program Files (x86)\\Mozilla Firefox\\firefox.exe' ] }
];

function expandPath(p) {
  return String(p || '').replace(/\$\{LOCALAPPDATA\}/gi, process.env.LOCALAPPDATA || '');
}

function exeExists(p) {
  try { return !!p && fs.existsSync(p) && fs.statSync(p).isFile(); } catch (e) { return false; }
}

/* Edge 单独找（最高优先级，保持原行为） */
function findEdgeBrowser() {
  const edge = BROWSER_CANDIDATES.find((b) => b.name === 'Edge');
  for (const raw of edge.paths) { const p = expandPath(raw); if (exeExists(p)) return p; }
  return '';
}

/* 用 reg.exe 读注册表某个键值；读不到返回 '' */
function regQuery(path, valueName) {
  try {
    const args = ['query', path];
    if (valueName) args.push('/v', valueName); else args.push('/ve');
    const r = spawnSync('reg', args, { encoding: 'utf8', windowsHide: true, timeout: 5000 });
    if (!r || r.status !== 0 || !r.stdout) return '';
    return String(r.stdout);
  } catch (e) { return ''; }
}

/* 从 "...\open\command" 的默认值里剥出 exe 路径（去掉引号与后面的参数） */
function exeFromCommand(cmd) {
  const s = String(cmd || '').trim();
  if (!s) return '';
  const m = s.match(/^"([^"]+\.exe)"/i) || s.match(/^(\S+\.exe)/i);
  return m ? m[1] : '';
}

/* 解析本机默认浏览器：UserChoice → ProgId → shell\open\command；失败再扫描安装路径 */
function resolveDefaultBrowser() {
  const choices = [
    'HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\http\\UserChoice',
    'HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\https\\UserChoice'
  ];
  for (const key of choices) {
    const out = regQuery(key, 'ProgId');
    const pm = out.match(/ProgId\s+REG_SZ\s+(\S+)/i);
    if (!pm) continue;
    const progId = pm[1].trim();
    for (const root of ['HKCR', 'HKCU\\Software\\Classes', 'HKLM\\Software\\Classes']) {
      const co = regQuery(root + '\\' + progId + '\\shell\\open\\command', '');
      // 默认键不同系统显示不同，抓第一处 .exe
      const em = co.match(/"([^"]+\.exe)"/i) || co.match(/(\S+\.exe)/i);
      if (!em) continue;
      const exe = em[1];
      if (!exeExists(exe)) continue;
      const lower = exe.toLowerCase();
      const engine = /firefox/.test(lower) ? 'firefox' : 'chromium';
      return { name: progId, exe: exe, engine: engine };
    }
  }
  // 兜底：扫描常见安装路径（按优先级，跳过 Edge 因为前面已单独判断过）
  for (const b of BROWSER_CANDIDATES) {
    if (b.name === 'Edge') continue;
    for (const raw of b.paths) {
      const p = expandPath(raw);
      if (exeExists(p)) return { name: b.name, exe: p, engine: b.engine };
    }
  }
  return null;
}

/* 启动参数：Chromium 系用 --app= 应用窗口；Firefox 用 -new-window + 独立 profile */
function browserLaunchArgs(browser, url, profile) {
  if (browser.engine === 'firefox') {
    return ['-new-window', url, '-profile', profile, '-no-remote'];
  }
  return [
    '--app=' + url,
    '--user-data-dir=' + profile,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1100,760',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--disable-features=CalculateNativeWinOcclusion'
  ];
}

function isPidAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);   // 只探测，不发送信号
    return true;
  } catch (e) { return false; }
}

/* 一条 popup 记录是否还活着：system 看进程，builtin 看窗口 */
function popupAlive(rec) {
  if (!rec) return false;
  if (rec.mode === 'builtin') return !!(rec.win && !rec.win.isDestroyed());
  return isPidAlive(rec.pid);
}

function popupListData() {
  const out = [];
  for (const [id, rec] of popups) {
    if (!popupAlive(rec)) { popups.delete(id); continue; }
    out.push({
      id: id,
      url: rec.url || '',
      title: rec.title || rec.url || '网页',
      openedAt: rec.openedAt || 0,
      alive: true
    });
  }
  return out;
}

function publishPopupList() {
  if (sync && typeof sync.popupList === 'function') {
    try { sync.popupList(); } catch (e) { /* ignore */ }
  }
}

function openPopup(url, title) {
  const u = normalizeUrl(url);
  if (!u) return { ok: false, err: '只支持 http / https 网址' };
  const id = 'p' + (++popupSeq) + '_' + Math.random().toString(16).slice(2, 6);
  const safeTitle = String(title || '') || u;

  /* ---- 选浏览器：Edge 优先；没有 Edge 就用本机默认浏览器；再没有才内置窗口 ---- */
  const edgeExe = findEdgeBrowser();
  const browser = edgeExe
    ? { name: 'Edge', exe: edgeExe, engine: 'chromium' }
    : resolveDefaultBrowser();

  if (browser && browser.exe) {
    // 独立 user-data-dir/profile：让这个窗口成为独立进程，关它不会误伤老师自己的浏览器窗口
    const profile = path.join(app.getPath('userData'), 'popups', id);
    try { fs.mkdirSync(profile, { recursive: true }); } catch (e) {}
    const args = browserLaunchArgs(browser, u, profile);
    let proc;
    try {
      proc = spawn(browser.exe, args, { windowsHide: false, detached: false });
    } catch (e) {
      log('launch browser failed, fallback builtin', browser.name, (e && e.message));
      // 启动失败 → 落到下面的内置窗口兜底
    }
    if (proc && proc.pid) {
      const rec = {
        id: id, mode: 'system', pid: proc.pid, proc: proc, url: u,
        title: safeTitle, openedAt: Date.now(), profile: profile, browser: browser.name
      };
      popups.set(id, rec);
      proc.on('exit', () => { popups.delete(id); publishPopupList(); });
      proc.on('error', () => { popups.delete(id); publishPopupList(); });
      publishPopupList();
      log('open system browser app window', id, u, browser.name, 'pid=' + proc.pid);
      return { ok: true, id: id, url: u, browser: true, browserName: browser.name };
    }
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
  }

  /* ---- 最后兜底：一台浏览器都找不到 → 内置 BrowserWindow（可远程关、带反节流） ---- */
  try {
    const win = new BrowserWindow({
      width: 1100,
      height: 760,
      minWidth: 480,
      minHeight: 360,
      title: safeTitle,
      icon: ICON,
      backgroundColor: '#ffffff',
      show: true,
      autoHideMenuBar: true,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        backgroundThrottling: false,     // 窗口失焦/被遮挡时仍保持满帧
        spellcheck: false,
        devTools: isDev
      }
    });
    try { win.setMenuBarVisibility(false); } catch (e) {}
    try { win.webContents.setBackgroundThrottling(false); } catch (e) {}
    const rec = {
      id: id, mode: 'builtin', win: win, url: u,
      title: safeTitle, openedAt: Date.now()
    };
    popups.set(id, rec);
    win.on('closed', () => {
      if (popups.get(id) === rec) popups.delete(id);
      publishPopupList();
    });
    win.loadURL(u);
    publishPopupList();
    log('open builtin window (no system browser found)', id, u);
    return { ok: true, id: id, url: u, builtin: true };
  } catch (e) {
    return { ok: false, err: (e && e.message) || '打开窗口失败' };
  }
}

/* 关闭一条受控网页记录：system 杀进程；builtin 销毁窗口。三条路都支持手机端远程关。 */
function closePopupRecord(rec) {
  if (!rec) return false;
  if (rec.mode === 'builtin') {
    try {
      if (rec.win && !rec.win.isDestroyed()) rec.win.destroy();
    } catch (e) { /* ignore */ }
    return true;
  }
  // /T 连同子进程一起结束，避免浏览器留下后台进程
  try { spawnSync('taskkill', ['/PID', String(rec.pid), '/T', '/F'], { windowsHide: true, timeout: 8000 }); }
  catch (e) { /* ignore */ }
  // 清掉这个窗口专用的临时 profile
  try { if (rec.profile) fs.rmSync(rec.profile, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  return true;
}

function closePopup(id) {
  const key = String(id || '');
  const rec = popups.get(key);
  if (!rec) { publishPopupList(); return false; }
  closePopupRecord(rec);
  popups.delete(key);
  publishPopupList();
  return true;
}

function closeAllPopups() {
  let n = 0;
  for (const [id, rec] of popups) {
    closePopupRecord(rec);
    n++;
  }
  popups.clear();
  publishPopupList();
  return n;
}

/* 程序退出时把打开的网页窗口一并收掉，别留在桌面上 */
function closeAllPopupsOnQuit() {
  try { for (const [, rec] of popups) closePopupRecord(rec); } catch (e) {}
  popups.clear();
}

/* ==========================================================================
  ★控制电脑：远程关机 / 重启 + 一键打开教学软件
    · 关机/重启一律带延迟倒计时（默认 60 秒，可取消），避免误操作把上课中的电脑关掉；
      执行前在教室大屏上弹一条醒目提示，老师能当场看到并取消。
    · 一键开软件走「白名单 + 本机存在检测」：只允许下面登记的 exe，
      绝不执行控制端传来的任意命令，防止连接码被人拿来乱装东西。
  ========================================================================== */

/* 常用 Windows 工具（系统 PATH 里有，直接按名字启动即可） */
const SYSTEM_APPS = [
  { key: 'notepad',  name: '记事本',     exe: 'notepad.exe' },
  { key: 'calc',     name: '计算器',     exe: 'calc.exe' },
  { key: 'mspaint',  name: '画图',       exe: 'mspaint.exe' },
  { key: 'osk',      name: '屏幕键盘',   exe: 'osk.exe' },
  { key: 'explorer', name: '文件资源管理器', exe: 'explorer.exe' }
];

/* 常见教学软件：命中即出现在手机端列表里；没装的不显示 */
const TEACH_APPS = [
  { key: 'seewo',    name: '希沃白板',   paths: [
      'C:\\Program Files (x86)\\Seewo\\EasiNote\\EasiNote.exe',
      'C:\\Program Files\\Seewo\\EasiNote\\EasiNote.exe' ] },
  { key: 'hitevision', name: '鸿合白板', paths: [
      'C:\\Program Files (x86)\\HiteVision\\WebViewboard\\WebViewboard.exe',
      'C:\\Program Files\\HiteVision\\WebViewboard\\WebViewboard.exe' ] },
  { key: 'geogebra', name: 'GeoGebra',   paths: [
      'C:\\Program Files\\GeoGebra\\GeoGebra\\GeoGebra.exe',
      '${LOCALAPPDATA}\\Programs\\GeoGebra\\GeoGebra\\GeoGebra.exe' ] },
  { key: 'sketchpad', name: '几何画板',  paths: [
      'C:\\Program Files (x86)\\几何画板\\Sketchpad.exe',
      'C:\\Program Files\\几何画板\\Sketchpad.exe' ] },
  { key: 'wps',      name: 'WPS Office', paths: [
      'C:\\Program Files (x86)\\Kingsoft\\WPS Office\\ksolaunch.exe',
      'C:\\Program Files\\Kingsoft\\WPS Office\\ksolaunch.exe' ] },
  { key: 'office',   name: 'Office',     paths: [
      'C:\\Program Files (x86)\\Microsoft Office\\root\\Office16\\POWERPNT.EXE',
      'C:\\Program Files\\Microsoft Office\\root\\Office16\\POWERPNT.EXE' ] }
];

function appExePath(app) {
  if (app.exe) return app.exe;   // 系统工具：按名字在 PATH 里找
  for (const raw of app.paths) {
    const p = expandPath(raw);
    if (exeExists(p)) return p;
  }
  return '';
}

/* 列出本机可一键打开的软件（给手机端显示，未安装的不出现） */
function listApps() {
  const out = [];
  for (const a of SYSTEM_APPS) out.push({ key: a.key, name: a.name, available: true });
  for (const a of TEACH_APPS) {
    if (appExePath(a)) out.push({ key: a.key, name: a.name, available: true });
  }
  return out;
}

function findApp(key) {
  const k = String(key || '');
  return SYSTEM_APPS.concat(TEACH_APPS).find((a) => a.key === k) || null;
}

/* 一键打开：只允许白名单 key；返回是否也已纳入受控窗口（能远程关） */
function openApp(key) {
  const app = findApp(key);
  if (!app) return { ok: false, err: '未知的软件，请升级教室端或改用传输网址' };
  const exe = appExePath(app);
  if (!exe) return { ok: false, err: '这台电脑没有安装「' + app.name + '」' };
  let proc;
  try {
    proc = spawn(exe, [], { windowsHide: false, detached: false, shell: false });
  } catch (e) {
    return { ok: false, err: (e && e.message) || '启动失败' };
  }
  log('open app', app.name, exe, 'pid=' + proc.pid);
  return { ok: true, name: app.name, pid: proc.pid || 0 };
}

/* 关闭用一键开软件打开的进程（按 pid，带子进程） */
function closeAppByPid(pid) {
  if (!pid) return false;
  try { spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, timeout: 8000 }); }
  catch (e) { /* ignore */ }
  return true;
}

/* 关机 / 重启：delaySec 后执行，期间可用 shutdown /a 取消 */
function powerAction(action, delaySec) {
  const act = String(action || '');
  if (act !== 'shutdown' && act !== 'restart') return { ok: false, err: '不支持的操作' };
  let delay = parseInt(delaySec, 10);
  if (!isFinite(delay) || delay < 0) delay = 60;
  if (delay > 3600) delay = 3600;
  const flag = act === 'shutdown' ? '/s' : '/r';
  const note = act === 'shutdown' ? '关机' : '重启';
  try {
    // /t 延迟秒数 → 留时间取消；/c 是显示在倒计时对话框上的说明
    const r = spawnSync('shutdown.exe', [flag, '/t', String(delay), '/c', '班级桌面管理：' + note + '（可用手机取消）'],
      { windowsHide: true, timeout: 8000, encoding: 'utf8' });
    const out = ((r && r.stdout) || '') + ((r && r.stderr) || '');
    // shutdown 返回码 1190 表示系统已有倒计时在进行中，先取消再重设也没意义，如实报出去
    if (r && r.status !== 0 && /1190|1192/i.test(out)) {
      return { ok: false, err: '系统已有倒计时任务，请先取消' };
    }
    log('power action', note, delay + 's');
    if (typeof announce === 'object' && announce.show) {
      try { announce.show('电脑将在 ' + delay + ' 秒后' + note + '，可在手机上取消', 8000, (cfg && cfg.appearance && cfg.appearance.accent) || '#2f6d8f'); }
      catch (e) { /* ignore */ }
    }
    return { ok: true, action: act, delay: delay, at: Date.now() + delay * 1000 };
  } catch (e) {
    return { ok: false, err: (e && e.message) || '执行失败' };
  }
}

/* 取消系统关机/重启倒计时 */
function powerCancel() {
  try {
    const r = spawnSync('shutdown.exe', ['/a'], { windowsHide: true, timeout: 8000, encoding: 'utf8' });
    const out = ((r && r.stdout) || '') + ((r && r.stderr) || '');
    if (r && r.status !== 0 && /1191|无法取消|not.*cancel/i.test(out)) {
      return { ok: false, err: '当前没有正在倒计时的关机任务' };
    }
    log('power cancelled');
    return { ok: true };
  } catch (e) {
    return { ok: false, err: (e && e.message) || '取消失败' };
  }
}

async function applyIncoming(incoming) {
  const d = defaultConfig();
  const src = isPlainObject(incoming) ? incoming : {};
  // 按「星期 + 节次 + 科目」规范化后比较，避免仅顺序不同就被当成"老师改过课表"
  const ttKey = (t) => JSON.stringify(Object.keys(t || {}).sort().map((k) => [
    k, ((t[k] || []).slice().sort((a, b) => (a.p || 0) - (b.p || 0))).map((x) => (x.p || 0) + '|' + (x.s || ''))
  ]));
  const prevTT = ttKey(cfg && cfg.timetable);
  cfg = Object.assign({}, d, src);
  cfg.appearance = Object.assign({}, d.appearance, isPlainObject(src.appearance) ? src.appearance : {});
  // 老师通过连接码改过课表 → 打上"自定义"标记，以后再升级模板也不会把它盖掉
  if (ttKey(cfg.timetable) !== prevTT) {
    cfg.timetableCustomized = true;
    cfg.timetableVersion = Number(d.timetableVersion) || 0;
  }
  normalize(cfg);
  await applyConfig();
  return { ok: true, config: cfg, info: appInfo() };
}

async function resetAll() {
  log('reset all -> default config');
  const keepPort = cfg.webPort;
  const keepSync = cfg.sync;
  cfg = defaultConfig();
  cfg.webPort = keepPort;
  cfg.sync = keepSync;
  normalize(cfg);
  await applyConfig();
  return { ok: true, config: cfg, info: appInfo() };
}

/* ------------------------------------------------------------------ */
/* 远程控制通道（教室连接码 + MQTT）                                    */
/* ------------------------------------------------------------------ */

function initMachine() {
  const r = machineCode({ custom: cfg.sync.custom, locked: cfg.sync.locked });
  machine = { code: r.code, source: r.source };
  // 首次按硬件算出来 → 立刻落盘锁定：以后重装系统/换盘也不会突然变码
  if (r.source === 'hardware') {
    cfg.sync.locked = r.code;
    saveConfig();
  }
  log('machine code', r.code, 'source', r.source, r.parts ? JSON.stringify(r.parts) : '');
  return machine;
}

function syncStatus() {
  return sync ? sync.status() : { code: machine.code, connected: false, broker: '', error: '' };
}

function startSync() {
  if (!cfg.sync.enabled) { log('sync disabled'); return; }
  if (sync || !machine.code) return;
  sync = createSync({
    log,
    version: () => app.getVersion(),
    getCode: () => machine.code,
    getConfig: () => cfg,
    getInfo: () => appInfo(),
    scanIcons: () => refreshIcons('remote'),
    arrangeIcons: (v) => arrangeIcons(v),
    restoreIcons: () => restoreIcons(),
    applyRemote: (incoming) => applyRemote(incoming),
    resetRemote: () => resetRemote(),
    // 控制台「08 传输网址」用：弹窗打开网址（受控窗口，可远程关闭）
    openUrl: (url, title) => openPopup(url, title),
    popupList: () => popupListData(),
    popupClose: (id) => closePopup(id),
    popupCloseAll: () => closeAllPopups(),
    /* ---- 控制电脑：一键开软件 / 关机重启（延迟可取消） ---- */
    appList: () => listApps(),
    appOpen: (key) => openApp(key),
    appClose: (pid) => ({ ok: closeAppByPid(pid) }),
    power: (action, delay) => powerAction(action, delay),
    powerCancel: () => powerCancel(),
    shout: (text, ms, opts) => announce.show(text, ms, cfg.appearance.accent, Object.assign({ voice: cfg.sync.voice !== false, rate: cfg.sync.voiceRate }, opts || {})),
    shoutVoice: (audio, dur) => announce.showVoice(audio, dur, cfg.appearance.accent),
    shoutHide: () => announce.hide(),
    /* ---- 浏览器控制台远程上传自定义壁纸：分片接收 + 组装落盘 ---- */
    wallUp: (sid, i, n, b) => wallUpChunk(sid, i, n, b),
    wallUpEnd: (sid, n, thumb) => wallUpFinish(sid, n, thumb),
    wallClear: async (owner) => {
      clearCustomWallpaper(owner);
      if (cfg.appearance.wallpaperImage === 'custom') {
        cfg.appearance.wallpaperImage = '';
        await applyConfig();
      }
      return { ok: true, config: cfg, info: appInfo() };
    },
    /* ---- 留言：班主任端通过这条通道取历史 / 回话 / 删除 ---- */
    chatGet: () => {
      const store = getChatStore();
      return {
        messages: store ? store.list() : [],
        unread: store ? store.unread('teacher') : 0,
        className: (cfg && cfg.className) || '',
        school: (cfg && cfg.school) || ''
      };
    },
    chatAppend: (msg) => {
      const store = getChatStore();
      if (!store) throw new Error('本机还没有连接码，无法接收留言');
      const m = Object.assign({}, msg);
      if (!m.id) m.id = newChatId();
      if (!m.ts) m.ts = Date.now();
      const saved = store.append(m);
      notifyChat('teacher');
      notifyTeacherMessage(saved);
      return saved;
    },
    chatMarkRead: (who) => {
      const store = getChatStore();
      if (store) store.markRead(who || 'teacher');
      notifyChat('');
    },
    chatClear: () => {
      const store = getChatStore();
      if (store) store.clear();
      notifyChat('clear');
      log('chat cleared');
    },
    onChatNew: (msg) => {
      const store = getChatStore();
      if (!store || !msg) return;
      const saved = store.append(msg);
      if (saved) {
        notifyChat('teacher');
        notifyTeacherMessage(saved);
      }
    },
    onChatClear: () => {
      const store = getChatStore();
      if (store) store.clear();
      notifyChat('clear');
    },
    onChange: () => { push('sync', syncStatus()); }
  });
  sync.start();
}

// 控制端推来的配置：整份替换（删掉的条目不会复活），但本机身份类字段保留
async function applyRemote(incoming) {
  if (!cfg.sync.remoteEdit) throw new Error('本机已禁止远程修改');
  const keepSync = cfg.sync;
  const keepPort = cfg.webPort;
  const d = defaultConfig();
  const src = isPlainObject(incoming) ? incoming : {};
  cfg = Object.assign({}, d, src);
  cfg.appearance = Object.assign({}, d.appearance, isPlainObject(src.appearance) ? src.appearance : {});
  cfg.sync = keepSync;
  cfg.webPort = keepPort;
  normalize(cfg);
  await applyConfig();
  log('config applied from remote');
  return cfg;
}

async function resetRemote() {
  return resetAll();
}

// 控制码变了（自定义/重新生成）→ 换主题重连
function applyMachineCode() {
  initMachine();
  if (sync) sync.restart(machine.code);
  /* 连接码换了 → 留言文件也要跟着换 */
  chatStore = null;
  chatStoreCode = '';
  getChatStore();
  updateTrayChatBadge();
  buildTray();
  push('sync', syncStatus());
  return machine;
}

async function startWeb() {
  web = createWebServer({
    dir: __dirname,
    getConfig: () => cfg,
    applyConfig: applyIncoming,
    openUrl: (url, title) => openPopup(url, title),
    resetConfig: resetAll,
    getInfo: appInfo,
    scanIcons: () => refreshIcons('web'),
    arrangeIcons: () => arrangeIcons(),
    restoreIcons: () => restoreIcons(),
    getWallpaper: () => ({ custom: wallpaperCustom || '' }),
    saveWallpaper: async (payload) => {
      const d = payload || {};
      const r = saveCustomWallpaper(d.data, d.thumb);
      if (!r.ok) return r;
      cfg.appearance.wallpaperImage = 'custom';
      await applyConfig();
      return { ok: true, config: cfg, info: appInfo() };
    },
    clearWallpaper: async () => {
      clearCustomWallpaper();
      if (cfg.appearance.wallpaperImage === 'custom') {
        cfg.appearance.wallpaperImage = '';
        await applyConfig();
      }
      return { ok: true, config: cfg, info: appInfo() };
    },
    setAutoStart: async (on) => {
      cfg.autoStart = !!on;
      setLogin(cfg.autoStart);
      normalize(cfg);
      saveConfig();
      sendConfig();
      return { ok: true, autoStart: cfg.autoStart };
    },
    refresh: async () => { await embed('web'); return refreshIcons('web'); },
    openFolder: () => { shell.openPath(app.getPath('userData')); },
    shout: (text, ms, opts) => announce.show(text, ms, cfg.appearance.accent, Object.assign({ voice: cfg.sync.voice !== false, rate: cfg.sync.voiceRate }, opts || {})),
    shoutVoice: (audio, dur) => announce.showVoice(audio, dur, cfg.appearance.accent),
    shoutHide: () => announce.hide(),
    setCode: (v) => {
      const raw = String(v || '').trim();
      const c = normalizeCode(raw);
      if (raw && !c) return { ok: false, err: '连接码必须是 8 位数字' };
      cfg.sync.custom = c;
      if (!c) cfg.sync.locked = '';
      saveConfig();
      return { ok: true, code: applyMachineCode().code };
    },
    quit: () => { quitting = true; app.quit(); },
    log
  });
  const r = await web.start(cfg.webPort);
  if (!r) {
    web = null;
    log('web console unavailable');
    return;
  }
  webUrl = r.url;
  if (cfg.webPort !== r.port) { cfg.webPort = r.port; saveConfig(); }
  log('console url', webUrl);
  buildTray();
}

/* ------------------------------------------------------------------ */
/* 留言：学生 ↔ 班主任                                                  */
/*   存在本机 <userData>/chat-<连接码>.json，班主任通过控制台来取。      */
/* ------------------------------------------------------------------ */

function getChatStore() {
  if (!machine.code) return null;
  if (chatStore && chatStoreCode === machine.code) return chatStore;
  chatStore = createChatStore({ dir: app.getPath('userData'), code: machine.code, log });
  chatStore.load();
  chatStoreCode = machine.code;
  return chatStore;
}

function chatInfo() {
  return {
    code: machine.code,
    className: (cfg && cfg.className) || '',
    school: (cfg && cfg.school) || '',
    connected: !!(sync && sync.status().connected)
  };
}

/* 把最新状态推给学生留言窗口（没开就跳过） */
function notifyChat(reason) {
  const store = getChatStore();
  if (!store) return;
  if (chatWin && !chatWin.isDestroyed()) {
    try {
      chatWin.webContents.send('chat:update', {
        messages: store.list(),
        reason: reason || '',
        info: chatInfo()
      });
    } catch (e) { /* ignore */ }
  }
  updateTrayChatBadge();
}

/* 班主任来消息：桌面右上角弹「!」+ 提示音（学生正看着对话时不打扰） */
let lastToastId = '';
/* 提示音：主进程没有播放音频的 API，用一个隐藏的 1×1 窗口放（不占屏幕、不进任务栏） */
let beepWin = null;

function playChime() {
  try {
    if (!beepWin || beepWin.isDestroyed()) {
      beepWin = new BrowserWindow({
        width: 1,
        height: 1,
        show: false,
        frame: false,
        skipTaskbar: true,
        focusable: false,
        webPreferences: {
          preload: path.join(__dirname, 'beep-preload.js'),
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: false,
          backgroundThrottling: false
        }
      });
      beepWin.loadFile(path.join(__dirname, 'beep.html'));
      beepWin.webContents.once('did-finish-load', () => {
        try { beepWin.webContents.send('beep:play'); } catch (e) { /* ignore */ }
      });
      beepWin.on('closed', () => { beepWin = null; });
      return true;
    }
    beepWin.webContents.send('beep:play');
    return true;
  } catch (e) {
    log('chime failed', e.message);
    return false;
  }
}

function notifyTeacherMessage(msg) {
  const store = getChatStore();
  if (!store || !msg || msg.from !== 'teacher') return;
  if (msg.id && msg.id === lastToastId) return;
  lastToastId = msg.id || '';

  /* 未读 → 托盘图标挂红色「!」，菜单里也带条数 */
  updateTrayChatBadge();

  const focused = chatWin && !chatWin.isDestroyed() && chatWin.isVisible() && chatWin.isFocused();
  if (focused) return;   // 正对着窗口看，就不用再提醒

  /* 考试模式下不响铃，避免打断考试（图标的红点仍然会挂上） */
  if (cfg && cfg.exam && cfg.exam.enabled) {
    log('chat chime skipped (exam mode)');
    return;
  }

  playChime();
  log('chat chime', msg.kind, 'unread=' + store.unread('student'));
}

function updateTrayChatBadge() {
  const store = getChatStore();
  const n = store ? store.unread('student') : 0;   // 班主任发来、学生还没看的
  try {
    if (tray && !tray.isDestroyed()) {
      tray.setToolTip(n
        ? 'DeskBoard · 桌面课表看板（' + n + ' 条班主任留言）'
        : 'DeskBoard · 桌面课表看板');
    }
  } catch (e) { /* ignore */ }
  /* 未读清零（学生打开看过了）→ 收掉常驻的小感叹号 */
  buildTray();
}

function openChatWindow() {
  if (chatWin && !chatWin.isDestroyed()) {
    chatWin.show();
    chatWin.focus();
    notifyChat('');
    return chatWin;
  }
  const d = screen.getPrimaryDisplay();
  const b = d.workArea || d.bounds;
  const w = 460;
  const h = Math.min(700, Math.round(b.height * 0.86));

  chatWin = new BrowserWindow({
    width: w,
    height: h,
    x: Math.round(b.x + (b.width - w) / 2),
    y: Math.round(b.y + (b.height - h) / 2),
    minWidth: 380,
    minHeight: 480,
    frame: false,
    backgroundColor: '#f3f5f7',
    show: false,
    skipTaskbar: false,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    title: '联系班主任',
    webPreferences: {
      preload: path.join(__dirname, 'chat-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
      spellcheck: false,
      devTools: isDev
    }
  });
  chatWin.setMenuBarVisibility(false);
  chatWin.loadFile(path.join(__dirname, 'chat.html'));

  chatWin.once('ready-to-show', () => {
    if (!chatWin) return;
    chatWin.show();
    chatWin.focus();
  });
  chatWin.on('closed', () => { chatWin = null; });
  log('chat window opened', machine.code);
  return chatWin;
}

function openConsole(tab) {
  // 托盘/快捷键/看板上的任何入口都不再弹控制台（这里只留日志，方便排查）。
  log('console open suppressed (use xueqinguanjia web console)', tab || '');
}

/* ------------------------------------------------------------------ */
/* 托盘                                                                */
/* ------------------------------------------------------------------ */

function trayImage() {
  try {
    const img = nativeImage.createFromPath(ICON);
    if (!img.isEmpty()) return img;
  } catch (e) { /* ignore */ }
  return nativeImage.createEmpty();
}

/* ------------------------------------------------------------------ */
/* 调试工具                                                            */
/* ------------------------------------------------------------------ */

function setDebugOverlay(on) {
  debugOverlay = !!on;
  if (widget && !widget.isDestroyed()) widget.webContents.send('ui:debug', debugOverlay);
  push('debug', debugOverlay);
  log('debug overlay =', debugOverlay);
  buildTray();
}

// 依次在「整屏壁纸 → 侧边栏窗口」之间切换（「整屏窗口」已取消）
const DISPLAY_CYCLE = ['wallpaper', 'column'];
function currentDisplay() {
  return wallpaperMode() ? 'wallpaper' : 'column';
}
function setDisplay(mode) {
  if (mode === 'column') { cfg.appearance.renderMode = 'window'; cfg.appearance.layout = 'column'; }
  else { cfg.appearance.renderMode = 'wallpaper'; cfg.appearance.layout = 'full'; }
}
function toggleLayout() {
  const next = DISPLAY_CYCLE[(DISPLAY_CYCLE.indexOf(currentDisplay()) + 1) % DISPLAY_CYCLE.length];
  setDisplay(next);
  applyConfig();
  log('display ->', next);
}

function reloadWidget() {
  if (widget && !widget.isDestroyed()) {
    widget.webContents.reloadIgnoringCache();
    log('widget reloaded');
  }
}

// 桌面右键/图标异常时的一键修复：重启资源管理器（壁纸层和图标层都会重建）
function repairDesktop() {
  log('repair desktop: restarting explorer');
  const ps = spawn(PS_EXE, [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden',
    '-Command',
    'Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 2; ' +
    'if (-not (Get-Process explorer -ErrorAction SilentlyContinue)) { Start-Process explorer.exe }'
  ], { windowsHide: true });
  ps.on('exit', () => {
    log('explorer restarted');
    setTimeout(() => { embed('repair'); refreshIcons('repair'); }, 6000);
  });
}

function registerHotkeys() {
  const bind = (accel, fn) => {
    try {
      if (globalShortcut.register(accel, fn)) { log('hotkey', accel, 'ok'); return true; }
      log('hotkey', accel, 'failed');
    } catch (e) { log('hotkey error', accel, e.message); }
    return false;
  };
  // 三键组合，基本不会和别的软件抢
  bind('Control+Shift+Alt+R', () => { embed('hotkey'); refreshIcons('hotkey'); });
  bind('Control+Shift+Alt+L', () => toggleLayout());
  bind('Control+Shift+Alt+D', () => setDebugOverlay(!debugOverlay));
  // Control+Shift+Alt+S（弹控制台）已按需求移除：控制台只在学勤管家网页里
  bind('Control+Shift+Alt+F5', () => reloadWidget());
  bind('Control+Shift+Alt+Q', () => { quitting = true; app.quit(); });
}

function buildTray() {
  // 托盘右键菜单：教室连接码 + 联系班主任（学生找老师的入口）
  let unread = 0;
  try { const s = getChatStore(); unread = s ? s.unread('student') : 0; } catch (e) { unread = 0; }

  const menu = Menu.buildFromTemplate([
    {
      label: '教室连接码：' + (machine.code || '—') + '（点击复制）',
      sublabel: syncStatus().connected ? '远程通道已连接' : '远程通道未连接（检查网络）',
      click: () => {
        if (!machine.code) return;
        clipboard.writeText(machine.code);
        log('code copied', machine.code);
      }
    },
    { type: 'separator' },
    {
      label: '联系班主任' + (unread ? '（' + unread + ' 条新回复）' : ''),
      click: () => { openChatWindow(); }
    }
  ]);

  if (!tray || tray.isDestroyed()) {
    tray = new Tray(trayImage());
    tray.setToolTip('DeskBoard · 桌面课表看板');
    /* 左键单击也弹出菜单（Windows 默认只有右键弹），学生更容易找到「联系班主任」 */
    tray.on('click', () => {
      try { tray.popUpContextMenu(); } catch (e) { /* ignore */ }
    });
  }

  /* 有未读 → 托盘图标右上角挂红色「!」；读过就换回原图 */
  try {
    const badged = unread > 0 ? badgedTrayImage(path.join(RES_DIR, 'icon.png')) : null;
    tray.setImage(badged || trayImage());
  } catch (e) { /* 角标画不出来就用原图，不影响其它功能 */ }

  tray.setContextMenu(menu);
}

function loginEnabled() {
  try {
    return !!app.getLoginItemSettings().openAtLogin;
  } catch (e) {
    return false;
  }
}

function setLogin(on) {
  try {
    if (isDev) {
      app.setLoginItemSettings({ openAtLogin: on, path: process.execPath, args: [app.getAppPath()] });
    } else {
      app.setLoginItemSettings({ openAtLogin: on, path: process.execPath, args: [] });
    }
    log('login item =', on);
  } catch (e) {
    log('setLogin failed', e.message);
  }
}

// 默认开机自启：第一次运行时把注册表项补上，之后由托盘开关控制
function ensureAutoStart() {
  if (cfg.autoStart === false) return;
  try {
    if (!app.getLoginItemSettings().openAtLogin) {
      setLogin(true);
      log('auto start enabled by default');
    }
  } catch (e) { log('ensureAutoStart failed', e.message); }
}

/* ------------------------------------------------------------------ */
/* 应用配置                                                            */
/* ------------------------------------------------------------------ */

/* 显示方式切换：壁纸 ⇄ 窗口。
   壁纸模式：窗口隐藏、只离屏渲染；窗口模式：窗口显示并贴到桌面层。
   两边互相切换时要把对方的资源收拾干净，否则会出现
   「壁纸上还留着看板 + 桌面上又多一个窗口」这种双份显示。 */
async function switchRenderMode(toWallpaper) {
  if (!widget || widget.isDestroyed()) return;
  try {
    if (toWallpaper) {
      stopEmbedWatch();
      stopKeeper();
      cancelOverlayRetry();
      try { widget.hide(); } catch (e) { /* ignore */ }
      const b = widgetBounds();
      widget.setBounds(b);
      try { widget.setContentSize(b.width, b.height); } catch (e) { /* ignore */ }
      wallHash = '';                          // 强制重画一次，别被"内容没变"挡住
      log('render mode -> wallpaper');
    } else {
      stopWallpaperTick();
      restoreWallpaper();                     // 先撤掉我们设的壁纸，改由窗口自己显示
      const b = widgetBounds();
      widget.setBounds(b);
      try { widget.showInactive(); } catch (e) { /* ignore */ }
      log('render mode -> window');
    }
  } catch (e) {
    log('switch render mode failed', e.message);
  }
}

async function applyConfig() {
  const prevMode = lastRenderMode;
  normalize(cfg);
  if (web && web.port) cfg.webPort = web.port;   // 端口以实际监听为准，别被网页里的旧值覆盖
  saveConfig();
  // 双模板：老师换了看板模板（紧凑/经典）→ 重载看板窗口，widget-boot 按新模板挑选样式与脚本
  const tpl = boardTemplate();
  if (lastBoardTpl && lastBoardTpl !== tpl && widget && !widget.isDestroyed()) {
    log('board template changed ->', tpl, '; reloading widget');
    widget.webContents.once('did-finish-load', () => {
      if (!quitting && widget && !widget.isDestroyed()) {
        sendConfig();
        pushWallpaper();
        if (wallpaperMode()) renderWallpaper('template');
      }
    });
    widget.reload();
  }
  lastBoardTpl = tpl;
  sendConfig();
  pushWallpaper();
  buildTray();
  iconReembedBudget = 2;
  // 考试模式：发布了就在电脑上弹出计时器网页，结束了就关掉
  syncExamWindow('config');

  const wantWall = wallpaperMode();
  lastRenderMode = wantWall ? 'wallpaper' : 'window';
  if (prevMode && prevMode !== lastRenderMode) {
    await switchRenderMode(wantWall);
    if (wantWall) startWallpaperTick();
  }

  if (wantWall) {
    // 壁纸模式：先刷新图标（可能影响排版），再把整屏画面重新画成壁纸
    stopKeeper();
    stopEmbedWatch();
    try { await refreshIcons('config'); } catch (e) { /* ignore */ }
    await renderWallpaper('config');
    if (sync) sync.publish();
    return;
  }

  await embed('config');
  if (lastEmbedOk === false) fallbackMode();
  startEmbedWatch();
  refreshIcons('config');
  if (sync) sync.publish();
}

/* ------------------------------------------------------------------ */
/* IPC                                                                 */
/* ------------------------------------------------------------------ */

ipcMain.handle('cfg:get', () => cfg);
ipcMain.handle('cfg:save', (_e, incoming) => applyIncoming(incoming));
ipcMain.handle('cfg:reset', () => resetAll());
ipcMain.handle('cfg:openFolder', () => { shell.openPath(app.getPath('userData')); return true; });
ipcMain.handle('ui:openEditor', (_e, tab) => { openConsole(tab); return true; });
ipcMain.handle('icons:scan', async () => { const r = await refreshIcons('ipc'); return r; });
ipcMain.handle('wallpaper:get', () => ({ custom: wallpaperCustom || '' }));
ipcMain.handle('wallpaper:render', () => { if (wallpaperMode()) renderWallpaper('bgimg'); return true; });
ipcMain.handle('wallpaper:save', async (_e, payload) => {
  const d = payload || {};
  const r = saveCustomWallpaper(d.data, d.thumb);
  if (!r.ok) return r;
  cfg.appearance.wallpaperImage = 'custom';
  await applyConfig();
  return { ok: true, config: cfg, info: appInfo() };
});
ipcMain.handle('wallpaper:clear', async () => {
  clearCustomWallpaper();
  if (cfg.appearance.wallpaperImage === 'custom') {
    cfg.appearance.wallpaperImage = '';
    await applyConfig();
  }
  return { ok: true, config: cfg, info: appInfo() };
});
ipcMain.handle('app:autoStart', async (_e, on) => {
  cfg.autoStart = !!on;
  setLogin(cfg.autoStart);
  normalize(cfg);
  saveConfig();
  sendConfig();
  return { ok: true, autoStart: cfg.autoStart };
});
ipcMain.handle('debug:set', (_e, on) => { setDebugOverlay(on); return debugOverlay; });
ipcMain.handle('ui:closeEditor', () => true);
ipcMain.handle('app:quit', () => { quitting = true; app.quit(); return true; });
ipcMain.handle('app:info', () => appInfo());
ipcMain.handle('sync:code', () => syncStatus());
ipcMain.handle('sync:setCustom', (_e, input) => {
  const code = normalizeCode(input);
  if (String(input || '').trim() && !code) return { ok: false, err: '连接码必须是 8 位数字' };
  cfg.sync.custom = code;
  if (!code) cfg.sync.locked = '';
  saveConfig();
  applyMachineCode();
  return { ok: true, code: machine.code };
});
ipcMain.handle('sync:regen', () => {
  cfg.sync.custom = '';
  cfg.sync.locked = '';
  saveConfig();
  return { ok: true, code: applyMachineCode().code };
});

/* ---- 留言窗口 IPC ---- */
function newChatId() {
  return Date.now().toString(36) + '-' + crypto.randomBytes(5).toString('hex');
}

ipcMain.handle('chat:info', () => chatInfo());

ipcMain.handle('chat:list', () => {
  const store = getChatStore();
  return {
    messages: store ? store.list() : [],
    unread: store ? store.unread('student') : 0,
    info: chatInfo()
  };
});

ipcMain.handle('chat:send', (_e, msg) => {
  const store = getChatStore();
  if (!store) return { ok: false, err: '这台电脑还没有连接码' };
  const m = msg || {};
  const saved = store.append({
    id: newChatId(),
    from: 'student',
    kind: m.kind === 'voice' ? 'voice' : 'text',
    text: m.text,
    audio: m.audio,
    dur: m.dur,
    ts: Date.now(),
    read: false
  });
  if (!saved) return { ok: false, err: m.kind === 'voice' ? '语音太长了，分两条发' : '说点什么再发吧' };

  /* 班主任端正好在线 → 实时推过去；不在线也没关系，他下次打开控制台会来取 */
  let delivered = false;
  try { delivered = sync ? !!sync.chat(saved) : false; } catch (e) { delivered = false; }
  notifyChat('');
  log('chat > 班主任', saved.kind, saved.kind === 'text' ? String(saved.text).slice(0, 30) : saved.dur + 's', 'live=' + delivered);
  return { ok: true, msg: saved, delivered };
});

ipcMain.handle('chat:clear', () => {
  const store = getChatStore();
  if (store) store.clear();
  try { if (sync) sync.chatCleared(); } catch (e) { /* ignore */ }
  notifyChat('clear');
  log('chat cleared by student');
  return { ok: true };
});

ipcMain.handle('chat:read', () => {
  const store = getChatStore();
  if (store) store.markRead('student');
  notifyChat('');
  return { ok: true };
});

ipcMain.handle('chat:close', () => {
  if (chatWin && !chatWin.isDestroyed()) chatWin.close();
  return true;
});

/* 桌面「班主任回复了你」提示窗 */


/* ------------------------------------------------------------------ */
/* 生命周期                                                            */
/* ------------------------------------------------------------------ */

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  // 越早越好：图标识别进程和 Electron 自身启动并行跑，等窗口画出来时结果基本已经到了
  startIconAgent();

  app.on('second-instance', (_e, argv) => {
    const hit = (argv || []).find((a) => a.startsWith('--tab='));
    openConsole(hit ? hit.slice(6) : '');
  });

  app.whenReady().then(() => {
    loadConfig();
    loadCustomWallpaper();      // 上次设的自定义背景图，启动后就该生效
    lastRenderMode = wallpaperMode() ? 'wallpaper' : 'window';

    // 启动顺序（目标是开机后 1 秒内看到正确的看板）：
    //   1. 读上次缓存的图标布局 → 首帧就排好版
    //   2. 立刻把看板铺到壁纸层（不开任何窗口）
    //   3. 同时起网页控制台服务
    //   4. 并行识别真实图标位置，几百毫秒内自我校正
    lastIcons = loadIconCache();

    initMachine();

    buildTray();
    registerHotkeys();
    createWidget();
    startWeb().catch((e) => log('startWeb failed', e && e.message));
    ensureAutoStart();
    startSync();

    // 重启恢复：24 小时内发布过考试（且没点结束）→ 把计时器窗口重新摆出来。
    // 更早就发布的大概率已经考完了，不弹出来打扰人。
    const ex0 = cfg && cfg.exam;
    if (ex0 && ex0.enabled && ex0.publishedAt && Date.now() - ex0.publishedAt < 24 * 3600 * 1000) {
      setTimeout(() => { if (!quitting) openExamWindow('restore'); }, 1500);
    }

    const onDisplay = () => {
      if (wallpaperMode()) {
        try {
          const b = widgetBounds();
          if (widget && !widget.isDestroyed()) { widget.setContentSize(b.width, b.height); widget.setBounds(b); }
        } catch (e) { /* ignore */ }
        refreshIcons('display').finally(() => renderWallpaper('display'));
        return;
      }
      embed('display');
      refreshIcons('display');
    };
    screen.on('display-metrics-changed', onDisplay);
    screen.on('display-added', onDisplay);
    screen.on('display-removed', onDisplay);

    try {
      const { powerMonitor } = require('electron');
      powerMonitor.on('resume', () => {
        setTimeout(() => {
          if (wallpaperMode()) { renderWallpaper('resume'); refreshIcons('resume'); return; }
          embed('resume');
          refreshIcons('resume');
        }, 3000);
      });
    } catch (e) { /* ignore */ }
  });

  app.on('before-quit', () => {
    quitting = true;
    closeAllPopupsOnQuit();   // 关掉我们打开的系统浏览器应用窗口，别留在桌面
    closeExamWindow();
    stopKeeper();
    stopEmbedWatch();
    cancelOverlayRetry();
    stopWallpaperTick();
    // 退出时把我们设的壁纸还原成你自己的
    if (cfg && wallpaperMode()) restoreWallpaper();
    stopIconAgent();
    announce.destroy();
    if (beepWin && !beepWin.isDestroyed()) { try { beepWin.destroy(); } catch (e) { /* ignore */ } beepWin = null; }
    if (sync) sync.stop();
    if (web) web.stop();
    try { globalShortcut.unregisterAll(); } catch (e) { /* ignore */ }
  });
  app.on('window-all-closed', () => { /* 常驻托盘，不退出 */ });
  app.on('activate', () => { if (!widget) createWidget(); });
}
