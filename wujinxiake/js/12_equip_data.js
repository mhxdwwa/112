/* ===== 装备系统（参考DNF） ===== */
/* ★ 品阶色板 v41 重排：相邻档色相拉开 40°~60°，同时按档位递增
   「描边粗细 / 描边不透明度 / 外发光半径」，做到不靠颜色也能读出高低。
   旧色板的问题：稀有 #9b59b6 与神器 #e91e63 色相只差 22°；传说用纯红与神器同族；
   史诗金与普通白在暗底上亮度接近，五档糊成一片。            */
const EQUIP_TIERS = [
  { id:'common',   name:'普通', color:'#C7D2DE', glow:0,  ring:1.0, alpha:0.30, baseMul:1.0, extraStats:0, dropRate:0.60 },
  { id:'advanced', name:'高级', color:'#2E9BFF', glow:0,  ring:1.0, alpha:0.45, baseMul:1.3, extraStats:1, dropRate:0.25 },
  { id:'rare',     name:'稀有', color:'#8B5CF6', glow:6,  ring:1.5, alpha:0.62, baseMul:1.7, extraStats:2, dropRate:0.10 },
  { id:'epic',     name:'神器', color:'#FF3D9A', glow:10, ring:1.5, alpha:0.72, baseMul:2.2, extraStats:3, dropRate:0.008 },
  { id:'legend',   name:'传说', color:'#FF6A1A', glow:14, ring:2.0, alpha:0.88, baseMul:2.8, extraStats:4, dropRate:0.0005 },
  { id:'mythic',   name:'史诗', color:'#FFD24A', glow:18, ring:2.0, alpha:1.00, baseMul:3.5, extraStats:5, dropRate:0.00003, shine:true }
];

/* ★ 装备品级（五档）：影响整体属性倍率 0.85 ~ 1.20
   v44：从生成函数里提到全局，供「调整箱」随机重掷品级复用。 */
const EQUIP_GRADES = [
  { name:'最下级', mul:0.85, color:'#8d99a6' },
  { name:'下级',   mul:0.92, color:'#a9c2d4' },
  { name:'中级',   mul:1.00, color:'#7fd4ff' },
  { name:'上级',   mul:1.10, color:'#7ee08a' },
  { name:'最上级', mul:1.20, color:'#ffd166' }
];
function gradeIndexOf(eq){
  const nm = eq && eq.grade;
  const i = EQUIP_GRADES.findIndex(function(g){ return g.name === nm; });
  /* 老存档可能没有 grade 字段：按倍率反推最接近的一档 */
  if(i >= 0) return i;
  const mul = (eq && eq.gradeMul) || 1;
  let best = 2, bd = 9;
  for(let k = 0; k < EQUIP_GRADES.length; k++){
    const d = Math.abs(EQUIP_GRADES[k].mul - mul);
    if(d < bd){ bd = d; best = k; }
  }
  return best;
}

/* ★ v44 调整箱核心：把一件装备的品级改成 idx 档，并重算全部属性
   · 基础五围按「生成时同一套公式」重算
   · 四维 / 三攻 / 双防 / 三速 由 rollEquipDnf 依新倍率重算
   · 随机词条「不重掷」：品级变了、词条种类与数值原样保留（避免调一次品级把好词条洗掉） */
function applyEquipGrade(eq, idx){
  if(!eq) return null;
  const i = clamp(idx | 0, 0, EQUIP_GRADES.length - 1);
  const g = EQUIP_GRADES[i];
  const tier = EQUIP_TIERS.find(function(t){ return t.id === eq.tier; }) || EQUIP_TIERS[0];
  const lv = eq.level || 1;
  const base = 1 + lv * 0.05;
  const gm = g.mul;
  const slot = eq.slot;

  const origMul = eq.gradeMul || 1;   /* 原倍率：算属性强化的缩放比例用 */

  eq.grade = g.name;
  eq.gradeMul = gm;

  /* ① 基础五围（与生成时公式一致；套装 +8% 仍在最后补，保持和掉落时完全一样） */
  eq.baseAtk  = Math.round((slot === 'weapon' ? 10 * tier.baseMul * base : 0) * gm);
  eq.baseHp   = Math.round(((slot === 'head' || slot === 'armor') ? 30 * tier.baseMul * base : 0) * gm);
  eq.baseDef  = Math.round((slot === 'armor' ? 5 * tier.baseMul * base : 0) * gm);
  eq.baseSpd  = Math.round((slot === 'shoes' ? 10 * tier.baseMul * base : 0) * gm);
  eq.baseCrit = Math.round(((['accessory','necklace','ring','bracer'].indexOf(slot) >= 0)
                  ? 3 * tier.baseMul * base : 0) * gm);

  /* ② 四维 / 三攻 / 双防 / 三速 依新倍率重算；词条与属性强化保持原样
        （饰品三件套的「火/冰/光/暗」是随机抽的，重算不能顺带把它洗成别的属性） */
  const oldAff = eq.affixes;
  const ELEMS = ['elemFire','elemIce','elemLight','elemDark'];
  let elemKey = null, elemVal = 0;
  if(eq.dnf){
    for(let k = 0; k < ELEMS.length; k++){
      if((eq.dnf[ELEMS[k]] || 0) > 0){ elemKey = ELEMS[k]; elemVal = eq.dnf[ELEMS[k]]; break; }
    }
  }
  rollEquipDnf(eq);
  if(oldAff) eq.affixes = oldAff;
  if(elemKey && eq.dnf){
    for(let k = 0; k < ELEMS.length; k++) eq.dnf[ELEMS[k]] = 0;
    const rr = origMul > 0 ? (gm / origMul) : 1;
    eq.dnf[elemKey] = Math.max(1, Math.round(elemVal * rr));
  }

  /* ③ 套装件的基础属性 +8%（跟生成流程同序：洗完之后再补） */
  if(eq.setId){
    eq.baseHp  = Math.round((eq.baseHp  || 0) * 1.08);
    eq.baseDef = Math.round((eq.baseDef || 0) * 1.08);
    eq.baseSpd = Math.round((eq.baseSpd || 0) * 1.08);
    eq.baseCrit= Math.round((eq.baseCrit|| 0) * 1.08);
  }
  return eq;
}

/* ★ 品阶序号（0 起）：画格子右上角的品阶刻度菱形用 */
function tierIndex(eq){
  const i = EQUIP_TIERS.findIndex(function(t){ return t.id === (eq && eq.tier); });
  return i < 0 ? 0 : i;
}
/* ★ 取某品阶的色板配置（找不到兜底普通） */
function tierStyle(eq){
  return EQUIP_TIERS[tierIndex(eq)] || EQUIP_TIERS[0];
}
/* ★ 老玩家存档颜色同步：装备的 tierColor 是「生成时」写进存档的，
   只改上面的色板不会影响已有装备，读档后必须整包刷一遍。      */
function syncTierColor(p){
  if(!p) return;
  const fix = function(eq){
    if(!eq || !eq.tier) return;
    const t = EQUIP_TIERS.find(function(x){ return x.id === eq.tier; });
    if(t){ eq.tierColor = t.color; eq.tierName = t.name; }
  };
  if(p.inventory && p.inventory.length){
    for(let i = 0; i < p.inventory.length; i++) fix(p.inventory[i]);
  }
  if(p.equipment){
    for(const slot in p.equipment) fix(p.equipment[slot]);
  }
  if(p.stash && p.stash.length){
    for(let i = 0; i < p.stash.length; i++) fix(p.stash[i]);
  }
}

/* 7 个装备槽：武器 / 头部 / 上衣 / 鞋子 / 项链 / 戒指 / 护腕 */
const EQUIP_SLOTS = ['weapon', 'head', 'armor', 'shoes', 'necklace', 'ring', 'bracer'];
/* 旧存档里的 accessory 一律视作戒指（ring） */
const ACCESSORY_ALIAS = 'ring';

/* ============================================================
   ★ DNF 式装备属性体系（完整对标地下城与勇士）
   ── 四维：力量 / 智力 / 体力 / 精神
   ── 攻击：物理攻击 / 魔法攻击 / 独立攻击
   ── 防御：物理防御 / 魔法防御
   ── 战斗：物理暴击 / 命中 / 回避 / 攻速 / 施放 / 移速
   ── 词条：伤害增加 / 附加伤害 / 暴击伤害 / 属性强化 / 无视防御
   ── 每个部位有各自的属性权重，所以每件装备都不止一条属性
   ============================================================ */
