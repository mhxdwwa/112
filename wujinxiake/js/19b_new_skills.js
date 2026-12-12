/* ===== ★★ v135 新增9职业技能函数（可玩基础版） =====
   判官 / 棋圣 / 镜师 / 锻造师 / 皮球妖 / 铜钱财神 / 吞吞兽 / 陀螺侠 / 地鼠锤
   设计原则（与用户确认的智能追踪设定一致）：
     1. 所有伤害技能都用 skAim(p, ...) 锁定目标活坐标，全程跟随；
     2. 伤害梯度严格 1<2<3<4<5<6，6 技能为终结大招；
     3. 2 技能是连携启动技（STATUS_COMBO 统一 idx=1），命中后强化下一招；
     4. 复用现有 addEffect / heroShot / meleeAoe / stunFoes 等成熟机制，
        不引入新的绘制分支，保证与既有特效系统完全兼容。
   ⚠ 当前为占位特效版本：正式帧动画图与专属美术特效到位后，仅需替换本文件的特效参数。 */

/* 通用施法引擎：角色主题参数化。
   cfg = {
     wid,        // 职业武器 id
     label,      // 技能名（用于施法飘字）
     color,      // 主色
     sub,        // 投射物 subKind（复用已有绘制类型）
     shots,      // 投射物数量
     dmgMul,     // 伤害倍率（乘以 skillAtkVal，最终仍走 PVP 预算池截断）
     fx,         // 落点特效类型（addEffect 的 type）
     fxOpt,      // 落点特效参数
     waves,      // 波次数量
     gap,        // 波次间隔（毫秒）
     stun,       // 附加控制（秒），0 表示无
     aura        // 施法光环粒子数
   } */
function castNewSkill(cfg){
  const p = currentSkillCaster || G.player;
  if(!p) return;
  playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, cfg.melee ? 120 : 340);
  skCastPose(p, Math.min(1.0, 0.4 + cfg.idx*0.11), cfg.label, cfg.color, 34 + cfg.idx*3);
  if(cfg.aura) skCastAura(p, 0.5, cfg.color, cfg.aura);

  const waves = cfg.waves || 1;
  const gap = cfg.gap || 430;
  /* 投射物：从施法者射向目标活坐标，全程追踪 */
  if(cfg.shots){
    for(let i=0;i<cfg.shots;i++) skAt(i*(cfg.shotGap||55), ()=>{
      const s = skSpot(p, tg, cfg.melee ? 110 : 120, 760);
      heroShot(p, p.x + p.facing*36, p.y-58, s.x + rand(-24,24), s.y + rand(-16,8),
        A*cfg.dmgMul*0.42, cfg.sub, [cfg.color, cfg.color2||cfg.color, '#ffffff'],
        {speed:1050, w:20+cfg.idx*2, hh:22+cfg.idx*2, scale:1.15+cfg.idx*0.06, life:0.9,
         flight: cfg.flight || null});
    });
  }
  /* 落点爆发与伤害 */
  for(let w=0; w<waves; w++) skAt((cfg.delay||340) + w*gap, ()=>{
    const s = skSpot(p, tg, cfg.melee ? 118 : 130, 780);
    if(cfg.fx){
      addEffect(cfg.fx, s.x, s.y, 0.7 + cfg.idx*0.06,
        Object.assign({color:cfg.color, color2:cfg.color2||cfg.color, r:90+cfg.idx*26}, cfg.fxOpt||{}));
    }
    if(cfg.ring){
      addEffect('shockWave', s.x, s.y, 0.45, {facing:p.facing, r:110+cfg.idx*24, color:cfg.color});
    }
    meleeAoe(p, s.x, s.y, (cfg.radius||150) + cfg.idx*18, A*cfg.dmgMul/waves,
      {kb:120 + cfg.idx*45, launch: cfg.idx===5 && w===waves-1});
    if(cfg.stun && w===0) stunFoes(p, s.x, s.y, 140+cfg.idx*16, cfg.stun, cfg.label, cfg.color);
    if(cfg.ring || cfg.idx>=3) skShake(6 + cfg.idx*3, 0.04, cfg.color);
  });
}

