/* ===== ★★ v136 新增9职业技能函数（正式素材复刻版） =====
   判官 / 棋圣 / 镜师 / 锻造师 / 皮球妖 / 铜钱财神 / 吞吞兽 / 陀螺侠 / 地鼠锤
   本版废弃 v135 的 castNewSkill 通用光球引擎。每个职业都按用户提供的
   frames/<id>_skill.png 参考图拆成专属动作与物象粒子：判官生死簿与锁链、
   棋圣透明棋盘与棋子雨、镜师碎镜环绕、锻造师燃火巨锤、皮球妖赤红灵球、
   财神红色纸币与金红绸带、吞吞兽紫绿能量束与叶片、陀螺侠青色旋风、
   地鼠锤钻地重锤与碎石冲击。
   伤害仍沿用 skillAtkVal、skAim、skSpot、meleeAoe、pvpBudget 预算池，
   保持 1<2<3<4<5<6、2 技能连携、6 技能终结大招与智能追踪。 */

const V136_DMG = [16, 24, 30, 36, 42, 52];

function v136Begin(idx, label, color, melee){
  const p = currentSkillCaster || G.player;
  if(!p) return null;
  playSound('skillCast');
  skCastPose(p, Math.min(1.1, 0.36 + idx * 0.10), label, color, 34 + idx * 3);
  return {
    p, idx, label, color,
    A: skillAtkVal(p),
    tg: skAim(p, melee ? 120 : 340),
    melee: !!melee,
    dmg: V136_DMG[idx] || 16
  };
}

function v136Spot(c){
  return skSpot(c.p, c.tg, c.melee ? 112 : 126, 780);
}

function v136Hit(c, waves, w, opt){
  opt = opt || {};
  const s = v136Spot(c);
  const R = (opt.radius || 145) + c.idx * 22;
  meleeAoe(c.p, s.x, s.y, R, c.A * c.dmg / waves, {
    kb: 120 + c.idx * 45,
    launch: !!opt.launch && w === waves - 1
  });
  if(opt.stun && w === 0){
    stunFoes(c.p, s.x, s.y, R, opt.stun, opt.label || c.label, opt.stunColor || c.color);
  }
  if(c.idx >= 3 || opt.shake) skShake(6 + c.idx * 3, opt.flash ? 0.05 : 0, c.color);
  return s;
}

function v136Cast(c, cfg){
  if(!c) return;
  cfg = cfg || {};
  if(cfg.onCast) cfg.onCast(c);
  const waves = cfg.waves || 1;
  const gap = cfg.gap || 380;
  const delay = cfg.delay === undefined ? 320 : cfg.delay;
  for(let w = 0; w < waves; w++){
    skAt(delay + w * gap, function(){
      const s = v136Spot(c);
      if(cfg.visual) cfg.visual(c, s, w, waves);
      v136Hit(c, waves, w, cfg.hit || {});
    });
  }
}

function v136Start(c, shape, color, r, n){
  skCastAura(c.p, 0.42, c.color, 3 + Math.floor(c.idx / 2));
  fxShapeOrbit(c.p.x, c.p.y - 72, r + c.idx * 5, shape, color, n + c.idx, {
    spMin: 30, spMax: 110, grav: -20, spin: 2.8,
    sizeMin: 5, sizeMax: 10
  });
}

/* 物象粒子通用发射器：所有职业共用底层，但形状、轨迹、旋转与节奏由各职业自己定义。 */
function fxShapeBurst(x, y, shape, color, n, opt){
  opt = opt || {};
  const base = {
    shape,
    color,
    spMin: opt.spMin !== undefined ? opt.spMin : 70,
    spMax: opt.spMax !== undefined ? opt.spMax : 280,
    lifeMin: opt.lifeMin !== undefined ? opt.lifeMin : 0.28,
    lifeMax: opt.lifeMax !== undefined ? opt.lifeMax : 0.72,
    sizeMin: opt.sizeMin !== undefined ? opt.sizeMin : 4,
    sizeMax: opt.sizeMax !== undefined ? opt.sizeMax : 9,
    grav: opt.grav !== undefined ? opt.grav : 420,
    angle: opt.angle !== undefined ? opt.angle : undefined,
    spread: opt.spread !== undefined ? opt.spread : Math.PI,
    spin: opt.spin !== undefined ? opt.spin : rand(-8, 8),
    rot: opt.rot !== undefined ? opt.rot : rand(0, TAU),
    essential: true
  };
  spawnParticles(x, y, n || 6, Object.assign(base, opt));
}

