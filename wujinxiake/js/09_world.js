/* ===== 世界配置 ===== */
const GY_TOP = 470, GY_BOTTOM = 665;
const GY_DEPTH = GY_BOTTOM - GY_TOP;
/* ★★ v80 竖向 5 身位轨道制：玩家与怪物只能站在 5 条固定 y 轨道上。
   视觉站位与命中判定共用同一个 lane，杜绝「看起来打到了却没伤害」。
   轨道覆盖角色可站立的完整纵深，间距 40 世界像素（约 1 个身位）。 */
const LANE_COUNT = 5;
const LANE_TOP = GY_TOP + 25;          /* 495：最上（最远）轨道 */
const LANE_BOTTOM = GY_BOTTOM - 10;    /* 655：最下（最近）轨道 */
const LANE_GAP = (LANE_BOTTOM - LANE_TOP) / (LANE_COUNT - 1);
const LANE_Y = [LANE_TOP, LANE_TOP+LANE_GAP, LANE_TOP+LANE_GAP*2, LANE_TOP+LANE_GAP*3, LANE_BOTTOM];
function laneY(i){ return LANE_Y[clamp(Math.round(i)||0, 0, LANE_COUNT-1)]; }
function nearestLane(y){ return clamp(Math.round((y - LANE_TOP) / LANE_GAP), 0, LANE_COUNT-1); }
/* 兼容尚未带 lane 字段的实体（老存档 / 特殊召唤物） */
function entLane(o){ return (o && o.lane !== undefined && o.lane !== null) ? clamp(Math.round(o.lane),0,LANE_COUNT-1) : nearestLane(o ? o.y : LANE_TOP); }
/* ★★ v80 敌人 AI 纵向追击：一次只切换一条轨道（带冷却），不再连续 y 移动 */
function steerEnemyLane(e, target, dt){
  if(!e || !target) return;
  if((e.laneCd || 0) > 0){ e.laneCd -= dt; return; }
  if(e.lane === undefined || e.lane === null) e.lane = nearestLane(e.y);
  const want = entLane(target);
  const cur = entLane(e);
  if(want === cur) return;
  e.lane = clamp(cur + Math.sign(want - cur), 0, LANE_COUNT-1);
  e.laneCd = 0.26;  /* 切轨冷却：给玩家反应时间，也避免整波怪瞬间对齐 */
  /* ★ v81：y 交给 approachLaneY 平滑追上，不再瞬间吸附 */
}
/* ★★ v85 身位平滑过渡：lane 瞬时切换，视觉 y 用「临界阻尼弹簧」连续追轨道。
   - 保留速度 o.laneVy：按住上下连续切轨时，上一格的速度带进下一格，不会每格先减速停住再重新起步（解决“一钝一钝”）。
   - 解析解积分，低帧率也稳定，不会因 dt 大而过冲。
   - 判定完全走 lane（见 meleeHitRect / 投射物碰撞），过渡期间命中依旧准确。 */
function approachLaneY(o, dt, rate){
  if(!o) return;
  const target = laneY(entLane(o));
  const d = Math.max(0, Math.min(dt || 0.016, 0.1));
  const omega = rate || 22;
  if(o.laneVy === undefined || o.laneVy === null || !isFinite(o.laneVy)) o.laneVy = 0;
  let x = o.y - target;               /* 位移：起点相对目标 */
  /* 瞬移/换房等大跨度直接吸附，避免弹簧拉出一条长距离飞行 */
  if(Math.abs(x) > 120){ o.y = target; o.laneVy = 0; return; }
  const v0 = o.laneVy;
  const e = Math.exp(-omega * d);
  const B = v0 + omega * x;
  x = (x + B * d) * e;
  const v = (v0 - omega * B * d) * e;
  if(Math.abs(x) < 0.4 && Math.abs(v) < 3){ o.y = target; o.laneVy = 0; }
  else { o.y = target + x; o.laneVy = v; }
}
/* ★★ v86 玩家纵向恒速滑行：弹簧虽然连续，但速度仍会随距离衰减到接近 0 再被下一格重新加速，
   实测逐帧位移在 0.5~7.4px 之间起伏，肉眼仍有"一格一顿"。这里改成匀速追轨道：
   目标每 0.12s 前进一格(40px)，速度取 LANE_GAP/0.12，恰好无缝衔接，速度曲线是平的。 */
/* 0.128s = 60fps 下整整 8 帧，和计时器实际触发节奏对齐，避免每格出现半帧变速 */
const LANE_GLIDE_INTERVAL = 0.128;
const LANE_GLIDE_SPEED = LANE_GAP / LANE_GLIDE_INTERVAL;
function glideLaneY(o, dt, pxPerSec){
  if(!o) return;
  const target = laneY(entLane(o));
  const d = Math.max(0, Math.min(dt || 0.016, 0.1));
  const diff = target - o.y;
  const speed = pxPerSec || LANE_GLIDE_SPEED;
  const step = speed * d;
  if(Math.abs(diff) <= step){ o.y = target; o.laneVy = 0; }
  else { const dir = Math.sign(diff); o.y += dir * step; o.laneVy = dir * speed; }
}
const WORLD_L = 70, WORLD_R = VW - 70;
/* ★ DNF 式房间：每个房间是一段独立的世界宽度，清空后走到右侧传送门进入下一房间 */
const ROOM_WIDTH = 1800;
const ROOM_TOTAL = 4;          /* 3 个普通房间 + 1 个 BOSS 房间 */
function depthScale(y){ return 0.78 + clamp((y-GY_TOP)/GY_DEPTH, 0, 1) * 0.42; }

