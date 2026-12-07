'use strict';

/* ==========================================================================
   DeskBoard · 设置界面
   ========================================================================== */

let cfg = null;
let INFO = {};
let tab = 'basic';
let lastTab = '';        // 上一次渲染的分栏（用来判断要不要保住滚动位置）
let pvEl = null;         // 复用的预览 iframe（避免每改一项设置就整块闪一下）
let dirty = false;
let showWeekend = false;
let previewRO = null;
let linkState = 'connecting';

// 是否嵌在「学勤管家」里打开（经父页 postMessage 拿到学生/作息/课程表）
let inXqgj = false;
let xqgjData = null;

const DAYS = [
  { k: '1', n: '周一' }, { k: '2', n: '周二' }, { k: '3', n: '周三' },
  { k: '4', n: '周四' }, { k: '5', n: '周五' }, { k: '6', n: '周六' },
  { k: '7', n: '周日' }
];

// 背景主题：p = [主背景, 次背景, 文字色]，accent = 推荐强调色
const THEME_LIST = [
  { id: 'ivory', name: '象牙白', p: ['#fcfbf8', '#eff2f4', '#1e2329'], accent: '#2f6d8f' },
  { id: 'mist', name: '雾蓝', p: ['#f6f9fc', '#e2ebf3', '#16222c'], accent: '#2b6f95' },
  { id: 'paper', name: '宣纸', p: ['#fbf6ea', '#ede1c9', '#2b2318'], accent: '#9a6a24' },
  { id: 'sage', name: '松石', p: ['#f7faf5', '#e1ebdf', '#1b2a22'], accent: '#3f7a5e' },
  { id: 'graphite', name: '石墨', p: ['#191d23', '#11141a', '#ecf0f4'], accent: '#6ea8c9' },
  { id: 'midnight', name: '午夜蓝', p: ['#141c2a', '#0b111b', '#e8eff8'], accent: '#6aa3d8' },
  { id: 'forest', name: '墨绿', p: ['#15201a', '#0c1410', '#e5efe8'], accent: '#6fae8b' },
  { id: 'cocoa', name: '栗棕', p: ['#1e1915', '#120e0b', '#f2e9df'], accent: '#c08a5e' }
];

// 看板文字颜色预设：只调「正文墨色」，辅助两级由看板自动按深浅推导。
// 挑色原则：落在白色/浅色卡面上对比度 ≥ 9:1（教室后排也看得清），
// 且色相彼此拉开——蓝/绿/褐/紫/红，适合不同壁纸与学科氛围。
const TEXT_COLOR_PRESETS = [
  { name: '藏蓝', c: '#1c3557' },
  { name: '墨绿', c: '#14453a' },
  { name: '暖褐', c: '#4a2e1e' },
  { name: '紫墨', c: '#3b2a55' },
  { name: '酒红', c: '#6b2737' },
  { name: '炭黑', c: '#0e1116' }
];

// 背景图模板（与桌面端 src/assets/wallpapers 一致）
const WALLPAPER_PRESETS = [
  { id: '', name: '不使用图片' },
  { id: 'geometry', name: '极简几何曲线' },
  { id: 'sunrise', name: '高山云海日出' },
  { id: 'bluesky', name: '深蓝云雾渐变' },
  { id: 'window', name: '窗外风景' },
  { id: 'track', name: '田径场' },
  { id: 'snow', name: '雪天' },
  { id: 'autumn', name: '秋天' },
  { id: 'trackrain', name: '雨后田径场' },
  { id: 'lake', name: '湖畔旁' },
  { id: 'starry', name: '星空' }
];
const WALLPAPER_CUSTOM = 'custom';
function bgThumbSrc(id) {
  if (!id) return '';
  if (id === WALLPAPER_CUSTOM) {
    // 远程模式缩略图随配置同步（教室机落盘时写进 appearance.wallpaperThumb）
    return (INFO && INFO.wallpaperThumb)
      || ((typeof cfg !== 'undefined' && cfg && cfg.appearance && cfg.appearance.wallpaperThumb) || '');
  }
  if (window.__DB_WALLPAPERS && window.__DB_WALLPAPERS[id]) return window.__DB_WALLPAPERS[id];
  return 'assets/wallpapers/' + id + '.jpg';
}

/* 显示方式：两个选项，落在配置里是 renderMode + layout 两个字段的组合。
   「整屏窗口」已取消（它会和桌面图标抢层级），旧配置里的 window+full 一律按整屏壁纸处理。 */
function displayOf(a) {
  if ((a || {}).renderMode !== 'window') return 'wallpaper';
  return (a || {}).layout === 'column' ? 'column' : 'wallpaper';
}
function setDisplay(mode) {
  cfg.appearance = cfg.appearance || {};
  const a = cfg.appearance;
  if (mode === 'column') { a.renderMode = 'window'; a.layout = 'column'; }
  else { a.renderMode = 'wallpaper'; a.layout = 'full'; }
}

/* 看板板块：内置板块（今日课程 / 明日课程 / 今日值日 / 班级通知）+ 自定义板块（cm:<id>），
   统一参与排序与隐藏 */
function moduleIds() {
  const keys = ['courses', 'preview', 'countdown', 'duty', 'notices'];
  (cfg.customModules || []).forEach((m, i) => {
    keys.push('cm:' + ((m && m.id) || ('cm' + (i + 1))));
  });
  return keys;
}
function moduleName(id) {
  if (id === 'courses') return '今日课程';
  if (id === 'preview') return '明日课程';
  if (id === 'countdown') return '倒计时';
  if (id === 'duty') return '今日值日';
  if (id === 'notices') return '班级通知';
  if (String(id).indexOf('cm:') === 0) {
    const raw = String(id).slice(3);
    const m = (cfg.customModules || []).find((x) => (x && x.id) === raw);
    return (m && m.title) || '自定义板块';
  }
  return String(id);
}
function ensureModuleOrder() {
  cfg.appearance = cfg.appearance || {};
  const a = cfg.appearance;
  const keys = moduleIds();
  if (!Array.isArray(a.moduleOrder)) a.moduleOrder = keys.slice();
  a.moduleOrder = a.moduleOrder.filter((x) => keys.indexOf(x) >= 0);
  keys.forEach((k) => { if (a.moduleOrder.indexOf(k) < 0) a.moduleOrder.push(k); });
  // 「明日课程」是从「今日课程」里拆出来的：只在这个字段彻底缺失时补到课程后面，
  // 老师自己排过的位置一律尊重（以前每次都强制挪回去，等于顺序调不动）
  if (a.moduleOrder.indexOf('preview') < 0) {
    const ci = a.moduleOrder.indexOf('courses');
    a.moduleOrder.splice(ci < 0 ? a.moduleOrder.length : ci + 1, 0, 'preview');
  }
  if (a.moduleOrder.indexOf('countdown') < 0) {
    const pi = a.moduleOrder.indexOf('preview');
    a.moduleOrder.splice(pi < 0 ? a.moduleOrder.length : pi + 1, 0, 'countdown');
  }
  // 一次性的顺序迁移：旧默认（值日在通知前）会把「值日」排进左列，
  // 统一换成示意图的排法——左列课程+通知，右列值日+请假名单
  if (!a.orderMigrated) {
    if (a.moduleOrder[0] === 'courses' && a.moduleOrder[1] === 'preview' &&
        a.moduleOrder[2] === 'duty' && a.moduleOrder[3] === 'notices') {
      const t = a.moduleOrder[2]; a.moduleOrder[2] = a.moduleOrder[3]; a.moduleOrder[3] = t;
    }
    a.orderMigrated = 'v39';
  }
  if (!a.moduleHidden || typeof a.moduleHidden !== 'object') a.moduleHidden = {};
}

/* 从本地选一张图当桌面背景：先在浏览器里缩放，再交给桌面端存起来 */
function pickCustomWallpaper() {
  if (!window.deskboard || typeof window.deskboard.saveWallpaper !== 'function') {
    toast('这个控制端不能上传图片，请在教室电脑上打开控制台操作');
    return;
  }
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*';
  inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    inp.remove();
    if (!f) return;
    if (!/^image\//.test(f.type || '')) { toast('请选择图片文件'); return; }
    toast('正在处理图片…');
    try {
      const bmp = await loadImage(f);
      const big = fitCanvas(bmp, 1920, 0.82);
      const thumb = fitCanvas(bmp, 360, 0.7);
      // 远程上传会分片走实时通道，挂个进度回调让老师知道在传
      window.__DB_WALL_PROGRESS = (done, total) => {
        toast(total > 1 ? ('正在上传到教室电脑… ' + done + '/' + total) : '正在上传到教室电脑…');
      };
      let r;
      try {
        r = await window.deskboard.saveWallpaper({ data: big, thumb });
      } finally {
        window.__DB_WALL_PROGRESS = null;
      }
      if (r && r.ok) {
        if (r.config) cfg = r.config;
        if (r.info) INFO = r.info;
        clearDirty();
        render();
        toast('已设为桌面背景图');
      } else {
        toast((r && r.err) || '设置失败');
      }
    } catch (e) {
      toast('图片处理失败：' + (e.message || e));
    }
  });
  inp.click();
}
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('读不出这张图')); };
    img.src = url;
  });
}
function fitCanvas(img, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return cv.toDataURL('image/jpeg', quality);
}

// 两种显示方式的一句话说明（外观页里给老师看的）
const DISPLAY_TEXT = {
  wallpaper: '整屏壁纸',
  column: '侧边栏窗口'
};
const DISPLAY_TIP = {
  wallpaper: '整屏壁纸（推荐）：看板直接画成桌面壁纸，桌面上没有任何窗口 —— 图标、右键菜单、显示桌面全都是系统原生的，最干净。',
  column: '侧边栏：看板贴在屏幕一侧的窄条里，另一侧留给桌面图标。适合不想遮住桌面的电脑。'
};

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

/* 实时预览的来源，三种环境各不相同：
   1) 本机 DeskBoard 服务器（网页控制台 http://127.0.0.1:7788/）→ /preview 接口
   2) 单文件控制端 / 远程控制端 → 内嵌的看板模板 __DB_PREVIEW_HTML（srcdoc）
   3) 嵌在学勤管家网页里 → 同 2）
   以前这里写死了 src="/preview"，嵌到平台网页里会解析成平台的 /preview（班级积分宠物页），
   所以只有在确认是本机服务器时才写 src，其余交给 remote-shim 用 srcdoc 渲染。 */
function previewFrameAttrs() {
  if (window.__DB_PREVIEW_HTML) return '';                  // 有内嵌模板 → srcdoc
  const host = (location.hostname || '').toLowerCase();
  const isLocal = host === '127.0.0.1' || host === 'localhost' || host === '[::1]';
  const embedded = window.parent && window.parent !== window && !isLocal;
  if (isLocal && !embedded) return ' src="/preview"';
  return '';
}

/* ==========================================================================
   迷你 XLSX：生成 + 读取，不依赖任何第三方库
   （控制台是单文件，塞一个 SheetJS 会多出近 1MB，不值当）
   - 生成：store（不压缩）的 zip + inlineStr 工作表，Excel / WPS 都能直接打开
   - 读取：解析 zip 目录；deflate 数据用浏览器自带的 DecompressionStream('deflate-raw')
   ========================================================================== */
