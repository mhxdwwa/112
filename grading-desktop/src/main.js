'use strict';

const { app, BrowserWindow, ipcMain, Menu, dialog, session } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const http = require('http');
const updater = require('./updater');
const localModels = require('./local-models');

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

let localPageUrl = null;

function gradingPageDir() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'app.asar.unpacked', 'resources', 'grading');
  }
  return path.join(__dirname, '..', '..', 'grading');
}

function startLocalPageServer() {
  const root = gradingPageDir();
  const mime = {
    '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.zip': 'application/zip', '.svg': 'image/svg+xml'
  };
  const server = http.createServer((req, res) => {
    let pathname = '/';
    try { pathname = decodeURIComponent((req.url || '/').split('?')[0]); } catch (e) { /* ignore */ }
    if (!pathname.startsWith('/grading/')) {
      res.writeHead(404); res.end(); return;
    }
    const rel = pathname.slice('/grading/'.length) || 'index.html';
    const full = path.resolve(root, rel);
    if (!full.startsWith(path.resolve(root) + path.sep) && full !== path.resolve(root)) {
      res.writeHead(403); res.end(); return;
    }
    if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      res.writeHead(404); res.end(); return;
    }
    res.writeHead(200, {
      'Content-Type': mime[path.extname(full).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(full).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolve('http://127.0.0.1:' + server.address().port + '/grading/index.html?desktop=1');
    });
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
  mainWindow.loadURL(process.env.XQ_GRADING_URL || localPageUrl || 'https://wscls.cn/grading/?desktop=1');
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

// 数学严谨性硬规则：阅卷判分与评分细则生成共用，防止“答案对就满分”“乱用条件也给步骤分”。
const STRICT_MATH_RULES =
  '【数学严谨性硬规则（优先于人性化条款）】\n' +
  '1) 先判题型：计算题、填空题、选择题看最终结果，结果正确且无原则性错误给满分；证明题、说理题、解答题必须论证链成立才算对，“结论写对了”不等于“作对了”，不能因结论正确给满分。\n' +
  '2) 每一步都要有合法依据：只能引用题干给出的条件、明确定义、已学公理或定理。以下情形该步一律 0 分：① 循环论证——把待证结论或与结论等价的性质当前提（如要证 CD=CB，却先写“由筝形/风筝的轴对称性质可知……”或“由风筝性质可知 CD=CB”）；② 使用题干没给、也没证明过的条件或性质；③ 条件与图形对象的对应关系写错（如把 AB=AD 当成别的对应边，或把 ∠ABC=∠ADC 当作已知）；④ 用错判定定理（SSA、AAA 不能判定全等或相似，SAS/ASA/AAS 的对应边角必须夹位正确）；⑤ 只写结论、“同理”“易证”而不给依据。\n' +
  '3) 人性化步骤分（只在思路正确时生效）：学生书写中属于本题正确解题思路、且推导依据正确的步骤，即使写得简略、跳步、没画标准辅助线、符号或表达顺序与标准解答不同，也要给该步骤分；思路方向错、乱用条件或依据错误的步骤一律 0 分，不能因为“写了几行”给分。\n' +
  '4) 证明题分值结构：证明题、说理题的结论本身（写“正确/成立/是”）只占约满分 10%，10 分题最多 1 分；其余分值只给依据合法的推理步骤。核心论证循环或依据整体错误时，整题总分不得超过满分 20%，一般只给结论分（10 分题 1 分）。\n' +
  '5) 步骤分只给依据合法的步骤：依赖错误步骤的后续推导即使形式正确也不得分；与错误步骤无关、独立正确的步骤可按细则给分。\n' +
  '6) 校准样例（必须照此尺度）：10 分几何证明题求证 CD=CB，学生写“解：正确。理由：由风筝的性质可知风筝是轴对称图形……∴∠DAC=∠BAC；在△ADC和△ABC中，∠DAC=∠BAC，AB=AD，∠ABC=∠ADC，∴△ADC≌△ABC，CD=CB，小珍的结论正确。”——轴对称/筝形性质与 CD=CB 等价，属循环论证；∠ABC=∠ADC 无依据；全等对应关系也错。只写对结论给 1 分，绝不能给 5 分或 10 分。\n';

function buildGradingPrompt(rubric, opts) {
  const qs = (rubric && rubric.questions) || [];
  const title = (rubric && rubric.title) || '作业批改';
  const answerOnly = !!(opts && opts.answerOnly);
  const photoMode = !!(opts && opts.photoMode);
  const lines = qs.map((q, i) => {
    const label = q.label || q.id || ('第' + (i + 1) + '题');
    return (i + 1) + '. 键名：' + q.id + '；题号：' + label + '；题目：' + String(q.prompt || '') + '；满分：' + q.max + '分' +
      (q.note ? '；评分要求：' + String(q.note) : '；评分要求：按常规步骤给分');
  }).join('\n');
  const first = qs[0] || { id: 'q1', max: 10 };
  const sample = photoMode
    ? '{"items":{"' + first.id + '":{"text":"学生该题作答原文","visible":1,"score":8,"reason":"得分或扣分的一句话依据","review":0,"issues":[{"desc":"漏写负号","deduct":2,"type":"error","box":[120,430,260,90]}]}}}'
    : '{"items":{"' + first.id + '":{"text":"学生该题作答原文","score":8,"reason":"得分或扣分的一句话依据","review":0}}}';
  const opening = answerOnly
    ? '你是阅卷助手。本次是“只批答案”模式：图片里只有学生作答，没有题干；题目原文、满分与评分要求一律以下面列表为准，严禁因为图里没有题目而判 0 分或要求补题目。请对照评分要求直接判分，少说话、不写分析。\n'
    : (photoMode
      ? '你是阅卷助手。本次是“拍照评分”模式：图片来自高拍仪或摄像头拍到的一帧，可能只拍到整张卷面的一部分，也可能只拍到部分题目。请先判断每题是否入镜，再对入镜的题按下面题目与评分要求直接判分，未入镜的题不要判 0 分；少说话、不写分析。\n'
      : '你是阅卷助手。请读图片里学生的作答（手写、涂改、划掉的以最终保留的为准），按下面题目与评分要求直接判分，少说话、不写分析。\n');
  return opening +
    '评分标题：' + title + '\n题目列表：\n' + lines + '\n' +
    '【输出格式·必须遵守】只回复一个 JSON，不要思考过程，不要解释、不要寒暄、不要复述题目、不要总结、不要 markdown 代码块；回复的第一个字符必须是 {，最后一个字符必须是 }。唯一格式示例（键名必须换成上面每题“键名”）：\n' +
    sample + '\n' +
    '输出硬性要求：\n' +
    '1) items 的每个键必须原样使用上面每题的“键名”（整串照抄），禁止改成题号、数组下标、Q1/Q2/Q3 或自造键名。\n' +
    '2) 每道题都必须出现并给出 score；score 只能是 0 到该题满分之间的纯数字（如 8、7.5），禁止写成“8分”“约8分”“满分”等文字；没写或空白写 0。\n' +
    '3) text 只写学生该题的作答转写，简短即可；reason 不超过 15 字，只写得分点或扣分点的一句话依据；禁止复述题目、禁止写解题分析或分步推理、禁止整段抄评分要求，直接给分即可。\n' +
    '4) review 是人工复核标志：只在确实拿不准、需要老师人工复核时写 1（如字迹或关键符号辨认不清、解法不常见但可能正确、给分处于两档之间、疑似乱用条件但看不准），其余写 0；review 写 1 的题仍要给出最可能的分数。\n' +
    '5) 不要输出示例里的分数 8，必须按学生实际作答判分。\n' +
    (photoMode
      ? '6) 本次为“拍照评分”，items 里每题还须额外输出：\n' +
        '   a) visible：该题是否出现在画面里（题干或学生作答至少看到一处）——入镜写 1，完全没拍到的写 0；visible=0 时 score 必须写 null、reason 写“未拍到”，禁止把未拍到的题当成 0 分。\n' +
        '   b) issues：用 0 到 1000 的归一化坐标（相对整张图片，左上角为原点，x 向右、y 向下，x/y 是框左上角，w/h 是框宽高）圈出该题答错、扣分或需要复核的位置；每项格式 {"desc":"问题或扣分说明，不超过 12 字","deduct":扣掉的分数(数字，没有写 0),"type":"error 或 review","box":[x,y,w,h]}，该题看不出问题就写 []。\n' +
        '   c) review 写 1 但看不出明确错处的题，可在 issues 里给一个最可疑位置，type 写 review。\n' +
        '   d) 顶层同时返回 visibleScore 与 visibleMax 两个数字，分别等于入镜题目的得分合计与满分合计，必须与 items 自洽。\n'
      : '') +
    '【逐题验算·严禁马虎】每判一题都必须先独立把这道题重新算一遍或证一遍，得出正确结果，再与学生写的最终答案和每一步逐字比对；不得因为字迹工整、答案眼熟或前面几题都对就默认本题正确。只要有一个数字、符号、运算或步骤写错（例如 3-2 写成 4），该步或该题就必须按细则扣分，并在 reason 里写明错在哪、正确应是什么（如“3-2=4错，应为1”）；禁止没验算就写“结果正确”。确实看不清的写 review=1，不得猜对也不得猜错。\n' +
    STRICT_MATH_RULES +
    '主观题证明题/说理题优先按上面的数学严谨性硬规则判分，人性化原则只适用于下面限定的情形：\n' +
    '1) 结果题作对即满分：计算、填空、选择等以最终结果判分的题，最终答案正确（含等价写法）就给满分，不计较字迹是否工整、是否写等号或步骤是否简略；证明题、说理题不适用本条。\n' +
    '2) 步骤分只给有效步骤：主观题按解题步骤拆分分值，但只有依据合法、推导正确的步骤才给分；思路方向对但依据错、循环论证、用错条件或定理的步骤不得给分（详见硬规则第 2 条）。\n' +
    '3) 小瑕疵轻扣：漏写括号、括号全半角混用、漏写单位或等号等不改变数学含义的细小问题，只轻微扣分（每题最多扣该题满分的 10% 到 15%），不得整题判 0；若从上下文可明确看出学生本意，优先按本意给分。\n' +
    '4) 潦草字迹识别：字迹丑、连笔、倾斜、涂改时，要结合题型、上下文与数学结构辨认，不得因为写得难看直接判错；确实无法辨认的个别字符在 text 中用 ? 标出并把 confidence 降到 0.6 以下，交给老师复核，而不是直接给 0 分。\n' +
    '5) 空白作答或未作答给 0 分；只抄原题或写“不会”“不知道”给 0 分；不得臆造学生没写的内容。\n' +
    '6) 禁止同情分和凑分：不能因为学生写了很多行、写了“正确”或套用了某个图形名称就给高分；依据不成立的推理一律不计分。\n' +
    '7) 这是纯判分输出任务：禁止调用任何工具、禁止读写文件、禁止运行命令、禁止输出分析过程。现在直接从 { 开始输出。';
}

function parseJsonFromModel(text) {
  let s = String(text || '').trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  let v = parseJsonTry(s);
  if (v !== undefined) return v;
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) {
    v = parseJsonTry(s.slice(a, b + 1));
    if (v !== undefined) return v;
  }
  throw new Error('模型返回不是合法 JSON');
}

// 模型有时把 score 写成 “8分”“8/10”“约 7.5 分”，统一提取为数字，避免已给分却回填失败。
function parseScoreNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v == null) return null;
  const s = String(v).trim();
  if (!s) return null;
  const frac = s.match(/(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
  if (frac) return Number(frac[1]);
  const got = s.match(/(?:得分|给分|判分|应得|得|给|评|打)\s*[:：]?\s*(\d+(?:\.\d+)?)/);
  if (got) return Number(got[1]);
  const nums = s.match(/-?\d+(?:\.\d+)?/g);
  if (nums && nums.length) return Number(nums[nums.length - 1]);
  return null;
}

// 兼容模型用 q.id、题号 label、序号 1..n 或数组下标返回判分项。
function pickGradeItem(items, q, idx) {
  if (!items) return null;
  if (Array.isArray(items)) {
    const hit = items.find((it) => it && typeof it === 'object' &&
      (String(it.id) === String(q.id) || String(it.label) === String(q.label) || String(it.number) === String(q.label)));
    return hit || items[idx] || null;
  }
  if (typeof items !== 'object') return null;
  if (items[q.id] != null) return items[q.id];
  if (q.label != null && items[q.label] != null) return items[q.label];
  if (items[String(idx + 1)] != null) return items[String(idx + 1)];
  for (const k of Object.keys(items)) {
    const it = items[k];
    if (it && typeof it === 'object' && (String(it.id) === String(q.id) || String(it.label) === String(q.label))) return it;
  }
  return null;
}

// 拍照评分：把 [x,y,w,h] 或 {x,y,w,h} 统一成相对整图的 0~1 坐标；兼容 0~1000 的归一化写法。
function normalizeIssueBox(raw) {
  let arr = null;
  if (Array.isArray(raw)) arr = raw.map(Number);
  else if (raw && typeof raw === 'object') {
    arr = [raw.x, raw.y, (raw.w != null ? raw.w : raw.width), (raw.h != null ? raw.h : raw.height)].map(Number);
  }
  if (!arr || arr.length !== 4 || arr.some((n) => !Number.isFinite(n))) return null;
  let [x, y, w, h] = arr;
  if (Math.max(Math.abs(x), Math.abs(y), Math.abs(w), Math.abs(h)) > 1.5) { x /= 1000; y /= 1000; w /= 1000; h /= 1000; }
  x = Math.max(0, Math.min(1, x));
  y = Math.max(0, Math.min(1, y));
  w = Math.max(0, Math.min(1 - x, w));
  h = Math.max(0, Math.min(1 - y, h));
  if (w < 0.008 || h < 0.008) return null;
  const r4 = (n) => Math.round(n * 10000) / 10000;
  return [r4(x), r4(y), r4(w), r4(h)];
}
function parseVisibleFlag(v) {
  if (v === undefined || v === null || v === '') return true;
  if (v === false || v === 0) return false;
  return !/^(0|false|no|n|否|未拍到|未入镜|没拍到|none)$/i.test(String(v).trim());
}
function normalizeIssue(it) {
  if (!it) return null;
  if (typeof it === 'string') return { desc: it.slice(0, 40), deduct: 0, type: 'error', box: null };
  if (typeof it !== 'object') return null;
  const type = /rev|复核|check/i.test(String(it.type || it.kind || '')) ? 'review' : 'error';
  const box = normalizeIssueBox(it.box != null ? it.box : (it.bbox != null ? it.bbox : (it.rect != null ? it.rect : null)));
  const desc = String(it.desc != null ? it.desc : (it.reason != null ? it.reason : (it.text != null ? it.text : (it['说明'] || '')))).slice(0, 60);
  const dn = Number(it.deduct != null ? it.deduct : (it.cut != null ? it.cut : (it['扣分'] || 0)));
  const deduct = Number.isFinite(dn) && dn > 0 ? Math.round(dn * 10) / 10 : 0;
  if (!box && !desc) return null;
  return { desc, deduct, type, box };
}

function normalizeModelGrade(obj, rubric) {
  const qs = (rubric && rubric.questions) || [];
  let items = null;
  if (Array.isArray(obj)) items = obj;
  else if (obj && typeof obj === 'object') items = (obj.items && typeof obj.items === 'object') ? obj.items : obj;
  const recognizedText = {}, recognition = {}, scores = {}, details = {};
  const unseenIds = [];
  let graded = 0, needsReview = false, minConf = 1;
  const reasonParts = [];
  qs.forEach((q, idx) => {
    let v = pickGradeItem(items, q, idx);
    if (v == null && obj && obj.recognizedText) v = obj.recognizedText[q.id];
    let text = '', score = null, reason = '', conf = 0.9, flagged = false;
    let unseen = false, issues = [];
    if (Array.isArray(v)) {
      text = String(v[0] == null ? '' : v[0]);
      conf = Number(v[1]);
    } else if (v && typeof v === 'object') {
      text = String(v.text != null ? v.text : (v.answer != null ? v.answer : ''));
      const rawScore = v.score != null ? v.score : (v['得分'] != null ? v['得分'] : (v['分数'] != null ? v['分数'] : (v.points != null ? v.points : v.grade)));
      if (rawScore !== undefined && rawScore !== null && rawScore !== '') {
        const n = parseScoreNumber(rawScore);
        if (n !== null && Number.isFinite(n)) score = Math.max(0, Math.min(Number(q.max) || 0, Math.round(n * 10) / 10));
      }
      reason = String(v.reason != null ? v.reason : (v['依据'] != null ? v['依据'] : (v.comment != null ? v.comment : '')));
      if (v.confidence !== undefined && v.confidence !== null) conf = Number(v.confidence);
      // 模型给出的人工复核标志：1/true/“是/待复核”等均视为需要老师复核。
      const rawRev = v.review != null ? v.review : (v.needsReview != null ? v.needsReview : (v.reviewFlag != null ? v.reviewFlag : v['复核']));
      if (rawRev !== undefined && rawRev !== null) {
        flagged = rawRev === true || rawRev === 1 || /^(1|true|yes|y|是|需复核|待复核)$/i.test(String(rawRev).trim());
      }
      const visRaw = v.visible != null ? v.visible : (v.seen != null ? v.seen : v['入镜']);
      if (!parseVisibleFlag(visRaw)) unseen = true;
      const rawIssues = v.issues != null ? v.issues : (v.boxes != null ? v.boxes : v['问题']);
      if (Array.isArray(rawIssues)) issues = rawIssues.map(normalizeIssue).filter(Boolean);
    } else if (typeof v === 'string') {
      text = v;
    }
    if (!Number.isFinite(conf)) conf = 0.9;
    conf = Math.max(0, Math.min(1, conf));
    const vague = /[?？]/.test(text);
    recognition[q.id] = { text, confidence: conf, risk: vague ? '识别文本带问号，可能有看不清的字符' : '' };
    recognizedText[q.id] = text;
    if (unseen) {
      // 未入镜的题不计分也不按 0 分：只记录未拍到，等老师补拍或跳过。
      unseenIds.push(q.id);
      details[q.id] = { id: q.id, max: Number(q.max) || 0, score: null, reason: reason || '未拍到', confidence: conf, text: '', needsReview: false, unseen: true, issues: [] };
      return;
    }
    const review = flagged || vague || score === null || conf < 0.6 || score === undefined;
    if (score !== null) {
      graded++;
      scores[q.id] = score;
      details[q.id] = { id: q.id, max: Number(q.max) || 0, score, reason, confidence: conf, text, needsReview: review, issues };
    } else {
      needsReview = true;
    }
    if (reason) reasonParts.push((q.label || q.id) + '：' + reason);
    if (review) needsReview = true;
    minConf = Math.min(minConf, conf);
  });
  if (minConf < 0.6) needsReview = true;
  const out = { recognizedText, recognition };
  const visibleQs = qs.filter((q) => !unseenIds.includes(q.id));
  const boxes = [];
  visibleQs.forEach((q) => {
    const d = details[q.id];
    if (!d || !Array.isArray(d.issues)) return;
    d.issues.forEach((it) => {
      boxes.push({ qid: q.id, label: q.label || q.id, desc: it.desc, deduct: it.deduct, type: it.type, box: it.box });
    });
  });
  const visibleMax = Math.round(visibleQs.reduce((a, q) => a + (Number(q.max) || 0), 0) * 10) / 10;
  const visibleScore = Math.round(visibleQs.reduce((a, q) => a + (scores[q.id] || 0), 0) * 10) / 10;
  const complete = !!qs.length && (visibleQs.length ? graded === visibleQs.length : unseenIds.length === qs.length);
  if (complete) {
    out.scores = scores;
    out.details = qs.map((q) => details[q.id]).filter(Boolean);
    out.score = visibleScore;
    out.visibleScore = visibleScore;
    out.visibleMax = visibleMax;
    out.unseen = unseenIds;
    out.boxes = boxes;
    out.reason = reasonParts.join('；');
    out.confidence = minConf;
    out.needsReview = needsReview;
  } else {
    out.scores = null; // 旧格式只有识别文本或缺分时，交由上层按旧规则处理
    out.unseen = unseenIds;
    out.boxes = boxes;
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

function resourceFile(rel) {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'app.asar.unpacked', 'resources', rel);
  }
  return path.join(__dirname, '..', 'resources', rel);
}

function findPython() {
  const candidates = [];
  if (process.env.XQ_PYTHON) candidates.push(process.env.XQ_PYTHON);
  candidates.push(resourceFile('python/python.exe'));
  candidates.push('python', 'py');
  for (const c of candidates) {
    if (c === 'python' || c === 'py') return c;
    if (c && fs.existsSync(c)) return c;
  }
  return null;
}

function runUiBridge(args, timeoutMs) {
  const py = findPython();
  const script = resourceFile('uia_bridge.py');
  if (!py) return Promise.reject(new Error('未找到 Python 运行环境，无法驱动本机 AI 对话窗口。请安装 Python 3，或联系管理员在安装包中附带运行环境。'));
  if (!fs.existsSync(script)) return Promise.reject(new Error('缺少桌面对话桥接模块 uia_bridge.py'));
  return new Promise((resolve, reject) => {
    const cmdArgs = (py === 'py' ? ['-3', script] : [script]).concat(args);
    const child = spawn(py, cmdArgs, {
      windowsHide: true,
      env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' })
    });
    let out = '', err = '', settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child.kill(); } catch (e) { /* ignore */ }
      reject(new Error('本机 AI 对话窗口响应超时，请确认该软件已打开并停留在对话界面。'));
    }, timeoutMs || 190000);
    child.stdout.on('data', (d) => { out += d.toString(); });
    child.stderr.on('data', (d) => { err += d.toString(); });
    child.on('error', (e) => { if (!settled) { settled = true; clearTimeout(timer); reject(e); } });
    child.on('close', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const line = out.trim().split(/\r?\n/).filter(Boolean).pop() || '';
      let data = null;
      try { data = JSON.parse(line); } catch (e) {
        reject(new Error('桌面对话桥接输出异常：' + (out || err).slice(0, 200)));
        return;
      }
      if (!data || data.ok !== true) {
        const error = new Error((data && data.error) || err.slice(0, 200) || '本机 AI 对话窗口调用失败');
        // 模型只用文字写了分数而没有 JSON 时，把窗口里的整段回复带给上层做分数提取。
        if (data && data.text) error.partialText = String(data.text);
        reject(error);
      } else {
        resolve(data);
      }
    });
  });
}

