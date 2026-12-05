/* ===== 掉落系统 ===== */
/* ★ v78 掉率收敛：粉色以上不再靠 BOSS 保底泛滥，全部按概率掉落。
   - 小怪 3% 出装，精英 14%，BOSS 固定 1 件（秘境 2 件），且不再有紫/粉保底。
   - 品阶概率统一由 generateEquipment 的 rates 控制，难度/秘境只做小幅加权。 */
const DROP_TABLE = {
  normal: { equipRate:0.03, propRate:0.10, materialRate:0.15, gold: 10 },
  elite: { equipRate:0.14, propRate:0.50, materialRate:0.60, gold: 50 },
  boss: { equipRate:1.0, propRate:1.0, materialRate:1.0, gold: 200 }
};

/* ============================================================
   ★★ v78 史诗 / 传说「每件装备全服限量」
   —— 服务端表 wujinxiake_epic_limits（SQL 见 sql/wujinxiake_epic_limits.sql）
      · mythic 史诗：每件全服 1 件
      · legend 传说：每件全服 3 件
   表或 RPC 不可用时自动降级为「本机限量」，不影响游戏流程。
   ============================================================ */
const EPIC_LIMIT_CAP = { mythic:1, legend:3 };
const EPIC_LIMITS = { counts:{}, loaded:false, localKey:'wjx_epic_claims_v1' };
function epicEqKey(eq){
  return [eq && eq.tier, eq && eq.slot, eq && eq.name].join('|');
}
function epicCapOf(tier){ return EPIC_LIMIT_CAP[tier] || 0; }
function epicLoadLocal(){
  try{
    const raw = localStorage.getItem(EPIC_LIMITS.localKey) || '{}';
    const d = JSON.parse(raw);
    if(d && typeof d === 'object') EPIC_LIMITS.counts = d;
  }catch(e){ EPIC_LIMITS.counts = {}; }
}
function epicSaveLocal(key){
  try{ localStorage.setItem(EPIC_LIMITS.localKey, JSON.stringify(EPIC_LIMITS.counts)); }catch(e){}
}
function initEpicLimits(){
  epicLoadLocal();
  try{
    if(window.SB && window.AUTH && window.AUTH.loggedIn){
      window.SB.from('wujinxiake_epic_limits').select('eq_key,cnt').then(function(res){
        if(res && res.data){
          for(let i = 0; i < res.data.length; i++){
            const row = res.data[i];
            if(row && row.eq_key) EPIC_LIMITS.counts[row.eq_key] = Math.max(EPIC_LIMITS.counts[row.eq_key] || 0, row.cnt || 0);
          }
        }
        EPIC_LIMITS.loaded = true;
      }).catch(function(){});
    }
  }catch(e){}
}
function epicClaim(key, cap){
  EPIC_LIMITS.counts[key] = (EPIC_LIMITS.counts[key] || 0) + 1;
  epicSaveLocal(key);
  try{
    if(window.SB && window.AUTH && window.AUTH.loggedIn && typeof window.SB.rpc === 'function'){
      window.SB.rpc('wjx_claim_epic', { p_key:key, p_cap:cap }).then(function(res){
        /* RPC 成功会把服务端最新计数回写，避免多端竞态。
           ★ 修复：PostgREST 对 `returns table(cnt integer)` 返回数组 [{cnt:n}]，
           不是对象；两种格式都兼容，否则多端计数永远回写不上来。 */
        const rows = res && res.data;
        const cnt = Array.isArray(rows) ? (rows[0] && rows[0].cnt) : (rows && rows.cnt);
        if(typeof cnt === 'number'){
          EPIC_LIMITS.counts[key] = Math.max(EPIC_LIMITS.counts[key] || 0, cnt);
          epicSaveLocal(key);
        }
      }).catch(function(){});
    }
  }catch(e){}
}
/* 对一件已生成的装备做限量闸门；超额则降级为「神器」而不是凭空消失 */
function enforceEpicLimit(eq, ladderIdx){
  if(!eq) return eq;
  const cap = epicCapOf(eq.tier);
  if(!cap) return eq;
  const key = epicEqKey(eq);
  if((EPIC_LIMITS.counts[key] || 0) < cap){
    epicClaim(key, cap);
    return eq;
  }
  const lv = (ladderIdx !== undefined && ladderIdx !== null) ? ladderIdx : Math.max(0, Math.min(6, eq.level || 0));
  const down = generateEquipment(eq.slot, lv, 0, 3, 0);
  down.level = eq.level;
  down.grade = eq.grade; down.gradeMul = eq.gradeMul;
  if(typeof rollEquipDnf === 'function') rollEquipDnf(down);
  return down;
}