function fxShapeOrbit(x, y, r, shape, color, n, opt){
  opt = opt || {};
  const count = Math.max(2, n || 6);
  for(let i = 0; i < count; i++){
    const a = (i / count) * TAU + (opt.phase || 0);
    const rr = r * ((opt.inner || 0.72) + rand(0, 0.34));
    fxShapeBurst(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.52, shape, color, 1, Object.assign({
      angle: a + Math.PI / 2,
      spread: 0.35,
      spMin: 60, spMax: 180,
      grav: opt.grav !== undefined ? opt.grav : -10,
      sizeMin: opt.sizeMin || 4, sizeMax: opt.sizeMax || 9,
      spin: opt.spin !== undefined ? opt.spin : 4.5
    }, opt));
  }
}

function fxShapeLine(x1, y1, x2, y2, shape, color, steps, opt){
  opt = opt || {};
  const total = Math.max(3, Math.min(9, steps || 5));
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const arc = opt.arc || 0;
  for(let i = 0; i < total; i++){
    skAt(i * (opt.step || 22), function(){
      const t = i / (total - 1 || 1);
      const xx = x1 + (x2 - x1) * t;
      const yy = y1 + (y2 - y1) * t - Math.sin(Math.PI * t) * arc;
      fxShapeBurst(xx, yy, shape, color, opt.per || 1, Object.assign({
        angle: ang, spread: 0.32,
        spMin: 220, spMax: 460,
        grav: opt.grav !== undefined ? opt.grav : 160,
        sizeMin: opt.sizeMin || 4, sizeMax: opt.sizeMax || 9,
        spin: opt.spin !== undefined ? opt.spin : 3
      }, opt));
    });
  }
}

function fxShapeRain(x, y, r, shape, color, n, opt){
  opt = opt || {};
  const count = Math.max(3, n || 6);
  for(let i = 0; i < count; i++){
    fxShapeBurst(x + rand(-r, r), y - rand(90, 260), shape, color, 1, Object.assign({
      angle: Math.PI / 2 + rand(-0.22, 0.22),
      spread: 0.18,
      spMin: 80, spMax: 240,
      grav: opt.grav !== undefined ? opt.grav : 520,
      sizeMin: opt.sizeMin || 4, sizeMax: opt.sizeMax || 9,
      spin: opt.spin !== undefined ? opt.spin : 4
    }, opt));
  }
}

function fxShapeVortex(x, y, r, shape, color, n, opt){
  opt = opt || {};
  const count = Math.max(3, n || 6);
  const turns = opt.turns || 1.6;
  for(let i = 0; i < count; i++){
    const t = i / count;
    const a = (opt.phase || 0) + t * TAU * turns;
    const rr = r * (0.18 + 0.82 * t);
    fxShapeBurst(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.55, shape, color, 1, Object.assign({
      angle: a + Math.PI / 2,
      spread: 0.5,
      spMin: 70, spMax: 220,
      grav: opt.grav !== undefined ? opt.grav : -20,
      sizeMin: opt.sizeMin || 5, sizeMax: opt.sizeMax || 11,
      spin: opt.spin !== undefined ? opt.spin : 6
    }, opt));
  }
}

/* ---------------- 判官：生死簿、朱砂墨柱、锁链与符页 ---------------- */
function vfxJudge(c, s, w, waves){
  const j = c.idx;
  fxShapeOrbit(c.p.x, c.p.y - 124, 28 + j * 5, 'book', j % 2 ? '#f0d28a' : '#d8b45f', 3 + j, {
    spMin: 20, spMax: 80, grav: -30, spin: 2.2, sizeMin: 6, sizeMax: 10
  });
  fxShapeRain(s.x + (w - (waves - 1) / 2) * 22, s.y - 180, 34 + j * 8, 'page',
    j % 2 ? '#ff4b3e' : '#e9dcc0', 8 + j * 2, { grav: 520, spin: 5, sizeMin: 4, sizeMax: 9 });
  fxShapeOrbit(s.x, s.y - 42, 72 + j * 18, 'chain', j % 2 ? '#d7b16b' : '#bf3a30', 5 + j, {
    spMin: 90, spMax: 220, grav: 70, sizeMin: 3, sizeMax: 6, spin: 3.4
  });
  addEffect(j % 2 ? 'runeCircle' : 'ghostHand', s.x, s.y - 20, 0.38,
    { color: c.color, n: 3 + j, r: 70 + j * 20 });
}