function mainWindowHwndArg() {
  try {
    if (!mainWindow || mainWindow.isDestroyed()) return '';
    const buf = mainWindow.getNativeWindowHandle();
    if (!buf || !buf.length) return '';
    return (buf.length >= 8 ? buf.readBigUInt64LE(0) : BigInt(buf.readUInt32LE(0))).toString();
  } catch (e) { return ''; }
}

async function chatRaw(mode, prompt, image, task) {
  const app = mode === 'workbuddy-chat' ? 'workbuddy' : 'doubao';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xq-chat-'));
  try {
    const promptFile = path.join(tmp, 'prompt.txt');
    fs.writeFileSync(promptFile, prompt, 'utf8');
    // 把阅卷软件自己的窗口句柄交给桥接：WorkBuddy/豆包 最小化或被阅卷窗口盖住时，
    // 桥接会临时让路/恢复窗口完成输入，发送完再把阅卷窗口切回前台。
    const selfHwnd = mainWindowHwndArg();
    const args = ['grade', '--app', app, '--prompt-file', promptFile, '--timeout', '150', '--task', task || 'grade'];
    if (selfHwnd) args.push('--self-hwnd', selfHwnd);
    // 生成评分细则时允许只发文字题目、不带图片。
    if (image) {
      const m = /^data:image\/([a-zA-Z0-9+.-]+);base64,([\s\S]+)$/.exec(image || '');
      if (!m) throw new Error('图片数据格式不正确，无法交给本机 AI 对话窗口');
      const ext = /png/i.test(m[1]) ? 'png' : (/jpe?g/i.test(m[1]) ? 'jpg' : 'png');
      const imgFile = path.join(tmp, 'homework.' + ext);
      fs.writeFileSync(imgFile, Buffer.from(m[2], 'base64'));
      args.push('--image', imgFile);
    }
    // 严格按用户所选引擎执行：选了 WorkBuddy 就只驱动 WorkBuddy 窗口，
    // 忙碌、待授权或超时都原样报错，绝不静默改走豆包。
    return await runUiBridge(args, 195000);
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
}

// 兜底：模型已给出分数但没按 JSON 回复（例如只写了“第20题得8分”）时，
// 按题号/键名提取分数回填，并标低置信度待老师复核，避免“明明给了分却不回填”。
function salvageGradeFromText(text, rubric) {
  const s = String(text || '');
  const qs = (rubric && rubric.questions) || [];
  if (!s || !qs.length) return null;
  const items = {};
  let any = false;
  qs.forEach((q, i) => {
    const max = Number(q.max) || 0;
    const label = String(q.label || '').trim();
    const tags = [q.id, label, '第' + (i + 1) + '题', label ? '第' + label + '题' : '']
      .filter(Boolean)
      .map((x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    let val = null;
    for (const tag of tags) {
      const re = new RegExp(tag + '[^\\n。；;]{0,160}?(?:得分|给分|判分|应得|得|给|判|评|打)\\s*[:：]?\\s*(\\d+(?:\\.\\d+)?)\\s*分');
      const m = re.exec(s);
      if (m) { val = Number(m[1]); break; }
    }
    if (val === null) {
      // “第2题得满分”“第2题满分 10 分”：没有写具体得分数字时按该题满分记，仍标待复核。
      for (const tag of tags) {
        if (new RegExp(tag + '[^\\n。；;]{0,40}?满分').test(s)) { val = max; break; }
      }
    }
    if (val === null && qs.length === 1) {
      const patterns = [
        /(?:得分|应得|得)\s*[:：]?\s*(\d+(?:\.\d+)?)\s*分/,
        /给\s*(?:满分|分)\s*[:：]?\s*(\d+(?:\.\d+)?)\s*分/,
        /(?:判分|评分|打分)\s*[:：]?\s*(\d+(?:\.\d+)?)\s*分/
      ];
      for (const re of patterns) {
        const m = s.match(re);
        if (!m) continue;
        const n = Number(m[1]);
        if (Number.isFinite(n) && n >= 0 && n <= max) { val = n; break; }
      }
    }
    if (val !== null && Number.isFinite(val) && val >= 0 && val <= max) {
      items[q.id] = { text: '', score: val, reason: '模型以文字给出分数，已自动提取，请老师核对', confidence: 0.55 };
      any = true;
    }
  });
  return any && Object.keys(items).length === qs.length ? { items } : null;
}

async function chatGrade(mode, rubric, image, opts) {
  const modelName = (mode === 'workbuddy-chat' ? 'WorkBuddy' : '豆包') + '对话窗口';
  let r;
  try {
    r = await chatRaw(mode, buildGradingPrompt(rubric, opts), image);
  } catch (e) {
    // 模型已在窗口里给出文字分数时，从桥接带回的最后回复中提取分数并回填，不让已判的分白白丢掉。
    const partial = String((e && e.partialText) || '');
    if (partial) {
      const salv = salvageGradeFromText(partial, rubric);
      if (salv) {
        const snorm = normalizeModelGrade(salv, rubric);
        if (snorm && snorm.scores) return Object.assign({ model: modelName }, snorm);
      }
    }
    throw e;
  }
  const text = String(r.text || '');
  let obj = parseLooseJson(text);
  if (!obj || !obj.items) {
    const ex = extractKeyObjects(text, rubric.questions.map((q) => q.id));
    if (Object.keys(ex).length) obj = { items: ex };
  }
  if (!obj) obj = salvageGradeFromText(text, rubric);
  if (!obj) throw new Error('本机 AI 对话没有返回可解析的判分 JSON：' + text.slice(0, 160));
  const norm = normalizeModelGrade(obj, rubric);
  if (!norm.scores) throw new Error('本机 AI 对话判分结果缺少逐题得分：' + text.slice(0, 160));
  return Object.assign({ model: modelName }, norm);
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

async function localCliRaw(prompt, image) {
  const wb = findWorkBuddyCli();
  if (!wb) throw new Error('未检测到本机已安装的 WorkBuddy，无法使用本机大模型；请改用其他批改方式，或先安装 WorkBuddy 桌面端。');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xq-local-ai-'));
  try {
    let finalPrompt = prompt;
    let hasImage = false;
    if (image) {
      const m = /^data:image\/([a-zA-Z0-9+.-]+);base64,([\s\S]+)$/.exec(image);
      if (!m) throw new Error('图片数据格式不正确，无法交给本机大模型');
      const ext = /png/i.test(m[1]) ? 'png' : (/jpe?g/i.test(m[1]) ? 'jpg' : 'png');
      const imgFile = 'homework.' + ext;
      fs.writeFileSync(path.join(tmp, imgFile), Buffer.from(m[2], 'base64'));
      finalPrompt = '请先用 Read 工具读取当前目录图片 ' + imgFile + '，然后完成下面的任务。' + prompt;
      hasImage = true;
    }
    const args = ['-p', '--output-format', 'json', '--model', 'glm-5v-turbo'];
    if (hasImage) args.push('--tools', 'Read');
    args.push('--no-session-persistence', finalPrompt);
    const res = await runCli(wb.runtime, wb.cli, args, tmp, 120000);
    const combined = ((res.out || '') + '\n' + (res.err || '')).trim();
    if (/Authentication required|Please use \/login|not logged in|未登录|请登录/i.test(combined)) {
      throw new Error('本机 WorkBuddy 命令行尚未登录（桌面端登录不会同步给命令行），无法静默调用本机大模型。请改用“本机 WorkBuddy 技能接口”，或先在命令行完成登录。');
    }
    let content = (res.out || '').trim();
    let parsed = null;
    try { parsed = JSON.parse(content); } catch (e) { /* output-format json may wrap */ }
    if (parsed && typeof parsed === 'object') {
      const errMsg = extractModelError(parsed, content);
      if (errMsg) {
        if (/auth|login|未登录/i.test(errMsg)) throw new Error('本机 WorkBuddy 命令行尚未登录，无法静默调用本机大模型。');
        throw new Error('本机大模型返回错误：' + errMsg);
      }
      if (typeof parsed.result === 'string' && parsed.result.trim()) content = parsed.result;
      else if (typeof parsed.content === 'string' && parsed.content.trim()) content = parsed.content;
      else if (parsed.result && typeof parsed.result === 'object') content = JSON.stringify(parsed.result);
    }
    content = String(content || '').trim();
    if (!content) throw new Error('本机大模型没有返回内容：' + (combined || '（空响应）').slice(0, 160));
    return { content, model: 'local-workbuddy' };
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
}

async function localAiGrade(payload, rubric, image) {
  const r = await localCliRaw(buildGradingPrompt(rubric, { answerOnly: !!(payload && payload.answerOnly), photoMode: !!(payload && payload.photoMode) }), image);
  let obj = parseLooseJson(r.content);
  if (!obj || !obj.items) {
    const ex = extractKeyObjects(r.content, rubric.questions.map((q) => q.id));
    if (Object.keys(ex).length) obj = { items: ex };
  }
  if (!obj) {
    try { obj = parseJsonFromModel(r.content); } catch (e) { obj = null; }
  }
  if (!obj || typeof obj !== 'object') throw new Error('本机大模型没有返回可解析的判分 JSON：' + r.content.slice(0, 160));
  const norm = normalizeModelGrade(obj, rubric);
  return Object.assign({ model: r.model }, norm);
}

async function callWorkBuddySkill(prompt, image) {
  const url = process.env.WORKBUDDY_VLM_CHAT_URL;
  const token = process.env.WORKBUDDY_VLM_AUTH_TOKEN;
  const ctx = process.env.WORKBUDDY_VLM_CONTEXT;
  const model = process.env.WORKBUDDY_VLM_MODEL || 'kinfra-office-agent';
  if (!url || !token || !ctx) {
    throw new Error('本机 WorkBuddy 技能接口未启用：只有从 WorkBuddy 启动本软件（技能/命令子进程）才能使用；直接双击打开时请改用“通义千问 API”模式。');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180000);
  const userContent = [];
  if (image) userContent.push({ type: 'image_url', image_url: { url: image } });
  userContent.push({ type: 'text', text: prompt });
  let text;
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token, 'x-workbuddy-mcp-context': ctx },
      body: JSON.stringify({ model, stream: true, temperature: 0, messages: [{ role: 'user', content: userContent }] }),
      signal: controller.signal
    });
    if (!resp.ok) {
      const detail = (await resp.text()).slice(0, 200);
      throw new Error('WorkBuddy 本地视觉接口 HTTP ' + resp.status + '：' + detail);
    }
    text = await resp.text();
  } finally {
    clearTimeout(timer);
  }
  let content = '';
  for (const line of text.split(/\r?\n/)) {
    const s = line.trim();
    if (!s.startsWith('data:')) continue;
    const payload = s.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;
    try {
      const obj = JSON.parse(payload);
      for (const ch of (obj.choices || [])) {
        const delta = ch.delta || {};
        if (delta.content) content += delta.content;
      }
    } catch (e) { /* ignore non-json line */ }
  }
  content = content.trim();
  if (!content) throw new Error('WorkBuddy 本地视觉接口没有返回内容');
  return { content, model };
}

// 长回复经 UIA 文本节点分行重组后，字符串值里可能混入真实换行/制表符（JSON 不允许裸控制字符）。
// 只在字符串内部把控制字符转义，结构空白与键名保持不变。
function repairJsonControls(text) {
  let out = '';
  let instr = false, esc = false;
  for (const ch of String(text || '')) {
    if (instr) {
      if (esc) { out += ch; esc = false; continue; }
      if (ch === '\\') { out += ch; esc = true; continue; }
      if (ch === '"') { instr = false; out += ch; continue; }
      if (ch === '\n') { out += '\\n'; continue; }
      if (ch === '\r') continue;
      if (ch === '\t') { out += '\\t'; continue; }
      if (ch < ' ') continue;
      out += ch;
    } else {
      if (ch === '"') instr = true;
      out += ch;
    }
  }
  return out;
}

function parseJsonTry(s) {
  try { return JSON.parse(s); } catch (e) { /* try repaired control chars */ }
  const fixed = repairJsonControls(s);
  if (fixed !== s) { try { return JSON.parse(fixed); } catch (e) { /* fall through */ } }
  return undefined;
}

function parseLooseJson(text) {
  const s = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const v = parseJsonTry(s);
  if (v !== undefined) return v;
  const a = s.indexOf('{');
  if (a < 0) return null;
  // 扫描顶层平衡对象：兼容单个对象、连续多个对象（"}{" 或 "},{" 连接，常出现在模型漏写外层 questions 数组时）。
  const parts = [];
  let depth = 0, instr = false, esc = false, start = -1, bad = false;
  for (let j = a; j < s.length; j++) {
    const c = s[j];
    if (instr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') instr = false;
      continue;
    }
    if (c === '"') { instr = true; continue; }
    if (c === '{') {
      if (depth === 0) start = j;
      depth++;
      continue;
    }
    if (c === '}') {
      depth--;
      if (depth === 0 && start >= 0) {
        const obj = parseJsonTry(s.slice(start, j + 1));
        if (obj === undefined) { bad = true; break; }
        parts.push(obj);
        start = -1;
      } else if (depth < 0) { depth = 0; start = -1; }
    }
  }
  if (bad || !parts.length) return null;
  return parts.length === 1 ? parts[0] : parts;
}

function extractKeyObjects(text, ids) {
  const out = {};
  const s = String(text || '');
  for (const id of ids) {
    const re = new RegExp('"' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"\\s*:\\s*\\{');
    const m = re.exec(s);
    if (!m) continue;
    const start = m.index + m[0].length - 1;
    let depth = 0, instr = false, esc = false;
    for (let j = start; j < s.length; j++) {
      const c = s[j];
      if (instr) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === '"') instr = false;
      } else {
        if (c === '"') instr = true;
        else if (c === '{') depth++;
        else if (c === '}') { depth--; if (depth === 0) { try { out[id] = JSON.parse(s.slice(start, j + 1)); } catch (e) { /* ignore */ } break; } }
      }
    }
  }
  return out;
}