/* ============================================================
   ★ 药水（2026-10-23 改）：删掉「永久加属性的属性丹」，
     改为模仿 DNF 的分级回血瓶 / 回蓝瓶：
       · 按等级分 6 档，等级越高掉落的档越高
       · 恢复量是「最大生命的百分比」，等级越高档位回复越多
       · 同类药水有使用冷却（战斗里不能无限灌）
   ============================================================ */
const POTION_GRADES = [
  { g:1, name:'新手', minLv:1,  maxLv:9,  hp:0.15, mp:0.20, color:'#9fd7ff' },
  { g:2, name:'下级', minLv:10, maxLv:19, hp:0.20, mp:0.25, color:'#5ee08a' },
  { g:3, name:'中级', minLv:20, maxLv:29, hp:0.25, mp:0.30, color:'#5aa9ff' },
  { g:4, name:'上级', minLv:30, maxLv:39, hp:0.30, mp:0.35, color:'#b57bff' },
  { g:5, name:'特级', minLv:40, maxLv:49, hp:0.35, mp:0.40, color:'#ff9f43' },
  { g:6, name:'大师', minLv:50, maxLv:999,hp:0.40, mp:0.45, color:'#ffd166' }
];
const POTION_CD = 10;            /* 同类药水冷却（秒） */
const POTION_MAX_STACK = 200;

/* id 规则：hp3 = 中级回血瓶，mp5 = 特级回蓝瓶 */
function potionId(kind, g){ return kind + g; }
function potionGradeOf(id){
  const g = parseInt(String(id || '').replace(/^(hp|mp)/, ''), 10);
  return (g >= 1 && g <= 6) ? g : 1;
}
function potionKindOf(id){ return String(id || '').indexOf('mp') === 0 ? 'mp' : 'hp'; }
function potionGradeInfo(g){ return POTION_GRADES[Math.max(0, Math.min(5, (g | 0) - 1))]; }
function potionMeta(id){
  const g = potionGradeOf(id), k = potionKindOf(id), gi = potionGradeInfo(g);
  return {
    id: id, kind: k, grade: g,
    name: gi.name + (k === 'hp' ? '生命药水' : '法力药水'),
    short: gi.name + (k === 'hp' ? '血瓶' : '蓝瓶'),
    color: k === 'hp' ? '#ff5f6d' : gi.color,
    pct: k === 'hp' ? gi.hp : gi.mp,
    desc: '立刻回复' + Math.round((k === 'hp' ? gi.hp : gi.mp) * 100) + '% 的' + (k === 'hp' ? '生命' : '法力')
  };
}
/* 按等级挑一档（向下取整，偶尔跳一档高等级的） */
function potionGradeForLevel(lv){
  let g = 1;
  for(let i = 0; i < POTION_GRADES.length; i++){
    if(lv >= POTION_GRADES[i].minLv) g = POTION_GRADES[i].g;
  }
  if(Math.random() < 0.12 && g < 6) g += 1;    /* 偶尔掉高一档 */
  return g;
}
function rollPotion(levelIdx){
  const g = potionGradeForLevel(levelIdx || 1);
  const kind = Math.random() < 0.58 ? 'hp' : 'mp';   /* 血瓶稍多一点 */
  return potionMeta(potionId(kind, g));
}
/* 兼容旧代码：DROP_PROPS 不再用于掉落（属性丹已删除），保留空数组防报错 */
const DROP_PROPS = [];

const DROP_MATERIALS = [
  { id:'enhance_stone_low', name:'下级强化石', desc:'用于+1~+7强化', tier:'low' },
  { id:'enhance_stone_mid', name:'中级强化石', desc:'用于+8~+12强化', tier:'mid' },
  { id:'enhance_stone_high', name:'高级强化石', desc:'用于+13~+15强化', tier:'high' },
  { id:'chaos_stone', name:'混沌魔石', desc:'用于洗练装备随机词条', tier:'chaos' }
];

/* 增幅石：分解装备获得，用于增幅系统 */
const AMPLIFY_STONES = {
  common:  { id:'amplify_stone_common',  name:'普通增幅石', color:'#ffffff', tier:0 },
  advanced:{ id:'amplify_stone_advanced', name:'高级增幅石', color:'#3498db', tier:1 },
  rare:    { id:'amplify_stone_rare',     name:'稀有增幅石', color:'#9b59b6', tier:2 },
  epic:    { id:'amplify_stone_epic',     name:'神器增幅石', color:'#e91e63', tier:3 },
  legend:  { id:'amplify_stone_legend',   name:'传说增幅石', color:'#e67e22', tier:4 },
  mythic:  { id:'amplify_stone_mythic',   name:'史诗增幅石', color:'#ff3030', tier:5 }
};

