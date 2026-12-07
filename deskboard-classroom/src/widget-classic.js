'use strict';

/* ==========================================================================
   DeskBoard · 看板渲染
   ========================================================================== */

const WD_LONG = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
const DENSITY_PX = { compact: 15, normal: 16, comfy: 17.5 };

let CFG = null;
let ICONS = null;         // 桌面图标占用信息 { count, cell, right, gapX, gapW, area, kind }
let DBG = false;          // 调试模式：把「已避开的图标区」画出来
let curRange = null;      // { start, end } 当前进行中的课
let lastDateKey = '';
let lastMinute = -1;
let booted = false;

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');

function toMin(t) {
  const p = String(t || '0:0').split(':');
  return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
}
function dayKey(d) {
  const w = d.getDay();
  return String(w === 0 ? 7 : w);
}
function dateKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function parseDate(s) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s || ''));
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3]);
}
function daysBetween(a, b) {
  const A = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const B = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((B - A) / 86400000);
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}
/* 颜色混合：把正文色按比例向「底/白」过渡，得到次要、辅助两级文字色 */
function mixHex(hex, to, w) {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r1, g1, b1] = rgb(hex);
  const [r2, g2, b2] = rgb(to);
  const m = (x, y) => Math.round(x * w + y * (1 - w)).toString(16).padStart(2, '0');
  return '#' + m(r1, r2) + m(g1, g2) + m(b1, b2);
}
/* 把颜色值（#rgb/#rrggbb/rgb()/rgba()）按给定不透明度（0~1）转成 rgba */
function applyAlpha(color, alpha) {
  const s = String(color || '').trim().toLowerCase();
  let r, g, b, a = 1;
  let m = /^#([0-9a-f]{6})$/.exec(s);
  if (m) {
    r = parseInt(m[1].slice(0, 2), 16); g = parseInt(m[1].slice(2, 4), 16); b = parseInt(m[1].slice(4, 6), 16);
  } else if ((m = /^#([0-9a-f]{3})$/.exec(s))) {
    r = parseInt(m[1][0] + m[1][0], 16); g = parseInt(m[1][1] + m[1][1], 16); b = parseInt(m[1][2] + m[1][2], 16);
  } else if ((m = /^rgba?\(([^)]+)\)$/.exec(s))) {
    const parts = m[1].split(',').map((x) => parseFloat(x.trim()));
    r = parts[0]; g = parts[1]; b = parts[2]; a = isNaN(parts[3]) ? 1 : parts[3];
  } else {
    return '';
  }
  return 'rgba(' + r + ',' + g + ',' + b + ',' + (a * alpha).toFixed(3) + ')';
}
function hueOf(name) {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.codePointAt(0)) % 360;
  return h;
}
function maxWidth() { return window.innerWidth; }

/* ------------------------------------------------------------------ */

const THEMES = ['ivory', 'mist', 'paper', 'sage', 'graphite', 'midnight', 'forest', 'cocoa'];
const FONTS = ['hei', 'song', 'kai', 'yuan'];

const WALLPAPER_IDS = ['geometry', 'sunrise', 'bluesky'];
const CUSTOM_WP = 'custom';   // 用户自己上传的桌面背景图

// 自定义壁纸存在本机（主进程 / 本地服务器），看板启动时按需取回一次
function loadCustomWallpaper() {
  const api = window.deskboard;
  if (!api || typeof api.wallpaper !== 'function') return Promise.resolve(null);
  return Promise.resolve(api.wallpaper())
    .then((r) => {
      const d = r && r.custom;
      if (!d) return null;
      window.__DB_WALLPAPERS = window.__DB_WALLPAPERS || {};
      window.__DB_WALLPAPERS[CUSTOM_WP] = d;
      return d;
    })
    .catch(() => null);
}

function ensureBgLayer() {
  let el = document.getElementById('bgimg');
  if (!el) {
    el = document.createElement('div');
    el.id = 'bgimg';
    el.hidden = true;
    document.body.insertBefore(el, document.body.firstChild);
  }
  return el;
}

function rootFont(a, full) {
  const base = DENSITY_PX[a.density] || 16;
  const fs = Math.max(0.5, Math.min(2, Number(a.fontScale) || 1));
  return (full ? base * 1.25 : base) * fs;
}

