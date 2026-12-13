/* ===== DNF式技能成长规则 =====
   · 每个技能有独立的「学习等级 / 最高等级 / 每级SP消耗」
   · 角色每升1级获得固定SP（有限），技能点不足时无法升级
   · 技能等级每+1，技能伤害 +6%（线性叠加）
*/
const SP_PER_LEVEL = 10;         // 每级获得技能点
const SP_START = 10;             // 初始技能点
const SKILL_DMG_PER_LV = 0.15;   // ★ v46 每级技能伤害成长 12% → 15%（点满 20 级 = ×3.85）

function skillMaxLv(sk){ return (sk && sk.maxLv) ? sk.maxLv : 20; }

/* ★ DNF 式「等级门槛」：技能能升到几级，跟着角色等级走
     · 基础技能（SP 阶梯 1）：角色每升 2 级，技能上限 +1
     · 高阶技能（SP 阶梯 ≥2）：角色每升 3 级，技能上限 +1
     · 上限不超过技能自身的 maxLv
   例：学习等级 1、最高 20 的基础技 → 角色 Lv.39 才能点满
       学习等级 30、最高 10 的觉醒技 → 角色 Lv.57 才能点满 */
function skillLvCap(p, sk){
  if(!sk) return 0;
  const maxLv = skillMaxLv(sk);
  const learn = sk.unlock || 1;
  const lv = (p && p.level) || 1;
  if(lv < learn) return 0;                 /* 还没学到 */
  const step = (sk.spStep || 0) >= 2 ? 3 : 2;
  return Math.max(1, Math.min(maxLv, 1 + Math.floor((lv - learn) / step)));
}
/* 再升 1 级技能还差多少角色等级（已经到技能上限时返回 0） */
function skillNextLvNeed(p, sk){
  if(!sk) return 0;
  const cap = skillLvCap(p, sk);
  if(cap >= skillMaxLv(sk)) return 0;
  const step = (sk.spStep || 0) >= 2 ? 3 : 2;
  return (sk.unlock || 1) + cap * step;
}
/* 从 curLv 升到 curLv+1 所需SP（每5级涨一次价，DNF式阶梯） */
function skillSpCost(sk, curLv){
  if(!sk) return 3;
  const base = sk.spCost || 3;
  const step = sk.spStep || 0;
  return base + Math.floor(Math.max(1, curLv) / 5) * step;
}
/* 已经投入在该技能上的SP总量 */
function skillSpent(sk, curLv){
  let total = 0;
  for(let lv = 1; lv < (curLv || 0); lv++) total += skillSpCost(sk, lv);
  return total;
}
function skillDmgMul(p, idx){
  const lv = (p && p.skillLevels && p.skillLevels[idx]) || 1;
  return 1 + (lv - 1) * SKILL_DMG_PER_LV;
}
/* ★ v46 前五式伤害重调（第二次上调）
   玩家反馈「除了终极技，其他技能伤害还是太低」。上一版只上调了 28%~50%，
   对「一招打不掉一截血」的观感帮助有限，这里按档位再拉一档。
   档位分布（以剑士「剑来」名义威力 18.0 为 100%）：
     1式 3.45(18%)　2式 4.5(23%)　3式 7.4(38%)　4式 10.5(54%)　5式 13.3(70%)　6式 18.9(105%)
   低阶技能补得最多，高阶克制，终极技仍稳稳压一头（第 5 式不再和觉醒技打平）。 */
/* ★ v57：改为递增调参——第6技能是终极技，必须是全招最高伤害。
   旧表是递减的（1技能2.30 / 6技能1.05），导致很多职业「大招不如小招」。 */
const SKILL_DMG_TUNE = [1.00, 1.10, 1.25, 1.45, 1.75, 2.35];

/* ★ v57 连携增伤：1→2 / 3→4 / 5→6 在 3 秒内接续释放即触发职业专属连携，
   后续技能伤害 ×1.45；连续释放也会叠加小额递增，做出「1+1>3」的操作感。 */
const SKILL_COMBO_NAMES = {
  sword:['剑意连环','剑阵叠加','剑心通明'], blade:['刀势连绵','双刀绞杀','刀意归一'],
  spear:['枪影连突','破阵连枪','一枪定山河'], fist:['连环波动','刚柔并济','六道归一'],
  herb:['百草相生','毒露连施','岐黄回春'], axe:['裂地连斧','开山势成','撼岳无双'],
  talisman:['符纸连发','雷符叠加','万符朝宗'], cauldron:['丹火连炼','鼎纳千山','九转成丹'],
  zither:['高山流水','弦音叠浪','广陵绝响'], shadow:['影刃连斩','匿影突袭','白虹贯日'],
  beast:['兽魂呼应','百兽朝宗','四象降临'], frost:['寒气凝聚','冰棱层叠','广寒封狱'],
  archer:['连珠箭','双雕贯日','后羿落日'], monkey:['棍影连扫','禅杖伏魔','金刚破阵'],
  strategist:['锦囊连计','火烧连环','星落八阵'], painter:['墨迹相生','画龙点睛','山河一卷'],
  poet:['诗酒相连','青莲叠影','谪仙醉月'], serpent:['水势相连','断桥残雪','情深金山']
};

