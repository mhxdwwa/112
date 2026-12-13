/* ===== ★★ v137 新增9职业技能函数（按角色标志物彻底重做） =====
   用户明确指出：飞出去的东西必须是角色自己的标志物，不能用通用光球，
   也不能混入其他职业的元素。因此本版为每个职业固定一种核心投射物：
     判官=簿页/锁链，棋圣=棋子/棋盘，镜师=碎镜，
     锻造师=燃火巨锤，皮球妖=手中红色皮球，
     财神=红色纸币，吞吞兽=紫绿远程能量束，
     陀螺侠=旋转陀螺/风刃，地鼠锤=石锤/碎石。
   饕餮巨口全部技能改为远程光束；其他职业也只使用自身专属粒子。
   伤害仍沿用 skillAtkVal / skAim / skSpot / meleeAoe / PVP 预算池。 */

const V137_DMG = [16, 24, 30, 36, 42, 52];

function v137Begin(idx, label, color, melee){
  const p = currentSkillCaster || G.player;
  if(!p) return null;
  playSound('skillCast');
  skCastPose(p, Math.min(1.1, 0.36 + idx * 0.10), label, color, 34 + idx * 3);
  return {
    p, idx, label, color,
    A: skillAtkVal(p),
    tg: skAim(p, melee ? 120 : 340),
    melee: !!melee,
    dmg: V137_DMG[idx] || 16
  };
}

function v137Spot(c){
  return skSpot(c.p, c.tg, c.melee ? 112 : 126, 780);
}

function v137Hit(c, waves, w, opt){
  opt = opt || {};
  const s = v137Spot(c);
  const R = (opt.radius || 145) + c.idx * 22;
  meleeAoe(c.p, s.x, s.y, R, c.A * c.dmg / waves, {
    kb: 120 + c.idx * 45,
    launch: !!opt.launch && w === waves - 1
  });
  if(opt.stun && w === 0){
    stunFoes(c.p, s.x, s.y, R, opt.stun, opt.label || c.label, opt.stunColor || c.color);
  }
  if(c.idx >= 3 || opt.shake) skShake(6 + c.idx * 3, opt.flash ? 0.05 : 0, c.color);
}

/* 真正的物象投射物：飞出去的就是 shape 本身，noHit 只负责视觉，
   伤害统一由 v137Hit 在目标活坐标结算，避免重复扣血。 */
function v137Shot(c, shape, count, opt){
  if(!G || !G.projectiles) return;
  opt = opt || {};
  const speed = opt.speed || 1800;
  for(let i = 0; i < count; i++){
    skAt(i * (opt.shotGap || 48), function(){
      if(!G || !G.projectiles) return;
      const s = v137Spot(c);
      const sx = c.p.x + c.p.facing * (opt.originX || 42);
      const sy = c.p.y - (opt.originY || 72);
      const tx = s.x + rand(-(opt.jitter || 6), opt.jitter || 6);
      const ty = s.y - 44 - rand(0, opt.rise || 0);
      const a = Math.atan2(ty - sy, tx - sx);
      const dist = Math.hypot(tx - sx, ty - sy);
      G.projectiles.push({
        kind:'spellShot', subKind:'shape', shape,
        x:sx, y:sy, h:opt.h || 54,
        vx:Math.cos(a) * speed, vy:Math.sin(a) * speed,
        life: Math.min(1.2, dist / speed + 0.18),
        w:opt.w || 20, hh:opt.hh || 20, dmg:0, pierce:1, hitSet:new Set(),
        color:opt.color || c.color, glow:opt.color || c.color, core:'#ffffff',
        rot:a, facing:Math.cos(a) >= 0 ? 1 : -1,
        owner:c.p, trail:false, scale:1, homingStr:9, noHit:true
      });
    });
  }
}

function v137Cast(c, cfg){
  if(!c) return;
  cfg = cfg || {};
  if(cfg.onCast) cfg.onCast(c);
  const waves = cfg.waves || 1;
  const gap = cfg.gap || 380;
  const delay = cfg.delay === undefined ? 320 : cfg.delay;
  const impactDelay = cfg.impactDelay === undefined ? 240 : cfg.impactDelay;
  for(let w = 0; w < waves; w++){
    const at = delay + w * gap;
    skAt(at, function(){
      v137Shot(c, cfg.shape, cfg.shots || 2, cfg);
    });
    skAt(at + impactDelay, function(){
      const s = v137Spot(c);
      if(cfg.impact) cfg.impact(c, s, w, waves);
      v137Hit(c, waves, w, cfg.hit || {});
    });
  }
}

