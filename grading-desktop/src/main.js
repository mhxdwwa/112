'use strict';

const { app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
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
  mainWindow.loadURL(process.env.XQ_GRADING_URL || 'https://wscls.cn/grading/?desktop=1');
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

function readAiConfig() {
  const cfg = {
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen3-vl-plus',
    apiKey: ''
  };
  try {
    const file = path.join(app.getPath('userData'), 'ai-config.json');
    if (fs.existsSync(file)) {
      const j = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (j && typeof j === 'object') {
        if (j.baseUrl) cfg.baseUrl = String(j.baseUrl);
        if (j.model) cfg.model = String(j.model);
        if (j.apiKey) cfg.apiKey = String(j.apiKey);
      }
    }
  } catch (e) { log('read ai-config failed', e && e.message); }
  if (!cfg.apiKey) cfg.apiKey = process.env.DASHSCOPE_API_KEY || process.env.QWEN_API_KEY || '';
  return cfg;
}

function readArkConfig() {
  const cfg = {
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    model: 'doubao-1.5-vision-pro-32k-250115',
    apiKey: ''
  };
  try {
    const file = path.join(app.getPath('userData'), 'ai-config.json');
    if (fs.existsSync(file)) {
      const j = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (j && typeof j === 'object') {
        if (j.arkBaseUrl) cfg.baseUrl = String(j.arkBaseUrl);
        if (j.arkModel) cfg.model = String(j.arkModel);
        if (j.arkApiKey) cfg.apiKey = String(j.arkApiKey);
      }
    }
  } catch (e) { log('read ark config failed', e && e.message); }
  if (!cfg.apiKey) cfg.apiKey = process.env.ARK_API_KEY || process.env.DOUBAO_API_KEY || '';
  if (process.env.ARK_MODEL) cfg.model = process.env.ARK_MODEL;
  if (process.env.ARK_BASE_URL) cfg.baseUrl = process.env.ARK_BASE_URL;
  return cfg;
}

function buildGradingPrompt(rubric) {
  const qs = (rubric && rubric.questions) || [];
  const title = (rubric && rubric.title) || '作业批改';
  const lines = qs.map((q, i) => {
    const label = q.label || q.id || ('第' + (i + 1) + '题');
    return (i + 1) + '. 题号：' + label + '；题目：' + String(q.prompt || '') + '；满分：' + q.max + '分' +
      (q.note ? '；评分要求：' + String(q.note) : '；评分要求：按常规步骤给分');
  }).join('\n');
  const keys = qs.map((q) => '"' + q.id + '":{"text":"该题学生最终作答转写","score":0,"reason":"判分依据","confidence":0.9}').join(',');
  return '你是阅卷助手。请仔细读取图片中学生的作答（手写、涂改、划掉的内容以最终保留的为准），严格按下面的题目、分值与评分要求逐题判分。\n' +
    '评分标题：' + title + '\n题目列表：\n' + lines + '\n' +
    '只输出严格 JSON，不要 markdown 代码块，不要多余解释，格式：{"items":{' + keys + '}}。\n' +
    '要求：score 必须在 0 到该题满分之间，可按评分要求给步骤分（精确到 0.5 分）；reason 简明写清得分或扣分依据；' +
    '看不清、字迹模糊或无法确认时，text 末尾加 ? 且 confidence 低于 0.6；空白作答 score 为 0；不得臆造学生没写的内容。';
}

function parseJsonFromModel(text) {
  let s = String(text || '').trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  try { return JSON.parse(s); } catch (e) { /* fall through */ }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
  throw new Error('模型返回不是合法 JSON');
}

function normalizeModelGrade(obj, rubric) {
  const qs = (rubric && rubric.questions) || [];
  const items = (obj && obj.items && typeof obj.items === 'object') ? obj.items : (obj || {});
  const recognizedText = {}, recognition = {}, scores = {}, details = {};
  let graded = 0, needsReview = false, minConf = 1;
  const reasonParts = [];
  for (const q of qs) {
    let v = items ? items[q.id] : null;
    if (v == null && obj && obj.recognizedText) v = obj.recognizedText[q.id];
    let text = '', score = null, reason = '', conf = 0.9;
    if (Array.isArray(v)) {
      text = String(v[0] == null ? '' : v[0]);
      conf = Number(v[1]);
    } else if (v && typeof v === 'object') {
      text = String(v.text != null ? v.text : (v.answer != null ? v.answer : ''));
      if (v.score !== undefined && v.score !== null && v.score !== '') {
        const n = Number(v.score);
        if (Number.isFinite(n)) score = Math.max(0, Math.min(Number(q.max) || 0, Math.round(n * 10) / 10));
      }
      reason = String(v.reason || '');
      if (v.confidence !== undefined && v.confidence !== null) conf = Number(v.confidence);
    } else if (typeof v === 'string') {
      text = v;
    }
    if (!Number.isFinite(conf)) conf = 0.9;
    conf = Math.max(0, Math.min(1, conf));
    const vague = /[?？]/.test(text);
    recognition[q.id] = { text, confidence: conf, risk: vague ? '识别文本带问号，可能有看不清的字符' : '' };
    recognizedText[q.id] = text;
    if (score !== null) {
      graded++;
      scores[q.id] = score;
      details[q.id] = { id: q.id, max: Number(q.max) || 0, score, reason, confidence: conf, text };
    } else {
      needsReview = true;
    }
    if (reason) reasonParts.push((q.label || q.id) + '：' + reason);
    if (vague) needsReview = true;
    minConf = Math.min(minConf, conf);
  }
  if (minConf < 0.6) needsReview = true;
  const out = { recognizedText, recognition };
  if (qs.length && graded === qs.length) {
    out.scores = scores;
    out.details = qs.map((q) => details[q.id]);
    out.score = Math.round(qs.reduce((a, q) => a + (scores[q.id] || 0), 0) * 10) / 10;
    out.reason = reasonParts.join('；');
    out.confidence = minConf;
    out.needsReview = needsReview;
  } else {
    out.scores = null; // 旧格式只返回识别文本，页面会退回内置规则判分
  }
  return out;
}

function extractModelError(parsed, raw) {
  if (!parsed || typeof parsed !== 'object') return '';
  if (parsed.is_error === true || parsed.type === 'error' || parsed.error) {
    const e = parsed.error && typeof parsed.error === 'object' ? parsed.error.message : (parsed.error || parsed.message || raw);
    return String(e || raw || '').slice(0, 200);
  }
  return '';
}

function findWorkBuddyCli() {
  const versionDir = (base) => {
    const runtime = path.join(base, 'WorkBuddy-app.exe');
    const cli = path.join(base, 'resources', 'app.asar.unpacked', 'cli', 'bin', 'codebuddy');
    if (fs.existsSync(runtime) && fs.existsSync(cli)) return { runtime, cli };
    return null;
  };
  if (process.env.WORKBUDDY_CLI && fs.existsSync(process.env.WORKBUDDY_CLI)) {
    let runtime = process.env.WORKBUDDY_RUNTIME || '';
    if (!runtime) {
      const marker = process.env.WORKBUDDY_CLI.replace(/\\/g, '/');
      const idx = marker.indexOf('/resources/app.asar.unpacked/');
      if (idx > 0) runtime = marker.slice(0, idx).replace(/\//g, path.sep) + path.sep + 'WorkBuddy-app.exe';
    }
    if (runtime && fs.existsSync(runtime)) return { runtime, cli: process.env.WORKBUDDY_CLI };
  }
  const roots = ['D:/workBuddy', path.join(process.env.LOCALAPPDATA || '', 'Programs', 'WorkBuddy'), path.join(process.env.LOCALAPPDATA || '', 'WorkBuddy')];
  for (const root of roots) {
    const direct = versionDir(root);
    if (direct) return direct;
    const versDir = path.join(root, 'versions');
    try {
      if (fs.existsSync(versDir)) {
        const vers = fs.readdirSync(versDir).sort().reverse();
        for (const v of vers) {
          const hit = versionDir(path.join(versDir, v));
          if (hit) return hit;
        }
      }
    } catch (e) { /* ignore */ }
  }
  for (const base of ['C:/Program Files', 'C:/Program Files (x86)']) {
    try {
      for (const name of fs.readdirSync(base)) {
        if (/workbuddy/i.test(name)) {
          const hit = versionDir(path.join(base, name));
          if (hit) return hit;
        }
      }
    } catch (e) { /* ignore */ }
  }
  return null;
}

function runCli(runtime, cli, args, cwd, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(runtime, [cli].concat(args), {
      cwd,
      env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1', CODEBUDDY_FORCE_LITE_WB_BUNDLE: '1' }),
      windowsHide: true
    });
    let out = '', err = '', settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child.kill(); } catch (e) { /* ignore */ }
      reject(new Error('本地 AI 批改超时（超过 120 秒）'));
    }, timeoutMs);
    child.stdout.on('data', (d) => { out += d.toString(); });
    child.stderr.on('data', (d) => { err += d.toString(); });
    child.on('error', (e) => { if (!settled) { settled = true; clearTimeout(timer); reject(e); } });
    child.on('close', (code) => { if (!settled) { settled = true; clearTimeout(timer); resolve({ code, out, err }); } });
  });
}