const DNF_STAT_BASE = {
  weapon:   { patk:1.00, matk:0.25, pdef:0.05, mdef:0.05, str:0.90, int:0.15, vit:0.20, spr:0.10, pcrit:0.30, hit:0.25, dodge:0.00, atkSpd:0.15, castSpd:0.05, moveSpd:0.05 },
  head:     { patk:0.05, matk:0.15, pdef:0.55, mdef:0.60, str:0.15, int:0.45, vit:0.35, spr:0.55, pcrit:0.10, hit:0.35, dodge:0.10, atkSpd:0.00, castSpd:0.20, moveSpd:0.00 },
  armor:    { patk:0.03, matk:0.10, pdef:1.00, mdef:0.70, str:0.35, int:0.10, vit:0.90, spr:0.25, pcrit:0.00, hit:0.00, dodge:0.05, atkSpd:0.00, castSpd:0.05, moveSpd:0.00 },
  shoes:    { patk:0.05, matk:0.10, pdef:0.30, mdef:0.30, str:0.20, int:0.10, vit:0.30, spr:0.15, pcrit:0.05, hit:0.10, dodge:0.40, atkSpd:0.20, castSpd:0.15, moveSpd:0.70 },
  accessory:{ patk:0.25, matk:0.25, pdef:0.20, mdef:0.25, str:0.50, int:0.50, vit:0.50, spr:0.50, pcrit:0.45, hit:0.30, dodge:0.30, atkSpd:0.10, castSpd:0.15, moveSpd:0.15 },
  necklace:{ patk:0.15, matk:0.35, pdef:0.15, mdef:0.30, str:0.30, int:0.65, vit:0.35, spr:0.55, pcrit:0.25, hit:0.35, dodge:0.20, atkSpd:0.05, castSpd:0.25, moveSpd:0.10 },
  ring:    { patk:0.30, matk:0.20, pdef:0.20, mdef:0.20, str:0.55, int:0.35, vit:0.45, spr:0.35, pcrit:0.55, hit:0.25, dodge:0.25, atkSpd:0.15, castSpd:0.10, moveSpd:0.10 },
  bracer:  { patk:0.25, matk:0.20, pdef:0.30, mdef:0.25, str:0.50, int:0.30, vit:0.55, spr:0.40, pcrit:0.30, hit:0.30, dodge:0.35, atkSpd:0.20, castSpd:0.10, moveSpd:0.20 }
};

/* 四维 / 二级属性的换算系数（参考 DNF 面板逻辑，做等比例缩放） */
const DNF_COEF = {
  atkPerStr: 0.80,      // 1 力量 = 0.8 物理攻击
  matkPerInt: 0.60,     // 1 智力 = 0.6 魔法攻击（本作折算为技能伤害）
  hpPerVit: 6,          // 1 体力 = 6 生命
  defPerVit: 0.35,      // 1 体力 = 0.35 物防
  mpPerSpr: 3,          // 1 精神 = 3 内力
  mdefPerSpr: 0.30,
  skillPctPerInt: 0.30  // ★v119 0.15→0.30：1智力=技能伤害+0.3%，放大法系「魔法伤害高」特色（刷图装备流）
};

/* 词条池：品阶越高，随机词条越多、数值越大 */
const DNF_AFFIX_POOL = [
  { key:'dmgBonus', label:'伤害增加',   min:2, max:7,  suffix:'%', scale:0.045 },
  { key:'addDmg',   label:'附加伤害',   min:1, max:4,  suffix:'%', scale:0.030 },
  { key:'critDmg',  label:'暴击伤害',   min:5, max:16, suffix:'%', scale:0.060 },
  { key:'pierce',   label:'无视防御',   min:3, max:14, suffix:'',  scale:0.070 },
  { key:'elemFire', label:'火属性强化', min:4, max:14, suffix:'',  scale:0.060 },
  { key:'elemIce',  label:'冰属性强化', min:4, max:14, suffix:'',  scale:0.060 },
  { key:'elemLight',label:'光属性强化', min:4, max:14, suffix:'',  scale:0.060 },
  { key:'elemDark', label:'暗属性强化', min:4, max:14, suffix:'',  scale:0.060 },
  { key:'atkSpd',   label:'攻击速度',   min:1, max:5,  suffix:'%', scale:0.035 },
  { key:'moveSpd',  label:'移动速度',   min:1, max:5,  suffix:'%', scale:0.035 },
  { key:'hit',      label:'命中率',     min:1, max:4,  suffix:'%', scale:0.030 },
  { key:'dodge',    label:'回避率',     min:1, max:3,  suffix:'%', scale:0.025 },
  { key:'lifesteal',label:'生命汲取',   min:1, max:3,  suffix:'%', scale:0.020 },
  { key:'cdReduce', label:'冷却缩减',   min:2, max:6,  suffix:'%', scale:0.040 },
  /* ★ 新增维度：领域范围 / 异常强度 / 异常时长。数值克制，只做百分比放大，不直接堆硬伤硬防 */
  { key:'auraRange',  label:'领域范围',  min:3, max:10, suffix:'%', scale:0.030 },
  { key:'statusPower',label:'异常强度',  min:3, max:12, suffix:'%', scale:0.030 },
  { key:'statusDur',  label:'异常时长',  min:4, max:12, suffix:'%', scale:0.030 }
];

/* 根据部位 / 品阶 / 等级 / 品级，生成一整块 DNF 属性 */
function rollEquipDnf(eq){
  const slot = eq.slot || 'accessory';
  const w = DNF_STAT_BASE[slot] || DNF_STAT_BASE.accessory;
  const tier = EQUIP_TIERS.find(t => t.id === eq.tier) || EQUIP_TIERS[0];
  const lv = eq.level || 1;
  /* ★ 降低等级成长系数（0.085→0.05），让品阶差异更明显 */
  const s = (1 + lv * 0.05) * tier.baseMul * (eq.gradeMul || 1);
  const R = (v) => Math.round(v);
  const One = (v) => Math.round(v * 10) / 10;
  const d = {
    str: R(6 * w.str * s),
    int: R(6 * w.int * s),
    vit: R(6 * w.vit * s),
    spr: R(6 * w.spr * s),
    patk: R(9 * w.patk * s),
    matk: R(7 * w.matk * s),
    pdef: R(4 * w.pdef * s),
    mdef: R(4 * w.mdef * s),
    pcrit: One(w.pcrit * s * 1.2),
    hit: One(w.hit * s * 0.9),
    dodge: One(w.dodge * s * 0.9),
    atkSpd: One(w.atkSpd * s * 0.8),
    castSpd: One(w.castSpd * s * 0.8),
    moveSpd: One(w.moveSpd * s * 0.8),
    elemFire: 0, elemIce: 0, elemLight: 0, elemDark: 0,
    dmgBonus: 0, addDmg: 0, critDmg: 0, lifesteal: 0, cdReduce: 0, pierce: 0,
    auraRange: 0, statusPower: 0, statusDur: 0
  };
  /* 部位特色：饰品三件套必有属性强化 */
  if(slot === 'accessory' || slot === 'necklace' || slot === 'ring' || slot === 'bracer'){
    const elems = ['elemFire','elemIce','elemLight','elemDark'];
    d[elems[Math.floor(Math.random()*elems.length)]] += R(6 * s);
  }
  eq.dnf = d;
  /* 词条：按品阶数量随机抽取，不重复 */
  eq.affixes = rollEquipAffixes(eq);
  /* 部位的基础主属性同时写入 dnf，方便统一展示 */
  eq.dnf.hp  = eq.baseHp || 0;
  eq.dnf.spd = eq.baseSpd || 0;
  return d;
}

/* 按品阶重铸随机词条（洗练系统共用） */
function rollEquipAffixes(eq){
  const tier = EQUIP_TIERS.find(t => t.id === (eq && eq.tier)) || EQUIP_TIERS[0];
  const lv = (eq && eq.level) || 1;
  /* ★ 降低等级成长系数（0.085→0.05），让品阶差异更明显 */
  const s = (1 + lv * 0.05) * tier.baseMul * ((eq && eq.gradeMul) || 1);
  const count = tier.extraStats || 0;
  const pool = DNF_AFFIX_POOL.slice();
  const out = [];
  for(let i = 0; i < count && pool.length; i++){
    const idx = Math.floor(Math.random() * pool.length);
    const def = pool.splice(idx, 1)[0];
    const val = Math.max(1, Math.round(rand(def.min, def.max) * Math.min(2.2, 0.7 + def.scale * s)));
    out.push({ key: def.key, label: def.label, value: val, suffix: def.suffix });
  }
  return out;
}

/* 洗练消耗 */
function reforgeCostOf(eq){
  const lv = (eq && eq.level) || 1;
  const tierIdx = Math.max(0, EQUIP_TIERS.findIndex(t => t.id === (eq && eq.tier)));
  return {
    stone: 1 + Math.floor(lv / 25) + Math.floor(tierIdx / 3),
    gold: 260 + lv * 35 + tierIdx * 120
  };
}

/* 强化 / 增幅对 DNF 属性的额外成长（面板展示用） */
function equipDnfEnhance(eq){
  const out = { str:0, int:0, vit:0, spr:0, patk:0, pdef:0 };
  if(!eq) return out;
  const lv = eq.enhance || 0, amp = eq.amplify || 0;
  const g = ENHANCE_TIER_GAIN[equipTierKey(eq)] || ENHANCE_TIER_GAIN.common;
  out.patk = Math.round((eq.baseAtk || 0) * g.atkPct * lv);
  out.pdef = Math.round(equipDefHpBase(eq).def * g.defPct * lv);
  if(amp > 0){
    const ag = AMPLIFY_TIER_GAIN[equipTierKey(eq)] || AMPLIFY_TIER_GAIN.common;
    out.str = ag.str * amp;
    out.vit = ag.vit * amp;
    out.int = Math.round(ag.str * amp * 0.4);
    out.spr = Math.round(ag.vit * amp * 0.4);
  }
  return out;
}


/* ============================================================
   ★ 装备名称体系
   —— 白装 / 蓝装：用「前缀. 名字」复用低阶名池（如「白.死神之眼」「蓝.死神之眼」），
      省去大量低阶命名精力，同时保留辨识度。
   —— 紫装及以上：每件都有专属的、优美的名字，绝不重复。
   —— 饰品拆为 项链 / 戒指 / 护腕 三类，各有专属名池。
   ============================================================ */
const TIER_NAME_PREFIX = { common:'白', advanced:'蓝', rare:'紫', epic:'粉', legend:'橙', mythic:'史诗' };