function applyAppearance() {
  const a = CFG.appearance || {};
  const full = a.layout === 'full';
  document.documentElement.style.fontSize = rootFont(a, full) + 'px';
  const shell = $('shell');
  // 兼容旧配置：light/dark
  let t = a.theme === 'light' ? 'ivory' : a.theme === 'dark' ? 'graphite' : a.theme;
  shell.dataset.theme = THEMES.includes(t) ? t : 'ivory';
  document.documentElement.dataset.font = FONTS.includes(a.font) ? a.font : 'hei';
  shell.dataset.side = a.side === 'left' ? 'left' : 'right';
  shell.dataset.layout = full ? 'full' : 'column';
  shell.dataset.bg = a.wallpaperBg === 'photo' ? 'photo' : 'solid';
  // 背景图片：垫在内容层下面，主题色半透明罩住保证文字可读。
  // 罩层浓度由「背景图浓度」控制（0=几乎纯主题色，100=照片最清晰）
  const av = (a.wallpaperAlpha === undefined || a.wallpaperAlpha === null || a.wallpaperAlpha === '')
    ? 35 : Math.max(0, Math.min(100, Number(a.wallpaperAlpha) || 0));
  const a1 = (90 - av * 0.5).toFixed(1) + '%';
  const rs = document.documentElement.style;
  rs.setProperty('--wp-a1', a1);
  rs.setProperty('--wp-a2', (90 - av * 0.5 + 4).toFixed(1) + '%');
  rs.setProperty('--wp-a3', (90 - av * 0.5 + 7).toFixed(1) + '%');

  /* 自定义文字颜色（与紧凑版一致）：只挑一个正文色，次要/辅助两级自动推导。
     主题的 --ink 写在 [data-theme] 规则上，所以覆盖要写在 .shell 的内联样式里。 */
  const tc = /^#[0-9a-f]{6}$/i.test(String(a.textColor || '')) ? a.textColor : '';
  if (tc) {
    const darkTheme = ['graphite', 'dark', 'midnight', 'forest', 'cocoa'].indexOf(shell.dataset.theme) >= 0;
    const to = darkTheme ? '#000000' : '#ffffff';
    shell.style.setProperty('--ink', tc);
    shell.style.setProperty('--ink-2', mixHex(tc, to, 0.74));
    shell.style.setProperty('--ink-3', mixHex(tc, to, 0.5));
  } else {
    shell.style.removeProperty('--ink');
    shell.style.removeProperty('--ink-2');
    shell.style.removeProperty('--ink-3');
  }

  /* 面板透明度（与紧凑版一致）：--card 与 --panel 都按透明度混合后回写 */
  const ca = (a.cardAlpha === undefined || a.cardAlpha === null || a.cardAlpha === '') ? 100 : Math.max(0, Math.min(100, Number(a.cardAlpha) || 0));
  shell.style.removeProperty('--card');
  shell.style.removeProperty('--panel');
  if (ca < 100) {
    for (const vn of ['--card', '--panel']) {
      const raw = getComputedStyle(shell).getPropertyValue(vn).trim();
      const mixed = applyAlpha(raw, ca / 100);
      if (mixed) shell.style.setProperty(vn, mixed);
    }
  }

  /* 各板块文字颜色 / 字号不在这里做 —— 见 paintSecs()。
     ★ 这里曾经就是上色的地方，但 applyAppearance() 跑在卡片构建之前，
        紧接着 $('body').innerHTML 会把卡片整块重建，颜色永远落在旧卡片上被丢掉。 */

  const bgEl = ensureBgLayer();
  const wp = (a.wallpaperImage === CUSTOM_WP || WALLPAPER_IDS.includes(a.wallpaperImage))
    ? a.wallpaperImage : '';
  let needLoad = false;
  if (wp) {
    let src = '';
    if (wp === CUSTOM_WP) {
      src = (window.__DB_WALLPAPERS && window.__DB_WALLPAPERS[CUSTOM_WP]) || '';
      if (!src) needLoad = true;
    } else {
      src = (window.__DB_WALLPAPERS && window.__DB_WALLPAPERS[wp])
        || ('assets/wallpapers/' + wp + '.jpg');
    }
    if (src) {
      if (bgEl.style.backgroundImage !== 'url("' + src + '")') {
        bgEl.style.backgroundImage = 'url("' + src + '")';
      }
      bgEl.hidden = false;
      document.body.classList.add('has-bgimg');
    } else {
      bgEl.hidden = true;
      bgEl.style.backgroundImage = '';
      document.body.classList.remove('has-bgimg');
    }
  } else {
    bgEl.hidden = true;
    bgEl.style.backgroundImage = '';
    document.body.classList.remove('has-bgimg');
  }
  if (needLoad) {
    // 自定义图还没取回来：取到后重画一次（只做一次，避免死循环）
    if (!loadCustomWallpaper._busy) {
      loadCustomWallpaper._busy = true;
      loadCustomWallpaper().then((d) => {
        loadCustomWallpaper._busy = false;
        if (d && CFG) render(false);
      });
    }
  }
  // 壁纸模式：整屏画面会被截图当桌面壁纸，没有窗口可以点，齿轮隐藏
  document.body.classList.toggle('wp', a.renderMode !== 'window');
  document.documentElement.style.setProperty('--accent', a.accent || '#2f6d8f');
  applySafeArea();
}

/* ------------------------------------------------------------------
   桌面图标避让
   主进程把图标占用的横向空白带（gapX / gapW）传进来，
   全屏模式下把内容整体挪到这条空白带里，图标区留空。
   ------------------------------------------------------------------ */

const SAFE_GAP = 34;   // 内容离图标区的间距

function applySafeArea() {
  const a = CFG.appearance || {};
  const shell = $('shell');
  const root = document.documentElement;

  const reset = () => {
    root.style.setProperty('--safe-l', '0px');
    root.style.setProperty('--safe-r', '0px');
    root.style.setProperty('--safe-t', '0px');
    root.style.setProperty('--safe-b', '0px');
    shell.dataset.band = 'wide';
    shell.dataset.avoid = '';
  };

  // 侧边栏模式由主进程直接挪窗口，不需要额外留白
  if (a.avoidIcons === false || a.layout !== 'full') { reset(); return; }

  const info = ICONS;
  const vw = window.innerWidth || 1920;
  const vh = window.innerHeight || 1080;

  // 代理没找到桌面图标列表（note=no-listview）时，返回的是 count=0 / kind=all 的"假空桌面"。
  // 这时候绝不能当成整屏可用去铺满，否则内容一定压到图标上 —— 先保守排到下半屏。
  if (info && info.note === 'no-listview') {
    const padT2 = Math.round(vh * 0.55);
    root.style.setProperty('--safe-l', '0px');
    root.style.setProperty('--safe-r', '0px');
    root.style.setProperty('--safe-t', padT2 + 'px');
    root.style.setProperty('--safe-b', '0px');
    shell.dataset.band = 'wide';
    shell.dataset.avoid = 'blind';
    return;
  }

  if (!info || !info.area) {
    // 还没扫到图标位置：按 Windows 默认（图标从左上角按列往下排）保守避开上半屏，
    // 内容先落到下半屏，绝不会被图标压住；扫描成功后按真实位置再校准。
    const padT = Math.round(vh * 0.55);
    root.style.setProperty('--safe-l', '0px');
    root.style.setProperty('--safe-r', '0px');
    root.style.setProperty('--safe-t', padT + 'px');
    root.style.setProperty('--safe-b', '0px');
    shell.dataset.band = 'wide';
    shell.dataset.avoid = 'default';
    return;
  }

  const padL = Math.max(0, Math.min(vw, info.padL || 0));
  const padT = Math.max(0, Math.min(vh, info.padT || 0));
  const padR = Math.max(0, Math.min(vw - padL, info.padR || 0));
  const padB = Math.max(0, Math.min(vh - padT, info.padB || 0));

  const usableW = vw - padL - padR;
  const usableH = vh - padT - padB;

  // 空白区太小（比如图标铺满整屏）就不硬躲，退回整屏避免挤成一团
  if (usableW < 520 || usableH < 320) { reset(); return; }

  root.style.setProperty('--safe-l', padL + 'px');
  root.style.setProperty('--safe-r', padR + 'px');
  root.style.setProperty('--safe-t', padT + 'px');
  root.style.setProperty('--safe-b', padB + 'px');

  shell.dataset.avoid = (info.kind || '') + (padL > 0 ? '-l' : '');
  shell.dataset.kind = info.kind || '';

  const cols = usableW >= 1180 ? 'wide' : (usableW >= 760 ? 'mid' : 'narrow');
  shell.dataset.band = (usableH < 520 && cols === 'wide') ? 'mid' : cols;

  renderDebug();
}