function castJudgeBrush(){
  return v136Cast(v136Begin(0, '判 笔 勾 名', '#9b6dff', false), {
    delay: 280, visual: vfxJudge,
    onCast: function(c){ v136Start(c, 'book', '#d8b45f', 24, 3); },
    hit: { radius: 140 }
  });
}
function castJudgeContract(){
  return v136Cast(v136Begin(1, '生 死 契 印', '#9b6dff', false), {
    delay: 300, visual: vfxJudge,
    onCast: function(c){ v136Start(c, 'chain', '#d7b16b', 34, 5); },
    hit: { radius: 150, stun: 0.9, stunColor: '#9b6dff' }
  });
}
function castJudgeHook(){
  return v136Cast(v136Begin(2, '幽 冥 锁 魂', '#9b6dff', false), {
    delay: 320, visual: vfxJudge,
    onCast: function(c){ v136Start(c, 'chain', '#bf3a30', 38, 6); },
    hit: { radius: 160 }
  });
}
function castJudgeImpartial(){
  return v136Cast(v136Begin(3, '一 笔 断 案', '#a77bff', false), {
    delay: 300, waves: 2, gap: 360, visual: vfxJudge,
    onCast: function(c){ v136Start(c, 'book', '#f0d28a', 42, 7); },
    hit: { radius: 168, shake: true }
  });
}
function castJudgeGhostTrial(){
  return v136Cast(v136Begin(4, '夜 审 群 鬼', '#b489ff', false), {
    delay: 300, waves: 2, gap: 350, visual: vfxJudge,
    onCast: function(c){ v136Start(c, 'page', '#ff4b3e', 46, 9); },
    hit: { radius: 178, shake: true }
  });
}
function castJudgeFinal(){
  return v136Cast(v136Begin(5, '生 死 判 决', '#c69cff', false), {
    delay: 340, waves: 3, gap: 360, visual: vfxJudge,
    onCast: function(c){ v136Start(c, 'book', '#ffe0a0', 54, 11); },
    hit: { radius: 192, stun: 1.0, stunColor: '#c69aff', launch: true, flash: true }
  });
}

/* ---------------- 棋圣：透明棋盘、棋子雨与金线阵 ---------------- */
function vfxChess(c, s, w, waves){
  const j = c.idx;
  fxShapeOrbit(c.p.x, c.p.y - 74, 48 + j * 6, 'board', '#d8c8a0', 2 + Math.floor(j / 2), {
    spMin: 20, spMax: 70, grav: -40, spin: 1.6, sizeMin: 10, sizeMax: 14
  });
  fxShapeRain(s.x, s.y - 215, 52 + j * 10, 'chess', j % 2 ? '#e9e1c8' : '#3a4a68', 7 + j * 2, {
    grav: 560, spin: 3, sizeMin: 4, sizeMax: 9
  });
  fxShapeVortex(s.x, s.y - 44, 60 + j * 15, 'chess', '#f2d98a', 4 + j, {
    spin: 4.2, sizeMin: 3, sizeMax: 7
  });
  addEffect('runeCircle', s.x, s.y - 50, 0.42,
    { color: '#d8c8a0', color2: '#fff8dc', r: 80 + j * 18, n: 6 + j, speed: 2.2 });
}

function castChessPlace(){
  return v136Cast(v136Begin(0, '天 元 落 子', '#d8c8a0', false), {
    delay: 280, visual: vfxChess,
    onCast: function(c){ v136Start(c, 'board', '#d8c8a0', 42, 2); },
    hit: { radius: 142 }
  });
}
function castChessOpen(){
  return v136Cast(v136Begin(1, '棋 盘 困 局', '#d8c8a0', false), {
    delay: 300, visual: vfxChess,
    onCast: function(c){ v136Start(c, 'chess', '#f0e0b0', 46, 5); },
    hit: { radius: 152, stun: 0.9, stunColor: '#d8c8a0' }
  });
}
function castChessRook(){
  return v136Cast(v136Begin(2, '车 · 横 冲', '#e0d0a8', false), {
    delay: 310, visual: vfxChess,
    onCast: function(c){ v136Start(c, 'board', '#f5e6b8', 50, 4); },
    hit: { radius: 166 }
  });
}
function castChessKnight(){
  return v136Cast(v136Begin(3, '马 · 踏 营', '#cfbc90', false), {
    delay: 300, waves: 2, gap: 360, visual: vfxChess,
    onCast: function(c){ v136Start(c, 'chess', '#f0dfae', 54, 6); },
    hit: { radius: 176, shake: true }
  });
}
function castChessCannon(){
  return v136Cast(v136Begin(4, '炮 · 隔 山', '#e2d2aa', false), {
    delay: 300, waves: 2, gap: 350, visual: vfxChess,
    onCast: function(c){ v136Start(c, 'board', '#fff2c8', 58, 6); },
    hit: { radius: 186, shake: true }
  });
}
function castChessDecide(){
  return v136Cast(v136Begin(5, '一 子 定 乾 坤', '#f0dfae', false), {
    delay: 340, waves: 3, gap: 360, visual: vfxChess,
    onCast: function(c){ v136Start(c, 'board', '#fffbe0', 66, 8); },
    hit: { radius: 200, stun: 1.0, stunColor: '#fffbe0', launch: true, flash: true }
  });
}