/* ★ 白/蓝/紫 的简洁基础名（生成时加「白· / 蓝· / 紫·」前缀，一眼识别品阶与部位） */
const SIMPLE_EQUIP_NAMES = { head:'布巾', armor:'布衣', shoes:'布鞋', necklace:'木坠', ring:'铜戒', bracer:'护腕', accessory:'铜戒' };
/* ★ v54：补全六个新职业武器基础名——此前缺项会回落到「铁剑」，
   导致折扇/羽扇/禅杖/油纸伞全叫剑。 */
const SIMPLE_WEAPON_NAMES = {
  sword:'铁剑', blade:'钢刀', spear:'长枪', fist:'拳套', herb:'药杖', axe:'战斧', talisman:'黄符', cauldron:'丹鼎',
  zither:'古琴', shadow:'匕首', beast:'兽铃', frost:'冰杖',
  archer:'雕弓', monkey:'禅杖', strategist:'羽扇', painter:'狼毫笔', poet:'折扇', serpent:'油纸伞',
  /* ★ v90：六新职业武器基础名 */
  bomber:'爆弹匣', wind:'风羽扇', earth:'法印', jiangshi:'血爪', ghost:'鬼杖', demon:'骨刃',
  /* ★ v135：新增9职业武器基础名 */
  judge:'判官笔', chess:'棋盘', mirror:'水镜', forge:'锻锤', ball:'皮球',
  wealth:'纸币', devour:'巨口', spin:'陀螺', mole:'地鼠锤',
  dice:'骰盅', hoops:'篮球'
};

/* ★ 装备等级阶梯：全部装备只出这 7 档 */
const EQUIP_LV_LADDER = [1, 10, 20, 30, 40, 50, 60];

const EQUIP_NAMES = {
  weapon: [
    // 宝剑类（剑士）
    '秋叶刀', '虚祖国刀', '裂创心灵之刃', '妖刀村正', '青光震兽剑', '含光斩岩剑', '泰拉石大剑', '魔剑阿波菲斯',
    // 大刀类（剑客）
    '荧光刃', '蓝光刀', '朱星刀', '夺魂者', '万仞圣光刀', '双龙魔影刀', '泰拉石光刀', '逸龙刀抉择',
    // 长枪类（枪手）
    '铁骑步枪', '狂暴左轮', '和平捍卫者', '狩猎之王', '死亡舞步', '毁灭公爵', '泰拉石步枪', '爆裂者血鹰',
    // 手套类（格斗家）
    '粗布拳套', '裂地拳套', '狂野锤', '地狱浩劫', '海妖散月拳套', '落日鹰眼', '泰拉石拳套', '双龙吞云'
  ],
  head: [
    '粗布头巾', '皮盔', '铁盔', '精钢盔', '玄铁战盔', '神龙宝冠', '紫金头盔', '神圣守护', '暗影杀手', '死神意志'
  ],
  armor: [
    '粗布衣', '皮甲', '锁子甲', '精铁甲', '玄铁战甲', '神龙宝甲', '紫金战甲', '神圣光铠', '暗影杀手', '死神之衣'
  ],
  shoes: [
    '布鞋', '皮靴', '铁靴', '疾风靴', '踏雪无痕', '神龙战靴', '紫金战靴', '神圣守护', '暗影行者', '死神脚步'
  ],
  necklace: [
    '木坠', '铜链', '银项链', '珍珠链', '琥珀坠', '青玉长命锁', '月魄珠串', '星河流光链', '龙骨项环', '天阙引'
  ],
  ring: [
    '铜戒指', '铁指环', '银戒', '鎏金戒', '琉璃戒', '赤霄扳指', '血珀之誓', '寒星指环', '湮灭之环', '轮回之戒'
  ],
  bracer: [
    '粗麻护腕', '皮护腕', '铁护腕', '鎏金腕甲', '精钢护腕', '玄铁腕甲', '龙鳞护腕', '天工腕轮', '死神之眼', '九曜星镯'
  ],
  accessory: [
    '木坠', '铜戒指', '银项链', '玉佩', '龙珠', '神农鼎', '紫金戒指', '神圣项链', '暗影之心', '死神之眼'
  ]
};

/* 高阶专属名（紫 / 粉 / 橙 / 史诗）：每部位每品阶单独命名，绝不与低阶撞名 */
const ELITE_NAMES = {
  head: {
    rare:   ['紫云冠', '泣血盔', '幻影之冕', '玄冥王冠', '灵犀护额', '千仞战盔'],
    epic:   ['苍穹皇冠', '星陨之盔', '冥王额印', '天罚之冠', '寂灭神盔'],
    legend: ['不灭王冠', '弑神之盔', '永恒圣冠', '太初之冕'],
    mythic: ['创世神冠', '归墟之冕', '万古不灭盔']
  },
  armor: {
    rare:   ['紫岚战甲', '泣血魔铠', '幻影之胄', '玄冥玄甲', '灵犀战袍', '千仞重铠'],
    epic:   ['苍穹神甲', '星陨之铠', '冥王战衣', '天罚神胄', '寂灭战铠'],
    legend: ['不灭神甲', '弑神之铠', '永恒圣甲', '太初之胄'],
    mythic: ['创世神甲', '归墟之胄', '万古不灭铠']
  },
  shoes: {
    rare:   ['紫云履', '泣血战靴', '幻影之靴', '玄冥踏云履', '灵犀疾行靴', '千仞追风靴'],
    epic:   ['苍穹神靴', '星陨之履', '冥王疾步', '天罚之靴', '寂灭踏空履'],
    legend: ['不灭神靴', '弑神之履', '永恒圣靴', '太初之履'],
    mythic: ['创世神靴', '归墟之履', '万古不灭靴']
  },
  necklace: {
    rare:   ['紫烟坠', '泣血之链', '幻影吊坠', '玄冥锁魂链', '灵犀同心坠', '千仞流光链'],
    epic:   ['苍穹之坠', '星陨吊坠', '冥王魂链', '天罚项环', '寂灭长命锁'],
    legend: ['不灭神链', '弑神之坠', '永恒流光链', '太初项环'],
    mythic: ['创世神链', '归墟之坠', '万古不灭链']
  },
  ring: {
    rare:   ['紫电指环', '泣血之戒', '幻影之环', '玄冥锁魂戒', '灵犀同心戒', '千仞流光戒'],
    epic:   ['苍穹之戒', '星陨指环', '冥王魂戒', '天罚之环', '寂灭长命戒'],
    legend: ['不灭神戒', '弑神之戒', '永恒流光戒', '太初之环'],
    mythic: ['创世神戒', '归墟之戒', '万古不灭戒']
  },
  bracer: {
    rare:   ['紫电护腕', '泣血腕甲', '幻影之腕', '玄冥锁魂腕', '灵犀同心腕', '千仞流光腕'],
    epic:   ['苍穹腕轮', '星陨护腕', '冥王魂腕', '天罚之腕', '寂灭长命腕'],
    legend: ['不灭神腕', '弑神之腕', '永恒流光腕', '太初腕轮'],
    mythic: ['创世神腕', '归墟之腕', '万古不灭腕']
  }
};