/* ------------------------------------------------------------------
   调试可视化：把识别到的内容区和图标占用框画出来
   ------------------------------------------------------------------ */
function renderDebug() {
  let box = document.getElementById('dbgbox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'dbgbox';
    document.body.appendChild(box);
  }
  if (!DBG) { box.style.display = 'none'; return; }

  const info = ICONS;
  if (!info || !info.area) { box.style.display = 'none'; return; }
  const [x, y, w, h] = info.area;
  box.style.display = 'block';
  box.style.left = x + 'px';
  box.style.top = y + 'px';
  box.style.width = w + 'px';
  box.style.height = h + 'px';
  box.dataset.txt = `内容区 ${w}×${h} @ ${x},${y} · 图标 ${info.count} 个 · ${info.kind || ''}`;
}

/* ------------------------------------------------------------------ */
/* 课程                                                                */
/* ------------------------------------------------------------------ */

// 某一天某一节的时间：分日设置（dayTimes）优先；某天有显式作息但该节没排 → 不显示时间；
// 仅当整天平都没设置才退回 bell 里的兜底时间（保证周五只显示到第六节）
function dayTime(b, day) {
  const dt = CFG.dayTimes && CFG.dayTimes[String(day)];
  if (dt) {
    const t = dt[String(b.id)];
    if (t && t.start && t.end) return { start: t.start, end: t.end };
    return { start: '', end: '' };
  }
  return { start: b.start, end: b.end };
}

function buildCourses(now, animate) {
  const day = now.getDay() === 0 ? 7 : now.getDay();
  // 当天的课按「当天的时间」排序：周五/周日的节次时间和周一~周四不一样
  const bell = (CFG.bell || []).slice().sort((x, y) => toMin(dayTime(x, day).start) - toMin(dayTime(y, day).start));
  const list = (CFG.timetable || {})[dayKey(now)] || [];
  const byId = new Map();
  for (const c of list) if (c && c.p != null) byId.set(Number(c.p), c);

  // 只显示「写了课程名称」的节次；没写名称 = 不用上课，桌面不显示这段时间（含其时间）
  const classRows = bell.filter((b) => {
    if (b.brk) return false;
    const c = byId.get(Number(b.id));
    return !!(c && c.s);
  });
  const filled = classRows.filter((b) => byId.has(Number(b.id)));
  const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;

  if (!filled.length) {
    return {
      html: buildEmpty(now),
      meta: '今日无课',
      cur: null
    };
  }

  const timed = (b) => {
    const cc = byId.get(Number(b.id));          // 这节课若自定义了时间则优先用它
    const d = dayTime(b, day);
    return (cc && cc.ts && cc.te) ? { start: cc.ts, end: cc.te } : d;
  };
  const upcoming = filled.find((b) => toMin(timed(b).start) > nowMin) || null;
  const current = filled.find((b) => nowMin >= toMin(timed(b).start) && nowMin < toMin(timed(b).end)) || null;
  const animCls = animate ? ' sec-anim' : '';

  const rows = [];
  // 只渲染「有课程名称」的节次：
  // 大课间、午休等休息段（brk）和没排课的节次都不出现在桌面看板上，
  // 每一行只剩下「时间 + 课程名称」。
  for (const b of classRows) {
    const tm = timed(b);
    const c = byId.get(Number(b.id));
    const st = toMin(tm.start);
    const en = toMin(tm.end);
    let state = 'todo';
    if (c) {
      if (nowMin >= en) state = 'done';
      else if (nowMin >= st) state = 'now';
    }
    const isNext = upcoming && b.id === upcoming.id && c;
    let tag = '';
    if (state === 'now') tag = '<span class="tag now">进行中</span>';
    else if (isNext) tag = '<span class="tag next">下一节</span>';
    else if (state === 'done') tag = '<span class="tag done">已结束</span>';

    const subj = c ? esc(c.s || '') : '<span style="color:var(--ink-3)">—</span>';

    rows.push(`<div class="row is-${state}">
      <div class="t"><b>${esc(tm.start)}</b><i>${esc(tm.end)}</i></div>
      <div class="rail"><span class="dot"></span></div>
      <div class="c">
        <div class="c-top"><span class="subj">${subj}</span>${tag}</div>
        ${state === 'now' ? '<div class="prog"><i></i></div>' : ''}
      </div>
    </div>`);
  }

  // 明日课程：一直显示（不再只在"今天的课上完"之后才出现）。
  // 用紧凑的小块横排，节次多也不会把看板撑得太长。
  let previewHtml = '';
  const nx = findNextTeachingDay(now);
  if (nx) {
    const nd = nx.date.getDay() === 0 ? 7 : nx.date.getDay();
    const nbell = (CFG.bell || []).slice().sort((x, y) => toMin(dayTime(x, nd).start) - toMin(dayTime(y, nd).start));
    const nb = new Map(nbell.map((b) => [Number(b.id), b]));
    const items = nx.list.slice()
      .sort((a, b) => toMin(dayTime(nb.get(Number(a.p)) || {}, nd).start) - toMin(dayTime(nb.get(Number(b.p)) || {}, nd).start))
      .map((c) => {
        const b = nb.get(Number(c.p)) || {};
        const tm = (c.ts && c.te) ? { start: c.ts, end: c.te } : dayTime(b, nd);
        return `<span class="pchip"><em>${esc(tm.start || '')}</em>${esc(c.s || '')}</span>`;
      }).join('');
    previewHtml = `<div class="preview">
      <div class="ph">明日课程 · ${esc(WD_LONG[nx.date.getDay()].replace('星期', '周'))} ${nx.date.getMonth() + 1}/${nx.date.getDate()}</div>
      <div class="pchips">${items}</div>
    </div>`;
  }

  // 课多的时候在整屏壁纸下分多栏排（每栏最多 6 行，最多 3 栏），保证一屏看得完
  let html;
  const shell = $('shell');
  const canSplit = shell && shell.dataset.band && shell.dataset.band !== 'narrow';
  if (canSplit && rows.length > 6) {
    const cols = Math.min(3, Math.ceil(rows.length / 6));
    const per = Math.ceil(rows.length / cols);
    let colsHtml = '';
    for (let i = 0; i < cols; i++) {
      colsHtml += `<div class="clist">${rows.slice(i * per, (i + 1) * per).join('')}</div>`;
    }
    html = `<div class="clist-cols" style="grid-template-columns:repeat(${cols}, minmax(0, 1fr))">${colsHtml}</div>`;
  } else {
    html = `<div class="clist${animCls}">${rows.join('')}</div>`;
  }
  // 明日课程放在课程列表下方，横跨整行（不参与上面的分栏，免得被切到某一栏里）
  if (previewHtml) html += previewHtml;

  // 副标题也只给「时间 + 课程名称」，不再出现节次名（大课间/午休等文字一概不上墙）
  const subjOf = (b) => ((byId.get(Number(b.id)) || {}).s || '');
  let meta = `${filled.length} 节课`;
  if (current) {
    const tm = timed(current);
    meta = `${esc(tm.start)}–${esc(tm.end)} · ${esc(subjOf(current))}`;
  }
  else if (upcoming) {
    const tm = timed(upcoming);
    meta = `${esc(tm.start)} 起 · ${esc(subjOf(upcoming))}`;
  }
  else meta = '今日课程已结束';

  return {
    html,
    meta,
    cur: current ? { start: toMin(timed(current).start), end: toMin(timed(current).end) } : null
  };
}