/* ★★ v127 全职业统一连携系统（2技能固定触发）
   设计：除炸弹专家外，每个职业都在【第2技能】触发连携（idx 全部=1）：
     - 2技能后：施法者获得 skill2Link，下一招按该招基础伤害额度追加50%，并飘字显示属性
     - 若「下一招」就是第6技能：追加6技能基础额度的50%，这是理论最大伤害，但总预算仍封在65%
     - 对手仍会按职业 kind 获得定身/降攻/易伤等表现，但不再决定爆发条件
   kind='root' 定身 / 'weaken' 降攻 / 'shock' 感电易伤 / 'self' 影刃隐身破隐必暴。
   字段：idx=状态技索引（全为1）；name/color/dur/bonus/radius/shape=表现；kind=属性类型；
        atkMul=weaken 时的攻击倍率(0.6=降40%)；desc=展示文案。 */
const STATUS_COMBO = {
  /* ★★ v83：用户要求全职业不再猜状态技位置——统一固定为【2技能】触发。
     2技能命中后给施法者自己挂 skill2Link：下一招额外 +4%伤害（v122）；
     若下一招就是6技能，则改为大招爆发 +14%（理论最大伤害）。
     下面 kind/name 只决定该职业的“属性表现”（定身/降攻/易伤/隐身），不再改变触发位置。 */
  /* —— 近战物理 —— */
  sword:     { idx:1, name:'剑势·缚',   color:'#9fe6ff', dur:5.0, bonus:0.45, radius:180, shape:'sword',    kind:'root',   desc:'剑意锁身，下一技能伤害提升' },
  blade:     { idx:1, name:'修罗血印',  color:'#ff2244', dur:5.0, bonus:0.50, radius:160, shape:'blade',    kind:'weaken', atkMul:0.60, desc:'血印缠身，下一技能伤害提升' },
  spear:     { idx:1, name:'枪芒·钉',   color:'#ffd96a', dur:5.0, bonus:0.50, radius:190, shape:'spear',    kind:'root',   desc:'一枪钉地，下一技能伤害提升' },
  fist:      { idx:1, name:'封穴·哑',   color:'#ffcc33', dur:5.0, bonus:0.55, radius:170, shape:'fist',     kind:'weaken', atkMul:0.55, desc:'点穴封脉，下一技能伤害提升' },
  axe:       { idx:1, name:'崩山·慑',   color:'#ffb04a', dur:5.0, bonus:0.60, radius:200, shape:'axe',      kind:'root',   desc:'泰山压顶，下一技能伤害提升' },
  shadow:    { idx:1, name:'藏形匿影',  color:'#ff5fa2', dur:5.0, bonus:0.80, radius:0,   shape:'shadow',   kind:'self',   desc:'隐身蓄势，下一技能伤害提升' },
  beast:     { idx:1, name:'虎威震慑',  color:'#ffb04a', dur:5.0, bonus:0.50, radius:180, shape:'paw',      kind:'root',   desc:'虎威慑敌，下一技能伤害提升' },
  monkey:    { idx:1, name:'狮子吼·定', color:'#ffcf5a', dur:5.0, bonus:0.55, radius:190, shape:'bell',     kind:'weaken', atkMul:0.58, desc:'佛吼震耳，下一技能伤害提升' },
  poet:      { idx:1, name:'诗咒缚',    color:'#7fffd4', dur:5.0, bonus:0.62, radius:170, shape:'fan',      kind:'shock',  desc:'诗咒附体，下一技能伤害提升' },
  /* —— 法系 —— */
  herb:      { idx:1, name:'藤缠·蚀',   color:'#7ed957', dur:5.0, bonus:0.45, radius:180, shape:'vine',     kind:'weaken', atkMul:0.60, desc:'毒藤缠身，下一技能伤害提升' },
  talisman:  { idx:1, name:'定身符',    color:'#ffe066', dur:5.0, bonus:0.55, radius:160, shape:'talisman', kind:'root',   desc:'符咒定身，下一技能伤害提升' },
  cauldron:  { idx:1, name:'鼎镇·封',   color:'#ff7a4a', dur:5.0, bonus:0.55, radius:190, shape:'cauldron', kind:'root',   desc:'鼎压山河，下一技能伤害提升' },
  zither:    { idx:1, name:'十面埋伏',  color:'#b388ff', dur:5.0, bonus:0.55, radius:200, shape:'strings', kind:'shock',  desc:'音波感电，下一技能伤害提升' },
  frost:     { idx:1, name:'冰封千里',  color:'#8fd6ff', dur:5.0, bonus:0.65, radius:220, shape:'ice',      kind:'root',   desc:'寒冰封身，下一技能伤害提升' },
  archer:    { idx:1, name:'辕门钉地',  color:'#ffd166', dur:5.0, bonus:0.60, radius:150, shape:'arrow',    kind:'weaken', atkMul:0.62, desc:'一箭钉地，下一技能伤害提升' },
  strategist:{ idx:1, name:'八阵困龙',  color:'#c9a6ff', dur:5.0, bonus:0.60, radius:230, shape:'array',    kind:'root',   desc:'八门金锁，下一技能伤害提升' },
  painter:   { idx:1, name:'画地为牢',  color:'#7fe0b0', dur:5.0, bonus:0.55, radius:200, shape:'ink',      kind:'root',   desc:'一笔圈牢，下一技能伤害提升' },
  serpent:   { idx:1, name:'青蛇缠身',  color:'#5fe0a8', dur:5.0, bonus:0.55, radius:190, shape:'coil',     kind:'weaken', atkMul:0.58, desc:'青蛇绞杀，下一技能伤害提升' },
  /* ★★ v87 新增6职业：2技能统一触发连携，kind/name/shape 各不重复 */
  bomber:    { idx:1, name:'灼印灼烧',  color:'#ff8a3d', dur:5.0, bonus:0.55, radius:180, shape:'fuse',     kind:'weaken', atkMul:0.60, desc:'弹片灼印，下一技能伤害提升' },
  wind:      { idx:1, name:'风缚·旋',   color:'#a8f0ff', dur:5.0, bonus:0.55, radius:200, shape:'vortex',   kind:'root',   desc:'罡风缠身，下一技能伤害提升' },
  earth:     { idx:1, name:'岩甲·镇',   color:'#c9a227', dur:5.0, bonus:0.60, radius:210, shape:'rock',     kind:'root',   desc:'岩甲镇压，下一技能伤害提升' },
  jiangshi:  { idx:1, name:'尸气·蚀',   color:'#c8324a', dur:5.0, bonus:0.55, radius:190, shape:'blood',    kind:'weaken', atkMul:0.58, desc:'尸气侵蚀，下一技能伤害提升' },
  ghost:     { idx:1, name:'勾魂索命',  color:'#39d9a0', dur:5.0, bonus:0.60, radius:200, shape:'soul',     kind:'root',   desc:'锁魂定身，下一技能伤害提升' },
  demon:     { idx:1, name:'妖相威压',  color:'#c04aff', dur:5.0, bonus:0.58, radius:195, shape:'demon',    kind:'shock',  desc:'妖威震慑，下一技能伤害提升' },
  /* ★★ v135 新增9职业：2技能统一触发连携，kind/name/shape 各不相同 */
  judge:     { idx:1, name:'生死契印',  color:'#9b6dff', dur:5.0, bonus:0.56, radius:185, shape:'talisman', kind:'root',   desc:'生死契锁魂，下一技能伤害提升' },
  chess:     { idx:1, name:'棋盘困局',  color:'#d8c8a0', dur:5.0, bonus:0.55, radius:200, shape:'array',    kind:'root',   desc:'棋盘困敌，下一技能伤害提升' },
  mirror:    { idx:1, name:'镜界反照',  color:'#7fe8ff', dur:5.0, bonus:0.58, radius:190, shape:'ice',      kind:'shock',  desc:'镜界反照，下一技能伤害提升' },
  forge:     { idx:1, name:'淬火锻锋',  color:'#ff7a3d', dur:5.0, bonus:0.60, radius:180, shape:'axe',      kind:'weaken', atkMul:0.60, desc:'淬火锋芒，下一技能伤害提升' },
  ball:      { idx:1, name:'蓄力弹幕',  color:'#ff6fae', dur:5.0, bonus:0.55, radius:175, shape:'ball',     kind:'root',   desc:'蓄力弹幕，下一技能伤害提升' },
  wealth:    { idx:1, name:'招财进宝',  color:'#ffd23f', dur:5.0, bonus:0.56, radius:190, shape:'coin',     kind:'weaken', atkMul:0.62, desc:'财运缠身，下一技能伤害提升' },
  devour:    { idx:1, name:'饥饿吞噬',  color:'#a34aff', dur:5.0, bonus:0.58, radius:185, shape:'maw',      kind:'shock',  desc:'饥饿噬体，下一技能伤害提升' },
  spin:      { idx:1, name:'旋力加速',  color:'#3fe0c0', dur:5.0, bonus:0.56, radius:195, shape:'vortex',   kind:'root',   desc:'旋力缠身，下一技能伤害提升' },
  mole:      { idx:1, name:'钻地蓄势',  color:'#c89a5a', dur:5.0, bonus:0.60, radius:185, shape:'axe',      kind:'weaken', atkMul:0.60, desc:'钻地蓄势，下一技能伤害提升' }
};
/* 目标身上的连携状态：statusMark = { until, armAt, bonus, name, color, shape, by, kind, atkMul } */

