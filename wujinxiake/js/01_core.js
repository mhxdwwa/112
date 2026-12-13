"use strict";

/* ===== 基础 ===== */
const cvs = document.getElementById('c');
const ctx = cvs.getContext('2d');
/* ★ 动态计算画布尺寸：铺满整个窗口，高度固定720，宽度按实际屏幕比例扩展 */
let VW = 1280, VH = 720;
/* 游戏状态提前声明（函数内首次调用 updateCanvasSize 时即可安全读取） */
let gameState = 'menu';
/* 选人/结算等纯面板界面：内部宽度跟随真实视口比例，避免竖屏被钳到 1280 后横向压扁卡片；
   主菜单(menu)两侧立绘依赖宽屏分列，进入战斗/城镇等世界场景仍保持最小 1280 宽。 */
const PANEL_STATES = ['charSelect','pvpSelect','nameInput','pvpEnd','pvpVictory','gameover','levelSelect','dungeonSelect'];
function updateCanvasSize(){
  const winW = window.innerWidth;
  const winH = window.innerHeight;
  /* 高度始终为720，宽度按屏幕实际比例计算 */
  VH = 720;
  VW = Math.round(720 * (winW / winH));
  /* 面板界面不钳位；世界场景确保最小宽度 */
  const _isPanel = PANEL_STATES.indexOf(gameState) !== -1;
  if(VW < 1280 && !_isPanel) VW = 1280;
  cvs.width = Math.round(VW * DPR);
  cvs.height = Math.round(VH * DPR);
  cvs.style.width = '100vw';
  cvs.style.height = '100vh';
}
/* 面板界面每帧调用：仅在内部宽度目标变化时重设画布分辨率，避免进入选人状态后仍沿用菜单的钳位宽度 */
function refreshPanelViewport(){
  const target = Math.round(720 * (window.innerWidth / window.innerHeight));
  const _isPanel = PANEL_STATES.indexOf(gameState) !== -1;
  const targetVW = _isPanel ? target : Math.max(1280, target);
  if(targetVW !== VW){
    VW = targetVW; VH = 720;
    cvs.width = Math.round(VW * DPR);
    cvs.height = Math.round(VH * DPR);
  }
}
/* ============================================================
   ★ 画质治理系统（为教室大屏弱机设计，2026-11-05 重构）
   三档：0=流畅(极简) / 1=均衡 / 2=高画质
   - 启动时自动检测：WebGL 渲染器字符串识别软渲染（SwiftShader/llvmpipe，
     教室机旧驱动常见，软渲染下一切开销×10）+ shadowBlur 微基准 + 核心数/内存
   - 自动模式下游戏运行中还会按帧率升降档（见 33_main_loop）
   - 手动锁档：ESC 系统菜单「画质」栏切换，localStorage 持久化
   - 网址参数仍有效：?perf=low 强制流畅档，?perf=high 强制高画质
   ============================================================ */
window.PFX = window.PFX || { cap: 560, scale: 1, slow: 0, shadow: 1 };
const PERF_LOW = (function () {
  var q = '';
  try { q = String((new URLSearchParams(location.search).get('perf') || '')).toLowerCase(); } catch (e) {}
  return q === 'low';
})();
const __dprBase = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
let DPR = 1;

/* 各档位参数：弱机跑得动是第一优先级，特效浓度由档位兜底 */
const QUALITY_TIERS = [
  /* 0 流畅：零模糊零滤镜，画布 720p，粒子/特效大幅收紧 —— 软渲染教室机的目标档 */
  { name: '流畅', dpr: 1,            cap: 130, scale: 0.38, slow: 1, shadow: 0,   fxMax: 22, filter: false },
  /* 1 均衡：不超屏分辨率，中等特效 */
  { name: '均衡', dpr: 1,            cap: 320, scale: 0.72, slow: 0, shadow: 0.5, fxMax: 44, filter: true },
  /* 2 高画质：跟随设备像素比（最高2x），全特效
     ★ v46 高画质也做了一轮收紧（cap 560→420 / fxMax 78→60 / 模糊 1→0.85）：
     8 大职业 × 6 式技能全放完的压力比之前大得多，高画质档不能是"无底洞"。 */
  { name: '高画质', dpr: __dprBase, cap: 420, scale: 0.92, slow: 0, shadow: 0.85, fxMax: 60, filter: true }
];
window.QUALITY = { mode: 'auto', tier: 2, autoBase: 2, softRender: false };