const WEAPON_ID_BY_IDX = ['sword','blade','spear','fist','herb','axe','talisman','cauldron','zither','shadow','beast','frost'];
const WEAPONS = [
  { id:'sword', name:'青锋剑', color:'#9fe6ff', atkMul:1.0, dmgType:'phys',
    combo:[ {type:'thrust',dmg:0.8,reach:115,windup:0.05,strike:0.05,recover:0.10,kb:120,sound:'swordSwing'},{type:'upcut',dmg:0.9,reach:110,windup:0.06,strike:0.06,recover:0.12,kb:150,sound:'swordSwing'},{type:'sweep',dmg:1.0,reach:120,windup:0.08,strike:0.06,recover:0.14,kb:180,sound:'swordSwing'},{type:'chop',dmg:1.2,reach:125,windup:0.10,strike:0.08,recover:0.18,kb:250,sound:'swordSwing'},{type:'slam',dmg:2.5,reach:140,windup:0.15,strike:0.10,recover:0.30,kb:450,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'剑开天门',key:'1',cost:12,cd:2.5,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'基础剑技',desc:'裂空召唤飞剑，自九天坠落重击目标'},
      {name:'剑二十三',key:'2',cost:22,cd:5.5,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.1,src:'基础剑技',desc:'剑意化形，二十三道剑影连续斩击'},
      {name:'万剑归宗',key:'3',cost:38,cd:13.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:3.8,src:'基础剑技',desc:'万剑齐发覆盖战场，大招级范围伤害'},
      {name:'独孤九剑',key:'4',cost:26,cd:11.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:6.0,src:'金庸《笑傲江湖》· 独孤求败',desc:'分身化九，九人各执一剑；剑成齐出，九柄实剑脱手飞斩最强之敌——无招胜有招'},
      {name:'诛仙剑阵',key:'5',cost:45,cd:16.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:10.9,src:'萧鼎《诛仙》· 诛仙剑阵',desc:'四剑自天而降插入地面围成剑阵，地面剑气横向贯穿扫射，最终四剑齐鸣爆阵'},
      {name:'剑来',key:'6',cost:70,cd:26.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'烽火戏诸侯《剑来》',desc:'天开一线，万剑垂落——天地皆为我剑'}
    ] },
  { id:'blade', name:'斩马刀', color:'#ff8a4a', atkMul:1.35, dmgType:'phys',
    combo:[ {type:'chop',dmg:1.1,reach:110,windup:0.10,strike:0.08,recover:0.15,kb:180,sound:'bladeSwing'},{type:'sweep',dmg:1.2,reach:120,windup:0.10,strike:0.08,recover:0.15,kb:220,sound:'bladeSwing'},{type:'upcut',dmg:1.3,reach:115,windup:0.12,strike:0.08,recover:0.18,kb:260,sound:'bladeSwing'},{type:'chop',dmg:1.5,reach:130,windup:0.15,strike:0.10,recover:0.20,kb:350,sound:'bladeSwing'},{type:'slam',dmg:3.2,reach:150,windup:0.20,strike:0.10,recover:0.40,kb:600,launch:true,sound:'bladeSwing'} ],
    skills:[
      {name:'修罗斩',key:'1',cost:14,cd:3.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'基础刀技',desc:'修罗一刀，向前方斩出炽烈刀气'},
      {name:'五龙御天刀',key:'2',cost:25,cd:6.0,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'基础刀技',desc:'五柄本命刀腾空，依次俯冲劈落'},
      {name:'血刃风暴',key:'3',cost:40,cd:14.5,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.1,src:'基础刀技',desc:'化身血色风暴，持续撕裂周围一切'},
      {name:'阿鼻道三刀',key:'4',cost:28,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:6.1,src:'《天下第一》· 归海一刀',desc:'一刀断魂，二刀绝命，三刀直堕阿鼻地狱'},
      {name:'傲寒六诀',key:'5',cost:48,cd:17.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.5,src:'《风云》· 聂风',desc:'六诀连斩，刀意冰封——寒彻天地'},
      {name:'焰分噬浪尺',key:'6',cost:75,cd:28.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:20.0,src:'天蚕土豆《斗破苍穹》· 药老',desc:'巨尺劈落，焰分噬浪——天地为之一分'}
    ] },
  { id:'spear', name:'破军枪', color:'#ffd96a', atkMul:1.15, dmgType:'phys',
    combo:[ {type:'thrust',dmg:0.9,reach:150,windup:0.05,strike:0.04,recover:0.08,kb:140,sound:'spearThrust'},{type:'upcut',dmg:0.9,reach:145,windup:0.06,strike:0.05,recover:0.10,kb:160,sound:'spearThrust'},{type:'chop',dmg:1.1,reach:155,windup:0.08,strike:0.06,recover:0.12,kb:180,sound:'spearThrust'},{type:'sweep',dmg:1.3,reach:170,windup:0.10,strike:0.08,recover:0.16,kb:280,sound:'spearThrust'},{type:'thrust',dmg:2.6,reach:190,windup:0.15,strike:0.08,recover:0.30,kb:480,launch:true,sound:'spearThrust'} ],
    skills:[
      {name:'灭世枪法',key:'1',cost:15,cd:3.8,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'基础枪技',desc:'枪出如龙，一往无前的贯穿突刺'},
      {name:'混元十三枪',key:'2',cost:25,cd:5.8,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.1,src:'基础枪技',desc:'十三连枪封死退路，枪枪致命'},
      {name:'万枪归宗',key:'3',cost:40,cd:13.5,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:3.9,src:'基础枪技',desc:'万枪自天而降，覆盖整片战场'},
      {name:'百鸟朝凤枪',key:'4',cost:26,cd:9.5,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.4,src:'三国 · 童渊传赵云',desc:'枪尖化百鸟，朝凤而鸣——百鸟绕身，一枪穿心'},
      {name:'暴雨梨花枪',key:'5',cost:46,cd:16.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:10.2,src:'杨家枪法 · 《说唐》',desc:'枪影如暴雨梨花，密不透风，无处可避'},
      {name:'蓝银霸王枪',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:17.0,src:'唐家三少《斗罗大陆》',desc:'蓝银草缠身定敌，霸王枪自天而降贯穿，蓝银之力三环爆发'}
    ] },
  { id:'fist', name:'龙拳', color:'#ffcc33', atkMul:0.95, dmgType:'phys',
    combo:[ {type:'wardOff',dmg:0.8,reach:115,windup:0.12,strike:0.05,recover:0.07,kb:100,sound:'fistPunch'},{type:'rollback',dmg:0.8,reach:110,windup:0.11,strike:0.05,recover:0.06,kb:110,sound:'fistPunch'},{type:'press',dmg:1.0,reach:120,windup:0.13,strike:0.06,recover:0.08,kb:150,sound:'fistPunch'},{type:'push',dmg:1.3,reach:125,windup:0.15,strike:0.07,recover:0.10,kb:220,sound:'fistPunch'},{type:'cloudHands',dmg:2.4,reach:135,windup:0.20,strike:0.10,recover:0.18,kb:400,launch:true,sound:'fistPunch'} ],
    skills:[
      {name:'真气弹',key:'1',cost:12,cd:2.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'基础拳技',desc:'凝聚真气轰出，快速灵活的基础技能'},
      {name:'九霄御雷诀',key:'2',cost:22,cd:5.0,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'基础拳技',desc:'引九霄天雷贯穿目标，附带麻痹'},
      {name:'佛怒火莲',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'天蚕土豆《斗破苍穹》',desc:'掌心凝莲，火莲飞出砸敌，命中绽放成花，留下火海'},
      {name:'八极崩',key:'4',cost:25,cd:9.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.9,src:'天蚕土豆《斗破苍穹》· 萧炎',desc:'八段暗劲层层叠加，最后一崩山石俱裂'},
      {name:'大天造化掌',key:'5',cost:50,cd:18.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:12.2,src:'《斗破苍穹》· 天阶斗技',desc:'一掌造化，覆压天地——掌落之处皆成焦土'},
      {name:'炁体源流',key:'6',cost:80,cd:30.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:19.0,src:'米二《一人之下》· 八奇技',desc:'炁之极致，万法之源——炁柱冲天，荡尽群敌'}
    ] }
,{ id:'herb', name:'百草药囊', color:'#7ed957', atkMul:0.98, dmgType:'magic',
    combo:[ {type:'sweep',dmg:0.80,reach:112,windup:0.05,strike:0.05,recover:0.09,kb:110,sound:'swordSwing'},{type:'thrust',dmg:0.85,reach:118,windup:0.06,strike:0.05,recover:0.10,kb:120,sound:'swordSwing'},{type:'sweep',dmg:0.95,reach:122,windup:0.07,strike:0.06,recover:0.12,kb:150,sound:'swordSwing'},{type:'chop',dmg:1.15,reach:128,windup:0.09,strike:0.07,recover:0.15,kb:200,sound:'swordSwing'},{type:'slam',dmg:2.40,reach:142,windup:0.14,strike:0.10,recover:0.26,kb:380,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'青囊掷露',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'基础药技',desc:'掷出青囊药露，落地炸开一滩腐蚀毒浆'},
      {name:'藤缠百草',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'基础药技',desc:'藤蔓破土而出，一路缠绕到目标脚下'},
      {name:'七毒噬骨',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'药毒双修 · 七毒经',desc:'七枚毒丹绕敌盘旋，逐一炸开，蚀骨钻心'},
      {name:'九花玉露丸',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.1,src:'金庸《射雕英雄传》· 黄药师',desc:'九花玉露丸化雨，回复自身并震退四周敌人'},
      {name:'千蛛万毒手',key:'5',cost:46,cd:16.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:10.8,src:'金庸《倚天屠龙记》· 蛛儿',desc:'万毒随掌而出，毒蛛噬体，持续溃烂'},
      {name:'神农百草·万物归毒',key:'6',cost:70,cd:26.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:17.5,src:'《神农本草经》· 神农氏',desc:'尝尽百草，通世间药性——一念生，一念枯，万物尽归毒'}
    ] },
  { id:'axe', name:'开山斧', color:'#ffb04a', atkMul:1.42, dmgType:'phys',
    combo:[ {type:'chop',dmg:1.20,reach:120,windup:0.12,strike:0.08,recover:0.16,kb:200,sound:'bladeSwing'},{type:'chop',dmg:1.25,reach:126,windup:0.12,strike:0.09,recover:0.17,kb:220,sound:'bladeSwing'},{type:'sweep',dmg:1.35,reach:136,windup:0.14,strike:0.09,recover:0.19,kb:260,sound:'bladeSwing'},{type:'upcut',dmg:1.50,reach:130,windup:0.15,strike:0.10,recover:0.22,kb:320,sound:'bladeSwing'},{type:'slam',dmg:3.60,reach:156,windup:0.22,strike:0.12,recover:0.40,kb:640,launch:true,sound:'bladeSwing'} ],
    skills:[
      {name:'劈山式',key:'1',cost:14,cd:3.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.6,src:'基础斧技',desc:'举斧过顶，一斧竖劈而下，斧刃裂地成沟'},
      {name:'三板斧',key:'2',cost:24,cd:5.6,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'《隋唐演义》· 程咬金',desc:'劈脑门、剔牙、掏耳朵——三斧过后再无第四斧'},
      {name:'旋风斧',key:'3',cost:38,cd:12.5,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.3,src:'基础斧技',desc:'原地旋身，巨斧扫出一圈斧气'},
      {name:'巨灵劈山',key:'4',cost:26,cd:9.5,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'《西游记》· 巨灵神',desc:'双手抡斧横抡一扫，一斧扫平一整排'},
      {name:'刑天舞干戚',key:'5',cost:48,cd:17.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.3,src:'《山海经》· 刑天',desc:'无头亦舞干戚，战意不灭，越战越勇'},
      {name:'盘古开天·混沌初判',key:'6',cost:75,cd:28.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.5,src:'《三五历纪》· 盘古',desc:'一斧分天地，清浊自此判——混沌初开，万物始生'}
    ] },
  { id:'talisman', name:'黄符', color:'#ffe066', atkMul:1.02, dmgType:'magic',  /* ★v206 练习模式技能对将臣 +30%（不变）、鬼王/妖圣 +20% */
    combo:[ {type:'thrust',dmg:0.80,reach:122,windup:0.05,strike:0.04,recover:0.09,kb:110,sound:'swordSwing'},{type:'sweep',dmg:0.85,reach:128,windup:0.06,strike:0.05,recover:0.10,kb:130,sound:'swordSwing'},{type:'thrust',dmg:0.95,reach:132,windup:0.07,strike:0.05,recover:0.12,kb:160,sound:'swordSwing'},{type:'sweep',dmg:1.20,reach:138,windup:0.09,strike:0.07,recover:0.16,kb:220,sound:'swordSwing'},{type:'slam',dmg:2.50,reach:148,windup:0.15,strike:0.10,recover:0.28,kb:420,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'定身符',key:'1',cost:12,cd:2.6,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.4,src:'基础符法',desc:'一符贴上，敌人定在原地动弹不得'},
      {name:'五雷符',key:'2',cost:22,cd:5.4,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'基础符法',desc:'五道雷符同时引爆，电光穿身'},
      {name:'万符朝宗',key:'3',cost:38,cd:13.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'基础符法',desc:'万张符纸如雪落下，覆盖整片战场'},
      {name:'神剑御雷真诀',key:'4',cost:28,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.9,src:'萧鼎《诛仙》· 青云门',desc:'以符引雷，雷化神剑，一剑破空'},
      {name:'急急如律令',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'《西游记》· 道门真言',desc:'太上老君急急如律令——天兵借法，神将现身'},
      {name:'万鬼符阵·九幽黄泉',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'《聊斋志异》· 燕赤霞',desc:'九幽黄泉开，万鬼听符令，自地底爬出'}
    ] },
  { id:'cauldron', name:'青铜药鼎', color:'#ff7a4a', atkMul:1.18, dmgType:'magic',
    combo:[ {type:'chop',dmg:1.00,reach:118,windup:0.09,strike:0.07,recover:0.14,kb:170,sound:'bladeSwing'},{type:'sweep',dmg:1.05,reach:124,windup:0.10,strike:0.07,recover:0.15,kb:190,sound:'bladeSwing'},{type:'chop',dmg:1.15,reach:128,windup:0.11,strike:0.08,recover:0.17,kb:220,sound:'bladeSwing'},{type:'upcut',dmg:1.35,reach:132,windup:0.13,strike:0.09,recover:0.20,kb:280,sound:'bladeSwing'},{type:'slam',dmg:2.90,reach:148,windup:0.18,strike:0.11,recover:0.32,kb:520,launch:true,sound:'bladeSwing'} ],
    skills:[
      {name:'掷鼎',key:'1',cost:13,cd:2.8,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'基础丹术',desc:'本命鼎脱手飞出，砸中即炉火炸开'},
      {name:'鼎镇山河',key:'2',cost:24,cd:5.8,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'基础丹术',desc:'药鼎腾空放大，当头压落，鼎口喷火成环'},
      {name:'三昧金丹',key:'3',cost:38,cd:13.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.4,src:'《西游记》· 太上老君',desc:'三枚真火金丹依次飞出，命中炸开成一朵朵火莲'},
      {name:'九转金丹',key:'4',cost:27,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.7,src:'《西游记》· 太上老君',desc:'九转金丹出炉，丹香四溢，服之伤势尽复'},
      {name:'九丹神火罩',key:'5',cost:48,cd:17.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.3,src:'《封神演义》· 太乙真人',desc:'九枚金丹环罩敌阵，本命鼎倒扣成罩，罩内丹火焚尽'},
      {name:'八卦炉·炼天煮海',key:'6',cost:76,cd:28.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.5,src:'《西游记》· 太上老君',desc:'八卦阵纹铺开，本命鼎倒扣天地，炉火冲天、金丹如雨'}
    ] },
  { id:'zither', name:'焦尾琴', color:'#b388ff', atkMul:1.05, dmgType:'magic',
    combo:[ {type:'sweep',dmg:0.80,reach:118,windup:0.05,strike:0.05,recover:0.09,kb:110,sound:'swordSwing'},{type:'thrust',dmg:0.85,reach:124,windup:0.06,strike:0.05,recover:0.10,kb:120,sound:'swordSwing'},{type:'sweep',dmg:0.95,reach:128,windup:0.07,strike:0.06,recover:0.12,kb:150,sound:'swordSwing'},{type:'chop',dmg:1.15,reach:134,windup:0.09,strike:0.07,recover:0.15,kb:200,sound:'swordSwing'},{type:'slam',dmg:2.50,reach:148,windup:0.15,strike:0.10,recover:0.28,kb:420,launch:true,sound:'swordSwing'} ],
        skills:[
      {name:'高山流水',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'《列子·汤问》· 伯牙子期',desc:'巍巍高山压顶，洋洋流水荡敌——两道琴音先后而至'},
      {name:'余音绕梁',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'《列子·汤问》· 韩娥',desc:'一曲既罢，余音绕梁——音波三叠回荡绞杀四周，终章轰然炸开'},
      {name:'十面埋伏',key:'3',cost:38,cd:13.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'琵琶古曲《十面埋伏》· 垓下之围',desc:'四面楚歌，杀机四伏——八方伏兵虚影合围，音刃三波齐落'},
      {name:'阳春白雪',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.3,src:'古曲《阳春白雪》· 师旷',desc:'阳春煦雪涤尘——荡退群敌并回复自身两成半气血'},
      {name:'胡笳十八拍',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'《胡笳十八拍》· 蔡文姬',desc:'十八拍声声泣血——音刃连闪十八拍，音浪六重叠涌拍碎敌阵'},
      {name:'广陵散',key:'6',cost:0,cd:10.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'《晋书》· 嵇康绝响',desc:'临刑索琴，曲终绝响——四道音罡横扫天地俱寂，绝响震慑全场'}
    ] },
  { id:'shadow', name:'双影匕', color:'#ff5fa2', atkMul:1.30, dmgType:'phys',
    combo:[ {type:'thrust',dmg:0.85,reach:105,windup:0.04,strike:0.04,recover:0.08,kb:100,sound:'swordSwing'},{type:'sweep',dmg:0.90,reach:110,windup:0.05,strike:0.05,recover:0.09,kb:120,sound:'swordSwing'},{type:'thrust',dmg:1.00,reach:112,windup:0.06,strike:0.05,recover:0.11,kb:140,sound:'swordSwing'},{type:'sweep',dmg:1.25,reach:118,windup:0.08,strike:0.07,recover:0.15,kb:200,sound:'swordSwing'},{type:'slam',dmg:2.70,reach:130,windup:0.14,strike:0.09,recover:0.26,kb:400,launch:true,sound:'swordSwing'} ],
        skills:[
      {name:'图穷匕见',key:'1',cost:12,cd:2.2,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'《战国策》· 荆轲刺秦',desc:'化影掠至敌后，图穷匕见——双匕交叉一击重创'},
      {name:'藏形匿影',key:'2',cost:20,cd:14.0,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'《鬼谷子》· 藏形匿影',desc:'隐入暗影，敌人无法伤你分毫——隐身中出招即破隐，破隐一击必定暴击'},
      {name:'见血封喉',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'《刺客列传》· 毒匕一脉',desc:'淬毒双匕封喉定身，血毒三袭攻心'},
      {name:'以血还血',key:'4',cost:26,cd:9.5,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'《刺客列传》· 血影一脉',desc:'穿敌而过汲取鲜血——伤敌愈己，血煞余波两段追击'},
      {name:'鱼肠匕现',key:'5',cost:48,cd:17.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.2,src:'《刺客列传》· 专诸刺王僚',desc:'鱼肠藏刃自天而降——匕雨三落，一匕穿甲炸裂'},
      {name:'白虹贯日',key:'6',cost:75,cd:28.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:19.0,src:'《战国策》· 聂政刺韩傀',desc:'聂政之刺韩傀，白虹贯日——遁影十天裂，十字双斩一击贯日'}
    ] },
  { id:'beast', name:'兽魂铃', color:'#35d0ba', atkMul:1.20, dmgType:'phys',
    combo:[ {type:'chop',dmg:1.05,reach:120,windup:0.09,strike:0.07,recover:0.14,kb:170,sound:'bladeSwing'},{type:'sweep',dmg:1.10,reach:126,windup:0.10,strike:0.07,recover:0.15,kb:190,sound:'bladeSwing'},{type:'chop',dmg:1.20,reach:130,windup:0.11,strike:0.08,recover:0.17,kb:220,sound:'bladeSwing'},{type:'upcut',dmg:1.40,reach:134,windup:0.13,strike:0.09,recover:0.20,kb:280,sound:'bladeSwing'},{type:'slam',dmg:3.00,reach:150,windup:0.18,strike:0.11,recover:0.32,kb:520,launch:true,sound:'bladeSwing'} ],
        skills:[
      {name:'哮天犬',key:'1',cost:12,cd:2.6,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'《西游记》· 二郎神',desc:'摇铃唤出哮天犬，兽魂扑咬重创敌人'},
      {name:'九尾魅火',key:'2',cost:22,cd:5.4,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'《山海经》· 青丘九尾',desc:'九尾狐火萦身绽开——魅焰三荡灼敌，终章火莲盛放'},
      {name:'白虎啸风',key:'3',cost:38,cd:12.5,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.3,src:'《山海经》· 白虎',desc:'风从虎啸——啸风横扫震退四方，慑服定身'},
      {name:'玄武镇岳',key:'4',cost:26,cd:9.5,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.7,src:'《山海经》· 玄武',desc:'玄武镇地坚如磐岳——震慑四方定身并回复两成气血'},
      {name:'朱雀焚天',key:'5',cost:48,cd:17.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.3,src:'《山海经》· 朱雀',desc:'朱雀展翅燎原——火径铺地，焚天两波吞噬一切'},
      {name:'四象归宗',key:'6',cost:75,cd:28.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.5,src:'《礼记》· 四象',desc:'青龙白虎朱雀玄武依次降临各显神通，四象归一踏碎敌阵'}
    ] },
  { id:'frost', name:'冰魄杖', color:'#7fb2ff', atkMul:1.08, dmgType:'magic',
    combo:[ {type:'thrust',dmg:0.80,reach:120,windup:0.05,strike:0.04,recover:0.09,kb:110,sound:'swordSwing'},{type:'sweep',dmg:0.85,reach:126,windup:0.06,strike:0.05,recover:0.10,kb:130,sound:'swordSwing'},{type:'thrust',dmg:0.95,reach:130,windup:0.07,strike:0.05,recover:0.12,kb:160,sound:'swordSwing'},{type:'sweep',dmg:1.20,reach:136,windup:0.09,strike:0.07,recover:0.16,kb:220,sound:'swordSwing'},{type:'slam',dmg:2.50,reach:146,windup:0.15,strike:0.10,recover:0.28,kb:420,launch:true,sound:'swordSwing'} ],
        skills:[
      {name:'北冥玄冰',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'《庄子·逍遥游》· 北冥',desc:'北冥寒气凝锥，三度破空而出'},
      {name:'冰魄银针',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'《神雕侠侣》· 李莫愁',desc:'杖尖迸出银针如雨，三轮攒射寒毒入骨'},
      {name:'雪拥蓝关',key:'3',cost:38,cd:13.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'《左迁至蓝关》· 韩愈',desc:'雪拥蓝关马不前——冰浪吞敌，冻敌于原地'},
      {name:'千里冰封',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.6,src:'《沁园春·雪》',desc:'千里冰封——三重冰环层层冻土封敌'},
      {name:'万里雪飘',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'《沁园春·雪》',desc:'万里雪飘——雪龙盘旋推进，风雪三压终章炸裂'},
      {name:'广寒降世',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'《淮南子》· 嫦娥奔月',desc:'广寒宫自九天而降——寒狱三震，万籁俱灭再无生机'}
    ] },
  { id:'archer', name:'彤弓', color:'#ffcf5a', atkMul:1.08, dmgType:'phys',
    combo:[ {type:'thrust',dmg:1.0,reach:200,windup:0.05,strike:0.05,recover:0.10,kb:120,sound:'swordSwing'},{type:'upcut',dmg:1.1,reach:210,windup:0.06,strike:0.06,recover:0.12,kb:150,sound:'swordSwing'},{type:'sweep',dmg:1.2,reach:220,windup:0.08,strike:0.06,recover:0.14,kb:180,sound:'swordSwing'},{type:'chop',dmg:1.4,reach:230,windup:0.10,strike:0.08,recover:0.18,kb:250,sound:'swordSwing'},{type:'slam',dmg:2.8,reach:240,windup:0.15,strike:0.10,recover:0.30,kb:450,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'百步穿杨',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'《史记》· 养由基',desc:'一箭穿云，百步之外取敌首级'},
      {name:'一箭双雕',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'《北史》· 长孙晟',desc:'一箭贯双雕，两道金光分射前后'},
      {name:'后羿射日',key:'3',cost:38,cd:13.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'《淮南子》· 后羿',desc:'彤弓素矰，九日陨落——天火箭雨覆盖战场'},
      {name:'辕门射戟',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.6,src:'《三国演义》· 吕布',desc:'辕门一箭正中画戟小枝，箭气贯穿千军'},
      {name:'万箭归宗',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'《水浒传》· 花荣',desc:'漫天箭雨自九天倾落，万箭所指无处可逃'},
      {name:'落日神弓',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'《山海经》· 彤弓素矰',desc:'一箭落日，天崩地裂——神弓一开，日月无光'}
    ] },
  { id:'monkey', name:'禅杖', color:'#ffcf6a', atkMul:1.18, dmgType:'phys',
    combo:[ {type:'chop',dmg:1.2,reach:130,windup:0.08,strike:0.07,recover:0.13,kb:200,sound:'bladeSwing'},{type:'sweep',dmg:1.3,reach:140,windup:0.09,strike:0.07,recover:0.15,kb:240,sound:'bladeSwing'},{type:'upcut',dmg:1.4,reach:135,windup:0.10,strike:0.08,recover:0.16,kb:280,sound:'bladeSwing'},{type:'chop',dmg:1.6,reach:145,windup:0.12,strike:0.09,recover:0.18,kb:350,sound:'bladeSwing'},{type:'slam',dmg:3.4,reach:160,windup:0.16,strike:0.10,recover:0.36,kb:600,launch:true,sound:'bladeSwing'} ],
    skills:[
      {name:'横扫千军',key:'1',cost:14,cd:2.8,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.6,src:'少林基础棍法',desc:'禅杖横扫一片，杖风裂地'},
      {name:'金钟罩',key:'2',cost:24,cd:5.6,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'少林七十二绝技 · 金钟罩',desc:'金钟护体，佛光三叠震退四方'},
      {name:'狮子吼',key:'3',cost:38,cd:12.5,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.3,src:'少林七十二绝技 · 狮子吼',desc:'佛门狮子吼，金光如雷震彻群邪'},
      {name:'伏魔禅杖',key:'4',cost:28,cd:9.5,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'少林伏魔禅杖',desc:'禅杖暴涨万丈，挟佛光当头砸落'},
      {name:'少林棍法',key:'5',cost:48,cd:17.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.3,src:'少林 · 五虎棍法',desc:'棍影翻飞如龙，金光炸裂伏群魔'},
      {name:'金刚伏魔',key:'6',cost:75,cd:28.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.5,src:'少林 · 金刚伏魔神通',desc:'金刚法相现世，禅杖一击定乾坤'}
    ] },
  { id:'strategist', name:'羽扇', color:'#8fd0ff', atkMul:1.0, dmgType:'magic',
    combo:[ {type:'thrust',dmg:0.9,reach:200,windup:0.05,strike:0.05,recover:0.10,kb:100,sound:'swordSwing'},{type:'upcut',dmg:1.0,reach:210,windup:0.06,strike:0.06,recover:0.12,kb:130,sound:'swordSwing'},{type:'sweep',dmg:1.1,reach:220,windup:0.08,strike:0.06,recover:0.14,kb:160,sound:'swordSwing'},{type:'chop',dmg:1.3,reach:230,windup:0.10,strike:0.08,recover:0.18,kb:200,sound:'swordSwing'},{type:'slam',dmg:2.5,reach:240,windup:0.15,strike:0.10,recover:0.30,kb:380,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'锦囊妙计',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'《三国演义》· 诸葛亮',desc:'锦囊化金光飞出，算无遗策'},
      {name:'借东风',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'《三国演义》· 赤壁',desc:'呼啸东风卷起，风刃割裂敌阵'},
      {name:'火烧赤壁',key:'3',cost:38,cd:13.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'《三国演义》· 赤壁之战',desc:'连环船起火，火海吞噬连环'},
      {name:'八阵图',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.6,src:'《三国演义》· 诸葛亮',desc:'八门金锁阵现，困敌于阵中'},
      {name:'空城计',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'《三国演义》· 诸葛亮',desc:'抚琴退敌，琴音化阵震慑群雄'},
      {name:'星落五丈原',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'《三国演义》· 诸葛亮殒星',desc:'将星陨落，天火焚尽五丈原'}
    ] },
  { id:'painter', name:'狼毫笔', color:'#ff7a8a', atkMul:1.02, dmgType:'magic',
    combo:[ {type:'thrust',dmg:0.9,reach:200,windup:0.05,strike:0.05,recover:0.10,kb:100,sound:'swordSwing'},{type:'upcut',dmg:1.0,reach:210,windup:0.06,strike:0.06,recover:0.12,kb:130,sound:'swordSwing'},{type:'sweep',dmg:1.1,reach:220,windup:0.08,strike:0.06,recover:0.14,kb:160,sound:'swordSwing'},{type:'chop',dmg:1.3,reach:230,windup:0.10,strike:0.08,recover:0.18,kb:200,sound:'swordSwing'},{type:'slam',dmg:2.5,reach:240,windup:0.15,strike:0.10,recover:0.30,kb:380,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'楷书临摹',key:'1',cost:0,cd:12,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'丹青临摹',desc:'临摹：按此键弹出宣纸米字格，随机汉字的楷书字帖供摹写（鼠标左键/手指）；按像的程度扣目标最大生命：评分严格：与字帖几乎完全重合（92分）才神似、80分形似、60分尚可；刷图神似34%/形似22%/尚可10%/走形2.5%，练习模式×0.42（神似约14%/形似9%/尚可4%/走形1%，6字全神似合计约91%）；书写不限时，期间凝神减伤60%；写完点「完成」结算。无蓝耗，冷却12秒。'},
      {name:'隶书临摹',key:'2',cost:0,cd:12,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'丹青临摹',desc:'临摹·隶书：扁平隶意字帖，评分同上（刷图神似34%/形似22%/尚可10%/走形2.5%，练习模式×0.42），隶书×1.05；无蓝耗，冷却12秒。'},
      {name:'行书临摹',key:'3',cost:0,cd:12,unlock:1,plannedUnlock:1,maxLv:12,spCost:8,spStep:1,power:4.2,src:'丹青临摹',desc:'临摹·行书：斜势连笔字帖，评分同上，行书×1.10；无蓝耗，冷却12秒。'},
      {name:'魏碑临摹',key:'4',cost:0,cd:12,unlock:1,plannedUnlock:1,maxLv:15,spCost:10,spStep:2,power:5.6,src:'丹青临摹',desc:'临摹·魏碑：方硬厚重字帖，评分同上，魏碑×1.05；无蓝耗，冷却12秒。'},
      {name:'圆体临摹',key:'5',cost:0,cd:12,unlock:1,plannedUnlock:1,maxLv:12,spCost:14,spStep:2,power:11.0,src:'丹青临摹',desc:'临摹·圆体：圆润幼圆字帖，评分同上（刷图神似34%/形似22%/尚可10%/走形2.5%，练习模式×0.42）；无蓝耗，冷却12秒。'},
      {name:'狂草临摹',key:'6',cost:0,cd:20,unlock:1,plannedUnlock:1,maxLv:10,spCost:18,spStep:2,power:18.0,src:'丹青临摹',desc:'临摹·狂草：狂草字形笔势奔放连绵、斜向飞动、大小错落，最难摹写；评分同上（神似92分/形似80分/尚可60分，需与字帖几乎完全重合才得高分）但伤害×1.35（刷图神似最高40%最大生命，练习模式×0.42神似封顶约17%）；书写不限时，写完点「完成」结算，冷却20秒。'}
    ] },
  { id:'poet', name:'折扇', color:'#8ff0c8', atkMul:1.10, dmgType:'phys',
    combo:[ {type:'thrust',dmg:1.0,reach:120,windup:0.05,strike:0.05,recover:0.10,kb:120,sound:'swordSwing'},{type:'upcut',dmg:1.1,reach:115,windup:0.06,strike:0.06,recover:0.12,kb:150,sound:'swordSwing'},{type:'sweep',dmg:1.2,reach:125,windup:0.08,strike:0.06,recover:0.14,kb:180,sound:'swordSwing'},{type:'chop',dmg:1.4,reach:130,windup:0.10,strike:0.08,recover:0.18,kb:250,sound:'swordSwing'},{type:'slam',dmg:2.8,reach:140,windup:0.15,strike:0.10,recover:0.30,kb:450,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'将进酒·出题',key:'1',cost:0,cd:20,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.6,src:'诗词问答',desc:'出题：头顶浮出一句诗词上句，5/6 为下句选项；刷图小怪答对即秒杀、答错扣半血；Boss与练习模式按连对递增扣血20%→22%→25%→30%（四连对共97%），答错仅5%且连对清零、5秒内不能再出题。四题键不分大小，各20秒冷却。题库563组名句，易/中/难混合出题（每4题2易1中1难）。'},
      {name:'举杯邀月·出题',key:'2',cost:0,cd:20,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'诗词问答',desc:'出题：头顶浮出一句诗词上句，5/6 为下句选项；刷图小怪答对即秒杀、答错扣半血；Boss与练习模式按连对递增扣血20%→22%→25%→30%（四连对共97%），答错仅5%且连对清零、5秒内不能再出题。四题键不分大小，各20秒冷却。题库563组名句，易/中/难混合出题（每4题2易1中1难）。'},
      {name:'青莲扇舞·出题',key:'3',cost:0,cd:20,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.3,src:'诗词问答',desc:'出题：头顶浮出一句诗词上句，5/6 为下句选项；刷图小怪答对即秒杀、答错扣半血；Boss与练习模式按连对递增扣血20%→22%→25%→30%（四连对共97%），答错仅5%且连对清零、5秒内不能再出题。四题键不分大小，各20秒冷却。题库563组名句，易/中/难混合出题（每4题2易1中1难）。'},
      {name:'十步杀一人·出题',key:'4',cost:0,cd:20,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'诗词问答',desc:'出题：头顶浮出一句诗词上句，5/6 为下句选项；刷图小怪答对即秒杀、答错扣半血；Boss与练习模式按连对递增扣血20%→22%→25%→30%（四连对共97%），答错仅5%且连对清零、5秒内不能再出题。四题键不分大小，各20秒冷却。题库563组名句，易/中/难混合出题（每4题2易1中1难）。'},
      {name:'墨气纵横·择句',key:'5',cost:0,cd:0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.3,src:'诗词问答',desc:'择答：出题后按 5 或 6 选择正确的下句。小怪答对秒杀、答错半血；Boss/练习模式按连对递增扣血（20%→22%→25%→30%），答错5%、连对清零并停手5秒。题库563组名句，易/中/难混合出题。'},
      {name:'谪仙下凡·择句',key:'6',cost:0,cd:0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.5,src:'诗词问答',desc:'择答：出题后按 5 或 6 选择正确的下句。小怪答对秒杀、答错半血；Boss/练习模式按连对递增扣血（20%→22%→25%→30%），答错5%、连对清零并停手5秒。题库563组名句，易/中/难混合出题。'}
    ] },
  { id:'serpent', name:'油纸伞', color:'#8fe8ff', atkMul:1.0, dmgType:'magic',
    combo:[ {type:'thrust',dmg:0.9,reach:200,windup:0.05,strike:0.05,recover:0.10,kb:100,sound:'swordSwing'},{type:'upcut',dmg:1.0,reach:210,windup:0.06,strike:0.06,recover:0.12,kb:130,sound:'swordSwing'},{type:'sweep',dmg:1.1,reach:220,windup:0.08,strike:0.06,recover:0.14,kb:160,sound:'swordSwing'},{type:'chop',dmg:1.3,reach:230,windup:0.10,strike:0.08,recover:0.18,kb:200,sound:'swordSwing'},{type:'slam',dmg:2.5,reach:240,windup:0.15,strike:0.10,recover:0.30,kb:380,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'水漫金山',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'《白蛇传》· 白素贞',desc:'水浪滔天，漫过金山寺'},
      {name:'断桥残雪',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'《白蛇传》· 断桥',desc:'断桥雪落，冰晶碎雪纷飞'},
      {name:'情深断桥',key:'3',cost:38,cd:13.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'《白蛇传》· 白素贞',desc:'千年情深，水龙卷遮天——断桥水幕困敌'},
      {name:'西湖烟雨',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.6,src:'《白蛇传》· 西湖',desc:'烟雨如丝，润物疗伤且困敌'},
      {name:'青蛇缠身',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'《白蛇传》· 小青',desc:'青蛇环绕，绞杀四方'},
      {name:'白蛇吐信',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'《白蛇传》· 白蛇',desc:'白蛇化蛟——冰龙虚影从天而降，张口喷水吞天噬地'},
    ] },
  /* ★★ v87 新增6职业：炸弹专家（远程物理·机关爆破，抛物线普攻） */
  { id:'bomber', name:'爆破弹匣', color:'#ff8a3d', atkMul:1.12, dmgType:'phys',
    combo:[ {type:'thrust',dmg:0.9,reach:240,windup:0.05,strike:0.05,recover:0.10,kb:140,sound:'swordSwing'},{type:'upcut',dmg:1.0,reach:250,windup:0.06,strike:0.06,recover:0.12,kb:170,sound:'swordSwing'},{type:'sweep',dmg:1.1,reach:260,windup:0.08,strike:0.06,recover:0.14,kb:200,sound:'swordSwing'},{type:'chop',dmg:1.3,reach:270,windup:0.10,strike:0.08,recover:0.18,kb:260,sound:'swordSwing'},{type:'slam',dmg:2.6,reach:280,windup:0.15,strike:0.10,recover:0.30,kb:430,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'引爆',key:'1',cost:0,cd:0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.0,src:'墨家机关·火器',desc:'引爆敌人身上全部炸弹；不消耗内力、没有冷却，只要有炸弹印记即可释放，层数与种类越多伤害越高'},
      {name:'燃烧弹',key:'2',cost:30,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'火铳·燃烧弹',desc:'抛物线投出2颗燃烧弹，本招不直接伤害，等引爆结算'},
      {name:'霰弹',key:'3',cost:34,cd:7.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:3.2,src:'火铳·霰弹',desc:'扇形散射安装2颗霰弹，覆盖一片区域，靠引爆叠加'},
      {name:'穿甲弹',key:'4',cost:40,cd:9.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:4.4,src:'玄铁穿甲弹',desc:'高速贯穿安装2颗穿甲弹，单颗威力极高'},
      {name:'集束弹',key:'5',cost:46,cd:14.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:6.8,src:'子母集束弹',desc:'母弹裂开分三波安装3颗集束弹，叠层速度快'},
      {name:'核弹',key:'6',cost:68,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:12.0,src:'火药–核爆极致',desc:'安装3颗核弹，单颗威力最猛；放完2-6技能后内力见底，需等回复才能再叠一轮'}
    ] },
  /* 御风客：青白风系，高机动远程法术 */
  { id:'wind', name:'风鸣羽扇', color:'#a8f0ff', atkMul:1.02, dmgType:'magic',
    combo:[ {type:'thrust',dmg:0.9,reach:230,windup:0.05,strike:0.05,recover:0.10,kb:120,sound:'swordSwing'},{type:'upcut',dmg:1.0,reach:240,windup:0.06,strike:0.06,recover:0.12,kb:150,sound:'swordSwing'},{type:'sweep',dmg:1.1,reach:250,windup:0.08,strike:0.06,recover:0.14,kb:180,sound:'swordSwing'},{type:'chop',dmg:1.3,reach:260,windup:0.10,strike:0.08,recover:0.18,kb:220,sound:'swordSwing'},{type:'slam',dmg:2.5,reach:270,windup:0.15,strike:0.10,recover:0.30,kb:360,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'风刃',key:'1',cost:12,cd:2.3,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'扶摇·风',desc:'青白弯月风刃破空切出'},
      {name:'御风诀',key:'2',cd:5.0,cost:22,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'列子·御风',desc:'气旋缠身，风缚敌人并增伤下一招'},
      {name:'风卷残云',key:'3',cost:36,cd:11.5,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.0,src:'风卷残云',desc:'漏斗龙席卷向敌人，卷吸一切'},
      {name:'天罡风阵',key:'4',cost:26,cd:9.8,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.6,src:'天罡风阵',desc:'回旋风刃首尾相连成阵，绞杀四方'},
      {name:'鹏翼九霄',key:'5',cost:46,cd:16.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'大鹏展翅',desc:'鹏翼遮天，青白风刃如羽倾泻'},
      {name:'扶摇·风灭苍穹',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'庄子·逍遥游',desc:'风眼撕开苍穹，灭世风暴吞噬天地'}
    ] },
  /* 息壤：赭黄石系，近战法术坦克 */
  { id:'earth', name:'息壤法印', color:'#c9a227', atkMul:1.06, dmgType:'magic',
    combo:[ {type:'thrust',dmg:1.0,reach:200,windup:0.06,strike:0.06,recover:0.12,kb:150,sound:'swordSwing'},{type:'upcut',dmg:1.1,reach:210,windup:0.07,strike:0.06,recover:0.14,kb:180,sound:'swordSwing'},{type:'sweep',dmg:1.2,reach:220,windup:0.09,strike:0.07,recover:0.16,kb:210,sound:'swordSwing'},{type:'chop',dmg:1.4,reach:230,windup:0.11,strike:0.09,recover:0.20,kb:270,sound:'swordSwing'},{type:'slam',dmg:2.8,reach:240,windup:0.16,strike:0.11,recover:0.32,kb:450,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'石笋破土',key:'1',cost:12,cd:2.5,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'厚土·岩',desc:'石笋自地面刺出，戳穿敌人'},
      {name:'厚土岩甲',key:'2',cost:22,cd:5.4,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'山海经·息壤',desc:'岩甲覆身镇压群敌，震地并增伤下一招'},
      {name:'崩山裂地',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.0,src:'崩山裂地',desc:'地浪翻涌开裂，巨岩随地面隆起'},
      {name:'土遁移形',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'五行·土遁',desc:'土遁突进，于敌脚下破土而出'},
      {name:'万岩囚笼',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'万岩囚笼',desc:'万岩合围成笼，困锁碾杀'},
      {name:'后土·镇岳封天',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'后土娘娘',desc:'地脉巨掌破土擎天，镇岳封天'}
    ] },
  /* 将臣：暗红血系；★v202 练习模式首次倒地起身恢复20%生命后，技能与普攻按伤害30%吸血 */
  { id:'jiangshi', name:'尸王血爪', color:'#c8324a', atkMul:1.035, dmgType:'phys',  /* ★v181 整体攻击力下调10%（原1.15→1.035） */
    combo:[ {type:'thrust',dmg:1.0,reach:205,windup:0.06,strike:0.06,recover:0.12,kb:160,sound:'swordSwing'},{type:'upcut',dmg:1.1,reach:215,windup:0.07,strike:0.06,recover:0.14,kb:190,sound:'swordSwing'},{type:'sweep',dmg:1.2,reach:225,windup:0.09,strike:0.07,recover:0.16,kb:220,sound:'swordSwing'},{type:'chop',dmg:1.4,reach:235,windup:0.11,strike:0.09,recover:0.20,kb:280,sound:'swordSwing'},{type:'slam',dmg:2.8,reach:245,windup:0.16,strike:0.11,recover:0.32,kb:460,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'血爪',key:'1',cost:11,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.6,src:'尸王·血',desc:'暗红血爪撕裂；练习模式首次尸变倒地并起身恢复20%生命后，技能与普攻按实际伤害30%吸血'},
      {name:'尸气缠身',key:'2',cost:20,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.4,src:'尸气',desc:'尸气侵蚀削弱敌人，强化下一招'},
      {name:'僵身冲撞',key:'3',cost:34,cd:11.5,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'僵尸扑跃',desc:'僵身直扑猛撞，击飞前方'},
      {name:'百尸夜行',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'百尸夜行',desc:'唤来尸群四散扑咬'},
      {name:'血月尸海',key:'5',cost:44,cd:16.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'血月',desc:'血月当空，尸海翻涌吞没'},
      {name:'将臣·不死身',key:'6',cost:68,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'尸王将臣',desc:'尸王真身显现，不死之躯碾压一切；首次血条清零后起身恢复20%生命，此后技能与普攻在练习模式吸血30%'}
    ] },
  /* 鬼王：幽绿冥系，远程法术控场 */
  { id:'ghost', name:'森罗鬼杖', color:'#39d9a0', atkMul:1.02, dmgType:'magic',
    combo:[ {type:'thrust',dmg:0.9,reach:240,windup:0.05,strike:0.05,recover:0.10,kb:130,sound:'swordSwing'},{type:'upcut',dmg:1.0,reach:250,windup:0.06,strike:0.06,recover:0.12,kb:160,sound:'swordSwing'},{type:'sweep',dmg:1.1,reach:260,windup:0.08,strike:0.06,recover:0.14,kb:190,sound:'swordSwing'},{type:'chop',dmg:1.3,reach:270,windup:0.10,strike:0.08,recover:0.18,kb:240,sound:'swordSwing'},{type:'slam',dmg:2.5,reach:280,windup:0.15,strike:0.10,recover:0.30,kb:380,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'鬼火引路',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'幽冥鬼火',desc:'幽绿鬼火飘向敌人，附体灼烧'},
      {name:'勾魂索',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'黑白无常·勾魂索',desc:'锁魂链缚住敌人，定身并增伤下一招'},
      {name:'万鬼噬',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.0,src:'万鬼噬身',desc:'地面鬼影钻出，群鬼撕咬'},
      {name:'鬼将协战',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'鬼将',desc:'判官鬼将挥笔协战，朱笔勾魂'},
      {name:'阴兵借道',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'阴兵借道',desc:'阴兵列阵冲锋，幽冥铁骑踏过'},
      {name:'森罗殿·鬼王临世',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'森罗殿',desc:'鬼门洞开，鬼王虚影临世吞噬众生'}
    ] },
  /* 妖圣：妖紫兽系，近战物理变形爆发 */
  { id:'demon', name:'万妖骨刃', color:'#c04aff', atkMul:1.20, dmgType:'phys',
    combo:[ {type:'thrust',dmg:1.0,reach:210,windup:0.06,strike:0.06,recover:0.12,kb:170,sound:'swordSwing'},{type:'upcut',dmg:1.1,reach:220,windup:0.07,strike:0.06,recover:0.14,kb:200,sound:'swordSwing'},{type:'sweep',dmg:1.2,reach:230,windup:0.09,strike:0.07,recover:0.16,kb:230,sound:'swordSwing'},{type:'chop',dmg:1.4,reach:240,windup:0.11,strike:0.09,recover:0.20,kb:290,sound:'swordSwing'},{type:'slam',dmg:2.9,reach:250,windup:0.16,strike:0.11,recover:0.32,kb:470,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'妖气爪',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.6,src:'妖气',desc:'妖紫气爪撕裂，叠加妖气'},
      {name:'妖相毕露',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.4,src:'妖相',desc:'兽瞳威压震慑，妖相叠层增伤'},
      {name:'牛魔撞山',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'牛魔王',desc:'牛魔虚影俯身撞山，蛮力冲撞'},
      {name:'九尾妖火',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'九尾狐',desc:'九条狐火尾横扫，妖焰焚身'},
      {name:'大鹏镇世',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'大鹏金翅雕',desc:'大鹏振翅镇世，金翅妖刃倾泻'},
      {name:'齐天·妖圣临世',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'齐天大圣',desc:'七大圣虚影齐现，妖圣临世横扫六合'}
    ] },
  /* ★★ v135 新增9职业武器（可玩基础版） */
  { id:'judge', name:'判官笔', color:'#9b6dff', atkMul:1.05, dmgType:'magic',
    combo:[ {type:'thrust',dmg:0.9,reach:210,windup:0.06,strike:0.05,recover:0.11,kb:150,sound:'swordSwing'},{type:'upcut',dmg:1.0,reach:220,windup:0.07,strike:0.06,recover:0.13,kb:180,sound:'swordSwing'},{type:'sweep',dmg:1.1,reach:230,windup:0.09,strike:0.07,recover:0.15,kb:210,sound:'swordSwing'},{type:'chop',dmg:1.3,reach:240,windup:0.11,strike:0.09,recover:0.19,kb:270,sound:'swordSwing'},{type:'slam',dmg:2.7,reach:250,windup:0.16,strike:0.11,recover:0.31,kb:440,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'判官笔',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'阴司判官笔',desc:'朱笔化紫霄笔锋，追踪敌人落下勾划'},
      {name:'生死契',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'阴司生死簿',desc:'立下生死契约，锁魂并强化下一招'},
      {name:'勾魂索',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.0,src:'黑白无常·勾魂索',desc:'紫练破空钩住敌人，拖曳锁魂'},
      {name:'铁面无私',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'判官铁面',desc:'判官威压镇落，铁面震慑四方'},
      {name:'万鬼听判',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'阴司万鬼',desc:'万鬼自地府涌出，听候判官号令吞噬敌人'},
      {name:'生死·终审判决',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'十殿阎罗·终审',desc:'生死簿翻至终页，天判落下定人生死'}
    ] },
  { id:'chess', name:'纹枰棋盘', color:'#d8c8a0', atkMul:1.03, dmgType:'magic',
    combo:[ {type:'thrust',dmg:0.9,reach:205,windup:0.06,strike:0.05,recover:0.11,kb:145,sound:'swordSwing'},{type:'upcut',dmg:1.0,reach:215,windup:0.07,strike:0.06,recover:0.13,kb:175,sound:'swordSwing'},{type:'sweep',dmg:1.1,reach:225,windup:0.09,strike:0.07,recover:0.15,kb:205,sound:'swordSwing'},{type:'chop',dmg:1.3,reach:235,windup:0.11,strike:0.09,recover:0.19,kb:265,sound:'swordSwing'},{type:'slam',dmg:2.7,reach:245,windup:0.16,strike:0.11,recover:0.31,kb:435,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'落子',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'弈道·落子',desc:'一枚奕子破空落下，精准命中敌人'},
      {name:'开局·布阵',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'棋经·布阵',desc:'五身位化为棋盘，落子成阵强化下一招'},
      {name:'车·横冲',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.0,src:'象棋·车',desc:'车棋横冲直撞，沿轨道碾压敌人'},
      {name:'马·踏营',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'象棋·马',desc:'马走日字踏营，跳跃突袭敌阵'},
      {name:'炮·隔山',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'象棋·炮',desc:'炮棋隔山打牛，越阵轰击'},
      {name:'一子定乾坤',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'棋圣·定乾坤',desc:'天外一子落下，整盘棋子齐鸣定乾坤'}
    ] },
  { id:'mirror', name:'照影水镜', color:'#7fe8ff', atkMul:1.04, dmgType:'magic',
    combo:[ {type:'thrust',dmg:0.9,reach:225,windup:0.05,strike:0.05,recover:0.10,kb:135,sound:'swordSwing'},{type:'upcut',dmg:1.0,reach:235,windup:0.06,strike:0.06,recover:0.12,kb:165,sound:'swordSwing'},{type:'sweep',dmg:1.1,reach:245,windup:0.08,strike:0.06,recover:0.14,kb:195,sound:'swordSwing'},{type:'chop',dmg:1.3,reach:255,windup:0.10,strike:0.08,recover:0.18,kb:250,sound:'swordSwing'},{type:'slam',dmg:2.6,reach:265,windup:0.15,strike:0.10,recover:0.30,kb:400,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'镜光刃',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'水镜·镜光',desc:'镜面折射两段斩击，折返命中并留下折光易伤'},
      {name:'镜界·反照',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'镜界·反照',desc:'身前镜面格挡，数秒内反弹35%受击伤害给攻击者'},
      {name:'碎镜千影',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.0,src:'镜裂·碎片',desc:'碎镜在两面镜壁间折返，多段切割并折影迷惑'},
      {name:'镜影分身',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'镜花·分身',desc:'映照两个实心镜像协同夹击，虚影承接锁定攻击'},
      {name:'万镜归一',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'万镜归一',desc:'众镜折射汇聚成一束镜光，轰击目标'},
      {name:'镜花水月',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'镜花水月',desc:'水月镜界铺开，倒影迷惑敌人并折光灼烧，收拢一击定胜负'}
    ] },
  { id:'forge', name:'天工锻锤', color:'#ff7a3d', atkMul:1.14, dmgType:'phys',
    combo:[ {type:'chop',dmg:1.0,reach:205,windup:0.08,strike:0.07,recover:0.14,kb:185,sound:'bladeSwing'},{type:'upcut',dmg:1.1,reach:215,windup:0.09,strike:0.07,recover:0.16,kb:220,sound:'bladeSwing'},{type:'sweep',dmg:1.2,reach:225,windup:0.11,strike:0.08,recover:0.18,kb:250,sound:'bladeSwing'},{type:'chop',dmg:1.4,reach:235,windup:0.13,strike:0.09,recover:0.22,kb:310,sound:'bladeSwing'},{type:'slam',dmg:2.9,reach:245,windup:0.18,strike:0.11,recover:0.34,kb:500,launch:true,sound:'bladeSwing'} ],
    skills:[
      {name:'锤击',key:'1',cost:11,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.6,src:'锻造·锤击',desc:'赤红锻锤追踪砸下，火星四溅'},
      {name:'淬火·锻锋',key:'2',cost:21,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.4,src:'锻造·淬火',desc:'武器入火淬火，锋芒大盛强化下一招'},
      {name:'火星四溅',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'炉火·星溅',desc:'锤落溅起漫天火星，灼烧敌人'},
      {name:'铁砧震地',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.9,src:'玄铁砧',desc:'重砧砸地震出裂纹，冲击四方'},
      {name:'千锤百炼',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.2,src:'千锤百炼',desc:'连续百锤叠力，最后一锤惊天'},
      {name:'天工·神兵问世',key:'6',cost:70,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.2,src:'天工开物',desc:'炉火冲天，神兵横空问世斩敌'}
    ] },
  { id:'ball', name:'玄灵皮球', color:'#ff6fae', atkMul:1.08, dmgType:'phys',
    combo:[ {type:'thrust',dmg:0.9,reach:200,windup:0.05,strike:0.05,recover:0.10,kb:155,sound:'fistPunch'},{type:'upcut',dmg:1.0,reach:210,windup:0.06,strike:0.06,recover:0.12,kb:190,sound:'fistPunch'},{type:'sweep',dmg:1.1,reach:220,windup:0.08,strike:0.06,recover:0.14,kb:225,sound:'fistPunch'},{type:'chop',dmg:1.3,reach:230,windup:0.10,strike:0.08,recover:0.18,kb:280,sound:'fistPunch'},{type:'slam',dmg:2.7,reach:240,windup:0.15,strike:0.10,recover:0.30,kb:450,launch:true,sound:'fistPunch'} ],
    skills:[
      {name:'弹射',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'妖灵·弹射',desc:'皮球弹射而出，追踪撞击敌人'},
      {name:'蓄力·弹幕',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'妖灵·蓄力',desc:'蓄力鼓胀，弹幕将至强化下一招'},
      {name:'连珠弹',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.0,src:'连珠弹',desc:'皮球连环弹跳，接连撞击敌人'},
      {name:'重磅砸落',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'重磅砸落',desc:'巨球自天砸落，重量压垮敌人'},
      {name:'漫天球雨',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'漫天球雨',desc:'漫天皮球如雨落下，弹跳轰击'},
      {name:'极限弹跳',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'妖灵·极限弹跳',desc:'蓄尽全身妖力全力一弹，巨球贯穿战场'}
    ] },
  { id:'wealth', name:'聚宝纸币', color:'#ffd23f', atkMul:1.05, dmgType:'magic',
    combo:[ {type:'thrust',dmg:0.9,reach:230,windup:0.05,strike:0.05,recover:0.10,kb:130,sound:'swordSwing'},{type:'upcut',dmg:1.0,reach:240,windup:0.06,strike:0.06,recover:0.12,kb:160,sound:'swordSwing'},{type:'sweep',dmg:1.1,reach:250,windup:0.08,strike:0.06,recover:0.14,kb:190,sound:'swordSwing'},{type:'chop',dmg:1.3,reach:260,windup:0.10,strike:0.08,recover:0.18,kb:245,sound:'swordSwing'},{type:'slam',dmg:2.6,reach:270,windup:0.15,strike:0.10,recover:0.30,kb:390,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'纸币飞镖',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'财神·纸币飞镖',desc:'红色纸币旋转飞出，追踪切割敌人'},
      {name:'招财·进宝',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'招财进宝',desc:'财运加身回复内力，强化下一招'},
      {name:'厚钞砸落',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.0,src:'成叠纸币',desc:'厚叠纸币自天砸落，砸扁敌人'},
      {name:'钞卷横扫',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'金红绸带',desc:'金红绸带卷着纸币横扫千军，密不透风'},
      {name:'散财满地',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'散财童子',desc:'漫天红色纸币撒向战场，砸得敌人无处可躲'},
      {name:'富甲天下',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'富甲天下',desc:'金红绸带旋涡卷起海量纸币，富甲天下压敌'}
    ] },
  { id:'devour', name:'饕餮巨口', color:'#a34aff', atkMul:1.13, dmgType:'phys',
    combo:[ {type:'chop',dmg:1.0,reach:205,windup:0.07,strike:0.06,recover:0.13,kb:175,sound:'fistPunch'},{type:'upcut',dmg:1.1,reach:215,windup:0.08,strike:0.06,recover:0.15,kb:205,sound:'fistPunch'},{type:'sweep',dmg:1.2,reach:225,windup:0.10,strike:0.07,recover:0.17,kb:235,sound:'fistPunch'},{type:'chop',dmg:1.4,reach:235,windup:0.12,strike:0.09,recover:0.21,kb:295,sound:'fistPunch'},{type:'slam',dmg:2.9,reach:245,windup:0.17,strike:0.11,recover:0.33,kb:480,launch:true,sound:'fistPunch'} ],
    skills:[
      {name:'厚甲·反噬',key:'1',cost:11,cd:4.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.6,src:'饕餮·反噬',desc:'反噬护甲6秒，抵御所有技能20%伤害'},
      {name:'吞纳虚空',key:'2',cost:21,cd:6.0,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.4,src:'饕餮·纳虚',desc:'吸尽场上精灵，练习模式域外+10、刷图+20碎片（仅计数，不增伤）'},
      {name:'蛊惑·丰蓝',key:'3',cost:36,cd:10.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.2,src:'蛊惑丰蓝',desc:'给敌人灌满内力，诱使其频频出招'},
      {name:'噬魂傀儡',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.9,src:'噬魂傀儡',desc:'强迫敌人自放技能直至蓝尽，被迫招式伤害-20%'},
      {name:'饕餮回春',key:'5',cost:46,cd:14.0,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.2,src:'饕餮回春',desc:'按已损失血量比例回血，越残血回复越多'},
      {name:'万噬齐发',key:'6',cost:0,cd:20.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.2,src:'万噬齐发',desc:'无需内力，有精灵即可爆发；精灵按乘方成长、不设上限，练习模式可秒杀，CD受装备冷却缩减'}
    ] },
  { id:'spin', name:'旋灵陀螺', color:'#3fe0c0', atkMul:1.09, dmgType:'phys',
    combo:[ {type:'sweep',dmg:1.0,reach:205,windup:0.05,strike:0.06,recover:0.11,kb:165,sound:'bladeSwing'},{type:'upcut',dmg:1.1,reach:215,windup:0.06,strike:0.06,recover:0.13,kb:195,sound:'bladeSwing'},{type:'sweep',dmg:1.2,reach:225,windup:0.08,strike:0.07,recover:0.15,kb:225,sound:'bladeSwing'},{type:'chop',dmg:1.4,reach:235,windup:0.10,strike:0.09,recover:0.19,kb:285,sound:'bladeSwing'},{type:'slam',dmg:2.8,reach:245,windup:0.15,strike:0.11,recover:0.31,kb:465,launch:true,sound:'bladeSwing'} ],
    skills:[
      {name:'陀螺击',key:'1',cost:12,cd:2.4,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'旋灵·陀螺击',desc:'陀螺旋飞而出，追踪切割敌人'},
      {name:'旋力·加速',key:'2',cost:22,cd:5.2,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.3,src:'旋力·加速',desc:'旋力加速蓄势，强化下一招'},
      {name:'旋风斩',key:'3',cost:36,cd:12.0,unlock:8,plannedUnlock:8,maxLv:12,spCost:8,spStep:1,power:4.0,src:'旋风斩',desc:'旋身成风刃，横扫周身敌人'},
      {name:'陀螺突进',key:'4',cost:26,cd:10.0,unlock:14,plannedUnlock:14,maxLv:15,spCost:10,spStep:2,power:5.8,src:'陀螺突进',desc:'化作巨型陀螺突进，撞飞敌人'},
      {name:'风眼',key:'5',cost:46,cd:16.5,unlock:22,plannedUnlock:22,maxLv:12,spCost:14,spStep:2,power:11.0,src:'台风风眼',desc:'掀起台风风眼，卷扯绞杀敌人'},
      {name:'天旋地转',key:'6',cost:72,cd:27.0,unlock:30,plannedUnlock:30,maxLv:10,spCost:18,spStep:2,power:18.0,src:'天旋地转',desc:'天地为之旋转，巨型陀螺风暴吞噬一切'}
    ] },
  { id:'mole', name:'捶地鼠', color:'#c89a5a', atkMul:1.15, dmgType:'phys',
    combo:[ {type:'chop',dmg:1.0,reach:200,windup:0.08,strike:0.07,recover:0.14,kb:190,sound:'bladeSwing'},{type:'upcut',dmg:1.1,reach:210,windup:0.09,strike:0.07,recover:0.16,kb:225,sound:'bladeSwing'},{type:'sweep',dmg:1.2,reach:220,windup:0.11,strike:0.08,recover:0.18,kb:255,sound:'bladeSwing'},{type:'chop',dmg:1.4,reach:230,windup:0.13,strike:0.09,recover:0.22,kb:315,sound:'bladeSwing'},{type:'slam',dmg:2.9,reach:240,windup:0.18,strike:0.11,recover:0.34,kb:510,launch:true,sound:'bladeSwing'} ],
    skills:[
      {name:'锤击·一洞',key:'1',cost:0,cd:0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.6,src:'打地鼠',desc:'打地鼠：按 1~6 敲击技能栏上方数字黑洞里冒出的老鼠；命中时捶地鼠分身跃到敌人头顶锤其老鼠虚影（场上存在捶地鼠时敌人头顶常驻老鼠虚影）。刷图：全图敌人一起结算——小怪 3 连击起直接秒杀，未满 3 连与 Boss 按目标最大生命百分比扣血（4%起每连击+1%，封顶12%）；练习模式第1击6%，之后按指数增长（每击×1.09，第10击13%），前10击累计约91%；连击达到11次本击直接消灭。敲错洞/打空/地鼠逃走断连重计。无蓝耗、无冷却。'},
      {name:'钻地·二洞',key:'2',cost:0,cd:0,unlock:1,plannedUnlock:1,maxLv:15,spCost:5,spStep:1,power:2.4,src:'打地鼠',desc:'打地鼠：按 1~6 敲击技能栏上方数字黑洞里冒出的老鼠；命中时捶地鼠分身跃到敌人头顶锤其老鼠虚影（场上存在捶地鼠时敌人头顶常驻老鼠虚影）。刷图：全图敌人一起结算——小怪 3 连击起直接秒杀，未满 3 连与 Boss 按目标最大生命百分比扣血（4%起每连击+1%，封顶12%）；练习模式第1击6%，之后按指数增长（每击×1.09，第10击13%），前10击累计约91%；连击达到11次本击直接消灭。敲错洞/打空/地鼠逃走断连重计。无蓝耗、无冷却。'},
      {name:'土刺·三洞',key:'3',cost:0,cd:0,unlock:1,plannedUnlock:1,maxLv:12,spCost:8,spStep:1,power:4.2,src:'打地鼠',desc:'打地鼠：按 1~6 敲击技能栏上方数字黑洞里冒出的老鼠；命中时捶地鼠分身跃到敌人头顶锤其老鼠虚影（场上存在捶地鼠时敌人头顶常驻老鼠虚影）。刷图：全图敌人一起结算——小怪 3 连击起直接秒杀，未满 3 连与 Boss 按目标最大生命百分比扣血（4%起每连击+1%，封顶12%）；练习模式第1击6%，之后按指数增长（每击×1.09，第10击13%），前10击累计约91%；连击达到11次本击直接消灭。敲错洞/打空/地鼠逃走断连重计。无蓝耗、无冷却。'},
      {name:'穿山·四洞',key:'4',cost:0,cd:0,unlock:1,plannedUnlock:1,maxLv:15,spCost:10,spStep:2,power:5.9,src:'打地鼠',desc:'打地鼠：按 1~6 敲击技能栏上方数字黑洞里冒出的老鼠；命中时捶地鼠分身跃到敌人头顶锤其老鼠虚影（场上存在捶地鼠时敌人头顶常驻老鼠虚影）。刷图：全图敌人一起结算——小怪 3 连击起直接秒杀，未满 3 连与 Boss 按目标最大生命百分比扣血（4%起每连击+1%，封顶12%）；练习模式第1击6%，之后按指数增长（每击×1.09，第10击13%），前10击累计约91%；连击达到11次本击直接消灭。敲错洞/打空/地鼠逃走断连重计。无蓝耗、无冷却。'},
      {name:'震荡·五洞',key:'5',cost:0,cd:0,unlock:1,plannedUnlock:1,maxLv:12,spCost:14,spStep:2,power:11.2,src:'打地鼠',desc:'打地鼠：按 1~6 敲击技能栏上方数字黑洞里冒出的老鼠；命中时捶地鼠分身跃到敌人头顶锤其老鼠虚影（场上存在捶地鼠时敌人头顶常驻老鼠虚影）。刷图：全图敌人一起结算——小怪 3 连击起直接秒杀，未满 3 连与 Boss 按目标最大生命百分比扣血（4%起每连击+1%，封顶12%）；练习模式第1击6%，之后按指数增长（每击×1.09，第10击13%），前10击累计约91%；连击达到11次本击直接消灭。敲错洞/打空/地鼠逃走断连重计。无蓝耗、无冷却。'},
      {name:'地动·六洞',key:'6',cost:0,cd:0,unlock:1,plannedUnlock:1,maxLv:10,spCost:18,spStep:2,power:18.2,src:'打地鼠',desc:'打地鼠：按 1~6 敲击技能栏上方数字黑洞里冒出的老鼠；命中时捶地鼠分身跃到敌人头顶锤其老鼠虚影（场上存在捶地鼠时敌人头顶常驻老鼠虚影）。刷图：全图敌人一起结算——小怪 3 连击起直接秒杀，未满 3 连与 Boss 按目标最大生命百分比扣血（4%起每连击+1%，封顶12%）；练习模式第1击6%，之后按指数增长（每击×1.09，第10击13%），前10击累计约91%；连击达到11次本击直接消灭。敲错洞/打空/地鼠逃走断连重计。无蓝耗、无冷却。'}
    ] },
  { id:'dice', name:'骰盅', color:'#c9a8ff', atkMul:1.0, dmgType:'magic',
    combo:[ {type:'thrust',dmg:0.4,reach:230,windup:0.05,strike:0.05,recover:0.10,kb:120,sound:'swordSwing'},{type:'upcut',dmg:0.45,reach:240,windup:0.06,strike:0.06,recover:0.12,kb:150,sound:'swordSwing'},{type:'sweep',dmg:0.5,reach:250,windup:0.08,strike:0.06,recover:0.14,kb:180,sound:'swordSwing'},{type:'chop',dmg:0.55,reach:260,windup:0.10,strike:0.08,recover:0.18,kb:220,sound:'swordSwing'},{type:'slam',dmg:0.8,reach:270,windup:0.15,strike:0.10,recover:0.30,kb:320,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'摇骰·一',key:'1',cost:40,cd:8.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'骰盅·一',desc:'摇出点数1，按敌人最大生命5%结算'},
      {name:'摇骰·二',key:'2',cost:40,cd:8.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'骰盅·二',desc:'摇出点数2，按敌人最大生命7%结算'},
      {name:'摇骰·三',key:'3',cost:40,cd:8.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'骰盅·三',desc:'摇出点数3，按敌人最大生命9%结算'},
      {name:'摇骰·四',key:'4',cost:40,cd:8.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'骰盅·四',desc:'摇出点数4，按敌人最大生命11%结算'},
      {name:'摇骰·五',key:'5',cost:40,cd:8.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'骰盅·五',desc:'摇出点数5，按敌人最大生命15%结算'},
      {name:'摇骰·六',key:'6',cost:40,cd:8.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.5,src:'骰盅·六',desc:'摇出点数6，按敌人最大生命50%结算'}
    ] },
  { id:'hoops', name:'终结者篮球', color:'#ff8a3d', atkMul:1.05, dmgType:'magic',
    combo:[ {type:'thrust',dmg:0.4,reach:230,windup:0.05,strike:0.05,recover:0.10,kb:120,sound:'swordSwing'},{type:'upcut',dmg:0.45,reach:240,windup:0.06,strike:0.06,recover:0.12,kb:150,sound:'swordSwing'},{type:'sweep',dmg:0.5,reach:250,windup:0.08,strike:0.06,recover:0.14,kb:180,sound:'swordSwing'},{type:'chop',dmg:0.55,reach:260,windup:0.10,strike:0.08,recover:0.18,kb:220,sound:'swordSwing'},{type:'slam',dmg:0.8,reach:270,windup:0.15,strike:0.10,recover:0.30,kb:320,launch:true,sound:'swordSwing'} ],
    skills:[
      {name:'变篮球',key:'1',cost:0,cd:15.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.0,src:'篮球·一',desc:'蓄力3秒霸体施法（期间10%减伤、动作锁定），刷图必定将全场敌人变为篮球（10秒内可投篮，PVP为80%概率）；变球成功不造成伤害，失败也不掉血，只是白费一次出手（冷却15秒）。成功后解锁2/3/5/6'},
      {name:'能量饮料',key:'2',cost:0,cd:12.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.0,src:'篮球·二',desc:'饮用能量饮料，投篮命中率+5%（持续15秒）；纯增益，对敌人不造成伤害；需1技能成功后解锁'},
      {name:'传球分身',key:'3',cost:0,cd:12.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.0,src:'篮球·三',desc:'传球给分身再传回，投篮命中率+8%（持续15秒）；纯增益，对敌人不造成伤害；需1技能成功后解锁'},
      {name:'中场休息',key:'4',cost:0,cd:18.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.0,src:'篮球·四',desc:'中场休息5秒：进食回复20%已损失生命，敌人定身但可以回血（只控不打，对敌人零伤害）'},
      {name:'两分投篮',key:'5',cost:0,cd:15.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.0,src:'篮球·五',desc:'两分投篮：刷图小怪直接秒杀；Boss/对手命中扣其最大生命1/2、打铁扣1/4（不吃暴击/连携/减伤，飘字显示实际比例）；需1技能成功且敌人在变球窗口内'},
      {name:'三分投篮',key:'6',cost:0,cd:15.0,unlock:1,plannedUnlock:1,maxLv:20,spCost:3,spStep:1,power:1.0,src:'篮球·六',desc:'三分投篮：刷图小怪直接秒杀；Boss/对手命中扣其最大生命2/3、打铁扣1/3（不吃暴击/连携/减伤，飘字显示实际比例）；需1技能成功且敌人在变球窗口内'}
    ] }
];