/* ★ v46 装备差距「乘法层」
   p.atk 是加法堆出来的：玩家基础攻击 + 全部防具 + 四维折算。
   基础攻击在后期占比越来越小 → 换一件好武器、点满强化，最后只涨几个百分点，
   玩家当然「感觉不到差距」。
   所以再加一层只由装备强化 / 增幅决定的乘数，直接乘在技能伤害上：
     · 每 +1 强化：技能伤害 +0.5%
     · 每 +1 增幅：技能伤害 +0.8%
   全身 6 件防具 + 武器都 +15 / 增幅 +10 时：+45% / +48%，合计约 ×1.93。
   这一层和 atk 的增长是叠乘关系，越到后期「毕业号」和「白板号」的差距越明显。 */
function gearSkillMul(p){
  const eq = p && p.equipment;
  if(!eq) return 1;
  const slots = (typeof EQUIP_SLOTS !== 'undefined') ? EQUIP_SLOTS : Object.keys(eq);
  let enh = 0, amp = 0;
  for(let i = 0; i < slots.length; i++){
    const it = eq[slots[i]];
    if(!it) continue;
    enh += Math.min(20, it.enhance || 0);
    amp += Math.min(15, it.amplify || 0);
  }
  return 1 + enh * 0.005 + amp * 0.008;
}