/* 高阶武器名（紫及以上，按武器类型），低阶用 WEAPON_NAME_BY_TYPE 前几档 */
const ELITE_WEAPON_NAMES = {
  sword:   { rare:['紫电青锋','泣血魔剑','幻影之刃'], epic:['苍穹圣剑','星陨神锋','冥王魔剑','天罚之剑'], legend:['不灭神剑','弑神之剑','永恒圣锋'], mythic:['创世神剑','归墟之剑','万古不灭剑'] },
  blade:   { rare:['紫电弯刀','泣血魔刀','幻影之刃'], epic:['苍穹圣刀','星陨神刀','冥王魔刀','天罚之刀'], legend:['不灭神刀','弑神之刀','永恒圣锋'], mythic:['创世神刀','归墟之刀','万古不灭刀'] },
  spear:   { rare:['紫电长枪','泣血魔枪','幻影之矛'], epic:['苍穹神枪','星陨战矛','冥王魔枪','天罚之枪'], legend:['不灭神枪','弑神之枪','永恒圣枪'], mythic:['创世神枪','归墟之枪','万古不灭枪'] },
  fist:    { rare:['紫电拳套','泣血魔拳','幻影之拳'], epic:['苍穹神拳','星陨拳套','冥王魔拳','天罚之拳'], legend:['不灭神拳','弑神之拳','永恒圣拳'], mythic:['创世神拳','归墟之拳','万古不灭拳'] },
  herb:    { rare:['紫灵芝杖','泣血百草','幻影药囊'], epic:['苍穹神农杖','星陨百草','冥王毒杖','天罚药鼎'], legend:['不灭神农杖','弑神百草','永恒青囊'], mythic:['创世神农杖','归墟百草','万古岐黄'] },
  axe:     { rare:['紫雷开山斧','泣血战斧','幻影巨斧'], epic:['苍穹神斧','星陨战斧','冥王魔斧','天罚之斧'], legend:['不灭神斧','弑神之斧','永恒干戚'], mythic:['创世神斧','归墟之斧','万古开天斧'] },
  talisman:{ rare:['紫雷符箓','泣血符笔','幻影符阵'], epic:['苍穹御雷符','星陨符图','冥王符箓','天罚敕令'], legend:['不灭神符','弑神之符','永恒符箓'], mythic:['创世神符','归墟之符','万古敕令'] },
  cauldron: { rare:['紫金丹鼎','泣血药鼎','幻影丹炉'], epic:['苍穹神鼎','星陨丹炉','冥王毒鼎','天罚之鼎'], legend:['不灭神鼎','弑神之鼎','永恒丹炉'], mythic:['创世神鼎','归墟之鼎','万古炼天炉'] },
  /* ★ v54 补全先前回落到剑系的四职业 + 六新职业专属名池 */
  zither:     { rare:['紫韵焦尾','泣血琴弦','幻影瑶琴'], epic:['苍穹琴音','星陨古琴','冥王魔琴','天罚弦音'], legend:['不灭琴音','弑神之琴','永恒广陵'], mythic:['创世瑶琴','归墟琴音','万古绝响'] },
  shadow:     { rare:['紫影双刃','泣血匕首','幻影短刺'], epic:['苍穹影刃','星陨双匕','冥王魔匕','天罚刺刃'], legend:['不灭影刃','弑神之匕','永恒双影'], mythic:['创世影刃','归墟双匕','万古瞬杀'] },
  beast:      { rare:['紫铜兽铃','泣血兽骨','幻影铃铛'], epic:['苍穹兽铃','星陨灵铃','冥王兽魂','天罚驯兽铃'], legend:['不灭兽铃','弑神兽魂','永恒百兽'], mythic:['创世兽铃','归墟兽魂','万古万兽'] },
  frost:      { rare:['紫霜冰杖','泣血寒杖','幻影冰晶'], epic:['苍穹冰杖','星陨寒杖','冥王霜杖','天罚玄冰'], legend:['不灭冰杖','弑神冰晶','永恒广寒'], mythic:['创世冰杖','归墟玄冰','万古冰魄'] },
  archer:     { rare:['紫电雕弓','泣血猎弓','幻影长弓'], epic:['苍穹神弓','星陨羽箭','冥王猎弓','天罚之弓'], legend:['不灭神弓','弑神之弓','永恒彤弓'], mythic:['创世神弓','归墟之弓','万古羿王弓'] },
  monkey:     { rare:['紫金禅杖','泣血降魔杵','幻影僧杖'], epic:['苍穹佛杖','星陨禅杖','冥王魔杵','天罚锡杖'], legend:['不灭禅杖','弑神佛杵','永恒金刚杖'], mythic:['创世锡杖','归墟禅杖','万古伏魔杵'] },
  strategist: { rare:['紫烟羽扇','泣血谋扇','幻影羽扇'], epic:['苍穹智扇','星陨羽扇','冥王谋略扇','天罚军师扇'], legend:['不灭神扇','弑神羽扇','永恒卧龙扇'], mythic:['创世神扇','归墟羽扇','万古经天扇'] },
  painter:    { rare:['紫毫画笔','泣血狼毫','幻影神笔'], epic:['苍穹文毫','星陨画笔','冥王魔笔','天罚丹青笔'], legend:['不灭神笔','弑神之毫','永恒画圣笔'], mythic:['创世神笔','归墟之毫','万古丹青笔'] },
  poet:       { rare:['紫竹折扇','泣血诗扇','幻影风扇'], epic:['苍穹诗扇','星陨折扇','谪仙风扇','天罚墨扇'], legend:['不灭诗扇','弑神墨扇','永恒青莲扇'], mythic:['创世诗扇','归墟墨扇','万古风月扇'] },
  serpent:    { rare:['紫烟油伞','泣血纸伞','幻影烟伞'], epic:['苍穹龙伞','星陨油纸伞','冥王水伞','天罚蛇伞'], legend:['不灭神伞','弑神之伞','永恒烟雨伞'], mythic:['创世神伞','归墟之伞','万古西湖伞'] },
  /* ★ v90：六新职业高阶武器名池 */
  bomber:     { rare:['紫焰爆弹','泣血雷管','幻影连环炸'], epic:['苍穹爆破匣','星陨轰天雷','冥王烈焰弹','天罚焚城匣'], legend:['不灭爆破匣','弑神震天雷','永恒爆裂弹'], mythic:['创世核爆匣','归墟灭世雷','万古焚天弹'] },
  wind:       { rare:['紫岚羽扇','泣血风扇','幻影流云扇'], epic:['苍穹风羽扇','星陨扶摇扇','冥王罡风扇','天罚御风扇'], legend:['不灭风羽扇','弑神罡风扇','永恒逍遥扇'], mythic:['创世风羽扇','归墟扶摇扇','万古御风扇'] },
  earth:      { rare:['紫岩法印','泣血镇岳印','幻影厚土印'], epic:['苍穹息壤印','星陨镇山印','冥王玄土印','天罚载物印'], legend:['不灭息壤印','弑神镇岳印','永恒厚土印'], mythic:['创世息壤印','归墟镇岳印','万古乾坤印'] },
  jiangshi:   { rare:['紫血尸爪','泣血鬼爪','幻影腐骨爪'], epic:['苍穹尸王爪','星陨血尸爪','冥王噬魂爪','天罚僵王爪'], legend:['不灭尸王爪','弑神血尸爪','永恒不死爪'], mythic:['创世将臣爪','归墟尸王爪','万古血祖爪'] },
  ghost:      { rare:['紫冥鬼杖','泣血魂杖','幻影森罗杖'], epic:['苍穹鬼王杖','星陨幽冥杖','冥王勾魂杖','天罚森罗杖'], legend:['不灭鬼王杖','弑神幽冥杖','永恒轮回杖'], mythic:['创世鬼王杖','归墟森罗杖','万古幽冥杖'] },
  demon:      { rare:['紫妖骨刃','泣血兽刃','幻影妖骨刀'], epic:['苍穹妖圣刃','星陨万妖刃','冥王兽骨刃','天罚妖皇刃'], legend:['不灭妖圣刃','弑神万妖刃','永恒妖祖刃'], mythic:['创世妖圣刃','归墟万妖刃','万古兽神刃'] },
  /* ★ v135：新增9职业稀有度名池 */
  judge:      { rare:['紫毫判笔','泣血朱笔','幻影生死笔'], epic:['苍穹判官笔','星陨勾魂笔','冥王断狱笔','天罚铁面笔'], legend:['不灭判官笔','弑神生死笔','永恒阎罗笔'], mythic:['创世判官笔','归墟终审判','万古生死簿'] },
  chess:      { rare:['紫纹棋盘','泣血棋子','幻影纹枰'], epic:['苍穹纹枰','星陨弈盘','冥王棋局','天罚定乾坤'], legend:['不灭纹枰','弑神棋圣盘','永恒弈道盘'], mythic:['创世纹枰','归墟一子棋','万古乾坤局'] },
  mirror:     { rare:['紫晶水镜','泣血镜刃','幻影照影镜'], epic:['苍穹水镜','星陨照影镜','冥王反照镜','天罚镜花镜'], legend:['不灭水镜','弑神照影镜','永恒水月镜'], mythic:['创世水镜','归墟镜花镜','万古照影镜'] },
  forge:      { rare:['紫焰锻锤','泣血炉锤','幻影天工锤'], epic:['苍穹锻锤','星陨淬火锤','冥王神匠锤','天罚百炼锤'], legend:['不灭锻锤','弑神天工锤','永恒神兵锤'], mythic:['创世锻锤','归墟造化锤','万古天工锤'] },
  ball:       { rare:['紫霞皮球','泣血弹球','幻影灵球'], epic:['苍穹皮球','星陨弹球','冥王妖球','天罚元气球'], legend:['不灭皮球','弑神弹跳球','永恒妖灵球'], mythic:['创世灵球','归墟弹珠','万古极限球'] },
  wealth:     { rare:['紫纹5元','泣血20元','幻影50元'], epic:['苍穹100元','星陨金钞','冥王红钞','天罚厚钞'], legend:['不灭百元','弑神金钞','永恒富甲钞'], mythic:['创世钞王','归墟金库','万古财神钞'] },
  devour:     { rare:['紫噬巨口','泣血兽口','幻影饕餮口'], epic:['苍穹吞天口','星陨噬地口','冥王饕餮口','天罚吞天口'], legend:['不灭巨口','弑神饕餮口','永恒吞天口'], mythic:['创世饕餮','归墟吞天口','万古噬地口'] },
  spin:       { rare:['紫旋陀螺','泣血风螺','幻影旋灵陀'], epic:['苍穹旋灵陀','星陨风眼陀螺','冥王旋涡陀','天罚天旋陀'], legend:['不灭旋灵','弑神风眼陀','永恒天旋陀'], mythic:['创世旋灵','归墟风眼','万古天旋陀螺'] },
  mole:       { rare:['紫岩鼠锤','泣血穿山锤','幻影土锤'], epic:['苍穹穿山锤','星陨震地锤','冥王地鼠锤','天罚撼岳锤'], legend:['不灭穿山锤','弑神震地锤','永恒撼岳锤'], mythic:['创世穿山锤','归墟地动锤','万古撼山锤'] },
  dice:       { rare:['紫纹骰盅','泣血骰盅','幻影灵骰'], epic:['苍穹骰盅','星陨骰子','冥王赌骰','天罚定命骰'], legend:['不灭骰盅','弑神灵骰','永恒天命骰'], mythic:['创世骰盅','归墟一掷','万古乾坤骰'] },
  hoops:      { rare:['紫纹篮球','泣血篮球','幻影灵球'], epic:['苍穹篮球','星陨战球','冥王飞球','天罚绝杀球'], legend:['不灭战球','弑神扣篮','永恒三分球'], mythic:['创世篮球','归墟绝杀','万古球场裁决'] }
};

/* ============================================================
   ★ 职业专属武器名池（每个职业一条命名谱系，由凡铁到神兵）
   —— 保证炼药师不会掉出「妖刀村正」这种出戏的东西
   ============================================================ */
