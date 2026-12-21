
/* ★★v109 练习模式期间隐藏「游客 / 联机」常驻按钮，避免遮挡选角双屏与对战 HUD。
   仅在状态切换时改 DOM；把 display 记在变量里，不反复读写样式。 */
let _pvpAuthHidden = null;
function syncAuthButtonsForPvp(){
  const practice = (typeof gameState !== 'undefined') && (
    gameState === 'pvpSelect' || gameState === 'pvpEnd' || gameState === 'pvpVictory' ||
    ((gameState === 'playing' || gameState === 'stageClear') && (typeof G !== 'undefined') && G && G.isPvp)
  );
  if(practice === _pvpAuthHidden) return;
  _pvpAuthHidden = practice;
  const display = practice ? 'none' : '';
  const ids = ['btnOnline','btnAccount'];
  for(const id of ids){
    const el = document.getElementById && document.getElementById(id);
    if(el) el.style.display = display;
  }
}

/* ★ 常驻领域法阵：角色脚下一圈元素色淡光环 + 缓转内圈刻度，标记被动领域范围。 */
function drawRoleAuraCircle(actor){
  if(!actor || actor.dead || actor.alive === false) return;
  const w = (typeof WEAPONS !== 'undefined' && actor.weaponIdx !== undefined) ? WEAPONS[actor.weaponIdx] : null;
  const cfg = w && ROLE_AURA_PROFILE[w.id];
  if(!cfg) return;
  const R = (cfg.radius || 120) * (typeof AURA_RADIUS_MUL !== 'undefined' ? AURA_RADIUS_MUL : 1) * (1 + ((actor.statAuraRange || 0) / 100));
  const now = (G && G.t) || 0;
  ctx.save();
  ctx.translate(actor.x, actor.y);
  /* 外圈淡填充（地面透视纵向压扁） */
  ctx.globalAlpha = 0.10;
  ctx.fillStyle = cfg.color;
  ctx.beginPath(); ctx.ellipse(0, 0, R, R*0.28, 0, 0, TAU); ctx.fill();
  /* 外圈描边 */
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = cfg.color;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, 0, R, R*0.28, 0, 0, TAU); ctx.stroke();
  /* 缓转内圈刻度 */
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1.2;
  const rot = now * 0.4;
  const ticks = 8;
  for(let i=0;i<ticks;i++){
    const a = rot + i * TAU / ticks;
    const x1 = Math.cos(a)*R*0.55, y1 = Math.sin(a)*R*0.55*0.28;
    const x2 = Math.cos(a)*R*0.80, y2 = Math.sin(a)*R*0.80*0.28;
    ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  }
  ctx.restore();
}

/* ★★v136 物象粒子绘制：把参考图里的核心视觉（钞票/铜钱/锁链/镜片/棋子/碎石/火焰/能量束/风刃/灵球）
   画成独立小物象，而不是统一的光球圆点。每个 shape 对应一个角色的技能主题。 */
