/* ===== 命名界面 ===== */
let nameInputClickRegions = [];

function drawNameInput(){
  ctx.fillStyle = 'rgba(0,0,0,0.9)';
  ctx.fillRect(0, 0, VW, VH);
  
  nameInputClickRegions = [];
  
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 36px "Microsoft YaHei"';
  ctx.fillText('创建角色', VW/2, 150);
  
  ctx.fillStyle = '#aaa';
  ctx.font = '18px "Microsoft YaHei"';
  ctx.fillText('请输入你的角色名字', VW/2, 200);
  
  // 输入框
  const inputW = 400, inputH = 50;
  const inputX = VW/2 - inputW/2;
  const inputY = 250;
  
  ctx.fillStyle = 'rgba(40,40,60,0.8)';
  ctx.beginPath();
  ctx.roundRect(inputX, inputY, inputW, inputH, 8);
  ctx.fill();
  ctx.strokeStyle = nameInputActive ? '#ffd166' : '#666';
  ctx.lineWidth = 2;
  ctx.stroke();
  
  ctx.fillStyle = '#fff';
  ctx.font = '20px "Microsoft YaHei"';
  ctx.textAlign = 'left';
  ctx.fillText(playerName || '请输入名字...', inputX + 20, inputY + 32);
  
  // 确认按钮
  const btnW = 200, btnH = 50;
  const btnX = VW/2 - btnW/2;
  const btnY = 350;
  
  ctx.fillStyle = 'rgba(60,120,60,0.8)';
  ctx.beginPath();
  ctx.roundRect(btnX, btnY, btnW, btnH, 8);
  ctx.fill();
  ctx.strokeStyle = '#2ecc71';
  ctx.lineWidth = 2;
  ctx.stroke();
  
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px "Microsoft YaHei"';
  ctx.textAlign = 'center';
  ctx.fillText('开始游戏', btnX + btnW/2, btnY + 33);
  
  nameInputClickRegions.push({ x: btnX, y: btnY, w: btnW, h: btnH, confirm: true });
  
  // 提示
  ctx.fillStyle = '#888';
  ctx.font = '14px "Microsoft YaHei"';
  ctx.fillText('点击输入框后用键盘输入名字，按回车或点击开始游戏', VW/2, 450);
}