/* ---------------- 镜师：操镜环绕与碎镜爆发 ---------------- */
function vfxMirror(c, s, w, waves){
  const j = c.idx;
  fxShapeOrbit(c.p.x, c.p.y - 78, 46 + j * 8, 'mirror', c.color, 7 + j * 2, {
    spMin: 60, spMax: 180, grav: -10, spin: 4.5, sizeMin: 4, sizeMax: 10
  });
  fxShapeLine(c.p.x + c.p.facing * 32, c.p.y - 72, s.x, s.y - 42, 'mirror', '#e8f6ff', 4 + j, {
    per: 1, spMin: 260, spMax: 520, grav: 120, spin: 6, sizeMin: 4, sizeMax: 8
  });
  if(j >= 2){
    fxShapeBurst(s.x, s.y - 52, 'mirror', '#ffffff', 6 + j * 2,
      { spMin: 160, spMax: 420, grav: 280, sizeMin: 3, sizeMax: 8, spin: 7 });
  }
  addEffect(j >= 3 ? 'iceNova' : 'hitRing', s.x, s.y - 30, 0.42,
    { color: c.color, r: 80 + j * 18, n: 6 + j });
}

function castMirrorBlade(){
  return v136Cast(v136Begin(0, '镜 光 刃', '#7fe8ff', false), {
    delay: 280, visual: vfxMirror,
    onCast: function(c){ v136Start(c, 'mirror', '#7fe8ff', 40, 5); },
    hit: { radius: 142 }
  });
}
function castMirrorReverse(){
  return v136Cast(v136Begin(1, '镜 界 反 照', '#7fe8ff', false), {
    delay: 300, visual: vfxMirror,
    onCast: function(c){ v136Start(c, 'mirror', '#d0f8ff', 44, 7); },
    hit: { radius: 152, stun: 1.0, stunColor: '#7fe8ff' }
  });
}
function castMirrorShards(){
  return v136Cast(v136Begin(2, '碎 镜 千 影', '#8feaff', false), {
    delay: 310, visual: vfxMirror,
    onCast: function(c){ v136Start(c, 'mirror', '#e8fbff', 48, 9); },
    hit: { radius: 164 }
  });
}
function castMirrorClone(){
  return v136Cast(v136Begin(3, '镜 影 分 身', '#7fe8ff', false), {
    delay: 300, waves: 2, gap: 370, visual: vfxMirror,
    onCast: function(c){ v136Start(c, 'mirror', '#dffaff', 52, 10); },
    hit: { radius: 174, shake: true }
  });
}
function castMirrorThousand(){
  return v136Cast(v136Begin(4, '万 镜 归 一', '#9bf0ff', false), {
    delay: 300, waves: 2, gap: 350, visual: vfxMirror,
    onCast: function(c){ v136Start(c, 'mirror', '#ffffff', 56, 12); },
    hit: { radius: 184, shake: true }
  });
}
function castMirrorMoon(){
  return v136Cast(v136Begin(5, '镜 花 水 月', '#b0f4ff', false), {
    delay: 340, waves: 3, gap: 360, visual: vfxMirror,
    onCast: function(c){ v136Start(c, 'mirror', '#ffffff', 62, 14); },
    hit: { radius: 198, stun: 1.0, stunColor: '#b0f4ff', launch: true, flash: true }
  });
}

/* ---------------- 锻造师：燃烧巨锤、火环、火星与碎石 ---------------- */
function vfxForge(c, s, w, waves){
  const j = c.idx;
  fxShapeOrbit(c.p.x, c.p.y - 42, 42 + j * 5, 'hammer', j % 2 ? '#ffd06a' : '#8c5a2a', 2 + Math.floor(j / 2), {
    spMin: 40, spMax: 120, grav: -20, spin: 2.4, sizeMin: 9, sizeMax: 14
  });
  fxShapeRain(s.x, s.y - 190, 46 + j * 8, 'ember', '#ff9a3d', 8 + j * 2, {
    grav: 520, spin: 6, sizeMin: 4, sizeMax: 9
  });
  if(j >= 2){
    fxShapeBurst(s.x, s.y - 12, 'rock', '#7a5030', 5 + j,
      { spMin: 120, spMax: 360, grav: 900, sizeMin: 4, sizeMax: 10, spin: 5 });
  }
  addEffect('emberBurst', s.x, s.y - 20, 0.45,
    { color: '#ff7a3d', color2: '#ffc26a', r: 80 + j * 20, n: 6 + j });
}