function findNextTeachingDay(now) {
  for (let i = 1; i <= 8; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const list = ((CFG.timetable || {})[dayKey(d)] || []).filter((x) => x && x.s);
    if (list.length) return { date: d, list };
  }
  return null;
}

function buildEmpty(now) {
  const nx = findNextTeachingDay(now);
  const today = now.getDay();
  let big = '今天没有课，好好休息';
  if (today === 0 || today === 6) big = '周末愉快，今天没有课';

  let preview = '';
  if (nx) {
    const nd = nx.date.getDay() === 0 ? 7 : nx.date.getDay();
    const bell = (CFG.bell || []).slice().sort((x, y) => toMin(dayTime(x, nd).start) - toMin(dayTime(y, nd).start));
    const bb = new Map(bell.map((b) => [Number(b.id), b]));
    const items = nx.list
      .slice()
      .sort((a, b) => toMin(dayTime(bb.get(Number(a.p)) || {}, nd).start) - toMin(dayTime(bb.get(Number(b.p)) || {}, nd).start))
      .slice(0, 4)
      .map((c) => {
        const b = bb.get(Number(c.p)) || {};
        const tm = (c.ts && c.te) ? { start: c.ts, end: c.te } : dayTime(b, nd);
        return `<div class="pitem"><em>${esc(tm.start || '')}</em><span><b>${esc(c.s || '')}</b></span></div>`;
      })
      .join('');
    preview = `<div class="preview">
      <div class="ph">${esc(WD_LONG[nx.date.getDay()].replace('星期', '周'))} · ${nx.date.getMonth() + 1}/${nx.date.getDate()} 的课</div>
      <div class="plist">${items}</div>
    </div>`;
  }

  return `<div class="empty">
    <div class="etext">
      <div class="big">${big}</div>
      <div class="sub">${nx ? '下一个上课日的安排' : '课表还没有填写，打开网页控制台就能编辑'}</div>
    </div>
    ${preview}
  </div>`;
}

/* ------------------------------------------------------------------ */
/* 值日                                                                */
/* ------------------------------------------------------------------ */

// 读取值日类型（新配置 dutyTypes；旧配置 dutyGroups 也能正常读）
// mode: rotate=按天轮换（班级值日）
//       fixed =固定分工（清洁区：各区域每天都做，人员固定）
//       dorm  =多处 × 每处内部再轮流（宿舍：4 个宿舍每天都做，每个宿舍内部按组轮流）
function dutyTypes() {
  const t = CFG.dutyTypes;
  const normSubs = (subs) => (Array.isArray(subs) ? subs : []).map((s, i) => ({
    name: String((s && s.name) || ('第' + (i + 1) + '组')),
    members: (Array.isArray(s && s.members) ? s.members : []).map(String)
  }));
  const norm = (x) => ({
    id: String(x.id || ''),
    name: String(x.name || ''),
    startDate: String(x.startDate || ''),
    mode: x.mode === 'fixed' ? 'fixed' : (x.mode === 'dorm' ? 'dorm' : 'rotate'),
    startGroup: Math.max(1, parseInt(x.startGroup, 10) || 1),
    skipWeekends: x.skipWeekends !== false,
    groups: (Array.isArray(x.groups) ? x.groups : []).map((g) => ({
      name: String(g.name || ''),
      members: (Array.isArray(g.members) ? g.members : []).map(String),
      subs: normSubs(g.subs)
    }))
  });
  if (Array.isArray(t) && t.length) return t.map(norm);
  const g = CFG.dutyGroups;
  if (Array.isArray(g) && g.length) {
    return [norm({ id: 'class', name: '班级值日', groups: g })];
  }
  return [];
}

// 某个值日类型某天的临时指定名单
function dutyOverride(typeId, key) {
  const ov = CFG.dutyOverrides || {};
  const byType = (ov[typeId] && typeof ov[typeId] === 'object') ? ov[typeId] : null;
  if (byType) return byType[key];
  return ov[key];                       // 旧扁平格式
}