const parseLocalVlmMode = localModels.parseLocalVlmMode;

// 直接调用本机扫描到的本地大模型；同一地址若在接口设置保存过 Key 则一并带上。
async function callLocalVision(lv, prompt, image) {
  const cfg = readAiConfig();
  const key = (cfg.apiKey && cfg.baseUrl && cfg.baseUrl.replace(/\/+$/, '') === lv.base) ? cfg.apiKey : '';
  return await localModels.chatLocalVlm(lv, prompt, image, key);
}

async function callVisionApi(mode, prompt, image) {
  const provider = mode === 'ark' ? 'ark' : 'dashscope';
  const cfg = provider === 'ark' ? readArkConfig() : readAiConfig();
  // 本机回环地址（如 Ollama / vLLM 的 Qwen3-VL）不需要 API Key，可直接直连。
  const localBase = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/|$)/i.test(cfg.baseUrl || '');
  const useDirect = !!cfg.apiKey || (provider === 'dashscope' && localBase);
  const proxyUrl = process.env.XQ_GRADING_AI_PROXY || 'https://wscls.cn/api/grading-ai';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  const userContent = [];
  if (image) userContent.push({ type: 'image_url', image_url: { url: image } });
  userContent.push({ type: 'text', text: prompt });
  const reqBody = {
    messages: [{ role: 'user', content: userContent }],
    temperature: 0
  };
  if (useDirect) reqBody.model = cfg.model;
  else if (provider === 'ark') reqBody.provider = 'ark';
  const headers = { 'Content-Type': 'application/json' };
  if (cfg.apiKey) headers['Authorization'] = 'Bearer ' + cfg.apiKey;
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
  if (!content) throw new Error('视觉模型没有返回内容');
  return { content, model: cfg.model || provider };
}