/* 专属粒子底层：只生成指定 shape，绝不退化成随机光球。 */
function fx137(x, y, shape, color, n, opt){
  opt = opt || {};
  spawnParticles(x, y, n || 6, Object.assign({
    shape, color,
    spMin: opt.spMin !== undefined ? opt.spMin : 70,
    spMax: opt.spMax !== undefined ? opt.spMax : 280,
    lifeMin: opt.lifeMin !== undefined ? opt.lifeMin : 0.28,
    lifeMax: opt.lifeMax !== undefined ? opt.lifeMax : 0.72,
    sizeMin: opt.sizeMin !== undefined ? opt.sizeMin : 4,
    sizeMax: opt.sizeMax !== undefined ? opt.sizeMax : 9,
    grav: opt.grav !== undefined ? opt.grav : 420,
    angle: opt.angle !== undefined ? opt.angle : undefined,
    spread: opt.spread !== undefined ? opt.spread : Math.PI,
    spin: opt.spin !== undefined ? opt.spin : rand(-6, 6),
    rot: opt.rot !== undefined ? opt.rot : rand(0, TAU),
    essential: true
  }, opt));
}

function fx137Orbit(x, y, r, shape, color, n, opt){
  opt = opt || {};
  const count = Math.max(2, n || 6);
  for(let i = 0; i < count; i++){
    const a = (i / count) * TAU + (opt.phase || 0);
    fx137(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.52, shape, color, 1, Object.assign({
      angle: a + Math.PI / 2, spread: 0.32,
      spMin: 60, spMax: 180, grav: opt.grav !== undefined ? opt.grav : -10,
      sizeMin: opt.sizeMin || 4, sizeMax: opt.sizeMax || 9,
      spin: opt.spin !== undefined ? opt.spin : 4
    }, opt));
  }
}

function fx137Rain(x, y, r, shape, color, n, opt){
  opt = opt || {};
  for(let i = 0; i < Math.max(3, n || 6); i++){
    fx137(x + rand(-r, r), y - rand(90, 250), shape, color, 1, Object.assign({
      angle: Math.PI / 2 + rand(-0.22, 0.22), spread: 0.18,
      spMin: 80, spMax: 240, grav: opt.grav !== undefined ? opt.grav : 520,
      sizeMin: opt.sizeMin || 4, sizeMax: opt.sizeMax || 9,
      spin: opt.spin !== undefined ? opt.spin : 4
    }, opt));
  }
}

function fx137Burst(x, y, shape, color, n, opt){
  fx137(x, y, shape, color, n, Object.assign({
    spMin: 120, spMax: 380, grav: 320,
    sizeMin: 4, sizeMax: 9, spin: 5
  }, opt || {}));
}

function fx137Vortex(x, y, r, shape, color, n, opt){
  opt = opt || {};
  const count = Math.max(3, n || 6), turns = opt.turns || 1.6;
  for(let i = 0; i < count; i++){
    const t = i / count;
    const a = (opt.phase || 0) + t * TAU * turns;
    const rr = r * (0.18 + 0.82 * t);
    fx137(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.55, shape, color, 1, Object.assign({
      angle: a + Math.PI / 2, spread: 0.5,
      spMin: 70, spMax: 220, grav: opt.grav !== undefined ? opt.grav : -20,
      sizeMin: opt.sizeMin || 5, sizeMax: opt.sizeMax || 11,
      spin: opt.spin !== undefined ? opt.spin : 6
    }, opt));
  }
}

/* ---------------- 判官：簿页、锁链、生死簿 ---------------- */
function judgeImpact(c, s, w){
  const j = c.idx;
  fx137Rain(s.x, s.y - 180, 30 + j * 6, 'page', j % 2 ? '#ff4b3e' : '#e9dcc0', 6 + j * 2,
    { grav: 520, spin: 5, sizeMin: 4, sizeMax: 9 });
  fx137Orbit(s.x, s.y - 42, 70 + j * 16, 'chain', j % 2 ? '#d7b16b' : '#bf3a30', 5 + j,
    { spMin: 90, spMax: 220, grav: 70, sizeMin: 3, sizeMax: 6, spin: 3.4 });
  addEffect(j % 2 ? 'runeCircle' : 'ghostHand', s.x, s.y - 20, 0.38,
    { color: c.color, n: 3 + j, r: 70 + j * 20 });
}
function judgeCast(c){
  fx137Orbit(c.p.x, c.p.y - 122, 28 + c.idx * 5, 'book', '#d8b45f', 3 + c.idx,
    { spMin: 20, spMax: 80, grav: -30, spin: 2.2, sizeMin: 6, sizeMax: 10 });
}

