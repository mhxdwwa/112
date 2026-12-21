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

/* ===== ★★ 吞吞兽「吞噬成长」玩法核心：黑洞精灵掉落 / 拾取 / 计数（仅普攻与6技能有伤害） ===== */
const DEVOUR_ORB_LIFE  = 20;         /* 精灵在场寿命(秒)，到期自行消散；留足拾取时间 */
const DEVOUR_ORB_BASE  = 360;        /* 6技能保底爆发伤害（0精灵也有基础伤害） */
const DEVOUR_ORB_DMG0  = 71;         /* 每颗精灵起始伤害基数（幂次底数）；约58~60层击穿练习模式满血，55层以下秒不掉 */
const DEVOUR_ORB_POW   = 1.35;       /* 幂次指数：精灵越多按乘方(非乘法)增长；后期高血Boss也能打动 */
const DEVOUR_PRACTICE_SPAWN_INTERVAL = 20;  /* 练习模式每隔20秒在决斗场随机位置刷一批精灵（仅练习模式，刷图不套用） */
function devourFighterId(f){
  if(!f || f.weaponIdx === undefined) return null;
  const w = WEAPONS[f.weaponIdx]; return w ? w.id : null;
}
function getDevourFighter(){
  if(!G) return null;
  if(devourFighterId(G.player) === 'devour') return G.player;
  if(G.player2 && devourFighterId(G.player2) === 'devour') return G.player2;
  return null;
}
function devourHasFighter(){ return !!getDevourFighter(); }
function devourOrbList(){
  if(!G) return null;
  if(!G.devourOrbs) G.devourOrbs = [];
  return G.devourOrbs;
}
/* 敌人技能/普攻后掉落一颗黑洞精灵；场上有吞吞兽才掉，避免无意义堆积 */
function spawnDevourOrb(x, y, lane, kind){
  if(!devourHasFighter()) return;
  const list = devourOrbList(); if(!list) return;
  if(list.length >= 80) list.shift();
  list.push({ x:x + rand(-18,18), y:(y||0) - rand(30,58), lane:lane,
    phase:rand(0,TAU), kind:kind||'skill', life:DEVOUR_ORB_LIFE, maxLife:DEVOUR_ORB_LIFE,
    vx:rand(-14,14) });
}
/* 批量掉落：Boss 一次技能喷吐巨量黑暗精灵，环绕散开，保证刷图有足够碎片可吞 */
function spawnDevourOrbBurst(x, y, lane, n, spread){
  if(!devourHasFighter()) return;
  for(let i = 0; i < n; i++){
    spawnDevourOrb(x + rand(-(spread||70), spread||70), y, lane, 'skill');
  }
}
/* 吞噬一枚精灵：计数 +1（不设上限，越攒越多），紫雾被本体吸回；不再提供任何增伤倍率 */
function devourAbsorb(p, orb){
  p.devourCount = (p.devourCount||0) + 1;
  spawnParticles(orb.x, orb.y, 8, { color:'#a34aff', shape:'maw',
    spMin:60, spMax:200, lifeMin:0.25, lifeMax:0.5, sizeMin:4, sizeMax:9, grav:-60, essential:true });
  spawnParticles(p.x, p.y - 60, 5, { color:'#9bff66', shape:'leaf',
    spMin:30, spMax:90, lifeMin:0.2, lifeMax:0.4, sizeMin:3, sizeMax:7, grav:-40, essential:true });
  return p.devourCount;
}
function updateDevourOrbs(dt){
  const list = devourOrbList(); if(!list) return;
  const p = getDevourFighter();
  for(let i=list.length-1;i>=0;i--){
    const o = list[i];
    o.life -= dt; o.phase += dt*2.4; o.x += o.vx*dt;
    if(o.life <= 0){ list.splice(i,1); continue; }
    if(!p || p.dead){ continue; }
    if(entLane(p) !== o.lane) continue;
    const dx = Math.abs(p.x - o.x), dy = Math.abs((p.y||0) - o.y);
    if(dx < 78 && dy < 90){ devourAbsorb(p, o); list.splice(i,1); }
  }
}
/* ★ 练习模式专属：每隔几秒在决斗场随机位置刷一批黑暗精灵，数量随机——
   运气好爆一大团，运气差只出 1 颗；仅练习模式(PVP/练习决斗场)，刷图仍靠敌方技能/Boss掉落。
   精灵落在吞噬者所在轨道，保证能被拾取；寿命沿用 DEVOUR_ORB_LIFE=20 秒。 */
function updateDevourPracticeSpawn(dt){
  if(!G || !G.isPvp) return;
  const p = getDevourFighter();
  if(!p || p.dead) return;
  if(typeof G._devourSpawnTimer !== 'number') G._devourSpawnTimer = DEVOUR_PRACTICE_SPAWN_INTERVAL;
  G._devourSpawnTimer -= dt;
  if(G._devourSpawnTimer > 0) return;
  G._devourSpawnTimer = DEVOUR_PRACTICE_SPAWN_INTERVAL;
  /* 随机批次：55% 小团(1颗) / 30% 中团(3颗) / 15% 大团(5颗) */
  const roll = Math.random();
  let n;
  if(roll < 0.55) n = 1;
  else if(roll < 0.85) n = 3;
  else n = 5;
  const lane = entLane(p);
  const xMin = (typeof WORLD_L === 'number' ? WORLD_L : 60) + 60;
  const xMax = (typeof WORLD_R === 'number' ? WORLD_R : 900) - 60;
  for(let i = 0; i < n; i++){
    const x = rand(xMin, xMax);
    spawnDevourOrb(x, p.y, lane, 'practice');
  }
}

/* ===== ★★ 财神「气运纸币」被动：普攻/技能后掉纸币，财神拾取得气运，敌人拾取降攻、每10张触发天降横财 ===== */
const WEALTH_BILL_LIFE = 15;        /* 纸币在场寿命(秒) */
const WEALTH_BUFF_DUR  = 5;         /* 气运增益持续(秒) */
const WEALTH_BILL_MP   = 0.02;      /* 每张回蓝 2% 最大内力 */
const WEALTH_BILL_HP   = 0.015;     /* 每张回血 1.5% 最大生命 */
const WEALTH_BILL_ATK  = 0.002;     /* 每张技能攻击力 +0.2% */
function wealthFighterId(f){
  if(!f || f.weaponIdx === undefined) return null;
  const w = WEAPONS[f.weaponIdx]; return w ? w.id : null;
}
function getWealthFighter(){
  if(wealthFighterId(G.player) === 'wealth') return G.player;
  if(G.player2 && wealthFighterId(G.player2) === 'wealth') return G.player2;
  return null;
}
function wealthBillList(){
  if(!G) return null;
  if(!G.wealthBills) G.wealthBills = [];
  return G.wealthBills;
}
/* 非财神一方（刷图怪物 / PVP 对手），纸币被他们拾取 */
function wealthFoes(){
  const out = [];
  if(G.isPvp){
    const t = (G.player && wealthFighterId(G.player) === 'wealth') ? G.player2 : G.player;
    if(t && !t.dead) out.push(t);
  } else {
    for(const e of G.enemies){ if(e.alive) out.push(e); }
  }
  return out;
}
function spawnWealthBill(x, y, lane){
  if(!getWealthFighter()) return;
  const list = wealthBillList(); if(!list) return;
  if(list.length >= 60) list.shift();
  list.push({ x:x + rand(-14,14), y:(y||0) - rand(24,44), lane:lane,
    phase:rand(0,TAU), life:WEALTH_BILL_LIFE, maxLife:WEALTH_BILL_LIFE, vx:rand(-10,10) });
}
/* ★ 把一批纸币随机撒满整张地图：x 在全图横向随机，轨道在自身上下各一条内随机，
   不再聚在财神身边；财神需要走到对应位置/轨道才能拾取。 */