function applyQuality(){
  const t = QUALITY_TIERS[Math.max(0, Math.min(2, QUALITY.tier))];
  DPR = t.dpr;
  window.PFX.cap = t.cap;
  window.PFX.scale = t.scale;
  window.PFX.slow = t.slow;
  window.PFX.shadow = t.shadow;
  window.PFX.fxMax = t.fxMax;
  window.PFX.filter = t.filter;
  window.PFX.tier = QUALITY.tier;
  updateCanvasSize();
}
/* 档位显示名（菜单用） */
function qualityLabel(){
  const t = QUALITY_TIERS[Math.max(0, Math.min(2, QUALITY.tier))];
  return (QUALITY.mode === 'auto' ? '自动 · ' : '锁定 · ') + t.name;
}
function setQualityMode(mode, tier){
  QUALITY.mode = mode;
  if(mode === 'auto'){
    QUALITY.tier = QUALITY.autoBase;
    try { localStorage.removeItem('wjq_quality'); } catch(e){}
  } else {
    QUALITY.tier = Math.max(0, Math.min(2, tier|0));
    try { localStorage.setItem('wjq_quality', String(QUALITY.tier)); } catch(e){}
  }
  applyQuality();
}
function cycleQuality(dir){
  /* auto → 2 → 1 → 0 → auto 循环 */
  if(QUALITY.mode === 'auto') setQualityMode('manual', dir > 0 ? 2 : 1);
  else {
    const t = QUALITY.tier + dir;
    if(t > 2) setQualityMode('auto');
    else if(t < 0) setQualityMode('auto');
    else setQualityMode('manual', t);
  }
}
/* 启动检测：软渲染/弱核 → 直接从流畅或均衡档起步 */
(function __qualityInit(){
  let saved = null, q = '';
  try { saved = localStorage.getItem('wjq_quality'); } catch(e){}
  try { q = String((new URLSearchParams(location.search).get('perf') || '')).toLowerCase(); } catch(e){}
  if(q === 'low'){ QUALITY.mode = 'manual'; QUALITY.tier = 0; }
  else if(q === 'high'){ QUALITY.mode = 'manual'; QUALITY.tier = 2; }
  else if(saved !== null && saved !== ''){ QUALITY.mode = 'manual'; QUALITY.tier = Math.max(0, Math.min(2, saved|0)); }
  else {
    /* 自动档初判：先按硬件给个保守起点，几百毫秒后跑微基准再修正 */
    const cores = navigator.hardwareConcurrency || 8;
    const mem = navigator.deviceMemory || 8;
    QUALITY.tier = (cores <= 4 || mem <= 4) ? 0 : 2;
    QUALITY.autoBase = QUALITY.tier;
    setTimeout(function(){
      let soft = false, blurMs = 0;
      try {
        const gc = document.createElement('canvas');
        const gl = gc.getContext('webgl') || gc.getContext('experimental-webgl');
        if(!gl) soft = true;
        else {
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
          if(/swiftshader|llvmpipe|software|basic render|angle \(software\)/i.test(r)) soft = true;
        }
      } catch(e){}
      try {
        const bc = document.createElement('canvas'); bc.width = bc.height = 256;
        const b = bc.getContext('2d');
        b.shadowColor = '#fff'; b.shadowBlur = 20; b.fillStyle = '#fff';
        const t0 = performance.now();
        for(let i = 0; i < 60; i++) b.fillRect((i * 37) % 200, (i * 53) % 200, 40, 40);
        blurMs = performance.now() - t0;
      } catch(e){}
      QUALITY.softRender = soft;
      if(soft || blurMs > 140) QUALITY.autoBase = 0;        /* 软渲染/极弱核：锁定流畅档 */
      else if(blurMs > 45)     QUALITY.autoBase = 1;        /* 偏弱：均衡档 */
      else                     QUALITY.autoBase = 2;
      if(QUALITY.mode === 'auto'){ QUALITY.tier = QUALITY.autoBase; applyQuality(); }
    }, 300);
  }
  applyQuality();
})();
updateCanvasSize();
window.addEventListener('resize', updateCanvasSize);

/* ★ 游戏状态提前声明：菜单/音频等脚本里的监听器可能在后续文件加载完成前就被触发，
   若声明写在 18_jobs.js 里会报 "gameState is not defined"（声明已上移至文件顶部） */

/* NPC图片加载 */
const npcImages = {
  blacksmith: new Image(),
  merchant: new Image(),
  gatekeeper: new Image(),
  questmaster: new Image(),
  healer: new Image(),
  wanderer: new Image(),
  stash: new Image(),
  reforger: new Image()
};
npcImages.blacksmith.src = '铁匠王大锤.webp';
npcImages.merchant.src = '商人李掌柜.webp';
npcImages.gatekeeper.src = '守门人.webp';
npcImages.questmaster.src = '引灯人阿箬.webp';
npcImages.healer.src = '药师白婆婆.webp';
npcImages.wanderer.src = '说书人.webp';
/* 仓管 / 洗练师沿用已有立绘，换上不同站位即可，不再重复消耗素材 */
npcImages.stash.src = '商人李掌柜.webp';
npcImages.reforger.src = '铁匠王大锤.webp';
/* ★ 四方传送使专属立绘 */
npcImages.gate_east  = new Image();
npcImages.gate_south = new Image();
npcImages.gate_west  = new Image();
npcImages.gate_east.src  = '使者_青鸾.webp';
npcImages.gate_south.src = '使者_朱明.webp';
npcImages.gate_west.src  = '使者_白泽.webp';
npcImages.porter = new Image();
npcImages.porter.src = '使者_玄冥.webp';