async function localAiGrade(payload, rubric, image) {
  const wb = findWorkBuddyCli();
  if (!wb) throw new Error('未检测到本机已安装的 WorkBuddy，无法使用本地 AI 批改；请切换到 API 模式，或先安装 WorkBuddy 桌面端。');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xq-local-ai-'));
  try {
    const m = /^data:image\/([a-zA-Z0-9+.-]+);base64,([\s\S]+)$/.exec(image);
    if (!m) throw new Error('图片数据格式不正确，无法交给本地 AI');
    const ext = /png/i.test(m[1]) ? 'png' : (/jpe?g/i.test(m[1]) ? 'jpg' : 'png');
    const imgFile = 'homework.' + ext;
    fs.writeFileSync(path.join(tmp, imgFile), Buffer.from(m[2], 'base64'));
    const prompt = '请先用 Read 工具读取当前目录图片 ' + imgFile + '，然后完成下面的阅卷任务。' + buildGradingPrompt(rubric);
    const res = await runCli(wb.runtime, wb.cli,
      ['-p', '--output-format', 'json', '--model', 'glm-5v-turbo', '--tools', 'Read', '--no-session-persistence', prompt], tmp, 120000);
    const combined = ((res.out || '') + '\n' + (res.err || '')).trim();
    if (/Authentication required|Please use \/login|not logged in|未登录|请登录/i.test(combined)) {
      throw new Error('本机 WorkBuddy 命令行尚未登录（桌面端登录不会同步给命令行），无法静默批改。请改用“API 视觉模型”模式，或先在命令行完成登录。');
    }
    let content = (res.out || '').trim();
    let parsed = null;
    try { parsed = JSON.parse(content); } catch (e) { /* output-format json may wrap */ }
    if (parsed && typeof parsed === 'object') {
      const errMsg = extractModelError(parsed, content);
      if (errMsg) {
        if (/auth|login|未登录/i.test(errMsg)) throw new Error('本机 WorkBuddy 命令行尚未登录，无法静默批改；请改用“API 视觉模型”模式。');
        throw new Error('本地 AI 返回错误：' + errMsg);
      }
      if (typeof parsed.result === 'string' && parsed.result.trim()) content = parsed.result;
      else if (typeof parsed.content === 'string' && parsed.content.trim()) content = parsed.content;
      else if (parsed.result && typeof parsed.result === 'object') parsed = parsed.result;
    }
    let obj = null;
    if (parsed && typeof parsed === 'object' && (parsed.items || parsed.recognizedText || parsed.Q1 != null)) obj = parsed;
    if (!obj) {
      try { obj = parseJsonFromModel(content); } catch (e) { obj = null; }
    }
    if (!obj) {
      const hint = content || combined || '（空响应）';
      throw new Error('本地 AI 没有返回可解析的判分 JSON：' + hint.slice(0, 160));
    }
    const norm = normalizeModelGrade(obj, rubric);
    return Object.assign({ model: 'local-workbuddy' }, norm);
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
}

async function aiGrade(payload) {
  const rubric = payload && payload.rubric;
  if (!rubric || !Array.isArray(rubric.questions) || !rubric.questions.length) throw new Error('缺少评分细则');
  const image = payload && payload.imageBase64;
  if (!image) throw new Error('缺少图片数据');
  if (payload.mode === 'local') return await localAiGrade(payload, rubric, image);

  const provider = payload.mode === 'ark' ? 'ark' : 'dashscope';
  const cfg = provider === 'ark' ? readArkConfig() : readAiConfig();
  const useDirect = !!cfg.apiKey;
  const proxyUrl = process.env.XQ_GRADING_AI_PROXY || 'https://wscls.cn/api/grading-ai';
  const prompt = buildGradingPrompt(rubric);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  const reqBody = {
    messages: [{ role: 'user', content: [
      { type: 'image_url', image_url: { url: image } },
      { type: 'text', text: prompt }
    ] }],
    temperature: 0
  };
  if (useDirect) reqBody.model = cfg.model;
  else if (provider === 'ark') reqBody.provider = 'ark';
  const headers = { 'Content-Type': 'application/json' };
  if (useDirect) headers['Authorization'] = 'Bearer ' + cfg.apiKey;
  let resp;
  try {
    resp = await fetch(useDirect ? (cfg.baseUrl.replace(/\/+$/, '') + '/chat/completions') : proxyUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(reqBody),
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
  const text = await resp.text();
  if (!resp.ok) {
    const providerName = provider === 'ark' ? '豆包（火山方舟）' : '通义千问';
    if (!useDirect && (resp.status === 404 || resp.status === 503)) {
      throw new Error('本机未配置' + providerName + '密钥，学校统一 AI 代理也不可用（HTTP ' + resp.status + '）。请管理员在 wscls.cn 的 Cloudflare Pages 环境变量中配置 ' +
        (provider === 'ark' ? 'ARK_API_KEY' : 'DASHSCOPE_API_KEY') + '，或在教师本机配置对应密钥。' + text.slice(0, 120));
    }
    throw new Error(providerName + '接口 HTTP ' + resp.status + '：' + text.slice(0, 200));
  }
  let data;
  try { data = JSON.parse(text); } catch (e) { throw new Error('视觉模型返回无法解析'); }
  const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  const obj = parseJsonFromModel(content);
  const norm = normalizeModelGrade(obj, rubric);
  return Object.assign({ model: cfg.model || provider }, norm);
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
    ipcMain.handle('xq-ai-grade', async (_evt, payload) => {
      const started = Date.now();
      try {
        const result = await aiGrade(payload || {});
        log('ai grade ok', (payload && payload.filename) || '', (Date.now() - started) + 'ms');
        return result;
      } catch (e) {
        log('ai grade failed', (payload && payload.filename) || '', e && e.message);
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