function castForgeHammer(){
  return v136Cast(v136Begin(0, '燃 火 锤 击', '#ff7a3d', true), {
    delay: 280, visual: vfxForge,
    onCast: function(c){ v136Start(c, 'hammer', '#ffc26a', 38, 2); },
    hit: { radius: 145 }
  });
}
function castForgeQuench(){
  return v136Cast(v136Begin(1, '淬 火 锻 锋', '#ff7a3d', true), {
    delay: 300, visual: vfxForge,
    onCast: function(c){ v136Start(c, 'ember', '#ff7a3d', 42, 7); },
    hit: { radius: 156, stun: 0.9, stunColor: '#ff7a3d' }
  });
}
function castForgeSparks(){
  return v136Cast(v136Begin(2, '火 星 四 溅', '#ff8a3d', false), {
    delay: 310, visual: vfxForge,
    onCast: function(c){ v136Start(c, 'ember', '#ffd06a', 46, 9); },
    hit: { radius: 168 }
  });
}
function castForgeAnvil(){
  return v136Cast(v136Begin(3, '铁 砧 震 地', '#f56a2d', true), {
    delay: 300, waves: 2, gap: 360, visual: vfxForge,
    onCast: function(c){ v136Start(c, 'hammer', '#ffb85a', 50, 4); },
    hit: { radius: 178, shake: true }
  });
}
function castForgeThousand(){
  return v136Cast(v136Begin(4, '千 锤 百 炼', '#ff7a3d', true), {
    delay: 300, waves: 3, gap: 350, visual: vfxForge,
    onCast: function(c){ v136Start(c, 'hammer', '#ffd06a', 54, 5); },
    hit: { radius: 188, shake: true }
  });
}
function castForgeDivine(){
  return v136Cast(v136Begin(5, '神 兵 问 世', '#ff9a4d', true), {
    delay: 340, waves: 3, gap: 360, visual: vfxForge,
    onCast: function(c){ v136Start(c, 'hammer', '#fff0a0', 60, 6); },
    hit: { radius: 202, stun: 1.0, stunColor: '#ff9a4d', launch: true, flash: true }
  });
}

/* ---------------- 皮球妖：赤红灵球与青色气旋 ---------------- */
function vfxBall(c, s, w, waves){
  const j = c.idx;
  fxShapeOrbit(c.p.x, c.p.y - 72, 42 + j * 6, 'orb', '#ff3d36', 2 + Math.floor(j / 2), {
    spMin: 50, spMax: 130, grav: -30, spin: 2, sizeMin: 9, sizeMax: 15
  });
  fxShapeOrbit(c.p.x, c.p.y - 72, 64 + j * 8, 'wind', '#8cf0e6', 6 + j * 2, {
    spMin: 60, spMax: 200, grav: -20, spin: 5.5, sizeMin: 4, sizeMax: 9
  });
  fxShapeLine(c.p.x + c.p.facing * 30, c.p.y - 72, s.x, s.y - 42, 'orb', '#ff6fae', 3 + j, {
    per: 1, arc: 52 + j * 8, spMin: 220, spMax: 420, grav: 320, spin: 4, sizeMin: 7, sizeMax: 13
  });
  fxShapeBurst(s.x, s.y - 12, 'wind', '#8cf0e6', 6 + j * 2,
    { spMin: 120, spMax: 380, grav: 260, sizeMin: 4, sizeMax: 9, spin: 7 });
  addEffect('shockWave', s.x, s.y, 0.4, { facing: c.p.facing, r: 80 + j * 20, color: c.color });
}

function castBallShoot(){
  return v136Cast(v136Begin(0, '弹 球 射 击', '#ff6fae', false), {
    delay: 280, visual: vfxBall,
    onCast: function(c){ v136Start(c, 'orb', '#ff3d36', 36, 2); },
    hit: { radius: 142 }
  });
}
function castBallCharge(){
  return v136Cast(v136Begin(1, '蓄 力 弹 幕', '#ff6fae', false), {
    delay: 300, visual: vfxBall,
    onCast: function(c){ v136Start(c, 'wind', '#8cf0e6', 44, 8); },
    hit: { radius: 152, stun: 0.9, stunColor: '#ff6fae' }
  });
}
function castBallCombo(){
  return v136Cast(v136Begin(2, '连 珠 弹', '#ff7ab6', false), {
    delay: 310, waves: 2, gap: 390, visual: vfxBall,
    onCast: function(c){ v136Start(c, 'orb', '#ff3d36', 48, 4); },
    hit: { radius: 164 }
  });
}
function castBallSlam(){
  return v136Cast(v136Begin(3, '重 磅 砸 落', '#f562a4', true), {
    delay: 300, waves: 2, gap: 360, visual: vfxBall,
    onCast: function(c){ v136Start(c, 'orb', '#ff3d36', 52, 5); },
    hit: { radius: 176, shake: true }
  });
}
function castBallRain(){
  return v136Cast(v136Begin(4, '漫 天 球 雨', '#ff6fae', false), {
    delay: 300, waves: 2, gap: 350, visual: vfxBall,
    onCast: function(c){ v136Start(c, 'orb', '#ff6fae', 56, 7); },
    hit: { radius: 188, shake: true }
  });
}
function castBallLimit(){
  return v136Cast(v136Begin(5, '极 限 弹 跳', '#ff8ec0', false), {
    delay: 340, waves: 3, gap: 360, visual: vfxBall,
    onCast: function(c){ v136Start(c, 'orb', '#ff3d36', 62, 8); },
    hit: { radius: 202, stun: 1.0, stunColor: '#ff8ec0', launch: true, flash: true }
  });
}