/* ★ 远程普攻武器：这些法系角色的普通攻击是发射投射物，而非近身挥击 */
/* ★ v55：神弓手也走远程普攻——后羿射出的是实体弓箭，不是贴身挥砍 */
const RANGED_BASIC_WEAPONS = { herb:1, talisman:1, cauldron:1, zither:1, frost:1, strategist:1, painter:1, serpent:1, archer:1, bomber:1, wind:1, ghost:1, judge:1, chess:1, mirror:1, wealth:1, devour:1, dice:1, hoops:1 };

/* ★★ v119 职业普攻最小间隔（秒）：整体放慢约 40%，让每一击更有分量、连击状态有存在感。
   闸门在 tryPlayerAttack 入口生效，狂点只会排队不会加快动作；连击计数只认真实打出的一击。
   保留职业快慢梯度：重武器慢而狠（斧0.72 / 刀0.62 / 鼎0.64），轻武器快而轻（匕0.34 / 拳0.36 / 剑0.42），
   远程居中（弓0.56 / 法系0.48~0.50），风系最快(0.38)。
   设计意图：攻速快的职业「单次伤害低但连击攒得快」，慢职业「攒得久但连击倍率高」，谁都不能纯靠手速。 */
const BASIC_ATK_GAP = {
  sword:0.42, blade:0.62, spear:0.50, fist:0.36, herb:0.50, axe:0.72,
  talisman:0.48, cauldron:0.64, zither:0.50, shadow:0.34, beast:0.53,
  frost:0.48, archer:0.56, monkey:0.62, strategist:0.48, painter:0.50,
  poet:0.42, serpent:0.50, bomber:0.58, wind:0.38, earth:0.64,
  jiangshi:0.56, ghost:0.50, demon:0.48,
  /* ★v135 新增9职业攻速梯度 */
  judge:0.50, chess:0.52, mirror:0.48, wealth:0.52, forge:0.62, ball:0.42, devour:0.58, spin:0.40, mole:0.66, dice:0.50
};
function basicAtkGap(p){
  const w = p && WEAPONS[p.weaponIdx];
  let gap = (w && BASIC_ATK_GAP[w.id]) ? BASIC_ATK_GAP[w.id] : 0.36;
  /* ★★v128 攻速削弱：atkSlowMul=0.5 表示攻速减半，所以实际普攻间隔翻倍。 */
  const now = G ? (G.t||0) : 0;
  if(p && (p.atkSlowUntil||0) > now) gap /= (p.atkSlowMul || 0.5);
  return gap;
}

