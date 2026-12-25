/* 学勤管家 · 自动阅卷页
 * - 与学勤管家同源（同一 Cloudflare Pages 站点），从 localStorage.xq_session 读取登录教师
 * - 通过 externally_connectable 与「学勤管家 · 自动阅卷助手」扩展通信，读取本机已登录的七天网络页面
 * - 内置演示模式：用 /grading/demo 下 6 份手写样张验证判分与复核界面
 */
const EXTENSION_ID = 'jikddkclmepeedepncmenjemoacihhgd'; // 固定 manifest key 对应的未打包扩展 ID（离线包/开发者模式）
const STORE_EXTENSION_ID = ''; // Edge 加载项上架通过后填入商店分配的扩展 ID
const STORE_URL = ''; // Edge 加载项上架通过后填入商店详情页地址，可启用“一键安装并开始阅卷”
const ZIP_URL = '/grading/grading-extension.zip';
const DESKTOP_EXE_URL = 'https://mhxdwwa.oss-cn-shenzhen.aliyuncs.com/deskboard-updates/grading-app/XueqinGrading-Setup-0.1.1.exe';

function extensionIds() { return [EXTENSION_ID, STORE_EXTENSION_ID].filter(Boolean); }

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
let LOCAL_QUEUE = [], LOCAL_SCORES = [], localSeq = 0;
const LOCAL_SCORES_KEY = 'xq_local_scores_v1';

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
function grade(texts) {
  const parts = RUBRIC.questions.map((q) => ({ id: q.id, ...gradeOne(texts[q.id] || '', q) }));
  const vague = ['Q1', 'Q2', 'Q3'].some((k) => /[?？]|看不清|潦草|无法辨认/.test(norm(texts[k] || '')));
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
      '<div class="row" style="margin-bottom:8px"><a class="btn primary" id="bDesktopExe" href="' + DESKTOP_EXE_URL + '" download>下载桌面安装包（exe）</a>' +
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
      const g = applyRisk(grade(texts), recognition);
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
        '<span class="pill ' + (got === q.max ? 'ok' : (got > 0 ? 'pending' : 'skip')) + '">' + got + ' / ' + q.max + ' 分</span></div>' +
        (text != null
          ? '<div class="small">手写识别文本（划掉内容以删除线标出，判读时忽略）</div><div class="qa">' + fmtAnswer(text) + '</div>'
          : '<div class="small">本份未经过自动识别，由教师按原图给分。</div>') +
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

/* ---------- 评分要求渲染 ---------- */
function renderRubric() {
  $('rubricTitle').textContent = '评分要求 · ' + RUBRIC.title;
  $('rubricList').innerHTML = RUBRIC.questions.map((q) =>
    '<li><b>' + q.id + '（' + q.max + ' 分）</b> ' + esc(q.prompt) + '<br><span class="small">' + esc(q.note) + '</span></li>').join('');
}

/* ---------- 本地作业拍照批改（照片仅本机处理） ---------- */
function guessNameFromFile(fileName) {
  return String(fileName || '').replace(/\.[^.]+$/, '').replace(/[_-]\d+$/, '').replace(/\s*\(\d+\)$/, '').trim() || '未命名';
}
function localEntryTotal(e) {
  return RUBRIC.questions.reduce((a, q) => a + (Number(e.scores && e.scores[q.id]) || 0), 0);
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
function renderLocalScores() {
  const body = $('localScoresBody');
  if (!body) return;
  if (!LOCAL_SCORES.length) {
    body.innerHTML = '<tr><td colspan="7" class="small">还没有本地成绩；批改后点“加入成绩列表”，会自动保存在本机并出现在这里。</td></tr>';
    return;
  }
  body.innerHTML = LOCAL_SCORES.map((r, i) =>
    '<tr><td>' + (i + 1) + '</td><td><b>' + esc(r.name) + '</b></td><td>' + esc(r.fileName || '') + '</td>' +
    RUBRIC.questions.map((q) => '<td>' + (Number(r.scores && r.scores[q.id]) || 0) + '</td>').join('') +
    '<td><b>' + Number(r.score || 0) + '</b></td></tr>').join('');
}
function renderLocalQueue() {
  const box = $('localQueue');
  if (!box) return;
  if (!LOCAL_QUEUE.length) {
    box.innerHTML = '<div class="small">还没有待批改的本地照片。</div>';
    return;
  }
  box.innerHTML = LOCAL_QUEUE.map((e) => {
    const total = localEntryTotal(e);
    const scoreInputs = RUBRIC.questions.map((q) =>
      '<label class="small">' + q.id + ' <input type="number" data-q="' + q.id + '" min="0" max="' + q.max + '" step="1" value="' + (Number(e.scores[q.id]) || 0) + '"></label>').join('');
    const tag = e.source === 'auto'
      ? '自动识别' + (e.confidence != null ? ' · 置信度 ' + Number(e.confidence).toFixed(2) : '') + (e.needsReview ? ' · 待复核' : '')
      : '手动给分';
    return '<div class="localrow ' + (e.saved ? 'done' : '') + '" data-id="' + e.id + '">' +
      '<img src="' + esc(e.url) + '" alt="作业照片" data-preview="1" title="点击在下方放大查看">' +
      '<input type="text" class="lname" value="' + esc(e.name) + '" placeholder="学生姓名" title="学生姓名，默认取文件名">' +
      '<div class="sc">' + scoreInputs + '<span class="small">' + tag + '</span></div>' +
      '<b class="ltotal">' + total + ' / ' + RUBRIC.total + '</b>' +
      '<button data-save="1"' + (e.saved ? ' disabled' : '') + '>' + (e.saved ? '已记录' : (e.scoreId ? '更新成绩' : '加入成绩列表')) + '</button>' +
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
        const max = q ? q.max : 2;
        const v = Math.max(0, Math.min(max, Math.round(Number(inp.value) || 0)));
        entry.scores[inp.dataset.q] = v;
        entry.saved = false;
        const totalEl = row.querySelector('.ltotal');
        if (totalEl) totalEl.textContent = localEntryTotal(entry) + ' / ' + RUBRIC.total;
        const saveBtn = row.querySelector('[data-save]');
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = entry.scoreId ? '更新成绩' : '加入成绩列表'; }
        row.classList.remove('done');
      };
    });
    const img = row.querySelector('img[data-preview]');
    if (img) img.onclick = () => setPaperPreview(entry.url, '本地作业 · ' + entry.name + ' · ' + localEntryTotal(entry) + ' / ' + RUBRIC.total + ' 分');
    const saveBtn = row.querySelector('[data-save]');
    if (saveBtn) saveBtn.onclick = () => saveQueueEntry(entry);
    const rmBtn = row.querySelector('[data-remove]');
    if (rmBtn) rmBtn.onclick = () => {
      try { URL.revokeObjectURL(entry.url); } catch (e) { /* ignore */ }
      LOCAL_QUEUE = LOCAL_QUEUE.filter((x) => x.id !== entry.id);
      renderLocalQueue();
    };
  });
}
function saveQueueEntry(entry) {
  const scores = {};
  RUBRIC.questions.forEach((q) => { scores[q.id] = Math.max(0, Math.min(q.max, Math.round(Number(entry.scores[q.id]) || 0))); });
  const rec = {
    id: entry.scoreId || (entry.scoreId = 'r' + Date.now() + '_' + Math.floor(Math.random() * 10000)),
    name: entry.name, fileName: entry.fileName, scores, score: localEntryTotal({ scores }),
    source: entry.source || 'manual', confidence: entry.confidence != null ? entry.confidence : null,
    time: new Date().toLocaleString('zh-CN')
  };
  const idx = LOCAL_SCORES.findIndex((r) => r.id === rec.id);
  if (idx >= 0) LOCAL_SCORES[idx] = rec; else LOCAL_SCORES.push(rec);
  entry.saved = true;
  saveLocalScores();
  renderLocalScores();
  renderLocalQueue();
  log('本地作业成绩已记录：' + rec.name + ' → ' + rec.score + ' / ' + RUBRIC.total + ' 分' + (entry.needsReview ? '（识别存疑，建议核对）' : ''));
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
async function requestAiGrade(entry) {
  const dataUrl = await readFileAsDataURL(entry.file);
  const mode = ($('localAiMode') && $('localAiMode').value) || 'api';
  if (typeof window.__xqDesktopAI === 'function') {
    return await window.__xqDesktopAI({ imageBase64: dataUrl, filename: entry.fileName, name: entry.name, rubric: RUBRIC, mode });
  }
  const ep = ($('aiEndpoint').value || '').trim();
  if (!ep) return null;
  const res = await fetch(ep, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64: dataUrl, filename: entry.fileName, name: entry.name, rubric: RUBRIC, mode })
  });
  if (!res.ok) throw new Error('识别接口 HTTP ' + res.status);
  return await res.json();
}
async function recognizeLocalPhoto(entry) {
  const hasDesktopAI = typeof window.__xqDesktopAI === 'function';
  const ep = ($('aiEndpoint').value || '').trim();
  if (!hasDesktopAI && !ep) return null;
  try {
    const data = await requestAiGrade(entry);
    if (!data || !data.recognizedText) throw new Error('识别结果缺少 recognizedText');
    const g = applyRisk(grade(data.recognizedText), data.recognition || {});
    RUBRIC.questions.forEach((q) => { entry.scores[q.id] = Number(g.scores[q.id]) || 0; });
    entry.source = 'auto';
    entry.confidence = g.confidence;
    entry.details = g.details;
    entry.needsReview = !!g.needsReview;
    entry.recognizedText = data.recognizedText;
    entry.recognition = data.recognition || {};
    entry.autoReason = g.reason;
    renderLocalQueue();
    log('本地照片自动批改：' + entry.name + ' → ' + g.score + ' / ' + RUBRIC.total + ' 分（置信度 ' + Number(g.confidence).toFixed(2) + '）' + (g.needsReview ? '；识别存疑，请核对' : ''), g.needsReview ? 'w' : '');
    return g;
  } catch (e) {
    log('本地照片自动批改失败：' + e.message + '（已保留照片，可手动给分）', 'w');
    return null;
  }
}
async function addLocalFile(file) {
  if (!file || !/^image\//i.test(file.type || '')) return;
  const entry = {
    id: ++localSeq, name: guessNameFromFile(file.name), fileName: file.name,
    file, url: URL.createObjectURL(file),
    scores: Object.fromEntries(RUBRIC.questions.map((q) => [q.id, 0])),
    saved: false, source: 'manual'
  };
  LOCAL_QUEUE.push(entry);
  renderLocalQueue();
  log('已添加本地作业照片：' + file.name + '（姓名：' + entry.name + '）');
  const g = await recognizeLocalPhoto(entry);
  if (g) saveQueueEntry(entry);
}
function exportLocalCSV() {
  if (!LOCAL_SCORES.length) { log('本地成绩列表为空，无法导出。', 'w'); return; }
  const header = ['序号', '姓名', '照片文件'].concat(RUBRIC.questions.map((q) => q.id + '（' + q.max + '分）'), ['总分']);
  const lines = [header.join(',')];
  LOCAL_SCORES.forEach((r, i) => {
    const cols = [i + 1, r.name, r.fileName || ''].concat(
      RUBRIC.questions.map((q) => Number(r.scores && r.scores[q.id]) || 0), [Number(r.score || 0)]);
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

/* ---------- 初始化与事件 ---------- */
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDetail(); });
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await fetch('/grading/rubric.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    RUBRIC = await res.json();
    $('tz').value = RUBRIC.tz || '17';
    renderRubric();
  } catch (e) {
    log('评分细则加载失败：' + e.message, 'w');
  }
  renderLogin();
  renderAll();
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
  $('tbody').addEventListener('click', (e) => {
    const a = e.target.closest('a[data-detail]');
    if (!a) return;
    e.preventDefault();
    window.detail(Number(a.dataset.detail));
  });
  // 本地作业拍照批改
  loadLocalScores();
  renderLocalScores();
  renderLocalQueue();
  $('btnLocalPick').onclick = () => $('localFiles').click();
  $('localFiles').onchange = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    const imgs = files.filter((f) => /^image\//i.test(f.type || ''));
    if (!imgs.length) return;
    const before = new Set(LOCAL_QUEUE.map((x) => x.id));
    for (let i = 0; i < imgs.length; i++) {
      $('localMsg').textContent = '正在自动批改第 ' + (i + 1) + ' / ' + imgs.length + ' 张…';
      await addLocalFile(imgs[i]);
    }
    const added = LOCAL_QUEUE.filter((x) => !before.has(x.id));
    const autoCount = added.filter((x) => x.source === 'auto').length;
    $('localMsg').textContent = '已导入 ' + imgs.length + ' 张，自动批改并记录 ' + autoCount + ' 张' + (autoCount < imgs.length ? '，其余可手动给分' : '') + '。';
  };
  $('btnLocalSaveAll').onclick = () => {
    let n = 0;
    LOCAL_QUEUE.forEach((en) => { if (!en.saved && saveQueueEntry(en)) n++; });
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
  log('自动阅卷页已就绪，正在检测本机扩展…');
  await detectExt(false);
  if (new URLSearchParams(location.search).get('demo') === '1') {
    log('检测到 ?demo=1，自动运行演示样张。');
    runDemo();
  }
  setInterval(() => { if (EXT.state !== 'connected' && isChromiumBrowser()) detectExt(false); }, 1500);
});