function drawShapeParticle(ctx, x, y, pt){
  const s = pt.size * 1.7;
  const a = Math.max(0, Math.min(1, pt.life/pt.maxLife));
  const rot = (pt.rot||0) + (pt.spin||0) * (pt.maxLife - pt.life);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = a * 0.92;
  const c = pt.color || '#fff';
  switch(pt.shape){
    case 'bill': { /* 财神：红色钞票 */
      ctx.fillStyle = '#f6e2c8'; ctx.fillRect(-s*0.9, -s*0.55, s*1.8, s*1.1);
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s*0.12); ctx.strokeRect(-s*0.9,-s*0.55,s*1.8,s*1.1);
      ctx.fillStyle = '#c8443a'; ctx.beginPath(); ctx.arc(0,0,s*0.34,0,TAU); ctx.fill();
      ctx.fillStyle = '#c8443a'; ctx.fillRect(-s*0.6, s*0.28, s*1.2, s*0.1);
      break;
    }
    case 'book': { /* 判官：摊开的生死簿 */
      ctx.fillStyle = '#d8b45f';
      ctx.beginPath(); ctx.moveTo(0,-s*0.18); ctx.lineTo(-s*0.82,-s*0.52);
      ctx.lineTo(-s*0.86,s*0.48); ctx.lineTo(0,s*0.16); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0,-s*0.18); ctx.lineTo(s*0.82,-s*0.52);
      ctx.lineTo(s*0.86,s*0.48); ctx.lineTo(0,s*0.16); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s*0.08);
      ctx.beginPath(); ctx.moveTo(0,-s*0.2); ctx.lineTo(0,s*0.18); ctx.stroke();
      break;
    }
    case 'board': { /* 棋圣：半透明棋盘 */
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s*0.06);
      ctx.strokeRect(-s*0.78,-s*0.5,s*1.56,s*1.0);
      ctx.globalAlpha *= 0.55; ctx.lineWidth = Math.max(0.6, s*0.025);
      for(let k=-2;k<=2;k++){
        ctx.beginPath(); ctx.moveTo(k*s*0.3,-s*0.5); ctx.lineTo(k*s*0.3,s*0.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-s*0.78,k*s*0.2); ctx.lineTo(s*0.78,k*s*0.2); ctx.stroke();
      }
      break;
    }
    case 'silk': { /* 财神：金红绸带 */
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.6, s*0.18); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-s*0.9,s*0.28);
      ctx.bezierCurveTo(-s*0.3,-s*0.75,s*0.25,s*0.75,s*0.9,-s*0.32); ctx.stroke();
      break;
    }
    case 'hammer': { /* 锻造师/地鼠锤：巨锤 */
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = Math.max(1.5, s*0.12);
      ctx.beginPath(); ctx.moveTo(0,-s*0.8); ctx.lineTo(0,s*0.55); ctx.stroke();
      ctx.fillStyle = c; ctx.fillRect(-s*0.55,-s*0.92,s*1.1,s*0.62);
      ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = Math.max(1, s*0.06);
      ctx.strokeRect(-s*0.55,-s*0.92,s*1.1,s*0.62);
      break;
    }
    case 'beam': { /* 吞吞兽：紫绿能量束 */
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(-s*1.05,-s*0.18); ctx.lineTo(s*0.95,-s*0.48);
      ctx.lineTo(s*1.1,s*0.1); ctx.lineTo(-s*0.9,s*0.32); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a8ff66'; ctx.fillRect(-s*0.85,-s*0.04,s*1.8,s*0.08);
      break;
    }
    case 'maw': { /* 吞吞兽：张开的兽口 */
      ctx.fillStyle = '#35183f'; ctx.beginPath(); ctx.ellipse(0,0,s*0.6,s*0.78,0,0,TAU); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.5, s*0.14);
      ctx.beginPath(); ctx.ellipse(0,0,s*0.6,s*0.78,0,0,TAU); ctx.stroke();
      ctx.fillStyle = '#fff4d0';
      for(let k=-2;k<=2;k++){
        ctx.beginPath(); ctx.moveTo(k*s*0.2,-s*0.62); ctx.lineTo(k*s*0.2+s*0.08,-s*0.38);
        ctx.lineTo(k*s*0.2+s*0.16,-s*0.62); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'coin': { /* 铜钱：金色圆环带方孔 */
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0,0,s*0.62,0,TAU); ctx.fill();
      ctx.fillStyle = '#8a6a22'; ctx.fillRect(-s*0.19,-s*0.19,s*0.38,s*0.38);
      break;
    }
    case 'chain': { /* 判官：锁链环 */
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.4, s*0.22);
      ctx.beginPath(); ctx.ellipse(0,0,s*0.66,s*0.38,0,0,TAU); ctx.stroke();
      break;
    }
    case 'page': { /* 判官：簿页/朱砂符 */
      ctx.fillStyle = '#f2e8d0'; ctx.fillRect(-s*0.42,-s*0.6,s*0.84,s*1.2);
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(1,s*0.1);
      ctx.beginPath(); ctx.moveTo(-s*0.22,-s*0.35); ctx.lineTo(s*0.22,-s*0.35);
      ctx.moveTo(-s*0.22,0); ctx.lineTo(s*0.22,0);
      ctx.moveTo(-s*0.22,s*0.35); ctx.lineTo(s*0.22,s*0.35); ctx.stroke();
      break;
    }
    case 'chess': { /* 棋圣：棋子 */
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0,0,s*0.55,0,TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(-s*0.16,-s*0.16,s*0.14,0,TAU); ctx.fill();
      break;
    }
    case 'mirror': { /* 镜师：碎镜片 */
      ctx.fillStyle = c; ctx.beginPath();
      ctx.moveTo(0,-s*0.7); ctx.lineTo(s*0.5,s*0.3); ctx.lineTo(-s*0.42,s*0.45); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(0.8,s*0.07); ctx.stroke();
      break;
    }
    case 'rock': { /* 地鼠锤：碎石 */
      ctx.fillStyle = c; ctx.beginPath();
      ctx.moveTo(-s*0.6,s*0.35); ctx.lineTo(-s*0.3,-s*0.55); ctx.lineTo(s*0.4,-s*0.35);
      ctx.lineTo(s*0.62,s*0.4); ctx.closePath(); ctx.fill();
      break;
    }
    case 'ember': { /* 锻造师：火星 */
      ctx.fillStyle = c; ctx.beginPath();
      ctx.moveTo(0,-s*0.85); ctx.quadraticCurveTo(s*0.5,0,0,s*0.85);
      ctx.quadraticCurveTo(-s*0.5,0,0,-s*0.85); ctx.fill();
      break;
    }
    case 'leaf': { /* 吞吞兽：叶片能量 */
      ctx.fillStyle = c; ctx.beginPath();
      ctx.moveTo(0,-s*0.7); ctx.quadraticCurveTo(s*0.55,0,0,s*0.7);
      ctx.quadraticCurveTo(-s*0.55,0,0,-s*0.7); ctx.fill();
      break;
    }
    case 'wind': { /* 陀螺侠：风刃弧 */
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.6, s*0.24); ctx.lineCap='round';
      ctx.beginPath(); ctx.arc(0,0,s*0.6,-1.1,1.1); ctx.stroke();
      break;
    }
    case 'ball': { /* 皮球妖：手中红色皮球（不是灵球） */
      const g = ctx.createRadialGradient(-s*0.22,-s*0.26,1,0,0,s*0.68);
      g.addColorStop(0,'#ffd7d2'); g.addColorStop(0.35,c); g.addColorStop(1,'#9b1b18');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0,0,s*0.68,0,TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.62)'; ctx.lineWidth = Math.max(1,s*0.07);
      ctx.beginPath(); ctx.arc(0,0,s*0.48,-1.1,0.8); ctx.stroke();
      ctx.beginPath(); ctx.arc(0,0,s*0.48,2.0,3.9); ctx.stroke();
      break;
    }
    case 'top': { /* 陀螺侠：旋转陀螺 */
      ctx.fillStyle = '#b96a2e';
      ctx.beginPath(); ctx.moveTo(-s*0.58,-s*0.36); ctx.lineTo(s*0.58,-s*0.36);
      ctx.lineTo(0,s*0.78); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(0,-s*0.36,s*0.58,s*0.2,0,0,TAU); ctx.fill();
      ctx.strokeStyle = '#fff4c0'; ctx.lineWidth = Math.max(1,s*0.08);
      ctx.beginPath(); ctx.ellipse(0,-s*0.4,s*0.38,s*0.11,0,0,TAU); ctx.stroke();
      break;
    }
    case 'die': { /* 骰子：白瓷骰面 + 黑点 */
      const ds = s*0.74;
      ctx.fillStyle = '#f2ecff';
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s*0.09);
      ctx.beginPath(); ctx.rect(-ds/2, -ds/2, ds, ds); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a2a5a';
      const dr = ds*0.16, off = ds*0.25;
      const dots = [[-off,-off],[off,-off],[-off,off],[off,off]];
      for(const d of dots){ ctx.beginPath(); ctx.arc(d[0], d[1], dr, 0, TAU); ctx.fill(); }
      break;
    }
    case 'orb': { /* 保留给旧职业灵球；新9职业不再使用 */
      const g = ctx.createRadialGradient(-s*0.15,-s*0.15,1,0,0,s*0.7);
      g.addColorStop(0,'rgba(255,255,255,0.85)'); g.addColorStop(0.4,c); g.addColorStop(1,'rgba(120,20,20,0.1)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0,0,s*0.7,0,TAU); ctx.fill();
      break;
    }
    case 'hoopball': { /* 篮球：橙球 + 筋线 */
      const g = ctx.createRadialGradient(-s*0.2,-s*0.2,1,0,0,s*0.7);
      g.addColorStop(0,'#ffb066'); g.addColorStop(1,'#c8622a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0,0,s*0.7,0,TAU); ctx.fill();
      ctx.strokeStyle = '#3a1c0c'; ctx.lineWidth = Math.max(1, s*0.08);
      ctx.beginPath(); ctx.moveTo(-s*0.7,0); ctx.lineTo(s*0.7,0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0,-s*0.7); ctx.lineTo(0,s*0.7); ctx.stroke();
      break;
    }
    default: {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0,0,s*0.5,0,TAU); ctx.fill();
    }
  }
  ctx.restore();
}