// 轮到第几组：skipWeekends 时只数工作日（周末不推进轮换）
function dutyIndexOf(d, groups, startDate, skipWeekends, startGroup) {
  const start = parseDate(startDate) || parseDate(CFG.dutyStartDate) || parseDate(CFG.semesterStart);
  const len = groups.length;
  if (!start || !len) return 0;
  // startGroup：起始那一天算第几组（从 1 开始）。
  // 老师可以「今天就从这个组开始」，不用自己反推起始日。
  const off = (((Math.max(1, parseInt(startGroup, 10) || 1) - 1) % len) + len) % len;
  if (!skipWeekends) {
    const diff = daysBetween(start, d);
    return ((((diff % len) + len) % len) + off) % len;
  }
  const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (end < start) return off;
  let n = 0;
  while (cur <= end) {
    const w = cur.getDay();
    if (w !== 0 && w !== 6) n++;
    cur.setDate(cur.getDate() + 1);
  }
  return ((n > 0 ? (n - 1) % len : 0) + off) % len;
}

function buildDuty(now, animate) {
  const all = dutyTypes();
  // 只显示「有人」的值日类型（宿舍可能只配了子组、members 为空，也要算有人）
  const hasPeople = (t) => (t.groups || []).some((g) =>
    (g.members || []).length || (g.subs || []).some((s) => (s.members || []).length));
  const types = all.filter(hasPeople);
  if (!types.length) return { html: '', meta: '' };

  const key = dateKey(now);
  const animCls = animate ? ' sec-anim' : '';
  const isWknd = now.getDay() === 0 || now.getDay() === 6;

  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const keyTom = dateKey(tomorrow);
  const tomIsWknd = tomorrow.getDay() === 0 || tomorrow.getDay() === 6;

  const personHtml = (names) => names.map((n) => `<span class="person">${esc(n)}</span>`).join('');

  // 某一天轮到哪一组
  const groupOfDay = (t, d) => {
    const gi = dutyIndexOf(d, t.groups, t.startDate, t.skipWeekends, t.startGroup);
    return t.groups[gi] || { name: '', members: [] };
  };
  // 某一天实际该谁（临时指定优先）
  const peopleOfDay = (t, d, k) => {
    const ov = dutyOverride(t.id, k);
    if (Array.isArray(ov) && ov.length) return { names: ov, group: groupOfDay(t, d) };
    return { names: groupOfDay(t, d).members, group: groupOfDay(t, d) };
  };

  /* 清洁区这类：人名不配头像圆圈，直接「甲、乙、丙、丁、戊」连排。
     一行放得下 5 个；再多就自然折成第二行。字号略小、行高放松，读起来更利落。 */
  const isPlainNames = (t) => /清洁|卫生区|包干/.test(String((t && t.name) || ''));
  const namesHtml = (names) => `<span class="names">${names.map(esc).join('、')}</span>`;

  /* 固定分工（清洁区）：每天都是这几处、这些人，一次列全 */
  const fixedCard = (t) => {
    const plain = isPlainNames(t);
    const rows = t.groups.filter((g) => g.members.length).map((g) => `
      <div class="frow${g.members.length > 4 ? ' many' : ''}${plain ? ' plain' : ''}">
        <b>${esc(g.name || '未命名')}</b>
        ${plain ? namesHtml(g.members) : `<div class="people">${personHtml(g.members)}</div>`}
      </div>`).join('');
    const n = t.groups.filter((g) => g.members.length).length;
    return `<div class="dty">
      <div class="dty-h">
        <span class="dty-name">${esc(t.name || '值日')}</span>
        <span class="duty-tag">${n} 处 · 每天固定</span>
      </div>
      <div class="fgroups">${rows}</div>
    </div>`;
  };

  /* 按天轮换（班级值日）：今日一组 + 明日一组，不再画整周的格子 */
  const rotateCard = (t) => {
    const today = peopleOfDay(t, now, key);
    const tom = peopleOfDay(t, tomorrow, keyTom);
    const tomOff = tomIsWknd && t.skipWeekends;
    const plain = isPlainNames(t);
    const renderNames = (names, emptyText) => {
      if (!names || !names.length) return `<span class="person mut">${emptyText}</span>`;
      return plain ? namesHtml(names) : personHtml(names);
    };
    const todayPeople = renderNames(today.names, '今天没有安排');
    const tomPeople = tomOff
      ? '<span class="person mut">周末不安排</span>'
      : renderNames(tom.names, '明天没有安排');
    return `<div class="dty">
      <div class="dty-h">
        <span class="dty-name">${esc(t.name || '值日')}</span>
        <span class="duty-tag">${esc(today.group.name || '轮值')}</span>
      </div>
      <div class="drow is-today${today.names.length > 4 ? ' many' : ''}${plain ? ' plain' : ''}">
        <span class="dlbl">今日</span>
        ${plain ? todayPeople : `<div class="people">${todayPeople}</div>`}
      </div>
      <div class="drow is-tom${tom.names.length > 4 ? ' many' : ''}${plain ? ' plain' : ''}">
        <span class="dlbl">明日</span>
        ${plain ? tomPeople : `<div class="people">${tomPeople}</div>`}
        ${(!tomOff && tom.group.name) ? `<span class="dtag">${esc(tom.group.name)}</span>` : ''}
      </div>
    </div>`;
  };

  /* 宿舍：多个宿舍每天都做，每个宿舍内部再按组轮流 ——
     一行一个宿舍，右侧是这个宿舍今天轮到的那一组人（字体整体小一号）。 */
  const dormCard = (t) => {
    const rows = t.groups.map((g) => {
      let names = g.members || [];
      let sub = '';
      if ((g.subs || []).length) {
        const si = dutyIndexOf(now, g.subs, t.startDate, t.skipWeekends, t.startGroup);
        const s = g.subs[si] || { name: '', members: [] };
        names = s.members || [];
        sub = s.name || '';
      }
      if (!names.length) return '';
      return `<div class="frow dormrow${names.length > 4 ? ' many' : ''}">
        <b>${esc(g.name || '宿舍')}</b>
        ${sub ? `<span class="dsub">${esc(sub)}</span>` : ''}
        <div class="people">${personHtml(names)}</div>
      </div>`;
    }).filter(Boolean).join('');
    const n = t.groups.filter((g) => (g.members || []).length
      || (g.subs || []).some((s) => (s.members || []).length)).length;
    return `<div class="dty dty-dorm">
      <div class="dty-h">
        <span class="dty-name">${esc(t.name || '宿舍值日')}</span>
        <span class="duty-tag">${n} 个宿舍 · 每天轮流</span>
      </div>
      <div class="fgroups">${rows}</div>
    </div>`;
  };

  const blockOf = (t) => (t.mode === 'dorm'
    ? dormCard(t)
    : (t.mode === 'fixed' ? fixedCard(t) : rotateCard(t)));

  // 周末且该类型「周末不安排」→ 不参与今日值日
  const active = types.filter((t) => !(isWknd && t.skipWeekends));
  if (!active.length) {
    return {
      meta: '周末不安排',
      html: `${animCls ? `<div class="${animCls.trim()}">` : ''}
        <div class="duty-off">周末不用值日 · 周一照常</div>
        ${animCls ? '</div>' : ''}`
    };
  }

  const blocks = active.map(blockOf).join('');
  const countGroups = (t) => t.groups.filter((g) => (g.members || []).length
    || (g.subs || []).some((s) => (s.members || []).length)).length;
  const totalGroups = active.reduce((a, t) => a + countGroups(t), 0);
  return {
    meta: `${active.length} 类值日 · ${totalGroups} 组`,
    html: `${animCls ? `<div class="${animCls.trim()}">` : ''}
      <div class="duty-types">${blocks}</div>
      ${animCls ? '</div>' : ''}`
  };
}