async function aiGrade(payload) {
  const rubric = payload && payload.rubric;
  if (!rubric || !Array.isArray(rubric.questions) || !rubric.questions.length) throw new Error('缺少评分细则');
  const image = payload && payload.imageBase64;
  if (!image) throw new Error('缺少图片数据');
  const gradeOpts = { answerOnly: !!payload.answerOnly, photoMode: !!payload.photoMode };
  if (payload.mode === 'local') return await localAiGrade(payload, rubric, image);
  if (payload.mode === 'doubao-chat' || payload.mode === 'workbuddy-chat') {
    return await chatGrade(payload.mode, rubric, image, gradeOpts);
  }
  const prompt = buildGradingPrompt(rubric, gradeOpts);
  const localVlm = parseLocalVlmMode(payload.mode);
  if (localVlm) {
    const lr = await callLocalVision(localVlm, prompt, image);
    let lobj = null;
    try { lobj = parseJsonFromModel(lr.content); } catch (e) { lobj = null; }
    if (!lobj) lobj = salvageGradeFromText(lr.content, rubric);
    if (!lobj) throw new Error('本机大模型没有返回可解析的判分 JSON：' + String(lr.content || '').slice(0, 160));
    const lnorm = normalizeModelGrade(lobj, rubric);
    return Object.assign({ model: lr.model + '（本机大模型）' }, lnorm);
  }
  if (payload.mode === 'workbuddy') {
    const r = await callWorkBuddySkill(prompt, image);
    let obj = parseLooseJson(r.content);
    if (!obj || !obj.items) {
      const ex = extractKeyObjects(r.content, rubric.questions.map((q) => q.id));
      if (Object.keys(ex).length) obj = { items: ex };
    }
    if (!obj) obj = salvageGradeFromText(r.content, rubric);
    if (!obj) throw new Error('WorkBuddy 本地模型返回不是合法 JSON：' + r.content.slice(0, 140));
    const norm = normalizeModelGrade(obj, rubric);
    return Object.assign({ model: r.model }, norm);
  }
  const result = await callVisionApi(payload.mode, prompt, image);
  let obj = null;
  try { obj = parseJsonFromModel(result.content); } catch (e) { obj = null; }
  if (!obj) obj = salvageGradeFromText(result.content, rubric);
  if (!obj) throw new Error('视觉模型返回不是合法 JSON：' + String(result.content || '').slice(0, 160));
  const norm = normalizeModelGrade(obj, rubric);
  return Object.assign({ model: result.model }, norm);
}

