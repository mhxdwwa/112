/* 学勤管家 · 自动阅卷页
 * - 与学勤管家同源（同一 Cloudflare Pages 站点），从 localStorage.xq_session 读取登录教师
 * - 通过 externally_connectable 与「学勤管家 · 自动阅卷助手」扩展通信，读取本机已登录的七天网络页面
 * - 内置演示模式：用 /grading/demo 下 6 份手写样张验证判分与复核界面
 */
const EXTENSION_ID = 'jikddkclmepeedepncmenjemoacihhgd'; // 固定 manifest key 对应的未打包扩展 ID（离线包/开发者模式）
const STORE_EXTENSION_ID = ''; // Edge 加载项上架通过后填入商店分配的扩展 ID
const STORE_URL = ''; // Edge 加载项上架通过后填入商店详情页地址，可启用“一键安装并开始阅卷”
const ZIP_URL = '/grading/grading-extension.zip';
const DESKTOP_EXE_URL = 'https://mhxdwwa.oss-cn-shenzhen.aliyuncs.com/deskboard-updates/grading-app/XueqinGrading-Setup-0.2.6.exe';

function extensionIds() { return [EXTENSION_ID, STORE_EXTENSION_ID].filter(Boolean); }

let DEFAULT_RUBRIC = null;
let RUBRIC = null;
let DEMO_SAMPLES = null;
let EXT = { state: 'checking', version: '' };
let PORT = null;
let RPC_PENDING = new Map();
let rpcSeq = 0;
let pendingAutoStart = false;
let detailIndex = null, detailTab = 'paper';
let livePendingResolver = null;

const S = { running: false, source: '', total: 0, records: [], timer: null };
let LOCAL_QUEUE = [], LOCAL_SCORES = [], localSeq = 0, localGrading = false, localDetecting = false;
let CAMERA_STREAM = null, CAMERA_BUSY = false, CAMERA_TORCH_ON = false, PHOTO_RESULT_ID = null;
const LOCAL_SCORES_KEY = 'xq_local_scores_v1';
const LOCAL_RUBRIC_KEY = 'xq_rubric_v1';
const LOCAL_MODE_KEY = 'xq_local_mode_v1';
// 阅卷模式：full = 整卷识别（照片含题目与作答）；answers = 只批答案（先导入题目，再批改只有答案的照片）
let LOCAL_MODE = 'full';
// 只批答案模式下，老师已导入题目/生成评分细则并核对确认后才为 true
let localRubricReady = false;

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function fmtRecog(s) { return esc(s).replace(/~~([\s\S]*?)~~/g, '<del>$1</del>'); }

function log(msg, cls) {
  const box = $('log');
  if (!box) return;
  const d = document.createElement('div');
  if (cls) d.className = cls;
  d.textContent = '[' + new Date().toLocaleTimeString('zh-CN', { hour12: false }) + '] ' + msg;
  box.appendChild(d);
  box.scrollTop = box.scrollHeight;
  while (box.children.length > 300) box.removeChild(box.firstChild);
}

/* ---------- 登录会话（同源 localStorage，由学勤管家写入） ---------- */
function getSessionUser() {
  try {
    const raw = localStorage.getItem('xq_session');
    if (!raw) return (window.__xqDesktopShell && window.__xqDesktopUser) ? window.__xqDesktopUser : null;
    const s = JSON.parse(raw);
    if (!s || !s.user) return null;
    return s.user;
  } catch (e) { return null; }
}
function renderLogin() {
  const u = getSessionUser();
  $('who').textContent = u ? ((u.teacherName || '教师') + (u.teacherId ? '（' + u.teacherId + '）' : '')) : '未登录';
  $('loginNotice').style.display = u ? 'none' : '';
}

/* ---------- 工作区页签：本地作业批改 / 七天网络在线阅卷 ---------- */
const TAB_KEY = 'xq_grading_tab_v1';
function switchTab(name) {
  const next = name === 'online' ? 'online' : 'local';
  document.querySelectorAll('.workspace-nav [data-tab]').forEach((btn) => {
    const on = btn.getAttribute('data-tab') === next;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const lp = $('panelLocal'), op = $('panelOnline');
  if (lp) lp.hidden = next !== 'local';
  if (op) op.hidden = next !== 'online';
  try { localStorage.setItem(TAB_KEY, next); } catch (e) { /* ignore */ }
}

/* ---------- 判分规则（与本地原型一致） ---------- */
function norm(s) {
  return String(s || '').replace(/~~[\s\S]*?~~/g, '')
    .replace(/（/g, '(').replace(/）/g, ')').replace(/＋/g, '+').replace(/－|−/g, '-').replace(/＝/g, '=')
    .replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4').replace(/¹/g, '^1')
    .replace(/₀/g, '0').replace(/₁/g, '1').replace(/₂/g, '2').replace(/₃/g, '3').replace(/₄/g, '4')
    .replace(/[ \t　]/g, '');
}
function allHit(pats, t) { return pats.every((p) => new RegExp(p, 'i').test(t)); }
function anyHit(groups, t) { return groups.some((g) => allHit(g, t)); }
function gradeOne(text, q) {
  const t = norm(text);
  for (const p of (q.approx_reject || [])) if (new RegExp(p, 'i').test(t)) return { score: 0, reason: '命中错误写法排除规则（公式误用或符号错误不给分）', confidence: 0.9 };
  if ((q.full || []).length && allHit(q.full, t)) return { score: q.max, reason: '命中全部满分得分点', confidence: 0.94 };
  if (anyHit(q.full_any || [], t)) return { score: q.max, reason: '命中满分写法组（含等价写法）', confidence: 0.93 };
  for (const p of (q.partial || [])) if (new RegExp(p, 'i').test(t)) return { score: 1, reason: '仅命中部分得分点', confidence: 0.84 };
  return { score: 0, reason: '未命中得分点', confidence: 0.78 };
}
function grade(texts, rubric) {
  rubric = rubric || RUBRIC;
  const parts = rubric.questions.map((q) => ({ id: q.id, ...gradeOne(texts[q.id] || '', q) }));
  const vague = rubric.questions.some((q) => /[?？]|看不清|潦草|无法辨认/.test(norm((texts || {})[q.id] || '')));
  const score = parts.reduce((a, b) => a + b.score, 0);
  const reason = parts.map((p) => p.id + ':' + p.score + '分（' + p.reason + '）').join('；');
  const confidence = vague ? 0.35 : Math.min(...parts.map((p) => p.confidence));
  return {
    scores: Object.fromEntries(parts.map((p) => [p.id, p.score])),
    score, reason, details: parts, confidence, needsReview: vague
  };
}
function applyRisk(g, recognition) {
  const risks = Object.keys(recognition || {}).filter((k) => recognition[k] && ((Number(recognition[k].confidence) < 0.6) || recognition[k].risk));
  if (risks.length) {
    g.needsReview = true;
    const minConf = Math.min(...Object.values(recognition).map((r) => Number(r.confidence) || 1));
    g.confidence = Math.min(g.confidence, minConf);
    g.risks = risks;
    g.reason = '手写识别存疑（' + risks.map((k) => k + '：' + (recognition[k].risk || '置信度偏低')).join('；') + '）；' + g.reason;
  }
  return g;
}

/* ---------- 评分细则（可编辑并保存在本机） ---------- */
function cloneJson(x) { return JSON.parse(JSON.stringify(x)); }
function normalizeRubric(raw, fallback) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.questions)) return null;
  const questions = [];
  raw.questions.forEach((q, i) => {
    if (!q || typeof q !== 'object') return;
    const id = String(q.id == null ? '' : q.id).trim() || ('Q' + (i + 1));
    const max = Number(q.max);
    if (!Number.isFinite(max) || max <= 0) return;
    const item = {
      id,
      label: String(q.label || id).trim() || id,
      max: Math.round(max * 10) / 10,
      prompt: String(q.prompt || '').trim(),
      note: String(q.note || '').trim()
    };
    // 保留内置规则判分用的模式字段（七天网络演示 / 规则判分仍可工作）
    ['full', 'full_any', 'partial', 'approx_reject'].forEach((k) => {
      if (Array.isArray(q[k]) && q[k].length) item[k] = q[k];
    });
    questions.push(item);
  });
  if (!questions.length) return null;
  return {
    title: String(raw.title || (fallback && fallback.title) || '评分设置').trim() || '评分设置',
    tz: (fallback && fallback.tz) || raw.tz || '17',
    exam: (fallback && fallback.exam) || raw.exam || '',
    total: Math.round(questions.reduce((a, q) => a + q.max, 0) * 10) / 10,
    questions
  };
}
function rubricSignature(r) {
  return JSON.stringify({ t: r.title, q: (r.questions || []).map((q) => [q.id, q.label, q.prompt, q.max, q.note]) });
}
function loadSavedRubric() {
  try {
    const raw = localStorage.getItem(LOCAL_RUBRIC_KEY);
    if (!raw) return null;
    return normalizeRubric(JSON.parse(raw), DEFAULT_RUBRIC);
  } catch (e) { return null; }
}
function saveRubricToStorage() {
  try { localStorage.setItem(LOCAL_RUBRIC_KEY, JSON.stringify(RUBRIC)); } catch (e) { /* ignore */ }
}

/* ---------- 扩展检测与通信 ---------- */
function isChromiumBrowser() {
  return /(?:Edg|Chrome|Chromium)\//.test(navigator.userAgent || '');
}
function hasChromeRuntime() {
  try { return !!(window.chrome && chrome.runtime && chrome.runtime.sendMessage); } catch (e) { return false; }
}
function pingOne(id) {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => { if (!settled) { settled = true; resolve({ ok: false, timeout: true, error: '扩展响应超时' }); } }, 1200);
    try {
      chrome.runtime.sendMessage(id, { type: 'XQ_PING' }, (res) => {
        if (settled) return;
        settled = true; clearTimeout(timer);
        const err = chrome.runtime.lastError;
        if (err) return resolve({ ok: false, error: err.message });
        resolve(res && res.ok ? Object.assign({ id }, res) : { ok: false, error: '扩展未返回有效应答' });
      });
    } catch (e) {
      if (!settled) { settled = true; clearTimeout(timer); resolve({ ok: false, error: String(e) }); }
    }
  });
}
async function pingExt() {
  if (!hasChromeRuntime()) return { ok: false, noRuntime: true, error: 'chrome.runtime 不可用（未安装扩展或非 Chromium 浏览器）' };
  let last = { ok: false, error: '未检测到扩展' };
  for (const id of extensionIds()) {
    const r = await pingOne(id);
    if (r.ok) return r;
    last = r;
  }
  return last;
}
async function detectExt(verbose) {
  if (!isChromiumBrowser() && !hasChromeRuntime()) {
    if (EXT.state !== 'unsupported') { EXT = { state: 'unsupported', version: '' }; renderBridge(); updateButtons(); }
    if (verbose) log('当前浏览器不支持扩展消息（请使用 Chrome 或 Edge 打开本页）。', 'w');
    return false;
  }
  const r = await pingExt();
  if (r.ok) {
    const changed = EXT.state !== 'connected';
    EXT = { state: 'connected', version: r.version || '', extensionId: r.id || EXTENSION_ID };
    renderBridge(); updateButtons();
    if (changed) log('本机扩展已连接：' + (r.name || '学勤管家 · 自动阅卷助手') + ' v' + (r.version || '?'));
    if (pendingAutoStart) {
      pendingAutoStart = false;
      log('已检测到扩展，自动开始自动阅卷…');
      startLive();
    }
    return true;
  }
  const changed = EXT.state !== 'missing';
  EXT = { state: 'missing', version: '', error: r.error || '' };
  if (changed) { renderBridge(); updateButtons(); }
  if (verbose) log('未检测到扩展：' + (r.error || '未安装'), 'w');
  return false;
}

function ensurePort() {
  return new Promise((resolve, reject) => {
    if (PORT) return resolve(PORT);
    try {
      const port = chrome.runtime.connect(EXT.extensionId || EXTENSION_ID, { name: 'xq-grading' });
      PORT = port;
      port.onMessage.addListener((msg) => {
        if (!msg || msg.type !== 'RPC_RESULT') return;
        const p = RPC_PENDING.get(msg.id);
        if (!p) return;
        RPC_PENDING.delete(msg.id);
        if (msg.ok) p.resolve(msg.data); else p.reject(new Error(msg.error || '扩展返回失败'));
      });
      port.onDisconnect.addListener(() => {
        PORT = null;
        const err = new Error('与扩展的连接已断开（扩展可能被重新加载或停用）');
        for (const p of RPC_PENDING.values()) p.reject(err);
        RPC_PENDING.clear();
      });
      resolve(port);
    } catch (e) { reject(e); }
  });
}
async function rpc(method, params) {
  if (EXT.state !== 'connected') throw new Error('浏览器扩展未连接');
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const port = await ensurePort();
      const id = ++rpcSeq;
      return await new Promise((resolve, reject) => {
        RPC_PENDING.set(id, { resolve, reject });
        try { port.postMessage({ type: 'RPC', id, method, params }); }
        catch (e) { RPC_PENDING.delete(id); reject(e); }
      });
    } catch (e) {
      lastErr = e; PORT = null; await sleep(200);
    }
  }
  throw lastErr || new Error('扩展调用失败');
}