/* ------------------------------------------------------------------ */
/* 通知                                                                */
/* ------------------------------------------------------------------ */

function buildNotices(animate) {
  const list = (CFG.notices || []).filter((n) => n && String(n.text || '').trim());
  if (!list.length) return { html: '', meta: '' };
  const sorted = list.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  const items = sorted.map((n) =>
    `<li class="${n.pinned ? 'pinned' : ''}"><span class="bul"></span><span>${esc(n.text)}</span></li>`
  ).join('');
  const animCls = animate ? ' sec-anim' : '';
  const inner = `<ul class="notices">${items}</ul>`;
  return {
    meta: `${list.length} 条`,
    html: animCls ? `<div class="${animCls.trim()}">${inner}</div>` : inner
  };
}

/* ------------------------------------------------------------------ */
/* 倒计时                                                              */
/* ------------------------------------------------------------------ */

/* 目标日期落在哪一年：今年的这天还没过就是今年，过了就顺延到明年。
   和紧凑版 widget.js 的 countdownDays 同一套算法 —— 两套模板算出来的数字必须一致。 */
function countdownDays(month, day, now) {
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let t = new Date(t0.getFullYear(), month - 1, day);
  if (t.getTime() < t0.getTime()) t = new Date(t0.getFullYear() + 1, month - 1, day);
  return Math.round((t.getTime() - t0.getTime()) / 86400000);
}

function buildCountdown() {
  const c = CFG.countdown || {};
  if (c.enabled === false) return { html: '', meta: '' };
  // 已经有「倒计时」自定义板块时让位，桌面上不会出现两个倒计时
  const cms0 = Array.isArray(CFG.customModules) ? CFG.customModules : [];
  const dup = cms0.some((m) => /倒计时/.test((m && m.title) || '') && parseCountdownText(m && m.text));
  if (dup) return { html: '', meta: '' };
  const m = parseInt(c.month, 10);
  const d = parseInt(c.day, 10);
  if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return { html: '', meta: '' };
  const days = countdownDays(m, d, new Date());
  const title = String(c.title || '距离中考仅有').trim();
  const unit = String(c.unit || '天').trim();
  const html = `<div class="cdown">
      <span class="cdown-t">${esc(title)}</span>
      <span class="cdown-row"><span class="cdown-n">${days}</span><span class="cdown-u">${esc(unit)}</span></span>
      ${days === 0 ? '<span class="cdown-today">就是今天，加油！</span>' : ''}
    </div>`;
  return { html, meta: `${m} 月 ${d} 日` };
}

/* 自定义板块里写成「倒计时 + 一行日期」的，也认（老配置兼容，规则同紧凑版） */
function parseCountdownText(text) {
  const s = String(text || '');
  const m = s.match(/(?:(\d{4})\s*(?:年|[-/.]))?\s*(\d{1,2})\s*(?:月|[-/.])\s*(\d{1,2})\s*日?/);
  if (!m) return null;
  const year = m[1] ? parseInt(m[1], 10) : 0;
  const month = parseInt(m[2], 10);
  const day = parseInt(m[3], 10);
  if (!(month >= 1 && month <= 12) || !(day >= 1 && day <= 31)) return null;
  const rest = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length))
    .replace(/\s+/g, ' ').trim();
  return { year, month, day, rest };
}

function countdownHtml(month, day, rest, year) {
  const now = new Date();
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let t;
  if (year && year >= t0.getFullYear()) t = new Date(year, month - 1, day);
  else {
    t = new Date(t0.getFullYear(), month - 1, day);
    if (t.getTime() < t0.getTime()) t = new Date(t0.getFullYear() + 1, month - 1, day);
  }
  const days = Math.round((t.getTime() - t0.getTime()) / 86400000);
  const title = rest || `距离 ${month} 月 ${day} 日 还有`;
  return { days, title,
    html: `<div class="cdown">
      <span class="cdown-t">${esc(title)}</span>
      <span class="cdown-row"><span class="cdown-n">${days}</span><span class="cdown-u">天</span></span>
      ${days === 0 ? '<span class="cdown-today">就是今天，加油！</span>' : ''}
    </div>` };
}

/* 板块级「文字颜色 / 字号」：必须等卡片进了 DOM 之后再做（见 render 里的调用点）。
   ★ 这一段以前写在 applyAppearance() 里，而 applyAppearance() 跑在卡片构建之前，
     紧接着 $('body').innerHTML 会把卡片整块重建 —— 颜色永远落在旧卡片上被丢掉，
     所以教室桌面一直看不到「明日课程」变红。 */