// 评分细则共用的严谨性底线：只写一次，避免模型把重复的套话逐题抄一遍导致回复过长。
const STRICT_RUBRIC_RULES =
  '【评分细则严谨性（共用底线，不必逐题展开）】solution 每步写出依据（题干条件、定义、定理名称）；' +
  'gradingSuggestion 的得分点按步骤逐条标分、合计等于满分，并写明依据不合法、循环论证、用错条件或定理、只写结论无依据的步骤不给分；' +
  '纯证明题只写对结论约给满分 10%，核心论证无效时整题不超过 20%；简述常见错误扣分，小瑕疵只轻扣、不整题判 0。\n';

function buildRubricFromTextPrompt(text, totalHint) {
  const total = Number(totalHint) || 100;
  return '你是阅卷题目整理与评分细则设计助手。请把老师提供的题目文字整理成需要批改的每道题，并为每题写简短评分要点。\n' +
    '老师提供的题目文字：\n' + String(text || '').trim() + '\n' +
    '规则：\n' +
    '1) title 填作业主题或标题，不要编造学生姓名；label 照抄原文的真实题号，原文没有题号按顺序写“第1题”等，禁止用 Q1/Q2/Q3；prompt 只保留题目原文与必要小问，不要含学生答案。\n' +
    '2) 分值优先照抄文字中写明的分值（如“本题10分”“每小题5分”），max 照抄并令 scoreFromPaper 为 true；若只在标题或大题处写了一个整题总分且下面包含多道小题，则各小题 max 合计必须等于该整题总分，禁止把整题总分抄给每一小题；只有文字完全没写分值时，才用总分 ' + total + ' 分分配，并令 scoreFromPaper 为 false。\n' +
    '3) 每题先自己想清答案，再填两栏：solution 写关键解题步骤（约 100 字以内）；gradingSuggestion 用“满分条件；分步给分（每条带分值）；常见错误扣分”写清（约 180 字以内）。禁止只写“按步骤给分”“参考标准答案”之类空话。\n' +
    '4) 回复要短：不要大段抄写通用原则，不要寒暄或复述题目。\n' +
    STRICT_RUBRIC_RULES +
    '5) 这是纯文字整理任务：禁止调用任何工具、禁止读写文件、禁止运行命令、禁止输出分析过程，只在回复正文里直接给出 JSON。\n' +
    '只输出严格 JSON，不要 markdown，不要解释：{"title":"...","questions":[{"label":"题号","prompt":"题目原文","max":分值数字,"scoreFromPaper":true或false,"solution":"关键解题步骤","gradingSuggestion":"满分条件；分步给分；常见错误扣分"}]}。题目以老师提供的文字为准，看不清或不完整之处不要编造题目条件，可在对应 gradingSuggestion 中注明“题干待老师补充”。';
}