/* ---------------- 铜钱财神：红色纸币与金红绸带旋涡 ---------------- */
function vfxWealth(c, s, w, waves){
  const j = c.idx;
  fxShapeVortex(c.p.x, c.p.y - 82, 56 + j * 8, 'silk', j % 2 ? '#ffd166' : '#e83b32', 6 + j * 2, {
    spin: 4.2, sizeMin: 6, sizeMax: 12, grav: -10
  });
  fxShapeRain(s.x, s.y - 220, 60 + j * 10, 'bill', '#e8443a', 8 + j * 2, {
    grav: 540, spin: 4, sizeMin: 4, sizeMax: 9
  });
  fxShapeVortex(s.x, s.y - 70, 70 + j * 16, 'silk', '#ffd166', 4 + j, {
    spin: 5.4, sizeMin: 6, sizeMax: 12, grav: -10
  });
  addEffect(j >= 4 ? 'samsaraVortex' : 'hitRing', s.x, s.y - 45, 0.45,
    { color: '#ff5a4e', r: 80 + j * 20 });
}

function castWealthCoin(){
  return v136Cast(v136Begin(0, '纸 币 飞 镖', '#ff5a4e', false), {
    delay: 280, visual: vfxWealth,
    onCast: function(c){ v136Start(c, 'bill', '#e8443a', 30, 5); },
    hit: { radius: 142 }
  });
}
function castWealthLucky(){
  const p0 = currentSkillCaster || G.player;
  if(p0 && p0.maxMp) p0.mp = Math.min(p0.maxMp, p0.mp + Math.round(p0.maxMp * 0.12));
  if(p0) spawnText(p0.x, p0.y - 150, 120, '招财进宝·回蓝', '#ffd166', 20);
  return v136Cast(v136Begin(1, '招 财 进 宝', '#ff5a4e', false), {
    delay: 300, visual: vfxWealth,
    onCast: function(c){ v136Start(c, 'silk', '#ffd166', 38, 7); },
    hit: { radius: 152, stun: 0.9, stunColor: '#ffd166' }
  });
}
function castWealthIngot(){
  return v136Cast(v136Begin(2, '厚 钞 砸 落', '#ff5a4e', false), {
    delay: 310, visual: vfxWealth,
    onCast: function(c){ v136Start(c, 'bill', '#e8443a', 42, 8); },
    hit: { radius: 164 }
  });
}
function castWealthString(){
  return v136Cast(v136Begin(3, '钞 卷 横 扫', '#ff6a55', true), {
    delay: 300, waves: 2, gap: 360, visual: vfxWealth,
    onCast: function(c){ v136Start(c, 'silk', '#e83b32', 48, 9); },
    hit: { radius: 176, shake: true }
  });
}
function castWealthScatter(){
  return v136Cast(v136Begin(4, '散 财 满 地', '#ff5a4e', false), {
    delay: 300, waves: 2, gap: 350, visual: vfxWealth,
    onCast: function(c){ v136Start(c, 'bill', '#e8443a', 54, 12); },
    hit: { radius: 188, shake: true }
  });
}
function castWealthRich(){
  return v136Cast(v136Begin(5, '富 甲 天 下', '#ffd166', false), {
    delay: 340, waves: 3, gap: 360, visual: vfxWealth,
    onCast: function(c){ v136Start(c, 'silk', '#ffd166', 64, 14); },
    hit: { radius: 202, stun: 1.0, stunColor: '#ffd166', launch: true, flash: true }
  });
}