/* 指定技能索引的伤害基数（面板与实际伤害共用这一份，避免两边走散） */
function skillAtkValFor(p, idx){
  if(!p) return 0;
  const w = WEAPONS[p.weaponIdx];
  let v = p.atk * (w ? w.atkMul : 1.0) * (typeof wealthBuffMul==='function' ? wealthBuffMul(p) : 1);
  if(idx >= 0){
    v *= skillDmgMul(p, idx);
    v *= (SKILL_DMG_TUNE[idx] || 1);
    v *= gearSkillMul(p);
    /* ★ v57：技能连携增伤（由 tryUseSkill 在释放时设置） */
    if(p.comboMul > 1) v *= p.comboMul;
  }
  /* 魔法系职业：智力转化为技能伤害加成 */
  if(p.skillIntBonus) v *= (1 + p.skillIntBonus);
  return v;
}

/* 技能伤害基数：基础攻击 × 武器倍率 × 技能等级加成 × 装备差距 */
function skillAtkVal(p){
  return skillAtkValFor(p, currentSkillIdx);
}

const ENEMY_TYPES = {
  bandit:{name:'怪物·山贼',hp:3250,atk:45,spd:78,reach:90,exp:12,weapon:'blade',scale:1.0,maxMp:30,pal:{skin:'#f0d9b8',cloth:'#a8332a',cloth2:'#6a1610',belt:'#2a1a10',hat:'#4a1f14',pants:'#2a1a10'}},
  brute:{name:'怪物·力士',hp:7500,atk:80,spd:52,reach:105,exp:28,weapon:'axe',scale:1.25,maxMp:50,pal:{skin:'#d8b48a',cloth:'#7a4a8a',cloth2:'#42264a',belt:'#20142a',hat:'#d8b040',pants:'#341f42'}},
  assassin:{name:'怪物·刺客',hp:5000,atk:110,spd:110,reach:85,exp:35,weapon:'blade',scale:1.0,maxMp:40,pal:{skin:'#f0d9b8',cloth:'#2a2a2a',cloth2:'#111',belt:'#cc0000',hat:'#111',pants:'#2a2a2a'}},
  boss:{name:'寨主',hp:40000,atk:160,spd:92,reach:130,exp:300,boss:true,weapon:'dual',scale:1.45,maxMp:100,pal:{skin:'#e8c8a0',cloth:'#1a1a22',cloth2:'#0c0c12',belt:'#e0b040',hat:'#d8b040',pants:'#15151c'}},
  wolf:{name:'怪物·苍狼',hp:4000,atk:70,spd:130,reach:80,exp:18,weapon:'fist',scale:0.9,maxMp:20,animal:true,pal:{skin:'#8a8a8a',cloth:'#666',cloth2:'#444',belt:'#555',hat:'#777',pants:'#555'}},
  bear:{name:'怪物·黑熊精',hp:11000,atk:120,spd:45,reach:110,exp:40,weapon:'fist',scale:1.4,maxMp:30,animal:true,pal:{skin:'#3a2a1a',cloth:'#2a1a0a',cloth2:'#1a0a00',belt:'#4a3a2a',hat:'#3a2a1a',pants:'#2a1a0a'}},
  snake:{name:'怪物·巨蟒',hp:6000,atk:90,spd:95,reach:120,exp:25,weapon:'spear',scale:1.1,maxMp:25,animal:true,pal:{skin:'#2a5a2a',cloth:'#1a4a1a',cloth2:'#0a3a0a',belt:'#3a6a3a',hat:'#2a5a2a',pants:'#1a4a1a'}},
  scorpion:{name:'怪物·毒蝎',hp:4500,atk:100,spd:85,reach:95,exp:22,weapon:'fist',scale:0.85,maxMp:35,animal:true,pal:{skin:'#5a3a1a',cloth:'#4a2a0a',cloth2:'#3a1a00',belt:'#6a4a2a',hat:'#5a3a1a',pants:'#4a2a0a'}},
  eagle:{name:'怪物·铁翼鹰',hp:3500,atk:80,spd:160,reach:90,exp:20,weapon:'fist',scale:0.95,maxMp:20,animal:true,pal:{skin:'#6a5a3a',cloth:'#5a4a2a',cloth2:'#4a3a1a',belt:'#7a6a4a',hat:'#6a5a2a',pants:'#5a4a2a'}},
  fox:{name:'妖怪·妖狐',hp:5500,atk:130,spd:120,reach:90,exp:38,weapon:'sword',scale:1.0,maxMp:60,monster:true,pal:{skin:'#f5c8a0',cloth:'#ff6a00',cloth2:'#cc4400',belt:'#ffaa00',hat:'#ff8800',pants:'#cc4400'}},
  spider:{name:'妖怪·蛛母',hp:8000,atk:100,spd:70,reach:130,exp:32,weapon:'spear',scale:1.2,maxMp:45,monster:true,pal:{skin:'#2a1a2a',cloth:'#1a0a1a',cloth2:'#0a000a',belt:'#3a2a3a',hat:'#2a1a2a',pants:'#1a0a1a'}},
  bat:{name:'鬼魂·血蝠',hp:2750,atk:60,spd:150,reach:75,exp:15,weapon:'fist',scale:0.75,maxMp:20,ghost:true,pal:{skin:'#3a1a3a',cloth:'#2a0a2a',cloth2:'#1a001a',belt:'#4a2a4a',hat:'#3a1a3a',pants:'#2a0a2a'}},
  tiger:{name:'魔兽·白虎',hp:10000,atk:140,spd:100,reach:105,exp:45,weapon:'fist',scale:1.3,maxMp:35,beast:true,pal:{skin:'#e8e0d0',cloth:'#d0c8b0',cloth2:'#b0a890',belt:'#f0e8d8',hat:'#e8e0d0',pants:'#d0c8b0'}},
  dragon:{name:'魔兽·青龙',hp:15000,atk:175,spd:90,reach:140,exp:60,weapon:'spear',scale:1.4,maxMp:70,beast:true,pal:{skin:'#2a6a4a',cloth:'#1a5a3a',cloth2:'#0a4a2a',belt:'#3a7a5a',hat:'#2a6a4a',pants:'#1a5a3a'}},
  phoenix:{name:'神兽·朱雀',hp:12500,atk:160,spd:110,reach:120,exp:55,weapon:'blade',scale:1.35,maxMp:65,beast:true,pal:{skin:'#cc2200',cloth:'#aa1100',cloth2:'#880000',belt:'#ff4400',hat:'#cc2200',pants:'#aa1100'}},
  qilin:{name:'神兽·麒麟',hp:20000,atk:190,spd:80,reach:135,exp:70,weapon:'sword',scale:1.5,maxMp:80,beast:true,pal:{skin:'#c8a040',cloth:'#b08830',cloth2:'#987020',belt:'#d8b050',hat:'#c8a040',pants:'#b08830'}},
  demon_soldier:{name:'阴兵·魔兵',hp:9000,atk:125,spd:85,reach:100,exp:35,weapon:'blade',scale:1.15,maxMp:30,undead:true,pal:{skin:'#4a1a2a',cloth:'#3a0a1a',cloth2:'#2a000a',belt:'#5a2a3a',hat:'#4a1a2a',pants:'#3a0a1a'}},
  demon_mage:{name:'阴兵·魔将',hp:12500,atk:150,spd:75,reach:115,exp:50,weapon:'sword',scale:1.3,maxMp:80,undead:true,pal:{skin:'#3a0a3a',cloth:'#2a002a',cloth2:'#1a001a',belt:'#4a1a4a',hat:'#3a0a3a',pants:'#2a002a'}},
  ghost:{name:'鬼魂·幽灵',hp:4000,atk:110,spd:140,reach:85,exp:30,weapon:'fist',scale:1.0,maxMp:50,ghost:true,pal:{skin:'#a0c0e0',cloth:'#80a0c0',cloth2:'#6080a0',belt:'#b0d0f0',hat:'#a0c0e0',pants:'#80a0c0'}},
  skeleton:{name:'阴兵·骷髅将军',hp:10000,atk:140,spd:70,reach:120,exp:42,weapon:'sword',scale:1.25,maxMp:35,undead:true,pal:{skin:'#e0d8c0',cloth:'#8a8070',cloth2:'#6a6050',belt:'#a09880',hat:'#e0d8c0',pants:'#8a8070'}},
  tree_demon:{name:'妖怪·树妖',hp:14000,atk:110,spd:40,reach:140,exp:45,weapon:'spear',scale:1.45,maxMp:40,monster:true,pal:{skin:'#3a5a2a',cloth:'#2a4a1a',cloth2:'#1a3a0a',belt:'#4a6a3a',hat:'#3a5a2a',pants:'#2a4a1a'}},
  thunder_god:{name:'天神·雷神',hp:25000,atk:210,spd:95,reach:140,exp:100,boss:true,weapon:'dual',scale:1.55,maxMp:120,god:true,pal:{skin:'#d0c0ff',cloth:'#4030aa',cloth2:'#302088',belt:'#e0d0ff',hat:'#8070cc',pants:'#4030aa'}},
  fire_god:{name:'天神·火神',hp:27500,atk:225,spd:85,reach:145,exp:110,boss:true,weapon:'blade',scale:1.6,maxMp:130,god:true,pal:{skin:'#ff8040',cloth:'#cc3300',cloth2:'#aa2200',belt:'#ffaa60',hat:'#ff6020',pants:'#cc3300'}},
  dark_lord:{name:'魔尊',hp:40000,atk:250,spd:100,reach:150,exp:200,boss:true,weapon:'dual',scale:1.7,maxMp:150,god:true,pal:{skin:'#2a0a2a',cloth:'#1a001a',cloth2:'#0a000a',belt:'#4a1a4a',hat:'#3a0a3a',pants:'#1a001a'}},

  /* ============================================================
     ★ 变体怪：复用同一套精灵图，用 tint 换色 + 新数值 / 新定位，
       把「一个模型」变成「多个物种」。既省美术成本，又不重复。
     ============================================================ */
  bandit_archer:{name:'怪物·山贼弓手',hp:3600,atk:65,spd:92,reach:155,exp:16,weapon:'spear',scale:0.95,maxMp:30,
    tint:'hue-rotate(200deg) saturate(1.15)',pal:{skin:'#f0d9b8',cloth:'#2a5a7a',cloth2:'#1a3a5a',belt:'#2a1a10',hat:'#1a3a4a',pants:'#2a1a10'}},
  wolf_frost:{name:'怪物·霜狼',hp:5750,atk:105,spd:142,reach:85,exp:26,weapon:'fist',scale:1.0,maxMp:25,animal:true,
    tint:'hue-rotate(160deg) brightness(1.18) saturate(0.8)',pal:{skin:'#cfe4f0',cloth:'#a8c8dc'}},
  skeleton_mage:{name:'阴兵·骨咒师',hp:9750,atk:155,spd:78,reach:125,exp:48,weapon:'sword',scale:1.2,maxMp:85,undead:true,
    tint:'hue-rotate(260deg) saturate(1.2)',pal:{skin:'#e0d8c0',cloth:'#5a4a7a'}},
  ghost_wraith:{name:'鬼魂·怨魄',hp:7750,atk:175,spd:152,reach:95,exp:44,weapon:'fist',scale:1.05,maxMp:60,ghost:true,
    tint:'hue-rotate(300deg) saturate(1.35)',pal:{skin:'#c0a0e0',cloth:'#8060b0'}},
  spider_queen:{name:'妖怪·蛛后',hp:21500,atk:190,spd:80,reach:145,exp:92,weapon:'spear',scale:1.5,maxMp:60,monster:true,
    tint:'hue-rotate(40deg) saturate(1.25)',pal:{skin:'#3a1a2a',cloth:'#5a1a2a'}},
  tiger_thunder:{name:'魔兽·雷纹白虎',hp:24500,atk:230,spd:122,reach:110,exp:112,weapon:'fist',scale:1.45,maxMp:50,beast:true,
    tint:'hue-rotate(190deg) brightness(1.22)',pal:{skin:'#e8f0ff',cloth:'#c0d0e8'}},
  dragon_flame:{name:'魔兽·赤炎龙',hp:32000,atk:260,spd:100,reach:148,exp:132,weapon:'spear',scale:1.55,maxMp:95,beast:true,
    tint:'hue-rotate(-70deg) saturate(1.45)',pal:{skin:'#7a2a1a',cloth:'#cc4422'}},
  phoenix_dark:{name:'神兽·玄冥鸟',hp:29000,atk:250,spd:132,reach:122,exp:145,weapon:'blade',scale:1.45,maxMp:85,beast:true,
    tint:'hue-rotate(180deg) brightness(0.92) saturate(1.2)',pal:{skin:'#202a3a',cloth:'#3a4a6a'}},
  void_lord:{name:'墟界·灯魔',hp:70000,atk:310,spd:112,reach:158,exp:450,boss:true,weapon:'dual',scale:1.85,maxMp:200,god:true,
    tint:'hue-rotate(280deg) saturate(1.35)',pal:{skin:'#1a0a2a',cloth:'#2a0a3a'}},

  /* ============================================================
     ★ 十二生肖小怪（秘境五境专属，专属精灵图 + 专属数值）
       子鼠/丑牛/寅虎(虎)/卯兔/辰龙(龙)/巳蛇(蛇)/午马/未羊/申猴/酉鸡/戌狗/亥猪
     ============================================================ */
  zrat:{name:'生肖·鬼门鼠妖',hp:13000,atk:190,spd:150,reach:95,exp:120,weapon:'blade',scale:1.0,maxMp:45,ghost:true,
    pal:{skin:'#5a6a5a',cloth:'#3a4a3a',cloth2:'#2a3a2a',belt:'#6a7a5a',hat:'#5a6a5a',pants:'#3a4a3a'}},
  zox:{name:'生肖·铁壁蛮牛',hp:24000,atk:260,spd:60,reach:115,exp:140,weapon:'fist',scale:1.35,maxMp:40,animal:true,
    pal:{skin:'#2a2a2a',cloth:'#3a3a3a',cloth2:'#222',belt:'#8a7a4a',hat:'#3a3a3a',pants:'#2a2a2a'}},
  zrabbit:{name:'生肖·月刃玉兔',hp:11500,atk:230,spd:175,reach:90,exp:130,weapon:'dual',scale:1.0,maxMp:55,monster:true,
    pal:{skin:'#e8e8f0',cloth:'#c8d0e8',cloth2:'#a8b0d0',belt:'#e8f0ff',hat:'#e8e8f0',pants:'#c8d0e8'}},
  zhorse:{name:'生肖·烈焰天马',hp:17000,atk:240,spd:165,reach:110,exp:135,weapon:'fist',scale:1.3,maxMp:50,beast:true,
    pal:{skin:'#cc4418',cloth:'#aa2a00',cloth2:'#881a00',belt:'#ff8830',hat:'#cc4418',pants:'#aa2a00'}},
  zgoat:{name:'生肖·石皮羝羊',hp:26000,atk:220,spd:55,reach:105,exp:140,weapon:'fist',scale:1.3,maxMp:40,animal:true,
    pal:{skin:'#8a8a8a',cloth:'#6a6a6a',cloth2:'#4a4a4a',belt:'#b08830',hat:'#8a8a8a',pants:'#6a6a6a'}},
  zmonkey:{name:'生肖·夜叉毒猴',hp:15000,atk:250,spd:140,reach:130,exp:135,weapon:'spear',scale:1.1,maxMp:60,monster:true,
    pal:{skin:'#2a1a1a',cloth:'#4a2a5a',cloth2:'#2a0a3a',belt:'#6a4a7a',hat:'#2a1a1a',pants:'#4a2a5a'}},
  zrooster:{name:'生肖·赤冠金鸡',hp:14000,atk:225,spd:155,reach:95,exp:130,weapon:'fist',scale:1.15,maxMp:45,animal:true,
    pal:{skin:'#d04010',cloth:'#b08010',cloth2:'#906008',belt:'#ff6020',hat:'#d04010',pants:'#b08010'}},
  zdog:{name:'生肖·冥狱犬',hp:16000,atk:245,spd:170,reach:95,exp:135,weapon:'fist',scale:1.1,maxMp:55,ghost:true,
    pal:{skin:'#1a1a24',cloth:'#14141e',cloth2:'#0a0a12',belt:'#4a3a6a',hat:'#1a1a24',pants:'#14141e'}},
  zboar:{name:'生肖·崩山豪猪',hp:23000,atk:270,spd:75,reach:110,exp:145,weapon:'fist',scale:1.3,maxMp:40,animal:true,
    pal:{skin:'#2a201a',cloth:'#1a1410',cloth2:'#0a0806',belt:'#6a3a2a',hat:'#2a201a',pants:'#1a1410'}},

  /* ============================================================
     ★ 秘境神话五 Boss（专属模型，对应秘境一~五）
     ============================================================ */
  abthunder:{name:'子帝·玄夜雷君',hp:42500,atk:300,spd:105,reach:150,exp:600,boss:true,weapon:'dual',scale:1.8,maxMp:170,god:true,
    pal:{skin:'#d0c0ff',cloth:'#302066',cloth2:'#201048',belt:'#c0b0ff',hat:'#6050aa',pants:'#302066'}},
  abbull:{name:'丑罡·铁壁牛魔',hp:47500,atk:330,spd:75,reach:155,exp:650,boss:true,weapon:'axe',scale:1.9,maxMp:150,boss2:true,
    pal:{skin:'#4a3020',cloth:'#6a5220',cloth2:'#40300a',belt:'#b08830',hat:'#6a5220',pants:'#40300a'}},
  abtiger:{name:'寅啸·风虎麒麟',hp:45000,atk:310,spd:150,reach:140,exp:620,boss:true,weapon:'fist',scale:1.75,maxMp:160,beast:true,
    pal:{skin:'#e8f0f0',cloth:'#88c8c8',cloth2:'#50a0a0',belt:'#c0f0f0',hat:'#e8f0f0',pants:'#88c8c8'}},
  abdragon:{name:'辰帝·渊火龙皇',hp:50000,atk:350,spd:110,reach:160,exp:700,boss:true,weapon:'spear',scale:1.85,maxMp:180,god:true,
    pal:{skin:'#cc6618',cloth:'#aa3a08',cloth2:'#801a00',belt:'#ffcc44',hat:'#cc6618',pants:'#aa3a08'}},
  abserpent:{name:'巳祖·万毒蛇渊',hp:55000,atk:370,spd:85,reach:165,exp:750,boss:true,weapon:'spear',scale:1.9,maxMp:190,monster:true,
    pal:{skin:'#2a5a2a',cloth:'#1a3a1a',cloth2:'#0a2a0a',belt:'#8a4a9a',hat:'#2a5a2a',pants:'#1a3a1a'}},

  /* ============================================================
     ★ 秘境神话新三 Boss（60 级终极秘境，专属模型 + 专属技能）
       烛龙 abzhulong —— 山海经烛九阴：人面龙身，睁眼为昼闭眼为夜
       饕餮 abtaotie  —— 四凶之首：青铜纹贪兽，有首无身，食人未咽
       鲲鹏 abkunpeng —— 北冥有鱼，化而为鸟，其翼若垂天之云
     ============================================================ */
  abzhulong:{name:'烛帝·烛九阴',hp:60000,atk:395,spd:95,reach:165,exp:800,boss:true,weapon:'dual',scale:1.95,maxMp:200,god:true,
    pal:{skin:'#e8b04a',cloth:'#a01818',cloth2:'#701010',belt:'#ffb04a',hat:'#c82818',pants:'#701010'}},
  abtaotie:{name:'凶兽·饕餮',hp:66000,atk:420,spd:78,reach:170,exp:850,boss:true,weapon:'fist',scale:2.0,maxMp:180,boss2:true,
    pal:{skin:'#4a6a3a',cloth:'#3a5a2a',cloth2:'#2a4a1a',belt:'#8a7a4a',hat:'#4a6a3a',pants:'#3a5a2a'}},
  abkunpeng:{name:'北冥·鲲鹏',hp:72000,atk:445,spd:130,reach:160,exp:900,boss:true,weapon:'blade',scale:2.05,maxMp:220,god:true,
    pal:{skin:'#2a4a7a',cloth:'#1a3a6a',cloth2:'#0a2a52',belt:'#7ac8ff',hat:'#2a4a7a',pants:'#1a3a6a'}}
};
