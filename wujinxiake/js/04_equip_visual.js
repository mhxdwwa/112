/* ===== 套装光环：穿上 2 件起有淡色地光，4 件满套为旋转符环 ===== */
function getSetAuraInfo(p){
  const out = { active:false, setId:null, color:'#ffffff', count:0, strong:false, name:'' };
  if(!p || !p.equipment) return out;
  const cnt = {};
  for(const slot of SET_SLOTS){
    const eq = p.equipment[slot];
    if(eq && eq.setId) cnt[eq.setId] = (cnt[eq.setId] || 0) + 1;
  }
  let best = null, bestN = 0;
  for(const id in cnt){ if(cnt[id] > bestN){ bestN = cnt[id]; best = id; } }
  if(!best || bestN < 2) return out;
  const st = SET_BY_ID[best];
  if(!st) return out;
  out.active = true; out.setId = best; out.color = st.color;
  out.count = bestN; out.strong = bestN >= 4; out.name = st.name;
  return out;
}
function drawSetAura(p, x, y, scaleMul){
  const a = getSetAuraInfo(p);
  if(!a.active) return;
  const t = (G ? G.t : performance.now() * 0.001);
  const R = (a.strong ? 48 : 34) * (scaleMul || 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 1, x, y, R);
  g.addColorStop(0, hexA(a.color, a.strong ? 0.38 : 0.20));
  g.addColorStop(0.6, hexA(a.color, a.strong ? 0.13 : 0.06));
  g.addColorStop(1, hexA(a.color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.32, 0, 0, TAU); ctx.fill();
  if(a.strong){
    ctx.strokeStyle = hexA(a.color, 0.55);
    ctx.lineWidth = 1.6;
    for(let k = 0; k < 2; k++){
      const rr = R * (0.56 + k * 0.24);
      const st = t * 1.1 + k * 2.1;
      ctx.beginPath();
      ctx.ellipse(x, y, rr, rr * 0.32, 0, st, st + Math.PI * 1.05);
      ctx.stroke();
    }
    /* 缓慢上升的套装光尘 */
    for(let k = 0; k < 3; k++){
      const u = ((t * 0.35 + k * 0.33) % 1);
      ctx.fillStyle = hexA(a.color, (1 - u) * 0.45);
      ctx.beginPath();
      ctx.arc(x + Math.sin(t * 2 + k * 2.4) * R * 0.6, y - u * R * 1.5, 1.6, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ===== 装备外观系统 =====
   头 → 盔缨冠饰；衣 → 肩甲 / 披风 / 胸口甲光；鞋 → 脚下踏尘环；饰 → 环绕光点
   品阶越高越明显，套装件用套装色，强化 +10 以上叠加白光
*/
function equipLookColor(eq){
  if(!eq) return '#8fa6c0';
  if(eq.setColor) return eq.setColor;
  return eq.tierColor || '#8fa6c0';
}
function equipTierRank(eq){
  if(!eq) return -1;
  return TIER_ORDER.indexOf(eq.tier);
}
/* 弱化为若干“外观零件”，便于统一取色与强度 */
function equipLookParts(p){
  const out = { head:null, armor:null, shoes:null, acc:null };
  if(!p || !p.equipment) return out;
  for(const k in out){
    const eq = p.equipment[k];
    if(!eq) continue;
    out[k] = {
      eq: eq,
      rank: equipTierRank(eq),
      color: equipLookColor(eq),
      enh: eq.enhance || 0,
      amp: eq.amplify || 0
    };
  }
  /* 饰品外观取 项链/戒指/护腕 三槽中品阶最高的一件 */
  let bestAcc = null;
  for(const k of ['necklace', 'ring', 'bracer']){
    const eq = p.equipment[k];
    if(eq && (!bestAcc || equipTierRank(eq) > equipTierRank(bestAcc))){
      bestAcc = eq;
    }
  }
  if(bestAcc) out.acc = {
    eq: bestAcc, rank: equipTierRank(bestAcc), color: equipLookColor(bestAcc),
    enh: bestAcc.enhance || 0, amp: bestAcc.amplify || 0
  };
  return out;
}

/* ============================================================
   ★ 穿戴外观已关闭（2026-10-23 需求）
     头 / 衣 / 鞋 / 饰品 一律不再往角色身上贴外观零件，
     只保留「人物模型本身」；强化 / 增幅的光效改画在
     角色手中武器的位置（见 drawPlayerWeaponAuraFront）。
     函数保留（其它模块有调用），但直接空转。
   ============================================================ */
function drawEquipAppearanceBack(p, x, y, bodyPx, opts){
  return;
  if(!p || !p.isPlayer || !p.equipment) return;
  const L = equipLookParts(p);
  const sc = bodyPx / 150;
  const t = (G ? G.t : performance.now() * 0.001);
  const facing = (opts && opts.facing) || 1;
  const yShoulder = y - bodyPx * 0.735;
  const yTorso = y - bodyPx * 0.60;

  ctx.save();

  /* ---- 腰后飘带：暂时留空（2D 侧视下长带易显突兀，改由腰带+胸珠表达） ---- */

  /* ---- 胸口甲光（贴身在角色之后，向外溢一点） ---- */
  if(L.armor){
    const col = L.armor.color;
    const inten = 0.07 + Math.min(3, L.armor.rank) * 0.035 + (L.armor.enh >= 10 ? 0.10 : 0);
    const R = bodyPx * 0.26;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cg = ctx.createRadialGradient(x + facing * bodyPx * 0.03, yTorso, 1, x + facing * bodyPx * 0.03, yTorso, R);
    cg.addColorStop(0, hexA(col, inten));
    cg.addColorStop(0.6, hexA(col, inten * 0.42));
    cg.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(x + facing * bodyPx * 0.03, yTorso, R, 0, TAU); ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawEquipAppearanceFront(p, x, y, bodyPx, opts){
  return;
  if(!p || !p.isPlayer || !p.equipment) return;
  const L = equipLookParts(p);
  const sc = bodyPx / 150;
  const t = (G ? G.t : performance.now() * 0.001);
  const facing = (opts && opts.facing) || 1;
  const yShoulder = y - bodyPx * 0.735;
  const yHead = y - bodyPx * 0.935;

  ctx.save();

  /* ---- 头盔冠饰：高级以上，浮在头顶（不压脸） ---- */
  if(L.head && L.head.rank >= 1){
    const col = L.head.color;
    const cw = bodyPx * 0.056;
    const ch = bodyPx * 0.068 + Math.min(3, L.head.rank) * bodyPx * 0.013;
    ctx.save();
    ctx.translate(x, yHead + bodyPx * 0.012);
    ctx.scale(facing, 1);
    /* 冠体 */
    ctx.beginPath();
    ctx.moveTo(-cw, 0);
    ctx.lineTo(-cw * 0.5, -ch * 0.62);
    ctx.lineTo(0, -ch);
    ctx.lineTo(cw * 0.5, -ch * 0.62);
    ctx.lineTo(cw, 0);
    ctx.closePath();
    const hg = ctx.createLinearGradient(0, -ch, 0, 0);
    hg.addColorStop(0, hexA(col, 0.95));
    hg.addColorStop(1, hexA(col, 0.35));
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 0.9 * sc;
    ctx.stroke();
    /* 两侧翼羽 */
    ctx.strokeStyle = hexA(col, 0.75);
    ctx.lineWidth = 1.2 * sc;
    ctx.beginPath();
    ctx.moveTo(-cw * 0.85, -ch * 0.15); ctx.quadraticCurveTo(-cw * 1.7, -ch * 0.45, -cw * 1.35, -ch * 1.05);
    ctx.moveTo(cw * 0.85, -ch * 0.15); ctx.quadraticCurveTo(cw * 1.7, -ch * 0.45, cw * 1.35, -ch * 1.05);
    ctx.stroke();
    /* 传说以上中央宝石 */
    if(L.head.rank >= 3){
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.55 + 0.45 * Math.sin(t * 3.4);
      const gg = ctx.createRadialGradient(0, -ch * 0.5, 0.5, 0, -ch * 0.5, cw * 1.35);
      gg.addColorStop(0, hexA('#ffffff', 0.85 * pulse));
      gg.addColorStop(0.35, hexA(col, 0.62 * pulse));
      gg.addColorStop(1, hexA(col, 0));
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(0, -ch * 0.5, cw * 1.35, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  /* 胸甲的贴身标识改由「体形辉光 + 胸口甲光」表达（贴片在侧视精灵上易落在四肢，反而像瑕疵） */

  /* ---- 饰品：环绕角色缓慢公转的光点 ---- */
  if(L.acc){
    const col = L.acc.color;
    const n = 2 + Math.min(2, Math.max(0, L.acc.rank));
    const rx = bodyPx * 0.30, ry = bodyPx * 0.11;
    const cy = y - bodyPx * 0.56;
    ctx.globalCompositeOperation = 'lighter';
    for(let i = 0; i < n; i++){
      const ang = t * 0.85 + i * (TAU / n);
      const ox = Math.cos(ang) * rx;
      const oy = Math.sin(ang) * ry;
      /* 后半个轨道压暗，制造前后遮挡 */
      const front = Math.sin(ang) > 0;
      const a = (front ? 0.9 : 0.35) * (0.75 + 0.25 * Math.sin(t * 4 + i));
      const rr = 1.9 * sc * (front ? 1.25 : 0.9);
      const og = ctx.createRadialGradient(x + ox, cy + oy, 0.2, x + ox, cy + oy, rr * 4.2);
      og.addColorStop(0, hexA('#ffffff', a));
      og.addColorStop(0.35, hexA(col, a * 0.75));
      og.addColorStop(1, hexA(col, 0));
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(x + ox, cy + oy, rr * 4.2, 0, TAU); ctx.fill();
      ctx.fillStyle = hexA('#ffffff', a);
      ctx.beginPath(); ctx.arc(x + ox, cy + oy, rr, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ---- 鞋：脚下踏尘光环（贴合脚掌的小环，不夸张） ---- */
  if(L.shoes){
    const col = L.shoes.color;
    const rw = bodyPx * (0.082 + Math.min(3, L.shoes.rank) * 0.013);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hexA(col, 0.38 + 0.16 * Math.sin(t * 2.6));
    ctx.lineWidth = 1.4 * sc;
    ctx.beginPath();
    ctx.ellipse(x, y + 1.2 * sc, rw, rw * 0.30, 0, 0, TAU);
    ctx.stroke();
    /* 两粒上升尘点 */
    for(let k = 0; k < 2; k++){
      const u = ((t * 0.7 + k * 0.5) % 1);
      ctx.fillStyle = hexA(col, (1 - u) * 0.42);
      ctx.beginPath();
      ctx.arc(x + Math.sin(t * 3 + k * 2) * rw * 0.7, y - u * bodyPx * 0.16, 1.1 * sc, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

/* 护甲体形辉光：已关闭（不再按装备给角色染轮廓光） */
function drawEquipBodyGlow(at, anim, prog, x, y, facing, bodyPx, part){
  return;
  if(!at || !part || part.rank < 1) return;
  const r = part.rank;
  drawSpriteFrame(at, anim, prog, x, y, facing, bodyPx,
    {color: part.color, alpha: 0.18 + Math.min(4, r) * 0.055, blur: 16 + r * 3});
  if(r >= 3){
    drawSpriteFrame(at, anim, prog, x, y, facing, bodyPx,
      {color: part.color, alpha: 0.12 + (r - 3) * 0.05, blur: 36 + r * 4});
  }
}

function drawFighterSprite(p, scaleMul){
  const at = atlasOf(p.weaponIdx);
  if(!at) return false;
  /* ★ 篮球终结者：对手被变成篮球后画成弹跳篮球，仅露出球体 */
  if(p.alive !== false && p.ballUntil && (G.t || 0) < p.ballUntil){
    const c = G._hoopsCourt;
    /* 球已飞回手中(held)或已出手飞向篮筐(flight)后，原地不再残留篮球，对手本体隐藏 */
    const leftOrigin = !!(c && c.active && ((c.ball && c.ball.state === 'held') || c.flight));
    if(!leftOrigin){
      const sc2 = depthScale(p.y) * (scaleMul || 1);
      const R = Math.max(24, at.bodyWorld * sc2 * 0.44);
      const cx = p.x, cy = p.y - R - Math.abs(Math.sin((G.t || 0) * 6)) * 8;
      const ballImg = (typeof FX_IMAGES !== 'undefined') && FX_IMAGES.hoopsBall;
      ctx.save();
      if(ballImg && ballImg.ok){
        ctx.drawImage(ballImg, cx - R, cy - R, R*2, R*2);
      } else {
        const g = ctx.createRadialGradient(cx - R*0.3, cy - R*0.3, R*0.2, cx, cy, R);
        g.addColorStop(0, '#ffb066'); g.addColorStop(1, '#c8622a');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#3a1c0c'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, R*0.55, -Math.PI/2, Math.PI/2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, R*0.55, Math.PI/2, Math.PI*1.5); ctx.stroke();
      }
      /* ★ 变球倒计时：球头顶显示剩余秒数，提示何时恢复人形 */
      const remain = Math.max(0, Math.ceil(p.ballUntil - (G.t || 0)));
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 15px "Microsoft YaHei"';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,20,0,0.85)';
      ctx.strokeText(remain + 's', cx, cy - R - 14);
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText(remain + 's', cx, cy - R - 14);
      ctx.restore();
    }
    return true;
  }
  const a = fighterAnimFor(p);
  const sc = depthScale(p.y) * (scaleMul || 1);
  const bodyPx = at.bodyWorld * sc;
  const dead = !!p.dead;
  const showAura = !dead && !!(p.isPlayer && p.equipment && p.equipment.weapon);
  const auraScale = bodyPx / 150;
  const py = p.y - (p.h || 0);
  const mount = !dead && p.equipment && p.equipment.mount ? p.equipment.mount : null;
  const moving = (p.state === 'walk' || p.state === 'run');
  const facing = p.facing || 1;
  /* ★ 踩着飞行道具：移动时整体前倾 + 轻微浮动，代替跑动动画 */
  const ang = (mount && moving) ? 0.10 * facing : 0;
  const bob = mount ? Math.sin((G ? G.t : 0) * 2.2) * 1.6 * sc : 0;

  ctx.save();
  /* ★ 藏形匿影：隐身时角色半透明 */
  if(!dead && p.stealthT > 0) ctx.globalAlpha = 0.30;
  if(ang || bob){
    ctx.translate(p.x, py);
    ctx.rotate(ang);
    ctx.translate(-p.x, -py - bob);
  }

  /* ★ 飞行道具画在脚下（先画，角色盖在上面 = 站在上面）。
     刷图/PK 里放大 1.3 倍保证存在感；移动时在身后拖一道光痕。
     角色动作动画照常播放（attack/skill 姿态都显示在飞行道具上）。 */
  if(mount && window.MOUNT){
    MOUNT.draw(ctx, p.x, py + 2 * sc, bodyPx / 150 * 1.3, mount.model, (G ? G.t : 0), moving, facing);
    if(moving){
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const trY = py + 2 * sc;
      const tg2 = ctx.createLinearGradient(p.x - facing*30, trY, p.x - facing*130, trY);
      tg2.addColorStop(0, 'rgba(185,225,255,0.4)');
      tg2.addColorStop(1, 'rgba(185,225,255,0)');
      ctx.fillStyle = tg2;
      ctx.beginPath(); ctx.ellipse(p.x - facing*80, trY, 58, 8, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  /* ★ 套装光环（脚下法阵，先于角色绘制） */
  if(p.isPlayer && !dead) drawSetAura(p, p.x, p.y, sc);
  if(showAura) drawPlayerWeaponAura(p, p.x, py, auraScale, {strong:false});
  if(showAura){
    const gi = getEquipGlowInfo(p.equipment.weapon);
    if(gi.active){
      if(gi.enhOn) drawSpriteFrame(at, a.name, a.t, p.x, py, facing, bodyPx, {color:'#eaf6ff', alpha:0.6*gi.enhI, blur:26});
      if(gi.ampOn) drawSpriteFrame(at, a.name, a.t, p.x, py, facing, bodyPx, {color:'#ff7ad9', alpha:0.6*gi.ampI, blur:26});
    }
  }
  /* ★ 受击闪白：均衡/高画质用滤镜，流畅档跳过（ctx.filter 需中间画布，弱机很贵） */
  if(!dead && p.hitFlash > 0 && (!window.PFX || PFX.filter !== false)) ctx.filter = 'brightness(1.75) saturate(0.7)';
  /* ★ 陀螺侠：龙卷风式左右回旋——绕竖轴 yaw 摇摆 + 左右轻摆，头始终朝上，不做平面翻滚 */
  if((G.t||0) < (p.spinUntil||0) && (p.spinAngle||0)){
    const cy = py - bodyPx*0.5;
    const yaw = Math.cos(p.spinAngle);
    const sway = Math.sin(p.spinAngle) * 12 * sc;
    ctx.translate(p.x + sway, cy);
    ctx.scale(yaw, 1);
    ctx.translate(-p.x - sway, -cy);
  }
  /* ★ 装备外观（身后层：短披 / 胸口甲光） */
  drawEquipAppearanceBack(p, p.x, py, bodyPx, {facing:facing});
  /* ★ 护甲体形辉光：沿角色轮廓染色，比贴色块更贴身形 */
  if(p.isPlayer && p.equipment){
    const _gp = equipLookParts(p);
    drawEquipBodyGlow(at, a.name, a.t, p.x, py, facing, bodyPx, _gp.armor);
  }
  drawSpriteFrame(at, a.name, a.t, p.x, py, facing, bodyPx);
  ctx.filter = 'none';
  /* ★ 装备外观（身前层：前肩甲 / 头盔冠饰 / 饰品光点 / 踏尘环） */
  drawEquipAppearanceFront(p, p.x, py, bodyPx, {facing:facing});
  if(showAura) drawPlayerWeaponAuraFront(p, p.x, py, auraScale, {strong:false});
  ctx.restore();
  return true;
}

/* 城镇中行走的玩家角色 */
function drawTownPlayerSprite(p){
  if(!G || !G.player) return false;
  const at = atlasOf(G.player.weaponIdx);
  if(!at) return false;
  const mount = (G.player.equipment && G.player.equipment.mount) ? G.player.equipment.mount : null;
  const walking = p.state === 'walk';
  /* ★ 有飞行道具：永远站姿，移动感全靠前倾 + 浮动 + 拖尾 */
  const animName = (mount || !walking) ? 'idle' : 'run';
  const prog = (mount || !walking) ? ((performance.now() * 0.0006) % 1)
                                   : (((p.walkPhase/(Math.PI*2)) % 1 + 1) % 1);
  const bodyPx = 118 * (at.bodyWorld / 110) * (p._ds || 1);
  const facing = p.facing || 1;
  const moving = walking;
  /* 城镇街面映射后的屏幕纵向（未挂载时回退世界坐标，兼容副本/其它调用） */
  const sy = (p._sy != null) ? p._sy : p.y;
  const ang = (mount && moving) ? 0.11 * facing : 0;
  const bob = mount ? Math.sin(performance.now() * 0.0022) * 2.2 : 0;

  ctx.save();
  if(ang || bob){
    ctx.translate(p.x, sy);
    ctx.rotate(ang);
    ctx.translate(-p.x, -sy - bob);
  }

  /* ★ 飞行道具 */
  if(mount && window.MOUNT){
    MOUNT.draw(ctx, p.x, sy + 2, 1, mount.model, performance.now() / 1000, moving, facing);
  }

  /* ★ 套装光环 */
  drawSetAura(G.player, p.x, sy, bodyPx / 150);
  /* ★ 强化/增幅轮廓光（绘制在角色身后，形成明显外发光） */
  const gi = getEquipGlowInfo(G.player.equipment ? G.player.equipment.weapon : null);
  if(gi.active){
    if(gi.enhOn) drawSpriteFrame(at, animName, prog, p.x, sy, facing, bodyPx, {color:'#eaf6ff', alpha:0.55*gi.enhI, blur:30});
    if(gi.ampOn) drawSpriteFrame(at, animName, prog, p.x, sy, facing, bodyPx, {color:'#ff7ad9', alpha:0.55*gi.ampI, blur:30});
  }
  drawEquipAppearanceBack(G.player, p.x, sy, bodyPx, {facing:facing});
  /* ★ 护甲体形辉光 */
  const tlp = equipLookParts(G.player);
  drawEquipBodyGlow(at, animName, prog, p.x, sy, facing, bodyPx, tlp.armor);
  drawSpriteFrame(at, animName, prog, p.x, sy, facing, bodyPx);
  /* ★ 城镇里也展示装备外观 */
  drawEquipAppearanceFront(G.player, p.x, sy, bodyPx, {facing:facing});
  /* ★ 城镇里也让「手中武器」发光（强化/增幅 +10）：发光轮廓精确贴合手中武器
     ★ 朝向必须传城镇角色 p.facing（townPlayer 与 G.player 是两个对象） */
  drawPlayerWeaponAuraFront(G.player, p.x, sy, bodyPx / 150, {strong:false, facing:facing});
  ctx.restore();
  return true;
}

/* ===== 武器强化 / 增幅 光效系统 =====
   · 强化 +10 起：淡淡白光，等级越高越亮
   · 增幅 +10 起：淡淡粉光，等级越高越亮
   · 两者同时 ≥10：白光与粉光叠加混色，站在城镇也极为醒目
*/
function getEquipGlowInfo(eq){
  const info = {
    active:false, enhOn:false, ampOn:false, mixed:false,
    enhI:0, ampI:0, enhLv:0, ampLv:0, label:'无光效',
    white:'#e8f4ff', pink:'#ff7ad9'
  };
  if(!eq) return info;
  const enh = eq.enhance || 0, amp = eq.amplify || 0;
  info.enhLv = enh; info.ampLv = amp;
  info.enhOn = enh >= 10;
  info.ampOn = amp >= 10;
  info.enhI = info.enhOn ? clamp(0.16 + (enh - 10) * 0.17, 0, 1) : 0;
  info.ampI = info.ampOn ? clamp(0.16 + (amp - 10) * 0.17, 0, 1) : 0;
  info.active = info.enhOn || info.ampOn;
  info.mixed = info.enhOn && info.ampOn;
  if(info.mixed) info.label = '白粉混合光（强化+' + enh + ' / 增幅+' + amp + '）';
  else if(info.enhOn) info.label = '白色光效（强化+' + enh + '）';
  else if(info.ampOn) info.label = '粉色光效（增幅+' + amp + '）';
  return info;
}

/* 装备图标背光（铁匠铺 / 背包预览用） */
function drawEquipGlowRing(cx, cy, size, eq, alpha){
  const glow = getEquipGlowInfo(eq);
  if(!glow.active) return;
  const a = (alpha === undefined ? 1 : alpha);
  const r = size * 0.95;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if(glow.enhOn){
    const g = ctx.createRadialGradient(cx, cy, r*0.12, cx, cy, r);
    g.addColorStop(0, 'rgba(232,244,255,' + (0.34 * glow.enhI * a).toFixed(3) + ')');
    g.addColorStop(0.55, 'rgba(210,235,255,' + (0.14 * glow.enhI * a).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(210,235,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  }
  if(glow.ampOn){
    const g2 = ctx.createRadialGradient(cx, cy, r*0.12, cx, cy, r);
    g2.addColorStop(0, 'rgba(255,122,217,' + (0.36 * glow.ampI * a).toFixed(3) + ')');
    g2.addColorStop(0.55, 'rgba(255,122,217,' + (0.15 * glow.ampI * a).toFixed(3) + ')');
    g2.addColorStop(1, 'rgba(255,122,217,0)');
    ctx.fillStyle = g2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/* 光效颜色工具 */
function _glowWhite(glow, a){ return 'rgba(232,246,255,' + clamp(a * glow.enhI, 0, 1).toFixed(3) + ')'; }
function _glowPink(glow, a){ return 'rgba(255,118,214,' + clamp(a * glow.ampI, 0, 1).toFixed(3) + ')'; }
function _glowMain(glow, a){ return glow.enhOn ? _glowWhite(glow, a) : _glowPink(glow, a); }

/* 背后光晕：地面光环、身周光雾、光柱、飞散光点 */
function drawPlayerWeaponAura(p, x, y, scale, opts){
  opts = opts || {};
  const eq = p && p.equipment && p.equipment.weapon;
  const glow = getEquipGlowInfo(eq);
  if(!glow.active) return;
  const s = scale || 1;
  const t = performance.now() * 0.001;
  const I = Math.max(glow.enhI, glow.ampI);
  const inten = (opts.strong === false) ? 0.55 : 1;
  const pulse = 0.82 + 0.18 * Math.sin(t * 3.1);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  /* 地面光环（双层椭圆） */
  const gr = (64 + 30*I) * s;
  const gyy = y + 3;
  const layers = [];
  if(glow.enhOn) layers.push('232,246,255');
  if(glow.ampOn) layers.push('255,118,214');
  for(let li = 0; li < layers.length; li++){
    ctx.save();
    ctx.translate(x, gyy);
    ctx.scale(1, 0.30);
    const gg = ctx.createRadialGradient(0, 0, gr*0.10, 0, 0, gr);
    gg.addColorStop(0, 'rgba(' + layers[li] + ',' + (0.55 * pulse * inten * (li?0.92:1)).toFixed(3) + ')');
    gg.addColorStop(0.55, 'rgba(' + layers[li] + ',' + (0.24 * pulse * inten).toFixed(3) + ')');
    gg.addColorStop(1, 'rgba(' + layers[li] + ',0)');
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.arc(0, 0, gr, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* 地面旋转符文环（更拉风） */
  if(I > 0.28){
    ctx.save();
    ctx.translate(x, gyy);
    ctx.scale(1, 0.30);
    for(let k = 0; k < 2; k++){
      ctx.save();
      ctx.rotate(t * (k ? -0.45 : 0.32));
      const col = glow.mixed ? '255,196,240' : (glow.enhOn ? '232,246,255' : '255,118,214');
      ctx.strokeStyle = 'rgba(' + col + ',' + (0.42 * inten).toFixed(3) + ')';
      ctx.lineWidth = (1.4 + 0.8*k);
      ctx.setLineDash(k ? [5, 9] : [11, 7]);
      ctx.beginPath(); ctx.arc(0, 0, (50 + k*17) * s, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    ctx.setLineDash([]);
  }

  /* 身周光雾 */
  const hy = y - 78*s;
  const hr = (74 + 46*I) * s;
  if(glow.enhOn){
    const g1 = ctx.createRadialGradient(x, hy, 2, x, hy, hr);
    g1.addColorStop(0, 'rgba(232,246,255,' + (0.32 * glow.enhI * inten * pulse).toFixed(3) + ')');
    g1.addColorStop(1, 'rgba(200,230,255,0)');
    ctx.fillStyle = g1;
    ctx.beginPath(); ctx.arc(x, hy, hr, 0, TAU); ctx.fill();
  }
  if(glow.ampOn){
    const g2 = ctx.createRadialGradient(x, hy, 2, x, hy, hr);
    g2.addColorStop(0, 'rgba(255,118,214,' + (0.34 * glow.ampI * inten * pulse).toFixed(3) + ')');
    g2.addColorStop(1, 'rgba(255,118,214,0)');
    ctx.fillStyle = g2;
    ctx.beginPath(); ctx.arc(x, hy, hr, 0, TAU); ctx.fill();
  }

  /* 环绕光环（强化高阶更明显） */
  if(I > 0.35){
    const ringR = (58 + 26*I) * s;
    for(let k = 0; k < 2; k++){
      const rot = t * (k ? -0.7 : 0.6) + k * 1.3;
      ctx.save();
      ctx.translate(x, hy);
      ctx.rotate(rot);
      ctx.scale(1, 0.42);
      ctx.strokeStyle = glow.mixed ? 'rgba(255,196,240,' + (0.30*inten).toFixed(3) + ')'
                                   : (glow.enhOn ? 'rgba(232,246,255,' + (0.32*inten).toFixed(3) + ')'
                                                 : 'rgba(255,118,214,' + (0.34*inten).toFixed(3) + ')');
      ctx.lineWidth = (1.6 + 1.4*I) * s;
      ctx.beginPath();
      ctx.arc(0, 0, ringR + k * 12 * s, 0.25, Math.PI*1.45);
      ctx.stroke();
      ctx.restore();
    }
  }

  /* 高阶光柱：+13 以上出现 */
  if(I > 0.32){
    const ph = (170 + 120*I) * s;
    const pw = (34 + 24*I) * s;
    const pg = ctx.createLinearGradient(x, y - ph, x, y);
    const col = glow.mixed ? '255,196,240' : (glow.enhOn ? '225,242,255' : '255,118,214');
    pg.addColorStop(0, 'rgba(' + col + ',0)');
    pg.addColorStop(0.55, 'rgba(' + col + ',' + (0.20 * inten * pulse).toFixed(3) + ')');
    pg.addColorStop(1, 'rgba(' + col + ',' + (0.10 * inten).toFixed(3) + ')');
    ctx.fillStyle = pg;
    ctx.fillRect(x - pw/2, y - ph, pw, ph);
  }

  ctx.restore();
}

/* ★ 武器轮廓（设计约定：pommel/尾端在 local (0,0)，武器尖端在 +x，长度见 WEAPON_GLOW_LEN。
   绘制时整体平移+旋转+缩放，使 pommel→tip 精确贴合角色手中武器的两端，
   从而保证「发光的是手中的武器」而非另做一把漂浮武器） */
function weaponOutlinePath(c, wtype){
  const parts = [];
  const add = function(fn){ parts.push(fn); };

  if(wtype === 'blade'){
    /* 长柄朴刀：长杆 + 鎏金护手 + 弧形单刃（pommel 在 0，刃尖在 120） */
    add(function(){ c.beginPath(); c.roundRect(0, -4.2, 42, 8.4, 3); });
    add(function(){ c.beginPath(); c.ellipse(44, 0, 6, 11, 0, 0, TAU); });
    add(function(){
      c.beginPath();
      c.moveTo(48, -4.5); c.quadraticCurveTo(86, -17, 120, -5);
      c.lineTo(117, 5); c.quadraticCurveTo(86, 8, 48, 4.5); c.closePath();
    });
    add(function(){ c.beginPath(); c.moveTo(50, -2); c.quadraticCurveTo(88, -15, 112, -6); });
  } else if(wtype === 'spear'){
    /* 破军枪：长杆 + 枪尖 + 红缨（pommel 在 0，枪尖在 150） */
    add(function(){ c.beginPath(); c.roundRect(0, -2.6, 116, 5.2, 2.6); });
    add(function(){
      c.beginPath();
      c.moveTo(116, -9); c.lineTo(150, 0); c.lineTo(116, 9);
      c.quadraticCurveTo(124, 0, 116, -9); c.closePath();
    });
    add(function(){
      c.beginPath();
      c.ellipse(110, 0, 9, 11, 0, 0, TAU);
      c.moveTo(106, -3); c.lineTo(92, -12);
      c.moveTo(106, 3);  c.lineTo(92, 12);
    });
  } else if(wtype === 'axe'){
    /* 开山斧：斧柄 + 弧刃（pommel 在 0，斧头在 116） */
    add(function(){ c.beginPath(); c.roundRect(0, -3.2, 104, 6.4, 3); });
    add(function(){
      c.beginPath();
      c.moveTo(74, -9);
      c.quadraticCurveTo(118, -34, 116, -4);
      c.lineTo(116, 4);
      c.quadraticCurveTo(118, 34, 74, 9);
      c.quadraticCurveTo(90, 0, 74, -9);
      c.closePath();
    });
  } else if(wtype === 'herb'){
    /* 百草药杖：杖身 + 葫芦/叶（pommel 在 0，叶在 102） */
    add(function(){ c.beginPath(); c.roundRect(0, -2.6, 94, 5.2, 2.6); });
    add(function(){ c.beginPath(); c.arc(96, -8, 9, 0, TAU); });
    add(function(){ c.beginPath(); c.arc(104, 5, 6.5, 0, TAU); });
    add(function(){ c.beginPath(); c.moveTo(88, -2); c.lineTo(98, -2); });
  } else if(wtype === 'talisman'){
    /* 黄符：握柄 + 符纸 + 符文（pommel 在 0，符尾在 68） */
    add(function(){ c.beginPath(); c.roundRect(0, -3, 26, 6, 2); });
    add(function(){ c.beginPath(); c.roundRect(26, -20, 42, 40, 4); });
    add(function(){
      c.beginPath();
      c.moveTo(47, -14); c.lineTo(47, 14);
      c.moveTo(37, -6);  c.lineTo(57, -6);
      c.moveTo(37, 4);   c.lineTo(57, 4);
    });
  } else {
    /* 青锋剑（默认）：剑柄 + 护手 + 剑脊（pommel 在 0，剑尖在 134） */
    add(function(){ c.beginPath(); c.roundRect(0, -4, 24, 8, 3); });
    add(function(){ c.beginPath(); c.roundRect(24, -14, 6, 28, 2.5); });
    add(function(){
      c.beginPath();
      c.moveTo(30, -6); c.lineTo(118, -5); c.lineTo(134, 0); c.lineTo(118, 5); c.lineTo(30, 6);
      c.closePath();
    });
    add(function(){ c.beginPath(); c.moveTo(36, 0); c.lineTo(110, 0); });
  }
  return parts;
}

/* 沿武器轮廓画发光：外发光 + 渐变填充 + 亮边。
   len 仅作为内部基准缩放（传 100 即可，真正的尺寸由调用处的 a→b 变换决定）；
   maxLen 为轮廓固有长度（pommel 0 → tip），用于让渐变方向沿武器长轴正确铺开。 */
function drawWeaponGlowShape(c, len, wtype, colFn, glow, alpha, maxLen){
  const parts = weaponOutlinePath(c, wtype);
  const s = len / 100;
  const mL = maxLen || 140;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.scale(s, s);
  for(let pass = 0; pass < 2; pass++){
    const outer = (pass === 0);
    c.shadowColor = colFn(glow, (outer ? 0.85 : 0.35) * alpha);
    c.shadowBlur = outer ? 15 : 5;         /* px，不受缩放影响 */
    for(let i = 0; i < parts.length; i++){
      parts[i]();                          /* 闭包里自带 beginPath */
      if(outer){
        c.fillStyle = colFn(glow, 0.30 * alpha);
      } else {
        const g = c.createLinearGradient(0, 0, mL, 0);
        g.addColorStop(0, colFn(glow, 0.85 * alpha));
        g.addColorStop(0.45, colFn(glow, 0.62 * alpha));
        g.addColorStop(1, colFn(glow, 0.16 * alpha));
        c.fillStyle = g;
      }
      c.fill();
      c.lineWidth = (outer ? 2.2 : 1.1);
      c.strokeStyle = colFn(glow, (outer ? 0.35 : 0.95) * alpha);
      c.stroke();
    }
  }
  c.restore();
}

/* ===== 武器发光定位配置（相对脚底原点，bodyPx 比例；朝右为正；a=握把/尾端，b=尖端/头）=====
   坐标来自对 8 职业 idle 预览图的逐一量取，保证发光轮廓精确贴合「手中武器」，
   而不是另做一把漂浮武器。★ 格斗家直接定为双拳发光（fist）。 */
const WEAPON_GLOW_LEN = { sword:134, blade:120, spear:150, axe:116, herb:102, talisman:68, zither:96, shadow:88, beast:132, frost:142, archer:150, monkey:160, strategist:110, painter:120, poet:134, serpent:120 };
const WEAPON_GLOW = {
  sword:    { type:'beam', shape:'sword',    aX:-0.133, aY:-0.558, bX:0.65,  bY:0.075,  gripFrac:0   },
  blade:    { type:'beam', shape:'blade',    aX:-0.075, aY:-0.592, bX:0.483, bY:0.067,  gripFrac:0   },
  spear:    { type:'beam', shape:'spear',    aX:-0.142, aY:-0.05,  bX:0.425, bY:-0.983, gripFrac:0.5 },
  herb:     { type:'beam', shape:'herb',     aX:0.0,    aY:-0.9,   bX:-0.025,bY:-1.1,   gripFrac:0   },
  axe:      { type:'beam', shape:'axe',      aX:0.333,  aY:-0.917, bX:-0.408,bY:-0.558, gripFrac:0.12 },
  talisman: { type:'beam', shape:'talisman', aX:0.162,  aY:-0.95,  bX:0.125, bY:-1.117, gripFrac:0   },
  fist:     { type:'fist', fX:0.408, fY:-0.642, bX:0.067, bY:-0.525 },
  cauldron: { type:'blob', cx:-0.375, cy:-1.08, r:0.12 },
  /* 新职业：沿用最接近的发光轮廓形状（琴→符纸形 / 影刃→刀形 / 兽魂铃→枪形 / 冰魄杖→枪形） */
  zither:   { type:'beam', shape:'talisman', aX:0.05,  aY:-0.72,  bX:0.42,  bY:-0.42,  gripFrac:0   },
  shadow:   { type:'beam', shape:'blade',    aX:-0.06,  aY:-0.60,  bX:0.46,  bY:-0.02,  gripFrac:0   },
  beast:    { type:'beam', shape:'spear',    aX:-0.10,  aY:0.12,   bX:0.34,  bY:-0.98,  gripFrac:0.5 },
  frost:    { type:'beam', shape:'spear',    aX:-0.11,  aY:-0.02,  bX:0.30,  bY:-1.02,  gripFrac:0.5 },
  /* 新增六职业：彤弓→枪形 / 金箍棒→棍(枪形) / 羽扇→符纸形 / 毛笔→枪形 / 青锋剑→剑形 / 油纸伞→枪形 */
  archer:   { type:'beam', shape:'spear',    aX:-0.10,  aY:-0.05,  bX:0.40,  bY:-0.90,  gripFrac:0.4 },
  monkey:   { type:'beam', shape:'spear',    aX:-0.12,  aY:-0.10,  bX:0.42,  bY:-1.00,  gripFrac:0.4 },
  strategist:{ type:'beam', shape:'talisman', aX:0.06,   aY:-0.72,  bX:0.40,  bY:-0.46,  gripFrac:0   },
  painter:  { type:'beam', shape:'spear',    aX:-0.08,  aY:-0.02,  bX:0.34,  bY:-0.98,  gripFrac:0.5 },
  poet:     { type:'beam', shape:'sword',    aX:-0.10,  aY:-0.50,  bX:0.55,  bY:0.02,   gripFrac:0   },
  serpent:  { type:'beam', shape:'spear',    aX:-0.10,  aY:-0.04,  bX:0.30,  bY:-0.96,  gripFrac:0.5 },
  __default:{ type:'beam', shape:'sword',    aX:-0.133, aY:-0.558, bX:0.65,  bY:0.075,  gripFrac:0   }
};

/* ===== 攻击/施法时的 +10 特效：挥砍光弧 =====
   站立时发光轮廓贴着手中武器；出手时精灵姿态变化大，固定锚点必然脱节
   （之前攻击时发光成了摆设）。攻击/施法期间改画一道随动作进度扫过的
   强化色新月刃光：强化=白、增幅=粉、双满=双色相间，命中瞬间爆闪。
   这样强化/增幅的「拉风感」在战斗中每一下普攻/技能都看得到。 */
function drawWeaponSwingTrail(p, x, y, s, bp, glow, inten, facing, t, pulse, I){
  const act = p.action;
  let u = 0.5, flash = 0.4;
  if(act && act.type === 'attack'){
    const c = act.c || { windup:0.07, strike:0.07, recover:0.14 };
    const total = Math.max(0.06, c.windup + c.strike + c.recover);
    u = clamp((act.t || 0) / total, 0, 1);
    const s0 = c.windup / total, s1 = (c.windup + c.strike) / total;
    const mid = (s0 + s1) * 0.5, half = Math.max(0.1, (s1 - s0) * 0.5 + 0.16);
    flash = (u >= s0 - 0.08 && u <= s1 + 0.24) ? Math.max(0, 1 - Math.abs(u - mid) / half) : 0.12;
  } else if(act && act.dur){
    u = clamp((act.t || 0) / Math.max(0.2, act.dur), 0, 1);
    flash = 0.3 + 0.5 * Math.sin(Math.min(1, u) * Math.PI);
  }
  const segs = 16;
  const cx = x + facing * 8 * s, cy = y - bp * 0.47;
  const R = bp * (0.34 + 0.15 * easeOutQuad(u));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(facing, 1);
  ctx.scale(1, 0.8);
  const a0 = -2.3, a1 = 0.9;
  const head = a0 + (a1 - a0) * easeOutQuad(u);
  const tail = Math.max(a0, head - (0.8 + 0.6 * u));
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  /* 三层：外晕 / 主刃 / 高光芯，沿弧从尾到头渐亮 */
  for(let pass = 0; pass < 3; pass++){
    const lw = bp * [0.085, 0.045, 0.016][pass] * (0.75 + 0.25 * pulse);
    for(let i = 0; i < segs; i++){
      const f0 = i / segs;
      const ang0 = tail + (head - tail) * f0;
      const ang1 = tail + (head - tail) * ((i + 1) / segs);
      const fade = Math.pow(f0, 1.4);
      const colFn = (glow.enhOn && (i % 2 === 0 || !glow.ampOn)) ? _glowWhite : _glowPink;
      const al = [0.30, 0.55, 0.95][pass] * inten * fade * (0.55 + 0.45 * flash) * (0.7 + 0.3 * pulse);
      if(al <= 0.01) continue;
      ctx.strokeStyle = colFn(glow, Math.min(1, al));
      ctx.lineWidth = lw * (0.5 + 0.5 * fade);
      ctx.beginPath();
      ctx.arc(0, 0, R, ang0, ang1);
      ctx.stroke();
    }
  }
  /* 刃头亮点 */
  const hx = Math.cos(head) * R, hy = Math.sin(head) * R;
  const hr = (10 + 16 * I + 22 * flash) * s;
  const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
  hg.addColorStop(0, _glowWhite(glow, (0.75 + 0.25 * flash) * inten));
  hg.addColorStop(0.4, _glowMain(glow, 0.55 * inten));
  hg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU); ctx.fill();
  ctx.restore();
  /* 命中瞬间：身前爆闪 */
  if(flash > 0.3){
    const fx = x + facing * bp * 0.42, fy = cy;
    const fr = bp * (0.22 + 0.3 * flash);
    const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
    fg.addColorStop(0, _glowWhite(glow, 0.8 * flash * inten));
    fg.addColorStop(0.5, _glowMain(glow, 0.4 * flash * inten));
    fg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(fx, fy, fr, 0, TAU); ctx.fill();
  }
}

/* 前景光效：★ 强化/增幅 +10 后，让「角色手中武器」发光（轮廓精确贴合），
   而非另做一把漂浮武器。含握把光、尖端火花、星芒、环绕火花、上升光点。
   攻击/施法时固定锚点会脱节，改画随动作扫过的挥砍光弧（见 drawWeaponSwingTrail）。 */
function drawPlayerWeaponAuraFront(p, x, y, scale, opts){
  opts = opts || {};
  const eq = p && p.equipment && p.equipment.weapon;
  const glow = getEquipGlowInfo(eq);
  if(!glow.active) return;
  const s = scale || 1;
  const t = performance.now() * 0.001;
  const I = Math.max(glow.enhI, glow.ampI);
  const inten = (opts.strong === false) ? 0.55 : 1;
  const pulse = 0.82 + 0.18 * Math.sin(t * 3.1);
  /* ★ 城镇中 townPlayer 与 G.player 是两个对象，必须用城镇角色的朝向（opts.facing 优先） */
  const facing = (opts.facing !== undefined) ? opts.facing : (p.facing || 1);
  const bp = 150 * s;                                  // bodyPx（与 drawFighterSprite 中一致）
  const wtype = (WEAPONS[p.weaponIdx] && WEAPONS[p.weaponIdx].id) || 'sword';
  const cfg = WEAPON_GLOW[wtype] || WEAPON_GLOW.__default;
  /* ★ 出手中（普攻/技能/施法）：贴身锚点会脱节，改画挥砍光弧 */
  const acting = !!(p.action && p.action.type);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  /* ★ 让武器轮廓沿 a→b 精确贴合手中武器（pommel→tip 缩放/旋转到两端之间） */
  let gripX = x, gripY = y - 80 * s;

  if(acting){
    drawWeaponSwingTrail(p, x, y, s, bp, glow, inten, facing, t, pulse, I);
  } else if(cfg.type === 'fist'){
    /* 格斗家：双手拳套直接发光 */
    const fists = [ [x + facing*cfg.fX*bp, y + cfg.fY*bp], [x + facing*cfg.bX*bp, y + cfg.bY*bp] ];
    for(let i = 0; i < 2; i++){
      const fr = (12 + 12*I) * s * pulse;
      const g = ctx.createRadialGradient(fists[i][0], fists[i][1], 0, fists[i][0], fists[i][1], fr);
      g.addColorStop(0, _glowMain(glow, 0.7 * inten));
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(fists[i][0], fists[i][1], fr, 0, TAU); ctx.fill();
    }
    gripX = fists[0][0]; gripY = fists[0][1];
  } else if(cfg.type === 'blob'){
    /* 丹道师：丹鼎在手中发光（一团光） */
    const cx = x + facing*cfg.cx*bp, cy = y + cfg.cy*bp;
    const r = (cfg.r || 0.2) * bp * (0.9 + 0.2 * pulse);
    const g = ctx.createRadialGradient(cx,cy,0,cx,cy,r);
    g.addColorStop(0, _glowMain(glow, 0.75 * inten));
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx,cy,r,0,TAU); ctx.fill();
    gripX = cx; gripY = cy;
  } else {
    /* 剑/刀/枪/药杖/黄符/斧：轮廓沿 a→b 贴合武器 */
    const ax = x + facing*cfg.aX*bp, ay = y + cfg.aY*bp;
    const bx = x + facing*cfg.bX*bp, by = y + cfg.bY*bp;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    const axl = cfg.aX*bp, ayl = cfg.aY*bp, bxl = cfg.bX*bp, byl = cfg.bY*bp;
    const dx = bxl - axl, dy = byl - ayl, L = Math.hypot(dx, dy), angR = Math.atan2(dy, dx);
    const mL = WEAPON_GLOW_LEN[cfg.shape] || 140;
    ctx.translate(axl, ayl);
    ctx.rotate(angR);
    ctx.scale(L / mL, L / mL);
    if(glow.enhOn) drawWeaponGlowShape(ctx, 100, cfg.shape, _glowWhite, glow, 1.0 * inten * pulse, mL);
    if(glow.ampOn) drawWeaponGlowShape(ctx, 100, cfg.shape, _glowPink, glow, (glow.mixed ? 0.8 : 1.0) * inten * pulse, mL);
    ctx.restore();
    /* 握把/手部光（沿武器按 gripFrac 取点；枪/斧取持握处） */
    const gf = (cfg.gripFrac || 0);
    gripX = ax + (bx - ax) * gf; gripY = ay + (by - ay) * gf;
    const gripR = (14 + 16*I) * s * pulse;
    const g1 = ctx.createRadialGradient(gripX,gripY,0,gripX,gripY,gripR);
    g1.addColorStop(0, _glowWhite(glow, 0.6 * inten));
    g1.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g1; ctx.beginPath(); ctx.arc(gripX,gripY,gripR,0,TAU); ctx.fill();
    /* 尖端火花 */
    const tipR = (10 + 10*I) * s * pulse;
    const g2 = ctx.createRadialGradient(bx,by,0,bx,by,tipR);
    g2.addColorStop(0, _glowWhite(glow, 0.7 * inten));
    g2.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(bx,by,tipR,0,TAU); ctx.fill();
  }

  /* ★ 按需求精简：去掉星芒 / 环绕火花 / 上升光点等多余点缀，
     手持武器角色只保留「武器模型轮廓发光 + 握把/尖端微光」——干净且省性能 */
  ctx.globalAlpha = 1;
  ctx.restore();
}

/* 选人界面的立绘（待机）——图集未就绪时 drawSpriteFrame 会自动用预览图顶上 */
function drawCharCardSprite(weaponIdx, x, y, bodyPx, phase){
  const w = (typeof WEAPONS !== 'undefined') ? WEAPONS[weaponIdx] : null;
  const at = w ? CHAR_ATLASES[w.id] : null;
  if(!at) return false;
  return drawSpriteFrame(at, 'idle', (phase % 1), x, y, 1, bodyPx);
}

function fit(){
  const s = Math.min(innerWidth / VW, innerHeight / VH);
  cvs.style.width  = (VW * s) + 'px';
  cvs.style.height = (VH * s) + 'px';
}
addEventListener('resize', fit); fit();

const clamp = (v,a,b)=> v<a?a:(v>b?b:v);
const lerp  = (a,b,t)=> a+(b-a)*t;
const rand  = (a,b)=> a + Math.random()*(b-a);
const TAU   = Math.PI*2;
const easeOutQuad = t => t * (2 - t);
const easeInQuad = t => t * t;

if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    this.beginPath();
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
    return this;
  };
}