/* ---------------- 吞吞兽：紫绿能量束、叶片与吞噬裂伤 ---------------- */
function vfxDevour(c, s, w, waves){
  const j = c.idx;
  fxShapeOrbit(c.p.x, c.p.y - 70, 30 + j * 4, 'maw', '#a34aff', 1 + Math.floor(j / 2), {
    spMin: 20, spMax: 70, grav: -20, spin: 2.2, sizeMin: 10, sizeMax: 15
  });
  fxShapeLine(c.p.x + c.p.facing * 34, c.p.y - 68, s.x, s.y - 45, 'beam',
    j % 2 ? '#9bff66' : '#a34aff', 5 + j, {
      per: 1, spMin: 300, spMax: 620, grav: 0, spin: 1.5, sizeMin: 5, sizeMax: 11
    });
  fxShapeBurst(s.x, s.y - 55, 'leaf', '#8cff66', 6 + j * 2,
    { spMin: 120, spMax: 380, grav: 240, spin: 6, sizeMin: 4, sizeMax: 9 });
  if(j >= 3){
    fxShapeVortex(s.x, s.y - 40, 55 + j * 14, 'leaf', '#a34aff', 5 + j,
      { spin: 6.5, grav: -30, sizeMin: 4, sizeMax: 9 });
  }
  addEffect(j >= 3 ? 'samsaraVortex' : 'bloodStain', s.x, s.y - 28, 0.42,
    { color: '#a34aff', r: 80 + j * 18 });
}

function castDevourBite(){
  return v136Cast(v136Begin(0, '吞 咬', '#a34aff', true), {
    delay: 280, visual: vfxDevour,
    onCast: function(c){ v136Start(c, 'maw', '#a34aff', 28, 2); },
    hit: { radius: 145 }
  });
}
function castDevourHunger(){
  return v136Cast(v136Begin(1, '饥 饿 吞 噬', '#a34aff', true), {
    delay: 300, visual: vfxDevour,
    onCast: function(c){ v136Start(c, 'leaf', '#8cff66', 34, 7); },
    hit: { radius: 156, stun: 0.9, stunColor: '#a34aff' }
  });
}
function castDevourRend(){
  return v136Cast(v136Begin(2, '裂 咬 撕 扯', '#b055ff', false), {
    delay: 310, waves: 2, gap: 390, visual: vfxDevour,
    onCast: function(c){ v136Start(c, 'maw', '#a34aff', 38, 3); },
    hit: { radius: 168 }
  });
}
function castDevourSuck(){
  return v136Cast(v136Begin(3, '吞 风 吸 月', '#9b42ff', true), {
    delay: 300, waves: 2, gap: 360, visual: vfxDevour,
    onCast: function(c){ v136Start(c, 'beam', '#9bff66', 42, 5); },
    hit: { radius: 178, shake: true }
  });
}
function castDevourHorde(){
  return v136Cast(v136Begin(4, '兽 群 袭', '#a34aff', false), {
    delay: 300, waves: 2, gap: 350, visual: vfxDevour,
    onCast: function(c){ v136Start(c, 'leaf', '#8cff66', 46, 10); },
    hit: { radius: 190, shake: true }
  });
}
function castDevourSky(){
  return v136Cast(v136Begin(5, '吞 天 噬 地', '#b55cff', false), {
    delay: 340, waves: 3, gap: 360, visual: vfxDevour,
    onCast: function(c){ v136Start(c, 'maw', '#b55cff', 54, 5); },
    hit: { radius: 204, stun: 1.0, stunColor: '#b55cff', launch: true, flash: true }
  });
}

/* ---------------- 陀螺侠：青色旋风、风刃弧与旋身 ---------------- */
function vfxSpin(c, s, w, waves){
  const j = c.idx;
  fxShapeVortex(c.p.x, c.p.y - 50, 46 + j * 8, 'wind', c.color, 8 + j * 2, {
    spin: 7.2, sizeMin: 5, sizeMax: 11, grav: -20
  });
  fxShapeVortex(s.x, s.y - 56, 56 + j * 14, 'wind', j % 2 ? '#a0fff0' : '#3fe0c0', 8 + j * 2, {
    spin: 8.6, sizeMin: 5, sizeMax: 11, grav: -40
  });
  fxShapeOrbit(s.x, s.y - 50, 70 + j * 16, 'leaf', '#2f7a5a', 4 + j, {
    spMin: 90, spMax: 260, grav: 180, spin: 6, sizeMin: 3, sizeMax: 7
  });
  addEffect('samsaraVortex', s.x, s.y - 45, 0.42,
    { color: c.color, r: 80 + j * 20 });
}