function castJudgeBrush(){
  return v137Cast(v137Begin(0, '判 笔 勾 名', '#9b6dff', false), {
    shape:'page', shots:2, delay:280, impact:judgeImpact, onCast:judgeCast,
    hit:{ radius:140 }
  });
}
function castJudgeContract(){
  return v137Cast(v137Begin(1, '生 死 契 印', '#9b6dff', false), {
    shape:'page', shots:3, delay:300, impact:judgeImpact, onCast:judgeCast,
    hit:{ radius:150, stun:0.9, stunColor:'#9b6dff' }
  });
}
function castJudgeHook(){
  return v137Cast(v137Begin(2, '幽 冥 锁 魂', '#9b6dff', false), {
    shape:'chain', shots:3, delay:320, impact:judgeImpact, onCast:judgeCast,
    hit:{ radius:160 }
  });
}
function castJudgeImpartial(){
  return v137Cast(v137Begin(3, '一 笔 断 案', '#a77bff', false), {
    shape:'page', shots:4, delay:300, waves:2, gap:360, impact:judgeImpact, onCast:judgeCast,
    hit:{ radius:168, shake:true }
  });
}
function castJudgeGhostTrial(){
  return v137Cast(v137Begin(4, '夜 审 群 鬼', '#b489ff', false), {
    shape:'chain', shots:5, delay:300, waves:2, gap:350, impact:judgeImpact, onCast:judgeCast,
    hit:{ radius:178, shake:true }
  });
}
function castJudgeFinal(){
  return v137Cast(v137Begin(5, '生 死 判 决', '#c69cff', false), {
    shape:'book', shots:6, delay:340, waves:3, gap:360, impact:judgeImpact, onCast:judgeCast,
    hit:{ radius:192, stun:1.0, stunColor:'#c69aff', launch:true, flash:true }
  });
}

/* ---------------- 棋圣：棋子、棋盘、阵纹 ---------------- */
function chessImpact(c, s, w){
  const j = c.idx;
  fx137Rain(s.x, s.y - 215, 52 + j * 10, 'chess', j % 2 ? '#e9e1c8' : '#3a4a68', 7 + j * 2,
    { grav: 560, spin: 3, sizeMin: 4, sizeMax: 9 });
  fx137Orbit(s.x, s.y - 50, 52 + j * 10, 'board', '#f2d98a', 2 + Math.floor(j / 2),
    { spMin: 20, spMax: 70, grav: -40, spin: 1.6, sizeMin: 10, sizeMax: 14 });
  addEffect('runeCircle', s.x, s.y - 50, 0.42,
    { color:'#d8c8a0', color2:'#fff8dc', r:80 + j * 18, n:6 + j, speed:2.2 });
}
function chessCast(c){
  fx137Orbit(c.p.x, c.p.y - 74, 48 + c.idx * 6, 'board', '#d8c8a0', 2 + Math.floor(c.idx / 2),
    { spMin:20, spMax:70, grav:-40, spin:1.6, sizeMin:10, sizeMax:14 });
  fx137Orbit(c.p.x, c.p.y - 74, 26 + c.idx * 4, 'chess', '#f0dfae', 4 + c.idx,
    { spMin:30, spMax:90, grav:-30, spin:3, sizeMin:4, sizeMax:8 });
}

function castChessPlace(){
  return v137Cast(v137Begin(0, '天 元 落 子', '#d8c8a0', false), {
    shape:'chess', shots:2, delay:280, impact:chessImpact, onCast:chessCast,
    hit:{ radius:142 }
  });
}
function castChessOpen(){
  return v137Cast(v137Begin(1, '棋 盘 困 局', '#d8c8a0', false), {
    shape:'chess', shots:3, delay:300, impact:chessImpact, onCast:chessCast,
    hit:{ radius:152, stun:0.9, stunColor:'#d8c8a0' }
  });
}
function castChessRook(){
  return v137Cast(v137Begin(2, '车 · 横 冲', '#e0d0a8', false), {
    shape:'chess', shots:4, delay:310, impact:chessImpact, onCast:chessCast,
    hit:{ radius:166 }
  });
}
function castChessKnight(){
  return v137Cast(v137Begin(3, '马 · 踏 营', '#cfbc90', false), {
    shape:'chess', shots:4, delay:300, waves:2, gap:360, impact:chessImpact, onCast:chessCast,
    hit:{ radius:176, shake:true }
  });
}
function castChessCannon(){
  return v137Cast(v137Begin(4, '炮 · 隔 山', '#e2d2aa', false), {
    shape:'board', shots:3, delay:300, waves:2, gap:350, impact:chessImpact, onCast:chessCast,
    hit:{ radius:186, shake:true }
  });
}
function castChessDecide(){
  return v137Cast(v137Begin(5, '一 子 定 乾 坤', '#f0dfae', false), {
    shape:'chess', shots:6, delay:340, waves:3, gap:360, impact:chessImpact, onCast:chessCast,
    hit:{ radius:200, stun:1.0, stunColor:'#fffbe0', launch:true, flash:true }
  });
}

/* ---------------- 镜师：只有碎镜，不用冰晶代替 ---------------- */
function mirrorImpact(c, s, w){
  const j = c.idx;
  fx137Orbit(s.x, s.y - 50, 58 + j * 12, 'mirror', c.color, 7 + j * 2,
    { spMin:70, spMax:200, grav:-10, spin:5, sizeMin:4, sizeMax:10 });
  fx137Burst(s.x, s.y - 52, 'mirror', '#ffffff', 7 + j * 2,
    { spMin:160, spMax:420, grav:280, sizeMin:3, sizeMax:8, spin:7 });
  addEffect('hitRing', s.x, s.y - 30, 0.42, { color:c.color, r:80 + j * 18 });
}
function mirrorCast(c){
  fx137Orbit(c.p.x, c.p.y - 78, 46 + c.idx * 8, 'mirror', c.color, 7 + c.idx * 2,
    { spMin:60, spMax:180, grav:-10, spin:4.5, sizeMin:4, sizeMax:10 });
}