/* 角色职业图片加载 */
const charImages = [
  new Image(), // 0: 宝剑剑士
  new Image(), // 1: 大刀剑客
  new Image(), // 2: 长枪枪手
  new Image()  // 3: 手套格斗家
];
charImages[0].src = '职业_宝剑剑士.webp';
charImages[1].src = '职业_大刀剑客.webp';
charImages[2].src = '职业_长枪枪手.webp';
charImages[3].src = '职业_格斗家.webp';

/* ★★ v68 通用技能特效图片注册表（美术素材替代程序化几何）
   后续任何技能想用图片特效：在这里加一行 FX_IMAGES.名字，然后在 drawWaterFx/新分支里画即可。
   img.ok 表示已加载完成，未加载时可降级到几何绘制。 */
const FX_IMAGES = {};
function regFxImg(key, path){
  const im = new Image();
  im.ok = false;
  im.onload = function(){ im.ok = true; };
  im.onerror = function(){ im.ok = false; };
  im.src = path;
  FX_IMAGES[key] = im;
  return im;
}
regFxImg('divineSerpent', 'assets/fx/divine_serpent.webp?v=1');
/* 玄冰使·冰系6技能美术素材 */
regFxImg('frostBeiming',    'assets/fx/frostBeiming.webp?v=2');
regFxImg('frostNeedles',    'assets/fx/frostNeedles.webp?v=2');
regFxImg('frostBlueGate',   'assets/fx/frostBlueGate.webp?v=2');
regFxImg('frostThousandLi', 'assets/fx/frostThousandLi.webp?v=2');
regFxImg('frostSnowDragon', 'assets/fx/frostSnowDragon.webp?v=2');
regFxImg('frostGuanghan',   'assets/fx/frostGuanghan.webp?v=2');