const WEAPON_NAME_BY_TYPE = {
  sword: ['青锋剑', '霜刃剑', '秋水长剑', '流云剑', '含光斩岩剑', '青光震兽剑', '泰拉石大剑', '魔剑阿波菲斯'],
  blade: ['柴刀', '斩马刀', '赤炼弯刀', '夺魂者', '万仞圣光刀', '双龙魔影刀', '泰拉石光刀', '逸龙刀·抉择'],
  spear: ['白蜡杆', '破甲枪', '游龙枪', '穿云枪', '碎星长枪', '苍梧神枪', '泰拉石战矛', '爆裂者·血鹰'],
  fist: ['粗布拳套', '裂地拳套', '狂野锤', '地狱浩劫', '海妖散月拳套', '落日鹰眼', '泰拉石拳套', '双龙吞云'],
  herb: ['青囊药杖', '百草枯荣', '九花玉露枝', '千蛛毒囊', '生死符囊', '神农百草杖', '太乙青囊', '岐黄之始'],
  axe: ['开山斧', '劈山斧', '三板斧', '旋风巨斧', '力劈华山斧', '刑天干戚', '盘古开天斧', '混元一气斧'],
  talisman: ['黄纸符', '朱砂符笔', '五雷符箓', '万符朝宗匣', '御雷神符', '急急如律令', '万鬼符阵图', '三清敕令'],
  cauldron: ['青铜药鼎', '丹火小鼎', '三昧真火鼎', '九转丹炉', '九龙神火罩', '八卦炉', '太乙救苦鼎', '鸿蒙炼天炉'],
  /* ★ v54 补全先前回落到剑系的四职业 + 六新职业武器名池 */
  zither:     ['桐木琴', '素弦琴', '焦尾琴', '九霄环佩', '大圣遗音', '伏羲式琴', '泰拉石瑶琴', '广陵散'],
  shadow:     ['短匕', '柳叶匕', '双影匕', '影刃', '裂影双刺', '幽影之牙', '泰拉石影刃', '瞬杀双刃'],
  beast:      ['铜铃', '兽骨铃', '驭兽铃', '兽魂铃', '百兽朝宗铃', '灵兽引魂铃', '泰拉石兽铃', '万兽驯灵铃'],
  frost:      ['寒冰杖', '玄冰杖', '冰魄杖', '霜华杖', '广寒冰杖', '玄冥寒杖', '泰拉石冰杖', '万里冰封杖'],
  archer:     ['桃木弓', '铁胎弓', '游羿弓', '穿云弓', '落日彤弓', '后羿神弓', '泰拉石猎弓', '一箭定天山'],
  monkey:     ['白蜡禅杖', '熟铜禅杖', '降魔杵', '伏魔禅杖', '狮子吼杖', '少林镇山杖', '金刚降魔杵', '万法归宗杖'],
  strategist: ['素羽扇', '竹柄羽扇', '清谈羽扇', '卧龙羽扇', '八阵图扇', '诸葛武侯扇', '星宿罗盘扇', '经纬天下扇'],
  painter:    ['羊毛笔', '狼毫笔', '紫毫笔', '勾勒笔', '丹青妙笔', '画圣神毫', '山河画卷笔', '妙笔生花'],
  poet:       ['竹骨折扇', '素面折扇', '青竹扇', '题诗折扇', '谪仙折扇', '青莲诗扇', '风月折扇', '醉月吟风扇'],
  serpent:    ['油纸伞', '素绢伞', '青蛇伞', '断桥伞', '白蛇油纸伞', '西湖烟雨伞', '水府龙鳞伞', '烟雨江南伞'],
  /* ★ v90：六新职业武器名池（凡铁→神兵 8 档，一条命名谱系不串味） */
  bomber:     ['铁弹匣', '火铳弹匣', '爆裂弹匣', '连珠火匣', '霹雳雷匣', '焚天爆匣', '泰拉石轰雷匣', '毁灭者·末日'],
  wind:       ['素羽扇', '竹骨折扇', '风鸣羽扇', '流云扇', '扶摇风羽扇', '罡风御气扇', '泰拉石风羽扇', '一扇卷苍穹'],
  earth:      ['石印', '黄土法印', '息壤法印', '厚土镇印', '镇岳玄印', '不周山印', '泰拉石载物印', '厚德载乾坤'],
  jiangshi:   ['锈铁爪', '腐骨爪', '尸王血爪', '噬魂鬼爪', '血尸魔爪', '将臣尸爪', '泰拉石血爪', '万古尸王爪'],
  ghost:      ['枯木杖', '白骨鬼杖', '森罗鬼杖', '勾魂索杖', '幽冥魂杖', '阎罗鬼杖', '泰拉石冥杖', '森罗镇魂杖'],
  demon:      ['碎骨刃', '兽骨刀', '万妖骨刃', '噬魂妖刃', '妖王骨刃', '九尾妖刃', '泰拉石妖刃', '万兽朝宗刃'],
  /* ★ v135：新增9职业专属武器名池 */
  judge:      ['竹判笔', '朱砂笔', '判官笔', '勾魂笔', '生死判笔', '阎罗铁笔', '泰拉石判笔', '终审·生死笔'],
  chess:      ['木棋盘', '石棋盘', '纹枰棋盘', '云子棋盘', '八卦棋盘', '天元棋盘', '泰拉石棋盘', '一子定乾坤'],
  mirror:     ['铜镜', '水磨镜', '照影水镜', '寒潭镜', '琉璃镜', '太虚明镜', '泰拉石水镜', '镜花水月'],
  forge:      ['铁锤', '锻铁锤', '天工锻锤', '赤炎锤', '玄铁锤', '祝融神锤', '泰拉石锻锤', '天工开物锤'],
  ball:       ['皮球', '彩绘球', '玄灵皮球', '弹性魔球', '符文球', '妖灵弹球', '泰拉石灵球', '极限弹跳球'],
  wealth:     ['1角', '5角', '1元', '5元', '10元', '20元', '50元', '100元'],
  devour:     ['兽牙', '凶兽口', '饕餮巨口', '噬魂口', '吞天口', '饕餮血口', '泰拉石巨口', '吞天噬地口'],
  spin:       ['木陀螺', '铁陀螺', '旋灵陀螺', '风旋陀', '疾风陀螺', '天旋陀螺', '泰拉石旋陀', '天旋地转陀螺'],
  mole:       ['石锤', '铁锤', '地鼠锤', '穿山锤', '震地锤', '撼岳锤', '泰拉石穿山锤', '地动山摇锤'],
  dice:       ['木骰盅', '铁骰盅', '玄灵骰盅', '紫纹骰盅', '疾风骰盅', '天衍骰盅', '泰拉石骰盅', '一掷定乾坤'],
  hoops:      ['橡胶球', '牛皮篮球', '玄灵战球', '紫纹篮球', '疾风飞球', '天衍绝杀球', '泰拉石战球', '扣篮定乾坤']
};

/* ============================================================
   ★ 套装系统（4 部位套：头 / 衣 / 鞋 / 饰）
   —— 武器不进套装（每个职业 8 种武器，混套会串味）
   —— 2 件套给小属性，4 件套给质变词条，是「毕业装」目标
   ============================================================ */
const EQUIP_SETS = [
  { id:'shoudeng', name:'守灯人', color:'#ffd166',
    parts:{ head:'守灯·焰心冠', armor:'守灯·不灭火衣', shoes:'守灯·踏烬靴', accessory:'守灯·九灯佩' },
    bonus2:{ vit:32, spr:22, hp:120 },
    bonus4:{ dmgBonus:9, elemFire:18, critDmg:12 },
    desc:'第一代守灯人的衣钵。灯不灭，人便不算死。' },

  { id:'youming', name:'幽冥行者', color:'#9b8cff',
    parts:{ head:'幽冥·白骨面', armor:'幽冥·阴兵甲', shoes:'幽冥·无声履', accessory:'幽冥·引魂铃' },
    bonus2:{ str:28, pcrit:4 },
    bonus4:{ addDmg:7, elemDark:20, atkSpd:6 },
    desc:'走过阴兵道的人，身上会沾一点不属于阳间的东西。' },

  { id:'yaowang', name:'药王谷', color:'#7ed957',
    parts:{ head:'药王·芝草冠', armor:'药王·青囊衣', shoes:'药王·踏云履', accessory:'药王·九花佩' },
    bonus2:{ int:34, spr:28, mp:80 },
    bonus4:{ cdReduce:10, lifesteal:3, elemLight:15 },
    desc:'药王谷不留名，只留方子。' },

  { id:'hanshan', name:'撼山宗', color:'#ffb04a',
    parts:{ head:'撼山·裂石盔', armor:'撼山·镇岳铠', shoes:'撼山·碾尘靴', accessory:'撼山·负重环' },
    bonus2:{ str:38, vit:30, pdef:60 },
    bonus4:{ dmgBonus:11, pierce:40, moveSpd:-3 },
    desc:'撼山宗的入门功课，是先把山搬走，再谈招式。' },

  { id:'jiuzhang', name:'九章天工', color:'#00e0ff',
    parts:{ head:'天工·星轨冠', armor:'天工·卦象袍', shoes:'天工·踏斗履', accessory:'天工·浑天仪' },
    bonus2:{ int:30, spr:30, castSpd:8 },
    bonus4:{ dmgBonus:8, critDmg:20, elemLight:12, elemIce:12 },
    desc:'九章算术推尽天机，剩下的一章，写的是人。' }
];
const SET_BY_ID = {};
for(const st of EQUIP_SETS) SET_BY_ID[st.id] = st;
const SET_SLOTS = ['head', 'armor', 'shoes', 'necklace', 'ring', 'bracer'];