/* ★★v128 异常状态定位与分类：把「元素/控制/持续伤害/削弱/地面痕迹/自身增益」统一成配置。
   炸弹专家(bomber)不参与这套技能状态系统，仍走安装→引爆的独立玩法。
   control=控制；damage=持续伤害；debuff=削弱；zone=地面痕迹；self=自身增益。
   slow=移动速度系数；atkSlow=攻击速度系数(0.5=攻速减半，实际间隔翻倍)；
   skillDotFlatPct=每秒造成该次技能实际伤害的比例(0.05=5%/秒)；
   dotMaxHpPctPerSec=每秒按目标最大生命扣除的比例；dur=基础持续时间。 */
const STATUS_CLASS_LABELS = {
  control:'控制', damage:'持续伤害', debuff:'削弱', zone:'地面痕迹', self:'自身增益'
};
/* ★★v133 炸弹专家异常免疫：只免疫异常状态，不免疫伤害、炸弹引爆与正常普攻结算。 */
function isAbnormalImmune(ent){
  if(!ent) return false;
  if(ent.charId === 'bomber' || ent.weaponType === 'bomber') return true;
  const w = (ent.weaponIdx !== undefined && ent.weaponIdx !== null && typeof WEAPONS !== 'undefined') ? WEAPONS[ent.weaponIdx] : null;
  return !!(w && w.id === 'bomber');
}
const ROLE_STATUS_PROFILE = {
  sword:      { element:'剑', classes:['debuff'], name:'剑痕破绽', color:'#9fe6ff', dur:3, vuln:0.15 },
  blade:      { element:'血', classes:['damage'], name:'血刃流血', color:'#ff3355', dur:3, skillDotFlatPct:0.05, trailColor:'#8b1a2b', trailR:46 },
  spear:      { element:'枪', classes:['debuff'], name:'破甲枪势', color:'#ffd96a', dur:3, weaken:0.82 },
  fist:       { element:'武', classes:['control'], name:'封穴', color:'#ffcc33', dur:3, silenceDur:2 },
  herb:       { element:'毒', classes:['damage','zone'], name:'草木流血', color:'#7ed957', dur:3, skillDotFlatPct:0.05, trailColor:'#8b1a2b', trailR:54, bindComboDur:3, pvpHealMul:0.5 },
  axe:        { element:'土', classes:['debuff'], name:'震地沉重', color:'#ffb04a', dur:6, slow:0.72 },
  talisman:   { element:'雷', classes:['damage','debuff'], name:'符雷感电', color:'#ffe066', dur:6, dotMaxHpPctPerSec:0.001, atkSlow:0.75 },
  cauldron:   { element:'火', classes:['damage','zone'], name:'丹火焚身', color:'#ff7a4a', permanent:true, dotMaxHpPctPerSec:0.005, trailColor:'#ff5a1f', trailR:58,
                blaze:{ name:'熊熊烈火', dur:5, totalMaxHpPct:0.10 } },
  zither:     { element:'音', classes:['control','debuff'], name:'乱心余音', color:'#b388ff', dur:8, slow:0.82, vuln:0.12, chaosDur:8 },
  shadow:     { element:'影', classes:['control'], name:'影盲', color:'#ff5fa2', dur:3, blindDur:3 },
  beast:      { element:'兽', classes:['damage','debuff'], name:'兽魂撕咬', color:'#ffb04a', dur:6, dotMaxHpPctPerSec:0.001, slow:0.85 },
  frost:      { element:'冰', classes:['control','debuff'], name:'寒霜侵体', color:'#8fd6ff', dur:6, slow:0.70, atkSlow:0.50, freezeComboDur:3 },
  archer:     { element:'弓', classes:['debuff'], name:'穿云标记', color:'#ffd166', dur:3, vuln:0.20 },
  monkey:     { element:'禅', classes:['debuff'], name:'禅杖封脉', color:'#ffcf5a', dur:3, weaken:0.75 },
  strategist: { element:'阵', classes:['debuff'], name:'八阵迟滞', color:'#c9a6ff', dur:6, slow:0.82, vuln:0.12 },
  painter:    { element:'墨', classes:['control'], name:'墨障', color:'#7fe0b0', dur:3, blindDur:3 },
  poet:       { element:'酒剑', classes:['debuff'], name:'醉意剑痕', color:'#7fffd4', dur:6, slow:0.85, vuln:0.12 },
  serpent:    { element:'水', classes:['control','debuff'], name:'水缚缠身', color:'#5fe0a8', dur:6, slow:0.75, bindDur:3 },
  wind:       { element:'风', classes:['debuff'], name:'罡风缠身', color:'#a8f0ff', dur:6, slow:0.82, atkSlow:0.75 },
  earth:      { element:'岩', classes:['debuff'], name:'岩重压身', color:'#c9a227', dur:6, slow:0.70 },
  jiangshi:   { element:'尸', classes:['damage','self'], name:'尸毒侵体', color:'#c8324a', dur:5, dotMaxHpPctPerSec:0.002, drain:0.02 },
  ghost:      { element:'冥', classes:['damage','debuff'], name:'幽冥蚀魂', color:'#39d9a0', dur:5, dotMaxHpPctPerSec:0.002, weaken:0.80 },
  demon:      { element:'妖', classes:['damage'], name:'妖气侵蚀', color:'#c04aff', dur:5, dotMaxHpPctPerSec:0.003 },
  /* ★v135 新增9职业异常状态；v138 差异化重命名（牵引/回响/替身/碎甲/弹跳/蚀本/噬印/拖拽/踉跄） */
  judge:      { element:'拘', classes:['debuff'], name:'拘魂牵引', color:'#9b6dff', dur:5, vuln:0.15 },
  chess:      { element:'响', classes:['debuff'], name:'落子回响', color:'#d8c8a0', dur:6, slow:0.80 },
  mirror:     { element:'影', classes:['debuff'], name:'折影替身', color:'#7fe8ff', dur:5, vuln:0.12 },
  forge:      { element:'甲', classes:['damage'], name:'淬火碎甲', color:'#ff7a3d', dur:5, skillDotFlatPct:0.05, trailColor:'#8b3a1f', trailR:50 },
  ball:       { element:'弹', classes:['control'], name:'弹簧失衡', color:'#ff6fae', dur:3, silenceDur:2 },
  wealth:     { element:'蚀', classes:['debuff'], name:'铜臭蚀本', color:'#ffd23f', dur:5, weaken:0.82 },
  devour:     { element:'噬', classes:['support'], name:'噬印', color:'#a34aff', dur:5 },
  spin:       { element:'缠', classes:['debuff'], name:'缠旋拖拽', color:'#3fe0c0', dur:6, slow:0.78, atkSlow:0.75 },
  mole:       { element:'跄', classes:['control'], name:'震耳踉跄', color:'#c89a5a', dur:3, silenceDur:2 }
};
/* 兼容旧脚本与旧注释：旧 ELEM_PASSIVE 这个名字继续指向新配置。 */
const ELEM_PASSIVE = ROLE_STATUS_PROFILE;