function buildDetectPrompt(totalHint, kind) {
  const total = Number(totalHint) || 100;
  const questionOnly = kind === 'question';
  return '你是阅卷题目识别助手。请读取图片中的' + (questionOnly ? '题目页（试卷或课本题目，可能没有学生作答）' : '作业或试卷') + '，识别标题、需要批改的题目（含小问），给出每题满分与简短评分要点。\n' +
    '规则：\n' +
    '1) title 填作业主题或题目名称（如“因式分解”），不要把学生姓名当作标题；label 照抄图片里的真实题号，禁止使用 Q1、Q2、Q3；prompt 只写题目原文（数学式与文字题干），不要包含学生姓名、学号、学生作答、涂改或“不会”等字样。\n' +
    '2) 每题分值以卷面印的分值为准（如“本题 10 分”）：max 原样填该分值，scoreFromPaper 填 true；若卷面只在标题或大题处标了一个整题总分（如“计算题（10分）”下含 5 道小题），则各小题 max 合计必须正好等于该整题总分（10 分 5 小题可各 2 分），禁止把整题总分抄给每一小题；只有整张图完全没有标注任何分值时，才按默认总分 ' + total + ' 分分配，并令 scoreFromPaper 为 false。\n' +
    '3) 每题先自己想清答案，再填两栏：solution 写关键解题步骤（约 100 字以内）；gradingSuggestion 用“满分条件；分步给分（每条带分值）；常见错误扣分”三句短话写清（约 180 字以内）。禁止只写“按步骤给分”之类空话。\n' +
    '【逐题核算·严禁马虎】先自己独立解出每题（每道算式重新计算一遍，证明/应用/解答题按合法依据逐步推出），把正确结果写进 solution；再核对卷面上每个小题的实际写法，不能因为外观、题号顺序或前面题目正确就默认正确。solution 给出的标准答案必须是自己算出来的，不是抄学生写的。\n' +
    '4) 回复要短：不要逐题展开通用原则（如小瑕疵扣分、潦草辨认、空白给 0 分，这些阅卷程序已统一处理），不要复述题目，不要寒暄或写大段分析。\n' +
    STRICT_RUBRIC_RULES +
    '这是纯识别输出任务：禁止调用任何工具、禁止读写文件、禁止运行命令、禁止输出分析过程，只在回复正文里直接给出 JSON。\n' +
    '只输出严格 JSON，不要 markdown，不要解释：{"title":"...","questions":[{"label":"题号","prompt":"题目原文","max":分值数字,"scoreFromPaper":true或false,"solution":"关键解题步骤","gradingSuggestion":"满分条件；分步给分；常见错误扣分"}]}。只识别图片中实际出现的题目，看不清不要编造；卷面分值是硬约束：整题标 10 分时各小题分值合计只能是 10，绝不能每题都填 10。';
}