function castMirrorBlade(){
  return v137Cast(v137Begin(0, '镜 光 刃', '#7fe8ff', false), {
    shape:'mirror', shots:3, delay:280, impact:mirrorImpact, onCast:mirrorCast,
    hit:{ radius:142 }
  });
}
function castMirrorReverse(){
  return v137Cast(v137Begin(1, '镜 界 反 照', '#7fe8ff', false), {
    shape:'mirror', shots:4, delay:300, impact:mirrorImpact, onCast:mirrorCast,
    hit:{ radius:152, stun:1.0, stunColor:'#7fe8ff' }
  });
}
function castMirrorShards(){
  return v137Cast(v137Begin(2, '碎 镜 千 影', '#8feaff', false), {
    shape:'mirror', shots:5, delay:310, impact:mirrorImpact, onCast:mirrorCast,
    hit:{ radius:164 }
  });
}
function castMirrorClone(){
  return v137Cast(v137Begin(3, '镜 影 分 身', '#7fe8ff', false), {
    shape:'mirror', shots:5, delay:300, waves:2, gap:370, impact:mirrorImpact, onCast:mirrorCast,
    hit:{ radius:174, shake:true }
  });
}
function castMirrorThousand(){
  return v137Cast(v137Begin(4, '万 镜 归 一', '#9bf0ff', false), {
    shape:'mirror', shots:6, delay:300, waves:2, gap:350, impact:mirrorImpact, onCast:mirrorCast,
    hit:{ radius:184, shake:true }
  });
}
function castMirrorMoon(){
  return v137Cast(v137Begin(5, '镜 花 水 月', '#b0f4ff', false), {
    shape:'mirror', shots:7, delay:340, waves:3, gap:360, impact:mirrorImpact, onCast:mirrorCast,
    hit:{ radius:198, stun:1.0, stunColor:'#b0f4ff', launch:true, flash:true }
  });
}

/* ---------------- 锻造师：燃烧巨锤 + 火星 + 碎石 ---------------- */
function forgeImpact(c, s, w){
  const j = c.idx;
  fx137Orbit(s.x, s.y - 42, 62 + j * 10, 'hammer', j % 2 ? '#ffd06a' : '#8c5a2a', 2 + Math.floor(j / 2),
    { spMin:40, spMax:120, grav:-20, spin:2.4, sizeMin:9, sizeMax:14 });
  fx137Rain(s.x, s.y - 190, 46 + j * 8, 'ember', '#ff9a3d', 8 + j * 2,
    { grav:520, spin:6, sizeMin:4, sizeMax:9 });
  fx137Burst(s.x, s.y - 12, 'rock', '#7a5030', 5 + j,
    { spMin:120, spMax:360, grav:900, sizeMin:4, sizeMax:10, spin:5 });
  addEffect('emberBurst', s.x, s.y - 20, 0.45,
    { color:'#ff7a3d', color2:'#ffc26a', r:80 + j * 20, n:6 + j });
}
function forgeCast(c){
  fx137Orbit(c.p.x, c.p.y - 42, 42 + c.idx * 5, 'hammer', '#ffc26a', 2 + Math.floor(c.idx / 2),
    { spMin:40, spMax:120, grav:-20, spin:2.4, sizeMin:9, sizeMax:14 });
}

function castForgeHammer(){
  return v137Cast(v137Begin(0, '燃 火 锤 击', '#ff7a3d', true), {
    shape:'hammer', shots:2, delay:280, impact:forgeImpact, onCast:forgeCast,
    color:'#ff7a3d', hit:{ radius:145 }
  });
}
function castForgeQuench(){
  return v137Cast(v137Begin(1, '淬 火 锻 锋', '#ff7a3d', true), {
    shape:'hammer', shots:3, delay:300, impact:forgeImpact, onCast:forgeCast,
    color:'#ffd06a', hit:{ radius:156, stun:0.9, stunColor:'#ff7a3d' }
  });
}
function castForgeSparks(){
  return v137Cast(v137Begin(2, '火 星 四 溅', '#ff8a3d', false), {
    shape:'hammer', shots:4, delay:310, impact:forgeImpact, onCast:forgeCast,
    color:'#ff9a3d', hit:{ radius:168 }
  });
}
function castForgeAnvil(){
  return v137Cast(v137Begin(3, '铁 砧 震 地', '#f56a2d', true), {
    shape:'hammer', shots:4, delay:300, waves:2, gap:360, impact:forgeImpact, onCast:forgeCast,
    color:'#ffb85a', hit:{ radius:178, shake:true }
  });
}
function castForgeThousand(){
  return v137Cast(v137Begin(4, '千 锤 百 炼', '#ff7a3d', true), {
    shape:'hammer', shots:5, delay:300, waves:3, gap:350, impact:forgeImpact, onCast:forgeCast,
    color:'#ffd06a', hit:{ radius:188, shake:true }
  });
}
function castForgeDivine(){
  return v137Cast(v137Begin(5, '神 兵 问 世', '#ff9a4d', true), {
    shape:'hammer', shots:6, delay:340, waves:3, gap:360, impact:forgeImpact, onCast:forgeCast,
    color:'#fff0a0', hit:{ radius:202, stun:1.0, stunColor:'#ff9a4d', launch:true, flash:true }
  });
}