/* ★v74 其余15职业技能美术素材：85张 */
regFxImg('sword0', 'assets/fx/sword0.webp?v=2');
regFxImg('sword1', 'assets/fx/sword1.webp?v=1');
regFxImg('sword2', 'assets/fx/sword2.webp?v=1');
regFxImg('sword3', 'assets/fx/sword3.webp?v=1');
regFxImg('sword4', 'assets/fx/sword4.webp?v=1');
regFxImg('sword5', 'assets/fx/sword5.webp?v=1');
regFxImg('blade0', 'assets/fx/blade0.webp?v=1');
regFxImg('blade1', 'assets/fx/blade1.webp?v=1');
regFxImg('blade2', 'assets/fx/blade2.webp?v=1');
regFxImg('blade3', 'assets/fx/blade3.webp?v=1');
regFxImg('blade4', 'assets/fx/blade4.webp?v=1');
regFxImg('blade5', 'assets/fx/blade5.webp?v=1');
regFxImg('spear0', 'assets/fx/spear0.webp?v=1');
regFxImg('spear1', 'assets/fx/spear1.webp?v=1');
regFxImg('spear2', 'assets/fx/spear2.webp?v=1');
regFxImg('spear3', 'assets/fx/spear3.webp?v=1');
regFxImg('spear4', 'assets/fx/spear4.webp?v=1');
regFxImg('spear5', 'assets/fx/spear5.webp?v=1');
regFxImg('fist0', 'assets/fx/fist0.webp?v=1');
regFxImg('fist1', 'assets/fx/fist1.webp?v=1');
regFxImg('fist2', 'assets/fx/fist2.webp?v=1');
regFxImg('fist3', 'assets/fx/fist3.webp?v=1');
regFxImg('fist4', 'assets/fx/fist4.webp?v=1');
regFxImg('fist5', 'assets/fx/fist5.webp?v=1');
regFxImg('herb0', 'assets/fx/herb0.webp?v=1');
regFxImg('herb1', 'assets/fx/herb1.webp?v=1');
regFxImg('herb2', 'assets/fx/herb2.webp?v=1');
regFxImg('herb4', 'assets/fx/herb4.webp?v=1');
regFxImg('herb5', 'assets/fx/herb5.webp?v=1');
regFxImg('axe0', 'assets/fx/axe0.webp?v=1');
regFxImg('axe1', 'assets/fx/axe1.webp?v=1');
regFxImg('axe2', 'assets/fx/axe2.webp?v=1');
regFxImg('axe3', 'assets/fx/axe3.webp?v=1');
regFxImg('axe4', 'assets/fx/axe4.webp?v=1');
regFxImg('axe5', 'assets/fx/axe5.webp?v=1');
regFxImg('talisman0', 'assets/fx/talisman0.webp?v=1');
regFxImg('talisman1', 'assets/fx/talisman1.webp?v=1');
regFxImg('talisman2', 'assets/fx/talisman2.webp?v=1');
regFxImg('talisman3', 'assets/fx/talisman3.webp?v=1');
regFxImg('talisman4', 'assets/fx/talisman4.webp?v=1');
regFxImg('talisman5', 'assets/fx/talisman5.webp?v=1');
regFxImg('cauldron0', 'assets/fx/cauldron0.webp?v=1');
regFxImg('cauldron1', 'assets/fx/cauldron1.webp?v=1');
regFxImg('cauldron2', 'assets/fx/cauldron2.webp?v=1');
regFxImg('cauldron4', 'assets/fx/cauldron4.webp?v=1');
regFxImg('cauldron5', 'assets/fx/cauldron5.webp?v=1');
regFxImg('zither0', 'assets/fx/zither0.webp?v=1');
regFxImg('zither1', 'assets/fx/zither1.webp?v=1');
regFxImg('zither2', 'assets/fx/zither2.webp?v=1');
regFxImg('zither4', 'assets/fx/zither4.webp?v=1');
regFxImg('zither5', 'assets/fx/zither5.webp?v=1');
regFxImg('beast0', 'assets/fx/beast0.webp?v=1');
regFxImg('beast1', 'assets/fx/beast1.webp?v=1');
regFxImg('beast2', 'assets/fx/beast2.webp?v=1');
regFxImg('beast4', 'assets/fx/beast4.webp?v=1');
regFxImg('beast5', 'assets/fx/beast5.webp?v=1');
regFxImg('archer0', 'assets/fx/archer0.webp?v=1');
regFxImg('archer1', 'assets/fx/archer1.webp?v=1');
regFxImg('archer2', 'assets/fx/archer2.webp?v=1');
regFxImg('archer3', 'assets/fx/archer3.webp?v=1');
regFxImg('archer4', 'assets/fx/archer4.webp?v=1');
regFxImg('archer5', 'assets/fx/archer5.webp?v=1');
regFxImg('monkey0', 'assets/fx/monkey0.webp?v=1');
regFxImg('monkey2', 'assets/fx/monkey2.webp?v=1');
regFxImg('monkey3', 'assets/fx/monkey3.webp?v=1');
regFxImg('monkey4', 'assets/fx/monkey4.webp?v=1');
regFxImg('monkey5', 'assets/fx/monkey5.webp?v=1');
regFxImg('strategist0', 'assets/fx/strategist0.webp?v=1');
regFxImg('strategist1', 'assets/fx/strategist1.webp?v=1');
regFxImg('strategist2', 'assets/fx/strategist2.webp?v=1');
regFxImg('strategist3', 'assets/fx/strategist3.webp?v=1');
regFxImg('strategist4', 'assets/fx/strategist4.webp?v=1');
regFxImg('strategist5', 'assets/fx/strategist5.webp?v=1');
regFxImg('painter0', 'assets/fx/painter0.webp?v=1');
regFxImg('painter1', 'assets/fx/painter1.webp?v=1');
regFxImg('painter2', 'assets/fx/painter2.webp?v=1');
regFxImg('painter3', 'assets/fx/painter3.webp?v=1');
regFxImg('painter4', 'assets/fx/painter4.webp?v=1');
regFxImg('painter5', 'assets/fx/painter5.webp?v=1');
regFxImg('poet0', 'assets/fx/poet0.webp?v=1');
regFxImg('poet1', 'assets/fx/poet1.webp?v=1');
regFxImg('poet2', 'assets/fx/poet2.webp?v=1');
regFxImg('poet3', 'assets/fx/poet3.webp?v=1');
regFxImg('poet4', 'assets/fx/poet4.webp?v=1');
regFxImg('poet5', 'assets/fx/poet5.webp?v=1');
/* ★★ v87 新增6职业图片特效 */
regFxImg('bomber0', 'assets/fx/bomber0.webp?v=1');
regFxImg('bomber1', 'assets/fx/bomber1.webp?v=1');
regFxImg('bomber2', 'assets/fx/bomber2.webp?v=1');
regFxImg('bomber3', 'assets/fx/bomber3.webp?v=1');
regFxImg('bomber4', 'assets/fx/bomber4.webp?v=1');
regFxImg('bomber5', 'assets/fx/bomber5.webp?v=1');
regFxImg('wind0', 'assets/fx/wind0.webp?v=1');
regFxImg('wind1', 'assets/fx/wind1.webp?v=1');
regFxImg('wind2', 'assets/fx/wind2.webp?v=1');
regFxImg('wind3', 'assets/fx/wind3.webp?v=1');
regFxImg('wind4', 'assets/fx/wind4.webp?v=2');
regFxImg('wind5', 'assets/fx/wind5.webp?v=1');
regFxImg('earth0', 'assets/fx/earth0.webp?v=1');
regFxImg('earth1', 'assets/fx/earth1.webp?v=1');
regFxImg('earth2', 'assets/fx/earth2.webp?v=1');
regFxImg('earth3', 'assets/fx/earth3.webp?v=1');
regFxImg('earth4', 'assets/fx/earth4.webp?v=1');
regFxImg('earth5', 'assets/fx/earth5.webp?v=1');
regFxImg('jiangshi0', 'assets/fx/jiangshi0.webp?v=1');
regFxImg('jiangshi1', 'assets/fx/jiangshi1.webp?v=1');
regFxImg('jiangshi2', 'assets/fx/jiangshi2.webp?v=1');
regFxImg('jiangshi3', 'assets/fx/jiangshi3.webp?v=1');
regFxImg('jiangshi4', 'assets/fx/jiangshi4.webp?v=1');
regFxImg('jiangshi5', 'assets/fx/jiangshi5.webp?v=1');
regFxImg('ghost0', 'assets/fx/ghost0.webp?v=1');
regFxImg('ghost1', 'assets/fx/ghost1.webp?v=1');
regFxImg('ghost2', 'assets/fx/ghost2.webp?v=1');
regFxImg('ghost3', 'assets/fx/ghost3.webp?v=1');
regFxImg('ghost4', 'assets/fx/ghost4.webp?v=1');
regFxImg('ghost5', 'assets/fx/ghost5.webp?v=1');
regFxImg('demon0', 'assets/fx/demon0.webp?v=1');
regFxImg('demon1', 'assets/fx/demon1.webp?v=1');
regFxImg('demon2', 'assets/fx/demon2.webp?v=1');
regFxImg('demon3', 'assets/fx/demon3.webp?v=1');
regFxImg('demon4', 'assets/fx/demon4.webp?v=1');
regFxImg('demon5', 'assets/fx/demon5.webp?v=1');
/* ★v93 九位新职业：技能美术素材（判官/棋圣/镜师/锻造师/皮球妖/财神/吞吞兽/陀螺侠/地鼠锤） */
regFxImg('judge0', 'assets/fx/judge0.webp?v=2');
regFxImg('judge1', 'assets/fx/judge1.webp?v=2');
regFxImg('judge2', 'assets/fx/judge2.webp?v=2');
regFxImg('judge3', 'assets/fx/judge3.webp?v=2');
regFxImg('judge4', 'assets/fx/judge4.webp?v=2');
regFxImg('judge5', 'assets/fx/judge5.webp?v=2');
regFxImg('chess0', 'assets/fx/chess0.webp?v=2');
regFxImg('chess1', 'assets/fx/chess1.webp?v=2');
regFxImg('chess2', 'assets/fx/chess2.webp?v=2');
regFxImg('chess3', 'assets/fx/chess3.webp?v=2');
regFxImg('chess4', 'assets/fx/chess4.webp?v=2');
regFxImg('chess5', 'assets/fx/chess5.webp?v=2');
regFxImg('mirror0', 'assets/fx/mirror0.webp?v=2');
regFxImg('mirror1', 'assets/fx/mirror1.webp?v=2');
regFxImg('mirror2', 'assets/fx/mirror2.webp?v=2');
regFxImg('mirror3', 'assets/fx/mirror3.webp?v=2');
regFxImg('mirror4', 'assets/fx/mirror4.webp?v=2');
regFxImg('mirror5', 'assets/fx/mirror5.webp?v=2');
regFxImg('forge0', 'assets/fx/forge0.webp?v=2');
regFxImg('forge1', 'assets/fx/forge1.webp?v=2');
regFxImg('forge2', 'assets/fx/forge2.webp?v=2');
regFxImg('forge3', 'assets/fx/forge3.webp?v=2');
regFxImg('forge4', 'assets/fx/forge4.webp?v=2');
regFxImg('forge5', 'assets/fx/forge5.webp?v=2');
regFxImg('ball0', 'assets/fx/ball0.webp?v=2');
regFxImg('ball1', 'assets/fx/ball1.webp?v=2');
regFxImg('ball2', 'assets/fx/ball2.webp?v=2');
regFxImg('ball3', 'assets/fx/ball3.webp?v=2');
regFxImg('ball4', 'assets/fx/ball4.webp?v=2');
regFxImg('ball5', 'assets/fx/ball5.webp?v=2');
regFxImg('wealth0', 'assets/fx/wealth0.webp?v=2');
regFxImg('wealth1', 'assets/fx/wealth1.webp?v=2');
regFxImg('wealth2', 'assets/fx/wealth2.webp?v=2');
regFxImg('wealth3', 'assets/fx/wealth3.webp?v=2');
regFxImg('wealth4', 'assets/fx/wealth4.webp?v=2');
regFxImg('wealth5', 'assets/fx/wealth5.webp?v=2');
regFxImg('devour0', 'assets/fx/devour0.webp?v=3');
regFxImg('devour1', 'assets/fx/devour1.webp?v=3');
regFxImg('devour2', 'assets/fx/devour2.webp?v=3');
regFxImg('devour3', 'assets/fx/devour3.webp?v=3');
regFxImg('devour4', 'assets/fx/devour4.webp?v=3');
regFxImg('devour5', 'assets/fx/devour5.webp?v=3');
regFxImg('spin0', 'assets/fx/spin0.webp?v=2');
regFxImg('spin1', 'assets/fx/spin1.webp?v=2');
regFxImg('spin2', 'assets/fx/spin2.webp?v=2');
regFxImg('spin3', 'assets/fx/spin3.webp?v=2');
regFxImg('spin4', 'assets/fx/spin4.webp?v=2');
regFxImg('spin5', 'assets/fx/spin5.webp?v=2');
regFxImg('mole0', 'assets/fx/mole0.webp?v=2');
regFxImg('mole1', 'assets/fx/mole1.webp?v=2');
regFxImg('mole2', 'assets/fx/mole2.webp?v=2');
regFxImg('mole3', 'assets/fx/mole3.webp?v=2');
regFxImg('mole4', 'assets/fx/mole4.webp?v=2');
regFxImg('mole5', 'assets/fx/mole5.webp?v=2');
regFxImg('dice0', 'assets/fx/dice0.webp?v=1');
regFxImg('dice1', 'assets/fx/dice1.webp?v=1');
regFxImg('dice2', 'assets/fx/dice2.webp?v=1');
regFxImg('dice3', 'assets/fx/dice3.webp?v=1');
regFxImg('dice4', 'assets/fx/dice4.webp?v=1');
regFxImg('dice5', 'assets/fx/dice5.webp?v=1');
regFxImg('hoops0', 'assets/fx/hoops0.webp?v=1');
regFxImg('hoops1', 'assets/fx/hoops1.webp?v=1');
regFxImg('hoops2', 'assets/fx/hoops2.webp?v=1');
regFxImg('hoops3', 'assets/fx/hoops3.webp?v=1');
regFxImg('hoops4', 'assets/fx/hoops4.webp?v=1');
regFxImg('hoops5', 'assets/fx/hoops5.webp?v=1');
/* ★ 篮球终结者：篮球架篮筐素材 + 飞行篮球素材（飞回手/出手投篮轨迹用） */
regFxImg('hoopsRim', 'assets/fx/hoops_rim.webp?v=1');
regFxImg('hoopsBall', 'assets/fx/hoops_ball.webp?v=1');
/* ★ 篮球终结者4技能：自吃鸡腿道具特写（干净抠图，置于角色面前篮球上方） */
regFxImg('hoopsLeg', 'assets/fx/hoops_leg.webp?v=1');
/* ★v92 炸弹专家：实物炸弹投射物（普攻与所有技能光球共用） */
regFxImg('bombProj', 'assets/fx/bomb_proj.webp?v=1');

