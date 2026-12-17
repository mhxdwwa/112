/* ============================================================
   ★ 房间场景：8 套配色 + 8 类道具，按「关卡主题 × 房间号」轮换
   —— 同一个副本里每进一个房间，天光、地色、远景都会变
   ============================================================ */

/* ★ 实景背景素材：国风渲染山水分层叠加；未加载完成时降级到程序几何绘制。
   每类环境可注册一张宽幅山水，activeBgKey() 按当前环境匹配。 */
const BG_IMAGES = {};
function regBgImg(key, path){
  const im = new Image();
  im.ok = false;
  im.onload  = function(){ im.ok = true; };
  im.onerror = function(){ im.ok = false; };
  im.src = path;
  BG_IMAGES[key] = im;
  return im;
}
/* 刷图调色板名 → 素材 key；练习环境 id → 素材 key */
const BG_BY_PAL = {
  '晨雾竹林': 'bambooMist', '赤月荒原': 'redMoonWild', '雪岭云海': 'moonSnow',
  '古寺残垣': 'templeRuin', '幽光洞窟': 'crystalCave', '落日戈壁': 'gobiSunset',
  '冥河渡口': 'styxFerry', '天穹裂隙': 'skyRift'
};
const BG_BY_ENV = {
  kunlun: 'kunlunWind', xihu: 'xihuRain', leifeng: 'thunderNight',
  tianshan: 'moonSnow', taishan: 'taishanSunrise', sanxia: 'gorgeRiver'
};
const BG_REGISTRY = [
  ['moonSnow',      'assets/bg/moon_snow.webp'],
  ['bambooMist',    'assets/bg/bg_bamboo_mist.webp'],
  ['redMoonWild',   'assets/bg/bg_red_moon.webp'],
  ['templeRuin',    'assets/bg/bg_temple.webp'],
  ['crystalCave',   'assets/bg/bg_cave.webp'],
  ['gobiSunset',    'assets/bg/bg_gobi.webp'],
  ['styxFerry',     'assets/bg/bg_styx.webp'],
  ['skyRift',       'assets/bg/bg_rift.webp'],
  ['kunlunWind',    'assets/bg/bg_kunlun.webp'],
  ['xihuRain',      'assets/bg/bg_xihu.webp'],
  ['thunderNight',  'assets/bg/bg_thunder.webp'],
  ['taishanSunrise','assets/bg/bg_taishan.webp'],
  ['gorgeRiver',    'assets/bg/bg_gorge.webp'],
  ['charSelect',    'assets/bg/bg_char_select.webp'],
  ['town',          'assets/bg/bg_town.webp'],
  ['townStreet',    'assets/bg/bg_town_street.webp'],
  ['townFar',       'assets/bg/bg_town_far.webp'],
  ['townMid',       'assets/bg/bg_town_mid.webp'],
  ['townScene',     'assets/bg/bg_town_scene.webp'],
  ['townScene2',    'assets/bg/bg_town_scene2.webp'],
  ['townScene3',    'assets/bg/bg_town_scene3.webp']
];
BG_REGISTRY.forEach(function(r){ regBgImg(r[0], r[1]); });

/* 当前环境是否启用实景背景，返回素材 key；无匹配返回 null。 */
function activeBgKey(){
  if(typeof G === 'undefined' || !G) return null;
  if(G.isPvp){
    if(G.pvpEnv != null){
      const env = PVP_ENVIRONMENTS[G.pvpEnv];
      if(env && BG_BY_ENV[env.id]) return BG_BY_ENV[env.id];
    }
    return null;
  }
  const pal = ROOM_PALETTES[roomPaletteIdx()];
  if(pal && BG_BY_PAL[pal.name]) return BG_BY_PAL[pal.name];
  return null;
}
function activeBgImg(){
  const k = activeBgKey();
  const im = k ? BG_IMAGES[k] : null;
  const ready = !!(im && (im.ok || (im.complete && im.naturalWidth > 0)));
  /* 调试快照挂到 window，便于隔离环境读取定位（环境未匹配 / 图片未就绪） */
  try{ window.__bgDebug = { key:k, exists:!!im, ok:!!(im&&im.ok), complete:!!(im&&im.complete),
    nw:im?im.naturalWidth:0, ready:ready }; }catch(e){}
  return ready ? im : null;
}

/* 按 key 取一张已加载完成的背景图（选角 / 城镇等非刷图场景复用）；未就绪返回 null。 */
function getReadyBg(key){
  const im = BG_IMAGES[key];
  const ready = !!(im && (im.ok || (im.complete && im.naturalWidth > 0)));
  return ready ? im : null;
}

const ROOM_PALETTES = [
  { name:'晨雾竹林', sky:['#0d1f30','#1d4256','#3d6d6a'], far:'#17324a', mid:'#1d3b34', near:'#12281f',
    ground:['#2f4a33','#12241a'], accent:'#9fe6ff', prop:'bamboo', fog:'rgba(150,220,210,0.10)' },
  { name:'赤月荒原', sky:['#1a0d16','#3a1420','#6e2630'], far:'#2a1220', mid:'#341420', near:'#1c0a10',
    ground:['#4a2422','#201010'], accent:'#ff8a7a', prop:'deadTree', fog:'rgba(255,120,100,0.10)' },
  { name:'雪岭云海', sky:['#182436','#2e4460','#7a94b0'], far:'#2a3c54', mid:'#324a62', near:'#1e2e40',
    ground:['#4a5e72','#22313f'], accent:'#cfeaff', prop:'pine', fog:'rgba(200,230,255,0.14)' },
  { name:'古寺残垣', sky:['#221a2c','#3e2a48','#6a4a5a'], far:'#2a1c34', mid:'#33223e', near:'#1c1226',
    ground:['#4a3a42','#221820'], accent:'#ffd166', prop:'ruins', fog:'rgba(255,210,150,0.08)' },
  { name:'幽光洞窟', sky:['#08121c','#122436','#1c3a4a'], far:'#0e2030', mid:'#122a36', near:'#08161e',
    ground:['#223a44','#0c1a22'], accent:'#7dffd4', prop:'crystal', fog:'rgba(120,255,220,0.10)' },
  { name:'落日戈壁', sky:['#2a1408','#5a2a10','#a8542a'], far:'#3a1c10', mid:'#46220e', near:'#281208',
    ground:['#6a4020','#2a1608'], accent:'#ffb04a', prop:'mesa', fog:'rgba(255,170,90,0.10)' },
  { name:'冥河渡口', sky:['#0e0e1a','#1c1c34','#2e2e50'], far:'#14142a', mid:'#1a1a34', near:'#0e0e1c',
    ground:['#2a2a44','#10101c'], accent:'#b388ff', prop:'lantern', fog:'rgba(160,140,255,0.12)' },
  { name:'天穹裂隙', sky:['#0a0818','#241a44','#4a2a6a'], far:'#1a1236', mid:'#201640', near:'#120c26',
    ground:['#342a52','#141026'], accent:'#eaf6ff', prop:'rift', fog:'rgba(200,190,255,0.10)' }
];
function roomPaletteIdx(){
  if(!G) return 0;
  let base = 0;
  try{ const lvl = getLevelConfig(G.levelIdx || 0); base = lvl ? (lvl.theme || 0) : 0; }catch(e){ base = 0; }
  const r = G.roomIdx || 0;
  /* ★★v126 领主专属场景配色：天雷峰逐层攀爬用雪岭/天穹冷色，
     幽冥殿逐层下坠用冥河/幽光幽色，不再按 theme*3 轮换到不相干的暖色 */
  try{
    const rid = regionOfLevel(G.levelIdx || 0).id;
    if(rid === 'thunder') return (r % 2 === 0) ? 2 : 7;   /* 雪岭云海 / 天穹裂隙 */
    if(rid === 'darkhall') return (r % 2 === 0) ? 6 : 4;  /* 冥河渡口 / 幽光洞窟 */
  }catch(e){}
  return (base * 3 + r) % ROOM_PALETTES.length;
}
function roomPal(){
  /* ★★v109 练习模式随机环境：对战时用专属配色覆盖房间调色板，天空/地面逻辑无需改动。
     懒加载：任何 PVP 入口创建的 G 首次绘制时都会固定一套随机环境（整局不再变）。 */
  if(typeof G !== 'undefined' && G && G.isPvp){
    if(G.pvpEnv==null && typeof pickPvpEnv === 'function') G.pvpEnv = pickPvpEnv();
    if(G.pvpEnv!=null){
      const e = PVP_ENVIRONMENTS[G.pvpEnv];
      if(e) return e.pal;
    }
  }
  return ROOM_PALETTES[roomPaletteIdx()];
}

/* ★★v109 练习模式随机环境地图：风/雨/雷/雪/山巅/河流，取材我国名川大山与著名地点。
   每次开战随机一套，整局固定（选中后存 G.pvpEnv），营造不同地理+天气氛围。 */
const PVP_ENVIRONMENTS = [
  { id:'kunlun', name:'昆仑风墟', weather:'wind', tag:'万山之祖·罡风',
    pal:{ sky:['#0b1622','#1c3442','#3a5a5e'], far:'#20363f', mid:'#29444a', near:'#15282c',
          ground:['#3a5050','#162224'], accent:'#bfe8e0', prop:'mountain', fog:'rgba(190,225,215,0.10)' } },
  { id:'xihu', name:'西湖烟雨', weather:'rain', tag:'江南烟雨·断桥',
    pal:{ sky:['#0d1620','#223540','#45606a'], far:'#20323a', mid:'#2a4149', near:'#17262c',
          ground:['#395055','#152326'], accent:'#a8d8e6', prop:'bamboo', fog:'rgba(180,215,230,0.14)' } },
  { id:'leifeng', name:'雷峰夜雷', weather:'thunder', tag:'西湖雷峰·惊雷',
    pal:{ sky:['#080a1c','#1a1b3c','#35305e'], far:'#181838', mid:'#22224a', near:'#11112a',
          ground:['#2e2c4e','#11101f'], accent:'#cbb8ff', prop:'pagoda', fog:'rgba(190,180,255,0.12)' } },
  { id:'tianshan', name:'天山雪岭', weather:'snow', tag:'西域天山·雪线',
    pal:{ sky:['#0e1a2a','#28405c','#5f7d98'], far:'#33455c', mid:'#42586f', near:'#223449',
          ground:['#5a6e82','#26343f'], accent:'#e6f4ff', prop:'mountain', fog:'rgba(225,240,255,0.16)' } },
  { id:'taishan', name:'泰山云海', weather:'cloud', tag:'五岳独尊·日出',
    pal:{ sky:['#1a1730','#5a3a52','#c07a68'], far:'#4a3550', mid:'#5e4258', near:'#2e2238',
          ground:['#6a4a55','#2c2028'], accent:'#ffd9a8', prop:'mountain', fog:'rgba(255,220,190,0.16)' } },
  { id:'sanxia', name:'三峡江流', weather:'water', tag:'长江三峡·激流',
    pal:{ sky:['#0a1a24','#1c3c4a','#3a6a72'], far:'#1e3a44', mid:'#28505a', near:'#142c33',
          ground:['#33585e','#13282d'], accent:'#9fe8e0', prop:'cliff', fog:'rgba(160,230,225,0.13)' } }
];
function pickPvpEnv(){
  const n = (typeof PVP_ENVIRONMENTS !== 'undefined') ? PVP_ENVIRONMENTS.length : 0;
  if(!n) return null;
  /* 调试参数 ?env=tianshan 强制指定环境；正常游玩不带该参数，仍随机 */
  try{
    const eq = new URLSearchParams(location.search).get('env');
    if(eq){
      const idx = PVP_ENVIRONMENTS.findIndex(e => e.id === eq);
      if(idx >= 0) return idx;
    }
  }catch(e){}
  return Math.floor(Math.random()*n);
}

/* 确定性伪随机：同一房间每次绘制一致，不会闪 */
function rndAt(i, salt){
  const x = Math.sin((i + 1) * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/* ============================================================
   ★ 精灵缓存（v54）：把「每帧都要重画一遍的多笔画/多渐变图形」
     预渲染成一张小位图，之后只 drawImage。
   ------------------------------------------------------------
   为什么：教室低端机基本都是软件光栅（无 GPU 加速），
   每帧几百次 stroke + 每帧新建 radialGradient 是最贵的两件事。
   缓存后：远景道具 466 次 stroke/帧 → 约 15 次 drawImage；
   毒雾/火花/金丹等特效同理。画面观感不变。
   ============================================================ */
const _sprCache = new Map();
let _sprCount = 0;

/* 取（或首次渲染）一张精灵。key 相同即复用 */
function _sprGet(key, w, h, draw){
  let cv = _sprCache.get(key);
  if(cv) return cv;
  w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
  cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  try{ draw(c, w, h); }catch(e){ console.warn('[spr]', key, e); }
  _sprCache.set(key, cv);
  _sprCount++;
  /* 上限保护：极端情况下（换了很多房间）不至于吃满内存 */
  if(_sprCount > 260 && _sprCache.size > 260){
    const it = _sprCache.keys();
    for(let i = 0; i < 60; i++){ const k = it.next().value; if(k !== key) _sprCache.delete(k); }
  }
  return cv;
}

/* 柔和光斑：中心白 → 颜色 → 透明。用 drawImage 代替 createRadialGradient */
function _sprGlow(color){
  const key = 'glow|' + color;
  return _sprGet(key, 128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w/2, h/2, 1, w/2, h/2, w/2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.32, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(w/2, h/2, w/2, 0, TAU); c.fill();
  });
}

/* 烟雾团：几个不规则圆叠出来的云团（替代每帧 7 个径向渐变） */
function _sprPuff(color){
  const key = 'puff|' + color;
  return _sprGet(key, 160, 160, (c, w, h) => {
    const blobs = [[0.5,0.52,0.42],[0.32,0.44,0.28],[0.70,0.46,0.26],[0.46,0.70,0.24],[0.62,0.66,0.20]];
    for(const b of blobs){
      const cx = b[0]*w, cy = b[1]*h, r = b[2]*w;
      const g = c.createRadialGradient(cx, cy, 1, cx, cy, r);
      g.addColorStop(0, hexA(color, 0.46));
      g.addColorStop(0.55, hexA(color, 0.18));
      g.addColorStop(1, hexA(color, 0));
      c.fillStyle = g;
      c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill();
    }
  });
}

/* 火花拖尾：一段从白到色的射线，旋转后 drawImage */
function _sprStreak(color){
  const key = 'streak|' + color;
  return _sprGet(key, 64, 16, (c, w, h) => {
    const g = c.createLinearGradient(0, h/2, w, h/2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, hexA(color, 0.85));
    g.addColorStop(1, hexA(color, 0));
    c.fillStyle = g;
    c.fillRect(0, h*0.30, w, h*0.40);
  });
}

/* 毒蛛：八条腿 + 发光毒体，整体一张精灵（原来每只每帧 8 次 stroke + 1 个渐变） */
function _sprSpider(color, color2){
  const key = 'spider|' + color + '|' + color2;
  return _sprGet(key, 64, 60, (c, w, h) => {
    const cx = w / 2, cy = h / 2 + 4, sz = 16;
    c.strokeStyle = color;
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    for(let f = 0; f < 8; f++){
      const a = -Math.PI * 0.85 + f * (Math.PI * 0.7 / 7);
      const knee = sz * 0.75;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(a) * knee, cy + Math.sin(a) * knee * 0.5);
      c.lineTo(cx + Math.cos(a) * sz * 1.5, cy + Math.sin(a) * sz * 1.5 * 0.5 + sz * 0.55);
      c.stroke();
    }
    c.globalCompositeOperation = 'lighter';
    const bg = c.createRadialGradient(cx, cy, 1, cx, cy, sz * 1.3);
    bg.addColorStop(0, '#fff');
    bg.addColorStop(0.35, color2);
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = bg;
    c.beginPath(); c.ellipse(cx, cy, sz * 0.95, sz * 0.78, 0, 0, TAU); c.fill();
  });
}

/* 毒蛛：八条腿 + 发光毒体，整体一张精灵（原来每只每帧 8 次 stroke + 1 个渐变） */
function _sprSpider(color, color2){
  const key = 'spider|' + color + '|' + color2;
  return _sprGet(key, 64, 60, (c, w, h) => {
    const cx = w / 2, cy = h / 2 + 4, sz = 16;
    c.strokeStyle = color;
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    for(let f = 0; f < 8; f++){
      const a = -Math.PI * 0.85 + f * (Math.PI * 0.7 / 7);
      const knee = sz * 0.75;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(a) * knee, cy + Math.sin(a) * knee * 0.5);
      c.lineTo(cx + Math.cos(a) * sz * 1.5, cy + Math.sin(a) * sz * 1.5 * 0.5 + sz * 0.55);
      c.stroke();
    }
    c.globalCompositeOperation = 'lighter';
    const bg = c.createRadialGradient(cx, cy, 1, cx, cy, sz * 1.3);
    bg.addColorStop(0, '#fff');
    bg.addColorStop(0.35, color2);
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = bg;
    c.beginPath(); c.ellipse(cx, cy, sz * 0.95, sz * 0.78, 0, 0, TAU); c.fill();
  });
}

/* 光爆：光核 + 16 条放射线 + 外环，整体一张精灵（原来每帧 1 渐变 + 20 条描边 + 1 个环） */
function _sprBurst(color){
  const key = 'burst|' + color;
  return _sprGet(key, 192, 192, (c, w, h) => {
    const cx = w/2, cy = h/2;
    c.globalCompositeOperation = 'lighter';
    /* 光核 */
    const g = c.createRadialGradient(cx, cy, 1, cx, cy, w*0.28);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(cx, cy, w*0.28, 0, TAU); c.fill();
    /* 放射线 */
    for(let i = 0; i < 16; i++){
      const a = i / 16 * TAU;
      const len = w*0.46 * (0.75 + (i % 3) * 0.14);
      c.globalAlpha = i % 2 ? 0.62 : 0.4;
      c.strokeStyle = i % 2 ? '#ffffff' : color;
      c.lineWidth = i % 2 ? 3.4 : 1.8;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * w*0.10, cy + Math.sin(a) * w*0.075);
      c.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len * 0.75);
      c.stroke();
    }
    /* 外环 */
    c.globalAlpha = 0.55;
    c.strokeStyle = color;
    c.lineWidth = 3.2;
    c.beginPath(); c.ellipse(cx, cy, w*0.44, h*0.30, 0, 0, TAU); c.stroke();
  });
}

/* 七彩莲花：7 片渐变花瓣 + 中心光晕，整体一张精灵 */
function _sprLotus(colors){
  const key = 'lotus|' + colors.join(',');
  return _sprGet(key, 224, 224, (c, w, h) => {
    const cx = w/2, cy = h/2;
    c.globalCompositeOperation = 'lighter';
    for(let i = 0; i < 7; i++){
      const a = i * (TAU / 7);
      const col = colors[i % colors.length];
      const pl = w * 0.42, pw = w * 0.16;
      c.save();
      c.translate(cx + Math.cos(a) * pl * 0.4, cy + Math.sin(a) * pl * 0.25);
      c.rotate(a);
      const pg = c.createRadialGradient(0, 0, 1, 0, 0, pl * 0.5);
      pg.addColorStop(0, '#fff');
      pg.addColorStop(0.3, col);
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = pg;
      c.beginPath(); c.ellipse(0, 0, pl * 0.5, pw, 0, 0, TAU); c.fill();
      c.restore();
    }
    const cg = c.createRadialGradient(cx, cy, 2, cx, cy, w*0.18);
    cg.addColorStop(0, '#fff');
    cg.addColorStop(0.6, colors[0]);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = cg;
    c.beginPath(); c.arc(cx, cy, w*0.18, 0, TAU); c.fill();
  });
}

/* 竖向渐变条（光柱/火柱）：只缓存 1×256 的渐变，拉伸使用 */
function _sprVBar(color){
  const key = 'vbar|' + color;
  return _sprGet(key, 4, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, color);
    g.addColorStop(0.5, hexA(color, 0.8));
    g.addColorStop(1, hexA(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}

/* 法阵圆环（三层圈 + 24 刻度 + 符文点）：预渲染一次，之后只旋转 drawImage。
   ★ 原来每帧用 shadowBlur 画圈，软件光栅下一个法阵就能吃掉 60ms。 */
function _sprRing(color){
  const key = 'ring|' + color;
  return _sprGet(key, 256, 256, (c, w, h) => {
    const cx = w/2, cy = h/2, R = w/2 - 6;
    c.strokeStyle = color;
    c.globalAlpha = 0.95;
    c.lineWidth = 5;
    c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.stroke();
    c.globalAlpha = 0.62;
    c.lineWidth = 2.2;
    c.beginPath(); c.arc(cx, cy, R*0.78, 0, TAU); c.stroke();
    c.globalAlpha = 0.42;
    c.beginPath(); c.arc(cx, cy, R*0.52, 0, TAU); c.stroke();
    c.lineWidth = 2.6;
    c.globalAlpha = 0.8;
    for(let i = 0; i < 24; i++){
      const a = i/24*TAU;
      const r1 = R*0.80, r2 = i % 3 === 0 ? R*0.97 : R*0.90;
      c.beginPath();
      c.moveTo(cx + Math.cos(a)*r1, cy + Math.sin(a)*r1);
      c.lineTo(cx + Math.cos(a)*r2, cy + Math.sin(a)*r2);
      c.stroke();
    }
    /* 符文点 */
    c.globalAlpha = 0.55;
    c.fillStyle = color;
    for(let i = 0; i < 8; i++){
      const a = i/8*TAU + 0.2;
      c.beginPath(); c.arc(cx + Math.cos(a)*R*0.65, cy + Math.sin(a)*R*0.65, 3, 0, TAU); c.fill();
    }
  });
}

/* 火焰：地火/炉火共用的小火苗精灵 */
function _sprFlame(color){
  const key = 'flame|' + color;
  return _sprGet(key, 96, 96, (c, w, h) => {
    const g = c.createRadialGradient(w/2, h*0.62, 2, w/2, h*0.55, w*0.5);
    g.addColorStop(0, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.28, '#ffcc00');
    g.addColorStop(0.55, color);
    g.addColorStop(1, 'rgba(255,50,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(w/2, h*0.56, w*0.34, h*0.46, 0, 0, TAU); c.fill();
    c.globalAlpha = 0.85;
    c.beginPath(); c.ellipse(w/2, h*0.42, w*0.18, h*0.30, 0, 0, TAU); c.fill();
  });
}

function drawRoomMountain(pal, off, alpha){
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pal.far;
  const baseY = GY_TOP + 6;
  for(let k = -1; k < 4; k++){
    const bx = k * 640 - (off % 640);
    ctx.beginPath();
    ctx.moveTo(bx - 40, baseY);
    ctx.quadraticCurveTo(bx + 110, baseY - 210 - (k % 2) * 60, bx + 260, baseY);
    ctx.quadraticCurveTo(bx + 400, baseY - 150, bx + 620, baseY);
    ctx.lineTo(bx + 660, baseY + 30);
    ctx.lineTo(bx - 60, baseY + 30);
    ctx.closePath(); ctx.fill();
  }
  /* 山脊高光 */
  ctx.strokeStyle = hexA(pal.accent, 0.18);
  ctx.lineWidth = 2;
  for(let k = -1; k < 4; k++){
    const bx = k * 640 - (off % 640);
    ctx.beginPath();
    ctx.moveTo(bx + 110, baseY - 200);
    ctx.quadraticCurveTo(bx + 160, baseY - 120, bx + 230, baseY - 20);
    ctx.stroke();
  }
  ctx.restore();
}


/* 各道具的绘制包围盒（相对锚点：x 左边界 / y 上边界 / w / h） */
const _PROP_BOUNDS = {
  bamboo:  { x:-70,  y:-310, w:150, h:330 },
  deadTree:{ x:-82,  y:-224, w:170, h:240 },
  pine:    { x:-112, y:-286, w:230, h:300 },
  ruins:   { x:-104, y:-176, w:216, h:192 },
  mesa:    { x:-126, y:-130, w:246, h:146 },
  crystal: { x:-84,  y:-206, w:176, h:226 },
  rift:    { x:-104, y:-256, w:216, h:272 }
};

/* ★ 远景道具走精灵缓存：原来每帧 30 次左右的 stroke（一屏 15 个道具 ≈ 466 次），
   现在每个道具只 drawImage 一次，形状/配色完全一致。灯笼有摆动动画，不缓存。 */
function drawRoomProp(kind, x, baseY, scale, col, accent){
  const B = _PROP_BOUNDS[kind];
  if(!B){ _drawRoomPropOn(ctx, kind, x, baseY, scale, col, accent); return; }
  const spr = _sprGet('prop|' + kind + '|' + col + '|' + accent, B.w, B.h, function(c){
    _drawRoomPropOn(c, kind, -B.x, -B.y, 1, col, accent);
  });
  ctx.drawImage(spr, x + B.x * scale, baseY + B.y * scale, B.w * scale, B.h * scale);
}

function _drawRoomPropOn(c, kind, x, baseY, scale, col, accent){
  c.save();
  c.translate(x, baseY);
  c.scale(scale, scale);
  c.fillStyle = col;
  c.strokeStyle = col;

  if(kind === 'bamboo'){
    c.lineCap = 'round';
    for(let b = 0; b < 3; b++){
      const bx = (b - 1) * 22;
      const bh = 190 + b * 46;
      c.lineWidth = 9 - b * 1.5;
      c.beginPath(); c.moveTo(bx, 0); c.lineTo(bx + Math.sin(b) * 10, -bh); c.stroke();
      /* 竹节 */
      c.strokeStyle = hexA(accent, 0.35); c.lineWidth = 2;
      for(let j = 1; j < 4; j++){
        const yy = -bh * j / 4;
        c.beginPath(); c.moveTo(bx - 6, yy); c.lineTo(bx + 7, yy); c.stroke();
      }
      /* 叶 */
      c.strokeStyle = col;
      c.lineWidth = 3;
      for(let j = 0; j < 4; j++){
        const yy = -bh + j * 22;
        const dir = j % 2 ? 1 : -1;
        c.beginPath(); c.moveTo(bx, yy); c.quadraticCurveTo(bx + dir * 24, yy - 10, bx + dir * 40, yy - 4); c.stroke();
      }
    }
  } else if(kind === 'deadTree'){
    c.lineCap = 'round';
    c.lineWidth = 12;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-4, -120); c.stroke();
    c.lineWidth = 8;
    for(let b = 0; b < 4; b++){
      const yy = -40 - b * 24;
      const dir = b % 2 ? 1 : -1;
      c.beginPath(); c.moveTo(-3, yy); c.lineTo(dir * 44, yy - 46); c.stroke();
      c.lineWidth = 4;
      c.beginPath(); c.moveTo(dir * 44, yy - 46); c.lineTo(dir * 62, yy - 78); c.stroke();
      c.lineWidth = 8;
    }
  } else if(kind === 'pine'){
    for(let i = 0; i < 4; i++){
      const w = 92 - i * 18, yy = -30 - i * 44;
      c.beginPath();
      c.moveTo(-w, yy); c.lineTo(0, yy - 74); c.lineTo(w, yy);
      c.closePath(); c.fill();
    }
    c.fillRect(-8, -30, 16, 34);
  } else if(kind === 'ruins'){
    /* 断墙 + 立柱 */
    c.fillRect(-90, -150, 180, 150);
    c.fillStyle = '#000';
    c.globalAlpha = 0.18;
    c.fillRect(-90, -150, 180, 22);
    c.globalAlpha = 1;
    c.fillStyle = col;
    c.fillRect(-60, -86, 34, 86);
    c.fillRect(26, -66, 34, 66);
    /* 破口 */
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath();
    c.moveTo(-18, -150); c.lineTo(14, -112); c.lineTo(-6, -74); c.lineTo(-30, -104);
    c.closePath(); c.fill();
    c.fillStyle = hexA(accent, 0.5);
    c.fillRect(-90, -154, 180, 4);
  } else if(kind === 'crystal'){
    c.fillStyle = hexA('#7dffd4', 0.20);
    for(let i = 0; i < 5; i++){
      const cx = (i - 2) * 26;
      const hh = 70 + rndAt(i, 3) * 110;
      const ww = 12 + rndAt(i, 7) * 12;
      c.beginPath();
      c.moveTo(cx, 0); c.lineTo(cx - ww, -hh * 0.4); c.lineTo(cx, -hh); c.lineTo(cx + ww, -hh * 0.4);
      c.closePath(); c.fill();
      c.strokeStyle = hexA('#d8fff2', 0.55); c.lineWidth = 1.5; c.stroke();
      c.fillStyle = hexA('#7dffd4', 0.20);
    }
  } else if(kind === 'mesa'){
    c.beginPath();
    c.moveTo(-110, 0); c.lineTo(-80, -108); c.lineTo(60, -108); c.lineTo(100, 0);
    c.closePath(); c.fill();
    c.fillStyle = hexA(accent, 0.16);
    c.fillRect(-74, -108, 128, 8);
  } else if(kind === 'lantern'){
    /* 灯杆 + 悬灯 */
    c.lineWidth = 8;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -190); c.lineTo(46, -190); c.stroke();
    const ly = -152 + Math.sin((G ? G.t : 0) * 1.2) * 3;
    c.fillStyle = hexA('#b388ff', 0.30);
    c.beginPath(); c.arc(52, ly, 34, 0, TAU); c.fill();
    c.fillStyle = col;
    c.beginPath(); c.ellipse(52, ly, 13, 17, 0, 0, TAU); c.fill();
    c.fillStyle = hexA('#e8dcff', 0.85);
    c.beginPath(); c.arc(52, ly, 5, 0, TAU); c.fill();
  } else if(kind === 'rift'){
    /* 浮空岩 + 裂光 */
    for(let i = 0; i < 3; i++){
      const cx = (i - 1) * 60, cy = -90 - i * 48;
      c.beginPath();
      c.moveTo(cx - 26, cy); c.lineTo(cx, cy - 16); c.lineTo(cx + 26, cy); c.lineTo(cx, cy + 14);
      c.closePath(); c.fill();
    }
    c.strokeStyle = hexA(accent, 0.45);
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, -230); c.lineTo(-10, -140); c.lineTo(8, -90); c.stroke();
  }
  c.restore();
}

function drawRoomScenery(pal, camX){
  /* 远山 */
  drawRoomMountain(pal, camX * 0.10, 1.0);
  drawRoomMountain(pal, camX * 0.18 + 320, 0.65);

  /* 中层道具 */
  const midOff = camX * 0.36;
  const spacing = 250;
  const i0 = Math.floor(midOff / spacing) - 2;
  ctx.save();
  ctx.globalAlpha = 0.92;
  for(let i = i0; i < i0 + Math.ceil(VW / spacing) + 4; i++){
    const x = i * spacing - midOff;
    const sc = 0.72 + rndAt(i, 11) * 0.42;
    drawRoomProp(pal.prop, x, GY_TOP + 12, sc, pal.mid, pal.accent);
  }
  ctx.restore();

  /* 近层剪影（压暗，制造纵深） */
  const nearOff = camX * 0.66;
  const sp2 = 330;
  const j0 = Math.floor(nearOff / sp2) - 2;
  ctx.save();
  ctx.globalAlpha = 0.55;
  for(let i = j0; i < j0 + Math.ceil(VW / sp2) + 4; i++){
    const x = i * sp2 - nearOff;
    const sc = 0.9 + rndAt(i, 23) * 0.35;
    drawRoomProp(pal.prop, x, GY_BOTTOM - 6, sc, pal.near, pal.accent);
  }
  ctx.restore();
}

function drawSky(){
  const pal = roomPal();
  const bgimg = activeBgImg();
  if(bgimg){
    /* 实景山水：整屏铺底，远山/云海/月色由素材提供，下方叠加光晕、星尘与雾带 */
    ctx.drawImage(bgimg, 0, 0, VW, VH);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, GY_TOP + 40);
    g.addColorStop(0, pal.sky[0]);
    g.addColorStop(0.58, pal.sky[1]);
    g.addColorStop(1, pal.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, GY_TOP + 40);
  }

  /* 天光：位置随房间号变化；实景素材自带月亮，跳过程序光团避免双月亮 */
  if(!bgimg){
    const idx = roomPaletteIdx();
    const lx = VW * (0.18 + (idx % 4) * 0.22);
    const ly = 96 + (idx % 3) * 34;
    const lr = 74 + (idx % 3) * 20;
    const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, lr * 2.6);
    lg.addColorStop(0, hexA(pal.accent, 0.95));
    lg.addColorStop(0.20, hexA(pal.accent, 0.55));
    lg.addColorStop(1, hexA(pal.accent, 0));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(lx, ly, lr * 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = hexA(pal.accent, 0.9);
    ctx.beginPath(); ctx.arc(lx, ly, lr * 0.55, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* 星尘 */
  ctx.save();
  for(let i = 0; i < 42; i++){
    const sx = rndAt(i, 5) * VW;
    const sy = rndAt(i, 9) * (GY_TOP - 60);
    const tw = 0.35 + 0.65 * Math.abs(Math.sin((G ? G.t : 0) * 0.8 + i));
    ctx.globalAlpha = tw * 0.55;
    ctx.fillStyle = pal.accent;
    ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  ctx.restore();

  /* 云雾带 */
  const t = (G ? G.t : 0);
  ctx.save();
  ctx.globalAlpha = 0.5;
  for(let i = 0; i < 3; i++){
    const fogY = GY_TOP - 120 + i * 52;
    const off = (t * (7 + i * 4)) % (VW + 400);
    const fg = ctx.createLinearGradient(0, fogY, 0, fogY + 46);
    fg.addColorStop(0, 'rgba(255,255,255,0)');
    fg.addColorStop(0.5, pal.fog);
    fg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(-100 + off - (VW + 400), fogY, VW + 400, 46);
    ctx.fillRect(-100 + off, fogY, VW + 400, 46);
  }
  ctx.restore();
}

/* ★★v109 环境专属远景地标：不同地点画不同剪影，突出地貌差异 */
function drawPvpEnvScenery(env, camX){
  const w = env.weather, id = env.id;
  const t = (G ? G.t : 0);
  ctx.save();
  /* 远景山脉基底（统一）：层叠三角山脊 */
  const ridge=(baseY,amp,col,seed,par)=>{
    ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(0,GY_TOP+30);
    for(let x=-40;x<=VW+40;x+=18){
      const wx=x+camX*par;
      const y=baseY - Math.abs(Math.sin(wx*0.004+seed))*amp - Math.abs(Math.sin(wx*0.009+seed*2))*amp*0.4;
      ctx.lineTo(x,y);
    }
    ctx.lineTo(VW,GY_TOP+30); ctx.closePath(); ctx.fill();
  };
  ridge(GY_TOP+26, 118, env.pal.far, 1.2, 0.06);
  ridge(GY_TOP+40, 74, env.pal.mid, 3.7, 0.12);

  if(id==='leifeng'){
    /* 雷峰塔：远山间一座层叠塔剪影 */
    const tx=VW*0.72-camX*0.14, ty=GY_TOP+30;
    ctx.fillStyle=env.pal.near;
    for(let lv=0;lv<5;lv++){
      const bw=74-lv*10, by=ty-90-lv*30;
      ctx.fillRect(tx-bw/2, by, bw, 26);
      ctx.beginPath(); ctx.moveTo(tx-bw/2-8,by); ctx.lineTo(tx,by-14); ctx.lineTo(tx+bw/2+8,by); ctx.closePath(); ctx.fill();
    }
    ctx.fillRect(tx-3, ty-250, 6, 22);
  } else if(id==='sanxia'){
    /* 三峡：两岸陡崖 + 江面水痕 */
    ctx.fillStyle=env.pal.near;
    ctx.beginPath(); ctx.moveTo(0,GY_TOP+30); ctx.lineTo(0,GY_TOP-70);
    ctx.lineTo(150,GY_TOP-30); ctx.lineTo(230,GY_TOP+30); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(VW,GY_TOP+30); ctx.lineTo(VW,GY_TOP-90);
    ctx.lineTo(VW-180,GY_TOP-40); ctx.lineTo(VW-260,GY_TOP+30); ctx.closePath(); ctx.fill();
    ctx.strokeStyle=hexA(env.pal.accent,0.28); ctx.lineWidth=2;
    for(let i=0;i<4;i++){
      const yy=GY_TOP+14+i*13, off=(t*40+i*37)%160;
      ctx.beginPath(); ctx.moveTo(-160+off, yy); ctx.lineTo(VW, yy+3); ctx.stroke();
    }
  } else if(id==='tianshan' || id==='kunlun' || id==='taishan'){
    /* 雪山/山巅：山峰加白色雪冠 */
    const snow=(id==='tianshan');
    ctx.fillStyle=env.pal.near;
    for(let i=-1;i<5;i++){
      const px=i*300 - (camX*0.18)%300, py=GY_TOP+34, ph=120+((i*37)%3)*26;
      ctx.beginPath(); ctx.moveTo(px-140,py); ctx.lineTo(px,py-ph); ctx.lineTo(px+140,py); ctx.closePath(); ctx.fill();
      if(snow){ ctx.fillStyle=hexA('#ffffff',0.55); ctx.beginPath();
        ctx.moveTo(px,py-ph); ctx.lineTo(px-34,py-ph+46); ctx.lineTo(px,py-ph+30); ctx.lineTo(px+34,py-ph+46); ctx.closePath(); ctx.fill();
        ctx.fillStyle=env.pal.near; }
    }
    if(id==='taishan'){
      /* 云海：山腰横向云带 */
      ctx.fillStyle=hexA('#ffe6cc',0.16);
      for(let i=0;i<3;i++){ const yy=GY_TOP+8+i*22; ctx.fillRect(0,yy,VW,14); }
    }
  } else {
    /* 江南竹林：江岸竹影 */
    ctx.globalAlpha=0.5;
    for(let i=0;i<16;i++){
      const bx=((i*97 - camX*0.2)+VW*2)%(VW+80)-40, bh=70+rndAt(i,31)*60;
      ctx.strokeStyle=env.pal.mid; ctx.lineWidth=3+rndAt(i,7)*2;
      ctx.beginPath(); ctx.moveTo(bx,GY_TOP+30); ctx.lineTo(bx+4,GY_TOP+30-bh); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFarScenery(){
  /* 实景山水已含远山与云海，跳过程序三角山脊/道具剪影，避免两层叠图打架 */
  if(activeBgImg()) return;
  const pal = roomPal();
  const camX = (G && G.camera) ? G.camera.x : 0;
  if(typeof G !== 'undefined' && G && G.isPvp && G.pvpEnv!=null){
    const env = PVP_ENVIRONMENTS[G.pvpEnv];
    if(env){ drawPvpEnvScenery(env, camX); return; }
  }
  drawRoomScenery(pal, camX);
}

/* ★★v109 环境天气层：每帧动态粒子，覆盖天空+地面，营造风/雨/雷/雪/云/水氛围。
   只在练习模式绘制，确定性伪随机避免闪烁，低透明不遮挡角色。 */
function drawPvpWeather(){
  if(typeof G === 'undefined' || !G || !G.isPvp || G.pvpEnv==null) return;
  const env = PVP_ENVIRONMENTS[G.pvpEnv]; if(!env) return;
  const w = env.weather, t = (G.t||0);
  ctx.save();
  if(w==='rain' || w==='thunder'){
    /* 雨丝：斜向快速下落 */
    ctx.strokeStyle = hexA(env.pal.accent, w==='thunder'?0.30:0.34);
    ctx.lineWidth = 1.4;
    for(let i=0;i<110;i++){
      const sx=rndAt(i,41)*VW, sp=520+rndAt(i,17)*260;
      const sy=((t*sp + rndAt(i,53)*VH)%(VH+120))-60;
      const len=16+rndAt(i,23)*14;
      ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(sx-5,sy+len); ctx.stroke();
    }
    if(w==='thunder'){
      /* 间歇闪电：整屏短促泛白 + 折线电光 */
      const cyc=t%7.5;
      if(cyc<0.22){
        const a=0.30*(1-cyc/0.22);
        ctx.fillStyle='rgba(210,205,255,'+a+')'; ctx.fillRect(0,0,VW,VH);
        ctx.strokeStyle='rgba(235,230,255,'+(a*2.4)+')'; ctx.lineWidth=2.4;
        const lx=rndAt(Math.floor(t*10),3)*VW;
        ctx.beginPath(); ctx.moveTo(lx,0);
        let yy=0,xx=lx; while(yy<GY_TOP){ yy+=26; xx+=(rndAt(Math.floor(t*10)+yy,7)-0.5)*70; ctx.lineTo(xx,yy); }
        ctx.stroke();
      }
    }
  } else if(w==='snow'){
    /* 雪花：缓慢飘落 + 左右摇摆 */
    ctx.fillStyle=hexA('#ffffff',0.75);
    for(let i=0;i<90;i++){
      const sx=rndAt(i,11)*VW + Math.sin(t*0.8+i)*22;
      const sp=38+rndAt(i,29)*46;
      const sy=((t*sp + rndAt(i,37)*VH)%(VH+40))-20;
      const r=1.2+rndAt(i,19)*2.2;
      ctx.beginPath(); ctx.arc(sx,sy,r,0,TAU); ctx.fill();
    }
  } else if(w==='wind'){
    /* 风线：横向高速掠过的流线 */
    ctx.strokeStyle=hexA(env.pal.accent,0.26); ctx.lineWidth=1.6;
    for(let i=0;i<46;i++){
      const speed=280+rndAt(i,13)*360;
      const sy=rndAt(i,43)*(VH-30)+10;
      const sx=((t*speed + rndAt(i,59)*VW)%(VW+260))-130;
      const len=40+rndAt(i,67)*90;
      ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(sx+len,sy-3); ctx.stroke();
    }
  } else if(w==='cloud'){
    /* 云海：低透明横向雾团缓缓流动 */
    ctx.globalAlpha=0.18;
    for(let i=0;i<7;i++){
      const off=(t*(10+i*3)+i*260)%(VW+520)-260;
      const cy=GY_TOP-30+i*8;
      const rg=ctx.createRadialGradient(off,cy,4,off,cy,150);
      rg.addColorStop(0,hexA('#ffe6cc',0.9)); rg.addColorStop(1,hexA('#ffe6cc',0));
      ctx.fillStyle=rg; ctx.beginPath(); ctx.arc(off,cy,150,0,TAU); ctx.fill();
    }
  } else if(w==='water'){
    /* 江面波光：地面上部横向粼光 */
    ctx.strokeStyle=hexA(env.pal.accent,0.30); ctx.lineWidth=2;
    for(let i=0;i<26;i++){
      const sy=GY_TOP+18+rndAt(i,71)*(GY_BOTTOM-GY_TOP-20);
      const off=(t*(30+rndAt(i,33)*50)+rndAt(i,47)*VW)%VW;
      ctx.beginPath(); ctx.moveTo(off,sy); ctx.lineTo(off+18+rndAt(i,57)*30,sy); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGround(){
  const pal = roomPal();
  const camX = (G && G.camera) ? G.camera.x : 0;
  const bgimg = activeBgImg();
  const g = ctx.createLinearGradient(0, GY_TOP, 0, GY_BOTTOM + 30);
  if(bgimg){
    /* 实景背景底部山原透出，地面只压一层淡暗色，保证角色脚下对比 */
    g.addColorStop(0, hexA(pal.ground[0], 0.48));
    g.addColorStop(1, hexA(pal.ground[1], 0.72));
  } else {
    g.addColorStop(0, pal.ground[0]);
    g.addColorStop(1, pal.ground[1]);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, GY_TOP, VW, VH - GY_TOP);

  /* 透视地砖：随房间色调整 */
  ctx.strokeStyle = hexA(pal.accent, 0.10);
  ctx.lineWidth = 1;
  for(let i = 1; i <= 9; i++){
    const yy = GY_TOP + (i / 9) * (i / 9) * GY_DEPTH;
    ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(VW, yy); ctx.stroke();
  }
  /* ★★ v80 五身位轨道线：玩家与怪物只能站在这 5 条线上，普攻只命中同线目标。
     显示出来让玩家一眼判断「我和敌人是否在同一身位」，避免疑惑普攻为何打空。 */
  if(typeof LANE_Y !== 'undefined'){
    ctx.save();
    ctx.setLineDash([14, 10]);
    ctx.lineWidth = 1.5;
    for(let i=0;i<LANE_COUNT;i++){
      const ly = laneY(i);
      /* 中间轨道（玩家开局默认轨道 2）稍亮，其余更淡 */
      ctx.strokeStyle = hexA(pal.accent, i === 2 ? 0.30 : 0.18);
      ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(VW, ly); ctx.stroke();
    }
    ctx.restore();
  }
  /* 纵向砖缝（跟随相机） */
  const off = camX * 0.6 % 120;
  for(let i = -2; i < VW / 120 + 2; i++){
    const x = i * 120 - off;
    ctx.beginPath();
    ctx.moveTo(x, GY_TOP);
    ctx.lineTo(x + (x - VW / 2) * 0.16, VH);
    ctx.stroke();
  }
  /* 地表高光 */
  const hg = ctx.createLinearGradient(0, GY_TOP, 0, GY_TOP + 26);
  hg.addColorStop(0, hexA(pal.accent, 0.20));
  hg.addColorStop(1, hexA(pal.accent, 0));
  ctx.fillStyle = hg;
  ctx.fillRect(0, GY_TOP, VW, 26);

  /* 房间角落的花草/碎石点缀 */
  ctx.save();
  ctx.globalAlpha = 0.35;
  for(let i = 0; i < 18; i++){
    const rx = (rndAt(i, 31) * (VW + 400) - camX * 0.85) % (VW + 400);
    const ry = GY_TOP + 16 + rndAt(i, 37) * (GY_DEPTH - 20);
    ctx.fillStyle = pal.near;
    ctx.beginPath();
    ctx.ellipse(rx < 0 ? rx + VW + 400 : rx, ry, 8 + rndAt(i, 41) * 12, 3, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  /* ★ 篮球终结者：变球后战场切换为篮球场（木地板 + 标线 + 篮筐） */
  drawHoopsCourtFx();
  /* ★ 投篮粉丝弹幕（喝彩 / 鼓励吐槽），画在场地层之上 */
  if(typeof drawHoopsDanmaku === 'function') drawHoopsDanmaku();
}

/* 篮球场覆盖：仅在篮球技能开球期间显示；画地板、两分/三分标线与右侧篮筐 */
function drawHoopsCourtFx(){
  if(!G || !G._hoopsCourt || !G._hoopsCourt.active) return;
  const c = G._hoopsCourt;
  ctx.save();
  /* 木地板半透明覆盖 */
  ctx.globalAlpha = 0.62;
  ctx.fillStyle = '#8a5a2e';
  ctx.fillRect(0, GY_TOP, VW, GY_DEPTH);
  ctx.globalAlpha = 1;
  /* 木纹横条 */
  ctx.strokeStyle = 'rgba(255,214,150,0.14)'; ctx.lineWidth = 1;
  for(let i = 1; i < 9; i++){
    const yy = GY_TOP + i * (GY_DEPTH / 9);
    ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(VW, yy); ctx.stroke();
  }
  /* 场地白线：两分/三分弧线与禁区框已按要求移除，仅保留中线 */
  ctx.strokeStyle = 'rgba(255,255,255,0.78)'; ctx.lineWidth = 2;
  const dir = c.dir || 1;
  /* 中线 */
  ctx.beginPath(); ctx.moveTo(VW/2, GY_TOP); ctx.lineTo(VW/2, GY_BOTTOM); ctx.stroke();
  /* 篮筐：侧视篮球架，立柱落到第二三行中间纵深（不悬浮高空、不贴最前排）；篮板朝向角色，篮圈向场地伸出 */
  const bx = c.hoopX;
  const groundY = 555;              /* 行2(535)与行3(575)中间纵深 */
  const sc = depthScale(groundY);
  const boardW = 80*sc, boardH = 96*sc;
  const boardBot = groundY - 12*sc;
  const boardTop = boardBot - boardH;
  const rimY = boardBot - 46*sc;
  const boardLeft = dir > 0 ? bx - boardW : bx;
  /* 立柱（板后侧、端线外），由中排地面接篮板 */
  ctx.strokeStyle = '#5a6670'; ctx.lineWidth = 6*sc;
  ctx.beginPath(); ctx.moveTo(bx, groundY); ctx.lineTo(bx, boardBot); ctx.stroke();
  /* 篮板（灰蓝实板 + 深色边框） */
  ctx.fillStyle = 'rgba(148,168,184,0.72)';
  ctx.strokeStyle = '#33414d'; ctx.lineWidth = 2;
  ctx.fillRect(boardLeft, boardTop, boardW, boardH);
  ctx.strokeRect(boardLeft, boardTop, boardW, boardH);
  /* 板上瞄准小框，靠场地一侧 */
  const boxW = 24*sc, boxH = 17*sc;
  const boxX = dir > 0 ? boardLeft + 12*sc : boardLeft + boardW - boxW - 12*sc;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(boxX, boardTop + 30*sc, boxW, boxH);
  /* 篮圈：从板朝场地侧缘水平伸出，实心橙圈 */
  const rimX = boardLeft + (dir > 0 ? -7*sc : boardW + 7*sc);
  ctx.fillStyle = '#ff7a3c';
  ctx.beginPath(); ctx.ellipse(rimX, rimY, 15*sc, 5.5*sc, 0, 0, TAU); ctx.fill();
  /* 篮网 */
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1;
  for(let i = -2; i <= 2; i++){
    ctx.beginPath();
    ctx.moveTo(rimX + i*6*sc, rimY + 3*sc);
    ctx.lineTo(rimX + i*4*sc, rimY + 26*sc);
    ctx.stroke();
  }
  ctx.restore();
}

function drawShadow(x,y,w,alpha){
  const sc = depthScale(y);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1,w*sc), Math.max(0.1,w*sc*0.3), 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawFighter(o){
  const sc = depthScale(o.y)*o.scale;
  
  /* ★ 根据武器类型调整体型（DNF风格职业区别） */
  let bodyMul = 1.0;
  if(o.weapon === 'sword') bodyMul = 1.0;      // 剑士：标准体型
  else if(o.weapon === 'blade') bodyMul = 0.95; // 剑客（大刀）：矮壮
  else if(o.weapon === 'spear') bodyMul = 1.1; // 枪手（长枪）：高瘦
  else if(o.weapon === 'fist') bodyMul = 0.9;  // 格斗家（手套）：矮壮肌肉型
  
  const px = o.x, py = o.y - o.h;
  const pal = o.pal, facing = o.facing || 1;
  const lean = o.bodyLean || 0, knee = o.kneeBend || 0;
  const legPose = o.legPose || 0;
  ctx.save();
  ctx.translate(px, py); ctx.scale(facing*bodyMul, bodyMul); ctx.scale(sc,sc);
  ctx.rotate(lean); ctx.translate(0, lean*30 + knee*0.5);
  /* ★ 陀螺侠：后备简笔画层同样做龙卷风式左右回旋（头朝上，不翻滚） */
  if((G.t||0) < (o.spinUntil||0) && (o.spinAngle||0)){
    const yaw = Math.cos(o.spinAngle);
    const sway = Math.sin(o.spinAngle) * 12;
    ctx.translate(sway, -35); ctx.scale(yaw, 1); ctx.translate(-sway, 35);
  }
  const isRunning = o.pose === 'run';
  const legSwing = isRunning ? Math.sin(o.walkPhase) : 0;
  const bodyBob = isRunning ? Math.abs(Math.sin(o.walkPhase))*3 : 0;
  ctx.translate(0, -bodyBob);
  const drawLeg = (isFront, swing)=>{
    const hipX = isFront?4:-4, hipY = -35;
    /* 弓步姿态：前腿弯曲前弓，后腿蹬直 */
    const poseFront = isFront ? legPose : -legPose*0.3;
    const poseBack = isFront ? -legPose*0.5 : legPose*0.7;
    const kneeX = hipX+swing*15+poseFront*12, kneeY = hipY+18-Math.abs(legPose)*3;
    const footX = hipX+swing*20+poseFront*22+poseBack*8, footY = 0;
    ctx.strokeStyle = pal.pants; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.stroke();
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath(); ctx.ellipse(footX+3, footY, 8, 4, 0, 0, TAU); ctx.fill();
  };
  drawLeg(false, -legSwing);
  ctx.fillStyle = pal.cloth;
  ctx.beginPath(); ctx.moveTo(-12,-34); ctx.lineTo(12,-34); ctx.quadraticCurveTo(18,-50,16,-65); ctx.quadraticCurveTo(0,-70,-16,-65); ctx.quadraticCurveTo(-18,-50,-12,-34); ctx.fill();
  ctx.fillStyle = pal.belt; ctx.fillRect(-13,-42,26,6);
  ctx.fillStyle = '#d8b040'; ctx.fillRect(-3,-42,6,6);
  const headY = -82;
  ctx.fillStyle = pal.skin; ctx.beginPath(); ctx.roundRect(-4,-72,8,8,2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, headY, 11, 13, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = pal.hat; ctx.beginPath(); ctx.arc(0, headY-3, 12, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = (o.isPlayer?'#5ee7ff':'#ff4a3a'); ctx.beginPath(); ctx.arc(5, headY, 2, 0, TAU); ctx.fill();
  drawLeg(true, legSwing);
  /* 后臂（左手） - 计算终点，稍后由武器覆盖 */
  const bUAng = o.backUpperArmAng!==undefined?o.backUpperArmAng:1.65;
  const bFAng = o.backForeArmAng!==undefined?o.backForeArmAng:0.25;
  const bSx = -6, bSy = -62;
  const bEx = bSx+Math.cos(bUAng)*20, bEy = bSy+Math.sin(bUAng)*20;
  const bWx = bEx+Math.cos(bUAng+bFAng)*18, bWy = bEy+Math.sin(bUAng+bFAng)*18;
  ctx.strokeStyle = pal.cloth; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(bSx, bSy); ctx.lineTo(bEx, bEy); ctx.stroke();
  ctx.strokeStyle = pal.skin; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(bEx, bEy); ctx.lineTo(bWx, bWy); ctx.stroke();
  /* 前臂（右手） */
  const uAng = o.upperArmAng!==undefined?o.upperArmAng:1.65;
  const fAng = o.foreArmAng!==undefined?o.foreArmAng:0.25;
  const wAng = o.weaponAng!==undefined?o.weaponAng:-0.6;
  const sx = 8, sy = -62;
  const ex = sx+Math.cos(uAng)*20, ey = sy+Math.sin(uAng)*20;
  const wx = ex+Math.cos(uAng+fAng)*18, wy = ey+Math.sin(uAng+fAng)*18;
  ctx.strokeStyle = pal.cloth; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = pal.skin; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(wx, wy); ctx.stroke();
  /* ★ 修复：武器始终水平，尖端朝向前方 */
  const weaponDrawAng = 0; /* 武器始终水平 */
  drawWeaponWithHands(o.weapon, wx, wy, weaponDrawAng, pal.skin, bWx, bWy, uAng+fAng);
  /* ★ 修复：后手画在武器之上，位置对齐水平武器的握把 */
  if(o.weapon && o.weapon !== 'fist'){
    let gripOffsetX = 6, gripOffsetY = 0;
    if(o.weapon === 'blade'){ gripOffsetX = -10; }
    else if(o.weapon === 'spear'){ gripOffsetX = -4; }
    else if(o.weapon === 'axe'){ gripOffsetX = 3; }
    /* 水平武器：握把位置直接在手腕沿水平方向偏移 */
    const backHandX = wx + gripOffsetX; /* cos(0)=1, sin(0)=0 */
    const backHandY = wy;
    ctx.fillStyle = pal.skin;
    ctx.beginPath(); ctx.ellipse(backHandX, backHandY, 5, 4.5, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
/* ★ 撼山者手中战斧（对齐立绘）：深褐长柄 + 铜箍缠绳 + 双月牙乌钢斧刃 + 中脊尖刺
   握点在原点，斧刃朝 +X（正向）；技能/投射物/巨兵虚影全用它，保证“都是手里这把斧” */
function drawAxeShape(){
  ctx.fillStyle = '#4a3220'; ctx.fillRect(-52, -3.2, 112, 6.4);              /* 长柄 */
  ctx.fillStyle = '#6d4a2b'; ctx.fillRect(-52, -2.2, 112, 1.5);
  ctx.fillStyle = '#c9a227'; ctx.fillRect(-57, -4.8, 6.5, 9.6);              /* 柄尾铜箍 */
  ctx.fillStyle = '#2f2115';
  for(let i=0;i<4;i++) ctx.fillRect(-33 + i*10, -3.2, 4, 6.4);               /* 握把缠绳 */
  ctx.fillStyle = '#2b3038';
  ctx.beginPath(); ctx.roundRect(44, -9, 18, 18, 3); ctx.fill();             /* 斧头基座 */
  /* 上下双月牙刃 */
  ctx.fillStyle = '#4a5460';
  ctx.beginPath();
  ctx.moveTo(52, -8);
  ctx.quadraticCurveTo(66, -40, 97, -31);
  ctx.quadraticCurveTo(76, -20, 62, -6);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(52, 8);
  ctx.quadraticCurveTo(66, 40, 97, 31);
  ctx.quadraticCurveTo(76, 20, 62, 6);
  ctx.closePath(); ctx.fill();
  /* 刃口高光 */
  ctx.strokeStyle = '#95a2b3'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(56, -9); ctx.quadraticCurveTo(68, -36, 95, -30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(56, 9);  ctx.quadraticCurveTo(68, 36, 95, 30);  ctx.stroke();
  /* 中脊尖刺 */
  ctx.fillStyle = '#8d99a8';
  ctx.beginPath(); ctx.moveTo(58, -2.6); ctx.lineTo(87, 0); ctx.lineTo(58, 2.6); ctx.closePath(); ctx.fill();
}

function drawWeaponWithHands(type, wx, wy, ang, skinColor, bWx, bWy, frontArmAngle){
  if(!type){
    /* 空手：画两个拳头 */
    ctx.fillStyle = skinColor;
    ctx.beginPath(); ctx.arc(wx,wy,7,0,TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(bWx,bWy,6,0,TAU); ctx.fill();
    return;
  }
  ctx.save(); ctx.translate(wx,wy); ctx.rotate(ang);
  const metal = '#d0e4f5', wood = '#5a3a1a';
  if(type === 'sword'){
    ctx.fillStyle = wood; ctx.fillRect(-2,-2.5,17,5);
    ctx.fillStyle = '#d8b040'; ctx.beginPath(); ctx.roundRect(15,-7,4,14,2); ctx.fill();
    ctx.fillStyle = metal; ctx.beginPath(); ctx.moveTo(19,-2.5); ctx.lineTo(85,-1.5); ctx.lineTo(95,0); ctx.lineTo(85,1.5); ctx.lineTo(19,2.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(19,-0.5,70,1);
    /* 前手 - 握剑柄 */
    ctx.fillStyle = skinColor;
    ctx.beginPath(); ctx.ellipse(6, 0, 6, 5, 0, 0, TAU); ctx.fill();
    /* 手指细节 */
    ctx.strokeStyle = skinColor; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(3,-4); ctx.lineTo(3,-6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6,-4.5); ctx.lineTo(6,-7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9,-4); ctx.lineTo(9,-6); ctx.stroke();
    /* 后手 - 辅助握柄（稍偏后） */
    ctx.fillStyle = skinColor;
    ctx.beginPath(); ctx.ellipse(1, 0, 5, 4.5, 0.1, 0, TAU); ctx.fill();
  } else if(type === 'blade'){
    /* ★ 长柄朴刀（贴合刀客立绘手中刀）：藏青长杆 + 鎏金护手/柄尾 + 红缨 + 弧形暗钢单刃 */
    ctx.fillStyle = '#232a3d'; ctx.fillRect(-58,-2.6,72,5.2);
    ctx.fillStyle = '#3a4a6b'; ctx.fillRect(-58,-1,72,1.6);
    /* 鎏金柄尾 + 红缨 */
    ctx.fillStyle = '#c9a227'; ctx.beginPath(); ctx.roundRect(-62,-4,7,8,2.5); ctx.fill();
    ctx.fillStyle = '#c0252b';
    ctx.beginPath(); ctx.moveTo(-58,-2); ctx.quadraticCurveTo(-70,2,-64,10); ctx.quadraticCurveTo(-58,4,-55,2); ctx.closePath(); ctx.fill();
    /* 鎏金护手盘 */
    ctx.fillStyle = '#c9a227'; ctx.beginPath(); ctx.ellipse(15,0,5,9.5,0,0,TAU); ctx.fill();
    ctx.fillStyle = '#e8cf6e'; ctx.beginPath(); ctx.ellipse(15,0,2.6,6.5,0,0,TAU); ctx.fill();
    /* 刀身：弧形单刃，暗钢色 */
    ctx.fillStyle = '#3c4356';
    ctx.beginPath();
    ctx.moveTo(19,-3.2);
    ctx.quadraticCurveTo(62,-16,102,-4.5);
    ctx.quadraticCurveTo(104,-1,100,2.2);
    ctx.quadraticCurveTo(60,7,19,4.2);
    ctx.closePath(); ctx.fill();
    /* 刃口高光 */
    ctx.strokeStyle = '#aebdd2'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(20,3.4); ctx.quadraticCurveTo(60,6.2,99,1.6); ctx.stroke();
    /* 前手 - 握刀柄 */
    ctx.fillStyle = skinColor;
    ctx.beginPath(); ctx.ellipse(-4, 0, 6, 5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = skinColor; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-7,-4); ctx.lineTo(-7,-6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4,-4.5); ctx.lineTo(-4,-7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-1,-4); ctx.lineTo(-1,-6); ctx.stroke();
    /* 后手 */
    ctx.fillStyle = skinColor;
    ctx.beginPath(); ctx.ellipse(-10, 0, 5, 4.5, 0.1, 0, TAU); ctx.fill();
  } else if(type === 'spear'){
    ctx.fillStyle = wood; ctx.fillRect(-10,-1.5,95,3);
    ctx.fillStyle = metal; ctx.beginPath(); ctx.moveTo(78,0); ctx.lineTo(100,-4); ctx.lineTo(105,0); ctx.lineTo(100,4); ctx.closePath(); ctx.fill();
    /* 前手 - 握枪杆中前部 */
    ctx.fillStyle = skinColor;
    ctx.beginPath(); ctx.ellipse(20, 0, 5, 5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = skinColor; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(18,-4); ctx.lineTo(18,-5.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(20,-4.5); ctx.lineTo(20,-6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(22,-4); ctx.lineTo(22,-5.5); ctx.stroke();
    /* 后手 - 握枪杆尾部 */
    ctx.fillStyle = skinColor;
    ctx.beginPath(); ctx.ellipse(-4, 0, 5, 5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = skinColor; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6,-4); ctx.lineTo(-6,-5.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4,-4.5); ctx.lineTo(-4,-6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2,-4); ctx.lineTo(-2,-5.5); ctx.stroke();
  } else if(type === 'axe'){
    /* ★ 手中战斧（与立绘同款） */
    drawAxeShape();
    /* 前手 */
    ctx.fillStyle = skinColor;
    ctx.beginPath(); ctx.ellipse(10, 0, 6, 5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = skinColor; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(8,-4); ctx.lineTo(8,-6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10,-4.5); ctx.lineTo(10,-7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12,-4); ctx.lineTo(12,-6); ctx.stroke();
    /* 后手 */
    ctx.fillStyle = skinColor;
    ctx.beginPath(); ctx.ellipse(3, 0, 5, 4.5, 0.1, 0, TAU); ctx.fill();
  } else if(type === 'dual'){
    ctx.fillStyle = metal; ctx.fillRect(10,-2,50,4); ctx.fillRect(10,-20,50,4);
    /* 前手 */
    ctx.fillStyle = skinColor;
    ctx.beginPath(); ctx.ellipse(18, -1, 5, 5, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(18, -19, 5, 5, 0, 0, TAU); ctx.fill();
  } else if(type === 'fist'){
    /* 拳法：不画武器，画拳头 */
    ctx.fillStyle = skinColor;
    ctx.beginPath(); ctx.ellipse(5, 0, 7, 6, 0, 0, TAU); ctx.fill();
    /* 指关节 */
    ctx.fillStyle = '#d4b896';
    ctx.beginPath(); ctx.arc(8, -3, 2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(10, 0, 2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(8, 3, 2, 0, TAU); ctx.fill();
  } else if(type === 'bomber'){
    /* 炸弹专家：手持爆破弹匣——深色弹体+橙色引信火花 */
    ctx.fillStyle = '#4a4a52'; ctx.beginPath(); ctx.roundRect(2,-9,30,18,8); ctx.fill();
    ctx.fillStyle = '#ff8a3d'; ctx.fillRect(2,-9,6,18);
    ctx.fillStyle = '#ffd08a'; ctx.beginPath(); ctx.arc(34,-10,4,0,TAU); ctx.fill();
    ctx.fillStyle = skinColor; ctx.beginPath(); ctx.ellipse(10,0,6,5,0,0,TAU); ctx.fill();
  } else if(type === 'wind'){
    /* 御风客：一柄青白风刃折扇 */
    ctx.fillStyle = '#a8f0ff'; ctx.beginPath(); ctx.moveTo(6,0); ctx.lineTo(52,-16); ctx.lineTo(58,0); ctx.lineTo(52,16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth=1.5;
    for(let i=1;i<4;i++){ ctx.beginPath(); ctx.moveTo(6,0); ctx.lineTo(6+i*14, -16+i*4); ctx.stroke(); }
    ctx.fillStyle = skinColor; ctx.beginPath(); ctx.ellipse(8,0,5,4,0,0,TAU); ctx.fill();
  } else if(type === 'earth'){
    /* 息壤：赭黄石质短杖，顶端岩晶 */
    ctx.fillStyle = '#7a5a2a'; ctx.fillRect(4,-3,52,6);
    ctx.fillStyle = '#c9a227'; ctx.beginPath(); ctx.moveTo(56,-3); ctx.lineTo(66,-9); ctx.lineTo(72,0); ctx.lineTo(66,9); ctx.lineTo(56,3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = skinColor; ctx.beginPath(); ctx.ellipse(12,0,6,5,0,0,TAU); ctx.fill();
  } else if(type === 'jiangshi'){
    /* 将臣：暗红血爪——三道利刃 */
    ctx.fillStyle = '#c8324a';
    for(let i=-1;i<=1;i++){ ctx.beginPath(); ctx.moveTo(8,i*7); ctx.lineTo(46,i*11); ctx.lineTo(34,i*7+3); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = skinColor; ctx.beginPath(); ctx.ellipse(10,0,6,6,0,0,TAU); ctx.fill();
  } else if(type === 'ghost'){
    /* 鬼王：幽绿锁魂幡杆 */
    ctx.fillStyle = '#26332e'; ctx.fillRect(6,-2,54,4);
    ctx.fillStyle = '#39d9a0'; ctx.beginPath(); ctx.moveTo(60,-2); ctx.lineTo(78,0); ctx.lineTo(60,2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(66,0,6,0,TAU); ctx.globalAlpha=0.5; ctx.fill(); ctx.globalAlpha=1;
    ctx.fillStyle = skinColor; ctx.beginPath(); ctx.ellipse(12,0,5,4,0,0,TAU); ctx.fill();
  } else if(type === 'demon'){
    /* 妖圣：妖紫兽爪巨刃 */
    ctx.fillStyle = '#c04aff'; ctx.beginPath(); ctx.moveTo(6,-4); ctx.lineTo(60,-14); ctx.lineTo(70,0); ctx.lineTo(48,8); ctx.lineTo(6,4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(20,-2,32,1.5);
    ctx.fillStyle = skinColor; ctx.beginPath(); ctx.ellipse(10,0,6,5,0,0,TAU); ctx.fill();
  }
  ctx.restore();
}
/* ★v137 新9职业物象投射物绘制：按职业标志物画 2D 几何物象（飞出去的就是标志物本身） */
function drawShapeParticle(ctx, x, y, o){
  const shape = o.shape || 'orb';
  const s = (o.size || 16);
  const c = o.color || '#ffffff';
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = c; ctx.fillStyle = c;
  ctx.lineWidth = Math.max(1.4, s * 0.16);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch(shape){
    case 'page':
      ctx.globalAlpha = 0.92;
      ctx.strokeRect(-s*0.6, -s*0.75, s*1.2, s*1.5);
      ctx.beginPath(); ctx.moveTo(s*0.6, -s*0.35); ctx.lineTo(s*0.2, -s*0.75); ctx.closePath(); ctx.fill();
      break;
    case 'chain':
      ctx.beginPath(); ctx.ellipse(-s*0.35, 0, s*0.42, s*0.26, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse( s*0.35, 0, s*0.42, s*0.26, 0, 0, TAU); ctx.stroke();
      break;
    case 'book':
      ctx.globalAlpha = 0.92;
      ctx.strokeRect(-s*0.6, -s*0.5, s*1.2, s);
      ctx.beginPath(); ctx.moveTo(0, -s*0.5); ctx.lineTo(0, s*0.5); ctx.stroke();
      break;
    case 'chess':
      ctx.beginPath(); ctx.arc(0, -s*0.15, s*0.42, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s*0.5, s*0.5); ctx.lineTo(s*0.5, s*0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s*0.28, s*0.2); ctx.lineTo(s*0.28, s*0.2); ctx.stroke();
      break;
    case 'board':
      ctx.globalAlpha = 0.85;
      ctx.strokeRect(-s*0.6, -s*0.6, s*1.2, s*1.2);
      ctx.beginPath();
      ctx.moveTo(0, -s*0.6); ctx.lineTo(0, s*0.6);
      ctx.moveTo(-s*0.6, 0); ctx.lineTo(s*0.6, 0);
      ctx.stroke();
      break;
    case 'mirror':
      ctx.beginPath(); ctx.arc(0, 0, s*0.55, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s*0.3, -s*0.3); ctx.lineTo(s*0.15, -s*0.3); ctx.lineTo(-s*0.05, s*0.15); ctx.closePath(); ctx.fill();
      break;
    case 'hammer':
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-s*0.55, -s*0.4, s*1.1, s*0.5);
      ctx.strokeStyle = c; ctx.strokeRect(-s*0.55, -s*0.4, s*1.1, s*0.5);
      ctx.beginPath(); ctx.moveTo(0, s*0.1); ctx.lineTo(0, s*0.85); ctx.stroke();
      break;
    case 'ball':
      ctx.beginPath(); ctx.arc(0, 0, s*0.5, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, s*0.5, 0.6, Math.PI - 0.6); ctx.stroke();
      break;
    case 'bill': {
      /* 红色百元纸币：票面矩形 + 金边 + 内框 + 中央圆纹，轮廓清晰 */
      const bw = s * 1.3, bh = bw * 0.62;
      ctx.globalAlpha = 0.96;
      ctx.fillStyle = '#e8443a';
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.4, s*0.07);
      ctx.beginPath(); ctx.rect(-bw/2, -bh/2, bw, bh); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,242,160,0.95)'; ctx.lineWidth = Math.max(1, s*0.035);
      ctx.strokeRect(-bw*0.4, -bh*0.36, bw*0.8, bh*0.72);
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, 0, bh*0.24, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,242,160,0.9)'; ctx.lineWidth = Math.max(1, s*0.03);
      ctx.beginPath();
      ctx.moveTo(-bw*0.32, -bh*0.14); ctx.lineTo(-bw*0.12, -bh*0.14);
      ctx.moveTo(-bw*0.32, bh*0.12); ctx.lineTo(-bw*0.12, bh*0.12);
      ctx.moveTo(bw*0.12, -bh*0.14); ctx.lineTo(bw*0.32, -bh*0.14);
      ctx.moveTo(bw*0.12, bh*0.12); ctx.lineTo(bw*0.32, bh*0.12);
      ctx.stroke();
      break;
    }
    case 'beam':
      ctx.beginPath(); ctx.moveTo(-s*0.25, -s*0.8); ctx.lineTo(s*0.25, s*0.8); ctx.stroke();
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.moveTo(-s*0.5, -s*0.6); ctx.lineTo(s*0.5, s*0.6); ctx.stroke();
      break;
    case 'top':
      ctx.beginPath(); ctx.moveTo(-s*0.45, -s*0.3); ctx.lineTo(s*0.45, -s*0.3); ctx.lineTo(0, s*0.7); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -s*0.3); ctx.lineTo(0, -s*0.6); ctx.stroke();
      break;
    case 'rock':
      ctx.beginPath();
      ctx.moveTo(-s*0.45, -s*0.2); ctx.lineTo(-s*0.1, -s*0.5); ctx.lineTo(s*0.4, -s*0.3);
      ctx.lineTo(s*0.45, s*0.25); ctx.lineTo(0, s*0.5); ctx.lineTo(-s*0.4, s*0.3);
      ctx.closePath(); ctx.stroke();
      break;
    default: {
      const gg = ctx.createRadialGradient(0, 0, 1, 0, 0, s*0.6);
      gg.addColorStop(0, 'rgba(255,255,255,0.85)'); gg.addColorStop(0.5, c); gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0, s*0.6, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}
/* 纯武器绘制（不含手），用于投射物和特效 */
function drawWeapon(type, wx, wy, ang){
  if(!type) return;
  ctx.save(); ctx.translate(wx,wy); ctx.rotate(ang);
  const metal = '#d0e4f5', wood = '#5a3a1a';
  if(type === 'sword'){
    ctx.fillStyle = wood; ctx.fillRect(0,-2,15,4);
    ctx.fillStyle = '#d8b040'; ctx.beginPath(); ctx.roundRect(15,-7,4,14,2); ctx.fill();
    ctx.fillStyle = metal; ctx.beginPath(); ctx.moveTo(19,-2.5); ctx.lineTo(85,-1.5); ctx.lineTo(95,0); ctx.lineTo(85,1.5); ctx.lineTo(19,2.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(19,-0.5,70,1);
  } else if(type === 'blade'){
    /* ★ 长柄朴刀（与刀客立绘手中刀同款）：藏青长杆+鎏金护手+红缨+弧形暗钢刃 */
    ctx.fillStyle = '#232a3d'; ctx.fillRect(-58,-2.6,72,5.2);
    ctx.fillStyle = '#3a4a6b'; ctx.fillRect(-58,-1,72,1.6);
    ctx.fillStyle = '#c9a227'; ctx.beginPath(); ctx.roundRect(-62,-4,7,8,2.5); ctx.fill();
    ctx.fillStyle = '#c0252b';
    ctx.beginPath(); ctx.moveTo(-58,-2); ctx.quadraticCurveTo(-70,2,-64,10); ctx.quadraticCurveTo(-58,4,-55,2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a227'; ctx.beginPath(); ctx.ellipse(15,0,5,9.5,0,0,TAU); ctx.fill();
    ctx.fillStyle = '#e8cf6e'; ctx.beginPath(); ctx.ellipse(15,0,2.6,6.5,0,0,TAU); ctx.fill();
    ctx.fillStyle = '#3c4356';
    ctx.beginPath();
    ctx.moveTo(19,-3.2);
    ctx.quadraticCurveTo(62,-16,102,-4.5);
    ctx.quadraticCurveTo(104,-1,100,2.2);
    ctx.quadraticCurveTo(60,7,19,4.2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#aebdd2'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(20,3.4); ctx.quadraticCurveTo(60,6.2,99,1.6); ctx.stroke();
  } else if(type === 'spear'){
    ctx.fillStyle = wood; ctx.fillRect(-10,-1.5,95,3);
    ctx.fillStyle = metal; ctx.beginPath(); ctx.moveTo(78,0); ctx.lineTo(100,-4); ctx.lineTo(105,0); ctx.lineTo(100,4); ctx.closePath(); ctx.fill();
  } else if(type === 'axe'){
    /* ★ 手中战斧（与立绘同款） */
    drawAxeShape();
  } else if(type === 'dual'){
    ctx.fillStyle = metal; ctx.fillRect(10,-2,50,4); ctx.fillRect(10,-20,50,4);
  } else if(type === 'fist'){
    /* ★ 拳套（太极拳锋）：护腕 + 拳锋，拳劲齐射用 */
    ctx.fillStyle = '#3a3f4d'; ctx.fillRect(-14,-9,12,18);
    ctx.fillStyle = '#c9a227'; ctx.fillRect(-4,-9,3.5,18);
    ctx.fillStyle = '#e8c9a0';
    ctx.beginPath(); ctx.ellipse(9,0,13,10.5,0,0,TAU); ctx.fill();
    ctx.fillStyle = '#d4b896';
    for(let k=-1;k<=1;k++){ ctx.beginPath(); ctx.arc(17,k*5,2.4,0,TAU); ctx.fill(); }
  } else if(type === 'cauldron'){
    /* ★ 三足青铜鼎（丹道师本命法宝）：鼎身+双耳+三足+炉火 */
    ctx.fillStyle = '#46543a';
    ctx.fillRect(-16,-23,5,11); ctx.fillRect(11,-23,5,11);            /* 双耳 */
    ctx.beginPath(); ctx.ellipse(0,-5,22,14,0,0,TAU); ctx.fill();     /* 鼎身 */
    ctx.fillStyle = '#6e825c';
    ctx.beginPath(); ctx.ellipse(0,-11,21,6,0,0,TAU); ctx.fill();     /* 口沿 */
    ctx.fillStyle = '#46543a';
    ctx.beginPath(); ctx.moveTo(-15,5); ctx.lineTo(-9,5); ctx.lineTo(-12,21); ctx.lineTo(-17,21); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(15,5); ctx.lineTo(9,5); ctx.lineTo(12,21); ctx.lineTo(17,21); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-2,5); ctx.lineTo(2,5); ctx.lineTo(1,23); ctx.lineTo(-5,23); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a9a76'; ctx.lineWidth = 1.4;                  /* 云雷纹 */
    ctx.beginPath(); ctx.moveTo(-14,-5); ctx.lineTo(14,-5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12,0); ctx.lineTo(12,0); ctx.stroke();
    ctx.fillStyle = 'rgba(255,140,60,0.9)';                            /* 炉火 */
    ctx.beginPath(); ctx.moveTo(-6,-15); ctx.quadraticCurveTo(0,-31,6,-15); ctx.quadraticCurveTo(0,-19,-6,-15); ctx.fill();
  } else if(type === 'pill'){
    /* ★ 金丹：修仙小说常见的圆润丹药——实心金核+丹纹+高光 */
    const pg = ctx.createRadialGradient(-3,-4,1,0,0,11);
    pg.addColorStop(0,'#fff6c8'); pg.addColorStop(0.45,'#ffd166'); pg.addColorStop(1,'#c98a12');
    ctx.fillStyle = '#b8860b'; ctx.beginPath(); ctx.arc(0,0,11,0,TAU); ctx.fill();
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0,0,10,0,TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,10,0.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0,0,6.5,0.6,2.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(0,0,3.5,2.8,5.2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(-3.5,-4,2,0,TAU); ctx.fill();
  } else if(type === 'talisman'){
    /* ★ 黄符（符咒师本命）：符纸+朱砂符文+符尾飘带 */
    ctx.fillStyle = '#ffe066'; ctx.fillRect(-7,-24,14,48);
    ctx.strokeStyle = '#b08a00'; ctx.lineWidth = 1.5; ctx.strokeRect(-7,-24,14,48);
    ctx.strokeStyle = '#c0252b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0,-16); ctx.lineTo(0,14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4,-8); ctx.lineTo(4,-8); ctx.moveTo(-4,0); ctx.lineTo(4,0); ctx.moveTo(-4,8); ctx.lineTo(4,8); ctx.stroke();
    ctx.fillStyle = '#c0252b'; ctx.beginPath(); ctx.arc(0,-19,1.8,0,TAU); ctx.fill();
    ctx.strokeStyle = '#e84a4a'; ctx.lineWidth = 1.6;                  /* 符尾 */
    ctx.beginPath(); ctx.moveTo(-5,24); ctx.quadraticCurveTo(0,32,4,26); ctx.stroke();
  /* ★★ v87 新增6职业纯武器形状（投射物/特效用） */
  } else if(type === 'bomber'){
    ctx.fillStyle = '#4a4a52'; ctx.beginPath(); ctx.roundRect(-14,-11,28,22,9); ctx.fill();
    ctx.fillStyle = '#ff8a3d'; ctx.fillRect(-14,-11,5,22);
    ctx.fillStyle = '#ffd08a'; ctx.beginPath(); ctx.arc(0,-15,4,0,TAU); ctx.fill();
  } else if(type === 'wind'){
    ctx.fillStyle = '#a8f0ff'; ctx.beginPath(); ctx.moveTo(-8,0); ctx.lineTo(34,-14); ctx.lineTo(40,0); ctx.lineTo(34,14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth=1.4;
    for(let i=1;i<4;i++){ ctx.beginPath(); ctx.moveTo(-8,0); ctx.lineTo(-8+i*12,-14+i*3.5); ctx.stroke(); }
  } else if(type === 'earth'){
    ctx.fillStyle = '#7a5a2a'; ctx.fillRect(-4,-3,44,6);
    ctx.fillStyle = '#c9a227'; ctx.beginPath(); ctx.moveTo(40,-3); ctx.lineTo(50,-9); ctx.lineTo(56,0); ctx.lineTo(50,9); ctx.lineTo(40,3); ctx.closePath(); ctx.fill();
  } else if(type === 'jiangshi'){
    ctx.fillStyle = '#c8324a';
    for(let i=-1;i<=1;i++){ ctx.beginPath(); ctx.moveTo(-6,i*5); ctx.lineTo(34,i*9); ctx.lineTo(24,i*5+3); ctx.closePath(); ctx.fill(); }
  } else if(type === 'ghost'){
    ctx.fillStyle = '#26332e'; ctx.fillRect(-4,-2,44,4);
    ctx.fillStyle = '#39d9a0'; ctx.beginPath(); ctx.moveTo(40,-2); ctx.lineTo(58,0); ctx.lineTo(40,2); ctx.closePath(); ctx.fill();
    ctx.globalAlpha=0.5; ctx.beginPath(); ctx.arc(48,0,6,0,TAU); ctx.fill(); ctx.globalAlpha=1;
  } else if(type === 'demon'){
    ctx.fillStyle = '#c04aff'; ctx.beginPath(); ctx.moveTo(-8,-4); ctx.lineTo(38,-12); ctx.lineTo(48,0); ctx.lineTo(32,7); ctx.lineTo(-8,4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(4,-2,26,1.5);
  }
  ctx.restore();
}
/* ★ 火莲绘制（供特效与飞行投射物共用）：多层花瓣的莲花模型
   外6青蓝叶 + 中6橙红瓣 + 内5赤金瓣 + 金蕊，俯视 0.78 压缩贴合 2.5D */
function drawFireLotusAt(x, y, rot, scale, alpha, spinT){
  const S = scale || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((rot || 0) + (spinT || 0));
  ctx.scale(S, S * 0.78);
  ctx.globalAlpha = clamp(alpha === undefined ? 1 : alpha, 0, 1);
  ctx.globalCompositeOperation = 'lighter';
  const petal = (ang, len, wid, c1, c2) => {
    ctx.save(); ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, 0, 0, -len);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(wid, -len * 0.45, 0, -len);
    ctx.quadraticCurveTo(-wid, -len * 0.45, 0, 0);
    ctx.fill();
    ctx.restore();
  };
  for(let i = 0; i < 6; i++) petal((i / 6) * TAU, 46, 22, 'rgba(28,175,150,0.85)', 'rgba(130,255,225,0.95)');
  for(let i = 0; i < 6; i++) petal((i / 6) * TAU + 0.35, 36, 17, 'rgba(200,42,10,0.9)', 'rgba(255,152,42,0.95)');
  for(let i = 0; i < 5; i++) petal((i / 5) * TAU + 0.8, 24, 12, 'rgba(255,92,20,0.95)', 'rgba(255,242,150,1)');
  const cg = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
  cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.45, '#ffe066'); cg.addColorStop(1, 'rgba(255,140,0,0)');
  ctx.fillStyle = cg;
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function drawProjectile(pr){
  const sc = depthScale(pr.y);
  const px = pr.x, py = pr.y - (pr.h||0)*sc;
  ctx.save();
  if(pr.kind === 'realSword'){
    const swS = pr.scale || 1.5;
    ctx.translate(px,py); ctx.rotate(pr.rot); ctx.scale(swS,swS); drawWeapon('sword',0,0,0);
    ctx.restore(); return;
  }
  if(pr.kind === 'realBlade'){
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(px,py,2,px,py,50*sc);
    glow.addColorStop(0,'rgba(255,138,74,0.6)'); glow.addColorStop(0.5,'rgba(255,100,30,0.3)'); glow.addColorStop(1,'rgba(255,50,0,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px,py,50*sc,0,TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(px,py); ctx.rotate(pr.rot); ctx.scale(1.5,1.5); drawWeapon('blade',0,0,0);
    ctx.restore(); return;
  }
  if(pr.kind === 'realTalisman'){
    /* 符咒师齐射：黄符模型 + 金色灵光 */
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(px,py,2,px,py,34*sc);
    glow.addColorStop(0,'rgba(255,224,102,0.45)'); glow.addColorStop(1,'rgba(255,224,102,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px,py,34*sc,0,TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(px,py); ctx.rotate(pr.rot); ctx.scale(1.0,1.0);
    drawWeapon('talisman',0,0,0);
    ctx.restore(); return;
  }
  if(pr.kind === 'fireLotusProj'){
    /* ★ 佛怒火莲：飞出去的莲花本体（同一套花瓣模型） */
    const ls = pr.scale || 1.1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createRadialGradient(px, py, 2, px, py, 56 * ls * sc);
    lg.addColorStop(0, 'rgba(255,190,90,0.35)'); lg.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(px, py, 56 * ls * sc, 0, TAU); ctx.fill();
    ctx.restore();
    drawFireLotusAt(px, py, pr.rot || 0, ls, 1, (G ? G.t * 5 : 0));
  }
  if(pr.kind === 'realPill'){
    /* ★ 金丹：实心金丹模型（圆润丹药+丹纹+高光），不再是光绘光球 */
    const s3 = pr.scale || 1.4;
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(px,py,2,px,py,28*sc);
    glow.addColorStop(0,'rgba(255,209,102,0.35)'); glow.addColorStop(1,'rgba(255,209,102,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px,py,28*sc,0,TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(px,py); ctx.rotate(pr.rot||0); ctx.scale(s3,s3);
    drawWeapon('pill',0,0,0);
    ctx.restore(); return;
  }
  if(pr.kind === 'realFist' || pr.kind === 'realAxe' || pr.kind === 'realCauldron'){
    const s2 = pr.scale || 1.4;
    ctx.translate(px,py); ctx.rotate(pr.rot); ctx.scale(s2,s2);
    drawWeapon(pr.kind === 'realFist' ? 'fist' : (pr.kind === 'realAxe' ? 'axe' : 'cauldron'), 0, 0, 0);
    ctx.restore(); return;
  }
  if(pr.kind === 'realSpear'){
    const s = pr.scale||1.0;
    ctx.translate(px,py); ctx.rotate(pr.rot); ctx.scale(s,s); drawWeapon('spear',0,0,0);
    ctx.restore(); return;
  }
  if(pr.kind === 'glowWeapon'){
    /* 带光晕的兵刃投射物（冰刀 / 凤凰枪 / 梨花枪 / 剑雨） */
    const gwCol = pr.color || '#ffffff';
    const gwS = pr.scale || 1.5;
    ctx.globalCompositeOperation = 'lighter';
    /* 拖尾光带（沿运动反方向） */
    const spd = Math.hypot(pr.vx, pr.vy) || 1;
    const tx2 = px - pr.vx/spd * 120 * gwS, ty2 = py - pr.vy/spd * 120 * gwS;
    const tg = ctx.createLinearGradient(px, py, tx2, ty2);
    tg.addColorStop(0, gwCol); tg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = tg; ctx.lineWidth = 9*gwS; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx2, ty2); ctx.stroke();
    /* 兵刃周围的小光晕 */
    const gg = ctx.createRadialGradient(px,py,2,px,py,24*gwS*sc);
    gg.addColorStop(0,'rgba(255,255,255,0.55)');
    gg.addColorStop(0.4,gwCol);
    gg.addColorStop(1,'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(px,py,22*gwS*sc,0,TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(px,py); ctx.rotate(pr.rot); ctx.scale(gwS,gwS);
    ctx.shadowColor = gwCol; ctx.shadowBlur = _fxBlur(16);
    drawWeapon(pr.weaponType || 'blade',0,0,0);
    ctx.shadowBlur = 0;
    ctx.restore(); return;
  }
  if(pr.kind === 'qiBomb'){
    /* ★ 气弹光斑大幅缩小（原来渐变半径 112px、白核加法叠加，多颗重叠就是一屏白斑） */
    ctx.globalCompositeOperation = 'lighter';
    const r = 22;
    const g = ctx.createRadialGradient(px,py,4,px,py,r*1.5);
    g.addColorStop(0,'rgba(255,255,255,0.9)'); g.addColorStop(0.25,pr.color); g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px,py,r*1.5,0,TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(px,py,r*0.32,0,TAU); ctx.fill();
  }
  if(pr.kind === 'dart'){
    ctx.translate(px,py); ctx.rotate(pr.rot);
    ctx.fillStyle = '#888'; ctx.beginPath(); ctx.moveTo(0,-3); ctx.lineTo(12,0); ctx.lineTo(0,3); ctx.closePath(); ctx.fill();
  }
  /* ★ 远程普攻法术弹：按角色设定主题化（缩小体积） */
  if(pr.kind === 'spellShot'){
    const sub = pr.subKind;
    const col = pr.color || '#ffffff', glow = pr.glow || '#ffffff', core = pr.core || '#ffffff';
    const dir = (pr.vx >= 0 ? 1 : -1);
    /* 拖尾光带（物象投射物不需要，避免钞票/皮球变成一道光） */
    if(pr.trail !== false){
      ctx.globalCompositeOperation = 'lighter';
      const spd = Math.hypot(pr.vx, pr.vy) || 1;
      const tl = pr.w * 1.7;
      const tx2 = px - pr.vx/spd * tl, ty2 = py - pr.vy/spd * tl;
      const tg = ctx.createLinearGradient(px, py, tx2, ty2);
      tg.addColorStop(0, glow); tg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.42; ctx.strokeStyle = tg; ctx.lineWidth = Math.max(2.5, pr.w*0.22); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx2, ty2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    /* ★v137 新9职业专属物象投射物：飞出去的就是职业标志物本身 */
    if(sub === 'shape'){
      ctx.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      drawShapeParticle(ctx, 0, 0, {
        shape: pr.shape || 'orb', size: pr.w * 0.86,
        color: pr.color || '#ffffff', life: 1, maxLife: 1,
        rot: 0, spin: 0
      });
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over'; return;
    }

    if(sub === 'herb'){
      /* 炼药师：一株带灵气的小草（光球缩小，草是主视觉） */
      const rr = pr.w * 0.72 * sc;
      const gg = ctx.createRadialGradient(px, py, 1, px, py, rr);
      gg.addColorStop(0, 'rgba(220,255,180,0.55)'); gg.addColorStop(0.55, glow); gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(px, py);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#5cc63a'; ctx.lineWidth = 2.2;
      for(let b=-1;b<=1;b++){ ctx.beginPath(); ctx.moveTo(b*2.5, 6); ctx.quadraticCurveTo(b*6 + dir*3, -2, b*7 + dir*5, -12); ctx.stroke(); }
      ctx.strokeStyle = '#a6ff6e'; ctx.lineWidth = 1.0;
      for(let b=-1;b<=1;b++){ ctx.beginPath(); ctx.moveTo(b*2.5, 6); ctx.quadraticCurveTo(b*6 + dir*3, -2, b*7 + dir*5, -12); ctx.stroke(); }
      ctx.restore();
    } else if(sub === 'talisman'){
      /* ★ 符咒师：真正的黄符纸模型（缩小到与面前漂浮符纸相当），只留薄薄一层灵光 */
      ctx.globalCompositeOperation = 'source-over';
      const gg = ctx.createRadialGradient(px, py, 1, px, py, pr.w * 0.5 * sc);
      gg.addColorStop(0, 'rgba(255,242,168,0.38)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(px, py, pr.w * 0.5 * sc, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(px, py);
      ctx.rotate(pr.rot || (G ? G.t * 9 : 0));
      ctx.scale(0.9, 0.9);
      drawWeapon('talisman', 0, 0, 0);
      ctx.restore();
    } else if(sub === 'cauldron'){
      /* ★ 丹道师：本命鼎飞出去砸人（三足青铜鼎模型+炉火灵光），不再是光绘仙丹 */
      ctx.globalCompositeOperation = 'source-over';
      const fg = ctx.createRadialGradient(px, py, 1, px, py, pr.w * 0.7 * sc);
      fg.addColorStop(0, 'rgba(255,150,70,0.38)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(px, py, pr.w * 0.7 * sc, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(px, py);
      ctx.rotate(pr.rot || 0);
      ctx.scale(0.52, 0.52);
      drawWeapon('cauldron', 0, 0, 0);
      ctx.restore();
    } else if(sub === 'fanWind'){
      /* ★ 诗剑仙折扇风刃：一弯青绿色月牙风刃 + 流苏墨气 */
      ctx.globalCompositeOperation = 'lighter';
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const fr = pr.w * 0.9 * sc;
      const fg = ctx.createLinearGradient(-fr, 0, fr, 0);
      fg.addColorStop(0, 'rgba(140,240,200,0)');
      fg.addColorStop(0.5, glow || '#8ff0c8');
      fg.addColorStop(1, core || '#ffffff');
      ctx.strokeStyle = fg; ctx.lineWidth = Math.max(3, fr*0.42); ctx.lineCap='round';
      ctx.beginPath();
      ctx.moveTo(-fr, fr*0.4);
      ctx.quadraticCurveTo(0, -fr*0.9, fr, fr*0.2);
      ctx.stroke();
      ctx.strokeStyle = col || '#6fe0b0'; ctx.lineWidth = Math.max(1.5, fr*0.16);
      ctx.beginPath();
      ctx.moveTo(-fr*0.7, fr*0.5);
      ctx.quadraticCurveTo(0, -fr*0.5, fr*0.8, fr*0.35);
      ctx.stroke();
      ctx.restore();
    } else if(sub === 'staff'){
      /* ★ 伏魔僧禅杖气弹：金色短杖 + 禅环，旋转对准飞行方向（取代兜底绿弹） */
      ctx.globalCompositeOperation = 'lighter';
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const sw = pr.w * sc, sl = sw * 1.5;
      const sg = ctx.createLinearGradient(-sl, 0, sl, 0);
      sg.addColorStop(0, 'rgba(255,176,58,0)');
      sg.addColorStop(0.45, col || '#ffb43a');
      sg.addColorStop(1, core || '#fff5d0');
      ctx.strokeStyle = sg; ctx.lineWidth = Math.max(3, sw * 0.3); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-sl, 0); ctx.lineTo(sl, 0); ctx.stroke();
      ctx.strokeStyle = glow || '#ffe08a'; ctx.lineWidth = Math.max(1.5, sw * 0.12);
      ctx.beginPath(); ctx.arc(sl * 0.82, 0, sw * 0.42, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(-sl * 0.62, 0, sw * 0.28, -0.9, 0.9); ctx.stroke();
      ctx.restore();
    } else if(sub === 'archer'){
      /* ★ 神弓手：实体羽箭（普攻/技能共用），箭杆+箭镞+尾羽 */
      ctx.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const al = pr.w * 1.35 * sc;
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = Math.max(1.5, 2.6*sc); ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(-al, 0); ctx.lineTo(al*0.7, 0); ctx.stroke();
      ctx.fillStyle = core || '#fff6d0';
      ctx.beginPath(); ctx.moveTo(al, 0); ctx.lineTo(al*0.62, -4.5*sc); ctx.lineTo(al*0.62, 4.5*sc); ctx.closePath(); ctx.fill();
      ctx.fillStyle = col || '#ffcf5a';
      ctx.beginPath(); ctx.moveTo(-al, 0); ctx.lineTo(-al*0.62, -5*sc); ctx.lineTo(-al*0.45, 0); ctx.lineTo(-al*0.62, 5*sc); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if(sub === 'zither'){
      /* ★ 琴师：跳动的音符 + 音波尾迹 */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const zr = pr.w * 0.8 * sc;
      ctx.fillStyle = core || '#f0e6ff';
      ctx.beginPath(); ctx.ellipse(-zr*0.3, zr*0.35, zr*0.38, zr*0.26, -0.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = glow || '#d9c2ff'; ctx.lineWidth = Math.max(1.5, zr*0.16); ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(zr*0.05, zr*0.3); ctx.lineTo(zr*0.05, -zr*0.9); ctx.quadraticCurveTo(zr*0.7, -zr*0.7, zr*0.62, -zr*0.2); ctx.stroke();
      ctx.restore();
    } else if(sub === 'shadow'){
      /* ★ 影刃：血色短匕 + 残影 */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const srw = pr.w * sc;
      ctx.fillStyle = col || '#ff5fa2';
      ctx.beginPath(); ctx.moveTo(srw*1.1, 0); ctx.lineTo(-srw*0.2, -srw*0.34); ctx.lineTo(-srw*0.6, 0); ctx.lineTo(-srw*0.2, srw*0.34); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = glow || '#ffc2da'; ctx.lineWidth = Math.max(1.5, srw*0.12);
      ctx.beginPath(); ctx.moveTo(-srw*0.6, 0); ctx.lineTo(-srw*1.1, 0); ctx.stroke();
      ctx.restore();
    } else if(sub === 'beast'){
      /* ★ 驭兽师：三道兽爪灵光 */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const bw = pr.w * sc;
      ctx.strokeStyle = col || '#35d0ba'; ctx.lineWidth = Math.max(2, bw*0.18); ctx.lineCap='round';
      for(let k=-1;k<=1;k++){
        ctx.beginPath(); ctx.moveTo(-bw*0.9, k*bw*0.42);
        ctx.quadraticCurveTo(bw*0.1, k*bw*0.5 - bw*0.25, bw*0.95, k*bw*0.42 - bw*0.12);
        ctx.stroke();
      }
      ctx.restore();
    } else if(sub === 'frost'){
      /* ★ 玄冰使：菱形冰棱 */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const iw = pr.w * 0.85 * sc;
      ctx.fillStyle = glow || '#bfe0ff';
      ctx.beginPath(); ctx.moveTo(iw*1.25,0); ctx.lineTo(0,-iw*0.62); ctx.lineTo(-iw*1.1,0); ctx.lineTo(0,iw*0.62); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = core || '#eaf6ff'; ctx.lineWidth = Math.max(1, iw*0.12);
      ctx.beginPath(); ctx.moveTo(-iw*1.1,0); ctx.lineTo(iw*1.25,0); ctx.stroke();
      ctx.restore();
    } else if(sub === 'bomber'){
      /* ★v92 炸弹专家：实物小炸弹图片（普攻与所有技能光球共用），按弹种染色光晕 */
      ctx.globalCompositeOperation = 'source-over';
      const bimg = (typeof FX_IMAGES !== 'undefined') ? FX_IMAGES.bombProj : null;
      /* ★v125 炸弹投射物缩小：由2.55降到2.1，本体视觉高度≈1.79×pr.w，与普通光球(1.8×pr.w)相当 */
      const bsz = pr.w * 2.1 * sc;
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      if(pr.bombColor){
        ctx.globalCompositeOperation = 'lighter';
        const bg2 = ctx.createRadialGradient(0,0,2,0,0,bsz*0.62);
        bg2.addColorStop(0, hexA(pr.bombColor, 0.5)); bg2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = bg2; ctx.beginPath(); ctx.arc(0,0,bsz*0.62,0,TAU); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      if(bimg && bimg.complete && bimg.naturalWidth){
        ctx.drawImage(bimg, -bsz/2, -bsz/2, bsz, bsz);
      } else {
        /* 图片未加载时的几何降级 */
        ctx.fillStyle = '#2a2d34'; ctx.beginPath(); ctx.arc(0,0,bsz*0.34,0,TAU); ctx.fill();
        ctx.strokeStyle = '#ffb04a'; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0,-bsz*0.34); ctx.lineTo(3,-bsz*0.5); ctx.stroke();
      }
      ctx.restore();
    } else if(sub === 'strategist'){
      /* ★ 卧龙：火箭 + 阵纹尾焰 */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const hw = pr.w * sc;
      ctx.strokeStyle = '#c8a06a'; ctx.lineWidth = Math.max(1.5, hw*0.16);
      ctx.beginPath(); ctx.moveTo(-hw, 0); ctx.lineTo(hw*0.6, 0); ctx.stroke();
      ctx.fillStyle = col || '#8fd0ff';
      ctx.beginPath(); ctx.moveTo(hw, 0); ctx.lineTo(hw*0.55, -hw*0.4); ctx.lineTo(hw*0.55, hw*0.4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = glow || '#cfe8ff'; ctx.lineWidth = Math.max(1, hw*0.1);
      ctx.beginPath(); ctx.arc(-hw*0.35, 0, hw*0.5, -1.1, 1.1); ctx.stroke();
      ctx.restore();
    } else if(sub === 'painter'){
      /* ★ 丹青客：一撇朱红墨痕 */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const pw = pr.w * sc;
      ctx.strokeStyle = col || '#ff7a8a'; ctx.lineWidth = Math.max(2, pw*0.36); ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(-pw, pw*0.35); ctx.quadraticCurveTo(0, -pw*0.55, pw, pw*0.18); ctx.stroke();
      ctx.strokeStyle = glow || '#ffc0c8'; ctx.lineWidth = Math.max(1, pw*0.12);
      ctx.beginPath(); ctx.moveTo(-pw*0.8, pw*0.2); ctx.quadraticCurveTo(0, -pw*0.3, pw*0.8, pw*0.1); ctx.stroke();
      ctx.restore();
    } else if(sub === 'serpent'){
      /* ★ 水灵仙：水珠 + 涟漪 */
      ctx.save(); ctx.translate(px, py);
      const wr = pr.w * 0.8 * sc;
      const wg = ctx.createRadialGradient(0, 0, 1, 0, 0, wr);
      wg.addColorStop(0, core || '#eafaff'); wg.addColorStop(0.55, glow || '#c8f4ff'); wg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(0, 0, wr, 0, TAU); ctx.fill();
      ctx.strokeStyle = col || '#8fe8ff'; ctx.lineWidth = Math.max(1, wr*0.12);
      ctx.beginPath(); ctx.ellipse(0, wr*0.35, wr*0.85, wr*0.3, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    } else if(sub === 'judge'){
      /* ★ 判官笔：旋飞的紫色簿页 */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const jw = pr.w * sc;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = core || '#f0dcff';
      ctx.strokeStyle = col || '#9b6dff'; ctx.lineWidth = Math.max(1.4, jw*0.12);
      ctx.beginPath(); ctx.rect(-jw*0.55, -jw*0.7, jw*1.1, jw*1.4); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(jw*0.55, -jw*0.7); ctx.lineTo(jw*0.2, -jw*0.7); ctx.lineTo(jw*0.55, -jw*0.35); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = glow || '#d0b0ff'; ctx.lineWidth = Math.max(1, jw*0.07);
      ctx.beginPath(); ctx.moveTo(-jw*0.3, -jw*0.2); ctx.lineTo(jw*0.3, -jw*0.2); ctx.moveTo(-jw*0.3, jw*0.15); ctx.lineTo(jw*0.3, jw*0.15); ctx.stroke();
      ctx.restore();
    } else if(sub === 'chess'){
      /* ★ 棋圣：玉棋子（半球+底座） */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const cw = pr.w * 0.85 * sc;
      ctx.fillStyle = col || '#d8c8a0';
      ctx.strokeStyle = core || '#fff8dc'; ctx.lineWidth = Math.max(1.2, cw*0.1);
      ctx.beginPath(); ctx.arc(0, -cw*0.12, cw*0.5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillRect(-cw*0.55, cw*0.28, cw*1.1, cw*0.22);
      ctx.restore();
    } else if(sub === 'mirror'){
      /* ★ 镜师：青蓝碎镜片 */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const mw = pr.w * 0.85 * sc;
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = glow || '#d0f8ff';
      ctx.beginPath(); ctx.moveTo(mw*0.9,0); ctx.lineTo(0,-mw*0.62); ctx.lineTo(-mw*0.8,0); ctx.lineTo(0,mw*0.62); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = col || '#7fe8ff'; ctx.lineWidth = Math.max(1.2, mw*0.1);
      ctx.stroke();
      ctx.fillStyle = core || '#ffffff'; ctx.beginPath(); ctx.moveTo(0,-mw*0.62); ctx.lineTo(-mw*0.2,0); ctx.lineTo(0,mw*0.2); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if(sub === 'wealth'){
      /* ★ 财神：旋飞的红色百元纸币（票面轮廓清晰可辨） */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const bw = pr.w * 1.35 * sc, bh = bw * 0.62;
      ctx.fillStyle = col || '#e8443a';
      ctx.strokeStyle = glow || '#ffd23f'; ctx.lineWidth = Math.max(1.4, bw*0.07);
      ctx.beginPath(); ctx.rect(-bw/2, -bh/2, bw, bh); ctx.fill(); ctx.stroke();
      /* 内框 */
      ctx.strokeStyle = core || '#fff2a0'; ctx.lineWidth = Math.max(1, bw*0.035);
      ctx.strokeRect(-bw*0.4, -bh*0.36, bw*0.8, bh*0.72);
      /* 中央圆纹 */
      ctx.fillStyle = glow || '#ffd23f';
      ctx.beginPath(); ctx.arc(0, 0, bh*0.24, 0, TAU); ctx.fill();
      /* 票面横线 */
      ctx.strokeStyle = core || '#fff2a0'; ctx.lineWidth = Math.max(1, bw*0.03);
      ctx.beginPath(); ctx.moveTo(-bw*0.32, -bh*0.14); ctx.lineTo(-bw*0.12, -bh*0.14); ctx.moveTo(-bw*0.32, bh*0.12); ctx.lineTo(-bw*0.12, bh*0.12); ctx.moveTo(bw*0.12, -bh*0.14); ctx.lineTo(bw*0.32, -bh*0.14); ctx.moveTo(bw*0.12, bh*0.12); ctx.lineTo(bw*0.32, bh*0.12); ctx.stroke();
      ctx.restore();
    } else if(sub === 'devour'){
      /* ★ 吞吞兽：紫绿吞噬旋涡弹 */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const dw = pr.w * 0.9 * sc;
      const dg = ctx.createRadialGradient(0,0,1,0,0,dw*0.7);
      dg.addColorStop(0, core || '#f0dcff'); dg.addColorStop(0.45, col || '#a34aff'); dg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(0,0,dw*0.7,0,TAU); ctx.fill();
      ctx.strokeStyle = glow || '#9bff66'; ctx.lineWidth = Math.max(1.4, dw*0.12); ctx.lineCap='round';
      ctx.beginPath(); ctx.arc(0,0,dw*0.4, 0.4, 2.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(0,0,dw*0.26, 3.4, 5.6); ctx.stroke();
      ctx.fillStyle = 'rgba(20,8,30,0.85)'; ctx.beginPath(); ctx.arc(0,0,dw*0.2,0,TAU); ctx.fill();
      ctx.restore();
    } else if(sub === 'dice'){
      /* ★ 骰子：白瓷骰子（旋转飞行，四点骰面） */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0);
      const zw = pr.w * 0.95 * sc;
      ctx.fillStyle = col || '#f2ecff';
      ctx.strokeStyle = glow || '#c9a8ff'; ctx.lineWidth = Math.max(1.4, zw*0.12);
      ctx.beginPath();
      const r = zw*0.18;
      ctx.moveTo(-zw/2+r, -zw/2); ctx.lineTo(zw/2-r, -zw/2); ctx.quadraticCurveTo(zw/2, -zw/2, zw/2, -zw/2+r);
      ctx.lineTo(zw/2, zw/2-r); ctx.quadraticCurveTo(zw/2, zw/2, zw/2-r, zw/2);
      ctx.lineTo(-zw/2+r, zw/2); ctx.quadraticCurveTo(-zw/2, zw/2, -zw/2, zw/2-r);
      ctx.lineTo(-zw/2, -zw/2+r); ctx.quadraticCurveTo(-zw/2, -zw/2, -zw/2+r, -zw/2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      /* 四点黑点 */
      ctx.fillStyle = core || '#5a3f8a';
      const pr2 = zw*0.18, off = zw*0.26;
      const dots = [[-off,-off],[off,-off],[-off,off],[off,off]];
      for(const d of dots){ ctx.beginPath(); ctx.arc(d[0], d[1], pr2, 0, TAU); ctx.fill(); }
      ctx.restore();
    } else if(sub === 'sword' || sub === 'blade' || sub === 'spear' || sub === 'fist' || sub === 'axe'){
      /* ★ 近战职业的追踪气劲：直接画职业武器轮廓，一眼能认出是谁的招 */
      ctx.save(); ctx.translate(px, py); ctx.rotate(pr.rot || 0); ctx.scale(0.52, 0.52);
      ctx.globalCompositeOperation = 'source-over';
      drawWeapon(sub, 0, 0, 0);
      ctx.restore();
    } else {
      /* 兜底：绿弹 */
      const rr = pr.w * 0.9 * sc;
      const gg = ctx.createRadialGradient(px, py, 1, px, py, rr);
      gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.35, glow); gg.addColorStop(0.7, col); gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  /* ★ 长兵器怪的远程刺击 */
  if(pr.kind === 'enemyShot'){
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(px,py); ctx.rotate(pr.rot || 0);
    const eg = ctx.createLinearGradient(-18*sc, 0, 18*sc, 0);
    eg.addColorStop(0, 'rgba(127,224,176,0)');
    eg.addColorStop(0.55, pr.color || '#7fe0b0');
    eg.addColorStop(1, '#dcfff2');
    ctx.strokeStyle = eg; ctx.lineWidth = Math.max(2, 4*sc); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18*sc, 0); ctx.lineTo(16*sc, 0); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(16*sc, 0, Math.max(1.5, 3*sc), 0, TAU); ctx.fill();
    ctx.restore();
  }
  /* ★ 妖狐的狐火 */
  if(pr.kind === 'foxfire'){
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fr = 20 * sc;
    const fgr = ctx.createRadialGradient(px, py, 2, px, py, fr*2.2);
    fgr.addColorStop(0, '#ffffff');
    fgr.addColorStop(0.24, '#ffcc44');
    fgr.addColorStop(0.55, pr.color || '#ff6a00');
    fgr.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = fgr;
    ctx.beginPath(); ctx.arc(px, py, fr*2.2, 0, TAU); ctx.fill();
    /* 尾焰 */
    const _fa = pr.rot || 0;
    for(let i=1;i<=3;i++){
      ctx.globalAlpha = Math.max(0, 0.34 - i*0.09);
      ctx.beginPath();
      ctx.arc(px - Math.cos(_fa)*i*9*sc, py - Math.sin(_fa)*i*5*sc, fr*(0.62 - i*0.13), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  /* ★ 朱雀火羽 */
  if(pr.kind === 'feather'){
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(px, py); ctx.rotate(pr.rot || 0);
    const pg2 = ctx.createLinearGradient(-20*sc, 0, 20*sc, 0);
    pg2.addColorStop(0, 'rgba(255,100,0,0)');
    pg2.addColorStop(0.6, '#ffaa22');
    pg2.addColorStop(1, '#fff3c0');
    ctx.fillStyle = pg2;
    ctx.beginPath();
    ctx.moveTo(-20*sc, 0);
    ctx.quadraticCurveTo(0, -7*sc, 20*sc, 0);
    ctx.quadraticCurveTo(0, 7*sc, -20*sc, 0);
    ctx.fill();
    ctx.restore();
  }
  if(pr.kind === 'flameWave'){
    ctx.globalCompositeOperation = 'lighter';
    const waveW = pr.w*sc, waveH = pr.hh*sc;
    const g = ctx.createRadialGradient(px,py,5,px,py,waveW);
    g.addColorStop(0,'#fff'); g.addColorStop(0.3,'#ffcc00'); g.addColorStop(0.6,'#ff6a20'); g.addColorStop(1,'rgba(255,50,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px,py,waveW,waveH,0,0,TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(px,py,waveW*0.3,waveH*0.3,0,0,TAU); ctx.fill();
  }
  if(pr.kind === 'fireOrb'){
    ctx.globalCompositeOperation = 'lighter';
    const orbCol = pr.color || '#ff6600';
    const lotusR = 24 * sc;
    const t = G.t || 0;
    const rotAngle = t * 6 + (pr.orbIndex || 0) * 1.2;
    /* 七色莲花花瓣 */
    const petalColors = ['#3366ff','#ff3300','#33cc33','#ffcc00','#cc33ff','#ff6600','#00ccff'];
    const petalCount = 7;
    for(let i=0;i<petalCount;i++){
      const pa = rotAngle + i*(TAU/petalCount);
      const petalLen = lotusR * (1.0 + 0.3*Math.sin(t*8+i*1.5));
      const tipX = px + Math.cos(pa)*petalLen*0.5;
      const tipY = py + Math.sin(pa)*petalLen*0.3;
      ctx.globalAlpha = 0.8;
      ctx.save();
      ctx.translate(tipX, tipY);
      ctx.rotate(pa);
      const pg = ctx.createRadialGradient(0,0,1,0,0,lotusR*0.55);
      pg.addColorStop(0,'#fff');
      pg.addColorStop(0.3, petalColors[i]);
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(0, 0, lotusR*0.55, lotusR*0.25, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    /* 中心白光 */
    ctx.globalAlpha = 0.95;
    const cg = ctx.createRadialGradient(px,py,2,px,py,lotusR*0.45);
    cg.addColorStop(0,'#fff');
    cg.addColorStop(0.5, orbCol);
    cg.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(px,py,lotusR*0.45,0,TAU); ctx.fill();
    /* 外层光晕 */
    ctx.globalAlpha = 0.35;
    const og = ctx.createRadialGradient(px,py,lotusR*0.2,px,py,lotusR*1.6);
    og.addColorStop(0, orbCol);
    og.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle = og;
    ctx.beginPath(); ctx.arc(px,py,lotusR*1.6,0,TAU); ctx.fill();
    ctx.globalAlpha = 1.0;
  }
  ctx.restore();
}

/* ============================================================
   角色本体光影（drawCharGhost）
   用真实职业精灵帧绘制半透明发光的「分身/法相」，替代丑陋的几何体。
   直接基于 CHAR_ATLASES 取帧 drawImage，自包含、不依赖外部 drawSpriteFrame。
   atKey: 职业键('fist'/'sword'/...)；anim: 动画名；frameT: 帧进度 0~1；
   x,y: 脚底世界坐标；facing: 1/-1；bodyWorld: 世界身高像素；
   tint: 染色(可为 null)；alpha: 总透明度。返回是否绘制成功。
   ============================================================ */
function drawCharGhost(atKey, anim, frameT, x, y, facing, bodyWorld, tint, alpha){
  const at = CHAR_ATLASES[atKey];
  const draw = at && charAtlasDrawable(at);
  if(!draw) return false;
  const anims = draw.anims || {};
  const frames = (anims[anim] && anims[anim].frames) || [0];
  let fi = frames[Math.floor((frameT || 0) * (frames.length - 1) + 0.5)];
  if(fi == null || fi < 0) fi = frames[0] || 0;
  const cols = draw.cols, rows = draw.rows, cw = draw.cellW, ch = draw.cellH;
  const sx = (fi % cols) * cw;
  const sy = Math.floor(fi / cols) * ch;
  const sc = (bodyWorld || draw.bodyWorld) / draw.bodyH;
  const dw = cw * sc, dh = ch * sc;
  const dx = x - draw.feetX * sc;
  const dy = y - draw.groundY * sc;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  if(facing < 0){ ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
  if(tint){
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = tint; ctx.shadowBlur = _fxBlur(24);
  }
  ctx.drawImage(draw.img, sx, sy, cw, ch, dx, dy, dw, dh);
  ctx.shadowBlur = 0;
  ctx.restore();
  return true;
}

/* ★★ v93 PK击败：把角色真实精灵帧切成随机碎片散落地面，取代「模型直接消失」。
   碎片用同一张图集切片，因此每个人物碎裂后仍看得出是自己，而不是一堆无色方块。 */
function spawnDeathShatter(ent){
  if(!ent || ent.weaponIdx == null || !WEAPONS) return;
  const KEYS = ['sword','blade','spear','fist','herb','axe','talisman','cauldron','zither','shadow','beast','frost','archer','monkey','strategist','painter','poet','serpent','bomber','wind','earth','jiangshi','ghost','demon'];
  const key = KEYS[ent.weaponIdx];
  const at = CHAR_ATLASES[key];
  const draw = at && charAtlasDrawable(at);
  if(!draw || !draw.img || !draw.img.naturalWidth) return;
  const anims = draw.anims || {};
  const frames = (anims.hurt && anims.hurt.frames) || (anims.idle && anims.idle.frames) || [0];
  const fi = frames[0] || 0;
  const cw = draw.cellW, ch = draw.cellH;
  const bx = (fi % draw.cols) * cw, by = Math.floor(fi / draw.cols) * ch;
  const colsN = 4, rowsN = 3;
  const pieces = [];
  for(let r=0;r<rowsN;r++) for(let c=0;c<colsN;c++){
    pieces.push({
      sx: bx + c*cw/colsN, sy: by + r*ch/rowsN, sw: cw/colsN, sh: ch/rowsN,
      ox: (c-(colsN-1)/2) * cw/colsN, oy: (r-rowsN/2) * ch/rowsN,
      vx: rand(-300,300) + (c-(colsN-1)/2)*44,
      jump: rand(70,230), fall: rand(58,92),
      rot: rand(-0.5,0.5), vr: rand(-7,7),
      delay: rand(0,0.14)
    });
  }
  for(let i=pieces.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    const tmp = pieces[i]; pieces[i] = pieces[j]; pieces[j] = tmp;
  }
  const sc = (draw.bodyWorld || 200) / (draw.bodyH || 200);
  const bodyWorld = draw.bodyWorld || 200;
  addEffect('deathShatter', ent.x, ent.y, 2.8, {
    img: draw.img, pieces, facing: ent.facing || 1,
    dw: cw/colsN*sc, dh: ch/rowsN*sc,
    floorY: ent.y + 4,
    bodyMidY: ent.y - bodyWorld*0.58,
    color: (WEAPONS[ent.weaponIdx] && WEAPONS[ent.weaponIdx].color) || '#ff8a3d'
  });
}

/* ★ 阴影模糊按画质缩放：均衡档压到 50%，流畅档直接归零
   （shadowBlur=0 时浏览器完全不跑高斯模糊，这是弱机最大的单项开销） */
function _fxBlur(v){
  const P = window.PFX;
  if(!P || P.shadow === undefined) return v;
  if(P.shadow <= 0) return 0;
  return v * P.shadow;
}
/* ★ 驭兽师粒子灵兽：纯 Canvas 路径绘制的发光灵兽（无图片依赖）
   形态：wolf狼 fox狐 tiger虎 bear玄武 bear形 phoenix朱雀 dragon青龙 snake蛇 qilin麒麟 */
function drawBeastSpirit(ctx, x, y, ef){
  const s = (ef.scale || 1) * 0.9;
  const f = ef.facing || 1;
  const col = ef.color || '#7fe8d4';
  const t = ef.t || 0;
  const bob = Math.sin(t * 10) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(f * s, s);
  /* 发光底晕 */
  const glow = ctx.createRadialGradient(0, -20, 4, 0, -20, 56);
  glow.addColorStop(0, col + 'aa');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, -20, 56, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  const body = col, edge = '#ffffff';
  function limb(pts, w, c){
    ctx.strokeStyle = c || body; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for(let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
  function blob(cx, cy, rx, ry, ang, c){
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang || 0);
    ctx.fillStyle = c || body;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  const key = ef.mkey || 'wolf';
  if(key === 'phoenix' || key === 'dragon' || key === 'snake'){
    /* 飞行/蛇形类 */
    if(key === 'phoenix'){
      const flap = Math.sin(t * 14) * 0.5;
      /* 双翼 */
      for(const sd of [1, -1]){
        ctx.save(); ctx.rotate(sd * (0.5 + flap * 0.4));
        blob(0, -6, 34, 9, 0, col + 'cc');
        blob(-16, -10, 20, 6, -0.4, col + '99');
        ctx.restore();
      }
      blob(14, -14, 12, 8, 0.2, body);                 /* 身 */
      blob(26, -22, 7, 6, 0, body);                    /* 头 */
      limb([[31, -22], [38, -19]], 2.4, '#ffd166');    /* 喙 */
      limb([[24, -28], [21, -33]], 2.2, '#ffd166');    /* 冠羽 */
      /* 火尾 */
      limb([[2, -12], [-14, -8 + Math.sin(t*9)*4], [-30, -4 + Math.sin(t*9+1)*6]], 6, '#ff7a4a');
      limb([[2, -12], [-12, -16 + Math.sin(t*9+2)*4], [-26, -18]], 4, '#ffd166');
    } else if(key === 'dragon'){
      /* 蛇形 S 身 */
      const wig = Math.sin(t * 8) * 6;
      ctx.strokeStyle = body; ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(-34, -8);
      ctx.quadraticCurveTo(-14, -30 + wig, 6, -12);
      ctx.quadraticCurveTo(24, 4, 40, -14 + wig);
      ctx.stroke();
      ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.globalAlpha *= 0.5; ctx.stroke(); ctx.globalAlpha /= 0.5;
      blob(44, -20 + wig, 10, 8, 0, body);             /* 头 */
      limb([[50, -26 + wig], [56, -34 + wig]], 2.6, '#ffd166');  /* 角 */
      limb([[50, -24 + wig], [58, -22 + wig]], 1.8, edge);       /* 须 */
      limb([[-34, -6], [-46, -2]], 7, col + 'aa');     /* 尾鳍 */
    } else { /* snake 蛇 */
      const wig = Math.sin(t * 9) * 7;
      ctx.strokeStyle = body; ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-30, 0);
      ctx.quadraticCurveTo(-14, -22 + wig, 4, -8);
      ctx.quadraticCurveTo(20, 4 + wig, 34, -10);
      ctx.stroke();
      blob(38, -14, 8, 6, 0.3, body);
      limb([[42, -18], [45, -24]], 1.6, edge);         /* 信子 */
    }
  } else {
    /* 四足兽类：wolf / fox / tiger / bear / qilin */
    const cfg = {
      wolf:  { bl:26, bh:9,  leg:12, tail:16, ear:5, mane:0 },
      fox:   { bl:24, bh:8,  leg:11, tail:22, ear:6, mane:0 },
      tiger: { bl:30, bh:11, leg:13, tail:18, ear:4, mane:0, stripes:1 },
      bear:  { bl:28, bh:13, leg:10, tail:6,  ear:5, mane:0, bulk:1 },
      qilin: { bl:28, bh:10, leg:14, tail:18, ear:3, mane:1, horn:1 }
    }[key] || {};
    const bl = cfg.bl || 26, bh = cfg.bh || 9, leg = cfg.leg || 12;
    const run = Math.sin(t * 12) * 3;                 /* 奔跑起伏 */
    /* 四腿 */
    limb([[bl * 0.4 - 6, -bh], [bl * 0.4 - 6 + run * 0.6, leg]], cfg.bulk ? 6 : 3.4);
    limb([[bl * 0.4 + 6, -bh], [bl * 0.4 + 6 - run * 0.6, leg]], cfg.bulk ? 6 : 3.4);
    limb([[-bl * 0.5, -bh], [-bl * 0.5 - run * 0.6, leg]], cfg.bulk ? 6 : 3.4);
    limb([[-bl * 0.5 + 9, -bh], [-bl * 0.5 + 9 + run * 0.6, leg]], cfg.bulk ? 6 : 3.4);
    /* 躯干 */
    blob(0, -bh - 2, bl * 0.55, bh, 0, body);
    /* 尾 */
    limb([[ -bl * 0.5, -bh - 3], [-bl * 0.5 - 8, -bh - 10 + Math.sin(t*8)*4], [-bl * 0.5 - cfg.tail, -bh - 4 + Math.sin(t*8+1)*5]], key === 'fox' ? 7 : 4, key === 'fox' ? col : body);
    /* 头颈 */
    const hx = bl * 0.55, hy = -bh - 6;
    limb([[bl * 0.3, -bh - 3], [hx - 4, hy]], cfg.bulk ? 9 : 6, body);
    blob(hx, hy, 8, 6.5, -0.15, body);
    /* 耳 */
    limb([[hx - 1, hy - 5], [hx - 2, hy - 5 - cfg.ear]], 2.6, body);
    limb([[hx + 4, hy - 4], [hx + 5, hy - 4 - cfg.ear * 0.8]], 2.6, body);
    /* 吻/眼 */
    blob(hx + 7, hy + 1, 3.5, 2.5, 0, body);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(hx + 3, hy - 1.5, 1.6, 0, TAU); ctx.fill();
    /* 鬃毛（麒麟） */
    if(cfg.mane){
      for(let i = 0; i < 4; i++)
        limb([[bl * 0.15 + i * 7, -bh - 7 - i * 0.5], [bl * 0.1 + i * 7, -bh - 13 - i * 0.8]], 2.4, col);
    }
    /* 角（麒麟） */
    if(cfg.horn){
      limb([[hx + 1, hy - 5], [hx + 4, hy - 15]], 2.8, '#ffd166');
      limb([[hx - 2, hy - 5], [hx - 6, hy - 12]], 2.4, '#ffd166');
    }
    /* 虎纹 */
    if(cfg.stripes){
      ctx.strokeStyle = edge; ctx.lineWidth = 1.6; ctx.globalAlpha *= 0.6;
      for(let i = 0; i < 3; i++){
        ctx.beginPath(); ctx.moveTo(-10 + i * 9, -bh - 9); ctx.lineTo(-8 + i * 9, -bh - 1); ctx.stroke();
      }
      ctx.globalAlpha /= 0.6;
    }
  }
  /* 灵体微光 */
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = col + '22';
  ctx.beginPath(); ctx.arc(0, -16, 40, 0, TAU); ctx.fill();
  ctx.restore();
}
/* 确定性伪随机：同一 seed 永远返回同值，保证闪电/裂纹每帧形状稳定 */
function randSeed(seed){
  let s = (seed >>> 0) || 1;
  s = (s ^ (s << 13)) >>> 0; s = (s ^ (s >>> 17)) >>> 0; s = (s ^ (s << 5)) >>> 0;
  return s / 4294967296;
}
/* ★★ v64 程序化闪电：分形中点位移生成锯齿路径，seed 决定形状（每帧稳定不闪）。
   返回点数组 [{x,y}...]。depth 越大越细节，rough 越大越狂野。 */
function lightningPath(x0, y0, x1, y1, seed, depth, rough){
  let s = (seed >>> 0) || 1;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  let pts = [{x:x0, y:y0}, {x:x1, y:y1}];
  let r = rough;
  for(let d = 0; d < depth; d++){
    const next = [pts[0]];
    for(let i = 0; i < pts.length - 1; i++){
      const a = pts[i], b = pts[i+1];
      const mx = (a.x+b.x)/2, my = (a.y+b.y)/2;
      /* 垂直于线段方向的偏移 */
      const dx = b.x-a.x, dy = b.y-a.y, len = Math.hypot(dx,dy)||1;
      const off = (rnd()-0.5) * r * len;
      next.push({x: mx + (-dy/len)*off, y: my + (dx/len)*off});
      next.push(b);
    }
    pts = next; r *= 0.55;
  }
  return pts;
}
function strokePath(pts){
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for(let i=1;i<pts.length;i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

/* ★★ v66 水灵仙专属水系视觉：6招6种形态，全部围绕「水」——浪/冰/蛇/雨/缠/漩涡。
   统一调用入口 drawWaterFx(kind,...)；几何集中、半透明分层，不复用通用毒雾/光爆。 */
/* ★v68 确定性随机(黄金比例扩散)：fxSprite与waterFx共用，避免 randSeed(连续i) 挤成同值 */
function wRnd(n){let v=(n>>>0)||1;v=Math.imul(v,0x9E3779B1)>>>0;v=(v^(v<<13))>>>0;v=(v^(v>>>17))>>>0;v=(v^(v<<5))>>>0;return v/4294967296;}

/* ★★ v76 技能特效：能量光球飞行 → 敌处显化大图 + 粒子搭配。
   用户方案：角色手部发出小光球粒子(不丢一张大图)，光球弧线飞向敌人，
   抵达后技能图片在敌人身上/附近"长出来"(scale+淡入)，粒子贯穿全程做搭配。
   阶段：①起手汇聚 ②光球飞行(无大图) ③敌处显化(白心炸开+图片长出+碎片+环绕余韵)。
   参数：img/r/sizeMul/facing/anchorY/fromX/fromY/flashR/tint/mode(预留扩展) */
function drawFxSprite(ef, k){
  const key = ef.img;
  const img = (typeof FX_IMAGES!=='undefined' && key) ? FX_IMAGES[key] : null;
  const hasImg = img && img.ok && img.complete && img.naturalWidth;
  const dir = ef.facing||1;
  const flip = ef.imgFlip ? -dir : dir;
  const seed = ef.seed||4242;
  const tx = ef.x, ty = ef.y;
  const fx = (ef.fromX===undefined)? tx-dir*280 : ef.fromX;
  const fy = (ef.fromY===undefined)? ty-30 : ef.fromY;
  const Rf = ef.r||150;
  const tint = ef.tint || '190,236,255';
  const HIT = 0.40;                    // 光球抵达敌人的时刻(k)，之后大图在敌处显化
  const ay = (ef.anchorY===undefined)?0.5:ef.anchorY;
  const sizeMul = ef.sizeMul || 4.0;
  const mode = ef.mode || 'manifest';  // 显化模式，预留按技能扩展

  ctx.globalCompositeOperation='lighter';

  /* ① 起手汇聚：手部能量光点(k<0.12) */
  if(k < 0.12){
    const g=k/0.12;
    for(let i=0;i<12;i++){
      const ang=wRnd(seed+i*7)*TAU, rr=Rf*(0.5-g*0.45);
      const px=fx+Math.cos(ang)*rr, py=fy+Math.sin(ang)*rr*0.6;
      ctx.fillStyle='rgba('+tint+','+(0.9*(1-g*0.3))+')';
      ctx.beginPath(); ctx.arc(px,py,2+wRnd(i)*3,0,TAU); ctx.fill();
    }
  }

  /* ② 光球飞行(k<HIT)：只画能量光球+拖尾粒子，绝不画大图 → 消除贴图飞行感 */
  if(k < HIT){
    const p = Math.min(1, k/HIT);
    const pe = p*p*(3-2*p);
    const arc = Math.sin(p*Math.PI)*Rf*0.42;
    const curX = fx + (tx-fx)*pe;
    const curY = fy + (ty-fy)*pe - arc;
    const orbR = Rf*0.2*(0.8+0.4*pe);
    const og=ctx.createRadialGradient(curX,curY,0,curX,curY,orbR);
    og.addColorStop(0,'rgba(255,255,255,0.95)');
    og.addColorStop(0.4,'rgba('+tint+',0.85)');
    og.addColorStop(1,'rgba('+tint+',0)');
    ctx.fillStyle=og; ctx.beginPath(); ctx.arc(curX,curY,orbR,0,TAU); ctx.fill();
    for(let i=0;i<12;i++){
      const bp=Math.max(0,pe-i*0.03);
      const bArc=Math.sin(Math.min(1,bp)*Math.PI)*Rf*0.42;
      const bx=fx+(tx-fx)*bp+(wRnd(seed+i*3)-0.5)*22;
      const by=fy+(ty-fy)*bp-bArc+(wRnd(i*5)-0.5)*18;
      ctx.fillStyle='rgba('+tint+','+(0.72*(1-i/12))+')';
      ctx.beginPath(); ctx.arc(bx,by,(2+wRnd(i)*3)*(1-i/16),0,TAU); ctx.fill();
    }
  }

  /* ③ 敌处显化(k>=HIT)：光球命中→白心炸开→技能图片从中心长出→粒子搭配余韵 */
  if(k >= HIT){
    /* ★v76 显化瞬间清掉本招"重复引子"：天空裂痕/光柱/引子剑等程序特效与图片意象打架，
       图片一旦在敌处显化就接管主视觉，引子使命完成，清掉避免两套视觉同时出现。
       只清同批次(_leadSeq)+同施法者(_leadOwner)的引子，命中/爆炸反馈类不在白名单不受影响。 */
    if(!ef._leadPurged && ef._leadSeq && typeof G !== 'undefined' && G.effects){
      ef._leadPurged = true;
      /* ① 开启压制：此后同批次延迟生成的引子在 addEffect 入口直接被丢弃 */
      window.LEAD_PURGE_SEQ = ef._leadSeq;
      /* ② 清掉显化前已生成的同批次引子(双保险)。
         只按 _leadSeq 匹配：延迟 setTimeout 里 currentSkillCaster 已清空，引子没有 owner，
         批次号在 1400ms 窗口内唯一，足以精确归属本招。 */
      for(let q=G.effects.length-1;q>=0;q--){
        const o=G.effects[q];
        /* ★v76b 关键修复：排除图片特效自身(ef)和所有 fxSprite——
           它们虽带 _leadSeq 用于归属本招，但图片是主视觉，绝不能被自己清掉。
           否则显化瞬间图片被删，只剩粒子，正是"看不到图片技能"的根因。 */
        if(o && o !== ef && o.type !== 'fxSprite' && o._leadSeq === ef._leadSeq) G.effects.splice(q,1);
      }
    }
    const rp = Math.min(1,(k-HIT)/(1-HIT));
    /* 3a 命中白心炸开 */
    const flash = Math.max(0, 1-(k-HIT)/0.10);
    if(flash>0 && ef.flashR){
      const fg=ctx.createRadialGradient(tx,ty,1,tx,ty,ef.flashR*0.7);
      fg.addColorStop(0,'rgba(255,255,255,'+(flash*0.5)+')');
      fg.addColorStop(0.45,'rgba('+tint+','+(flash*0.3)+')');
      fg.addColorStop(1,'rgba('+tint+',0)');
      ctx.fillStyle=fg; ctx.beginPath(); ctx.arc(tx,ty,ef.flashR*0.7,0,TAU); ctx.fill();
    }
    /* 3b 技能图片在敌处显化：scale 0.2→1 + 淡入，尾部淡出 */
    if(hasImg){
      const grow = Math.min(1, rp/0.24);
      const ge = 1-Math.pow(1-grow,3);
      const scl = 0.2+0.8*ge;
      const aspect=img.naturalWidth/img.naturalHeight;
      const iw=Rf*sizeMul*scl, ih=iw/aspect;
      const cx=tx, cy=ty-(ay-0.5)*ih+(ef.revealY||0);
      /* ★ v167：技能图片层整体提高透明度（调淡），避免显化图过亮盖住本体；光球/光晕不受影响 */
      let alpha = Math.min(0.82, ge*1.25);
      /* ★ 后加 9 角色特效图透明度偏高，在通用基础上再降一档 */
      if(/^(judge|chess|mirror|forge|ball|wealth|devour|spin|mole)/.test(key||'')) alpha *= 0.62;
      if(rp>0.82) alpha *= Math.max(0,1-(rp-0.82)/0.18);
      ctx.globalAlpha=alpha;
      if(flip<0){ ctx.translate(cx,cy); ctx.scale(-1,1); ctx.translate(-cx,-cy); }
      ctx.drawImage(img, cx-iw/2, cy-ih/2, iw, ih);
      if(flip<0){ ctx.translate(cx,cy); ctx.scale(-1,1); ctx.translate(-cx,-cy); }
      ctx.globalAlpha=1;
    }
    /* 3c 冲击光晕 + 放射碎片 + 环绕余韵(与图片层层搭配) */
    const gr=Rf*(0.5+rp*0.9);
    const gg=ctx.createRadialGradient(tx,ty,gr*0.2,tx,ty,gr);
    gg.addColorStop(0,'rgba('+tint+',0)');
    gg.addColorStop(0.7,'rgba('+tint+','+(0.14*(1-rp))+')');
    gg.addColorStop(1,'rgba('+tint+',0)');
    ctx.fillStyle=gg; ctx.beginPath(); ctx.arc(tx,ty,gr,0,TAU); ctx.fill();
    if(rp<0.4){
      const bp=rp/0.4;
      for(let i=0;i<14;i++){
        const ang=wRnd(seed+i*23)*TAU, spd=Rf*(0.5+wRnd(i*7)*0.8);
        const px=tx+Math.cos(ang)*spd*bp, py=ty+Math.sin(ang)*spd*0.6*bp;
        const sz=(3+wRnd(i)*5)*(1-bp*0.5);
        ctx.fillStyle='rgba(245,253,255,'+(0.85*(1-bp))+')';
        ctx.beginPath(); ctx.moveTo(px,py-sz); ctx.lineTo(px+sz*0.5,py); ctx.lineTo(px,py+sz); ctx.lineTo(px-sz*0.5,py); ctx.closePath(); ctx.fill();
      }
    }
    for(let i=0;i<12;i++){
      const ang=wRnd(seed+i*19)*TAU + rp*1.4, rr=Rf*(0.4+wRnd(i*5)*0.9);
      ctx.fillStyle='rgba('+tint+','+(0.5*(1-rp))+')';
      ctx.beginPath(); ctx.arc(tx+Math.cos(ang)*rr, ty+Math.sin(ang)*rr*0.5-rp*30, 1.5+wRnd(i)*2.5,0,TAU); ctx.fill();
    }
  }
  ctx.globalAlpha=1;
}
function drawWaterFx(ef, k, sc){
  const kind = ef.kind || 'wave';
  const x = ef.x, y = ef.y;
  const t = (G.t || 0);
  const C1 = '#4ac8ff', C2 = '#8fe8ff', C3 = '#eafaff';
  const fade = Math.min(1, (1-k)*3.2) * Math.min(1, k*10);
  /* ★v68 五阶段节奏权重(玄幻打斗节奏规范)：起势→蓄能→释放→命中闪白→余波 */
  let rise, charge, release, flashP, after;
  if(k < 0.12){ rise=k/0.12; charge=0; release=0; flashP=0; after=0; }
  else if(k < 0.26){ rise=1; charge=(k-0.12)/0.14; release=0; flashP=0; after=0; }
  else if(k < 0.60){ rise=1; charge=1; release=(k-0.26)/0.34; flashP=0; after=0; }
  else if(k < 0.70){ rise=1; charge=1; release=1; flashP=(k-0.60)/0.10; after=0; }
  else { rise=1; charge=1; release=1; flashP=1-(k-0.70)/0.30; after=(k-0.70)/0.30; }
  const glow = 1 - after*0.55; /* 命中后亮度随时间衰减，不长亮 */
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  if(kind === 'wave'){
    /* ★v67 水漫金山——按玄幻打斗VFX规范重构（不再是几何弧）：
       图层=白心过曝→冰青辉光→分节流动浪体→暖金高光→水沫；节奏=蓄能→推进→命中闪白→余波；
       浪体由多段带相位差的正弦点连成(分节流动)，非单一quadratic硬弧。 */
    const dir = ef.facing || 1, R = (ef.r||150)*sc;
    const seed = ef.seed||1;
    /* 五阶段节奏权重 */
    let prog, waveA, flash = 0, sprayA = 0;
    if(k < 0.15){ prog = 0; waveA = k/0.15*0.5; }             /* 蓄能 */
    else if(k < 0.62){ prog = (k-0.15)/0.47; waveA = 1; }      /* 推进 */
    else if(k < 0.74){ prog = 1; waveA = 1; flash = (k-0.62)/0.12; }  /* 命中闪白 */
    else { prog = 1; waveA = Math.max(0,1-(k-0.74)/0.26); sprayA = (k-0.74)/0.26; } /* 余波 */
    const adv = prog * R * 1.7;
    const baseY = y + 6;
    /* 三道浪：每道由14段相位差点构成，分节流动 */
    for(let w=0; w<3; w++){
      const wx = x + dir*(adv - w*R*0.5);
      const hh = R*(0.95 - w*0.2)*(0.7+0.3*Math.sin(prog*Math.PI));
      const a = waveA*(0.9 - w*0.18);
      if(a<=0) continue;
      /* ★卷浪轮廓：浪体从水面升起→浪尖【向前卷成钩状】(非拱形)，带中空卷腔。
         用贝塞尔控制，dir方向为浪的前进方向。 */
      const L=wx-dir*R*0.72, shoulderX=wx-dir*R*0.18, topX=wx+dir*R*0.16;
      const lipX=wx+dir*R*0.58, frontX=wx+dir*R*1.02;
      const topY=baseY-hh, lipY=baseY-hh*0.86;
      /* 轮廓路径：左水线→浪肩→浪尖→前卷唇→【前甩水帘：向前下方凸出，非竖直硬切】 */
      ctx.beginPath();
      ctx.moveTo(L, baseY);
      ctx.bezierCurveTo(L+dir*R*0.12, baseY-hh*0.5, shoulderX-dir*R*0.05, baseY-hh*0.95, topX, topY);
      ctx.bezierCurveTo(topX+dir*R*0.28, topY-hh*0.1, lipX-dir*R*0.05, lipY-hh*0.22, lipX, lipY);
      ctx.bezierCurveTo(lipX+dir*R*0.24, lipY+hh*0.06, frontX-dir*R*0.12, baseY-hh*0.3, frontX, baseY);
      ctx.closePath();
      /* ① 深色轮廓底：上重下透的渐变，避免整块实心色块 */
      const dg=ctx.createLinearGradient(wx, topY, wx, baseY);
      dg.addColorStop(0,'rgba(16,54,116,'+(a*0.5)+')');
      dg.addColorStop(0.55,'rgba(20,66,140,'+(a*0.22)+')');
      dg.addColorStop(1,'rgba(24,74,158,0)');
      ctx.fillStyle=dg; ctx.fill();
      /* ② 冰青渐变体：上亮下透明 */
      const g=ctx.createLinearGradient(wx, topY-hh*0.2, wx, baseY);
      g.addColorStop(0,'rgba(190,240,255,'+(a*0.95)+')');
      g.addColorStop(0.3,'rgba(106,197,255,'+(a*0.85)+')');
      g.addColorStop(0.72,'rgba(58,123,255,'+(a*0.5)+')');
      g.addColorStop(1,'rgba(30,74,168,0)');
      ctx.fillStyle=g; ctx.fill();
      /* ③ 卷腔暗部：浪尖卷曲处的中空阴影（立体感关键） */
      ctx.fillStyle='rgba(20,60,130,'+(a*0.4)+')';
      ctx.beginPath();
      ctx.ellipse(wx+dir*R*0.34, baseY-hh*0.74, R*0.17, R*0.1, dir*0.5, 0, TAU); ctx.fill();
      /* ④ 白心过曝浪尖线：卷浪顶缘一道亮白核心 */
      ctx.strokeStyle='rgba(245,253,255,'+(a*1.0)+')';
      ctx.lineWidth=3.5; ctx.lineCap='round';
      ctx.beginPath();
      ctx.moveTo(shoulderX, baseY-hh*0.9);
      ctx.bezierCurveTo(topX-dir*R*0.1, topY-hh*0.06, topX+dir*R*0.24, topY-hh*0.06, lipX, lipY);
      ctx.stroke();
      /* ⑤ 内部螺旋水流纹：3条随浪卷曲的亮纹，非直线 */
      ctx.strokeStyle='rgba(224,246,255,'+(a*0.5)+')'; ctx.lineWidth=1.6;
      for(let q=0;q<3;q++){
        const off=q*hh*0.16;
        ctx.beginPath();
        ctx.moveTo(L+dir*R*0.2, baseY-off*0.2);
        ctx.bezierCurveTo(shoulderX, baseY-hh*0.5-off, topX, baseY-hh*0.72-off, wx+dir*R*0.32, baseY-hh*0.6-off);
        ctx.stroke();
      }
      /* ⑥ 前缘泡沫溶解：沿卷唇→前水线撒渐隐水珠，消除竖直硬切线 */
      for(let i=0;i<9;i++){
        const tt=i/8;
        const px=lipX+dir*(frontX-lipX)*tt;
        const py=lipY+(baseY-lipY)*Math.pow(tt,0.72);
        const rr=(3+randSeed(seed+w*17+i)*4.2)*(1-tt*0.55);
        ctx.fillStyle='rgba(228,249,255,'+(a*0.7*(1-tt*0.45))+')';
        ctx.beginPath(); ctx.arc(px,py,rr,0,TAU); ctx.fill();
      }
      /* ⑦ 暖金高光点：冷暖对撞，浪尖前缘少量 */
      ctx.fillStyle='rgba(254,197,102,'+(a*0.85)+')';
      for(let i=0;i<3;i++){
        ctx.beginPath(); ctx.arc(lipX+dir*randSeed(seed+w*9+i)*R*0.1, lipY-randSeed(i+w)*R*0.06, 2+randSeed(seed+i)*2.5, 0, TAU); ctx.fill();
      }
      /* ⑧ 卷尖破碎泡沫：浪尖前方飞散的白沫 */
      ctx.fillStyle='rgba(240,252,255,'+(a*0.75)+')';
      for(let i=0;i<5;i++){
        const fx=lipX+dir*randSeed(seed+i*3)*R*0.22, fy=lipY-randSeed(seed+i*7)*hh*0.3;
        ctx.beginPath(); ctx.arc(fx, fy, 1.5+randSeed(i+w)*2.8, 0, TAU); ctx.fill();
      }
    }
    /* ④ 命中闪白：浪头正前方的径向过曝 + 环形气浪 */
    if(flash>0){
      const hx=x+dir*R*1.7, hy=baseY-R*0.4;
      const fg=ctx.createRadialGradient(hx,hy,1,hx,hy,R*0.55);
      fg.addColorStop(0,'rgba(255,255,255,'+(flash*0.9)+')');
      fg.addColorStop(0.4,'rgba(180,235,255,'+(flash*0.6)+')');
      fg.addColorStop(1,'rgba(106,197,255,0)');
      ctx.fillStyle=fg; ctx.beginPath(); ctx.arc(hx,hy,R*0.55,0,TAU); ctx.fill();
      ctx.strokeStyle='rgba(240,252,255,'+(flash*0.7)+')'; ctx.lineWidth=3;
      ctx.beginPath(); ctx.ellipse(hx, baseY, R*(0.3+flash*0.5), R*0.14, 0, 0, TAU); ctx.stroke();
    }
    /* ⑤ 余波水沫：统一向上飘散的水点 */
    if(sprayA>0){
      ctx.fillStyle='rgba(200,240,255,'+((1-sprayA)*0.7)+')';
      for(let i=0;i<14;i++){
        const px=x+dir*R*(0.5+randSeed(seed+i)*1.4);
        const py=baseY - sprayA*R*(0.3+randSeed(i+30)*0.9);
        ctx.beginPath(); ctx.arc(px, py, 1.5+randSeed(i+7)*2.5, 0, TAU); ctx.fill();
      }
    }
  } else if(kind === 'icefall'){
    /* ★v68 断桥残雪——冰系模块04规格重做：贴地霜雾→六棱冰锥(折射+次表面散射)→表面高光斑→锥尖白心→悬浮冰屑→暖金高光。
       色：冰晶白/冰青蓝/天蓝三色内，熔金仅点高光。节奏按五阶段。 */
    const R=(ef.r||150)*sc, seed=ef.seed||1;
    /* ① 贴地霜雾：从落点向两侧蔓延(贴地流，非飘空) */
    const frost=Math.min(1, rise*1.2)*glow;
    if(frost>0){
      const fog=ctx.createRadialGradient(x,y+4,2,x,y+4,R*1.15);
      fog.addColorStop(0,'rgba(190,236,255,'+(frost*0.5)+')');
      fog.addColorStop(0.6,'rgba(106,188,255,'+(frost*0.22)+')');
      fog.addColorStop(1,'rgba(58,123,255,0)');
      ctx.fillStyle=fog; ctx.beginPath(); ctx.ellipse(x,y+4,R*1.15,R*0.2,0,0,TAU); ctx.fill();
    }
    /* ② 六棱冰锥簇：分相位差从天而降，带渐隐拖尾 */
    for(let i=0;i<7;i++){
      const bx=x+(wRnd(seed+i)*2-1)*R*0.95;
      const hh=R*(0.7+wRnd(i+7)*0.4);
      const fall=Math.min(1, release*1.35 + wRnd(i+50)*0.22);
      if(fall<=0) continue;
      const tipY=y-hh*(1-fall), topY=tipY-hh;
      const a=glow*(1-after*0.5)*(0.55+0.45*charge);
      const w=8+wRnd(i+3)*5;
      /* 深色轮廓底：亮背景上增加重量(可读) */
      ctx.fillStyle='rgba(16,54,116,'+(a*0.4)+')';
      ctx.beginPath(); ctx.moveTo(bx,tipY); ctx.lineTo(bx-w,topY+hh*0.18);
      ctx.lineTo(bx-w*0.5,topY); ctx.lineTo(bx+w*0.5,topY);
      ctx.lineTo(bx+w,topY+hh*0.18); ctx.closePath(); ctx.fill();
      /* 冰体：折射渐变(次表面散射感) */
      const ig=ctx.createLinearGradient(bx-w,topY,bx+w,tipY);
      ig.addColorStop(0,'rgba(127,227,255,'+(a*0.85)+')');
      ig.addColorStop(0.45,'rgba(106,197,255,'+(a*0.7)+')');
      ig.addColorStop(1,'rgba(58,123,255,'+(a*0.5)+')');
      ctx.fillStyle=ig; ctx.fill();
      /* 表面高光斑(镜面反射) + 锥尖白心过曝 */
      ctx.strokeStyle='rgba(245,253,255,'+(a*0.95)+')'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(bx-w*0.35,topY+hh*0.12); ctx.lineTo(bx,tipY); ctx.stroke();
      ctx.fillStyle='rgba(255,255,255,'+(a*0.9)+')';
      ctx.beginPath(); ctx.arc(bx,tipY,2.5,0,TAU); ctx.fill();
      /* 渐隐拖尾(向上) */
      ctx.strokeStyle='rgba(127,227,255,'+(a*0.28)+')'; ctx.lineWidth=w*0.8;
      ctx.beginPath(); ctx.moveTo(bx,topY); ctx.lineTo(bx,topY-hh*0.5); ctx.stroke();
    }
    /* ③ 命中闪白2-3帧 + 贴地环形气浪 */
    if(flashP>0){
      const fg=ctx.createRadialGradient(x,y,1,x,y,R*0.7);
      fg.addColorStop(0,'rgba(255,255,255,'+(flashP*0.9)+')');
      fg.addColorStop(0.4,'rgba(190,236,255,'+(flashP*0.6)+')');
      fg.addColorStop(1,'rgba(106,188,255,0)');
      ctx.fillStyle=fg; ctx.beginPath(); ctx.arc(x,y,R*0.7,0,TAU); ctx.fill();
      ctx.strokeStyle='rgba(234,250,255,'+(flashP*0.8)+')'; ctx.lineWidth=3;
      ctx.beginPath(); ctx.ellipse(x,y+4,R*(0.4+flashP*0.5),R*0.16,0,0,TAU); ctx.stroke();
    }
    /* ④ 悬浮细密冰屑(环境粒子) */
    if(after>0 || charge>0){
      const pa=Math.max(after,charge*0.4)*glow;
      ctx.fillStyle='rgba(220,246,255,'+(pa*0.7)+')';
      for(let i=0;i<16;i++){
        const px=x+(wRnd(seed+i*3)*2-1)*R*1.1;
        const py=y-wRnd(i+11)*R*(0.4+after*1.0);
        ctx.beginPath(); ctx.arc(px,py,1+wRnd(i+21)*2,0,TAU); ctx.fill();
      }
    }
    /* ⑤ 熔金高光点：冷暖对撞 */
    if(flashP>0 || charge>0.6){
      const ga=Math.max(flashP,(charge-0.6)*2)*glow;
      ctx.fillStyle='rgba(254,197,102,'+(ga*0.8)+')';
      for(let i=0;i<4;i++){
        const px=x+(wRnd(seed+i*9)*2-1)*R*0.6;
        ctx.beginPath(); ctx.arc(px,y-wRnd(i+5)*R*0.3,1.5+wRnd(i)*2,0,TAU); ctx.fill();
      }
    }
  } else if(kind === 'serpent'){
    /* ★v68d 白蛇吐信——AI美术素材巨蛇(FX_IMAGES.divineSerpent)：真蛇形+张口喷水+水花，
       程序化几何仅在素材未加载时降级。动态叠加五阶段/逼近/命中闪白/水沫。 */
    const dir=ef.facing||1, R=(ef.r||140)*sc, seed=ef.seed||1;
    const img = (typeof FX_IMAGES!=='undefined') ? FX_IMAGES.divineSerpent : null;
    if(img && img.ok && img.complete && img.naturalWidth){
      /* 图片 960x640，素材内蛇头在中部偏右、喷水朝右。
         让蛇头喷水口落在敌人(x,y)：缩放后把图片右中部对准目标。 */
      const aspect = img.naturalWidth / img.naturalHeight;   // ≈1.5
      let iw = R*4.2, ih = iw/aspect;
      /* 逼近：蓄能略小、释放放大到满 */
      const scaleUp = 0.86 + 0.14*release;
      iw *= scaleUp; ih *= scaleUp;
      /* 图片中心：喷水口(约图片宽0.62、高0.42处)对准敌人上方一点 */
      const mouthU=0.62, mouthV=0.42;
      const cx = x - (mouthU-0.5)*iw*dir;
      const cy = y - R*0.55 - (mouthV-0.5)*ih;
      /* 五阶段整体透明度：蓄能淡入→释放满→命中略闪→余波淡出 */
      let ia = 0;
      if(k < 0.12) ia = (k/0.12)*0.55;
      else if(k < 0.26) ia = 0.55 + (k-0.12)/0.14*0.45;
      else if(k < 0.70) ia = 1;
      else ia = Math.max(0, 1-(k-0.70)/0.30);
      ia *= glow;
      ctx.save();
      ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha = ia;
      if(dir<0){ /* 朝左：水平翻转 */
        ctx.translate(cx, cy); ctx.scale(-1,1); ctx.translate(-cx,-cy);
      }
      ctx.drawImage(img, cx-iw/2, cy-ih/2, iw, ih);
      ctx.globalAlpha = 1;
      /* 命中闪白：径向过曝盖在喷水落点 */
      if(flashP>0){
        const bg=ctx.createRadialGradient(x,y,1,x,y,R*0.8);
        bg.addColorStop(0,'rgba(255,255,255,'+(flashP*0.95)+')');
        bg.addColorStop(0.35,'rgba(190,236,255,'+(flashP*0.65)+')');
        bg.addColorStop(1,'rgba(106,188,255,0)');
        ctx.fillStyle=bg; ctx.beginPath(); ctx.arc(x,y,R*0.8,0,TAU); ctx.fill();
        ctx.strokeStyle='rgba(240,252,255,'+(flashP*0.6)+')'; ctx.lineWidth=3;
        ctx.beginPath(); ctx.ellipse(x,y+4,R*(0.3+flashP*0.5),R*0.16,0,0,TAU); ctx.stroke();
      }
      /* 环境水沫 */
      if(after>0 || flashP>0){
        const pa=Math.max(after,flashP*0.7);
        ctx.fillStyle='rgba(200,240,255,'+(pa*0.55)+')';
        for(let i=0;i<16;i++){
          const px=x+(wRnd(seed+i*3)*2-1)*R*1.3;
          const py=y-wRnd(i+11)*R*(0.3+after*1.0);
          ctx.beginPath(); ctx.arc(px,py,1.5+wRnd(i+21)*2.5,0,TAU); ctx.fill();
        }
      }
      ctx.restore();
    } else {
      /* 降级：图片未加载时，用简化几何巨蛇(避免白屏) */
      const a=glow*(0.45+0.55*release);
      const headX=x-dir*R*1.1, headY=y-R*1.35;
      ctx.strokeStyle='rgba(16,54,116,'+(a*0.6)+')'; ctx.lineWidth=R*0.28; ctx.lineCap='round';
      ctx.beginPath();
      for(let i=0;i<=24;i++){
        const p=i/24, bx=headX-dir*(1-p)*R*2.3, by=headY-(1-p)*R*1.0+Math.sin(p*Math.PI*2)*R*0.3;
        if(i===0)ctx.moveTo(bx,by); else ctx.lineTo(bx,by);
      }
      ctx.stroke();
      ctx.strokeStyle='rgba(127,227,255,'+(a*0.8)+')'; ctx.lineWidth=R*0.15; ctx.stroke();
      if(flashP>0){
        const bg=ctx.createRadialGradient(x,y,1,x,y,R*0.7);
        bg.addColorStop(0,'rgba(255,255,255,'+(flashP*0.9)+')');
        bg.addColorStop(1,'rgba(106,188,255,0)');
        ctx.fillStyle=bg; ctx.beginPath(); ctx.arc(x,y,R*0.7,0,TAU); ctx.fill();
      }
    }
  } else if(kind === 'rain'){
    /* ★v68 西湖烟雨——细亮雨丝(斜落带拖尾)→从中心传播的涟漪→向上飘的疗愈水雾(模块07)→暖金疗愈光点。 */
    const R=(ef.r||140)*sc, seed=ef.seed||1;
    const a=glow*(0.4+0.6*release);
    /* ① 雨幕：细、亮、斜落，带渐隐拖尾 */
    for(let i=0;i<26;i++){
      const rx=x+(wRnd(seed+i)*2-1)*R*1.3;
      const ph=(release*1.6 + wRnd(i+40))%1;
      const ry=y-R*1.5 + ph*R*1.75;
      const len=R*(0.15+wRnd(i+9)*0.1);
      const ra=a*(1-ph*0.55)*0.85;
      ctx.strokeStyle='rgba(106,169,255,'+(ra*0.25)+')'; ctx.lineWidth=4;
      ctx.beginPath(); ctx.moveTo(rx+6,ry-len*0.5); ctx.lineTo(rx-8,ry+len); ctx.stroke();
      ctx.strokeStyle='rgba(190,240,255,'+ra+')'; ctx.lineWidth=1.6;
      ctx.beginPath(); ctx.moveTo(rx+4,ry); ctx.lineTo(rx-6,ry+len); ctx.stroke();
      if(i%4===0){ ctx.fillStyle='rgba(245,253,255,'+(ra*0.9)+')'; ctx.beginPath(); ctx.arc(rx-6,ry+len,1.6,0,TAU); ctx.fill(); }
    }
    /* ② 涟漪：从中心向外传播(有传播顺序，非整屏同时) */
    for(let i=0;i<4;i++){
      const delay=i*0.12, rp=Math.max(0,(release-delay)/(1-delay));
      if(rp<=0) continue;
      const rr=R*(0.25+rp*0.9);
      ctx.strokeStyle='rgba(127,227,255,'+(a*(1-rp)*0.7)+')'; ctx.lineWidth=2.5-rp;
      ctx.beginPath(); ctx.ellipse(x,y+4,rr,rr*0.3,0,0,TAU); ctx.stroke();
    }
    /* ③ 疗愈水雾：统一向上飘升(模块07灵气气场) */
    if(charge>0 || after>0){
      const ma=Math.max(after,charge*0.5)*glow;
      ctx.fillStyle='rgba(200,244,255,'+(ma*0.45)+')';
      for(let i=0;i<18;i++){
        const mx=x+(wRnd(seed+i*7)*2-1)*R*1.1;
        const my=y+4-(wRnd(i+3)+after*0.8)*R*1.2;
        ctx.beginPath(); ctx.arc(mx,my,2+wRnd(i+13)*3,0,TAU); ctx.fill();
      }
    }
    /* ④ 命中闪白 */
    if(flashP>0){
      const fg=ctx.createRadialGradient(x,y,1,x,y,R*0.55);
      fg.addColorStop(0,'rgba(255,255,255,'+(flashP*0.85)+')');
      fg.addColorStop(0.5,'rgba(190,236,255,'+(flashP*0.5)+')');
      fg.addColorStop(1,'rgba(106,188,255,0)');
      ctx.fillStyle=fg; ctx.beginPath(); ctx.arc(x,y,R*0.55,0,TAU); ctx.fill();
    }
    /* ⑤ 暖金疗愈光点：冷暖对撞 */
    if(flashP>0 || charge>0.6){
      const ga=Math.max(flashP,(charge-0.6)*2)*glow;
      ctx.fillStyle='rgba(254,197,102,'+(ga*0.75)+')';
      for(let i=0;i<5;i++){
        ctx.beginPath(); ctx.arc(x+(wRnd(seed+i*5)*2-1)*R*0.9, y-wRnd(i+2)*R*0.6, 1.5+wRnd(i)*2,0,TAU); ctx.fill();
      }
    }
  } else if(kind === 'coil'){
    /* ★v68 青蛇缠身——分节发光水龙螺旋上升缠绕(模块16神兽虚影)：双龙螺旋→鳞光分节→白心→上扬水珠。 */
    const R=(ef.r||130)*sc, seed=ef.seed||1;
    const a=glow*(0.5+0.5*release), H=R*(0.5+release*1.5);
    for(let s=0;s<2;s++){
      const spin=t*2.4 + s*Math.PI;
      const lx=(p)=>x+Math.cos(p*Math.PI*4.5+spin)*R*(0.4+0.1*Math.sin(p*Math.PI));
      const ly=(p)=>y - p*H;
      /* ① 连贯龙身(天蓝底) */
      ctx.strokeStyle='rgba(106,169,255,'+(a*0.45)+')'; ctx.lineWidth=R*0.15; ctx.lineCap='round';
      ctx.beginPath();
      for(let i=0;i<=30;i++){ const p=i/30; if(i===0)ctx.moveTo(lx(p),ly(p)); else ctx.lineTo(lx(p),ly(p)); }
      ctx.stroke();
      /* ② 分节鳞光 + 白心 */
      for(let i=0;i<22;i++){
        const p=i/21;
        const shine=0.5+0.5*Math.sin(p*Math.PI*7 - t*8 + s);
        const rr=(3+shine*3.2)*(1-p*0.45);
        ctx.fillStyle='rgba(127,227,255,'+(a*(0.6+shine*0.4))+')';
        ctx.beginPath(); ctx.arc(lx(p),ly(p),rr,0,TAU); ctx.fill();
        if(shine>0.6){
          ctx.fillStyle='rgba(245,253,255,'+(a*(shine-0.6)*2.2)+')';
          ctx.beginPath(); ctx.arc(lx(p),ly(p),rr*0.55,0,TAU); ctx.fill();
        }
      }
    }
    /* ③ 命中闪光环 + 过曝心 */
    if(flashP>0){
      ctx.strokeStyle='rgba(245,253,255,'+(flashP*0.85)+')'; ctx.lineWidth=3;
      ctx.beginPath(); ctx.ellipse(x,y+4,R*(0.4+flashP*0.6),R*0.18,0,0,TAU); ctx.stroke();
      const fg=ctx.createRadialGradient(x,y-R*0.5,1,x,y-R*0.5,R*0.5);
      fg.addColorStop(0,'rgba(255,255,255,'+(flashP*0.8)+')');
      fg.addColorStop(1,'rgba(106,169,255,0)');
      ctx.fillStyle=fg; ctx.beginPath(); ctx.arc(x,y-R*0.5,R*0.5,0,TAU); ctx.fill();
    }
    /* ④ 上扬水珠(环境粒子) */
    if(after>0 || charge>0){
      const pa=Math.max(after,charge*0.4)*glow;
      ctx.fillStyle='rgba(200,244,255,'+(pa*0.55)+')';
      for(let i=0;i<16;i++){
        const ang=wRnd(seed+i)*TAU;
        ctx.beginPath(); ctx.arc(x+Math.cos(ang)*R*(0.3+wRnd(i+7)*0.5), y-wRnd(i+3)*H*(0.3+after*0.9), 1.5+wRnd(i+11)*2.2,0,TAU); ctx.fill();
      }
    }
  } else if(kind === 'vortex'){
    /* ★v68 情深断桥——巨型水龙卷：光柱核心(过曝)→多层旋转水环向上收束→螺旋上升水尘→逐层外扩环浪→暖金高光(模块09+16)。 */
    const R=(ef.r||180)*sc, seed=ef.seed||1;
    const a=glow*(0.4+0.6*release);
    /* ① 光柱核心(体积光+过曝) */
    const col=ctx.createLinearGradient(x,y-R*2.4,x,y);
    col.addColorStop(0,'rgba(127,227,255,0)');
    col.addColorStop(0.5,'rgba(106,197,255,'+(a*0.25)+')');
    col.addColorStop(1,'rgba(190,240,255,'+(a*0.4)+')');
    ctx.fillStyle=col; ctx.beginPath();
    ctx.moveTo(x-R*0.18,y-R*2.4); ctx.lineTo(x+R*0.18,y-R*2.4);
    ctx.lineTo(x+R*0.5,y); ctx.lineTo(x-R*0.5,y); ctx.closePath(); ctx.fill();
    /* ② 多层旋转水环(向上收束) */
    for(let L=0;L<6;L++){
      const p=L/6, yy=y-p*R*2.2, rr=R*(0.95-p*0.68);
      const spin=t*(2+p*1.8)+L*0.8;
      /* 深色轮廓(亮背景可读性) */
      ctx.strokeStyle='rgba(16,54,116,'+(a*(0.3-p*0.15))+')'; ctx.lineWidth=6-p*3;
      ctx.beginPath(); ctx.ellipse(x,yy,rr,rr*0.32,0,0,TAU); ctx.stroke();
      /* 主色辉光(分节弧) */
      ctx.strokeStyle='rgba(106,169,255,'+(a*(0.6-p*0.3))+')'; ctx.lineWidth=3.5-p*1.5;
      ctx.beginPath(); ctx.ellipse(x,yy,rr,rr*0.32,0,spin,spin+Math.PI*1.7); ctx.stroke();
      /* 白心高光弧 */
      ctx.strokeStyle='rgba(245,253,255,'+(a*0.7)+')'; ctx.lineWidth=1.8;
      ctx.beginPath(); ctx.ellipse(x,yy,rr*0.97,rr*0.31,0,spin,spin+0.7); ctx.stroke();
      /* 水珠 */
      for(let i=0;i<4;i++){
        const ang=spin+i*1.6;
        ctx.fillStyle='rgba(220,246,255,'+(a*0.7)+')';
        ctx.beginPath(); ctx.arc(x+Math.cos(ang)*rr,yy+Math.sin(ang)*rr*0.32,1.5+p*2,0,TAU); ctx.fill();
      }
    }
    /* ③ 螺旋上升水尘 */
    for(let i=0;i<20;i++){
      const p=(wRnd(seed+i)+after*0.5)%1, ang=p*Math.PI*5+t*3, rr=R*(0.8-p*0.6);
      ctx.fillStyle='rgba(190,236,255,'+(a*(1-p)*0.6)+')';
      ctx.beginPath(); ctx.arc(x+Math.cos(ang)*rr, y-p*R*2.2, 1.5+wRnd(i)*2,0,TAU); ctx.fill();
    }
    /* ④ 命中闪白 + 逐层外扩环浪 */
    if(flashP>0){
      const fg=ctx.createRadialGradient(x,y,1,x,y,R*0.6);
      fg.addColorStop(0,'rgba(255,255,255,'+(flashP*0.9)+')');
      fg.addColorStop(0.4,'rgba(190,236,255,'+(flashP*0.6)+')');
      fg.addColorStop(1,'rgba(106,188,255,0)');
      ctx.fillStyle=fg; ctx.beginPath(); ctx.arc(x,y,R*0.6,0,TAU); ctx.fill();
      ctx.strokeStyle='rgba(240,252,255,'+(flashP*0.7)+')'; ctx.lineWidth=3;
      ctx.beginPath(); ctx.ellipse(x,y+4,R*(0.5+flashP*0.6),R*0.2,0,0,TAU); ctx.stroke();
    }
    /* ⑤ 熔金高光点：冷暖对撞 */
    if(flashP>0 || charge>0.6){
      const ga=Math.max(flashP,(charge-0.6)*2)*glow;
      ctx.fillStyle='rgba(254,197,102,'+(ga*0.8)+')';
      for(let i=0;i<5;i++){
        ctx.beginPath(); ctx.arc(x+(wRnd(seed+i*11)*2-1)*R*0.7, y-wRnd(i+6)*R*0.9, 1.5+wRnd(i)*2,0,TAU); ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}

/* ★★v105 22 职业「普攻连击达标」专属特效：一职一形，不复用通用月牙环。
   设计约束（玄幻打斗 VFX 规范）：
   ①主色取 WEAPONS[].color（ef.color），同色提亮做高光，白心只留命中点一小颗；
   ②所有形态都从目标「面向攻击者」的一侧展开，绝不画到敌人身后；
   ③每形 2~4 个结构层，不用大面积白色过曝团、不撒随机碎块；
   ④五阶段节奏：0~0.22 生长 → 0.22~0.58 完全显化 → 0.58~1 余韵淡出。 */
function drawBasicComboFinisher(ctx, ef, k){
  const shape = ef.shape || 'blade';
  const px = ef.x != null ? ef.x : 0, py = ef.y != null ? ef.y : 0;
  const sx = ef.srcX != null ? ef.srcX : px, sy = ef.srcY != null ? ef.srcY : py;
  const col = ef.color || '#ffffff';
  const dir = ef.facing || ((sx < px) ? 1 : -1);
  const cy = py - 56;
  const grow = Math.min(1, k/0.22), ease = 1-Math.pow(1-grow,3);
  const fade = k<0.58 ? 1 : Math.max(0, 1-(k-0.58)/0.42);
  const R = (ef.r||150)*0.70*(0.30+0.70*ease);
  const hx = px - dir*R*0.22;          /* 命中中心：靠攻击者一侧 */
  const n = parseInt(col.slice(1),16) || 0xffffff;
  const cr=(n>>16)&255, cg=(n>>8)&255, cb=n&255;
  const br=Math.round(cr+(255-cr)*0.45), bg=Math.round(cg+(255-cg)*0.45), bb=Math.round(cb+(255-cb)*0.45);
  const cA = a => 'rgba('+cr+','+cg+','+cb+','+a+')';
  const bA = a => 'rgba('+br+','+bg+','+bb+','+a+')';
  /* —— 通用笔法：柔光底 + 本色主体 + 提亮细芯 —— */
  function ln(x1,y1,x2,y2,w,a,c){
    ctx.globalAlpha=1; ctx.strokeStyle=c||bA(a); ctx.lineWidth=w;
    ctx.shadowBlur=Math.min(16,w*2); ctx.shadowColor=col;
    ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  }
  function beam(x1,y1,x2,y2,w,a){
    ln(x1,y1,x2,y2,w*3.2,a*0.16,cA(a*0.16));
    ln(x1,y1,x2,y2,w*1.7,a*0.40,cA(a*0.40));
    ln(x1,y1,x2,y2,Math.max(1,w*0.55),a,bA(a));
  }
  function arcL(cx,cyy,r,a0,a1,w,a,c){
    ctx.globalAlpha=1; ctx.strokeStyle=c||bA(a); ctx.lineWidth=w;
    ctx.shadowBlur=Math.min(16,w*2); ctx.shadowColor=col;
    ctx.beginPath(); ctx.arc(cx,cyy,r,a0,a1); ctx.stroke();
  }
  function polyFill(pts,fill,stroke,w){
    ctx.beginPath(); ctx.moveTo(pts[0].x,pts[0].y);
    for(let i=1;i<pts.length;i++) ctx.lineTo(pts[i].x,pts[i].y);
    ctx.closePath(); ctx.globalAlpha=1;
    if(fill){ ctx.fillStyle=fill; ctx.fill(); }
    if(stroke){ ctx.strokeStyle=stroke; ctx.lineWidth=w||2;
      ctx.shadowBlur=10; ctx.shadowColor=col; ctx.stroke(); }
  }
  function dot(x,y,r,a,c){
    ctx.globalAlpha=1; ctx.shadowBlur=8; ctx.shadowColor=col;
    ctx.fillStyle=c||bA(a); ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill();
  }
  function core(x,y,r,a){
    if(a<=0||r<=0) return;
    ctx.shadowBlur=0; ctx.globalAlpha=1;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'rgba(255,255,255,'+(a*0.75)+')');
    g.addColorStop(0.30,bA(a*0.72)); g.addColorStop(1,cA(0));
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill();
  }
  function roundRectPath(x,y,w,h,r){
    ctx.beginPath(); ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y);
    ctx.quadraticCurveTo(x+w,y,x+w,y+r); ctx.lineTo(x+w,y+h-r);
    ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h); ctx.lineTo(x+r,y+h);
    ctx.quadraticCurveTo(x,y+h,x,y+h-r); ctx.lineTo(x,y+r);
    ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
  }
  function zig(x0,y0,x1,y1,amp,a){
    ctx.globalAlpha=1; ctx.strokeStyle=bA(a); ctx.lineWidth=2.6;
    ctx.shadowBlur=9; ctx.shadowColor=col; ctx.beginPath(); ctx.moveTo(x0,y0);
    for(let i=1;i<=4;i++){ const t=i/4;
      ctx.lineTo(x0+(x1-x0)*t+(i%2?amp:-amp), y0+(y1-y0)*t); }
    ctx.stroke();
  }
  ctx.save();
  ctx.globalCompositeOperation='lighter'; ctx.lineCap='round'; ctx.lineJoin='round';
  /* 起手：从施法者掠向目标的一道细光轨（所有形态共用，前 30% 消失） */
  if(k<0.30){ ln(sx,sy-70,px,cy,2.5,(1-k/0.30)*0.55); }
  const baseA = dir>0 ? Math.PI : 0;
  switch(shape){
    case 'blade': { /* 斩马刀：三道斜切刀痕 + 血滴 */
      for(let i=0;i<3;i++){
        const off=(i-1)*R*0.42;
        const x0=hx-dir*R*0.95, y0=cy+off+dir*R*0.42;
        const x1=hx+dir*R*0.72, y1=cy+off-dir*R*0.42;
        beam(x0,y0,hx-dir*R*0.10,cy+off*0.2,7-i,fade*(0.72-i*0.10));
        beam(hx-dir*R*0.10,cy+off*0.2,x1,y1,6-i,fade*(0.85-i*0.10));
        if(i<2) dot(x1+dir*R*0.06,y1+R*0.13,R*0.032,fade*0.85,cA(0.9));
      }
      core(hx,cy,R*0.20,fade*0.55); break;
    }
    case 'spear': { /* 破军枪：一条贯穿直线 + 枪尖星芒 + 尾羽 */
      const x0=hx-dir*R*1.35, y0=cy+dir*R*0.10;
      const x1=hx+dir*R*0.68, y1=cy-dir*R*0.10;
      beam(x0,y0,x1,y1,7,fade*0.95);
      polyFill([{x:x1+dir*R*0.30,y:y1},{x:x1-dir*R*0.06,y:y1-R*0.14},
                {x:x1-dir*R*0.20,y:y1},{x:x1-dir*R*0.06,y:y1+R*0.14}],
               cA(fade*0.45),bA(fade*0.95),2.5);
      for(let i=0;i<3;i++){
        const fx=x0+dir*R*(0.04+i*0.11);
        ln(fx,y0,fx-dir*R*0.14,y0-R*0.15,1.8,fade*0.7,bA(0.85));
        ln(fx,y0,fx-dir*R*0.14,y0+R*0.15,1.8,fade*0.7,bA(0.85));
      }
      core(hx,cy,R*0.16,fade*0.60); break;
    }
    case 'fist': { /* 八极拳：三重同心气劲环 + 拳印四指节 */
      for(let i=0;i<3;i++) arcL(hx,cy,R*(0.34+i*0.27)*ease,0,TAU,
                               i===0?6:3,fade*(0.78-i*0.17));
      ctx.globalAlpha=1; ctx.strokeStyle=bA(fade*0.95); ctx.lineWidth=3;
      ctx.shadowBlur=12; ctx.shadowColor=col;
      roundRectPath(hx-R*0.20,cy-R*0.20,R*0.40,R*0.40,R*0.08); ctx.stroke();
      for(let i=0;i<4;i++) dot(hx-R*0.13+i*R*0.087,cy-R*0.06,R*0.033,fade*0.9,bA(0.95));
      core(hx,cy,R*0.18,fade*0.50); break;
    }
    case 'axe': { /* 开山斧：楔形劈痕 + 地面裂痕 */
      polyFill([{x:hx-dir*R*0.92,y:cy-R*0.78},{x:hx+dir*R*0.30,y:cy-R*0.10},
                {x:hx+dir*R*0.55,y:cy+R*0.05},{x:hx-dir*R*0.62,y:cy-R*0.14}],
               cA(fade*0.24),bA(fade*0.92),3.5);
      for(let i=0;i<5;i++){
        const a=(i/4-0.5)*1.5;
        zig(hx,py+2,hx+dir*Math.cos(a)*R*1.05,py+Math.sin(a)*R*0.30,R*0.045,fade*0.75);
      }
      core(hx,cy,R*0.20,fade*0.50); break;
    }
    case 'shadow': { /* 影刃：X 交叉匕首 + 三重残影 */
      beam(hx-dir*R*0.78,cy+R*0.72,hx+dir*R*0.62,cy-R*0.72,5,fade*0.92);
      beam(hx-dir*R*0.78,cy-R*0.72,hx+dir*R*0.62,cy+R*0.72,5,fade*0.92);
      for(let i=0;i<3;i++){
        const gx=hx-dir*R*(0.38+i*0.32), ga=fade*(0.34-i*0.08);
        ctx.globalAlpha=1; ctx.fillStyle=cA(ga); ctx.shadowBlur=0;
        ctx.beginPath(); ctx.arc(gx,cy-R*0.40,R*0.085,0,TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(gx-R*0.12,cy-R*0.26); ctx.lineTo(gx+R*0.12,cy-R*0.26);
        ctx.lineTo(gx+R*0.09,cy+R*0.24); ctx.lineTo(gx-R*0.09,cy+R*0.24); ctx.closePath(); ctx.fill();
      }
      core(hx,cy,R*0.16,fade*0.62); break;
    }
    case 'paw': { /* 驭兽师：三道兽爪弧痕 + 兽瞳 */
      for(let i=0;i<3;i++){
        const ox=(i-1)*R*0.30;
        arcL(hx+ox-dir*R*0.12,cy,R*0.62,baseA-0.88,baseA+0.88,5,fade*(0.88-i*0.10));
      }
      ctx.globalAlpha=1; ctx.strokeStyle=bA(fade*0.95); ctx.lineWidth=2.5;
      ctx.shadowBlur=14; ctx.shadowColor=col;
      ctx.beginPath(); ctx.ellipse(hx,cy,R*0.12,R*0.20,0,0,TAU); ctx.stroke();
      ctx.globalAlpha=1; ctx.fillStyle=bA(fade*0.85);
      ctx.beginPath(); ctx.ellipse(hx,cy,R*0.034,R*0.19,0,0,TAU); ctx.fill();
      core(hx,cy,R*0.14,fade*0.50); break;
    }
    case 'bell': { /* 伏魔僧：金钟罩轮廓 + 佛光点 */
      ctx.globalAlpha=1; ctx.strokeStyle=bA(fade*0.95); ctx.lineWidth=4;
      ctx.shadowBlur=14; ctx.shadowColor=col;
      ctx.beginPath(); ctx.moveTo(hx-R*0.42,cy+R*0.42);
      ctx.quadraticCurveTo(hx-R*0.40,cy-R*0.36,hx,cy-R*0.54);
      ctx.quadraticCurveTo(hx+R*0.40,cy-R*0.36,hx+R*0.42,cy+R*0.42); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx-R*0.50,cy+R*0.42);
      ctx.quadraticCurveTo(hx,cy+R*0.64,hx+R*0.50,cy+R*0.42); ctx.stroke();
      ctx.globalAlpha=1; ctx.fillStyle=cA(fade*0.16); ctx.shadowBlur=0;
      ctx.beginPath(); ctx.ellipse(hx,cy+R*0.08,R*0.42,R*0.50,0,0,TAU); ctx.fill();
      for(let i=0;i<5;i++) dot(hx+(i-2)*R*0.20,cy-R*0.74+Math.abs(i-2)*R*0.08,R*0.034,fade*0.85,bA(0.95));
      core(hx,cy+R*0.22,R*0.16,fade*0.45); break;
    }
    case 'fan': { /* 诗剑仙：折扇展开扇面 + 扇骨 + 酒液弧 */
      ctx.globalAlpha=1; ctx.fillStyle=cA(fade*0.20); ctx.shadowBlur=0;
      ctx.beginPath(); ctx.moveTo(hx,cy+R*0.28);
      ctx.arc(hx,cy+R*0.28,R*0.90,baseA-1.0,baseA+1.0); ctx.closePath(); ctx.fill();
      for(let i=0;i<=6;i++){
        const a=baseA-1.0+i*(2/6);
        ln(hx,cy+R*0.28,hx+Math.cos(a)*R*0.90,cy+R*0.28+Math.sin(a)*R*0.90,2,fade*0.72,bA(0.90));
      }
      arcL(hx,cy+R*0.28,R*0.92,baseA-1.0,baseA+1.0,4,fade*0.92,bA(0.95));
      arcL(hx,cy,R*0.44,baseA-0.62,baseA+0.62,2.5,fade*0.82,bA(0.88));
      core(hx,cy,R*0.14,fade*0.50); break;
    }
    case 'rock': { /* 息壤：岩刺破土 + 方形囚笼 */
      for(let i=0;i<4;i++){
        const ox=(i-1.5)*R*0.34, hh=R*(0.52+0.30*wRnd(i+3));
        polyFill([{x:hx+ox-R*0.14,y:py},{x:hx+ox,y:py-hh},{x:hx+ox+R*0.14,y:py}],
                 cA(fade*0.28),bA(fade*0.88),2.5);
      }
      ctx.globalAlpha=1; ctx.strokeStyle=bA(fade*0.85); ctx.lineWidth=3;
      ctx.shadowBlur=12; ctx.shadowColor=col;
      ctx.strokeRect(hx-R*0.52,cy-R*0.62,R*1.04,R*1.24);
      for(let i=1;i<4;i++){
        const gx=hx-R*0.52+i*R*0.26;
        ln(gx,cy-R*0.62,gx,cy+R*0.62,1.5,fade*0.42,bA(0.70));
      }
      core(hx,cy,R*0.16,fade*0.45); break;
    }
    case 'blood': { /* 将臣：上下牙痕 + 血滴飞溅 */
      for(let row=0;row<2;row++){
        const yy=cy+(row?R*0.16:-R*0.16);
        ctx.globalAlpha=1; ctx.fillStyle=bA(fade*0.95); ctx.shadowBlur=12; ctx.shadowColor=col;
        ctx.beginPath();
        for(let i=0;i<4;i++){
          const bx=hx+(i-1.5)*R*0.28;
          ctx.moveTo(bx-R*0.10,yy); ctx.lineTo(bx,yy+(row?-1:1)*R*0.21);
          ctx.lineTo(bx+R*0.10,yy); ctx.closePath();
        }
        ctx.fill();
      }
      for(let i=0;i<8;i++){
        const a=wRnd(i+9)*TAU, rr=R*(0.40+wRnd(i+21)*0.72);
        dot(hx+Math.cos(a)*rr,cy+Math.sin(a)*rr*0.78,2+wRnd(i+5)*4,fade*0.85,cA(0.92));
      }
      core(hx,cy,R*0.18,fade*0.50); break;
    }
    case 'demon': { /* 妖圣：三道妖气弯爪 + 兽瞳竖线 */
      for(let i=0;i<3;i++){
        const ox=(i-1)*R*0.32;
        ctx.globalAlpha=1; ctx.strokeStyle=bA(fade*(0.90-i*0.09));
        ctx.lineWidth=5-i; ctx.shadowBlur=14; ctx.shadowColor=col;
        ctx.beginPath(); ctx.moveTo(hx-dir*R*0.72+ox,cy+R*0.56);
        ctx.quadraticCurveTo(hx+ox-dir*R*0.26,cy-R*0.16,hx+ox+dir*R*0.20,cy-R*0.72);
        ctx.stroke();
      }
      ctx.globalAlpha=1; ctx.fillStyle=bA(fade*0.95); ctx.shadowBlur=20; ctx.shadowColor=col;
      ctx.beginPath(); ctx.ellipse(hx,cy,R*0.055,R*0.26,0,0,TAU); ctx.fill();
      core(hx,cy,R*0.16,fade*0.55); break;
    }
    case 'vine': { /* 炼药师：双藤螺旋上升 + 叶片 + 药雾 */
      for(let v=0;v<2;v++){
        ctx.globalAlpha=1; ctx.strokeStyle=v?cA(fade*0.75):bA(fade*0.95);
        ctx.lineWidth=v?2.6:4; ctx.shadowBlur=10; ctx.shadowColor=col;
        ctx.beginPath();
        for(let i=0;i<=26;i++){
          const t=i/26, yy=py-R*0.10-t*R*1.15;
          const xx=hx+Math.sin(t*Math.PI*4+v*Math.PI)*R*(0.22+0.12*t);
          if(i) ctx.lineTo(xx,yy); else ctx.moveTo(xx,yy);
        }
        ctx.stroke();
        for(let i=3;i<=21;i+=6){
          const t=i/26, yy=py-R*0.10-t*R*1.15;
          const xx=hx+Math.sin(t*Math.PI*4+v*Math.PI)*R*(0.22+0.12*t);
          ctx.globalAlpha=1; ctx.fillStyle=bA(fade*0.72); ctx.shadowBlur=0;
          ctx.beginPath(); ctx.ellipse(xx+(i%2?R*0.10:-R*0.10),yy,R*0.09,R*0.035,
                                       i%2?-0.5:0.5,0,TAU); ctx.fill();
        }
      }
      ctx.globalAlpha=1; ctx.fillStyle=cA(fade*0.14); ctx.shadowBlur=0;
      ctx.beginPath(); ctx.ellipse(hx,cy,R*0.50,R*0.35,0,0,TAU); ctx.fill();
      core(hx,cy,R*0.13,fade*0.40); break;
    }
    case 'talisman': { /* 符师：三张旋转符箓 + 金环 */
      arcL(hx,cy,R*0.72,0,TAU,3,fade*0.62,cA(0.90));
      for(let i=0;i<3;i++){
        const a=k*3+i*TAU/3, tx=hx+Math.cos(a)*R*0.62, ty=cy+Math.sin(a)*R*0.38;
        ctx.save(); ctx.translate(tx,ty); ctx.rotate(a+Math.PI/2);
        ctx.globalAlpha=1; ctx.fillStyle=cA(fade*0.32); ctx.strokeStyle=bA(fade*0.95);
        ctx.lineWidth=2; ctx.shadowBlur=10; ctx.shadowColor=col;
        ctx.fillRect(-R*0.11,-R*0.20,R*0.22,R*0.40);
        ctx.strokeRect(-R*0.11,-R*0.20,R*0.22,R*0.40);
        for(let j=0;j<3;j++){
          ctx.beginPath(); ctx.moveTo(-R*0.05,-R*0.12+j*R*0.12);
          ctx.lineTo(R*0.05,-R*0.12+j*R*0.12); ctx.stroke();
        }
        ctx.restore();
      }
      core(hx,cy,R*0.15,fade*0.50); break;
    }
    case 'cauldron': { /* 丹道师：六瓣丹火 + 三足鼎纹 */
      for(let i=0;i<6;i++){
        const a=i*TAU/6+k*0.5;
        const lx=hx+Math.cos(a)*R*0.48, ly=cy+Math.sin(a)*R*0.42;
        ctx.globalAlpha=1; ctx.fillStyle=cA(fade*0.50); ctx.strokeStyle=bA(fade*0.90);
        ctx.lineWidth=2; ctx.shadowBlur=10; ctx.shadowColor=col;
        ctx.beginPath(); ctx.moveTo(lx,ly+R*0.16);
        ctx.quadraticCurveTo(lx+Math.cos(a)*R*0.22,ly,lx,ly-R*0.28);
        ctx.quadraticCurveTo(lx-Math.cos(a)*R*0.22,ly,lx,ly+R*0.16);
        ctx.fill(); ctx.stroke();
      }
      ctx.globalAlpha=1; ctx.strokeStyle=bA(fade*0.90); ctx.lineWidth=2.5;
      ctx.shadowBlur=12; ctx.shadowColor=col;
      ctx.strokeRect(hx-R*0.28,cy-R*0.10,R*0.56,R*0.34);
      for(let i=0;i<3;i++){
        const gx=hx-R*0.20+i*R*0.20;
        ln(gx,cy+R*0.24,gx-dir*R*0.04,cy+R*0.42,2.5,fade*0.80,bA(0.90));
      }
      core(hx,cy,R*0.16,fade*0.55); break;
    }
    case 'strings': { /* 琴师：三重音波圆 + 五根拨动琴弦 */
      for(let i=0;i<3;i++) arcL(hx,cy,R*(0.30+i*0.28),0,TAU,i===0?3:2,fade*(0.72-i*0.15));
      for(let i=0;i<5;i++){
        const yy=cy+(i-2)*R*0.13;
        ctx.globalAlpha=1; ctx.strokeStyle=bA(fade*0.88); ctx.lineWidth=1.6;
        ctx.shadowBlur=9; ctx.shadowColor=col;
        ctx.beginPath(); ctx.moveTo(hx-dir*R*0.85,yy);
        ctx.quadraticCurveTo(hx,yy+Math.sin(k*8+i)*R*0.09,hx+dir*R*0.85,yy); ctx.stroke();
      }
      core(hx,cy,R*0.13,fade*0.45); break;
    }
    case 'ice': { /* 玄冰使：六棱冰晶折射 + 四根冰锥 */
      ctx.globalAlpha=1; ctx.fillStyle=cA(fade*0.26); ctx.strokeStyle=bA(fade*0.95);
      ctx.lineWidth=3; ctx.shadowBlur=12; ctx.shadowColor=col;
      ctx.beginPath();
      for(let i=0;i<6;i++){
        const a=i*TAU/6-Math.PI/2+k*0.35;
        const xx=hx+Math.cos(a)*R*0.62, yy=cy+Math.sin(a)*R*0.62;
        if(i) ctx.lineTo(xx,yy); else ctx.moveTo(xx,yy);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      for(let i=0;i<3;i++){
        const a=i*Math.PI/3-Math.PI/2+k*0.35;
        ln(hx-Math.cos(a)*R*0.60,cy-Math.sin(a)*R*0.60,
           hx+Math.cos(a)*R*0.60,cy+Math.sin(a)*R*0.60,1.5,fade*0.60,bA(0.80));
      }
      for(let i=0;i<4;i++){
        const ox=(i-1.5)*R*0.28;
        polyFill([{x:hx+ox-R*0.07,y:cy-R*0.78},{x:hx+ox,y:cy-R*1.18},
                  {x:hx+ox+R*0.07,y:cy-R*0.78}],cA(fade*0.40),bA(fade*0.90),2);
      }
      core(hx,cy,R*0.16,fade*0.50); break;
    }
    case 'array': { /* 卧龙：八阵图旋转双方阵 + 八卦线 + 太极心 */
      ctx.save(); ctx.translate(hx,cy); ctx.rotate(k*1.1);
      const s=R*0.66;
      ctx.globalAlpha=1; ctx.strokeStyle=bA(fade*0.92); ctx.lineWidth=3;
      ctx.shadowBlur=12; ctx.shadowColor=col; ctx.strokeRect(-s,-s,s*2,s*2);
      ctx.rotate(Math.PI/4); ctx.globalAlpha=1; ctx.strokeStyle=bA(fade*0.55);
      ctx.strokeRect(-s*0.80,-s*0.80,s*1.60,s*1.60); ctx.restore();
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        ln(hx+Math.cos(a)*R*0.74,cy+Math.sin(a)*R*0.74,
           hx+Math.cos(a)*R*0.94,cy+Math.sin(a)*R*0.94,2,fade*0.70,cA(0.95));
      }
      ctx.globalAlpha=1; ctx.shadowBlur=0; ctx.fillStyle=bA(fade*0.90);
      ctx.beginPath(); ctx.arc(hx,cy,R*0.16,0,TAU); ctx.fill();
      ctx.fillStyle=cA(fade*0.55);
      ctx.beginPath(); ctx.arc(hx+dir*R*0.08,cy,R*0.08,0,TAU); ctx.fill();
      core(hx,cy,R*0.14,fade*0.40); break;
    }
    case 'ink': { /* 丹青客：三层泼墨笔触 + 点睛一笔 + 墨点 */
      for(let i=0;i<3;i++){
        ctx.globalAlpha=1; ctx.strokeStyle=cA(fade*(0.72-i*0.12));
        ctx.lineWidth=R*(0.18-i*0.05); ctx.shadowBlur=8; ctx.shadowColor=col;
        ctx.beginPath(); ctx.moveTo(hx-dir*R*0.95,cy+R*(0.35-i*0.32));
        ctx.quadraticCurveTo(hx-dir*R*0.10,cy-R*(0.25+i*0.10),
                             hx+dir*R*0.70,cy-R*(0.10+i*0.35)); ctx.stroke();
      }
      ln(hx-dir*R*0.30,cy+R*0.12,hx+dir*R*0.50,cy-R*0.12,3,fade*0.95,bA(1));
      for(let i=0;i<9;i++){
        const a=wRnd(i+31)*TAU, rr=R*(0.50+wRnd(i+41)*0.60);
        dot(hx+Math.cos(a)*rr,cy+Math.sin(a)*rr*0.70,1.5+wRnd(i+7)*3.5,fade*0.75,bA(0.90));
      }
      core(hx,cy,R*0.12,fade*0.40); break;
    }
    case 'coil': { /* 水灵仙：双股水龙螺旋 + 水珠 */
      for(let v=0;v<2;v++){
        ctx.globalAlpha=1; ctx.strokeStyle=v?cA(fade*0.72):bA(fade*0.95);
        ctx.lineWidth=v?3:5; ctx.shadowBlur=12; ctx.shadowColor=col;
        ctx.beginPath();
        for(let i=0;i<=36;i++){
          const t=i/36, a=v*Math.PI+t*Math.PI*3.2;
          const rr=R*(0.18+t*0.72);
          const xx=hx+Math.cos(a)*rr, yy=cy+Math.sin(a)*rr*0.72;
          if(i) ctx.lineTo(xx,yy); else ctx.moveTo(xx,yy);
        }
        ctx.stroke();
      }
      for(let i=0;i<7;i++){
        const a=wRnd(i+51)*TAU, rr=R*(0.55+wRnd(i+61)*0.55);
        dot(hx+Math.cos(a)*rr,cy+Math.sin(a)*rr*0.75,2+wRnd(i+3)*3,fade*0.85,bA(0.95));
      }
      core(hx,cy,R*0.15,fade*0.45); break;
    }
    case 'arrow': { /* 神弓手：贯穿箭线 + 箭头 + 三重箭羽 + 弓弦弧 */
      const x0=hx-dir*R*1.30, y0=cy+R*0.05;
      const x1=hx+dir*R*0.68, y1=cy-R*0.05;
      beam(x0,y0,x1,y1,5,fade*0.95);
      polyFill([{x:x1+dir*R*0.26,y:y1},{x:x1-dir*R*0.08,y:y1-R*0.13},
                {x:x1-dir*R*0.08,y:y1+R*0.13}],cA(fade*0.58),bA(fade*1),2);
      for(let i=0;i<3;i++){
        const fx=x0+dir*R*(0.08+i*0.10);
        ln(fx,y0,fx-dir*R*0.16,y0-R*0.14,2,fade*0.75,cA(0.95));
        ln(fx,y0,fx-dir*R*0.16,y0+R*0.14,2,fade*0.75,cA(0.95));
      }
      arcL(hx-dir*R*0.75,cy,R*0.72,dir>0?-0.9:Math.PI-0.9,
           dir>0?0.9:Math.PI+0.9,2.5,fade*0.55,bA(0.80));
      core(hx,cy,R*0.13,fade*0.45); break;
    }
    case 'vortex': { /* 御风客：三臂风旋 + 五枚羽状气刃 */
      for(let v=0;v<3;v++){
        ctx.globalAlpha=1; ctx.strokeStyle=v?cA(fade*0.72):bA(fade*0.95);
        ctx.lineWidth=v?3:4; ctx.shadowBlur=10; ctx.shadowColor=col;
        ctx.beginPath();
        for(let i=0;i<=24;i++){
          const t=i/24, a=v*TAU/3+t*Math.PI*1.7*dir;
          const rr=R*(0.14+t*0.78);
          const xx=hx+Math.cos(a)*rr, yy=cy+Math.sin(a)*rr*0.75;
          if(i) ctx.lineTo(xx,yy); else ctx.moveTo(xx,yy);
        }
        ctx.stroke();
      }
      for(let i=0;i<5;i++){
        const a=i*TAU/5+k*1.2, lx=hx+Math.cos(a)*R*0.65, ly=cy+Math.sin(a)*R*0.50;
        ctx.globalAlpha=1; ctx.fillStyle=bA(fade*0.85); ctx.shadowBlur=8; ctx.shadowColor=col;
        ctx.beginPath(); ctx.ellipse(lx,ly,R*0.16,R*0.045,a,0,TAU); ctx.fill();
      }
      core(hx,cy,R*0.14,fade*0.45); break;
    }
    case 'soul': { /* 鬼王：鬼火幽环 + 上升魂魄竖影 */
      arcL(hx,cy,R*0.68,0,TAU,3,fade*0.55,cA(0.90));
      for(let i=0;i<5;i++){
        const a=i*TAU/5+k*0.9, fx=hx+Math.cos(a)*R*0.68, fy=cy+Math.sin(a)*R*0.50;
        ctx.globalAlpha=1; ctx.fillStyle=bA(fade*0.85); ctx.shadowBlur=16; ctx.shadowColor=col;
        ctx.beginPath(); ctx.moveTo(fx,fy-R*0.13);
        ctx.quadraticCurveTo(fx+R*0.10,fy,fx,fy+R*0.10);
        ctx.quadraticCurveTo(fx-R*0.10,fy,fx,fy-R*0.13); ctx.fill();
      }
      const rise=k*R*0.50;
      ctx.globalAlpha=1; ctx.fillStyle=cA(fade*0.45); ctx.shadowBlur=0;
      ctx.beginPath(); ctx.arc(hx,cy-R*0.18-rise,R*0.12,0,TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx-R*0.16,cy-R*0.04-rise);
      ctx.lineTo(hx+R*0.16,cy-R*0.04-rise); ctx.lineTo(hx+R*0.10,cy+R*0.36-rise);
      ctx.lineTo(hx-R*0.10,cy+R*0.36-rise); ctx.closePath(); ctx.fill();
      core(hx,cy,R*0.13,fade*0.40); break;
    }
    default: {
      arcL(hx,cy,R*0.72,baseA-1.0,baseA+1.0,6,fade*0.80);
      core(hx,cy,R*0.18,fade*0.50); break;
    }
  }
  ctx.restore();
}

function drawEffects(dt){
  /* ★ 屏外特效直接跳过绘制：大地图里技能常在视野外空转，
     以前照样每帧画带 shadowBlur 的大特效，白烧一大半性能 */
  const _camX = (G && G.camera) ? G.camera.x : 0;
  const _cullL = _camX - 460, _cullR = _camX + VW + 460;
  /* ★ v54 低配自动降级：掉帧时同屏「纯装饰」特效限量绘制（地火/爆炸这类伤害指示不限制）。
     技能判定、伤害、时长都不受影响，只是少叠几层光雾，
     避免教室老电脑上一次技能铺十几层半透明大图把填充率吃满。
     ★ v46：这套限量不再只在掉帧时生效——高画质档也按 ×2.5 的宽松值限量，
     单帧里同类型装饰特效最多画 20 层，再多的直接跳过（肉眼几乎看不出差别，填充率省一大截）。 */
  const _slow = !!(window.PFX && window.PFX.slow);
  const _BASE_CAP = { poisonCloud: 4, emberBurst: 4, hitRing: 12, lightBloom: 5, pillOrbit: 1, vine: 8, spiderSwarm: 2,
                      groundFire: 6, skyGlow: 4, shockWave: 4, explosion: 6, soundRipple: 6, beastAvatar: 3, iceShape: 8, beastSpirit: 4, spiritAvatar: 5, inkStroke: 8, statusLock: 8,
                      chainLightning: 6, magmaErupt: 6, iceNova: 6, waterFx: 8, fxSprite: 8, skullRing: 4 };
  const _cap = {};
  for(const _k in _BASE_CAP) _cap[_k] = _slow ? _BASE_CAP[_k] : Math.round(_BASE_CAP[_k] * 2.5);
  const _used = {};
  for(const ef of G.effects){
    if(ef.x < _cullL || ef.x > _cullR) continue;
    if(_cap && _cap[ef.type] !== undefined){
      const c0 = (_used[ef.type] || 0) + 1;
      _used[ef.type] = c0;
      if(c0 > _cap[ef.type]) continue;
    }
    const k = ef.t/ef.dur;
    const sc = depthScale(ef.y);
    ctx.save();
    if(ef.type === 'slashArc'){
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1-k)*0.9;
      ctx.translate(ef.x+ef.facing*60, ef.y-65*sc);
      ctx.scale(ef.facing*(ef.size||1), (ef.size||1));
      if(ef.typeStr === 'blade'){
        ctx.rotate(-0.8+k*1.6);
        ctx.strokeStyle = ef.color; ctx.lineWidth = 20*(1-k*0.5);
        ctx.beginPath(); ctx.arc(0,0,75,-1.4,1.4); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 6*(1-k*0.5);
        ctx.beginPath(); ctx.arc(0,0,75,-1.4,1.4); ctx.stroke();
      } else {
        ctx.rotate(-0.6+k*1.4);
        ctx.strokeStyle = ef.color; ctx.lineWidth = 15*(1-k*0.5); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0,0,70,-1.2,1.2); ctx.stroke();
      }
    }
    else if(ef.type === 'themeArc'){
      /* ★★v104 职业主题普攻弧刃：一道主色月牙 + 细白心，形态利落、不撒粒子。
         弧口朝攻击方向展开，长度贴齐命中前缘(reach)，看得出「打到哪」。 */
      ctx.save();
      /* ★v104 不用 lighter：主色弧在深蓝背景上要保持本色（紫色不能被加成青白） */
      const fade = (1-k)*(1-k);
      /* ★★v109 弧刃收敛：固定贴身小弧，不再按 reach*size 双重放大到横跨全屏 */
      const S = Math.min(1.15, (ef.size||1))*sc, R = 52*S;
      ctx.translate(ef.x + ef.facing*R*0.6, ef.y - 60*sc);
      ctx.scale(ef.facing*S, S);
      ctx.rotate(-0.9 + k*1.5);
      ctx.lineCap = 'round';
      /* 主色提亮版：把主色向白混合30%，深背景上看得清又保留本色 */
      const mix = (hex, t) => {
        const n = parseInt(hex.slice(1),16), r=(n>>16)&255, g=(n>>8)&255, b=n&255;
        const R2=Math.round(r+(255-r)*t), G2=Math.round(g+(255-g)*t), B2=Math.round(b+(255-b)*t);
        return 'rgb('+R2+','+G2+','+B2+')';
      };
      const main = ef.color || '#ffffff', bright = mix(main, 0.38);
      /* 外层：主色柔光弧（低透明、宽） */
      ctx.globalAlpha = fade*0.35;
      ctx.strokeStyle = main; ctx.lineWidth = 15;
      ctx.beginPath(); ctx.arc(0,0,R,-1.25,1.25); ctx.stroke();
      /* 中层：提亮主色实弧（保留本色又看得清） */
      ctx.globalAlpha = fade*0.95; ctx.strokeStyle = bright; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0,0,R,-1.2,1.2); ctx.stroke();
      /* 内芯：细白线提亮刃口 */
      ctx.globalAlpha = fade*0.55; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0,0,R,-1.15,1.15); ctx.stroke();
      ctx.restore();
    }
    else if(ef.type === 'fanSlash'){
      /* ★ v64 诗剑仙专用「折扇挥风」：所有几何在 scale(facing,1) 后画，
         扇骨与风刃尖全部指向 +x（=攻击方向），透明度收敛、集中不散乱。 */
      ctx.globalCompositeOperation = 'lighter';
      const open = Math.min(1, k*3.2);              /* 前30%快速展开扇面 */
      const fade = (1-k)*(1-k);                      /* 平滑淡出，避免残影 */
      const S = (ef.size||1) * sc;
      ctx.translate(ef.x, ef.y - 8*sc);
      ctx.scale(ef.facing * S, S);                   /* 关键：朝攻击方向展开 */
      const R = 92, a0 = -1.05, a1 = 1.05;           /* 扇形张角（朝右开口） */
      /* 半透明扇面：青→白渐变，低透明度收敛 */
      const g = ctx.createRadialGradient(0,0,6, 0,0,R);
      g.addColorStop(0, 'rgba(255,255,255,'+(0.42*fade*open)+')');
      g.addColorStop(0.55, 'rgba(127,255,212,'+(0.30*fade*open)+')');
      g.addColorStop(1, 'rgba(90,220,180,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0,0); ctx.arc(0,0,R,a0,a1); ctx.closePath(); ctx.fill();
      /* 扇骨：从扇柄向尖端放射，随展开角度收拢→张开 */
      ctx.strokeStyle = 'rgba(224,255,244,'+(0.7*fade)+')';
      ctx.lineWidth = 2.2; ctx.lineCap='round';
      const bones = 7, cur = a0 + (a1-a0)*open;
      for(let i=0;i<bones;i++){
        const a = a0 + (cur-a0)*(i/(bones-1));
        ctx.beginPath(); ctx.moveTo(0,0);
        ctx.lineTo(Math.cos(a)*R*0.96, Math.sin(a)*R*0.96); ctx.stroke();
      }
      /* 扇缘主弧：明确的外沿，尖端在正前方 */
      ctx.strokeStyle = 'rgba(160,255,220,'+(0.85*fade)+')';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.arc(0,0,R,a0,a1); ctx.stroke();
      /* 三道风刃：朝 +x（攻击方向）递进射出，短促集中 */
      for(let i=0;i<3;i++){
        const rr = R*(0.55 + i*0.2), off = (i-1)*0.32;
        ctx.strokeStyle = 'rgba(180,255,235,'+((0.55-i*0.12)*fade)+')';
        ctx.lineWidth = 3 - i*0.6;
        ctx.beginPath(); ctx.arc(0,0,rr, off-0.5, off+0.5); ctx.stroke();
      }
      /* 扇柄握点：一点暖色竹节，锚定挥扇起点 */
      ctx.globalCompositeOperation='source-over';
      ctx.fillStyle='rgba(210,170,110,'+(0.8*fade)+')';
      ctx.beginPath(); ctx.ellipse(-4,0,7,4,0,0,Math.PI*2); ctx.fill();
    }
    else if(ef.type === 'statusLock'){
      /* ★★ v64 连携禁锢：9种形态各异的「困住敌人」视觉，低透明度、集中几何、不堆粒子。
         k 从0→1贯穿状态全程：入场淡入、稳定维持、结束淡出。shape 决定形态。 */
      const SH = ef.shape || 'ice';
      const col = ef.color || '#8fd6ff';
      const R = (ef.r || 70) * sc;
      const env = Math.min(1, k*8) * Math.min(1, (1-k)*6);   /* 平滑淡入淡出 */
      const a = 0.5 * env;
      const spin = (G.t||0) * 0.5;
      ctx.translate(ef.x, ef.y);
      ctx.globalCompositeOperation = 'lighter';
      /* 通用地面锚环：所有形态共有的"被钉在地上"暗示 */
      ctx.strokeStyle = col; ctx.globalAlpha = a*0.5; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, 0, R*0.9, R*0.3, 0, 0, Math.PI*2); ctx.stroke();
      ctx.globalAlpha = a;
      if(SH === 'ice'){
        /* 冰封：地面霜环 + 4根半透明冰棱从脚下升起 */
        for(let i=0;i<5;i++){
          const ang = (i/5)*Math.PI*2 + 0.2, bx = Math.cos(ang)*R*0.6, by = Math.sin(ang)*R*0.22;
          const hh = R*(1.1 + 0.25*Math.sin(i*2));
          ctx.fillStyle = 'rgba(180,230,255,'+(a*0.5)+')';
          ctx.beginPath(); ctx.moveTo(bx-8,0); ctx.lineTo(bx, -hh); ctx.lineTo(bx+8,0); ctx.closePath(); ctx.fill();
          ctx.strokeStyle='rgba(230,250,255,'+a+')'; ctx.lineWidth=1.5; ctx.stroke();
        }
      } else if(SH === 'strings'){
        /* 十面埋伏：纵横琴弦织成笼 */
        ctx.strokeStyle=col; ctx.lineWidth=1.6;
        for(let i=-2;i<=2;i++){
          const x = i*R*0.32;
          ctx.beginPath(); ctx.moveTo(x, -R*1.3); ctx.quadraticCurveTo(x+Math.sin(G.t*2+i)*8, -R*0.6, x, 0); ctx.stroke();
        }
      } else if(SH === 'paw'){
        /* 虎威震慑：地面虎爪印 + 震荡环 */
        ctx.fillStyle='rgba(255,180,90,'+(a*0.6)+')';
        ctx.beginPath(); ctx.ellipse(0,-6,R*0.42,R*0.28,0,0,Math.PI*2); ctx.fill();
        for(let i=0;i<4;i++){ ctx.beginPath(); ctx.ellipse((i-1.5)*R*0.24,-R*0.34,R*0.1,R*0.13,0,0,Math.PI*2); ctx.fill(); }
      } else if(SH === 'arrow'){
        /* 辕门钉地：数支箭从上方钉入地面 */
        ctx.strokeStyle=col; ctx.lineWidth=3;
        for(let i=-1;i<=1;i++){
          const x=i*R*0.4;
          ctx.beginPath(); ctx.moveTo(x, -R*1.2); ctx.lineTo(x, -4); ctx.stroke();
          ctx.fillStyle='rgba(255,240,190,'+a+')';
          ctx.beginPath(); ctx.moveTo(x-7,-16); ctx.lineTo(x,-4); ctx.lineTo(x+7,-16); ctx.closePath(); ctx.fill();
        }
      } else if(SH === 'bell'){
        /* 狮子吼·定：金色钟罩扣下 */
        ctx.fillStyle='rgba(255,220,120,'+(a*0.28)+')';
        ctx.beginPath(); ctx.ellipse(0,-R*0.5,R*0.7,R*0.85,0,Math.PI,Math.PI*2); ctx.fill();
        ctx.strokeStyle='rgba(255,235,170,'+a+')'; ctx.lineWidth=2.5; ctx.stroke();
      } else if(SH === 'array'){
        /* 八阵困龙：旋转八卦阵 + 八道阵光 */
        ctx.strokeStyle=col; ctx.lineWidth=2;
        ctx.beginPath(); ctx.ellipse(0,-R*0.4,R*0.85,R*0.32,0,0,Math.PI*2); ctx.stroke();
        for(let i=0;i<8;i++){
          const ang=spin+i*Math.PI/4;
          ctx.beginPath(); ctx.moveTo(Math.cos(ang)*R*0.3, -R*0.4+Math.sin(ang)*R*0.12);
          ctx.lineTo(Math.cos(ang)*R*0.85, -R*0.4+Math.sin(ang)*R*0.32); ctx.stroke();
        }
      } else if(SH === 'ink'){
        /* 画地为牢：水墨方框牢笼 */
        ctx.strokeStyle='rgba(140,230,180,'+a+')'; ctx.lineWidth=3;
        const s=R*0.62;
        ctx.strokeRect(-s,-s*2.1,s*2,s*2.1);
        ctx.globalAlpha=a*0.25; ctx.fillStyle=col; ctx.fillRect(-s,-s*2.1,s*2,s*2.1);
      } else if(SH === 'fan'){
        /* 诗咒缚：折扇形光茧 */
        ctx.fillStyle='rgba(127,255,212,'+(a*0.3)+')';
        ctx.beginPath(); ctx.moveTo(0,-R*0.9); ctx.arc(0,-R*0.9,R*1.2,-1.1,1.1); ctx.closePath(); ctx.fill();
        ctx.strokeStyle='rgba(180,255,230,'+a+')'; ctx.lineWidth=2;
        for(let i=0;i<=6;i++){ const ang=-1.1+i*(2.2/6); ctx.beginPath(); ctx.moveTo(0,-R*0.9);
          ctx.lineTo(Math.cos(ang)*R*1.2,-R*0.9+Math.sin(ang)*R*1.2); ctx.stroke(); }
      } else if(SH === 'coil'){
        /* 青蛇缠身：双螺旋缠绕 */
        ctx.strokeStyle=col; ctx.lineWidth=4; ctx.lineCap='round';
        for(let c=0;c<2;c++){
          ctx.beginPath();
          for(let i=0;i<=24;i++){
            const yy=-R*1.9+(i/24)*R*1.9;
            const xx=Math.sin(i*0.55+spin*2+c*Math.PI)*R*0.6;
            if(i===0) ctx.moveTo(xx,yy); else ctx.lineTo(xx,yy);
          }
          ctx.stroke();
        }
      } else if(SH === 'fuse'){
        /* v87 灼印：环绕的火星引信 + 中心倒计时爆点 */
        ctx.strokeStyle=col; ctx.lineWidth=2.2; ctx.setLineDash([6,5]);
        ctx.beginPath(); ctx.ellipse(0,-R*0.5,R*0.72,R*0.7,0,0,Math.PI*2); ctx.stroke();
        ctx.setLineDash([]);
        for(let i=0;i<7;i++){
          const ang=spin*1.4+i*Math.PI*2/7;
          const px=Math.cos(ang)*R*0.72, py=-R*0.5+Math.sin(ang)*R*0.7;
          ctx.fillStyle='rgba(255,210,120,'+a+')'; ctx.beginPath(); ctx.arc(px,py,3.2,0,TAU); ctx.fill();
        }
        ctx.fillStyle='rgba(255,140,60,'+(a*0.5)+')'; ctx.beginPath(); ctx.arc(0,-R*0.5,R*0.22,0,TAU); ctx.fill();
      } else if(SH === 'vortex'){
        /* v87 风缚：三层旋转风环向上收束 */
        ctx.strokeStyle=col; ctx.lineCap='round';
        for(let L=0;L<3;L++){
          ctx.lineWidth=2.4-L*0.5; ctx.globalAlpha=a*(0.7-L*0.15);
          const rr=R*(0.85-L*0.2), yy=-R*(0.3+L*0.62);
          ctx.beginPath();
          for(let i=0;i<=18;i++){
            const ang=spin*2+L+i*0.35;
            const px=Math.cos(ang)*rr, py=yy+Math.sin(ang)*rr*0.3;
            if(i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py);
          }
          ctx.stroke();
        }
        ctx.globalAlpha=a;
      } else if(SH === 'rock'){
        /* v87 岩甲：脚下六块悬浮岩石 + 地面压环 */
        ctx.fillStyle='rgba(190,150,60,'+(a*0.55)+')'; ctx.strokeStyle=col; ctx.lineWidth=1.6;
        for(let i=0;i<6;i++){
          const ang=spin*0.6+i*Math.PI*2/6, px=Math.cos(ang)*R*0.75, py=-R*0.5+Math.sin(ang)*R*0.34;
          const s=R*0.2;
          ctx.beginPath(); ctx.moveTo(px-s,py+s*0.6); ctx.lineTo(px-s*0.6,py-s);
          ctx.lineTo(px+s,py-s*0.5); ctx.lineTo(px+s*0.7,py+s); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      } else if(SH === 'blood'){
        /* v87 尸气：血色地面涟漪 + 上浮血雾竖条 */
        ctx.strokeStyle=col; ctx.lineWidth=2.2;
        for(let i=1;i<=3;i++){ ctx.globalAlpha=a*(0.75-i*0.15);
          ctx.beginPath(); ctx.ellipse(0,0,R*i*0.34,R*i*0.12,0,0,Math.PI*2); ctx.stroke(); }
        ctx.globalAlpha=a;
        for(let i=0;i<5;i++){
          const px=(i-2)*R*0.28, hh=R*(0.7+0.3*Math.sin(G.t*3+i));
          ctx.fillStyle='rgba(200,50,74,'+(a*0.35)+')';
          ctx.beginPath(); ctx.moveTo(px-6,0); ctx.quadraticCurveTo(px+Math.sin(G.t*2+i)*8,-hh*0.6,px,-hh);
          ctx.quadraticCurveTo(px-10,-hh*0.5,px-6,0); ctx.fill();
        }
      } else if(SH === 'soul'){
        /* v87 勾魂索：幽绿锁链缠身 + 顶端魂灯 */
        ctx.strokeStyle=col; ctx.lineWidth=2.6; ctx.lineCap='round';
        for(let c=0;c<2;c++){
          ctx.beginPath();
          for(let i=0;i<=16;i++){
            const yy=-R*1.8+(i/16)*R*1.8, xx=Math.sin(i*0.9+spin*2+c*Math.PI)*R*0.55;
            if(i===0) ctx.moveTo(xx,yy); else ctx.lineTo(xx,yy);
          }
          ctx.stroke();
        }
        ctx.fillStyle='rgba(120,255,200,'+(a*0.7)+')'; ctx.beginPath(); ctx.arc(0,-R*1.9,7,0,TAU); ctx.fill();
      } else if(SH === 'demon'){
        /* v87 妖相：妖紫兽瞳 + 外圈妖气尖芒 */
        ctx.fillStyle='rgba(192,74,255,'+(a*0.4)+')';
        ctx.beginPath(); ctx.ellipse(0,-R*0.8,R*0.5,R*0.28,0,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='rgba(255,120,220,'+a+')'; ctx.beginPath(); ctx.arc(0,-R*0.8,R*0.13,0,TAU); ctx.fill();
        ctx.strokeStyle=col; ctx.lineWidth=2;
        for(let i=0;i<9;i++){
          const ang=spin+i*Math.PI*2/9, ix=Math.cos(ang)*R*0.85, iy=-R*0.8+Math.sin(ang)*R*0.8;
          ctx.beginPath(); ctx.moveTo(ix,iy);
          ctx.lineTo(ix+Math.cos(ang)*R*0.22,iy+Math.sin(ang)*R*0.22); ctx.stroke();
        }
      }
    }
    else if(ef.type === 'chainLightning'){
      /* ★★ v64 全屏落雷（借鉴DNFRenderer/参考图1）：主雷从天劈向目标 + 多级分叉 + 落点爆闪 + 地面裂纹。
         seed 固定形状不闪；k 控制"劈下→驻留→消散"三段。 */
      const col = ef.color || '#8ad4ff', core = ef.core || '#ffffff';
      const flash = k < 0.12 ? 1 : (k < 0.55 ? 0.6 : Math.max(0, 1-(k-0.55)/0.45));
      const tx = ef.x, ty = ef.y;
      const topY = ty - (ef.drop || 620);
      ctx.globalCompositeOperation = 'lighter';
      const branches = ef.branches || 3;
      /* 主雷 + 分叉：每条独立 seed */
      for(let b=0;b<=branches;b++){
        const seed = (ef.seed || 1) + b*7919;
        const jx = b===0 ? 0 : randSeed(seed) * 90 - 45;
        const pts = lightningPath(tx + jx, topY - randSeed(seed+3)*90, tx, ty, seed, 5, 0.42);
        const isMain = b===0;
        /* 外层辉光 */
        ctx.strokeStyle = col; ctx.globalAlpha = flash*(isMain?0.35:0.18);
        ctx.lineWidth = isMain?18:9; ctx.lineJoin='round'; ctx.lineCap='round';
        strokePath(pts);
        /* 内层亮芯 */
        ctx.strokeStyle = core; ctx.globalAlpha = flash*(isMain?0.95:0.6);
        ctx.lineWidth = isMain?4.5:2.2; strokePath(pts);
        /* 沿途节点爆点 */
        if(isMain){
          ctx.fillStyle = core; ctx.globalAlpha = flash*0.8;
          for(let i=3;i<pts.length-2;i+=4){
            ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, 2.5+randSeed(seed+i)*2, 0, TAU); ctx.fill();
          }
        }
      }
      /* 落点爆闪：多层光环 + 十字星芒 */
      ctx.globalAlpha = flash;
      const R = 40 + flash*36;
      const g = ctx.createRadialGradient(tx, ty, 2, tx, ty, R);
      g.addColorStop(0, core); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(120,200,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, R, 0, TAU); ctx.fill();
      ctx.strokeStyle = core; ctx.lineWidth = 3; ctx.globalAlpha = flash*0.9;
      ctx.beginPath(); ctx.moveTo(tx-R*1.2,ty); ctx.lineTo(tx+R*1.2,ty);
      ctx.moveTo(tx,ty-R*0.9); ctx.lineTo(tx,ty+R*0.9); ctx.stroke();
      /* 地面裂纹：从落点放射 */
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = flash*0.55;
      for(let i=0;i<7;i++){
        const a = (i/7)*Math.PI*2 + randSeed((ef.seed||1)+i)*0.4;
        const pts = lightningPath(tx, ty, tx+Math.cos(a)*(70+randSeed(i+90)*60), ty+Math.sin(a)*18,
                                  (ef.seed||1)+i*31, 3, 0.5);
        strokePath(pts);
      }
      ctx.globalAlpha = 1;
    }
    else if(ef.type === 'magmaErupt'){
      /* ★★ v64 火焰地裂（借鉴参考图2）：地面放射熔岩裂纹 + 中心升腾火柱 + 火星 + 暗红烟云。
         透明度分层：底层暗红烟(0.25)→中层橙焰(0.6)→芯部亮黄白(0.9)，集中不散。 */
      const tx = ef.x, ty = ef.y;
      const grow = Math.min(1, k*3.5), fade = Math.min(1,(1-k)*4);
      const R = (ef.r || 140) * sc;
      ctx.globalCompositeOperation = 'lighter';
      /* 地面熔岩裂纹：8道从中心放射的锯齿裂缝 */
      ctx.lineCap='round'; ctx.lineJoin='round';
      for(let i=0;i<8;i++){
        const a = (i/8)*Math.PI*2 + randSeed((ef.seed||1)+i)*0.5;
        const ex = tx + Math.cos(a)*R*(0.9+randSeed(i+50)*0.5), ey = ty + Math.sin(a)*R*0.25;
        const crack = lightningPath(tx, ty, ex, ey, (ef.seed||1)+i*17, 3, 0.55);
        ctx.strokeStyle='rgba(255,90,20,'+(fade*0.5)+')'; ctx.lineWidth=7*grow; strokePath(crack);
        ctx.strokeStyle='rgba(255,220,90,'+(fade*0.85)+')'; ctx.lineWidth=2.5*grow; strokePath(crack);
      }
      /* 中心熔岩池光晕 */
      const pool = ctx.createRadialGradient(tx, ty, 3, tx, ty, R*0.6);
      pool.addColorStop(0,'rgba(255,240,160,'+(fade*0.9)+')');
      pool.addColorStop(0.4,'rgba(255,120,30,'+(fade*0.55)+')');
      pool.addColorStop(1,'rgba(180,40,10,0)');
      ctx.fillStyle=pool; ctx.beginPath(); ctx.ellipse(tx,ty,R*0.6,R*0.22,0,0,TAU); ctx.fill();
      /* 中心火柱：3层火舌，随 k 上升 */
      const flames = [ {c:'rgba(200,50,10,',w:0.9,h:1.0,a:0.35}, {c:'rgba(255,130,25,',w:0.62,h:0.82,a:0.6}, {c:'rgba(255,240,150,',w:0.3,h:0.62,a:0.92} ];
      for(let L=0;L<flames.length;L++){
        const f=flames[L];
        ctx.fillStyle=f.c+(fade*f.a)+')';
        ctx.beginPath();
        const baseY=ty, topY=ty-R*f.h*grow;
        ctx.moveTo(tx-R*0.34*f.w, baseY);
        ctx.quadraticCurveTo(tx-R*0.2*f.w, ty-R*0.45*f.h*grow, tx+Math.sin(G.t*7+L)*8, topY);
        ctx.quadraticCurveTo(tx+R*0.22*f.w, ty-R*0.45*f.h*grow, tx+R*0.34*f.w, baseY);
        ctx.closePath(); ctx.fill();
      }
      /* 上升火星 */
      ctx.fillStyle='rgba(255,200,90,'+(fade*0.8)+')';
      for(let i=0;i<10;i++){
        const ph=(k*1.4 + i*0.13)%1;
        const px=tx+(randSeed((ef.seed||1)+i*13)-0.5)*R*1.1;
        const py=ty - ph*R*1.3*grow;
        ctx.globalAlpha=fade*(1-ph)*0.9;
        ctx.beginPath(); ctx.arc(px,py,1.8+randSeed(i+7)*2.2,0,TAU); ctx.fill();
      }
      ctx.globalAlpha=1;
    }
    else if(ef.type === 'iceNova'){
      /* ★★ v64 冰晶爆发（借鉴参考图3）：中心冰蓝冲天光柱 + 放射冰棱簇 + 漂浮碎晶 + 地面冰裂。
         透明：外冰(0.35)→内亮(0.85)，几何棱面集中。 */
      const tx = ef.x, ty = ef.y;
      const grow=Math.min(1,k*3.2), fade=Math.min(1,(1-k)*4);
      const R=(ef.r||130)*sc;
      ctx.globalCompositeOperation='lighter';
      /* 中心冲天光柱 */
      const beam=ctx.createLinearGradient(tx,ty-R*2.4,tx,ty);
      beam.addColorStop(0,'rgba(150,220,255,0)');
      beam.addColorStop(0.6,'rgba(170,230,255,'+(fade*0.5)+')');
      beam.addColorStop(1,'rgba(240,252,255,'+(fade*0.9)+')');
      ctx.fillStyle=beam;
      ctx.beginPath(); ctx.moveTo(tx-R*0.16,ty); ctx.lineTo(tx-R*0.05,ty-R*2.4*grow);
      ctx.lineTo(tx+R*0.05,ty-R*2.4*grow); ctx.lineTo(tx+R*0.16,ty); ctx.closePath(); ctx.fill();
      /* 放射冰棱簇：一圈棱柱从地面斜刺而出 */
      for(let i=0;i<9;i++){
        const a=(i/9)*Math.PI*2;
        const bx=tx+Math.cos(a)*R*0.72, by=ty+Math.sin(a)*R*0.2;
        const hh=R*(0.75+randSeed((ef.seed||1)+i)*0.5)*grow;
        const lean=Math.cos(a)*R*0.2;
        ctx.fillStyle='rgba(120,190,255,'+(fade*0.32)+')';
        ctx.strokeStyle='rgba(210,240,255,'+(fade*0.8)+')'; ctx.lineWidth=1.8;
        ctx.beginPath(); ctx.moveTo(bx-9,by); ctx.lineTo(bx+lean,by-hh); ctx.lineTo(bx+9,by); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      /* 地面冰裂 */
      ctx.strokeStyle='rgba(180,230,255,'+(fade*0.5)+')'; ctx.lineWidth=2;
      for(let i=0;i<7;i++){
        const a=(i/7)*Math.PI*2;
        strokePath(lightningPath(tx,ty,tx+Math.cos(a)*R*1.1,ty+Math.sin(a)*R*0.3,(ef.seed||1)+i*23,3,0.45));
      }
      /* 漂浮碎晶 + 雪花点 */
      for(let i=0;i<8;i++){
        const ph=(k*0.8+i*0.11)%1;
        const px=tx+(randSeed((ef.seed||1)+i*5)-0.5)*R*1.8;
        const py=ty-R*(0.2+ph*1.6)*grow;
        const sz=(3+randSeed(i+40)*5)*(1-ph*0.4);
        ctx.globalAlpha=fade*(1-ph*0.6);
        ctx.fillStyle='rgba(200,240,255,0.8)';
        ctx.beginPath(); ctx.moveTo(px,py-sz); ctx.lineTo(px+sz*0.6,py); ctx.lineTo(px,py+sz); ctx.lineTo(px-sz*0.6,py); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha=1;
    }
    else if(ef.type === 'waterFx'){
      /* ★★ v66 水灵仙专属水系特效（6招6形态） */
      ctx.save();
      drawWaterFx(ef, k, sc);
      ctx.restore();
    }
    else if(ef.type === 'swordQiBarrage'){
      /* ★v103 参考抖音「剑气特效素材」重做：青白月牙弧刃从中心迸射扩散，
         白心过曝 + 青色柔雾拖尾，10 条交错，其中 1 条曲线穿过敌人。 */
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const lines = ef.lines || [];
      const bx = ef.burstX != null ? ef.burstX : (ef.tx || 0);
      const by = ef.burstY != null ? ef.burstY : (ef.ty || 0);
      const fade = k < 0.60 ? 1 : Math.max(0, 1-(k-0.60)/0.40);
      for(let i=0;i<lines.length;i++){
        const L = lines[i];
        const local = clamp((k-(L.delay||0))/0.42, 0, 1);
        if(local<=0) continue;
        const g = 1-Math.pow(1-local, 3);
        const fa = (local>0.72 ? 1-(local-0.72)/0.28 : 1) * fade;
        if(fa<=0) continue;
        /* 从爆发中心向外生长 */
        const x0=bx+(L.x0-bx)*g, y0=by+(L.y0-by)*g;
        const x1=bx+(L.x1-bx)*g, y1=by+(L.y1-by)*g;
        const cx=bx+(L.cx-bx)*g, cy=by+(L.cy-by)*g;
        const dx=x1-x0, dy=y1-y0, len=Math.hypot(dx,dy)||1;
        const nx=-dy/len, ny=dx/len;
        const th=L.w*(0.5+0.5*g);
        const ba=fa*(L.core?1:0.8);
        /* 外层柔雾青刃：月牙带（起点=终点汇合，中间由控制点撑出厚度） */
        ctx.beginPath();
        ctx.moveTo(x0,y0); ctx.quadraticCurveTo(cx,cy,x1,y1);
        ctx.quadraticCurveTo(cx+nx*th*2, cy+ny*th*2, x0,y0);
        ctx.closePath();
        ctx.globalAlpha=ba*0.34;
        ctx.fillStyle = L.white ? 'rgba(205,238,255,0.95)' : 'rgba(39,222,235,0.95)';
        ctx.shadowBlur=42; ctx.shadowColor = L.white ? '#dff6ff' : '#25e9ff';
        ctx.fill();
        /* 内层白心：更窄的月牙，两端渐隐，模拟视频里的过曝核心 */
        const grad=ctx.createLinearGradient(x0,y0,x1,y1);
        grad.addColorStop(0,'rgba(255,255,255,0)');
        grad.addColorStop(0.28,'rgba(210,250,255,0.85)');
        grad.addColorStop(0.5,'#ffffff');
        grad.addColorStop(0.72,'rgba(210,250,255,0.85)');
        grad.addColorStop(1,'rgba(255,255,255,0)');
        ctx.beginPath();
        ctx.moveTo(x0,y0); ctx.quadraticCurveTo(cx,cy,x1,y1);
        ctx.quadraticCurveTo(cx+nx*th*0.45, cy+ny*th*0.45, x0,y0);
        ctx.closePath();
        ctx.globalAlpha=ba*0.9;
        ctx.shadowBlur=16; ctx.shadowColor='#ffffff';
        ctx.fillStyle=grad; ctx.fill();
      }
      /* 中心过曝白点 + 青色冲击环 */
      ctx.shadowBlur=0;
      if(k<0.55){
        const rr=12+k*105;
        ctx.globalAlpha=(1-k/0.55)*0.72;
        const g2=ctx.createRadialGradient(bx,by,0,bx,by,rr);
        g2.addColorStop(0,'#ffffff'); g2.addColorStop(0.22,'#bff4ff');
        g2.addColorStop(0.6,'rgba(45,220,255,0.45)'); g2.addColorStop(1,'rgba(20,140,190,0)');
        ctx.fillStyle=g2; ctx.beginPath(); ctx.arc(bx,by,rr,0,TAU); ctx.fill();
        ctx.strokeStyle='rgba(180,245,255,0.8)'; ctx.lineWidth=2.5;
        ctx.beginPath(); ctx.arc(bx,by,rr*0.7,0,TAU); ctx.stroke();
      }
      ctx.globalAlpha=1; ctx.restore();
    }
    else if(ef.type === 'basicComboFinisher'){
      /* ★★v105 普攻达次数后的连击终结特效：22 职业 22 种独立形态，全部按职业主色绘制。 */
      ctx.save();
      drawBasicComboFinisher(ctx, ef, k);
      ctx.restore();
    }
    else if(ef.type === '__basicComboFinisherLegacy__'){
      /* 旧版通用月牙环保留作回退参考，不再被调用 */
      ctx.save();
      /* ef.x/ef.y = 目标位置；ef.srcX/srcY = 施法者位置 */
      const px = ef.x != null ? ef.x : 0, py = ef.y != null ? ef.y : 0;
      const cx0 = ef.srcX != null ? ef.srcX : px, cy0 = ef.srcY != null ? ef.srcY : py;
      const col = ef.color || '#ffffff';
      const cy = py - 56;
      /* 主色提亮版：深背景上保持本色又看得清 */
      const n = parseInt(col.slice(1),16), cr=(n>>16)&255, cg=(n>>8)&255, cb=n&255;
      const bright = 'rgb('+Math.round(cr+(255-cr)*0.35)+','+Math.round(cg+(255-cg)*0.35)+','+Math.round(cb+(255-cb)*0.35)+')';
      const grow = Math.min(1, k/0.25), fade = k<0.62 ? 1 : Math.max(0, 1-(k-0.62)/0.38);
      const ease = 1-Math.pow(1-grow,3);
      const R = (ef.r||150) * 0.72 * (0.35+0.65*ease);
      ctx.globalCompositeOperation = 'lighter';
      /* 起手：从施法者到目标的一道细光轨（前30%快速掠过） */
      if(k < 0.32 && cx0 != null){
        ctx.globalAlpha = (1-k/0.32)*0.7;
        ctx.strokeStyle = bright; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx0, cy0-70); ctx.lineTo(px, cy); ctx.stroke();
      }
      /* ★v105 弧口必须朝向攻击者一侧，不能画在敌人身后。
         dir = 施法者朝向(facing)：向右打(dir=1)→弧开在目标左侧(角度PI)；向左打反之。
         弧心也向攻击者一侧偏移，整个月牙落在目标「前方」。 */
      const dir = ef.facing || ((cx0 < px) ? 1 : -1);
      const baseA = dir > 0 ? Math.PI : 0;
      const arcX = px - dir * R * 0.32;
      ctx.lineCap = 'round';
      const spin = k*1.8;
      ctx.globalAlpha = fade*0.32; ctx.strokeStyle = col; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.arc(arcX, cy, R, baseA+spin-1.15, baseA+spin+1.15); ctx.stroke();
      ctx.globalAlpha = fade*0.9; ctx.strokeStyle = bright; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(arcX, cy, R*0.92, baseA+spin-1.05, baseA+spin+1.05); ctx.stroke();
      /* 反向细弧：形成交错的月牙，增加层次但不堆粒子 */
      ctx.globalAlpha = fade*0.55; ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(arcX, cy, R*0.68, baseA-spin-1.35, baseA-spin+0.75); ctx.stroke();
      /* 中心小亮点：落在目标身上（命中点），半径小不覆盖角色 */
      const coreR = Math.min(30, 10+k*22);
      const g = ctx.createRadialGradient(px,cy,0,px,cy,coreR);
      g.addColorStop(0,'rgba(255,255,255,'+(fade*0.7)+')');
      g.addColorStop(0.35,col); g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.globalAlpha = 1; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px,cy,coreR,0,TAU); ctx.fill();
      ctx.restore();
    }
    else if(ef.type === 'fxSprite'){
      /* ★★ v69 通用AI美术素材特效：其它职业技能的帧图片，统一走这里 */
      ctx.save();
      drawFxSprite(ef, k);
      ctx.restore();
    }
    else if(ef.type === 'hoopsSnack'){
      /* ★ 篮球终结者4技能：角色面前、手中篮球上方的鸡腿道具；干净抠图、小尺寸、咀嚼上下浮动，普通混合不发白 */
      const owner = ef.owner;
      if(owner && !owner.dead){
        const leg = (typeof FX_IMAGES!=='undefined') && FX_IMAGES.hoopsLeg;
        const dir = ef.facing||1;
        /* 与手中篮球同一手位对齐，鸡腿悬在篮球正上方，不被圆盘盖住、不遮身体 */
        const hpos = (typeof hoopsBallHandPos==='function') ? hoopsBallHandPos(owner) : null;
        const sx = hpos ? hpos.x : owner.x + dir*69;
        const bob = Math.sin((G.t||0)*10)*2;
        const sy = (hpos ? hpos.y : owner.y - 87) - 31 + bob;
        const size = ef.size||26;
        const alpha = Math.max(0, Math.min(1, Math.min(1,k/0.18) * Math.min(1,(1-k)/0.2)));
        ctx.save();
        ctx.globalAlpha = alpha;
        if(leg && leg.ok && leg.naturalWidth){
          const aspect = leg.naturalHeight/leg.naturalWidth;
          const iw = size, ih = size*aspect;
          if(dir<0){ ctx.translate(sx,sy); ctx.scale(-1,1); ctx.translate(-sx,-sy); }
          ctx.drawImage(leg, sx-iw/2, sy-ih/2, iw, ih);
        } else {
          ctx.fillStyle='#e8943a';
          ctx.beginPath(); ctx.ellipse(sx,sy,size/2,size/2.4,0,0,TAU); ctx.fill();
        }
        ctx.restore();
      }
    }
    else if(ef.type === 'diceRoll'){
      /* ★ 骰子：头顶上方高处的白瓷骰子高速自旋；转动中只快速翻面、半透明看不清点数，
         最后落定（k≥0.85）才锁定并点亮最终点数，保留悬念。 */
      const owner = ef.owner;
      const cx = owner ? owner.x : ef.x;
      const cy = (owner ? owner.y : ef.y) - 222;
      const fade = Math.min(1, Math.min(k, (1 - k) * 3 + 0.2));
      const grow = Math.min(1, k * 3 + 0.3);
      const s = 72 * grow;
      const settled = k >= 0.85;
      /* 转动中按时间快速翻到随机面，落定后回正不再旋转 */
      const rollFace = 1 + (Math.floor((ef.t || 0) / 0.09) % 6);
      const pt = settled ? (ef.point || 5) : rollFace;
      const rot = settled ? 0 : k * TAU * 2.5;
      ctx.save();
      ctx.globalAlpha = Math.min(1, fade * 1.2);
      /* 淡紫氛围光收敛，让实体骰子成为主视觉 */
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 1.1);
      g.addColorStop(0, 'rgba(201,168,255,0.20)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, s * 1.1, 0, TAU); ctx.fill();
      ctx.translate(cx, cy); ctx.rotate(rot);
      const R = s/2, rr = s*0.16;
      /* 骰子投影：偏移实心暗块，制造离地与厚度 */
      ctx.fillStyle = 'rgba(60,36,96,0.55)';
      ctx.beginPath(); ctx.roundRect(-R+5, -R+7, s, s, rr); ctx.fill();
      /* 侧面厚度：底部一条深色带 */
      ctx.fillStyle = '#c9b8e2';
      ctx.beginPath(); ctx.roundRect(-R, -R+5, s, s, rr); ctx.fill();
      /* 正面瓷面：上亮下暗的渐变 */
      const face = ctx.createLinearGradient(-R, -R, R, R);
      face.addColorStop(0, '#ffffff');
      face.addColorStop(0.55, '#f6f2fc');
      face.addColorStop(1, '#e2d6f2');
      ctx.fillStyle = face;
      ctx.strokeStyle = '#6d4a9c'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.roundRect(-R, -R, s, s, rr); ctx.fill(); ctx.stroke();
      /* 顶部高光：强化瓷面反光 */
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.roundRect(-R+6, -R+5, s-12, s*0.20, rr*0.6); ctx.fill();
      const o = s * 0.22;
      let dots;
      if(pt === 1) dots = [[0,0]];
      else if(pt === 2) dots = [[-o,-o],[o,o]];
      else if(pt === 3) dots = [[-o,-o],[0,0],[o,o]];
      else if(pt === 4) dots = [[-o,-o],[o,-o],[-o,o],[o,o]];
      else if(pt === 5) dots = [[-o,-o],[o,-o],[0,0],[-o,o],[o,o]];
      else dots = [[-o,-o],[-o,0],[-o,o],[o,-o],[o,0],[o,o]];
      /* 转动中点数略淡但仍为实心，落定后全亮；凹点高光增强立体 */
      if(!settled) ctx.globalAlpha = Math.min(1, fade * 1.2 * 0.88);
      for(const q of dots){
        ctx.fillStyle = '#4b2f7a';
        ctx.beginPath(); ctx.arc(q[0], q[1], s*0.082, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath(); ctx.arc(q[0]-s*0.02, q[1]-s*0.02, s*0.025, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    else if(ef.type === 'vine'){
      /* 藤蔓：从地面向上生长，带叶片 */
      ctx.globalCompositeOperation = 'lighter';
      const grow = Math.min(1, k * 4.2);
      const vh = (ef.h || 140) * grow;
      const vn = ef.n || 3;
      ctx.lineCap = 'round';
      for(let v = 0; v < vn; v++){
        const bx = ef.x + (v - (vn - 1) / 2) * 18;
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.strokeStyle = ef.color || '#7ed957';
        ctx.lineWidth = Math.max(1.5, (1 - k) * 10);
        ctx.beginPath(); ctx.moveTo(bx, ef.y);
        for(let i = 1; i <= 7; i++){
          const yy = ef.y - vh * (i / 7);
          const xx = bx + Math.sin(i * 1.25 + k * 5 + v * 1.9) * 15 * (i / 7);
          ctx.lineTo(xx, yy);
        }
        ctx.stroke();
        ctx.fillStyle = ef.color2 || '#b6ff8a';
        for(let i = 2; i <= 5; i++){
          const yy = ef.y - vh * (i / 6);
          const xx = bx + Math.sin(i * 1.25 + k * 5 + v * 1.9) * 15 * (i / 6);
          ctx.beginPath();
          ctx.ellipse(xx + (i % 2 ? 9 : -9), yy, 10 * (1 - k * 0.35), 4.2, i % 2 ? -0.6 : 0.6, 0, TAU);
          ctx.fill();
        }
      }
    }
    else if(ef.type === 'talisman'){
      /* 符纸：黄纸红字，带旋转飘落 */
      const n = ef.n || 1;
      for(let i = 0; i < n; i++){
        const ang = (ef.rot || 0) + i * 2.1 + k * 6;
        const rad = (ef.r || 30) * (1 - k * 0.3);
        const tx = ef.x + Math.cos(ang) * rad;
        const ty = ef.y - 40 + Math.sin(ang) * rad * 0.6 - (ef.rise || 0) * k;
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(Math.sin(k * 6 + i) * 0.5);
        ctx.globalAlpha = (1 - k) * 0.95;
        ctx.fillStyle = ef.color || '#ffe066';
        ctx.fillRect(-7, -13, 14, 26);
        ctx.strokeStyle = '#c0392b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -8); ctx.lineTo(0, 8);
        ctx.moveTo(-3.5, -4); ctx.lineTo(3.5, -4);
        ctx.moveTo(-3.5, 1); ctx.lineTo(3.5, 1);
        ctx.moveTo(-3, 5.5); ctx.lineTo(3, 5.5);
        ctx.stroke();
        ctx.restore();
      }
    }
    else if(ef.type === 'cauldron'){
      /* 巨鼎：青铜三足，内部丹火 */
      const s = (ef.scale || 1) * (0.6 + k * 0.55);
      ctx.save();
      ctx.translate(ef.x, ef.y - 40 * s);
      ctx.scale(s, s);
      ctx.globalAlpha = (1 - k * 0.8) * 0.95;
      const cg = ctx.createLinearGradient(0, -40, 0, 50);
      cg.addColorStop(0, '#8a6a3a'); cg.addColorStop(0.5, '#5a4222'); cg.addColorStop(1, '#2e2010');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(-46, -26);
      ctx.lineTo(46, -26);
      ctx.quadraticCurveTo(40, 30, 22, 44);
      ctx.lineTo(-22, 44);
      ctx.quadraticCurveTo(-40, 30, -46, -26);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d8b050'; ctx.lineWidth = 3; ctx.stroke();
      /* 鼎口 */
      ctx.fillStyle = '#3a2a12';
      ctx.beginPath(); ctx.ellipse(0, -26, 47, 10, 0, 0, TAU); ctx.fill();
      /* 三足 */
      ctx.fillStyle = '#3a2a12';
      ctx.fillRect(-28, 42, 8, 16); ctx.fillRect(20, 42, 8, 16); ctx.fillRect(-4, 42, 8, 18);
      /* 内部丹火 */
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(0, -10, 2, 0, -10, 42);
      fg.addColorStop(0, '#fff6c8'); fg.addColorStop(0.4, ef.color || '#ff7a4a'); fg.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(0, -14, 36, 0, TAU); ctx.fill();
      ctx.restore();
    }
    else if(ef.type === 'axeWave'){
      /* 斧气：半月形冲击波，朝 facing 方向扩散 */
      ctx.save();
      ctx.translate(ef.x, ef.y - 60 * sc);
      ctx.scale(ef.facing || 1, 1);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - k) * 0.9;
      const rr = (ef.r || 120) * (0.35 + k);
      ctx.strokeStyle = ef.color || '#ffb04a';
      ctx.lineWidth = 28 * (1 - k * 0.6);
      ctx.beginPath(); ctx.arc(0, 0, rr, -1.15, 1.15); ctx.stroke();
      ctx.strokeStyle = '#fff2d0';
      ctx.lineWidth = 9 * (1 - k * 0.6);
      ctx.beginPath(); ctx.arc(0, 0, rr, -1.0, 1.0); ctx.stroke();
      ctx.restore();
    }
    else if(ef.type === 'poisonCloud'){
      /* 毒雾：多层绿色半透明云团，缓慢上升扩散
         ★ v54：预渲染烟团精灵，3 张代替原来 7 个逐帧径向渐变（每帧省 7 次渐变创建） */
      ctx.globalCompositeOperation = 'lighter';
      const pc = ef.color || '#7ed957';
      const puff = _sprPuff(pc);
      const rad0 = (ef.r || 70);
      const grow = (0.45 + k * 0.9);
      const al = (1 - k) * 0.95;
      const lift = -34 - k * 46;
      /* 小雾团只铺 2 张、整体尺寸收一点：软光栅下“画得越大越贵”，
         原来 3 张 1.9 倍半径会吃掉更多填充率，观感却没差多少 */
      const big = rad0 >= 78;
      const spots = big
        ? [[0, 0, 1.0], [0.75, -0.30, 0.72], [-0.62, 0.26, 0.62]]
        : [[0, 0, 0.95], [0.55, -0.22, 0.60]];
      const nSp = spots.length;
      for(let i = 0; i < nSp; i++){
        const sp = spots[i];
        const rad = rad0 * grow * sp[2] * 1.55;
        const cx0 = ef.x + Math.cos(k * 1.2 + i * 2.1) * rad0 * 0.42 * sp[0] + sp[0] * rad0 * 0.3;
        const cy0 = ef.y + lift + sp[1] * rad0 * 0.5;
        ctx.globalAlpha = al * (i === 0 ? 0.95 : 0.55);
        ctx.drawImage(puff, cx0 - rad / 2, cy0 - rad / 2, rad, rad);
      }
      ctx.globalAlpha = 1;
    }
    /* ★ 新增：地面窜出的岩石尖刺（撼山者 / 山石系通用） */
    else if(ef.type === 'rockSpike'){
      const n = ef.n || 5;
      const dir = ef.facing || 1;
      const reach = ef.reach || 220;
      for(let i = 0; i < n; i++){
        /* 沿 facing 方向依次窜出，形成推进的裂地波 */
        const t0 = clamp(k * (n + 2) - i * 0.9, 0, 1);
        if(t0 <= 0) continue;
        const grow = t0 < 0.35 ? (t0 / 0.35) : 1;
        const fallK = t0 > 0.72 ? (t0 - 0.72) / 0.28 : 0;
        const hgt = (ef.h || 76) * (0.55 + (i % 3) * 0.22) * grow * (1 - fallK * 0.55);
        const sx = ef.x + dir * (reach / n) * i;
        const sw = (ef.w || 22) * (0.7 + (i % 2) * 0.4);
        ctx.save();
        ctx.globalAlpha = 1 - fallK * 0.9;
        /* 石刺主体 */
        ctx.beginPath();
        ctx.moveTo(sx - sw, ef.y + 4);
        ctx.lineTo(sx - sw * 0.28, ef.y - hgt);
        ctx.lineTo(sx + sw * 0.10, ef.y - hgt * 1.12);
        ctx.lineTo(sx + sw * 0.95, ef.y - hgt * 0.42);
        ctx.lineTo(sx + sw, ef.y + 4);
        ctx.closePath();
        const rg = ctx.createLinearGradient(sx - sw, ef.y - hgt, sx + sw, ef.y);
        rg.addColorStop(0, ef.color || '#c9a06a');
        rg.addColorStop(0.5, '#6a5030');
        rg.addColorStop(1, '#2e2418');
        ctx.fillStyle = rg; ctx.fill();
        ctx.strokeStyle = hexA(ef.color || '#ffb04a', 0.75); ctx.lineWidth = 2; ctx.stroke();
        /* 顶端碎裂高光 */
        if(grow > 0.9 && fallK < 0.3){
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = hexA(ef.color || '#ffb04a', 0.5 * (1 - fallK));
          ctx.beginPath();
          ctx.moveTo(sx - sw * 0.28, ef.y - hgt);
          ctx.lineTo(sx + sw * 0.10, ef.y - hgt * 1.12);
          ctx.lineTo(sx + sw * 0.5, ef.y - hgt * 0.62);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
    }
    /* ★ 新增：贴地推进的冲击波（尘环 + 碎裂纹） */
    else if(ef.type === 'shockWave'){
      const dir = ef.facing || 1;
      const reach = (ef.r || 240) * (0.15 + k * 0.95);
      ctx.save();
      ctx.translate(ef.x, ef.y + 2);
      ctx.scale(dir, 1);
      /* 尘浪 */
      for(let i = 0; i < 3; i++){
        const rr = reach * (1 - i * 0.16);
        ctx.globalAlpha = (1 - k) * (0.55 - i * 0.13);
        ctx.fillStyle = ef.color || '#ffb04a';
        ctx.beginPath();
        ctx.ellipse(0, 0, rr, rr * 0.30, 0, Math.PI * 0.06, Math.PI * 1.94);
        ctx.fill();
      }
      /* 前缘亮线 */
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - k) * 0.85;
      ctx.strokeStyle = '#fff2d0';
      ctx.lineWidth = 4 * (1 - k * 0.5) + 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, reach, reach * 0.30, 0, Math.PI * 0.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.restore();
    }
    /* ★ 新增：火星爆裂（带火花拖尾的放射爆点，通用"炸裂"底子） */
    else if(ef.type === 'emberBurst'){
      /* ★ v54：射线改成预渲染拖尾精灵，中心改用光斑精灵 —— 每帧不再创建 n+1 个渐变 */
      const n = ef.n || 16;
      const rr = (ef.r || 120) * (0.2 + k * 1.05);
      const col = ef.color || '#ffb04a';
      ctx.save();
      ctx.translate(ef.x, ef.y);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - k) * 0.95;
      const core = _sprGlow(col);
      const cs = rr * 1.15;
      ctx.drawImage(core, -cs / 2, -cs / 2, cs, cs);
      const streak = _sprStreak(col);
      ctx.globalAlpha = (1 - k) * 0.9;
      for(let i = 0; i < n; i++){
        const a = (i / n) * TAU + (ef.rot || 0);
        const wob = Math.sin(k * 9 + i * 1.7) * 0.16;
        const r1 = rr * (0.55 + (i % 4) * 0.16);
        const r0 = r1 * 0.28;
        const len = r1 - r0;
        ctx.save();
        ctx.rotate(a + wob);
        ctx.drawImage(streak, r0 * 1.0, -(2.2 + (1 - k) * 2.4) * 0.5 - 1.2, len, 2.2 + (1 - k) * 2.4);
        ctx.restore();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    /* ★ 新增：毒蛛群 —— 自地底爬出成群毒蛛，扑向目标（炼药师·千蛛万毒手） */
    else if(ef.type === 'spiderSwarm'){
      /* ★ v54：毒蛛改成预渲染精灵（原来每只每帧 8 条腿 stroke + 1 个径向渐变） */
      const n = ef.n || 6;
      const dir = ef.facing || 1;
      const reach = ef.reach || 260;
      const spr = _sprSpider(ef.color || '#b388ff', ef.color2 || '#7ed957');
      for(let i = 0; i < n; i++){
        const t0 = clamp(k * (n + 2) - i * 0.8, 0, 1);
        if(t0 <= 0) continue;
        const sx = ef.x + dir * (reach / n) * i + Math.sin(i * 2.1) * 18;
        const sy = ef.y - 8 - Math.abs(Math.sin(t0 * Math.PI * 3)) * 16;
        const sz = (ef.size || 16) * (0.6 + (i % 3) * 0.22) * t0;
        const kk = sz / 16;
        ctx.globalAlpha = (1 - k) * 0.9 * t0;
        ctx.drawImage(spr, sx - 32 * kk, sy - 22 * kk, 64 * kk, 60 * kk);
      }
      ctx.globalAlpha = 1;
    }
    /* ★ 新增：火龙柱 —— 火焰长龙绕柱盘旋升腾（丹道师·九龙神火罩） */
    else if(ef.type === 'flameDragon'){
      const segs = ef.n || 22;
      const H = ef.h || 460;
      const R = ef.r || 70;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const phase = ef.t * (ef.speed || 3.2) + (ef.rot || 0);
      for(let i = 0; i < segs; i++){
        const f = i / segs;
        const grow = clamp(k * 2.4 - f * 0.9, 0, 1);
        if(grow <= 0) continue;
        const a = phase + f * TAU * (ef.turns || 2.4);
        const rr = R * (0.45 + f * 0.75);
        const dx = ef.x + Math.cos(a) * rr;
        const dy = ef.y - H * f * grow;
        const sz = (ef.size || 26) * (1.25 - f * 0.7) * grow;
        const al = (1 - k) * (0.9 - f * 0.5);
        ctx.globalAlpha = al;
        const g = ctx.createRadialGradient(dx, dy, 1, dx, dy, sz);
        g.addColorStop(0, '#fff6c8');
        g.addColorStop(0.35, ef.color || '#ff5a2a');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(dx, dy, sz, 0, TAU); ctx.fill();
        /* 龙须 */
        if(i % 3 === 0){
          ctx.globalAlpha = al * 0.6;
          ctx.strokeStyle = ef.color2 || '#ffd166'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(dx, dy);
          ctx.lineTo(dx + Math.cos(a + 1.6) * sz * 1.8, dy + Math.sin(a + 1.6) * sz * 1.2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    /* ★ 新增：陨石坠落 —— 燃烧巨石自天砸下（撼山者·力劈华山 / 盘古开天） */
    else if(ef.type === 'meteorFall'){
      const n = ef.n || 5;
      for(let i = 0; i < n; i++){
        const t0 = clamp(k * (n + 1.5) - i * 0.85, 0, 1);
        if(t0 <= 0) continue;
        const mx = ef.x + (i - (n - 1) / 2) * (ef.gap || 92);
        const fall = t0 * t0;
        const my = ef.y - (ef.from || 620) * (1 - fall);
        const sz = (ef.size || 30) * (0.6 + (i % 3) * 0.25);
        ctx.save();
        /* 拖尾 */
        ctx.globalCompositeOperation = 'lighter';
        const tg = ctx.createLinearGradient(mx, my - 190, mx, my);
        tg.addColorStop(0, 'rgba(255,180,80,0)');
        tg.addColorStop(1, hexA(ef.color || '#ffb04a', 0.75));
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(mx - sz * 0.7, my - 190);
        ctx.lineTo(mx + sz * 0.7, my - 190);
        ctx.lineTo(mx + sz * 0.16, my);
        ctx.lineTo(mx - sz * 0.16, my);
        ctx.closePath(); ctx.fill();
        /* 石体 */
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1 - k * 0.2;
        ctx.fillStyle = '#4a3524';
        ctx.beginPath();
        ctx.moveTo(mx - sz, my - sz * 0.35);
        ctx.lineTo(mx - sz * 0.55, my - sz);
        ctx.lineTo(mx + sz * 0.5, my - sz * 0.8);
        ctx.lineTo(mx + sz, my - sz * 0.2);
        ctx.lineTo(mx + sz * 0.45, my + sz * 0.7);
        ctx.lineTo(mx - sz * 0.6, my + sz * 0.55);
        ctx.closePath(); ctx.fill();
        /* 燃烧边缘 */
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = ef.color2 || '#ffd08a'; ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
    }
    /* ★ 新增：符阵 —— 地面旋转的双层符文圆环（符咒师专属） */
    else if(ef.type === 'runeCircle'){
      ctx.save();
      ctx.translate(ef.x, ef.y + 2);
      ctx.globalCompositeOperation = 'lighter';
      const R = (ef.r || 200) * (0.55 + k * 0.45);
      const rot = ef.t * (ef.speed || 1.8) + (ef.rot || 0);
      ctx.globalAlpha = (1 - k * 0.75) * 0.9;
      ctx.strokeStyle = ef.color || '#ffe066';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, R, R * 0.34, 0, 0, TAU); ctx.stroke();
      ctx.lineWidth = 2; ctx.globalAlpha *= 0.7;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 0.78, R * 0.26, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, R * 0.42, R * 0.14, 0, 0, TAU); ctx.stroke();
      /* 辐条符文 */
      const spokes = ef.n || 8;
      for(let i = 0; i < spokes; i++){
        const a = rot + i / spokes * TAU;
        const cxp = Math.cos(a) * R, cyp = Math.sin(a) * R * 0.34;
        ctx.globalAlpha = (1 - k * 0.6) * 0.85;
        ctx.fillStyle = ef.color2 || '#fff6b0';
        const gs = 7 + Math.sin(ef.t * 5 + i) * 2;
        ctx.beginPath(); ctx.ellipse(cxp, cyp, gs, gs * 0.55, a, 0, TAU); ctx.fill();
        ctx.globalAlpha *= 0.55;
        ctx.strokeStyle = ef.color || '#ffe066'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cxp * 0.45, cyp * 0.45); ctx.lineTo(cxp * 0.95, cyp * 0.95); ctx.stroke();
      }
      ctx.restore();
    }
    /* ★ 新增：丹丸环绕 —— 数枚发光丹丸沿椭圆轨道环绕（丹道师金丹 / 炼药师毒丹） */
    else if(ef.type === 'pillOrbit'){
      const n = ef.n || 7;
      const R = (ef.r || 110) * (0.5 + k * 0.5);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      /* ★ v54：每颗金丹改成一张预渲染光斑（原来是每颗一个径向渐变 + 一条描边） */
      const rot = ef.t * (ef.speed || 2.6);
      const glow = _sprGlow(ef.color || '#ffd166');
      const trail = _sprStreak(ef.color2 || '#fff6c8');
      for(let i = 0; i < n; i++){
        const a = rot + i / n * TAU;
        const px = ef.x + Math.cos(a) * R;
        const py = ef.y - (ef.h || 70) + Math.sin(a) * R * 0.42;
        const sz = (ef.size || 13) * (0.8 + 0.2 * Math.sin(ef.t * 6 + i));
        ctx.globalAlpha = (1 - k) * 0.30;
        const tx = ef.x + Math.cos(a - 0.4) * R;
        const ty = ef.y - (ef.h || 70) + Math.sin(a - 0.4) * R * 0.42;
        const dx = px - tx, dy = py - ty;
        const dl = Math.hypot(dx, dy) || 1;
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(Math.atan2(dy, dx));
        ctx.drawImage(trail, 0, -2, dl, 4);
        ctx.restore();
        ctx.globalAlpha = (1 - k) * 0.95;
        const ds = sz * 3.2;
        ctx.drawImage(glow, px - ds / 2, py - ds / 2, ds, ds);
      }
      ctx.restore();
    }
    else if(ef.type === 'ghostHand'){
      /* 鬼手：自地底伸出的灰白爪，依次冒出 */
      const n = ef.n || 5;
      for(let i = 0; i < n; i++){
        const t0 = clamp(k * n - i, 0, 1);
        if(t0 <= 0) continue;
        const hx = ef.x + (i - (n - 1) / 2) * (ef.gap || 52);
        const rise = 70 * t0;
        ctx.save();
        ctx.translate(hx, ef.y);
        ctx.globalAlpha = (1 - k) * 0.85 * t0;
        ctx.strokeStyle = ef.color || '#cdd8e8';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        /* 手臂 */
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(6, -rise * 0.55, 0, -rise);
        ctx.stroke();
        /* 五指 */
        ctx.lineWidth = 4;
        for(let f = -2; f <= 2; f++){
          ctx.beginPath();
          ctx.moveTo(0, -rise);
          ctx.quadraticCurveTo(f * 7, -rise - 14, f * 9, -rise - 22);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    else if(ef.type === 'skullRing'){
      /* ★v169 森罗鬼杖：环绕目标的骷髅鬼卒，纯Canvas几何绘制的骷髅头，不依赖任何图片。
         灰白颅骨 + 黑色眼窝 + 下颌齿列 + 幽绿鬼火，沿椭圆轨道公转并轻微浮动。 */
      ctx.globalCompositeOperation = 'source-over';
      const n = Math.max(1, Math.min(8, ef.n || 4));
      const R = ef.r || 70;
      const spin = (ef.spin || 1) * k * (ef.turns || 2) * Math.PI * 2;
      const a = k < 0.12 ? k/0.12 : (k > 0.82 ? (1-k)/0.18 : 1);
      ctx.globalAlpha = clamp(a, 0, 1) * 0.94;
      const bone = ef.color || '#dff5e8', fire = ef.color2 || '#39d9a0';
      for(let i=0;i<n;i++){
        const ang = spin + i*(Math.PI*2/n);
        const sx = ef.x + Math.cos(ang)*R;
        const sy = ef.y - 54*sc + Math.sin(ang)*R*0.42 + Math.sin(k*10+i)*3;
        const s = (0.86 + 0.10*Math.sin(ang*2)) * sc;
        ctx.save();
        ctx.translate(sx, sy); ctx.scale(s, s);
        /* 幽绿鬼火背光 */
        ctx.fillStyle = fire; ctx.globalAlpha = clamp(a,0,1)*0.32;
        ctx.beginPath(); ctx.arc(0, -2, 20, 0, TAU); ctx.fill();
        ctx.globalAlpha = clamp(a,0,1)*0.94;
        /* 颅骨 */
        ctx.fillStyle = bone;
        ctx.beginPath();
        ctx.moveTo(-12, 3);
        ctx.quadraticCurveTo(-14, -12, -2, -14);
        ctx.quadraticCurveTo(12, -15, 13, -2);
        ctx.quadraticCurveTo(14, 4, 9, 7);
        ctx.lineTo(8, 12); ctx.lineTo(-8, 12); ctx.lineTo(-9, 7);
        ctx.quadraticCurveTo(-13, 5, -12, 3);
        ctx.closePath(); ctx.fill();
        /* 眼窝（幽绿点火） */
        ctx.fillStyle = '#0a1410';
        ctx.beginPath(); ctx.ellipse(-5, -3, 3.6, 4.2, 0.2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(5.5, -3, 3.6, 4.2, -0.2, 0, TAU); ctx.fill();
        ctx.fillStyle = fire;
        ctx.beginPath(); ctx.arc(-5, -3, 1.5, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(5.5, -3, 1.5, 0, TAU); ctx.fill();
        /* 鼻腔 + 齿列 */
        ctx.fillStyle = '#0a1410';
        ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-2, 6); ctx.lineTo(2, 6); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#0a1410'; ctx.lineWidth = 1;
        for(let t=-1;t<=1;t++){ ctx.beginPath(); ctx.moveTo(t*4, 9); ctx.lineTo(t*4, 12); ctx.stroke(); }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    else if(ef.type === 'giantSkull'){
      /* ★v172 森罗鬼杖 6技能：超级大骷髅头罩住敌方角色，大嘴开合像要吞掉敌人 */
      ctx.globalCompositeOperation = 'source-over';
      const a2 = k < 0.12 ? k/0.12 : (k > 0.80 ? Math.max(0, (1-k)/0.20) : 1);
      const gAlpha = clamp(a2, 0, 1);
      const sc0 = depthScale(ef.y) || 1;
      const grow = 0.55 + 0.45 * Math.min(1, k*5);          /* 迅速涨大罩住目标 */
      const gs = 5.0 * sc0 * grow;                          /* 约为普通颅骨的5倍，足以包住整个人物 */
      const bite = Math.abs(Math.sin(k * Math.PI * 7));     /* 大嘴开合咀嚼 */
      const cx2 = ef.x, cy2 = ef.y - 88 * sc0 - Math.sin(k*Math.PI)*10;
      const bone = ef.color || '#dff5e8', fire = ef.color2 || '#39d9a0';
      /* 幽绿鬼火背光 */
      ctx.save();
      ctx.globalAlpha = gAlpha * 0.30;
      ctx.fillStyle = fire;
      ctx.beginPath(); ctx.arc(cx2, cy2, 86 * sc0 * grow, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(cx2, cy2);
      ctx.rotate(Math.sin(k * Math.PI * 4) * 0.06);          /* 轻微歪头撕咬感 */
      ctx.scale(gs, gs);
      ctx.globalAlpha = gAlpha * 0.97;
      /* ---- 口腔内部（黑色巨口，位于身体中间） ---- */
      ctx.fillStyle = '#07120e';
      ctx.beginPath();
      ctx.ellipse(0, 6 + bite * 2, 12.5, 6 + bite * 3.2, 0, 0, TAU);
      ctx.fill();
      /* ---- 上颌 + 颅骨（随咬合上下移动） ---- */
      ctx.save();
      ctx.translate(0, -bite * 1.6);
      ctx.fillStyle = bone;
      ctx.beginPath();
      ctx.moveTo(-12, 3);
      ctx.quadraticCurveTo(-14, -12, -2, -14);
      ctx.quadraticCurveTo(12, -15, 13, -2);
      ctx.quadraticCurveTo(14, 3, 9.5, 5.5);
      ctx.lineTo(8.5, 7.5); ctx.lineTo(-8.5, 7.5); ctx.lineTo(-9.5, 5.5);
      ctx.quadraticCurveTo(-13, 5, -12, 3);
      ctx.closePath(); ctx.fill();
      /* 眼窝 + 幽绿点火 */
      ctx.fillStyle = '#0a1410';
      ctx.beginPath(); ctx.ellipse(-5, -3.5, 3.8, 4.4, 0.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(5.5, -3.5, 3.8, 4.4, -0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = fire;
      ctx.beginPath(); ctx.arc(-5, -3.5, 1.7, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(5.5, -3.5, 1.7, 0, TAU); ctx.fill();
      /* 鼻腔 */
      ctx.fillStyle = '#0a1410';
      ctx.beginPath(); ctx.moveTo(0, 0.6); ctx.lineTo(-2.2, 4.4); ctx.lineTo(2.2, 4.4); ctx.closePath(); ctx.fill();
      /* 上排尖牙（从颌缘向下咬） */
      ctx.fillStyle = '#f6fff9';
      for(let t=-2; t<=2; t++){
        const tx = t * 3.6;
        ctx.beginPath(); ctx.moveTo(tx - 1.5, 7.3); ctx.lineTo(tx + 1.5, 7.3); ctx.lineTo(tx, 10.4); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      /* ---- 下颌（随咬合张合） ---- */
      ctx.save();
      ctx.translate(0, bite * 4.8 + 6.8);
      ctx.fillStyle = bone;
      ctx.beginPath();
      ctx.moveTo(-9.5, 0.2);
      ctx.quadraticCurveTo(-10.5, 5.2, -4, 6.4);
      ctx.lineTo(4, 6.4);
      ctx.quadraticCurveTo(10.5, 5.2, 9.5, 0.2);
      ctx.lineTo(-9.5, 0.2);
      ctx.closePath(); ctx.fill();
      /* 下排尖牙（从下颌向上咬） */
      ctx.fillStyle = '#f6fff9';
      for(let t=-2; t<=2; t++){
        const tx = t * 3.6;
        ctx.beginPath(); ctx.moveTo(tx - 1.5, 0.4); ctx.lineTo(tx + 1.5, 0.4); ctx.lineTo(tx, -2.8); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    else if(ef.type === 'hitRing'){
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = (1-k)*0.5;
      ctx.strokeStyle = ef.color; ctx.lineWidth = Math.max(1.5, 5*(1-k));
      ctx.beginPath(); ctx.ellipse(ef.x, ef.y, ef.r*(0.5+k), ef.r*0.4*(0.5+k), 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    else if(ef.type === 'explosion'){
      ctx.globalCompositeOperation = 'source-over';
      /* 爆炸冲击：原来每帧两个径向渐变 + 加法发光 + 纯白内核，一屏十几个就爆白且疯狂掉帧。
         现在改成单层渐变 + 细冲击环，视觉是「气浪炸开」，不再是一片白光。 */
      const r = ef.r*(0.15+k*0.95);
      const g = ctx.createRadialGradient(ef.x,ef.y-30*sc, r*0.12, ef.x,ef.y-30*sc, r*0.8);
      g.addColorStop(0, ef.color);
      g.addColorStop(0.62, ef.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = (1-k*0.8)*0.5;
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ef.x,ef.y-30*sc,r*0.8,0,TAU); ctx.fill();
      ctx.globalAlpha = (1-k)*0.4;
      ctx.strokeStyle = ef.color; ctx.lineWidth = Math.max(2, 6*(1-k));
      ctx.beginPath(); ctx.arc(ef.x,ef.y-30*sc,r*0.85,0,TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    else if(ef.type === 'lotusBurst'){
      /* ★ v54：七色莲整体预渲染，旋转/缩放一次 drawImage（原来 7 个花瓣各建 1 个径向渐变 + 中心 1 个） */
      ctx.globalCompositeOperation = 'lighter';
      const colors = ef.colors || ['#3366ff','#ff3300','#33cc33','#ffcc00','#cc33ff','#ff6600','#00ccff'];
      const baseR = ef.r * (0.3 + k * 0.7);
      const spr = _sprLotus(colors);
      const sz = baseR * 2.3;
      ctx.save();
      ctx.translate(ef.x, ef.y);
      ctx.rotate(ef.t * (ef.rotateSpeed || 8) * 0.15);
      ctx.globalAlpha = (1 - k * 0.5) * 0.85;
      ctx.scale(1, 0.72);
      ctx.drawImage(spr, -sz/2, -sz/2, sz, sz);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    else if(ef.type === 'bladeArray'){
      ctx.globalAlpha = 0.6*(1-k*0.5);
      ctx.strokeStyle = '#ff8a4a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(ef.x, ef.y, 100, 45, 0, 0, TAU); ctx.stroke();
    }
    else if(ef.type === 'levelup'){
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1-k)*0.8;
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 8*(1-k);
      ctx.beginPath(); ctx.ellipse(ef.x, ef.y, 50+k*200, 20+k*80, 0, 0, TAU); ctx.stroke();
    }
    else if(ef.type === 'stormAura'){
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(ef.x, ef.y); ctx.scale(1, 0.6);
      for(let i=0;i<12;i++){
        const a = ef.t*15+i*(TAU/12), r = 90+Math.sin(ef.t*20+i)*20;
        ctx.save(); ctx.translate(Math.cos(a)*r, Math.sin(a)*r); ctx.rotate(a);
        ctx.fillStyle = '#ff8a4a'; ctx.beginPath(); ctx.moveTo(-5,0); ctx.lineTo(5,0); ctx.lineTo(0,-50); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    else if(ef.type === 'bladeOrbit'){
      ctx.globalCompositeOperation = 'lighter';
      const boCol = ef.color || '#ff8a4a';
      const boS = ef.scale || 1.0;
      for(let i=0;i<ef.blades.length;i++){
        const b = ef.blades[i];
        const a = ef.t*12+b.angle;
        const rx = ef.x+Math.cos(a)*b.rad, ry = ef.y-60+Math.sin(a)*b.rad*0.5;
        /* 剑阵地面光环 */
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = boCol; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(rx, ef.y, 46*boS, 16*boS, 0, 0, TAU); ctx.stroke();
        /* 环上的剑本体 */
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.translate(rx, ry); ctx.rotate(a + Math.PI/2);
        ctx.shadowColor = boCol; ctx.shadowBlur = _fxBlur(26);
        ctx.scale(boS*1.5, boS*1.5);
        drawWeapon(ef.weaponType || 'sword', 0, 0, 0);
        ctx.restore();
        /* 剑尖拖尾光点 */
        ctx.globalAlpha = 0.75;
        const g2 = ctx.createRadialGradient(rx, ry, 1, rx, ry, 26*boS);
        g2.addColorStop(0, '#ffffff'); g2.addColorStop(0.4, boCol); g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.arc(rx, ry, 26*boS, 0, TAU); ctx.fill();
      }
      ctx.shadowBlur = 0;
    }
    else if(ef.type === 'swordArray'){
      const efOwner = ef.owner || G.player;
      const efAtk = ef.ownerAtk || getAtk(efOwner);
      ef.timer += dt;
      for(let i=0;i<ef.swords.length;i++){
        const sw = ef.swords[i];
        if(sw.state === 'orbit'){
          sw.angle += dt*5;
          sw.x = ef.cx+Math.cos(sw.angle)*sw.rad;
          sw.y = ef.cy+sw.yOffset+Math.sin(sw.angle)*sw.rad*0.4;
          sw.rot = Math.PI/2;
          if(ef.timer > sw.delay){
            sw.state = 'dive';
            const alive = G.enemies.filter(e=>e.alive);
            if(efOwner.isPlayer){
              if(G.isPvp){
                const o = efOwner===G.player?G.player2:G.player;
                if(o && !o.dead) sw.target = {x:o.x+rand(-30,30), y:o.y+rand(-10,10)};
                else sw.target = {x:efOwner.x+rand(-200,200), y:rand(GY_TOP+50,GY_BOTTOM)};
              } else if(alive.length){
                /* ★ 集中攻击：敌人少时所有剑集中打同一个，确保伤害打满 */
                if(alive.length <= 3){
                  /* 找离剑最近的敌人作为集火目标 */
                  let bestE = alive[0], bestD = Infinity;
                  for(const e of alive){
                    const d = (e.x-sw.x)*(e.x-sw.x)+(e.y-sw.y)*(e.y-sw.y);
                    if(d < bestD){ bestD = d; bestE = e; }
                  }
                  sw.target = {x:bestE.x+rand(-15,15), y:bestE.y+rand(-8,8)};
                  sw.focusTarget = bestE; /* 标记集火目标，追踪时锁定 */
                } else {
                  sw.target = alive[(Math.random()*alive.length)|0];
                }
              }
              else sw.target = {x:efOwner.x+rand(-200,200), y:rand(GY_TOP+50,GY_BOTTOM)};
            } else {
              sw.target = {x:G.player.x+rand(-30,30), y:G.player.y+rand(-10,10)};
            }
            sw.startX = sw.target.x+(Math.random()-0.5)*200;
            sw.startY = sw.target.y-500-Math.random()*200;
            sw.x = sw.startX; sw.y = sw.startY; sw.diveT = 0;
          }
        } else if(sw.state === 'dive'){
          sw.diveT += dt*4.0;
          const kk = clamp(sw.diveT, 0, 1);
          /* ★ 智能追踪：俯冲阶段动态追踪最近敌人 */
          if(efOwner.isPlayer && kk < 0.9){
            /* ★ 集火模式：如果有focusTarget且还活着，锁定追踪 */
            if(sw.focusTarget && sw.focusTarget.alive){
              sw.target.x = lerp(sw.target.x, sw.focusTarget.x, dt*8);
              sw.target.y = lerp(sw.target.y, sw.focusTarget.y, dt*8);
            } else {
              let bestDist = Infinity, bestTarget = null;
              for(const e of G.enemies){
                if(!e.alive || sw.hitSet.has(e)) continue;
                const d = (e.x-sw.x)*(e.x-sw.x) + (e.y-sw.y)*(e.y-sw.y);
                if(d < bestDist){ bestDist = d; bestTarget = e; }
              }
              if(G.isPvp){
                const o = efOwner===G.player?G.player2:G.player;
                if(o && !o.dead){
                  const d = (o.x-sw.x)*(o.x-sw.x) + (o.y-sw.y)*(o.y-sw.y);
                  if(d < bestDist){ bestTarget = o; }
                }
              }
              if(bestTarget){
                sw.target.x = lerp(sw.target.x, bestTarget.x, dt*5);
                sw.target.y = lerp(sw.target.y, bestTarget.y, dt*5);
              }
            }
          } else if(!efOwner.isPlayer && kk < 0.9){
            const t = G.player;
            if(t && !t.dead){
              sw.target.x = lerp(sw.target.x, t.x, dt*5);
              sw.target.y = lerp(sw.target.y, t.y, dt*5);
            }
          }
          const tx = sw.target.x+rand(-5,5), ty = sw.target.y-30;
          const ek = kk*kk*kk;
          sw.x = lerp(sw.startX, tx, ek); sw.y = lerp(sw.startY, ty, ek);
          const fdx = sw.x-(sw.prevX||sw.x), fdy = sw.y-(sw.prevY||sw.y);
          if(Math.abs(fdx)>0.1||Math.abs(fdy)>0.1) sw.rot = Math.atan2(fdy,fdx);
          sw.prevX = sw.x; sw.prevY = sw.y;
          if(efOwner.isPlayer){
            const diveDmg = G.isPvp ? efAtk*10.0 : (72 + efAtk * 1.6);
            for(const e of G.enemies){
              if(!e.alive || sw.hitSet.has(e)) continue;
              const edx = e.x-sw.x, edy = (e.y-sw.y)*2.2;
              if(edx*edx+edy*edy < 70*70){
                damageEnemy(e, diveDmg, efOwner, {kb:120});
                sw.hitSet.add(e);
              }
            }
            /* ★ 修复：PvP模式下剑也要能击中对手 */
            if(G.isPvp){
              const t = efOwner===G.player?G.player2:G.player;
              if(t && !t.dead && t.invuln<=0 && !sw.hitSet.has(t)){
                const edx = t.x-sw.x, edy = (t.y-sw.y)*2.2;
                if(edx*edx+edy*edy < 70*70){
                  damagePvpPlayer(t, diveDmg, efOwner, {kb:120});
                  sw.hitSet.add(t);
                }
              }
            }
          } else {
            const t = G.player;
            if(t && !t.dead && t.invuln<=0 && !sw.hitSet.has(t)){
              const edx = t.x-sw.x, edy = (t.y-sw.y)*2.2;
              if(edx*edx+edy*edy < 70*70){
                damagePlayer(efAtk*2.0);
                sw.hitSet.add(t);
              }
            }
          }
          if(kk >= 1){
            sw.state = 'landed'; sw.landedT = 0; sw.rot = Math.PI/2; sw.x = tx; sw.y = ty;
            const landDmg = G.isPvp ? efAtk*5.0 : (36 + efAtk * 1.0);
            meleeAoe(efOwner, tx, ty, 90, landDmg, {kb:150});
          }
        } else if(sw.state === 'landed'){ sw.landedT += dt; }
      }
      for(const sw of ef.swords){
        if(sw.state === 'landed' && sw.landedT > 0.6) continue;
        if(!isFinite(sw.x) || !isFinite(sw.y)) continue;
        const scale = sw.state === 'orbit' ? 0.8+Math.sin(ef.t*10+sw.angle)*0.1 : 1.2;
        ctx.save();
        ctx.translate(sw.x, sw.y); ctx.scale(scale, scale); ctx.rotate(sw.rot);
        drawWeapon('sword', 0, 0, 0);
        ctx.restore();
      }
    }
    else if(ef.type === 'skyGlow'){
      const gk = ef.t/ef.dur;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1-gk)*0.5;
      const sg = ctx.createRadialGradient(ef.x,ef.y,5,ef.x,ef.y,200+gk*100);
      sg.addColorStop(0,'#fff'); sg.addColorStop(0.3,ef.color||'#9fe6ff'); sg.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(ef.x,ef.y,200+gk*100,0,TAU); ctx.fill();
    }
    else if(ef.type === 'groundFire'){
      /* ★ v54：火苗改用预渲染精灵，去掉逐帧径向渐变 */
      ctx.globalCompositeOperation = 'lighter';
      const fs = (ef.size||40)*sc;
      const flick = 0.9 + 0.1 * Math.sin(ef.t * 14 + ef.x * 0.01);
      ctx.globalAlpha = (1-k)*0.75;
      const spr = _sprFlame(ef.color || '#ff6a20');
      const w = fs * 2.1 * flick, h = fs * 2.4 * flick;
      ctx.drawImage(spr, ef.x - w/2, ef.y - h*0.62, w, h);
    }
    else if(ef.type === 'groundCrack'){
      const delay = ef.delay||0;
      const actualK = clamp((ef.t-delay)/(ef.dur-delay), 0, 1);
      if(actualK > 0){
        ctx.translate(ef.x, ef.y); ctx.rotate(ef.angle); ctx.globalAlpha = 1-actualK;
        ctx.fillStyle = ef.color;
        ctx.beginPath(); ctx.moveTo(0,-5); ctx.lineTo(100+actualK*100,-2); ctx.lineTo(120+actualK*100,0); ctx.lineTo(100+actualK*100,2); ctx.lineTo(0,5); ctx.fill();
      }
    }
    else if(ef.type === 'skySword'){
      const fallK = clamp(ef.t/(ef.dur*0.6), 0, 1);
      const yOff = -800*(1-fallK*fallK);
      ctx.translate(ef.x, ef.y+yOff);
      ctx.fillStyle = '#e0f4ff';
      ctx.beginPath(); ctx.moveTo(-30,0); ctx.lineTo(30,0); ctx.lineTo(35,400); ctx.lineTo(0,450); ctx.lineTo(-35,400); ctx.closePath(); ctx.fill();
    }
    else if(ef.type === 'fallBlade'){
      const delay = ef.delay||0;
      const actualK = clamp((ef.t-delay)/(ef.dur-delay), 0, 1);
      if(actualK > 0){
        const yOff = -300*(1-actualK*actualK);
        ctx.translate(ef.x, ef.y-20*sc+yOff); ctx.rotate(Math.PI/2);
        drawWeapon('blade',0,0,0);
      }
    }
    else if(ef.type === 'goldenPillar'){
      const gk = ef.t/ef.dur;
      const alpha = gk<0.2 ? gk/0.2 : (1-gk)/0.8;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(alpha,0,1)*0.6;
      const pillarH = 500;
      const pg = ctx.createLinearGradient(ef.x,ef.y,ef.x,ef.y-pillarH);
      pg.addColorStop(0, ef.color||'#ffd700'); pg.addColorStop(1,'rgba(255,215,0,0)');
      ctx.fillStyle = pg;
      const pw = 40+Math.sin(ef.t*15)*10;
      ctx.fillRect(ef.x-pw, ef.y-pillarH, pw*2, pillarH);
    }
    else if(ef.type === 'bloodStain'){
      ctx.translate(ef.x, ef.y); ctx.scale(1,0.4);
      ctx.fillStyle = `rgba(120,0,0,${(1-k)*0.8})`;
      ctx.beginPath(); ctx.arc(0,0,ef.size,0,TAU); ctx.fill();
    }
    else if(ef.type === 'lightning'){
      const lk = ef.t/ef.dur;
      const alpha = lk<0.1 ? lk/0.1 : (1-lk)/0.9;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(alpha,0,1)*0.9;
      
      const endX = ef.endX !== undefined ? ef.endX : ef.x;
      const endY = ef.endY !== undefined ? ef.endY : ef.y;
      const width = ef.width || 4;
      
      /* 绘制闪电主干 */
      ctx.strokeStyle = ef.color || '#88ccff';
      ctx.lineWidth = width;
      ctx.shadowColor = ef.color || '#88ccff';
      ctx.shadowBlur = _fxBlur(20);
      ctx.beginPath();
      
      const segments = 12;
      const dx = (endX-ef.x)/segments;
      const dy = (endY-ef.y)/segments;
      
      ctx.moveTo(ef.x, ef.y);
      for(let i=1; i<segments; i++){
        const px = ef.x + dx*i + (Math.random()-0.5)*30;
        const py = ef.y + dy*i + (Math.random()-0.5)*20;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(endX, endY);
      ctx.stroke();
      
      /* 绘制分支 */
      ctx.lineWidth = width*0.5;
      ctx.globalAlpha = clamp(alpha,0,1)*0.6;
      for(let b=0; b<3; b++){
        const branchStart = Math.floor(Math.random()*segments*0.7);
        const bx = ef.x + dx*branchStart;
        const by = ef.y + dy*branchStart;
        const branchAngle = (Math.random()-0.5)*Math.PI*0.6;
        const branchLen = 40+Math.random()*60;
        
        ctx.beginPath();
        ctx.moveTo(bx, by);
        const bSegs = 4;
        for(let i=1; i<=bSegs; i++){
          const t = i/bSegs;
          const bpx = bx + Math.cos(branchAngle)*branchLen*t + (Math.random()-0.5)*15;
          const bpy = by + Math.sin(branchAngle)*branchLen*t + (Math.random()-0.5)*10;
          ctx.lineTo(bpx, bpy);
        }
        ctx.stroke();
      }
      
      /* 发光效果 */
      ctx.lineWidth = width*2;
      ctx.globalAlpha = clamp(alpha,0,1)*0.3;
      ctx.beginPath();
      ctx.moveTo(ef.x, ef.y);
      for(let i=1; i<segments; i++){
        const px = ef.x + dx*i + (Math.random()-0.5)*30;
        const py = ef.y + dy*i + (Math.random()-0.5)*20;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(endX, endY);
      ctx.stroke();
      
      ctx.shadowBlur = 0;
    }
    else if(ef.type === 'skyPillar'){
      /* ★ v59：通天光柱——去掉原来硬边 fillRect 方块感，改成底宽顶窄的柔化锥形光束。
         用多条渐细光带叠加，边缘自然收束，不再是一根突兀的方形柱子。 */
      const pk = ef.t/ef.dur;
      const alpha = pk<0.15 ? pk/0.15 : (1-pk)/0.85;
      ctx.globalCompositeOperation = 'lighter';
      const h = ef.height || 500;
      const baseW = 46+Math.sin(ef.t*8)*8;
      const col = ef.color || '#9fe6ff';
      /* 三层柔化光带：外层最宽最淡，内层细而亮，顶部收窄至尖端 */
      const bands = [
        {w:baseW*1.0, a:0.16, c:col},
        {w:baseW*0.55, a:0.24, c:col},
        {w:baseW*0.22, a:0.42, c:'#ffffff'}
      ];
      for(const b of bands){
        ctx.globalAlpha = clamp(alpha,0,1)*b.a;
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.moveTo(ef.x-b.w, ef.y);                       /* 底部左 */
        ctx.lineTo(ef.x+b.w, ef.y);                        /* 底部右 */
        ctx.lineTo(ef.x+b.w*0.14, ef.y-h);                 /* 顶部右（收窄） */
        ctx.lineTo(ef.x-b.w*0.14, ef.y-h);                 /* 顶部左 */
        ctx.closePath(); ctx.fill();
      }
    }
    else if(ef.type === 'skyCrack'){
      /* 天空裂痕 */
      const ck = ef.t/ef.dur;
      const alpha = ck<0.2 ? ck/0.2 : (1-ck)/0.8;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(alpha,0,1)*0.7;
      const w = ef.width || 80;
      ctx.strokeStyle = ef.color || '#9fe6ff';
      ctx.lineWidth = 4;
      ctx.shadowColor = ef.color || '#9fe6ff';
      ctx.shadowBlur = _fxBlur(15);
      ctx.beginPath();
      ctx.moveTo(ef.x-w/2, ef.y);
      for(let i=1;i<8;i++){
        const px = ef.x-w/2+w*(i/8);
        const py = ef.y+(Math.random()-0.5)*20;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(ef.x+w/2, ef.y);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    else if(ef.type === 'gateSlash'){
      /* 天门裂开 - 两道巨大的剑气 */
      const gk = ef.t/ef.dur;
      const alpha = gk<0.15 ? gk/0.15 : (1-gk)/0.85;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(alpha,0,1)*0.9;
      const side = ef.side || 1;
      const targetY = ef.targetY || 500;
      const w = 80+gk*40;
      const pg = ctx.createLinearGradient(ef.x,0,ef.x,targetY);
      pg.addColorStop(0, 'rgba(159,230,255,0)');
      pg.addColorStop(0.3, ef.color||'#9fe6ff');
      pg.addColorStop(1, ef.color||'#9fe6ff');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(ef.x-10, 0);
      ctx.lineTo(ef.x+w*side, targetY*0.5);
      ctx.lineTo(ef.x-10, targetY);
      ctx.closePath();
      ctx.fill();
    }
    else if(ef.type === 'flyingSword'){
      /* 飞剑 - 从手中飞向天空 */
      const fk = ef.t/ef.dur;
      const alpha = fk<0.1 ? fk/0.1 : (fk>0.9 ? (1-fk)/0.1 : 1);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(alpha,0,1)*0.9;
      
      /* 计算当前位置 */
      const startX = ef.x;
      const startY = ef.y;
      const targetX = ef.targetX || startX;
      const targetY = ef.targetY || startY;
      const currentX = startX + (targetX-startX)*fk;
      const currentY = startY + (targetY-startY)*fk;
      
      ctx.translate(currentX, currentY);
      
      /* 计算旋转角度 */
      const angle = Math.atan2(targetY-startY, targetX-startX);
      ctx.rotate(angle + Math.PI/2);
      
      /* 绘制剑模型 */
      ctx.scale(1.5, 1.5);
      
      /* 剑身发光 */
      ctx.shadowColor = ef.color || '#9fe6ff';
      ctx.shadowBlur = _fxBlur(25);
      
      /* 剑身 */
      ctx.fillStyle = ef.color || '#9fe6ff';
      ctx.beginPath();
      ctx.moveTo(-5, -50);
      ctx.lineTo(5, -50);
      ctx.lineTo(4, 35);
      ctx.lineTo(0, 45);
      ctx.lineTo(-4, 35);
      ctx.closePath();
      ctx.fill();
      
      /* 剑身高光 */
      ctx.fillStyle = '#fff';
      ctx.globalAlpha = clamp(alpha,0,1)*0.6;
      ctx.beginPath();
      ctx.moveTo(-2, -45);
      ctx.lineTo(2, -45);
      ctx.lineTo(1, 30);
      ctx.lineTo(0, 35);
      ctx.lineTo(-1, 30);
      ctx.closePath();
      ctx.fill();
      
      /* 剑柄 */
      ctx.globalAlpha = clamp(alpha,0,1)*0.9;
      ctx.fillStyle = '#d0f0ff';
      ctx.fillRect(-8, 35, 16, 10);
      
      /* 剑格 */
      ctx.fillStyle = '#9fe6ff';
      ctx.fillRect(-10, 33, 20, 4);
      
      ctx.shadowBlur = 0;
    }
    else if(ef.type === 'ghostSword'){
      /* 幽灵剑影 */
      const delay = ef.delay || 0;
      const gk = clamp((ef.t-delay)/(ef.dur-delay), 0, 1);
      if(gk > 0){
        const alpha = gk<0.2 ? gk/0.2 : (1-gk)/0.8;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(alpha,0,1)*0.7;
        ctx.translate(ef.x, ef.y);
        ctx.rotate(ef.rot || 0);
        ctx.scale(1.2, 1.2);
        /* 剑身 */
        ctx.fillStyle = ef.color || '#9fe6ff';
        ctx.shadowColor = ef.color || '#9fe6ff';
        ctx.shadowBlur = _fxBlur(20);
        ctx.beginPath();
        ctx.moveTo(-4, -40);
        ctx.lineTo(4, -40);
        ctx.lineTo(3, 30);
        ctx.lineTo(0, 40);
        ctx.lineTo(-3, 30);
        ctx.closePath();
        ctx.fill();
        /* 剑柄 */
        ctx.fillStyle = '#d0f0ff';
        ctx.fillRect(-6, 30, 12, 8);
        ctx.shadowBlur = 0;
      }
    }
    else if(ef.type === 'asuraAvatar'){
      /* 修罗/六道法相虚影：六道轮回拳调用时作「六道法相」，带道名标签 */
      /* ★ 可跟随施法者盘旋：ef.follow 为玩家引用时，按 ef.orbit 角度绕其旋转 */
      if(ef.follow && ef.follow.alive !== false && !ef.follow.dead){
        const sp = ef.rotSpeed || 0.5;
        const a = (ef.orbit || 0) + ef.t * sp;
        const R = ef.ringR || 96;
        ef.x = ef.follow.x + Math.cos(a) * R;
        ef.y = (ef.follow.y - 78) + Math.sin(a) * R * 0.42;
      }
      const ak = ef.t/ef.dur;
      const alpha = ak<0.2 ? ak/0.2 : (1-ak)/0.8;
      const facing = ef.facing || ((ef.follow && ef.x < ef.follow.x) ? 1 : -1);
      if(ef.spriteKey){
        /* ★ 角色本体光影：用真实职业精灵帧绘制六道法相（不再是丑陋几何体） */
        const gA = clamp(alpha,0,1);
        if(gA > 0.02){
          const anim = ef.anim || 'skill';
          const ft = (ef.frameT != null) ? ef.frameT : ((ef.t * 0.5) % 1);
          const gh = ef.ghostH || 86;
          /* 1) 清晰本体光影（朝向施法者，半透明） */
          drawCharGhost(ef.spriteKey, anim, ft, ef.x, ef.y, facing, gh, null, gA * 0.92);
          /* 2) 六道辉光：同色 lighter 笼罩，强化「道」的色彩区分 */
          if(ef.color) drawCharGhost(ef.spriteKey, anim, ft, ef.x, ef.y, facing, gh, ef.color, gA * 0.42);
        }
      } else {
        /* 原几何体（兼容其它技能的虚影调用） */
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(alpha,0,1)*0.62;
        ctx.save();
        ctx.translate(ef.x - facing*40, ef.y - 80);
        ctx.rotate((ef.spin || 0) * ef.t);
        ctx.scale(facing*2.5, 2.5);
        ctx.fillStyle = ef.color || '#ff2244';
        ctx.shadowColor = ef.color || '#ff2244';
        ctx.shadowBlur = _fxBlur(30);
        ctx.beginPath(); ctx.ellipse(0, 0, 20, 35, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(0, -40, 12, 0, TAU); ctx.fill();
        const swing = Math.sin(ef.t*8 + (ef.orbit||0)) * 10;
        ctx.lineWidth = 6;
        ctx.strokeStyle = ef.color || '#ff2244';
        ctx.beginPath();
        ctx.moveTo(-15, -10); ctx.lineTo(-35 - swing, 18);
        ctx.moveTo(15, -10);  ctx.lineTo(35 + swing, 18);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();
      }
      /* 道名标签（保持直立，不被自旋影响） */
      if(ef.label){
        ctx.globalAlpha = clamp(alpha,0,1)*0.92;
        ctx.fillStyle = ef.color || '#fff';
        ctx.font = 'bold 16px "Microsoft YaHei"';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ef.label, ef.x, ef.y - 200);
        ctx.globalAlpha = 1;
      }
    }
    else if(ef.type === 'samsaraVortex'){
      /* 轮回漩涡：六道轮回拳核心异象 —— 身前显化轮回黑洞，六色法轮旋绕，
         可锁定敌人（ef.ref）实时跟随，把战场笼罩进轮回领域 */
      if(ef.ref && ef.ref.alive){ ef.x = ef.ref.x; ef.y = ef.ref.y; }
      const vk = ef.t/ef.dur;
      const va = vk < 0.2 ? vk/0.2 : (1-vk)/0.8;
      const R = (ef.big ? 230 : 150) * (0.7 + vk*0.5);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(va,0,1);
      ctx.translate(ef.x, ef.y - 30);
      /* 黑暗漩涡核心 */
      const cg = ctx.createRadialGradient(0,0,2,0,0,R);
      cg.addColorStop(0, 'rgba(8,0,18,0.95)');
      cg.addColorStop(0.42, '#3a0a2a');
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(0,0,R,0,TAU); ctx.fill();
      /* 六色螺旋臂（对应六道） */
      const cols = ['#ffd86b','#ff8a3c','#ff2a4a','#9b5cff','#6bffb0','#4ab8ff'];
      ctx.lineWidth = 5;
      for(let c=0;c<6;c++){
        ctx.strokeStyle = cols[c];
        ctx.globalAlpha = clamp(va,0,1)*0.85;
        ctx.beginPath();
        for(let s=0;s<=40;s++){
          const tt = s/40;
          const a = ef.t*4 + c*(TAU/6) + tt*3.2;
          const rr = R*(1-tt);
          const px = Math.cos(a)*rr, py = Math.sin(a)*rr*0.7;
          if(s===0) ctx.moveTo(px,py); else ctx.lineTo(px,py);
        }
        ctx.stroke();
      }
      /* 外环 */
      ctx.globalAlpha = clamp(va,0,1)*0.7;
      ctx.strokeStyle = ef.color || '#ff5a3c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0,0,R,0,TAU); ctx.stroke();
      /* 中央六道星点（六色，对应六道） */
      ctx.globalAlpha = clamp(va,0,1);
      for(let c=0;c<6;c++){
        const a = ef.t*1.5 + c*(TAU/6);
        ctx.fillStyle = cols[c];
        ctx.beginPath(); ctx.arc(Math.cos(a)*R*0.18, Math.sin(a)*R*0.18*0.7, 4, 0, TAU); ctx.fill();
      }
    }
    else if(ef.type === 'spaceCrack'){
      /* 空间裂痕 */
      const sk = ef.t/ef.dur;
      const alpha = sk<0.2 ? sk/0.2 : (1-sk)/0.8;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(alpha,0,1)*0.8;
      const w = ef.width || 80;
      const h = ef.height || 40;
      /* 裂痕核心 - 黑暗 */
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(ef.x, ef.y, w/2, h/2, 0, 0, TAU);
      ctx.fill();
      /* 裂痕边缘 - 红色能量 */
      ctx.strokeStyle = ef.color || '#ff4400';
      ctx.lineWidth = 3;
      ctx.shadowColor = ef.color || '#ff4400';
      ctx.shadowBlur = _fxBlur(15);
      ctx.beginPath();
      for(let i=0;i<12;i++){
        const a = (i/12)*TAU;
        const r = 1+Math.random()*0.3;
        const px = ef.x+Math.cos(a)*(w/2)*r;
        const py = ef.y+Math.sin(a)*(h/2)*r;
        if(i===0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    else if(ef.type === 'taiChiArc'){
      /* 太极拳攻击范围弧形特效 */
      const ak = ef.t/ef.dur;
      const alpha = ak<0.15 ? ak/0.15 : (1-ak)/0.85;
      const facing = ef.facing || 1;
      const radius = ef.radius || 80;
      const comboType = ef.comboType || 'wardOff';
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(alpha,0,1)*0.7;
      ctx.save();
      ctx.translate(ef.x, ef.y);
      /* 外圈弧形 - 攻击范围指示 */
      const arcStart = facing>0 ? -Math.PI*0.45 : Math.PI*0.55;
      const arcEnd = facing>0 ? Math.PI*0.45 : Math.PI*1.45;
      const expandR = radius * (0.6 + ak*0.5);
      ctx.strokeStyle = ef.color || '#ffcc33';
      ctx.lineWidth = 4*(1-ak*0.5);
      ctx.shadowColor = ef.color || '#ffcc33';
      ctx.shadowBlur = _fxBlur(15);
      ctx.beginPath();
      ctx.arc(0, 0, expandR, arcStart, arcEnd);
      ctx.stroke();
      /* 内圈弧形 */
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2*(1-ak*0.5);
      ctx.globalAlpha = clamp(alpha,0,1)*0.5;
      ctx.beginPath();
      ctx.arc(0, 0, expandR*0.7, arcStart+0.2, arcEnd-0.2);
      ctx.stroke();
      /* 太极图案中心 */
      if(comboType === 'cloudHands'){
        /* 云手：双圆旋转 */
        const rot = ef.t * 12;
        ctx.globalAlpha = clamp(alpha,0,1)*0.6;
        ctx.strokeStyle = '#ffcc33';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(Math.cos(rot)*15, Math.sin(rot)*10, expandR*0.4, 0, Math.PI);
        ctx.stroke();
        ctx.strokeStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-Math.cos(rot)*15, -Math.sin(rot)*10, expandR*0.4, Math.PI, TAU);
        ctx.stroke();
      } else {
        /* 其他招式：中心气劲点 */
        ctx.globalAlpha = clamp(alpha,0,1)*0.8;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, 6*(1-ak), 0, TAU);
        ctx.fill();
      }
      /* 范围边缘光点 */
      ctx.globalAlpha = clamp(alpha,0,1)*0.6;
      for(let i=0;i<8;i++){
        const dotAngle = arcStart + (i/8)*(arcEnd-arcStart);
        const dx = Math.cos(dotAngle)*expandR;
        const dy = Math.sin(dotAngle)*expandR;
        ctx.fillStyle = i%2===0?'#ffcc33':'#fff';
        ctx.beginPath();
        ctx.arc(dx, dy, 3*(1-ak), 0, TAU);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.restore();
    }
    else if(ef.type === 'deathShatter'){
      /* ★v93 击败碎片：真实精灵切片被炸飞、翻滚、落地，最后停在地面 */
      const img = ef.img;
      if(img && img.complete && img.naturalWidth){
        for(const pc of ef.pieces){
          const lt = Math.max(0, ef.t - pc.delay);
          const p = Math.min(1, lt/1.05);
          const ease = 1 - Math.pow(1-p, 2);
          const px = ef.x + pc.ox*ef.facing*sc + pc.vx*ease*sc;
          let py = ef.bodyMidY + pc.oy*sc - pc.jump*sc*Math.sin(Math.PI*p) + pc.fall*sc*ease*ease;
          const maxY = ef.floorY - ef.dh*0.32;
          if(py > maxY) py = maxY;
          ctx.save();
          ctx.globalAlpha = p < 0.82 ? 1 : Math.max(0, (1-p)/0.18);
          ctx.translate(px, py);
          ctx.rotate(pc.rot + pc.vr*ease);
          if(ef.facing < 0) ctx.scale(-1, 1);
          ctx.drawImage(img, pc.sx, pc.sy, pc.sw, pc.sh, -ef.dw/2, -ef.dh/2, ef.dw, ef.dh);
          ctx.restore();
        }
      }
      if(ef.t > 0.85){
        ctx.globalAlpha = Math.max(0, 1-(ef.t-0.85)/1.9)*0.42;
        ctx.fillStyle = ef.color || '#fff';
        ctx.beginPath(); ctx.ellipse(ef.x, ef.floorY-2, 64*sc, 9*sc, 0,0,TAU); ctx.fill();
      }
    }
    else if(ef.type === 'afterImage'){
      /* 残影：用同一套精灵表绘制半透明残像，形成瞬身拖影 */
      const aiK = 1 - k;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(aiK * (ef.alpha || 0.5), 0, 1);
      /* ★ 残影按职业取图集（补上斧/符/丹，斧系瞬影才有本体拖影） */
      const AI_KEYS = ['sword','blade','spear','fist','herb','axe','talisman','cauldron','zither','shadow','beast','frost','archer','monkey','strategist','painter','poet','serpent','bomber','wind','earth','jiangshi','ghost','demon'];
      const aiAt = CHAR_ATLASES[ef.spriteKey || AI_KEYS[ef.weaponIdx || 0]];
      let drew = false;
      if(aiAt && aiAt.ready && aiAt.img && aiAt.img.naturalWidth){
        const aiBody = aiAt.bodyWorld * sc;
        ctx.shadowColor = ef.color || '#ffffff';
        ctx.shadowBlur = _fxBlur(22);
        drew = drawSpriteFrame(aiAt, ef.anim || 'skill', 0.5, ef.x, ef.y, ef.facing || 1, aiBody, null);
        ctx.shadowBlur = 0;
      }
      if(!drew){
        /* 兜底：竖向光带 */
        const ag = ctx.createLinearGradient(ef.x, ef.y - 110*sc, ef.x, ef.y);
        ag.addColorStop(0, 'rgba(255,255,255,0)');
        ag.addColorStop(0.5, ef.color || '#ffffff');
        ag.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = ag;
        ctx.fillRect(ef.x - 26*sc, ef.y - 110*sc, 52*sc, 110*sc);
      }
    }
    else if(ef.type === 'soundRipple'){
      /* ★ 琴师音波涟漪：多圈椭圆波纹同心扩散（声波视觉核心） */
      ctx.globalCompositeOperation = 'lighter';
      const rings = ef.rings || 3, gap = ef.gap || 0.14, flat = ef.flat || 0.40;
      const cy0 = ef.y - (ef.h || 56) * sc;
      for(let i = 0; i < rings; i++){
        const kk = clamp(k - i * gap, 0, 1);
        if(kk <= 0.02 || kk >= 0.98) continue;
        const rr = (ef.r || 170) * kk, aa = (1 - kk) * (ef.alpha || 0.8);
        ctx.globalAlpha = aa;
        ctx.strokeStyle = ef.color || '#b388ff';
        ctx.lineWidth = Math.max(1.5, 6 * (1 - kk));
        ctx.beginPath(); ctx.ellipse(ef.x, cy0, rr, rr * flat, 0, 0, TAU); ctx.stroke();
        ctx.globalAlpha = aa * 0.4;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(ef.x, cy0, rr * 0.7, rr * 0.7 * flat, 0, 0, TAU); ctx.stroke();
      }
    }
    else if(ef.type === 'beastAvatar'){
      /* ★ 驭兽师召唤灵兽：怪物精灵表绘制召唤兽（淡入-驻留-淡出，可冲刺偏移） */
      const at = (typeof ensureMonsterAtlas === 'function') ? ensureMonsterAtlas(ef.mkey) : null;
      if(at && at.ready && at.img && at.img.naturalWidth){
        let aa = 1;
        if(k < 0.15) aa = k / 0.15;
        else if(k > 0.78) aa = (1 - k) / 0.22;
        const lunge = (ef.lunge || 0) * Math.sin(Math.min(1, k) * Math.PI);
        const bx = at.bodyWorld * sc * (ef.scale || 1);
        const fx = ef.x + (ef.dx || 0) * k + (ef.facing || 1) * lunge;
        ctx.globalAlpha = clamp(aa, 0, 1) * (ef.alpha || 0.9);
        drawSpriteFrame(at, ef.anim || 'atk1', k, fx, ef.y, ef.facing || 1, bx, {color: ef.color || '#7fe8d4', alpha: 0.4, blur: 22});
      }
    }
    else if(ef.type === 'beastSpirit'){
      /* ★ 驭兽师粒子灵兽：纯 Canvas 路径绘制的发光灵兽，从施法者飞向目标（不用图片） */
      const fly = ef.dur * 0.78;
      const prog = Math.min(1, ef.t / fly);
      const ease = 1 - Math.pow(1 - prog, 2);           /* 减速逼近 */
      const bx = ef.sx + (ef.tx - ef.sx) * ease;
      const by = ef.sy + (ef.ty - ef.sy) * ease - Math.sin(prog * Math.PI) * (ef.arc || 80);
      const drawY = by - (ef.h0 || 0);
      let aa = 1;
      if(ef.t < 0.12) aa = ef.t / 0.12;
      else if(ef.t > ef.dur * 0.82) aa = Math.max(0, 1 - (ef.t - ef.dur * 0.82) / (ef.dur * 0.18));
      /* 到达瞬间：灵兽化作粒子迸散 */
      if(prog >= 1 && !ef.burst){
        ef.burst = true;
        spawnParticles(bx, drawY, 12, {color:ef.color, spMin:80, spMax:260, lifeMin:0.3, lifeMax:0.6, sizeMin:2, sizeMax:6, grav:160});
        spawnParticles(bx, drawY, 6, {color:'#ffffff', spMin:40, spMax:140, lifeMin:0.2, lifeMax:0.4, sizeMin:1, sizeMax:3, grav:60});
      }
      /* 飞行粒子拖尾 */
      if(!ef.burst && Math.random() < 0.55){
        spawnParticles(bx + rand(-8, 8), drawY + rand(-10, 12), 1,
          {color:ef.color, spMin:10, spMax:70, lifeMin:0.2, lifeMax:0.45, sizeMin:2, sizeMax:5, grav:-30});
      }
      if(aa > 0.02){
        ctx.save();
        ctx.globalAlpha = clamp(aa, 0, 1);
        drawBeastSpirit(ctx, bx, drawY, ef);
        ctx.restore();
      }
    }
    else if(ef.type === 'spiritAvatar'){
      /* ★ 六新职业灵兽虚影：纯 Canvas 发光路径绘制龙/虎/凤凰/蛇/狮，随施法浮现 */
      const ak = k;
      let alpha = ak < 0.18 ? ak/0.18 : (ak > 0.7 ? (1-ak)/0.3 : 1);
      alpha = clamp(alpha, 0, 1);
      if(alpha > 0.02){
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.9;
        ctx.save();
        ctx.translate(ef.x, ef.y - 40);
        const S = (ef.scale || 1) * (0.7 + Math.sin(ak*Math.PI)*0.3);
        ctx.scale(S, S);
        const col = ef.color || '#ffffff';
        ctx.shadowColor = col; ctx.shadowBlur = 12;
        ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.fillStyle = col;
        const kind = ef.kind || 'dragon';
        if(kind === 'snake'){
          /* 蛇形：S 形盘绕身躯 + 头 + 信子 */
          ctx.beginPath();
          ctx.moveTo(-46, 22);
          ctx.bezierCurveTo(-20, 40, 6, -6, 34, 10);
          ctx.bezierCurveTo(52, 22, 50, -26, 30, -30);
          ctx.stroke();
          ctx.beginPath(); ctx.ellipse(32, -30, 12, 8, -0.3, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(44, -30); ctx.lineTo(56, -34); ctx.moveTo(44, -28); ctx.lineTo(57, -27); ctx.stroke();
          ctx.fillStyle = '#ff6a6a'; ctx.beginPath(); ctx.arc(36, -33, 2.2, 0, TAU); ctx.fill();
        } else if(kind === 'phoenix'){
          /* 凤凰：展翅 + 长尾 */
          ctx.beginPath(); ctx.ellipse(0, 0, 10, 18, 0, 0, TAU); ctx.fill();
          for(let w=-1; w<=1; w+=2){
            ctx.beginPath();
            ctx.moveTo(0, -6);
            ctx.quadraticCurveTo(w*38, -50, w*62, -18);
            ctx.quadraticCurveTo(w*34, -16, 0, 6);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(w*6, 14);
            ctx.quadraticCurveTo(w*30, 46, w*46, 60);
            ctx.stroke();
          }
          ctx.beginPath(); ctx.arc(0, -20, 7, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(0,-26); ctx.lineTo(4,-38); ctx.lineTo(-4,-38); ctx.closePath(); ctx.fill();
        } else if(kind === 'tiger'){
          /* 虎/狮：猛兽身躯 + 头 + 利爪 */
          ctx.beginPath(); ctx.ellipse(-6, 6, 32, 18, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(30, -8, 16, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(24,-22); ctx.lineTo(20,-34); ctx.lineTo(30,-24); ctx.fill();
          ctx.beginPath(); ctx.moveTo(36,-22); ctx.lineTo(40,-34); ctx.lineTo(44,-22); ctx.fill();
          for(let l=-1;l<=1;l+=2){
            ctx.beginPath(); ctx.moveTo(l*18, 16); ctx.lineTo(l*24, 40); ctx.stroke();
          }
          ctx.beginPath(); ctx.moveTo(-36, 4); ctx.quadraticCurveTo(-60, -14, -54, -34); ctx.stroke();
        } else {
          /* 龙：蜿蜒长身 + 角 + 须（默认 dragon） */
          ctx.beginPath();
          ctx.moveTo(-52, 26);
          ctx.bezierCurveTo(-24, 44, -4, -2, 26, 6);
          ctx.bezierCurveTo(48, 12, 44, -32, 22, -34);
          ctx.stroke();
          ctx.beginPath(); ctx.ellipse(22, -34, 14, 9, -0.2, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(18,-42); ctx.lineTo(12,-58); ctx.lineTo(26,-45); ctx.fill();
          ctx.beginPath(); ctx.moveTo(30,-42); ctx.lineTo(38,-56); ctx.lineTo(40,-38); ctx.fill();
          ctx.beginPath(); ctx.moveTo(34,-30); ctx.quadraticCurveTo(56,-26, 58,-12); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(28,-36, 2.4, 0, TAU); ctx.fill();
        }
        ctx.restore();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    else if(ef.type === 'skillSigil'){
      /* ★ v56 职业签名阵：一个技能一个几何符号，解决「全是光球光爆」的问题。
         三层结构：旋转虚线环（背景）→ 职业符号（核心）→ 流动星点（前景）；
         主色70% / 辅色20% / 点缀10%，颜色对比避免使用相邻色。 */
      const ak = clamp(ef.t/ef.dur, 0, 1);
      const alpha = ak<0.12 ? ak/0.12 : (ak>0.72 ? (1-ak)/0.28 : 1);
      const R = (ef.r||150)*sc*(0.72 + 0.28*Math.sin(Math.min(1,ak*2.2)*Math.PI/2));
      const c1=ef.color||'#ffffff', c2=ef.color2||c1, c3=ef.color3||'#ffffff';
      const spin = ef.spin||1.1;
      ctx.save();
      ctx.translate(ef.x, ef.y - (ef.h||46)*sc);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(alpha,0,1)*0.88;
      /* 背景层：双层反向旋转环 + 刻度 */
      ctx.save(); ctx.rotate(ak*spin);
      ctx.strokeStyle=c1; ctx.lineWidth=Math.max(1.5,R*0.018);
      ctx.setLineDash([R*0.11,R*0.07]); ctx.beginPath(); ctx.arc(0,0,R*0.82,0,TAU); ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
      ctx.save(); ctx.rotate(-ak*spin*0.6);
      ctx.strokeStyle=c2; ctx.lineWidth=Math.max(1,R*0.012);
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        ctx.beginPath(); ctx.moveTo(Math.cos(a)*R*0.90,Math.sin(a)*R*0.90);
        ctx.lineTo(Math.cos(a)*R*1.04,Math.sin(a)*R*1.04); ctx.stroke();
      }
      ctx.restore();
      /* 核心层：职业专属几何符号 */
      ctx.save(); ctx.scale(R/100, R/100);
      ctx.lineWidth=3.2; ctx.lineCap='round'; ctx.lineJoin='round';
      const kind=ef.kind||'note';
      if(kind==='note'){
        /* 琴师：三枚跳跃音符 + 五线谱 */
        ctx.strokeStyle=c2; ctx.fillStyle=c3;
        for(let i=-1;i<=1;i++){ ctx.save(); ctx.translate(i*38,-i*12);
          ctx.beginPath(); ctx.ellipse(-11,26,13,9,-0.4,0,TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(2,24); ctx.lineTo(2,-36); ctx.quadraticCurveTo(28,-24,22,-4); ctx.stroke(); ctx.restore(); }
        ctx.strokeStyle=c1; ctx.globalAlpha*=0.55;
        for(let j=0;j<4;j++){ ctx.beginPath(); ctx.moveTo(-68,52+j*7); ctx.lineTo(68,52+j*7); ctx.stroke(); }
      } else if(kind==='dagger'){
        /* 影刃：交叉双匕 + 血滴 */
        for(let s=-1;s<=1;s+=2){ ctx.save(); ctx.rotate(s*0.72);
          ctx.fillStyle=c2; ctx.beginPath(); ctx.moveTo(0,-72); ctx.lineTo(10,-12); ctx.lineTo(0,34); ctx.lineTo(-10,-12); ctx.closePath(); ctx.fill();
          ctx.strokeStyle=c1; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(-18,18); ctx.lineTo(18,18); ctx.stroke(); ctx.restore(); }
        ctx.fillStyle=c3; ctx.beginPath(); ctx.ellipse(0,58,11,15,0,0,TAU); ctx.fill();
      } else if(kind==='paw'){
        /* 驭兽师：三道爪痕 + 兽瞳 */
        ctx.strokeStyle=c2; ctx.lineWidth=9;
        for(let i=-1;i<=1;i++){ ctx.beginPath(); ctx.moveTo(-62,10+i*26);
          ctx.quadraticCurveTo(0,26+i*16,64,4+i*22); ctx.stroke(); }
        ctx.strokeStyle=c3; ctx.lineWidth=4; ctx.beginPath(); ctx.ellipse(0,-24,30,20,0,0,TAU); ctx.stroke();
        ctx.fillStyle=c1; ctx.beginPath(); ctx.ellipse(0,-24,8,12,0,0,TAU); ctx.fill();
      } else if(kind==='ice'){
        /* 玄冰使：六角冰晶 + 六向棱线 */
        ctx.strokeStyle=c2; ctx.lineWidth=5; ctx.beginPath();
        for(let i=0;i<6;i++){ const a=i*TAU/6; const x=Math.cos(a)*70,y=Math.sin(a)*70;
          if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y); } ctx.closePath(); ctx.stroke();
        ctx.strokeStyle=c3; ctx.lineWidth=3;
        for(let i=0;i<6;i++){ const a=i*TAU/6;
          ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(Math.cos(a)*70,Math.sin(a)*70); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(Math.cos(a)*42,Math.sin(a)*42);
          ctx.lineTo(Math.cos(a+0.5)*54,Math.sin(a+0.5)*54);
          ctx.moveTo(Math.cos(a)*42,Math.sin(a)*42);
          ctx.lineTo(Math.cos(a-0.5)*54,Math.sin(a-0.5)*54); ctx.stroke(); }
      } else if(kind==='sun'){
        /* 神弓手：烈日轮 + 十二道光芒 */
        ctx.fillStyle=c2; ctx.beginPath(); ctx.arc(0,0,38,0,TAU); ctx.fill();
        ctx.strokeStyle=c3; ctx.lineWidth=5;
        for(let i=0;i<12;i++){ const a=i*TAU/12;
          ctx.beginPath(); ctx.moveTo(Math.cos(a)*50,Math.sin(a)*50);
          ctx.lineTo(Math.cos(a)*82,Math.sin(a)*82); ctx.stroke(); }
        ctx.strokeStyle=c1; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(0,0,58,0,TAU); ctx.stroke();
      } else if(kind==='bell'){
        /* 伏魔僧：金钟罩 + 钟锤 */
        ctx.strokeStyle=c2; ctx.lineWidth=6;
        ctx.beginPath(); ctx.moveTo(-46,44); ctx.quadraticCurveTo(-40,-48,0,-58);
        ctx.quadraticCurveTo(40,-48,46,44); ctx.closePath(); ctx.stroke();
        ctx.strokeStyle=c3; ctx.lineWidth=4; ctx.beginPath(); ctx.ellipse(0,46,58,15,0,0,TAU); ctx.stroke();
        ctx.fillStyle=c1; ctx.beginPath(); ctx.arc(0,62,10,0,TAU); ctx.fill();
      } else if(kind==='array'){
        /* 卧龙：八阵图 + 四角军旗 */
        ctx.strokeStyle=c2; ctx.lineWidth=5; ctx.beginPath();
        for(let i=0;i<8;i++){ const a=i*TAU/8; const x=Math.cos(a)*74,y=Math.sin(a)*74;
          if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y); } ctx.closePath(); ctx.stroke();
        ctx.strokeStyle=c3; ctx.lineWidth=3;
        for(let i=0;i<4;i++){ const a=i*TAU/4+Math.PI/4;
          const x=Math.cos(a)*74,y=Math.sin(a)*74;
          ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x,y-46); ctx.stroke();
          ctx.fillStyle=c1; ctx.beginPath(); ctx.moveTo(x,y-46); ctx.lineTo(x+24,y-38); ctx.lineTo(x,y-30); ctx.closePath(); ctx.fill(); }
      } else if(kind==='scroll'){
        /* 丹青客：展开的画卷 + 朱印 */
        ctx.strokeStyle=c2; ctx.lineWidth=6;
        ctx.beginPath(); ctx.moveTo(-72,-54); ctx.lineTo(-72,54); ctx.moveTo(72,-54); ctx.lineTo(72,54); ctx.stroke();
        ctx.fillStyle=c3; ctx.globalAlpha*=0.55; ctx.fillRect(-72,-48,144,96); ctx.globalAlpha/=0.55;
        ctx.strokeStyle=c1; ctx.lineWidth=4;
        ctx.beginPath(); ctx.moveTo(-52,-18); ctx.bezierCurveTo(-16,-44,18,6,52,-20); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-52,18); ctx.bezierCurveTo(-12,-6,20,40,52,12); ctx.stroke();
        ctx.fillStyle=c2; ctx.fillRect(36,26,20,20);
      } else if(kind==='fan'){
        /* 诗剑仙：折扇扇面 + 扇骨 */
        ctx.strokeStyle=c2; ctx.lineWidth=5;
        ctx.beginPath(); ctx.arc(0,46,78,Math.PI*1.12,Math.PI*1.88); ctx.stroke();
        ctx.strokeStyle=c3; ctx.lineWidth=3;
        for(let i=0;i<=6;i++){ const a=Math.PI*1.12+i*(Math.PI*0.76/6);
          ctx.beginPath(); ctx.moveTo(0,46); ctx.lineTo(Math.cos(a)*78,46+Math.sin(a)*78); ctx.stroke(); }
        ctx.fillStyle=c1; ctx.beginPath(); ctx.arc(0,46,8,0,TAU); ctx.fill();
      } else if(kind==='umbrella'){
        /* 水灵仙：油纸伞伞盖 + 雨滴 */
        ctx.strokeStyle=c2; ctx.lineWidth=6;
        ctx.beginPath(); ctx.arc(0,44,78,Math.PI,TAU); ctx.stroke();
        ctx.strokeStyle=c3; ctx.lineWidth=3;
        for(let i=0;i<=6;i++){ const a=Math.PI+i*Math.PI/6;
          ctx.beginPath(); ctx.moveTo(0,44); ctx.lineTo(Math.cos(a)*78,44+Math.sin(a)*78); ctx.stroke(); }
        ctx.fillStyle=c1;
        for(let i=0;i<5;i++){ const x=-60+i*30; ctx.beginPath(); ctx.ellipse(x,74+i%2*12,4,9,0,0,TAU); ctx.fill(); }
      } else if(kind==='rock'){
        /* v87 息壤：环绕悬浮岩块 + 地面压环 */
        ctx.fillStyle=c1; ctx.strokeStyle=c2; ctx.lineWidth=2;
        for(let i=0;i<8;i++){ const a=ak*0.6+i*TAU/8, rx=Math.cos(a)*72, ry=Math.sin(a)*26;
          const s=10+(i%3)*3; ctx.beginPath(); ctx.moveTo(rx-s,ry+s*0.6);
          ctx.lineTo(rx-s*0.6,ry-s); ctx.lineTo(rx+s,ry-s*0.5); ctx.lineTo(rx+s*0.7,ry+s); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        ctx.strokeStyle=c3; ctx.lineWidth=3; ctx.beginPath(); ctx.ellipse(0,52,70,16,0,0,TAU); ctx.stroke();
      } else if(kind==='blood'){
        /* v87 将臣：血色涟漪 + 上浮血雾 */
        ctx.strokeStyle=c1; ctx.lineWidth=2.5;
        for(let i=1;i<=3;i++){ ctx.globalAlpha=(alpha||1)*(0.7-i*0.15);
          ctx.beginPath(); ctx.ellipse(0,52,i*26,i*9,0,0,TAU); ctx.stroke(); }
        ctx.globalAlpha=1; ctx.fillStyle=c2;
        for(let i=0;i<6;i++){ const rx=-60+i*24, hh=30+(i%3)*16;
          ctx.beginPath(); ctx.moveTo(rx-6,52); ctx.quadraticCurveTo(rx,52-hh*0.6,rx+Math.sin(ak*2+i)*6,52-hh);
          ctx.quadraticCurveTo(rx+10,52-hh*0.4,rx+6,52); ctx.fill(); }
      } else if(kind==='demon'){
        /* v87 妖圣：妖紫兽瞳 + 外圈妖芒 */
        ctx.fillStyle=c1; ctx.beginPath(); ctx.ellipse(0,20,58,30,0,0,TAU); ctx.fill();
        ctx.fillStyle=c3; ctx.beginPath(); ctx.ellipse(0,20,10,26,0,0,TAU); ctx.fill();
        ctx.strokeStyle=c2; ctx.lineWidth=2.5;
        for(let i=0;i<10;i++){ const a=ak+i*TAU/10, ix=Math.cos(a)*70, iy=20+Math.sin(a)*56;
          ctx.beginPath(); ctx.moveTo(ix,iy); ctx.lineTo(ix+Math.cos(a)*12,iy+Math.sin(a)*12); ctx.stroke(); }
      }
      ctx.restore();
      /* 前景层：三颗高速环绕星点 */
      ctx.fillStyle=c3;
      for(let i=0;i<3;i++){
        const a=ak*4+i*TAU/3;
        ctx.globalAlpha=clamp(alpha,0,1)*0.85;
        ctx.beginPath(); ctx.arc(Math.cos(a)*R*0.55, Math.sin(a)*R*0.55, 3.6*sc, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    else if(ef.type === 'inkStroke'){
      /* ★ 丹青客水墨笔痕：一道带飞白的弧形墨迹 */
      const ak = k;
      const alpha = clamp(ak<0.15?ak/0.15:(1-ak)/0.85, 0, 1) * 0.92;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ef.x, ef.y);
      ctx.rotate(ef.angle || 0);
      ctx.globalCompositeOperation = 'source-over';
      const wdt = (ef.w || 150), hgt = (ef.h || 40);
      /* 主墨痕（一头浓一头淡） */
      const g = ctx.createLinearGradient(-wdt/2, 0, wdt/2, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.25, ef.color || '#20242e');
      g.addColorStop(0.75, ef.color2 || '#ff7a8a');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = g; ctx.lineWidth = hgt*0.32; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-wdt/2, hgt*0.3);
      ctx.quadraticCurveTo(0, -hgt*0.5, wdt/2, -hgt*0.1);
      ctx.stroke();
      /* 飞白：几道细丝 */
      ctx.strokeStyle = ef.color2 || '#ff7a8a'; ctx.lineWidth = 1.6; ctx.globalAlpha = alpha*0.6;
      for(let i=0;i<3;i++){
        ctx.beginPath();
        ctx.moveTo(-wdt*0.3 + i*10, hgt*0.18 - i*4);
        ctx.quadraticCurveTo(0, -hgt*0.4 - i*3, wdt*0.3, -hgt*0.06 - i*3);
        ctx.stroke();
      }
      ctx.restore();
    }
    else if(ef.type === 'iceShape'){
      /* ★ 玄冰使凝冰：各种形态的冰块（尖刺/晶锥/冰墙/冰莲/冰牢/坠冰） */
      const aa = clamp(k < 0.12 ? k / 0.12 : (k > 0.75 ? (1 - k) / 0.25 : 1), 0, 1) * (ef.alpha || 0.92);
      const grow = k < 0.2 ? k / 0.2 : 1;
      const S = sc * (ef.scale || 1) * grow;
      const gy0 = ef.y - (ef.fromH ? ef.fromH * (1 - Math.min(1, k * 1.4)) : 0);
      const gx0 = ef.x + (ef.dx || 0) * k;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = aa;
      ctx.fillStyle = ef.color || '#9fd0ff';
      ctx.strokeStyle = 'rgba(234,246,255,0.9)';
      ctx.lineWidth = 1.5;
      const shape = ef.shape || 'spike';
      if(shape === 'spike'){
        const n = ef.n || 5;
        for(let i = 0; i < n; i++){
          const ox = gx0 + (i - (n - 1) / 2) * 30 * S;
          const hh = (58 + Math.sin(i * 2.1) * 26) * S;
          ctx.beginPath();
          ctx.moveTo(ox - 13 * S, gy0);
          ctx.quadraticCurveTo(ox - 4 * S, gy0 - hh * 0.55, ox, gy0 - hh);
          ctx.quadraticCurveTo(ox + 4 * S, gy0 - hh * 0.55, ox + 13 * S, gy0);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      } else if(shape === 'shard'){
        ctx.save(); ctx.translate(gx0, gy0 - 40 * S); ctx.rotate(ef.rot || 0);
        ctx.beginPath();
        ctx.moveTo(0, -46 * S); ctx.lineTo(12 * S, 0); ctx.lineTo(0, 30 * S); ctx.lineTo(-12 * S, 0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.globalAlpha = aa * 0.6; ctx.fillStyle = '#eaf6ff';
        ctx.beginPath();
        ctx.moveTo(0, -30 * S); ctx.lineTo(7 * S, -6 * S); ctx.lineTo(0, 18 * S); ctx.lineTo(-7 * S, -6 * S);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if(shape === 'wall'){
        const w0 = (ef.w || 170) * S, h0 = (ef.h0 || 120) * S;
        ctx.beginPath();
        ctx.moveTo(gx0 - w0 / 2, gy0);
        ctx.lineTo(gx0 - w0 / 2 + 8 * S, gy0 - h0 * 0.75);
        ctx.lineTo(gx0 - w0 / 6, gy0 - h0);
        ctx.lineTo(gx0 + w0 / 5, gy0 - h0 * 0.8);
        ctx.lineTo(gx0 + w0 / 2, gy0 - h0 * 0.55);
        ctx.lineTo(gx0 + w0 / 2, gy0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.globalAlpha = aa * 0.4;
        ctx.strokeStyle = '#7fb2ff'; ctx.lineWidth = 3;
        for(let i = 0; i < 3; i++){
          ctx.beginPath();
          ctx.moveTo(gx0 - w0 / 2 + 14 * S + i * w0 * 0.28, gy0 - 6 * S);
          ctx.lineTo(gx0 - w0 / 2 + 22 * S + i * w0 * 0.28, gy0 - h0 * 0.7);
          ctx.stroke();
        }
      } else if(shape === 'lotus'){
        const R = (ef.r || 120) * S;
        for(let i = 0; i < 6; i++){
          const a0 = i * (Math.PI * 2 / 6) + k * 0.8;
          ctx.save(); ctx.translate(gx0, gy0 - R * 0.3); ctx.rotate(a0);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(R * 0.30, -R * 0.42, 0, -R * 0.62);
          ctx.quadraticCurveTo(-R * 0.30, -R * 0.42, 0, 0);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        ctx.globalAlpha = aa * 0.7;
        ctx.fillStyle = '#eaf6ff';
        ctx.beginPath(); ctx.arc(gx0, gy0 - R * 0.3, R * 0.18, 0, Math.PI * 2); ctx.fill();
      } else if(shape === 'prison'){
        const R = (ef.r || 120) * S;
        ctx.beginPath();
        for(let i = 0; i < 6; i++){
          const a0 = i * (Math.PI * 2 / 6) - Math.PI / 2;
          const vx0 = gx0 + Math.cos(a0) * R, vy0 = gy0 - 60 * S + Math.sin(a0) * R * 0.5;
          if(i === 0) ctx.moveTo(vx0, vy0); else ctx.lineTo(vx0, vy0);
        }
        ctx.closePath(); ctx.fill();
        ctx.globalAlpha = aa * 0.85; ctx.lineWidth = 2.5;
        ctx.beginPath();
        for(let i = 0; i < 6; i++){
          const a0 = i * (Math.PI * 2 / 6) - Math.PI / 2;
          const vx0 = gx0 + Math.cos(a0) * R, vy0 = gy0 - 60 * S + Math.sin(a0) * R * 0.5;
          if(i === 0) ctx.moveTo(vx0, vy0); else ctx.lineTo(vx0, vy0);
        }
        ctx.closePath(); ctx.stroke();
        for(let i = 0; i < 3; i++){
          const a0 = i * (Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(gx0 + Math.cos(a0) * R * 0.7, gy0 - 60 * S + Math.sin(a0) * R * 0.35);
          ctx.lineTo(gx0 - Math.cos(a0) * R * 0.7, gy0 - 60 * S - Math.sin(a0) * R * 0.35);
          ctx.stroke();
        }
      } else if(shape === 'comet'){
        ctx.save(); ctx.translate(gx0, gy0 - 50 * S); ctx.rotate(ef.rot || 0);
        ctx.beginPath();
        ctx.moveTo(0, -60 * S); ctx.lineTo(26 * S, -6 * S); ctx.lineTo(16 * S, 42 * S);
        ctx.lineTo(0, 26 * S); ctx.lineTo(-16 * S, 42 * S); ctx.lineTo(-26 * S, -6 * S);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.globalAlpha = aa * 0.5;
        ctx.fillStyle = '#eaf6ff';
        ctx.beginPath();
        ctx.moveTo(0, -120 * S); ctx.lineTo(14 * S, -40 * S); ctx.lineTo(-14 * S, -40 * S);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    else if(ef.type === 'charClone'){
      /* ★ v45 分身（独孤九剑专用）：画成「和本体一模一样的角色」。
         以前这里复用 afterImage —— lighter 叠加 + shadowBlur + 0.5 透明度，
         九个分身叠在一起就是九团糊在一起的光，根本看不出是同一个人。
         现在：正常合成(source-over) + 实心精灵 + 脚下一点预烘焙冷光，
         分身本体清清楚楚，冷光只负责说明「这是剑意化身」。 */
      const ck = clamp(ef.t / ef.dur, 0, 1);
      let ca = 1;
      if(ck < 0.14) ca = ck / 0.14;             /* 现身：一瞬淡入，不用闪光 */
      else if(ck > 0.76) ca = (1 - ck) / 0.24;  /* 出剑之后淡出 */
      ca = clamp(ca, 0, 1) * (ef.alpha || 0.95);

      /* 脚下冷光：预烘焙精灵，一次 drawImage（不用每帧径向渐变） */
      const cgr = 48 * sc;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = ca * 0.32;
      ctx.drawImage(_sprGlow(ef.color || '#bcd9ff'), ef.x - cgr, ef.y - cgr * 0.26, cgr * 2, cgr * 0.52);

      /* 角色本体：实心精灵，动作随施法推进（起势 → 举剑 → 挥出） */
      const CK_KEYS = ['sword','blade','spear','fist','herb','axe','talisman','cauldron','zither','shadow','beast','frost','archer','monkey','strategist','painter','poet','serpent','bomber','wind','earth','jiangshi','ghost','demon'];
      let cat2 = CHAR_ATLASES[ef.spriteKey || CK_KEYS[ef.weaponIdx || 0]];
      /* 图集还没下载完时退回 256px 预览图，别让分身当场消失 */
      if(typeof charAtlasDrawable === 'function') cat2 = charAtlasDrawable(cat2) || cat2;
      if(cat2 && cat2.img && cat2.img.naturalWidth){
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = ca;
        drawSpriteFrame(cat2, ef.anim || 'skill', clamp(0.08 + ck * 0.86, 0, 1),
                        ef.x, ef.y, ef.facing || 1, cat2.bodyWorld * sc, null);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    else if(ef.type === 'dharmaWheel'){
      /* 炁轮：多层旋转法阵 + 刻度
         ★ v54 性能重做：去掉 shadowBlur（软件光栅下单个法阵就吃掉 60ms+），
           环与刻度改成预渲染精灵，每帧只做 1 次柔光 drawImage + 2 次旋转 drawImage。
           观感：仍是三层圈 + 刻度旋转 + 中心光晕。 */
      ctx.globalCompositeOperation = 'lighter';
      const dwK = ef.t/ef.dur;
      const dwA = dwK < 0.15 ? dwK/0.15 : (1-dwK)/0.85;
      const dwR = (ef.r || 180) * (0.6 + dwK*0.5);
      const dwCol = ef.color || '#7dffd4';
      const dwAl = clamp(dwA, 0, 1);

      /* 中心光晕（压扁成地面透视） */
      ctx.globalAlpha = dwAl * 0.5;
      const gs = dwR * 1.35;
      ctx.drawImage(_sprGlow(dwCol), ef.x - gs/2, ef.y - gs*0.21, gs, gs*0.42);

      /* 外圈（正转） */
      const ringSpr = _sprRing(dwCol);
      ctx.save();
      ctx.globalAlpha = dwAl * 0.92;
      ctx.translate(ef.x, ef.y);
      ctx.scale(1, 0.42);
      ctx.rotate(ef.t * 1.6);
      ctx.drawImage(ringSpr, -dwR, -dwR, dwR*2, dwR*2);
      /* 内圈（反转，稍小） */
      ctx.globalAlpha = dwAl * 0.5;
      ctx.rotate(-ef.t * 2.6);
      const ir = dwR * 0.62;
      ctx.drawImage(ringSpr, -ir, -ir, ir*2, ir*2);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    else if(ef.type === 'punchWave'){
      /* 拳风：锥形冲击波 */
      ctx.globalCompositeOperation = 'lighter';
      const pwK = ef.t/ef.dur;
      const pwA = (1-pwK) * 0.85;
      const pwLen = (ef.len || 160) * (0.4 + pwK*0.9);
      ctx.globalAlpha = clamp(pwA,0,1);
      ctx.translate(ef.x, ef.y - 55*sc);
      ctx.scale(ef.facing || 1, 1);
      const pwg = ctx.createLinearGradient(0,0,pwLen,0);
      pwg.addColorStop(0, ef.color || '#ffcc33');
      pwg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = pwg;
      ctx.beginPath();
      ctx.moveTo(0, -10*sc);
      ctx.quadraticCurveTo(pwLen*0.6, -46*sc, pwLen, 0);
      ctx.quadraticCurveTo(pwLen*0.6, 46*sc, 0, 10*sc);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.globalAlpha = clamp(pwA,0,1)*0.7;
      ctx.beginPath(); ctx.arc(0,0,pwLen*0.45,-0.9,0.9); ctx.stroke();
    }
    else if(ef.type === 'fistArc'){
      /* 拳影：弧形拳风 + 可选冲击环 */
      ctx.globalCompositeOperation = 'lighter';
      const faK = ef.t/ef.dur;
      const faS = ef.scale || 1.0;
      ctx.globalAlpha = clamp(1-faK, 0, 1) * 0.92;
      ctx.translate(ef.x, ef.y - 58*sc);
      ctx.scale((ef.facing || 1) * faS, faS);
      ctx.rotate(-0.5 + faK*1.0);
      ctx.strokeStyle = ef.color || '#ffcc33';
      ctx.lineWidth = 16 * (1 - faK*0.5);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0,0,54,-1.15,1.15); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5 * (1 - faK*0.5);
      ctx.beginPath(); ctx.arc(0,0,54,-1.15,1.15); ctx.stroke();
      if(ef.ring){
        ctx.globalAlpha = clamp(1-faK,0,1)*0.6;
        ctx.strokeStyle = ef.color || '#ffcc33';
        ctx.lineWidth = 6*(1-faK);
        ctx.beginPath(); ctx.arc(0,0,60+faK*120,0,TAU); ctx.stroke();
      }
    }
    else if(ef.type === 'spearLine'){
      /* 直线贯穿光：起止点之间的渐细光带 */
      const slK = ef.t/ef.dur;
      const slA = slK < 0.12 ? slK/0.12 : (1-slK)/0.88;
      const w = ef.width || 14;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(slA,0,1) * 0.95;
      ctx.strokeStyle = ef.color || '#ffffff';
      ctx.shadowColor = ef.color || '#ffffff';
      ctx.shadowBlur = _fxBlur(28);
      ctx.lineCap = 'round';
      ctx.lineWidth = w * (1 - slK*0.35);
      ctx.beginPath(); ctx.moveTo(ef.x, ef.y); ctx.lineTo(ef.endX, ef.endY); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = w * 0.35 * (1 - slK*0.3);
      ctx.beginPath(); ctx.moveTo(ef.x, ef.y); ctx.lineTo(ef.endX, ef.endY); ctx.stroke();
      /* 横向扩散 */
      ctx.globalAlpha = clamp(slA,0,1) * 0.3;
      ctx.lineWidth = w * 2.4 * (1 - slK);
      ctx.beginPath(); ctx.moveTo(ef.x, ef.y); ctx.lineTo(ef.endX, ef.endY); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    else if(ef.type === 'qiColumn'){
      /* 炁柱：自脚下冲天而起的螺旋气柱 */
      const qcK = ef.t/ef.dur;
      const qcA = qcK < 0.15 ? qcK/0.15 : (1-qcK)/0.85;
      const qcCol = ef.color || '#7dffd4';
      ctx.globalCompositeOperation = 'lighter';
      const qcH = 720;
      const qcW = 78 + Math.sin(ef.t*16)*16;
      /* 外层气柱 */
      ctx.globalAlpha = clamp(qcA,0,1) * 0.85;
      const qcg = ctx.createLinearGradient(ef.x, ef.y, ef.x, ef.y - qcH);
      qcg.addColorStop(0, '#ffffff');
      qcg.addColorStop(0.18, qcCol);
      qcg.addColorStop(0.6, qcCol + 'bb');
      qcg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = qcg;
      ctx.fillRect(ef.x - qcW, ef.y - qcH, qcW*2, qcH);
      /* 核心白柱 */
      ctx.globalAlpha = clamp(qcA,0,1) * 0.9;
      const qcCore = ctx.createLinearGradient(ef.x, ef.y, ef.x, ef.y - qcH*0.8);
      qcCore.addColorStop(0, '#ffffff');
      qcCore.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = qcCore;
      ctx.fillRect(ef.x - qcW*0.3, ef.y - qcH, qcW*0.6, qcH);
      /* 环绕气旋 */
      ctx.globalAlpha = clamp(qcA,0,1) * 0.85;
      ctx.strokeStyle = qcCol; ctx.lineWidth = 5;
      ctx.shadowColor = qcCol; ctx.shadowBlur = _fxBlur(18);
      for(let i=0;i<7;i++){
        const yy = ef.y - 30 - i*100;
        const a = ef.t*7 + i*0.9;
        ctx.beginPath();
        ctx.ellipse(ef.x, yy, qcW*(1.4 - i*0.06), 16, Math.sin(a)*0.25, 0, TAU);
        ctx.stroke();
      }
      /* 地面冲击环 */
      ctx.globalAlpha = clamp(qcA,0,1) * 0.6;
      ctx.lineWidth = 8 * (1-qcK);
      ctx.beginPath(); ctx.ellipse(ef.x, ef.y, 120 + qcK*260, 40 + qcK*90, 0, 0, TAU); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    else if(ef.type === 'palmPrint'){
      /* 金色巨掌：自天拍落 */
      const ppK = ef.t/ef.dur;
      const ppA = ppK < 0.12 ? ppK/0.12 : (1-ppK)/0.88;
      const ppCol = ef.color || '#ffd700';
      const ppS = (ef.scale || 1.0) * (ppK < 0.55 ? lerp(1.5, 1.0, ppK/0.55) : 1.0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(ppA,0,1) * 0.9;
      ctx.translate(ef.x, ef.y - 40*sc);
      ctx.scale(ppS, ppS);
      ctx.shadowColor = ppCol; ctx.shadowBlur = _fxBlur(34);
      const drawPalm = (a)=>{
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = ppCol;
        /* 掌心 */
        ctx.beginPath(); ctx.ellipse(0, 10, 62, 46, 0, 0, TAU); ctx.fill();
        /* 五指 */
        const fingers = [[-46,-30,-0.3,34,16],[ -18,-46,-0.12,44,17],[12,-48,0.05,46,17],[40,-38,0.22,38,15],[62,-14,0.42,26,12]];
        for(const f of fingers){
          ctx.save(); ctx.translate(f[0], f[1]); ctx.rotate(f[2]);
          ctx.beginPath(); ctx.ellipse(0, -f[3]*0.5, f[4]*0.5, f[3]*0.75, 0, 0, TAU); ctx.fill();
          ctx.restore();
        }
        /* 掌心高光 */
        ctx.fillStyle = '#ffffff'; ctx.globalAlpha = clamp(ppA,0,1)*0.45;
        ctx.beginPath(); ctx.ellipse(0, 10, 26, 18, 0, 0, TAU); ctx.fill();
        ctx.restore();
      };
      drawPalm(-0.12);
      ctx.globalAlpha = clamp(ppA,0,1) * 0.35;
      drawPalm(0.16);
      ctx.shadowBlur = 0;
      /* 掌压气流 */
      ctx.globalAlpha = clamp(ppA,0,1) * 0.5;
      ctx.strokeStyle = ppCol; ctx.lineWidth = 5;
      for(let i=0;i<3;i++){
        ctx.beginPath();
        ctx.ellipse(0, 20, 120+i*70+ppK*60, 46+i*26+ppK*24, 0, 0, TAU);
        ctx.stroke();
      }
    }
    else if(ef.type === 'giganticSword'){
      /* 天地一剑：贯穿画面的巨剑虚影 */
      const gsK = ef.t/ef.dur;
      const gsA = gsK < 0.1 ? gsK/0.1 : (1-gsK)/0.9;
      const gsCol = ef.color || '#eaf6ff';
      const fall = gsK < 0.35 ? (1 - gsK/0.35) * 520 : 0;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(gsA,0,1) * 0.92;
      ctx.translate(ef.x, ef.y - fall);
      /* ★ tipDown：剑尖朝下（默认朝上）。御雷真诀等"自天而降"的剑用这个，
         翻转后再上移 780，使剑尖正好落在 ef.y */
      if(ef.tipDown){ ctx.scale(1, -1); ctx.translate(0, -780); }
      ctx.shadowColor = gsCol; ctx.shadowBlur = _fxBlur(44);
      /* 剑身 */
      const gsg = ctx.createLinearGradient(0, -760, 0, 0);
      gsg.addColorStop(0, 'rgba(255,255,255,0)');
      gsg.addColorStop(0.35, gsCol);
      gsg.addColorStop(1, '#ffffff');
      ctx.fillStyle = gsg;
      ctx.beginPath();
      ctx.moveTo(0, -780);
      ctx.lineTo(34, -640);
      ctx.lineTo(26, 40);
      ctx.lineTo(-26, 40);
      ctx.lineTo(-34, -640);
      ctx.closePath();
      ctx.fill();
      /* 剑刃高光 */
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = clamp(gsA,0,1)*0.85;
      ctx.fillRect(-7, -740, 14, 770);
      /* 护手 */
      ctx.globalAlpha = clamp(gsA,0,1);
      ctx.fillStyle = gsCol;
      ctx.fillRect(-96, 34, 192, 20);
      ctx.fillRect(-15, 48, 30, 86);
      ctx.shadowBlur = 0;
    }
    else if(ef.type === 'chainBolt'){
      /* ★ 雷链（天雷剑诀专属）：两点之间拉出锯齿雷光，逐帧抖动 = 电弧跳跃感 */
      const ck = ef.t/ef.dur;
      const ca = ck < 0.15 ? ck/0.15 : (1-ck)/0.85;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(ca, 0, 1);
      ctx.shadowColor = ef.color || '#eaf6ff';
      ctx.shadowBlur = _fxBlur(16);
      ctx.lineCap = 'round';
      const bx1 = ef.x, by1 = ef.y, bx2 = ef.endX, by2 = ef.endY;
      const segs = 7;
      for(let pass = 0; pass < 2; pass++){
        ctx.lineWidth = pass === 0 ? 9 * (1 - ck*0.4) : 3;
        ctx.strokeStyle = pass === 0 ? (ef.color || '#eaf6ff') : '#ffffff';
        ctx.beginPath();
        ctx.moveTo(bx1, by1);
        for(let s = 1; s < segs; s++){
          const t2 = s / segs;
          const jitter = (pass === 0 ? 16 : 8) * (1 - ck);
          ctx.lineTo(bx1 + (bx2-bx1)*t2 + rand(-jitter, jitter), by1 + (by2-by1)*t2 + rand(-jitter, jitter));
        }
        ctx.lineTo(bx2, by2);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    }
    else if(ef.type === 'axeSwing'){
      /* ★ 挥斧：用「手中这把斧」绕握点抡出一道弧（真模型 + 弧光残影）
         ef.a0/a1 = 起止角度（弧度），ef.scale = 尺寸，ef.facing = 朝向 */
      const swK = clamp(ef.t / ef.dur, 0, 1);
      const ease = 1 - Math.pow(1 - swK, 2.4);        /* 起手慢、落斧快 */
      const a0 = ef.a0 !== undefined ? ef.a0 : -2.1;
      const a1 = ef.a1 !== undefined ? ef.a1 : 0.62;
      const cur = a0 + (a1 - a0) * ease;
      const f = ef.facing || 1;
      const S = ef.scale || 1.6;
      const fade = swK > 0.9 ? (1 - swK) / 0.1 : (0.55 + 0.45 * swK);
      const hx = ef.x, hy = ef.y - 74;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(f, 1);
      /* 斧刃扫过的扇形残影 */
      const tail = Math.min(1.15, Math.abs(a1 - a0) * 0.55);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(fade, 0, 1) * 0.42;
      ctx.strokeStyle = ef.color || '#ffb04a';
      ctx.lineWidth = 20 * S * 0.42;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 62 * S, Math.min(cur - tail, cur), Math.max(cur - tail, cur));
      ctx.stroke();
      ctx.globalAlpha = clamp(fade, 0, 1) * 0.75;
      ctx.strokeStyle = '#ffe6bb';
      ctx.lineWidth = 4 * S * 0.42;
      ctx.beginPath();
      ctx.arc(0, 0, 74 * S, Math.min(cur - tail * 0.7, cur), Math.max(cur - tail * 0.7, cur));
      ctx.stroke();
      /* 斧本体 */
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = clamp(fade, 0, 1);
      ctx.rotate(cur);
      ctx.scale(S, S);
      ctx.shadowColor = ef.color || '#ffb04a';
      ctx.shadowBlur = _fxBlur(12);
      drawAxeShape();
      ctx.shadowBlur = 0;
      ctx.restore();
    }
    else if(ef.type === 'axeOrbit'){
      /* ★ 旋风斧：多柄斧影绕身旋转（真斧模型，不再用粒子代替） */
      const ok = ef.t / ef.dur;
      const oa = ok < 0.12 ? ok/0.12 : (1-ok)/0.88;
      const R = ef.r || 120;
      const nAxe = ef.n || 4;
      const spinA = (ef.spin || 7) * ef.t;
      ctx.globalAlpha = clamp(oa, 0, 1);
      ctx.globalCompositeOperation = 'lighter';
      ctx.shadowColor = ef.color || '#ffb04a'; ctx.shadowBlur = _fxBlur(14);
      for(let i = 0; i < nAxe; i++){
        const a = spinA + (i / nAxe) * TAU;
        const ax2 = ef.x + Math.cos(a) * R;
        const ay2 = ef.y + Math.sin(a) * R * 0.42 - 46;
        ctx.save();
        ctx.translate(ax2, ay2);
        ctx.rotate(a + Math.PI / 2);
        ctx.scale(1.05, 1.05);
        drawWeapon('axe', 0, 0, 0);
        ctx.restore();
      }
      ctx.shadowBlur = 0;
    }
    else if(ef.type === 'lightBloom'){
      /* ★ v54：整体预渲染成一张精灵（光核 + 16 条放射线 + 外环），
         每帧只做 1 次旋转缩放 drawImage —— 原来要 1 个径向渐变 + 20 条描边/帧。 */
      const bk = ef.t / ef.dur;
      const ba = bk < 0.12 ? bk/0.12 : (1 - bk)/0.88;
      const col = ef.color || '#ffd166';
      const R = (ef.r || 120) * (0.45 + 0.55 * Math.min(1, bk * 2.2));
      const spr = _sprBurst(col);
      const sz = R * 2.55;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(ba, 0, 1) * 0.95;
      ctx.save();
      ctx.translate(ef.x, ef.y);
      ctx.rotate(bk * 0.5 + (ef.rot || 0));
      ctx.scale(1, 0.8);
      ctx.drawImage(spr, -sz/2, -sz/2, sz, sz);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    else if(ef.type === 'fireLotus'){
      /* ★ 佛怒火莲：绽放中的莲花本体 */
      const lk = ef.t / ef.dur;
      const bloom = Math.min(1, lk / (ef.bloomDur || 0.3));
      const fade = lk > 0.82 ? (1 - lk) / 0.18 : 1;
      drawFireLotusAt(ef.x, ef.y, ef.rot || 0, (ef.scale || 1) * (0.55 + 0.45 * bloom), fade, (ef.spin || 0.7) * ef.t);
    }
    else if(ef.type === 'swordStake'){
      /* ★ 插地剑桩（诛仙剑阵）：手中剑自天而降、剑尖插入地面，留在地上围成剑阵 */
      const sf = ef.scale || 1.5;
      const fallDur = ef.fallDur || 0.32;
      const sk2 = Math.min(1, ef.t / fallDur);
      const ease = 1 - Math.pow(1 - sk2, 3);
      const fallFrom = ef.fromH || 640;
      const yOff = -(1 - ease) * fallFrom;
      const kk = ef.t / ef.dur;
      const fade = kk > 0.86 ? (1 - kk) / 0.14 : 1;
      const col = ef.color || '#c4b0ff';
      ctx.globalAlpha = clamp(fade, 0, 1);
      /* 下落时的剑光柱 */
      if(sk2 < 1){
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(ef.x, ef.y + yOff - 220, ef.x, ef.y + yOff);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.65, col);
        g.addColorStop(1, 'rgba(255,255,255,0.9)');
        ctx.fillStyle = g;
        ctx.fillRect(ef.x - 7, ef.y + yOff - 220, 14, 220);
      }
      ctx.globalCompositeOperation = 'source-over';
      /* 剑本体（手中剑模型，剑尖朝下：旋转 90°，原点抬到剑柄） */
      ctx.save();
      ctx.translate(ef.x, ef.y + yOff - 96 * sf);
      ctx.rotate(Math.PI / 2);
      ctx.scale(sf, sf);
      ctx.globalCompositeOperation = 'lighter';
      ctx.shadowColor = col; ctx.shadowBlur = _fxBlur(18);
      drawWeapon('sword', 0, 0, 0);
      ctx.shadowBlur = 0;
      ctx.restore();
      /* 落地冲击环 */
      if(sk2 >= 1){
        const ik = Math.min(1, (ef.t - fallDur) / 0.45);
        ctx.globalAlpha = clamp(fade * (1 - ik), 0, 1) * 0.85;
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = col; ctx.lineWidth = 4 * (1 - ik);
        ctx.beginPath(); ctx.ellipse(ef.x, ef.y, 40 + ik * 88, 12 + ik * 26, 0, 0, TAU); ctx.stroke();
      }
    }
    else if(ef.type === 'giganticWeapon'){
      /* 巨兵虚影：从天而降的重型武器（巨尺 / 霸王枪） */
      const gwK = ef.t/ef.dur;
      const gwA = gwK < 0.1 ? gwK/0.1 : (1-gwK)/0.9;
      const gwCol = ef.color || '#ff8a20';
      const gwFall = gwK < 0.4 ? (1 - gwK/0.4) * 600 : 0;
      const gwS = ef.scale || 4.0;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(gwA,0,1) * 0.95;
      ctx.translate(ef.x, ef.y - gwFall);
      /* ★ 朝向镜像：f=-1 时刀尖/枪尖翻向左侧敌人（ef.f 由技能按施法者朝向传入） */
      ctx.scale(ef.f || 1, 1);
      ctx.rotate(ef.rot || 0);
      ctx.shadowColor = gwCol; ctx.shadowBlur = _fxBlur(40);
      ctx.scale(gwS, gwS);
      drawWeapon(ef.weaponType || 'blade', 0, 0, 0);
      ctx.shadowBlur = 0;
      /* 落点冲击环 */
      if(gwK > 0.35){
        const ik = (gwK - 0.35) / 0.65;
        ctx.save();
        ctx.rotate(-(ef.rot || 0));
        ctx.globalAlpha = clamp(1-ik,0,1) * 0.7;
        ctx.strokeStyle = gwCol; ctx.lineWidth = 8*(1-ik);
        ctx.beginPath(); ctx.ellipse(0, 0, 80 + ik*360, 30 + ik*120, 0, 0, TAU); ctx.stroke();
        ctx.restore();
      }
    }
    else if(ef.type === 'dharmaWheel' || ef.type === 'qiCharge' || ef.type === 'enemyCastRing'){
      /* 兜底：不放任何绘制，避免未知特效穿透到默认分支 */
    }
    ctx.restore();
  }
}

/* ★v92 炸弹专家：头顶一排炸弹安装标记
   按弹种分列（普/燃/霰/穿/集/核），每种独立图标 + 数量；
   刚装绿色 → 7秒后黄色 → 15秒后红色，最后5秒在标记上方显示倒计时。 */
function drawBombMarksOn(ent, sourceBombs){
  /* ★v112 支持传入全局雷场炸弹数组（刷图时在玩家头顶画一次汇总），
     不传则用实体自身的 bombs（PK 单体挂弹，画在对手头顶）。 */
  const bs = sourceBombs || (ent && ent.bombs);
  if(!bs || !bs.length || typeof BOMB_TYPES === 'undefined') return;
  const now = (G && G.t) || 0;
  const groups = {};
  for(const b of bs){ if(!groups[b.type]) groups[b.type] = []; groups[b.type].push(b); }
  /* ★v99 固定展示 6 种标记（普攻雷管也算一种）：未安装的灰显占位，
     玩家一眼看出「还差哪种没叠」，也凑齐六格才有收集感。 */
  const types = BOMB_ORDER;
  const iw = 26, ih = 26, gap = 4;
  const totalW = types.length*iw + (types.length-1)*gap;
  const x0 = -totalW/2, y = -58;
  for(let i=0;i<types.length;i++){
    const type = types[i], arr = groups[type] || [];
    const cfg = BOMB_TYPES[type] || BOMB_TYPES.normal;
    /* 该弹种最早到期的一颗决定警戒色与倒计时；未安装则灰显 */
    let soonest = arr[0];
    for(const b of arr) if(b.until < soonest.until) soonest = b;
    const age = arr.length ? now - soonest.at : 0;
    const left = arr.length ? Math.max(0, soonest.until - now) : 99;
    const col = !arr.length ? '#4a525d' : (age < 7 ? '#49e07d' : (age < 15 ? '#ffd23f' : '#ff4a4a'));
    const x = x0 + i*(iw+gap);
    ctx.fillStyle = 'rgba(4,7,11,0.84)';
    ctx.beginPath(); ctx.roundRect(x, y, iw, ih, 4); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
    /* 每种炸弹专门图标：不同几何外框 + 简写字，一眼可分 */
    ctx.save(); ctx.translate(x+iw/2, y+ih/2 - 3); ctx.scale(iw/19, ih/19);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.3;
    if(type === 'normal'){
      /* 普攻 = 引爆雷管：圆弹体 + 引信 + 溅射火花，六种里唯一的「点火起手」图标 */
      ctx.beginPath(); ctx.arc(0,1,5.5,0,TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(1,-4); ctx.lineTo(3.5,-8); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3.5,-8); ctx.lineTo(1.5,-10.5); ctx.moveTo(3.5,-8); ctx.lineTo(6.2,-10);
      ctx.moveTo(3.5,-8); ctx.lineTo(5.5,-5.8); ctx.stroke();
    } else if(type === 'fire'){
      ctx.beginPath(); ctx.moveTo(0,-8); ctx.quadraticCurveTo(6,-3,5,4);
      ctx.quadraticCurveTo(0,8,-5,4); ctx.quadraticCurveTo(-6,-3,0,-8); ctx.stroke();
    } else if(type === 'scatter'){
      for(let k=-1;k<=1;k++){ ctx.beginPath(); ctx.moveTo(k*3,-6); ctx.lineTo(k*5,6); ctx.stroke(); }
    } else if(type === 'pierce'){
      ctx.beginPath(); ctx.moveTo(0,-9); ctx.lineTo(5,0); ctx.lineTo(0,9); ctx.lineTo(-5,0); ctx.closePath(); ctx.stroke();
    } else if(type === 'cluster'){
      for(let k=0;k<3;k++){ ctx.beginPath(); ctx.arc((k-1)*4.5, k%2?3:-3, 2.8, 0, TAU); ctx.stroke(); }
    } else if(type === 'nuke'){
      ctx.beginPath();
      for(let k=0;k<10;k++){ const a=k/10*TAU, r=k%2?4:8.5; k ? ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r) : ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r); }
      ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = col; ctx.font = 'bold 11px "Microsoft YaHei"'; ctx.textAlign = 'center';
    ctx.fillText(cfg.short, x+iw/2, y+ih-3);
    /* 数量角标 */
    if(arr.length > 1){
      ctx.fillStyle = 'rgba(0,0,0,0.9)'; ctx.beginPath(); ctx.arc(x+iw-1, y+2, 8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px "Microsoft YaHei"';
      ctx.fillText(String(arr.length), x+iw-1, y+6);
    }
    /* 最后 5 秒：在该弹种标记上方显示倒计时 */
    if(left <= 5){
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px "Microsoft YaHei"';
      ctx.fillText(String(Math.ceil(left)), x+iw/2, y-6);
    }
  }
}

/* ★★v129 异常状态持续光环：只读状态 until，不依赖 addEffect 的演示动画时长。
   只要技能状态还没到期，冰霜/流血/丹火/束缚等外观就会一直挂在目标身上。 */
function collectStatusAuraItems(ent, now){
  const list = [];
  const push = (kind, name, color, until, strength)=>{
    if(!until || (isFinite(until) && now >= until)) return;
    if(list.some(x => x.kind === kind)) return;
    list.push({kind, name:name||kind, color:color||'#ffffff', until, strength:strength||1});
  };
  if(ent.roleFxList && ent.roleFxList.length){
    for(const fx of ent.roleFxList){
      if(!fx.permanent && now >= fx.until) continue;
      const nm = fx.name || '异常';
      const kind = (typeof getRoleFxVisualKind === 'function') ? getRoleFxVisualKind(fx) : 'generic';
      push(kind, nm, fx.color, fx.until, 1);
    }
  }
  if(ent.roleBlaze && now < ent.roleBlaze.until){
    push('blaze', ent.roleBlaze.name || '熊熊烈火', ent.roleBlaze.color || '#ff9a2e', ent.roleBlaze.until, 1.4);
  }
  const cs = ent.cbState;
  if(cs && now < cs.until){
    if(cs.kind === 'freeze' || cs.kind === 'root') push('frost', cs.name || '冰封', cs.color || '#8fd6ff', cs.until, 1.3);
    else if(cs.kind === 'bind') push('bind', cs.name || '束缚', cs.color || '#7ed957', cs.until, 1.1);
    else if(cs.kind === 'silence') push('silence', cs.name || '禁技', cs.color || '#ffe066', cs.until, 1);
    else if(cs.kind === 'chaos') push('chaos', cs.name || '乱心', cs.color || '#b388ff', cs.until, 1);
    else if(cs.kind === 'blind') push('blind', cs.name || '致盲', cs.color || '#ff5fa2', cs.until, 1);
    else if(cs.kind === 'dot' || cs.kind === 'hurt') push('bleed', cs.name || '流血', cs.color || '#ff3355', cs.until, 0.9);
    else push('generic', cs.name || '异常', cs.color || '#8fd6ff', cs.until, 1);  /* ★ v138 差异化异常兜底显示 */
  }
  if((ent.rootT||0) > 0) push('frost', '禁锢', ent.rootColor || '#8fd6ff', now + ent.rootT, 1.2);
  if((ent.bindUntil||0) > now) push('bind', '束缚', '#7ed957', ent.bindUntil, 1);
  if((ent.atkSlowUntil||0) > now) push('slow', '攻速削弱', '#a8c7ff', ent.atkSlowUntil, 0.8);
  if(!list.length && ent.elemFx && now < ent.elemFx.until){
    push('generic', ent.elemFx.name || '异常', ent.elemFx.color || '#8fd6ff', ent.elemFx.until, 1);
  }
  return list;
}
function drawStatusAura(ent){
  if(!ent || ent.dead || (!ent.isPlayer && ent.alive === false)) return;
  const now = G ? (G.t||0) : 0;
  const items = collectStatusAuraItems(ent, now);
  if(!items.length) return;
  const sc = depthScale(ent.y) * (ent.scale||1);
  const cx = ent.x, gy = ent.y + 2;
  const midY = ent.y - (ent.h||0) - 82*sc;
  const headY = ent.y - (ent.h||0) - 142*sc;
  const t = now * 3.2;
  ctx.save();
  for(let i=0;i<items.length;i++){
    const it = items[i], col = it.color || '#ffffff', st = it.strength || 1;
    const pulse = 0.5 + 0.5*Math.sin(t + i*1.7);
    ctx.lineWidth = (1.8 + pulse*1.2) * st;
    const isFire = (it.kind === 'burn' || it.kind === 'blaze');
    ctx.strokeStyle = hexA(col, isFire ? (0.38 + pulse*0.26) : (0.18 + pulse*0.16));
    ctx.fillStyle = hexA(col, isFire ? (0.20 + pulse*0.16) : (0.10 + pulse*0.08));
    /* 所有异常都有脚底持续环：这是判断“状态还在”的主视觉。 */
    ctx.beginPath();
    ctx.ellipse(cx, gy, (34 + i*7)*sc, (10 + i*2)*sc, 0, 0, TAU);
    ctx.fill(); ctx.stroke();

    if(it.kind === 'frost'){
      for(let k=0;k<5;k++){
        const a = t*0.35 + k*TAU/5;
        const rx = cx + Math.cos(a)*(35+10*pulse)*sc;
        const ry = midY + Math.sin(a)*(46+8*pulse)*sc;
        ctx.beginPath(); ctx.moveTo(rx, ry-12*sc); ctx.lineTo(rx+8*sc, ry); ctx.lineTo(rx, ry+14*sc); ctx.lineTo(rx-8*sc, ry); ctx.closePath();
        ctx.stroke(); ctx.fill();
      }
    } else if(it.kind === 'bleed'){
      for(let k=0;k<6;k++){
        const ox = ((k*23 + Math.floor(t*8)) % 90 - 45) * sc;
        const oy = gy - ((k*13) % 18) * sc;
        ctx.beginPath(); ctx.ellipse(cx+ox, oy, 3.2*sc, 5.2*sc, 0.25, 0, TAU); ctx.fill();
      }
    } else if(it.kind === 'burn' || it.kind === 'blaze'){
      const n = it.kind === 'blaze' ? 9 : 6;
      for(let k=0;k<n;k++){
        const ox = (k - (n-1)/2) * 12 * sc;
        const hgt = (38 + ((k*17)%26) + pulse*14) * sc;
        ctx.beginPath();
        ctx.moveTo(cx+ox, gy);
        ctx.quadraticCurveTo(cx+ox-10*sc, gy-hgt*0.55, cx+ox+4*sc, gy-hgt);
        ctx.quadraticCurveTo(cx+ox+12*sc, gy-hgt*0.52, cx+ox, gy);
        ctx.stroke(); ctx.fill();
      }
    } else if(it.kind === 'bind'){
      ctx.setLineDash([8*sc, 6*sc]);
      for(let k=-1;k<=1;k+=2){
        ctx.beginPath(); ctx.moveTo(cx + k*28*sc, gy - 4*sc); ctx.lineTo(cx + k*18*sc, midY + 12*sc); ctx.stroke();
      }
      ctx.setLineDash([]);
    } else if(it.kind === 'silence'){
      ctx.beginPath(); ctx.arc(cx, headY, (26+6*pulse)*sc, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx-18*sc, headY); ctx.lineTo(cx+18*sc, headY); ctx.stroke();
    } else if(it.kind === 'blind'){
      ctx.beginPath(); ctx.ellipse(cx, headY, 24*sc, 10*sc, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx-26*sc, headY+12*sc); ctx.lineTo(cx+26*sc, headY-12*sc); ctx.stroke();
    } else if(it.kind === 'shock'){
      for(let k=0;k<4;k++){
        const ox = (k-1.5)*18*sc;
        ctx.beginPath(); ctx.moveTo(cx+ox, midY-18*sc); ctx.lineTo(cx+ox-8*sc, midY+2*sc); ctx.lineTo(cx+ox+5*sc, midY+2*sc); ctx.lineTo(cx+ox-4*sc, midY+22*sc); ctx.stroke();
      }
    } else if(it.kind === 'chaos'){
      for(let k=0;k<3;k++){
        const rr = (18 + k*12 + 5*pulse)*sc;
        ctx.beginPath(); ctx.arc(cx, midY, rr, t*0.8 + k*2.0, t*0.8 + k*2.0 + Math.PI*1.25); ctx.stroke();
      }
    } else if(it.kind === 'shadow'){
      for(let k=0;k<5;k++){
        const a = t*0.28 + k*TAU/5;
        const ox = Math.cos(a)*(26+10*pulse)*sc;
        const oy = midY + Math.sin(a)*(34+8*pulse)*sc;
        ctx.beginPath(); ctx.arc(cx+ox, oy, (8+3*pulse)*sc, 0, TAU); ctx.stroke(); ctx.fill();
      }
    } else if(it.kind === 'wind' || it.kind === 'slow'){
      for(let k=0;k<4;k++){
        const oy = midY - 24*sc + k*18*sc;
        ctx.beginPath();
        ctx.moveTo(cx - (32+8*pulse)*sc, oy);
        ctx.quadraticCurveTo(cx, oy + 8*sc, cx + (32+8*pulse)*sc, oy);
        ctx.stroke();
      }
    } else if(it.kind === 'vuln'){
      ctx.beginPath();
      ctx.moveTo(cx, midY - (42+8*pulse)*sc);
      ctx.lineTo(cx + (30+6*pulse)*sc, midY);
      ctx.lineTo(cx, midY + (42+8*pulse)*sc);
      ctx.lineTo(cx - (30+6*pulse)*sc, midY);
      ctx.closePath(); ctx.stroke(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(cx, midY, (38+8*pulse)*sc, (50+10*pulse)*sc, 0, 0, TAU); ctx.stroke();
    }
  }
  ctx.restore();
}
function drawAllStatusAuras(){
  if(!G) return;
  if(G.player && !G.player.dead) drawStatusAura(G.player);
  if(G.player2 && !G.player2.dead) drawStatusAura(G.player2);
  for(const e of G.enemies){
    if(e && e.alive !== false && !e.dead) drawStatusAura(e);
  }
  drawGhostSkulls();   /* ★v171 森罗鬼杖：永久骷髅鬼卒常驻绘制 */
  if(typeof drawHerbFields === 'function') drawHerbFields();   /* ★v177 百草药囊：地面药材场 */
  if(typeof drawSwordQi === 'function') drawSwordQi();         /* ★v177 青锋剑：剑气虚影 */
  if(typeof drawJiangshiRage === 'function') drawJiangshiRage(); /* ★v177 尸王血爪：狂暴血环 */
  if(typeof drawJiangshiReviveFx === 'function') drawJiangshiReviveFx(); /* ★v179 尸王血爪：复活演出持续特效 */
  if(typeof drawZitherMelody === 'function') drawZitherMelody(); /* ★v182 焦尾琴：曲谱与当前点亮音符提示 */
  if(typeof drawPoetQuiz === 'function') drawPoetQuiz();         /* ★v187 折扇（诗客）：头顶诗词问答与 5/6 选项 */
  if(typeof drawMolePhantoms === 'function') drawMolePhantoms(); /* ★v195 捶地鼠：敌方头顶常驻老鼠虚影 */
  if(typeof drawPainterResult === 'function') drawPainterResult(); /* ★v194 狼毫笔：临摹中状态与评分结果卡 */
}


/* ★v177 百草药囊：地面药材场绘制（毒浆/藤蔓/药雾/药露/灼地/余烬毒云），纯Canvas几何 */
function drawHerbFields(){
  if(!G || !G.herbFields || !G.herbFields.length) return;
  const now = G.t || 0;
  for(const f of G.herbFields){
    const sc = depthScale(f.y) * 1.0;
    const left = (f.until || 0) - now;
    const fade = Math.max(0, Math.min(1, left / 0.8));
    const pulse = 0.5 + 0.5 * Math.sin(now * 3 + (f.phase || 0));
    const rx = f.r * sc, ry = f.r * 0.58 * sc;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.globalAlpha = fade;
    if(f.kind === 'poison'){
      /* 毒浆：暗紫绿沼泽 + 冒泡 */
      const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
      gr.addColorStop(0, 'rgba(179,136,255,0.42)');
      gr.addColorStop(0.65, 'rgba(126,217,87,0.26)');
      gr.addColorStop(1, 'rgba(126,217,87,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(216,255,154,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.86, ry * 0.86, 0, 0, TAU); ctx.stroke();
      for(let k = 0; k < 5; k++){
        const a = now * 0.7 + k * 1.26 + (f.phase || 0);
        const px = Math.cos(a) * rx * 0.55, py = Math.sin(a) * ry * 0.55;
        const br = (2 + (k % 3) * 1.6 + pulse * 1.4) * sc;
        ctx.strokeStyle = 'rgba(216,255,154,' + (0.35 + pulse * 0.4) + ')';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(px, py, br, 0, TAU); ctx.stroke();
      }
    } else if(f.kind === 'vine'){
      /* 藤蔓：放射状缠绕藤条 + 紫/绿芽点 */
      ctx.fillStyle = 'rgba(126,217,87,0.15)';
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.9, ry * 0.9, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(126,217,87,0.88)';
      ctx.lineWidth = 3 * sc; ctx.lineCap = 'round';
      for(let k = 0; k < 6; k++){
        const a = (k / 6) * TAU + (f.phase || 0) + Math.sin(now * 1.5 + k) * 0.15;
        const ex = Math.cos(a) * rx * 0.82, ey = Math.sin(a) * ry * 0.82;
        const mx = Math.cos(a + 0.7) * rx * 0.45, my = Math.sin(a + 0.7) * ry * 0.45 - 8 * sc;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(mx, my, ex, ey);
        ctx.stroke();
        ctx.fillStyle = k % 2 ? 'rgba(179,136,255,0.9)' : 'rgba(216,255,154,0.9)';
        ctx.beginPath(); ctx.arc(ex, ey, (3 + pulse * 1.5) * sc, 0, TAU); ctx.fill();
      }
    } else if(f.kind === 'mist'){
      /* 药雾：紫绿半透明雾团 + 虚线范围圈 */
      for(let k = 0; k < 4; k++){
        const ox = Math.sin(now * 0.8 + k * 1.7 + (f.phase || 0)) * rx * 0.45;
        const oy = Math.cos(now * 0.6 + k * 2.1) * ry * 0.3;
        const rr = rx * (0.55 + 0.12 * Math.sin(now * 1.3 + k));
        const gr = ctx.createRadialGradient(ox, oy, 2, ox, oy, rr);
        gr.addColorStop(0, 'rgba(179,136,255,0.22)');
        gr.addColorStop(0.7, 'rgba(126,217,87,0.12)');
        gr.addColorStop(1, 'rgba(179,136,255,0)');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.ellipse(ox, oy, rr, rr * 0.55, 0, 0, TAU); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(179,136,255,0.45)';
      ctx.setLineDash([6 * sc, 5 * sc]); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.9, ry * 0.9, 0, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    } else if(f.kind === 'dew'){
      /* 药露：金绿光晕 + 环绕露珠 */
      const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
      gr.addColorStop(0, 'rgba(255,233,168,0.35)');
      gr.addColorStop(0.7, 'rgba(126,217,87,0.18)');
      gr.addColorStop(1, 'rgba(126,217,87,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,233,168,0.8)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.78, ry * 0.78, 0, 0, TAU); ctx.stroke();
      for(let k = 0; k < 6; k++){
        const a = (k / 6) * TAU + now * 0.6;
        const px = Math.cos(a) * rx * 0.55, py = Math.sin(a) * ry * 0.55 - 2 * sc;
        ctx.fillStyle = 'rgba(255,246,200,' + (0.55 + pulse * 0.35) + ')';
        ctx.beginPath(); ctx.arc(px, py, (2.6 + pulse) * sc, 0, TAU); ctx.fill();
      }
    } else if(f.kind === 'scorch'){
      /* 灼地：焦黑地面 + 橙色裂纹 + 火星 */
      const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
      gr.addColorStop(0, 'rgba(60,22,10,0.62)');
      gr.addColorStop(0.75, 'rgba(90,30,10,0.42)');
      gr.addColorStop(1, 'rgba(90,30,10,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,138,58,' + (0.55 + pulse * 0.4) + ')';
      ctx.lineWidth = 2 * sc;
      for(let k = 0; k < 5; k++){
        const a = (k / 5) * TAU + (f.phase || 0);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rx * 0.2, Math.sin(a) * ry * 0.2);
        ctx.lineTo(Math.cos(a + 0.3) * rx * 0.55, Math.sin(a + 0.3) * ry * 0.55);
        ctx.lineTo(Math.cos(a - 0.12) * rx * 0.85, Math.sin(a - 0.12) * ry * 0.85);
        ctx.stroke();
      }
      for(let k = 0; k < 4; k++){
        const a = now * 1.2 + k * 1.7;
        const px = Math.cos(a) * rx * 0.5, py = -Math.abs(Math.sin(now * 2 + k)) * 20 * sc;
        ctx.fillStyle = 'rgba(255,176,74,' + (0.4 + pulse * 0.4) + ')';
        ctx.beginPath(); ctx.arc(px, py, (2 + (k % 2) * 1.5) * sc, 0, TAU); ctx.fill();
      }
    } else if(f.kind === 'ember'){
      /* 余烬毒云：橙紫旋转云团 + 火环 */
      for(let k = 0; k < 4; k++){
        const a = now * 1.1 + k * TAU / 4 + (f.phase || 0);
        const ox = Math.cos(a) * rx * 0.35, oy = Math.sin(a) * ry * 0.3;
        const rr = rx * 0.6;
        const gr = ctx.createRadialGradient(ox, oy, 2, ox, oy, rr);
        gr.addColorStop(0, 'rgba(255,138,58,0.22)');
        gr.addColorStop(0.6, 'rgba(179,136,255,0.14)');
        gr.addColorStop(1, 'rgba(255,138,58,0)');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.ellipse(ox, oy, rr, rr * 0.55, 0, 0, TAU); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,176,74,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.85, ry * 0.85, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }
}

/* ★v177/v180 青锋剑：剑气虚影（真实剑模型 + 流光飘带拖尾 + 剑尖寒芒 + 命中斜刺爆闪） */
function drawSwordQi(){
  if(!G) return;
  /* 命中爆闪：沿攻角方向刺入的剑气剑芒 */
  if(G.swordQiHits && G.swordQiHits.length){
    for(const hb of G.swordQiHits){
      const k = Math.min(1, hb.t / hb.life), inv = 1 - k;
      const len = (hb.big ? 82 : 58) * (0.6 + k * 0.7);
      ctx.save();
      ctx.translate(hb.x, hb.y); ctx.rotate(hb.rot);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = inv * 0.95;
      ctx.fillStyle = 'rgba(120,220,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(-len * 0.55, 0);
      ctx.quadraticCurveTo(0, -7 - k * 4, len, 0);
      ctx.quadraticCurveTo(0, 7 + k * 4, -len * 0.55, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(235,252,255,0.95)';
      ctx.beginPath();
      ctx.moveTo(-len * 0.45, 0);
      ctx.quadraticCurveTo(0, -2.2 - k * 1.6, len * 1.05, 0);
      ctx.quadraticCurveTo(0, 2.2 + k * 1.6, -len * 0.45, 0);
      ctx.fill();
      if(hb.big){
        ctx.strokeStyle = 'rgba(220,248,255,' + (inv * 0.85) + ')';
        ctx.lineWidth = 1.6;
        const rw = 12 + k * 28;
        ctx.beginPath(); ctx.moveTo(0, -rw * 0.55); ctx.lineTo(0, rw * 0.55); ctx.stroke();
      }
      ctx.restore();
    }
  }
  if(!G.swordQi || !G.swordQi.length) return;
  for(const q of G.swordQi){
    if(q.delay > 0) continue;
    const sc = (typeof depthScale === 'function' ? depthScale(q.y) : 1);
    const col = q.col || '#9fe6ff';
    /* 流光飘带拖尾：由尾到头逐渐加宽、加亮，叠加发光 */
    if(q.trail && q.trail.length >= 2){
      const tr = q.trail, n = tr.length;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for(let pass = 0; pass < 2; pass++){
        for(let i = 0; i < n - 1; i++){
          const p0 = tr[i], p1 = tr[i + 1];
          const f = (i + 1) / (n - 1);
          ctx.strokeStyle = pass === 0 ? hexA(col, 0.10 + f * 0.16) : 'rgba(232,250,255,' + (0.10 + f * 0.55) + ')';
          ctx.lineWidth = (pass === 0 ? (2 + f * 10) : (0.8 + f * 3.2)) * sc;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
      }
      const tail = tr[0];
      ctx.fillStyle = hexA(col, 0.5);
      ctx.beginPath(); ctx.arc(tail.x, tail.y, 2.2 * sc, 0, TAU); ctx.fill();
      ctx.restore();
    }
    /* 剑身灵光 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(q.x, q.y, 2, q.x, q.y, 52 * sc);
    gr.addColorStop(0, 'rgba(190,242,255,0.42)');
    gr.addColorStop(0.45, 'rgba(120,215,255,0.16)');
    gr.addColorStop(1, 'rgba(120,215,255,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q.x, q.y, 52 * sc, 0, TAU); ctx.fill();
    ctx.restore();
    /* 剑模型虚影 */
    ctx.save();
    ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.scale(1.22 * sc, 1.22 * sc);
    ctx.globalAlpha = 0.92;
    drawWeapon('sword', 0, 0, 0);
    ctx.restore();
    /* 剑尖寒芒 */
    ctx.save();
    ctx.translate(q.x, q.y); ctx.rotate(q.rot);
    ctx.globalCompositeOperation = 'lighter';
    const tip = 42 * sc;
    const tg2 = ctx.createRadialGradient(tip, 0, 0, tip, 0, 16 * sc);
    tg2.addColorStop(0, 'rgba(255,255,255,0.85)');
    tg2.addColorStop(1, 'rgba(160,235,255,0)');
    ctx.fillStyle = tg2; ctx.beginPath(); ctx.arc(tip, 0, 16 * sc, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

/* ★v185 焦尾琴：头顶随机音符数字（展示→消失→凭记忆按顺序点技能1~5→按完自动结算，越快伤害越高） */
function drawZitherMelody(){
  if(!G) return;
  if(!G._zitherAbandons) G._zitherAbandons = [];
  G._zitherAbandons.length = 0;
  const ents = [];
  if(G.player && !G.player.dead) ents.push(G.player);
  if(G.isPvp && G.player2 && !G.player2.dead) ents.push(G.player2);
  for(const p of ents){
    const w = WEAPONS[p.weaponIdx];
    if(!w || w.id !== 'zither') continue;
    const st = p.zither;
    if(!st || !st.seq || !st.seq.length || st.phase === 'idle') continue;
    const sc = depthScale(p.y) * (p.scale || 1);
    const now = G.t || 0;
    const pulse = 0.5 + 0.5 * Math.sin(now * 8);
    const bx = p.x, by = p.y - (p.h || 0) - 152 * sc;
    const n = st.seq.length;
    const zres = (typeof zitherScore === 'function') ? zitherScore(p) : null;
    const speedName = zres ? zres.speedName : (typeof ZITHER_SPEED_NAMES !== 'undefined' && ZITHER_SPEED_NAMES[st.speedIdx]) || '慢';
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    /* 曲名 + 音符数 */
    ctx.font = 'bold 12px "Microsoft YaHei"';
    const head = '《' + st.title + '》 ' + n + '音·' + speedName;
    const hw = ctx.measureText(head).width + 18;
    ctx.fillStyle = 'rgba(20,10,34,0.84)';
    ctx.beginPath(); ctx.roundRect(bx - hw / 2, by - 72, hw, 18, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(179,136,255,0.75)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#e6d9ff';
    ctx.fillText(head, bx, by - 63);

    const gap = 30;
    const x0 = bx - (n - 1) * gap / 2;
    if(st.phase === 'cooldown'){
      /* 放弃后 10 秒冷却：头顶显示倒计时，不出现数字 */
      const left = Math.max(0, (st.cooldownUntil || 0) - now);
      const cw = 156;
      ctx.fillStyle = 'rgba(30,10,14,0.88)';
      ctx.beginPath(); ctx.roundRect(bx - cw / 2, by - 46, cw, 42, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,110,0.75)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.font = 'bold 13px "Microsoft YaHei"';
      ctx.fillStyle = '#ffb0a0';
      ctx.fillText('已放弃本轮', bx, by - 31);
      ctx.font = 'bold 15px "Microsoft YaHei"';
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('下一轮 ' + left.toFixed(1) + 's 后开始', bx, by - 13);
      ctx.restore();
      continue;
    }
    /* 行末『弃』按钮：点击放弃本轮，下一轮冷却10秒 */
    if(st.phase === 'show' || (st.phase === 'input' && !st.done)){
      const ax = x0 + (n - 1) * gap + 36, ay = by - 32;
      const abg = ctx.createRadialGradient(ax, ay, 2, ax, ay, 24);
      abg.addColorStop(0, 'rgba(255,110,100,0.22)');
      abg.addColorStop(1, 'rgba(255,110,100,0)');
      ctx.fillStyle = abg;
      ctx.beginPath(); ctx.arc(ax, ay, 24, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(54,16,22,0.94)';
      ctx.beginPath(); ctx.arc(ax, ay, 13, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,138,122,0.9)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(ax, ay, 13, 0, TAU); ctx.stroke();
      ctx.font = 'bold 12px "Microsoft YaHei"';
      ctx.fillStyle = '#ffd0c4';
      ctx.fillText('弃', ax, ay + 1);
      ctx.font = 'bold 9px "Microsoft YaHei"';
      ctx.fillStyle = 'rgba(255,190,170,0.8)';
      ctx.fillText('放弃', ax, ay + 23);
      G._zitherAbandons.push({ p, x: ax, y: ay, r: 26 });
    }
    if(st.phase === 'show' && now < (st.showUntil || 0)){
      const remain = Math.max(0, st.showUntil - now);
      const ratio = st.showDur > 0 ? Math.max(0, Math.min(1, remain / st.showDur)) : 0;
      for(let k = 0; k < n; k++){
        const num = (st.seq[k] || 0) + 1;
        const px = x0 + k * gap, py = by - 32;
        const gr = ctx.createRadialGradient(px, py, 2, px, py, 28);
        gr.addColorStop(0, 'rgba(255,233,168,' + (0.30 + pulse * 0.20) + ')');
        gr.addColorStop(1, 'rgba(255,233,168,0)');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(px, py, 28, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(44,26,10,0.94)';
        ctx.beginPath(); ctx.arc(px, py, 15, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(px, py, 15, 0, TAU); ctx.stroke();
        ctx.font = 'bold 18px "Microsoft YaHei"';
        ctx.fillStyle = '#fff6c8';
        ctx.fillText(String(num), px, py + 1);
      }
      /* 消失倒计时条 */
      const bw = Math.max(90, n * gap);
      const bx0 = bx - bw / 2;
      ctx.fillStyle = 'rgba(10,6,20,0.75)';
      ctx.beginPath(); ctx.roundRect(bx0, by - 8, bw, 6, 3); ctx.fill();
      ctx.fillStyle = ratio > 0.35 ? '#ffd166' : '#ff6a5a';
      ctx.beginPath(); ctx.roundRect(bx0, by - 8, Math.max(0, bw * ratio), 6, 3); ctx.fill();
      ctx.font = 'bold 12px "Microsoft YaHei"';
      ctx.fillStyle = ratio > 0.35 ? '#e6d9ff' : '#ff8a7a';
      ctx.fillText('记住顺序！数字即将消失 ' + remain.toFixed(1) + 's（记不住可点「弃」或按6，冷却10秒）', bx, by + 10);
    } else if(st.phase === 'input' && !st.done){
      /* 输入阶段：数字已消失，只显示进度点；显示输入计时 */
      for(let k = 0; k < n; k++){
        const px = x0 + k * gap, py = by - 32;
        const isDone = k < st.idx;
        const isCur = k === st.idx;
        const rr = isCur ? (13 + pulse * 2.4) : 10;
        if(isCur){
          const gr = ctx.createRadialGradient(px, py, 2, px, py, rr * 2.2);
          gr.addColorStop(0, 'rgba(255,233,168,' + (0.5 + pulse * 0.3) + ')');
          gr.addColorStop(1, 'rgba(255,233,168,0)');
          ctx.fillStyle = gr;
          ctx.beginPath(); ctx.arc(px, py, rr * 2.2, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = isDone ? 'rgba(80,48,16,0.92)' : 'rgba(26,16,46,0.88)';
        ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill();
        ctx.strokeStyle = isDone ? '#ffd166' : (isCur ? '#ffe9a8' : 'rgba(179,136,255,0.6)');
        ctx.lineWidth = isCur ? 2.4 : 1.5;
        ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.stroke();
        if(isDone){
          ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px - 4, py); ctx.lineTo(px - 1, py + 4); ctx.lineTo(px + 5, py - 4);
          ctx.stroke();
        } else if(isCur){
          ctx.font = 'bold 14px "Microsoft YaHei"';
          ctx.fillStyle = '#fff6c8';
          ctx.fillText('?', px, py + 1);
        }
      }
      const el = Math.max(0, now - (st.inputStartT || now));
      ctx.font = 'bold 13px "Microsoft YaHei"';
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('凭记忆按顺序点 1~5（已按 ' + st.idx + '/' + n + '  用时 ' + el.toFixed(1) + 's）', bx, by + 2);
      ctx.font = 'bold 11px "Microsoft YaHei"';
      ctx.fillStyle = 'rgba(230,217,255,0.8)';
      ctx.fillText('按完自动结算 · 越快伤害越高 · 记不住点「弃」或按6放弃(冷却10秒)', bx, by + 18);
    } else if(st.done || st.phase === 'settling'){
      for(let k = 0; k < n; k++){
        const px = x0 + k * gap, py = by - 32;
        ctx.fillStyle = 'rgba(80,48,16,0.92)';
        ctx.beginPath(); ctx.arc(px, py, 11, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(px, py, 11, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px - 4, py); ctx.lineTo(px - 1, py + 4); ctx.lineTo(px + 5, py - 4);
        ctx.stroke();
      }
      ctx.font = 'bold 15px "Microsoft YaHei"';
      ctx.fillStyle = '#ffd166';
      ctx.fillText('曲终！自动结算中…', bx, by + 4);
    }
    ctx.restore();
  }
}

/* ★v177 尸王血爪：狂暴状态脚底血环与周身血气 */
function drawJiangshiRage(){
  if(!G) return;
  const list = [];
  if(G.player && !G.player.dead && G.player.jiangshiRage) list.push(G.player);
  if(G.isPvp && G.player2 && !G.player2.dead && G.player2.jiangshiRage) list.push(G.player2);
  if(!list.length) return;
  const now = G.t || 0;
  for(const p of list){
    const sc = depthScale(p.y) * (p.scale || 1);
    const pulse = 0.5 + 0.5 * Math.sin(now * 5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,74,90,' + (0.35 + pulse * 0.35) + ')';
    ctx.lineWidth = (2 + pulse * 1.5) * sc;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, (46 + pulse * 8) * sc, (14 + pulse * 2) * sc, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(200,30,50,' + (0.10 + pulse * 0.08) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y - (p.h || 0) - 62 * sc, (52 + pulse * 6) * sc, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

/* ★v171 森罗鬼杖：永久骷髅头（追咬敌人直到敌人死亡），纯Canvas几何绘制 */
function drawGhostSkulls(){
  if(!G || !G.ghostSkulls || !G.ghostSkulls.length) return;
  const now = G.t || 0;
  const bone = '#dff5e8', fire = '#39d9a0';
  for(const s of G.ghostSkulls){
    const sc = depthScale(s.y || 575) * 0.82;
    const bob = Math.sin(now*4 + (s.phase||0)) * 4;
    const sx = s.x, sy = (s.y || 575) - 44 + bob - ((s.h||60) - 70) * 0.2;
    ctx.save();
    ctx.translate(sx, sy); ctx.scale(sc, sc);
    /* 幽绿鬼火背光 */
    ctx.fillStyle = fire; ctx.globalAlpha = 0.30;
    ctx.beginPath(); ctx.arc(0, -2, 19, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.94;
    /* 颅骨 */
    ctx.fillStyle = bone;
    ctx.beginPath();
    ctx.moveTo(-12, 3);
    ctx.quadraticCurveTo(-14, -12, -2, -14);
    ctx.quadraticCurveTo(12, -15, 13, -2);
    ctx.quadraticCurveTo(14, 4, 9, 7);
    ctx.lineTo(8, 12); ctx.lineTo(-8, 12); ctx.lineTo(-9, 7);
    ctx.quadraticCurveTo(-13, 5, -12, 3);
    ctx.closePath(); ctx.fill();
    /* 眼窝（幽绿点火） */
    ctx.fillStyle = '#0a1410';
    ctx.beginPath(); ctx.ellipse(-5, -3, 3.6, 4.2, 0.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5.5, -3, 3.6, 4.2, -0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = fire;
    ctx.beginPath(); ctx.arc(-5, -3, 1.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(5.5, -3, 1.5, 0, TAU); ctx.fill();
    /* 鼻腔 + 齿列 */
    ctx.fillStyle = '#0a1410';
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-2, 6); ctx.lineTo(2, 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#0a1410'; ctx.lineWidth = 1;
    for(let t=-1;t<=1;t++){ ctx.beginPath(); ctx.moveTo(t*4, 9); ctx.lineTo(t*4, 12); ctx.stroke(); }
    ctx.restore();
  }
}

/* ★★v106 连击负面状态：头顶常驻状态牌（文字提醒），状态到期自动消失。
   优先读 cbState（22职业连击状态），没有时回退读 statusMark（技能连携）。 */
function drawComboStatusBadges(ent, isPlayer){
  if(!ent || ent.dead || !G) return;
  const now = G.t || 0, list = [];
  const cs = ent.cbState;
  if(cs && now < cs.until){
    list.push({n:cs.name||'异常', c:cs.color||'#ff8a4a', t:cs.until-now, self:false});
  } else if(ent.statusMark && (ent.rootT||0)<=0 && now < ent.statusMark.until && ent.statusMark.kind){
    const sm = ent.statusMark;
    const fallback = sm.kind==='weaken' ? '攻削' : (sm.kind==='shock' ? '易伤' : '连携');
    list.push({n:sm.name||fallback, c:sm.color||'#ffd166', t:sm.until-now, self:false});
  }
  if(ent.cbSelf && now < ent.cbSelf.until){
    const _cs = ent.cbSelf;
    const _csName = _cs.kind === 'bell' ? '金钟反震' : (_cs.kind === 'mirror' ? '镜界反照' : '剑心通明');
    const _csColor = _cs.kind === 'mirror' ? '#7fe8ff' : '#ffcf5a';
    list.push({n:_csName, c:_csColor, t:_cs.until-now, self:true});
  }
  /* ★★v123b 连携增伤状态牌：2技能增益持续到触发招演出结束，金色自身牌 */
  if(ent.linkActiveVisual && now < ent.linkActiveVisual.until){
    list.push({n:((ent.linkActiveVisual.name||'连携')+'·增伤'), c:ent.linkActiveVisual.color||'#ffcf5a',
               t:ent.linkActiveVisual.until-now, self:true});
  }
  /* ★★v169/v171 三职业空间机制状态牌（v171 起不再有斩杀，只做机制提示） */
  if(ent.archerEdgeUntil && now < ent.archerEdgeUntil){
    const lo = WORLD_L + 190, hi = WORLD_R - 90;
    if(ent.x >= hi || ent.x <= lo) list.push({n:'钉墙压制', c:'#ffcf5a', t:ent.archerEdgeUntil-now, self:false});
  }
  if(ent.windEyeUntil && now < ent.windEyeUntil){
    const _cx = (WORLD_L + WORLD_R) / 2;
    if(entLane(ent) === 2 && Math.abs(ent.x-_cx) < 150) list.push({n:'风眼锁定', c:'#a8f0ff', t:ent.windEyeUntil-now, self:false});
  }
  if(ent.ghostSiegeUntil && now < ent.ghostSiegeUntil){
    list.push({n:'鬼门合围', c:'#8affe0', t:ent.ghostSiegeUntil-now, self:false});
  }
  if(ent.jiangshiRevived && ent.jiangshiRage){
    list.push({n:'不死尸变·攻+20%', c:'#ff4a5a', t:999, perm:true, self:true});
  }
  /* ★v171 新特色状态：风势·技能伤害×2 / 风口浮空 / 鬼卒数量 */
  if(ent.skillDmgX2Until && now < ent.skillDmgX2Until){
    list.push({n:'风势·技能伤害×2', c:'#a8f0ff', t:ent.skillDmgX2Until-now, self:true});
  }
  if((ent.floatT||0) > 0){
    list.push({n:'风口浮空', c:'#a8f0ff', t:ent.floatT, self:false});
  }
  if(G.ghostSkulls && G.ghostSkulls.length){
    let _sc = 0; for(const _s of G.ghostSkulls) if(_s.owner === ent) _sc++;
    if(_sc > 0) list.push({n:'骷髅鬼卒×'+_sc, c:'#8affe0', t:999, perm:true, self:true});
  }
  /* ★★v128 职业异常状态牌：技能流血/冰霜/丹火/束缚/禁技等都在这里分类显示。 */
  if(ent.roleFxList && ent.roleFxList.length){
    for(let i=0;i<Math.min(2,ent.roleFxList.length);i++){
      const rfx = ent.roleFxList[i];
      list.push({n:rfx.name||'异常', c:rfx.color||'#ff8a4a', t:rfx.permanent ? 999 : (rfx.until-now), self:false, perm:!!rfx.permanent});
    }
  }
  if(ent.roleBlaze && now < ent.roleBlaze.until){
    list.push({n:ent.roleBlaze.name||'熊熊烈火', c:ent.roleBlaze.color||'#ff9a2e', t:ent.roleBlaze.until-now, self:false});
  }
  /* ★★v119 元素被动状态牌：保留兼容旧存档/旧技能调用 */
  if(ent.elemFx && now < ent.elemFx.until && (!ent.roleFxList || !ent.roleFxList.length)){
    list.push({n:ent.elemFx.name||'元素', c:ent.elemFx.color||'#8fd6ff', t:ent.elemFx.until-now, self:false});
  }
  if(!list.length) return;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 11px "Microsoft YaHei"';
  let y = isPlayer ? -18 : ((ent.affix && ENEMY_AFFIX[ent.affix]) ? -50 : -32);
  for(let i=0;i<Math.min(5,list.length);i++){
    const b = list[i], label = b.perm ? (b.n+' 常驻') : (b.n+' '+Math.max(1,Math.ceil(b.t))+'s');
    const w = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(8,12,24,0.82)';
    ctx.beginPath(); ctx.roundRect(-w/2, y, w, 17, 4); ctx.fill();
    ctx.strokeStyle = hexA(b.c,0.92); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = b.self ? '#ffcf5a' : b.c;
    ctx.fillText(label, 0, y+13);
    y -= 20;
  }
  ctx.restore();
}

function drawEntityHealthBars(){
  const drawBar = (ent, isPlayer)=>{
    if(ent.dead || (!ent.isPlayer && !ent.alive)) return;
    const sc = depthScale(ent.y)*(ent.scale||1);
    /* 血条高度：有精灵表时按精灵实际身高算，否则用旧的固定值 */
    let headH = 160;
    if(!isPlayer){
      const _m = monsterAtlasOf(ent.typeKey);
      if(_m && _m.ready) headH = _m.bodyWorld + 20;
    }
    const px = ent.x, py = ent.y-ent.h-headH*sc;
    ctx.save(); ctx.translate(px, py);
    if(!isPlayer && ent.def){
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px "Microsoft YaHei"';
      ctx.fillStyle = ent.def.boss?'#ff6a4a':'#ffccaa';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3;
      ctx.strokeText(ent.def.name, 0, -8);
      ctx.fillText(ent.def.name, 0, -8);
      /* ★ 词条徽标 */
      if(ent.affix && ENEMY_AFFIX[ent.affix]){
        const af = ENEMY_AFFIX[ent.affix];
        ctx.font = 'bold 10px "Microsoft YaHei"';
        const tw = ctx.measureText(af.name).width + 10;
        ctx.fillStyle = hexA(af.color, 0.88);
        ctx.beginPath(); ctx.roundRect(-tw/2, -28, tw, 14, 3); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(-tw/2, -28, tw, 14, 3); ctx.stroke();
        ctx.fillStyle = '#0b0f14';
        ctx.fillText(af.name, 0, -17);
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(-35,0,70,6); ctx.fillRect(-35,8,70,4);
    const hpW = 70*clamp(ent.hp/ent.maxHp,0,1);
    const hpGrd = ctx.createLinearGradient(-35,0,35,0);
    if(isPlayer){ hpGrd.addColorStop(0,'#2ee6a8'); hpGrd.addColorStop(1,'#7ed6ff'); }
    else { hpGrd.addColorStop(0,'#ff4444'); hpGrd.addColorStop(1,'#ffaa00'); }
    ctx.fillStyle = hpGrd; ctx.fillRect(-35,0,hpW,6);
    const mpW = 70*clamp(ent.mp/ent.maxMp,0,1);
    ctx.fillStyle = '#c96bff'; ctx.fillRect(-35,8,mpW,4);
    /* ★★v112 炸弹指示器：刷图用「全局雷场」——炸弹铺满全图，只在玩家头顶画一次汇总，
       怪物头顶不再重复画一排(否则满屏标记杂乱)；PK 仍是单体挂弹，画在对手头顶。 */
    if(isPvpMode || !isBomber) drawBombMarksOn(ent);
    else if(isPlayer && G.bombField && G.bombField.length) drawBombMarksOn(ent, G.bombField);
    /* ★ 吞吞兽：黑暗精灵数量标记（放在血条右侧外、与血条齐平；避开左侧血条与头顶异常状态牌，不被遮挡） */
    if(ent.weaponIdx!=null && WEAPONS[ent.weaponIdx] && WEAPONS[ent.weaponIdx].id==='devour' && (ent.devourCount||0)>0){
      const n = ent.devourCount;
      const label = '×' + n;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = 'bold 12px "Microsoft YaHei"';
      const tw = ctx.measureText(label).width;
      const w = tw + 26, h = 16;
      const bx = 35 + 6 + w/2;           /* 血条右缘再往外 6px */
      const by = 3 - h/2;                /* 与血条垂直居中 */
      ctx.fillStyle = 'rgba(20,8,34,0.9)';
      ctx.beginPath(); ctx.roundRect(bx, by, w, h, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(163,74,255,0.95)'; ctx.lineWidth = 1.2; ctx.stroke();
      /* 紫黑精灵珠 */
      ctx.fillStyle = '#a34aff';
      ctx.beginPath(); ctx.arc(bx+9, by+h/2, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#160a22';
      ctx.beginPath(); ctx.arc(bx+9, by+h/2, 2.6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e6ccff';
      ctx.fillText(label, bx + w/2 + 2, by + h - 4);
    }
    drawComboStatusBadges(ent, isPlayer);   /* ★v106 连击负面状态文字牌 */
    ctx.restore();
  };
  const isPvpMode = !!(G && G.isPvp);
  const isBomber = !!(G && G.player && G.player.weaponIdx!=null && WEAPONS[G.player.weaponIdx] && WEAPONS[G.player.weaponIdx].id==='bomber');
  if(G.player) drawBar(G.player, true);
  if(G.player2) drawBar(G.player2, true);
  for(const e of G.enemies) drawBar(e, false);
}

/* ★ 改进9: 技能蓄力进度圈 */
function drawSkillChargeIndicator(){
  if(!G) return;
  const drawCharge = (p) => {
    if(!p || p.dead || !p.action) return;
    // 检查是否是蓄力类技能
    const chargeTypes = ['swordCharge','storm','bladeCharge','spearThrust','spearCharge','fistCharge','fistMeditate'];
    if(!chargeTypes.includes(p.action.type)) return;
    
    const progress = clamp(p.action.t / (p.action.dur || 0.6), 0, 1);
    const color = WEAPONS[p.weaponIdx] ? WEAPONS[p.weaponIdx].color : '#fff';
    
    // 脚下进度圈
    ctx.save();
    ctx.translate(p.x, p.y);
    
    // 背景圆环
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, TAU);
    ctx.stroke();
    
    // 进度圆环
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 35, -Math.PI/2, -Math.PI/2 + TAU * progress);
    ctx.stroke();
    
    // 发光效果
    ctx.globalAlpha = 0.3 + Math.sin(G.t * 8) * 0.1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 35, -Math.PI/2, -Math.PI/2 + TAU * progress);
    ctx.stroke();
    
    ctx.restore();
  };
  
  if(G.player) drawCharge(G.player);
  if(G.player2) drawCharge(G.player2);
}

/* ★v187 折扇（诗客）：头顶诗词问答
   - 出题：上句题卡居中，5 选项在左、6 选项在右（都是真实诗句的下句）；
   - 答错：红卡揭晓正确答案并显示题键冷却倒计时；
   - 答对：绿卡展示完整诗句与出处（短暂显示，之后可立即再出题）。 */
function drawPoetChoiceBubble(anchorX, cy, keyNum, text, side, pulse){
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px "Microsoft YaHei"';
  const tw = ctx.measureText(text || '').width;
  const bw = tw + 46, bh = 34;
  const x = side === 'left' ? anchorX - bw : anchorX;
  const y = cy - bh / 2;
  const glow = Math.max(0, Math.min(1, 0.55 + 0.4 * pulse));
  ctx.fillStyle = 'rgba(10,32,27,0.94)';
  ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(143,240,200,' + glow.toFixed(2) + ')';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.roundRect(x + 0.9, y + 0.9, bw - 1.8, bh - 1.8, 9); ctx.stroke();
  const nx = side === 'left' ? x + bw - 21 : x + 21;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(nx, cy, 11.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#10261f';
  ctx.font = 'bold 15px "Microsoft YaHei"';
  ctx.textAlign = 'center';
  ctx.fillText(String(keyNum), nx, cy + 1);
  ctx.fillStyle = '#f2fffb';
  ctx.font = 'bold 17px "Microsoft YaHei"';
  ctx.textAlign = side === 'left' ? 'right' : 'left';
  ctx.fillText(text || '', side === 'left' ? x + bw - 39 : x + 39, cy + 1);
  ctx.restore();
}
function drawPoetQuiz(){
  if(!G) return;
  const ents = [];
  if(G.player) ents.push([G.player, 1]);
  if(G.isPvp && G.player2) ents.push([G.player2, 2]);
  const now = G.t || 0;
  for(const pair of ents){
    const p = pair[0], num = pair[1];
    if(typeof poetSyncButtons === 'function') poetSyncButtons(p, num);
    const w = WEAPONS[p.weaponIdx];
    if(!w || w.id !== 'poet' || p.dead) continue;
    const st = p.poetQuiz;
    if(!st) continue;
    if(st.phase === 'locked' && now >= (st.lockUntil || 0)){ st.phase = 'idle'; st.reveal = null; }
    const asking = !!(st.phase === 'asking' && st.q);
    const locked = !!(st.phase === 'locked' && now < (st.lockUntil || 0));
    const revealing = !!(st.reveal && now < (st.revealUntil || 0));
    if(!asking && !locked && !revealing) continue;
    const sc = depthScale(p.y) * (p.scale || 1);
    const bx = p.x, by = p.y - (p.h || 0) - 152 * sc;
    const pulse = 0.5 + 0.5 * Math.sin(now * 6);
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

    if(asking){
      const q = st.q;
      /* 顶部小标：显示当前连对与本题应扣百分比（连对 20→22→25→30） */
      const _cNow = Math.max(0, st.combo || 0);
      const _comboArr = (typeof POET_COMBO_FRACS !== 'undefined') ? POET_COMBO_FRACS : [0.20, 0.22, 0.25, 0.30];
      const _pctNext = Math.round(_comboArr[Math.min(_cNow, _comboArr.length - 1)] * 100);
      const _dName = ['', '易', '中', '难'][q.d] || '中';
      ctx.font = 'bold 11px "Microsoft YaHei"';
      const tag = (_cNow > 0 ? ('诗 词 问 答 · ' + _dName + ' · 连对 ' + _cNow + ' · 本击 ' + _pctNext + '%') : ('诗 词 问 答 · ' + _dName + ' · 首题 ' + _pctNext + '%'));
      const tw0 = ctx.measureText(tag).width + 26;
      ctx.fillStyle = 'rgba(10,36,30,0.86)';
      ctx.beginPath(); ctx.roundRect(bx - tw0 / 2, by - 106, tw0, 18, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(143,240,200,0.65)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(bx - tw0 / 2 + 0.5, by - 105.5, tw0 - 1, 17, 9); ctx.stroke();
      ctx.fillStyle = '#b9f5df';
      ctx.fillText(tag, bx, by - 96.5);

      /* 上句主卡 */
      ctx.font = 'bold 25px "Microsoft YaHei"';
      const fw = ctx.measureText(q.f).width;
      const cw = Math.max(220, fw + 68), ch = 56;
      const cx0 = bx - cw / 2, cy0 = by - 82;
      ctx.fillStyle = 'rgba(8,28,24,0.92)';
      ctx.beginPath(); ctx.roundRect(cx0, cy0, cw, ch, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(143,240,200,0.92)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(cx0 + 0.9, cy0 + 0.9, cw - 1.8, ch - 1.8, 11); ctx.stroke();
      /* 四角小饰点 */
      ctx.fillStyle = 'rgba(255,209,102,0.85)';
      for(const pt of [[cx0 + 12, cy0 + 12], [cx0 + cw - 12, cy0 + 12], [cx0 + 12, cy0 + ch - 12], [cx0 + cw - 12, cy0 + ch - 12]]){
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 2.2, 0, TAU); ctx.fill();
      }
      /* 上句文本（按屏宽夹紧字号） */
      let fs = 25;
      if(cw > 420) fs = 21;
      ctx.font = 'bold ' + fs + 'px "Microsoft YaHei"';
      ctx.fillStyle = '#f4fffb';
      ctx.fillText(q.f, bx, cy0 + ch / 2 + 1);

      /* 左右两个选项：5 左 / 6 右 */
      drawPoetChoiceBubble(bx - 32, by - 8, 5, st.opt5, 'left', pulse);
      drawPoetChoiceBubble(bx + 32, by - 8, 6, st.opt6, 'right', pulse);

      ctx.font = 'bold 12px "Microsoft YaHei"';
      ctx.fillStyle = 'rgba(224,255,246,0.80)';
      ctx.fillText('按 5 / 6 或点击按钮作答 · 答错仅5%且断连停手5秒', bx, by + 38);
    } else if(locked){
      const left = Math.max(0, (st.lockUntil || 0) - now);
      const rv = st.reveal || {};
      const line2 = '正确答案：' + (rv.correctKey || 5) + ' · ' + (rv.s || '');
      const line3 = (rv.f || '') + '，' + (rv.s || '');
      const line4 = '—— ' + (rv.a || '') + '《' + (rv.t || '') + '》';
      const lineC = rv.desc || '连对中断';
      ctx.font = 'bold 17px "Microsoft YaHei"'; const w2 = ctx.measureText(line2).width;
      ctx.font = 'bold 14px "Microsoft YaHei"'; const w3 = ctx.measureText(line3).width;
      ctx.font = 'bold 12px "Microsoft YaHei"'; const w4 = ctx.measureText(line4).width;
      ctx.font = 'bold 13px "Microsoft YaHei"'; const w5 = ctx.measureText(lineC).width;
      const cw = Math.min(470, Math.max(280, Math.max(w2, w3, w4, w5) + 44)), ch = 132;
      const cx0 = bx - cw / 2, cy0 = by - 112;
      ctx.fillStyle = 'rgba(42,12,12,0.92)';
      ctx.beginPath(); ctx.roundRect(cx0, cy0, cw, ch, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,110,0.92)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(cx0 + 0.9, cy0 + 0.9, cw - 1.8, ch - 1.8, 11); ctx.stroke();
      ctx.fillStyle = '#ff9a8a';
      ctx.font = 'bold 20px "Microsoft YaHei"';
      ctx.fillText('答 错 了 ！', bx, cy0 + 20);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 17px "Microsoft YaHei"';
      ctx.fillText(line2, bx, cy0 + 46);
      ctx.fillStyle = '#fff2ee';
      ctx.font = 'bold 14px "Microsoft YaHei"';
      ctx.fillText(line3, bx, cy0 + 68);
      ctx.fillStyle = 'rgba(255,208,196,0.8)';
      ctx.font = 'bold 12px "Microsoft YaHei"';
      ctx.fillText(line4, bx, cy0 + 86);
      ctx.fillStyle = '#ff8a7a';
      ctx.font = 'bold 13px "Microsoft YaHei"';
      ctx.fillText(lineC, bx, cy0 + 105);
      ctx.fillStyle = pulse > 0.5 ? '#ffb0a0' : '#ff8a7a';
      ctx.font = 'bold 14px "Microsoft YaHei"';
      ctx.fillText('题键冷却 ' + left.toFixed(1) + 's', bx, cy0 + 122);
    } else if(revealing && st.reveal){
      const rv = st.reveal;
      const line2 = (rv.f || '') + '，' + (rv.s || '');
      const line3 = '—— ' + (rv.a || '') + '《' + (rv.t || '') + '》';
      const lineC = rv.desc || ('连对×' + (rv.combo || 1) + ' · 扣除 ' + Math.round((rv.frac || 0) * 100) + '% 最大生命');
      ctx.font = 'bold 17px "Microsoft YaHei"'; const w2 = ctx.measureText(line2).width;
      ctx.font = 'bold 13px "Microsoft YaHei"'; const w3 = ctx.measureText(line3).width;
      ctx.font = 'bold 15px "Microsoft YaHei"'; const wc = ctx.measureText(lineC).width;
      const cw = Math.min(470, Math.max(270, Math.max(w2, w3, wc) + 46)), ch = 114;
      const cx0 = bx - cw / 2, cy0 = by - 106;
      ctx.fillStyle = 'rgba(8,32,26,0.92)';
      ctx.beginPath(); ctx.roundRect(cx0, cy0, cw, ch, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(255,209,102,0.92)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(cx0 + 0.9, cy0 + 0.9, cw - 1.8, ch - 1.8, 11); ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 20px "Microsoft YaHei"';
      ctx.fillText('答 对 了 ！', bx, cy0 + 20);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 15px "Microsoft YaHei"';
      ctx.fillText(lineC, bx, cy0 + 45);
      ctx.fillStyle = '#f4fffb';
      ctx.font = 'bold 17px "Microsoft YaHei"';
      ctx.fillText(line2, bx, cy0 + 69);
      ctx.fillStyle = 'rgba(208,255,232,0.85)';
      ctx.font = 'bold 13px "Microsoft YaHei"';
      ctx.fillText(line3, bx, cy0 + 93);
    }
    ctx.restore();
  }
}

/* ★v194 捶地鼠（打地鼠）HUD：画在技能按钮上方（屏幕坐标，仅此职业）
   - 每个槽位：数字圆钮在下、黑洞在数字上方，老鼠从黑洞里向上钻出（被黑洞遮住下半身）
   - 顶部状态胶囊「打地鼠 · 连击 X · 下一击 Y% / 下一击必杀」+ 反馈提示
   - 命中时按下的键位在世界内释放对应招式特效（1锤击/2钻地/3土刺/4穿山/5震荡/6地动），
     同时此处画出金锤砸鼠与星芒 */
let _moleHudAnchor = { t:0, p1:null, p2:null };
/* 读取触屏技能按钮（始终显示的 .skill-btn）实际位置，换算成画布逻辑坐标：
   把打地鼠HUD锚在每个玩家自己技能按钮组的正上方（P1 左/右下，P2 右/左下，随布局自适应） */
function moleHudScanPad(sel){
  const btns = document.querySelectorAll(sel);
  if(!btns || !btns.length) return null;
  const cvEl = document.getElementById('c');
  const cr = cvEl ? cvEl.getBoundingClientRect() : null;
  if(!cr || cr.width <= 0 || cr.height <= 0) return null;
  let minTop = 1e9, minLeft = 1e9, maxRight = -1e9, any = false;
  for(let i = 0; i < btns.length; i++){
    const rc = btns[i].getBoundingClientRect();
    if(rc.width <= 0 || rc.height <= 0) continue;
    if(rc.top < cr.top - 2 || rc.top > cr.bottom) continue;
    any = true;
    if(rc.top < minTop) minTop = rc.top;
    if(rc.left < minLeft) minLeft = rc.left;
    if(rc.right > maxRight) maxRight = rc.right;
  }
  if(!any) return null;
  const cx = (((minLeft + maxRight) / 2) - cr.left) / cr.width * VW;
  const y = ((minTop - cr.top) / cr.height) * VH - 16;
  return { x:cx, y:y };
}
function moleHudAnchorFor(who){
  const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  if(nowMs - _moleHudAnchor.t > 400){
    _moleHudAnchor.t = nowMs;
    _moleHudAnchor.p1 = null; _moleHudAnchor.p2 = null;
    try{
      if(typeof document !== 'undefined'){
        _moleHudAnchor.p1 = moleHudScanPad('#touchControls .p1-area .skill-btn');
        if(G && G.isPvp) _moleHudAnchor.p2 = moleHudScanPad('#touchControls .p2-area .skill-btn');
      }
    }catch(err){}
  }
  const hit = (who === 2) ? _moleHudAnchor.p2 : _moleHudAnchor.p1;
  if(hit && hit.y > 100) return hit;
  /* 兜底：底部技能栏正上方（没有触屏按钮时） */
  return { x:(who === 2 ? VW - 170 : VW / 2), y: VH - 52 - 34 };
}
function drawMoleHud(){
  if(!G || typeof VW === 'undefined' || typeof VH === 'undefined') return;
  const ents = [];
  if(G.player) ents.push([G.player, 1]);
  if(G.isPvp && G.player2 && !G.player2.isAI) ents.push([G.player2, 2]);
  const now = G.t || 0;
  for(const pair of ents){
    const p = pair[0], who = pair[1];
    const w = WEAPONS[p.weaponIdx];
    if(!w || w.id !== 'mole') continue;
    const st = p.moleGame;
    if(!st || st._G !== G) continue;
    if(p.dead) continue;
    const _anchor = moleHudAnchorFor(who);
    const cx = Math.max(112, Math.min(VW - 112, _anchor.x));
    const numY = Math.max(120, _anchor.y);
    const gap = 30;
    const x0 = cx - gap * (MOLE_HOLES - 1) / 2;
    const holeY = numY - 36;
    const fbY = holeY - 18;
    const pillY = holeY - 42;
    const combo = st.combo || 0;
    const nextN = combo + 1;
    const nextPct = Math.round(moleFracFor(nextN) * 100);
    /* ★v195 下一击说明：练习=12连必杀；刷图=小怪3连起秒杀 / Boss按百分比 */
    let nextTxt;
    if(G.isPvp){
      nextTxt = (nextN >= MOLE_KILL_COMBO) ? '下一击必杀' : ('下一击 ' + nextPct + '%');
    } else {
      let hasMob = false, hasBoss = false;
      for(const e of (G.enemies || [])){
        if(e && e.alive){
          if(e.def && e.def.boss) hasBoss = true; else hasMob = true;
        }
      }
      const mobKillN = (typeof MOLE_MOB_KILL_COMBO !== 'undefined') ? MOLE_MOB_KILL_COMBO : 3;
      if(hasMob && nextN >= mobKillN) nextTxt = '下一击秒杀小怪';
      else if(hasBoss) nextTxt = '下一击 Boss ' + nextPct + '%';
      else nextTxt = '下一击 ' + nextPct + '%';
    }
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    /* 顶部状态胶囊 */
    const head = '打 地 鼠 · 连击 ' + combo + ' · ' + nextTxt;
    ctx.font = 'bold 12px "Microsoft YaHei"';
    const hw = ctx.measureText(head).width + 26;
    ctx.fillStyle = 'rgba(24,16,10,0.90)';
    ctx.beginPath(); ctx.roundRect(cx - hw / 2, pillY - 10, hw, 20, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,180,90,0.8)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.roundRect(cx - hw / 2 + 0.55, pillY - 9.45, hw - 1.1, 18.9, 10); ctx.stroke();
    ctx.fillStyle = '#ffd9a8';
    ctx.fillText(head, cx, pillY + 0.6);
    /* 反馈提示（命中 / 失误 / 断连） */
    ctx.font = 'bold 12px "Microsoft YaHei"';
    if(st.feedback && now < (st.fbUntil || 0)){
      ctx.fillStyle = st.fbColor || '#ffe9a8';
      ctx.fillText(st.feedback, cx, fbY);
    } else {
      ctx.fillStyle = 'rgba(232,212,184,0.72)';
      ctx.fillText('按对应数字键 / 按钮敲鼠', cx, fbY);
    }
    /* 六个槽位：黑洞在上、数字圆钮在下，老鼠从黑洞里向上钻出 */
    for(let i = 0; i < MOLE_HOLES; i++){
      const hx = x0 + i * gap;
      const isHot = !!(st.mouseUp && st.hole === i);
      if(isHot){
        const tRise = Math.max(0, Math.min(1, (now - (st.upAt || now)) / 0.09));
        const bob = Math.sin(now * 22) * 1.0;
        const hy = holeY - 2 - 14 * tRise + bob;
        ctx.save();
        ctx.beginPath();
        ctx.rect(hx - 22, holeY - 60, 44, 60);
        ctx.clip();
        /* 耳朵 */
        ctx.fillStyle = '#8f6a48';
        ctx.beginPath(); ctx.arc(hx - 7.5, hy - 8, 4.2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(hx + 7.5, hy - 8, 4.2, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d9a37c';
        ctx.beginPath(); ctx.arc(hx - 7.5, hy - 8, 2.2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(hx + 7.5, hy - 8, 2.2, 0, TAU); ctx.fill();
        /* 鼠头 */
        ctx.fillStyle = '#a87c52';
        ctx.beginPath(); ctx.ellipse(hx, hy, 10, 9, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(40,24,12,0.8)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(hx, hy, 10, 9, 0, 0, TAU); ctx.stroke();
        /* 眼睛、鼻子、胡须 */
        ctx.fillStyle = '#1a1008';
        ctx.beginPath(); ctx.arc(hx - 3.8, hy - 1.6, 1.6, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(hx + 3.8, hy - 1.6, 1.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffb0a8';
        ctx.beginPath(); ctx.arc(hx, hy + 2.6, 1.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(240,230,220,0.75)'; ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(hx - 5, hy + 3); ctx.lineTo(hx - 12, hy + 1.5);
        ctx.moveTo(hx - 5, hy + 4.5); ctx.lineTo(hx - 12, hy + 6);
        ctx.moveTo(hx + 5, hy + 3); ctx.lineTo(hx + 12, hy + 1.5);
        ctx.moveTo(hx + 5, hy + 4.5); ctx.lineTo(hx + 12, hy + 6);
        ctx.stroke();
        ctx.restore();
      }
      /* 黑洞盖在老鼠下方，形成“从洞里钻出”的遮挡 */
      ctx.fillStyle = 'rgba(4,6,10,0.95)';
      ctx.beginPath(); ctx.ellipse(hx, holeY, 12.5, 7, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = isHot ? '#ffd166' : 'rgba(170,130,86,0.75)';
      ctx.lineWidth = isHot ? 1.8 : 1.1;
      ctx.beginPath(); ctx.ellipse(hx, holeY, 12.5, 7, 0, 0, TAU); ctx.stroke();
      if(isHot){
        ctx.fillStyle = 'rgba(255,209,102,0.22)';
        ctx.beginPath(); ctx.ellipse(hx, holeY, 10, 4.6, 0, 0, TAU); ctx.fill();
      }
      /* 数字圆钮 */
      ctx.fillStyle = isHot ? '#ffd166' : 'rgba(18,22,28,0.92)';
      ctx.beginPath(); ctx.arc(hx, numY, 10.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = isHot ? '#fff2c8' : 'rgba(160,130,96,0.75)';
      ctx.lineWidth = isHot ? 1.8 : 1.2;
      ctx.beginPath(); ctx.arc(hx, numY, 10.5, 0, TAU); ctx.stroke();
      ctx.font = 'bold 12px Arial, Helvetica, sans-serif';
      ctx.fillStyle = isHot ? '#3a2410' : '#e8d4b8';
      ctx.fillText(String(i + 1), hx, numY + 1);
      /* 落锤砸鼠（命中瞬间） */
      if(st.hammerAt && st.hammerHole === i && (now - st.hammerAt) < 0.30){
        const hk = Math.max(0, Math.min(1, (now - st.hammerAt) / 0.30));
        const drop = 1 - Math.pow(1 - Math.min(1, hk / 0.38), 3);
        const fade = hk < 0.62 ? 1 : Math.max(0, 1 - (hk - 0.62) / 0.38);
        const hs = st.swingKill ? 1.3 : 0.95;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(hx, holeY - 16 - 26 * (1 - drop));
        ctx.scale(hs, hs);
        ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, -38); ctx.stroke();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.roundRect(-11, -17, 22, 13, 3); ctx.fill();
        ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.roundRect(-11, -17, 22, 13, 3); ctx.stroke();
        if(hk > 0.3){
          const sk = Math.min(1, (hk - 0.3) / 0.7);
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = st.swingKill ? '#ffd166' : '#ffe9a8';
          ctx.lineWidth = 1.8 * (1 - sk * 0.6);
          const rr = (st.swingKill ? 20 : 14) + sk * (st.swingKill ? 18 : 12);
          for(let a = 0; a < 8; a++){
            const ang = a * Math.PI / 4 + 0.25;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * rr * 0.55, -8 + Math.sin(ang) * rr * 0.4);
            ctx.lineTo(Math.cos(ang) * rr, -8 + Math.sin(ang) * rr * 0.7);
            ctx.stroke();
          }
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.restore();
      }
    }
    /* 冒头窗口倒计时条（数字行下方、按钮上方） */
    if(st.mouseUp){
      const dur = Math.max(0.05, (st.upUntil || now) - (st.upAt || now));
      const ratio = Math.max(0, Math.min(1, ((st.upUntil || now) - now) / dur));
      const barW = gap * (MOLE_HOLES - 1) + 30;
      const bx0 = cx - barW / 2;
      const byy = numY + 16;
      ctx.fillStyle = 'rgba(10,8,6,0.8)';
      ctx.beginPath(); ctx.roundRect(bx0, byy, barW, 4.5, 2.2); ctx.fill();
      ctx.fillStyle = ratio > 0.55 ? '#8ff0c8' : (ratio > 0.28 ? '#ffd166' : '#ff7a6a');
      ctx.beginPath(); ctx.roundRect(bx0, byy, Math.max(0, barW * ratio), 4.5, 2.2); ctx.fill();
    }
    ctx.restore();
  }
}

/* ★v194 狼毫笔（丹青客）：临摹中头顶标签 + 临摹完成后的评分结果卡
   - 书写中：头顶显示「丹青临摹 · 楷书「火」· 6.2s」
   - 出分后：2.6 秒结果卡：神似 92分 / 临摹·楷书「火」/ 扣 28% 最大生命 / 覆盖 88% 准确 91% */
function drawPainterResult(){
  if(!G) return;
  const ents = [];
  if(G.player) ents.push(G.player);
  if(G.isPvp && G.player2) ents.push(G.player2);
  const now = G.t || 0;
  for(const p of ents){
    const w = WEAPONS[p.weaponIdx];
    if(!w || w.id !== 'painter') continue;
    const st = p.painterQuiz;
    if(!st || st._G !== G) continue;
    const sc = depthScale(p.y) * (p.scale || 1);
    const bx = p.x, by = p.y - (p.h || 0) - 158 * sc;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if(st.phase === 'drawing'){
      const left = Math.max(0, (st.deadline || 0) - now);
      const pulse = 0.55 + 0.35 * Math.sin(now * 5);
      const tag = '丹青临摹 · ' + (st.styleName || '') + '「' + (st.char || '') + '」 ' + left.toFixed(1) + 's';
      ctx.font = 'bold 12px "Microsoft YaHei"';
      const tw = ctx.measureText(tag).width + 26;
      ctx.fillStyle = 'rgba(34,14,20,0.88)';
      ctx.beginPath(); ctx.roundRect(bx - tw / 2, by - 44, tw, 20, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(255,160,180,' + pulse.toFixed(2) + ')'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(bx - tw / 2 + 0.6, by - 43.4, tw - 1.2, 18.8, 10); ctx.stroke();
      ctx.fillStyle = '#ffe0e6';
      ctx.fillText(tag, bx, by - 33.6);
      ctx.restore();
      continue;
    }
    if(!st.result || now >= (st.resultUntil || 0)){ ctx.restore(); continue; }
    const res = st.result;
    const fade = Math.min(1, Math.max(0, (st.resultUntil - now) / 0.35));
    ctx.globalAlpha = fade;
    const col = res.color || '#ffb0c8';
    const line1 = res.name + ' · ' + Math.round((res.score || 0) * 100) + '分';
    const line2 = '临摹 · ' + (res.styleName || '') + '「' + (res.char || '') + '」';
    const line3 = '扣除 ' + Math.round((res.frac || 0) * 100) + '% 最大生命';
    const line4 = '覆盖 ' + Math.round((res.cov || 0) * 100) + '% · 准确 ' + Math.round((res.prec || 0) * 100) + '%';
    ctx.font = 'bold 20px "Microsoft YaHei"'; const w1 = ctx.measureText(line1).width;
    ctx.font = 'bold 14px "Microsoft YaHei"'; const w2 = ctx.measureText(line2).width;
    ctx.font = 'bold 14px "Microsoft YaHei"'; const w3 = ctx.measureText(line3).width;
    ctx.font = 'bold 11px "Microsoft YaHei"'; const w4 = ctx.measureText(line4).width;
    const cw = Math.min(460, Math.max(210, Math.max(w1, w2, w3, w4) + 44)), ch = 104;
    const cx0 = bx - cw / 2, cy0 = by - 100;
    ctx.fillStyle = 'rgba(30,12,18,0.92)';
    ctx.beginPath(); ctx.roundRect(cx0, cy0, cw, ch, 11); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(cx0 + 0.9, cy0 + 0.9, cw - 1.8, ch - 1.8, 11); ctx.stroke();
    ctx.fillStyle = col; ctx.font = 'bold 20px "Microsoft YaHei"';
    ctx.fillText(line1, bx, cy0 + 22);
    ctx.fillStyle = '#ffe8ea'; ctx.font = 'bold 14px "Microsoft YaHei"';
    ctx.fillText(line2, bx, cy0 + 48);
    ctx.fillStyle = col; ctx.font = 'bold 14px "Microsoft YaHei"';
    ctx.fillText(line3, bx, cy0 + 69);
    ctx.fillStyle = 'rgba(255,220,228,0.78)'; ctx.font = 'bold 11px "Microsoft YaHei"';
    ctx.fillText(line4, bx, cy0 + 88);
    ctx.restore();
  }
}

/* ★v195 捶地鼠：只要场上有存活的捶地鼠角色，他的每个敌人头顶都会常驻一只老鼠虚影；
   正确敲中时由 moleLeapClones 把分身跃到敌人头顶锤它（_moleHitAt 控制虚影挤压/闪白/"< >"表情） */
function molePhantomTargets(){
  const out = [];
  if(!G) return out;
  const isMole = (pl)=> !!(pl && WEAPONS[pl.weaponIdx] && WEAPONS[pl.weaponIdx].id === 'mole');
  const p1 = G.player, p2 = G.player2;
  const m1 = !!(p1 && !p1.dead && isMole(p1));
  const m2 = !!(G.isPvp && p2 && !p2.dead && isMole(p2));
  if(!m1 && !m2) return out;
  if(G.isPvp){
    if(m1 && p2 && !p2.dead) out.push({ ent:p2, isPlayer:true });
    if(m2 && p1 && !p1.dead) out.push({ ent:p1, isPlayer:true });
  } else {
    for(const e of G.enemies){
      if(e && e.alive && !e.dead) out.push({ ent:e, isPlayer:false });
    }
  }
  return out;
}
function molePhantomHead(it){
  const e = it.ent;
  const sc = depthScale(e.y) * (e.scale || 1);
  if(it.isPlayer) return { x:e.x, y:(e.y || 0) - (e.h || 0) - 176 * sc, sc:sc };
  let headH = 160;
  try{
    if(typeof monsterAtlasOf === 'function'){
      const m = monsterAtlasOf(e.typeKey);
      if(m && m.ready) headH = m.bodyWorld + 20;
    }
  }catch(err){}
  return { x:e.x, y:(e.y || 0) - (e.h || 0) - headH * sc, sc:sc };
}
function drawMolePhantoms(){
  const list = molePhantomTargets();
  if(!list.length) return;
  const now = G.t || 0;
  for(const it of list){
    const e = it.ent;
    const hd = molePhantomHead(it);
    const hitAt = e._moleHitAt || -99;
    const hitK = Math.max(0, Math.min(1, (now - hitAt) / 0.34));
    const isHit = hitK < 1;
    const px = hd.x, py = hd.y - 24 + Math.sin(now * 2.1 + px * 0.03) * 3.5;
    const baseA = isHit ? (0.72 + (1 - hitK) * 0.24) : (0.44 + 0.08 * Math.sin(now * 2.6 + px * 0.05));
    const squash = isHit ? (1 - Math.sin(hitK * Math.PI) * 0.38) : 1;
    const stretch = isHit ? (1 + Math.sin(hitK * Math.PI) * 0.16) : 1;
    ctx.save();
    ctx.translate(px, py);
    ctx.globalAlpha = baseA;
    /* 幽幽灵光 */
    let gr = null;
    try{
      gr = ctx.createRadialGradient(0, 0, 2, 0, 0, 32);
      gr.addColorStop(0, isHit ? 'rgba(255,233,168,0.55)' : 'rgba(150,200,255,0.30)');
      gr.addColorStop(1, 'rgba(150,200,255,0)');
    }catch(err){}
    if(gr){ ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 32, 0, TAU); ctx.fill(); }
    ctx.scale(stretch, squash);
    /* 幽灵尾巴（飘动） */
    ctx.strokeStyle = isHit ? '#ffe9a8' : '#bfe0ff';
    ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, 8);
    ctx.quadraticCurveTo(-12 + Math.sin(now * 5) * 3, 15, -6 + Math.sin(now * 5 + 1) * 4, 23);
    ctx.stroke();
    /* 耳朵 */
    ctx.fillStyle = isHit ? '#efc57f' : '#9fb8dc';
    ctx.beginPath(); ctx.arc(-7, -9, 4.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(7, -9, 4.2, 0, TAU); ctx.fill();
    ctx.fillStyle = isHit ? '#ffe2a8' : '#d8b9c0';
    ctx.beginPath(); ctx.arc(-7, -9, 2.1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(7, -9, 2.1, 0, TAU); ctx.fill();
    /* 头 */
    ctx.fillStyle = isHit ? '#ffe4a6' : '#cfe2f7';
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 9, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = isHit ? 'rgba(255,233,168,0.95)' : 'rgba(140,180,230,0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 9, 0, 0, TAU); ctx.stroke();
    /* 眼睛：常驻「• •」，被锤时变「> <」 */
    ctx.fillStyle = '#22344a';
    if(isHit){
      ctx.strokeStyle = '#22344a'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-6, -3.4); ctx.lineTo(-2, -1.2); ctx.moveTo(-6, 1.0); ctx.lineTo(-2, -1.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, -3.4); ctx.lineTo(2, -1.2); ctx.moveTo(6, 1.0); ctx.lineTo(2, -1.2); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(-3.6, -1.4, 1.5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(3.6, -1.4, 1.5, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,170,180,0.9)';
    ctx.beginPath(); ctx.arc(0, 2.6, 1.5, 0, TAU); ctx.fill();
    /* 胡须 */
    ctx.strokeStyle = 'rgba(235,245,255,0.7)'; ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-5, 3); ctx.lineTo(-12, 1.6);
    ctx.moveTo(-5, 4.4); ctx.lineTo(-12, 6);
    ctx.moveTo(5, 3); ctx.lineTo(12, 1.6);
    ctx.moveTo(5, 4.4); ctx.lineTo(12, 6);
    ctx.stroke();
    ctx.restore();
  }
}