let lastTime = performance.now();
function loop(now){
  /* ★ 单帧异常不能掐断整条动画链，否则游戏会彻底卡死 */
  try{ loopBody(now); }
  catch(err){
    window.__loopErrCount = (window.__loopErrCount || 0) + 1;
    if(window.__loopErrCount <= 5) console.error('[loop] 帧异常已拦截：', err);
    if(window.__loopErrCount > 900) return;   /* 连续崩 900 帧才真正停下，避免无意义刷屏 */
    requestAnimationFrame(loop);
  }
}
function loopBody(now){
  if(window.__dbgFreeze){ requestAnimationFrame(loop); return; }
  /* ★★v109 练习模式隐藏常驻账号按钮：游客/联机两个 HTML overlay 会遮挡左右双屏选角与对战 HUD。
     只在状态变化时写 DOM（带缓存），不影响正常登录/主菜单入口。 */
  syncAuthButtonsForPvp();
  const dt = Math.min((now-lastTime)/1000, 0.05);
  lastTime = now;
  /* ★ 自适应画质治理器（auto 模式专用）：持续掉帧就降档，恢复后再升回去。
     手动锁档（ESC 菜单）时不干预，完全尊重玩家选择。 */
  if(window.QUALITY && window.QUALITY.mode === 'auto'){
    const P = window.PFX;
    P.avg = (P.avg === undefined) ? dt : (P.avg * 0.9 + dt * 0.1);
    P.acc = (P.acc || 0) + dt;
    if(P.acc > 0.25){
      P.acc = 0;
      const fps = 1 / Math.max(0.001, P.avg);
      if(fps < 30 && QUALITY.tier > 0){          /* 严重掉帧：降到流畅档 */
        QUALITY.tier = 0; applyQuality();
      } else if(fps < 46 && QUALITY.tier > 1){   /* 有点卡：降一档 */
        QUALITY.tier = 1; applyQuality();
      } else if(fps > 56 && QUALITY.tier < QUALITY.autoBase){  /* 流畅：升回基准档 */
        QUALITY.tier = QUALITY.autoBase; applyQuality();
      }
    }
  }
  if((gameState === 'playing' || gameState === 'stageClear') && !(typeof G !== 'undefined' && G && G.awaitRevive)) update(dt);
  /* ★ 练习模式胜利演出：胜者升空放大 1.6 秒后进入结算画面 */
  if(gameState === 'pvpVictory' && G){
    G._victoryT = (G._victoryT || 0) + dt;
    if(G._victoryT >= 1.6) gameState = 'pvpEnd';
  }
  if(gameState === 'town') updateTown(dt);
  /* ★ 剧情对话与任务进度推进（任何状态下都保持生命） */
  updateDialogue(dt);
  updateQuestToast(dt);
  updateDropAnnounce(dt);
  if(pausedSafe()) updateQuests(dt);
  /* ★ 每帧重置为高清变换（逻辑坐标 1280×720 不变） */
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0,0,VW,VH);

  if(gameState === 'menu'){ drawMenu(); handleInput(); requestAnimationFrame(loop); return; }
  if(gameState === 'charSelect'){ drawCharSelect(); handleInput(); requestAnimationFrame(loop); return; }
  if(gameState === 'nameInput'){ drawNameInput(); handleInput(); requestAnimationFrame(loop); return; }
  if(gameState === 'pvpSelect'){ drawPvpSelect(); handleInput(); requestAnimationFrame(loop); return; }
  if(gameState === 'town'){ drawTown(); drawQuestToast(); drawDialogue(); handleInput(); requestAnimationFrame(loop); return; }
  if(gameState === 'dungeonSelect'){ drawDungeonSelect(); handleInput(); requestAnimationFrame(loop); return; }
  if(gameState === 'levelSelect'){ drawLevelSelect(); handleInput(); requestAnimationFrame(loop); return; }
  if(gameState === 'shopMenu'){ drawTown(); drawShop(); drawEquipTooltip(); handleInput(); requestAnimationFrame(loop); return; }
  if(gameState === 'enhanceMenu'){ drawTown(); drawEnhanceOverlay(); drawEquipTooltip(); handleInput(); requestAnimationFrame(loop); return; }
  if(gameState === 'characterInfo'){ drawTown(); drawCharacterInfo(); handleInput(); requestAnimationFrame(loop); return; }
  if(gameState === 'inventory'){ drawTown(); drawInventory(); drawEquipTooltip(); handleInput(); requestAnimationFrame(loop); return; }
  if(gameState === 'skillMenu'){ drawTown(); drawSkillMenu(); handleInput(); requestAnimationFrame(loop); return; }
  /* ★ ESC 系统菜单 + 装备图鉴 */
  if(gameState === 'gameMenu'){ drawTown(); drawGameMenu(); handleInput(); requestAnimationFrame(loop); return; }
  if(gameState === 'equipWiki'){ drawTown(); drawEquipWiki(); handleInput(); requestAnimationFrame(loop); return; }
  /* ★ v41 键位设置 */
  if(gameState === 'keyBindMenu'){ drawTown(); drawKeyBindMenu(); handleInput(); requestAnimationFrame(loop); return; }
  /* ★ 主线任务面板 */
  if(gameState === 'questMenu'){ drawQuestMenu(); handleInput(); drawQuestToast(); drawDialogue(); requestAnimationFrame(loop); return; }
  if(gameState === 'stageClear'){
    // 先绘制游戏世界（角色和地图可见）
    ctx.save();
    drawSky(); drawFarScenery(); drawGround(); drawPvpWeather();
    if(G){
      const camX = G.camera ? G.camera.x : 0;
      ctx.save(); ctx.translate(-camX, 0);
      /* ★ 通关结算：地面掉落物照常画（下面结算面板上还会再画一层） */
      drawGroundDrops();
      if(G.player && !G.player.dead){
        const sw = Math.max(5, 35-G.player.h*0.1);
        drawShadow(G.player.x, G.player.y, sw, Math.max(0, 0.4-G.player.h*0.001));
      }
      const drawables = [];
      if(G.player && !G.player.dead){
        const playerPal = getPlayerPalette(G.player);
        const p1UseSprite = !!atlasOf(G.player.weaponIdx);
        drawables.push({ y:G.player.y, fn: p1UseSprite ? ()=>drawFighterSprite(G.player, 1.1) : ()=>drawFighter({ x:G.player.x, y:G.player.y, h:G.player.h, facing:G.player.facing, scale:1.1, pose:G.player.state, upperArmAng:G.player.upperArmAng, foreArmAng:G.player.foreArmAng, backUpperArmAng:G.player.backUpperArmAng, backForeArmAng:G.player.backForeArmAng, weaponAng:G.player.weaponAng, bodyLean:G.player.bodyLean, kneeBend:G.player.kneeBend, legPose:G.player.legPose, weapon:WEAPONS[G.player.weaponIdx].id, walkPhase:G.player.walkPhase, pal:playerPal })});
      }
      drawables.sort((a,b)=>a.y-b.y);
      for(const d of drawables) d.fn();
      ctx.restore();
    }
    ctx.restore();
    // 再绘制半透明结算界面
    drawStageClear();

    /* ★ 掉落物再画一层，盖在半透明结算面板之上 —— 通关后地上装备/金币/材料看得见
       走过去 dist<48 自动拾取（21_combat.js 结算分支已放开） */
    if(G && G.drops && G.drops.length > 0 && !G.isPvp){
      ctx.save();
      ctx.translate(-((G.camera) ? G.camera.x : 0), 0);
      drawGroundDrops();
      ctx.restore();
    }
    /* ★ 结算界面也要画飘字：不然「地面有装备未拾取」「获得装备」这类提示全被吃掉 */
    drawTexts();
    handleInput();
    requestAnimationFrame(loop);
    return;
  }
  /* ★ 改进7: 暂停状态 */
  if(gameState === 'paused'){
    // 绘制游戏画面（冻结）
    ctx.save();
    drawSky(); drawFarScenery(); drawGround(); drawPvpWeather();
    if(G){
      if(G.player && !G.player.dead){
        const sw = Math.max(5, 35-G.player.h*0.1);
        drawShadow(G.player.x, G.player.y, sw, Math.max(0, 0.4-G.player.h*0.001));
      }
      const drawables = [];
      if(G.player && !G.player.dead){
        const playerPal = getPlayerPalette(G.player);
        const p1UseSprite = !!atlasOf(G.player.weaponIdx);
        drawables.push({ y:G.player.y, fn: p1UseSprite ? ()=>drawFighterSprite(G.player, 1.1) : ()=>drawFighter({ x:G.player.x, y:G.player.y, h:G.player.h, facing:G.player.facing, scale:1.1, pose:G.player.state, upperArmAng:G.player.upperArmAng, foreArmAng:G.player.foreArmAng, backUpperArmAng:G.player.backUpperArmAng, backForeArmAng:G.player.backForeArmAng, weaponAng:G.player.weaponAng, bodyLean:G.player.bodyLean, kneeBend:G.player.kneeBend, legPose:G.player.legPose, weapon:WEAPONS[G.player.weaponIdx].id, walkPhase:G.player.walkPhase, pal:playerPal })});
      }
      drawables.sort((a,b)=>a.y-b.y);
      for(const d of drawables) d.fn();
      drawEntityHealthBars();
      if(G.player) drawUI();
      drawBottomUI();
    }
    ctx.restore();
    // 绘制暂停遮罩
    drawPauseMenu();
    /* ★ v42：暂停时也要能看到「刷图途中不能强化」这类提示横幅 */
    drawQuestToast();
    handleInput(); requestAnimationFrame(loop); return;
  }
  if(gameState === 'pvpVictory'){
    drawSky(); drawFarScenery(); drawGround(); drawPvpWeather();
    if(G){
      if(G.effects) for(const ef of G.effects) ef.t += dt;
      /* 升空放大进度：缓动 ease，胜者缓缓飘到半空并放大到约 2 倍 */
      const k = Math.min(1, Math.max(0, (G._victoryT || 0) / 1.6));
      const ease = 1 - Math.pow(1 - k, 2);
      const winActor = pvpWinner === 1 ? G.player : (pvpWinner === 2 ? G.player2 : null);
      const loseActor = pvpWinner === 1 ? G.player2 : (pvpWinner === 2 ? G.player : null);
      const drawActor = (actor, scaleMul)=>{
        if(!actor) return;
        const pal = getPlayerPalette(actor);
        const useSprite = !!atlasOf(actor.weaponIdx);
        if(useSprite) drawFighterSprite(actor, scaleMul);
        else drawFighter({ x:actor.x, y:actor.y, h:actor.h, facing:actor.facing, scale:scaleMul, pose:actor.state,
          upperArmAng:actor.upperArmAng, foreArmAng:actor.foreArmAng, backUpperArmAng:actor.backUpperArmAng,
          backForeArmAng:actor.backForeArmAng, weaponAng:actor.weaponAng, bodyLean:actor.bodyLean,
          kneeBend:actor.kneeBend, legPose:actor.legPose, weapon:WEAPONS[actor.weaponIdx].id,
          walkPhase:actor.walkPhase, pal:pal });
      };
      if(loseActor){
        const sw = Math.max(5, 35-loseActor.h*0.1);
        drawShadow(loseActor.x, loseActor.y, sw, 0.3);
        drawActor(loseActor, 1.1);
      }
      if(winActor){
        const oy = ease * 150;
        const sc = 1.1 + ease * 0.9;
        const sw = Math.max(5, 35-winActor.h*0.1);
        drawShadow(winActor.x, winActor.y, sw, 0.3 * (1 - ease * 0.6));
        const winDraw = Object.assign({}, winActor, { y: winActor.y - oy });
        drawActor(winDraw, sc);
      }
      drawEffects(dt);
      drawTexts();
      drawVictoryFireworks();
    }
    handleInput(); requestAnimationFrame(loop); return;
  }
  if(gameState === 'pvpEnd'){
    drawSky(); drawFarScenery(); drawGround(); drawPvpWeather();
    if(G){
      /* ★v95 结算场景保留战场：推进特效时间让击败碎片继续散落，不冻结在半空
         ★v109 结算期只留碎片/命中环，残余大技能特效一律清掉，防止 lighter 叠加爆亮 */
      if(G.skillSeal && G.effects){
        G.effects = G.effects.filter(ef => ef.type==='deathShatter' || ef.type==='hitRing');
        G.flash = Math.min(G.flash||0, 0.08);
      }
      if(G.effects) for(const ef of G.effects) ef.t += dt;
      const actors = [];
      /* ★v137 死亡角色也要留在画面里躺地，结算截图才不会只剩胜者 */
      if(G.player) actors.push(G.player);
      if(G.isPvp && G.player2) actors.push(G.player2);
      /* ★ 胜者在结算阶段保持升空悬浮、放大 2 倍站立在空中，不缩回 */
      const winActor = pvpWinner === 1 ? G.player : (pvpWinner === 2 ? G.player2 : null);
      for(const a of actors){
        const isWin = a === winActor;
        const sw = Math.max(5, 35-a.h*0.1);
        drawShadow(a.x, a.y, sw, isWin ? 0.12 : 0.3);
      }
      actors.sort((a,b)=>a.y-b.y);
      for(const a of actors){
        const isWin = a === winActor;
        const ad = Object.assign({}, a, { y: a.y - (isWin ? 150 : 0) });
        const pal = getPlayerPalette(ad);
        const useSprite = !!atlasOf(ad.weaponIdx);
        if(useSprite) drawFighterSprite(ad, isWin ? 2.0 : 1.1);
        else drawFighter({ x:ad.x, y:ad.y, h:ad.h, facing:ad.facing, scale:isWin ? 2.0 : 1.1, pose:ad.state,
          upperArmAng:ad.upperArmAng, foreArmAng:ad.foreArmAng, backUpperArmAng:ad.backUpperArmAng,
          backForeArmAng:ad.backForeArmAng, weaponAng:ad.weaponAng, bodyLean:ad.bodyLean,
          kneeBend:ad.kneeBend, legPose:ad.legPose, weapon:WEAPONS[ad.weaponIdx].id,
          walkPhase:ad.walkPhase, pal:pal });
      }
      drawEffects(dt);       /* 碎片 + 余烬 */
      drawTexts();
      drawVictoryFireworks();
    }
    drawPvpEnd(); handleInput(); requestAnimationFrame(loop); return;
  }

  ctx.save();
  if(G && G.shake > 0.2) ctx.translate((Math.random()-0.5)*G.shake, (Math.random()-0.5)*G.shake);
  drawSky(); drawFarScenery(); drawGround(); drawPvpWeather();
  const camX = (G && G.camera) ? G.camera.x : 0;
  ctx.save(); ctx.translate(-camX, 0);

  if(G){
    /* ★v137 倒地角色保留影子，视觉上明确"躺在地上" */
    if(G.player && !(G.player.swordQiT > 0)){
      const sw = Math.max(5, 35-G.player.h*0.1);
      drawShadow(G.player.x, G.player.y, sw, Math.max(0, 0.4-G.player.h*0.001));
      drawRoleAuraCircle(G.player);
    }
    if(G.isPvp && G.player2 && !(G.player2.swordQiT > 0)){
      const sw = Math.max(5, 35-G.player2.h*0.1);
      drawShadow(G.player2.x, G.player2.y, sw, Math.max(0, 0.4-G.player2.h*0.001));
      drawRoleAuraCircle(G.player2);
    }
    for(const e of G.enemies) if(e.alive || e.deathT<0.5) drawShadow(e.x, e.y, 30*e.scale, 0.3);
    /* ★★v129 异常状态持续光环：按状态 until 绘制，不跟一次性技能动画一起消失 */
    if(typeof drawAllStatusAuras === 'function') drawAllStatusAuras();
    /* ★ 房间传送门 */
    drawRoomPortal();
    /* ★v126 房间垂直转场演出（攀爬/坠落）：屏幕坐标绘制，不影响战斗判定 */
    if(typeof drawRoomTransition === 'function') drawRoomTransition();

    drawGroundDrops();

    const drawables = [];
    /* ★v102 剑士十连剑气：化剑期间角色消失（连影子一起隐藏，见下方影子绘制处） */
    if(G.player && !(G.player.swordQiT > 0)){
      const playerPal = getPlayerPalette(G.player);
      const p1UseSprite = !!atlasOf(G.player.weaponIdx);
      drawables.push({ y:G.player.y, fn: p1UseSprite ? ()=>drawFighterSprite(G.player, 1.1) : ()=>drawFighter({ x:G.player.x, y:G.player.y, h:G.player.h, facing:G.player.facing, scale:1.1, pose:G.player.state, upperArmAng:G.player.upperArmAng, foreArmAng:G.player.foreArmAng, backUpperArmAng:G.player.backUpperArmAng, backForeArmAng:G.player.backForeArmAng, weaponAng:G.player.weaponAng, bodyLean:G.player.bodyLean, kneeBend:G.player.kneeBend, legPose:G.player.legPose, weapon:WEAPONS[G.player.weaponIdx].id, walkPhase:G.player.walkPhase, pal:playerPal })});
    }
    if(G.isPvp && G.player2 && !(G.player2.swordQiT > 0)){
      const player2Pal = getPlayerPalette(G.player2);
      const p2UseSprite = !!atlasOf(G.player2.weaponIdx);
      drawables.push({ y:G.player2.y, fn: p2UseSprite ? ()=>drawFighterSprite(G.player2, 1.1) : ()=>drawFighter({ x:G.player2.x, y:G.player2.y, h:G.player2.h, facing:G.player2.facing, scale:1.1, pose:G.player2.state, upperArmAng:G.player2.upperArmAng, foreArmAng:G.player2.foreArmAng, backUpperArmAng:G.player2.backUpperArmAng, backForeArmAng:G.player2.backForeArmAng, weaponAng:G.player2.weaponAng, bodyLean:G.player2.bodyLean, kneeBend:G.player2.kneeBend, legPose:G.player2.legPose, weapon:WEAPONS[G.player2.weaponIdx].id, walkPhase:G.player2.walkPhase, pal:player2Pal })});
    }
    for(const e of G.enemies){
      /* ★ 修复：敌人姿态根据状态动态计算，不再使用固定角度 */
      const ePose = e.action ? 'attack' : (e.hurtT > 0 ? 'hurt' : 'idle');
      let eUpperArm = 1.1, eForeArm = -1.1, eWeaponAng = 0, eBodyLean = 0.05, eKneeBend = 3;
      const breathe = Math.sin(G.t * 2.5 + e.walkPhase * 0.1) * 0.04;
      const breatheBob = Math.sin(G.t * 2.5 + e.walkPhase * 0.1) * 1.5;
      if(ePose === 'attack'){
        /* 攻击姿态：手臂前伸，武器水平指向目标 */
        eUpperArm = 0.3; eForeArm = -0.2; eWeaponAng = 0; eBodyLean = 0.15; eKneeBend = 6;
      } else if(ePose === 'hurt'){
        /* 受击姿态：身体后仰，手臂张开 */
        eUpperArm = 2.0; eForeArm = -0.5; eWeaponAng = 0; eBodyLean = -0.15; eKneeBend = 4;
      } else {
        /* 待机姿态：格斗架势，武器水平，根据武器类型微调 */
        const wType = e.def.weapon;
        if(wType === 'blade'){
          eUpperArm = 1.1 + breathe; eForeArm = -1.15; eBodyLean = 0.04 + breathe * 0.3;
        } else if(wType === 'spear'){
          eUpperArm = 0.95 + breathe; eForeArm = -1.0; eBodyLean = 0.08 + breathe * 0.3;
        } else if(wType === 'sword'){
          eUpperArm = 1.05 + breathe; eForeArm = -1.1; eBodyLean = 0.06 + breathe * 0.3;
        } else if(wType === 'fist'){
          eUpperArm = 1.0 + breathe; eForeArm = -1.4; eBodyLean = 0.03 + breathe * 0.3; eKneeBend = 5;
        } else if(wType === 'axe'){
          eUpperArm = 1.15 + breathe; eForeArm = -1.1; eBodyLean = 0.04 + breathe * 0.3;
        } else if(wType === 'dual'){
          eUpperArm = 1.05 + breathe; eForeArm = -1.1; eBodyLean = 0.05 + breathe * 0.3; eKneeBend = 3;
        } else {
          eUpperArm = 1.1 + breathe; eForeArm = -1.1; eBodyLean = 0.05 + breathe * 0.3;
        }
      }
      const _mat = monsterAtlasOf(e.typeKey);
      if(_mat && _mat.ready){
        drawables.push({ y:e.y, fn:()=>drawMonsterSprite(e) });
      } else {
        drawables.push({ y:e.y, fn:()=>drawFighter({ x:e.x, y:e.y - breatheBob, h:e.h, facing:e.facing, scale:e.def.scale, pose:ePose, upperArmAng:eUpperArm, foreArmAng:eForeArm, backUpperArmAng:eUpperArm - 0.15, backForeArmAng:eForeArm - 0.1, weaponAng:eWeaponAng, bodyLean:eBodyLean, kneeBend:eKneeBend, legPose:0, weapon:e.def.weapon, walkPhase:e.walkPhase, pal:e.def.pal })});
      }
    }
    /* ★ 驭兽师常驻灵兽：与角色/怪物按 y 互相遮挡 */
    if(G.pets) for(const pt of G.pets){
      drawables.push({ y:pt.y, fn:()=>{
        ctx.save();
        ctx.globalAlpha = clamp(pt.life<2?pt.life/2:1, 0, 1);
        drawBeastSpirit(ctx, pt.x, pt.y, pt);
        ctx.restore();
      }});
    }
    /* ★ 组队刷图：副本里同样把队友画出来（按 y 排序，和怪互相遮挡） */
    if(window.ONLINE && window.ONLINE.collectDrawables) window.ONLINE.collectDrawables(drawables);
    drawables.sort((a,b)=>a.y-b.y);
    for(const d of drawables) d.fn();

    /* ★ 篮球终结者：变球后篮球飞回角色手上（飞途中抛物线，到位贴手） */
    drawHoopsBall();

    for(const pr of G.projectiles) drawProjectile(pr);

    if(typeof drawDevourOrbs === 'function') drawDevourOrbs();  /* ★ 吞吞兽黑洞精灵 */
    if(typeof drawWealthBills === 'function') drawWealthBills();  /* ★ 财神气运纸币 */

    /* ★ 粒子批量绘制（性能关键）：
       旧写法每颗粒子一次 beginPath+arc+fill，几百颗就是几百次绘制调用，放两个技能直接卡死。
       现在按颜色分组、同色合并成一条路径一次 fill，绘制调用从「粒子数」降到「颜色数」；
       同时剔除屏幕外与快要消散的碎屑。 */
    const _pL = camX - 60, _pR = camX + VW + 60;
    const _byColor = {};
    const _shaped = [];
    for(let pi = 0; pi < G.particles.length; pi++){
      const pt = G.particles[pi];
      const ppx = pt.x, ppy = pt.y - pt.h;
      if(ppx < _pL || ppx > _pR) continue;
      const lifeK = pt.life / pt.maxLife;
      if(lifeK < 0.12) continue;
      /* ★v136 物象粒子：带 shape 的粒子单独画成钞票/铜钱/锁链/镜片等，不走圆点批处理 */
      if(pt.shape){ _shaped.push([ppx, ppy, pt]); continue; }
      const rr = pt.size * (lifeK + 0.5);
      let bucket = _byColor[pt.color];
      if(!bucket){ bucket = _byColor[pt.color] = []; }
      bucket.push(ppx, ppy, rr);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.82;
    for(const pcol in _byColor){
      const arr = _byColor[pcol];
      ctx.fillStyle = pcol;
      ctx.beginPath();
      for(let i = 0; i < arr.length; i += 3){
        ctx.moveTo(arr[i] + arr[i+2], arr[i+1]);
        ctx.arc(arr[i], arr[i+1], arr[i+2], 0, TAU);
      }
      ctx.fill();
    }
    /* ★v136 物象粒子绘制：每个角色技能的核心视觉（贴合用户提供的技能参考图） */
    for(let i=0;i<_shaped.length;i++){
      const ppx=_shaped[i][0], ppy=_shaped[i][1], pt=_shaped[i][2];
      drawShapeParticle(ctx, ppx, ppy, pt);
    }
    ctx.globalAlpha = 1;

    drawEffects(dt);
    drawEntityHealthBars();
    /* ★ 改进9: 技能蓄力进度圈 */
    drawSkillChargeIndicator();
    drawTexts();
    /* ★v207 焦尾琴曲谱数字在角色、状态牌、粒子与飘字之后绘制，始终位于最顶层 */
    if(typeof drawZitherMelody === 'function') drawZitherMelody();

    ctx.restore();
    if(G.player) drawUI();
    /* ★ 组队刷图：左上角小队面板（名字 + 血条） */
    if(window.ONLINE && window.ONLINE.drawTeamHud) window.ONLINE.drawTeamHud();
    drawBottomUI();
    /* ★v198 捶地鼠HUD：PvP/练习模式下 v164 兼容层（47_v164_ui.js）会跳过 drawBottomUI，这里独立绘制在屏幕坐标上 */
    if(typeof drawMoleHud === 'function') drawMoleHud();
    /* ★ 背包容量警告（战斗中也要显示） */
    if(typeof drawBagWarning === 'function') drawBagWarning();
    drawRoomMinimap();
    if(G.flash > 0.01){ ctx.fillStyle = G.hitFlashColor; ctx.globalAlpha = G.flash; ctx.fillRect(0,0,VW,VH); ctx.globalAlpha = 1; }
    /* ★ 房间转场黑幕 */
    if(G.roomFade > 0){
      ctx.fillStyle = 'rgba(0,0,0,' + (G.roomFade * 0.95).toFixed(3) + ')';
      ctx.fillRect(0, 0, VW, VH);
    }
  }
  ctx.restore();

  if(gameState === 'gameover'){
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0,0,VW,VH);
    ctx.fillStyle = '#ff5a4a'; ctx.textAlign = 'center'; ctx.font = 'bold 60px "Microsoft YaHei"';
    ctx.fillText('侠途止步', VW/2, VH/2-60);
    const btnY = VH/2+30, btnW = 220, btnH = 55, btnX = VW/2-btnW/2;
    ctx.fillStyle = 'rgba(60,120,200,0.5)';
    ctx.beginPath(); ctx.roundRect(btnX,btnY,btnW,btnH,12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 24px "Microsoft YaHei"';
    ctx.fillText('返回主菜单', VW/2, btnY+35);
    gameoverClickRegions = [{id:'back', x:btnX, y:btnY, w:btnW, h:btnH}];
    if(pressed['Space']){ gameState = 'menu'; stopBGM(); if(window.hideTouchControls) window.hideTouchControls(); delete pressed['Space']; }
  }

  if(gameState === 'win'){
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0,0,VW,VH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd700'; ctx.font = 'bold 64px "Microsoft YaHei"';
    ctx.fillText('通关！', VW/2, VH/2-100);
    ctx.fillStyle = '#ffe066'; ctx.font = 'bold 32px "Microsoft YaHei"';
    ctx.fillText('七关全部通过，天下太平！', VW/2, VH/2-45);
    ctx.fillStyle = '#ccc'; ctx.font = '22px "Microsoft YaHei"';
    ctx.fillText(`总击杀: ${G?G.totalKills:0}`, VW/2, VH/2);
    const btnY = VH/2+60, btnW = 220, btnH = 55, btnX = VW/2-btnW/2;
    ctx.fillStyle = 'rgba(60,180,120,0.5)';
    ctx.beginPath(); ctx.roundRect(btnX,btnY,btnW,btnH,12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 24px "Microsoft YaHei"';
    ctx.fillText('返回主菜单', VW/2, btnY+35);
    gameoverClickRegions = [{id:'back', x:btnX, y:btnY, w:btnW, h:btnH}];
    if(pressed['Space']){ gameState = 'menu'; stopBGM(); if(window.hideTouchControls) window.hideTouchControls(); delete pressed['Space']; }
  }

  /* ★ 剧情对话覆盖在最上层 */
  drawDropAnnounce();
  drawQuestToast();
  drawDialogue();
  handleInput();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);



/* 篮球素材图绘制（未加载完成时降级为几何橙圆） */
function drawHoopsBallImg(x, y, size){
  const im = (typeof FX_IMAGES !== 'undefined') && FX_IMAGES.hoopsBall;
  if(im && im.ok){
    ctx.drawImage(im, x-size/2, y-size/2, size, size);
    return;
  }
  ctx.fillStyle='#e8732a';
  ctx.beginPath(); ctx.arc(x,y,size/2,0,TAU); ctx.fill();
  ctx.strokeStyle='#3a1c0c'; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.moveTo(x-size/2,y); ctx.lineTo(x+size/2,y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x,y-size/2); ctx.lineTo(x,y+size/2); ctx.stroke();
}
/* 出手飞行球位置：抛物线插值，入筐后停在篮筐处；未中则砸筐弹出落地 */
function hoopsFlightPos(c){
  const f=c.flight; if(!f) return null;
  if(f.state==='in') return { x:f.hx, y:f.hy + 6 };
  if(f.state==='rim'){
    /* 砸筐瞬间的小幅抖动：贴在筐口前缘，不穿进网里 */
    const k = Math.sin((f.t||0)*70);
    return { x:f.hx + (f.dir||1)*5 + k*2, y:f.hy - 3 + k*2 };
  }
  if(f.state==='out'){
    const t = Math.min(1, (f.t||0)/0.55);
    return {
      x: f.hx - (f.dir||1)*(30 + 190*t),
      y: f.hy + 10 + 130*t*t + 60*t
    };
  }
  const t=Math.min(1, f.t/f.dur);
  return { x:f.sx+(f.hx-f.sx)*t, y:f.sy+(f.hy-f.sy)*t - Math.sin(t*Math.PI)*90 };
}
/* ★ 篮球终结者：飞回手篮球 + 出手飞向篮筐的飞行球（素材图逐帧绘制） */
function drawHoopsBall(){
  if(!G || !G._hoopsCourt || !G._hoopsCourt.active) return;
  const c = G._hoopsCourt;
  let holder = G.player;
  if(G.isPvp && G.player2 && typeof hoopsFighterId === 'function' && hoopsFighterId(G.player2)==='hoops') holder = G.player2;
  /* 敌人原地变球后飞回角色手上 */
  if(holder && !holder.dead){
    const pos = (typeof hoopsBallHandPos === 'function') ? hoopsBallHandPos(holder) : null;
    if(pos){
      drawHoopsBallImg(pos.x, pos.y, 30);
      /* 变球倒计时跟随手上的球（原位球已在球回手后隐藏） */
      const tgt = c.target;
      if(tgt && tgt.ballUntil){
        const remain = Math.max(0, Math.ceil(tgt.ballUntil - (G.t || 0)));
        ctx.save();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = 'bold 15px "Microsoft YaHei"';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,20,0,0.85)';
        ctx.strokeText(remain + 's', pos.x, pos.y - 30 - 14);
        ctx.fillStyle = '#ffe9b0';
        ctx.fillText(remain + 's', pos.x, pos.y - 30 - 14);
        ctx.restore();
      }
    }
  }
  /* 出手后沿弧线飞向篮筐 */
  if(c.flight){
    const fp = hoopsFlightPos(c);
    if(fp) drawHoopsBallImg(fp.x, fp.y, 30);
  }
}