/* ============================================================
   ★ 稀有掉落公告（传说 / 史诗）
   —— DNF 里爆粉爆史诗会给一条全屏提示，这里做同样的仪式感
   ============================================================ */
const TIER_ORDER = ['common','advanced','rare','epic','legend','mythic'];
let dropAnnounce = null;

function announceDrop(eq){
  if(!eq || !G || G.isPvp) return;
  const r = TIER_ORDER.indexOf(eq.tier);
  if(r < 4) return;
  if(dropAnnounce && dropAnnounce.t < 1.0) return;   /* 防同帧连刷 */
  dropAnnounce = { eq: eq, t: 0, dur: 3.6 };
}
function updateDropAnnounce(dt){
  if(!dropAnnounce) return;
  dropAnnounce.t += dt;
  if(dropAnnounce.t >= dropAnnounce.dur) dropAnnounce = null;
}
function drawDropAnnounce(){
  if(!dropAnnounce || !dropAnnounce.eq) return;
  const eq = dropAnnounce.eq;
  const T = dropAnnounce;
  const col = eq.tierColor || '#ffd166';
  const a = T.t < 0.28 ? T.t / 0.28
          : (T.t > T.dur - 0.55 ? Math.max(0, (T.dur - T.t) / 0.55) : 1);
  const pop = T.t < 0.34 ? (0.82 + 0.18 * (T.t / 0.34)) : 1;
  const cx = VW / 2, cy = VH * 0.30;
  ctx.save();
  /* ★ 公告登场瞬间：全屏品阶色闪光（仪式感拉满） */
  if(T.t < 0.45){
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = hexA(col, 0.30 * (1 - T.t / 0.45));
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }
  ctx.globalAlpha = a;
  ctx.translate(cx, cy);
  ctx.scale(pop, pop);
  /* 横向展开的光带 */
  const W = 560, H = 78;
  const lg = ctx.createLinearGradient(-W/2, 0, W/2, 0);
  lg.addColorStop(0, hexA(col, 0));
  lg.addColorStop(0.18, hexA(col, 0.22));
  lg.addColorStop(0.5, hexA(col, 0.34));
  lg.addColorStop(0.82, hexA(col, 0.22));
  lg.addColorStop(1, hexA(col, 0));
  ctx.fillStyle = lg;
  ctx.fillRect(-W/2, -H/2, W, H);
  /* 上下亮线 */
  for(const yy of [-H/2, H/2 - 1.5]){
    const ln = ctx.createLinearGradient(-W/2, 0, W/2, 0);
    ln.addColorStop(0, hexA(col, 0));
    ln.addColorStop(0.5, hexA(col, 0.95));
    ln.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = ln;
    ctx.fillRect(-W/2, yy, W, 1.5);
  }
  /* 流光扫过 */
  const sweep = ((T.t * 1.1) % 1) * W - W/2;
  const sw = ctx.createLinearGradient(sweep - 70, 0, sweep + 70, 0);
  sw.addColorStop(0, 'rgba(255,255,255,0)');
  sw.addColorStop(0.5, 'rgba(255,255,255,0.28)');
  sw.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sw;
  ctx.fillRect(-W/2, -H/2, W, H);
  /* 文案 */
  ctx.textAlign = 'center';
  ctx.font = 'bold 12px "Microsoft YaHei"';
  ctx.fillStyle = hexA(col, 0.92);
  ctx.fillText(eq.tier === 'mythic' ? '史 诗 装 备' : '传 说 装 备', 0, -16);
  ctx.font = 'bold 24px "Microsoft YaHei"';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  const nm = (eq.enhance > 0 ? '+' + eq.enhance + ' ' : '') + eq.name;
  ctx.strokeText(nm, 0, 13);
  ctx.fillStyle = '#fff';
  ctx.fillText(nm, 0, 13);
  /* 部位 / 等级 / 套装 */
  ctx.font = '12px "Microsoft YaHei"';
  ctx.fillStyle = hexA(col, 0.9);
  const sub = (SLOT_NAMES[eq.slot] || '') + ' · Lv.' + eq.level + (eq.setId ? '　【' + eq.setName + '】' : '');
  ctx.fillText(sub, 0, 33);
  ctx.restore();
}