/* =====================================================================
 * ★ 常驻身体周边领域（被动光环）
 * 与「技能命中后挂状态」不同：领域不依赖出手，只要敌方进入角色周身
 * radius 半径即持续挂上对应元素效果；出圈后 1.2s 窗口内自然到期。
 * 字段：
 *   radius   领域半径(px)
 *   slow     减速倍率(<1，写 elemFx.slow)
 *   atkSlow  攻速倍率(<1)
 *   weaken   减攻倍率(<1，statusMark weaken)
 *   vuln     易伤加深(0~0.2，statusMark shock)
 *   bindDur  束缚秒数(禁移不禁技)
 *   rootT    全禁锢/冰冻秒数；配合 rootChance 概率触发
 *   silenceDur / blindDur / chaosDur  沉默/致盲/混乱秒数
 *   dotPct   每秒最大生命百分比 DoT
 *   drain    DoT 吸血比例(回给领域持有者)
 *   pvpControl=false：PVP 下丢弃控制类(root/bind/silence/blind/chaos)，
 *             仅保留 slow/vuln/weaken/dot，避免领域在对战中直接控死对手。
 * ===================================================================== */
const ROLE_AURA_PROFILE = {
  fist:       { name:'拳意压迫', color:'#ffcc33', element:'武', radius:120, slow:0.88, weaken:0.92 },
  sword:      { name:'剑意外溢', color:'#9fe6ff', element:'剑', radius:130, vuln:0.06 },
  blade:      { name:'刀威压身', color:'#ff8a4a', element:'血', radius:120, slow:0.86 },
  spear:      { name:'枪阵破甲', color:'#ffd96a', element:'枪', radius:130, weaken:0.90 },
  herb:       { name:'药草毒雾', color:'#7ed957', element:'毒', radius:135, dotPct:0.0015, bindDur:3, pvpControl:false },
  axe:        { name:'沉重地压', color:'#ffb04a', element:'土', radius:125, slow:0.80 },
  talisman:   { name:'雷符萦绕', color:'#ffe066', element:'雷', radius:135, dotPct:0.001, atkSlow:0.80 },
  cauldron:   { name:'丹火炉气', color:'#ff7a4a', element:'火', radius:135, dotPct:0.002 },
  zither:     { name:'琴音乱心', color:'#b388ff', element:'音', radius:140, slow:0.88, chaosDur:2, pvpControl:false },
  shadow:     { name:'暗影致盲', color:'#ff5fa2', element:'影', radius:125, blindDur:2, pvpControl:false },
  beast:      { name:'兽魂威压', color:'#ffb04a', element:'兽', radius:130, dotPct:0.001, slow:0.88 },
  frost:      { name:'寒霜结界', color:'#8fd6ff', element:'冰', radius:140, slow:0.78, rootT:3, rootChance:0.18, pvpControl:false },
  archer:     { name:'箭意标记', color:'#ffd166', element:'弓', radius:135, vuln:0.08 },
  monkey:     { name:'禅意封脉', color:'#ffcf5a', element:'禅', radius:125, weaken:0.88 },
  strategist: { name:'八阵迟滞', color:'#c9a6ff', element:'阵', radius:145, slow:0.84, vuln:0.06 },
  painter:    { name:'墨障迷目', color:'#7fe0b0', element:'墨', radius:130, blindDur:2, pvpControl:false },
  poet:       { name:'醉意剑风', color:'#7fffd4', element:'酒剑', radius:135, slow:0.88, vuln:0.06 },
  serpent:    { name:'水缚缠身', color:'#5fe0a8', element:'水', radius:135, slow:0.82, bindDur:3, pvpControl:false },
  bomber:     { name:'爆破余震', color:'#ff6f5a', element:'爆', radius:120, dotPct:0.001 },
  wind:       { name:'罡风缠身', color:'#a8f0ff', element:'风', radius:140, slow:0.84, atkSlow:0.80 },
  earth:      { name:'厚土重压', color:'#c9a227', element:'岩', radius:160, slow:0.70 },
  jiangshi:   { name:'尸毒血雾', color:'#c8324a', element:'尸', radius:130, dotPct:0.002, drain:0.30 },
  ghost:      { name:'幽冥蚀魂', color:'#39d9a0', element:'冥', radius:135, dotPct:0.002, weaken:0.85 },
  demon:      { name:'妖气侵蚀', color:'#c04aff', element:'妖', radius:135, dotPct:0.0025 },
  judge:      { name:'拘魂慑魄', color:'#9b6dff', element:'拘', radius:135, vuln:0.08, slow:0.90 },
  chess:      { name:'落子回响', color:'#d8c8a0', element:'响', radius:135, slow:0.84 },
  mirror:     { name:'镜面折光', color:'#7fe8ff', element:'影', radius:135, blindDur:1.5, pvpControl:false },
  forge:      { name:'淬火碎甲', color:'#ff7a3d', element:'甲', radius:125, dotPct:0.001, weaken:0.90 },
  ball:       { name:'弹簧失衡', color:'#ff6fae', element:'弹', radius:125, silenceDur:2, pvpControl:false },
  wealth:     { name:'铜臭蚀本', color:'#ffd23f', element:'蚀', radius:130, weaken:0.88 },
  devour:     { name:'吞噬引力', color:'#a34aff', element:'噬', radius:145, vuln:0.08, slow:0.88 },
  spin:       { name:'缠旋拖拽', color:'#3fe0c0', element:'缠', radius:130, slow:0.82, atkSlow:0.80 },
  mole:       { name:'震耳踉跄', color:'#c89a5a', element:'跄', radius:125, silenceDur:2, pvpControl:false },
  dice:       { name:'气运羁留', color:'#ff9a6a', element:'运', radius:135, vuln:0.06, slow:0.90 },
  hoops:      { name:'球场压迫', color:'#ff7a3d', element:'球', radius:130, slow:0.86 }
};