/* ---------- 桥接面板 ---------- */
function renderBridge() {
  const badge = $('extBadge'), box = $('bridgeBox'), hint = $('bridgeHint');
  if (!badge || !box) return;
  if (EXT.state === 'connected') {
    const desktop = !!window.__xqDesktopShell;
    badge.className = 'badge ok';
    badge.textContent = (desktop ? '桌面版已连接' : '扩展已连接') + (EXT.version ? ' · v' + EXT.version : '');
    hint.textContent = '已连接';
    box.innerHTML = '<div class="bridge ok"><h3>' + (desktop ? '学勤自动阅卷桌面版已连接' : '浏览器扩展已连接') + '</h3>' +
      '<div class="small">' + (desktop
        ? '当前运行在桌面版中：软件会内嵌七天网络登录窗口，按评分要求读取待阅任务与整卷原图，并把分数回写提交。账号登录、验证码与人机验证由教师本人在七天网络窗口完成。'
        : '可以读取本机浏览器中已登录的七天网络待阅任务与整卷原图，并把分数回写提交。账号登录、验证码与人机验证仍由教师本人完成。') + '</div></div>';
    return;
  }
  if (EXT.state === 'unsupported') {
    badge.className = 'badge warn'; badge.textContent = '浏览器不支持扩展通信';
    hint.textContent = '需 Chrome / Edge';
    box.innerHTML = '<div class="bridge"><div class="small">请使用 Chrome 或 Edge 打开本页，才能连接本机自动阅卷扩展。你仍可以先点下方“演示：用 6 份手写样张试跑”查看判分与核对效果。</div></div>';
    return;
  }
  badge.className = 'badge warn'; badge.textContent = '未检测到浏览器扩展';
  hint.textContent = '等待安装';
  let html = '';
  if (STORE_URL) {
    html += '<div class="row" style="margin-bottom:8px"><button class="primary" id="bInstallStart">一键安装并开始阅卷</button>' +
      '<span class="small">将打开 Chrome 应用商店详情页，点“添加至 Chrome”并确认后，装好会自动开始阅卷，无需返回重点。</span></div>';
  } else {
    html += '<div class="small" style="margin-bottom:6px"><b>方式一（推荐）：安装桌面版</b>　下载桌面安装包后双击一次自动安装并进入阅卷，不需要装浏览器扩展：</div>' +
      '<div class="row" style="margin-bottom:8px"><a class="btn primary" id="bDesktopExe" href="' + DESKTOP_EXE_URL + '" download>下载桌面安装包（exe · 0.2.6）</a>' +
      '<span class="small">下载后双击运行安装；装好后打开软件，在软件内登录七天网络即可开始阅卷。</span></div>' +
      '<div class="small" style="margin:10px 0 6px"><b>方式二（备用）：浏览器离线扩展</b>　如不想装桌面软件，可按下面步骤手动加载扩展一次：</div>';
  }
  html += '<div class="row"><a class="btn ' + (STORE_URL ? '' : 'primary') + '" id="bDownload" href="' + ZIP_URL + '" download>① 下载扩展离线包（zip）</a>' +
    '<button id="bRecheck">② 我已加载，重新检测</button><span class="small">检测到扩展后会自动开始阅卷。</span></div>' +
    '<ol><li><b>解压</b>下载的 zip（不是双击打开）：解压后应得到直接包含 <code>manifest.json</code> 的 <code>xq-grading-extension</code> 文件夹；</li>' +
    '<li>在 Chrome / Edge 地址栏打开 <code>chrome://extensions</code>（Edge 为 <code>edge://extensions</code>），打开右上角“开发者模式”开关；</li>' +
    '<li>点击“加载已解压的扩展程序”，选中<strong>里面直接有 manifest.json 的那一层</strong> <code>xq-grading-extension</code> 文件夹，再点“选择文件夹”；若选错层级，浏览器不会出现“安装完成”提示；</li>' +
    '<li>加载成功后扩展卡片应显示“学勤管家 · 自动阅卷助手 0.1.0”。回到本页刷新，页面会自动检测到扩展并开始阅卷，无需再点“安装”。</li></ol>' +
    '<div class="small">说明：扩展没有 .exe 安装程序，也不能通过浏览器下载栏直接安装；请不要直接把 zip 文件交给“加载已解压的扩展程序”。若扩展卡片已出现但本页仍显示未检测到，请确认扩展与阅卷页在同一个浏览器里且扩展处于启用状态。</div>';
  box.innerHTML = '<div class="bridge">' + html + '</div>';
  const inst = $('bInstallStart');
  if (inst) inst.onclick = () => {
    pendingAutoStart = true;
    window.open(STORE_URL, '_blank');
    log('已打开 Chrome 应用商店，完成安装确认后会自动开始阅卷…');
  };
  const dl = $('bDownload');
  if (dl) dl.onclick = () => {
    pendingAutoStart = true;
    log('开始下载扩展离线包；按步骤加载后本页会自动检测并开始…');
  };
  const rc = $('bRecheck');
  if (rc) rc.onclick = async () => { log('重新检测扩展…'); await detectExt(true); };
}
function updateButtons() {
  const hasUser = !!getSessionUser();
  $('btnStart').disabled = S.running || EXT.state !== 'connected' || !RUBRIC || !hasUser;
  $('btnDemo').disabled = S.running;
  $('btnStop').disabled = !S.running;
  $('modeHint').textContent = S.running ? '运行中…' : (S.records.length ? '已暂停/结束' : '尚未开始');
}

/* ---------- 状态与渲染 ---------- */
function resetState() {
  if (S.timer) { clearTimeout(S.timer); S.timer = null; }
  if (livePendingResolver) { const r = livePendingResolver; livePendingResolver = null; r({ action: 'pause' }); }
  S.running = false; S.source = ''; S.total = 0; S.records = [];
  detailIndex = null; $('detailModal').classList.remove('open');
  $('livePendingBox').innerHTML = '';
  $('paperPreview').innerHTML = '<div class="cap">等待开始后自动拉取整卷原图</div>';
  renderAll();
}
function renderAll() {
  const records = S.records.slice();
  $('sTotal').textContent = S.total || 0;
  $('sDone').textContent = records.length;
  const subs = records.filter((r) => r.status === 'submitted');
  $('sAvg').textContent = subs.length ? (subs.reduce((a, b) => a + Number(b.score || 0), 0) / subs.length).toFixed(2) : '-';
  $('sSkip').textContent = records.filter((r) => r.status === 'skipped').length;
  $('bar').style.width = (S.total ? (records.length / S.total * 100) : 0).toFixed(1) + '%';
  $('tblHint').textContent = S.total ? ('已处理 ' + records.length + ' / ' + S.total) : '尚未开始';
  const rows = records.slice().sort((a, b) => a.index - b.index).map((r) =>
    '<tr><td>' + r.index + '</td><td>' + esc(r.id) + '</td><td>' + esc(r.name) + '</td>' +
    '<td>' + (r.scores.Q1 ?? '-') + '</td><td>' + (r.scores.Q2 ?? '-') + '</td><td>' + (r.scores.Q3 ?? '-') + '</td>' +
    '<td><b>' + r.score + '</b></td><td>' + Number(r.confidence || 0).toFixed(2) + '</td>' +
    '<td><span class="pill ' + (r.status === 'submitted' ? 'ok' : 'skip') + '">' + (r.status === 'submitted' ? '已提交' : '跳过待复核') + '</span></td>' +
    '<td><a href="#" data-detail="' + r.index + '"><b>核对</b></a></td></tr>').join('');
  $('tbody').innerHTML = rows || '<tr><td colspan="10" class="small">点击"开始自动阅卷"或"演示"后，这里会逐份出现判分结果与提交状态。</td></tr>';
  if (detailIndex) renderDetail();
}
function setPaperPreview(url, caption) {
  if (!url) { $('paperPreview').innerHTML = '<div class="cap">' + esc(caption || '暂无') + '</div>'; return; }
  $('paperPreview').innerHTML = '<div class="cap">' + esc(caption || '') + '</div><img src="' + esc(url) + '" alt="整卷作答">';
}
/* 本地作业照片大图查看（独立弹窗，修复原先点缩略图写到隐藏的在线页预览区、看不到图的问题） */
function openPhotoViewer(url, caption) {
  const box = $('photoViewer'), img = $('pvImg'), stage = $('pvStage');
  if (!box || !img || !url) return;
  if ($('pvCap')) $('pvCap').textContent = caption || '作业照片';
  stage.classList.remove('zoomed');
  stage.scrollTop = 0; stage.scrollLeft = 0;
  img.src = url;
  box.classList.add('open');
  box.setAttribute('aria-hidden', 'false');
}
function closePhotoViewer() {
  const box = $('photoViewer');
  if (!box || !box.classList.contains('open')) return;
  box.classList.remove('open');
  box.setAttribute('aria-hidden', 'true');
  if ($('pvStage')) $('pvStage').classList.remove('zoomed');
}

/* ---------- 演示模式（6 份手写样张） ---------- */
async function loadDemo() {
  if (DEMO_SAMPLES) return DEMO_SAMPLES;
  const res = await fetch('/grading/demo/samples.json');
  if (!res.ok) throw new Error('演示样张数据加载失败 HTTP ' + res.status);
  const data = await res.json();
  DEMO_SAMPLES = data.items || [];
  return DEMO_SAMPLES;
}
async function runDemo() {
  if (S.running) return;
  switchTab('online');
  let samples;
  try { samples = await loadDemo(); } catch (e) { log(e.message, 'w'); return; }
  resetState();
  S.source = 'demo'; S.total = samples.length; S.running = true; updateButtons();
  log('演示模式开始：' + samples.length + ' 份手写样张（模拟识别结果）');
  try {
    for (let i = 0; i < samples.length; i++) {
      if (!S.running) break;
      const s = samples[i];
      const texts = {}, recognition = {};
      Object.keys(s.recognition).forEach((k) => {
        texts[k] = s.recognition[k].text;
        recognition[k] = Object.assign({}, s.recognition[k]);
      });
      const g = applyRisk(grade(texts, DEFAULT_RUBRIC || RUBRIC), recognition);
      const status = g.needsReview ? 'skipped' : 'submitted';
      S.records.push({
        index: i + 1, id: s.id, name: s.name, scores: g.scores, score: g.score,
        confidence: g.confidence, details: g.details, reason: g.reason, status,
        recognizedText: texts, recognition, paperUrl: s.image, cropUrl: '', source: 'demo'
      });
      setPaperPreview(s.image, '第 ' + (i + 1) + ' 份 ' + s.name + ' · ' + g.score + ' 分 · ' + (status === 'submitted' ? '自动提交' : '跳过待复核'));
      renderAll();
      log('演示 #' + (i + 1) + ' ' + s.name + ' → ' + g.score + ' 分（' + (status === 'submitted' ? '自动提交' : '跳过待复核') + '）');
      await sleep(240);
    }
    log('演示结束。');
  } finally {
    S.running = false; updateButtons();
  }
}

/* ---------- 真实阅卷（经由本机扩展读取七天网络） ---------- */
async function recognizeLive(imgUrl) {
  const ep = ($('aiEndpoint').value || '').trim();
  if (!ep) return null;
  try {
    const res = await fetch(ep, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imgUrl, tz: $('tz').value.trim(), rubric: RUBRIC })
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!data || !data.recognizedText) throw new Error('返回缺少 recognizedText');
    return data;
  } catch (e) {
    log('识别接口调用失败：' + e.message + '，改为人工核对。', 'w');
    return null;
  }
}
function clearLivePending() { $('livePendingBox').innerHTML = ''; livePendingResolver = null; }
function askLiveDecision(item, imgUrl, result) {
  return new Promise((resolve) => {
    livePendingResolver = resolve;
    const scores = (result && result.scores) || {};
    const conf = result ? Number(result.confidence || 0).toFixed(2) : '-';
    const box = $('livePendingBox');
    box.innerHTML = '<div class="livebox"><div><b>待确认 ' + esc(item.id || item.guid) + '</b> ' +
      (result ? ('建议 <b>' + result.score + '</b> 分 · 置信度 ' + conf) : '未配置识别接口，请对照整卷原图手动给分') + '</div>' +
      '<div class="livegrid"><div><img src="' + esc(imgUrl) + '" alt="整卷原图"></div><div>' +
      RUBRIC.questions.map((q) => '<div style="margin-bottom:8px"><div><b>' + q.id + '</b>（满分 ' + q.max + '）' + esc(q.prompt) + '</div>' +
        '<input type="number" id="lq_' + q.id + '" min="0" max="' + q.max + '" step="1" value="' + (scores[q.id] ?? 0) + '" style="width:70px"></div>').join('') +
      (result ? '<div class="small">' + esc(result.reason || '') + '</div>' : '') +
      '<div class="row" style="margin-top:8px"><button class="primary" id="lpSubmit">' + (result ? '按当前分数提交并下一份' : '提交本份并下一份') + '</button>' +
      '<button id="lpSkip">跳过（不提交，暂停）</button><button id="lpPause">暂停</button></div>' +
      '<div class="small" style="margin-top:6px">' + (result ? '' : '可在上方填写“识别接口”让系统自动识别判分；未填写时需要教师逐份给分。') + '</div>' +
      '</div></div></div>';
    $('lpSubmit').onclick = () => {
      const sc = {}, det = RUBRIC.questions.map((q) => {
        const v = Math.max(0, Math.min(q.max, Number($('lq_' + q.id).value) || 0));
        sc[q.id] = v;
        return { id: q.id, max: q.max, score: v, reason: result ? '教师确认系统判分' : '教师按原图人工给分', confidence: 1 };
      });
      const total = RUBRIC.questions.reduce((a, q) => a + sc[q.id], 0);
      const done = livePendingResolver; livePendingResolver = null;
      resolve({ action: 'submit', result: { scores: sc, score: total, confidence: 1, details: det, reason: result ? ('教师确认：' + (result.reason || '')) : '教师按原图人工给分' } });
    };
    $('lpSkip').onclick = () => { livePendingResolver = null; resolve({ action: 'skip' }); };
    $('lpPause').onclick = () => { livePendingResolver = null; resolve({ action: 'pause' }); };
  });
}
function buildLiveRecord(item, imgUrl, result, status, recognizedText, recognition) {
  return {
    index: S.records.length + 1,
    id: item.id || item.guid || ('第' + (S.records.length + 1) + '份'),
    name: item.name || item.studentName || '—',
    scores: result.scores || {},
    score: Number(result.score || 0),
    confidence: Number(result.confidence || 1),
    details: result.details || [],
    reason: result.reason || '',
    status,
    recognizedText: recognizedText || {},
    recognition: recognition || {},
    paperUrl: imgUrl, cropUrl: '', source: 'live'
  };
}
async function startLive() {
  if (S.running) return;
  switchTab('online');
  if (EXT.state !== 'connected') { log('请先安装并连接浏览器扩展。', 'w'); return; }
  const user = getSessionUser();
  if (!user) { log('请先在学勤管家登录教师账号，再回到本页。', 'w'); return; }
  const tz = ($('tz').value || '').trim();
  if (!tz) { log('请填写七天网络题组编号 tz（例如 17）。', 'w'); return; }
  resetState();
  S.source = 'live'; S.running = true; updateButtons();
  try {
    const scan = await rpc('SCAN', { tz });
    const cfg = scan.config || {};
    S.total = Number(cfg.total || 0);
    const count = Number(cfg.count || 0);
    log('已连接七天网络：题组 ' + tz + '，总 ' + S.total + ' 份，待阅 ' + count + ' 份');
    renderAll();
    if (!S.total || !count) {
      log('该题组没有待阅试卷（total=' + S.total + '，count=' + count + '），请确认已进入正确题组页面。', 'w');
      S.running = false; updateButtons(); return;
    }
    const target = count;
    let submitted = 0;
    while (S.running && submitted < target) {
      const nr = await rpc('NEXT', { tz });
      const item = nr && nr.item;
      if (!item) { log('待阅清单返回空，结束。'); break; }
      log('ReviewData → ' + (item.id || item.guid));
      const pr = await rpc('PAPER', { responseGuid: item.responseGuid, tz });
      const imgUrl = (pr && (pr.imgDataUrl || pr.imgUrl)) || '';
      if (!imgUrl) throw new Error('PaperImg 未返回整卷原图地址');
      log('PaperImg → 已取得整卷原图');
      const recog = await recognizeLive(imgUrl);
      let result = null, recognizedText = null, recognition = null;
      if (recog) {
        recognizedText = recog.recognizedText;
        recognition = recog.recognition || {};
        result = applyRisk(grade(recognizedText), recognition);
        log('识别并判分：' + result.score + ' 分，置信度 ' + result.confidence.toFixed(2));
      }
      const autoMode = $('mode').value === 'auto';
      let finalResult = result;
      if (!result || result.needsReview || !autoMode) {
        setPaperPreview(imgUrl, '待确认 ' + (item.id || item.guid));
        const decision = await askLiveDecision(item, imgUrl, result);
        clearLivePending();
        if (decision.action === 'pause') { log('已暂停，当前份未提交。', 'w'); break; }
        if (decision.action === 'skip') {
          const base = result || { scores: {}, score: 0, details: [], reason: '' };
          const skipRec = buildLiveRecord(item, imgUrl, base, 'skipped', recognizedText, recognition);
          skipRec.reason = '教师跳过（未提交，仍留在七天网络待阅列表）；' + (skipRec.reason || '');
          S.records.push(skipRec); renderAll();
          log('已跳过 ' + (item.id || item.guid) + '（未提交），本次阅卷暂停。', 'w');
          break;
        }
        finalResult = decision.result;
      } else {
        setPaperPreview(imgUrl, '自动提交候选 ' + (item.id || item.guid) + ' · ' + result.score + ' 分');
      }
      await rpc('SAVE', { tz, regionGuid: item.guid, scores: finalResult.scores });
      log('BatchSaveReview → ' + (item.id || item.guid) + ' 提交 ' + finalResult.score + ' 分');
      S.records.push(buildLiveRecord(item, imgUrl, finalResult, 'submitted', recognizedText, recognition));
      submitted++;
      renderAll();
      await sleep(Number($('delay').value) || 0);
    }
    if (S.running) log('本次实时阅卷结束：已提交 ' + submitted + ' 份。');
  } catch (e) {
    log('实时阅卷中止：' + e.message, 'w');
  } finally {
    S.running = false; updateButtons();
    $('livePendingBox').innerHTML = '';
  }
}