/* ===== 强化 / 增幅 成长表（参考DNF） =====
   · 强化：按「装备基础属性 × 品阶百分比」线性成长；武器额外获得「无视防御攻击力」
   · 增幅：在强化之外追加异次元四维（力量/体力），力量转化攻击、体力转化生命
   · 白阶（普通）成长最低，粉阶（神器）成长最高 —— 越高品阶越值得打造
*/
const ENHANCE_TIER_GAIN = {
  common:  { label:'白阶', atkPct:0.060, defPct:0.13, hpPct:0.060, piercePct:0.030 },
  advanced:{ label:'蓝阶', atkPct:0.065, defPct:0.14, hpPct:0.070, piercePct:0.035 },
  rare:    { label:'紫阶', atkPct:0.070, defPct:0.15, hpPct:0.080, piercePct:0.040 },
  epic:    { label:'粉阶', atkPct:0.080, defPct:0.17, hpPct:0.095, piercePct:0.050 },
  legend:  { label:'橙阶', atkPct:0.085, defPct:0.18, hpPct:0.105, piercePct:0.055 },
  mythic:  { label:'史诗', atkPct:0.090, defPct:0.20, hpPct:0.120, piercePct:0.060 }
};

/* ★ v46 防具强化：没有基础防御/生命的部位也要按部位给一份「等效基数」
   —— 以前鞋子的 baseDef/baseHp 都是 0，强化鞋子只涨移速，
      玩家在面板上完全看不到「我强化了鞋」的效果（DNF 里鞋是加防的）。
   数值按「同品阶 battle 装」的量级给，保证各部位强化收益差不多。 */
const SLOT_DEF_BASE = { weapon:0, head:3.5, armor:5, shoes:2.5, necklace:1.2, ring:1.2, bracer:1.2, accessory:1.2, mount:0 };
const SLOT_HP_BASE  = { weapon:0, head:30, armor:30, shoes:14, necklace:10, ring:10, bracer:10, accessory:10, mount:0 };

/* ★ v46 防具强化 / 增幅的「百分比」收益（DNF 式：强化防具抬防御，增幅防具抬生命）
   为什么用百分比：固定值几十点在后期几千点防御 / 上万血面前根本看不见。
     · 每 +1 强化：防御 +0.8%　生命 +0.4%
     · 每 +1 增幅：防御 +0.5%　生命 +0.9%
   6 件防具全 +15 / 增幅 +10 → 防御 +72% / +30%，生命 +36% / +54%。
   只统计防具槽（头/衣/鞋/项链/戒指/护腕），武器与飞行道具不参与。 */
const ARMOR_SLOTS = ['head','armor','shoes','necklace','ring','bracer'];
function gearDefHpBonus(p){
  const out = { defPct:0, hpPct:0 };
  const eq = p && p.equipment;
  if(!eq) return out;
  let enh = 0, amp = 0;
  for(let i = 0; i < ARMOR_SLOTS.length; i++){
    const it = eq[ARMOR_SLOTS[i]];
    if(!it) continue;
    enh += Math.min(20, it.enhance || 0);
    amp += Math.min(15, it.amplify || 0);
  }
  out.defPct = enh * 0.008 + amp * 0.005;
  out.hpPct  = enh * 0.004 + amp * 0.009;
  return out;
}

/* ★ v46 强化用的「等效防御/生命基数」：有本体值就用本体值，
   没有（头/鞋/项链/戒指/护腕本体 baseDef 都是 0）就按部位给一份等效基数。
   强化界面与实际结算共用这一个函数，避免「界面显示的和算出来的不一样」。 */
function equipDefHpBase(eq){
  const out = { def:0, hp:0 };
  if(!eq) return out;
  const tier = EQUIP_TIERS.find(function(t){ return t.id === eq.tier; }) || EQUIP_TIERS[0];
  const lvScale = 1 + (eq.level || 1) * 0.05;
  const gm = eq.gradeMul || 1;
  const slot = eq.slot || 'armor';
  out.def = (eq.baseDef || 0) > 0 ? eq.baseDef
          : Math.round((SLOT_DEF_BASE[slot] || 0) * tier.baseMul * lvScale * gm);
  out.hp  = (eq.baseHp || 0) > 0 ? eq.baseHp
          : Math.round((SLOT_HP_BASE[slot] || 0) * tier.baseMul * lvScale * gm);
  return out;
}

/* 增幅四维成长（每+1级） */
const AMPLIFY_TIER_GAIN = {
  common:  { str:2, vit:2 },
  advanced:{ str:3, vit:3 },
  rare:    { str:4, vit:4 },
  epic:    { str:6, vit:6 },
  legend:  { str:7, vit:7 },
  mythic:  { str:8, vit:8 }
};
const AMP_ATK_PER_STR = 1.5;   // 1点力量 = 1.5攻击
const AMP_HP_PER_VIT  = 12;    // 1点体力 = 12生命（★ v46 从 8 上调，增幅要看得见血条变长）
const AMP_DEF_PER_VIT = 1.6;   // 1点体力 = 1.6物防（★ v46 新增：增幅也抬防御）
const ENHANCE_MAX_LV = 15;
const AMPLIFY_MAX_LV = 15;

/* DNF式强化成功率与失败惩罚 */
const ENHANCE_TABLE = [
  { lv:0,  rate:1.00, penalty:'none' },
  { lv:1,  rate:1.00, penalty:'keep' },
  { lv:2,  rate:1.00, penalty:'keep' },
  { lv:3,  rate:0.95, penalty:'keep' },
  { lv:4,  rate:0.90, penalty:'keep' },
  { lv:5,  rate:0.80, penalty:'drop1' },
  { lv:6,  rate:0.70, penalty:'drop1' },
  { lv:7,  rate:0.60, penalty:'drop1' },
  { lv:8,  rate:0.50, penalty:'reset' },
  { lv:9,  rate:0.42, penalty:'reset' },
  { lv:10, rate:0.35, penalty:'reset' },
  { lv:11, rate:0.28, penalty:'reset' },
  { lv:12, rate:0.22, penalty:'reset' },
  { lv:13, rate:0.16, penalty:'reset' },
  { lv:14, rate:0.10, penalty:'reset' },
  { lv:15, rate:0.05, penalty:'reset' }
];

function equipTierKey(eq){
  return (eq && eq.tier && ENHANCE_TIER_GAIN[eq.tier]) ? eq.tier : 'common';
}
function equipTierGain(eq){ return ENHANCE_TIER_GAIN[equipTierKey(eq)]; }

/* 强化带来的实际属性（不修改基础值，可随时重算） */
function calcEnhanceStats(eq){
  const out = { atk:0, def:0, hp:0, pierce:0 };
  if(!eq) return out;
  const lv = eq.enhance || 0;
  if(lv <= 0) return out;
  const g = equipTierGain(eq);
  const base = equipDefHpBase(eq);
  out.atk    = Math.round((eq.baseAtk || 0) * g.atkPct * lv);
  out.def    = Math.round(base.def * g.defPct * lv);
  out.hp     = Math.round(base.hp  * g.hpPct  * lv);
  out.pierce = Math.round((eq.baseAtk || 0) * g.piercePct * lv);
  return out;
}

/* 增幅带来的实际属性（力量/体力 + 异次元攻击） */
function calcAmplifyStats(eq){
  const out = { str:0, vit:0, atk:0, hp:0, def:0, pierce:0 };
  if(!eq) return out;
  const lv = eq.amplify || 0;
  if(lv <= 0) return out;
  const g = AMPLIFY_TIER_GAIN[equipTierKey(eq)] || AMPLIFY_TIER_GAIN.common;
  out.str = g.str * lv;
  out.vit = g.vit * lv;
  out.atk = Math.round(out.str * AMP_ATK_PER_STR);
  out.hp  = Math.round(out.vit * AMP_HP_PER_VIT);
  /* ★ v46：增幅防具不能只长力量体力，防御也要跟着涨（体力→防御），
     否则增幅完只有血条变长，被怪打一下照样暴毙，感觉不到增幅的价值 */
  out.def = Math.round(out.vit * AMP_DEF_PER_VIT);
  out.pierce = Math.round((eq.baseAtk || 0) * 0.020 * lv);
  return out;
}

/* 强化所需材料（与品阶绑定，界面与逻辑共用同一套规则） */
function enhanceMaterialOf(eq){
  const key = equipTierKey(eq);
  if(key === 'common' || key === 'advanced') return { id:'enhance_stone_low',  name:'下级强化石' };
  if(key === 'rare' || key === 'epic')       return { id:'enhance_stone_mid',  name:'中级强化石' };
  return { id:'enhance_stone_high', name:'高级强化石' };
}
function enhanceCostOf(enhLv){
  const lv = Math.max(0, enhLv || 0);
  return {
    gold: (lv + 1) * 100,
    mat:  lv < 7 ? 3 : (lv < 12 ? 5 : 8)
  };
}
function amplifyCostOf(ampLv, eq){
  const lv = Math.max(0, ampLv || 0);
  const stoneKey = equipTierKey(eq);
  return {
    stone: AMPLIFY_STONES[stoneKey] || AMPLIFY_STONES.common,
    count: 1 + Math.floor(lv / 3),
    gold: (lv + 1) * 160
  };
}
/* 增幅成功率：粉阶以上更稳 */
function amplifyRateOf(ampLv, eq){
  const lv = Math.max(0, ampLv || 0);
  const tierIdx = Math.max(0, EQUIP_TIERS.findIndex(t => t.id === equipTierKey(eq)));
  return clamp(0.85 - lv * 0.045 + tierIdx * 0.01, 0.10, 0.95);
}