function paintSecs() {
  const a = (CFG && CFG.appearance) || {};
  const shell = $('shell');
  const body = $('body');
  if (!shell || !body) return;
  const si = (a.secInk && typeof a.secInk === 'object' && !Array.isArray(a.secInk)) ? a.secInk : {};
  const sf = (a.secFont && typeof a.secFont === 'object' && !Array.isArray(a.secFont)) ? a.secFont : {};
  const dark = ['graphite', 'dark', 'midnight', 'forest', 'cocoa']
    .indexOf(String(shell.dataset.theme || '')) >= 0;
  const to = dark ? '#000000' : '#ffffff';
  body.querySelectorAll('.sec, [data-mod]').forEach((el) => {
    // 自定义板块全部共用 data-mod="custom"（CSS 依赖这个值），个性化键放在 data-key 上
    const key = el.dataset.key || el.dataset.mod || '';
    // 文字颜色：正文色 + 两级辅助色；.sec 上直接写 color，让靠继承上色的列表也一起跟
    const c = /^#[0-9a-fA-F]{6}$/.test(String(si[key] || '')) ? si[key] : '';
    if (c) {
      el.style.setProperty('--ink', c);
      el.style.setProperty('--ink-2', mixHex(c, to, 0.74));
      el.style.setProperty('--ink-3', mixHex(c, to, 0.5));
      el.style.color = c;
    } else {
      el.style.removeProperty('--ink');
      el.style.removeProperty('--ink-2');
      el.style.removeProperty('--ink-3');
      el.style.removeProperty('color');
    }
    // 字号：0.5~2.2 倍，1 = 跟随全局「看板字号」（CSS 里 --su = 1rem × --sec-fs）
    const s = Number(sf[key]);
    if (s && isFinite(s) && Math.abs(s - 1) > 0.001) {
      el.style.setProperty('--sec-fs', Math.max(0.5, Math.min(2.2, s)).toFixed(2));
    } else {
      el.style.removeProperty('--sec-fs');
    }
  });
}

/* ------------------------------------------------------------------ */
/* 主渲染                                                              */
/* ------------------------------------------------------------------ */