/* ---------------- 皮球妖：丢出去的只能是手中红色皮球 ---------------- */
function ballImpact(c, s, w){
  const j = c.idx;
  fx137Orbit(s.x, s.y - 48, 42 + j * 10, 'ball', '#ff3d36', 4 + j,
    { spMin:60, spMax:200, grav:260, spin:7, sizeMin:8, sizeMax:14 });
  fx137Burst(s.x, s.y - 16, 'ball', '#ff6fae', 4 + j,
    { spMin:120, spMax:340, grav:700, sizeMin:8, sizeMax:14, spin:7 });
  addEffect('shockWave', s.x, s.y, 0.4, { facing:c.p.facing, r:80 + j * 20, color:c.color });
}
function ballCast(c){
  fx137Orbit(c.p.x, c.p.y - 72, 42 + c.idx * 6, 'ball', '#ff3d36', 2 + Math.floor(c.idx / 2),
    { spMin:50, spMax:130, grav:-30, spin:6, sizeMin:9, sizeMax:15 });
}

function castBallShoot(){
  return v137Cast(v137Begin(0, '弹 球 射 击', '#ff6fae', false), {
    shape:'ball', shots:2, delay:280, impact:ballImpact, onCast:ballCast,
    color:'#ff3d36', hit:{ radius:142 }
  });
}
function castBallCharge(){
  return v137Cast(v137Begin(1, '蓄 力 弹 幕', '#ff6fae', false), {
    shape:'ball', shots:3, delay:300, impact:ballImpact, onCast:ballCast,
    color:'#ff3d36', hit:{ radius:152, stun:0.9, stunColor:'#ff6fae' }
  });
}
function castBallCombo(){
  return v137Cast(v137Begin(2, '连 珠 弹', '#ff7ab6', false), {
    shape:'ball', shots:4, delay:310, waves:2, gap:390, impact:ballImpact, onCast:ballCast,
    color:'#ff3d36', hit:{ radius:164 }
  });
}
function castBallSlam(){
  return v137Cast(v137Begin(3, '重 磅 砸 落', '#f562a4', true), {
    shape:'ball', shots:4, delay:300, waves:2, gap:360, impact:ballImpact, onCast:ballCast,
    color:'#ff3d36', hit:{ radius:176, shake:true }
  });
}
function castBallRain(){
  return v137Cast(v137Begin(4, '漫 天 球 雨', '#ff6fae', false), {
    shape:'ball', shots:6, delay:300, waves:2, gap:350, impact:ballImpact, onCast:ballCast,
    color:'#ff3d36', hit:{ radius:188, shake:true }
  });
}
function castBallLimit(){
  return v137Cast(v137Begin(5, '极 限 弹 跳', '#ff8ec0', false), {
    shape:'ball', shots:7, delay:340, waves:3, gap:360, impact:ballImpact, onCast:ballCast,
    color:'#ff3d36', hit:{ radius:202, stun:1.0, stunColor:'#ff8ec0', launch:true, flash:true }
  });
}

/* ---------------- 财神：丢出去的只能是红色纸币 ---------------- */
function wealthImpact(c, s, w){
  const j = c.idx;
  fx137Rain(s.x, s.y - 220, 60 + j * 10, 'bill', '#e8443a', 8 + j * 2,
    { grav:540, spin:4, sizeMin:4, sizeMax:9 });
  fx137Orbit(s.x, s.y - 50, 62 + j * 14, 'bill', '#ffd166', 5 + j,
    { spMin:70, spMax:220, grav:120, spin:5, sizeMin:4, sizeMax:9 });
  if(j >= 4){
    fx137Vortex(s.x, s.y - 70, 70 + j * 16, 'silk', '#ffd166', 4 + j,
      { spin:5.4, grav:-10, sizeMin:6, sizeMax:12 });
  }
  addEffect(j >= 4 ? 'samsaraVortex' : 'hitRing', s.x, s.y - 45, 0.45,
    { color:'#ff5a4e', r:80 + j * 20 });
}
function wealthCast(c){
  fx137Orbit(c.p.x, c.p.y - 82, 56 + c.idx * 8, 'bill', '#e8443a', 6 + c.idx * 2,
    { spMin:40, spMax:140, grav:120, spin:4.2, sizeMin:5, sizeMax:10 });
}