/* 敌怪掉落 */
function rollEnemyDrops(enemy, levelIdx){
  const isBoss = enemy.def.boss;
  const isElite = enemy.def.elite || false;
  const dropType = isBoss ? 'boss' : (isElite ? 'elite' : 'normal');
  const drops = [];
  const table = DROP_TABLE[dropType];

  // 根据难度调整掉率（G.difficulty: normal=1, hard=2, hell=3）
  const diffMul = G && G.difficulty ? G.difficulty : 1;
  const diffBonus = diffMul - 1; // 普通=0, 困难=1, 地狱=2

  // ★ 秘境模式掉率加成
  const lvlConfig = G ? getLevelConfig(G.levelIdx || 0) : null;
  const abyssBonus = (lvlConfig && lvlConfig.isAbyss) ? (lvlConfig.abyssDropBonus || 2) : 0;
  const dLv = dropLevelIdx(levelIdx);

  /* ★ 金币：BOSS 才是大头（以前 boss 只给 200+5*关，收益还不如几只小怪） */
  const goldBase = isBoss ? (900 + levelIdx * 40) : (table.gold + Math.round(levelIdx * 5));
  const goldAmt = Math.round(goldBase * diffMul * (isBoss ? (1 + abyssBonus * 0.4) : 1));
  drops.push({ type:'gold', amount: goldAmt });

  /* ★ v78 装备掉落：取消 BOSS 3~5 件与紫/粉保底。
       数量按怪种拉开（小怪 3% / 精英 14% / BOSS 1 件 / 秘境 BOSS 2 件），
       品阶完全交给概率表；难度与秘境只给 1 档以内的加权。 */
  let eqCount = 0, tierBonus = diffBonus, minTier = 0, minGrade = 0;
  if(isBoss){
    eqCount = 1 + (abyssBonus ? 1 : 0);
    tierBonus = diffBonus + (abyssBonus ? 1 : 0);
    minTier  = 0;                       /* ★ 不再有紫色/粉色保底 */
    minGrade = 2;                       /* 品级至少中级 */
  } else if(isElite){
    eqCount = Math.random() < table.equipRate ? 1 : 0;
    tierBonus = diffBonus;
    minGrade = 1;
  } else {
    eqCount = Math.random() < Math.min(1.0, table.equipRate) ? 1 : 0;
    tierBonus = diffBonus;              /* ★ 小怪不吃秘境品阶加成 */
  }
  for(let i = 0; i < eqCount; i++){
    const slot = EQUIP_SLOTS[Math.floor(Math.random() * EQUIP_SLOTS.length)];
    let _dropEq = generateEquipment(slot, dLv, tierBonus, minTier, minGrade);
    _dropEq = enforceEpicLimit(_dropEq, dLv);   /* ★ 全服限量闸门 */
    drops.push({ type:'equip', equip: _dropEq });
    announceDrop(_dropEq);              /* ★ 传说 / 史诗全屏公告 */
  }

  /* ★ 飞行道具：BOSS 概率大幅提高（秘境 boss 基本必掉） */
  if(window.MOUNT){
    const _mo = MOUNT.rollDrop(dLv, {
      isBoss: isBoss, isElite: isElite, abyss: !!(lvlConfig && lvlConfig.isAbyss),
      rateMul: isBoss ? (3 + abyssBonus) : 1
    });
    if(_mo){ _mo = enforceEpicLimit(_mo, dLv); drops.push({ type:'equip', equip: _mo }); announceDrop(_mo); }
  }

  /* ★ 药水：BOSS 一次给足 */
  const potCount = isBoss ? (5 + Math.floor(Math.random()*4) + diffBonus * 2)
                 : (Math.random() < table.propRate ? 1 : 0);
  for(let i = 0; i < potCount; i++){
    drops.push({ type:'prop', prop: { id: rollPotion(dLv).id } });
  }

  // 强化材料掉落（只从三种强化石里抽）
  const matCount = isBoss ? (12 + Math.floor(Math.random()*8) + diffBonus * 4)
                 : (Math.random() < table.materialRate ? 1 : 0);
  for(let i = 0; i < matCount; i++){
    const mat = DROP_MATERIALS[Math.floor(Math.random() * 3)];
    drops.push({ type:'material', material: mat });
  }
  /* ★ 混沌魔石：BOSS 一次掉 2~4 个，小怪小概率 */
  const chaosN = isBoss ? (2 + Math.floor(Math.random()*3) + Math.floor(diffBonus/2))
               : (Math.random() < 0.09 + diffBonus * 0.05 ? 1 : 0);
  for(let i = 0; i < chaosN; i++){
    drops.push({ type:'material', material:{ id:'chaos_stone', name:'混沌魔石', desc:'用于洗练装备随机词条' } });
  }
  /* ★ v44 调整箱：BOSS 25% 掉 1 个（另一条主要来源是分解装备） */
  if(isBoss && Math.random() < 0.25 + diffBonus * 0.05){
    drops.push({ type:'material', material:{ id:'adjust_box', name:'调整箱', desc:'随机重掷装备品级' } });
  }

  return drops;
}

/* 登录后拉取全服限量计数（未登录则保持本机限量） */
initEpicLimits();