function render(animate) {
  if (!CFG) return;
  const now = new Date();
  // 注意：下面整段都用到 a（外观设置），必须在这里声明。
  // 曾经漏了这一行，严格模式下 a 未定义 → ReferenceError → 看板主体一片空白。
  const a = CFG.appearance || {};

  applyAppearance();

  $('school').textContent = CFG.school || '';
  $('cname').textContent = CFG.className || '班级看板';

  const ds = parseDate(CFG.semesterStart);
  const weekNo = ds ? Math.floor(daysBetween(ds, now) / 7) + 1 : null;
  $('week').textContent = weekNo && weekNo > 0 ? `第 ${weekNo} 周` : '';

  $('date').innerHTML = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日
    <span class="sep">·</span> ${WD_LONG[now.getDay()]}`;

  const sp = (CFG.specialDays || {})[dateKey(now)];
  const spEl = $('special');
  if (sp) {
    spEl.hidden = false;
    spEl.innerHTML = `<b>今日安排</b><span>${esc(sp)}</span>`;
  } else {
    spEl.hidden = true;
    spEl.innerHTML = '';
  }

  const courses = buildCourses(now, animate);
  const duty = buildDuty(now, animate);
  const notices = buildNotices(animate);
  const cd = buildCountdown();
  curRange = courses.cur;

  // 板块：顺序可调、可隐藏（moduleOrder / moduleHidden）。
  // 自定义板块用 cm:<id> 编号，和内置板块一起参与排序与隐藏。
  const MOD_NAMES = { courses: '今日课程', duty: '今日值日', notices: '班级通知', countdown: '倒计时' };
  const cms = Array.isArray(CFG.customModules) ? CFG.customModules : [];
  const cmKey = (m, i) => 'cm:' + ((m && m.id) || i);
  cms.forEach((m, i) => { MOD_NAMES[cmKey(m, i)] = (m && m.title) || '自定义板块'; });

  let order = (Array.isArray(a.moduleOrder) && a.moduleOrder.length)
    ? a.moduleOrder.filter((x) => MOD_NAMES[x])
    : [];
  // 配置里没有的新板块（升级后新增的）默认排到最后，不会凭空消失
  Object.keys(MOD_NAMES).forEach((m) => { if (!order.includes(m)) order.push(m); });
  const hidden = a.moduleHidden || {};
  // 三个内置板块全被隐藏时，看板会一片空白——至少保留「今日课程」
  const coreHidden = ['courses', 'duty', 'notices'].every((k) => hidden[k]);
  if (coreHidden) hidden.courses = false;

  const secHtml = {
    // 右上角那行「时间 · 课程名」不再显示：右下角本来就有进行中/下一节的标记，
    // 去掉后标题行更干净，右列也能往左让出一点宽度。
    courses: courses.html ? `<section data-mod="courses">
      <div class="sec-h"><h3>今日课程</h3></div>
      ${courses.html}
    </section>` : '',
    duty: duty.html ? `<section data-mod="duty">
      <div class="sec-h"><h3>今日值日</h3><span class="meta">${esc(duty.meta)}</span></div>
      ${duty.html}
    </section>` : '',
    notices: notices.html ? `<section data-mod="notices">
      <div class="sec-h"><h3>班级通知</h3><span class="meta">${esc(notices.meta)}</span></div>
      ${notices.html}
    </section>` : '',
    countdown: cd.html ? `<section data-mod="countdown" data-key="countdown">
      <div class="sec-h"><h3>倒计时</h3><span class="meta">${esc(cd.meta)}</span></div>
      ${cd.html}
    </section>` : ''
  };
  cms.forEach((m, i) => {
    const lines = String((m && m.text) || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
    /* 标题写「倒计时」、内容里能认出一个日期 → 也渲染成大数字（老配置兼容） */
    const cdHit = /倒计时/.test(String((m && m.title) || '')) ? parseCountdownText((m && m.text) || '') : null;
    if (cdHit) {
      const one = countdownHtml(cdHit.month, cdHit.day, cdHit.rest, cdHit.year);
      secHtml[cmKey(m, i)] = `<section data-mod="custom" data-key="${cmKey(m, i)}">
      <div class="sec-h"><h3>${esc((m && m.title) || '倒计时')}</h3><span class="meta">${cdHit.month} 月 ${cdHit.day} 日</span></div>
      ${one.html}
    </section>`;
      return;
    }
    secHtml[cmKey(m, i)] = lines.length ? `<section data-mod="custom" data-key="${cmKey(m, i)}">
      <div class="sec-h"><h3>${esc((m && m.title) || '班级公告')}</h3><span class="meta">${lines.length > 1 ? lines.length + ' 条' : ''}</span></div>
      <ul class="notices">${lines.map((l) => `<li><span class="bul"></span><span>${esc(l)}</span></li>`).join('')}</ul>
    </section>` : '';
  });

  let html = '';
  for (const id of order) {
    if (hidden[id]) continue;
    html += secHtml[id] || '';
  }

  $('body').innerHTML = html;
  // 卡片已经在 DOM 里了才上色 / 定字号（早于这一步写样式会被上面的重建冲掉）
  paintSecs();
  // 按需求移除看板上的时间显示（原右下角「更新于 HH:MM」）
  { const st = $('stamp'); if (st) { st.textContent = ''; st.hidden = true; st.style.display = 'none'; } }
  lastDateKey = dateKey(now);
  lastMinute = now.getMinutes();

  autoFit();
  // 壁纸模式是静态截图，"入场动画"毫无意义，还可能被截在半透明的那一帧上 —— 直接不启用
  if (animate && ((CFG.appearance || {}).layout !== 'full')) {
    requestAnimationFrame(() => document.body.classList.add('booted'));
  }
  updateProgress(new Date());
}

/* 内容超高自动缩小：
   壁纸是一张静态图，看板内容超出可视区 = 直接看不见（也没法滚动）。
   渲染完先按基准字号排版，若 .body 出现纵向溢出就逐步缩小字号，
   直到全部内容装进安全区（最小缩到 0.72 倍，保证字仍可读）。 */
function autoFit() {
  const shell = $('shell');
  const body = $('body');
  if (!shell || !body) return;
  const a = CFG.appearance || {};
  const base = rootFont(a, a.layout === 'full');
  document.documentElement.style.fontSize = base + 'px';

  // 只有铺满/壁纸模式需要保证「一屏全显示」；侧边栏窗口本身可以滚动
  if (a.layout !== 'full') { shell.dataset.fitScale = '1'; return; }

  let scale = 1;
  let guard = 18;
  while (guard-- > 0 && body.scrollHeight > body.clientHeight + 2) {
    scale -= 0.03;
    // 下限放到 0.64：值日（尤其清洁区 5 人一组）内容偏多时，
    // 原来 0.72 就停手，剩下的高度直接被 body 的 overflow:hidden 裁掉。
    if (scale < 0.64) { scale = 0.64; document.documentElement.style.fontSize = (base * scale) + 'px'; break; }
    document.documentElement.style.fontSize = (base * scale) + 'px';
  }
  shell.dataset.fitScale = scale.toFixed(2);
}

function updateProgress(now) {
  if (!curRange) return;
  const node = document.querySelector('.row.is-now .prog > i');
  if (!node) return;
  const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const total = Math.max(1, curRange.end - curRange.start);
  const pct = Math.min(100, Math.max(0, ((nowMin - curRange.start) / total) * 100));
  node.style.width = pct.toFixed(1) + '%';
}

function tick() {
  if (!CFG) return;
  const now = new Date();
  if (dateKey(now) !== lastDateKey) { render(false); return; }
  if (now.getMinutes() !== lastMinute) { render(false); return; }
  updateProgress(now);
}

/* ------------------------------------------------------------------ */
/* 启动                                                                */
/* ------------------------------------------------------------------ */

(async function boot() {
  try {
    CFG = await window.deskboard.getConfig();
  } catch (e) {
    CFG = { className: '看板', appearance: {}, bell: [], timetable: {}, dutyGroups: [], notices: [] };
  }
  // 用自定义背景图时先把图片取回来，避免首帧空白
  if ((CFG.appearance || {}).wallpaperImage === CUSTOM_WP) await loadCustomWallpaper();
  render(true);
  booted = true;
  setInterval(tick, 1000);

  window.deskboard.onUpdate((cfg) => {
    CFG = cfg;
    renderWithWallpaper();
  });

  // 图标位置（主进程每次贴合桌面时刷新）→ 重算内容安全区
  window.deskboard.onIcons((info) => {
    ICONS = info || null;
    applySafeArea();
    renderDebug();
    // 安全区变化会改变可用宽高/分栏，内容要立刻按新区域重排一次
    render(false);
  });

  // 开机主动拉一次图标位置：不依赖主进程的推送时序
  // （以前只靠推送，第一次扫描若赶在看板就绪前完成，消息会丢，避让就永远失效）
  try {
    if (window.deskboard.scanIcons) window.deskboard.scanIcons();
  } catch (e) { /* ignore */ }

  window.deskboard.onDebug((on) => {
    DBG = !!on;
    renderDebug();
  });

  try {
    const inf = await window.deskboard.info();
    if (inf && inf.icons) { ICONS = inf.icons; applySafeArea(); }
  } catch (e) { /* ignore */ }

  // 壁纸层模式下窗口收不到鼠标事件，改为只做展示，设置从托盘进入
  window.deskboard.onMode((mode) => {
    const wall = mode === 'wallpaper';
    document.body.classList.toggle('mode-wallpaper', wall);
  });

  $('gear').addEventListener('click', () => window.deskboard.openEditor());
  document.addEventListener('dblclick', (e) => {
    if (e.target.closest('.row')) return;
    window.deskboard.openEditor();
  });
  window.addEventListener('resize', () => render(false));

  // 控制台里的实时预览：父页面 postMessage 推配置过来，立刻重画
  window.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || typeof d !== 'object' || d.type !== 'db:cfg' || !d.config) return;
    CFG = d.config;
    renderWithWallpaper();
  });

  // 桌面端换了自定义背景图 → 重新取图并重画
  if (window.deskboard.onWallpaper) {
    window.deskboard.onWallpaper((r) => {
      const d = r && r.custom;
      if (!d) return;
      window.__DB_WALLPAPERS = window.__DB_WALLPAPERS || {};
      window.__DB_WALLPAPERS[CUSTOM_WP] = d;
      render(false);
    });
  }
})();

/* 重画：用自定义背景图但图片还没取回来时，先取图再画，避免首帧空白 */
function renderWithWallpaper() {
  const wp = (CFG && CFG.appearance ? CFG.appearance.wallpaperImage : '');
  const cached = window.__DB_WALLPAPERS && window.__DB_WALLPAPERS[CUSTOM_WP];
  if (wp === CUSTOM_WP && !cached) {
    loadCustomWallpaper().then(() => render(false), () => render(false));
    return;
  }
  render(false);
}