/* 生成随机装备 */
/* ★ 掉落等级窗口：每张图只掉「推荐等级所在档」与「相邻高档」
   例：第 1 图推荐 1 级 → 掉 1/10 级档；第 3 图推荐 11 级 → 掉 10/20 级档 */
function dropLevelIdx(mapIdx){
  const tpl = LEVEL_TEMPLATES[Math.max(0, Math.min(LEVEL_TEMPLATES.length - 1, Math.round(mapIdx)))];
  const minLv = tpl ? (tpl.minLevel || 1) : 1;
  let base = 0;
  for(let k = 0; k < EQUIP_LV_LADDER.length; k++){ if(EQUIP_LV_LADDER[k] <= minLv) base = k; }
  const next = Math.min(EQUIP_LV_LADDER.length - 1, base + 1);
  return Math.random() < 0.5 ? base : next;
}

function generateEquipment(slot, levelIdx, diffBonus, minTier, minGrade){
  // 根据难度调整品阶概率
  // diffBonus: 普通=0, 困难=1, 地狱=2
  const diff = diffBonus || 0;
  
  /* ★★ v78 品阶掉率收敛（用户诉求：粉色以上不再泛滥，全部按几率）
       普通：神器 0.8%，不出传说/史诗
       困难：神器 2.8%，传说 0.2%
       地狱：神器 4.5%，传说 0.5%，史诗 0.03%
       秘境：神器 6.2%，传说 0.77%，史诗 0.08%
       史诗另有「每件装备全服限量」二次闸门（见 13_drops.js EPIC_LIMITS）。 */
  let rates = [0.70, 0.24, 0.052, 0.008, 0, 0];
  if(diff >= 1){
    rates = [0.60, 0.27, 0.100, 0.028, 0.002, 0];
  }
  if(diff >= 2){
    rates = [0.52, 0.29, 0.140, 0.045, 0.005, 0.0003];
  }
  if(diff >= 3){
    rates = [0.46, 0.30, 0.170, 0.062, 0.0077, 0.0008];
  }

  // 普通难度不出史诗（mythic）/ 传说
  if(diff < 2) rates[5] = 0;
  if(diff < 1) rates[4] = 0;
  /* ★ 品阶等级门槛：传说≥30级，史诗≥50级 */
  const _tierLv = EQUIP_LV_LADDER[clamp(Math.round(levelIdx), 0, EQUIP_LV_LADDER.length - 1)];
  if(_tierLv < 30){ rates[4] = 0; rates[5] = 0; }  // 30级以下不出传说和史诗
  else if(_tierLv < 50){ rates[5] = 0; }            // 50级以下不出史诗（但传说可以）
  /* 按剩余概率归一化后再掷点，防止清零后 roll 超出累计而错落到白装 */
  const _rollTotal = rates.reduce(function(a, b){ return a + b; }, 0);
  const tierRoll = Math.random() * _rollTotal;
  let tierIdx = 0, cumRate = 0;
  for(let i = 0; i < rates.length; i++){
    cumRate += rates[i];
    if(tierRoll <= cumRate){ tierIdx = i; break; }
  }
  /* ★ BOSS 保底品阶：掷点之后不低于 minTier（粉色/紫色保底） */
  if(minTier !== undefined && minTier !== null && minTier > tierIdx){
    tierIdx = Math.min(minTier, EQUIP_TIERS.length - 1);
  }
  const tier = EQUIP_TIERS[tierIdx];
  /* ★ 命名规则（DNF 式简洁谱系）：
     白/蓝/紫 → 「白·布鞋」式 前缀+基础名，简单直观
     粉/橙/史诗 → 独立个性名（ELITE 名池，绝不与低阶撞名） */
  let name;
  if(slot === 'weapon'){
    const wt = (G && G.player && WEAPONS[G.player.weaponIdx]) ? WEAPONS[G.player.weaponIdx].id : 'sword';
    if(wt === 'wealth'){
      /* ★v136 财神装备按纸币面额升序：1角→5角→1元→5元→10元→20元→50元→100元。
         等级为主、史诗再抬高一级，保证 60 级史诗能拿到最高档 100 元。 */
      const _wealthLv = clamp(Math.round(levelIdx || 0), 0, EQUIP_LV_LADDER.length - 1);
      const _wealthStep = clamp(_wealthLv + (tierIdx >= 5 ? 1 : 0), 0, WEAPON_NAME_BY_TYPE.wealth.length - 1);
      name = WEAPON_NAME_BY_TYPE.wealth[_wealthStep];
    } else if(tierIdx >= 3){
      const elite = ELITE_WEAPON_NAMES[wt] || ELITE_WEAPON_NAMES.sword;
      name = (elite[tier.id] && elite[tier.id].length)
        ? elite[tier.id][Math.floor(Math.random() * elite[tier.id].length)]
        : (SIMPLE_WEAPON_NAMES[wt] || '凡品兵刃');
    } else {
      name = TIER_NAME_PREFIX[tier.id] + '·' + (SIMPLE_WEAPON_NAMES[wt] || '凡品兵刃');
    }
  } else {
    if(tierIdx >= 3){
      const elite = ELITE_NAMES[slot] || (slot === 'accessory' ? ELITE_NAMES.ring : null);
      name = (elite && elite[tier.id] && elite[tier.id].length)
        ? elite[tier.id][Math.floor(Math.random() * elite[tier.id].length)]
        : (SIMPLE_EQUIP_NAMES[slot] || '布衣');
    } else {
      name = TIER_NAME_PREFIX[tier.id] + '·' + (SIMPLE_EQUIP_NAMES[slot] || '布衣');
    }
  }
  /* ★ 装备等级只出 7 档：1 / 10 / 20 / 30 / 40 / 50 / 60，按关卡段位取档 */
  const level = EQUIP_LV_LADDER[clamp(Math.round(levelIdx), 0, EQUIP_LV_LADDER.length - 1)];
  
  // 装备品级（最下/下/中/上/最上），影响属性倍率
  const gradeRoll = Math.random();
  let gradeIdx = 2, gradeMul = 1.0;
  /* ★ 品级倍率拉开差距（0.85~1.20），让品级有实际意义
     v44：统一用全局 EQUIP_GRADES，避免「生成」和「调整箱重掷」两套数值走散 */
  const GRADES = EQUIP_GRADES;
  if(gradeRoll < 0.15) gradeIdx = 0;
  else if(gradeRoll < 0.35) gradeIdx = 1;
  else if(gradeRoll < 0.65) gradeIdx = 2;
  else if(gradeRoll < 0.88) gradeIdx = 3;
  else gradeIdx = 4;
  /* ★ BOSS 保底品级：不低于 minGrade（3=上级 4=最上级），好东西才配得上打 boss */
  if(minGrade !== undefined && minGrade !== null && minGrade > gradeIdx){
    gradeIdx = Math.min(minGrade, 4);
  }
  gradeMul = GRADES[gradeIdx].mul;
  
  const equip = {
    slot: slot,
    name: name,
    tier: tier.id,
    tierName: tier.name,
    tierColor: tier.color,
    grade: GRADES[gradeIdx].name,
    gradeMul: gradeMul,
    level: level,
    enhance: 0,
    amplify: 0,
    weaponType: slot === 'weapon' ? (G && G.player ? (WEAPONS[G.player.weaponIdx] ? WEAPONS[G.player.weaponIdx].id : 'sword') : 'sword') : null,
    /* ★ 统一等级成长系数为 0.05，与 DNF 属性一致，防止高等级白装超过低等级粉装 */
    baseAtk: Math.round((slot === 'weapon' ? 10 * tier.baseMul * (1 + level * 0.05) : 0) * gradeMul),
    baseHp: Math.round((slot === 'head' || slot === 'armor' ? 30 * tier.baseMul * (1 + level * 0.05) : 0) * gradeMul),
    baseDef: Math.round((slot === 'armor' ? 5 * tier.baseMul * (1 + level * 0.05) : 0) * gradeMul),
    baseSpd: Math.round((slot === 'shoes' ? 10 * tier.baseMul * (1 + level * 0.05) : 0) * gradeMul),
    baseCrit: Math.round((slot === 'accessory' || slot === 'necklace' || slot === 'ring' || slot === 'bracer' ? 3 * tier.baseMul * (1 + level * 0.05) : 0) * gradeMul),
    extraStats: []
  };
  
  /* ★ DNF 式属性生成：一件装备同时拥有 四维 / 三攻 / 双防 / 暴击命中回避三速 / 随机词条 */
  rollEquipDnf(equip);

  /* ★ 未开封（封装）：紫 / 粉 / 橙 掉出来是封着的，要先开封才能穿；
     史诗则是「已开封且不可交易」的成品 */
  if(tierIdx >= 2 && tierIdx <= 4) equip.sealed = true;
  if(tierIdx >= 5) equip.sealed = false;
  equip.tradeable = (tierIdx < 5);

  /* ★ 套装判定：只有 头/衣/鞋/饰 能成为套装件，稀有以上才出 */
  if(SET_SLOTS.indexOf(slot) >= 0 && tierIdx >= 2 && Math.random() < 0.26){
    const st = EQUIP_SETS[Math.floor(Math.random() * EQUIP_SETS.length)];
    /* 饰品三槽（项链/戒指/护腕）共享套装的 accessory 部件 */
    const partKey = (slot === 'necklace' || slot === 'ring' || slot === 'bracer') ? 'accessory' : slot;
    if(st && st.parts[partKey]){
      equip.setId = st.id;
      equip.setName = st.name;
      equip.setColor = st.color;
      equip.name = st.parts[partKey];
      /* 套装件作为「设计过的好货」，基础属性整体 +8% */
      equip.baseHp  = Math.round((equip.baseHp  || 0) * 1.08);
      equip.baseDef = Math.round((equip.baseDef || 0) * 1.08);
      equip.baseSpd = Math.round((equip.baseSpd || 0) * 1.08);
      equip.baseCrit= Math.round((equip.baseCrit|| 0) * 1.08);
      rollEquipDnf(equip);   /* 基础变了，重算一次 DNF 面板 */
    }
  }

  return equip;
}