/* ============================================================
   ★ 地面掉落物绘制（抽成函数：战斗中和「通关结算」界面都要画，
     结算界面里还要再画一次盖在半透明结算面板之上，保证看得见）
   ============================================================ */
function drawGroundDrops(){
  if(!G || !G.drops || G.drops.length === 0 || G.isPvp) return;
    const p0 = (G && G.player) ? G.player : null;
    if(G.drops && G.drops.length > 0 && !G.isPvp){
      for(const d of G.drops){
        const bobY = Math.sin(d.bobPhase) * 5;
        const drawX = d.x, drawY = d.y - 20 + bobY;
        /* ★ 吸附拖尾：从掉落物朝玩家方向拉出渐隐光带 */
        if(d.magnet && p0){
          const tdx = p0.x - d.x, tdy = (p0.y - 46) - d.y;
          const tl = Math.hypot(tdx, tdy) || 1;
          const tcolHex = d.type === 'gold' ? '#ffd750'
                        : (d.type === 'equip' ? (d.equip.tierColor || '#ffffff')
                        : (d.type === 'material' ? '#96c8ff' : '#50f0be'));
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const tg = ctx.createLinearGradient(drawX, drawY, drawX - tdx/tl*70, drawY - tdy/tl*70);
          tg.addColorStop(0, hexA(tcolHex, 0.75));
          tg.addColorStop(1, hexA(tcolHex, 0));
          ctx.strokeStyle = tg;
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(drawX, drawY);
          ctx.lineTo(drawX - tdx/tl*70, drawY - tdy/tl*70);
          ctx.stroke();
          /* 光晕 */
          const hg = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, 22);
          hg.addColorStop(0, hexA(tcolHex, 0.55));
          hg.addColorStop(1, hexA(tcolHex, 0));
          ctx.fillStyle = hg;
          ctx.beginPath(); ctx.arc(drawX, drawY, 22, 0, TAU); ctx.fill();
          ctx.restore();
        }
        // 闪烁效果（快消失时）
        const alpha = d.life < 3 ? (Math.sin(d.life * 10) > 0 ? 1 : 0.3) : 1;
        ctx.globalAlpha = alpha;
        if(d.type === 'gold'){
          // 金币：金色小圆点
          ctx.fillStyle = '#ffd700';
          ctx.beginPath(); ctx.arc(drawX, drawY, 8, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2; ctx.stroke();
          // 金币数量
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 11px "Microsoft YaHei"';
          ctx.textAlign = 'center';
          ctx.fillText(`+${d.amount||10}`, drawX, drawY - 12);
        } else if(d.type === 'equip'){
          const eq = d.equip;
          const tierIdx = ['common','advanced','rare','epic','legend','mythic'].indexOf(eq.tier);
          const tcol = eq.tierColor || '#ffffff';
          const gt = (G ? G.t : performance.now() * 0.001);
          /* ---- ★ 掉落瞬间演出：双重冲击波扩散环 + 放射光 + 中心白闪（传说/史诗） ---- */
          if(tierIdx >= 4 && (d.age || 0) < 1.1){
            const _bu = Math.min(1, (d.age || 0) / 1.1);
            const _isMy2 = eq.tier === 'mythic';
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            /* 双重贴地扩散冲击环 */
            for(let k = 0; k < 2; k++){
              const ru = Math.min(1, Math.max(0, _bu * 1.25 - k * 0.28));
              if(ru <= 0 || ru >= 1) continue;
              const rr = 12 + ru * (_isMy2 ? 95 : 66);
              ctx.strokeStyle = hexA(tcol, (1 - ru) * (_isMy2 ? 0.85 : 0.6));
              ctx.lineWidth = 3.5 * (1 - ru) + 1;
              ctx.beginPath();
              ctx.ellipse(drawX, drawY + 7, rr, rr * 0.32, 0, 0, TAU);
              ctx.stroke();
            }
            /* 放射光条 + 中心白闪（前 0.55 秒） */
            if(_bu < 0.5){
              const rayN = _isMy2 ? 12 : 8;
              const rayLen = (1 - _bu / 0.5) * (_isMy2 ? 78 : 52);
              const rot = _bu * 0.9;
              for(let k = 0; k < rayN; k++){
                const ang = rot + k * TAU / rayN;
                ctx.strokeStyle = hexA(k % 2 ? '#ffffff' : tcol, (1 - _bu / 0.5) * 0.8);
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(drawX + Math.cos(ang) * 10, drawY - 6 + Math.sin(ang) * 6);
                ctx.lineTo(drawX + Math.cos(ang) * (10 + rayLen), drawY - 6 + Math.sin(ang) * (6 + rayLen * 0.55));
                ctx.stroke();
              }
              const fr = (1 - _bu / 0.5) * (_isMy2 ? 46 : 30);
              const fg = ctx.createRadialGradient(drawX, drawY - 6, 0, drawX, drawY - 6, fr);
              fg.addColorStop(0, hexA('#ffffff', (1 - _bu / 0.5) * 0.9));
              fg.addColorStop(0.5, hexA(tcol, (1 - _bu / 0.5) * 0.5));
              fg.addColorStop(1, hexA(tcol, 0));
              ctx.fillStyle = fg;
              ctx.beginPath(); ctx.arc(drawX, drawY - 6, fr, 0, TAU); ctx.fill();
            }
            ctx.restore();
          }
          /* ---- 地面光斑 ---- */
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const rg = ctx.createRadialGradient(drawX, drawY + 7, 1, drawX, drawY + 7, 36);
          rg.addColorStop(0, hexA(tcol, 0.55));
          rg.addColorStop(1, hexA(tcol, 0));
          ctx.fillStyle = rg;
          ctx.beginPath(); ctx.ellipse(drawX, drawY + 7, 36, 12, 0, 0, TAU); ctx.fill();
          /* ---- 品阶光柱（稀有以上） ---- */
          if(tierIdx >= 2){
            const isMythic = eq.tier === 'mythic';
            const ph = isMythic ? 180 : (72 + tierIdx * 24);
            const pulse = isMythic ? (0.50 + Math.sin(gt * 6 + d.bobPhase) * 0.15) : (0.26 + Math.sin(gt * 4 + d.bobPhase) * 0.10);
            const pg = ctx.createLinearGradient(drawX, drawY - ph, drawX, drawY + 7);
            pg.addColorStop(0, hexA(tcol, 0));
            pg.addColorStop(0.3, hexA(tcol, pulse * 0.6));
            pg.addColorStop(0.6, hexA(tcol, pulse));
            pg.addColorStop(1, hexA(tcol, isMythic ? 0.85 : 0.52));
            ctx.fillStyle = pg;
            const pillarW = isMythic ? 28 : 15;
            ctx.beginPath();
            ctx.moveTo(drawX - pillarW * 0.35, drawY + 7);
            ctx.lineTo(drawX - pillarW, drawY - ph);
            ctx.lineTo(drawX + pillarW, drawY - ph);
            ctx.lineTo(drawX + pillarW * 0.35, drawY + 7);
            ctx.closePath(); ctx.fill();
            /* 史诗光柱两侧额外辉光 */
            if(isMythic){
              const glowW = 60;
              const sideGlow = ctx.createLinearGradient(drawX - glowW, drawY, drawX + glowW, drawY);
              sideGlow.addColorStop(0, hexA(tcol, 0));
              sideGlow.addColorStop(0.5, hexA(tcol, 0.18));
              sideGlow.addColorStop(1, hexA(tcol, 0));
              ctx.fillStyle = sideGlow;
              ctx.fillRect(drawX - glowW, drawY - ph, glowW * 2, ph + 7);
            }
            /* 上升光尘 */
            const dustCount = isMythic ? 8 : 3;
            for(let k = 0; k < dustCount; k++){
              const u = ((gt * (isMythic ? 0.8 : 0.55) + k * (1 / dustCount)) % 1);
              const dustSize = isMythic ? 3.2 : 1.9;
              const dustAlpha = (1 - u) * (isMythic ? 0.95 : 0.75);
              ctx.fillStyle = hexA(tcol, dustAlpha);
              ctx.beginPath();
              const dustX = drawX + Math.sin(u * 9 + k * 2) * (isMythic ? 18 : 9);
              ctx.arc(dustX, drawY + 4 - u * ph, dustSize, 0, TAU);
              ctx.fill();
            }
            /* 史诗顶部扩散光环 */
            if(isMythic){
              const ringR = 22 + Math.sin(gt * 3) * 6;
              ctx.strokeStyle = hexA(tcol, 0.6);
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.ellipse(drawX, drawY - ph + 10, ringR, ringR * 0.35, 0, 0, TAU);
              ctx.stroke();
            }
          }
          ctx.restore();
          /* ---- 图标底框（品阶渐变） ---- */
          ctx.globalAlpha = alpha;
          const bgG = ctx.createLinearGradient(drawX, drawY - 16, drawX, drawY + 16);
          bgG.addColorStop(0, hexA(tcol, 0.30));
          bgG.addColorStop(1, 'rgba(6,8,14,0.92)');
          ctx.fillStyle = bgG;
          ctx.beginPath(); ctx.roundRect(drawX - 16, drawY - 16, 32, 32, 4); ctx.fill();
          ctx.strokeStyle = hexA(tcol, 0.9); ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.roundRect(drawX - 15.5, drawY - 15.5, 31, 31, 4); ctx.stroke();
          /* ---- 装备本体图标 ---- */
          drawEquipIcon(eq.slot, eq.weaponType, drawX - 12, drawY - 12, 24);
          /* ---- 名称（品阶色 + 描边，保证暗底可读） ---- */
          const label = eq.name || '';
          ctx.font = 'bold 10px "Microsoft YaHei"';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
          ctx.strokeText(label, drawX, drawY - 21);
          ctx.fillStyle = tcol;
          ctx.fillText(label, drawX, drawY - 21);
          /* 套装件额外标注 */
          if(eq.setId){
            ctx.font = 'bold 8px "Microsoft YaHei"';
            ctx.lineWidth = 2.5;
            ctx.strokeText('【套装】', drawX, drawY - 31);
            ctx.fillStyle = '#ffd166';
            ctx.fillText('【套装】', drawX, drawY - 31);
          }
        } else if(d.type === 'prop'){
          /* 药水：红瓶（回血）/ 蓝瓶（回蓝） */
          const pid = (d.prop && d.prop.id) || 'hp1';
          const pm = (typeof potionMeta === 'function') ? potionMeta(pid) : { kind:'hp', color:'#ff5f6d', name:'生命药水' };
          const isHp = pm.kind === 'hp';
          const bw2 = 13, bh2 = 17;
          ctx.save();
          ctx.translate(drawX, drawY);
          /* 瓶身 */
          ctx.fillStyle = isHp ? 'rgba(255,80,95,0.95)' : 'rgba(70,150,255,0.95)';
          ctx.beginPath(); ctx.roundRect(-bw2/2, -bh2/2 + 3, bw2, bh2 - 3, 3); ctx.fill();
          /* 瓶口 + 塞子 */
          ctx.fillStyle = 'rgba(230,240,255,0.9)';
          ctx.fillRect(-3, -bh2/2 - 1, 6, 5);
          ctx.fillStyle = '#c9a84c';
          ctx.fillRect(-4, -bh2/2 - 4, 8, 4);
          /* 高光 */
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fillRect(-bw2/2 + 2, -bh2/2 + 6, 2.4, bh2 - 11);
          /* 十字 / 水滴 */
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          if(isHp){ ctx.fillRect(-4, -1.2, 8, 2.4); ctx.fillRect(-1.2, -4, 2.4, 8); }
          else { ctx.beginPath(); ctx.moveTo(0,-4); ctx.quadraticCurveTo(4,1,0,4); ctx.quadraticCurveTo(-4,1,0,-4); ctx.fill(); }
          ctx.restore();
          /* 名称 */
          ctx.fillStyle = pm.color;
          ctx.font = 'bold 10px "Microsoft YaHei"';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
          ctx.strokeText(pm.name, drawX, drawY - 14);
          ctx.fillText(pm.name, drawX, drawY - 14);
        } else if(d.type === 'material'){
          // 强化材料：灰色石头
          ctx.fillStyle = '#88ccff';
          ctx.beginPath(); ctx.moveTo(drawX, drawY-9); ctx.lineTo(drawX+8, drawY); ctx.lineTo(drawX, drawY+9); ctx.lineTo(drawX-8, drawY); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
          // 材料名称
          const matNames = { enhance_stone_low: '下级强化石', enhance_stone_mid: '中级强化石', enhance_stone_high: '高级强化石', chaos_stone: '混沌魔石', adjust_box: '调整箱' };
          /* 掉落体上带的是 material 对象，优先用它自己的名字（v44 起调整箱也走这条路） */
          const matLabel = (d.material && d.material.name) || matNames[d.matType] || '强化石';
          const matColor = (d.material && d.material.id === 'adjust_box') ? '#7fd4ff' : '#88ccff';
          ctx.fillStyle = matColor;
          ctx.font = 'bold 10px "Microsoft YaHei"';
          ctx.textAlign = 'center';
          ctx.fillText(matLabel, drawX, drawY - 15);
        }
        ctx.globalAlpha = 1;
      }
}
}