function castWealthCoin(){
  return v137Cast(v137Begin(0, '纸 币 飞 镖', '#ff5a4e', false), {
    shape:'bill', shots:3, delay:280, impact:wealthImpact, onCast:wealthCast,
    color:'#e8443a', hit:{ radius:142 }
  });
}
function castWealthLucky(){
  const p0 = currentSkillCaster || G.player;
  if(p0 && p0.maxMp) p0.mp = Math.min(p0.maxMp, p0.mp + Math.round(p0.maxMp * 0.12));
  if(p0) spawnText(p0.x, p0.y - 150, 120, '招财进宝·回蓝', '#ffd166', 20);
  return v137Cast(v137Begin(1, '招 财 进 宝', '#ff5a4e', false), {
    shape:'bill', shots:4, delay:300, impact:wealthImpact, onCast:wealthCast,
    color:'#e8443a', hit:{ radius:152, stun:0.9, stunColor:'#ffd166' }
  });
}
function castWealthIngot(){
  return v137Cast(v137Begin(2, '厚 钞 砸 落', '#ff5a4e', false), {
    shape:'bill', shots:4, delay:310, impact:wealthImpact, onCast:wealthCast,
    color:'#e8443a', hit:{ radius:164 }
  });
}
function castWealthString(){
  return v137Cast(v137Begin(3, '钞 卷 横 扫', '#ff6a55', false), {
    shape:'bill', shots:5, delay:300, waves:2, gap:360, impact:wealthImpact, onCast:wealthCast,
    color:'#e8443a', hit:{ radius:176, shake:true }
  });
}
function castWealthScatter(){
  return v137Cast(v137Begin(4, '散 财 满 地', '#ff5a4e', false), {
    shape:'bill', shots:6, delay:300, waves:2, gap:350, impact:wealthImpact, onCast:wealthCast,
    color:'#e8443a', hit:{ radius:188, shake:true }
  });
}
function castWealthRich(){
  return v137Cast(v137Begin(5, '富 甲 天 下', '#ffd166', false), {
    shape:'bill', shots:8, delay:340, waves:3, gap:360, impact:wealthImpact, onCast:wealthCast,
    color:'#e8443a', hit:{ radius:202, stun:1.0, stunColor:'#ffd166', launch:true, flash:true }
  });
}

/* ---------------- 吞吞兽：饕餮巨口全部改为远程紫绿光束 ---------------- */
function devourImpact(c, s, w){
  const j = c.idx;
  fx137Burst(s.x, s.y - 52, 'beam', j % 2 ? '#9bff66' : '#a34aff', 5 + j,
    { spMin:150, spMax:420, grav:120, sizeMin:5, sizeMax:11, spin:2 });
  fx137Orbit(s.x, s.y - 45, 48 + j * 12, 'leaf', '#8cff66', 5 + j,
    { spMin:90, spMax:260, grav:180, spin:6, sizeMin:4, sizeMax:9 });
  addEffect(j >= 3 ? 'samsaraVortex' : 'bloodStain', s.x, s.y - 28, 0.42,
    { color:'#a34aff', r:80 + j * 18 });
}
function devourCast(c){
  fx137Orbit(c.p.x, c.p.y - 70, 30 + c.idx * 4, 'maw', '#a34aff', 1 + Math.floor(c.idx / 2),
    { spMin:20, spMax:70, grav:-20, spin:2.2, sizeMin:10, sizeMax:15 });
}

function castDevourBite(){
  return v137Cast(v137Begin(0, '远 程 吞 咬', '#a34aff', false), {
    shape:'beam', shots:2, delay:280, impact:devourImpact, onCast:devourCast,
    color:'#a34aff', hit:{ radius:145 }
  });
}
function castDevourHunger(){
  return v137Cast(v137Begin(1, '饥 饿 吞 噬', '#a34aff', false), {
    shape:'beam', shots:3, delay:300, impact:devourImpact, onCast:devourCast,
    color:'#9bff66', hit:{ radius:156, stun:0.9, stunColor:'#a34aff' }
  });
}
function castDevourRend(){
  return v137Cast(v137Begin(2, '裂 咬 撕 扯', '#b055ff', false), {
    shape:'beam', shots:4, delay:310, waves:2, gap:390, impact:devourImpact, onCast:devourCast,
    color:'#a34aff', hit:{ radius:168 }
  });
}
function castDevourSuck(){
  return v137Cast(v137Begin(3, '吞 风 吸 月', '#9b42ff', false), {
    shape:'beam', shots:4, delay:300, waves:2, gap:360, impact:devourImpact, onCast:devourCast,
    color:'#9bff66', hit:{ radius:178, shake:true }
  });
}
function castDevourHorde(){
  return v137Cast(v137Begin(4, '兽 群 袭', '#a34aff', false), {
    shape:'beam', shots:5, delay:300, waves:2, gap:350, impact:devourImpact, onCast:devourCast,
    color:'#a34aff', hit:{ radius:190, shake:true }
  });
}
function castDevourSky(){
  return v137Cast(v137Begin(5, '吞 天 噬 地', '#b55cff', false), {
    shape:'beam', shots:6, delay:340, waves:3, gap:360, impact:devourImpact, onCast:devourCast,
    color:'#9bff66', hit:{ radius:204, stun:1.0, stunColor:'#b55cff', launch:true, flash:true }
  });
}