/* ---------- 逐份核对详情 ---------- */
function fmtAnswer(s) { return esc(s).replace(/~~([\s\S]*?)~~/g, '<del>$1</del>'); }
function closeDetail() { $('detailModal').classList.remove('open'); detailIndex = null; }
function renderDetail() {
  const rec = S.records.find((r) => r.index === detailIndex);
  if (!rec) { closeDetail(); return; }
  const texts = rec.recognizedText || {}, recog = rec.recognition || {}, byId = {};
  (rec.details || []).forEach((d) => { byId[d.id] = d; });
  $('dTitle').textContent = '第 ' + rec.index + ' 份核对 · ' + rec.name + '（' + rec.id + '）';
  const statusText = rec.status === 'submitted' ? '已提交' : '跳过待复核';
  const hasRecognized = Object.keys(texts).length > 0;
  $('dBody').innerHTML =
    '<div class="dmeta"><span>总分：<b>' + rec.score + ' / ' + RUBRIC.total + '</b></span>' +
    '<span>状态：<b>' + statusText + '</b></span>' +
    '<span>置信度：<b>' + Number(rec.confidence || 0).toFixed(2) + '</b></span>' +
    '<span>总体依据：' + esc(rec.reason || '无') + '</span></div>' +
    RUBRIC.questions.map((q) => {
      const d = byId[q.id] || { score: (rec.scores || {})[q.id] ?? 0, reason: '未记录逐题依据' };
      const got = Number(d.score || 0);
      const rc = recog[q.id] || {}, c = Number(rc.confidence || 0), doubt = rc.risk || (rc.confidence && c < 0.6);
      const text = texts[q.id];
      return '<div class="qcard">' +
        '<div class="qh"><span>' + q.id + '（' + q.max + ' 分） ' + esc(q.prompt) + '</span>' +
        '<span class="pill ' + (got === q.max ? 'ok' : (got > 0 ? 'pending' : 'skip')) + '">' + got + ' / ' + q.max + ' 分</span>' +
        (d.needsReview || doubt ? '<span class="pill skip">待复核</span>' : '') + '</div>' +
        (text != null
          ? '<div class="small">手写识别文本（划掉内容以删除线标出，判读时忽略）</div><div class="qa">' + fmtAnswer(text) + '</div>'
          : '<div class="small">本份未经过自动识别，由教师按原图给分。</div>') +
        (d.needsReview ? '<div class="qwarn">人工复核标志：模型对本题把握不准（字迹存疑、解法不常见或给分处于两档之间），请老师对照原图核对。</div>' : '') +
        (doubt ? '<div class="qwarn">识别存疑：' + esc(rc.risk || '置信度偏低') + '（' + c.toFixed(2) + '）→ 未自动采信</div>'
               : (hasRecognized ? '<div class="small">识别置信度 ' + (c || 0.96).toFixed(2) + '</div>' : '')) +
        '<div class="qrule">评分要求：' + esc(q.note) + '</div>' +
        '<div class="qwhy">判分依据：' + esc(d.reason) + '</div></div>';
    }).join('') +
    (rec.source === 'demo'
      ? '<div class="qcard" style="background:#fffbeb;border-color:#fde68a"><div class="qh"><span>手写识别结果校订</span><span class="small">修正后重新判分</span></div>' +
        RUBRIC.questions.map((q) => '<label class="small" style="display:block;margin:6px 0">' + q.id + ' 识别文本 <input type="text" id="r' + q.id + '" style="width:100%;border:1px solid var(--line);border-radius:6px;padding:6px 8px;font:14px Consolas,monospace" value="' + esc(texts[q.id] || '') + '"></label>').join('') +
        '<div class="row"><button class="primary" id="dRegrade">按修正文本重新判分</button><span class="small" id="rMsg"></span></div></div>'
      : '<div class="small">真实阅卷如需更正分数，请在七天网络原页面处理；本页仅保留核对记录。</div>') +
    '<div class="dtabs"><button id="tPaper" class="' + (detailTab === 'paper' ? 'on' : '') + '">整卷原图</button>' +
    (rec.cropUrl ? '<button id="tCrop" class="' + (detailTab === 'crop' ? 'on' : '') + '">作答切条（对照）</button>' : '') + '</div>' +
    '<div class="dimg"><img src="' + esc(detailTab === 'crop' && rec.cropUrl ? rec.cropUrl : rec.paperUrl) + '" alt="整卷原图"></div>';
  $('tPaper').onclick = () => { detailTab = 'paper'; renderDetail(); };
  const tc = $('tCrop'); if (tc) tc.onclick = () => { detailTab = 'crop'; renderDetail(); };
  const rg = $('dRegrade');
  if (rg) rg.onclick = () => {
    const newTexts = {};
    RUBRIC.questions.forEach((q) => { newTexts[q.id] = $('r' + q.id).value; });
    const g = grade(newTexts);
    rec.recognizedText = newTexts; rec.scores = g.scores; rec.score = g.score;
    rec.details = g.details; rec.confidence = 1; rec.status = 'submitted';
    rec.reason = '教师修正识别文本后重新判分：' + g.reason;
    renderAll(); renderDetail();
    const m = $('rMsg'); if (m) m.textContent = '已按修正文本重新判分：' + g.score + ' 分';
  };
}
window.detail = function (index) {
  detailIndex = index; detailTab = 'paper';
  $('detailModal').classList.add('open');
  renderDetail();
  return false;
};

/* ---------- 评分要求渲染与编辑 ---------- */
function qLabel(q) { return (q && (q.label || q.id)) || ''; }
function updateRubricSummary() {
  const el = $('rubricSummary');
  if (!el || !RUBRIC) return;
  el.textContent = RUBRIC.questions.length + ' 题 · 满分 ' + RUBRIC.total + ' 分' + (RUBRIC.title ? ' · ' + RUBRIC.title : '');
}
function setRubricOpen(open) {
  const body = $('rubricBody'), btn = $('btnToggleRubric');
  if (!body || !btn) return;
  body.hidden = !open;
  btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  btn.textContent = open ? '收起评分细则' : '展开编辑评分细则';
}
function renderRubric() {
  if (!RUBRIC) return;
  updateRubricSummary();
  $('rubricTitle').textContent = '当前评分设置 · ' + RUBRIC.title + '（共 ' + RUBRIC.questions.length + ' 题，满分 ' + RUBRIC.total + ' 分）';
  $('rubricList').innerHTML = RUBRIC.questions.map((q) =>
    '<li><b>' + esc(qLabel(q)) + '（' + q.max + ' 分）</b> ' + esc(q.prompt) +
    (q.note ? '<br><span class="small">' + esc(q.note) + '</span>' : '') + '</li>').join('');
}
function rubricEditorRow(q) {
  const id = q.id || ('q' + Date.now());
  return '<div class="qeditrow" data-id="' + esc(id) + '">' +
    '<input type="text" data-f="label" placeholder="题号/名称" value="' + esc(q.label || '') + '">' +
    '<input type="text" data-f="prompt" placeholder="题目内容（例：因式分解 2a+8）" value="' + esc(q.prompt || '') + '">' +
    '<input type="number" data-f="max" min="0.5" max="1000" step="0.5" placeholder="满分" value="' + (q.max != null ? q.max : '') + '">' +
    '<button class="danger" data-del="1" title="删除该题">删</button>' +
    '<textarea data-f="note" rows="6" title="自动回填的解题过程与详细评分细则，可修改" placeholder="评分要求：属于本题正确解题思路且依据正确的步骤给该步分（人性化给分），思路不对、乱用条件、循环论证不给分；写明每步得分点与分值、常见错误扣分（AI 自动回填，可修改）">' + esc(q.note || '') + '</textarea>' +
    '</div>';
}
function renderRubricEditor() {
  const box = $('rubricEditor');
  if (!box || !RUBRIC) return;
  $('rubricTitleInput').value = RUBRIC.title || '';
  updateRubricSummary();
  box.innerHTML = RUBRIC.questions.map(rubricEditorRow).join('');
  box.querySelectorAll('[data-del]').forEach((btn) => {
    btn.onclick = () => {
      const row = btn.closest('.qeditrow');
      if (!row) return;
      if (box.querySelectorAll('.qeditrow').length <= 1) { $('rubricMsg').textContent = '至少保留一道题。'; return; }
      row.remove();
      $('rubricMsg').textContent = '已删除一行，请点“保存评分设置”生效。';
    };
  });
}
function addQuestionRow() {
  const box = $('rubricEditor');
  if (!box) return;
  const next = box.querySelectorAll('.qeditrow').length + 1;
  const tmp = document.createElement('div');
  tmp.innerHTML = rubricEditorRow({ id: 'q' + Date.now(), label: '第' + next + '题', prompt: '', max: 5, note: '' });
  const row = tmp.firstChild;
  box.appendChild(row);
  const inp = row.querySelector('[data-f="prompt"]');
  if (inp) inp.focus();
  $('rubricMsg').textContent = '已添加一行，填写题目内容与分值后点“保存评分设置”。';
}
function readRubricFromEditor() {
  const rows = Array.from(document.querySelectorAll('#rubricEditor .qeditrow'));
  const errors = [];
  const questions = [];
  const seenIds = new Set();
  rows.forEach((row, i) => {
    const val = (f) => { const el = row.querySelector('[data-f="' + f + '"]'); return el ? String(el.value || '').trim() : ''; };
    const label = val('label') || ('第' + (i + 1) + '题');
    const prompt = val('prompt');
    const max = Number(val('max'));
    const note = val('note');
    if (!prompt) errors.push('第 ' + (i + 1) + ' 行缺少题目内容');
    if (!Number.isFinite(max) || max <= 0 || max > 100) errors.push('第 ' + (i + 1) + ' 行满分必须是 0~100 的正数');
    let id = row.dataset.id || ('q' + (i + 1));
    if (!id || seenIds.has(id)) id = 'q' + (i + 1) + '_' + Date.now();
    seenIds.add(id);
    const old = (RUBRIC.questions || []).find((x) => x.id === id);
    const item = { id, label, prompt, max: Math.round(max * 10) / 10, note };
    // 内置因式分解规则的题：题目与满分未改时保留模式字段，七天网络演示/规则判分仍可用
    if (old && old.prompt === prompt && old.max === item.max) {
      ['full', 'full_any', 'partial', 'approx_reject'].forEach((k) => { if (Array.isArray(old[k])) item[k] = old[k]; });
    }
    questions.push(item);
  });
  const title = String($('rubricTitleInput').value || '').trim() || '评分设置';
  if (!rows.length) errors.push('至少需要一道题');
  return {
    errors,
    rubric: {
      title, tz: RUBRIC.tz || '17', exam: RUBRIC.exam || '',
      total: Math.round(questions.reduce((a, q) => a + q.max, 0) * 10) / 10,
      questions
    }
  };
}
function markQueueForRegrade() {
  LOCAL_QUEUE.forEach((e) => {
    if (!e.scores) e.scores = {};
    e.manualEdited = false;
    e.source = '';
    e.confidence = null;
    e.needsReview = false;
    e.lastError = '';
    e.status = 'pending';
    e.saved = false;
    e.unseen = [];
    e.boxes = [];
  });
}
function saveRubricFromEditor() {
  const { errors, rubric } = readRubricFromEditor();
  if (errors.length) { $('rubricMsg').textContent = '无法保存：' + errors.join('；'); return false; }
  const sigChanged = rubricSignature(RUBRIC) !== rubricSignature(rubric);
  RUBRIC = rubric;
  saveRubricToStorage();
  renderRubric(); renderRubricEditor();
  if (sigChanged) markQueueForRegrade();
  localAutoDetected = true;
  if (LOCAL_MODE === 'answers') {
    localRubricReady = true;
    const pm = $('prepareMsg');
    if (pm) {
      pm.textContent = '已确认 ' + RUBRIC.questions.length + ' 道题、满分 ' + RUBRIC.total + ' 分，可以导入只有答案的照片并开始批改。';
      pm.style.color = '';
      pm.style.fontWeight = '';
    }
  }
  $('rubricMsg').textContent = '已保存：' + RUBRIC.questions.length + ' 题，满分 ' + RUBRIC.total + ' 分。' +
    (sigChanged && LOCAL_QUEUE.length ? '评分设置已变化，队列中照片需要重新批改。' : '');
  renderLocalQueue(); renderLocalScores(); updateLocalButtons();
  log('评分设置已保存：' + RUBRIC.title + '（' + RUBRIC.questions.length + ' 题，满分 ' + RUBRIC.total + ' 分）');
  return true;
}
let localAutoDetected = false;
let localDetectError = '';
function applyDetectedRubric(detected) {
  const stamp = Date.now().toString(36);
  const questions = detected.questions.map((q, i) => ({
    id: 'q' + (i + 1) + '_' + stamp,
    label: q.label || ('第' + (i + 1) + '题'),
    prompt: q.prompt,
    max: q.max,
    note: q.note || ''
  }));
  const next = normalizeRubric({ title: detected.title, tz: RUBRIC.tz || '17', exam: RUBRIC.exam || '', questions }, RUBRIC);
  if (!next) throw new Error('识别出的题目内容无效');
  const changed = rubricSignature(RUBRIC) !== rubricSignature(next);
  RUBRIC = next;
  saveRubricToStorage();
  renderRubric(); renderRubricEditor();
  if (changed) markQueueForRegrade();
  renderLocalQueue(); renderLocalScores(); updateLocalButtons();
  const missing = RUBRIC.questions.filter((q) => !String(q.note || '').trim()).length;
  const rm = $('rubricMsg');
  if (rm) {
    rm.style.color = missing ? '#c0392b' : '';
    rm.style.fontWeight = missing ? '600' : '';
    rm.textContent = '已自动填入 AI 识别的 ' + RUBRIC.questions.length + ' 道题与评分建议（建议总分 ' + RUBRIC.total + ' 分）' +
      (missing
        ? '；其中 ' + missing + ' 道题没有返回评分细则，请重试生成或手工补充分步分值后再批改'
        : '，解题过程与详细评分细则已回填到下方每题的“评分要求”') +
      '，核对可修改后点“保存评分设置”。';
  }
}