/* ★ 常驻领域整体放大倍率：判定范围与脚下法阵视觉同步 ×1.5（原半径为设计基准值）。 */
const AURA_RADIUS_MUL = 1.5;

/* ★★v210 全局异常状态时长系数：所有禁锢/束缚/禁魔/眩晕/减速等负面状态统一减半。
 * 该系数叠加在装备词条倍率之前，领域光环与技能被动状态（凡是乘 dm 的时长）自动生效。
 * 连击状态、眩晕助手、散落硬编码时长由各自施加点调用 abnDur() 统一折算。 */
const ABNORMAL_DUR_SCALE = 0.5;
function abnDur(sec){ return Math.max(0, (sec || 0) * ABNORMAL_DUR_SCALE); }
/* ★ 装备词条折算：异常强度倍率（增强减速/减攻/易伤幅度）与异常时长倍率（延长持续时间）。
 * 克制原则：强度只放大原有效果幅度、不新增硬伤硬防；时长只延长秒数；易伤封顶 0.30 防过强。 */
function statusPowerMul(src){ return 1 + ((src && src.statStatusPower) || 0) / 100; }
function statusDurMul(src){ return ABNORMAL_DUR_SCALE * (1 + ((src && src.statStatusDur) || 0) / 100); }
/* 减速/减攻倍率（<1）：向 0 方向压，幅度随强度放大；易伤（0~）：按强度放大并封顶。 */
function statusApplyMul(base, kind, pm){
  if(kind === 'vuln') return Math.min(0.30, (base || 0) * pm);
  const amt = (1 - (base || 1)) * pm;
  return Math.max(0.30, Math.min(0.99, 1 - amt));
}