const FX_SKILL_MAP = {
  sword: {
    0:{img:"sword0",r:165,sizeMul:2.4,anchorY:0.5,flashR:125,tint:"190,236,255",revealY:-46},
    1:{img:"sword1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"190,236,255"},
    2:{img:"sword2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"190,236,255"},
    3:{img:"sword3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"190,236,255"},
    4:{img:"sword4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"190,236,255"},
    5:{img:"sword5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"190,236,255"},
  },
  blade: {
    0:{img:"blade0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,150,110"},
    1:{img:"blade1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,150,110"},
    2:{img:"blade2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,110,90"},
    3:{img:"blade3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,120,80"},
    4:{img:"blade4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"170,220,255"},
    5:{img:"blade5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"255,160,90"},
  },
  spear: {
    0:{img:"spear0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,220,130"},
    1:{img:"spear1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,220,130"},
    2:{img:"spear2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,220,130"},
    3:{img:"spear3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,220,130"},
    4:{img:"spear4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,220,130"},
    5:{img:"spear5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"150,210,255"},
  },
  fist: {
    0:{img:"fist0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,215,120"},
    1:{img:"fist1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"190,150,255"},
    2:{img:"fist2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,150,90"},
    3:{img:"fist3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,210,120"},
    4:{img:"fist4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,200,110"},
    5:{img:"fist5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"190,230,150"},
  },
  herb: {
    0:{img:"herb0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"150,235,140"},
    1:{img:"herb1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"150,235,140"},
    2:{img:"herb2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"140,220,120"},
    4:{img:"herb4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"120,200,110"},
    5:{img:"herb5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"150,235,140"},
  },
  axe: {
    0:{img:"axe0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,190,120"},
    1:{img:"axe1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,190,120"},
    2:{img:"axe2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,190,120"},
    3:{img:"axe3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,190,120"},
    4:{img:"axe4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,180,110"},
    5:{img:"axe5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"255,210,140"},
  },
  talisman: {
    0:{img:"talisman0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,225,130"},
    1:{img:"talisman1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"190,150,255"},
    2:{img:"talisman2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,225,130"},
    3:{img:"talisman3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"190,150,255"},
    4:{img:"talisman4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,225,130"},
    5:{img:"talisman5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"140,230,160"},
  },
  cauldron: {
    0:{img:"cauldron0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,160,100"},
    1:{img:"cauldron1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,160,100"},
    2:{img:"cauldron2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,170,100"},
    4:{img:"cauldron4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,160,100"},
    5:{img:"cauldron5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"255,180,110"},
  },
  zither: {
    0:{img:"zither0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"200,150,255"},
    1:{img:"zither1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"200,150,255"},
    2:{img:"zither2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"200,150,255"},
    4:{img:"zither4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"200,150,255"},
    5:{img:"zither5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"210,160,255"},
  },
  beast: {
    0:{img:"beast0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"120,230,190"},
    1:{img:"beast1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"150,230,190"},
    2:{img:"beast2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"200,230,220"},
    4:{img:"beast4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,150,100"},
    5:{img:"beast5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"180,230,180"},
  },
  archer: {
    0:{img:"archer0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,215,130"},
    1:{img:"archer1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,215,130"},
    2:{img:"archer2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,170,100"},
    3:{img:"archer3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,215,130"},
    4:{img:"archer4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,215,130"},
    5:{img:"archer5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"255,200,120"},
  },
  monkey: {
    0:{img:"monkey0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,205,120"},
    2:{img:"monkey2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,205,120"},
    3:{img:"monkey3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,205,120"},
    4:{img:"monkey4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,205,120"},
    5:{img:"monkey5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"255,215,130"},
  },
  strategist: {
    0:{img:"strategist0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"160,215,255"},
    1:{img:"strategist1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"170,220,255"},
    2:{img:"strategist2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,160,100"},
    3:{img:"strategist3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"160,215,255"},
    4:{img:"strategist4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"170,215,255"},
    5:{img:"strategist5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"255,190,120"},
  },
  painter: {
    0:{img:"painter0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,160,190"},
    1:{img:"painter1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"170,190,255"},
    2:{img:"painter2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"180,200,240"},
    3:{img:"painter3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"160,180,230"},
    4:{img:"painter4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"150,200,230"},
    5:{img:"painter5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"230,200,150"},
  },
  poet: {
    0:{img:"poet0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"160,235,190"},
    1:{img:"poet1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"200,235,255"},
    2:{img:"poet2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"160,235,190"},
    3:{img:"poet3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"200,235,255"},
    4:{img:"poet4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"170,200,200"},
    5:{img:"poet5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"190,235,170"},
  },
  /* ★★ v94 炸弹专家图片特效轮换：1引爆=原核爆图，2-6依次=原1-5技能图（参数不随之交换） */
  bomber: {
    0:{img:"bomber5",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"255,150,70"},
    1:{img:"bomber0",r:165,sizeMul:3.3,anchorY:0.5,flashR:120,tint:"255,205,110"},
    2:{img:"bomber1",r:165,sizeMul:3.3,anchorY:0.5,flashR:110,tint:"205,215,225"},
    3:{img:"bomber2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,120,70"},
    4:{img:"bomber3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,175,85"},
    5:{img:"bomber4",r:250,sizeMul:4.5,anchorY:0.5,flashR:190,tint:"255,190,100"},
  },
  /* ★v87 御风客：青白风系，tint按风刃/气旋/龙卷/风阵/鹏翼/风眼错开 */
  wind: {
    0:{img:"wind0",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"190,240,255"},
    1:{img:"wind1",r:165,sizeMul:3.3,anchorY:0.5,flashR:120,tint:"165,225,250"},
    2:{img:"wind2",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"200,245,255"},
    3:{img:"wind3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"175,235,255"},
    4:{img:"wind4",r:165,sizeMul:3.5,anchorY:0.5,flashR:130,tint:"215,250,255"},
    5:{img:"wind5",r:250,sizeMul:4.5,anchorY:0.5,flashR:190,tint:"185,240,255"},
  },
  /* ★v87 息壤：赭黄石系 */
  earth: {
    0:{img:"earth0",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"220,180,90"},
    1:{img:"earth1",r:165,sizeMul:3.3,anchorY:0.5,flashR:120,tint:"205,165,80"},
    2:{img:"earth2",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"235,195,100"},
    3:{img:"earth3",r:165,sizeMul:3.3,anchorY:0.5,flashR:120,tint:"210,170,85"},
    4:{img:"earth4",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"225,185,95"},
    5:{img:"earth5",r:250,sizeMul:4.5,anchorY:0.5,flashR:190,tint:"230,190,90"},
  },
  /* ★v87 将臣：暗红血系 */
  jiangshi: {
    0:{img:"jiangshi0",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"220,70,90"},
    1:{img:"jiangshi1",r:165,sizeMul:3.3,anchorY:0.5,flashR:120,tint:"190,55,75"},
    2:{img:"jiangshi2",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"235,85,95"},
    3:{img:"jiangshi3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"205,65,85"},
    4:{img:"jiangshi4",r:165,sizeMul:3.5,anchorY:0.5,flashR:130,tint:"240,90,80"},
    5:{img:"jiangshi5",r:250,sizeMul:4.5,anchorY:0.5,flashR:190,tint:"215,70,90"},
  },
  /* ★v87 鬼王：幽绿冥系 */
  ghost: {
    0:{img:"ghost0",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"110,240,190"},
    1:{img:"ghost1",r:165,sizeMul:3.3,anchorY:0.5,flashR:120,tint:"90,225,175"},
    2:{img:"ghost2",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"125,245,195"},
    3:{img:"ghost3",r:165,sizeMul:3.3,anchorY:0.5,flashR:120,tint:"100,230,180"},
    4:{img:"ghost4",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"115,238,188"},
    5:{img:"ghost5",r:250,sizeMul:4.5,anchorY:0.5,flashR:190,tint:"105,235,185"},
  },
  /* ★v87 妖圣：妖紫兽系 */
  demon: {
    0:{img:"demon0",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"200,120,255"},
    1:{img:"demon1",r:165,sizeMul:3.3,anchorY:0.5,flashR:120,tint:"185,105,245"},
    2:{img:"demon2",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"215,135,255"},
    3:{img:"demon3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"195,115,250"},
    4:{img:"demon4",r:165,sizeMul:3.5,anchorY:0.5,flashR:130,tint:"220,140,255"},
    5:{img:"demon5",r:250,sizeMul:4.5,anchorY:0.5,flashR:190,tint:"205,125,255"},
  },
  /* ★v93 判官：紫金黑红 */
  judge: {
    0:{img:"judge0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"155,109,255"},
    1:{img:"judge1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"170,120,235"},
    2:{img:"judge2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"155,90,120"},
    3:{img:"judge3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"210,80,70"},
    4:{img:"judge4",r:165,sizeMul:3.4,anchorY:0.5,flashR:125,tint:"170,120,255"},
    5:{img:"judge5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"216,180,95"},
  },
  /* ★v93 棋圣：蓝白金 */
  chess: {
    0:{img:"chess0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"80,120,180"},
    1:{img:"chess1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"90,130,190"},
    2:{img:"chess2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"100,150,210"},
    3:{img:"chess3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"232,217,140"},
    4:{img:"chess4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"220,210,160"},
    5:{img:"chess5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"232,225,200"},
  },
  /* ★v93 镜师：银蓝紫 */
  mirror: {
    0:{img:"mirror0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"127,232,255"},
    1:{img:"mirror1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"150,190,255"},
    2:{img:"mirror2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"180,170,255"},
    3:{img:"mirror3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"140,220,250"},
    4:{img:"mirror4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"170,180,255"},
    5:{img:"mirror5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"200,180,255"},
  },
  /* ★v93 锻造师：红橙金 */
  forge: {
    0:{img:"forge0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,122,61"},
    1:{img:"forge1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,110,50"},
    2:{img:"forge2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,180,80"},
    3:{img:"forge3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"235,100,55"},
    4:{img:"forge4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,140,70"},
    5:{img:"forge5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"255,208,106"},
  },
  /* ★v93 皮球妖：红金青 */
  ball: {
    0:{img:"ball0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,111,174"},
    1:{img:"ball1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,100,160"},
    2:{img:"ball2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,120,180"},
    3:{img:"ball3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,90,150"},
    4:{img:"ball4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,130,180"},
    5:{img:"ball5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"255,180,200"},
  },
  /* ★v93 铜钱财神：红金纸币 */
  wealth: {
    0:{img:"wealth0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,209,102"},
    1:{img:"wealth1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,190,90"},
    2:{img:"wealth2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,200,110"},
    3:{img:"wealth3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"235,120,80"},
    4:{img:"wealth4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,180,95"},
    5:{img:"wealth5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"255,150,90"},
  },
  /* ★v93 吞吞兽：紫绿金 */
  devour: {
    0:{img:"devour0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"163,74,255"},
    1:{img:"devour1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"140,90,235"},
    2:{img:"devour2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"127,212,255"},
    3:{img:"devour3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"181,92,255"},
    4:{img:"devour4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"155,255,102"},
    5:{img:"devour5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"155,255,102"},
  },
  /* ★v93 陀螺侠：青橙白 */
  spin: {
    0:{img:"spin0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"63,224,192"},
    1:{img:"spin1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"70,210,190"},
    2:{img:"spin2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"90,230,210"},
    3:{img:"spin3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"60,200,180"},
    4:{img:"spin4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"100,225,205"},
    5:{img:"spin5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"160,240,220"},
  },
  /* ★v93 地鼠锤：土黄棕 */
  mole: {
    0:{img:"mole0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"200,154,90"},
    1:{img:"mole1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"185,140,80"},
    2:{img:"mole2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"210,165,95"},
    3:{img:"mole3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"190,145,85"},
    4:{img:"mole4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"200,150,90"},
    5:{img:"mole5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"180,140,90"},
  },
  /* ★ 骰子：紫银金，6点为金色大招 */
  dice: {
    0:{img:"dice0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"201,168,255"},
    1:{img:"dice1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"190,150,250"},
    2:{img:"dice2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"175,135,245"},
    3:{img:"dice3",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"160,120,240"},
    4:{img:"dice4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"210,180,255"},
    5:{img:"dice5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"255,210,120"},
  },
  /* ★ 篮球终结者：橙金，三分球为金色大招 */
  hoops: {
    0:{img:"hoops0",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,138,61"},
    1:{img:"hoops1",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"122,214,255"},
    2:{img:"hoops2",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,210,120"},
    /* 3(中场休息)：自吃鸡腿，不生成飞向敌人的引子，鸡腿图在技能函数内贴身前绘制 */
    4:{img:"hoops4",r:165,sizeMul:3.3,anchorY:0.5,flashR:125,tint:"255,150,70"},
    5:{img:"hoops5",r:250,sizeMul:4.4,anchorY:0.5,flashR:185,tint:"255,210,120"},
  },
};