const MiniXlsx = (() => {
  // 惰性创建：顶层不碰浏览器 API，模板/导入用它时才实例化
  let _enc = null, _dec = null;
  const enc = () => (_enc || (_enc = new TextEncoder()));
  const dec = () => (_dec || (_dec = new TextDecoder('utf-8')));

  /* CRC32（zip 必需） */
  let CRC_TABLE = null;
  function crcTable() {
    if (CRC_TABLE) return CRC_TABLE;
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    CRC_TABLE = t;
    return t;
  }
  function crc32(bytes) {
    const t = crcTable();
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /* 极简 zip（store 模式，不压缩） */
  function zip(files) {
    const parts = [];
    const central = [];
    let offset = 0;
    files.forEach((f) => {
      const name = enc().encode(f.name);
      const data = f.data instanceof Uint8Array ? f.data : enc().encode(String(f.data));
      const crc = crc32(data);
      const lh = new Uint8Array(30 + name.length);
      const dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true);   // local file header
      dv.setUint16(4, 20, true);           // version
      dv.setUint16(6, 0x0800, true);       // flags: UTF-8
      dv.setUint16(8, 0, true);            // method: store
      dv.setUint16(10, 0, true);           // time
      dv.setUint16(12, 0, true);           // date
      dv.setUint32(14, crc, true);
      dv.setUint32(18, data.length, true);
      dv.setUint32(22, data.length, true);
      dv.setUint16(26, name.length, true);
      dv.setUint16(28, 0, true);
      lh.set(name, 30);
      parts.push(lh, data);

      const cd = new Uint8Array(46 + name.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);   // central directory
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint32(42, offset, true);
      cd.set(name, 46);
      central.push(cd);
      offset += lh.length + data.length;
    });
    const cdSize = central.reduce((a, c) => a + c.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    const all = parts.concat(central, [end]);
    const total = all.reduce((a, p) => a + p.length, 0);
    const out = new Uint8Array(total);
    let p = 0;
    all.forEach((x) => { out.set(x, p); p += x.length; });
    return out;
  }

  function xmlEsc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function colName(n) {                 // 0 → A
    let s = '';
    n += 1;
    while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }

  /* rows: [[ '组名', '成员' ], ...]  →  .xlsx 的 Uint8Array */
  function build(rows, sheetName) {
    const body = rows.map((row, ri) => {
      const cells = row.map((v, ci) => {
        if (v === '' || v == null) return '';
        return `<c r="${colName(ci)}${ri + 1}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
      }).join('');
      return `<row r="${ri + 1}">${cells}</row>`;
    }).join('');

    const files = [
      {
        name: '[Content_Types].xml',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
          + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
          + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
          + '<Default Extension="xml" ContentType="application/xml"/>'
          + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
          + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
          + '</Types>'
      },
      {
        name: '_rels/.rels',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
          + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
          + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
          + '</Relationships>'
      },
      {
        name: 'xl/workbook.xml',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
          + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
          + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
          + `<sheets><sheet name="${xmlEsc(sheetName || '名单')}" sheetId="1" r:id="rId1"/></sheets></workbook>`
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
          + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
          + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
          + '</Relationships>'
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
          + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
          + `<sheetData>${body}</sheetData></worksheet>`
      }
    ];
    return zip(files);
  }

  /* ---------- 读取 ---------- */

  async function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('当前浏览器不支持解压，请把文件另存为 CSV 再上传');
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  /* 把 zip 拆成 { 文件名: Uint8Array } */
  async function unzip(buf) {
    const u8 = new Uint8Array(buf);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    // 找 EOCD（从尾部往前搜 0x06054b50）
    let eocd = -1;
    for (let i = u8.length - 22; i >= 0 && i > u8.length - 66000; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('不是有效的 Excel 文件');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const out = {};
    for (let k = 0; k < count; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true);
      const extraLen = dv.getUint16(p + 30, true);
      const cmtLen = dv.getUint16(p + 32, true);
      const localOff = dv.getUint32(p + 42, true);
      const name = dec().decode(u8.subarray(p + 46, p + 46 + nameLen));
      // local header
      const lnameLen = dv.getUint16(localOff + 26, true);
      const lextraLen = dv.getUint16(localOff + 28, true);
      const dataStart = localOff + 30 + lnameLen + lextraLen;
      let data = u8.subarray(dataStart, dataStart + csize);
      if (method === 8) data = await inflateRaw(data);
      else if (method !== 0) throw new Error('不支持的压缩方式');
      out[name] = data;
      p += 46 + nameLen + extraLen + cmtLen;
    }
    return out;
  }

  function parseXml(text) {
    return new DOMParser().parseFromString(text, 'application/xml');
  }

  /* 读第一张表 → [[A列, B列, ...], ...] */
  async function read(buf) {
    const files = await unzip(buf);
    const sheetKey = Object.keys(files).find((n) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n));
    if (!sheetKey) throw new Error('这个文件里没有工作表');
    const shared = [];
    const ssKey = Object.keys(files).find((n) => /sharedStrings\.xml$/i.test(n));
    if (ssKey) {
      const doc = parseXml(dec().decode(files[ssKey]));
      doc.querySelectorAll('si').forEach((si) => {
        const ts = si.querySelectorAll('t');
        shared.push(Array.from(ts).map((t) => t.textContent || '').join(''));
      });
    }
    const doc = parseXml(dec().decode(files[sheetKey]));
    const rows = [];
    doc.querySelectorAll('row').forEach((r) => {
      const arr = [];
      r.querySelectorAll('c').forEach((c) => {
        const ref = c.getAttribute('r') || '';
        const col = ref.replace(/\d+/g, '');
        let idx = 0;
        for (let i = 0; i < col.length; i++) idx = idx * 26 + (col.charCodeAt(i) - 64);
        idx -= 1;
        const t = c.getAttribute('t');
        let v = '';
        if (t === 'inlineStr') {
          v = Array.from(c.querySelectorAll('is t')).map((x) => x.textContent || '').join('');
        } else if (t === 's') {
          const vv = c.querySelector('v');
          v = vv ? (shared[Number(vv.textContent)] || '') : '';
        } else {
          const vv = c.querySelector('v');
          v = vv ? (vv.textContent || '') : '';
        }
        while (arr.length < idx) arr.push('');
        arr[idx] = v;
      });
      rows.push(arr);
    });
    return rows;
  }

  return { build, read };
})();

/* CSV 也顺便支持（老师直接把 Excel 另存为 CSV 更省事） */
function parseCsv(text) {
  const s = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  return s.split('\n').filter((l) => l.trim()).map((line) => {
    const out = [];
    let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  });
}

/* ---------- 值日名单：Excel 模板下载 / 上传导入 ---------- */
function splitNames(v) {
  return String(v || '').split(/[、,，;；\s]+/).map((s) => s.trim()).filter(Boolean);
}

function downloadDutyTemplate(t) {
  if (!t) return;
  const isDorm = t.mode === 'dorm';
  const rows = [];
  if (isDorm) {
    rows.push(['宿舍', '内部小组', '这一组的人（顿号分隔）']);
    const gs = (t.groups && t.groups.length) ? t.groups
      : [{ name: '1栋301' }, { name: '1栋302' }, { name: '1栋303' }, { name: '1栋304' }];
    gs.forEach((g) => {
      const subs = (g.subs && g.subs.length) ? g.subs : [{ name: 'A组' }, { name: 'B组' }];
      subs.forEach((s) => rows.push([g.name || '', s.name || '', (s.members || []).join('、')]));
    });
  } else {
    rows.push(['组名', '成员（顿号分隔）']);
    const gs = (t.groups && t.groups.length) ? t.groups : [{ name: 'A组' }, { name: 'B组' }];
    gs.forEach((g) => rows.push([g.name || '', (g.members || []).join('、')]));
  }
  try {
    const bytes = MiniXlsx.build(rows, (t.name || '值日') + '名单');
    const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (t.name || '值日') + '-名单模板.xlsx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('模板已下载，填好后再点「上传名单」');
  } catch (e) {
    toast('生成模板失败：' + (e.message || e));
  }
}

async function importDutyFile(ti, file) {
  const t = (cfg.dutyTypes || [])[ti];
  if (!t) return;
  const isCsv = /\.(csv|txt)$/i.test(file.name || '');
  let rows = isCsv ? parseCsv(await file.text()) : await MiniXlsx.read(await file.arrayBuffer());
  rows = (rows || []).filter((r) => r && r.some((x) => String(x == null ? '' : x).trim()));
  // 去掉表头行
  if (rows.length && /组名|宿舍|成员|小组|名单/.test(rows[0].join(''))) rows.shift();
  if (!rows.length) { toast('这个文件里没有读到内容'); return; }

  if (t.mode === 'dorm') {
    const map = new Map();
    rows.forEach((r) => {
      const dorm = String(r[0] || '').trim();
      const sub = String(r[1] || '').trim();
      const names = splitNames(r[2]);
      if (!dorm) return;
      if (!map.has(dorm)) map.set(dorm, []);
      if (sub || names.length) {
        map.get(dorm).push({ name: sub || ('第' + (map.get(dorm).length + 1) + '组'), members: names });
      }
    });
    t.groups = Array.from(map.entries()).map(([name, subs]) => ({ name, members: [], subs }));
  } else {
    t.groups = rows.map((r) => ({
      name: String(r[0] || '').trim() || '未命名',
      members: splitNames(r[1])
    }));
  }
  markDirty();
  render();
  // 导入后做一次体检：模板里没填的行会保留原样，人数明显偏少的组要提醒一下，
  // 否则"写着 5 个人、看板上只有 2 个"这种情况很难自己发现。
  const total = t.groups.length;
  const thin = t.groups.filter((g) => {
    const n = t.mode === 'dorm'
      ? (g.subs || []).reduce((a, s) => a + (s.members || []).length, 0)
      : (g.members || []).length;
    return n > 0 && n <= 2;
  }).length;
  if (thin && total > 1) {
    toast('已导入 ' + total + ' 组，但其中 ' + thin + ' 组只有 1~2 人，可能没填全，请检查');
  } else {
    toast('已导入 ' + total + ' 组名单，点「保存并应用」生效');
  }
}

/* 新建一个值日类型；预设类型会带几个空的分组骨架 */
function newDutyType(name) {
  const base = name || '新值日类型';
  const used = new Set((cfg.dutyTypes || []).map((t) => t.id));
  let id = 't' + Date.now().toString(36);
  while (used.has(id)) id += 'x';
  let mode = 'rotate';
  let groups = [{ name: '第1组', members: [] }];
  if (base === '宿舍值日') {
    // 4 个宿舍每天都做，宿舍内部再按组轮流
    mode = 'dorm';
    groups = ['1栋301', '1栋302', '1栋303', '1栋304'].map((n) => ({
      name: n,
      members: [],
      subs: [{ name: 'A组', members: [] }, { name: 'B组', members: [] }]
    }));
  } else if (base === '清洁区值日') {
    mode = 'fixed';
    groups = [
      { name: '教学楼A区', members: [] },
      { name: '教学楼B区', members: [] },
      { name: '操场', members: [] }
    ];
  }
  // 周末不安排值日
  return { id, name: base, startDate: '', mode, skipWeekends: true, groups };
}

/* 保证配置里的值日部分是统一形状（旧配置里的 dutyGroups 会自动迁移过来） */
function ensureDutyShape() {
  if (!cfg) return;
  const D = window.DutyUtil;
  if (D && D.normalizeDuty) { D.normalizeDuty(cfg); return; }
  if (!Array.isArray(cfg.dutyTypes)) cfg.dutyTypes = [];
}

/* ---------- 值日轮换：和看板同一套规则，用来在界面上提示"今天轮到哪组" ---------- */
function parseD(s) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s || ''));
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
function dayDiffD(a, b) {
  const A = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const B = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((B - A) / 86400000);
}
function dutyIdxNow(t) {
  const groups = (t && t.groups) || [];
  if (!groups.length) return -1;
  const start = parseD(t.startDate) || parseD(cfg.dutyStartDate) || parseD(cfg.semesterStart);
  if (!start) return -1;
  const now = new Date();
  const len = groups.length;
  const off = (((Math.max(1, parseInt((t && t.startGroup), 10) || 1) - 1) % len) + len) % len;
  if (t.skipWeekends === false) {
    const d = dayDiffD(start, now);
    return ((((d % len) + len) % len) + off) % len;
  }
  const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (end < start) return off;
  let n = 0;
  while (cur <= end) {
    const w = cur.getDay();
    if (w !== 0 && w !== 6) n++;
    cur.setDate(cur.getDate() + 1);
  }
  return ((n > 0 ? (n - 1) % len : 0) + off) % len;
}

/* 新组的默认名字：现有组都是「A组、B组」这种就顺延字母，否则用「第 N 组」 */
function nextGroupName(t) {
  const gs = (t && t.groups) || [];
  const allLetter = gs.length > 0 && gs.every((g) => /^[A-Z]组$/.test(String(g.name || '')));
  if (allLetter) {
    const max = gs.reduce((m, g) => Math.max(m, String(g.name).charCodeAt(0)), 64);
    if (max < 90) return String.fromCharCode(max + 1) + '组';
  }
  return '第' + (gs.length + 1) + '组';
}

function iconSummary(disp) {
  const ic = INFO && INFO.icons;
  if (!ic || ic.count === undefined) return '尚未识别（启动后会自动识别）';
  if (ic.count === 0) return '桌面没有图标，整屏都可用';
  if (disp === 'column') return `${ic.count} 个图标 · 侧边栏贴在左侧时会自动往右让开`;
  const how = ic.exact ? '逐个读取实际坐标' : '按图标网格推算';
  const kindText = {
    band: '内容排在图标右侧的空白竖带',
    below: '内容排在图标下方的空白区',
    above: '内容排在图标上方的空白区',
    all: '整屏可用',
    fallback: '图标较满，尽量靠右排布'
  }[ic.kind] || '已避开图标';
  return `${ic.count} 个图标 · ${how} · ${kindText}`;
}

/* ---------------- 路径读写 ---------------- */
function setPath(obj, path, val) {
  const parts = path.split('.');
  let o = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    if (o[k] === undefined || o[k] === null) o[k] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    o = o[k];
  }
  o[parts[parts.length - 1]] = val;
}
function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function field(label, bind, value, opts) {
  const o = opts || {};
  const type = o.type || 'text';
  const attrs = [
    `data-b="${bind}"`,
    o.num ? 'data-num="1"' : '',
    o.arr ? 'data-arr="1"' : '',
    o.ph ? `placeholder="${esc(o.ph)}"` : '',
    o.step ? `step="${o.step}"` : '',
    o.min !== undefined ? `min="${o.min}"` : '',
    o.max !== undefined ? `max="${o.max}"` : ''
  ].filter(Boolean).join(' ');
  return `<div class="field">
    <label>${esc(label)}</label>
    <input type="${type}" ${attrs} value="${esc(value == null ? '' : value)}">
    ${o.hint ? `<small>${esc(o.hint)}</small>` : ''}
  </div>`;
}

function selectField(label, bind, value, options) {
  const opts = options.map((o) =>
    `<option value="${esc(o.v)}"${String(o.v) === String(value) ? ' selected' : ''}>${esc(o.t)}</option>`
  ).join('');
  return `<div class="field"><label>${esc(label)}</label>
    <select data-b="${bind}">${opts}</select></div>`;
}

/* ==========================================================================
   学勤管家数据导入
   —— 控制台被内联进学勤管家浮层时，通过 postMessage 向父页要数据，
      父页回传 classTimetableData / timetableSchedule / timetablePeriodNames / dutyGroups。
   ========================================================================== */

// 课程表可选班级下拉
function classOptions() {
  const ct = (xqgjData && xqgjData.classTimetable) || {};
  const keys = Object.keys(ct);
  if (!keys.length) return '<option value="">（学勤管家暂无班级课程表）</option>';
  const cur = cfg.className || '';
  return keys.map((k) =>
    `<option value="${esc(k)}"${k === cur ? ' selected' : ''}>${esc(k)}</option>`
  ).join('');
}

// 从作息表里挑"节次最多"的那天作为模板（周一~周四通常最全，周五少、周末空）
function bestScheduleDay(schedule) {
  let best = '1', cnt = -1;
  for (const d of ['1', '2', '3', '4', '5', '6', '7']) {
    const arr = (schedule && schedule[d]) || [];
    const n = arr.filter((s) => s && s.start && s.end).length;
    if (n > cnt) { cnt = n; best = d; }
  }
  return best;
}

// 把学勤管家的作息（按天分日的每节课时间）转成 DeskBoard 的 bell + dayTimes。
// 学勤管家是「周一到周四一套、周五一套、周日一套」，所以必须按天带过来，
// 不能像以前那样只取最全的那一天（那样周五/周日的时间就丢了）。
function buildBellFromSchedule(schedule, periodNames) {
  let maxP = 0;
  for (let d = 1; d <= 7; d++) {
    const arr = (schedule && schedule[String(d)]) || [];
    if (arr.length > maxP) maxP = arr.length;
  }
  if (periodNames && periodNames.length > maxP) maxP = periodNames.length;

  const bell = [];
  for (let i = 0; i < maxP; i++) {
    bell.push({
      id: i + 1,
      name: (periodNames && periodNames[i]) || ('第' + (i + 1) + '节'),
      start: '', end: '', brk: false
    });
  }
  // bell 上的 start/end 只是「兜底时间」：取节次最多的那天（通常周一~周四）
  const tpl = bestScheduleDay(schedule);
  const tplArr = (schedule && schedule[tpl]) || [];
  bell.forEach((b, i) => {
    const t = tplArr[i];
    b.start = (t && t.start) || '';
    b.end = (t && t.end) || '';
  });

  // 分日时间：某天某节没填就看板上不显示这节课的时间
  const dayTimes = {};
  for (let d = 1; d <= 7; d++) {
    const arr = (schedule && schedule[String(d)]) || [];
    const obj = {};
    bell.forEach((b, i) => {
      const t = arr[i];
      if (t && t.start && t.end) obj[b.id] = { start: t.start, end: t.end };
    });
    dayTimes[String(d)] = obj;
  }
  return { bell, dayTimes };
}

// 把学勤管家某个班的课程表转成 DeskBoard 的 timetable
function buildTimetableFromClass(classTimetable, className) {
  const cls = (classTimetable && classTimetable[className]) || {};
  const tt = {};
  Object.keys(cls).forEach((key) => {
    const m = /^(\d+)-(\d+)$/.exec(key);
    if (!m) return;
    const d = m[1], p = Number(m[2]);
    const cell = cls[key] || {};
    (tt[d] = tt[d] || []).push({ p, s: cell.subject || '', t: cell.teacher || '', r: cell.room || '' });
  });
  Object.keys(tt).forEach((d) => tt[d].sort((a, b) => a.p - b.p));
  return tt;
}

function importBellFromXqgj() {
  if (!xqgjData) { toast('正在读取学勤管家数据…'); return; }
  const r = buildBellFromSchedule(xqgjData.schedule, xqgjData.periodNames);
  if (!r.bell.length) {
    // 作息取自「我的课程表」里每节课的时间设置；没设置过就取不到
    toast(xqgjData.scheduleConfigured === false
      ? '学勤管家里还没有设置每节课的时间，无法获取作息'
      : '没有取到作息数据');
    return;
  }
  cfg.bell = r.bell;
  cfg.dayTimes = r.dayTimes;
  cfg.bellSource = 'xqgj';
  markDirty(); render();
  toast('已从学勤管家获取分日作息时间');
}

function importDutyFromXqgj() {
  if (!xqgjData) { toast('正在读取学勤管家数据…'); return; }
  // 新接口：按「值日类别」导出，每个类别对应一个值日类型
  const cats = xqgjData.dutyCategories || [];
  // 旧接口：只有扁平的分组列表
  const list = xqgjData.dutyGroups || [];

  if (!cats.length && !list.length) {
    toast(xqgjData.dutyClass
      ? ('学勤管家「' + xqgjData.dutyClass + '」还没有设置值日分组')
      : '学勤管家还没有设置值日分组');
    return;
  }

  cfg.dutyTypes = cfg.dutyTypes || [];
  let n = 0;

  if (cats.length) {
    cats.forEach((c) => {
      const name = (c && c.name) || '';
      if (!name) return;
      const groups = (c.groups || []).map((g) => ({
        name: g.name || '', members: (g.members || []).slice()
      }));
      const exist = cfg.dutyTypes.find((t) => t.name === name);
      if (exist) {
        exist.groups = groups;
      } else {
        const t = newDutyType(name);
        t.groups = groups;
        cfg.dutyTypes.push(t);
      }
      n++;
    });
  } else {
    // 旧数据只有一组轮换 → 放进「班级值日」
    const groups = list.map((g) => ({ name: g.name || '', members: (g.members || []).slice() }));
    const exist = cfg.dutyTypes.find((t) => t.name === '班级值日');
    if (exist) exist.groups = groups;
    else cfg.dutyTypes.push({ id: 'class', name: '班级值日', startDate: '', groups });
    n = 1;
  }

  markDirty(); render();
  toast('已导入 ' + n + ' 个值日类型');
}

function importTimetableFromXqgj(cls) {
  if (!xqgjData) { toast('正在读取学勤管家数据…'); return; }
  const ct = (xqgjData.classTimetable) || {};
  if (!ct[cls]) { toast('学勤管家没有「' + cls + '」的课程表'); return; }
  // 课程表和作息在学勤管家是一体的，一并导入保证节次一致（作息按天带过来）
  const r = buildBellFromSchedule(xqgjData.schedule, xqgjData.periodNames);
  if (r.bell.length) {
    cfg.bell = r.bell;
    cfg.dayTimes = r.dayTimes;
    cfg.bellSource = 'xqgj';
  }
  cfg.timetable = buildTimetableFromClass(ct, cls);
  if (cls) cfg.className = cls;
  markDirty(); render();
  toast('已导入「' + cls + '」课程表与分日作息');
}

/* ==========================================================================
   课程表：节数 / 节次名称 / 格子编辑（格式对齐学勤管家「我的课程表」）
   ========================================================================== */

// 只看「上课节次」：大课间、午休这些休息段不占课表的行
function classBell() {
  return (cfg.bell || []).filter((b) => !b.brk);
}

// 某一天某一节的时间：分日设置（dayTimes）优先；某天有显式作息但该节没排 → 不显示时间；
// 仅当整天平都没设置才退回 bell 里的兜底时间（保证周五只显示到第六节）
function dayTimeOf(b, day) {
  const dt = cfg.dayTimes && cfg.dayTimes[String(day)];
  if (dt) {
    const t = dt[String(b.id)];
    if (t && t.start && t.end) return { start: t.start, end: t.end };
    return { start: '', end: '' };
  }
  return { start: b.start || '', end: b.end || '' };
}

function bellById(id) {
  return (cfg.bell || []).find((b) => Number(b.id) === Number(id)) || null;
}

function toMin(v) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || '').trim());
  return m ? (+m[1]) * 60 + (+m[2]) : null;
}

function minToHM(v) {
  return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0');
}

// 改节数：加就在末尾补（时间顺着上一节顺延，课间 10 分钟），减就从末尾删（连同学节表里的课一起清）
function setPeriodCount(n) {
  n = Math.max(1, Math.min(20, n | 0));
  const list = classBell();
  if (n === list.length) return;
  if (n > list.length) {
    for (let i = list.length; i < n; i++) {
      const prev = list[i - 1];
      let start = 8 * 60, dur = 45;
      if (prev) {
        const ps = toMin(prev.start), pe = toMin(prev.end);
        if (pe !== null) start = pe + 10;
        if (ps !== null && pe !== null && pe > ps) dur = pe - ps;
      }
      const maxId = (cfg.bell || []).reduce((m, b) => Math.max(m, Number(b.id) || 0), 0);
      const item = { id: maxId + 1, name: '第' + (i + 1) + '节', start: minToHM(start), end: minToHM(start + dur) };
      cfg.bell.push(item);
      list.push(item);
    }
  } else {
    const ids = new Set(list.slice(n).map((b) => Number(b.id)));
    cfg.bell = (cfg.bell || []).filter((b) => !ids.has(Number(b.id)));
    for (const day of Object.keys(cfg.timetable || {})) {
      const arr = (cfg.timetable[day] || []).filter((c) => !ids.has(Number(c.p)));
      if (arr.length) cfg.timetable[day] = arr;
      else delete cfg.timetable[day];
    }
  }
  cfg.bellSource = 'manual';
}

/* 控制台里的轻量弹窗：Esc 或点遮罩关闭 */
function dbModal(html, onMount) {
  const mask = document.createElement('div');
  mask.className = 'dbm-mask';
  mask.innerHTML = `<div class="dbm-card">${html}</div>`;
  document.body.appendChild(mask);
  const close = () => mask.remove();
  mask.addEventListener('click', (e) => { if (e.target === mask) close(); });
  const onKey = (e) => {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey, true); }
  };
  document.addEventListener('keydown', onKey, true);
  if (onMount) onMount(mask, close);
  return mask;
}

// 编辑某一格：课程 + 可自定义的时间（教师/教室不再使用）
function openSlotModal(day, pid) {
  const b = bellById(pid);
  if (!b) return;
  const dayName = (DAYS.find((d) => d.k === String(day)) || {}).n || '';
  const arr = (cfg.timetable || {})[day] || [];
  const c = arr.find((x) => Number(x.p) === Number(pid)) || { s: '', ts: '', te: '' };
  const tm = dayTimeOf(b, day);                 // 这一节在「作息时间」里的默认时间
  const ts0 = c.ts || tm.start || '';           // 已有自定义时间就用自定义，否则用默认
  const te0 = c.te || tm.end || '';

  dbModal(`
    <h3>${esc(dayName)} · ${esc(b.name || '')}</h3>
    <label>时间（留空则使用「课时时间段」里这一节的默认时间）</label>
    <div class="dbm-time">
      <input type="time" id="dbmTS" value="${esc(ts0)}" aria-label="开始时间">
      <span class="dbm-dash">–</span>
      <input type="time" id="dbmTE" value="${esc(te0)}" aria-label="结束时间">
    </div>
    <label>课程</label>
    <input type="text" id="dbmS" value="${esc(c.s || '')}" placeholder="如：数学（留空表示没课）" maxlength="20">
    <div class="dbm-btns">
      <button class="btn ghost sm" data-x="del">删除这一课</button>
      <span class="ttg-grow"></span>
      <button class="btn ghost sm" data-x="cancel">取消</button>
      <button class="btn sm" data-x="save">保存</button>
    </div>`, (mask, close) => {
    const save = () => {
      const s = $('dbmS').value.trim();
      const ts = $('dbmTS').value.trim(), te = $('dbmTE').value.trim();
      // 自定义时间：两项都填且与默认不同才保存；否则视为「用默认时间」
      let tsSave = '', teSave = '';
      if (ts && te && !(ts === tm.start && te === tm.end)) { tsSave = ts; teSave = te; }
      cfg.timetable = cfg.timetable || {};
      const list = cfg.timetable[day] || (cfg.timetable[day] = []);
      let item = list.find((x) => Number(x.p) === Number(pid));
      if (!s && !tsSave && !teSave) {
        if (item) list.splice(list.indexOf(item), 1);
        if (!list.length) delete cfg.timetable[day];
      } else {
        if (!item) { item = { p: Number(pid), s: '', ts: '', te: '' }; list.push(item); list.sort((a, b2) => a.p - b2.p); }
        item.s = s; item.ts = tsSave; item.te = teSave;
        item.t = ''; item.r = '';   // 不再使用教师/教室，清掉旧数据
      }
      markDirty(); render(); close();
    };
    mask.querySelector('[data-x="save"]').addEventListener('click', save);
    mask.querySelector('[data-x="cancel"]').addEventListener('click', close);
    mask.querySelector('[data-x="del"]').addEventListener('click', () => {
      const list = (cfg.timetable || {})[day] || [];
      const idx = list.findIndex((x) => Number(x.p) === Number(pid));
      if (idx >= 0) list.splice(idx, 1);
      if (!list.length) delete cfg.timetable[day];
      markDirty(); render(); close();
    });
    ['dbmS', 'dbmTS', 'dbmTE'].forEach((id) => {
      $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    });
    setTimeout(() => { try { $('dbmS').focus(); } catch (e) { /* ignore */ } }, 60);
  });
}

// 自定义节次名称（看板与课程表同时生效）
function openPeriodNamesModal() {
  const list = classBell();
  if (!list.length) { toast('还没有节次，请先设置「节数」'); return; }
  dbModal(`
    <h3>节次名称</h3>
    <p class="dbm-sub">自定义每一节的显示名称，如「早读」「第一节」。看板和课程表会同时更新。</p>
    <div class="dbm-list">
      ${list.map((b, i) => `<div class="dbm-row">
        <span>第 ${i + 1} 节</span>
        <input type="text" data-pn="${i}" value="${esc(b.name || '')}" placeholder="第${i + 1}节" maxlength="12">
      </div>`).join('')}
    </div>
    <div class="dbm-btns">
      <span class="ttg-grow"></span>
      <button class="btn ghost sm" data-x="cancel">取消</button>
      <button class="btn sm" data-x="save">保存</button>
    </div>`, (mask, close) => {
    mask.querySelector('[data-x="cancel"]').addEventListener('click', close);
    mask.querySelector('[data-x="save"]').addEventListener('click', () => {
      mask.querySelectorAll('[data-pn]').forEach((inp) => {
        const idx = Number(inp.dataset.pn);
        const b = list[idx];
        if (b) b.name = inp.value.trim() || ('第' + (idx + 1) + '节');
      });
      cfg.bellSource = 'manual';
      markDirty(); render(); close();
      toast('节次名称已更新');
    });
  });
}

/* 读取内嵌「考试计时器」页面当前设置，发布到桌面看板 */
function readExamSettings() {
  return new Promise((resolve) => {
    const fr = $('examFrame');
    if (!fr || !fr.contentWindow) { resolve(null); return; }
    let done = false;
    const onMsg = (e) => {
      const d = e && e.data;
      if (!d || d.type !== 'ksjsq-settings') return;
      done = true;
      window.removeEventListener('message', onMsg);
      resolve(d.payload || null);
    };
    window.addEventListener('message', onMsg);
    try { fr.contentWindow.postMessage({ type: 'ksjsq-get-settings' }, '*'); } catch (e) { /* ignore */ }
    setTimeout(() => { if (!done) { window.removeEventListener('message', onMsg); resolve(null); } }, 2500);
  });
}

async function publishExam() {
  const got = await readExamSettings();
  if (!got || (!got.subject && !got.start)) {
    toast('还没读到考试设置，请先在下面的计时器里点「设置」并确定');
    return;
  }
  cfg.exam = {
    enabled: true,
    school: got.school || '',
    subject: got.subject || '',
    start: got.start || '',
    end: got.end || '',
    publishedAt: Date.now()
  };
  markDirty(); render();
  try { await save(); } catch (e) { /* ignore */ }
  toast('已发布，教室电脑会弹出考试计时器');
}

async function stopExam() {
  cfg.exam = Object.assign({}, cfg.exam || {}, { enabled: false });
  markDirty(); render();
  try { await save(); } catch (e) { /* ignore */ }
  toast('已结束考试，电脑上的计时器已关闭');
}

function onXqgjMessage(e) {
  const d = e && e.data;
  if (!d || d.type !== 'db-xqgj-data') return;
  xqgjData = (d.payload) || {};
  applyXqgjData();
}

/* 把学勤管家推来的作息落到配置上。
   配置是异步取的，加载完成前 cfg 还是 null，而父页面这时可能已经在反复推消息，
   所以必须先判空 —— 否则每次推送都会抛 TypeError（bellSource of null）。
   加载完成后由 boot() 再补调一次，保证这条消息不会被丢掉。 */
function applyXqgjData(silent) {
  if (!cfg || !xqgjData) return;
  let changed = false;
  // 作息时间默认取自「学勤管家」的课程表时间设定（按天分日）：
  // 只要用户没有手工改过作息（bellSource !== 'manual'），就以其为准。
  if (inXqgj && xqgjData.schedule && cfg.bellSource !== 'manual') {
    const r = buildBellFromSchedule(xqgjData.schedule, xqgjData.periodNames);
    if (r && r.bell.length) {
      // 学勤管家会反复推同一份数据，只有真的变了才提示 / 标记未保存，
      // 否则每来一条消息就弹一次 toast、亮一次「保存」按钮，非常吵。
      const same = JSON.stringify(r.bell) === JSON.stringify(cfg.bell || []);
      if (!same) {
        cfg.bell = r.bell;
        cfg.dayTimes = r.dayTimes;
        cfg.bellSource = 'xqgj';
        changed = true;
        markDirty();
        if (!silent) toast('已从学勤管家获取作息时间');
      }
    }
  }
  if (changed && (tab === 'bell' || tab === 'timetable' || tab === 'duty')) render();
}

/* ==========================================================================
   各页面
   ========================================================================== */

const TABS = {

  /* ---------------- 班级信息 ---------------- */
  basic: {
    t: '班级信息',
    s: '这些信息会显示在看板顶部',
    render() {
      return `
      <div class="card">
        <h2>基本信息</h2>
        <p class="hint">学校与班级名显示在最上方，学期开始日期用来计算「第 N 周」。</p>
        <div class="grid2">
          ${field('学校名称', 'school', cfg.school, { ph: '例如：九圩中学' })}
          ${field('班级名称', 'className', cfg.className, { ph: '例如：25班 / 258班', hint: '班级名可以随便写，几位数都行（如 258班）；看板顶部原样显示' })}
          ${field('学期开始日期', 'semesterStart', cfg.semesterStart, { type: 'date', hint: '用于计算第几周，填开学那一周的周一' })}
          ${field('值日轮换起始日', 'dutyStartDate', cfg.dutyStartDate, { type: 'date', hint: '从这天起，按组顺序每天轮换' })}
        </div>
      </div>

      <div class="card">
        <h2>显示预览</h2>
        <p class="hint">改完点右上角「保存并应用」，桌面看板会立即刷新。</p>
        <div class="kv">
          <b>当前看板</b><span>${esc(cfg.school || '')} · ${esc(cfg.className || '')}</span>
          <b>课程节数</b><span>${(cfg.bell || []).filter((b) => !b.brk).length} 节</span>
          <b>值日安排</b><span>${(cfg.dutyTypes || []).length} 类 · ${(cfg.dutyTypes || []).reduce((a, t) => a + (t.groups || []).length, 0)} 组</span>
        </div>
      </div>`;
    }
  },

  /* ---------------- 课程表 ---------------- */
  timetable: {
    t: '课程表',
    s: '与学勤管家「我的课程表」一致：自定义节数与节次名称，点格子填写课程，并可自定义每节课的时间',
    render() {
      const list = classBell();
      const days = showWeekend ? DAYS : DAYS.slice(0, 5);
      const n = list.length;

      // 课时时间段固定设置（原「作息」页，移入课程表页，不再单独占一个标签）
      // 只列上课节次；大课间/午休等休息段（brk）不显示、也不可设置
      const allBell = (cfg.bell || []).filter((b) => !b.brk);
      const WD = ['一', '二', '三', '四', '五', '六', '日'];
      const ptCols = [1, 2, 3, 4, 5, 6, 7].map((d) => {
        const rows = allBell.map((b) => {
          const raw = (cfg.dayTimes && cfg.dayTimes[String(d)] && cfg.dayTimes[String(d)][String(b.id)]) || { start: '', end: '' };
          return `<div class="dtt-row">
            <span title="${esc(b.name)}">${esc(b.name)}</span>
            <input type="time" data-dt-day="${d}" data-dt-id="${b.id}" data-dt-f="start" value="${esc(raw.start)}" aria-label="周${WD[d - 1]} ${esc(b.name)} 开始">
            <input type="time" data-dt-day="${d}" data-dt-id="${b.id}" data-dt-f="end" value="${esc(raw.end)}" aria-label="周${WD[d - 1]} ${esc(b.name)} 结束">
          </div>`;
        }).join('');
        return `<div class="dtt-col${d > 5 ? ' is-weekend' : ''}">
          <div class="dtt-h">周${WD[d - 1]}</div>
          ${rows || '<div class="dtt-none">未设置节次</div>'}
        </div>`;
      }).join('');

      const head = days.map((d) => `<div class="ttg-h">${d.n}</div>`).join('');
      const rows = list.map((b, ri) => {
        const cells = days.map((d) => {
          const arr = (cfg.timetable || {})[d.k] || [];
          const c = arr.find((x) => Number(x.p) === Number(b.id)) || {};
          const filled = !!(c && c.s);
          const tm = (c && c.ts && c.te) ? { start: c.ts, end: c.te } : dayTimeOf(b, d.k);
          const timeHtml = (tm.start && tm.end) ? `<span class="ttg-t">${esc(tm.start)}-${esc(tm.end)}</span>` : '';
          const inner = filled
            ? `<b>${esc(c.s || '')}</b>${timeHtml}`
            : (timeHtml || '<i>＋</i>');
          return `<div class="ttg-c${filled ? '' : ' is-empty'}" data-act="slot-edit" data-day="${d.k}" data-p="${b.id}" title="点击编辑">${inner}</div>`;
        }).join('');
        return `<div class="ttg-p"><b>${esc(b.name || '第' + (ri + 1) + '节')}</b></div>${cells}`;
      }).join('');

      const grid = n
        ? `<div class="ttg-wrap">
            <div class="ttg" style="grid-template-columns: 96px repeat(${days.length}, minmax(92px, 1fr));">
              <div class="ttg-h ttg-corner">节次</div>${head}${rows}
            </div>
          </div>`
        : `<div class="ttg-empty">还没有设置节次。在右上角「节数」里选一个数字即可自动生成。</div>`;

      return `
      <div class="card">
        <h2>周课程表</h2>
        <p class="hint">格式与学勤管家「我的课程表」相同：先设好节数和节次名称，再点格子填写课程。每节课的时间可在编辑时自己填写（留空则使用「课时时间段」里该节的默认时间）。</p>
        <div class="ttg-bar">
          <label class="chk"><input type="checkbox" id="chkWeekend"${showWeekend ? ' checked' : ''}> 显示周末</label>
          <span class="ttg-grow"></span>
          <label class="ttg-lb">节数</label>
          <select id="ttgPeriods" class="ttg-sel" data-periods="1">
            ${[6, 7, 8, 9, 10, 11, 12].map((x) => `<option value="${x}"${x === n ? ' selected' : ''}>${x} 节</option>`).join('')}
            ${n > 12 ? `<option value="${n}" selected>${n} 节</option>` : ''}
          </select>
          <button class="btn ghost sm" data-act="period-names">节次名称</button>
          <button class="btn ghost sm" data-act="tt-default" title="把周课程表整体换成内置的默认课表（其他设置不动）">填入默认课表</button>
        </div>
        ${grid}
      </div>
      ${inXqgj ? `
      <div class="card">
        <h2>从学勤管家获取作息</h2>
        <p class="hint">本页是在「学勤管家」里打开的，可一键把学勤管家「我的课程表」里设置好的分日作息同步过来（覆盖当前内容）。对方没设置过时间则取不到。</p>
        <button class="btn" data-act="xq-bell">从学勤管家获取作息时间</button>
      </div>` : ''}
      <div class="card">
        <h2>课时时间段固定设置</h2>
        <p class="hint">按星期几分别设置每节课的时间段（可修改）。默认：周一~周四、周六、周日 同为 12 节；周五只上到第 6 节、下午时间不同。周一~周四相同的话，填好周一后点「周一~周四 → 全部」；周六、周日单独用「周一 → 周六 / 周日」同步。某天某节留空 = 那天该节不排课（看板不显示）。</p>
        <div class="row-inline" style="margin-bottom:12px;gap:8px;flex-wrap:wrap">
          <button class="btn ghost sm" data-act="dt-copy-mon">周一~周四 → 全部</button>
          <button class="btn ghost sm" data-act="dt-copy-6">周一 → 周六</button>
          <button class="btn ghost sm" data-act="dt-copy-7">周一 → 周日</button>
        </div>
        <div class="dtt-wrap"><div class="dtt">${ptCols}</div></div>
      </div>`;
    }
  },

  /* ---------------- 值日安排 ---------------- */
  duty: {
    t: '值日安排',
    s: '班级值日按天轮换；宿舍值日、清洁区值日是固定分工，周末可不安排',
    render() {
      const types = cfg.dutyTypes || [];

      const blocks = types.map((t, ti) => {
        const base = `dutyTypes.${ti}`;
        const isFixed = t.mode === 'fixed';
        const isDorm = t.mode === 'dorm';
        const todayIdx = (isFixed || isDorm) ? -1 : dutyIdxNow(t);
        const todayName = (todayIdx >= 0 && (t.groups || [])[todayIdx])
          ? ((t.groups[todayIdx].name || '') || ('第' + (todayIdx + 1) + '组'))
          : '';
        // 宿舍模式下：每个宿舍下面挂一张"内部轮值小组"的小表
        const subsTable = (gi, g) => {
          const list = (g.subs || []).map((s, si) => `
            <div class="subitem">
              <input type="text" data-b="${base}.groups.${gi}.subs.${si}.name" value="${esc(s.name)}" placeholder="组名" style="width:58px">
              <input type="text" data-b="${base}.groups.${gi}.subs.${si}.members" data-arr="1"
                     value="${esc((s.members || []).join('、'))}" placeholder="这一组的人（顿号分隔）">
              <button class="icon-btn danger" data-act="sub-del" data-ti="${ti}" data-gi="${gi}" data-si="${si}" title="删除这一组">×</button>
            </div>`).join('');
          return `<tr class="subtr"><td></td><td colspan="3">
            <div class="sublist">
              <div class="subtip">这个宿舍内部按组轮流，每天轮到下一组：</div>
              ${list || '<div class="subtip" style="color:var(--ink-3)">还没有分组（也可以直接把上面的成员当作固定名单）</div>'}
              <button class="add-row sm" data-act="sub-add" data-ti="${ti}" data-gi="${gi}">+ 加一组</button>
            </div>
          </td></tr>`;
        };
        const groups = (t.groups || []).map((g, gi) => `
          <tr${gi === todayIdx ? ' class="is-today"' : ''}>
            <td class="tight seq">${gi + 1}</td>
            <td class="tight"><input type="text" data-b="${base}.groups.${gi}.name" value="${esc(g.name)}" style="width:110px" placeholder="${isDorm ? '宿舍名，如 1栋301' : (isFixed ? '宿舍 / 区域' : '组名')}"></td>
            <td><input type="text" data-b="${base}.groups.${gi}.members" data-arr="1"
                  value="${esc((g.members || []).join('、'))}" placeholder="${isDorm ? '整宿舍名单（可留空，用下面的分组）' : '张三、李四'}"></td>
            <td class="tight"><span class="rowbtns">
              <button class="icon-btn" data-act="group-move" data-ti="${ti}" data-i="${gi}" data-dir="-1"${gi === 0 ? ' disabled' : ''} title="上移（更早轮到）">↑</button>
              <button class="icon-btn" data-act="group-move" data-ti="${ti}" data-i="${gi}" data-dir="1"${gi === (t.groups || []).length - 1 ? ' disabled' : ''} title="下移">↓</button>
              <button class="icon-btn danger" data-act="group-del" data-ti="${ti}" data-i="${gi}" title="删除">×</button>
            </span></td>
          </tr>
          ${isDorm ? subsTable(gi, g) : ''}`).join('');

        const ov = (cfg.dutyOverrides || {})[t.id] || {};
        const ovKeys = Object.keys(ov).sort();
        const ovs = ovKeys.map((k) => `
          <tr>
            <td class="tight"><input type="date" data-ovtype="${esc(t.id)}" data-ovkey="${esc(k)}" data-arr="1" data-key="1" value="${esc(k)}" style="width:150px"></td>
            <td><input type="text" data-b="dutyOverrides.${esc(t.id)}.${esc(k)}" data-arr="1"
                  value="${esc((ov[k] || []).join('、'))}" placeholder="临时值日人员"></td>
            <td class="tight"><button class="icon-btn danger" data-act="ov-del" data-ti="${ti}" data-k="${esc(k)}" title="删除">×</button></td>
          </tr>`).join('');

        return `
        <div class="dtype">
          <div class="dtype-h">
            <input type="text" class="dtype-name" data-b="${base}.name" value="${esc(t.name)}" placeholder="值日类型名称">
            <span class="dtype-meta">${(t.groups || []).length} 组</span>
            ${todayName ? `<span class="dtype-today">今天轮到 <b>${esc(todayName)}</b></span>` : ''}
            <button class="icon-btn danger" data-act="dtype-del" data-i="${ti}" title="删除此类型">×</button>
          </div>
          <div class="dtype-opts">
            <label class="dtype-sd">方式
              <select data-b="${base}.mode" data-rerender="1">
                <option value="rotate"${!isFixed && !isDorm ? ' selected' : ''}>按天轮换</option>
                <option value="fixed"${isFixed ? ' selected' : ''}>固定分工</option>
                <option value="dorm"${isDorm ? ' selected' : ''}>多处轮流（宿舍）</option>
              </select>
            </label>
            <label class="chk"><input type="checkbox" data-b="${base}.skipWeekends" data-bool="1"${t.skipWeekends !== false ? ' checked' : ''}> 周末不安排</label>
            <label class="dtype-sd"${isFixed ? ' hidden' : ''}>轮换起始日<input type="date" data-b="${base}.startDate" value="${esc(t.startDate || '')}"></label>
            ${isFixed ? '' : `<label class="dtype-sd">今天从
              <select data-tg="${ti}">
                ${(t.groups || []).map((g, gi) => `<option value="${gi + 1}"${(Number(t.startGroup) || 1) === gi + 1 ? ' selected' : ''}>第 ${gi + 1} 组${g.name ? (' · ' + esc(g.name)) : ''}</option>`).join('')}
              </select> 组开始
            </label>
            <button class="btn ghost sm" data-act="duty-anchor" data-ti="${ti}" title="把「今天」设为起始日，并从上面选的这一组开始轮流">应用到今天</button>`}
          </div>
          <p class="hint">${isDorm
            ? '多处轮流：每个宿舍<b>每天都做</b>，宿舍内部再按组轮流 —— 看板上每个宿舍各占一行，显示今天轮到的那一组人。'
            : (isFixed
              ? '固定分工：组和成员是固定的（如清洁区），每天都是这些组负责，不轮换。'
              : '从「轮换起始日」开始，每个工作日轮到下一组（勾了「周末不安排」时周末不推进）。')}</p>
          <div class="tbscroll"><table class="tbl">
            <thead><tr><th>#</th><th>${isDorm ? '宿舍名' : (isFixed ? '宿舍 / 区域' : '组名')}</th><th>成员（用顿号或逗号分隔）</th><th></th></tr></thead>
            <tbody>${groups}</tbody>
          </table></div>
          <div class="btn-row">
            <button class="add-row" data-act="group-add" data-ti="${ti}">+ 添加一组</button>
            <button class="add-row ghost" data-act="group-add-many" data-ti="${ti}" data-n="${isDorm ? 1 : 5}">+ 一次加 ${isDorm ? '1' : '5'} 组</button>
            <button class="add-row ghost" data-act="duty-tpl" data-ti="${ti}" title="下载 Excel 模板，填好后再上传">Excel 模板</button>
            <button class="add-row ghost" data-act="duty-imp" data-ti="${ti}" title="上传填好的 Excel / CSV，一次导入全部名单">上传名单</button>
            <button class="add-row ghost" data-act="duty-clear" data-ti="${ti}" title="清空这一类的全部分组（方便重新导入）">清空分组</button>
          </div>
          <p class="hint" style="margin:6px 0 0">「Excel 模板」下载后按列填好，再点「上传名单」即可一键导入 —— ${isDorm ? '三列：宿舍 / 内部小组 / 这一组的人' : '两列：组名 / 成员（顿号分隔）'}。上传会<b>替换</b>这一类现有的分组。</p>
          ${!isFixed ? `
          <details class="dtype-ov"${ovKeys.length ? ' open' : ''}>
            <summary>临时指定（${ovKeys.length}）</summary>
            <div class="tbscroll"><table class="tbl">
              <thead><tr><th>日期</th><th>值日人员</th><th></th></tr></thead>
              <tbody>${ovs}</tbody>
            </table></div>
            <button class="add-row" data-act="ov-add" data-ti="${ti}">+ 添加指定日期</button>
          </details>` : ''}
        </div>`;
      }).join('');

      return `
      ${inXqgj ? `
      <div class="card">
        <h2>从学勤管家获取值日分组</h2>
        <p class="hint">把学勤管家「值日安排」里的<b>值日类别</b>和分组同步过来：每个类别生成一个同名值日类型，已有的同名类型会被覆盖。</p>
        <button class="btn" data-act="xq-duty">从学勤管家获取值日分组</button>
      </div>` : ''}
      <div class="card">
        <h2>值日类型</h2>
        <p class="hint"><b>按天轮换</b>：班级值日这类，每个工作日轮到下一组。<b>固定分工</b>：宿舍值日、清洁区值日这类——宿舍和区域是固定的、成员也是固定的，每天都是这些组，不轮换。两类都可以勾「周末不安排」。</p>
        <div class="dtype-list">${blocks || '<p class="hint">还没有值日类型，先在下面添加一个。</p>'}</div>
        <div class="btn-row">
          <button class="add-row" data-act="dtype-add">+ 添加值日类型</button>
          <button class="btn ghost" data-act="dtype-preset" data-name="宿舍值日">+ 宿舍值日</button>
          <button class="btn ghost" data-act="dtype-preset" data-name="清洁区值日">+ 清洁区值日</button>
        </div>
      </div>`;
    }
  },

  /* ---------------- 通知 ---------------- */
  notices: {
    t: '通知公告',
    s: '显示在看板底部的班级通知',
    render() {
      const list = (cfg.notices || []).map((n, i) => `
        <tr>
          <td><input type="text" data-b="notices.${i}.text" value="${esc(n.text)}" placeholder="通知内容"></td>
          <td class="tight" style="text-align:center;padding-right:8px">
            <input type="checkbox" data-b="notices.${i}.pinned" data-bool="1"${n.pinned ? ' checked' : ''} style="width:14px">
          </td>
          <td class="tight"><button class="icon-btn danger" data-act="notice-del" data-i="${i}" title="删除">×</button></td>
        </tr>`).join('');

      return `
      <div class="card">
        <h2>通知列表</h2>
        <p class="hint">勾选「置顶」的通知会排在前面并高亮显示。</p>
        <div class="tbscroll"><table class="tbl">
          <thead><tr><th>内容</th><th style="width:56px;text-align:center">置顶</th><th></th></tr></thead>
          <tbody>${list}</tbody>
        </table></div>
        <button class="add-row" data-act="notice-add">+ 添加通知</button>
      </div>`;
    }
  },

  /* ---------------- 特殊日期 ---------------- */
  special: {
    t: '特殊日期',
    s: '考试、运动会等需要提示的日子',
    render() {
      const keys = Object.keys(cfg.specialDays || {}).sort();
      const rows = keys.map((k) => `
        <tr>
          <td class="tight"><input type="date" data-special-key="${esc(k)}" value="${esc(k)}" style="width:150px"></td>
          <td><input type="text" data-b="specialDays.${k}" value="${esc(cfg.specialDays[k])}" placeholder="例如：期中考试 · 第 1 天"></td>
          <td class="tight"><button class="icon-btn danger" data-act="special-del" data-k="${esc(k)}" title="删除">×</button></td>
        </tr>`).join('');

      return `
      <div class="card">
        <h2>特殊日期提示</h2>
        <p class="hint">到了这天，看板顶部会出现一条琥珀色提示条，例如「校运动会」。</p>
        <div class="tbscroll"><table class="tbl">
          <thead><tr><th>日期</th><th>提示文字</th><th></th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        <button class="add-row" data-act="special-add">+ 添加日期</button>
      </div>`;
    }
  },

  /* ---------------- 外观 ---------------- */
  look: {
    t: '外观与行为',
    s: '显示方式、配色、板块与桌面图标',
    render() {
      const a = cfg.appearance || {};
      ensureModuleOrder();
      const disp = displayOf(a);              // wallpaper | full | column
      const isColumn = disp === 'column';
      const isWindow = disp !== 'wallpaper';
      const hasImg = !!a.wallpaperImage;
      const canCustom = !!(window.deskboard && typeof window.deskboard.saveWallpaper === 'function');
      const canAutoStart = !!(window.deskboard && typeof window.deskboard.setAutoStart === 'function');
      const fs = Number(a.fontScale) || 1;
      // 兼容旧配置里的 light / dark
      const themeId = a.theme === 'light' ? 'ivory' : a.theme === 'dark' ? 'graphite' : a.theme;
      const alpha = (a.wallpaperAlpha === undefined || a.wallpaperAlpha === null) ? 45 : Number(a.wallpaperAlpha);
      const cardAlpha = (a.cardAlpha === undefined || a.cardAlpha === null || a.cardAlpha === '') ? 100 : Math.max(0, Math.min(100, Number(a.cardAlpha) || 0));

      // 背景图候选：内置模板 + （若有）自定义图片
      const presets = WALLPAPER_PRESETS.slice();
      if (canCustom) presets.push({ id: WALLPAPER_CUSTOM, name: '自定义图片' });
      else if (a.wallpaperImage === WALLPAPER_CUSTOM) presets.push({ id: WALLPAPER_CUSTOM, name: '自定义图片（本机）' });

      const allCoreHidden = ['courses', 'duty', 'notices'].every((k) => !!(a.moduleHidden || {})[k]);

      // 倒计时：跟桌面端同一套算法（今年的日子过了就按明年算）
      const cd = Object.assign({ enabled: true, title: '距离中考仅有', month: 6, day: 24, unit: '天' }, cfg.countdown || {});
      const cdDays = (() => {
        const m = parseInt(cd.month, 10), d = parseInt(cd.day, 10);
        if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null;
        const now = new Date();
        const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        let t = new Date(t0.getFullYear(), m - 1, d);
        if (t.getTime() < t0.getTime()) t = new Date(t0.getFullYear() + 1, m - 1, d);
        return Math.round((t.getTime() - t0.getTime()) / 86400000);
      })();

      const modRows = (a.moduleOrder || []).map((id, idx, arr) => `
        <div class="modrow${(a.moduleHidden || {})[id] ? ' is-off' : ''}">
          <b>${esc(moduleName(id))}</b>
          ${String(id).indexOf('cm:') === 0 ? '<span class="modtag">自定义</span>' : ''}
          <span class="grow"></span>
          <label class="chk"><input type="checkbox" data-b="appearance.moduleHidden.${esc(id)}" data-invert="1"${!(a.moduleHidden || {})[id] ? ' checked' : ''}> 显示</label>
          <button class="mv" data-act="mod-move" data-id="${esc(id)}" data-dir="-1"${idx === 0 ? ' disabled' : ''} title="上移">↑</button>
          <button class="mv" data-act="mod-move" data-id="${esc(id)}" data-dir="1"${idx === arr.length - 1 ? ' disabled' : ''} title="下移">↓</button>
        </div>`).join('');

      return `
      <div class="card">
        <h2>实时预览</h2>
        <p class="hint">下面是桌面看板的真实渲染（按 1920×1080 等比例缩小）。改了设置这里会跟着变，点「保存并应用」才同步到教室电脑。</p>
        <div class="pv-wrap" id="pvWrap"><iframe id="pv"${previewFrameAttrs()} scrolling="no" title="看板预览"></iframe></div>
        <div class="row-inline" style="margin-top:10px;gap:8px;flex-wrap:wrap">
          <button class="btn ghost sm" data-act="pv-refresh">刷新预览</button>
          <span class="hint" style="margin:0">当前显示方式：${esc(DISPLAY_TEXT[disp] || '')}</span>
        </div>
      </div>

      <div class="card">
        <h2>显示方式</h2>
        <p class="hint">${esc(DISPLAY_TIP[disp] || '')}</p>
        <div class="grid2">
          <div class="field">
            <label>显示方式</label>
            <select data-b="appearance.__display">
              <option value="wallpaper"${disp === 'wallpaper' ? ' selected' : ''}>整屏壁纸（推荐）</option>
              <option value="column"${disp === 'column' ? ' selected' : ''}>侧边栏（贴在屏幕一侧）</option>
            </select>
          </div>
          ${isColumn ? selectField('贴靠位置', 'appearance.side', a.side || 'right', [{ v: 'right', t: '屏幕右侧' }, { v: 'left', t: '屏幕左侧' }]) : ''}
          ${isColumn ? `<div class="field">
            <label>面板宽度：<b id="widthVal">${a.width || 560}</b> px</label>
            <input type="range" data-b="appearance.width" data-num="1" data-out="widthVal" min="360" max="900" step="20" value="${a.width || 560}">
            <small>拖动调整，松手后自动保存。</small>
          </div>` : ''}
        </div>
        ${!isColumn ? '<p class="hint" style="margin:10px 0 0 0">「贴靠位置」和「面板宽度」只在侧边栏模式下有效。</p>' : ''}
      </div>

      <div class="card">
        <h2>桌面背景图</h2>
        <p class="hint">选一张图片垫在内容下面，主题色会变成半透明罩层：既看得出图片，又不影响课程/值日/通知的清晰度。点一下立刻套用。</p>
        <div class="bgthumbs">
          ${presets.map((p) => `
            <button class="bgthumb${(a.wallpaperImage || '') === p.id ? ' on' : ''}"
              data-act="bg-set" data-id="${p.id}" type="button" title="${p.name}">
              ${p.id ? `<span class="pic" style="background-image:url('${bgThumbSrc(p.id)}')"></span>` : '<span class="pic pic-none"><i>无</i></span>'}
              <b>${p.name}</b>
            </button>`).join('')}
        </div>
        ${canCustom ? `
        <div class="row-inline" style="margin-top:10px;gap:8px;flex-wrap:wrap">
          <button class="btn ghost sm" data-act="wp-pick">从这台电脑选一张图片…</button>
          ${a.wallpaperImage === WALLPAPER_CUSTOM ? '<button class="btn ghost sm" data-act="wp-clear">删除这张自定义图片</button>' : ''}
        </div>
        <p class="hint" style="margin:8px 0 0 0">建议用横版、构图简单的图（1920×1080 左右最好）；选好后会一直保存在这台电脑上。</p>` : ''}
        ${hasImg ? `
        <div class="field" style="margin-top:14px">
          <label>背景图浓度：<b id="wpAlphaOut">${alpha}%</b>（越高照片越清楚，越低越接近纯色主题）</label>
          <input type="range" min="0" max="100" step="5" data-b="appearance.wallpaperAlpha" data-num="1"
            value="${alpha}" style="width:100%">
          <small>拖动调整，松手后自动保存。文字始终优先保证清晰。</small>
        </div>` : ''}
        <div class="field" style="margin-top:14px">
          <label>面板透明度：<b>${cardAlpha}%</b>（越低面板越通透，越高面板越实）</label>
          <input type="range" min="0" max="100" step="5" data-b="appearance.cardAlpha" data-num="1"
            value="${cardAlpha}" style="width:100%">
          <small>0% = 课程/值日等面板几乎全透明（文字直接浮在壁纸上），100% = 面板最实、文字最清楚。建议 30~70。</small>
        </div>
      </div>

      <div class="card">
        <h2>看板模板</h2>
        <p class="hint">两套排版风格随你挑：点一下立刻套用，预览和教室看板会一起切换，课程表、值日、通知等数据两套模板通用。</p>
        <div class="themes">
          <button class="theme${(a.boardTemplate || 'compact') !== 'classic' ? ' on' : ''}"
            data-act="tpl" data-id="compact" type="button" title="紧凑版（推荐）">
            <span class="sw"><i style="background:#2f6d8f"></i><i style="background:#e8b04b"></i></span>
            <b>紧凑版 · 新</b>
          </button>
          <button class="theme${a.boardTemplate === 'classic' ? ' on' : ''}"
            data-act="tpl" data-id="classic" type="button" title="经典版（1.3.7 原版排版）">
            <span class="sw"><i style="background:#8aa3b8"></i><i style="background:#c8b89a"></i></span>
            <b>经典版 · 1.3.7</b>
          </button>
        </div>
        <p class="hint" style="margin:8px 0 0 0">
          <b>紧凑版</b>：顶部班级/日期融入课程卡片、卡片贴合内容不拉伸、板块分列更紧凑。<br>
          <b>经典版</b>：1.3.7 的原版排版——顶部横条、明日课程跟在今日课程下方、值日/通知拉开排布。看板字号与文字颜色两套通用。
        </p>
      </div>

      <div class="card">
        <h2>配色主题</h2>
        <p class="hint">点一下立刻套用，强调色会自动跟着换成这个主题的推荐色，之后还能单独微调。</p>
        <div class="themes">
          ${THEME_LIST.map((t) => `
            <button class="theme${themeId === t.id ? ' on' : ''}"
              data-act="theme" data-id="${t.id}" type="button" title="${t.name}">
              <span class="sw" data-t="${t.id}"><i></i><i></i></span>
              <b>${t.name}</b>
            </button>`).join('')}
        </div>

        <div class="grid2" style="margin-top:16px">
          ${selectField('字体', 'appearance.font', a.font || 'hei', [
            { v: 'hei', t: '微软雅黑 · 现代清晰' },
            { v: 'song', t: '宋体 · 书卷气' },
            { v: 'kai', t: '楷体 · 手写感' },
            { v: 'yuan', t: '幼圆 · 圆润亲和' }
          ])}
          ${selectField('信息密度', 'appearance.density', a.density, [{ v: 'compact', t: '紧凑' }, { v: 'normal', t: '标准' }, { v: 'comfy', t: '宽松' }])}
          <div class="field"><label>强调色</label>
            <input type="color" data-b="appearance.accent" value="${esc(a.accent || '#2f6d8f')}"></div>
          <div class="field" style="grid-column:1/-1">
            <label>看板字号：<b id="fsOut">${Math.round(fs * 100)}%</b>（100% 为标准，最大 160%）</label>
            <input type="range" min="0.8" max="1.6" step="0.05" data-b="appearance.fontScale" data-num="1"
              value="${fs}" style="width:100%">
            <small>拖动调整，松手后自动保存；内容放不下时看板会自动微调，不会被裁掉。</small>
          </div>
          <div class="field" style="grid-column:1/-1">
            <label>看板文字颜色</label>
            <div class="tcolors">
              <button class="tcolor${!a.textColor ? ' on' : ''}" data-act="textcolor" data-c=""
                type="button" title="跟随主题的墨色">跟随主题</button>
              ${TEXT_COLOR_PRESETS.map((p) => `
                <button class="tcolor${a.textColor === p.c ? ' on' : ''}" data-act="textcolor" data-c="${p.c}"
                  type="button" title="${p.name}" style="--sw:${p.c}"><i></i>${p.name}</button>`).join('')}
              <span class="tcolor-custom">自定义
                <input type="color" data-b="appearance.textColor" value="${esc(a.textColor || '#18212a')}">
              </span>
            </div>
            <small>改的是看板正文文字颜色；时间、标签等辅助文字会自动按深浅搭配，保持层次分明。深色主题建议配浅色。</small>
          </div>
          <div class="field" style="grid-column:1/-1">
            <label>各板块文字颜色（可选：单独给某个板块配色）</label>
            <div class="tcolors">
              ${[['courses', '今日课程'], ['preview', '明日课程'], ['duty', '值日'], ['notices', '通知'], ['custom', '公告/自定义']].map(([k, nm]) => `
                <span class="tcolor-custom">${nm}
                  <input type="color" data-b="appearance.secInk.${k}" value="${esc(((a.secInk || {})[k]) || '#18212a')}">
                </span>`).join('')}
              <button class="tcolor" data-act="secink-clear" type="button">全部跟随主题</button>
            </div>
            <small>每个板块的正文可以单独选色；没单独设的跟随上面的统一文字色。</small>
          </div>
        </div>
      </div>

      <div class="card">
        <h2>板块布局</h2>
        <p class="hint">勾选「显示」= 出现在看板上；用 ↑↓ 调整先后顺序（自定义板块也在这里一起排）。排位规则：前一半板块排左列、后一半排右列（三列时按顺序均分成三段），想让哪个板块换列，调整它的顺序就行。「今日课程 / 今日值日 / 班级通知」不能同时隐藏，看板至少要留一块内容。</p>
        <div class="modlist">${modRows}</div>
        ${allCoreHidden ? '<p class="hint" style="margin:10px 0 0 0;color:#97392c">三个内置板块不能同时隐藏 —— 看板会自动保留「今日课程」，否则桌面会一片空白。</p>' : ''}
      </div>

      <div class="card">
        <h2>倒计时</h2>
        <p class="hint">看板上「距离中考仅有 N 天」那一块。天数按下面填的日期每天自动算，跨年也自动（今年的日子过了就按下一年算），所以每年不用改。想倒数别的日子（中考、会考、运动会……）直接改文案和日期就行。</p>
        <div class="row-inline" style="gap:16px;flex-wrap:wrap;align-items:center">
          <label class="chk"><input type="checkbox" data-b="countdown.enabled"${cd.enabled !== false ? ' checked' : ''}> 显示这块倒计时</label>
          <span class="hint" style="margin:0">${
            cdDays === null ? '日期填得不对，看板上不会显示'
              : cdDays === 0 ? '今天就是截止日' : `现在显示：${esc(cd.title)} ${cdDays} ${esc(cd.unit)}`
          }</span>
        </div>
        <div class="row-inline" style="gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px">
          <input type="text" data-b="countdown.title" value="${esc(cd.title)}" placeholder="距离中考仅有"
            style="min-width:210px" maxlength="20">
          <span class="hint" style="margin:0">截止</span>
          <input type="number" data-b="countdown.month" data-num="1" value="${esc(String(cd.month))}" min="1" max="12"
            style="width:64px;text-align:center" title="月">
          <span class="hint" style="margin:0">月</span>
          <input type="number" data-b="countdown.day" data-num="1" value="${esc(String(cd.day))}" min="1" max="31"
            style="width:64px;text-align:center" title="日">
          <span class="hint" style="margin:0">日 · 单位</span>
          <input type="text" data-b="countdown.unit" value="${esc(cd.unit)}" style="width:56px;text-align:center" maxlength="2">
        </div>
      </div>

      <div class="card">
        <h2>自定义板块</h2>
        <p class="hint">想加什么就加什么（如「今日提示」「生日祝福」）：填标题和内容（一行一条）。加好后在上面「板块布局」里决定它排在哪、要不要显示。</p>
        <div>${(cfg.customModules || []).map((m, i) => `
          <div class="cmod">
            <div class="row1">
              <input type="text" data-b="customModules.${i}.title" value="${esc(m.title)}" placeholder="板块标题（如：今日提示）">
              <button class="icon-btn danger" data-act="cmod-del" data-i="${i}" title="删除此板块">×</button>
            </div>
            <textarea data-b="customModules.${i}.text" rows="3" placeholder="一行一条内容"
              style="width:100%;box-sizing:border-box;font-size:13px;padding:7px 9px;border:1px solid var(--line);border-radius:7px;background:var(--bg);color:var(--ink);font-family:inherit;resize:vertical">${esc(m.text)}</textarea>
          </div>`).join('') || '<p class="hint">还没有自定义板块。</p>'}
        </div>
        <button class="add-row" data-act="cmod-add">+ 添加自定义板块</button>
      </div>

      <div class="card">
        <h2>桌面图标</h2>
        <p class="hint">${isWindow
          ? '侧边栏贴在左侧时，看板会自动往右挪，避免压住桌面图标。'
          : '看板会读取桌面图标实际摆放的位置，把内容排到图标之间最宽的一条空白带上，图标区留空不压字。'}</p>
        <div class="row-inline" style="gap:22px;flex-wrap:wrap">
          <label class="chk"><input type="checkbox" data-b="appearance.avoidIcons" data-bool="1"${a.avoidIcons !== false ? ' checked' : ''}> 自动避开桌面图标</label>
        </div>
        <div class="kv" style="margin-top:12px">
          <b>识别到图标</b><span>${iconSummary(disp)}</span>
        </div>
        ${!isWindow ? `
        <p class="hint" style="margin:8px 0 0 0">图标太多铺满一屏时，自动避让没有空地可用。可以把图标一次性整理到屏幕左侧，看板就能用上右侧整片区域；随时可以一键还原。</p>
        <div class="row-inline" style="gap:10px;margin-top:10px;flex-wrap:wrap">
          <button class="btn ghost" data-act="icons-arrange">把桌面图标整理到左侧</button>
          <button class="btn ghost" data-act="icons-restore">还原图标位置</button>
        </div>
        <p class="hint" style="margin:8px 0 0 0">整理前会自动备份图标当前位置；「还原图标位置」恢复到整理前的样子。</p>` : ''}
      </div>

      <div class="card">
        <h2>行为</h2>
        <div class="row-inline" style="gap:22px;flex-wrap:wrap">
          ${isWindow
            ? `<label class="chk"><input type="checkbox" data-b="appearance.clickThrough" data-bool="1"${a.clickThrough ? ' checked' : ''}> 鼠标穿透（点面板等于点桌面）</label>`
            : '<span class="hint" style="margin:0">整屏壁纸模式下没有窗口，鼠标本来就穿透到桌面（「鼠标穿透」只在窗口模式下才有意义）。</span>'}
          ${canAutoStart ? `<label class="chk"><input type="checkbox" id="chkAutoStart"${INFO.autoStart !== false ? ' checked' : ''}> 开机自动启动</label>` : ''}
        </div>
        <p class="hint" style="margin:10px 0 0 0">看板本身不能点（所有修改都在这个网页里完成）。开着「鼠标穿透」，桌面右键菜单和图标都能正常用。</p>
      </div>

      <div class="card">
        <h2>桌面状态</h2>
        <div class="kv">
          <b>挂载模式</b><span>${disp === 'wallpaper'
            ? '整屏壁纸（桌面上没有窗口，图标完全不受影响）'
            : INFO.embedMode === 'wallpaper' ? '桌面底层（图标之下，最理想）'
            : INFO.embedMode === 'overlay' ? '桌面浮层（会盖住图标）'
            : INFO.embedOk === false ? '未挂载（当前为普通窗口）' : '正在挂载…'}</span>
          <b>控制台地址</b><span>${esc(INFO.webUrl || location.origin)}</span>
        </div>
        <div class="row-inline" style="margin-top:12px;gap:8px;flex-wrap:wrap">
          <button class="btn ghost" data-act="refresh-icons">重新识别图标并贴合</button>
          <button class="btn ghost" data-act="open-folder">打开数据文件夹</button>
        </div>
        <p class="hint" style="margin:10px 0 0 0">
          挪动过桌面图标之后点上面这个按钮，看板会立刻重新排版到新的空白区。
        </p>
      </div>`;
    }
  },

  /* ---------------- 考试模式 ---------------- */
  exam: {
    t: '考试模式',
    s: '设置考试计时器，发布后教室电脑会弹出计时器网页',
    render() {
      const ex = cfg.exam || {};
      // 考试计时器页面与本页同源同目录；本地单文件(file://)打开时退回线上地址
      let src = 'https://wscls.cn/kaoshijishiqi.html';
      try {
        if (location.protocol !== 'file:') {
          src = new URL('kaoshijishiqi.html', document.baseURI || location.href).href;
        }
      } catch (e) { /* ignore */ }

      const st = ex.enabled
        ? `<b>已发布</b><span>${esc(ex.subject || '')}　${esc(ex.start || '')} - ${esc(ex.end || '')}${ex.school ? '　·　' + esc(ex.school) : ''}　·　电脑已弹出计时器</span>`
        : '<b>未发布</b><span>电脑桌面显示常规看板内容</span>';

      return `
      <div class="card">
        <h2>考试计时器设置</h2>
        <p class="hint">下面就是「考试计时器」本身：点它里面的「设置」配置学校、科目、开始时间与时长（或结束时间），确定后回到这里点「发布」。</p>
        <div style="width:100%;height:540px;border:1px solid var(--line);border-radius:10px;overflow:hidden;margin-top:10px">
          <iframe id="examFrame" src="${esc(src)}" title="考试计时器" style="width:100%;height:100%;border:0;display:block"></iframe>
        </div>
      </div>

      <div class="card">
        <h2>发布到电脑</h2>
        <p class="hint">点「发布」后，教室电脑会弹出一个始终置顶的考试计时器窗口，按上面设好的学校、科目与时间倒计时；桌面看板不受影响。点「结束考试」即可关闭它。</p>
        <div class="kv">${st}</div>
        <div class="row-inline" style="margin-top:14px;gap:10px;flex-wrap:wrap">
          <button class="btn" data-act="exam-publish">发布到电脑</button>
          <button class="btn ghost" data-act="exam-stop">结束考试（关闭计时器）</button>
        </div>
      </div>`;
    }
  },

  /* ---------------- 传输网址 ---------------- */
  transfer: {
    t: '传输网址',
    s: '粘贴网址发到教室电脑，用默认浏览器打开',
    render() {
      // 网页版（远程控制端）没有 INFO.sync 字段，这时就不显示状态条，免得误报"未连接"
      const sync = (INFO && INFO.sync) || null;
      const statusHtml = sync
        ? `<div class="kv" style="margin-bottom:12px">${sync.connected
          ? '<b>已连接</b><span>教室电脑在线，可以直接发送</span>'
          : '<b>未连接</b><span>先在右上角连上教室电脑的连接码，再发送</span>'}</div>`
        : '';
      // 电脑端版本：低于 1.2.15 的程序没有"打开网址"这个能力，这里直接点出来
      const pcVer = String((INFO && INFO.version) || '');
      const verNum = (v) => String(v || '').split('.').map((x) => parseInt(x, 10) || 0);
      const verLt = (a, b) => {
        const A = verNum(a), B = verNum(b);
        for (let i = 0; i < Math.max(A.length, B.length); i++) {
          const x = A[i] || 0, y = B[i] || 0;
          if (x !== y) return x < y;
        }
        return false;
      };
      const tooOld = pcVer && verLt(pcVer, '1.2.15');
      const verHtml = pcVer
        ? `<div class="kv" style="margin-bottom:12px">${tooOld
          ? `<b style="color:var(--danger)">电脑端 v${esc(pcVer)} 太旧</b><span>这个版本还没有「打开网址」功能，请把教室电脑的 DeskBoard 升到 1.2.15 以上（装完记得退出旧程序再重开）</span>`
          : `<b>电脑端 v${esc(pcVer)}</b><span>支持打开网址</span>`}</div>`
        : '';
      return `
      <div class="card">
        <h2>发送网址到教室电脑</h2>
        <p class="hint">把要在教室电脑上打开的网址粘贴到下面，点「发送到电脑端」，那台电脑就会用默认浏览器打开它（和考试计时器一样走连接码通道）。</p>
        ${statusHtml}${verHtml}
        <div class="field">
          <label>网址</label>
          <input type="text" id="urlToSend" placeholder="https://example.com/..." spellcheck="false" autocomplete="off">
        </div>
        <div class="row-inline" style="margin-top:12px;gap:10px;flex-wrap:wrap">
          <button class="btn" data-act="url-send">发送到电脑端</button>
          <button class="btn ghost" data-act="url-paste">读取剪贴板</button>
        </div>
      </div>

      <div class="card">
        <h2>说明</h2>
        <p class="hint">· 只支持 http / https 网址，直接粘「www.xxx.com」这种也行，会自动补 https://<br>
        · 电脑端会弹到前台用默认浏览器打开，投屏/电子白板场景下很方便<br>
        · 需要电脑装 1.2.15 及以上版本的 DeskBoard，旧版本会提示「本机版本不支持打开网址」</p>
      </div>`;
    }
  }
};

/* ==========================================================================
   渲染
   ========================================================================== */

let renderSeq = 0;

function render() {
  let conf = TABS[tab];
  if (!conf) { tab = 'basic'; conf = TABS[tab]; }   // 分栏被删掉后，旧的深链不再报错
  // 同一个分栏里重绘（改了个设置、点了个按钮）要保住滚动位置，
  // 否则每改一项就被弹回顶部，调外观时根本没法连续操作
  const keepScroll = (lastTab === tab) ? ($('pane').scrollTop || 0) : 0;
  // 焦点保持：重绘会销毁正在输入的输入框，先把焦点元素和光标位置记下来，绘完还原
  const paneEl = $('pane');
  const ae0 = document.activeElement;
  let focusSel = '', focusPos = 0, focusIsText = false;
  if (lastTab === tab && ae0 && paneEl.contains(ae0)) {
    const k = ae0.getAttribute('data-b') || (ae0.id ? '#' + ae0.id : '');
    if (k) {
      focusSel = k;
      focusIsText = /^(INPUT|TEXTAREA)$/.test(ae0.tagName);
      try { if (focusIsText) focusPos = ae0.selectionStart || 0; } catch (e) { /* ignore */ }
    }
  }
  // 预览 iframe 留下来复用：每改一项设置都重建一个 iframe 会整块闪一下
  const oldPv = $('pv');
  if (oldPv) { pvEl = oldPv; oldPv.remove(); }
  $('ttl').textContent = conf.t;
  // 副标题后面带上控制台版本号：更新后一眼就能确认浏览器拿到的是不是新版
  $('sub').textContent = conf.s + (window.__DB_VER ? ('　·　控制台 v' + window.__DB_VER) : '');
  paneEl.innerHTML = conf.render();
  paneEl.scrollTop = keepScroll;
  // 还原焦点和光标（preventScroll 避免聚焦时又把页面滚走）
  if (focusSel) {
    const fel = focusSel.startsWith('#') ? $(focusSel.slice(1)) : paneEl.querySelector('[data-b="' + focusSel + '"]');
    if (fel) {
      try { fel.focus({ preventScroll: true }); } catch (e) { try { fel.focus(); } catch (e2) { /* ignore */ } }
      if (focusIsText && fel.setSelectionRange) { try { fel.setSelectionRange(focusPos, focusPos); } catch (e) { /* ignore */ } }
    }
  }
  // 滚动锁定：重绘后的几百毫秒里，异步内容（预览重挂、图标/背景图加载、
  // 教室端配置回推）可能改变内容高度把页面顶走。
  // 这里逐帧把滚动位置按回去；用户一旦手动滚动立即让位，绝不和用户抢。
  (function lockScroll() {
    const seq = ++renderSeq;
    const deadline = Date.now() + 700;
    let userTook = false;
    const giveUp = () => { userTook = true; };
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((ev) => {
      paneEl.addEventListener(ev, giveUp, { once: true, passive: true, capture: true });
    });
    const step = () => {
      if (userTook || seq !== renderSeq || Date.now() > deadline) return;
      if (Math.abs(paneEl.scrollTop - keepScroll) > 1) paneEl.scrollTop = keepScroll;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  })();
  lastTab = tab;
  if (pvEl) {
    const fresh = $('pv');
    if (fresh && fresh !== pvEl) fresh.replaceWith(pvEl);
  }

  document.querySelectorAll('.nav-i').forEach((b) => {
    b.classList.toggle('is-on', b.dataset.tab === tab);
  });

  const cw = $('chkWeekend');
  if (cw) cw.addEventListener('change', (e) => { showWeekend = e.target.checked; render(); });

  // 课程表：节数下拉（change 事件，兼容手机浏览器）
  const tp = $('ttgPeriods');
  if (tp) tp.addEventListener('change', () => {
    const n = Number(tp.value);
    if (!n || n === classBell().length) return;
    setPeriodCount(n);
    markDirty();
    render();
    toast('已调整为 ' + classBell().length + ' 节课');
  });

  mountPreview();
}

/* 预览：把 1920×1080 的看板等比缩放进卡片 */
function mountPreview() {
  const wrap = $('pvWrap');
  const frame = $('pv');
  if (!wrap || !frame) return;

  // 预览刚创建/重建：等它加载完，把当前（可能还没保存的）配置推过去
  // （iframe 是复用的，监听器只能挂一次，否则每渲染一次就多一份）
  if (!frame.dataset.dbMounted) {
    frame.dataset.dbMounted = '1';
    frame.addEventListener('load', () => { updatePreview(); setTimeout(updatePreview, 260); });
  }
  setTimeout(updatePreview, 320);

  const fit = () => {
    const availW = wrap.clientWidth || 900;
    const maxH = 420;                                  // 预览最高 420px，别把下面的设置顶出屏幕
    const s = Math.min(availW / 1920, maxH / 1080);
    frame.style.transform = `scale(${s})`;
    frame.style.left = Math.max(0, (availW - 1920 * s) / 2) + 'px';
    wrap.style.height = Math.round(1080 * s) + 'px';
  };
  fit();

  if (previewRO) { try { previewRO.disconnect(); } catch (e) { /* ignore */ } }
  if (window.ResizeObserver) {
    previewRO = new ResizeObserver(fit);
    previewRO.observe(wrap);
  } else {
    window.addEventListener('resize', fit);
  }
}

let previewTimer = null;
function updatePreview() {
  const f = document.getElementById('pv');
  if (!f || !f.contentWindow || !cfg) return;
  try { f.contentWindow.postMessage({ type: 'db:cfg', config: cfg }, '*'); } catch (e) { /* ignore */ }
}

function markDirty() {
  dirty = true;
  const d = $('dirty');
  d.textContent = '有未保存的修改';
  d.classList.add('is-dirty');
  clearTimeout(previewTimer);
  previewTimer = setTimeout(updatePreview, 120);
}

function clearDirty() {
  dirty = false;
  const d = $('dirty');
  d.textContent = '已保存';
  d.classList.remove('is-dirty');
}

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('on'), 1900);
}

/* ==========================================================================
   事件
   ========================================================================== */

function bindEvents() {
  $('nav').addEventListener('click', (e) => {
    const b = e.target.closest('.nav-i');
    if (!b) return;
    tab = b.dataset.tab;
    render();
  });

  $('btnSave').addEventListener('click', save);
  $('btnReset').addEventListener('click', reset);

  const pane = $('pane');

  pane.addEventListener('input', onInput);
  pane.addEventListener('change', onChange);

  pane.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    const i = b.dataset.i !== undefined ? Number(b.dataset.i) : -1;

    if (act === 'dtype-add' || act === 'dtype-preset') {
      const preset = act === 'dtype-preset' ? (b.dataset.name || '') : '';
      (cfg.dutyTypes = cfg.dutyTypes || []).push(newDutyType(preset));
      markDirty(); render(); return;
    }
    if (act === 'dtype-del') {
      const t = (cfg.dutyTypes || [])[i];
      if (!t) return;
      if (!window.confirm('删除值日类型「' + (t.name || '未命名') + '」？该类型下的分组和临时指定会一并删除。')) return;
      (cfg.dutyTypes || []).splice(i, 1);
      if (t.id && cfg.dutyOverrides) delete cfg.dutyOverrides[t.id];
      markDirty(); render(); return;
    }
    if (act === 'group-add') {
      const ti = b.dataset.ti !== undefined ? Number(b.dataset.ti) : 0;
      const t = (cfg.dutyTypes = cfg.dutyTypes || [])[ti];
      if (!t) return;
      t.groups = t.groups || [];
      t.groups.push({ name: nextGroupName(t), members: [] });
      markDirty(); render(); return;
    }
    if (act === 'group-add-many') {
      const ti = b.dataset.ti !== undefined ? Number(b.dataset.ti) : 0;
      const t = (cfg.dutyTypes = cfg.dutyTypes || [])[ti];
      if (!t) return;
      t.groups = t.groups || [];
      const n = Math.max(1, Math.min(12, Number(b.dataset.n) || 5));
      for (let k = 0; k < n; k++) t.groups.push({ name: nextGroupName(t), members: [] });
      markDirty(); render(); return;
    }
    if (act === 'group-move') {
      const ti = b.dataset.ti !== undefined ? Number(b.dataset.ti) : 0;
      const t = (cfg.dutyTypes || [])[ti];
      if (!t || !Array.isArray(t.groups)) return;
      const to = i + (Number(b.dataset.dir) || 0);
      if (to < 0 || to >= t.groups.length) return;
      const tmp = t.groups[i];
      t.groups[i] = t.groups[to];
      t.groups[to] = tmp;
      markDirty(); render(); return;
    }
    if (act === 'group-del') {
      const ti = b.dataset.ti !== undefined ? Number(b.dataset.ti) : 0;
      const t = (cfg.dutyTypes || [])[ti];
      if (!t) return;
      (t.groups || []).splice(i, 1);
      markDirty(); render(); return;
    }
    // 宿舍：在某个宿舍下面加/删「内部轮值小组」
    // 值日名单：下载模板 / 上传导入
    if (act === 'duty-tpl') {
      const ti2 = Number(b.dataset.ti) || 0;
      downloadDutyTemplate((cfg.dutyTypes || [])[ti2]);
      return;
    }
    if (act === 'duty-imp') {
      const ti2 = Number(b.dataset.ti) || 0;
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.xlsx,.csv,.txt';
      inp.onchange = async () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        try { await importDutyFile(ti2, f); }
        catch (e) { toast('读取失败：' + (e && e.message ? e.message : e)); }
      };
      inp.click();
      return;
    }
    // 「今天从第 N 组开始」：把今天设为起始日，并把起始组记下来
    if (act === 'duty-anchor') {
      const ti2 = Number(b.dataset.ti) || 0;
      const t2 = (cfg.dutyTypes || [])[ti2];
      if (!t2) return;
      const sel = document.querySelector('select[data-tg="' + ti2 + '"]');
      const v = Math.max(1, Number(sel && sel.value) || 1);
      const d = new Date();
      const p2 = (n) => String(n).padStart(2, '0');
      t2.startDate = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
      t2.startGroup = v;
      markDirty();
      render();
      toast('已设置：从今天起从第 ' + v + ' 组开始轮流，点「保存并应用」生效');
      return;
    }
    if (act === 'duty-clear') {
      const ti2 = Number(b.dataset.ti) || 0;
      const t2 = (cfg.dutyTypes || [])[ti2];
      if (!t2) return;
      if (!window.confirm('清空「' + (t2.name || '值日') + '」的全部 ' + (t2.groups || []).length
        + ' 组？清空后可以用「上传名单」重新导入。')) return;
      t2.groups = [];
      markDirty(); render();
      toast('已清空，可以重新上传名单');
      return;
    }
    if (act === 'sub-add') {
      const ti = Number(b.dataset.ti) || 0;
      const gi = Number(b.dataset.gi) || 0;
      const t = (cfg.dutyTypes || [])[ti];
      const g = t && (t.groups || [])[gi];
      if (!g) return;
      g.subs = g.subs || [];
      g.subs.push({ name: nextGroupName({ groups: g.subs }), members: [] });
      markDirty(); render(); return;
    }
    if (act === 'sub-del') {
      const ti = Number(b.dataset.ti) || 0;
      const gi = Number(b.dataset.gi) || 0;
      const si = Number(b.dataset.si) || 0;
      const t = (cfg.dutyTypes || [])[ti];
      const g = t && (t.groups || [])[gi];
      if (!g || !Array.isArray(g.subs)) return;
      g.subs.splice(si, 1);
      markDirty(); render(); return;
    }

    if (act === 'notice-add') {
      (cfg.notices = cfg.notices || []).push({ text: '', pinned: false });
      markDirty(); render(); return;
    }
    if (act === 'notice-del') { cfg.notices.splice(i, 1); markDirty(); render(); return; }

    if (act === 'special-add') {
      const d = new Date();
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      cfg.specialDays = cfg.specialDays || {};
      if (!cfg.specialDays[k]) cfg.specialDays[k] = '';
      markDirty(); render(); return;
    }
    if (act === 'special-del') { delete cfg.specialDays[b.dataset.k]; markDirty(); render(); return; }

    if (act === 'ov-add') {
      const ti = b.dataset.ti !== undefined ? Number(b.dataset.ti) : 0;
      const t = (cfg.dutyTypes = cfg.dutyTypes || [])[ti];
      if (!t) return;
      const d = new Date();
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      cfg.dutyOverrides = cfg.dutyOverrides || {};
      const byType = cfg.dutyOverrides[t.id] = cfg.dutyOverrides[t.id] || {};
      if (!byType[k]) byType[k] = [];
      markDirty(); render(); return;
    }
    if (act === 'ov-del') {
      const ti = b.dataset.ti !== undefined ? Number(b.dataset.ti) : 0;
      const t = (cfg.dutyTypes || [])[ti];
      if (!t) return;
      const byType = (cfg.dutyOverrides || {})[t.id] || {};
      delete byType[b.dataset.k];
      markDirty(); render(); return;
    }

    if (act === 'bg-set') {
      cfg.appearance.wallpaperImage = b.dataset.id || '';
      markDirty(); render();
      // 「点一下立刻套用」：立刻下发到桌面，不必等手动保存
      try { await save(); } catch (e) { /* 保存失败时仍保留未保存状态 */ }
      return;
    }
    if (act === 'pv-refresh') {
      const f = $('pv');
      if (f) { try { f.contentWindow.location.reload(); } catch (e) { mountPreview(); } }
      setTimeout(updatePreview, 400);
      toast('预览已刷新');
      return;
    }
    if (act === 'wp-pick') { pickCustomWallpaper(); return; }
    if (act === 'wp-clear') {
      if (!window.confirm('删除这台电脑上保存的自定义背景图？')) return;
      const r = await window.deskboard.clearWallpaper();
      if (r && r.ok) {
        if (r.config) cfg = r.config;
        if (r.info) INFO = r.info;
        clearDirty();
        render();
        toast('已删除自定义背景图');
      } else {
        toast((r && r.err) || '删除失败');
      }
      return;
    }
    if (act === 'icons-arrange' || act === 'icons-restore') {
      const btn = b;
      const doing = act === 'icons-arrange' ? '整理中…' : '还原中…';
      btn.disabled = true;
      const old = btn.textContent;
      btn.textContent = doing;
      try {
        const r = act === 'icons-arrange'
          ? await window.deskboard.arrangeIcons()
          : await window.deskboard.restoreIcons();
        if (r && r.ok) {
          toast(act === 'icons-arrange'
            ? ('已把 ' + (r.arranged || 0) + ' 个图标整理到左侧，桌面看板已重新排布')
            : '已还原图标位置');
        } else {
          toast((r && r.err) || '操作失败');
        }
      } catch (e) {
        toast('操作失败：' + (e.message || e));
      }
      btn.disabled = false;
      btn.textContent = old;
      render();
      return;
    }
    if (act === 'mod-move') {
      const id = b.dataset.id;
      const dir = Number(b.dataset.dir) || 0;
      const order = (cfg.appearance.moduleOrder = cfg.appearance.moduleOrder || ['courses', 'preview', 'duty', 'notices']).slice();
      const i = order.indexOf(id);
      const j = i + dir;
      if (i >= 0 && j >= 0 && j < order.length) {
        order.splice(j, 0, order.splice(i, 1)[0]);
        markDirty(); render();
      }
      return;
    }
    if (act === 'cmod-add') {
      (cfg.customModules = cfg.customModules || []).push({
        id: 'cm' + Date.now().toString(36),
        title: '',
        text: ''
      });
      markDirty(); render(); return;
    }
    if (act === 'cmod-del') {
      const arr = cfg.customModules || [];
      if (arr[i]) arr.splice(i, 1);
      markDirty(); render(); return;
    }
    if (act === 'open-folder') { window.deskboard.openFolder(); return; }
    if (act === 'tpl') {
      const id = b.getAttribute('data-id');
      if (id !== 'compact' && id !== 'classic') return;
      if ((cfg.appearance.boardTemplate || 'compact') === id) return;
      cfg.appearance.boardTemplate = id;
      markDirty();
      // 只更新选中态，不再整页重绘：重绘会重建整块内容，页面会自己滑到别处
      const box = b.closest('.themes');
      if (box) box.querySelectorAll('.theme').forEach((x) => x.classList.toggle('on', x.getAttribute('data-id') === id));
      // 「点一下立刻套用」：立刻下发到桌面（主进程检测到模板变化会重载看板窗口）
      try { await save(); } catch (e) { /* 保存失败时仍保留未保存状态 */ }
      return;
    }
    if (act === 'theme') {
      const id = b.getAttribute('data-id');
      const t = THEME_LIST.find((x) => x.id === id);
      if (!t) return;
      cfg.appearance.theme = t.id;
      cfg.appearance.accent = t.accent;
      document.documentElement.style.setProperty('--accent', t.accent);
      markDirty();
      // 只更新选中态，不整页重绘（避免页面滑动）；强调色输入框的值下次重绘时对齐
      const box = b.closest('.themes');
      if (box) box.querySelectorAll('.theme').forEach((x) => x.classList.toggle('on', x === b));
      // 「点一下立刻套用」：立刻下发到桌面，不必等手动保存
      try { await save(); } catch (e) { /* 保存失败时仍保留未保存状态 */ }
      return;
    }
    if (act === 'textcolor') {
      cfg.appearance.textColor = b.getAttribute('data-c') || '';
      markDirty();
      // 只更新选中态，不整页重绘（避免页面滑动）
      const box = b.closest('.tcolors');
      if (box) box.querySelectorAll('.tcolor').forEach((x) => x.classList.toggle('on', x === b));
      try { await save(); } catch (e) { /* 保存失败时仍保留未保存状态 */ }
      return;
    }
    if (act === 'secink-clear') {
      cfg.appearance.secInk = {};
      markDirty();
      render();
      try { await save(); } catch (e) { /* 保存失败时仍保留未保存状态 */ }
      return;
    }
    if (act === 'copy-code') {
      const code = (INFO && INFO.code) || '';
      if (!code) { toast('还没有连接码'); return; }
      try {
        navigator.clipboard.writeText(code);
        toast('连接码已复制：' + code);
      } catch (e) { toast('复制失败，请手动记下：' + code); }
      return;
    }
    if (act === 'regen-code') {
      if (!window.confirm('按当前硬件重新生成连接码？生成后控制端需要重新输入新码。')) return;
      const r = await window.deskboard.setCode('');
      if (r && r.ok) {
        INFO.code = r.code;
        INFO.codeSource = 'hardware';
        toast('新的连接码：' + r.code);
        render();
      } else {
        toast((r && r.err) || '生成失败');
      }
      return;
    }
    if (act === 'set-code') {
      const el = $('mcodeCustom');
      const v = el ? el.value.trim() : '';
      const r = await window.deskboard.setCode(v);
      if (r && r.ok) {
        INFO.code = r.code;
        INFO.codeSource = v ? 'custom' : 'hardware';
        toast('连接码已更新：' + r.code);
        render();
      } else {
        toast((r && r.err) || '保存失败');
      }
      return;
    }
    if (act === 'quit') { window.deskboard.quit(); return; }
    if (act === 'refresh-icons') {
      b.disabled = true;
      b.textContent = '识别中…';
      const run = window.deskboard.refresh ? window.deskboard.refresh() : window.deskboard.scanIcons();
      run
        .then((ic) => {
          if (ic) INFO.icons = ic;
          toast(ic ? `已识别 ${ic.count} 个图标，看板已重排` : '识别失败，请确认 DeskBoard 正在运行');
          render();
        })
        .catch(() => toast('无法连接 DeskBoard'))
        .finally(() => { b.disabled = false; b.textContent = '重新识别图标并贴合'; });
      return;
    }

    if (act === 'xq-bell') { importBellFromXqgj(); return; }
    if (act === 'xq-tt') {
      const sel = $('xqCls');
      importTimetableFromXqgj(sel ? sel.value : cfg.className);
      return;
    }
    if (act === 'xq-duty') { importDutyFromXqgj(); return; }
    if (act === 'exam-publish') { await publishExam(); return; }
    if (act === 'exam-stop') { await stopExam(); return; }
    // 传输网址：把粘贴的网址发到已连接的教室电脑，用默认浏览器打开
    if (act === 'url-paste') {
      const inp0 = $('urlToSend');
      if (!inp0) return;
      try {
        const txt = await navigator.clipboard.readText();
        if (txt && txt.trim()) { inp0.value = txt.trim(); toast('已读取剪贴板'); }
        else toast('剪贴板里没有文字');
      } catch (e) {
        toast('读不到剪贴板，请手动粘贴');
      }
      return;
    }
    if (act === 'url-send') {
      const inp = $('urlToSend');
      let u = String((inp && inp.value) || '').trim();
      if (!u) { toast('先粘贴一个网址'); if (inp) inp.focus(); return; }
      if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
      if (!/^https?:\/\/[^\s.]+\.[^\s]+/i.test(u)) { toast('这个网址看起来不完整'); return; }
      if (!window.deskboard || typeof window.deskboard.openUrl !== 'function') {
        toast('当前控制端不支持打开网址');
        return;
      }
      const btn = b;
      if (btn) btn.disabled = true;
      try {
        const r = await window.deskboard.openUrl(u);
        if (r && r.ok === false) toast((r && r.err) || '发送失败');
        else toast('已发送，教室电脑正在打开');
      } catch (e) {
        toast('发送失败：' + ((e && e.message) || e));
      } finally {
        if (btn) btn.disabled = false;
      }
      return;
    }
    // 课程表（学勤管家格式）：点格子编辑 / 节次名称
    if (act === 'slot-edit') { openSlotModal(b.dataset.day, b.dataset.p); return; }
    if (act === 'period-names') { openPeriodNamesModal(); return; }
    // 只把周课程表换成内置默认课表，不动值日/通知等其他设置
    if (act === 'tt-default') {
      const DEF = window.__DB_DEFAULTS || null;
      const dTT = DEF && DEF.timetable;
      if (!dTT || !Object.keys(dTT).length) { toast('当前版本没有内置默认课表'); return; }
      if (!window.confirm('把「周课程表」整体替换成默认课表？\n值日、通知等其他设置不受影响。')) return;
      cfg.timetable = JSON.parse(JSON.stringify(dTT));
      cfg.timetableCustomized = false;
      markDirty();
      render();
      const first = (cfg.timetable['1'] || []).slice().sort((a, b) => a.p - b.p)
        .map((x) => x.s).filter(Boolean).slice(0, 4).join('、');
      toast('已填入默认课表（周一：' + first + '…），点「保存并应用」生效');
      return;
    }
    // 分日作息：把周一的时间批量复制到其它天
    if (act === 'dt-copy-mon' || act === 'dt-copy-6' || act === 'dt-copy-7') {
      const src = {};
      (cfg.bell || []).forEach((x) => {
        const tm = dayTimeOf(x, 1);
        if (tm.start && tm.end) src[x.id] = { start: tm.start, end: tm.end };
      });
      if (!Object.keys(src).length) { toast('周一还没有时间可复制'); return; }
      cfg.dayTimes = cfg.dayTimes || {};
      const targets = act === 'dt-copy-mon' ? [2, 3, 4] : (act === 'dt-copy-6' ? [6] : [7]);
      targets.forEach((d) => { cfg.dayTimes[String(d)] = JSON.parse(JSON.stringify(src)); });
      cfg.bellSource = 'manual';
      markDirty(); render();
      toast('已复制到 ' + targets.map((d) => '周' + '一二三四五六日'[d - 1]).join('、'));
      return;
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
    }
  });

  window.addEventListener('beforeunload', (e) => {
    if (!dirty) return;
    e.preventDefault();
    e.returnValue = '';
  });
}

/* 松手 / 选完才触发：外观类设置改完立刻下发，不用再点保存 */
function onChange(e) {
  const el = e.target;

  if (el.id === 'chkAutoStart') {
    const on = el.checked;
    if (!window.deskboard || typeof window.deskboard.setAutoStart !== 'function') {
      toast('这个控制端不支持设置开机自启');
      el.checked = !on;
      return;
    }
    window.deskboard.setAutoStart(on)
      .then((r) => {
        if (r && r.ok) {
          INFO.autoStart = (r.autoStart === undefined) ? on : !!r.autoStart;
          toast(INFO.autoStart ? '已设为开机自动启动' : '已取消开机自动启动');
        } else {
          el.checked = !on;
          toast((r && r.err) || '设置失败');
        }
      })
      .catch(() => { el.checked = !on; toast('设置失败'); });
    return;
  }

  const p = el.dataset.b || '';
  // 外观类设置松手即下发；静默保存，失败只在状态条提示，不弹 toast
  if (p.indexOf('appearance.') === 0) save(true);
}

function onInput(e) {
  const el = e.target;

  // 分日作息时间输入（不重绘，避免输入过程被打断）
  if (el.dataset.dtDay) {
    const day = el.dataset.dtDay, id = el.dataset.dtId, f = el.dataset.dtF;
    cfg.dayTimes = cfg.dayTimes || {};
    const obj = cfg.dayTimes[day] || (cfg.dayTimes[day] = {});
    const cur = obj[id] || { start: '', end: '' };
    cur[f] = el.value;
    if (!cur.start && !cur.end) delete obj[id];
    else obj[id] = cur;
    cfg.bellSource = 'manual';
    markDirty();
    return;
  }

  // 特殊日期 / 临时值日的日期字段（改键名）
  if (el.dataset.specialKey) {
    const oldK = el.dataset.specialKey;
    const val = cfg.specialDays[oldK];
    delete cfg.specialDays[oldK];
    if (el.value) cfg.specialDays[el.value] = val;
    markDirty();
    setTimeout(render, 0);
    return;
  }
  if (el.dataset.ovkey) {
    const typeId = el.dataset.ovtype || '';
    const oldK = el.dataset.ovkey;
    const byType = (cfg.dutyOverrides[typeId] = cfg.dutyOverrides[typeId] || {});
    const val = byType[oldK] || [];
    delete byType[oldK];
    const nk = el.value || oldK;
    byType[nk] = el.tagName === 'INPUT' && el.type === 'date' ? val
      : el.value.split(/[、,，;；\s]+/).filter(Boolean);
    markDirty();
    setTimeout(render, 0);
    return;
  }

  const path = el.dataset.b;
  if (!path) return;

  // 显示方式是 renderMode + layout 的组合字段，单独落到真实字段上
  if (path === 'appearance.__display') {
    setDisplay(el.value);
    markDirty();
    setTimeout(render, 0);
    return;
  }

  let v = el.value;
  if (el.dataset.arr) v = String(el.value).split(/[、,，;；\s]+/).filter(Boolean);
  if (el.type === 'checkbox') v = el.checked;
  if (el.dataset.invert) v = !v;          // 勾选框字面与字段相反（如「显示」绑定 moduleHidden）
  if (el.dataset.num) v = Number(el.value);

  if (el.dataset.bool && el.tagName === 'SELECT') v = el.value === '1';

  setPath(cfg, path, v);
  // 值日类型的「方式」切换会改变整个分栏的表单结构，立即重绘
  if (el.dataset.rerender) {
    markDirty();
    setTimeout(render, 0);
    return;
  }
  // 看板字号 / 背景图浓度：百分数实时显示
  if (path === 'appearance.fontScale') {
    const out = $('fsOut');
    if (out) out.textContent = Math.round(v * 100) + '%';
  }
  if (path === 'appearance.wallpaperAlpha') {
    const out = $('wpAlphaOut');
    if (out) out.textContent = v + '%';
  }
  // 强调色：控制台自己也跟着换，改完一眼就能看出来
  if (path === 'appearance.accent' && /^#[0-9a-fA-F]{6}$/.test(String(v))) {
    document.documentElement.style.setProperty('--accent', v);
  }
  // 手工改过作息时间后，就不再被学勤管家的时间设定覆盖
  if (path.indexOf('bell.') === 0) cfg.bellSource = 'manual';
  markDirty();

  if (el.dataset.out) {
    const out = document.getElementById(el.dataset.out);
    if (out) out.textContent = el.value;
  }
}

/* ==========================================================================
   保存 / 重置
   ========================================================================== */

/* 保存。
   silent=true 用于「改完自动下发」（外观、模块这些），失败时只在状态条提示、不弹 toast ——
   否则网络/公共 MQTT 一抖，改几项设置就弹好几次"无法连接 DeskBoard"，非常烦人。
   手动点「保存并应用」时才 silent=false，失败必须明确告诉用户。 */
let savingNow = false;
let saveWaiting = false;
async function save(silent) {
  const quiet = (silent === undefined) ? false : !!silent;
  // 串行化：连着改好几项时会同时触发多次保存，并发请求既慢又容易互相失败
  if (savingNow) { saveWaiting = true; return; }
  savingNow = true;

  // 值日部分统一形状（旧配置迁移 + 清掉空的临时指定）
  ensureDutyShape();
  // 「显示方式」是界面上的组合选择，已经落到 renderMode/layout，别把中间字段写进配置
  if (cfg.appearance) delete cfg.appearance.__display;
  // 清理空课程行
  if (cfg.timetable) {
    for (const day of Object.keys(cfg.timetable)) {
      const arr = (cfg.timetable[day] || []).filter((c) => c && (c.s || c.ts || c.te));
      if (arr.length) cfg.timetable[day] = arr;
      else delete cfg.timetable[day];
    }
  }
  const btn = $('btnSave');
  if (btn && !quiet) { btn.disabled = true; btn.textContent = '保存中…'; }
  try {
    const res = await window.deskboard.saveConfig(cfg);
    if (res && res.ok) {
      cfg = res.config;
      ensureDutyShape();
      if (res.info) INFO = res.info;
      clearDirty();
      if (!quiet) { toast('已保存，桌面看板已更新'); render(); }
    } else if (!quiet) {
      toast('保存失败，请重试');
    }
  } catch (e) {
    if (quiet) {
      // 自动下发失败不打断操作：状态条提示即可，改动仍然保留在界面上，连上后点保存即可
      showBanner('还没连上教室电脑，刚才的改动暂存在本页', '连上之后再点一次「保存并应用」就会同步过去。需要重新连接请刷新页面。');
    } else {
      toast('保存没生效：没连上教室电脑');
      showBanner('保存失败：没有连上教室电脑', '请确认教室电脑上的 DeskBoard 正在运行、控制端已连接，然后重新保存。');
    }
  } finally {
    savingNow = false;
    if (btn && !quiet) { btn.disabled = false; btn.textContent = '保存并应用'; }
    if (saveWaiting) { saveWaiting = false; setTimeout(() => save(true), 60); }
  }
}

async function reset() {
  if (!window.confirm('确定要用示例数据覆盖当前所有内容吗？此操作不可撤销。')) return;
  try {
    const res = await window.deskboard.resetConfig();
    if (res && res.ok) {
      cfg = res.config;
      ensureDutyShape();
      if (res.info) INFO = res.info;
      clearDirty();
      // 把恢复后的第一节课念出来，老师能立刻确认课表到底回没回到默认模板
      const t1 = ((cfg.timetable || {})['1'] || []).slice().sort((a, b) => a.p - b.p)
        .map((x) => x.s).filter(Boolean).slice(0, 4).join('、');
      toast(t1 ? ('已恢复示例数据 · 周一：' + t1 + '…') : '已恢复示例数据');
      render();
    } else {
      toast('恢复失败，请重试');
    }
  } catch (e) {
    toast('无法连接 DeskBoard');
  }
}

/* ==========================================================================
   连接状态
   ========================================================================== */

let waitingOnline = false;

function showBanner(title, desc) {
  const b = $('banner');
  if (!b) return;
  b.hidden = false;
  b.innerHTML = `<b>${esc(title)}</b><span>${esc(desc)}</span>`;
}

function bindStatus() {
  const conn = $('conn');
  const host = $('host');
  if (host) host.textContent = location.host || '本地';

  window.deskboard.onStatus(({ state }) => {
    linkState = state;
    if (conn) {
      conn.dataset.s = state;
      const b = conn.querySelector('b');
      if (b) b.textContent = state === 'online' ? '已连接桌面看板' : state === 'connecting' ? '连接中…' : '未连接';
    }
    if (state === 'offline') {
      showBanner('没有连接到 DeskBoard', '桌面程序可能没有启动。启动后这里会自动恢复，已经输入的内容仍然保留在页面上。');
    } else if (state === 'online') {
      const b = $('banner');
      if (b) { b.hidden = true; b.innerHTML = ''; }
      if (!cfg && !waitingOnline) { waitingOnline = true; boot(); }
    }
  });
}

/* ==========================================================================
   启动
   ========================================================================== */

let bootRetry = 0;
let booting = false;
async function boot() {
  // 防重入：连接状态回调可能在配置加载完成之前就触发（同步回调时），
  // 若此时又跑一次 boot，事件监听会绑两份（一次点击开两个弹窗之类的怪毛病）
  if (booting) return;
  booting = true;
  try {
    await bootInner();
  } finally {
    booting = false;
  }
}

async function bootInner() {
  // 检测是否嵌在「学勤管家」里：是的话向父页要学生/作息/课程表数据
  try {
    if (window.parent && window.parent !== window) {
      inXqgj = true;
      window.addEventListener('message', onXqgjMessage);
      window.parent.postMessage({ type: 'db-xqgj-request-data' }, '*');
      // 嵌在学勤管家里时显示「返回」按钮，点了请外层关掉浮层
      const bb = document.getElementById('btnBack');
      if (bb) {
        bb.hidden = false;
        bb.addEventListener('click', () => {
          try { window.parent.postMessage({ type: 'db-console-close' }, '*'); } catch (err) { /* ignore */ }
        });
      }
    }
  } catch (e) { /* ignore */ }

  bindStatus();

  try {
    cfg = await window.deskboard.getConfig();
    ensureDutyShape();
    INFO = await window.deskboard.info().catch(() => ({}));
  } catch (e) {
    // 打不开就先放着：连上之后会由状态回调重来，同时自己再兜底重试几次
    waitingOnline = false;
    if (bootRetry < 40) {
      bootRetry++;
      setTimeout(() => {
        if (!cfg && !waitingOnline) { waitingOnline = true; boot(); }
      }, 700);
    }
    return;
  }
  bootRetry = 0;
  waitingOnline = false;

  // 支持 #look 这类深链，托盘点「看板宽度」直接跳到对应标签
  const h = (location.hash || '').replace(/^#/, '').trim();
  if (h && TABS[h]) tab = h;

  const a = cfg.appearance || {};
  document.documentElement.style.setProperty('--accent', a.accent || '#2f6d8f');

  // 有周末课程时默认展开
  const tt = cfg.timetable || {};
  showWeekend = !!(tt['6'] && tt['6'].length) || !!(tt['7'] && tt['7'].length);

  bindEvents();
  render();
  clearDirty();
  applyXqgjData(true);   // 配置就绪：补处理加载期间父页面推来的作息数据

  // 桌面端（托盘操作）改了配置 → 非脏状态下自动同步到界面
  window.deskboard.onUpdate((c) => {
    if (dirty) return;
    cfg = c;
    ensureDutyShape();
    const a2 = c.appearance || {};
    document.documentElement.style.setProperty('--accent', a2.accent || '#2f6d8f');
    render();
  });

  window.deskboard.onIcons((info) => {
    INFO.icons = info;
    if (tab === 'look' && !dirty) render();
  });

  window.deskboard.onInfo((info) => {
    INFO = Object.assign({}, INFO, info || {});
    if (tab === 'look' && !dirty) render();
  });

  window.addEventListener('hashchange', () => {
    const k = (location.hash || '').replace(/^#/, '').trim();
    if (k && TABS[k] && k !== tab) { tab = k; render(); }
  });
}

boot();
