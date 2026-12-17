/* ============================================================
   ★ DNF 风格城镇 HUD
   ── 左上：角色卡（头像 / 名字 / 职业 / 等级 / HP / MP / EXP）
   ── 右上：任务追踪 + 金币
   ── 左侧：功能按钮组
   ── 底部：技能快捷栏
   原则：只显示"每时每刻都要看"的信息，其余全部收进面板
   ============================================================ */
const JOB_NAMES = ['剑士','剑客','枪手','格斗家','炼药师','撼山者','符咒师','丹道师','琴师','影刃','驭兽师','玄冰使','神弓手','伏魔僧','卧龙','丹青客','诗剑仙','水灵仙'];
const JOB_TITLE = ['剑士（宝剑）','剑客（大刀）','枪手（长枪）','格斗家（手套）','炼药师（药草）','撼山者（大斧）','符咒师（符咒）','丹道师（药鼎）','琴师（焦尾琴）','影刃（双影匕）','驭兽师（兽魂铃）','玄冰使（冰魄杖）','神弓手（彤弓）','伏魔僧（禅杖）','卧龙（羽扇）','丹青客（毛笔）','诗剑仙（折扇）','水灵仙（油纸伞）'];
let townSideBtnRegions = [];
/* ★ v161 NPC 名牌避让：每帧清空，drawNPC 依次登记，重叠则上移一层 */
let townNameplateBoxes = [];

/* ============================================================
   ★ v161 城镇实景背景系统
   五座城镇各用一张实景街道图，整图铺满屏幕（不做横向拼接，避免竖缝）。
   图片在 00_loader 已预热浏览器缓存，这里用同 URL 的 Image 取回即可。
   ============================================================ */
const TOWN_SCENE_IMG = {
  center: (function(){ const im=new Image(); im.ok=false; im.onload=function(){im.ok=true;}; im.onerror=function(){im.ok=false;}; im.src='assets/bg/bg_town_scene.webp'; return im; })(),
  east:   (function(){ const im=new Image(); im.ok=false; im.onload=function(){im.ok=true;}; im.onerror=function(){im.ok=false;}; im.src='assets/bg/bg_town_scene2.webp'; return im; })(),
  south:  (function(){ const im=new Image(); im.ok=false; im.onload=function(){im.ok=true;}; im.onerror=function(){im.ok=false;}; im.src='assets/bg/bg_town_scene3.webp'; return im; })(),
  west:   (function(){ const im=new Image(); im.ok=false; im.onload=function(){im.ok=true;}; im.onerror=function(){im.ok=false;}; im.src='assets/bg/bg_town_street.webp'; return im; })(),
  north:  (function(){ const im=new Image(); im.ok=false; im.onload=function(){im.ok=true;}; im.onerror=function(){im.ok=false;}; im.src='assets/bg/bg_town.webp'; return im; })()
};
function townSceneImage(key){ const im = TOWN_SCENE_IMG[key]; return (im && im.ok && im.naturalWidth>0) ? im : null; }
function townStyle(def){
  if(typeof TOWN_STYLE === 'undefined') return { motif:'star', accent:'#c9a84c', gate:'#7fd0ff', sky:['#1a1a3e','#3a2a5e','#6a4a7e'], label:'星轨', landmark:'引灯亭' };
  return (def && TOWN_STYLE[def.key]) ? TOWN_STYLE[def.key] : TOWN_STYLE.center;
}

/* 五城风格层：正式图片到位后作为主题滤镜叠加；图片未到位时作为程序化风格底图。
   center=星轨金紫，east=海潮青绿，south=炭火赤橙，west=竹墨青灰，north=霜魂紫蓝。 */