/* 领域挂载：把 cfg 的元素效果写到 target 身上（不弹文字、不铺大图，
 * 视觉由脚下领域法阵 + 状态自带粒子承担）。返回是否成功挂载。 */
function applyRoleAuraStatus(target, src, cfg){
  if(!target || target.dead || target.alive === false) return false;
  if(typeof isAbnormalImmune === 'function' && isAbnormalImmune(target)) return false;
  const now = G ? (G.t||0) : 0;
  const pvp = !!(G && G.isPvp);
  const dur = abnDur(1.2);                           /* ★v210 领域状态窗口减半：出圈后自然到期 */
  const until = now + dur;
  const wid = (src && src.weaponIdx !== undefined && typeof WEAPONS !== 'undefined' && WEAPONS[src.weaponIdx]) ? WEAPONS[src.weaponIdx].id : 'unknown';
  const key = 'aura:' + wid;
  const hasControl = !!(cfg.rootT || cfg.bindDur || cfg.silenceDur || cfg.blindDur || cfg.chaosDur);
  /* PVP 下纯控制领域只保留软效果，避免光环直接控死对手 */
  const dropControl = pvp && cfg.pvpControl === false && hasControl;

  /* 装备词条：异常强度倍率 pm、异常时长倍率 dm（克制折算） */
  const pm = statusPowerMul(src), dm = statusDurMul(src);

  /* 减速：写 elemFx.slow（敌人移动结算读取） */
  if(cfg.slow){
    target.elemFx = Object.assign({}, target.elemFx||{}, {
      kind:'aura', name:cfg.name, color:cfg.color, slow:statusApplyMul(cfg.slow,'slow',pm), dot:0, until, nextTick:now+0.5
    });
  }
  /* 攻速降低 */
  if(cfg.atkSlow){
    target.atkSlowUntil = Math.max(target.atkSlowUntil||0, now+dur);
    target.atkSlowMul = statusApplyMul(cfg.atkSlow,'slow',pm);
  }
  /* 减攻 / 易伤 */
  if(cfg.weaken){
    target.statusMark = Object.assign({}, target.statusMark||{}, {kind:'weaken', atkMul:statusApplyMul(cfg.weaken,'weaken',pm), until, armAt:now, bonus:0, name:cfg.name, color:cfg.color});
  } else if(cfg.vuln){
    target.statusMark = Object.assign({}, target.statusMark||{}, {kind:'shock', bonus:statusApplyMul(cfg.vuln,'vuln',pm), until, armAt:now, name:cfg.name, color:cfg.color});
  }
  /* 束缚（禁移不禁技） */
  if(cfg.bindDur && !dropControl) target.bindUntil = Math.max(target.bindUntil||0, now+cfg.bindDur*dm);
  /* 全禁锢 / 冰冻（概率触发） */
  if(cfg.rootT && !dropControl){
    const chance = (cfg.rootChance != null) ? cfg.rootChance : 1;
    if(Math.random() < chance){
      target.rootT = Math.max(target.rootT||0, cfg.rootT*dm);
      target.rootColor = cfg.color;
    }
  }
  /* 沉默 / 致盲 / 混乱 */
  if(!dropControl){
    if(cfg.silenceDur) target.cbState = Object.assign({}, target.cbState||{}, {kind:'silence', name:cfg.name, color:cfg.color, until:now+cfg.silenceDur*dm, by:src, nextTick:0});
    else if(cfg.blindDur) target.cbState = Object.assign({}, target.cbState||{}, {kind:'blind', name:cfg.name, color:cfg.color, until:now+cfg.blindDur*dm, by:src, nextTick:0});
    else if(cfg.chaosDur) target.cbState = Object.assign({}, target.cbState||{}, {kind:'chaos', name:cfg.name, color:cfg.color, until:now+cfg.chaosDur*dm, by:src, nextTick:0});
  }
  /* DoT：roleFxList，tickRoleStatuses 每 0.5s 结算最大生命百分比并喷状态粒子 */
  if(cfg.dotPct){
    const perTickMaxHp = cfg.dotPct / 2;
    upsertRoleFx(target, {
      key, name:cfg.name, color:cfg.color, element:cfg.element||'', classes:['aura'],
      until, permanent:false, nextTick:now+0.5, perTickFlat:0, perTickMaxHp, by:src
    });
    /* 吸血：按检测间隔折算回少量血给领域持有者 */
    if(cfg.drain && src.hp !== undefined){
      const tickHeal = Math.max(1, Math.round((target.maxHp||target.hp||0) * cfg.dotPct * 0.25 * cfg.drain));
      src.hp = Math.min(src.maxHp||src.hp, src.hp + tickHeal);
    }
  }
  return true;
}

function upsertRoleFx(target, fx){
  target.roleFxList = target.roleFxList || [];
  const i = target.roleFxList.findIndex(f => f.key === fx.key);
  if(i >= 0) target.roleFxList[i] = fx;
  else target.roleFxList.push(fx);
}
/* 技能命中时挂职业状态；dealt 是本次技能最终扣血，用于炼药师/剑客这类按技能伤害结算的流血。 */
function applyElemPassive(target, src, opt, dealt){
  if(!target || target.dead || !src || src.isPlayer === false) return false;
  if(typeof isAbnormalImmune === 'function' && isAbnormalImmune(target)) return false;
  if(opt && (opt.basic || opt.bombBlast || opt.noCrit)) return false;
  const w = WEAPONS[src.weaponIdx];
  const cfg = w && ROLE_STATUS_PROFILE[w.id];
  if(!cfg || w.id === 'bomber') return false;
  const now = G ? (G.t||0) : 0;
  /* 装备词条：异常强度倍率 pm、异常时长倍率 dm（克制折算；永久状态不延长） */
  const pm = statusPowerMul(src), dm = statusDurMul(src);
  const dur = cfg.permanent ? 999999 : (cfg.dur || 3) * dm;
  const until = now + dur;
  const key = w.id + ':' + cfg.name;
  const flatTick = cfg.skillDotFlatPct ? Math.max(1, Math.round((dealt||0) * cfg.skillDotFlatPct / 2)) : 0;
  const maxTick = cfg.dotMaxHpPctPerSec ? (cfg.dotMaxHpPctPerSec / 2) : 0;
  upsertRoleFx(target, {
    key, name:cfg.name, color:cfg.color, element:cfg.element, classes:cfg.classes,
    until, permanent:!!cfg.permanent, nextTick:now + 0.5,
    perTickFlat:flatTick, perTickMaxHp:maxTick, by:src
  });
  target.elemFx = Object.assign({}, target.elemFx||{}, {
    kind:w.id, name:cfg.name, color:cfg.color,
    slow:statusApplyMul(cfg.slow || 1,'slow',pm), dot:0, until, nextTick:now + 0.5
  });
  if(cfg.atkSlow){ target.atkSlowUntil = Math.max(target.atkSlowUntil||0, now + (cfg.permanent ? 999999 : (cfg.dur||3)*dm)); target.atkSlowMul = statusApplyMul(cfg.atkSlow,'slow',pm); }
  if(cfg.bindDur) target.bindUntil = Math.max(target.bindUntil||0, now + cfg.bindDur*dm);
  if(cfg.weaken){
    target.statusMark = Object.assign({}, target.statusMark||{}, {kind:'weaken', atkMul:statusApplyMul(cfg.weaken,'weaken',pm),
      until, armAt:now, bonus:0, name:cfg.name, color:cfg.color});
  } else if(cfg.vuln){
    target.statusMark = Object.assign({}, target.statusMark||{}, {kind:'shock', bonus:statusApplyMul(cfg.vuln,'vuln',pm),
      until, armAt:now, name:cfg.name, color:cfg.color});
  }
  if(cfg.silenceDur){
    target.cbState = Object.assign({}, target.cbState||{}, {kind:'silence', name:cfg.name,
      color:cfg.color, until:now + cfg.silenceDur*dm, by:src, nextTick:0});
  } else if(cfg.chaosDur){
    target.cbState = Object.assign({}, target.cbState||{}, {kind:'chaos', name:cfg.name,
      color:cfg.color, until:now + cfg.chaosDur*dm, by:src, nextTick:0});
  } else if(cfg.blindDur){
    target.cbState = Object.assign({}, target.cbState||{}, {kind:'blind', name:cfg.name,
      color:cfg.color, until:now + cfg.blindDur*dm, by:src, nextTick:0});
  }
  if(cfg.trailColor) addEffect('poisonCloud', target.x, target.y, cfg.permanent ? 6 : (cfg.dur||3)*dm, {color:cfg.trailColor, r:cfg.trailR || 48});
  if(cfg.drain && dealt > 0 && src.hp !== undefined) src.hp = Math.min(src.maxHp||src.hp, src.hp + Math.max(1, Math.round(dealt * cfg.drain)));
  spawnText(target.x, target.y-96, 120, cfg.name, cfg.color, 16);
  return true;
}
/* ★★v131 状态视觉分类：所有职业施加的异常都映射成一种可见的“附身”外观。 */
function getRoleFxVisualKind(fx){
  const nm = (fx && fx.name) || '';
  const el = (fx && fx.element) || '';
  if(nm.indexOf('火') >= 0 || nm.indexOf('焚') >= 0 || el === '火') return 'burn';
  if(nm.indexOf('流血') >= 0 || nm.indexOf('血') >= 0 || el === '毒' || el === '血') return 'bleed';
  if(nm.indexOf('霜') >= 0 || nm.indexOf('冰') >= 0 || nm.indexOf('寒') >= 0 || el === '冰') return 'frost';
  if(nm.indexOf('雷') >= 0 || nm.indexOf('感电') >= 0 || el === '雷') return 'shock';
  if(nm.indexOf('乱心') >= 0 || nm.indexOf('混乱') >= 0) return 'chaos';
  if(nm.indexOf('缚') >= 0 || nm.indexOf('缠') >= 0 || nm.indexOf('困') >= 0 || nm.indexOf('岩') >= 0 || el === '土') return 'bind';
  if(nm.indexOf('禁') >= 0 || nm.indexOf('封') >= 0 || nm.indexOf('镇') >= 0 || nm.indexOf('禅') >= 0) return 'silence';
  if(nm.indexOf('盲') >= 0 || nm.indexOf('墨') >= 0 || nm.indexOf('影') >= 0 || el === '影') return 'blind';
  if(nm.indexOf('幽') >= 0 || nm.indexOf('魂') >= 0 || nm.indexOf('鬼') >= 0) return 'shadow';
  if(nm.indexOf('风') >= 0 || el === '风') return 'wind';
  if(nm.indexOf('破绽') >= 0 || nm.indexOf('易伤') >= 0 || nm.indexOf('标记') >= 0 || nm.indexOf('痕') >= 0) return 'vuln';
  return 'generic';
}
/* ★★v130/v131 状态粒子：持续产生“身上正在异常”的可见粒子，生成节奏由调用方的状态 until 控制。
   状态过期后这里不会再被触发，新生成的粒子寿命很短，所以视觉会跟着状态自然结束。 */