function scatterWealthBills(p, count){
  if(!p) return;
  const lane = entLane(p);
  const xMin = (typeof WORLD_L === 'number' ? WORLD_L : 60) + 60;
  const xMax = (typeof WORLD_R === 'number' ? WORLD_R : 900) - 60;
  for(let i = 0; i < count; i++){
    const dl = Math.floor(rand(-1, 2));
    const l = clamp(lane + dl, 0, LANE_COUNT - 1);
    const x = rand(xMin, xMax);
    spawnWealthBill(x, laneY(l), l);
  }
}
/* 气运增伤系数：仅财神自身、buff 期内，按捡到张数每张 +0.2% */
function wealthBuffMul(p){
  if(!p || wealthFighterId(p) !== 'wealth') return 1;
  if(!(p.wealthBuffUntil && (G.t||0) < p.wealthBuffUntil)) return 1;
  return 1 + (p.wealthBills||0) * WEALTH_BILL_ATK;
}
function updateWealthBills(dt){
  const list = wealthBillList(); if(!list) return;
  const p = getWealthFighter();
  const now = G.t || 0;
  for(let i = list.length-1; i >= 0; i--){
    const b = list[i];
    b.life -= dt; b.phase += dt*2.2; b.x += b.vx*dt;
    if(b.life <= 0){ list.splice(i,1); continue; }
    /* 财神拾取：回蓝/回血/叠气运攻 */
    if(p && !p.dead && entLane(p) === b.lane){
      const dx = Math.abs(p.x - b.x), dy = Math.abs((p.y||0) - b.y);
      if(dx < 70 && dy < 80){
        p.wealthBills = (p.wealthBills||0) + 1;
        p.wealthBuffUntil = now + WEALTH_BUFF_DUR;
        const maxMp = p.maxMp || p.mp || 100, maxHp = p.maxHp || p.hp || 1;
        p.mp = Math.min(maxMp, p.mp + Math.round(maxMp * WEALTH_BILL_MP));
        p.hp = Math.min(maxHp, p.hp + Math.round(maxHp * WEALTH_BILL_HP));
        spawnParticles(b.x, b.y - 30, 6, { color:'#ffd23f', shape:'bill',
          spMin:60, spMax:160, lifeMin:0.2, lifeMax:0.4, sizeMin:4, sizeMax:8, grav:-30, essential:true });
        list.splice(i,1); continue;
      }
    }
    /* 敌人拾取：手软降攻；每累计 10 张整数倍触发天降横财 */
    const foes = wealthFoes();
    for(const e of foes){
      if(!e || e.dead || (e.alive === false)) continue;
      if(entLane(e) !== b.lane) continue;
      const dx = Math.abs(e.x - b.x), dy = Math.abs((e.y||0) - b.y);
      if(dx < 70 && dy < 80){
        e.wealthTaken = (e.wealthTaken||0) + 1;
        e.statusMark = Object.assign({}, e.statusMark||{}, { kind:'weaken', atkMul:0.85,
          name:'手软·攻削', color:'#ffd23f', until:now + 5, armAt:now, bonus:0 });
        if(e.wealthTaken % 10 === 0){
          /* 天降横财：大笑躺地滑稽 3 秒，定身 + 金色狂笑粒子 + 笑声音效 */
          e.wealthRichUntil = now + abnDur(3);
          e.rootT = Math.max(e.rootT||0, abnDur(3));
          e.rootColor = '#ffd23f';
          e.statusMark = Object.assign({}, e.statusMark||{}, { kind:'root',
            name:'天降横财', color:'#ffd23f', until:now + abnDur(3), armAt:now, bonus:0 });
          playSound('laugh');
          spawnText(e.x, e.y - 130, 150, '天降横财 · 哈哈哈哈', '#ffd23f', 22);
          spawnParticles(e.x, e.y - 60, 16, { color:'#ffd23f', shape:'bill',
            spMin:80, spMax:240, lifeMin:0.3, lifeMax:0.6, sizeMin:5, sizeMax:11, grav:60, essential:true });
        } else {
          spawnText(e.x, e.y - 110, 120, '拿人好处手软', '#ffd23f', 17);
        }
        list.splice(i,1); break;
      }
    }
  }
}
/* 纸币绘制：红票面 + 金边 + 中央圆纹，临消散淡出 */
function drawWealthBills(){
  const list = wealthBillList(); if(!list || !list.length || typeof ctx === 'undefined') return;
  for(const b of list){
    const lifeK = Math.max(0, b.life / b.maxLife);
    const bob = Math.sin(b.phase) * 5;
    const x = b.x, y = b.y + bob;
    ctx.globalAlpha = Math.min(1, lifeK * 1.6);
    ctx.fillStyle = '#e8443a';
    ctx.fillRect(x - 11, y - 7, 22, 14);
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.6;
    ctx.strokeRect(x - 11, y - 7, 22, 14);
    ctx.fillStyle = '#fff2a0';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
/* 黑洞精灵绘制：紫黑小涡旋，普攻掉落的偏绿、技能掉落的偏紫；临消散淡出 */
function drawDevourOrbs(){
  const list = devourOrbList(); if(!list || !list.length || typeof ctx === 'undefined') return;
  for(const o of list){
    const lifeK = Math.max(0, o.life / o.maxLife);
    const bob = Math.sin(o.phase) * 6;
    const x = o.x, y = o.y + bob;
    const rr = 13 + Math.sin(o.phase*1.3) * 2;
    const main = o.kind === 'basic' ? '#9bff66' : '#a34aff';
    ctx.globalAlpha = Math.min(1, lifeK * 1.6);
    ctx.fillStyle = o.kind === 'basic' ? 'rgba(155,255,102,0.32)' : 'rgba(163,74,255,0.35)';
    ctx.beginPath(); ctx.arc(x, y, rr + 6, 0, TAU); ctx.fill();
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
    ctx.fillStyle = '#160a22';
    ctx.beginPath(); ctx.arc(x, y, rr * 0.62, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x + rr*0.3, y - rr*0.3, 2.2, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* ===== ★★ 陀螺侠：本体自转冲撞状态（模型旋转 + 移动触碰伤害） ===== */
function spinId(f){
  if(!f || f.weaponIdx === undefined) return null;
  const w = WEAPONS[f.weaponIdx]; return w ? w.id : null;
}
/* 进入陀螺状态：dur 自转总时长，speed 角速度(rad/s)，dashDur 冲刺时长，dashVx 冲刺速度 */
function spinStart(p, dur, speed, dashDur, dashVx, dmg, opt){
  if(!p) return;
  const now = G.t || 0;
  p.spinUntil = now + dur;
  p.spinSpeed = speed || 14;
  p.spinDashUntil = now + dashDur;
  p.spinDashVx = dashVx || 520;
  p.spinHitSet = new Set();
  p._spinDmg = dmg || 30;
  p._spinOpt = opt || { kb:170 };
}
/* 每帧推进陀螺：累加自转角 → 冲刺位移 → 沿途触碰敌人造成接触伤害（同一段冲刺不重复扣血） */
function spinUpdate(p, dt){
  if(!p) return;
  const now = G.t || 0;
  if(now < (p.spinUntil || 0)){
    p.spinAngle = (p.spinAngle || 0) + (p.spinSpeed || 14) * dt;
    if(now < (p.spinDashUntil || 0)){
      /* 贴身碾击：冲刺期间始终朝最近敌人修正朝向，咬住目标旋转，不一头冲离 */
      const foes = devourEnemies();
      let near = null, nd = Infinity;
      for(const e of foes){ const d = Math.abs(e.x - p.x); if(d < nd){ nd = d; near = e; } }
      if(near) p.facing = near.x >= p.x ? 1 : -1;
      p.x = clamp(p.x + (p.facing || 1) * (p.spinDashVx || 520) * dt, WORLD_L + 30, WORLD_R - 30);
      for(const e of foes){
        if(p.spinHitSet.has(e)) continue;
        const dx = Math.abs(e.x - p.x), dy = Math.abs((e.y || 0) - (p.y || 0));
        if(dx < 72 && dy < 92){
          p.spinHitSet.add(e);
          const opt = p._spinOpt || {};
          meleeAoe(p, e.x, e.y, 80, p._spinDmg || 30, opt);
          if(opt.stun && typeof stunFoes === 'function'){
            stunFoes(p, e.x, e.y, 80, opt.stun, '陀螺·眩晕', '#3fe0c0');
          }
          spinImpactFx(p, '#3fe0c0');
        }
      }
    }
  } else if(p.spinHitSet){
    p.spinAngle = 0; p.spinHitSet = null;
  }
}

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

/* ---------------- 镜师：镜相反制型 —— 反射 / 镜像 / 折射 / 幻境 ---------------- */
const MIRROR_COLOR = '#7fe8ff';

/* 取当前目标落点（远程智能追踪） */
function mirrorSpot(p){
  const tg = skAim(p, 240);
  return skSpot(p, tg, 112, 780);
}

/* 折光标记：命中挂易伤（受击伤害提高 12%，5 秒），复用连携易伤通道 */
function applyMirrorMark(src, spot){
  const now = G.t || 0;
  const mark = { kind:'shock', name:'折光标记', color:MIRROR_COLOR, until:now + 5, armAt:now, bonus:0.12 };
  for(const e of G.enemies){
    if(!e.alive) continue;
    const dx = e.x - spot.x, dy = (e.y - spot.y) * 2.2;
    if(dx*dx + dy*dy < 140*140) e.statusMark = Object.assign({}, e.statusMark, mark);
  }
  if(G.isPvp){
    const t = src === G.player ? G.player2 : G.player;
    if(t && !t.dead){
      const dx = t.x - spot.x, dy = (t.y - spot.y) * 2.2;
      if(dx*dx + dy*dy < 140*140) t.statusMark = Object.assign({}, t.statusMark, mark);
    }
  }
}

/* 镜缚·折影：挂替身迷惑，被锁目标攻击有概率落空 */
function applyMirrorDecoy(src, spot, dur){
  const until = (G.t || 0) + dur;
  for(const e of G.enemies){
    if(!e.alive) continue;
    const dx = e.x - spot.x, dy = (e.y - spot.y) * 2.2;
    if(dx*dx + dy*dy < 170*170) e.decoyUntil = until;
  }
  if(G.isPvp){
    const t = src === G.player ? G.player2 : G.player;
    if(t && !t.dead) t.decoyUntil = until;
  }
}

/* 1 镜光刃：镜面折射两段斩击，第二段折返命中并挂折光易伤 */
function castMirrorBlade(){
  const p = currentSkillCaster || G.player; if(!p) return;
  const A = skillAtkVal(p);
  const dmg = A * (V137_DMG[0] || 16);
  skCastPose(p, 0.5, '镜 光 刃', MIRROR_COLOR, 34);
  const s = mirrorSpot(p);
  /* 第一段：贴身折射斩 */
  meleeAoe(p, p.x + p.facing * 40, p.y, 120, Math.round(dmg * 0.6), { kb:150 });
  fx137Burst(p.x + p.facing * 46, p.y - 50, 'mirror', '#d0f8ff', 6, { spMin:120, spMax:300 });
  /* 第二段：光刃折返命中目标 */
  skAt(180, ()=>{
    if(!G || gameState !== 'playing') return;
    const s2 = mirrorSpot(p);
    meleeAoe(p, s2.x, s2.y, 130, Math.round(dmg * 0.4), { kb:180 });
    applyMirrorMark(p, s2);
    fx137Burst(s2.x, s2.y - 52, 'mirror', '#ffffff', 7, { spMin:160, spMax:380 });
    addEffect('hitRing', s2.x, s2.y - 30, 0.4, { color:MIRROR_COLOR, r:80 });
  });
}

/* 2 镜界反照：身前镜面格挡，3.5 秒内反弹 35% 受击伤害给攻击者（反制核心） */
function castMirrorReverse(){
  const p = currentSkillCaster || G.player; if(!p) return;
  const now = G.t || 0;
  skCastPose(p, 0.6, '镜 界 反 照', MIRROR_COLOR, 34);
  p.cbSelf = { kind:'mirror', until:now + 3.5, val:0.35 };
  addEffect('samsaraVortex', p.x, p.y - 28, 0.8, { color:MIRROR_COLOR, r:110 });
  fx137Orbit(p.x, p.y - 50, 44, 'mirror', MIRROR_COLOR, 8,
    { spMin:20, spMax:70, grav:-20, spin:2.4, sizeMin:8, sizeMax:13 });
  spawnText(p.x, p.y - 150, 160, '镜界反照 3.5秒 · 反弹35%受击伤害', MIRROR_COLOR, 19);
}

/* 3 碎镜千影：两面镜壁间碎镜折返，三段折射切割并挂镜缚折影 */
function castMirrorShards(){
  const p = currentSkillCaster || G.player; if(!p) return;
  const A = skillAtkVal(p);
  const dmg = A * (V137_DMG[2] || 30);
  skCastPose(p, 0.6, '碎 镜 千 影', '#8feaff', 34);
  fx137Orbit(p.x, p.y - 50, 60, 'mirror', '#8feaff', 6,
    { spMin:30, spMax:90, grav:-10, spin:3, sizeMin:9, sizeMax:13 });
  for(let w = 0; w < 3; w++){
    skAt(120 + w * 160, ()=>{
      if(!G || gameState !== 'playing') return;
      const s2 = mirrorSpot(p);
      meleeAoe(p, s2.x, s2.y, 160, Math.round(dmg / 3), { kb:140 });
      applyMirrorDecoy(p, s2, 2.5);
      fx137Burst(s2.x, s2.y - 52, 'mirror', '#ffffff', 6 + w, { spMin:140, spMax:360 });
    });
  }
}

/* 4 镜影分身：两个实心镜像分列两侧，协同夹击；本体挂替身迷惑承影 */
function castMirrorClone(){
  const p = currentSkillCaster || G.player; if(!p) return;
  const A = skillAtkVal(p);
  const dmg = A * (V137_DMG[3] || 36);
  skCastPose(p, 0.7, '镜 影 分 身', MIRROR_COLOR, 34);
  const cloneSpots = [
    { x:p.x - 92, y:p.y },
    { x:p.x + 92, y:p.y }
  ];
  for(const c of cloneSpots){
    addEffect('charClone', c.x, c.y, 2.8, {
      facing:p.facing, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.8, color:'#9fe8ff'
    });
    addEffect('hitRing', c.x, c.y, 0.3, { color:MIRROR_COLOR, r:26 });
  }
  /* 替身迷惑：镜像优先承接锁定攻击（虚影迷惑，35% 打空） */
  p.decoyUntil = (G.t || 0) + 2.5;
  /* 分身协同夹击：两段从镜像位置挥镜斩向目标 */
  for(let w = 0; w < 2; w++){
    skAt(260 + w * 300, ()=>{
      if(!G || gameState !== 'playing') return;
      const c = cloneSpots[w];
      const s2 = mirrorSpot(p);
      meleeAoe(p, s2.x, s2.y, 150, Math.round(dmg / 2), { kb:160 });
      fx137Burst(c.x, c.y - 50, 'mirror', '#bfeeff', 6, { spMin:120, spMax:300 });
      addEffect('afterImage', c.x, c.y, 0.3, {
        facing:p.facing, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.55, color:MIRROR_COLOR
      });
    });
  }
  spawnText(p.x, p.y - 170, 160, '镜影分身 · 双镜像夹击', MIRROR_COLOR, 19);
}

/* 5 万镜归一：众镜环列折射，光线收拢成一束镜光轰击目标 */
function castMirrorThousand(){
  const p = currentSkillCaster || G.player; if(!p) return;
  const A = skillAtkVal(p);
  const dmg = A * (V137_DMG[4] || 42);
  skCastPose(p, 0.8, '万 镜 归 一', '#9bf0ff', 36);
  fx137Orbit(p.x, p.y - 50, 90, 'mirror', '#9bf0ff', 10,
    { spMin:30, spMax:80, grav:-20, spin:2, sizeMin:9, sizeMax:13 });
  skAt(300, ()=>{
    if(!G || gameState !== 'playing') return;
    const s2 = mirrorSpot(p);
    meleeAoe(p, s2.x, s2.y, 184, dmg, { kb:260 });
    fx137Vortex(s2.x, s2.y - 48, 70, 'mirror', '#9bf0ff', 10, { spin:9, grav:-30 });
    addEffect('hitRing', s2.x, s2.y - 30, 0.5, { color:'#9bf0ff', r:120 });
    skShake(8, 0.05, '#9bf0ff');
  });
}

/* 6 镜花水月：水月镜界铺开，领域内倒影迷惑 + 折光灼烧，收拢时一击定胜负 */
function castMirrorMoon(){
  const p = currentSkillCaster || G.player; if(!p) return;
  const A = skillAtkVal(p);
  const dmg = A * (V137_DMG[5] || 52);
  skCastPose(p, 1.0, '镜 花 水 月', '#b0f4ff', 38);
  const s = mirrorSpot(p);
  addEffect('samsaraVortex', s.x, s.y - 28, 3.2, { color:'#b0f4ff', r:170 });
  fx137Vortex(s.x, s.y - 48, 120, 'mirror', '#b0f4ff', 12, { spin:6, grav:-20 });
  /* 领域内倒影迷惑 + 折光灼烧三段 */
  for(let w = 0; w < 3; w++){
    skAt(300 + w * 700, ()=>{
      if(!G || gameState !== 'playing') return;
      const s2 = mirrorSpot(p);
      applyMirrorDecoy(p, s2, 2.2);
      meleeAoe(p, s2.x, s2.y, 198, Math.round(dmg / 3), { kb:160 });
      fx137Rain(s2.x, s2.y - 180, 60, 'mirror', '#b0f4ff', 6, { grav:500 });
    });
  }
  /* 终结一击：水月收拢轰击 + 硬直 */
  skAt(2400, ()=>{
    if(!G || gameState !== 'playing') return;
    const s2 = mirrorSpot(p);
    meleeAoe(p, s2.x, s2.y, 198, Math.round(dmg * 0.6), { kb:320, launch:true });
    stunFoes(p, s2.x, s2.y, 198, 1.0, '镜花水月', '#b0f4ff');
    addEffect('hitRing', s2.x, s2.y - 30, 0.6, { color:'#b0f4ff', r:150 });
    skShake(12, 0.08, '#b0f4ff');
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

/* ===== v166 四职业专属机制 · 公共辅助（重做） ===== */
function nxCaster(){ return (typeof currentSkillCaster!=='undefined' && currentSkillCaster) ? currentSkillCaster : G.player; }

function nxState(p, key){
  if(!p) return {};
  if(!p._nxState) p._nxState = {};
  if(!p._nxState[key]) p._nxState[key] = {};
  return p._nxState[key];
}

function nxTargets(p){
  const out = [];
  if(G.isPvp){ const t = (p===G.player)?G.player2:G.player; if(t && !t.dead) out.push(t); }
  else { for(const e of G.enemies) if(e.alive) out.push(e); }
  return out;
}

function nxBegin(idx, label, color, melee){ return v137Begin(idx, label, color, melee); }

function nxSpot(c){ return v137Spot(c); }

function nxBlast(c, x, y, R, mult, opt){
  opt = opt || {};
  const dmg = c.A * c.dmg * (mult===undefined?1:mult);
  meleeAoe(c.p, x, y, R, dmg, Object.assign({ kb:110+c.idx*38, launch:!!opt.launch }, opt.hitOpt||{}));
}

function nxBallBounce(c, waves, R, color){
  const p = c.p, st = nxState(p, 'ball');
  st.bounces = 0; st.maxBounce = st.maxBounce || waves;
  const n = Math.min(st.maxBounce, waves);
  for(let i=0;i<n;i++){
    skAt(i*360, function(){
      if(!G || gameState!=='playing' || !p || p.dead) return;
      const s = nxSpot(c);
      st.bounces++;
      const rr = R + st.bounces*7;
      nxBlast(c, s.x, s.y, rr, 1/n, {launch: i===n-1});
      addEffect('shockWave', s.x, s.y, 0.42, {facing:p.facing, r:66+st.bounces*15, color:color});
      fx137Orbit(s.x, s.y-26, 28+st.bounces*4, 'ball', '#ff3d36', 3+Math.min(3,st.bounces),
        {spMin:70, spMax:210, grav:470, spin:7, sizeMin:8, sizeMax:14});
      fx137Burst(s.x, s.y-10, 'ball', '#ff6fae', 3, {spMin:90, spMax:240, grav:700, sizeMin:7, sizeMax:13, spin:7});
    });
  }
  return st;
}

function pAlive(p){ return !!(p && !p.dead); }

function nxMoleMark(c, x, y, R){
  const p = c.p;
  for(const e of nxTargets(p)){
    const dx = e.x-x, dy = (e.y-y)*2.2, er = e.radius||26;
    if(dx*dx+dy*dy < (R+er)*(R+er)){
      e.moleMark = (G.t||0) + 5;
      spawnText(e.x, e.y-92, 120, '土印', '#e8c890', 16);
      fx137Burst(e.x, e.y-6, 'rock', '#b58a55', 4, {spMin:60, spMax:180, grav:880, sizeMin:4, sizeMax:9, spin:6});
    }
  }
}

function nxMoleBreakBonus(c, x, y, R){
  const p = c.p; let bonus = 0, hit = 0;
  for(const e of nxTargets(p)){
    const dx = e.x-x, dy = (e.y-y)*2.2, er = e.radius||26;
    if(dx*dx+dy*dy < (R+er)*(R+er) && e.moleMark && (G.t||0) < e.moleMark){
      e.moleMark = 0; hit++; bonus += 0.35;
      spawnText(e.x, e.y-120, 140, '破印!', '#ffe0b0', 20);
      addEffect('groundCrack', e.x, e.y, 0.5, {color:'#ffe0b0', n:4});
    }
  }
  return Math.min(1.2, bonus);
}

function nxSpinState(c){
  const p = c.p, st = nxState(p, 'spin');
  if(!st.tier) st.tier = 0;
  if(!st.tierUntil || (G.t||0) > st.tierUntil){ st.tier = 0; st.tierUntil = 0; }
  return st;
}

function nxSpinUp(p, delta){
  const st = nxState(p, 'spin');
  st.tier = Math.min(3, (st.tier||0) + delta);
  st.tierUntil = (G.t||0) + 12;
  return st.tier;
}

function nxSpinFx(c, tier){
  const p = c.p;
  addEffect('afterImage', p.x, p.y, 0.38, {facing:p.facing, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.55, color:'#3fe0c0'});
  fx137Orbit(p.x, p.y-44, 32+tier*10, 'top', c.color, 4+tier, {spMin:60, spMax:190, grav:130, spin:10, sizeMin:7, sizeMax:13});
}

function nxWealthTier(p){
  const st = nxState(p, 'wealth');
  const fromBills = Math.min(4, Math.floor((p.wealthBills||0)/8));
  return Math.min(8, (st.tier||0) + fromBills);
}

function nxWealthUp(p, delta){
  const st = nxState(p, 'wealth');
  st.tier = Math.min(6, nxWealthTier(p) + delta);
  return st.tier;
}

function nxWealthFx(x, y, tier){
  fx137Orbit(x, y-42, 38+tier*8, 'bill', '#ffd166', 4+Math.min(4,tier),
    {spMin:60, spMax:200, grav:120, spin:5, sizeMin:5, sizeMax:10});
  addEffect('runeCircle', x, y-14, 0.44, {color:'#ffd166', n:3, r:60+tier*10});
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
  const c = nxBegin(0, '弹 射', '#ff6fae', false);
  nxBallBounce(c, 3, 124, '#ff6fae');
}
function castBallCharge(){
  const c = nxBegin(1, '蓄 力 弹 幕', '#ff6fae', false);
  const p = c.p, st = nxState(p, 'ball');
  st.maxBounce = 6;                       /* 蓄力提升弹跳上限 */
  p.castReduceUntil = (G.t||0) + 0.7;     /* 蓄力期受技能伤害 -10%（复用现有温和霸体） */
  spawnText(p.x, p.y-150, 150, '蓄力·弹跳上限提升', '#ff8ec0', 18);
  addEffect('runeCircle', p.x, p.y-20, 0.66, {color:'#ff6fae', n:4, r:76});
  fx137Orbit(p.x, p.y-70, 40, 'ball', '#ff3d36', 5, {spMin:20, spMax:90, grav:-40, spin:7, sizeMin:9, sizeMax:15});
  nxBallBounce(c, 5, 134, '#ff8ec0');
}
function castBallCombo(){
  const c = nxBegin(2, '连 珠 弹', '#ff7ab6', false);
  const st = nxBallBounce(c, 4, 132, '#ff7ab6');
  skAt(300, function(){
    if(!G || !pAlive(c.p)) return;
    const s = nxSpot(c);
    fx137Rain(s.x, s.y-160, 70, 'ball', '#ff3d36', 8, {grav:560, spin:7, sizeMin:7, sizeMax:13});
  });
}
function castBallSlam(){
  const c = nxBegin(3, '重 磅 砸 落', '#f562a4', true);
  const p = c.p, st = nxState(p, 'ball');
  skAt(280, function(){
    if(!G || gameState!=='playing' || !p || p.dead) return;
    const s = nxSpot(c);
    st.bounces = 0;
    nxBlast(c, s.x, s.y, 178, 1.25, {launch:true, hitOpt:{kb:260}});
    addEffect('explosion', s.x, s.y-20, 0.55, {color:'#ff6fae', r:120});
    addEffect('shockWave', s.x, s.y, 0.5, {facing:p.facing, r:150, color:'#ff3d36'});
    fx137Burst(s.x, s.y-10, 'ball', '#ff3d36', 10, {spMin:120, spMax:360, grav:720, sizeMin:8, sizeMax:15, spin:8});
    skShake(12, 0.04, '#ff6fae');
  });
}
function castBallRain(){
  const c = nxBegin(4, '漫 天 球 雨', '#ff6fae', false);
  const p = c.p;
  for(let w=0; w<4; w++) skAt(240+w*330, function(){
    if(!G || gameState!=='playing' || !p || p.dead) return;
    const s = nxSpot(c);
    nxBlast(c, s.x, s.y, 150, 0.27, {});
    addEffect('shockWave', s.x, s.y, 0.36, {facing:p.facing, r:82, color:'#ff6fae'});
    fx137Rain(s.x, s.y-170, 96, 'ball', '#ff3d36', 6, {grav:580, spin:7, sizeMin:7, sizeMax:12});
    skShake(4, 0, '#ff6fae');
  });
}
function castBallLimit(){
  const c = nxBegin(5, '极 限 弹 跳', '#ff8ec0', false);
  const p = c.p, st = nxState(p, 'ball');
  const n = 5, bonus = Math.min(0.5, (st.bounces||0)*0.06);  /* 读取已积攒弹跳次数加成 */
  for(let i=0;i<n;i++) skAt(i*330, function(){
    if(!G || gameState!=='playing' || !p || p.dead) return;
    const s = nxSpot(c);
    nxBlast(c, s.x, s.y, 158+i*12, (1/n)*(1+bonus), {launch:i===n-1, hitOpt:{kb:200}});
    addEffect('shockWave', s.x, s.y, 0.44, {facing:p.facing, r:90+i*16, color:'#ff8ec0'});
    fx137Orbit(s.x, s.y-28, 34+i*5, 'ball', '#ff3d36', 4+i, {spMin:80, spMax:260, grav:500, spin:8, sizeMin:8, sizeMax:15});
    if(i===n-1){ addEffect('explosion', s.x, s.y-20, 0.6, {color:'#ff8ec0', r:160}); skShake(18, 0.05, '#ff8ec0'); }
  });
  st.bounces = 0;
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
  /* ★ 财神被动：放技能后把一批气运纸币随机撒满地图 */
  if(typeof scatterWealthBills === 'function'){
    scatterWealthBills(c.p, 5);
  }
}

function castWealthCoin(){
  const c = nxBegin(0, '纸 币 飞 镖', '#ff5a4e', false);
  const p = c.p, tier = nxWealthTier(p);
  skAt(220, function(){
    if(!G || !p || p.dead) return;
    const s = nxSpot(c);
    nxBlast(c, s.x, s.y, 136, 0.6, {});
    nxWealthFx(s.x, s.y, tier);
    if(typeof scatterWealthBills==='function') scatterWealthBills(p, 3);
  });
  skAt(560, function(){
    if(!G || !p || p.dead) return;
    const s = nxSpot(c);
    nxBlast(c, s.x, s.y, 136, 0.6, {});
    nxWealthFx(s.x, s.y, tier);
  });
}
function castWealthLucky(){
  const c = nxBegin(1, '招 财 进 宝', '#ff5a4e', false);
  const p = c.p, tier = nxWealthUp(p, 1);
  if(p.maxMp) p.mp = Math.min(p.maxMp, p.mp + Math.round(p.maxMp*0.14));
  spawnText(p.x, p.y-150, 150, '招财进宝·财运 '+tier, '#ffd166', 20);
  addEffect('runeCircle', p.x, p.y-20, 0.8, {color:'#ffd166', n:5, r:88});
  fx137Orbit(p.x, p.y-60, 44, 'bill', '#e8443a', 6, {spMin:30, spMax:120, grav:-30, spin:5, sizeMin:6, sizeMax:11});
  if(typeof scatterWealthBills==='function') scatterWealthBills(p, 6);
  skAt(280, function(){
    if(!G || !p || p.dead) return;
    const s = nxSpot(c);
    nxBlast(c, s.x, s.y, 140, 0.95, {});
    nxWealthFx(s.x, s.y, tier);
  });
}
function castWealthIngot(){
  const c = nxBegin(2, '厚 钞 砸 落', '#ff5a4e', false);
  const p = c.p, tier = nxWealthTier(p);
  skAt(260, function(){
    if(!G || !p || p.dead) return;
    const s = nxSpot(c);
    nxBlast(c, s.x, s.y, 150+tier*10, 1.0+tier*0.11, {launch:tier>=3, hitOpt:{kb:200}});
    addEffect('shockWave', s.x, s.y, 0.48, {facing:p.facing, r:120+tier*10, color:'#ffd166'});
    fx137Rain(s.x, s.y-180, 56, 'bill', '#e8443a', 8+tier, {grav:560, spin:5, sizeMin:5, sizeMax:10});
    skShake(8+tier, 0, '#ffd166');
  });
}
function castWealthString(){
  const c = nxBegin(3, '钞 卷 横 扫', '#ff6a55', false);
  const p = c.p, tier = nxWealthTier(p);
  for(let i=0;i<3;i++) skAt(220+i*300, function(){
    if(!G || gameState!=='playing' || !p || p.dead) return;
    const s = nxSpot(c);
    nxBlast(c, s.x, s.y, 124, 0.4, {hitOpt:{kb:150}});
    stunFoes(p, s.x, s.y, 124, 0.35, '钞卷·缠', '#ffd166');
    addEffect('runeCircle', s.x, s.y-18, 0.42, {color:'#ffd166', n:4, r:84, spin:8});
    fx137Vortex(s.x, s.y-44, 64, '#ffd166', 8, {turns:1.4, spin:8, grav:80, sizeMin:5, sizeMax:10});
  });
}
function castWealthScatter(){
  const c = nxBegin(4, '散 财 满 地', '#ff5a4e', false);
  const p = c.p, tier = nxWealthTier(p);
  skAt(260, function(){
    if(!G || !p || p.dead) return;
    const s = nxSpot(c), R = 180+tier*12;
    const maxHp = p.maxHp||p.hp||1;
    p.hp = Math.min(maxHp, p.hp + Math.round(maxHp*(0.03+tier*0.008)));
    nxBlast(c, s.x, s.y, R, 1.0, {});
    stunFoes(p, s.x, s.y, R, 0.4, '财气·缠', '#ffd166');
    addEffect('runeCircle', s.x, s.y-14, 0.8, {color:'#ffd166', n:6, r:R});
    fx137Rain(s.x, s.y-190, R*0.8, 'bill', '#e8443a', 12+tier, {grav:540, spin:5, sizeMin:5, sizeMax:10});
    if(typeof scatterWealthBills==='function') scatterWealthBills(p, 8);
    spawnText(p.x, p.y-150, 150, '散财·回血', '#ffd166', 18);
  });
}
function castWealthRich(){
  const c = nxBegin(5, '富 甲 天 下', '#ffd166', false);
  const p = c.p, tier = nxWealthTier(p);
  skAt(440, function(){
    if(!G || !p || p.dead) return;
    const s = nxSpot(c), R = 220+tier*18;
    for(let i=0;i<5;i++) fx137Vortex(p.x, p.y-48, 90+i*36, '#ffd166', 10, {turns:2, spin:8, grav:-40, sizeMin:6, sizeMax:12});
    nxBlast(c, s.x, s.y, R, 1.3+tier*0.18, {launch:true, hitOpt:{kb:320}});
    addEffect('explosion', s.x, s.y-20, 0.7, {color:'#ffd166', r:180});
    addEffect('shockWave', s.x, s.y, 0.6, {facing:p.facing, r:R, color:'#ffd166'});
    fx137Rain(s.x, s.y-230, R*0.85, 'bill', '#e8443a', 16+tier, {grav:580, spin:6, sizeMin:6, sizeMax:12});
    spawnText(p.x, p.y-180, 180, '富甲天下·财运 '+tier, '#ffd166', 22);
    skShake(20, 0.07, '#ffd166');
    nxState(p, 'wealth').tier = 0;   /* 消耗财运爆发 */
  });
}

/* ---------------- 吞吞兽：吞噬成长玩法（防御 / 纳虚 / 丰蓝 / 傀儡 / 回春 / 齐发） ---------------- */
/* 敌方实体列表：单人冒险取敌人，练习模式取对手玩家 */
function devourEnemies(){
  const out = [];
  if(G.isPvp){
    const t = (G.player && devourFighterId(G.player) === 'devour') ? G.player2 : G.player;
    if(t && !t.dead) out.push(t);
  } else {
    for(const e of G.enemies){ if(e.alive) out.push(e); }
  }
  return out;
}

/* 1技能：厚甲·反噬 —— 6秒内抵御所有技能 20% 伤害 */
function castDevourBite(){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  p.devourShieldUntil = (G.t||0) + 6;
  playSound('skillCast');
  skCastPose(p, 0.9, '厚甲·反噬', '#a34aff', 34);
  spawnText(p.x, p.y - 150, 160, '反噬护甲 6秒 · 受技能伤害 -20%', '#a34aff', 20);
  addEffect('samsaraVortex', p.x, p.y - 28, 0.8, { color:'#a34aff', r:110 });
  fx137Orbit(p.x, p.y - 50, 46, 'maw', '#a34aff', 8,
    { spMin:20, spMax:70, grav:-20, spin:2.4, sizeMin:9, sizeMax:14 });
}

/* 2技能：吞纳虚空 —— 吸尽全屏已掉落精灵，再从域外虚空额外吞碎片（练习模式10枚，刷图20枚；仅计数不增伤） */
function castDevourHunger(){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  playSound('skillCast');
  skCastPose(p, 1.0, '吞纳虚空', '#9b42ff', 36);
  const list = devourOrbList() || [];
  const absorbed = list.length;
  for(const o of list) devourAbsorb(p, o);
  list.length = 0;
  const before = p.devourCount || 0;
  const voidGain = (G && G.isPvp) ? 10 : 20;   /* 练习模式域外10枚，刷图20枚，不设上限 */
  p.devourCount = before + voidGain;
  const fromVoid = p.devourCount - before;
  /* 虚空碎片自四周螺旋卷入本体 */
  const nFx = Math.min(46, absorbed + fromVoid);
  for(let i = 0; i < nFx; i++){
    const a = (i / nFx) * TAU, rr = 120 + (i % 5) * 26;
    spawnParticles(p.x + Math.cos(a) * rr, p.y - 50 + Math.sin(a) * rr, 1,
      { color: i % 2 ? '#a34aff' : '#9bff66', shape:'maw',
        spMin:60, spMax:160, lifeMin:0.3, lifeMax:0.55, sizeMin:5, sizeMax:10, grav:-30, essential:true });
  }
  addEffect('samsaraVortex', p.x, p.y - 28, 1.0, { color:'#9b42ff', r:150 });
  spawnText(p.x, p.y - 170, 170, '吞纳虚空  场上+' + absorbed + ' 虚空+' + fromVoid + '  精灵×' + p.devourCount, '#b55cff', 20);
}

/* 3技能：蛊惑·丰蓝 —— 给敌人灌满内力，诱使其频频出招 */
function castDevourRend(){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  playSound('skillCast');
  skCastPose(p, 0.9, '蛊惑·丰蓝', '#7fd4ff', 34);
  const foes = devourEnemies();
  for(const e of foes){
    const mm = e.maxMp || e.mp || 100;
    e.mp = Math.min(mm, (e.mp||0) + Math.round(mm * 0.5));
    spawnText(e.x, e.y - 110, 130, '丰蓝·内力充沛', '#7fd4ff', 18);
    addEffect('hitRing', e.x, e.y, 0.4, { color:'#7fd4ff', r:70 });
  }
  spawnText(p.x, p.y - 150, 170, '蛊惑：敌人内力充沛，频频出招', '#7fd4ff', 19);
}

/* 4技能：噬魂·傀儡 —— 4秒内敌人无法自控，被迫把已冷却技能全部放出攻击吞吞兽；一轮放完或4秒到才恢复自控 */
function castDevourSuck(){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  playSound('skillCast');
  skCastPose(p, 1.0, '噬魂傀儡', '#b55cff', 36);
  const now = G.t || 0;
  const foes = devourEnemies();
  for(const e of foes){
    /* 傀儡状态：4秒，技能位指针从0开始，到下次强制出招时间 */
    e.puppetUntil = now + 4;
    e.puppetIdx = 0;
    e.puppetNextCast = now + 0.35;
    /* 头顶傀儡标记：交由状态牌统一显示「被迫使用所有技能」 */
    e.statusMark = Object.assign({}, e.statusMark||{}, {
      kind:'puppet', name:'被迫使用所有技能', color:'#b55cff',
      until:now + 4, armAt:now, bonus:0 });
    spawnText(e.x, e.y - 130, 150, '噬魂傀儡·被迫使用所有技能', '#b55cff', 19);
    addEffect('afterImage', e.x, e.y, 0.5, { color:'#b55cff', facing:e.facing || 1 });
  }
  /* 被迫释放的招式伤害 -20%（PVE 与 PVP 同一 puppetUntil 通道结算） */
  spawnText(p.x, p.y - 170, 160, '噬魂傀儡：敌人失控被迫全放技能，招式伤害 -20%', '#b55cff', 18);
}

/* 5技能：饕餮回春 —— 按已损失血量比例回血，越残血回复越多 */
function castDevourHorde(){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  playSound('skillCast');
  skCastPose(p, 0.9, '饕餮回春', '#9bff66', 34);
  const max = p.maxHp || p.hp || 1;
  const lost = Math.max(0, max - p.hp);
  const lostPct = lost / max;
  let heal = Math.round(max * (0.22 + lostPct * 0.60));
  /* ★ 练习模式/PVP 回血封顶 30% 最大生命，避免把对手打到绝望；刷图保持原比例 */
  if(G && G.isPvp){ heal = Math.min(heal, Math.round(max * 0.30)); }
  p.hp = Math.min(max, p.hp + heal);
  spawnText(p.x, p.y - 150, 170, '饕餮回春 +' + heal + (G && G.isPvp ? '（练习上限30%）' : '（越残血回复越多）'), '#9bff66', 21);
  addEffect('bloodStain', p.x, p.y - 28, 0.6, { color:'#9bff66', r:90 });
  fx137Orbit(p.x, p.y - 50, 40, 'leaf', '#9bff66', 8,
    { spMin:20, spMax:80, grav:-20, spin:3, sizeMin:5, sizeMax:9 });
}

/* 6技能：万噬齐发 —— 释放全部吞噬精灵爆发；伤害=保底+每颗精灵固定伤害，练习模式攒够38~42颗可击穿满血 */
function castDevourSky(){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  playSound('explosion');
  skCastPose(p, 1.1, '万噬齐发', '#b55cff', 38);
  const n = p.devourCount || 0;
  /* 仅普攻与本技能有伤害；本技能按精灵颗数做乘方(幂次)结算，而非线性乘法：
     伤害 = (保底 + 每颗基数 × 颗数^幂次) × 装备强化/增幅倍率；
     刷图吃装备增益，PVP 不乘装备倍率以稳定秒杀门槛；词条增伤/暴击由伤害结算层统一计算 */
  const gearMul = (!G.isPvp && typeof gearSkillMul === 'function' && p) ? gearSkillMul(p) : 1;
  const base = Math.round((DEVOUR_ORB_BASE + DEVOUR_ORB_DMG0 * Math.pow(n, DEVOUR_ORB_POW)) * gearMul);
  const foes = devourEnemies();
  for(const e of foes){
    meleeAoe(p, e.x, e.y, 170, base, { kb:300, launch:true, devourBurst:true });
  }
  /* 海量紫绿黑洞精灵四散冲击 */
  const nFx = Math.min(40, 10 + n);
  for(let i = 0; i < nFx; i++){
    const a = (i / nFx) * TAU;
    spawnParticles(p.x + Math.cos(a) * 60, p.y - 50 + Math.sin(a) * 40, 2,
      { color: i % 2 ? '#a34aff' : '#9bff66', shape:'maw',
        spMin:180, spMax:460, lifeMin:0.3, lifeMax:0.6, sizeMin:6, sizeMax:12, grav:120, spin:4, essential:true });
  }
  addEffect('samsaraVortex', p.x, p.y - 28, 0.9, { color:'#b55cff', r:180 });
  spawnText(p.x, p.y - 180, 160, '万噬齐发 ×' + n + '  伤害 ' + base, '#b55cff', 24);
  /* ★ 6技能消耗掉头顶全部黑暗精灵：爆发后计数清零，需重新吞噬积累（不设上限，叠得越高爆发越猛） */
  p.devourCount = 0;
}

/* ---------------- 陀螺侠：本体化身陀螺旋转冲撞（参照捶地鼠突进） ---------------- */
/* 陀螺侠参数：dur 自转时长 / speed 角速度(rad/s) / dashDur 冲刺时长 / dashVx 冲刺速度
   ★ 龙卷风档：角速度拉到 24~32 rad/s（每秒翻面 4~5 次），自转时长整体拉长到 0.85~1.5s */
const SPIN_PARAMS = [
  { dur:0.85, speed:26, dashDur:0.40, dashVx:470 },  /* 0 陀螺击：贴身小旋斩 */
  { dur:1.05, speed:24, dashDur:0.12, dashVx:300 },  /* 1 旋力加速：原地蓄力 */
  { dur:1.00, speed:28, dashDur:0.48, dashVx:560 },  /* 2 旋风斩：中距旋斩 */
  { dur:1.15, speed:30, dashDur:0.72, dashVx:720 },  /* 3 陀螺突进：直线长冲撞 */
  { dur:1.30, speed:28, dashDur:0.20, dashVx:360 },  /* 4 风眼：原地大风眼 */
  { dur:1.50, speed:32, dashDur:0.80, dashVx:640 },  /* 5 天旋地转：旋转风暴 */
];
/* 触碰命中风环余韵（不站桩放大图） */
function spinImpactFx(p, color){
  if(!p) return;
  fx137Orbit(p.x, p.y-44, 34, 'top', color, 4,
    { spMin:90, spMax:230, grav:160, spin:10, sizeMin:7, sizeMax:12 });
  fx137Vortex(p.x, p.y-48, 56, '#3fe0c0', 8,
    { spin:9, grav:-30, sizeMin:5, sizeMax:11 });
}
/* 起手：模型先像陀螺一样快速弹射跃到敌人身边，再贴身自转碾击，触碰敌人造成接触伤害（不再站桩丢投射物/大图） */
function spinPounce(c){
  const p = c && c.p; if(!p) return;
  const j = c.idx;
  const tg = skAim(p, 240);
  if(tg) p.facing = tg.x > p.x ? 1 : -1;
  const P = SPIN_PARAMS[j] || SPIN_PARAMS[0];
  const dmg = c.A * c.dmg;
  const opt = { kb:170 };
  if(j === 1) opt.stun = 0.9;
  if(j === 5){ opt.launch = true; opt.stun = 1.0; }
  /* ★ 陀螺式弹射：除「旋力加速(1)」「风眼(4)」原地技能外，本体先快速跃到敌人身边（残影留位），再贴身旋转碾击 */
  const leap = !!(tg && j !== 1 && j !== 4);
  if(leap){
    addEffect('afterImage', p.x, p.y, 0.35, {facing:p.facing, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.5, color:'#3fe0c0'});
    p.x = clamp(tg.x - p.facing * 46, WORLD_L + 30, WORLD_R - 30);
    addEffect('afterImage', p.x, p.y, 0.35, {facing:p.facing, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.6, color:'#3fe0c0'});
  }
  spinStart(p, P.dur, P.speed, P.dashDur, P.dashVx, dmg, opt);
  fx137Orbit(p.x, p.y-40, 30+j*8, 'top', c.color, 3+j,
    { spMin:50, spMax:140, grav:120, spin:9, sizeMin:7, sizeMax:12 });
  addEffect('afterImage', p.x, p.y, 0.42, {facing:p.facing, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.6, color:'#3fe0c0'});
}

function castSpinTop(){
  const c = nxBegin(0, '陀 螺 击', '#3fe0c0', true);
  const st = nxSpinState(c);
  c.dmg = Math.round(c.dmg * (1 + st.tier*0.16));
  spinPounce(c);
  nxSpinFx(c, st.tier);
}
function castSpinAccel(){
  const c = nxBegin(1, '旋 力 加 速', '#3fe0c0', true);
  const p = c.p, tier = nxSpinUp(p, 1);
  spawnText(p.x, p.y-150, 150, '转速 '+tier+' 档', '#5ff0d0', 20);
  addEffect('runeCircle', p.x, p.y-20, 0.8, {color:'#3fe0c0', n:5, r:80+tier*18, spin:11});
  fx137Vortex(p.x, p.y-48, 70, '#3fe0c0', 9, {turns:1.8, spin:12, grav:-30, sizeMin:6, sizeMax:12});
  /* 升档同时给一记小范围风刃，避免纯增益无伤害 */
  skAt(240, function(){
    if(!G || !p || p.dead) return;
    const s = nxSpot(c);
    nxBlast(c, s.x, s.y, 112, 0.6, {});
    fx137Orbit(s.x, s.y-40, 50, 'top', '#5ff0d0', 6, {spMin:80, spMax:220, grav:120, spin:12, sizeMin:7, sizeMax:13});
  });
}
function castSpinSlash(){
  const c = nxBegin(2, '旋 风 斩', '#45e8c4', true);
  const p = c.p, st = nxSpinState(c), rings = 2 + st.tier;
  for(let i=0;i<rings;i++) skAt(220+i*300, function(){
    if(!G || gameState!=='playing' || !p || p.dead) return;
    const a = (i/rings)*TAU;
    nxBlast(c, p.x+Math.cos(a)*46, p.y-40, 128, 1/rings, {launch:i===rings-1});
    addEffect('runeCircle', p.x, p.y-20, 0.4, {color:'#45e8c4', n:4, r:96, spin:12});
    fx137Orbit(p.x, p.y-44, 48, 'top', '#3fe0c0', 6, {spMin:80, spMax:230, grav:120, spin:12, sizeMin:7, sizeMax:13});
  });
  skShake(8, 0, '#45e8c4');
}
function castSpinRush(){
  const c = nxBegin(3, '陀 螺 突 进', '#35d8b8', true);
  const p = c.p, st = nxSpinState(c);
  c.dmg = Math.round(c.dmg * (1 + st.tier*0.16));
  spinPounce(c);
  nxSpinFx(c, st.tier);
  skAt(160, function(){
    if(!G || !p || p.dead) return;
    fx137Vortex(p.x, p.y-48, 70, '#35d8b8', 10, {turns:2, spin:13, grav:-30, sizeMin:6, sizeMax:13});
    skShake(10, 0, '#35d8b8');
  });
}
function castSpinEye(){
  const c = nxBegin(4, '风 眼', '#3fe0c0', true);
  const p = c.p, st = nxSpinState(c), pulls = 3 + st.tier;
  for(let i=0;i<pulls;i++) skAt(200+i*320, function(){
    if(!G || gameState!=='playing' || !p || p.dead) return;
    const s = nxSpot(c);
    nxBlast(c, s.x, s.y, 96, 0.8/pulls, {hitOpt:{kb:-90}});   /* 负击退=吸附 */
    addEffect('runeCircle', s.x, s.y-20, 0.5, {color:'#3fe0c0', n:4, r:70, spin:-13});
    fx137Vortex(s.x, s.y-46, 72, '#5ff0d0', 9, {turns:2.2, spin:14, grav:-30, sizeMin:5, sizeMax:11});
  });
}
function castSpinHeaven(){
  const c = nxBegin(5, '天 旋 地 转', '#5ff0d0', true);
  const p = c.p, st = nxSpinState(c), tier = st.tier;
  skAt(420, function(){
    if(!G || !p || p.dead) return;
    const s = nxSpot(c);
    const R = 200 + tier*44;
    nxBlast(c, s.x, s.y, R, 1.2+tier*0.2, {launch:true, hitOpt:{kb:300}});
    for(let i=0;i<4;i++){
      addEffect('runeCircle', p.x, p.y-20, 0.8+i*0.1, {color:'#5ff0d0', n:6, r:80+i*46, spin:14});
      fx137Vortex(p.x, p.y-48, 96+i*36, '#3fe0c0', 11, {turns:2.2, spin:15, grav:-40, sizeMin:6, sizeMax:13});
    }
    spawnText(p.x, p.y-170, 170, '天旋地转 · '+tier+' 档', '#5ff0d0', 22);
    skShake(22, 0.07, '#5ff0d0');
    st.tier = 0;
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
  const c = nxBegin(0, '锤 击', '#c89a5a', true);
  const p = c.p;
  skAt(240, function(){
    if(!G || gameState!=='playing' || !p || p.dead) return;
    const s = nxSpot(c);
    nxBlast(c, s.x, s.y, 146, 1.0);
    nxMoleMark(c, s.x, s.y, 146);
    addEffect('groundCrack', s.x, s.y, 0.5, {color:'#c89a5a', n:4});
    fx137Burst(s.x, s.y-8, 'rock', '#b58a55', 8, {spMin:100, spMax:300, grav:880, sizeMin:5, sizeMax:11, spin:6});
    skShake(7, 0, '#c89a5a');
  });
}
function castMoleDig(){
  const c = nxBegin(1, '钻 地 蓄 势', '#c89a5a', true);
  const p = c.p;
  p.stealthT = Math.max(p.stealthT||0, 1.2);   /* 钻地不可被选中（复用隐身免疫） */
  spawnText(p.x, p.y-150, 150, '钻地·不可选中', '#e8c890', 18);
  fx137Burst(p.x, p.y-6, 'rock', '#b58a55', 8, {spMin:80, spMax:240, grav:860, sizeMin:4, sizeMax:10, spin:6});
  skAt(900, function(){
    if(!G || !p || p.dead) return;
    const s = nxSpot(c);
    p.stealthT = 0;                             /* 破土现身 */
    p.x = clamp(s.x - p.facing*44, WORLD_L+30, WORLD_R-30);
    nxBlast(c, s.x, s.y, 158, 1.15, {launch:true});
    nxMoleMark(c, s.x, s.y, 158);
    addEffect('explosion', s.x, s.y-16, 0.5, {color:'#e8c890', r:110});
    fx137Burst(s.x, s.y-8, 'rock', '#c89a5a', 12, {spMin:120, spMax:360, grav:900, sizeMin:6, sizeMax:12, spin:7});
    skShake(12, 0.04, '#c89a5a');
  });
}
function castMoleSpike(){
  const c = nxBegin(2, '土 刺', '#c89a5a', true);
  const p = c.p;
  for(let i=0;i<3;i++) skAt(220+i*330, function(){
    if(!G || gameState!=='playing' || !p || p.dead) return;
    const s = nxSpot(c);
    nxBlast(c, s.x, s.y, 132, 1/3, {launch:true});
    fx137Burst(s.x, s.y-30, 'rock', '#c89a5a', 7, {spMin:90, spMax:250, grav:-260, sizeMin:6, sizeMax:13, spin:5});
    addEffect('groundCrack', s.x, s.y, 0.42, {color:'#e8c890', n:3});
  });
}
function castMoleRush(){
  const c = nxBegin(3, '穿 山 突', '#be9050', true);
  const p = c.p;
  skAt(160, function(){
    if(!G || gameState!=='playing' || !p || p.dead) return;
    const s = nxSpot(c);
    let tx = s.x;
    for(const e of nxTargets(p)){
      if(e.moleMark && (G.t||0) < e.moleMark){ tx = e.x; e.moleMark = 0;
        spawnText(e.x, e.y-120, 140, '破印突袭!', '#ffe0b0', 20); break; }
    }
    addEffect('afterImage', p.x, p.y, 0.4, {facing:p.facing, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.6, color:'#c89a5a'});
    p.x = clamp(tx - p.facing*44, WORLD_L+30, WORLD_R-30);
    const bonus = nxMoleBreakBonus(c, tx, s.y, 150);
    nxBlast(c, tx, s.y, 170, 1.2+bonus, {launch:true, hitOpt:{kb:300}});
    addEffect('groundCrack', tx, s.y, 0.6, {color:'#ffe0b0', n:6});
    fx137Burst(tx, s.y-8, 'rock', '#c89a5a', 14, {spMin:130, spMax:400, grav:900, sizeMin:6, sizeMax:13, spin:7});
    skShake(14, 0.05, '#c89a5a');
  });
}
function castMoleQuake(){
  const c = nxBegin(4, '震 荡 锤', '#c89a5a', true);
  const p = c.p;
  for(let i=0;i<3;i++) skAt(220+i*360, function(){
    if(!G || gameState!=='playing' || !p || p.dead) return;
    const s = nxSpot(c);
    const R = 140+i*26;
    const bonus = nxMoleBreakBonus(c, s.x, s.y, R);
    nxBlast(c, s.x, s.y, R, 0.75+bonus*0.5, {launch:i===2});
    nxMoleMark(c, s.x, s.y, R);
    addEffect('shockWave', s.x, s.y, 0.46, {facing:p.facing, r:100+i*30, color:'#e8c890'});
    fx137Burst(s.x, s.y-8, 'rock', '#b58a55', 8+i*2, {spMin:110, spMax:320, grav:880, sizeMin:5, sizeMax:11, spin:6});
    skShake(9+i*4, 0, '#c89a5a');
  });
}
function castMoleShake(){
  const c = nxBegin(5, '地 动 山 摇', '#d8a868', true);
  const p = c.p;
  skAt(620, function(){
    if(!G || !p || p.dead) return;
    const s = nxSpot(c);
    const bonus = nxMoleBreakBonus(c, s.x, s.y, 9999);
    nxBlast(c, s.x, s.y, 260, 1.3+bonus, {launch:true, hitOpt:{kb:340}});
    for(let i=0;i<5;i++) addEffect('groundCrack', s.x+rand(-160,160), s.y, 0.8, {color:'#ffe0b0', n:6});
    addEffect('explosion', s.x, s.y-20, 0.7, {color:'#ffe0b0', r:200});
    fx137Rain(s.x, s.y-220, 220, 'rock', '#b58a55', 16, {grav:900, spin:7, sizeMin:6, sizeMax:14});
    skShake(24, 0.08, '#d8a868');
  });
}

/* ---------------- 骰子：摇骰定命，点数裁决（全屏按最大生命百分比结算） ---------------- */
/* 点数→最大生命百分比：点1=5% 点2=7% 点3=9% 点4=11% 点5=15% 点6=50% */
const DICE_PCT = [0.05, 0.07, 0.09, 0.11, 0.15, 0.50];
function diceFighterId(f){
  if(!f || f.weaponIdx === undefined) return null;
  const w = WEAPONS[f.weaponIdx]; return w ? w.id : null;
}
/* 取对战实体：刷图取全屏敌人，练习/PVP 取对手 */
function diceEnemies(){
  const out = [];
  if(G.isPvp){
    const t = (G.player && diceFighterId(G.player) === 'dice') ? G.player2 : G.player;
    if(t && !t.dead) out.push(t);
  } else {
    for(const e of G.enemies){ if(e.alive) out.push(e); }
  }
  return out;
}
/* 装备偏置：品质倍率/强化/增幅越高，高点数(5、6)权重越大；无装备时均匀 1/6 */
function diceRollWeight(p){
  const w = [10, 10, 10, 10, 10, 10];
  let gradeMul = 1, enh = 0, amp = 0;
  const eq = p && p.equipment;
  if(eq){
    const slots = (typeof EQUIP_SLOTS !== 'undefined') ? EQUIP_SLOTS : Object.keys(eq);
    for(let i = 0; i < slots.length; i++){
      const it = eq[slots[i]]; if(!it) continue;
      gradeMul = Math.max(gradeMul, it.gradeMul || 1);
      enh += Math.min(20, it.enhance || 0);
      amp += Math.min(15, it.amplify || 0);
    }
  }
  const bonus = (gradeMul - 1) * 14 + enh * 0.5 + amp * 0.7;
  w[4] += bonus; w[5] += bonus;
  return w;
}
function diceRollPoint(p){
  const w = diceRollWeight(p);
  let total = 0; for(const x of w) total += x;
  let r = Math.random() * total, idx = 0;
  for(; idx < w.length; idx++){ r -= w[idx]; if(r <= 0) break; }
  return Math.min(5, idx);
}
/* 每次按技能都摇一次：头顶骰子先高速自旋 1 秒，落定数字后再全屏结算；技能串行由 tryUseSkill 演出锁保证（前一招结束才接下一招） */
function castDiceRoll(){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  const idx = diceRollPoint(p);
  const pct = DICE_PCT[idx];
  playSound('skillCast');
  /* 开场只摆姿势，不报点数——保留悬念，落定后才揭晓 */
  skCastPose(p, 2.0, null, '#c9a8ff', 36);
  /* 头顶上方高处放大的白瓷骰子高速自旋 2 秒，环绕 die 粒子造势 */
  addEffect('diceRoll', p.x, p.y - 222, 2.0, { owner: p, color:'#c9a8ff', point: idx + 1 });
  fx137Orbit(p.x, p.y - 170, 52, 'die', '#c9a8ff', 6,
    { spMin:50, spMax:150, grav:120, spin:5, sizeMin:5, sizeMax:10 });
  /* 落定演出后才飘点数并全屏结算：全屏怪按点数百分比生效，Boss 满额；百分比直伤，不吃防御减伤/PVP预算池/随机暴击 */
  setTimeout(()=>{
    if(!p || p.dead) return;
    spawnText(p.x, p.y - 232, 150, '摇出 ' + (idx + 1) + ' 点', '#c9a8ff', 26);
    /* ★ 高点数(5/6)：骰子身边金色骰点/星芒漂浮上飘，淡出消失，烘托好运 */
    if(idx >= 4){
      const gold = idx === 5;
      const n = gold ? 14 : 9;
      for(let i = 0; i < n; i++){
        const a = (i / n) * TAU;
        const ox = Math.cos(a) * 46, oy = Math.sin(a) * 22;
        spawnParticles(p.x + ox, p.y - 188 + oy, 1,
          { color: gold ? '#ffd24a' : '#e6c8ff', shape:'die',
            spMin:30, spMax:90, grav:-160, lifeMin:0.7, lifeMax:1.2,
            sizeMin:5, sizeMax:10, spin:4, essential:true });
      }
      if(gold) spawnText(p.x, p.y - 272, 140, '★ 天选六点 ★', '#ffd24a', 24);
    }
    const foes = diceEnemies();
    for(const e of foes){
      const maxHp = e.maxHp || e.hp || 1;
      /* ★ 刷图对 Boss 不再折算：直接按技能点数百分比（5/7/9/11/15/50%）结算满额直伤 */
      let dmg = maxHp * pct;
      dmg = Math.max(1, Math.round(dmg));
      meleeAoe(p, e.x, e.y, 9999, dmg, { kb:260, ignoreDef:true, noCrit:true, diceBurst:true });
      spawnParticles(e.x, e.y - 40, 8, { color: idx >= 4 ? '#ffd24a' : '#c9a8ff', shape:'die',
        spMin:80, spMax:200, lifeMin:0.25, lifeMax:0.5, sizeMin:5, sizeMax:10, grav:80, essential:true });
    }
    addEffect('samsaraVortex', p.x, p.y - 28, 0.7, { color:'#c9a8ff', r:160 });
    G.flash = Math.max(G.flash || 0, idx >= 4 ? 0.12 : 0.06);
  }, 2000);
}

/* ===== ★★ 驭兽师「常驻灵兽协同」：召唤兽跟随主人环绕，自动扑击最近敌人后折返 ===== */
function beastFighterId(f){
  if(!f || f.weaponIdx === undefined) return null;
  const w = WEAPONS[f.weaponIdx]; return w ? w.id : null;
}
function getBeastOwner(){
  if(beastFighterId(G.player) === 'beast') return G.player;
  if(G.player2 && beastFighterId(G.player2) === 'beast') return G.player2;
  return null;
}
function petFoes(){
  const out = [];
  if(G.isPvp){
    const t = (G.player && beastFighterId(G.player) === 'beast') ? G.player2 : G.player;
    if(t && !t.dead) out.push(t);
  } else {
    for(const e of G.enemies){ if(e.alive) out.push(e); }
  }
  return out;
}
let _petSeq = 1;
/* 召唤一只常驻灵兽：同 mkey 旧宠刷新，总数上限 4；o={mkey,color,scale,atkMul,effect,cd,life} */
function summonPet(owner, o){
  if(!owner) return;
  if(!G.pets) G.pets = [];
  const idx = G.pets.findIndex(pt => pt.mkey === o.mkey);
  if(idx >= 0) G.pets.splice(idx, 1);
  if(G.pets.length >= 4) G.pets.shift();
  G.pets.push({
    id:_petSeq++, mkey:o.mkey, color:o.color||'#7fe8d4', scale:o.scale||1,
    x:owner.x, y:owner.y-40, facing:owner.facing,
    state:'follow', tx:0, ty:0, cd:o.cd||1.2, life:o.life||999,
    slot:G.pets.length, owner:owner, atkMul:o.atkMul||14, effect:o.effect||'bite', t:0
  });
}
function updatePets(dt){
  if(!G.pets) return;
  const owner = getBeastOwner();
  if(!owner){ G.pets.length = 0; return; }
  for(let i=G.pets.length-1;i>=0;i--){
    const pt = G.pets[i];
    pt.life -= dt;
    if(pt.life <= 0 || !owner || owner.dead){ G.pets.splice(i,1); continue; }
    pt.t += dt;
    const ox = owner.x, oy = owner.y - 40;
    if(pt.state === 'follow'){
      const n = G.pets.length;
      const ang = pt.slot*(TAU/Math.max(1,n)) + pt.t*1.1;
      const gx = ox + Math.cos(ang)*64, gy = oy + Math.sin(ang)*16;
      pt.x += (gx-pt.x)*Math.min(1, dt*6);
      pt.y += (gy-pt.y)*Math.min(1, dt*6);
      pt.facing = owner.facing;
      pt.cd -= dt;
      if(pt.cd <= 0){
        const foes = petFoes();
        if(foes.length){
          let best = foes[0], bd = 1e9;
          for(const f of foes){ const d=(f.x-pt.x)*(f.x-pt.x)+(f.y-pt.y)*(f.y-pt.y); if(d<bd){bd=d;best=f;} }
          pt.tx = best.x; pt.ty = best.y; pt.state='leap';
        }
      }
    } else if(pt.state === 'leap'){
      const dx = pt.tx-pt.x, dy = pt.ty-pt.y, d = Math.hypot(dx,dy)||1;
      const sp = 540;
      pt.x += dx/d*sp*dt; pt.y += dy/d*sp*dt;
      pt.facing = dx>=0?1:-1;
      if(d < 28){
        const A = skillAtkVal(owner);
        meleeAoe(owner, pt.tx, pt.ty, 120, A*pt.atkMul, {kb: pt.effect==='knock'?300:120});
        if(pt.effect==='stun') stunFoes(owner, pt.tx, pt.ty, 130, 0.9, '慑服', pt.color);
        if(pt.effect==='heal'){ pvpHeal(owner, owner.maxHp*0.12); spawnText(owner.x,owner.y-150,90,'+'+Math.round(owner.maxHp*0.12),'#7af0c8',20); }
        spawnParticles(pt.tx, pt.ty-30, 8, {color:pt.color, spMin:60, spMax:180, lifeMin:0.25,lifeMax:0.5,sizeMin:3,sizeMax:7,grav:120});
        pt.state='return'; pt.cd = 1.4;
      }
    } else { /* return：折返主人身边 */
      const dx=ox-pt.x, dy=oy-pt.y, d=Math.hypot(dx,dy)||1;
      pt.x += dx/d*460*dt; pt.y += dy/d*460*dt;
      pt.facing = owner.facing;
      if(d < 30) pt.state='follow';
    }
  }
}

/* ================= 篮球终结者：变球控制 + 投篮裁决 ================= */
const HOOPS_BALL_CHANCE = 0.80;      /* 1招变篮球成功率 */
const HOOPS_BALL_WINDOW = 10;        /* 变球后可投篮窗口（秒） */
const HOOPS_FAIL_PCT = 0.10;         /* 失败掉10%最大生命 */
const HOOPS_BONUS_DUR = 15;          /* 命中率加成持续秒数 */
const HOOPS_REST_HEAL = 0.20;         /* 回复20%已损失生命 */

/* ===== 投篮粉丝弹幕：投中喝彩 / 未中鼓励+吐槽混合，随机池互不重复 ===== */
const HOOPS_CHEER_LINES = [
  '好球！！！', '空心入网，漂亮！', '这球太帅了', '666666', '掌声雷动',
  '绝杀手感火热', '后仰跳投美如画', '篮板都晃了一下', '观众起立欢呼', 'MVP！MVP！',
  '稳稳命中，气氛拉满', '干净利落，满分进球', '球馆瞬间沸腾', '这手感谁顶得住',
  '全场高喊加油', '丝滑上篮一气呵成', '掌声送给这位球星', '这波操作拉满了'
];
const HOOPS_MISS_LINES = [
  '没事，下一球找回手感', '调整一下再来！', '别灰心，机会还有', '差一点，再接再厉', '加油，手感会回来的',
  '打铁王本王', '这球离谱到家了', '篮筐都躲着你', '观众都沉默了', '手感冰凉啊',
  '这把歪到姥姥家', '粉丝直摇头', '场边一片嘘声', '弹框而出，有点可惜',
  '篮球很努力，进不进另说', '角度再正一点就好了', '下次调整投篮姿势', '一球而已，别在意'
];
const HOOPS_CHEER_COLORS = ['#ffd24a', '#ff8a3d', '#ffe9a8', '#ffb35c'];
const HOOPS_MISS_COLORS  = ['#b9c6d6', '#9aa7b8', '#c8b49a', '#8fa0b3'];

function hoopsDanmakuList(){
  if(!G) return [];
  if(!G.hoopsDanmaku) G.hoopsDanmaku = [];
  return G.hoopsDanmaku;
}
/* 一次投篮弹出 5 条弹幕，从角色头顶向天空飘出屏幕外；本批 5 条不重复 */
function spawnHoopsDanmaku(p, hitAny){
  const pool = hitAny ? HOOPS_CHEER_LINES : HOOPS_MISS_LINES;
  const colors = hitAny ? HOOPS_CHEER_COLORS : HOOPS_MISS_COLORS;
  const bag = pool.slice();
  const list = hoopsDanmakuList();
  const N = 5;
  for(let i=0;i<N;i++){
    if(!bag.length) break;
    const k = Math.floor(Math.random()*bag.length);
    const text = bag.splice(k,1)[0];
    const x = Math.max(70, Math.min(VW-70, p.x + (i-2)*72 + rand(-18,18)));
    const y = p.y - 72 - i*26;
    list.push({
      text, x, y,
      vx: rand(-22,22), vy: -(120 + rand(20,50)),
      size: 20 + Math.floor(rand(0,4)),
      color: colors[Math.floor(Math.random()*colors.length)],
      t: 0, dur: 3.0
    });
  }
}
function updateHoopsDanmaku(dt){
  const list = hoopsDanmakuList();
  for(let i=list.length-1;i>=0;i--){
    const d = list[i];
    d.t += dt;
    d.x += d.vx*dt; d.y += d.vy*dt;
    d.vy *= 0.99;
    if(d.t >= d.dur || d.y < -70) list.splice(i,1);
  }
}
function drawHoopsDanmaku(){
  const list = hoopsDanmakuList();
  if(!list.length) return;
  ctx.save(); ctx.textAlign = 'center';
  for(const d of list){
    const a = clamp((1 - d.t/d.dur)*1.5, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = `bold ${d.size}px "Microsoft YaHei"`;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.72)';
    ctx.strokeText(d.text, d.x, d.y);
    ctx.fillStyle = d.color;
    ctx.fillText(d.text, d.x, d.y);
  }
  ctx.restore();
}

/* ===== 篮球场演出状态：场地切换 / 球飞回手 / 跑位投篮 ===== */
function hoopsCourt(){
  if(!G._hoopsCourt) G._hoopsCourt = { active:false, until:0, hoopX:0, hoopY:0, dir:1, ball:null, target:null, flight:null, banner:null };
  return G._hoopsCourt;
}
function hoopsOpenCourt(p, foe){
  const c = hoopsCourt();
  c.active = true;
  c.until = (G.t||0) + HOOPS_BALL_WINDOW + 2;
  /* 篮筐跟随角色朝向：朝右摆右端线、朝左摆左端线；筐架固定在端线中段偏上（不贴场地底部） */
  const dir = (p.facing >= 0) ? 1 : -1;
  c.dir = dir;
  c.hoopX = dir > 0 ? VW - 70 : 70;
  c.hoopY = 501;
  const src = foe || hoopsBallFoes()[0];
  if(src){
    c.ball = { sx:src.x, sy:src.y-40, t:0, dur:0.55, state:'fly' };
    c.target = src;
  }
  if(p) p.hoopsBallInHand = true;
}
function hoopsCloseCourt(){
  const c = hoopsCourt();
  c.active=false; c.ball=null; c.target=null; c.flight=null;
  if(G.player) G.player.hoopsBallInHand=false;
}
/* 恢复人形时解除篮球终结者施加在敌人身上的全部控制（定身/束缚/回蓝锁/标记），使其立即自由移动、放技能 */
function hoopsFreeFoe(e){
  e.ballUntil = 0;
  e.rootT = 0;
  e.restUntil = 0;
  if(e.bindUntil) e.bindUntil = 0;
  e.statusMark = null;
}
function updateHoopsCourt(dt){
  if(!G) return;
  updateHoopsDanmaku(dt);
  const c = hoopsCourt();
  /* ★v212 篮板上方战报：固定停留 3 秒（中/不中 + 实际扣除的敌方总生命百分比） */
  if(c.banner){
    c.banner.t = (c.banner.t||0) + dt;
    if(c.banner.t >= 3.0) c.banner = null;
  }
  if(c.ball && c.ball.state==='fly'){
    c.ball.t += dt;
    if(c.ball.t >= c.ball.dur){ c.ball.state='held'; c.ball.t=0; }
  }
  if(c.flight){
    const f = c.flight;
    if(f.state==='fly'){
      f.t += dt;
      if(f.t >= f.dur){
        if(f.hit){ f.state='in'; f.t=0; }
        else{
          /* ★v212 投篮未中：球砸到篮筐前缘弹出（原来未中也画成进筐，玩家看着进了却没掉血） */
          f.state='rim'; f.t=0;
          addEffect('hitRing', f.hx, f.hy, 0.28, { color:'#ffb35c', r:34 });
          spawnText(f.hx, f.hy-34, 130, '当! 打铁', '#ffb35c', 20);
          playSound('impact');
        }
      }
    } else if(f.state==='rim'){
      f.t += dt;
      if(f.t >= 0.28){ f.state='out'; f.t=0; }
    } else if(f.state==='in'){
      f.t += dt;
      if(f.t >= 0.4){
        /* 入筐落地后才恢复敌方人形：投篮飞行与入网期间敌人仍保持球形态、无法动弹 */
        for(const e of hoopsFoes()){ if(e.ballUntil) hoopsFreeFoe(e); }
        c.flight = null;
      }
    } else if(f.state==='out'){
      f.t += dt;
      if(f.t >= 0.55){
        /* 弹出落地同样恢复人形，避免敌人卡在球形态 */
        for(const e of hoopsFoes()){ if(e.ballUntil) hoopsFreeFoe(e); }
        c.flight = null;
      }
    }
  }
  if(c.active && (G.t||0) >= c.until){
    for(const e of hoopsFoes()){ if(e.ballUntil) hoopsFreeFoe(e); }
    hoopsCloseCourt();
  }
}
/* 飞回手上的篮球当前位置（飞途中走抛物线，到位后贴在手上） */
function hoopsBallHandPos(p){
  const c = hoopsCourt();
  if(!c.ball) return null;
  if(c.ball.state==='held') return { x:p.x, y:p.y-78 };
  const t = Math.min(1, c.ball.t/c.ball.dur);
  const tx=p.x, ty=p.y-78;
  return { x:c.ball.sx+(tx-c.ball.sx)*t, y:c.ball.sy+(ty-c.ball.sy)*t - Math.sin(t*Math.PI)*70 };
}

function hoopsFighterId(f){
  if(!f || f.weaponIdx === undefined) return null;
  const w = WEAPONS[f.weaponIdx]; return w ? w.id : null;
}
/* 存活判定：兼容 PVE 怪物(alive 字段) 与 PVP 玩家(dead 字段，无 alive) */
function hoopsIsAlive(e){
  if(!e) return false;
  if(e.alive === false) return false;
  if(e.dead) return false;
  return true;
}
function hoopsFoes(){
  const out = [];
  if(G.isPvp){
    const t = (G.player && hoopsFighterId(G.player) === 'hoops') ? G.player2 : G.player;
    if(hoopsIsAlive(t)) out.push(t);
  } else {
    for(const e of G.enemies){ if(hoopsIsAlive(e)) out.push(e); }
  }
  return out;
}
function hoopsBallFoes(){
  const now = G.t || 0;
  return hoopsFoes().filter(e => hoopsIsAlive(e) && e.ballUntil && now < e.ballUntil);
}
function hoopsHasBallTarget(){ return hoopsBallFoes().length > 0; }
function hoopsAddBonus(p, v){
  p.hoopsShotBonus = Math.min(0.30, (p.hoopsShotBonus || 0) + v);
  p.hoopsBonusUntil = (G.t || 0) + HOOPS_BONUS_DUR;
}
function hoopsCurBonus(p){
  if(!p.hoopsBonusUntil || (G.t || 0) >= p.hoopsBonusUntil) return 0;
  return p.hoopsShotBonus || 0;
}
/* 装备品质/强化/增幅折算投篮命中率加成（封顶+15%），越珍贵装备越容易命中 */
function hoopsEquipBonus(p){
  const eq = p && p.equipment; if(!eq) return 0;
  let gradeMul = 1, enh = 0, amp = 0;
  const slots = (typeof EQUIP_SLOTS !== 'undefined') ? EQUIP_SLOTS : Object.keys(eq);
  for(let i = 0; i < slots.length; i++){
    const it = eq[slots[i]]; if(!it) continue;
    gradeMul = Math.max(gradeMul, it.gradeMul || 1);
    enh += Math.min(20, it.enhance || 0);
    amp += Math.min(15, it.amplify || 0);
  }
  const raw = (gradeMul - 1) * 14 + enh * 0.5 + amp * 0.7;
  return Math.min(0.15, raw * 0.0012);
}
/* 1技能成功后解锁 2/3/5/6 */
function hoopsUnlockFollowups(p){
  if(!p.skillsUnlocked) p.skillsUnlocked = [true,false,false,true,false,false];
  p.skillsUnlocked[1] = true; p.skillsUnlocked[2] = true;
  p.skillsUnlocked[4] = true; p.skillsUnlocked[5] = true;
}

/* 1招：蓄力变篮球（3秒霸体站桩，期间10%伤害减免，动作锁定不可被打断） */
function castHoopsBall(){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  playSound('skillCast');
  const CAST_DUR = 3.0;
  /* 站桩3秒 + 霸体：不被敌方控制/击飞/击退打断，但不无敌，仍会受到伤害（含10%减伤） */
  p.rootT = Math.max(p.rootT || 0, CAST_DUR);
  p.armorT = Math.max(p.armorT || 0, CAST_DUR);
  p.castReduceUntil = (G.t || 0) + CAST_DUR;   /* 施法期间伤害减免10% */
  skCastPose(p, CAST_DUR, '蓄 力 变 球', '#ff8a3d', 34);
  /* 地面篮球场光圈 + 橙色蓄力光柱 */
  addEffect('groundFire', p.x, p.y, CAST_DUR, { color:'#ff8a3d', r:150 });
  addEffect('skyPillar', p.x, p.y, CAST_DUR, { color:'#ffc078', r:90 });
  /* 蓄力进度粒子 */
  for(let i = 0; i < 5; i++){
    skAt(i * 900, ()=>{
      if(!p || p.dead) return;
      spawnParticles(p.x + rand(-60,60), p.y - rand(40,120), 3,
        { color:'#ffc078', spMin:30, spMax:120, grav:120, lifeMin:0.3, lifeMax:0.6, sizeMin:3, sizeMax:7 });
    });
  }
  skAt(CAST_DUR * 1000, ()=>{
    if(!p || p.dead) return;
    const now = G.t || 0;
    const foes = hoopsFoes();   /* 蓄力结束时重新取敌，避免旧快照漏掉刷新/存活敌人 */
    /* 刷图(PVE)：小怪与 Boss 必定变球；PVP 保留 80% 概率判定 */
    const success = G.isPvp ? (Math.random() < HOOPS_BALL_CHANCE) : true;
    if(success){
      for(const e of foes){
        if(!hoopsIsAlive(e)) continue;
        e.ballUntil = now + HOOPS_BALL_WINDOW;
        e.rootT = Math.max(e.rootT || 0, abnDur(HOOPS_BALL_WINDOW));
      }
      hoopsUnlockFollowups(p);
      hoopsOpenCourt(p, foes[0]);
      addEffect('explosion', p.x, p.y - 30, 0.6, { color:'#ff8a3d', r:110 });
      spawnText(p.x, p.y - 200, 150, '全场变球！10秒内投篮（不扣血）', '#ffd24a', 24);
      for(const e of foes){
        if(!hoopsIsAlive(e)) continue;
        spawnParticles(e.x, e.y - 40, 8, { color:'#ff8a3d', shape:'hoopball',
          spMin:60, spMax:180, lifeMin:0.3, lifeMax:0.6, sizeMin:6, sizeMax:11, grav:80, essential:true });
      }
    } else {
      /* 失败：全体掉10%最大生命（真实伤害） */
      for(const e of foes){
        if(!hoopsIsAlive(e)) continue;
        const maxHp = e.maxHp || e.hp || 1;
        const dmg = Math.max(1, Math.round(maxHp * HOOPS_FAIL_PCT));
        meleeAoe(p, e.x, e.y, 9999, dmg, { kb:200, ignoreDef:true, noCrit:true, hoopsBurst:true });
        spawnParticles(e.x, e.y - 40, 6, { color:'#c86a3a', spMin:60, spMax:160, lifeMin:0.25, lifeMax:0.5, sizeMin:4, sizeMax:8 });
      }
      spawnText(p.x, p.y - 200, 150, '施法失败！全体损失10%生命', '#ff8a7a', 22);
    }
  });
}

/* 2招：能量饮料（命中率+5%） */
function castHoopsDrink(){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  playSound('skillCast');
  skCastPose(p, 0.8, '能量饮料', '#7ad6ff', 30);
  hoopsAddBonus(p, 0.05);
  skAt(200, ()=>{
    spawnParticles(p.x, p.y - 80, 10, { color:'#7ad6ff', spMin:30, spMax:110, lifeMin:0.3, lifeMax:0.6, sizeMin:3, sizeMax:7 });
    spawnText(p.x, p.y - 170, 120, '命中率 +5%', '#7ad6ff', 22);
  });
}

/* 3招：传球分身（命中率+8%） */
function castHoopsPass(){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  playSound('skillCast');
  skCastPose(p, 1.0, '传球配合', '#ffd24a', 30);
  hoopsAddBonus(p, 0.08);
  /* 身侧虚影分身 */
  const fx = p.x - p.facing * 90, fy = p.y;
  addEffect('afterImage', fx, fy, 1.0, { color:'#ffd24a', facing:-p.facing });
  /* 篮球弧线往返：本体→分身→本体 */
  const ox = p.x, oy = p.y - 70;
  skAt(150, ()=>{
    for(let i = 1; i <= 5; i++){
      const t = i / 5;
      const bx = ox + (fx - ox) * t;
      const by = oy + (fy - oy) * t - Math.sin(t * Math.PI) * 60;
      skAt(i * 70, ()=> addEffect('hitRing', bx, by, 0.18, { color:'#ff8a3d', r:14 }));
    }
  });
  skAt(650, ()=>{
    for(let i = 1; i <= 5; i++){
      const t = i / 5;
      const bx = fx + (ox - fx) * t;
      const by = fy + (oy - fy) * t - Math.sin(t * Math.PI) * 60;
      skAt(i * 70, ()=> addEffect('hitRing', bx, by, 0.18, { color:'#ff8a3d', r:14 }));
    }
    spawnText(p.x, p.y - 170, 120, '命中率 +8%', '#ffd24a', 22);
  });
}

/* 4招：中场休息（角色自己吃鸡腿回血；不控制敌人，回复20%已损失生命） */
function castHoopsRest(){
  const p = currentSkillCaster || G.player;
  if(!p){ return; }
  playSound('skillCast');
  skCastPose(p, 1.5, '中场休息', '#7af0c8', 30);
  /* ★ 自己吃鸡腿：干净抠图鸡腿悬在手中篮球正上方（不被篮球圆盘盖住、不遮身体），尺寸略小于手中篮球，原地咀嚼浮动，不飞向敌人 */
  addEffect('hoopsSnack', p.x + (p.facing||1)*4, p.y - 134, 1.5, {
    owner:p, facing:(p.facing||1), size:26
  });
  /* 自身回复20%已损失生命（不再定身/锁回蓝敌人，敌人保持自由行动） */
  const lost = p.maxHp - p.hp;
  const heal = Math.max(1, Math.round(lost * HOOPS_REST_HEAL));
  pvpHeal(p, heal);
  skAt(200, ()=>{
    spawnText(p.x, p.y - 170, 130, '+' + heal + ' 休整', '#7af0c8', 22);
    spawnParticles(p.x, p.y - 60, 10, { color:'#7af0c8', spMin:20, spMax:90, lifeMin:0.3, lifeMax:0.6, sizeMin:3, sizeMax:7 });
  });
}

/* 跑位到投篮线：两分线近筐（右中），三分线远筐（左中） */
function hoopsSetupRun(p, kind){
  const c = hoopsCourt();
  const dir = c.dir || 1;
  /* 跑位线随筐侧镜像：两分近筐、三分远筐 */
  let near = VW*0.62, far = VW*0.36;
  if(dir < 0){ near = VW*0.38; far = VW*0.64; }
  const lineX = kind==='two' ? near : far;
  p.hoopsRunTo = { x:lineX, arrived:false };
  skAt(520, ()=>{ if(p && !p.dead) hoopsReleaseShot(p, kind); });
}

/* 出手投篮：球离手弧飞向篮筐，再裁决命中/未中百分比真实伤害（Boss 折1/3） */
function hoopsResultText(x, y, text, color, size){
  if(G.texts.length > 36) G.texts.shift();
  G.texts.push({ x:x+rand(-16,16), y, h:0, text, color:color||'#fff', size:size||22, t:0, dur:3.0, vx:rand(-30,30), vy:-80 });
}
function hoopsReleaseShot(p, kind){
  const c = hoopsCourt();
  const targets = hoopsBallFoes();
  /* ★v212 投篮伤害口径统一：命中/未中固定按目标最大生命百分比结算
     两分：命中 1/2、未中 1/4；三分：命中 2/3、未中 1/3。
     刷图小怪不论命中与否直接秒杀（frac=1），Boss 与练习/PVP 对手走同一套比例。 */
  const cfg = kind==='two'
    ? { base:0.50, hit:0.50, miss:0.25, label:'两分球', color:'#ff8a3d' }
    : { base:1/3,  hit:2/3,  miss:1/3,  label:'三分球', color:'#ffd24a' };
  if(!targets.length){ p.hoopsBallInHand=false; return; }
  const bonus = hoopsCurBonus(p) + hoopsEquipBonus(p);
  const rate = Math.min(0.85, Math.max(0, cfg.base + bonus));
  const pve = !G.isPvp;
  /* 球离手 → 飞行球实体沿抛物线弧飞向篮筐（篮球素材图逐帧绘制）；手上持球一并移除 */
  c.ball = null;
  const results = targets.map(e=>{
    const maxHp=e.maxHp||e.hp||1;
    const isBoss=(e.def&&e.def.boss)||e.isBoss||e.boss;
    const hit=Math.random()<rate;
    /* 刷图小怪：5/6 技能无论命中与否直接秒杀；Boss 与 PVP/练习对手按百分比结算 */
    let frac;
    if(!isBoss && pve){ frac = 1; }
    else { frac = hit?cfg.hit:cfg.miss; }
    const dmg=Math.max(1, Math.round(maxHp*frac));
    return { e, hit, dmg, pct:Math.round(frac*1000)/10 };
  });
  const hitAny = results.some(r=>r.hit);
  /* ★v212 飞行球带上命中结果：投进=入筐（in），打铁=砸筐弹出（rim→out），视觉与伤害完全一致 */
  c.flight = { sx:p.x, sy:p.y-78, hx:c.hoopX, hy:c.hoopY, t:0, dur:0.5, state:'fly', hit:hitAny, dir:c.dir||1 };
  /* ★v212 结算统一落在「球到筐」那一帧（0.5s）：伤害、结果飘字、粉丝弹幕、欢呼/嘘声音效同一时刻触发。
     弹幕严格跟真实命中判定走——进了才发喝彩弹幕，打铁只发未中弹幕，避免"看着进了/弹幕夸好球却没掉血"。 */
  skAt(500, ()=>{
    for(const r of results){
      const e = r.e, hit = r.hit;
      /* ★v212 noInvuln：投篮命中不能被 0.3 秒受击无敌帧吞掉，否则会出现"看着进了却没掉血" */
      meleeAoe(p,e.x,e.y,9999,r.dmg,{kb:260,ignoreDef:true,ignoreBlock:true,noCrit:true,noInvuln:true,hoopsBurst:true});
      /* 人形恢复由 updateHoopsCourt 在球入筐/弹出落地后统一处理，此处不提前清 ballUntil */
      addEffect('explosion', e.x, e.y-30, 0.5, { color:hit?'#ffd24a':'#c86a3a', r:80 });
      spawnParticles(e.x,e.y-40, hit?12:7, { color:hit?'#ffd24a':'#c86a3a', shape:'hoopball',
        spMin:70, spMax:200, lifeMin:0.25, lifeMax:0.5, sizeMin:5, sizeMax:10, grav:80, essential:true });
    }
    /* 结果飘字：一条「空心入网 / 打铁不中」+ 实际扣血比例，伤害是否生效一眼可验 */
    const pctTxt = results.map(r=>'生命-'+r.pct+'%').join(' ');
    hoopsResultText(p.x, p.y-150, hitAny?('空心入网! '+pctTxt):('打铁不中! '+pctTxt), hitAny?'#ffd24a':'#ff8a7a', 22);
    /* ★v212 篮板正上方战报条：命中/未中 +「按敌方总生命百分比」的实际扣血，停留 3 秒 */
    const uniq = [];
    for(const r of results){ const k=r.pct+'%'; if(uniq.indexOf(k)<0) uniq.push(k); }
    c.banner = {
      hit: hitAny,
      title: hitAny ? '投进! 命中' : '没进! 打铁',
      sub: '敌方总生命 -' + uniq.join(' / -'),
      color: hitAny ? '#ffd24a' : '#ff8a7a',
      t: 0
    };
    /* 粉丝弹幕：投中喝彩 / 未中鼓励+吐槽，一次 5 条向天空飘出屏幕外 */
    spawnHoopsDanmaku(p, hitAny);
    /* 欢呼 / 嘘声音效 */
    playSound(hitAny ? 'hoopsCheer' : 'hoopsMiss');
    p.hoopsBallInHand = false;
  });
}

/* 5招：两分投篮（命中1/2，未中1/4；基础命中率1/2） */
function castHoopsTwo(){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  playSound('skillCast');
  skCastPose(p, 1.2, '两分投篮', '#ff8a3d', 30);
  hoopsSetupRun(p, 'two');
}

/* 6招：三分投篮（命中2/3，未中1/3；基础命中率1/3） */
function castHoopsThree(){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  playSound('skillCast');
  skCastPose(p, 1.2, '三分投篮', '#ffd24a', 30);
  hoopsSetupRun(p, 'three');
}