/* ---------- 自动扫描本机已下载/运行的本地大模型 ---------- */
let LOCAL_VLM_MAP = {};
function currentAiMode() { return ($('localAiMode') && $('localAiMode').value) || ''; }
function currentLocalVlmInfo() {
  const v = currentAiMode();
  if (v.indexOf('local-vlm::') !== 0) return null;
  return LOCAL_VLM_MAP[v] || null;
}
// 纯文字本地模型不能识别照片：在真正发图前拦住并说明原因，题目文字仍可用。
function blockNonVisionLocalModel(targetId) {
  const info = currentLocalVlmInfo();
  if (!info || info.vision) return false;
  const msg = '所选本地模型“' + info.model + '”是纯文字模型，不能识别照片；请改选标注“可识别图片”的本地视觉模型（如 qwen3-vl / llava / minicpm-v），或改用粘贴题目文字的方式。';
  const el = targetId && $(targetId);
  if (el) { el.style.color = '#c0392b'; el.style.fontWeight = '600'; el.textContent = msg; }
  return true;
}
async function refreshLocalModels(manual) {
  const sel = $('localAiMode'), group = $('localVlmGroup'), msgEl = $('localModelsMsg');
  if (!sel) return;
  if (typeof window.__xqDesktopLocalModels !== 'function') {
    if (msgEl) msgEl.textContent = '本地大模型自动扫描仅在桌面版可用（网页版可在“接口设置”填本机服务地址）。';
    return;
  }
  if (msgEl) {
    msgEl.style.color = '';
    msgEl.style.fontWeight = '';
    msgEl.textContent = '正在扫描本机已下载/运行的本地大模型…';
  }
  try {
    const r = await window.__xqDesktopLocalModels({});
    const list = (r && Array.isArray(r.models)) ? r.models : [];
    const downloaded = (r && Array.isArray(r.downloaded)) ? r.downloaded : [];
    const prev = sel.value;
    LOCAL_VLM_MAP = {};
    if (group) {
      group.innerHTML = '';
      list.forEach((m) => {
        LOCAL_VLM_MAP[m.value] = m;
        const opt = document.createElement('option');
        opt.value = m.value;
        opt.textContent = m.label + (m.vision ? '（可识别图片）' : '（仅文字，不能识别照片）');
        group.appendChild(opt);
      });
      group.style.display = list.length ? '' : 'none';
    }
    if (list.length) {
      if (prev.indexOf('local-vlm::') === 0 && LOCAL_VLM_MAP[prev]) sel.value = prev;
      const vis = list.filter((m) => m.vision).length;
      if (msgEl) {
        msgEl.textContent = '已自动发现 ' + list.length + ' 个本机大模型' + (vis ? '（其中 ' + vis + ' 个可识别图片）' : '（均为纯文字模型，不能识别照片）') + '，已加入“批改方式”下拉，选中即可直接使用。';
      }
      if (manual) log('本机大模型扫描：发现 ' + list.length + ' 个模型（' + list.map((m) => m.label + (m.vision ? '·视觉' : '·纯文字')).join('；') + '）。');
    } else if (downloaded.length) {
      if (msgEl) {
        msgEl.style.color = '#b45309';
        msgEl.style.fontWeight = '600';
        msgEl.textContent = '发现已下载的本地模型：' + downloaded.slice(0, 3).map((x) => x.name + '（' + x.source + '）').join('；') +
          (downloaded.length > 3 ? ' 等 ' + downloaded.length + ' 个' : '') +
          '；但本地模型服务（Ollama / LM Studio 等）尚未运行。启动服务后点“刷新本机模型”，这些模型会直接出现在“批改方式”下拉里。';
      }
      if (manual) log('本机已下载模型 ' + downloaded.length + ' 个，但未检测到正在运行的本地模型服务。', 'w');
    } else {
      if (msgEl) {
        msgEl.style.color = '';
        msgEl.textContent = '未发现本机已下载或运行的大模型；安装 Ollama / LM Studio 并下载视觉模型（如 qwen3-vl）后，点“刷新本机模型”即可直接选择。';
      }
    }
    if (prev.indexOf('local-vlm::') === 0 && !LOCAL_VLM_MAP[prev]) {
      sel.value = 'doubao-chat';
      log('之前选择的本机大模型已不可用，批改方式已退回本机豆包对话。', 'w');
    }
  } catch (e) {
    if (msgEl) {
      msgEl.style.color = '#c0392b';
      msgEl.style.fontWeight = '600';
      msgEl.textContent = '扫描本机大模型失败：' + cleanAiError(e);
    }
  }
}

/* ---------- 阅卷模式切换与“只批答案”题目准备 ---------- */
function setLocalMode(mode, opts) {
  const next = mode === 'answers' ? 'answers' : (mode === 'photo' ? 'photo' : 'full');
  const changed = next !== LOCAL_MODE;
  const init = !!(opts && opts.init);
  LOCAL_MODE = next;
  try { localStorage.setItem(LOCAL_MODE_KEY, next); } catch (e) { /* ignore */ }
  document.querySelectorAll('input[name="localMode"]').forEach((r) => { r.checked = r.value === next; });
  const box = $('answerModeBox');
  if (box) box.style.display = next === 'answers' ? '' : 'none';
  const camCard = $('cameraCard'), resCard = $('photoResultCard');
  if (camCard) camCard.style.display = next === 'photo' ? '' : 'none';
  if (resCard) resCard.style.display = next === 'photo' ? '' : 'none';
  const help = $('rubricHelp');
  if (help) {
    help.textContent = next === 'answers'
      ? '上方“只批答案模式 · 第一步”生成的题目、分值与评分建议会自动填入这里；也可以直接修改每题题目内容、满分与评分要求，改完点“保存评分设置”或“题目与评分细则无误，确认用于批改”。'
      : (next === 'photo'
        ? '拍照评分会自动识别画面里的题目、分配每题满分并生成详细评分细则填到这里；可先拍照再核对修改，也可点“保存评分设置”后继续拍。'
        : '不必每次手工输入：导入照片后会自动识别题目、分配建议分值并给出详细评分建议，填入下面的题目列表；也可点“从已导入照片识别题目与评分建议”重新识别，或直接修改每道题的题目内容、满分与评分要求。');
  }
  const autoBox = $('autoDetectToggle');
  if (autoBox) autoBox.disabled = next === 'answers';
  if (next === 'answers' && (changed || init)) {
    localRubricReady = false;
    const pm = $('prepareMsg');
    if (pm) {
      pm.textContent = '尚未导入题目。请先导入题目照片或粘贴题目文字，生成评分细则并核对确认。';
      pm.style.color = '';
      pm.style.fontWeight = '';
    }
  }
  if ((next === 'full' || next === 'photo') && changed) localAutoDetected = false;
  if (next !== 'photo') { try { stopCamera(); } catch (e) { /* ignore */ } }
  if (next === 'photo') {
    try { renderPhotoResult(); refreshCameraList(); } catch (e) { /* ignore */ }
    setTimeout(() => { try { openCamera(); } catch (e) { /* ignore */ } }, 80);
  }
  if (changed || init) {
    renderLocalQueue(); updateLocalButtons();
    if (changed) log(next === 'answers'
      ? '已切换到“只批答案”模式：需先导入题目并生成评分细则，再导入只有答案的照片批改。'
      : (next === 'photo'
        ? '已切换到“拍照评分”模式：高拍仪/摄像头取景，拍照后自动识别题目、逐题判分并在图上圈出问题、标注可见得分/可见满分。'
        : '已切换到“整卷识别”模式：导入含题目与作答的照片后自动识别题目再批改。'));
  }
}

async function generateRubricFromQuestion(source) {
  const pm = $('prepareMsg');
  if (localDetecting || localGrading) { if (pm) pm.textContent = '当前正在处理，请稍候…'; return false; }
  if (typeof window.__xqDesktopRubric !== 'function') {
    if (pm) { pm.style.color = '#c0392b'; pm.style.fontWeight = '600'; pm.textContent = '生成评分细则需在桌面版中使用（可选本机豆包 / WorkBuddy 对话、本机大模型或 API）。'; }
    return false;
  }
  // 题目照片发给本地大模型时必须是视觉模型；纯文字模型只允许整理题目文字。
  if (!(source && source.text) && blockNonVisionLocalModel('prepareMsg')) return false;
  const mode = ($('localAiMode') && $('localAiMode').value) || '';
  const total = Number($('detectTotal') && $('detectTotal').value) || 100;
  const payload = { mode, totalHint: total };
  if (source && source.text) payload.text = source.text;
  else if (source && source.dataUrl) payload.imageBase64 = source.dataUrl;
  else { if (pm) pm.textContent = '请先导入题目照片或粘贴题目文字。'; return false; }
  if (pm) { pm.style.color = ''; pm.style.fontWeight = ''; pm.textContent = '正在读取题目并逐题思考评分细节（满分分配、步骤分、扣分点、书写宽容原则）…'; }
  localDetecting = true; updateLocalButtons();
  try {
    const detected = await window.__xqDesktopRubric(payload);
    if (!detected || !Array.isArray(detected.questions) || !detected.questions.length) throw new Error('没有识别出题目');
    applyDetectedRubric(detected);
    localRubricReady = true;
    if (pm) {
      pm.style.color = '';
      pm.style.fontWeight = '';
      const withNote = RUBRIC.questions.filter((q) => String(q.note || '').trim()).length;
      if (withNote < RUBRIC.questions.length) {
        pm.style.color = '#c0392b'; pm.style.fontWeight = '600';
      }
      pm.textContent = '已准备 ' + RUBRIC.questions.length + ' 道题，满分 ' + RUBRIC.total + ' 分；' +
        (withNote < RUBRIC.questions.length
          ? '其中 ' + (RUBRIC.questions.length - withNote) + ' 道题未返回评分细则，请重试或手工补充分步分值；'
          : '解题过程与详细评分细则已回填到下方“评分要求”；') +
        '请核对题目原文与评分细则，可修改后点“保存评分设置”或“题目与评分细则无误，确认用于批改”。';
    }
    log('只批答案模式：已生成题目与评分细则（' + RUBRIC.questions.length + ' 题，满分 ' + RUBRIC.total + ' 分）。');
    return true;
  } catch (e) {
    const m = cleanAiError(e);
    localRubricReady = false;
    if (pm) {
      pm.style.color = '#c0392b';
      pm.style.fontWeight = '600';
      pm.textContent = '题目处理失败：' + m;
    }
    log('生成评分细则失败：' + m, 'w');
    return false;
  } finally {
    localDetecting = false;
    updateLocalButtons();
  }
}
async function detectQuestionsFromPhoto(entry) {
  const msg = $('detectMsg');
  if (localDetecting || localGrading) { if (msg) msg.textContent = '当前正在处理，请稍候…'; return false; }
  if (!entry) {
    if (msg) msg.textContent = '请先导入至少一张作业照片，再识别题目。';
    return false;
  }
  if (blockNonVisionLocalModel('detectMsg')) return false;
  if (typeof window.__xqDesktopDetect !== 'function') {
    if (msg) msg.textContent = '自动识别题目需在桌面版中使用。';
    return false;
  }
  if (msg) msg.textContent = '正在识别题目与评分建议…';
  localDetecting = true; updateLocalButtons();
  try {
    const dataUrl = await readFileAsDataURL(entry.file);
    const total = Number($('detectTotal') && $('detectTotal').value) || 100;
    const detected = await window.__xqDesktopDetect({ imageBase64: dataUrl, totalHint: total, mode: ($('localAiMode') && $('localAiMode').value) || '' });
    if (!detected || !Array.isArray(detected.questions) || !detected.questions.length) throw new Error('未识别到题目');
    applyDetectedRubric(detected);
    localDetectError = '';
    if (msg) {
      msg.style.color = '';
      msg.style.fontWeight = '';
      msg.textContent = '已识别 ' + detected.questions.length + ' 道题（建议总分 ' + RUBRIC.total + ' 分）' +
        (detected.fallbackReason ? '；' + detected.fallbackReason : '') + '；核对后可修改，直接点“开始批改”即可。';
    }
    log('已从照片自动识别题目与评分建议：' + detected.questions.length + ' 题，建议总分 ' + RUBRIC.total + ' 分' +
      (detected.fallbackReason ? '（' + detected.fallbackReason + '）' : ''));
    return true;
  } catch (e) {
    let m = String((e && e.message) || e);
    if (m.indexOf('Error invoking remote method') === 0) {
      const pos = m.lastIndexOf(': ');
      if (pos >= 0) m = m.slice(pos + 2);
    }
    localDetectError = m;
    if (msg) {
      msg.textContent = '题目识别失败：' + m;
      msg.style.color = '#c0392b';
      msg.style.fontWeight = '600';
    }
    if ($('localMsg')) {
      $('localMsg').textContent = '题目识别未完成，暂不批改：' + m;
      $('localMsg').style.color = '#c0392b';
      $('localMsg').style.fontWeight = '600';
    }
    log('题目自动识别失败：' + m, 'w');
    return false;
  } finally {
    localDetecting = false;
    updateLocalButtons();
  }
}
function resetRubricToDefault() {
  if (!DEFAULT_RUBRIC) return;
  if (LOCAL_QUEUE.length && !confirm('恢复默认评分设置会覆盖当前题目与分值，并需要重新批改队列中的照片。继续吗？')) return;
  RUBRIC = cloneJson(DEFAULT_RUBRIC);
  saveRubricToStorage();
  renderRubric(); renderRubricEditor(); markQueueForRegrade();
  if (LOCAL_MODE === 'answers') {
    localRubricReady = false;
    if ($('prepareMsg')) $('prepareMsg').textContent = '已恢复默认示例题目，请重新导入本次作业的题目并生成评分细则。';
  }
  $('rubricMsg').textContent = '已恢复默认评分设置（' + RUBRIC.questions.length + ' 题，满分 ' + RUBRIC.total + ' 分）。';
  renderLocalQueue(); renderLocalScores(); updateLocalButtons();
  log('已恢复默认评分设置。');
}