/* ============================================================
   ★ 未开封 / 交易规则（模仿 DNF 的封装装备）
   · 紫 / 粉 / 橙 掉出来是「未开封」，开封后才能穿，开封后不能上架
   · 史诗（mythic）掉出来就是已开封的成品，且永远不可交易
   ============================================================ */
const SEAL_TIER_IDX = { rare:2, epic:3, legend:4, mythic:5 };
function equipTierIndex(t){
  const i = ['common','advanced','rare','epic','legend','mythic'].indexOf(String(t || 'common'));
  return i < 0 ? 0 : i;
}
function unsealCost(eq){
  if(!eq) return 0;
  const ti = equipTierIndex(eq.tier);
  return Math.round((eq.level || 1) * 120 + (ti + 1) * 600);
}
/* 能否上架交易行：史诗不行，已开封的不行 */
function eqTradeable(eq){
  if(!eq) return false;
  if(eq.tier === 'mythic') return false;
  /* 「开封后不可交易」只对紫 / 粉 / 橙生效，白蓝没有封装概念 */
  if(eq.sealed === false && equipTierIndex(eq.tier) >= 2) return false;
  return true;
}
function eqTradeReason(eq){
  if(!eq) return '';
  if(eq.tier === 'mythic') return '史诗装备不可交易';
  if(eq.sealed === false && equipTierIndex(eq.tier) >= 2) return '已开封，不能上架';
  return '';
}

/* ============================================================
   ★ 单件装备的完整面板（基础 + 强化 + 增幅 + 词条）
   —— 详情卡与属性计算共用同一份数据，保证「看到的 = 打出来的」
   ============================================================ */
function equipFullStats(eq){
  const o = {
    str:0, int:0, vit:0, spr:0,
    patk:0, matk:0, pdef:0, mdef:0,
    pcrit:0, hit:0, dodge:0, atkSpd:0, castSpd:0, moveSpd:0,
    hp:0, mp:0, spd:0, atk:0, def:0, crit:0,
    dmgBonus:0, addDmg:0, critDmg:0, pierce:0, lifesteal:0, cdReduce:0,
    elemFire:0, elemIce:0, elemLight:0, elemDark:0,
    auraRange:0, statusPower:0, statusDur:0
  };
  if(!eq) return o;
  if(!eq.dnf) rollEquipDnf(eq);            /* 兼容旧存档：没有 dnf 就现场补一份 */
  const d = eq.dnf || {};
  const enh = calcEnhanceStats(eq);        /* 强化：攻击/防御/生命/无视防御 */
  const amp = calcAmplifyStats(eq);        /* 增幅：力量/体力 + 异次元攻击 */

  /* 四维 */
  o.str = (d.str || 0) + (amp.str || 0);
  o.int = (d.int || 0);
  o.vit = (d.vit || 0) + (amp.vit || 0);
  o.spr = (d.spr || 0);

  /* 三攻 / 双防（强化同时抬攻击与防御；增幅的体力也折算一部分防御） */
  o.patk = (d.patk || 0) + (eq.baseAtk || 0) + (enh.atk || 0) + (amp.atk || 0);
  o.matk = (d.matk || 0);
  o.pdef = (d.pdef || 0) + (eq.baseDef || 0) + (enh.def || 0) + (amp.def || 0);
  o.mdef = (d.mdef || 0);

  /* 暴击 / 命中 / 回避 / 三速 */
  o.pcrit = (d.pcrit || 0) + (eq.baseCrit || 0);
  o.hit = d.hit || 0;
  o.dodge = d.dodge || 0;
  o.atkSpd = d.atkSpd || 0;
  o.castSpd = d.castSpd || 0;
  o.moveSpd = d.moveSpd || 0;

  /* 生命 / 移速（装备本体） */
  o.hp = (eq.baseHp || 0) + (enh.hp || 0) + (amp.hp || 0);
  o.spd = eq.baseSpd || 0;

  /* 无视防御 */
  o.pierce = (enh.pierce || 0) + (amp.pierce || 0);

  /* 随机词条 */
  for(const af of (eq.affixes || [])){
    if(typeof o[af.key] === 'number') o[af.key] += af.value;
    else o[af.key] = af.value;
  }
  return o;
}

/* 计算装备总属性加成（全身 5 件叠加） */
function calcEquipmentBonus(equipment){
  const bonus = {
    atk:0, hp:0, mp:0, def:0, spd:0, crit:0, lifesteal:0, cdReduce:0, pierce:0,
    str:0, int:0, vit:0, spr:0, patk:0, matk:0, pdef:0, mdef:0,
    pcrit:0, hit:0, dodge:0, atkSpd:0, castSpd:0, moveSpd:0,
    dmgBonus:0, addDmg:0, critDmg:0,
    elemFire:0, elemIce:0, elemLight:0, elemDark:0,
    auraRange:0, statusPower:0, statusDur:0
  };
  if(!equipment) return bonus;
  /* 兼容旧存档：把 accessory 视作 ring */
  if(equipment.accessory && !equipment.ring) equipment.ring = equipment.accessory;
  for(const slot of EQUIP_SLOTS){
    const one = equipFullStats(equipment[slot]);
    if(!one) continue;
    for(const k in bonus){
      const v = one[k];
      if(typeof v === 'number') bonus[k] += v;
    }
  }
  /* ★ 飞行道具（独立第 8 槽）：只带移速 / 回避，单独结算，不参与套装 */
  if(equipment.mount){
    const mo = equipFullStats(equipment.mount);
    if(mo){ for(const k in bonus){ const v = mo[k]; if(typeof v === 'number') bonus[k] += v; } }
  }

  /* ★ 套装加成：按已穿戴件数叠加 2 件 / 4 件效果 */
  const setCount = {};
  for(const slot of EQUIP_SLOTS){
    const eq = equipment[slot];
    if(eq && eq.setId) setCount[eq.setId] = (setCount[eq.setId] || 0) + 1;
  }
  for(const id in setCount){
    const st = SET_BY_ID[id];
    if(!st) continue;
    const n = setCount[id];
    /* ★ 套装加成随件均等级成长（与详情卡展示一致） */
    const lvMul = setBonusMul(equipment, id);
    const apply = function(obj){
      if(!obj) return;
      for(const k in obj){ if(typeof bonus[k] === 'number') bonus[k] += Math.round(obj[k] * lvMul); }
    };
    if(n >= 2) apply(st.bonus2);
    if(n >= 4) apply(st.bonus4);
  }

  /* 面板统一：物理攻击 / 物理防御 / 物理暴击 由细分字段提供 */
  bonus.atk = bonus.patk;
  bonus.def = bonus.pdef;
  bonus.crit = bonus.pcrit;
  return bonus;
}

/* 某套装在身上的件数与激活状态（供详情卡展示） */
function setPieceInfo(equipment, setId){
  const out = { count:0, total:4, owned:[], active2:false, active4:false };
  if(!setId || !equipment) return out;
  for(const slot of SET_SLOTS){
    const eq = equipment[slot];
    if(eq && eq.setId === setId){ out.count++; out.owned.push(slot); }
  }
  out.active2 = out.count >= 2;
  out.active4 = out.count >= 4;
  return out;
}

/* ★ 套装加成随套装件平均等级成长：1 级 = 1.0x，60 级 ≈ 2.8x（生效与展示共用同一系数） */
function setBonusMul(equipment, setId){
  let sum = 0, cnt = 0;
  for(const slot of SET_SLOTS){
    const eq = equipment && equipment[slot];
    if(eq && eq.setId === setId){ sum += (eq.level || 1); cnt++; }
  }
  return 1 + (cnt ? sum / cnt : 1) * 0.03;
}
function scaleSetBonus(obj, mul){
  const out = {};
  if(obj) for(const k in obj) out[k] = Math.round(obj[k] * mul);
  return out;
}

/* ★ 装备评分（战力）：把不同量纲的属性折算成一个可比较的数字 */
function equipScore(eq){
  if(!eq) return 0;
  const s = equipFullStats(eq);
  const v =
      s.patk * 3.0 + s.matk * 1.6
    + s.hp * 0.22 + s.mp * 0.06
    + s.pdef * 1.1 + s.mdef * 0.9
    + (s.str + s.int + s.vit + s.spr) * 2.0
    + (s.pcrit + s.hit + s.dodge + s.atkSpd + s.castSpd + Math.max(0, s.moveSpd)) * 7
    + (s.dmgBonus + s.addDmg + s.critDmg) * 13
    + s.pierce * 4 + s.lifesteal * 18 + s.cdReduce * 6
    + s.auraRange * 6 + s.statusPower * 6 + s.statusDur * 6
    + (s.elemFire + s.elemIce + s.elemLight + s.elemDark) * 4.5
    + (s.spd || 0) * 1.5;
  return Math.round(v);
}
/* 全套总战力 */
function totalPower(p){
  if(!p || !p.equipment) return 0;
  let sum = 0;
  for(const slot of EQUIP_SLOTS) sum += equipScore(p.equipment[slot]);
  return sum;
}