/* ---------------- 判官：生死契约（暗紫，反制 + 锁魂） ---------------- */
function castJudgeBrush(){ castNewSkill({wid:'judge', idx:0, label:'判 官 笔', color:'#9b6dff', color2:'#d0b0ff', sub:'sword', shots:2, dmgMul:16, fx:'ghostHand', fxOpt:{n:2}, radius:140, aura:3}); }
function castJudgeContract(){ castNewSkill({wid:'judge', idx:1, label:'生 死 契', color:'#9b6dff', color2:'#c9a6ff', sub:'serpent', shots:2, dmgMul:24, fx:'runeCircle', fxOpt:{n:5, speed:2.2}, radius:170, stun:1.2, aura:4}); }
function castJudgeHook(){ castNewSkill({wid:'judge', idx:2, label:'勾 魂 索', color:'#a06dff', color2:'#e0c8ff', sub:'chainBolt', shots:3, dmgMul:30, fx:'chainLightning', radius:180, stun:0.8, aura:4}); }
function castJudgeImpartial(){ castNewSkill({wid:'judge', idx:3, label:'铁 面 无 私', color:'#8f5cff', color2:'#d0b0ff', sub:'talisman', shots:3, dmgMul:36, fx:'runeCircle', fxOpt:{n:8, speed:2.6}, radius:200, ring:true, aura:5}); }
function castJudgeGhostTrial(){ castNewSkill({wid:'judge', idx:4, label:'万 鬼 听 判', color:'#9b6dff', color2:'#b98cff', sub:'shadow', shots:4, dmgMul:42, fx:'ghostHand', fxOpt:{n:5, gap:38}, waves:2, gap:420, radius:210, stun:0.8, aura:5}); }
function castJudgeFinal(){ castNewSkill({wid:'judge', idx:5, label:'终 审 判 决', color:'#b07dff', color2:'#f0dcff', sub:'ghostSword', shots:5, dmgMul:52, fx:'runeCircle', fxOpt:{n:10, speed:3.0}, waves:3, gap:380, radius:240, ring:true, stun:1.0, aura:6}); }

/* ---------------- 棋圣：棋盘身位（金褐，布阵 + 运筹） ---------------- */
function castChessPlace(){ castNewSkill({wid:'chess', idx:0, label:'落 子', color:'#d8c8a0', color2:'#fff0c0', sub:'chess', shots:2, dmgMul:16, fx:'hitRing', radius:140, aura:3}); }
/* 注：棋盘 subKind 未单独绘制，会走默认光球分支，安全 */
function castChessOpen(){ castNewSkill({wid:'chess', idx:1, label:'开 局 布 阵', color:'#e0d0a8', color2:'#fff4d0', sub:'strategist', shots:2, dmgMul:24, fx:'runeCircle', fxOpt:{n:5, speed:2.0}, radius:170, stun:1.0, aura:4}); }
function castChessRook(){ castNewSkill({wid:'chess', idx:2, label:'车 · 横 冲', color:'#d8c8a0', color2:'#f5e6b8', sub:'axe', shots:3, dmgMul:30, fx:'shockWave', radius:190, melee:true, ring:true, aura:4}); }
function castChessKnight(){ castNewSkill({wid:'chess', idx:3, label:'马 · 踏 营', color:'#cfbc90', color2:'#f0dfae', sub:'spear', shots:3, dmgMul:36, fx:'groundCrack', radius:200, aura:5}); }
function castChessCannon(){ castNewSkill({wid:'chess', idx:4, label:'炮 · 隔 山', color:'#e2d2aa', color2:'#fff2c8', sub:'cauldron', shots:4, dmgMul:42, fx:'explosion', waves:2, gap:420, radius:210, ring:true, aura:5}); }
function castChessDecide(){ castNewSkill({wid:'chess', idx:5, label:'一 子 定 乾 坤', color:'#f0dfae', color2:'#fffbe0', sub:'giganticWeapon', shots:4, dmgMul:52, fx:'runeCircle', fxOpt:{n:10, speed:3.2}, waves:3, gap:380, radius:240, ring:true, stun:1.0, aura:6}); }