/* ---------- 本地作业：① 评分设置 → ② 导入照片 → ③ 开始批改 → ④ 成绩列表 ---------- */
function guessNameFromFile(fileName) {
  const base = String(fileName || '').replace(/\.[^.]+$/, '').trim();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(base)) return '未命名';
  return base.replace(/[_-]\d+$/, '').replace(/\s*\(\d+\)$/, '').trim() || '未命名';
}
function clampScore(v, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.max(0, Math.min(max, n)) * 10) / 10;
}
function entryIsUnseen(e, qid) {
  return !!(e && Array.isArray(e.unseen) && e.unseen.indexOf(qid) >= 0);
}
function entryVisibleQs(e) {
  return RUBRIC.questions.filter((q) => !entryIsUnseen(e, q.id));
}
function entryVisibleMax(e) {
  return Math.round(entryVisibleQs(e).reduce((a, q) => a + (Number(q.max) || 0), 0) * 10) / 10;
}
function localEntryTotal(e) {
  return Math.round(entryVisibleQs(e).reduce((a, q) => a + clampScore(e.scores && e.scores[q.id], q.max), 0) * 10) / 10;
}
function entryTotalText(e) {
  return localEntryTotal(e) + ' / ' + entryVisibleMax(e);
}
function loadLocalScores() {
  try {
    const raw = localStorage.getItem(LOCAL_SCORES_KEY);
    if (!raw) return;
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) LOCAL_SCORES = arr.filter((x) => x && typeof x.name === 'string');
  } catch (e) { LOCAL_SCORES = []; }
}
function saveLocalScores() {
  try { localStorage.setItem(LOCAL_SCORES_KEY, JSON.stringify(LOCAL_SCORES)); } catch (e) { /* ignore */ }
}
function renderLocalScoresHead() {
  const head = $('localScoresHead');
  if (!head || !RUBRIC) return;
  head.innerHTML = '<tr><th>#</th><th>姓名</th>' +
    RUBRIC.questions.map((q) => '<th>' + esc(qLabel(q)) + '<br><span class="small">' + q.max + ' 分</span></th>').join('') +
    '<th>总分</th><th>批改方式</th></tr>';
}
function renderLocalScores() {
  const body = $('localScoresBody');
  if (!body || !RUBRIC) return;
  renderLocalScoresHead();
  const cols = 4 + RUBRIC.questions.length;
  const summary = $('localSummary');
  if (!LOCAL_SCORES.length) {
    body.innerHTML = '<tr><td colspan="' + cols + '" class="small">还没有本地成绩；导入照片并点“开始批改”后，会自动按姓名记入这里。</td></tr>';
    if (summary) summary.textContent = '';
    return;
  }
  body.innerHTML = LOCAL_SCORES.map((r, i) => {
    const cells = RUBRIC.questions.map((q) => {
      const has = r.scores && Object.prototype.hasOwnProperty.call(r.scores, q.id);
      const v = has ? Number(r.scores[q.id]) : null;
      return '<td>' + (v == null || !Number.isFinite(v) ? '—' : v) + '</td>';
    }).join('');
    const src = r.source === 'auto' ? ('自动批改' + (r.needsReview ? ' · 待复核' : '')) : '手动给分';
    return '<tr><td>' + (i + 1) + '</td><td><b>' + esc(r.name) + '</b></td>' + cells +
      '<td><b>' + Number(r.score || 0) + '</b></td><td class="small">' + esc(src) + '</td></tr>';
  }).join('');
  if (summary) {
    const vals = LOCAL_SCORES.map((r) => Number(r.score) || 0);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    summary.textContent = '共 ' + LOCAL_SCORES.length + ' 人 · 平均 ' + avg.toFixed(1) + ' 分 · 最高 ' +
      Math.max.apply(null, vals) + ' 分 · 最低 ' + Math.min.apply(null, vals) + ' 分';
  }
}
function entryStatusTag(e) {
  if (e.status === 'grading') return '批改中…';
  if (e.status === 'failed') return '批改失败' + (e.lastError ? '：' + e.lastError : '');
  if (e.status === 'graded' && e.source === 'auto') {
    return '自动批改' + (e.confidence != null ? ' · 置信度 ' + Number(e.confidence).toFixed(2) : '') + (e.needsReview ? ' · 待复核' : '');
  }
  if (e.manualEdited || e.source === 'manual') return '手动给分';
  return '待批改';
}
function renderLocalQueue() {
  const box = $('localQueue');
  if (!box || !RUBRIC) return;
  if (!LOCAL_QUEUE.length) {
    box.innerHTML = '<div class="small">还没有导入照片。</div>';
    updateLocalButtons();
    return;
  }
  box.innerHTML = LOCAL_QUEUE.map((e) => {
    const total = localEntryTotal(e);
    const scoreInputs = RUBRIC.questions.map((q) => {
      if (entryIsUnseen(e, q.id)) return '<span class="small">' + esc(qLabel(q)) + ' 未拍到（不计）</span>';
      return '<label class="small">' + esc(qLabel(q)) + ' <input type="number" data-q="' + esc(q.id) + '" min="0" max="' + q.max +
        '" step="0.5" value="' + clampScore(e.scores && e.scores[q.id], q.max) + '"></label>';
    }).join('');
    const tag = entryStatusTag(e);
    const saveBtnText = e.saved ? '已记录' : (e.scoreId ? '更新成绩' : '加入成绩列表');
    const seenMax = entryVisibleMax(e);
    return '<div class="localrow ' + (e.saved ? 'done' : '') + '" data-id="' + e.id + '">' +
      '<img src="' + esc(e.url) + '" alt="作业照片" data-preview="1" title="' + (e.photoMode ? '点击查看标注图' : '点击在下方放大查看') + '">' +
      '<input type="text" class="lname" value="' + esc(e.name) + '" placeholder="学生姓名" title="学生姓名，默认取文件名">' +
      '<div class="sc">' + scoreInputs + '<span class="small ltag' + (e.status === 'failed' ? ' warn' : '') + '">' + esc(tag) + '</span></div>' +
      '<b class="ltotal">' + total + ' / ' + seenMax + '</b>' +
      '<button data-save="1"' + (e.saved ? ' disabled' : '') + '>' + saveBtnText + '</button>' +
      '<button data-remove="1" class="danger">移除</button></div>';
  }).join('');
  box.querySelectorAll('.localrow').forEach((row) => {
    const id = Number(row.dataset.id);
    const entry = LOCAL_QUEUE.find((x) => x.id === id);
    if (!entry) return;
    const nameInput = row.querySelector('.lname');
    if (nameInput) nameInput.oninput = () => { entry.name = nameInput.value.trim() || '未命名'; };
    row.querySelectorAll('input[data-q]').forEach((inp) => {
      inp.oninput = () => {
        const q = RUBRIC.questions.find((x) => x.id === inp.dataset.q);
        const max = q ? q.max : 0;
        const v = clampScore(inp.value, max);
        if (!entry.scores) entry.scores = {};
        entry.scores[inp.dataset.q] = v;
        entry.manualEdited = true;
        entry.source = 'manual';
        entry.status = 'manual';
        entry.saved = false;
        const totalEl = row.querySelector('.ltotal');
        if (totalEl) totalEl.textContent = entryTotalText(entry);
        const tagEl = row.querySelector('.ltag');
        if (tagEl) { tagEl.textContent = '手动给分'; tagEl.classList.remove('warn'); }
        const saveBtn = row.querySelector('[data-save]');
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = entry.scoreId ? '更新成绩' : '加入成绩列表'; }
        row.classList.remove('done');
        updateLocalButtons();
      };
    });
    const img = row.querySelector('img[data-preview]');
    if (img) img.onclick = () => {
      if (entry.photoMode) {
        // 拍照评分：点缩略图回到标注结果，看红框/黄框与备注。
        PHOTO_RESULT_ID = entry.id;
        renderPhotoResult();
        const card = $('photoResultCard');
        if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const cap = '作业照片 · ' + entry.name + (entry.status === 'graded'
        ? ' · ' + entryTotalText(entry) + ' 分' + (entry.needsReview ? '（待复核）' : '')
        : (entry.status === 'grading' ? ' · 批改中…' : (entry.status === 'failed' ? ' · 批改失败' : ' · 待批改')));
      openPhotoViewer(entry.url, cap);
    };
    const saveBtn = row.querySelector('[data-save]');
    if (saveBtn) saveBtn.onclick = () => saveQueueEntry(entry);
    const rmBtn = row.querySelector('[data-remove]');
    if (rmBtn) rmBtn.onclick = () => {
      if (entry.status === 'grading') return;
      try { URL.revokeObjectURL(entry.url); } catch (e) { /* ignore */ }
      LOCAL_QUEUE = LOCAL_QUEUE.filter((x) => x.id !== entry.id);
      if (!LOCAL_QUEUE.length) localAutoDetected = false;
      renderLocalQueue(); updateLocalButtons();
    };
  });
  updateLocalButtons();
}
function needsGrading(e) { return e.status === 'pending' || e.status === 'failed' || e.status === 'grading'; }
function updateLocalButtons() {
  const btn = $('btnLocalGrade');
  if (!btn) return;
  const n = LOCAL_QUEUE.filter(needsGrading).length;
  btn.disabled = localGrading || localDetecting || n === 0;
  btn.textContent = localGrading ? '正在批改…' : (localDetecting ? (LOCAL_MODE === 'answers' ? '正在生成评分细则…' : '正在识别题目…') : (n ? '开始批改（' + n + ' 张）' : (LOCAL_QUEUE.length ? '已全部批改' : '开始批改')));
  const pick = $('btnLocalPick');
  if (pick) pick.disabled = localGrading || localDetecting;
  const detectBtn = $('btnDetectQuestions');
  if (detectBtn) detectBtn.disabled = localGrading || localDetecting || !LOCAL_QUEUE.length || LOCAL_MODE === 'answers';
  const saveAll = $('btnLocalSaveAll');
  if (saveAll) saveAll.disabled = localGrading || localDetecting || !LOCAL_QUEUE.some((e) => !e.saved);
  ['btnPickQuestionPhoto', 'btnRubricFromText', 'btnRubricConfirm'].forEach((id) => {
    const el = $(id);
    if (el) el.disabled = localGrading || localDetecting;
  });
  const shoot = $('btnCameraShoot');
  if (shoot) shoot.disabled = !(CAMERA_STREAM && !CAMERA_BUSY && !localGrading && !localDetecting);
}
function saveQueueEntry(entry) {
  const scores = {};
  RUBRIC.questions.forEach((q) => {
    if (entryIsUnseen(entry, q.id)) return;
    scores[q.id] = clampScore(entry.scores && entry.scores[q.id], q.max);
  });
  const rec = {
    id: entry.scoreId || (entry.scoreId = 'r' + Date.now() + '_' + Math.floor(Math.random() * 10000)),
    name: entry.name, fileName: entry.fileName, scores, score: localEntryTotal({ scores, unseen: entry.unseen }),
    source: entry.source === 'auto' ? 'auto' : 'manual',
    confidence: entry.confidence != null ? entry.confidence : null,
    needsReview: !!entry.needsReview,
    reason: entry.autoReason || '',
    photoMode: !!entry.photoMode,
    unseen: Array.isArray(entry.unseen) ? entry.unseen.slice() : [],
    visibleMax: entryVisibleMax(entry),
    boxes: Array.isArray(entry.boxes) ? entry.boxes : [],
    time: new Date().toLocaleString('zh-CN')
  };
  const idx = LOCAL_SCORES.findIndex((r) => r.id === rec.id);
  if (idx >= 0) LOCAL_SCORES[idx] = rec; else LOCAL_SCORES.push(rec);
  entry.saved = true;
  saveLocalScores();
  renderLocalScores();
  renderLocalQueue();
  log('已记入成绩列表：' + rec.name + ' → ' + rec.score + ' / ' + rec.visibleMax + ' 分' +
    (rec.unseen.length ? '（' + rec.unseen.length + ' 题未拍到，不参与本帧计分）' : '') + (entry.needsReview ? '（待复核）' : ''));
  return true;
}
function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(new Error('读取照片失败'));
    fr.readAsDataURL(file);
  });
}
function cleanAiError(e) {
  let m = String((e && e.message) || e);
  if (m.indexOf('Error invoking remote method') === 0) {
    const pos = m.lastIndexOf(': ');
    if (pos >= 0) m = m.slice(pos + 2);
  }
  return m;
}
async function callAiOnce(entry, mode, dataUrl, answerOnly) {
  const payload = {
    imageBase64: dataUrl, filename: entry.fileName, name: entry.name, rubric: RUBRIC, mode,
    answerOnly: !!answerOnly,
    photoMode: LOCAL_MODE === 'photo'
  };
  if (typeof window.__xqDesktopAI === 'function') {
    return await window.__xqDesktopAI(payload);
  }
  const ep = ($('aiEndpoint').value || '').trim();
  if (!ep) return null;
  const res = await fetch(ep, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error('识别接口 HTTP ' + res.status);
  return await res.json();
}
async function requestAiGrade(entry) {
  const dataUrl = await readFileAsDataURL(entry.file);
  const mode = ($('localAiMode') && $('localAiMode').value) || 'api';
  const answerOnly = LOCAL_MODE === 'answers';
  try {
    const data = await callAiOnce(entry, mode, dataUrl, answerOnly);
    if (data) data._usedMode = mode;
    return data;
  } catch (e) {
    if (mode === 'api' || mode === 'doubao-chat' || mode === 'workbuddy-chat') throw e;
    log('所选批改方式不可用：' + cleanAiError(e) + '；自动改用通义千问 API 批改本张。', 'w');
    const data = await callAiOnce(entry, 'api', dataUrl, answerOnly);
    if (data) { data._usedMode = 'api'; data._fallbackFrom = mode; }
    return data;
  }
}
function normalizeAiScores(data) {
  if (!data || !data.scores || typeof data.scores !== 'object') return null;
  const rawUnseen = Array.isArray(data.unseen) ? data.unseen.map(String) : [];
  const scores = {}, details = [];
  const unseen = [];
  let conf = 1, needs = false;
  const reasonParts = [];
  RUBRIC.questions.forEach((q) => {
    if (rawUnseen.indexOf(String(q.id)) >= 0) {
      // 拍照评分：画面里没拍到的题不计分，也不当 0 分。
      unseen.push(q.id);
      return;
    }
    const raw = data.scores[q.id];
    const missing = raw === undefined || raw === null || raw === '';
    if (missing) needs = true;
    const sc = clampScore(raw, q.max);
    scores[q.id] = sc;
    const det = Array.isArray(data.details) ? data.details.find((d) => d && d.id === q.id) : null;
    let c = 0.9;
    if (det && Number.isFinite(Number(det.confidence))) c = Number(det.confidence);
    else if (Number.isFinite(Number(data.confidence))) c = Number(data.confidence);
    c = Math.max(0, Math.min(1, c));
    conf = Math.min(conf, c);
    const text = det && det.text ? String(det.text) : '';
    const revRaw = det ? (det.needsReview != null ? det.needsReview : (det.review != null ? det.review : det['复核'])) : undefined;
    const flagged = revRaw === true || revRaw === 1 || /^(1|true|yes|是|需复核|待复核)$/i.test(String(revRaw == null ? '' : revRaw).trim());
    const itemReview = !!(flagged || /[?？]/.test(text) || (det && det.risk) || missing || c < 0.6);
    if (itemReview) needs = true;
    details.push({ id: q.id, max: q.max, score: sc, reason: (det && det.reason) || '', confidence: c, needsReview: itemReview });
    if (det && det.reason) reasonParts.push(qLabel(q) + '：' + det.reason);
  });
  if (conf < 0.6) needs = true;
  const seenQs = RUBRIC.questions.filter((q) => unseen.indexOf(q.id) < 0);
  const total = Math.round(seenQs.reduce((a, q) => a + (scores[q.id] || 0), 0) * 10) / 10;
  const visibleMax = Math.round(seenQs.reduce((a, q) => a + (Number(q.max) || 0), 0) * 10) / 10;
  const boxes = Array.isArray(data.boxes) ? data.boxes : [];
  return {
    scores, details, unseen, boxes,
    score: total, visibleMax: visibleMax,
    confidence: conf, needsReview: needs,
    reason: data.reason || reasonParts.join('；')
  };
}
async function recognizeLocalPhoto(entry) {
  try {
    const data = await requestAiGrade(entry);
    if (!data) throw new Error('未配置批改方式：桌面版请使用 API 视觉模型，或填写识别接口');
    let g = normalizeAiScores(data);
    if (g && data.scores && typeof data.scores === 'object' && !Object.keys(data.scores).length && g.unseen.length === RUBRIC.questions.length && g.unseen.length > 0) {
      throw new Error('画面里没有拍到任何题目，无法判分；请把卷面移入取景画面后重新拍照。');
    }
    if (!g) {
      if (!data.recognizedText) throw new Error('批改结果缺少逐题分数（scores）或识别文本（recognizedText）');
      // 兼容旧接口：只返回识别文本时用内置规则判分
      g = applyRisk(grade(data.recognizedText), data.recognition || {});
    }
    RUBRIC.questions.forEach((q) => {
      if ((g.unseen || []).indexOf(q.id) >= 0) { delete entry.scores[q.id]; return; }
      entry.scores[q.id] = clampScore(g.scores[q.id], q.max);
    });
    entry.source = 'auto';
    entry.manualEdited = false;
    entry.confidence = g.confidence;
    entry.needsReview = !!g.needsReview;
    entry.details = g.details || [];
    entry.unseen = g.unseen || [];
    entry.boxes = g.boxes || [];
    entry.photoMode = LOCAL_MODE === 'photo';
    entry.visibleMax = g.visibleMax != null ? g.visibleMax : RUBRIC.total;
    entry.autoReason = g.reason || '';
    entry.lastError = '';
    entry.usedFallback = data._fallbackFrom || '';
    entry.gradeMode = data._usedMode || '';
    const shownMax = entry.unseen.length ? entry.visibleMax : RUBRIC.total;
    log('自动批改：' + entry.name + ' → ' + g.score + ' / ' + shownMax + ' 分（置信度 ' + Number(g.confidence || 0).toFixed(2) + '）' +
      (entry.unseen.length ? '；未拍到 ' + entry.unseen.map((id) => { const q = RUBRIC.questions.find((x) => x.id === id); return q ? qLabel(q) : id; }).join('、') : '') +
      (data._fallbackReason ? '（' + data._fallbackReason + '）' : (entry.usedFallback ? '（已从不可用方式自动改用通义 API）' : '')) +
      (g.needsReview ? '；待复核' : ''), g.needsReview ? 'w' : '');
    return g;
  } catch (e) {
    const msg = cleanAiError(e);
    log('自动批改失败：' + entry.name + ' → ' + msg, 'w');
    entry.lastError = msg;
    return null;
  }
}
async function addLocalFile(file) {
  if (!file || !/^image\//i.test(file.type || '')) return;
  const entry = {
    id: ++localSeq, name: guessNameFromFile(file.name), fileName: file.name,
    file, url: URL.createObjectURL(file),
    scores: Object.fromEntries(RUBRIC.questions.map((q) => [q.id, 0])),
    saved: false, source: '', status: 'pending', manualEdited: false, lastError: '',
    photoMode: LOCAL_MODE === 'photo', unseen: [], boxes: []
  };
  LOCAL_QUEUE.push(entry);
  renderLocalQueue();
  log('已导入照片：' + file.name + '（姓名：' + entry.name + '，待批改）');
}
async function startLocalGrading() {
  if (localGrading) return;
  if (!RUBRIC || !RUBRIC.questions.length) { $('localMsg').textContent = '请先在“评分设置”中至少设置一道题并保存。'; return; }
  if (LOCAL_MODE === 'answers') {
    // 只批答案模式：答案照片里没有题目，必须先由老师导入题目、生成评分细则并确认，
    // 绝不从答案照片反推题目，也不用默认示例题目凑数。
    if (!localRubricReady) {
      $('localMsg').style.color = '#c0392b';
      $('localMsg').style.fontWeight = '600';
      $('localMsg').textContent = '只批答案模式：请先在上方“只批答案模式 · 第一步”导入题目（题目照片或题目文字）并生成评分细则，核对后点“题目与评分细则无误，确认用于批改”，再开始批改答案照片。';
      return;
    }
    $('localMsg').style.color = '';
    $('localMsg').style.fontWeight = '';
  } else {
    // 整卷识别模式：题目识别失败时不得用旧的默认评分框直接批改，先自动重试一次，仍失败则阻断并提示。
    const autoBox = $('autoDetectToggle');
    if ((!autoBox || autoBox.checked) && !localAutoDetected && LOCAL_QUEUE.length) {
      const first = LOCAL_QUEUE.find((e) => e.file);
      if (first) {
        $('localMsg').style.color = '';
        $('localMsg').style.fontWeight = '';
        $('localMsg').textContent = '正在识别题目与评分建议…';
        const ok = await detectQuestionsFromPhoto(first);
        localAutoDetected = ok;
        if (!ok) {
          $('localMsg').textContent = '题目识别未完成，暂不批改：' + localDetectError;
          $('localMsg').style.color = '#c0392b';
          $('localMsg').style.fontWeight = '600';
          return;
        }
      }
    }
  }
  if (blockNonVisionLocalModel('localMsg')) { localGrading = false; updateLocalButtons(); return; }
  const hasDesktopAI = typeof window.__xqDesktopAI === 'function';
  const ep = ($('aiEndpoint').value || '').trim();
  if (!hasDesktopAI && !ep) { $('localMsg').textContent = '请在桌面版中使用，或在页面上方填写识别接口后再批改。'; return; }
  // 任务被中断时，正在批改的那一份会卡在 grading 状态；先把它恢复为待批改，
  // 按队列顺序从头重新批改未完成的照片，再继续后面的，避免跳过半途中断的那份。
  const interrupted = LOCAL_QUEUE.filter((e) => e.status === 'grading');
  if (interrupted.length) {
    interrupted.forEach((e) => { e.status = 'pending'; e.lastError = ''; });
    log('已恢复 ' + interrupted.length + ' 份中断前未改完的作业，将从第一份未完成的照片重新批改并继续。', 'w');
  }
  const todo = LOCAL_QUEUE.filter(needsGrading);
  if (!todo.length) { $('localMsg').textContent = '没有待批改的照片。'; return; }
  localGrading = true; updateLocalButtons();
  let ok = 0, fail = 0, fallback = 0;
  for (let i = 0; i < todo.length; i++) {
    if (!localGrading) break;
    const e = todo[i];
    e.status = 'grading'; e.lastError = '';
    renderLocalQueue();
    $('localMsg').textContent = '正在批改 ' + (i + 1) + ' / ' + todo.length + '：' + e.name + '…';
    await sleep(30);
    const g = await recognizeLocalPhoto(e);
    if (g) {
      ok++;
      if (e.usedFallback) fallback++;
      e.status = 'graded'; e.source = 'auto'; e.saved = false;
      saveQueueEntry(e);
      if (LOCAL_MODE === 'photo') { PHOTO_RESULT_ID = e.id; renderPhotoResult(); }
    } else {
      fail++;
      e.status = 'failed';
    }
    updateLocalButtons();
  }
  localGrading = false;
  renderLocalQueue(); renderLocalScores(); updateLocalButtons();
  const left = LOCAL_QUEUE.filter(needsGrading).length;
  $('localMsg').textContent = (LOCAL_MODE === 'answers' ? '只批答案模式 · ' : '') + '批改完成：成功 ' + ok + ' 张' + (fallback ? '（其中 ' + fallback + ' 张因所选方式不可用，已自动改用通义 API）' : '') +
    (fail ? '，失败 ' + fail + ' 张（可重试或手动给分）' : '') +
    (left ? '，仍有 ' + left + ' 张待批改。' : '。已自动记入下方成绩列表。');
  log('本地作业批改结束：成功 ' + ok + ' 张，失败 ' + fail + ' 张。', fail ? 'w' : '');
}
function exportLocalCSV() {
  if (!LOCAL_SCORES.length) { log('本地成绩列表为空，无法导出。', 'w'); return; }
  const header = ['序号', '姓名', '照片文件'].concat(
    RUBRIC.questions.map((q) => qLabel(q) + '（' + q.max + '分）'), ['总分', '批改方式', '批改时间']);
  const lines = [header.join(',')];
  LOCAL_SCORES.forEach((r, i) => {
    const cols = [i + 1, r.name, r.fileName || ''].concat(
      RUBRIC.questions.map((q) => (r.scores && r.scores[q.id] != null ? Number(r.scores[q.id]) : '')),
      [Number(r.score || 0), r.source === 'auto' ? '自动批改' : '手动给分', r.time || '']);
    lines.push(cols.map((v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(','));
  });
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  a.href = url; a.download = '本地作业成绩_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 2000);
  log('已导出本地成绩 CSV：' + LOCAL_SCORES.length + ' 名学生。');
}

/* ---------- 拍照评分：摄像头取景、抓拍判分、图上圈出问题 ---------- */
function setCameraMsg(text, warn) {
  const el = $('cameraMsg');
  if (!el) return;
  el.textContent = text || '';
  el.style.color = warn ? '#c0392b' : '';
  el.style.fontWeight = warn ? '600' : '';
}
const CAMERA_DEV_KEY = 'xq_camera_device_v1';
// 依次尝试的取景分辨率：优先 4:3 高像素（高拍仪常见 2592×1944、3264×2448 等，拍整张卷面不裁上下），再退回常见规格。
const CAMERA_RES_ATTEMPTS = [
  { width: { ideal: 4096 }, height: { ideal: 3072 } },
  { width: { ideal: 2592 }, height: { ideal: 1944 } },
  { width: { ideal: 1920 }, height: { ideal: 1440 } },
  { width: { ideal: 1920 }, height: { ideal: 1080 } }
];
const CAMERA_CAPTURE_MAX = 2560; // 抓拍后上传的最长边上限，避免 800 万/1300 万像素高拍仪一次传出过大的图片
function setCameraInfo(text) {
  const el = $('cameraInfo');
  if (el) el.textContent = text || '';
}
async function refreshCameraList() {
  const sel = $('cameraDevice');
  if (!sel) return;
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') return;
  try {
    const ds = await navigator.mediaDevices.enumerateDevices();
    const cams = ds.filter((d) => d.kind === 'videoinput');
    const prev = sel.value;
    let saved = '';
    try { saved = localStorage.getItem(CAMERA_DEV_KEY) || ''; } catch (e) { saved = ''; }
    sel.innerHTML = cams.length
      ? cams.map((c, i) => '<option value="' + esc(c.deviceId) + '">' + esc(c.label || ('摄像头 ' + (i + 1))) + '</option>').join('')
      : '<option value="">未检测到摄像头（请检查高拍仪 USB 连接后点“刷新设备”）</option>';
    const pick = [prev, saved].find((id) => id && cams.some((c) => c.deviceId === id));
    sel.value = pick || (cams[0] ? cams[0].deviceId : '');
    if (sel.value) { try { localStorage.setItem(CAMERA_DEV_KEY, sel.value); } catch (e) { /* ignore */ } }
  } catch (e) { /* ignore */ }
}
function stopCamera(silent) {
  if (CAMERA_STREAM) {
    try { CAMERA_STREAM.getTracks().forEach((t) => { t.onended = null; t.stop(); }); } catch (e) { /* ignore */ }
    CAMERA_STREAM = null;
  }
  CAMERA_TORCH_ON = false;
  const v = $('cameraVideo');
  if (v) { try { v.pause(); } catch (e) { /* ignore */ } v.srcObject = null; }
  const st = $('cameraStage');
  if (st) st.classList.remove('on');
  const openBtn = $('btnCameraOpen'), closeBtn = $('btnCameraClose'), lightBtn = $('btnCameraLight');
  if (openBtn) openBtn.disabled = false;
  if (closeBtn) closeBtn.disabled = true;
  if (lightBtn) { lightBtn.style.display = 'none'; lightBtn.classList.remove('on'); }
  if (!silent) setCameraInfo('');
  updateLocalButtons();
}
function cameraErrorTip(name) {
  if (/NotAllowed|SecurityError|Permission/i.test(name)) return '系统或浏览器未授权使用摄像头，请在系统设置/地址栏授权后重试';
  if (/NotFound|DevicesNotFound|Overconstrained/i.test(name)) return '未检测到可用的摄像头设备，请检查高拍仪 USB 连接后点“刷新设备”';
  if (/NotReadable|TrackStart|Abort/i.test(name)) return '摄像头被其他程序占用（常见于高拍仪自带软件仍在运行）或连接异常，请关闭占用程序后重试';
  return '';
}
async function openCamera() {
  const openBtn = $('btnCameraOpen'), closeBtn = $('btnCameraClose');
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    setCameraMsg('当前环境不能直接调用摄像头（桌面版或 HTTPS 网页才能用）；仍可用“导入作业照片”选高拍仪拍好的照片。', true);
    return false;
  }
  stopCamera(true);
  setCameraMsg('正在打开摄像头…');
  const sel = $('cameraDevice');
  const devId = sel && sel.value ? sel.value : '';
  const attempts = [];
  if (devId) attempts.push(Object.assign({ deviceId: { exact: devId } }, CAMERA_RES_ATTEMPTS[0]));
  CAMERA_RES_ATTEMPTS.forEach((r, i) => { if (i > 0 || !devId) attempts.push(Object.assign({}, r)); });
  if (devId) attempts.push({ deviceId: { exact: devId } });
  attempts.push({});
  let stream = null, lastErr = null;
  for (const video of attempts) {
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video }); break; }
    catch (err) {
      lastErr = err;
      // 未授权、被占用、安全策略拦截时，换分辨率或换设备参数都不会成功，直接报错
      if (cameraErrorTip((err && err.name) || '')) break;
    }
  }
  if (!stream) {
    const tip = cameraErrorTip((lastErr && lastErr.name) || '') || ((lastErr && lastErr.message) || '未知错误');
    setCameraMsg('打开摄像头失败：' + tip + '。也可以直接用“导入作业照片”。', true);
    stopCamera();
    return false;
  }
  CAMERA_STREAM = stream;
  const track = stream.getVideoTracks()[0] || null;
  if (track) {
    track.onended = () => {
      if (CAMERA_STREAM !== stream) return;
      stopCamera();
      setCameraMsg('摄像头连接已断开（USB 被拔出或被其他程序占用），请检查后重新点“开启摄像头”。', true);
    };
  }
  const v = $('cameraVideo');
  if (v) {
    v.srcObject = stream;
    try { await v.play(); } catch (e) { /* ignore autoplay rejection */ }
  }
  const st = $('cameraStage');
  if (st) st.classList.add('on');
  if (openBtn) openBtn.disabled = true;
  if (closeBtn) closeBtn.disabled = false;
  const s = (track && typeof track.getSettings === 'function' && track.getSettings()) || {};
  const label = (track && track.label) || '摄像头';
  const w = Number(s.width) || (v && v.videoWidth) || 0, h = Number(s.height) || (v && v.videoHeight) || 0;
  setCameraInfo('当前设备：' + label + (w && h ? ' · ' + w + '×' + h + (s.frameRate ? ' · ' + Math.round(s.frameRate) + ' 帧/秒' : '') : ''));
  let caps = {};
  try { caps = (track && typeof track.getCapabilities === 'function' && track.getCapabilities()) || {}; } catch (e) { caps = {}; }
  const lightBtn = $('btnCameraLight');
  if (lightBtn) lightBtn.style.display = caps.torch ? '' : 'none';
  const lowRes = w > 0 && h > 0 && (w < 1600 && h < 1200);
  setCameraMsg('摄像头已开启' + (lowRes ? '（当前清晰度偏低，字迹可能看不清，可重新插拔高拍仪或换一个 USB 口再试）' : '') +
    '：把整张卷面放进取景画面（拍到哪几题就按哪几题算分），点“拍照并评分”。');
  refreshCameraList();
  updateLocalButtons();
  return true;
}
async function toggleCameraLight() {
  const track = CAMERA_STREAM && CAMERA_STREAM.getVideoTracks()[0];
  if (!track) return;
  const btn = $('btnCameraLight');
  const next = !CAMERA_TORCH_ON;
  try {
    await track.applyConstraints({ advanced: [{ torch: next }] });
    CAMERA_TORCH_ON = next;
    if (btn) btn.classList.toggle('on', next);
  } catch (e) {
    setCameraMsg('该高拍仪驱动不支持用软件开关补光灯，请用机身按键或高拍仪自带软件。', true);
  }
}
async function captureFromCamera() {
  if (CAMERA_BUSY) return;
  if (LOCAL_MODE !== 'photo') return;
  const v = $('cameraVideo');
  if (!CAMERA_STREAM || !v || !v.videoWidth || !v.videoHeight) {
    setCameraMsg('摄像头还没有画面，请先点“开启摄像头”。', true);
    return;
  }
  CAMERA_BUSY = true;
  try { updateLocalButtons(); } catch (e) { /* ignore */ }
  try {
    const cv = $('cameraCanvas');
    const vw = v.videoWidth, vh = v.videoHeight;
    const k = Math.min(1, CAMERA_CAPTURE_MAX / Math.max(vw, vh));
    const cw = Math.max(1, Math.round(vw * k)), ch = Math.max(1, Math.round(vh * k));
    cv.width = cw; cv.height = ch;
    const c2d = cv.getContext('2d');
    try { c2d.imageSmoothingQuality = 'high'; } catch (e) { /* ignore */ }
    c2d.drawImage(v, 0, 0, cw, ch);
    const dataUrl = cv.toDataURL('image/jpeg', 0.92);
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], '拍照.jpg', { type: 'image/jpeg' });
    await addLocalFile(file);
    const entry = LOCAL_QUEUE[LOCAL_QUEUE.length - 1];
    if (!entry) throw new Error('抓拍画面失败');
    entry.photoMode = true;
    if (!localAutoDetected) {
      setCameraMsg('正在识别画面里的题目并生成评分细则…');
      const ok = await detectQuestionsFromPhoto(entry);
      localAutoDetected = ok;
      if (!ok) {
        entry.status = 'failed';
        setCameraMsg('题目识别未完成：' + (localDetectError || '请调整卷面位置后重拍') + '。可先在“题目与评分细则”中设置后再拍。', true);
        return;
      }
      setCameraMsg('已识别 ' + RUBRIC.questions.length + ' 题（满分 ' + RUBRIC.total + ' 分），正在按细则判分…');
    }
    if (blockNonVisionLocalModel('cameraMsg')) { entry.status = 'failed'; return; }
    const hasDesktopAI = typeof window.__xqDesktopAI === 'function';
    const ep = ($('aiEndpoint') && $('aiEndpoint').value || '').trim();
    if (!hasDesktopAI && !ep) { entry.status = 'failed'; setCameraMsg('拍照评分需在桌面版中使用，或在页面填写识别接口。', true); return; }
    localGrading = true;
    entry.status = 'grading'; entry.lastError = '';
    updateLocalButtons(); renderLocalQueue();
    setCameraMsg('正在判分当前这一帧…');
    const g = await recognizeLocalPhoto(entry);
    if (g) {
      entry.status = 'graded'; entry.source = 'auto'; entry.saved = false;
      saveQueueEntry(entry);
      PHOTO_RESULT_ID = entry.id;
      renderPhotoResult();
      setCameraMsg('已完成：本帧可见得分 ' + localEntryTotal(entry) + ' / ' + entryVisibleMax(entry) + ' 分' +
        (entry.unseen && entry.unseen.length ? '（' + entry.unseen.length + ' 题未拍到，不参与本帧计分）' : '') +
        (entry.needsReview ? '；有黄框标记的题建议人工复核' : '') + '。可继续拍下一张。');
    } else {
      entry.status = 'failed';
      setCameraMsg('判分失败：' + (entry.lastError || '请检查批改方式后重拍') + '。', true);
      renderPhotoResult();
    }
  } catch (e) {
    setCameraMsg('拍照评分出错：' + cleanAiError(e), true);
    log('拍照评分出错：' + cleanAiError(e), 'w');
  } finally {
    localGrading = false;
    CAMERA_BUSY = false;
    renderLocalQueue(); updateLocalButtons();
    try { renderPhotoResult(); } catch (e) { /* ignore */ }
  }
}
function renderPhotoResult() {
  const card = $('photoResultCard');
  if (!card) return;
  if (PHOTO_RESULT_ID == null) {
    for (let i = LOCAL_QUEUE.length - 1; i >= 0; i--) {
      if (LOCAL_QUEUE[i].photoMode && LOCAL_QUEUE[i].status === 'graded') { PHOTO_RESULT_ID = LOCAL_QUEUE[i].id; break; }
    }
  }
  const e = LOCAL_QUEUE.find((x) => x.id === PHOTO_RESULT_ID);
  const sumEl = $('photoResultSummary'), stage = $('photoStage'), list = $('photoIssueList'), unseenEl = $('photoUnseen');
  if (!e || e.status !== 'graded' && !(e.photoMode && Array.isArray(e.boxes) && e.boxes.length)) {
    if (sumEl) sumEl.textContent = '尚未拍照';
    if (stage) stage.innerHTML = '<div class="small">拍照后会在这里显示判分标注图：每题得分、扣分位置和备注。</div>';
    if (list) list.innerHTML = '';
    if (unseenEl) unseenEl.style.display = 'none';
    return;
  }
  const visibleQs = entryVisibleQs(e);
  const total = localEntryTotal(e);
  const max = entryVisibleMax(e);
  if (sumEl) sumEl.textContent = '可见得分 ' + total + ' / 可见满分 ' + max + ' 分' + (e.needsReview ? ' · 待复核' : '');
  const labels = (e.unseen || []).map((id) => { const q = RUBRIC.questions.find((x) => x.id === id); return q ? qLabel(q) : id; });
  if (unseenEl) {
    if (labels.length) {
      unseenEl.style.display = '';
      unseenEl.textContent = '未拍到（不参与本帧计分）：' + labels.join('、') + '。本帧得分与满分只按画面里拍到的 ' + visibleQs.length + ' 道题合计。';
    } else if (visibleQs.length) {
      unseenEl.style.display = 'none';
    } else {
      unseenEl.style.display = '';
      unseenEl.textContent = '画面里没有拍到任何题目。';
    }
  }
  const boxes = (e.boxes || []).filter((b) => b && Array.isArray(b.box) && b.box.length === 4);
  if (stage) {
    stage.innerHTML = '<div class="annot-wrap"><img src="' + esc(e.url) + '" alt="拍照评分标注图">' +
      '<div class="annot-boxes">' + boxes.map((b, i) => {
        const [x, y, w, h] = b.box;
        const cls = b.type === 'review' ? 'review' : 'err';
        const tip = (b.label || '') + ' ' + (b.desc || '') + (b.deduct ? '（扣 ' + b.deduct + ' 分）' : (b.type === 'review' ? '（待复核）' : ''));
        return '<span class="annot-box ' + cls + '" data-i="' + i + '" title="' + esc(tip) + '" style="left:' + (x * 100).toFixed(2) + '%;top:' + (y * 100).toFixed(2) + '%;width:' + (w * 100).toFixed(2) + '%;height:' + (h * 100).toFixed(2) + '%"><i class="annot-no">' + (i + 1) + '</i></span>';
      }).join('') + '</div></div>';
  }
  const detailOf = (q) => (e.details || []).find((d) => d && d.id === q.id) || null;
  const rows = [];
  visibleQs.forEach((q) => {
    const d = detailOf(q);
    const sc = clampScore(e.scores && e.scores[q.id], q.max);
    rows.push('<li class="qsum" data-q="' + esc(q.id) + '" style="cursor:default">' +
      '<span class="qtag">' + esc(qLabel(q)) + '</span>' +
      '<span>得 <b>' + sc + '</b> / ' + q.max + ' 分</span>' +
      '<span class="small">' + esc((d && d.reason) || '') + (d && d.needsReview ? '（建议复核）' : '') + '</span></li>');
  });
  boxes.forEach((b, i) => {
    rows.push('<li class="issue" data-i="' + i + '">' +
      '<span class="no">' + (i + 1) + '</span>' +
      '<span class="qtag">' + esc(b.label || '') + '</span>' +
      '<span>' + esc(b.desc || (b.type === 'review' ? '待人工复核' : '扣分点')) + '</span>' +
      (b.deduct ? '<em class="deduct">扣 ' + b.deduct + ' 分</em>' : (b.type === 'review' ? '<em class="deduct review">待复核</em>' : '')) + '</li>');
  });
  if (list) {
    list.innerHTML = rows.join('') || '<li style="cursor:default" class="small">这一帧没有标出扣分点。</li>';
    list.querySelectorAll('li.issue').forEach((li) => {
      const idx = li.dataset.i;
      const box = stage && stage.querySelector('.annot-box[data-i="' + idx + '"]');
      const hot = () => {
        list.querySelectorAll('li.issue').forEach((x) => x.classList.toggle('hot', x === li));
        if (stage) stage.querySelectorAll('.annot-box').forEach((x) => x.classList.toggle('hot', x === box));
      };
      li.onclick = hot;
      if (box) box.onclick = hot;
    });
  }
}