// 模型生成的细则若漏掉严谨性约束，兜底补上，避免批改时把循环论证、乱用条件当成有效步骤给分。
function ensureStrictNote(note) {
  let s = String(note || '').trim();
  if (!s) return s;
  const hasCircular = /循环论证|待证结论|把结论当/.test(s);
  const hasBasisRule = /依据.{0,6}(不合法|不成立|错误|无效|不足)|无依据|不给分|依据合法/.test(s);
  if (!hasCircular || !hasBasisRule) {
    s += '\n【严谨性补充】每个得分点须有合法依据（题干条件/定义/定理）；只写结论、循环论证、用未给条件、对应关系写错、判定定理用错的步骤不得分；纯证明题结论分约为满分 10%（10 分题 1 分），核心论证无效时整题不超过满分 20%。';
  }
  return s;
}

function normalizeDetected(obj) {
  const rawQs = Array.isArray(obj && obj.questions) ? obj.questions : [];
  const questions = [];
  rawQs.forEach((q, i) => {
    if (!q || typeof q !== 'object') return;
    let promptText = String(q.prompt || '').trim();
    // 抓取可能漏掉题干文本；仅当该题还有其他有效字段时保留占位，交给老师核对补填。
    if (!promptText) {
      const hasOther = String(q.label || '').trim() || String(q.solution || '').trim() || String(q.gradingSuggestion || '').trim();
      if (!hasOther) return;
      promptText = '（题干未识别，请核对补填）';
    }
    let max = Number(q.max);
    if (!Number.isFinite(max) || max <= 0) max = 10;
    max = Math.round(Math.min(1000, max) * 10) / 10;
    const label = String(q.label || ('第' + (i + 1) + '题')).trim().replace(/^[Qq]\s*(\d+)$/, '$1') || ('第' + (i + 1) + '题');
    // 兼容模型可能使用的不同字段名：解题过程与评分细则都收回评分设置，不能只留答案。
    const solution = String(q.solution || q.standardSolution || q.solve || q.answerProcess || q.analysis || '').trim();
    const suggestion = String(q.gradingSuggestion || q.grading_suggestion || q.scoringSuggestion || q.rubric || q.scoringRule || q.note || '').trim();
    let note = suggestion;
    if (solution && !suggestion) {
      note = '【解题过程】' + solution + '\n【评分细则】模型未单独返回，请核对并按解题步骤补充每步分值。';
    } else if (solution && suggestion && suggestion.indexOf(solution) === -1) {
      note = '【解题过程】' + solution + '\n【评分细则】' + suggestion;
    } else if (solution && suggestion) {
      note = suggestion;
    }
    note = ensureStrictNote(note);
    const printed = q.scoreFromPaper === true || q.scoreFromPaper === 'true' || q.scoreFromPaper === 1;
    const hasRubric = /分/.test(note) && /步骤|得分|满分|扣/.test(note);
    questions.push({ label, prompt: promptText, max, note, printed, hasRubric });
  });
  if (!questions.length) throw new Error('模型没有识别出题目');
  return { title: String((obj && obj.title) || '自动识别题目').trim() || '自动识别题目', questions };
}

function applyTotalBudget(detected, totalHint) {
  // 卷面已印有分值的题目（如“本题 10 分”）必须按卷面分计，绝不再用默认总分给改写成 100。
  if (detected.questions.some((q) => q.printed)) return detected;
  const target = Number(totalHint) || 0;
  const sum = detected.questions.reduce((a, q) => a + q.max, 0);
  if (target > 0 && sum > 0 && Math.abs(sum - target) > 0.05) {
    let acc = 0;
    detected.questions.forEach((q, i) => {
      if (i === detected.questions.length - 1) q.max = Math.round((target - acc) * 10) / 10;
      else { q.max = Math.round((q.max / sum * target) * 10) / 10; acc += q.max; }
    });
  }
  return detected;
}

function parseDetectedContent(content, label) {
  let obj = parseLooseJson(content);
  // 模型有时直接给出多个题目对象（数组或 "},{" 连接），没有外层 {"title","questions":[...]} 包装，这里统一收口。
  if (Array.isArray(obj)) obj = { title: '自动识别题目', questions: obj };
  else if (obj && typeof obj === 'object' && !Array.isArray(obj.questions) &&
           (obj.label || obj.prompt) && (obj.solution || obj.gradingSuggestion || obj.max != null)) {
    obj = { title: '自动识别题目', questions: [obj] };
  }
  if (!obj || !Array.isArray(obj.questions)) {
    try { obj = parseJsonFromModel(content); } catch (e) {
      throw new Error(label + '结果不是合法 JSON：' + String(content || '').slice(0, 140));
    }
    if (Array.isArray(obj)) obj = { title: '自动识别题目', questions: obj };
  }
  return normalizeDetected(obj);
}