/* ---------------- 镜师：反制型法师（冰蓝，镜光 + 反照） ---------------- */
function castMirrorBlade(){ castNewSkill({wid:'mirror', idx:0, label:'镜 光 刃', color:'#7fe8ff', color2:'#d0f8ff', sub:'fanWind', shots:2, dmgMul:16, fx:'fanSlash', radius:140, aura:3}); }
function castMirrorReverse(){ castNewSkill({wid:'mirror', idx:1, label:'镜 界 反 照', color:'#7fe8ff', color2:'#e0faff', sub:'ice', shots:2, dmgMul:24, fx:'iceNova', radius:170, stun:1.0, aura:4}); }
function castMirrorShards(){ castNewSkill({wid:'mirror', idx:2, label:'碎 镜', color:'#8feaff', color2:'#e8fbff', sub:'frost', shots:5, dmgMul:30, fx:'iceShape', fxOpt:{n:6}, radius:185, aura:4}); }
function castMirrorClone(){ castNewSkill({wid:'mirror', idx:3, label:'镜 影 分 身', color:'#7fe8ff', color2:'#dffaff', sub:'charClone', shots:3, dmgMul:36, fx:'afterImage', waves:2, gap:400, radius:200, aura:5}); }
function castMirrorThousand(){ castNewSkill({wid:'mirror', idx:4, label:'万 镜 归 一', color:'#9bf0ff', color2:'#ffffff', sub:'frost', shots:6, dmgMul:42, fx:'iceNova', waves:2, gap:420, radius:210, ring:true, aura:5}); }
function castMirrorMoon(){ castNewSkill({wid:'mirror', idx:5, label:'镜 花 水 月', color:'#b0f4ff', color2:'#ffffff', sub:'ice', shots:6, dmgMul:52, fx:'iceNova', waves:3, gap:380, radius:240, ring:true, stun:1.0, aura:6}); }

/* ---------------- 锻造师：锻造锤击（橙红，熔火 + 重锤） ---------------- */
function castForgeHammer(){ castNewSkill({wid:'forge', idx:0, label:'锤 击', color:'#ff7a3d', color2:'#ffc26a', sub:'hammer', shots:1, dmgMul:18, fx:'hitRing', radius:145, melee:true, aura:3}); }
function castForgeQuench(){ castNewSkill({wid:'forge', idx:1, label:'淬 火 锻 锋', color:'#ff7a3d', color2:'#ffd06a', sub:'axe', shots:2, dmgMul:26, fx:'emberBurst', radius:175, melee:true, stun:0.9, aura:4}); }
function castForgeSparks(){ castNewSkill({wid:'forge', idx:2, label:'火 星 四 溅', color:'#ff8a3d', color2:'#ffe08a', sub:'axe', shots:4, dmgMul:32, fx:'emberBurst', fxOpt:{n:8}, radius:190, aura:4}); }
function castForgeAnvil(){ castNewSkill({wid:'forge', idx:3, label:'铁 砧 震 地', color:'#f56a2d', color2:'#ffb85a', sub:'axe', shots:1, dmgMul:38, fx:'groundCrack', radius:205, melee:true, ring:true, aura:5}); }
function castForgeThousand(){ castNewSkill({wid:'forge', idx:4, label:'千 锤 百 炼', color:'#ff7a3d', color2:'#ffd06a', sub:'hammer', shots:2, dmgMul:44, fx:'emberBurst', waves:3, gap:360, radius:215, melee:true, ring:true, aura:5}); }
function castForgeDivine(){ castNewSkill({wid:'forge', idx:5, label:'神 兵 问 世', color:'#ff9a4d', color2:'#fff0a0', sub:'giganticWeapon', shots:2, dmgMul:54, fx:'magmaErupt', waves:3, gap:370, radius:245, melee:true, ring:true, stun:1.0, aura:6}); }

/* ---------------- 皮球妖：弹跳撞击（粉紫，弹性 + 连弹） ---------------- */
function castBallShoot(){ castNewSkill({wid:'ball', idx:0, label:'弹 射', color:'#ff6fae', color2:'#ffc0dc', sub:'ball', shots:2, dmgMul:16, fx:'hitRing', radius:140, flight:{type:'arc', amp:36, freq:6}, aura:3}); }
function castBallCharge(){ castNewSkill({wid:'ball', idx:1, label:'蓄 力 弹 幕', color:'#ff6fae', color2:'#ffcfe4', sub:'ball', shots:3, dmgMul:24, fx:'qiCharge', radius:170, aura:4}); }
function castBallCombo(){ castNewSkill({wid:'ball', idx:2, label:'连 珠 弹', color:'#ff7ab6', color2:'#ffd0e6', sub:'ball', shots:4, dmgMul:30, fx:'shockWave', waves:2, gap:400, radius:185, flight:{type:'wobble', amp:24, freq:8}, aura:4}); }
function castBallSlam(){ castNewSkill({wid:'ball', idx:3, label:'重 磅 砸 落', color:'#f562a4', color2:'#ffc0dc', sub:'ball', shots:1, dmgMul:38, fx:'explosion', radius:205, ring:true, aura:5}); }
function castBallRain(){ castNewSkill({wid:'ball', idx:4, label:'漫 天 球 雨', color:'#ff6fae', color2:'#ffd8ea', sub:'ball', shots:6, dmgMul:44, fx:'shockWave', waves:2, gap:410, radius:215, ring:true, aura:5}); }
function castBallLimit(){ castNewSkill({wid:'ball', idx:5, label:'极 限 弹 跳', color:'#ff8ec0', color2:'#ffe4f0', sub:'ball', shots:5, dmgMul:54, fx:'explosion', waves:3, gap:370, radius:245, ring:true, stun:1.0, aura:6}); }