function drawTownStyleLayer(def, camX, t, strong){
  if(!def) return;
  const st = townStyle(def);
  const a = strong ? 0.58 : 0.12;
  ctx.save();
  const wash = ctx.createLinearGradient(0, 0, 0, VH);
  wash.addColorStop(0, hexA(st.sky[0], a * 0.92));
  wash.addColorStop(0.55, hexA(st.sky[1], a * 0.34));
  wash.addColorStop(1, hexA(st.sky[2], a * 0.72));
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, VW, VH);
  ctx.globalAlpha = strong ? 0.36 : 0.16;
  ctx.strokeStyle = st.accent;
  ctx.fillStyle = st.accent;
  const off = ((camX * 0.18) % 260 + 260) % 260;
  if(st.motif === 'star'){
    ctx.lineWidth = 1.1;
    for(let i = 0; i < 5; i++){
      const bx = i * 260 - off + 40, by = 96 + (i % 2) * 46;
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.lineTo(bx + 96, by - 30);
      ctx.lineTo(bx + 178, by + 26); ctx.lineTo(bx + 250, by - 12);
      ctx.stroke();
      for(const px of [bx, bx + 96, bx + 178, bx + 250]) ctx.fillRect(px - 2, by - 2, 4, 4);
    }
  } else if(st.motif === 'wave'){
    ctx.lineWidth = 1.6;
    for(let row = 0; row < 4; row++){
      const base = 120 + row * 42;
      ctx.beginPath();
      for(let x = -40; x <= VW + 40; x += 12){
        const y = base + Math.sin((x + off) * 0.018 + row) * 9;
        if(x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if(st.motif === 'ember'){
    for(let i = 0; i < 28; i++){
      const px = (i * 97 + Math.sin(t * 0.7 + i) * 22) % (VW + 40) - 20;
      const py = (VH - ((t * (34 + i % 5 * 9) + i * 83) % (VH + 60)));
      ctx.globalAlpha = (strong ? 0.34 : 0.14) * (0.5 + 0.5 * Math.sin(t * 2 + i));
      ctx.beginPath(); ctx.arc(px, py, 1.6 + (i % 3), 0, TAU); ctx.fill();
    }
  } else if(st.motif === 'bamboo'){
    ctx.lineWidth = 5;
    for(let i = 0; i < 9; i++){
      const bx = i * 180 - off + 30;
      ctx.beginPath(); ctx.moveTo(bx, 90); ctx.lineTo(bx + 8, GY_BOTTOM - 90); ctx.stroke();
      ctx.lineWidth = 1.6;
      for(let k = 0; k < 4; k++){
        const ly = 150 + k * 74;
        ctx.beginPath(); ctx.ellipse(bx + 26, ly, 26, 7, -0.5, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(bx - 26, ly + 30, 24, 6, 0.5, 0, TAU); ctx.stroke();
      }
      ctx.lineWidth = 5;
    }
  } else if(st.motif === 'frost'){
    ctx.lineWidth = 1.2;
    for(let i = 0; i < 16; i++){
      const px = (i * 137 - off + 30) % (VW + 60) - 30;
      const py = 70 + ((i * 83) % 220);
      const r = 8 + (i % 3) * 3;
      for(let k = 0; k < 6; k++){
        const a = k * Math.PI / 3;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/* ★ v165：把单张实景图缓存成远/中/街三层，层间羽化，横向镜头各走各的速度。
   这套做法对应公开教程里的「AI 出底图 → 手工拆层 → 引擎里按层视差」。 */
const TOWN_BAND_CACHE = {};
function townBandCanvas(key, im, srcY0, srcY1, dstY0, dstY1, feather){
  const ck = key + '|' + im.naturalWidth + 'x' + im.naturalHeight + '|' + VW + 'x' + VH
           + '|' + srcY0 + '-' + srcY1 + '-' + dstY0 + '-' + dstY1;
  const hit = TOWN_BAND_CACHE[ck];
  if(hit) return hit;
  const pad = 96;
  const h = Math.max(1, Math.round((dstY1 - dstY0) * VH));
  const c = document.createElement('canvas');
  c.width = Math.round(VW + pad * 2);
  c.height = h;
  const g = c.getContext('2d');
  const sy = Math.round(srcY0 * im.naturalHeight);
  const sh = Math.max(1, Math.round((srcY1 - srcY0) * im.naturalHeight));
  g.drawImage(im, 0, sy, im.naturalWidth, sh, 0, 0, c.width, h);
  if(feather > 0){
    const f = Math.max(0.02, Math.min(0.22, feather));
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(f, 'rgba(0,0,0,1)');
    grad.addColorStop(1 - f, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, h);
    g.globalCompositeOperation = 'source-over';
  }
  TOWN_BAND_CACHE[ck] = c;
  return c;
}
function drawTownStreetGuides(def, p, t){
  if(!def) return;
  const st = townStyle(def);
  const topY = VH * 0.70, botY = VH + 8, vx = VW / 2 - p * 18;
  ctx.save();
  ctx.lineWidth = 1;
  for(let i = -5; i <= 5; i++){
    ctx.strokeStyle = hexA(st.accent, 0.16 + (i === 0 ? 0.10 : 0));
    ctx.beginPath();
    ctx.moveTo(vx + i * 46, topY);
    ctx.lineTo(vx + i * 230, botY);
    ctx.stroke();
  }
  for(let i = 1; i <= 7; i++){
    const k = i / 8, y = topY + (botY - topY) * k * k;
    ctx.strokeStyle = hexA(st.accent, 0.05 + k * 0.07);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VW, y);
    ctx.stroke();
  }
  ctx.restore();
}
function drawTownSceneBg(def, camX, t){
  if(!def) return false;
  const im = townSceneImage(def.key);
  if(!im) return false;
  const p = clamp((camX - (def.ox + TOWN_ZONE_W / 2)) / (TOWN_ZONE_W / 2), -1, 1);
  const st = townStyle(def);
  const specs = [
    { s0:0.00, s1:0.43, d0:0.00, d1:0.43, sp:14, f:0.10, a:1.00 },
    { s0:0.26, s1:0.82, d0:0.26, d1:0.82, sp:34, f:0.08, a:0.96 },
    { s0:0.70, s1:1.00, d0:0.70, d1:1.00, sp:58, f:0.05, a:0.98 }
  ];
  ctx.save();
  ctx.fillStyle = st.sky[1];
  ctx.fillRect(0, 0, VW, VH);
  for(const sp of specs){
    const band = townBandCanvas(def.key, im, sp.s0, sp.s1, sp.d0, sp.d1, sp.f);
    ctx.globalAlpha = sp.a;
    ctx.drawImage(band, -96 - p * sp.sp, sp.d0 * VH, band.width, band.height);
  }
  ctx.globalAlpha = 1;
  drawTownStreetGuides(def, p, t);
  /* 顶部与底部压暗：让 HUD 文字可读、并和街道人物衔接 */
  const topG = ctx.createLinearGradient(0, 0, 0, VH * 0.20);
  topG.addColorStop(0, 'rgba(6,10,18,0.55)');
  topG.addColorStop(1, 'rgba(6,10,18,0)');
  ctx.fillStyle = topG; ctx.fillRect(0, 0, VW, VH * 0.20);
  const botG = ctx.createLinearGradient(0, VH * 0.72, 0, VH);
  botG.addColorStop(0, 'rgba(6,10,18,0)');
  botG.addColorStop(1, 'rgba(6,10,18,0.42)');
  ctx.fillStyle = botG; ctx.fillRect(0, VH * 0.72, VW, VH * 0.28);
  ctx.restore();
  return true;
}

/* 通用状态条 */
function hudBar(x, y, w, h, ratio, c1, c2, label){
  ctx.fillStyle = 'rgba(0,0,0,0.66)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h/2); ctx.fill();
  if(ratio > 0.002){
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * ratio), h, h/2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 1, y + 1, w - 2, Math.max(1, h * 0.42), h * 0.4); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, h/2); ctx.stroke();
  if(label){
    ctx.textAlign = 'center';
    ctx.font = 'bold 9px "Microsoft YaHei"';
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(label, x + w/2, y + h - 2.5);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillText(label, x + w/2, y + h - 2.5);
  }
}

/* 侧边按钮矢量图标 */
function drawTownBtnIcon(kind, cx, cy, color){
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = hexA(color, 0.9);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  if(kind === 'inventory'){
    ctx.beginPath(); ctx.roundRect(-12, -6, 24, 18, 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, -6); ctx.lineTo(-5, -11);
    ctx.lineTo(5, -11); ctx.lineTo(5, -6); ctx.stroke();
    ctx.fillRect(-2.5, -1, 5, 9);
  } else if(kind === 'skillMenu'){
    ctx.beginPath();
    for(let i = 0; i < 12; i++){
      const a = -Math.PI/2 + i * Math.PI/6;
      const r = (i % 2 === 0) ? 12 : 5.4;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if(i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if(kind === 'characterInfo'){
    ctx.beginPath(); ctx.arc(0, -7, 5.5, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-11, 11);
    ctx.quadraticCurveTo(-9, -1, 0, -1);
    ctx.quadraticCurveTo(9, -1, 11, 11);
    ctx.stroke();
  } else if(kind === 'questMenu'){
    ctx.beginPath(); ctx.roundRect(-10, -11, 20, 22, 2.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(4, -5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, 5); ctx.lineTo(2, 5); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(6, 9); ctx.quadraticCurveTo(1, 4, 6, -1);
    ctx.quadraticCurveTo(11, 4, 6, 9);
    ctx.closePath(); ctx.fill();
  } else if(kind === 'auction'){
    /* 交易行：天平 + 金币 */
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, -6); ctx.lineTo(11, -6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, 10); ctx.lineTo(8, 10); ctx.stroke();
    ctx.beginPath(); ctx.arc(-9, -1, 4.2, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(9, -1, 4.2, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -10, 2.2, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawTownSideButtons(){
  /* ★ 手机端：画布只是中间一条横带，摇杆在画布外面，canvas 画图标对不上，
     改由 #mTownBtns（js/42_mobile_bar.js）用 DOM 按钮画在摇杆右边 */
  const _tc = document.getElementById('touchControls');
  if(_tc && _tc.classList.contains('mobile')){
    townSideBtnRegions = [];
    return;
  }
  const items = [
    { id:'inventory',     key:'I', label:'背包', color:'#5b9cff' },
    { id:'skillMenu',     key:'U', label:'技能', color:'#ffc860' },
    { id:'characterInfo', key:'C', label:'角色', color:'#5be08a' },
    { id:'questMenu',     key:'Q', label:'任务', color:'#ffd166' },
    { id:'auction',       key:'T', label:'交易行', color:'#c39bff' }
  ];
  /* ★ 电脑端：贴着触控「跳跃 ↑」键的右侧排成一横排（06_touch.js 算好锚点）
     没有锚点（手机 / 触控未启用）就退回左侧竖排 */
  const anchor = window.__hudIconAnchor;
  const horiz = !!(anchor && anchor.x > 0);
  const S = 28;
  const x0 = horiz ? Math.round(anchor.x) : 84;
  const y0 = horiz ? Math.round(anchor.y - S / 2) : 158;
  const step = horiz ? S + 7 : 34;

  /* ★ 检查是否有未使用的技能点 */
  const hasSkillPoints = G && G.player && (G.player.skillPoints || 0) > 0;

  townSideBtnRegions = [];
  const mx = MOUSE.in ? MOUSE.x : -9999, my = MOUSE.in ? MOUSE.y : -9999;
  for(let i = 0; i < items.length; i++){
    const it = items[i];
    const x = horiz ? x0 + i * step : x0;
    const y = horiz ? y0 : y0 + i * step;
    const hover = mx >= x && mx <= x + S && my >= y && my <= y + S;
    const bg = ctx.createLinearGradient(x, y, x, y + S);
    bg.addColorStop(0, hover ? 'rgba(44,64,90,0.96)' : 'rgba(12,18,28,0.86)');
    bg.addColorStop(1, 'rgba(8,12,20,0.94)');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(x, y, S, S, 7); ctx.fill();
    ctx.strokeStyle = hover ? it.color : hexA(it.color, 0.42);
    ctx.lineWidth = hover ? 2 : 1.3;
    ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, S - 1, S - 1, 7); ctx.stroke();
    /* 图标按按钮尺寸等比缩放，避免大图标配小底板仍然显得臃肿 */
    ctx.save();
    ctx.translate(x + S / 2, y + S / 2 - 2);
    ctx.scale(S / 52, S / 52);
    drawTownBtnIcon(it.id, 0, 0, it.color);
    ctx.restore();
    /* 快捷键角标 */
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.beginPath(); ctx.roundRect(x + 2, y + S - 10, 9, 8, 2); ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = 'bold 7px "Microsoft YaHei"';
    ctx.fillStyle = hexA(it.color, 0.95);
    ctx.fillText(it.key, x + 6.5, y + S - 3);
    /* 名称：竖排写在右边，横排写在下面 */
    ctx.fillStyle = hover ? '#ffffff' : 'rgba(180,196,212,0.85)';
    ctx.font = '8px "Microsoft YaHei"';
    if(horiz){
      ctx.textAlign = 'center';
      ctx.fillText(it.label, x + S / 2, y + S + 10);
      ctx.textAlign = 'left';
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(it.label, x + S + 5, y + S/2 + 3);
    }
    /* ★ 技能按钮：有未使用技能点时显示红色感叹号 */
    if(it.id === 'skillMenu' && hasSkillPoints){
      const pulse = 0.7 + 0.3 * Math.sin(performance.now() * 0.005);
      ctx.save();
      ctx.globalAlpha = pulse;
      /* 红色圆圈 */
      ctx.fillStyle = '#ff3333';
      ctx.beginPath(); ctx.arc(x + S - 4, y + 4, 6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      /* 白色感叹号 */
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px "Microsoft YaHei"';
      ctx.textAlign = 'center';
      ctx.fillText('!', x + S - 4, y + 7);
      ctx.restore();
    }
    townSideBtnRegions.push({ id: it.id, x: x, y: y, w: S, h: S });
  }
}

/* 新 NPC 复用已有立绘，避免灰色占位（传送使已改用专属立绘） */
npcImages.grocer    = npcImages.merchant;
npcImages.watchman  = npcImages.wanderer;
npcImages.teaminer  = npcImages.healer;
npcImages.recycler  = npcImages.reforger;
npcImages.painter   = npcImages.wanderer;
npcImages.ferry     = npcImages.wanderer;
npcImages.urchin    = npcImages.wanderer;

/* ══════════════════════════════════════════════
   ★ 任务引导箭头（仿 DNF）
   所有需要下副本的任务 → 指向对应传送使（地图入口）
   剧情/交任务 → 可直接在任务面板操作，箭头指向传送使
   目标在屏幕内：目标头顶跳动的金色箭头
   目标在屏幕外：屏幕边缘呼吸箭头 + 距离
   ══════════════════════════════════════════════ */
function questGuideTarget(){
  if(!G || !G.player) return null;
  const q = questOf(G.player);
  const cq = MAIN_QUESTS[q.idx];
  if(!cq) return null;
  const st = cq.steps[q.step];
  if(!st) return null;
  
  /* 秘境前置任务：qa1/qa2 → 指向秘境传送使·玄冥 */
  if(cq.id === 'qa2' || cq.id === 'qa1') return NPCS.find(n => n.id === 'porter') || null;
  
  /* 根据任务步骤类型决定指向 */
  let targetId = null;
  
  if(st.type === 'story'){
    /* story 类型：指向守门人（北境·玄冥镇） */
    targetId = 'gatekeeper';
  } else if(st.type === 'enhance'){
    /* enhance 类型：指向铁匠（中央主城） */
    targetId = 'blacksmith';
  } else if(st.type === 'clear' || st.type === 'kills'){
    /* clear/kills 类型：根据关卡索引指向对应传送使 */
    let levelIdx = -1;
    if(st.type === 'clear'){
      levelIdx = st.level;
    } else if(st.type === 'kills'){
      /* kills 类型：从任务描述或上下文推断关卡 */
      /* 根据任务索引推断 */
      if(q.idx <= 3 || q.idx === 3) levelIdx = 0;       /* 乱石岗 */
      else if(q.idx <= 6) levelIdx = 2;                  /* 野狼谷 */
      else if(q.idx <= 8 || q.idx === 10) levelIdx = 4;  /* 阴兵道 */
      else if(q.idx <= 12) levelIdx = 7;                 /* 妖魔岭 */
      else if(q.idx <= 14) levelIdx = 7;                 /* 妖魔岭 */
      else if(q.idx <= 17) levelIdx = 10;                /* 万兽谷 */
      else if(q.idx <= 20) levelIdx = 13;                /* 幽冥殿 */
    }
    
    /* 根据关卡索引决定传送使 */
    if(levelIdx >= 0 && levelIdx <= 6){
      targetId = 'gate_east';      /* 青鸾 */
    } else if(levelIdx >= 7 && levelIdx <= 12){
      targetId = 'gate_south';     /* 朱明 */
    } else if(levelIdx >= 13){
      targetId = 'gate_west';      /* 白泽 */
    }
  }
  
  /* 如果找到了目标 NPC，返回它 */
  if(targetId){
    return NPCS.find(n => n.id === targetId) || null;
  }
  
  /* 默认：根据任务索引指向传送使（兜底） */
  let id = 'gate_east';
  if(q.idx < 11) id = 'gate_east';
  else if(q.idx < 18) id = 'gate_south';
  else id = 'gate_west';
  return NPCS.find(n => n.id === id) || null;
}
function drawQuestGuideArrow(){
  if(gameState !== 'town' || !townPlayer) return;
  const tgt = questGuideTarget();
  if(!tgt) return;
  const sx = tgt.x - townCam.x, sy = townScreenY(tgt.y, tgt.x);
  const pulse = 0.55 + 0.45 * Math.sin(performance.now() * 0.006);
  const onScreen = sx > 60 && sx < VW - 60 && sy > 90 && sy < VH - 60;
  ctx.save();
  if(onScreen){
    /* 目标头顶箭头 */
    const ay = sy - 250 + Math.sin(performance.now() * 0.005) * 7;
    ctx.globalAlpha = 0.6 + 0.4 * pulse;
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(60,36,0,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, ay + 22); ctx.lineTo(sx - 13, ay); ctx.lineTo(sx - 5, ay);
    ctx.lineTo(sx - 5, ay - 12); ctx.lineTo(sx + 5, ay - 12); ctx.lineTo(sx + 5, ay);
    ctx.lineTo(sx + 13, ay);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    /* 屏幕边缘箭头 + 距离 */
    const cx = VW/2, cy = VH/2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const m = 96;
    const ex = clamp(cx + Math.cos(ang) * (VW/2 - m), 70, VW - 70);
    const ey = clamp(cy + Math.sin(ang) * (VH/2 - m), 100, VH - 130);
    ctx.translate(ex, ey); ctx.rotate(ang);
    ctx.globalAlpha = 0.45 + 0.4 * pulse;
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(60,36,0,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-12, -14); ctx.lineTo(-4, 0); ctx.lineTo(-12, 14);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    const dist = Math.round(Math.hypot(tgt.x - townPlayer.x, tgt.y - townPlayer.y) / 10);
    ctx.save();
    ctx.font = 'bold 12px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,10,20,0.75)';
    const label = tgt.name.split('·').pop() + ' ' + dist + 'm';
    const lw = ctx.measureText(label).width + 14;
    ctx.beginPath(); ctx.roundRect(ex - lw/2, ey + 16, lw, 20, 10); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillText(label, ex, ey + 30);
  }
  ctx.restore();
}

/* ★ 背包容量警告横幅 */
function drawBagWarning(){
  if(!G || !G.player) return;
  const inv = G.player.inventory || [];
  const cap = (typeof BAG_CAPACITY !== 'undefined') ? BAG_CAPACITY : 30;
  const warn = (typeof BAG_WARN_THRESHOLD !== 'undefined') ? BAG_WARN_THRESHOLD : 25;
  if(inv.length < warn) return;
  const full = inv.length >= cap;
  const pulse = 0.6 + 0.4 * Math.sin(performance.now() * 0.005);
  ctx.save();
  const bw = 320, bh = 30;
  const bx = VW / 2 - bw / 2, by = 90;
  ctx.globalAlpha = full ? (0.7 + 0.3 * pulse) : (0.5 + 0.3 * pulse);
  ctx.fillStyle = full ? 'rgba(180,30,20,0.85)' : 'rgba(180,120,20,0.75)';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 6); ctx.fill();
  ctx.strokeStyle = full ? '#ff6a5a' : '#ffd166'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(bx + 0.5, by + 0.5, bw - 1, bh - 1, 6); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px "Microsoft YaHei"';
  const msg = full
    ? '⚠ 背包已满！新装备将无法拾取，请分解或出售'
    : '⚠ 背包即将满（' + inv.length + '/' + cap + '），请及时清理';
  ctx.fillText(msg, VW / 2, by + 20);
  ctx.restore();
}

/* ★ v161 城镇顶部区域横幅：DNF 式哑光金边卷轴，居中外侧尖角 */
function drawTownBanner(area, def){
  const name = def ? def.name : area.name;
  const sub = area.sub || '';
  ctx.save();
  ctx.font = 'bold 19px "Microsoft YaHei"';
  const nameW = ctx.measureText(name).width;
  const W = Math.max(320, nameW + 150), H = 52;
  const x = VW/2 - W/2, y = 16;
  /* 卷轴主体：深色玻璃 + 金色描边 */
  const g = ctx.createLinearGradient(0, y, 0, y + H);
  g.addColorStop(0, 'rgba(14,18,30,0.86)');
  g.addColorStop(0.5, 'rgba(24,26,42,0.78)');
  g.addColorStop(1, 'rgba(10,14,24,0.88)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + 16, y);
  ctx.lineTo(x + W - 16, y);
  ctx.lineTo(x + W, y + H/2);
  ctx.lineTo(x + W - 16, y + H);
  ctx.lineTo(x + 16, y + H);
  ctx.lineTo(x, y + H/2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(201,168,76,0.72)'; ctx.lineWidth = 1.4;
  ctx.stroke();
  /* 内描边 */
  ctx.strokeStyle = 'rgba(201,168,76,0.28)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 20, y + 4); ctx.lineTo(x + W - 20, y + 4);
  ctx.lineTo(x + W - 5, y + H/2); ctx.lineTo(x + W - 20, y + H - 4);
  ctx.lineTo(x + 20, y + H - 4); ctx.lineTo(x + 5, y + H/2);
  ctx.closePath(); ctx.stroke();
  /* 两端菱形金饰 */
  ctx.fillStyle = '#c9a84c';
  for(const dx of [x + 8, x + W - 8]){
    ctx.beginPath();
    ctx.moveTo(dx, y + H/2 - 6); ctx.lineTo(dx + 5, y + H/2);
    ctx.lineTo(dx, y + H/2 + 6); ctx.lineTo(dx - 5, y + H/2);
    ctx.closePath(); ctx.fill();
  }
  /* 中央城镇名 */
  ctx.textAlign = 'center';
  ctx.font = 'bold 19px "Microsoft YaHei"';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText(name, VW/2, y + 25);
  const ng = ctx.createLinearGradient(0, y + 8, 0, y + 27);
  ng.addColorStop(0, '#fff3c4'); ng.addColorStop(1, '#e0b24c');
  ctx.fillStyle = ng;
  ctx.fillText(name, VW/2, y + 25);
  /* 氛围副标题 */
  if(sub){
    ctx.font = '11px "Microsoft YaHei"';
    ctx.fillStyle = 'rgba(190,205,220,0.72)';
    ctx.fillText(sub, VW/2, y + 42);
  }
  ctx.restore();
}

/* ★ 城镇小地图（十字方位：中心主城 + 四向邻镇） */
function drawTownMinimap(){
  if(!townPlayer || !TOWN_DEFS) return;
  const MAP_W = 180, MAP_H = 132;
  const MAP_X = VW - MAP_W - 20, MAP_Y = 20;
  const CW = 48, CH = 26, SX = 14, SY = 6;
  const cx = MAP_X + MAP_W / 2, cy = MAP_Y + 52;
  ctx.save();
  ctx.fillStyle = 'rgba(10,16,26,0.85)';
  ctx.beginPath(); ctx.roundRect(MAP_X, MAP_Y, MAP_W, MAP_H, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(201,168,76,0.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(MAP_X + 0.5, MAP_Y + 0.5, MAP_W - 1, MAP_H - 1, 6); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 11px "Microsoft YaHei"';
  ctx.textAlign = 'center';
  ctx.fillText('城镇地图', cx, MAP_Y + 13);

  const POS = { center:[0,0], north:[0,-1], south:[0,1], west:[-1,0], east:[1,0] };
  const townColors = { center:'#6a4a7e', east:'#1e4a4e', south:'#4e2418', west:'#343e54', north:'#241a3e' };
  function cellCenter(def){
    const p = POS[def.key];
    return [ cx + p[0] * (CW + SX), cy + p[1] * (CH + SY) ];
  }
  /* 邻镇连线 */
  ctx.strokeStyle = 'rgba(201,168,76,0.35)'; ctx.lineWidth = 1;
  const cDef = TOWN_DEFS[0];
  for(const def of TOWN_DEFS){
    if(def.key === 'center') continue;
    const a = cellCenter(cDef), b = cellCenter(def);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  let cur = null;
  for(const def of TOWN_DEFS){
    const g = cellCenter(def), gx = g[0], gy = g[1];
    const inTown = townPlayer.x >= def.ox && townPlayer.x < def.ox + TOWN_ZONE_W &&
                   townPlayer.y >= def.oy && townPlayer.y < def.oy + TOWN_ZONE_H;
    if(inTown) cur = def;
    ctx.fillStyle = inTown ? '#ffd166' : townColors[def.key];
    ctx.globalAlpha = inTown ? 0.92 : 0.62;
    ctx.beginPath(); ctx.roundRect(gx - CW/2, gy - CH/2, CW, CH, 5); ctx.fill();
    ctx.strokeStyle = inTown ? '#ffd166' : 'rgba(201,168,76,0.4)';
    ctx.lineWidth = inTown ? 1.6 : 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
    const label = def.key === 'center' ? '主城' : def.name.split('·')[0].trim();
    ctx.fillStyle = inTown ? '#000' : '#ddd';
    ctx.font = '9px "Microsoft YaHei"';
    ctx.fillText(label, gx, gy + 3);
  }
  if(cur){
    const g = cellCenter(cur);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ff4444';
    ctx.beginPath(); ctx.arc(g[0], g[1], 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.restore();
}


function drawTownHud(){
  const p = G && G.player;
  if(!p) return;
  ctx.save();

  /* ---------------- 角色卡 ---------------- */
  const X = 18, Y = 14, W = 306, H = 98;
  const bg = ctx.createLinearGradient(X, Y, X + W, Y + H);
  bg.addColorStop(0, 'rgba(10,16,26,0.92)');
  bg.addColorStop(1, 'rgba(10,16,26,0.46)');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(X, Y, W, H, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(201,168,76,0.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(X + 0.5, Y + 0.5, W - 1, H - 1, 6); ctx.stroke();
  /* 左上角金饰 */
  ctx.fillStyle = 'rgba(201,168,76,0.9)';
  ctx.beginPath();
  ctx.moveTo(X + 8, Y); ctx.lineTo(X + 40, Y); ctx.lineTo(X + 8, Y + 8);
  ctx.closePath(); ctx.fill();

  /* 头像：直接用角色立绘的头部（识别度最高） */
  const AS = 66, ax = X + 10, ay = Y + 16;
  const ag = ctx.createLinearGradient(ax, ay, ax, ay + AS);
  ag.addColorStop(0, 'rgba(84,116,158,0.42)');
  ag.addColorStop(1, 'rgba(8,14,22,0.92)');
  ctx.fillStyle = ag;
  ctx.beginPath(); ctx.roundRect(ax, ay, AS, AS, 5); ctx.fill();
  ctx.strokeStyle = '#c9a84c'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(ax + 0.5, ay + 0.5, AS - 1, AS - 1, 5); ctx.stroke();
  {
    const at = atlasOf(p.weaponIdx || 0);
    let drew = false;
    if(at && at.img && at.img.complete && at.img.naturalWidth > 0){
      ctx.save();
      ctx.beginPath(); ctx.roundRect(ax + 2, ay + 2, AS - 4, AS - 4, 4); ctx.clip();
      /* 放大到框的 ~2 倍，脚踩到框外下方 → 框内正好是头和肩（DNF 头像感） */
      const bodyPx = AS * 2.0 * (at.bodyWorld / 110);
      drawSpriteFrame(at, 'idle', 0.18, ax + AS/2, ay + AS + bodyPx * 0.62, 1, bodyPx);
      ctx.restore();
      drew = true;
    }
    if(!drew) drawEquipIcon('weapon', (WEAPONS[p.weaponIdx || 0] || WEAPONS[0]).id, ax + 6, ay + 6, AS - 12);
  }
  /* 等级角标 */
  const lvTxt = 'Lv.' + (p.level || 1);
  ctx.font = 'bold 9px "Microsoft YaHei"';
  const lvw = ctx.measureText(lvTxt).width + 10;
  ctx.fillStyle = 'rgba(0,0,0,0.88)';
  ctx.beginPath(); ctx.roundRect(ax + 1, ay + AS - 14, lvw, 13, 3); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(lvTxt, ax + 1 + lvw/2, ay + AS - 4);

  /* 名字 / 职业 */
  const tx = ax + AS + 12;
  ctx.textAlign = 'left';
  ctx.font = 'bold 16px "Microsoft YaHei"';
  ctx.fillStyle = '#ffffff';
  ctx.fillText((G.playerName || p.name || '拾灯人').slice(0, 9), tx, Y + 24);
  ctx.font = '11px "Microsoft YaHei"';
  ctx.fillStyle = '#8fa8bc';
  ctx.fillText(JOB_NAMES[p.weaponIdx || 0] + ' · ' + ((WEAPONS[p.weaponIdx || 0] || {}).name || ''), tx, Y + 40);
  /* 伤害类型标签：物理·力量 / 魔法·智力（DNF 分系），放卡片右上角 */
  {
    const isMag = (WEAPONS[p.weaponIdx || 0] || {}).dmgType === 'magic';
    const tag = isMag ? '魔法·智力' : '物理·力量';
    ctx.font = 'bold 9px "Microsoft YaHei"';
    const tw2 = ctx.measureText(tag).width + 12;
    const gx2 = X + W - tw2 - 8, gy2 = Y + 6;
    ctx.fillStyle = isMag ? 'rgba(98,60,180,0.6)' : 'rgba(150,50,40,0.6)';
    ctx.beginPath(); ctx.roundRect(gx2, gy2, tw2, 15, 3); ctx.fill();
    ctx.strokeStyle = isMag ? 'rgba(177,139,255,0.8)' : 'rgba(255,138,107,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(gx2 + 0.5, gy2 + 0.5, tw2 - 1, 14, 3); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = isMag ? '#d9c4ff' : '#ffc9a8';
    ctx.fillText(tag, gx2 + tw2/2, gy2 + 11);
    ctx.textAlign = 'left';
  }

  /* 状态条 */
  const bw = X + W - tx - 12;
  const hpR  = clamp(p.hp / Math.max(1, p.maxHp), 0, 1);
  const mpR  = clamp(p.mp / Math.max(1, p.maxMp), 0, 1);
  const expNeed = getExpNeed(p.level || 1);
  const expR = clamp((p.exp || 0) / Math.max(1, expNeed), 0, 1);
  const hasMp = (p.maxMp || 0) > 0;
  hudBar(tx, Y + 50, bw, 14, hpR, '#ff5f4d', '#9c1710', Math.ceil(p.hp) + ' / ' + p.maxHp);
  if(hasMp) hudBar(tx, Y + 67, bw, 10, mpR, '#59a8ff', '#16408c', '');
  const expY = hasMp ? 80 : 67;
  hudBar(tx, Y + expY, bw, 7, expR, '#ffd166', '#b8860b', '');
  /* EXP 百分比小字 */
  ctx.textAlign = 'right';
  ctx.font = '9px "Microsoft YaHei"';
  ctx.fillStyle = 'rgba(255,209,102,0.85)';
  ctx.fillText('EXP ' + (expR * 100).toFixed(1) + '%', X + W - 10, Y + expY - 2);

  /* ---------------- 金币（角色卡下方） ---------------- */
  const p2 = questOf(p);
  const hasQuest = !!(p2 && MAIN_QUESTS[p2.idx]);
  const gy = Y + H + (hasQuest ? 26 : 8);
  void hasQuest;
  const goldTxt = (p.gold || 0).toLocaleString();
  ctx.font = 'bold 13px "Microsoft YaHei"';
  const gw = ctx.measureText(goldTxt).width + 40;
  const gx = X;
  ctx.fillStyle = 'rgba(10,14,20,0.82)';
  ctx.beginPath(); ctx.roundRect(gx, gy, gw, 26, 13); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.45)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(gx + 0.5, gy + 0.5, gw - 1, 25, 13); ctx.stroke();
  /* 金币图标 */
  const cg = ctx.createRadialGradient(gx + 14, gy + 13, 1, gx + 14, gy + 13, 8);
  cg.addColorStop(0, '#fff3b0'); cg.addColorStop(0.6, '#ffd166'); cg.addColorStop(1, '#b8860b');
  ctx.fillStyle = cg;
  ctx.beginPath(); ctx.arc(gx + 14, gy + 13, 8, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a6a12';
  ctx.textAlign = 'center';
  ctx.font = 'bold 9px "Microsoft YaHei"';
  ctx.fillText('G', gx + 14, gy + 16);
  /* 数值 */
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px "Microsoft YaHei"';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(goldTxt, gx + 27, gy + 18);

  /* ---------------- 底部技能快捷栏 ----------------
     手机浏览器由右下角的触屏按键代替，这里不再画，避免两排图标叠在一起 */
  const w = WEAPONS[p.weaponIdx || 0];
  /* ★ 城镇里不画技能快捷栏：城镇没有战斗，那排图标只会挡住画面 */
  if(w && w.skills && !window.IS_MOBILE_UI && gameState !== 'town'){
    const SS = 46, SG = 6, SL = 6;
    const totalW = SL * SS + (SL - 1) * SG;
    const sx = VW/2 - totalW/2, sy = VH - SS - 14;
    /* ★v187 折扇（诗客）：出题时 1~4 灰掉，5/6 高亮并在按钮上方标出下句选项 */
    const _pq = (w.id === 'poet') ? (p.poetQuiz || null) : null;
    const _poetAsking = !!(_pq && _pq.phase === 'asking' && _pq.q);
    const _poetLocked = !!(_pq && (_pq.phase === 'asking' || _pq.phase === 'locked'));
    for(let i = 0; i < SL; i++){
      const sk = w.skills[i] || {};
      const x = sx + i * (SS + SG);
      let unl = !!(p.skillsUnlocked && p.skillsUnlocked[i]);
      if(w.id === 'poet' || w.id === 'mole' || w.id === 'painter') unl = true;   /* ★v187/v193/v194 折扇、捶地鼠、狼毫笔：全部按键开局即可用 */
      const hoopsLocked = (w.id === 'hoops' && !unl);   /* 篮球终结者：未解锁槽灰显，不隐藏 */
      if(!unl && !hoopsLocked) continue;   /* ★ 只显示已领悟的技能槽 */
      const lvOk = (p.level || 1) >= (sk.unlock || 1);
      /* ★v92 炸弹专家：没挂炸弹时「引爆」槽置灰不可用 */
      const needBomb = (w.id === 'bomber' && i === 0);
      /* ★ 篮球终结者：2/3/5/6 需敌人处于变球窗口内才点亮（1/4 常亮） */
      const needBall = (w.id === 'hoops' && (i === 1 || i === 2 || i === 4 || i === 5));
      const ballReady = typeof hoopsHasBallTarget === 'function' ? hoopsHasBallTarget() : false;
      let lit = unl && lvOk && (!needBomb || hasAnyBomb(p)) && (!needBall || ballReady);
      if(w.id === 'poet') lit = !_poetLocked;
      /* ★ v160：槽底压暗透明度下调，减少对画面的遮挡 */
      ctx.fillStyle = 'rgba(6,10,16,0.60)';
      ctx.beginPath(); ctx.roundRect(x, sy, SS, SS, 5); ctx.fill();
      const entry = getSkillIconImage(w.id, i);
      if(skillIconReady(entry)){
        ctx.save();
        ctx.globalAlpha = (w.id === 'poet') ? (lit ? 0.94 : 0.28) : (lit ? 0.58 : 0.18);
        ctx.drawImage(entry.img, x + 6, sy + 6, SS - 12, SS - 12);
        ctx.restore();
      } else {
        /* 图标未解码时用技能名首字兜底，避免一整排问号 */
        ctx.textAlign = 'center';
        ctx.fillStyle = lit ? '#cfe0f0' : '#37424e';
        ctx.font = 'bold 16px "Microsoft YaHei"';
        ctx.fillText((sk.name || '？').charAt(0), x + SS/2, sy + SS/2 + 6);
      }
      ctx.strokeStyle = lit ? 'rgba(255,209,102,0.55)' : 'rgba(90,100,112,0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(x + 0.5, sy + 0.5, SS - 1, SS - 1, 5); ctx.stroke();
      /* 快捷键 */
      ctx.fillStyle = 'rgba(0,0,0,0.82)';
      ctx.beginPath(); ctx.roundRect(x + 2, sy + SS - 13, 12, 11, 2); ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = 'bold 8px "Microsoft YaHei"';
      ctx.fillStyle = lit ? '#ffd166' : '#6a7886';
      /* ★ v41：技能槽角标跟随键位表（默认 A S D F G H） */
      const kbTxt = (typeof kbLabel === 'function') ? kbLabel((kbProfile(1) || {})['skill' + (i + 1)]) : String(i + 1);
      ctx.fillText(kbTxt, x + 8, sy + SS - 4);
      if(w.id === 'poet' && _poetLocked && i < 4){
        /* 1~4 题键变灰（答错停手时同时显示倒计时） */
        ctx.fillStyle = 'rgba(46,50,56,0.80)';
        ctx.beginPath(); ctx.roundRect(x, sy, SS, SS, 5); ctx.fill();
        if(_pq.phase === 'locked'){
          const left = Math.max(0, (_pq.lockUntil || 0) - (G.t || 0));
          ctx.textAlign = 'center';
          ctx.font = 'bold 11px "Microsoft YaHei"';
          ctx.fillStyle = 'rgba(210,216,222,0.92)';
          ctx.fillText(left.toFixed(1), x + SS/2, sy + SS/2 + 4);
        }
      }
      if(w.id === 'poet' && _poetAsking && (i === 4 || i === 5)){
        /* 5/6 择答键：高亮边框 + 按钮上方显示下句选项 */
        ctx.strokeStyle = 'rgba(255,233,168,0.95)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(x + 0.8, sy + 0.8, SS - 1.6, SS - 1.6, 5); ctx.stroke();
        const txt = (i === 4 ? _pq.opt5 : _pq.opt6) || '';
        ctx.font = 'bold 13px "Microsoft YaHei"';
        const tw = ctx.measureText(txt).width;
        const bw = tw + 28, bh = 22;
        let bx = x + SS/2 - bw/2;
        if(bx + bw > VW - 6) bx = VW - 6 - bw;
        if(bx < 6) bx = 6;
        const byy = sy - bh - 6;
        ctx.fillStyle = 'rgba(12,34,28,0.94)';
        ctx.beginPath(); ctx.roundRect(bx, byy, bw, bh, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(143,240,200,0.95)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.roundRect(bx + 0.7, byy + 0.7, bw - 1.4, bh - 1.4, 6); ctx.stroke();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(bx + 12, byy + bh/2, 7.5, 0, TAU); ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#10261f'; ctx.font = 'bold 10px "Microsoft YaHei"';
        ctx.fillText(String(i + 1), bx + 12, byy + bh/2 + 3.5);
        ctx.fillStyle = '#f2fffb'; ctx.textAlign = 'left'; ctx.font = 'bold 13px "Microsoft YaHei"';
        ctx.fillText(txt, bx + 23, byy + bh/2 + 4.5);
      }
      if(!lit){
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath(); ctx.roundRect(x, sy, SS, SS, 5); ctx.fill();
      }
    }
  }

  /* ---------------- 底部操作提示（小字，避开左手触控区） ---------------- */
  if(!window.IS_MOBILE_UI){
    ctx.textAlign = 'right';
    ctx.font = '11px "Microsoft YaHei"';
    ctx.fillStyle = 'rgba(170,188,204,0.55)';
    /* ★ v41 键位提示跟随自定义键位 */
    const KBH = (typeof kbProfile === 'function') ? kbProfile(1) : { up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight', attack:'KeyX', potionHp:'KeyQ', potionMp:'KeyW' };
    const L = (typeof kbLabel === 'function') ? kbLabel : function(c){ return c; };
    ctx.fillText(L(KBH.up) + L(KBH.left) + L(KBH.down) + L(KBH.right) + ' 移动　' + L(KBH.attack) + ' 攻击　J 交互　T 任务　I 背包　U 技能　C 角色', VW - 20, VH - 12);
  }

  ctx.restore();
}

function drawTown(){
  if(!townPlayer) return;   /* 城镇玩家还没初始化时不要空转（避免整帧异常） */
  townNameplateBoxes = [];
  const area = townRegionAt(townPlayer.x, townPlayer.y);
  const townDef = townDefAt(townPlayer.x, townPlayer.y);
  /* ★ v161：启用实景街道图。场景图加载完成后铺满全屏，未加载时保留程序化卷轴做回退。 */
  const sceneReady = !!townSceneImage(townDef.key);
  const townBg = sceneReady ? townSceneImage(townDef.key) : null;
  const farImg = null, midImg = null, sceneImg = null;
  const cx = townCam.x;
  const bgT = G ? G.t : performance.now() * 0.001;

  /* ① 底图：实景就绪时铺满整屏；否则用程序化天空渐变 */
  if(townBg){
    drawTownSceneBg(townDef, cx, bgT);
  } else {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, GY_TOP);
    skyGrad.addColorStop(0, area.sky[0]);
    skyGrad.addColorStop(0.7, area.sky[1]);
    skyGrad.addColorStop(1, area.sky[2]);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, VW, GY_TOP);
  }
  /* v162：五城主题层。实景图到位时作为统一滤镜，未到位时直接充当风格底图。 */
  drawTownStyleLayer(townDef, cx, bgT, !townBg);

  const HORIZON = GY_BOTTOM - 100;

  /* 程序化远景仅在实景图未就绪时绘制，避免盖住实景街道 */
  if(!townBg){
    /* ② 远景山脊：最慢视差，循环三角山影 */
    {
      const off = cx * 0.12, sp = 230, baseY = 372;
      const i0 = Math.floor(off / sp) - 2;
      ctx.save();
      ctx.globalAlpha = 0.40;
      ctx.fillStyle = shadeColor(area.bld, -10);
      for(let i = i0; i < i0 + Math.ceil(VW / sp) + 4; i++){
        const bx = i * sp - off;
        const bh = 70 + hash01(i * 3.7 + 1) * 64;
        ctx.beginPath();
        ctx.moveTo(bx - sp * 0.5, baseY + 30);
        ctx.lineTo(bx, baseY - bh);
        ctx.lineTo(bx + sp * 0.5, baseY + 30);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    /* ③ 两侧屋脊中景：贴左右带的坡屋顶轮廓（街心留空），中速视差 */
    {
      const off = cx * 0.34, sp = 210, baseY = HORIZON + 14;
      const i0 = Math.floor(off / sp) - 2;
      ctx.save();
      for(let i = i0; i < i0 + Math.ceil(VW / sp) + 4; i++){
        const bx = i * sp - off;
        const inLeft = bx < VW * 0.36, inRight = bx > VW * 0.64;
        if(!inLeft && !inRight) continue;
        const bw = 180, bh = 66 + hash01(i * 5.3 + 2) * 34;
        ctx.globalAlpha = 0.50;
        ctx.fillStyle = shadeColor(area.bld, -6);
        ctx.fillRect(bx, baseY - bh, bw, bh);
        ctx.fillStyle = shadeColor(area.bld, -22);
        ctx.beginPath();
        ctx.moveTo(bx - 8, baseY - bh);
        ctx.lineTo(bx + bw / 2, baseY - bh - 30);
        ctx.lineTo(bx + bw + 8, baseY - bh);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(bx - 8, baseY - bh); ctx.lineTo(bx - 18, baseY - bh - 10); ctx.lineTo(bx + 4, baseY - bh - 4);
        ctx.moveTo(bx + bw + 8, baseY - bh); ctx.lineTo(bx + bw + 18, baseY - bh - 10); ctx.lineTo(bx + bw - 4, baseY - bh - 4);
        ctx.fill();
        if(hash01(i * 7.1 + 3) > 0.45){
          ctx.globalAlpha = 0.30;
          ctx.fillStyle = 'rgba(255,196,110,0.5)';
          ctx.fillRect(bx + bw * 0.32, baseY - bh + 18, 12, 14);
        }
      }
      ctx.restore();
    }

    /* ④ 檐下灯笼：较快视差，沿左右两侧悬挂，呼吸明灭 */
    {
      const off = cx * 0.55, sp = 150;
      const i0 = Math.floor(off / sp) - 2;
      ctx.save();
      for(let i = i0; i < i0 + Math.ceil(VW / sp) + 4; i++){
        const lx = i * sp - off;
        const inLeft = lx < VW * 0.32, inRight = lx > VW * 0.68;
        if(!inLeft && !inRight) continue;
        const ly = 250 + hash01(i * 2.9) * 120;
        const lp = 0.55 + 0.25 * Math.sin(bgT * 2 + i);
        const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 26);
        lg.addColorStop(0, hexA('#ff6a4a', 0.55 * lp + 0.15));
        lg.addColorStop(1, 'rgba(255,90,50,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(lx, ly, 26, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,120,70,0.9)';
        ctx.beginPath(); ctx.ellipse(lx, ly, 9, 12, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,214,140,0.9)';
        ctx.beginPath(); ctx.arc(lx, ly, 2.6, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    /* 地平线轻雾（屏幕固定，柔化远景与街面衔接） */
    {
      const fog = ctx.createLinearGradient(0, HORIZON - 30, 0, HORIZON + 14);
      fog.addColorStop(0, 'rgba(120,110,170,0)');
      fog.addColorStop(0.6, 'rgba(120,110,170,0.16)');
      fog.addColorStop(1, 'rgba(70,64,110,0)');
      ctx.fillStyle = fog; ctx.fillRect(0, HORIZON - 30, VW, 44);
    }
  }

  /* ══════════ 世界层（随镜头滚动；横向跟随，纵向不滚，街面纵深走映射） ══════════ */
  ctx.save();
  ctx.translate(-Math.round(townCam.x), 0);

  const t = G ? G.t : performance.now() * 0.001;

  /* 实景就绪时跳过程序化云海与岛形裁剪，让长街实景连续铺开；否则保留悬浮岛云海 */
  if(!townBg){
    drawTownCloudSea(townCam.x, townCam.y);
    /* ★ 裁剪到 5 座岛的并集：岛外一滴地面都不留，露出下方云海 */
    ctx.save();
    ctx.beginPath();
    for(const _isDef of TOWN_DEFS) addIslandPath(ctx, _isDef, ISLAND_INSET, ISLAND_R, true);
    ctx.clip();
  }

  /* ★ 实景就绪时跳过程序化地砖地面，直接透出长街实景 */
  if(!townBg) drawTownGround(t);

  /* 街道 / 广场 / 岛缘：实景就绪时跳过，避免程序地砖与盒子建筑压在实景上 */
  if(!townBg){
  for(const st of TOWN_STREETS){
    if(st.axis === 'h'){
      const y0 = st.c - st.w/2, y1 = y0 + st.w;
      const sw = st.x1 - st.x0;
      /* 石板路面：中间亮、两侧暗，形成车辙磨损感（半透明叠实景） */
      const gg = ctx.createLinearGradient(0, y0, 0, y1);
      gg.addColorStop(0, '#565a55'); gg.addColorStop(0.18, '#71746c'); gg.addColorStop(0.5, '#7c7f76'); gg.addColorStop(0.82, '#6e716a'); gg.addColorStop(1, '#53564f');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = gg;
      ctx.fillRect(st.x0, y0, sw, st.w);
      ctx.globalAlpha = 1;
      /* 黄昏暖色反光（沿路面淡淡铺一层，压掉灰紫感） */
      const warmG = ctx.createLinearGradient(0, y0, 0, y1);
      warmG.addColorStop(0, 'rgba(255,178,96,0.02)');
      warmG.addColorStop(0.5, 'rgba(255,186,104,0.10)');
      warmG.addColorStop(1, 'rgba(255,178,96,0.02)');
      ctx.fillStyle = warmG;
      ctx.fillRect(st.x0, y0, sw, st.w);
      /* 路缘石（上下） */
      ctx.fillStyle = 'rgba(170,170,200,0.30)';
      ctx.fillRect(st.x0, y0, sw, 5);
      ctx.fillRect(st.x0, y1 - 5, sw, 5);
      ctx.fillStyle = 'rgba(20,20,34,0.30)';
      ctx.fillRect(st.x0, y0 + 5, sw, 2);
      ctx.fillRect(st.x0, y1 - 7, sw, 2);
      /* 石板砖缝：错缝铺装（横缝 + 交错竖缝），更像青石大街 */
      ctx.strokeStyle = 'rgba(24,24,42,0.16)'; ctx.lineWidth = 1;
      const tile = st.main ? 96 : 72;
      for(let row = 0; row < 2; row++){
        const ry = y0 + 7 + row * (st.w - 14) / 2;
        ctx.beginPath(); ctx.moveTo(st.x0, ry); ctx.lineTo(st.x1, ry); ctx.stroke();
        const off = row ? tile * 0.5 : 0;
        for(let x = st.x0 + off; x < st.x1; x += tile){
          ctx.beginPath(); ctx.moveTo(x, y0 + 6); ctx.lineTo(x, y1 - 6); ctx.stroke();
        }
      }
      /* 主街中线（DNF 式砖带） */
      if(st.main){
        ctx.strokeStyle = 'rgba(255,220,150,0.16)';
        ctx.lineWidth = 3;
        ctx.setLineDash([26, 18]);
        ctx.beginPath(); ctx.moveTo(st.x0, st.c); ctx.lineTo(st.x1, st.c); ctx.stroke();
        ctx.setLineDash([]);
      }
    } else {
      const x0 = st.c - st.w/2, x1 = x0 + st.w;
      const sh = st.y1 - st.y0;
      const gg = ctx.createLinearGradient(x0, 0, x1, 0);
      gg.addColorStop(0, '#53564f'); gg.addColorStop(0.18, '#6e716a'); gg.addColorStop(0.5, '#7a7d74'); gg.addColorStop(0.82, '#6c6f68'); gg.addColorStop(1, '#51544d');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = gg;
      ctx.fillRect(x0, st.y0, st.w, sh);
      ctx.globalAlpha = 1;
      const warmV = ctx.createLinearGradient(x0, 0, x1, 0);
      warmV.addColorStop(0, 'rgba(255,178,96,0.02)');
      warmV.addColorStop(0.5, 'rgba(255,186,104,0.09)');
      warmV.addColorStop(1, 'rgba(255,178,96,0.02)');
      ctx.fillStyle = warmV;
      ctx.fillRect(x0, st.y0, st.w, sh);
      ctx.fillStyle = 'rgba(170,170,200,0.28)';
      ctx.fillRect(x0, st.y0, 5, sh);
      ctx.fillRect(x1 - 5, st.y0, 5, sh);
      /* 竖街砖缝 */
      ctx.strokeStyle = 'rgba(24,24,42,0.16)'; ctx.lineWidth = 1;
      const vtile = st.main ? 96 : 72;
      for(let col = 0; col < 2; col++){
        const cx = x0 + 7 + col * (st.w - 14) / 2;
        ctx.beginPath(); ctx.moveTo(cx, st.y0); ctx.lineTo(cx, st.y1); ctx.stroke();
        const off = col ? vtile * 0.5 : 0;
        for(let y = st.y0 + off; y < st.y1; y += vtile){
          ctx.beginPath(); ctx.moveTo(x0 + 6, y); ctx.lineTo(x1 - 6, y); ctx.stroke();
        }
      }
      if(st.main){
        ctx.strokeStyle = 'rgba(255,220,150,0.16)';
        ctx.lineWidth = 3;
        ctx.setLineDash([26, 18]);
        ctx.beginPath(); ctx.moveTo(st.c, st.y0); ctx.lineTo(st.c, st.y1); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    /* 路名牌（街道名水印，走在路上就能看到） */
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.font = 'bold 15px "Microsoft YaHei"';
    ctx.fillStyle = 'rgba(220,225,255,0.55)';
    ctx.textAlign = 'center';
    if(st.axis === 'h'){
      for(let x = st.x0 + 400; x < st.x1; x += 1100) ctx.fillText(st.name, x, st.c - st.w/2 + 22);
    } else {
      ctx.translate(st.c, 0);
      ctx.rotate(Math.PI/2);
      for(let y = st.y0 + 500; y < st.y1; y += 1100) ctx.fillText(st.name, y, 5);
    }
    ctx.restore();
    /* 街灯：沿街点缀 */
    if(st.axis === 'h'){
      for(let x = st.x0 + 260; x < st.x1; x += 520){
        const ly = st.c - st.w/2 - 6;
        const lg = ctx.createRadialGradient(x, ly, 1, x, ly, 30);
        lg.addColorStop(0, area.lamp); lg.addColorStop(1, 'rgba(255,150,40,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(x, ly, 30, 0, TAU); ctx.fill();
        ctx.fillStyle = '#20222e';
        ctx.fillRect(x - 2, ly - 44, 4, 44);
        ctx.fillStyle = 'rgba(255,214,140,0.95)';
        ctx.beginPath(); ctx.arc(x, ly - 46, 5, 0, TAU); ctx.fill();
      }
    }
  }

  /* ★ 每镇中央广场（街道之后绘制，压在路口上面） */
  drawTownPlaza();

  /* ★ 结束岛形裁剪：之后的岛缘与建筑不再被裁 */
  ctx.restore();

  /* ★ 岛缘：土层剖面 + 云气，让岛看起来悬在云上 */
  drawIslandEdges(t);
  }

  /* （原来的方形矮墙已取消：岛的轮廓由 drawIslandEdges 的石线与云气表现） */

  /* 建筑 + NPC + 玩家按「脚底 y」排序绘制（2.5D 前后遮挡） */
  const camCx = townCam.x + VW/2, camCy = VH/2;
  const drawables = [];
  for(const b of TOWN_BUILDINGS){
    if(townBg) break;   /* 实景模式：隐藏程序盒子建筑与简笔树，只留人物 */
    if(Math.abs(b.x - camCx) > VW * 0.9 + b.w/2) continue;
    drawables.push({ y:b.y, fn:()=>drawBuilding(b) });
  }
  for(const npc of NPCS){
    /* v162：只画当前城镇的 NPC。五城在世界坐标里相邻，旧写法会把邻镇人物也画进同一屏。 */
    if(npc.townKey && townDef && npc.townKey !== townDef.key) continue;
    if(Math.abs(npc.x - camCx) > VW * 0.9) continue;
    drawables.push({ y:townScreenY(npc.y, npc.x), fn:()=>drawNPC(npc) });
  }
  if(townPlayer) drawables.push({ y:townScreenY(townPlayer.y, townPlayer.x), fn:()=>drawTownPlayer(townPlayer) });
  /* ★ 联机：同房间的其他玩家一起参与 y 排序，才能正确前后遮挡 */
  if(window.ONLINE && window.ONLINE.collectDrawables) window.ONLINE.collectDrawables(drawables);
  drawables.sort((a,b)=>a.y-b.y);
  for(const d of drawables) d.fn();

  /* ★ v47 传送落地余波：一圈扩散的青色光环 + 几缕上升光尘 */
  if(typeof townPortalFx !== 'undefined' && townPortalFx){
    const k = townPortalFx.t / townPortalFx.dur;
    const fx = townPortalFx.x, fy = townScreenY(townPortalFx.y, townPortalFx.x);
    ctx.save();
    ctx.globalAlpha = (1 - k) * 0.9;
    ctx.strokeStyle = '#8fe8ff'; ctx.lineWidth = 3 * (1 - k) + 1;
    ctx.beginPath(); ctx.ellipse(fx, fy, 20 + k * 90, (20 + k * 90) * 0.34, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = (1 - k) * 0.55;
    ctx.strokeStyle = '#dff6ff'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(fx, fy, 8 + k * 56, (8 + k * 56) * 0.34, 0, 0, TAU); ctx.stroke();
    for(let i = 0; i < 6; i++){
      const a = i / 6 * TAU + k * 1.6;
      const rr = 22 + k * 66;
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.fillStyle = '#a8eeff';
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * rr, fy + Math.sin(a) * rr * 0.34 - k * 26, 2.2 * (1 - k) + 0.6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
  /* ══════════ 世界层结束 ══════════ */

  /* ★ 前景云雾：贴着屏幕下缘飘过，强化“浮在云上”的感觉 */
  drawTownForeClouds(t);

  /* ★ 天际飞鸟：雁群掠过天空（屏幕层） */
  drawTownBirds(t);

  /* ★ 主线任务追踪 HUD（左侧功能按钮下方，可收起） */
  drawQuestTracker(18, 412);

  /* ★ v161 城镇顶部区域横幅（DNF 式哑光金边卷轴，居中偏上，避开左右 HUD） */
  drawTownBanner(area, townDef);

  /* ══════════ DNF 风格城镇 HUD（统一入口，避免文字堆叠） ══════════ */
  drawTownHud();

  /* ★ 左侧功能按钮组（方形图标式，DNF 侧栏风格） */
  drawTownSideButtons();

  /* ★ 任务引导箭头（仿 DNF：指向当前任务目标） */
  drawQuestGuideArrow();

  /* ★ 背包容量警告 */
  drawBagWarning();

  /* ★ 城镇小地图 */
  drawTownMinimap();

  /* ★ 环境粒子 - 飘落花瓣 */
  for(let i = 0; i < 12; i++){
    const px = (t * 25 + i * 107) % (VW + 40) - 20;
    const py = (t * 35 + i * 67) % (GY_BOTTOM - 50);
    const rot = t * 2 + i;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = i % 3 === 0 ? '#ffb7c5' : (i % 3 === 1 ? '#ffc9d5' : '#ffdde5');
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 2.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/* ★ 天际飞鸟：5 只雁鸟横穿天空，翅膀上下扇动，越远越小 */
function drawTownBirds(t){
  const skyBot = GY_BOTTOM - 120;
  ctx.save();
  ctx.strokeStyle = 'rgba(26,22,38,0.60)';
  ctx.lineCap = 'round';
  for(let i = 0; i < 5; i++){
    const spd = 24 + (i % 3) * 8;
    const bx = (t * spd + i * 260) % (VW + 180) - 90;
    const by = 74 + i * 24 + Math.sin(t * 0.9 + i * 1.7) * 12;
    if(by > skyBot) continue;
    const flap = Math.sin(t * 7 + i * 2.1);
    const s = 8 - i * 0.7;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - s, by - flap * s * 0.45);
    ctx.quadraticCurveTo(bx, by + 2.5, bx + s, by - flap * s * 0.45);
    ctx.stroke();
  }
  ctx.restore();
}

/* 绘制NPC */
function drawNPC(npc){
  const wx = npc.x, wy = npc.y;
  const x = wx, y = townScreenY(wy, wx);
  const ds = townDepthScale(wy, wx);
  // 贴地柔影（随纵深缩放）
  const shR = 38 * ds, shY = 9 * ds;
  const shg = ctx.createRadialGradient(x, y, 2, x, y, shR);
  shg.addColorStop(0, 'rgba(0,0,0,0.24)');
  shg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shg;
  ctx.beginPath();
  ctx.ellipse(x, y, shR, shY, 0, 0, TAU);
  ctx.fill();

  // 用图片绘制 NPC；传送门改成大型落地拱门，避免小漩涡在街景里不显眼
  if(npc.type === 'portal'){
    const t2 = (G ? G.t : performance.now() * 0.001);
    const gateStyle = townStyle({ key:npc.target });
    const gateColor = gateStyle.gate || '#7fd0ff';
    const dirText = DIR_NAME[npc.dir] || '门';
    const gw = 78 * ds, gh = 154 * ds;
    const top = y - gh;
    const openW = gw * 0.62, openTop = top + 38 * ds;
    ctx.save();

    /* 地面法阵：先画在脚底，门框压在上面形成落地感 */
    ctx.save();
    ctx.translate(x, y - 4 * ds);
    ctx.scale(1, 0.34);
    const rg = ctx.createRadialGradient(0, 0, 4, 0, 0, gw * 1.35);
    rg.addColorStop(0, hexA(gateColor, 0.55));
    rg.addColorStop(0.6, hexA(gateColor, 0.18));
    rg.addColorStop(1, hexA(gateColor, 0));
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(0, 0, gw * 1.35, 0, TAU); ctx.fill();
    ctx.strokeStyle = hexA(gateColor, 0.75); ctx.lineWidth = 2 * ds;
    ctx.beginPath(); ctx.arc(0, 0, gw * 1.02, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.arc(0, 0, gw * 0.76, t2 * 0.4, t2 * 0.4 + Math.PI * 1.4); ctx.stroke();
    ctx.restore();

    /* 外门框：石质拱形剪影 + 金属描边 */
    ctx.beginPath();
    ctx.moveTo(x - gw, y);
    ctx.lineTo(x - gw, openTop);
    ctx.quadraticCurveTo(x - gw, top, x, top);
    ctx.quadraticCurveTo(x + gw, top, x + gw, openTop);
    ctx.lineTo(x + gw, y);
    ctx.closePath();
    const frameG = ctx.createLinearGradient(x - gw, top, x + gw, y);
    frameG.addColorStop(0, '#202838'); frameG.addColorStop(0.45, '#4b5668'); frameG.addColorStop(1, '#151b28');
    ctx.fillStyle = frameG; ctx.fill();
    ctx.strokeStyle = 'rgba(214,182,96,0.75)'; ctx.lineWidth = 2.2 * ds; ctx.stroke();

    /* 门内光幕：目的城镇主题色，裁在拱形开口里 */
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - openW, y - 6 * ds);
    ctx.lineTo(x - openW, openTop + 8 * ds);
    ctx.quadraticCurveTo(x - openW, top + 34 * ds, x, top + 34 * ds);
    ctx.quadraticCurveTo(x + openW, top + 34 * ds, x + openW, openTop + 8 * ds);
    ctx.lineTo(x + openW, y - 6 * ds);
    ctx.closePath();
    ctx.clip();
    const innerG = ctx.createLinearGradient(0, top, 0, y);
    innerG.addColorStop(0, hexA(gateColor, 0.92));
    innerG.addColorStop(0.45, hexA(gateColor, 0.52));
    innerG.addColorStop(1, 'rgba(8,14,28,0.86)');
    ctx.fillStyle = innerG; ctx.fillRect(x - openW, top, openW * 2, gh);
    ctx.globalCompositeOperation = 'lighter';
    for(let k = 0; k < 4; k++){
      const ph = (t2 * 0.35 + k * 0.25) % 1;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.42;
      ctx.strokeStyle = k % 2 ? '#ffffff' : gateColor;
      ctx.lineWidth = (2.4 - ph) * ds;
      ctx.beginPath();
      ctx.ellipse(x, y - 52 * ds - ph * 96 * ds, openW * (0.34 + ph * 0.72), 28 * ds * (0.4 + ph), -t2 * 0.6, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();

    /* 门内描边与两根立柱高光 */
    ctx.strokeStyle = hexA(gateColor, 0.9); ctx.lineWidth = 2 * ds;
    ctx.beginPath();
    ctx.moveTo(x - openW, y - 6 * ds);
    ctx.lineTo(x - openW, openTop + 8 * ds);
    ctx.quadraticCurveTo(x - openW, top + 34 * ds, x, top + 34 * ds);
    ctx.quadraticCurveTo(x + openW, top + 34 * ds, x + openW, openTop + 8 * ds);
    ctx.lineTo(x + openW, y - 6 * ds);
    ctx.stroke();
    for(const sx of [x - gw * 0.78, x + gw * 0.78]){
      const pg2 = ctx.createLinearGradient(sx - 10 * ds, 0, sx + 10 * ds, 0);
      pg2.addColorStop(0, '#151b28'); pg2.addColorStop(0.5, '#6b7890'); pg2.addColorStop(1, '#1b2230');
      ctx.fillStyle = pg2;
      ctx.beginPath(); ctx.roundRect(sx - 10 * ds, openTop, 20 * ds, y - openTop, 4 * ds); ctx.fill();
      ctx.fillStyle = hexA(gateColor, 0.75);
      ctx.beginPath(); ctx.roundRect(sx - 2 * ds, openTop + 18 * ds, 4 * ds, 36 * ds, 2 * ds); ctx.fill();
    }

    /* 门楣方向徽记 */
    ctx.save();
    ctx.translate(x, top + 8 * ds);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#c9a84c';
    ctx.fillRect(-13 * ds, -13 * ds, 26 * ds, 26 * ds);
    ctx.restore();
    ctx.font = 'bold ' + Math.round(15 * ds) + 'px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(dirText, x, top + 13 * ds);
    ctx.fillStyle = '#1a1204';
    ctx.fillText(dirText, x, top + 13 * ds);

    for(let k = 0; k < 6; k++){
      const a = t2 * 0.8 + k * TAU / 6;
      ctx.fillStyle = hexA(gateColor, 0.65 + 0.25 * Math.sin(t2 * 2 + k));
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * openW * 0.82, y - 46 * ds - ((t2 * 26 + k * 24) % 120) * ds, 2 * ds, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  } else {
    const img = npcImages[npc.id];
    if(img && img.complete && img.naturalWidth > 0){
      // 呼吸动作：轻微上下抖动
      const breatheOffset = Math.sin((G ? G.t : 0) * 2 + npc.x * 0.01) * 4;
      // 图片绘制：保持比例，高度按纵深缩放（基准 150px）
      const imgH = 150 * ds;
      const imgW = img.width * (imgH / img.height);
      ctx.drawImage(img, x - imgW/2, y - imgH + breatheOffset, imgW, imgH);
    } else if(npc.type !== 'lore') {
      // 图片未加载完成时的简易绘制
      ctx.fillStyle = '#888';
      ctx.beginPath();
      ctx.arc(x, y - 75, 26, 0, TAU);
      ctx.fill();
    }
  }

  /* ---- 名牌：深色底带 + 描边字，DNF 风格（带重叠避让） ---- */
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px "Microsoft YaHei"';
  const nameW = ctx.measureText(npc.name).width;
  const boxW = nameW + 22, boxH = 24 * ds;
  let npcBandY = y - (npc.type === 'portal' ? 198 : 176) * ds;
  /* 与已登记名牌重叠时向上错开，最多叠三层，避免挤成一团 */
  for(let tier = 0; tier < 3; tier++){
    const bx = x - boxW/2, by = npcBandY - tier * (boxH + 4);
    const clash = townNameplateBoxes.some(function(b){
      return !(bx + boxW < b.x || bx > b.x + b.w || by + boxH < b.y || by > b.y + b.h);
    });
    if(!clash){ npcBandY = by; break; }
    if(tier === 2) npcBandY = by;
  }
  townNameplateBoxes.push({ x:x - boxW/2, y:npcBandY, w:boxW, h:boxH });
  const npcNameY = npcBandY + 18 * ds;
  ctx.fillStyle = 'rgba(8,10,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(x - nameW/2 - 10, npcBandY, nameW + 20, boxH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,120,0.42)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(npc.name, x, npcNameY);
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(npc.name, x, npcNameY);

  /* ★ v47 交互状态：远处是「！」，走近（= 可互动范围）才换成键位胶囊。
     距离判定和 townNearestNpc() 完全一致，所以「胶囊亮着 = 按下去一定有反应」。
     胶囊里的键帽跟着键位表走（默认空格，玩家改键后自动同步）。 */
  const _dx = townPlayer ? (townPlayer.x - npc.x) : 999;
  const _dy = townPlayer ? (townPlayer.y - npc.y) * 1.6 : 999;
  const d = Math.hypot(_dx, _dy);
  const isActive = (typeof townActiveNpc !== 'undefined' && townActiveNpc === npc);
  const tNow = (G ? G.t : performance.now() * 0.001);
  /* ★ 任务状态标记（DNF 式）：！= 有任务进行中，？= 可交付领奖 */
  let questMark = null, markGold = true;
  if(npc.type === 'quest' && G && G.player){
    const qq = questOf(G.player);
    if(qq.readyTurnIn) questMark = '？';
    else if(MAIN_QUESTS[qq.idx]) questMark = '！';
  } else if(npc.type === 'dungeon' && G && G.player){
    const qq = questOf(G.player);
    const st = qq && MAIN_QUESTS[qq.idx] ? MAIN_QUESTS[qq.idx].steps[qq.step] : null;
    if(st && (st.type === 'clear' || st.type === 'kills')) questMark = '！';
  }

  /* ★ 选中光圈：脚下一圈旋转虚环 + 向上飘的细光柱，把「就是这个人」说清楚 */
  if(isActive){
    const gp = (G ? G.t : performance.now() * 0.001);
    ctx.save();
    const rg = ctx.createRadialGradient(x, y, 4, x, y, 46 * ds);
    rg.addColorStop(0, 'rgba(255,214,120,0.22)');
    rg.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.ellipse(x, y, 46 * ds, 15 * ds, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,120,0.75)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -gp * 26;
    ctx.beginPath(); ctx.ellipse(x, y, 36 * ds, 11 * ds, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  if(isActive){
    /* 键位提示胶囊：宽度按文字实测，避免长短不一时挤压或溢出 */
    const verb = NPC_VERB[npc.type] || '交谈';
    /* 触屏设备没有空格键，提示改成「点击」（点 NPC 本体同样能互动） */
    const _touchDev = (typeof touchState !== 'undefined' && touchState.p1 && touchState.p1.active)
                   || (typeof navigator !== 'undefined' && 'ontouchstart' in window);
    const keyTxt = _touchDev ? '点击'
                 : ((typeof kbLabel === 'function' && typeof kbProfile === 'function')
                    ? kbLabel(kbProfile(1).interact) : '空格');
    const pulse = 0.80 + 0.20 * Math.sin(tNow * 4);
    ctx.font = 'bold 14px "Microsoft YaHei"';
    const tw = ctx.measureText(verb).width;
    ctx.font = 'bold 12px "Consolas", "Microsoft YaHei", monospace';
    const kw = Math.max(20, ctx.measureText(keyTxt).width + 12);
    const cw = Math.round(kw + tw + 20), ch = 28, cy = y - ((npc.type === 'portal' ? 250 : 150) * ds + 26);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = 'rgba(10,12,24,0.90)';
    ctx.beginPath();
    ctx.roundRect(x - cw/2, cy - ch/2, cw, ch, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,90,0.95)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.globalAlpha = 1;
    /* 金色键帽 */
    ctx.fillStyle = '#ffd45a';
    ctx.beginPath();
    ctx.roundRect(x - cw/2 + 5, cy - 10, kw, 20, 5);
    ctx.fill();
    ctx.fillStyle = '#2a1c00';
    ctx.font = 'bold 12px "Consolas", "Microsoft YaHei", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(keyTxt, x - cw/2 + 5 + kw/2, cy + 4);
    /* 动词：左对齐接在键帽后面 */
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 14px "Microsoft YaHei"';
    ctx.fillText(verb, x - cw/2 + kw + 11, cy + 5);
    ctx.textAlign = 'center';

    /* 副标题：这人是干什么的 / 传送去哪，让玩家按之前就知道会发生什么 */
    if(npc.desc){
      ctx.font = '10.5px "Microsoft YaHei"';
      const dw = ctx.measureText(npc.desc).width;
      ctx.fillStyle = 'rgba(8,10,20,0.72)';
      ctx.beginPath();
      ctx.roundRect(x - dw/2 - 8, cy + ch/2 + 2, dw + 16, 18, 6);
      ctx.fill();
      ctx.fillStyle = npc.type === 'portal' ? '#7fd0ff' : 'rgba(190,208,225,0.92)';
      ctx.fillText(npc.desc, x, cy + ch/2 + 15);
    }
  } else if(d < 150){
    const bobY = Math.sin(tNow * 3) * 4;
    const by = y - (150 * ds + 28) + bobY;
    ctx.fillStyle = questMark ? 'rgba(255,214,90,0.98)' : 'rgba(255,214,90,0.95)';
    ctx.beginPath();
    ctx.arc(x, by, 14, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(80,50,0,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#3a2600';
    ctx.font = 'bold 18px "Microsoft YaHei"';
    ctx.fillText(questMark || '!', x, by + 7);
  } else if(questMark){
    /* ★ 远距离也要看到任务标记（弹跳的！/？） */
    const bobY = Math.sin(tNow * 2.4) * 5;
    const by = y - (150 * ds + 32) + bobY;
    const glow = questMark === '？' ? 1 : 0.75;
    ctx.save();
    ctx.globalAlpha = 0.35 * glow;
    const mg = ctx.createRadialGradient(x, by, 2, x, by, 26);
    mg.addColorStop(0, 'rgba(255,214,90,0.9)'); mg.addColorStop(1, 'rgba(255,214,90,0)');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(x, by, 26, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = questMark === '？' ? '#ffe27a' : '#ffd166';
    ctx.strokeStyle = 'rgba(60,36,0,0.9)'; ctx.lineWidth = 4;
    ctx.font = 'bold 34px "Microsoft YaHei"';
    ctx.strokeText(questMark, x, by + 12);
    ctx.fillText(questMark, x, by + 12);
  }
}

/* 绘制城镇玩家（持剑角色） */
function drawTownPlayer(p){
  const wx = p.x, wy = p.y;
  const x = wx, y = townScreenY(wy, wx);
  const ds = townDepthScale(wy, wx);
  p._ds = ds;
  p._sy = y;
  const weaponIdx = (G && G.player && G.player.weaponIdx) || 0;
  const townAtlas = atlasOf(weaponIdx);
  const auraScale = (townAtlas ? (townAtlas.bodyWorld / 110) : 1) * ds * (118 / 150);

  // 贴地柔影：随纵深缩放，径向渐变压在石板上
  const shR = 26 * ds, shY = 7 * ds;
  const shg = ctx.createRadialGradient(x, y + 2, 2, x, y + 2, shR);
  shg.addColorStop(0, 'rgba(0,0,0,0.26)');
  shg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shg;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, shR, shY, 0, 0, TAU);
  ctx.fill();

  /* ★ 武器强化/增幅光效（城镇中全功率展示） */
  if(G && G.player && G.player.equipment) drawPlayerWeaponAura(G.player, x, y, auraScale, {strong:true, facing:p.facing});

  if(!drawTownPlayerSprite(p)){
    // 精灵表未加载时的简易小人（按纵深缩放）
    ctx.save();
    ctx.translate(x, y); ctx.scale(ds * (118 / 150), ds * (118 / 150));
    ctx.fillStyle = '#3a3a5a';
    ctx.fillRect(-12, -30, 10, 30);
    ctx.fillRect(2, -30, 10, 30);
    const bodyColors = ['#4a6a9a', '#4a4a4a', '#4a6a9a', '#6a4a4a'];
    ctx.fillStyle = bodyColors[weaponIdx] || '#4a6a9a';
    ctx.beginPath(); ctx.roundRect(-15, -70, 30, 45, 6); ctx.fill();
    ctx.fillStyle = '#f0d9b8';
    ctx.beginPath(); ctx.arc(0, -85, 14, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a2a2a';
    ctx.beginPath(); ctx.arc(0, -88, 14, Math.PI, 0); ctx.fill();
    ctx.restore();
  }

  if(G && G.player && G.player.equipment) drawPlayerWeaponAuraFront(G.player, x, y, auraScale, {strong:true, facing:p.facing});

  /* ★ 标尺（?cal=1 时显示，用于校准装备外观锚点） */
  if(window.DBG_CAL && townAtlas){
    const bp = 118 * (townAtlas.bodyWorld / 110);
    ctx.save();
    ctx.font = '10px monospace';
    for(let i = 0; i <= 10; i++){
      const fy = y - bp * (i / 10);
      ctx.strokeStyle = i % 5 === 0 ? 'rgba(255,90,90,0.95)' : 'rgba(255,90,90,0.45)';
      ctx.beginPath(); ctx.moveTo(x - 110, fy); ctx.lineTo(x + 110, fy); ctx.stroke();
      ctx.fillStyle = '#ffe';
      ctx.textAlign = 'left';
      ctx.fillText((i / 10).toFixed(1), x + 114, fy + 3);
    }
    ctx.fillStyle = '#7df';
    ctx.fillText('bp=' + bp.toFixed(1), x - 110, y + 14);
    ctx.restore();
  }

  /* 头顶名字和等级 */
  const weaponNames = (typeof JOB_NAMES !== 'undefined') ? JOB_NAMES : ['剑士', '剑客', '枪手', '格斗家'];
  const charName = (G && G.playerName) || weaponNames[weaponIdx];
  const charLevel = p.level || (G && G.player ? G.player.level : 1) || 1;
  const nameY = y - 138 * ds;

  ctx.textAlign = 'center';
  ctx.font = 'bold 16px "Microsoft YaHei"';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(charName, x + 1, nameY + 1);
  ctx.fillStyle = '#fff';
  ctx.fillText(charName, x, nameY);
  ctx.font = '13px "Microsoft YaHei"';
  ctx.fillStyle = '#ffd700';
  ctx.fillText('Lv.' + charLevel, x, nameY + 18);
}