function drawCharPreview(char, weapon){
  /* ★v88 程序化角色预览（无图集职业用）：完整人形 + 职业配色 + 专属武器，避免选角卡片只显示色块 */
  const pal = char.pal;
  ctx.save();
  ctx.scale(1.15, 1.15);   /* 略微放大，填满卡片立绘区 */
  /* 披风/ background 光晕由调用方绘制，这里只画人形 */
  /* 腿 */
  ctx.strokeStyle = pal.pants; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-5, 8); ctx.lineTo(-6, 24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, 8); ctx.lineTo(7, 24); ctx.stroke();
  ctx.fillStyle = '#2a1a10';
  ctx.beginPath(); ctx.ellipse(-7, 25, 6, 3, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(8, 25, 6, 3, 0, 0, TAU); ctx.fill();
  /* 身体（上宽下窄袍形） */
  ctx.fillStyle = pal.cloth;
  ctx.beginPath();
  ctx.moveTo(-11, -16); ctx.lineTo(11, -16);
  ctx.quadraticCurveTo(15, -2, 13, 9); ctx.lineTo(-13, 9);
  ctx.quadraticCurveTo(-15, -2, -11, -16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.cloth2;
  ctx.beginPath(); ctx.moveTo(-11,-16); ctx.lineTo(0,-16); ctx.lineTo(3,9); ctx.lineTo(-13,9); ctx.closePath(); ctx.fill();
  /* 腰带 */
  ctx.fillStyle = pal.belt; ctx.fillRect(-13, 0, 26, 4);
  ctx.fillStyle = '#e8c45a'; ctx.fillRect(-3, 0, 6, 4);
  /* 手臂 */
  ctx.strokeStyle = pal.cloth; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(-16, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -14); ctx.lineTo(16, -2); ctx.stroke();
  ctx.strokeStyle = pal.skin; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-18, 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(16, -2); ctx.lineTo(20, 2); ctx.stroke();
  /* 头 */
  ctx.fillStyle = pal.skin;
  ctx.beginPath(); ctx.ellipse(0, -28, 10, 12, 0, 0, TAU); ctx.fill();
  /* 帽子/发髻 */
  ctx.fillStyle = pal.hat;
  ctx.beginPath(); ctx.arc(0, -32, 11, Math.PI, TAU); ctx.fill();
  ctx.fillRect(-12, -33, 24, 4);
  /* 眼睛 */
  ctx.fillStyle = '#2a1a10';
  ctx.beginPath(); ctx.arc(-4, -28, 1.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(4, -28, 1.4, 0, TAU); ctx.fill();
  /* 专属武器（复用战斗绘制分支，覆盖全部新旧职业） */
  if(typeof drawWeaponWithHands === 'function'){
    drawWeaponWithHands(weapon.id, 20, 2, 0, pal.skin, -18, 6, 0.4);
  } else {
    ctx.strokeStyle = weapon.color; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(16, -4); ctx.lineTo(44, -12); ctx.stroke();
  }
  ctx.restore();
}

/* ★v95 胜利者头顶简易烟花：两簇循环绽放的彩色粒子，不遮挡战场 */
function drawVictoryFireworks(){
  if(!G || !pvpWinner || pvpWinner < 1) return;
  const winner = pvpWinner === 2 ? G.player2 : G.player;
  if(!winner || winner.dead) return;
  const t = ((typeof performance !== 'undefined' ? performance.now() : Date.now())/1000);
  const cx = winner.x, cy = winner.y - (winner.h || 180)*0.75 - 100*depthScale(winner.y);
  const cols = ['#ffd166','#ff6a9a','#8fe8ff','#b9ff8f','#c79aff'];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for(let b=0;b<2;b++){
    const phase = (t*0.62 + b*0.5) % 1;
    const bx = cx + Math.sin(t*0.9 + b*2)*54;
    const by = cy - 26 - Math.sin(phase*Math.PI)*48;
    const r = 8 + phase*42;
    ctx.globalAlpha = (1-phase)*0.95;
    for(let i=0;i<12;i++){
      const a = i/12*TAU + b*0.4;
      ctx.fillStyle = cols[(i+b)%cols.length];
      ctx.beginPath();
      ctx.arc(bx+Math.cos(a)*r, by+Math.sin(a)*r*0.75, Math.max(0.6, 2.8*(1-phase*0.5)), 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPvpEnd(){
  /* ★v95 去掉全屏黑幕：战场、胜利者、碎片都保留，只弹出悬浮胜利文字 */
  pvpEndClickRegions = [];
  ctx.textAlign = 'center';
  const gateKeeper = !pvpFromMenu;
  let txt, color;
  if(pvpWinner === 0){ txt = '平 局'; color = '#d8dee8'; }
  else if(gateKeeper){ const win = pvpWinner === 1; txt = win ? '挑战成功！' : '挑战失败...'; color = win ? '#ffd700' : '#ff8a7a'; }
  else { txt = `玩家${pvpWinner} 获胜！`; color = (WEAPONS[pvpSelect[pvpWinner-1]] || {}).color || '#ffd166'; }
  const ty = VH/2 - 118;
  ctx.save();
  ctx.font = 'bold 58px "Microsoft YaHei"';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = color; ctx.shadowBlur = 26;
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,0.78)';
  ctx.strokeText(txt, VW/2, ty);
  ctx.fillStyle = color; ctx.fillText(txt, VW/2, ty);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 15px "Microsoft YaHei"';
  ctx.fillStyle = 'rgba(215,228,240,0.72)';
  ctx.fillText('战斗结束', VW/2, ty+48);
  ctx.restore();
  const btnY = VH/2+70, btnW = 220, btnH = 55, btnX = VW/2-btnW/2;
  ctx.fillStyle = 'rgba(60,120,200,0.5)';
  ctx.beginPath(); ctx.roundRect(btnX,btnY,btnW,btnH,12); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 24px "Microsoft YaHei"';
  ctx.fillText(gateKeeper ? '返回城镇' : '返回主菜单', VW/2, btnY+35);
  pvpEndClickRegions.push({id:'back', x:btnX, y:btnY, w:btnW, h:btnH});
}

/* ★ 改进7: 暂停菜单 */
function drawPauseMenu(){
  // 半透明遮罩
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, 0, VW, VH);
  
  // 暂停面板（加大以容纳按钮）
  const panelW = 400, panelH = 420;
  const panelX = (VW - panelW) / 2, panelY = (VH - panelH) / 2;
  
  ctx.fillStyle = 'rgba(30,30,50,0.95)';
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 15);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  
  // 标题
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 32px "Microsoft YaHei"';
  ctx.fillText('游戏暂停', VW/2, panelY + 50);
  
  // 提示文字
  ctx.fillStyle = '#aaa';
  ctx.font = '16px "Microsoft YaHei"';
  ctx.fillText('按 ESC 继续游戏', VW/2, panelY + 100);
  
  // 操作说明
  ctx.fillStyle = '#88ccff';
  ctx.font = '14px "Microsoft YaHei"';
  ctx.fillText('操作说明:', VW/2, panelY + 140);
  
  ctx.fillStyle = '#ccc';
  ctx.font = '13px "Microsoft YaHei"';
  ctx.textAlign = 'left';
  const instructions = [
    'WASD / 方向键 - 移动',
    'J - 攻击 / 交互',
    '1/2/3 - 释放技能',
    '空格 - 跳跃',
    'I - 背包  U - 技能  C - 角色',
    'B - 强化  ESC - 暂停'
  ];
  let iy = panelY + 165;
  for(const line of instructions){
    ctx.fillText(line, panelX + 60, iy);
    iy += 20;
  }
  
  // ★ 按钮区域
  pauseClickRegions = [];
  const btnW = 160, btnH = 44, btnGap = 20;
  const btnY = panelY + panelH - 70;
  
  // 继续游戏按钮
  const resumeX = VW/2 - btnW - btnGap/2;
  ctx.fillStyle = 'rgba(60,160,100,0.7)';
  ctx.beginPath(); ctx.roundRect(resumeX, btnY, btnW, btnH, 10); ctx.fill();
  ctx.strokeStyle = '#5ee6a0'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 18px "Microsoft YaHei"';
  ctx.textAlign = 'center';
  ctx.fillText('继续游戏', resumeX + btnW/2, btnY + 29);
  pauseClickRegions.push({ action:'resume', x:resumeX, y:btnY, w:btnW, h:btnH });
  
  // 返回城镇按钮
  const townX = VW/2 + btnGap/2;
  ctx.fillStyle = 'rgba(200,80,60,0.7)';
  ctx.beginPath(); ctx.roundRect(townX, btnY, btnW, btnH, 10); ctx.fill();
  ctx.strokeStyle = '#ff8a6a'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 18px "Microsoft YaHei"';
  ctx.textAlign = 'center';
  ctx.fillText('返回城镇', townX + btnW/2, btnY + 29);
  pauseClickRegions.push({ action:'backToTown', x:townX, y:btnY, w:btnW, h:btnH });
}