/* ---------- 初始化与事件 ---------- */
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeDetail(); closePhotoViewer(); } });
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await fetch('/grading/rubric.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const raw = await res.json();
    DEFAULT_RUBRIC = normalizeRubric(raw, raw) || raw;
    RUBRIC = loadSavedRubric() || cloneJson(DEFAULT_RUBRIC);
    $('tz').value = RUBRIC.tz || '17';
    renderRubric();
    renderRubricEditor();
  } catch (e) {
    log('评分细则加载失败：' + e.message, 'w');
  }
  renderLogin();
  renderAll();
  document.querySelectorAll('.workspace-nav [data-tab]').forEach((btn) => {
    btn.onclick = () => switchTab(btn.getAttribute('data-tab'));
  });
  let initTab = 'local';
  try { initTab = localStorage.getItem(TAB_KEY) || 'local'; } catch (e) { /* ignore */ }
  const urlTab = new URLSearchParams(location.search).get('tab');
  if (urlTab === 'online' || urlTab === 'local') initTab = urlTab;
  switchTab(initTab);
  $('btnStart').onclick = () => startLive();
  $('btnDemo').onclick = () => runDemo();
  $('btnStop').onclick = () => {
    S.running = false;
    if (livePendingResolver) { const r = livePendingResolver; livePendingResolver = null; r({ action: 'pause' }); }
    log('已请求暂停。', 'w'); updateButtons();
  };
  $('btnReset').onclick = () => { resetState(); updateButtons(); log('台账已清空。'); };
  $('detailModal').onclick = (e) => { if (e.target === $('detailModal')) closeDetail(); };
  $('dClose').onclick = closeDetail;
  if ($('photoViewer')) {
    $('photoViewer').onclick = (e) => { if (e.target === $('photoViewer') || e.target === $('pvStage')) closePhotoViewer(); };
    $('pvClose').onclick = closePhotoViewer;
    $('pvImg').onclick = () => $('pvStage').classList.toggle('zoomed');
  }
  $('tbody').addEventListener('click', (e) => {
    const a = e.target.closest('a[data-detail]');
    if (!a) return;
    e.preventDefault();
    window.detail(Number(a.dataset.detail));
  });
  // 本地作业批改
  loadLocalScores();
  renderLocalScores();
  try {
    const savedMode = localStorage.getItem(LOCAL_MODE_KEY);
    if (savedMode === 'answers' || savedMode === 'photo') LOCAL_MODE = savedMode;
  } catch (e) { /* ignore */ }
  setLocalMode(LOCAL_MODE, { init: true });
  if ($('btnCameraOpen')) $('btnCameraOpen').onclick = () => openCamera();
  if ($('btnCameraClose')) $('btnCameraClose').onclick = () => { stopCamera(); setCameraMsg('摄像头已关闭。'); };
  if ($('btnCameraShoot')) $('btnCameraShoot').onclick = () => captureFromCamera();
  if ($('btnCameraRefresh')) $('btnCameraRefresh').onclick = async () => { await refreshCameraList(); setCameraMsg('已刷新摄像头设备列表。'); };
  if ($('btnCameraLight')) $('btnCameraLight').onclick = () => toggleCameraLight();
  if ($('cameraDevice')) $('cameraDevice').onchange = () => {
    try { if ($('cameraDevice').value) localStorage.setItem(CAMERA_DEV_KEY, $('cameraDevice').value); } catch (e) { /* ignore */ }
    if (CAMERA_STREAM) openCamera();
  };
  if (navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === 'function') {
    navigator.mediaDevices.addEventListener('devicechange', () => { refreshCameraList(); });
  }
  refreshCameraList();
  document.querySelectorAll('input[name="localMode"]').forEach((r) => {
    r.onchange = () => { if (r.checked) setLocalMode(r.value); };
  });
  $('btnPickQuestionPhoto').onclick = () => $('questionPhotoFiles').click();
  $('questionPhotoFiles').onchange = async (e) => {
    const file = (e.target.files || [])[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\//i.test(file.type || '')) {
      $('prepareMsg').textContent = '请选择图片文件作为题目照片。';
      return;
    }
    try {
      const dataUrl = await readFileAsDataURL(file);
      await generateRubricFromQuestion({ dataUrl });
    } catch (err) {
      $('prepareMsg').style.color = '#c0392b';
      $('prepareMsg').style.fontWeight = '600';
      $('prepareMsg').textContent = '题目照片读取失败：' + cleanAiError(err);
    }
  };
  $('btnRubricFromText').onclick = async () => {
    const text = String(($('questionTextInput') && $('questionTextInput').value) || '').trim();
    if (!text) {
      $('prepareMsg').style.color = '#c0392b';
      $('prepareMsg').textContent = '请先把题目文字粘贴到输入框，再点“用题目文字生成评分细则”。';
      return;
    }
    await generateRubricFromQuestion({ text });
  };
  $('btnRubricConfirm').onclick = () => {
    if (!RUBRIC || !RUBRIC.questions.length) { $('prepareMsg').textContent = '当前没有题目，请先导入题目。'; return; }
    if (!saveRubricFromEditor()) {
      $('prepareMsg').style.color = '#c0392b';
      $('prepareMsg').style.fontWeight = '600';
      $('prepareMsg').textContent = '题目与评分设置校验未通过：' + (($('rubricMsg') && $('rubricMsg').textContent) || '请检查题目内容与满分。');
      return;
    }
    localRubricReady = true;
    $('prepareMsg').style.color = '';
    $('prepareMsg').style.fontWeight = '';
    $('prepareMsg').textContent = '已确认 ' + RUBRIC.questions.length + ' 道题、满分 ' + RUBRIC.total + ' 分，可以导入只有答案的照片并开始批改。';
  };
  renderLocalQueue();
  // 顶部固定条需避开吸顶页签：用实际页签高度作为 sticky 偏移
  const syncNavH = () => {
    const nav = document.querySelector('.workspace-nav');
    if (nav) document.documentElement.style.setProperty('--nav-h', Math.round(nav.getBoundingClientRect().height) + 'px');
  };
  syncNavH();
  window.addEventListener('resize', syncNavH);
  if ($('btnToggleRubric')) {
    $('btnToggleRubric').onclick = () => setRubricOpen($('rubricBody') ? $('rubricBody').hidden : false);
    setRubricOpen(false);
  }
  if ($('aiCfgBox')) {
    const openCfg = (on) => $('aiCfgBox').classList.toggle('open', on);
    if ($('btnOpenAiCfg')) $('btnOpenAiCfg').onclick = () => openCfg(true);
    if ($('btnCloseAiCfg')) $('btnCloseAiCfg').onclick = () => openCfg(false);
    $('aiCfgBox').onclick = (e) => { if (e.target === $('aiCfgBox')) openCfg(false); };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') openCfg(false); });
  }
  $('btnAddQuestion').onclick = addQuestionRow;
  $('btnSaveRubric').onclick = saveRubricFromEditor;
  $('btnResetRubric').onclick = resetRubricToDefault;
  $('btnLocalPick').onclick = () => $('localFiles').click();
  $('localFiles').onchange = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    const imgs = files.filter((f) => /^image\//i.test(f.type || ''));
    if (!imgs.length) return;
    const beforeLen = LOCAL_QUEUE.length;
    for (const f of imgs) addLocalFile(f);
    const firstEntry = LOCAL_QUEUE[beforeLen] || null;
    let detected = false;
    const autoBox = $('autoDetectToggle');
    if (LOCAL_MODE === 'full' && (!autoBox || autoBox.checked) && !localAutoDetected) {
      $('localMsg').textContent = '已导入 ' + imgs.length + ' 张照片，正在自动识别题目与评分建议…';
      detected = await detectQuestionsFromPhoto(firstEntry);
      localAutoDetected = detected;
    }
    if (LOCAL_MODE === 'answers') {
      $('localMsg').style.color = '';
      $('localMsg').style.fontWeight = '';
      $('localMsg').textContent = localRubricReady
        ? '已导入 ' + imgs.length + ' 张答案照片；将按上方题目与评分细则逐题批改，点“开始批改”。'
        : '已导入 ' + imgs.length + ' 张答案照片；请先完成上方“只批答案模式 · 第一步”（导入题目并生成评分细则），再点“开始批改”。';
    } else {
      $('localMsg').textContent = detected
        ? '已导入 ' + imgs.length + ' 张并自动识别题目与评分建议，核对后点“开始批改”。'
        : '已导入 ' + imgs.length + ' 张照片，请核对姓名与评分设置后点“开始批改”。';
    }
  };
  $('btnDetectQuestions').onclick = async () => {
    const entry = LOCAL_QUEUE.find((e) => e.file) || null;
    const ok = await detectQuestionsFromPhoto(entry);
    if (ok) localAutoDetected = true;
  };
  $('btnLocalGrade').onclick = () => startLocalGrading();
  $('btnLocalSaveAll').onclick = () => {
    let n = 0;
    LOCAL_QUEUE.forEach((en) => { if (!en.saved && !needsGrading(en)) { if (saveQueueEntry(en)) n++; } });
    renderLocalScores();
    if (n) log('已将 ' + n + ' 份本地作业加入成绩列表。');
  };
  $('btnLocalExport').onclick = exportLocalCSV;
  $('btnLocalClearScores').onclick = () => {
    if (!LOCAL_SCORES.length) { log('本地成绩列表为空。'); return; }
    if (confirm('确定清空本地成绩列表吗？此操作不可撤销。')) {
      LOCAL_SCORES = []; saveLocalScores(); renderLocalScores(); log('已清空本地成绩列表。');
    }
  };
  if (typeof window.__xqDesktopAiConfig === 'function') {
    const cfgEls = ['aiCfgBase', 'aiCfgModel', 'aiCfgKey', 'aiCfgMsg', 'btnAiCfgSave'];
    if (cfgEls.every((id) => $(id))) {
      const loadAiCfg = async () => {
        try {
          const c = await window.__xqDesktopAiConfig({ action: 'read' });
          if (!c || !c.ok) return;
          $('aiCfgBase').value = c.baseUrl || '';
          $('aiCfgModel').value = c.model || '';
          $('aiCfgMsg').textContent = c.hasKey ? '已保存 API Key（留空则不修改）' : '未设置 API Key（本机回环地址可留空）';
        } catch (e) { /* ignore */ }
      };
      $('btnAiCfgSave').onclick = async () => {
        const msg = $('aiCfgMsg');
        try {
          const c = await window.__xqDesktopAiConfig({
            action: 'save', baseUrl: $('aiCfgBase').value, model: $('aiCfgModel').value, apiKey: $('aiCfgKey').value
          });
          $('aiCfgKey').value = '';
          if (msg) msg.textContent = '接口设置已保存' + (c && c.hasKey ? '（含 API Key）' : '（未设置 Key）');
          log('AI 接口设置已保存：' + ((c && c.baseUrl) || '') + ' / ' + ((c && c.model) || ''));
        } catch (e) {
          if (msg) msg.textContent = '保存失败：' + cleanAiError(e);
        }
      };
      await loadAiCfg();
    }
  }
  if ($('btnLocalModels')) $('btnLocalModels').onclick = () => refreshLocalModels(true);
  if ($('localAiMode')) {
    $('localAiMode').onchange = () => {
      const info = currentLocalVlmInfo();
      if (info) log('批改方式已选择本机大模型：' + info.label + (info.vision ? '（视觉模型）' : '（纯文字模型）'));
    };
  }
  if ($('localModelsMsg')) $('localModelsMsg').textContent = '正在扫描本机已下载/运行的大模型…';
  refreshLocalModels(false).catch(() => {});
  log('自动阅卷页已就绪，正在检测本机扩展…');
  await detectExt(false);
  if (new URLSearchParams(location.search).get('demo') === '1') {
    log('检测到 ?demo=1，自动运行演示样张。');
    runDemo();
  }
  setInterval(() => { if (EXT.state !== 'connected' && isChromiumBrowser()) detectExt(false); }, 1500);
});