/* ---------------- 铜钱财神：撒钱散财（金黄，财运 + 飞钱） ---------------- */
function castWealthCoin(){ castNewSkill({wid:'wealth', idx:0, label:'铜 钱 镖', color:'#ffd23f', color2:'#fff2a0', sub:'coin', shots:3, dmgMul:16, fx:'hitRing', radius:140, aura:3}); }
function castWealthLucky(){
  const p0 = currentSkillCaster || G.player;
  if(p0 && p0.maxMp) p0.mp = Math.min(p0.maxMp, p0.mp + Math.round(p0.maxMp*0.12)); /* 招财：回复内力 */
  spawnText(p0 ? p0.x : 0, p0 ? p0.y-150 : 0, 120, '招财进宝·回蓝', '#ffd23f', 20);
  castNewSkill({wid:'wealth', idx:1, label:'招 财 进 宝', color:'#ffd23f', color2:'#fff6b0', sub:'wealth', shots:2, dmgMul:24, fx:'goldenPillar', fxOpt:{n:2}, radius:170, stun:1.0, aura:4});
}
function castWealthIngot(){ castNewSkill({wid:'wealth', idx:2, label:'金 锭 砸 落', color:'#ffcf35', color2:'#fff0a0', sub:'coin', shots:2, dmgMul:30, fx:'explosion', radius:190, ring:true, aura:4}); }
function castWealthString(){ castNewSkill({wid:'wealth', idx:3, label:'钱 串 横 扫', color:'#ffd23f', color2:'#fff2a0', sub:'archer', shots:5, dmgMul:36, fx:'shockWave', radius:205, aura:5}); }
function castWealthScatter(){ castNewSkill({wid:'wealth', idx:4, label:'散 财 童 子', color:'#ffda55', color2:'#fff8b8', sub:'coin', shots:6, dmgMul:42, fx:'goldenPillar', fxOpt:{n:3}, waves:2, gap:420, radius:215, ring:true, aura:5}); }
function castWealthRich(){ castNewSkill({wid:'wealth', idx:5, label:'富 甲 天 下', color:'#ffe270', color2:'#fffbd0', sub:'coin', shots:6, dmgMul:52, fx:'goldenPillar', fxOpt:{n:4}, waves:3, gap:380, radius:245, ring:true, stun:1.0, aura:6}); }

/* ---------------- 吞吞兽：吞噬成长（紫黑，噬咬 + 兽群） ---------------- */
function castDevourBite(){ castNewSkill({wid:'devour', idx:0, label:'吞 咬', color:'#a34aff', color2:'#d89aff', sub:'beast', shots:1, dmgMul:18, fx:'hitRing', radius:145, melee:true, aura:3}); }
function castDevourHunger(){ castNewSkill({wid:'devour', idx:1, label:'饥 饿 吞 噬', color:'#a34aff', color2:'#d89aff', sub:'maw', shots:2, dmgMul:26, fx:'bloodStain', radius:175, melee:true, stun:0.9, aura:4}); }
function castDevourRend(){ castNewSkill({wid:'devour', idx:2, label:'猛 咬', color:'#b055ff', color2:'#e0a8ff', sub:'beast', shots:3, dmgMul:32, fx:'ghostHand', fxOpt:{n:3}, waves:2, gap:400, radius:190, aura:4}); }
function castDevourSuck(){ castNewSkill({wid:'devour', idx:3, label:'吞 风 吸 月', color:'#9b42ff', color2:'#d090ff', sub:'maw', shots:2, dmgMul:38, fx:'samsaraVortex', radius:205, ring:true, stun:0.8, aura:5}); }
function castDevourHorde(){ castNewSkill({wid:'devour', idx:4, label:'兽 群 袭', color:'#a34aff', color2:'#dc9cff', sub:'beastAvatar', shots:4, dmgMul:44, fx:'beastAvatar', waves:2, gap:410, radius:215, ring:true, aura:5}); }
function castDevourSky(){ castNewSkill({wid:'devour', idx:5, label:'吞 天 噬 地', color:'#b55cff', color2:'#edc0ff', sub:'maw', shots:3, dmgMul:54, fx:'beastAvatar', waves:3, gap:380, radius:245, ring:true, stun:1.0, aura:6}); }