function emitRoleStatusParticles(ent, kind, color, now, heavy){
  if(!ent || typeof spawnParticles !== 'function' || !G || !G.particles) return;
  const state = ent._statusParticleAt || (ent._statusParticleAt = {});
  const gap = heavy ? 0.07 : 0.12;
  if(now < (state[kind]||0)) return;
  state[kind] = now + gap;
  const camX = (G.camera && G.camera.x) ? G.camera.x : 0;
  if(ent.x < camX - 140 || ent.x > camX + VW + 140) return;
  const midY = ent.y - (ent.h||0)*0.55 - 12;
  const headY = ent.y - (ent.h||0) - 128;
  if(kind === 'burn' || kind === 'blaze'){
    spawnParticles(ent.x + rand(-17,17), midY, heavy ? 6 : 3, {
      color:color||'#ff7a2a', angle:-Math.PI/2, spread:0.75,
      spMin:35, spMax:heavy?150:105, vh:heavy?rand(150,300):rand(90,210),
      grav:-150, lifeMin:0.24, lifeMax:heavy?0.72:0.48,
      sizeMin:2, sizeMax:heavy?6:4.5, essential:true
    });
    spawnParticles(ent.x + rand(-20,20), ent.y - 2, heavy ? 3 : 1, {
      color:'#ffd46a', angle:-Math.PI/2, spread:1.0,
      spMin:10, spMax:60, vh:rand(30,100), grav:-40,
      lifeMin:0.22, lifeMax:0.46, sizeMin:1.5, sizeMax:3.6, essential:true
    });
  } else if(kind === 'bleed'){
    spawnParticles(ent.x + rand(-16,16), midY, 2, {
      color:color||'#b31b2c', angle:Math.PI/2, spread:0.8,
      spMin:20, spMax:75, vh:rand(-40,40), grav:520,
      lifeMin:0.22, lifeMax:0.42, sizeMin:2, sizeMax:4, essential:true
    });
  } else if(kind === 'frost'){
    spawnParticles(ent.x + rand(-18,18), midY, 2, {
      color:color||'#8fd6ff', angle:-Math.PI/2, spread:1.1,
      spMin:15, spMax:60, vh:rand(20,90), grav:-30,
      lifeMin:0.28, lifeMax:0.55, sizeMin:1.5, sizeMax:3.2, essential:true
    });
  } else if(kind === 'bind'){
    spawnParticles(ent.x + rand(-22,22), midY, 3, {
      color:color||'#7ed957', angle:rand(0,TAU), spread:1.4,
      spMin:18, spMax:70, vh:rand(20,120), grav:120,
      lifeMin:0.32, lifeMax:0.65, sizeMin:2, sizeMax:4.2, essential:true
    });
  } else if(kind === 'silence'){
    spawnParticles(ent.x + rand(-20,20), headY, 2, {
      color:color||'#ffe066', angle:-Math.PI/2, spread:1.2,
      spMin:12, spMax:55, vh:rand(20,80), grav:-20,
      lifeMin:0.3, lifeMax:0.62, sizeMin:1.8, sizeMax:3.8, essential:true
    });
  } else if(kind === 'blind'){
    spawnParticles(ent.x + rand(-22,22), headY, 3, {
      color:color||'#ff5fa2', angle:rand(0,TAU), spread:1.5,
      spMin:18, spMax:80, vh:rand(-20,90), grav:40,
      lifeMin:0.24, lifeMax:0.5, sizeMin:1.6, sizeMax:3.4, essential:true
    });
  } else if(kind === 'shock'){
    spawnParticles(ent.x + rand(-18,18), midY, 4, {
      color:color||'#ffe066', angle:rand(0,TAU), spread:1.6,
      spMin:40, spMax:130, vh:rand(-30,120), grav:80,
      lifeMin:0.18, lifeMax:0.4, sizeMin:1.4, sizeMax:3, essential:true
    });
  } else if(kind === 'chaos'){
    spawnParticles(ent.x + rand(-22,22), midY, 4, {
      color:color||'#b388ff', angle:rand(0,TAU), spread:1.7,
      spMin:25, spMax:105, vh:rand(-30,120), grav:20,
      lifeMin:0.26, lifeMax:0.6, sizeMin:1.8, sizeMax:4, essential:true
    });
  } else if(kind === 'shadow' || kind === 'blind'){
    spawnParticles(ent.x + rand(-20,20), midY, 3, {
      color:color||'#a45cff', angle:rand(0,TAU), spread:1.4,
      spMin:15, spMax:65, vh:rand(10,110), grav:-20,
      lifeMin:0.35, lifeMax:0.75, sizeMin:2.5, sizeMax:5.5, essential:true
    });
  } else if(kind === 'wind' || kind === 'slow'){
    spawnParticles(ent.x + rand(-24,24), midY, 3, {
      color:color||'#a8f0ff', angle:rand(0,TAU), spread:1.2,
      spMin:25, spMax:95, vh:rand(20,100), grav:-10,
      lifeMin:0.28, lifeMax:0.58, sizeMin:1.6, sizeMax:3.6, essential:true
    });
  } else if(kind === 'vuln'){
    spawnParticles(ent.x + rand(-20,20), midY, 3, {
      color:color||'#ffd166', angle:rand(0,TAU), spread:1.2,
      spMin:18, spMax:75, vh:rand(10,90), grav:-15,
      lifeMin:0.28, lifeMax:0.6, sizeMin:1.6, sizeMax:3.6, essential:true
    });
  } else {
    spawnParticles(ent.x + rand(-18,18), midY, 2, {
      color:color||'#d8b4ff', angle:rand(0,TAU), spread:1.3,
      spMin:12, spMax:60, vh:rand(10,80), grav:-10,
      lifeMin:0.28, lifeMax:0.58, sizeMin:1.6, sizeMax:3.4, essential:true
    });
  }
}
/* 每帧统一推进职业状态：PVP 玩家和 PVE 敌人都调用这一个函数。 */
function tickRoleStatuses(ent, dt){
  if(!ent || ent.dead === true || ent.alive === false) return;
  const now = G ? (G.t||0) : 0;
  if(ent.roleFxList && ent.roleFxList.length){
    for(let i=ent.roleFxList.length-1;i>=0;i--){
      const fx = ent.roleFxList[i];
      if(!fx.permanent && now >= fx.until){ ent.roleFxList.splice(i,1); continue; }
      /* ★★v131 所有异常都按分类持续喷附身粒子，状态到期后 tick 不再调用这里。 */
      const visualKind = getRoleFxVisualKind(fx);
      emitRoleStatusParticles(ent, visualKind, fx.color || '#d8b4ff', now, false);
      if(now >= (fx.nextTick||0)){
        fx.nextTick = now + 0.5;
        let dmg = 0;
        if(fx.perTickFlat) dmg += fx.perTickFlat;
        if(fx.perTickMaxHp) dmg += Math.max(1, Math.round((ent.maxHp||ent.hp||0) * fx.perTickMaxHp));
        if(dmg > 0) ent.hp -= dmg;
      }
    }
    if(!ent.roleFxList.length) delete ent.roleFxList;
  }
  if(ent.roleBlaze){
    const bl = ent.roleBlaze;
    if(now >= bl.until){ delete ent.roleBlaze; }
    else if(now >= (bl.nextTick||0)){
      bl.nextTick = now + 0.5;
      const dmg = Math.max(1, Math.round((ent.maxHp||ent.hp||0) * bl.perTickMaxHp));
      ent.hp -= dmg;
      addEffect('emberBurst', ent.x, ent.y - 20, 0.35, {color:bl.color||'#ff8a2e', r:34});
    }
    /* 熊熊烈火期间持续喷更密集的火焰与金色余烬。 */
    emitRoleStatusParticles(ent, 'blaze', bl.color||'#ff9a2e', now, true);
  }
}
/* 丹道师普攻连击终结：熊熊烈火5秒，总计额外10%最大生命。 */
function applyRoleComboBlaze(target, src){
  if(!target || target.dead) return false;
  const w = src && WEAPONS[src.weaponIdx];
  const cfg = w && ROLE_STATUS_PROFILE[w.id];
  if(!cfg || !cfg.blaze) return false;
  const now = G ? (G.t||0) : 0, b = cfg.blaze;
  /* ★v210 烈火持续时长减半，但每跳伤害同步加倍以保持总伤害不变（10% 最大生命） */
  const bDur = abnDur(b.dur);
  target.roleBlaze = {
    name:b.name, color:'#ff9a2e', until:now + bDur, nextTick:now + 0.5,
    perTickMaxHp:(b.totalMaxHpPct || 0.10) / (bDur / 0.5)
  };
  target.elemFx = Object.assign({}, target.elemFx||{}, {name:b.name, color:'#ff9a2e', until:Math.max(target.elemFx&&target.elemFx.until||0, now+bDur), slow:1, dot:0});
  addEffect('groundFire', target.x, target.y, bDur, {color:'#ff8a2e', r:84});
  spawnText(target.x, target.y-118, 170, b.name+' '+bDur+'秒', '#ff9a2e', 20);
  return true;
}
/* 各远程武器普攻投射物的外观与参数（按角色设定主题化，并缩小体积） */
const BASIC_SHOT = {
  /* 炼药师：发射一株株散发绿色灵气的小草 */
  herb:     { color:'#7ed957', glow:'#b6ff7a', core:'#e8ffc8', w:22, hh:26, speed:760, pierce:0 },
  /* 符咒师：发射一枚较小的黄符纸 */
  talisman: { color:'#ffe066', glow:'#fff2a8', core:'#fff7d0', w:20, hh:26, speed:900, pierce:0 },
  /* 丹道师：发射一枚枚发光的仙丹 */
  cauldron: { color:'#ffd76a', glow:'#fff0c0', core:'#fffbe8', w:22, hh:24, speed:700, pierce:1 },
  /* 琴师：发射一枚枚紫色音符音刃 */
  zither:   { color:'#b388ff', glow:'#d9c2ff', core:'#f0e6ff', w:24, hh:24, speed:780, pierce:0 },
  /* 玄冰使：发射一枚枚晶莹的冰锥 */
  frost:    { color:'#7fb2ff', glow:'#bfe0ff', core:'#eaf6ff', w:22, hh:28, speed:820, pierce:0 },
  /* 卧龙：发射一枚蓝色阵法符光 */
  strategist:{ color:'#8fd0ff', glow:'#cfe8ff', core:'#eaf6ff', w:24, hh:24, speed:760, pierce:0 },
  /* 丹青客：发射一道朱红墨痕 */
  painter:  { color:'#ff7a8a', glow:'#ffc0c8', core:'#ffe8ea', w:24, hh:24, speed:780, pierce:0 },
  /* 水灵仙：发射一颗晶莹水珠 */
  serpent:  { color:'#8fe8ff', glow:'#c8f4ff', core:'#eafaff', w:22, hh:26, speed:760, pierce:0 },
  /* 神弓手：发射一支实体弓箭（水平直射，可躲） */
  archer:   { color:'#ffcf5a', glow:'#ffe9a8', core:'#fff6d0', w:28, hh:16, speed:1050, pierce:1 },
  /* 炸弹专家：发射一颗跳弹，抛物线飞行 */
  bomber:   { color:'#ff8a3d', glow:'#ffc078', core:'#fff0d8', w:24, hh:24, speed:820, pierce:0, flight:{type:'arc', amp:70, freq:5} },
  /* 御风客：发射一道青白风刃 */
  wind:     { color:'#a8f0ff', glow:'#dcfaff', core:'#ffffff', w:24, hh:22, speed:900, pierce:0 },
  /* 鬼王：发射一团幽绿鬼火 */
  ghost:    { color:'#39d9a0', glow:'#8affe0', core:'#e0fff4', w:22, hh:24, speed:820, pierce:0 },
  /* 判官笔：旋飞的紫色簿页 */
  judge:    { color:'#9b6dff', glow:'#d0b0ff', core:'#f0dcff', w:22, hh:26, speed:840, pierce:0 },
  /* 棋圣：破空落下的玉棋子 */
  chess:    { color:'#d8c8a0', glow:'#f0e0b0', core:'#fff8dc', w:20, hh:22, speed:860, pierce:0 },
  /* 镜师：折射的青蓝碎镜片 */
  mirror:   { color:'#7fe8ff', glow:'#d0f8ff', core:'#ffffff', w:22, hh:24, speed:880, pierce:0 },
  /* 财神：旋飞的红色百元纸币 */
  wealth:   { color:'#e8443a', glow:'#ffd23f', core:'#fff2a0', w:24, hh:18, speed:860, pierce:0 },
  /* 吞吞兽：紫绿吞噬能量弹 */
  devour:   { color:'#a34aff', glow:'#d89aff', core:'#f0dcff', w:24, hh:26, speed:780, pierce:0 },
  /* 骰子：白瓷骰子（黑点骰面） */
  dice:     { color:'#f2ecff', glow:'#c9a8ff', core:'#5a3f8a', w:20, hh:22, speed:860, pierce:0 },
  /* 篮球终结者：橙色篮球（黑色筋沟） */
  hoops:    { color:'#ff8a3d', glow:'#ffc078', core:'#5a2c10', w:22, hh:22, speed:840, pierce:0 }
};