/* ---------------- 陀螺侠：本体化身陀螺旋转冲撞（参照捶地鼠突进） ---------------- */
function spinImpact(c, s, w){
  const j = c.idx;
  const R = 64 + j * 20;
  fx137Orbit(s.x, s.y - 50, R*0.6, 'top', c.color, 4 + j,
    { spMin:90, spMax:230, grav:160, spin:10, sizeMin:7, sizeMax:12 });
  fx137Vortex(s.x, s.y - 54, R, j % 2 ? '#b8fff6' : '#3fe0c0', 8 + j * 2,
    { spin:9, grav:-30, sizeMin:5, sizeMax:11 });
  addEffect('samsaraVortex', s.x, s.y - 44, 0.42, { color:c.color, r:78 + j * 18 });
}
/* ★ 本体陀螺：起手绕体风环 → 旋身位移/原地蓄力，按技能分级旋转半径与冲撞方式 */
function spinPounce(c){
  const p = c.p;
  if(!p) return;
  const j = c.idx;
  /* 起手旋身：青色风环绕体 */
  fx137Orbit(p.x, p.y - 40, 30 + j * 8, 'top', c.color, 3 + j,
    { spMin:50, spMax:140, grav:120, spin:9, sizeMin:7, sizeMax:12 });
  const dash = j === 3;   /* 直线突进冲撞 */
  const hold = j === 1;   /* 旋力蓄力，原地不位移 */
  skAt(140 + j * 18, function(){
    if(!p || p.dead) return;
    const tg = skAim(p, hold ? 70 : 240);
    if(tg){
      p.facing = tg.x > p.x ? 1 : -1;
      const off = dash ? 40 : (hold ? 0 : 64);
      p.x = clamp(tg.x - p.facing * off, WORLD_L + 30, WORLD_R - 30);
    }
    const R = 70 + j * 26;   /* 旋转半径随技能逐级放大 */
    fx137Orbit(p.x, p.y - 44, R*0.6, 'top', j % 2 ? '#a0fff0' : '#3fe0c0', 4 + j,
      { spMin:90, spMax:230, grav:160, spin:10, sizeMin:7, sizeMax:12 });
    fx137Vortex(p.x, p.y - 48, R, j % 2 ? '#b8fff6' : '#3fe0c0', 8 + j * 2,
      { spin:9, grav:-30, sizeMin:5, sizeMax:11 });
    addEffect('afterImage', p.x, p.y, 0.42, {facing:p.facing, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.6, color:'#3fe0c0'});
  });
}

function castSpinTop(){
  /* 陀螺击：贴近敌人旋身小半径斩击 */
  return v137Cast(v137Begin(0, '陀 螺 击', '#3fe0c0', true), {
    shape:'top', shots:2, delay:280, impact:spinImpact, onCast:spinPounce,
    color:'#3fe0c0', hit:{ radius:140 }
  });
}
function castSpinAccel(){
  /* 旋力加速：原地旋身蓄力，甩出陀螺碎片，强化下一招 */
  return v137Cast(v137Begin(1, '旋 力 加 速', '#3fe0c0', true), {
    shape:'top', shots:0, delay:300, impact:spinImpact, onCast:spinPounce,
    color:'#a0fff0', hit:{ radius:152, stun:0.9, stunColor:'#3fe0c0' }
  });
}
function castSpinSlash(){
  /* 旋风斩：化身陀螺原地中圈旋斩，风刃扫周身 */
  return v137Cast(v137Begin(2, '旋 风 斩', '#45e8c4', true), {
    shape:'top', shots:3, delay:310, waves:2, gap:380, impact:spinImpact, onCast:spinPounce,
    color:'#b8fff6', hit:{ radius:166 }
  });
}
function castSpinRush(){
  /* 陀螺突进：化身陀螺直线冲撞，撞飞沿途敌人 */
  return v137Cast(v137Begin(3, '陀 螺 突 进', '#35d8b8', true), {
    shape:'top', shots:4, delay:300, waves:2, gap:360, impact:spinImpact, onCast:spinPounce,
    color:'#a8fff0', hit:{ radius:178, shake:true }
  });
}
function castSpinEye(){
  /* 风眼：卷起原地大风眼，大范围旋转绞杀 */
  return v137Cast(v137Begin(4, '风 眼', '#3fe0c0', true), {
    shape:'top', shots:4, delay:300, waves:2, gap:350, impact:spinImpact, onCast:spinPounce,
    color:'#c0fff8', hit:{ radius:190, shake:true }
  });
}
function castSpinHeaven(){
  /* 天旋地转：化身巨型陀螺掀动旋转风暴，最大半径多段绞杀 */
  return v137Cast(v137Begin(5, '天 旋 地 转', '#5ff0d0', true), {
    shape:'top', shots:6, delay:340, waves:3, gap:360, impact:spinImpact, onCast:spinPounce,
    color:'#e0fffa', hit:{ radius:204, stun:1.0, stunColor:'#5ff0d0', launch:true, flash:true }
  });
}