/* ---------------- 陀螺侠：旋力风暴（青绿，旋转 + 风眼） ---------------- */
function castSpinTop(){ castNewSkill({wid:'spin', idx:0, label:'陀 螺 击', color:'#3fe0c0', color2:'#a0fff0', sub:'staff', shots:2, dmgMul:16, fx:'hitRing', radius:140, melee:true, aura:3}); }
function castSpinAccel(){ castNewSkill({wid:'spin', idx:1, label:'旋 力 加 速', color:'#3fe0c0', color2:'#b0fff2', sub:'fanWind', shots:2, dmgMul:24, fx:'runeCircle', fxOpt:{n:4, speed:2.6}, radius:170, melee:true, stun:0.9, aura:4}); }
function castSpinSlash(){ castNewSkill({wid:'spin', idx:2, label:'旋 风 斩', color:'#45e8c4', color2:'#b8fff6', sub:'fanWind', shots:3, dmgMul:30, fx:'fanSlash', radius:190, melee:true, ring:true, aura:4}); }
function castSpinRush(){ castNewSkill({wid:'spin', idx:3, label:'陀 螺 突 进', color:'#35d8b8', color2:'#a8fff0', sub:'staff', shots:2, dmgMul:36, fx:'shockWave', radius:205, melee:true, ring:true, aura:5}); }
function castSpinEye(){ castNewSkill({wid:'spin', idx:4, label:'风 眼', color:'#3fe0c0', color2:'#c0fff8', sub:'vortex', shots:4, dmgMul:42, fx:'samsaraVortex', waves:2, gap:410, radius:215, ring:true, stun:0.8, aura:5}); }
function castSpinHeaven(){ castNewSkill({wid:'spin', idx:5, label:'天 旋 地 转', color:'#5ff0d0', color2:'#e0fffa', sub:'vortex', shots:5, dmgMul:52, fx:'samsaraVortex', waves:3, gap:380, radius:245, ring:true, stun:1.0, aura:6}); }

/* ---------------- 地鼠锤：钻地锤击（土黄，钻地 + 震荡） ---------------- */
function castMoleHammer(){ castNewSkill({wid:'mole', idx:0, label:'锤 击', color:'#c89a5a', color2:'#f0d0a0', sub:'hammer', shots:1, dmgMul:18, fx:'hitRing', radius:145, melee:true, aura:3}); }
function castMoleDig(){ castNewSkill({wid:'mole', idx:1, label:'钻 地 蓄 势', color:'#c89a5a', color2:'#f0d0a0', sub:'rock', shots:2, dmgMul:26, fx:'groundCrack', radius:175, melee:true, stun:0.9, aura:4}); }
function castMoleSpike(){ castNewSkill({wid:'mole', idx:2, label:'土 刺', color:'#c89a5a', color2:'#e8c890', sub:'rock', shots:4, dmgMul:32, fx:'rockSpike', radius:190, aura:4}); }
function castMoleRush(){ castNewSkill({wid:'mole', idx:3, label:'穿 山 突', color:'#be9050', color2:'#e8c890', sub:'rock', shots:2, dmgMul:38, fx:'groundCrack', radius:205, melee:true, ring:true, aura:5}); }
function castMoleQuake(){ castNewSkill({wid:'mole', idx:4, label:'震 荡 锤', color:'#c89a5a', color2:'#f0d0a0', sub:'hammer', shots:2, dmgMul:44, fx:'shockWave', waves:3, gap:360, radius:215, melee:true, ring:true, aura:5}); }
function castMoleShake(){ castNewSkill({wid:'mole', idx:5, label:'地 动 山 摇', color:'#d8a868', color2:'#ffe0b0', sub:'giganticWeapon', shots:2, dmgMul:54, fx:'groundCrack', waves:3, gap:370, radius:245, melee:true, ring:true, stun:1.0, aura:6}); }