function castSpinTop(){
  return v136Cast(v136Begin(0, '陀 螺 击', '#3fe0c0', true), {
    delay: 280, visual: vfxSpin,
    onCast: function(c){ v136Start(c, 'wind', '#3fe0c0', 40, 8); },
    hit: { radius: 144 }
  });
}
function castSpinAccel(){
  return v136Cast(v136Begin(1, '旋 力 加 速', '#3fe0c0', true), {
    delay: 300, visual: vfxSpin,
    onCast: function(c){ v136Start(c, 'wind', '#a0fff0', 46, 10); },
    hit: { radius: 154, stun: 0.9, stunColor: '#3fe0c0' }
  });
}
function castSpinSlash(){
  return v136Cast(v136Begin(2, '旋 风 斩', '#45e8c4', true), {
    delay: 310, waves: 2, gap: 380, visual: vfxSpin,
    onCast: function(c){ v136Start(c, 'wind', '#b8fff6', 50, 12); },
    hit: { radius: 166 }
  });
}
function castSpinRush(){
  return v136Cast(v136Begin(3, '陀 螺 突 进', '#35d8b8', true), {
    delay: 300, waves: 2, gap: 360, visual: vfxSpin,
    onCast: function(c){ v136Start(c, 'wind', '#a8fff0', 54, 13); },
    hit: { radius: 178, shake: true }
  });
}
function castSpinEye(){
  return v136Cast(v136Begin(4, '风 眼', '#3fe0c0', true), {
    delay: 300, waves: 2, gap: 350, visual: vfxSpin,
    onCast: function(c){ v136Start(c, 'wind', '#c0fff8', 58, 15); },
    hit: { radius: 190, shake: true }
  });
}
function castSpinHeaven(){
  return v136Cast(v136Begin(5, '天 旋 地 转', '#5ff0d0', true), {
    delay: 340, waves: 3, gap: 360, visual: vfxSpin,
    onCast: function(c){ v136Start(c, 'wind', '#e0fffa', 66, 17); },
    hit: { radius: 204, stun: 1.0, stunColor: '#5ff0d0', launch: true, flash: true }
  });
}

/* ---------------- 地鼠锤：钻地扬尘、巨锤砸地与碎石冲击 ---------------- */
function vfxMole(c, s, w, waves){
  const j = c.idx;
  fxShapeBurst(c.p.x, c.p.y - 6, 'rock', '#b58a55', 6 + j,
    { spMin: 80, spMax: 260, grav: 820, sizeMin: 4, sizeMax: 9, spin: 5 });
  fxShapeOrbit(s.x, s.y - 8, 36 + j * 8, 'rock', '#c89a5a', 5 + j, {
    spMin: 100, spMax: 300, grav: 900, spin: 5, sizeMin: 4, sizeMax: 10
  });
  fxShapeRain(s.x + rand(-24, 24), s.y - 120, 30 + j * 6, 'hammer', '#6b4a2a', 2 + Math.floor(j / 2), {
    grav: 1100, spin: 3, sizeMin: 9, sizeMax: 15
  });
  addEffect('groundCrack', s.x, s.y, 0.42, { color: '#ffd08a', r: 80 + j * 20 });
  if(j >= 3){
    addEffect('shockWave', s.x, s.y, 0.4,
      { facing: c.p.facing, r: 110 + j * 24, color: '#f0d0a0' });
  }
}

function castMoleHammer(){
  return v136Cast(v136Begin(0, '锤 击', '#c89a5a', true), {
    delay: 280, visual: vfxMole,
    onCast: function(c){ v136Start(c, 'hammer', '#c89a5a', 34, 2); },
    hit: { radius: 146 }
  });
}
function castMoleDig(){
  return v136Cast(v136Begin(1, '钻 地 蓄 势', '#c89a5a', true), {
    delay: 300, visual: vfxMole,
    onCast: function(c){ v136Start(c, 'rock', '#b58a55', 38, 6); },
    hit: { radius: 156, stun: 0.9, stunColor: '#c89a5a' }
  });
}
function castMoleSpike(){
  return v136Cast(v136Begin(2, '土 刺 破 地', '#c89a5a', false), {
    delay: 310, waves: 2, gap: 380, visual: vfxMole,
    onCast: function(c){ v136Start(c, 'rock', '#e8c890', 42, 8); },
    hit: { radius: 168 }
  });
}
function castMoleRush(){
  return v136Cast(v136Begin(3, '穿 山 突', '#be9050', true), {
    delay: 300, waves: 2, gap: 360, visual: vfxMole,
    onCast: function(c){ v136Start(c, 'rock', '#e8c890', 46, 9); },
    hit: { radius: 180, shake: true }
  });
}
function castMoleQuake(){
  return v136Cast(v136Begin(4, '震 荡 锤', '#c89a5a', true), {
    delay: 300, waves: 3, gap: 350, visual: vfxMole,
    onCast: function(c){ v136Start(c, 'hammer', '#f0d0a0', 50, 5); },
    hit: { radius: 192, shake: true }
  });
}
function castMoleShake(){
  return v136Cast(v136Begin(5, '地 动 山 摇', '#d8a868', true), {
    delay: 340, waves: 3, gap: 360, visual: vfxMole,
    onCast: function(c){ v136Start(c, 'hammer', '#ffe0b0', 58, 6); },
    hit: { radius: 206, stun: 1.0, stunColor: '#ffe0b0', launch: true, flash: true }
  });
}