/* ---------------- 地鼠锤：石锤砸地 + 碎石冲击 ---------------- */
function moleImpact(c, s, w){
  const j = c.idx;
  fx137Orbit(s.x, s.y - 10, 36 + j * 8, 'hammer', '#c89a5a', 2 + Math.floor(j / 2),
    { spMin:100, spMax:300, grav:900, spin:3, sizeMin:9, sizeMax:14 });
  fx137Burst(s.x, s.y - 8, 'rock', '#b58a55', 6 + j,
    { spMin:100, spMax:320, grav:900, sizeMin:4, sizeMax:10, spin:5 });
  addEffect('groundCrack', s.x, s.y, 0.42, { color:'#ffd08a', r:80 + j * 20 });
  if(j >= 3) addEffect('shockWave', s.x, s.y, 0.4,
    { facing:c.p.facing, r:110 + j * 24, color:'#f0d0a0' });
}
function moleCast(c){
  fx137Burst(c.p.x, c.p.y - 6, 'rock', '#b58a55', 6 + c.idx,
    { spMin:80, spMax:260, grav:820, sizeMin:4, sizeMax:9, spin:5 });
}
/* ★ 地鼠锤近战钻地突进：原地消失钻地 → 破土而出贴到敌人身边砸击 */
function molePounce(c){
  const p = c.p;
  if(!p) return;
  /* 原地钻地：碎石尘效卷起 */
  fx137Burst(p.x, p.y - 6, 'rock', '#b58a55', 8 + c.idx,
    { spMin:90, spMax:300, grav:860, sizeMin:4, sizeMax:10, spin:5 });
  skAt(180, function(){
    if(!p || p.dead) return;
    const tg = skAim(p, 220);
    if(tg){
      p.facing = tg.x > p.x ? 1 : -1;
      p.x = clamp(tg.x - p.facing * 46, WORLD_L + 30, WORLD_R - 30);
    }
    /* 破土而出：碎石土光 + 出土残影 */
    fx137Burst(p.x, p.y - 8, 'rock', '#c89a5a', 10 + c.idx,
      { spMin:120, spMax:340, grav:880, sizeMin:5, sizeMax:11, spin:6 });
    addEffect('afterImage', p.x, p.y, 0.44, {facing:p.facing, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.62, color:'#c89a5a'});
  });
}

function castMoleHammer(){
  return v137Cast(v137Begin(0, '锤 击', '#c89a5a', true), {
    shape:'hammer', shots:2, delay:280, impact:moleImpact, onCast:molePounce,
    color:'#c89a5a', hit:{ radius:146 }
  });
}
function castMoleDig(){
  return v137Cast(v137Begin(1, '钻 地 蓄 势', '#c89a5a', true), {
    shape:'hammer', shots:3, delay:300, impact:moleImpact, onCast:molePounce,
    color:'#e8c890', hit:{ radius:156, stun:0.9, stunColor:'#c89a5a' }
  });
}
function castMoleSpike(){
  return v137Cast(v137Begin(2, '土 刺 破 地', '#c89a5a', true), {
    shape:'rock', shots:4, delay:310, waves:2, gap:380, impact:moleImpact, onCast:molePounce,
    color:'#e8c890', hit:{ radius:168 }
  });
}
function castMoleRush(){
  return v137Cast(v137Begin(3, '穿 山 突', '#be9050', true), {
    shape:'hammer', shots:4, delay:300, waves:2, gap:360, impact:moleImpact, onCast:molePounce,
    color:'#e8c890', hit:{ radius:180, shake:true }
  });
}
function castMoleQuake(){
  return v137Cast(v137Begin(4, '震 荡 锤', '#c89a5a', true), {
    shape:'hammer', shots:5, delay:300, waves:3, gap:350, impact:moleImpact, onCast:molePounce,
    color:'#f0d0a0', hit:{ radius:192, shake:true }
  });
}
function castMoleShake(){
  return v137Cast(v137Begin(5, '地 动 山 摇', '#d8a868', true), {
    shape:'hammer', shots:6, delay:340, waves:3, gap:360, impact:moleImpact, onCast:molePounce,
    color:'#ffe0b0', hit:{ radius:206, stun:1.0, stunColor:'#ffe0b0', launch:true, flash:true }
  });
}