// 统一按老师当前选择的批改方式做一次“文字/图片 → 文字”的模型调用，
// 题目识别、题目整理与评分细则生成、评分细则修改都走这里，六种批改方式全部可用。
async function aiComplete(mode, prompt, image, task) {
  if (mode === 'doubao-chat' || mode === 'workbuddy-chat') {
    const r = await chatRaw(mode, prompt, image || null, task || 'grade');
    return { content: String(r.text || ''), model: mode === 'workbuddy-chat' ? 'WorkBuddy对话窗口' : '豆包对话窗口' };
  }
  if (mode === 'local') return await localCliRaw(prompt, image || null);
  if (mode === 'workbuddy') return await callWorkBuddySkill(prompt, image || '');
  const localVlm = parseLocalVlmMode(mode);
  if (localVlm) {
    const lr = await callLocalVision(localVlm, prompt, image || '');
    return { content: lr.content, model: lr.model + '（本机大模型）' };
  }
  if (mode === 'api' || mode === 'ark') {
    const r = await callVisionApi(mode, prompt, image || '');
    return { content: r.content, model: r.model };
  }
  throw new Error('未选择可用的批改方式，请先在“批改方式”中选择本机已扫描到的本地大模型、本机豆包对话、本机 WorkBuddy 对话或 API。');
}

async function detectQuestions(payload) {
  const image = payload && payload.imageBase64;
  if (!image) throw new Error('缺少图片数据');
  const prompt = buildDetectPrompt(payload && payload.totalHint);
  const mode = (payload && payload.mode) || 'api';
  const chatMode = mode === 'doubao-chat' || mode === 'workbuddy-chat';
  const maxTries = chatMode ? 2 : 1;
  let lastErr = null;
  for (let attempt = 1; attempt <= maxTries; attempt++) {
    try {
      const r = await aiComplete(mode, prompt, image, 'detect');
      const content = String(r.content || '');
      if (!content) throw new Error('当前批改方式没有返回题目识别结果');
      const detected = parseDetectedContent(content, '题目识别');
      return applyTotalBudget(detected, payload && payload.totalHint);
    } catch (e) {
      lastErr = e;
      const msg = String((e && e.message) || e || '');
      // 只对超时、解析失败、识别为空重试；窗口未开、授权未处理、忙碌等直接报错，避免白等一整轮。
      const retryable = /超时|没有识别出题目|不是合法 JSON|没有返回|未返回|无法解析/.test(msg);
      if (attempt < maxTries && retryable) {
        log('ai detect attempt ' + attempt + ' failed, retrying once:', msg.slice(0, 120));
        await new Promise((res) => setTimeout(res, 1200));
        continue;
      }
      throw e;
    }
  }
  throw lastErr;
}

// “只批答案”模式第一步：根据老师导入的题目（照片或文字）整理题目并生成评分细则（步骤分、扣分点、小瑕疵轻扣）。
async function prepareRubric(payload) {
  const text = String((payload && payload.text) || '').trim();
  const image = payload && payload.imageBase64;
  if (!text && !image) throw new Error('请先导入题目照片或粘贴题目文字');
  const totalHint = Number(payload && payload.totalHint) || 100;
  const mode = (payload && payload.mode) || '';
  const prompt = text ? buildRubricFromTextPrompt(text, totalHint) : buildDetectPrompt(totalHint, 'question');
  const r = await aiComplete(mode, prompt, text ? null : image, 'rubric');
  const content = String(r.content || '');
  if (!content) throw new Error('当前批改方式没有返回评分细则');
  const detected = parseDetectedContent(content, '评分细则生成');
  return applyTotalBudget(detected, totalHint);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) { mainWindow.show(); mainWindow.focus(); }
  });

  app.whenReady().then(async () => {
    buildMenu();
    // 拍照评分需要调用高拍仪/摄像头：只对阅卷软件自己的页面（本地页面与阅卷站点）放行 media 权限。
    const mediaAllowedOrigin = (url) => {
      try {
        const u = new URL(url);
        return u.protocol === 'file:' || u.hostname === '127.0.0.1' || u.hostname === 'localhost' || /(^|\.)wscls\.cn$/i.test(u.hostname);
      } catch (e) { return false; }
    };
    try {
      session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => {
        if (permission !== 'media') return callback(true);
        const from = (details && details.requestingUrl) || (wc && typeof wc.getURL === 'function' ? wc.getURL() : '');
        const mine = !!(wc && mainWindow && wc === mainWindow.webContents);
        callback(mine || mediaAllowedOrigin(from));
      });
      session.defaultSession.setPermissionCheckHandler((wc, permission, requestingOrigin) => {
        if (permission !== 'media') return true;
        const mine = !!(wc && mainWindow && wc === mainWindow.webContents);
        return mine || mediaAllowedOrigin(requestingOrigin);
      });
    } catch (e) { log('camera permission handler failed', e && e.message); }
    try {
      localPageUrl = await startLocalPageServer();
      log('local grading page ready', localPageUrl);
    } catch (e) {
      log('local grading page failed', e && e.message);
    }
    createMainWindow();
    ipcMain.handle('xq-rpc', async (_evt, payload) => {
      try {
        return await handleRpc(payload && payload.method, payload && payload.params);
      } catch (e) {
        log('rpc failed', payload && payload.method, e && e.message);
        throw e;
      }
    });
    ipcMain.handle('xq-ai-config', async (_evt, payload) => {
      const file = path.join(app.getPath('userData'), 'ai-config.json');
      let cur = {};
      try { if (fs.existsSync(file)) cur = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch (e) { cur = {}; }
      if (payload && payload.action === 'save') {
        const baseUrl = String(payload.baseUrl || '').trim() || 'https://dashscope.aliyuncs.com/compatible-mode/v1';
        const model = String(payload.model || '').trim() || 'qwen3-vl-plus';
        cur.baseUrl = baseUrl;
        cur.model = model;
        // 密码框留空表示不修改已保存的 Key；本地回环地址可以没有 Key。
        if (String(payload.apiKey || '').trim()) cur.apiKey = String(payload.apiKey).trim();
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, JSON.stringify(cur, null, 2), 'utf8');
      }
      const cfg = readAiConfig();
      return { ok: true, baseUrl: cfg.baseUrl, model: cfg.model, hasKey: !!cfg.apiKey, file };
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
    ipcMain.handle('xq-ai-detect', async (_evt, payload) => {
      const started = Date.now();
      try {
        const result = await detectQuestions(payload || {});
        log('ai detect ok', (Date.now() - started) + 'ms', result.questions.length + ' questions');
        return result;
      } catch (e) {
        log('ai detect failed', e && e.message);
        throw e;
      }
    });
    ipcMain.handle('xq-ai-rubric', async (_evt, payload) => {
      const started = Date.now();
      try {
        const result = await prepareRubric(payload || {});
        log('ai rubric ok', (Date.now() - started) + 'ms', result.questions.length + ' questions');
        return result;
      } catch (e) {
        log('ai rubric failed', e && e.message);
        throw e;
      }
    });
    ipcMain.handle('xq-local-models', async () => {
      try {
        const r = await localModels.scanLocalModels();
        log('local models scan', 'running=' + r.running.length, 'models=' + r.models.length, 'downloaded=' + r.downloaded.length);
        return r;
      } catch (e) {
        log('local models scan failed', e && e.message);
        return { ok: false, error: String((e && e.message) || e), models: [], running: [], downloaded: [], visionCount: 0 };
      }
    });
    updater.initUpdater(log);
  });

  app.on('window-all-closed', () => {
    if (netWin && !netWin.isDestroyed()) netWin.destroy();
    app.quit();
  });
}
