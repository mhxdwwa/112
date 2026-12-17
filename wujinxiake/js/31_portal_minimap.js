/* ============================================================
   ★ v88 选角界面滚动状态（每行4角色，24角色需上下滑动）
   ============================================================ */
let charSelScroll = 0, charSelScrollMax = 0, charSelRegion = null, charSelBarRegion = null, charSelDrag = null;
/* ★v107 PK选角改为左右双屏：滚动/点击/拖拽全部按 side(0=玩家1,1=玩家2) 独立 */
let pvpSelScroll = [0,0], pvpSelScrollMax = [0,0], pvpSelRegion = [null,null], pvpSelBarRegion = [null,null], pvpSelDrag = null;

/* ★v88 通用竖向滚动条绘制（选角界面共用）。返回滚动条点击区域供拖拽。 */
function drawSelScrollBar(trackX, trackY, trackH, contentH, scroll, scrollMax){
  if(scrollMax <= 0) return null;
  const trackW = 12;
  const thumbH = Math.max(34, trackH * trackH / contentH);
  const maxOff = trackH - thumbH;
  const thY = trackY + (scroll / scrollMax) * maxOff;
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.roundRect(trackX, trackY, trackW, trackH, 6); ctx.fill();
  ctx.fillStyle = 'rgba(150,200,255,0.75)';
  ctx.beginPath(); ctx.roundRect(trackX, thY, trackW, thumbH, 6); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.roundRect(trackX+3, thY+4, trackW-6, Math.max(0, thumbH-8), 3); ctx.fill();
  return { x: trackX-6, y: trackY, w: trackW+12, h: trackH, thumbH: thumbH, maxOff: maxOff };
}

/* ============================================================
   ★ DNF 式房间传送门（世界坐标绘制）
   ============================================================ */
function drawRoomPortal(){
  if(!G || !G.portal) return;
  const t = G.portal.t || 0;
  const x = G.portal.x;
  const baseY = GY_BOTTOM + 6;
  const openK = Math.min(1, t / 0.7);
  const ease = 1 - Math.pow(1 - openK, 3);
  const br = 0.86 + Math.sin(t * 2.6) * 0.14;      /* 呼吸 */

  /* 门洞几何 */
  const rw = 58 * ease;          /* 半宽 */
  const rh = 132 * ease;         /* 半高 */
  const ay = baseY - 42 - rh;    /* 门洞圆心 */
  const pilX = 92 * ease;        /* 立柱中心距门轴 */

  ctx.save();
  ctx.textAlign = 'center';

  /* ================= ① 地面法阵 ================= */
  const fr = 120 * ease;
  if(fr > 8){
    ctx.save();
    ctx.translate(x, baseY - 16);
    ctx.scale(1, 0.32);

    /* 外辉光 */
    const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, fr);
    cg.addColorStop(0, 'rgba(200,250,255,' + (0.62 * ease) + ')');
    cg.addColorStop(0.42, 'rgba(80,195,255,' + (0.38 * ease) + ')');
    cg.addColorStop(1, 'rgba(30,80,200,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(0, 0, fr, 0, TAU); ctx.fill();

    ctx.globalCompositeOperation = 'lighter';
    /* 外环 */
    ctx.globalAlpha = 0.9 * ease;
    ctx.strokeStyle = '#a7ecff';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, fr * 0.95, 0, TAU); ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, fr * 0.88, 0, TAU); ctx.stroke();
    /* 外圈刻度（24 根，长短交替）*/
    for(let i = 0; i < 24; i++){
      const a = t * 0.5 + i * TAU / 24;
      const r1 = fr * (i % 3 === 0 ? 0.78 : 0.84);
      ctx.globalAlpha = (0.25 + 0.6 * Math.abs(Math.sin(t * 2.2 + i * 0.5))) * ease;
      ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * fr * 0.93, Math.sin(a) * fr * 0.93);
      ctx.stroke();
    }
    /* 内环 */
    ctx.globalAlpha = 0.85 * ease;
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#d6f8ff';
    ctx.beginPath(); ctx.arc(0, 0, fr * 0.60, 0, TAU); ctx.stroke();
    /* 内圈反向符文刻度 */
    for(let i = 0; i < 16; i++){
      const a = -t * 0.85 + i * TAU / 16;
      ctx.globalAlpha = (0.2 + 0.55 * Math.abs(Math.cos(t * 1.8 + i * 0.7))) * ease;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * fr * 0.36, Math.sin(a) * fr * 0.36);
      ctx.lineTo(Math.cos(a) * fr * 0.57, Math.sin(a) * fr * 0.57);
      ctx.stroke();
    }
    /* 双三角（六芒） */
    ctx.strokeStyle = '#eafcff';
    ctx.globalAlpha = (0.42 + Math.sin(t * 2.0) * 0.18) * ease;
    ctx.lineWidth = 1.6;
    for(let sp = 0; sp < 2; sp++){
      ctx.beginPath();
      for(let i = 0; i < 3; i++){
        const a = t * 0.22 + sp * Math.PI / 3 + i * TAU / 3 - Math.PI / 2;
        const px = Math.cos(a) * fr * 0.70, py = Math.sin(a) * fr * 0.70;
        if(i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
    }
    /* 中心符文点 */
    ctx.globalAlpha = 0.7 * ease;
    for(let i = 0; i < 8; i++){
      const a = t * 0.6 + i * TAU / 8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * fr * 0.21, Math.sin(a) * fr * 0.21, 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ================= ② 门后的光晕（溢出） ================= */
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x, ay, 10, x, ay, 200 * ease);
  halo.addColorStop(0, 'rgba(150,235,255,' + (0.30 * ease * br) + ')');
  halo.addColorStop(0.4, 'rgba(70,170,255,' + (0.14 * ease) + ')');
  halo.addColorStop(1, 'rgba(30,80,200,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.ellipse(x, ay, 200 * ease, 220 * ease, 0, 0, TAU); ctx.fill();
  ctx.restore();

  /* ================= ③ 门洞：星云漩涡 ================= */
  if(rh > 4){
    ctx.save();
    /* 底色 */
    const bg2 = ctx.createRadialGradient(x, ay + rh * 0.15, 3, x, ay, rh * 1.05);
    bg2.addColorStop(0, 'rgba(240,253,255,' + (0.98 * ease) + ')');
    bg2.addColorStop(0.20, 'rgba(150,235,255,' + (0.92 * ease) + ')');
    bg2.addColorStop(0.48, 'rgba(56,150,245,' + (0.85 * ease) + ')');
    bg2.addColorStop(0.76, 'rgba(22,62,150,' + (0.88 * ease) + ')');
    bg2.addColorStop(1, 'rgba(8,18,52,' + (0.94 * ease) + ')');
    ctx.fillStyle = bg2;
    ctx.beginPath(); ctx.ellipse(x, ay, rw, rh, 0, 0, TAU); ctx.fill();

    /* 漩涡（裁剪在门洞内） */
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, ay, rw * 0.97, rh * 0.97, 0, 0, TAU); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';

    /* 螺旋臂：用逐渐缩小的倾斜椭圆环表示 */
    const arms = 5;
    for(let i = 0; i < arms; i++){
      const ph = ((t * 0.35 + i / arms) % 1);
      const s2 = 0.30 + ph * 0.78;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.55 * ease;
      ctx.strokeStyle = i % 2 ? 'rgba(200,248,255,0.95)' : 'rgba(120,205,255,0.95)';
      ctx.lineWidth = 2.6 - ph * 1.4;
      ctx.beginPath();
      ctx.ellipse(x, ay + (ph - 0.5) * rh * 0.55,
                  rw * s2, rh * s2 * 0.86,
                  (t * 1.1 + i * 0.7) % TAU, 0, TAU);
      ctx.stroke();
    }
    /* 快速内旋 */
    for(let i = 0; i < 3; i++){
      const ph = ((t * 1.25 + i / 3) % 1);
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.5 * ease;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(x, ay, rw * (0.15 + ph * 0.62), rh * (0.12 + ph * 0.66), -t * 2.2, 0, TAU);
      ctx.stroke();
    }
    /* 星点 */
    for(let i = 0; i < 16; i++){
      const a = i * 2.399 + t * 0.55;
      const rr = 0.14 + ((i * 0.137) % 1) * 0.78;
      const px = x + Math.cos(a) * rw * rr;
      const py = ay + Math.sin(a) * rh * rr;
      ctx.globalAlpha = (0.22 + 0.62 * Math.abs(Math.sin(t * 3 + i))) * ease;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px, py, 1.3 + (i % 3) * 0.7, 0, TAU); ctx.fill();
    }
    /* 中心白核 */
    const coreR = (15 + Math.sin(t * 5.2) * 3.4) * ease;
    const coreG = ctx.createRadialGradient(x, ay, 0, x, ay, coreR * 2.6);
    coreG.addColorStop(0, 'rgba(255,255,255,' + (0.98 * ease) + ')');
    coreG.addColorStop(0.34, 'rgba(215,250,255,' + (0.6 * ease) + ')');
    coreG.addColorStop(1, 'rgba(140,225,255,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = coreG;
    ctx.beginPath(); ctx.arc(x, ay, coreR * 2.6, 0, TAU); ctx.fill();
    ctx.restore();

    /* 门洞描边：内亮外柔 */
    ctx.globalAlpha = 0.95 * ease;
    ctx.strokeStyle = '#eafcff';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(x, ay, rw, rh, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.4 * ease;
    ctx.strokeStyle = '#7fd8ff';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.ellipse(x, ay, rw + 5, rh + 5, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  /* ================= ④ 石台台阶 ================= */
  ctx.save();
  ctx.globalAlpha = ease;
  const stepW = 118 * ease, stepH = 13;
  for(let i = 0; i < 2; i++){
    const w = stepW - i * 14, hh = stepH;
    const yy = baseY - hh * (i + 1) * 0.72;
    const g2 = ctx.createLinearGradient(x - w, yy, x + w, yy + hh);
    g2.addColorStop(0, '#2b3341');
    g2.addColorStop(0.5, '#48566b');
    g2.addColorStop(1, '#232a36');
    ctx.fillStyle = g2;
    ctx.beginPath(); ctx.roundRect(x - w, yy, w * 2, hh, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(10,16,26,0.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x - w, yy, w * 2, hh, 3); ctx.stroke();
    /* 台阶符文缝 */
    ctx.fillStyle = 'rgba(120,215,255,' + (0.5 * Math.abs(Math.sin(t * 2 + i))) + ')';
    ctx.fillRect(x - w * 0.42, yy + hh * 0.36, w * 0.84, 1.6);
  }
  ctx.restore();

  /* ================= ⑤ 立柱 + 火炬 ================= */
  const pilTop = ay - rh + 6;
  const drawPillar = (cx, sgn) => {
    const pw = 22;
    const ph = (baseY - 20) - pilTop;
    /* 柱身 */
    const g3 = ctx.createLinearGradient(cx - pw/2, 0, cx + pw/2, 0);
    g3.addColorStop(0, '#161c26');
    g3.addColorStop(0.28, '#414e62');
    g3.addColorStop(0.55, '#586780');
    g3.addColorStop(1, '#151a24');
    ctx.fillStyle = g3;
    ctx.beginPath(); ctx.roundRect(cx - pw/2, pilTop, pw, ph, 4); ctx.fill();
    /* 柱身凹槽 */
    ctx.strokeStyle = 'rgba(8,12,20,0.55)';
    ctx.lineWidth = 1.6;
    for(let i = 0; i < 3; i++){
      ctx.beginPath();
      ctx.moveTo(cx - 6.2 + i * 6.2, pilTop + 16);
      ctx.lineTo(cx - 6.2 + i * 6.2, baseY - 26);
      ctx.stroke();
    }
    /* 柱身符文竖线 */
    const runeY = pilTop + 26 + ((t * 22) % Math.max(1, ph - 50));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(140,235,255,0.9)';
    ctx.shadowColor = '#5ec8ff'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.roundRect(cx - 3, runeY, 6, 16, 3); ctx.fill();
    ctx.restore();
    /* 柱头 */
    ctx.fillStyle = '#6a7a94';
    ctx.beginPath(); ctx.roundRect(cx - pw/2 - 5, pilTop - 11, pw + 10, 14, 3); ctx.fill();
    ctx.fillStyle = '#8496b0';
    ctx.beginPath(); ctx.roundRect(cx - pw/2 - 3, pilTop - 18, pw + 6, 8, 2); ctx.fill();
    /* 柱础 */
    ctx.fillStyle = '#4d5a70';
    ctx.beginPath(); ctx.roundRect(cx - pw/2 - 6, baseY - 32, pw + 12, 14, 3); ctx.fill();

    /* 火炬盆 */
    const fy = pilTop - 24;
    ctx.fillStyle = '#3d4859';
    ctx.beginPath();
    ctx.moveTo(cx - 11, fy); ctx.lineTo(cx + 11, fy);
    ctx.lineTo(cx + 7, fy + 9); ctx.lineTo(cx - 7, fy + 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#64738c';
    ctx.beginPath(); ctx.roundRect(cx - 12, fy - 3, 24, 4, 1.5); ctx.fill();
    /* 火苗 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fh = (13 + Math.sin(t * 8 + cx) * 3.2) * br;
    const fg = ctx.createRadialGradient(cx, fy - fh * 0.5, 0, cx, fy - fh * 0.5, fh * 1.5);
    fg.addColorStop(0, 'rgba(255,255,255,0.95)');
    fg.addColorStop(0.3, 'rgba(255,230,150,0.85)');
    fg.addColorStop(0.6, 'rgba(255,140,60,0.55)');
    fg.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(cx, fy - fh * 0.5, fh * 0.52, fh * 1.05, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  };
  ctx.save();
  ctx.globalAlpha = ease;
  if(pilX > 10){
    drawPillar(x - pilX, 1);
    drawPillar(x + pilX, -1);
  }
  ctx.restore();

  /* ================= ⑥ 拱券 ================= */
  if(rw > 12){
    ctx.save();
    ctx.globalAlpha = ease;
    ctx.lineCap = 'round';
    /* 外圈深石 */
    ctx.strokeStyle = '#1b2230';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.ellipse(x, ay, rw + 22, rh + 20, 0, Math.PI * 1.02, Math.PI * 1.98);
    ctx.stroke();
    /* 主体 */
    ctx.strokeStyle = '#4a576c';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.ellipse(x, ay, rw + 22, rh + 20, 0, Math.PI * 1.02, Math.PI * 1.98);
    ctx.stroke();
    /* 内高光 */
    ctx.strokeStyle = 'rgba(150,175,205,0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(x, ay, rw + 13, rh + 11, 0, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();

    /* 拱石分块 */
    ctx.strokeStyle = 'rgba(12,18,26,0.62)';
    ctx.lineWidth = 1.6;
    for(let i = 0; i <= 8; i++){
      const a = Math.PI * 1.02 + (Math.PI * 0.96) * (i / 8);
      const c = Math.cos(a), s2 = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(x + c * (rw + 15), ay + s2 * (rh + 13));
      ctx.lineTo(x + c * (rw + 30), ay + s2 * (rh + 27));
      ctx.stroke();
    }

    /* 拱心石 + 宝石 */
    const ksY = ay - rh - 20;
    ctx.fillStyle = '#64738c';
    ctx.beginPath();
    ctx.moveTo(x - 13, ksY + 4);
    ctx.lineTo(x + 13, ksY + 4);
    ctx.lineTo(x + 9, ksY - 22);
    ctx.lineTo(x - 9, ksY - 22);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(12,18,26,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
    /* 宝石 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gemR = 5 + Math.sin(t * 4.2) * 1.4;
    const gemG = ctx.createRadialGradient(x, ksY - 9, 0, x, ksY - 9, gemR * 3.4);
    gemG.addColorStop(0, 'rgba(255,255,255,0.98)');
    gemG.addColorStop(0.3, 'rgba(170,240,255,0.8)');
    gemG.addColorStop(1, 'rgba(90,190,255,0)');
    ctx.fillStyle = gemG;
    ctx.beginPath(); ctx.arc(x, ksY - 9, gemR * 3.4, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  /* ================= ⑦ 上升光粒 ================= */
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const nP = Math.round(16 * ease);
  for(let i = 0; i < nP; i++){
    const ph = (t * 0.36 + i * 0.0625) % 1;
    const sway = Math.sin(i * 2.7 + t * 1.6) * (10 + (i % 4) * 6);
    const py = baseY - 12 - ph * 250;
    const px = x + sway * (1 - ph * 0.5);
    ctx.globalAlpha = (1 - ph) * 0.9 * ease;
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#a9e8ff';
    ctx.beginPath(); ctx.arc(px, py, 1.4 + (1 - ph) * 2.3, 0, TAU); ctx.fill();
  }
  ctx.restore();

  /* ================= ⑧ 悬浮铭牌 ================= */
  if(ease > 0.40){
    const labelY = ay - rh - 76;
    const aL = Math.min(1, (ease - 0.40) / 0.6) * (0.78 + Math.sin(t * 3.6) * 0.22);
    ctx.save();
    ctx.globalAlpha = aL;
    ctx.font = 'bold 15px "Microsoft YaHei"';
    const txt = '进入下一区域';
    const tw = ctx.measureText(txt).width;
    const bx = x - tw/2 - 20, by = labelY - 17, bw = tw + 40, bh = 25;
    /* 牌底 */
    const pg = ctx.createLinearGradient(0, by, 0, by + bh);
    pg.addColorStop(0, 'rgba(12,26,48,0.92)');
    pg.addColorStop(1, 'rgba(6,14,28,0.92)');
    ctx.fillStyle = pg;
    ctx.strokeStyle = 'rgba(150,225,255,0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 5); ctx.fill(); ctx.stroke();
    /* 内描边 */
    ctx.strokeStyle = 'rgba(150,225,255,0.22)';
    ctx.beginPath(); ctx.roundRect(bx + 3, by + 3, bw - 6, bh - 6, 3); ctx.stroke();
    /* 左右流光箭头 */
    ctx.fillStyle = 'rgba(170,235,255,0.95)';
    for(let k = 0; k < 2; k++){
      const dir = k ? 1 : -1;
      const ax2 = x + dir * (bw/2 - 4) - dir * ((t * 26) % 12);
      ctx.globalAlpha = aL * (0.35 + 0.65 * Math.abs(Math.sin(t * 2.4 + k * 2)));
      ctx.beginPath();
      ctx.moveTo(ax2 + dir * 4, labelY - 3);
      ctx.lineTo(ax2 - dir * 1, labelY + 1);
      ctx.lineTo(ax2 + dir * 4, labelY + 5);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = aL;
    ctx.fillStyle = '#e2f9ff';
    ctx.shadowColor = 'rgba(120,220,255,0.9)';
    ctx.shadowBlur = 10;
    ctx.fillText(txt, x, labelY + 5);
    ctx.restore();
  }

  ctx.restore();
}

/* ============================================================
   ★★v126 房间垂直转场演出：攀爬(up)/坠落(down)
   —— 屏幕坐标绘制，配合 camera.y 数值与层数文字，表现"爬到上层/掉到下层"。
      战斗身位、判定、坐标全部不动，纯视觉层。
   ============================================================ */
function drawRoomTransition(){
  if(!G || G.isPvp) return;
  const tr = G.roomTransition;
  if(!tr) return;
  const k = Math.min(1, (tr.t || 0) / (tr.dur || 1.6));
  const isUp = tr.dir === 'up';
  const col = isUp ? '#ffe066' : '#8b9dff';
  const W = VW, H = VH;

  ctx.save();
  /* ① 垂直流动的云层/气流条带：向上或向下卷动，制造楼层穿越感 */
  const bandN = 9;
  for(let i=0;i<bandN;i++){
    const base = (i/bandN)*H;
    const shift = (k*H*1.2);
    const y = isUp ? ((base + shift) % (H+120)) - 60 : ((base - shift) % (H+120) + (H+120)) % (H+120) - 60;
    const alpha = 0.10 + 0.05*Math.sin((tr.t||0)*3 + i);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = col;
    ctx.fillRect(0, y, W, 2 + (i%3));
    /* 稀疏的横向短划，像掠过的云丝 */
    ctx.globalAlpha = alpha*0.8;
    for(let j=0;j<5;j++){
      const sx = ((j*173 + i*57) % W);
      ctx.fillRect(sx, y + 6 + (j%2)*4, 40 + (j%3)*30, 1.5);
    }
  }
  ctx.globalAlpha = 1;

  /* ② 中央方向箭头列：攀爬=向上箭头，坠落=向下箭头 */
  const cx = W*0.5;
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.25 + 0.35*Math.sin(k*Math.PI);
  ctx.lineWidth = 3;
  for(let a=0;a<3;a++){
    const ay = H*0.5 + (a-1)*90 + (isUp?-1:1)*(k*H*0.25);
    for(let s=-1;s<=1;s+=2){
      ctx.beginPath();
      ctx.moveTo(cx + s*26, ay + (isUp?1:-1)*18);
      ctx.lineTo(cx, ay);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  /* ③ 楼层进度文字：从 from → to，随演出推进切换 */
  const fadeIn = Math.min(1, k*3), fadeOut = Math.min(1, (1-k)*4);
  ctx.globalAlpha = Math.min(fadeIn, fadeOut);
  ctx.textAlign = 'center';
  ctx.fillStyle = col;
  ctx.font = 'bold 15px "Microsoft YaHei"';
  ctx.fillText(isUp ? '向上攀爬' : '向下坠落', cx, H*0.34);
  ctx.font = 'bold 30px "Microsoft YaHei"';
  const label = k < 0.55 ? (tr.from || '') : (tr.to || '');
  ctx.fillText(label + '  ·  第 ' + ((tr.floor||0)+1) + ' 层', cx, H*0.44);
  ctx.font = '13px "Microsoft YaHei"';
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = Math.min(fadeIn, fadeOut)*0.85;
  ctx.fillText(isUp ? '穿过层层云海，抵达更高处' : '深入幽暗地宫，谜题渐次揭开', cx, H*0.52);
  ctx.restore();
}

/* ============================================================
   ★ DNF 式房间小地图（右上角）
   ============================================================ */
function drawRoomMinimap(){
  if(!G || G.isPvp || gameState !== 'playing') return;
  const total = G.roomTotal || ROOM_TOTAL;
  const cur = G.roomIdx || 0;
  /* ★ v78：小地图按房间类型着色（精英/限时/宝库/密室一眼可辨） */
  const _rooms = (G.currentLvlCfg && G.currentLvlCfg.rooms) || null;
  const nodeW = 46, nodeH = 30, gap = 16;
  const totalW = total * nodeW + (total - 1) * gap;
  const x0 = 26, y0 = 28;

  ctx.save();
  /* 底板 */
  ctx.fillStyle = 'rgba(10,14,24,0.82)';
  ctx.strokeStyle = 'rgba(201,168,76,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x0 - 10, y0 - 8, totalW + 20, nodeH + 16, 5); ctx.fill(); ctx.stroke();

  for(let i = 0; i < total; i++){
    const nx = x0 + i * (nodeW + gap);
    const ny = y0;
    const isBoss = (i === total - 1);
    const done = i < cur || (i === cur && G.waveState === 'cleared');
    const nowRoom = (i === cur) && G.waveState !== 'cleared';

    /* 连接线 */
    if(i < total - 1){
      ctx.strokeStyle = done ? 'rgba(120,220,160,0.8)' : 'rgba(90,100,120,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(nx + nodeW, ny + nodeH/2);
      ctx.lineTo(nx + nodeW + gap, ny + nodeH/2);
      ctx.stroke();
    }

    /* 房间格 */
    const rk = (_rooms && _rooms[i] && _rooms[i].kind) || (isBoss ? 'boss' : 'normal');
    const rkDef = (typeof ROOM_KINDS !== 'undefined' && ROOM_KINDS[rk]) || null;
    let fill = 'rgba(40,46,62,0.9)', border = 'rgba(120,130,150,0.6)';
    if(isBoss){ fill = 'rgba(70,20,24,0.9)'; border = 'rgba(230,90,80,0.85)'; }
    else if(rkDef && rk !== 'normal'){ border = hexA(rkDef.color, 0.85); }
    if(done){ fill = 'rgba(24,58,40,0.92)'; border = 'rgba(90,220,150,0.9)'; }
    if(nowRoom){
      const pulse = 0.6 + Math.sin((G.t || 0) * 4) * 0.4;
      fill = isBoss ? 'rgba(120,30,30,0.95)' : 'rgba(90,72,20,0.95)';
      border = isBoss ? 'rgba(255,120,100,' + (0.6 + pulse * 0.4) + ')'
                      : 'rgba(255,209,102,' + (0.6 + pulse * 0.4) + ')';
    }
    ctx.fillStyle = fill;
    ctx.strokeStyle = border;
    ctx.lineWidth = nowRoom ? 2 : 1;
    ctx.beginPath(); ctx.roundRect(nx, ny, nodeW, nodeH, 3); ctx.fill(); ctx.stroke();

    /* 图标 */
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 13px "Microsoft YaHei"';
    if(done){
      ctx.fillStyle = '#7ef0b0';
      ctx.fillText('✓', nx + nodeW/2, ny + nodeH/2 + 1);
    } else if(isBoss){
      ctx.fillStyle = nowRoom ? '#ffb0a0' : '#e2605a';
      ctx.fillText('☠', nx + nodeW/2, ny + nodeH/2 + 1);
    } else if(rkDef && rk !== 'normal'){
      ctx.fillStyle = nowRoom ? '#ffffff' : rkDef.color;
      ctx.fillText(rkDef.icon, nx + nodeW/2, ny + nodeH/2 + 1);
    } else {
      ctx.fillStyle = nowRoom ? '#ffd166' : '#7b8798';
      ctx.fillText(String(i + 1), nx + nodeW/2, ny + nodeH/2 + 1);
    }
    ctx.textBaseline = 'alphabetic';
  }

  /* 标题 */
  ctx.textAlign = 'right';
  ctx.font = 'bold 11px "Microsoft YaHei"';
  ctx.fillStyle = 'rgba(201,168,76,0.95)';
  ctx.fillText('地下城 · 房间 ' + Math.min(cur + 1, total) + '/' + total, x0 + totalW, y0 - 12);
  ctx.restore();
}

/* ★ 战斗界面的药水快捷按钮点击区（每帧重建） */
let potionBtnRegions = [];
function hitPotionBtn(x, y){
  /* ★ v42：药水只在战斗中生效；城镇/各类菜单里一律不响应（热区也不会残留） */
  if(typeof gameState !== 'undefined' && gameState !== 'playing') return null;
  for(let i = 0; i < potionBtnRegions.length; i++){
    const r = potionBtnRegions[i];
    if(x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.kind;
  }
  return null;
}
window.hitPotionBtn = hitPotionBtn;
/* 喝一瓶（供点击 / 快捷键共用） */
function drinkPotion(kind){
  if(!G || !G.player || !window.POTION) return;
  const p = G.player;
  const res = POTION.quick(p, kind);
  if(typeof gameState !== 'undefined' && gameState === 'playing' && typeof spawnText === 'function'){
    spawnText(p.x, p.y - 70, 70, res.msg, res.ok ? '#7af0c8' : '#ff9a7a', 15);
  } else if(typeof showToast === 'function'){
    showToast(res.msg, res.ok ? '#7af0c8' : '#ff9a7a');
  }
  if(res.ok && typeof playSound === 'function'){ try{ playSound('skillCast'); }catch(e){} }
}
window.drinkPotion = drinkPotion;

function drawBottomUI(){
  if(!G || !G.player) return;
  const p = G.player, w = WEAPONS[p.weaponIdx];
  const panelH = 52, panelY = VH-panelH;
  
  /* ★ 战斗界面左侧背包按钮 */
  const bagBtnX = 40, bagBtnY = VH / 2;
  const bagBtnSize = 40;
  ctx.fillStyle = 'rgba(100,150,255,0.7)';
  ctx.beginPath();
  ctx.arc(bagBtnX, bagBtnY, bagBtnSize/2, 0, Math.PI*2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px "Microsoft YaHei"';
  ctx.textAlign = 'center';
  ctx.fillText('背包', bagBtnX, bagBtnY + 4);

  /* ★ 药水快捷键：血瓶（红）/ 蓝瓶（蓝），点一下就喝 */
  potionBtnRegions = [];
  if(window.POTION && !G.isPvp){
    const kinds = [{ k:'hp', dy:-62, label:'H' }, { k:'mp', dy:62, label:'G' }];
    for(let i = 0; i < kinds.length; i++){
      const k = kinds[i];
      const cy = bagBtnY + k.dy, r2 = 21;
      const n = POTION.total(p, k.k);
      const cd = POTION.cdLeft(p, k.k);
      const col = k.k === 'hp' ? [ 'rgba(220,60,70,0.85)', '#ff8a90' ] : [ 'rgba(50,120,220,0.85)', '#8fd0ff' ];
      ctx.fillStyle = n > 0 ? col[0] : 'rgba(60,66,78,0.7)';
      ctx.beginPath(); ctx.arc(bagBtnX, cy, r2, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = n > 0 ? col[1] : 'rgba(140,150,165,0.5)';
      ctx.lineWidth = 2; ctx.stroke();
      /* 瓶身小图标 */
      ctx.save();
      ctx.translate(bagBtnX, cy - 3);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.roundRect(-4.5, -8, 9, 13, 2); ctx.fill();
      ctx.fillStyle = n > 0 ? col[1] : 'rgba(150,160,175,0.6)';
      ctx.beginPath(); ctx.roundRect(-3.6, -5.6, 7.2, 10.4, 1.6); ctx.fill();
      ctx.restore();
      ctx.fillStyle = n > 0 ? '#fff' : 'rgba(200,210,225,0.5)';
      ctx.font = 'bold 11px "Microsoft YaHei"';
      ctx.fillText('×' + n, bagBtnX, cy + 15);
      if(cd > 0){
        ctx.fillStyle = 'rgba(0,0,0,0.62)';
        ctx.beginPath(); ctx.arc(bagBtnX, cy, r2 - 2, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#ffd166'; ctx.font = 'bold 12px "Microsoft YaHei"';
        ctx.fillText(cd.toFixed(0) + 's', bagBtnX, cy + 4);
      }
      potionBtnRegions.push({ x: bagBtnX - r2, y: cy - r2, w: r2*2, h: r2*2, kind: k.k });
    }
    ctx.fillStyle = 'rgba(220,235,250,0.75)';
    ctx.font = '10px "Microsoft YaHei"';
    /* ★ v42：按键提示跟随键位表（默认 Q 血 / W 蓝），不再写死 H/G */
    const _kbP = (typeof kbProfile === 'function') ? kbProfile(1) : { potionHp:'KeyQ', potionMp:'KeyW' };
    const _lb = (typeof kbLabel === 'function') ? kbLabel : function(c){ return c || ''; };
    ctx.fillText(_lb(_kbP.potionHp) + ' 血 / ' + _lb(_kbP.potionMp) + ' 蓝', bagBtnX, bagBtnY - 92);
  }
  
  ctx.fillStyle = 'rgba(5,10,20,0.85)';
  ctx.fillRect(0,panelY,VW,panelH);
  ctx.strokeStyle = 'rgba(100,180,255,0.3)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0,panelY); ctx.lineTo(VW,panelY); ctx.stroke();
  if(G.isPvp){
    drawPvpSideUI(p, w, 'left', panelY, panelH);
    if(G.player2){
      const w2 = WEAPONS[G.player2.weaponIdx];
      drawPvpSideUI(G.player2, w2, 'right', panelY, panelH);
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd166'; ctx.font = 'bold 20px "Microsoft YaHei"';
    ctx.fillText('VS', VW/2, panelY+32);
  } else {
    const barX = 220, barW = 200, barH = 14, barGap = 4;
    const hpY = panelY+8, mpY = hpY+barH+barGap;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.roundRect(barX,hpY,barW,barH,3); ctx.fill();
    /* ★ 改进2: 血条延迟效果 - 先画延迟条(红色) */
    const damageHpR = clamp((p.damageHp||p.hp)/p.maxHp, 0, 1);
    ctx.fillStyle = '#ff3333'; ctx.fillRect(barX, hpY, barW*damageHpR, barH);
    /* 再画当前血量(绿色渐变) */
    const displayHpR = clamp((p.displayHp||p.hp)/p.maxHp, 0, 1);
    const hpGrad = ctx.createLinearGradient(barX, hpY, barX + barW * displayHpR, hpY);
    hpGrad.addColorStop(0, '#2ee6a8');
    hpGrad.addColorStop(1, '#7ed6ff');
    ctx.fillStyle = hpGrad; ctx.fillRect(barX, hpY, barW*displayHpR, barH);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px "Microsoft YaHei"'; ctx.textAlign = 'center';
    ctx.fillText(`气血 ${Math.ceil(p.hp)} / ${p.maxHp}`, barX+barW/2, hpY+11);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.roundRect(barX,mpY,barW,barH,3); ctx.fill();
    const mpR = clamp(p.mp/p.maxMp, 0, 1);
    ctx.fillStyle = '#2196F3'; ctx.fillRect(barX, mpY, barW*mpR, barH);
    ctx.fillStyle = '#fff'; ctx.fillText(`内力 ${Math.ceil(p.mp)} / ${p.maxMp}`, barX+barW/2, mpY+11);
    /* ★ 经验条（替代体力条） */
    const stY = mpY+barH+barGap;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.roundRect(barX,stY,barW,barH*0.7,3); ctx.fill();
    const expNeed = getExpNeed(p.level);
    const expR = clamp((p.exp||0)/expNeed, 0, 1);
    ctx.fillStyle = '#9fe6ff'; ctx.fillRect(barX, stY, barW*expR, barH*0.7);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px "Microsoft YaHei"';
    ctx.fillText(`经验 ${Math.floor(p.exp||0)}/${expNeed}`, barX+barW/2, stY+8);
    const infoX = barX+barW+30;
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffe066'; ctx.font = 'bold 16px "Microsoft YaHei"';
    ctx.fillText(`Lv.${p.level}`, infoX, panelY+18);
    ctx.fillStyle = '#aaa'; ctx.font = '12px "Microsoft YaHei"';
    ctx.fillText(`经验 ${p.exp}/${p.expNext}`, infoX, panelY+36);
    /* ★ 金币与关卡显示 */
    ctx.fillStyle = '#ffd700'; ctx.font = 'bold 12px "Microsoft YaHei"';
    ctx.fillText(`金币 ${p.gold||0}`, infoX, panelY+54);
    ctx.fillStyle = '#88ccff'; ctx.font = '11px "Microsoft YaHei"';
    ctx.fillText(`第 ${(G.levelIdx||0)+1} 关`, infoX, panelY+70);
    
    /* ★ 装备状态显示 */
    if(p.equipment && p.equipment.weapon){
      const eq = p.equipment.weapon;
      ctx.fillStyle = eq.tierColor || '#fff'; ctx.font = 'bold 11px "Microsoft YaHei"';
      ctx.fillText(`${eq.name} +${eq.enhance||0}`, infoX+120, panelY+18);
    }
    const wepX = infoX+200;
    ctx.fillStyle = w.color; ctx.font = 'bold 14px "Microsoft YaHei"';
    ctx.fillText(w.name, wepX, panelY+18);
    ctx.fillStyle = '#999'; ctx.font = '11px "Microsoft YaHei"';
    ctx.fillText(`攻击 ${Math.round(playerAtk())}`, wepX, panelY+36);
    const skillBaseX = VW-478;
    ctx.textAlign = 'center';
    /* 手机浏览器：右下角已有触屏按键（自带冷却显示），这里不再重复画技能格 */
    if(!window.IS_MOBILE_UI)
    for(let i=0;i<6;i++){
      const sk = w.skills[i];
      if(!sk) continue;
      /* ★ 只显示已领悟的技能（未学的槽位不出现，按键保留） */
      if(!(p.skillsUnlocked && p.skillsUnlocked[i])) continue;
      const sx = skillBaseX+i*78, cd = p.cds[i] || 0;
      const awake = i >= 3;
      ctx.fillStyle = cd>0 ? 'rgba(30,30,30,0.9)' : (awake ? 'rgba(70,45,20,0.92)' : 'rgba(40,60,90,0.9)');
      ctx.beginPath(); ctx.roundRect(sx, panelY+5, 72, panelH-10, 5); ctx.fill();
      ctx.strokeStyle = cd>0 ? 'rgba(100,100,100,0.5)' : (awake ? '#ffb84d' : w.color);
      ctx.lineWidth = awake && cd<=0 ? 2 : 1.5; ctx.stroke();
      ctx.fillStyle = cd>0 ? '#666' : (awake ? '#ffd88a' : '#fff');
      ctx.font = 'bold 10px "Microsoft YaHei"';
      const nm = sk.name.length > 5 ? sk.name.slice(0,5) : sk.name;
      ctx.fillText(nm, sx+36, panelY+22);
      ctx.font = '9px "Microsoft YaHei"';
      if(cd>0){ ctx.fillStyle = '#ff6a4a'; ctx.fillText(`冷却 ${cd.toFixed(1)}s`, sx+36, panelY+38); }
      else { ctx.fillStyle = '#7fd4ff'; ctx.fillText(`MP ${sk.cost}`, sx+36, panelY+38); }
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = 'bold 10px "Microsoft YaHei"';
      /* ★ v43：角标跟随键位表（默认 A S D F G H），改键后自动同步 */
      const _kbS = (typeof kbProfile === 'function') ? kbProfile(1) : null;
      const _slotCode = _kbS ? _kbS['skill' + (i + 1)] : null;
      const _slotTxt = (typeof kbLabel === 'function' && _slotCode) ? kbLabel(_slotCode) : String(i + 1);
      ctx.fillText(_slotTxt, sx+10, panelY+panelH-12);
    }
  }
  /* ★v194 捶地鼠（打地鼠）HUD：数字圆钮与冒头老鼠画在技能按钮上方（屏幕坐标） */
  if(typeof drawMoleHud === 'function') drawMoleHud();
}
function drawPvpSideUI(pl, w, side, panelY, panelH){
  const isLeft = side==='left';
  const plColor = isLeft?'#5ee7ff':'#ff6a5a';
  const barW = 140, barH = 12;
  const barX = isLeft?100:VW-100-barW;
  const hpY = panelY+6, mpY = hpY+barH+3;
  ctx.textAlign = isLeft?'left':'right';
  ctx.fillStyle = plColor; ctx.font = 'bold 13px "Microsoft YaHei"';
  ctx.fillText(isLeft?'P1':'P2', isLeft?barX:barX+barW, panelY+panelH-4);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.roundRect(barX,hpY,barW,barH,3); ctx.fill();
  ctx.fillStyle = '#e63946';
  ctx.fillRect(barX, hpY, barW*clamp(pl.hp/pl.maxHp,0,1), barH);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.roundRect(barX,mpY,barW,barH,3); ctx.fill();
  ctx.fillStyle = '#64B5F6';
  ctx.fillRect(barX, mpY, barW*clamp(pl.mp/pl.maxMp,0,1), barH);
  const wepX = isLeft?barX+barW+12:barX-12;
  ctx.textAlign = isLeft?'left':'right';
  ctx.fillStyle = w.color; ctx.font = 'bold 12px "Microsoft YaHei"';
  ctx.fillText(w.name, wepX, panelY+16);
  const skillR = 18, skillGap = 46, skillCY = panelY+panelH/2;
  const entry = (i)=>getSkillIconImage(w.id, i);
  /* ★v101 炸弹专家：圈内直接写中文简写，不再把带黑底的方块图标贴进圆槽 */
  const bombLabels = ['引爆','燃烧','霰弹','穿甲','集束','核弹'];
  const bombColors = ['#ff5a3c','#ff6a2a','#ffb04a','#d0d8e8','#b48cff','#ff3c1a'];
  for(let i=0;i<3;i++){
    const cx = isLeft ? barX+barW+120+i*skillGap : barX-120-i*skillGap;
    const cd = pl.cds[i], sk = w.skills[i], ic = entry(i);
    const isBomb = (w.id === 'bomber');
    const noBomb = (isBomb && i === 0 && !hasAnyBomb(pl));
    if(cd > 0){
      ctx.fillStyle = 'rgba(18,20,26,0.92)';
      ctx.beginPath(); ctx.arc(cx, skillCY, skillR, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(230,230,240,0.85)';
      ctx.font = 'bold 12px "Microsoft YaHei"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(cd.toFixed(1), cx, skillCY);
    } else if(isBomb){
      const col = bombColors[i] || '#ff9a4a';
      ctx.fillStyle = noBomb ? 'rgba(62,66,74,0.88)' : hexToRgba(col, 0.3);
      ctx.beginPath(); ctx.arc(cx, skillCY, skillR, 0, TAU); ctx.fill();
      ctx.strokeStyle = noBomb ? '#5c646f' : col; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cx, skillCY, skillR, 0, TAU); ctx.stroke();
      ctx.fillStyle = noBomb ? '#8b929c' : col;
      ctx.font = 'bold 13px "Microsoft YaHei"';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(bombLabels[i] || '?', cx, skillCY);
    } else {
      ctx.fillStyle = hexToRgba(w.color, 0.7);
      ctx.beginPath(); ctx.arc(cx, skillCY, skillR, 0, TAU); ctx.fill();
      if(skillIconReady(ic)) ctx.drawImage(ic.img, cx-skillR*0.72, skillCY-skillR*0.72, skillR*1.44, skillR*1.44);
    }
  }
}

/* ★★ v83b 练习模式左右上方横向血蓝：P1在左上、P2在右上，血条从外向内消失 */
function drawPvpBattleBars(){
  if(!G || !G.isPvp || !G.player || !G.player2) return;
  const drawSide = (pl, w, isLeft) => {
    const barW = 260, barH = 16, gap = 7;
    const barX = isLeft ? 24 : VW - 24 - barW;
    const hpY = 82, mpY = hpY + barH + gap;
    const textX = isLeft ? barX : barX + barW;
    const hpR = clamp((pl.hp || 0) / Math.max(1, pl.maxHp || 1), 0, 1);
    const mpR = clamp((pl.mp || 0) / Math.max(1, pl.maxMp || 1), 0, 1);
    ctx.save();
    ctx.textAlign = isLeft ? 'left' : 'right';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = isLeft ? '#5ee7ff' : '#ff6a5a';
    ctx.font = 'bold 15px "Microsoft YaHei"';
    ctx.fillText((isLeft ? 'P1 · ' : 'P2 · ') + (w ? w.name : ''), textX, hpY - 10);

    const bar = (y, ratio, color, label) => {
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.beginPath(); ctx.roundRect(barX - 2, y - 2, barW + 4, barH + 4, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(barX, y, barW, barH, 4); ctx.stroke();
      const fw = barW * ratio;
      ctx.fillStyle = color;
      if(isLeft) ctx.fillRect(barX, y, fw, barH);
      else ctx.fillRect(barX + barW - fw, y, fw, barH);
      /* 20% 警戒线：P1靠左，P2靠右，视觉对称 */
      const warnX = isLeft ? barX + barW * 0.2 : barX + barW * 0.8;
      ctx.strokeStyle = 'rgba(255,238,140,0.75)'; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(warnX, y - 3); ctx.lineTo(warnX, y + barH + 3); ctx.stroke();
      ctx.setLineDash([]);
      void label;
    };
    bar(hpY, hpR, '#e63946', 'HP');
    bar(mpY, mpR, '#4aa8ff', 'MP');

    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px "Microsoft YaHei"';
    ctx.fillText(`HP ${Math.ceil(pl.hp || 0)} / ${pl.maxHp || 0}`, textX, mpY + barH + 15);
    ctx.fillStyle = '#9fd8ff';
    ctx.fillText(`MP ${Math.floor(pl.mp || 0)} / ${pl.maxMp || 0}`, textX, mpY + barH + 31);
    ctx.restore();
  };
  drawSide(G.player, WEAPONS[G.player.weaponIdx], true);
  drawSide(G.player2, WEAPONS[G.player2.weaponIdx], false);
}

/* ★ 改进1: BOSS顶部大血条 */
function drawBossHealthBar(){
  if(!G || G.isPvp) return;
  const boss = G.enemies.find(e => e.alive && e.def && e.def.boss);
  if(!boss) return;
  
  const barW = VW * 0.5, barH = 18;
  const barX = (VW - barW) / 2, barY = 25;
  
  // BOSS名字
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6a4a';
  ctx.font = 'bold 16px "Microsoft YaHei"';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(boss.def.name, VW/2, barY - 8);
  ctx.fillText(boss.def.name, VW/2, barY - 8);
  
  // 血条背景
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.beginPath();
  ctx.roundRect(barX - 2, barY - 2, barW + 4, barH + 4, 4);
  ctx.fill();
  
  // 血条渐变
  const hpRatio = clamp(boss.hp / boss.maxHp, 0, 1);
  const grad = ctx.createLinearGradient(barX, 0, barX + barW * hpRatio, 0);
  grad.addColorStop(0, '#ff2222');
  grad.addColorStop(0.5, '#ff6600');
  grad.addColorStop(1, '#ff2222');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW * hpRatio, barH, 3);
  ctx.fill();
  
  // 边框
  ctx.strokeStyle = '#c9a84c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 3);
  ctx.stroke();
  
  // HP数值
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px "Microsoft YaHei"';
  ctx.fillText(`${Math.ceil(boss.hp)} / ${boss.maxHp}`, VW/2, barY + 13);
}

function drawUI(){
  if(!G || !G.player) return;
  /* ★ 主线任务追踪 HUD（左上）—— 放在小地图下方，避免重叠 */
  drawQuestTracker(18, 80);
  /* ★★ v83：练习模式左右两侧长条血蓝，血条从下往上消失 */
  if(G.isPvp) drawPvpBattleBars();
  if(!G.isPvp){
    const lvlIdx = G.levelIdx || 0;
    const lvl = getLevelConfig(lvlIdx);
    const waveIdx = G.waveIdx || 0;
    ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = 'bold 20px "Microsoft YaHei"';
    if(lvl){
      ctx.fillText(lvl.name, VW-30, 36);
      ctx.font = '14px "Microsoft YaHei"'; ctx.fillStyle = '#aaa';
      const totalRooms = lvl.roomCount || lvl.waveCount || (lvl.bossWaveIdx + 1) || 4;
      const rm = (lvl.rooms && lvl.rooms[waveIdx]) || null;
      const rk = rm && ROOM_KINDS[rm.kind] ? ROOM_KINDS[rm.kind] : null;
      let waveLabel = waveIdx >= totalRooms - 1
        ? `领主战 · ${lvl.bossName || ''}`
        : `第 ${waveIdx+1}/${totalRooms} 房 · ${rk ? rk.icon + ' ' + rk.name : '巡守'}`;
      if(rm && rm.timeLimit && G.waveState === 'fight' && G.roomDeadline){
        const left = Math.max(0, Math.ceil(G.roomDeadline - (G.t || 0)));
        waveLabel += ` · 剩余 ${left}s`;
      }
      ctx.fillText(waveLabel, VW-30, 56);
    } else {
      ctx.fillText('全部通关！', VW-30, 40);
    }
    ctx.font = '14px "Microsoft YaHei"'; ctx.fillStyle = '#aaa';
    ctx.fillText(`击杀 ${G.totalKills}`, VW-30, 76);
  }
  if(G.combo > 1){
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 48px "Microsoft YaHei"'; ctx.textAlign = 'right';
    ctx.fillText(G.combo, VW-50, 150);
    ctx.font = 'bold 20px "Microsoft YaHei"'; ctx.fillText('连击', VW-50, 180);
  }
  /* 横幅提示 */
  if(G.bannerTimer > 0 && G.bannerText){
    const alpha = Math.min(1, G.bannerTimer * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(VW/2-300, VH*0.22-30, 600, 60);
    const isBoss = G.bannerText.indexOf('BOSS') >= 0;
    ctx.fillStyle = isBoss ? '#ff6a4a' : '#ffe066';
    ctx.font = isBoss ? 'bold 32px "Microsoft YaHei"' : 'bold 26px "Microsoft YaHei"';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(G.bannerText, VW/2, VH*0.22+8);
    ctx.fillText(G.bannerText, VW/2, VH*0.22+8);
    ctx.restore();
  }
  /* ★ 改进1: 绘制BOSS血条 */
  drawBossHealthBar();
}

function drawTexts(){
  ctx.save(); ctx.textAlign = 'center';
  for(const t of G.texts){
    ctx.globalAlpha = clamp((1-t.t/t.dur)*1.6, 0, 1);
    ctx.font = `bold ${t.size}px "Microsoft YaHei"`;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(t.text, t.x, t.y-t.h);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y-t.h);
  }
  ctx.restore();
}

function drawMenu(){
  drawSky(); drawFarScenery(); drawGround();
  ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0,0,VW,VH);
  menuClickRegions = [];
  
  /* ★ 主菜单角色立绘：8 位行者分列两侧 */
  const t = performance.now() * 0.001;
  const charPositions = [
    { x: 112, y: 512, weaponIdx: 0 },
    { x: 214, y: 548, weaponIdx: 1 },
    { x: 316, y: 524, weaponIdx: 2 },
    { x: 108, y: 626, weaponIdx: 3 },
    { x: 214, y: 654, weaponIdx: 4 },
    { x: VW - 112, y: 512, weaponIdx: 5 },
    { x: VW - 214, y: 548, weaponIdx: 6 },
    { x: VW - 316, y: 524, weaponIdx: 7 }
  ];
  
  for(const pos of charPositions){
    const at = CHAR_ATLASES[WEAPONS[pos.weaponIdx] ? WEAPONS[pos.weaponIdx].id : 'sword'];
    /* 完整图集未就绪时用预览图先顶上，标题界面不再空白 */
    if(at && charAtlasDrawable(at)){
      const bodyPx = 150 * (at.bodyWorld / 110);
      const prog = (t * 0.32 + pos.weaponIdx * 0.11) % 1;
      ctx.save();
      ctx.globalAlpha = 0.62;
      drawSpriteFrame(at, 'idle', prog, pos.x, pos.y, pos.x < VW/2 ? 1 : -1, bodyPx);
      ctx.restore();
    }
  }
  
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fe6ff'; ctx.font = 'bold 64px "Microsoft YaHei"';
  ctx.shadowColor = '#9fe6ff';
  ctx.shadowBlur = 20;
  ctx.fillText('无尽侠客', VW/2, 140);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff'; ctx.font = '24px "Microsoft YaHei"';
  ctx.fillText('选择你的职业，开启冒险之旅', VW/2, 180);

  /* 三个功能按钮：单人冒险 / 双人PK / 开始 */
  const btnW = 260, btnH = 60, gap = 24;
  const totalH = btnH*3 + gap*2;
  let by = VH/2 - totalH/2;
  const bx = VW/2 - btnW/2;

  const buttons = [
    { id:'single', label:'侠客之路', desc:'城镇刷图 · 装备成长', color:'#3cb478' },
    { id:'pvp',    label:'练习模式', desc:'本地对战 · 1级平衡', color:'#3c78b4' },
    { id:'start',  label:'开始',     desc:'新的冒险旅程',         color:'#b4783c' }
  ];

  const pulse = 0.8+Math.sin(performance.now()*0.004)*0.2;

  for(let i=0;i<buttons.length;i++){
    const b = buttons[i];
    const sel = (menuSelection === i);
    const y = by + i*(btnH+gap);

    ctx.fillStyle = sel ? b.color : 'rgba(40,40,60,0.7)';
    ctx.beginPath(); ctx.roundRect(bx, y, btnW, btnH, 12); ctx.fill();
    ctx.strokeStyle = sel ? '#fff' : 'rgba(120,120,140,0.5)';
    ctx.lineWidth = sel ? 3 : 1.5;
    ctx.stroke();

    ctx.fillStyle = '#fff'; ctx.font = 'bold 26px "Microsoft YaHei"';
    ctx.fillText(b.label, VW/2, y + 30);
    ctx.fillStyle = sel ? 'rgba(255,255,255,0.85)' : '#888';
    ctx.font = '13px "Microsoft YaHei"';
    ctx.fillText(b.desc, VW/2, y + 50);

    menuClickRegions.push({id:b.id, x:bx, y:y, w:btnW, h:btnH});
  }

  ctx.fillStyle = '#666'; ctx.font = '16px "Microsoft YaHei"';
  ctx.fillText('W/S选择 · 回车确认', VW/2, VH-40);
}
/* ★★v107 练习模式选角：左右两屏各自独立滚动、独立确认。
   - 每屏 2 列 × 12 行共 24 职业，列表区 y148~566；
   - 确认按钮 y622~682，与列表底边留 56px 实体空隙，且先于卡片注册命中区；
   - 两侧都 ready 才进入对战；任一侧改选会自动取消该侧确认。 */
function drawPvpSelect(){
  refreshPanelViewport();
  drawSky(); drawFarScenery(); drawGround();
  ctx.fillStyle = 'rgba(0,0,0,0.88)'; ctx.fillRect(0,0,VW,VH);
  pvpSelectClickRegions = [];
  /* 返回按钮先注册，位于左上角标题带内，不与任何卡片/确认键重叠 */
  const backBtn = {id:'back', x:16, y:18, w:(typeof window!=='undefined' && window.innerWidth<600)?64:96, h:30};
  pvpSelectClickRegions.push(backBtn);

  const sideW = VW/2;
  /* ★移动端适配：窄屏竖屏每栏单列、卡片按栏宽自适应，按钮宽度不超过栏宽并留出底部安全距；桌面端保持原双列不动 */
  const _isMP = (typeof window !== 'undefined' && (!!window.IS_MOBILE_BROWSER || window.innerWidth < 600));
  const COLS = (_isMP && VW < 560) ? 1 : 2;
  const _narrow = (COLS === 1);
  const cardW = Math.min(284, Math.floor((sideW-56)/COLS));
  const cardH = _isMP ? 96 : 100;
  const gapX = 12, gapY = 8;
  const totalW = cardW*COLS + gapX;
  const viewTop = 148, viewBottom = 566, viewH = viewBottom-viewTop;
  const rows = Math.ceil(CHARACTERS.length/COLS);
  const contentH = rows*(cardH+gapY) - gapY;
  const btnW = Math.min(260, Math.floor(sideW-36)), btnH = _isMP ? 56 : 60;
  const btnY = VH - btnH - (_isMP ? 30 : 18);
  const theme = [
    {main:'#ffd166', soft:'rgba(255,209,102,', name:'玩家 1', keys:'WASD 移动 · 空格确认'},
    {main:'#7ed6ff', soft:'rgba(126,214,255,', name:'玩家 2', keys:'方向键移动 · 回车确认'}
  ];
  const chOf = wid => CHARACTERS.find(c=>c.weaponIdx===wid) || CHARACTERS[wid] || CHARACTERS[0];

  /* 中缝分隔线 + VS 徽标 */
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(sideW-2,0,4,VH);
  ctx.fillStyle = theme[0].main; ctx.fillRect(sideW-2,0,2,88);
  ctx.fillStyle = theme[1].main; ctx.fillRect(sideW,0,2,88);
  ctx.fillStyle = 'rgba(9,14,24,0.95)';
  ctx.beginPath(); ctx.arc(sideW,44,26,0,TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 17px "Microsoft YaHei"';
  ctx.fillText('VS', sideW, 51);

  for(let side=0; side<2; side++){
    const x0 = side*sideW, cx = x0+sideW/2, th = theme[side], ready = !!pvpReady[side];
    /* 顶部信息带 */
    ctx.fillStyle = 'rgba(8,12,20,0.84)'; ctx.fillRect(x0,0,sideW,88);
    ctx.textAlign = 'center';
    ctx.fillStyle = th.main; ctx.font = 'bold 27px "Microsoft YaHei"';
    ctx.fillText(th.name+' · 选择你的侠客', cx, 38);
    ctx.fillStyle = '#94a8ba'; ctx.font = '12px "Microsoft YaHei"';
    ctx.fillText(th.keys+'　·　滚轮/拖拽浏览 '+CHARACTERS.length+' 位侠客', cx, 62);
    if(ready){
      ctx.fillStyle = 'rgba(52,196,124,0.22)';
      ctx.beginPath(); ctx.roundRect(cx-46,68,92,18,4); ctx.fill();
      ctx.fillStyle = '#7ce8ac'; ctx.font = 'bold 11px "Microsoft YaHei"';
      ctx.fillText('已确认', cx, 81);
    }
    /* 当前选择摘要 */
    const cur = chOf(pvpSelect[side]), cw = WEAPONS[cur.weaponIdx], cb = PVP_BALANCE[cw.id];
    ctx.fillStyle = 'rgba(10,16,26,0.7)'; ctx.fillRect(x0+18,96,sideW-36,42);
    ctx.strokeStyle = th.soft+'0.45)'; ctx.lineWidth = 1;
    ctx.strokeRect(x0+18,96,sideW-36,42);
    ctx.fillStyle = cur.color; ctx.font = 'bold 16px "Microsoft YaHei"';
    ctx.fillText('当前：'+cur.name+' · '+cw.name, cx, 115);
    ctx.fillStyle = '#9fb4c6'; ctx.font = '11px "Microsoft YaHei"';
    ctx.fillText('生命 '+(cb.hp + (typeof PVP_EXTRA_HP !== 'undefined' ? PVP_EXTRA_HP : 0))+'　攻击 '+cb.atk+'　速度 '+cb.spd, cx, 132);

    /* ★确认按钮【先注册命中区】：与卡片区域相隔 56px，绝不互相覆盖 */
    const bx = x0 + (sideW-btnW)/2;
    pvpSelectClickRegions.push({id: side===0?'ready0':'ready1', x:bx, y:btnY, w:btnW, h:btnH});

    /* 独立列表区 */
    const startX = x0 + (sideW-totalW)/2;
    pvpSelScrollMax[side] = Math.max(0, contentH-viewH);
    pvpSelScroll[side] = clamp(pvpSelScroll[side], 0, pvpSelScrollMax[side]);
    const scroll = pvpSelScroll[side];
    pvpSelRegion[side] = {x:startX, y:viewTop, w:totalW, h:viewH};
    ctx.fillStyle = 'rgba(6,10,16,0.62)';
    ctx.beginPath(); ctx.roundRect(startX-8, viewTop-6, totalW+16, viewH+12, 12); ctx.fill();
    ctx.strokeStyle = th.soft+'0.38)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(startX-8, viewTop-6, totalW+16, viewH+12, 12); ctx.stroke();

    ctx.save();
    ctx.beginPath(); ctx.rect(startX-2, viewTop, totalW+4, viewH); ctx.clip();
    for(let i=0;i<CHARACTERS.length;i++){
      const ch = CHARACTERS[i], w = WEAPONS[ch.weaponIdx], b = PVP_BALANCE[w.id];
      const col = i%COLS, row = Math.floor(i/COLS);
      const sx = startX+col*(cardW+gapX), sy = viewTop+row*(cardH+gapY)-scroll;
      if(sy>viewBottom || sy+cardH<viewTop) continue;
      const sel = pvpSelect[side]===ch.weaponIdx;
      if(sel){ ctx.shadowColor = ch.color; ctx.shadowBlur = 14; }
      ctx.fillStyle = sel ? 'rgba(46,92,150,0.70)' : 'rgba(18,22,32,0.78)';
      ctx.beginPath(); ctx.roundRect(sx,sy,cardW,cardH,9); ctx.fill();
      ctx.strokeStyle = sel ? ch.color : 'rgba(95,112,138,0.45)';
      ctx.lineWidth = sel ? 2.8 : 1.1;
      ctx.beginPath(); ctx.roundRect(sx,sy,cardW,cardH,9); ctx.stroke();
      ctx.shadowBlur = 0;

      /* 左侧立绘 */
      const at = CHAR_ATLASES[w.id];
      let drawn = false;
      const _figX = _narrow ? sx+34 : sx+56;
      const _figSize = _narrow ? 48 : 66;
      if(at && charAtlasDrawable(at)){
        const _t = G ? G.t : performance.now()*0.001;
        drawn = drawCharCardSprite(ch.weaponIdx, _figX, sy+82, _figSize, _t*0.30+i*0.05);
      }
      if(!drawn && typeof drawCharPreview === 'function'){
        ctx.save(); ctx.translate(_figX,sy+80); ctx.scale(_narrow?0.42:0.52, _narrow?0.42:0.52);
        drawCharPreview(ch,w); ctx.restore();
      }
      /* 右侧文字 */
      const _txtX = _narrow ? sx+66 : sx+100;
      ctx.textAlign = 'left';
      if(sel){
        ctx.fillStyle = ch.color;
        ctx.beginPath(); ctx.roundRect(sx+cardW-52, sy+7, 44, 17, 4); ctx.fill();
        ctx.fillStyle = '#0b1018'; ctx.font = 'bold 10px "Microsoft YaHei"';
        ctx.textAlign = 'center'; ctx.fillText('已选择', sx+cardW-30, sy+20);
        ctx.textAlign = 'left';
      }
      ctx.fillStyle = ch.color; ctx.font = (_narrow?'bold 14px':'bold 16px') + ' "Microsoft YaHei"';
      ctx.fillText(ch.name, _txtX, sy+30);
      ctx.fillStyle = '#b8c6d4'; ctx.font = '10px "Microsoft YaHei"';
      ctx.fillText(w.name+' · '+(b?b.desc:'均衡'), _txtX, sy+49);
      ctx.fillStyle = '#8fa6b8'; ctx.font = '9px "Microsoft YaHei"';
      ctx.fillText('生命 '+(b?(b.hp + (typeof PVP_EXTRA_HP !== 'undefined' ? PVP_EXTRA_HP : 0)):'-')+'　攻击 '+(b?b.atk:'-')+'　速度 '+(b?b.spd:'-'), _txtX, sy+66);
      for(let k=0;k<6;k++){
        ctx.fillStyle = k<2 ? ch.color : hexA(ch.color,0.35);
        ctx.beginPath(); ctx.arc((_narrow?sx+62:sx+104)+k*(_narrow?9:14), sy+84, 3.2, 0, TAU); ctx.fill();
      }
      /* 卡片命中区严格裁剪在列表可视区内 */
      const cy0 = Math.max(sy,viewTop), cy1 = Math.min(sy+cardH,viewBottom);
      if(cy1>cy0) pvpSelectClickRegions.push({id:'weapon', side:side, index:ch.weaponIdx,
        x:sx, y:cy0, w:cardW, h:cy1-cy0});
    }
    ctx.restore();
    /* 已确认侧列表压暗，但仍可点卡片改选（会自动取消确认） */
    if(ready){
      ctx.fillStyle = 'rgba(4,8,14,0.42)'; ctx.fillRect(startX-2,viewTop,totalW+4,viewH);
    }
    pvpSelBarRegion[side] = drawSelScrollBar(startX+totalW+10, viewTop, viewH, contentH, scroll, pvpSelScrollMax[side]);

    /* 确认按钮实体绘制（几何与命中区完全一致） */
    const pulse = 0.82+Math.sin(performance.now()*0.004)*0.18;
    const g = ctx.createLinearGradient(bx,btnY,bx,btnY+btnH);
    if(ready){
      g.addColorStop(0,'rgba(72,214,142,'+(0.62*pulse+0.24)+')');
      g.addColorStop(1,'rgba(24,112,80,'+(0.62*pulse+0.24)+')');
    } else {
      g.addColorStop(0, th.soft+(0.55*pulse+0.25)+')');
      g.addColorStop(1, th.soft+(0.22*pulse+0.12)+')');
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(bx,btnY,btnW,btnH,12); ctx.fill();
    ctx.strokeStyle = ready ? 'rgba(184,255,216,0.95)' : th.soft+'0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(bx,btnY,btnW,btnH,12); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff'; ctx.font = (_isMP?'bold 20px':'bold 23px') + ' "Microsoft YaHei"';
    ctx.fillText(ready ? '✓ 已确认 · 点击取消' : '确认选择', cx, btnY+btnH/2+8);
    ctx.fillStyle = ready ? '#7ce8ac' : '#8498a8'; ctx.font = '12px "Microsoft YaHei"';
    const both = pvpReady[0] && pvpReady[1];
    ctx.fillText(both ? '双方已确认，正在进入对战…' : (ready ? '等待对手确认' : '确认后仍可改选'), cx, _isMP ? btnY+btnH+18 : 700);
  }
  /* 返回按钮实体（几何与命中区一致） */
  ctx.fillStyle = 'rgba(20,28,40,0.92)';
  ctx.beginPath(); ctx.roundRect(backBtn.x,backBtn.y,backBtn.w,backBtn.h,7); ctx.fill();
  ctx.strokeStyle = 'rgba(160,185,210,0.55)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(backBtn.x,backBtn.y,backBtn.w,backBtn.h,7); ctx.stroke();
  ctx.fillStyle = '#cfe0ee'; ctx.font = '13px "Microsoft YaHei"'; ctx.textAlign = 'center';
  ctx.fillText('← 返回菜单', backBtn.x+backBtn.w/2, backBtn.y+20);
}

function drawCharSelect(){
  refreshPanelViewport();
  const selBg = (typeof getReadyBg === 'function') ? getReadyBg('charSelect') : null;
  if(selBg){
    /* 实景山门云海铺底；卡片与立绘仍在其上层，背景不遮挡角色 */
    ctx.drawImage(selBg, 0, 0, VW, VH);
  } else {
    drawSky(); drawFarScenery(); drawGround();
  }
  /* 上下渐变压暗：顶部保标题可读，底部保卡片立绘对比（替代原来 0.86 纯黑遮罩） */
  const sg = ctx.createLinearGradient(0, 0, 0, VH);
  sg.addColorStop(0, 'rgba(10,14,22,0.50)');
  sg.addColorStop(0.45, 'rgba(9,12,19,0.62)');
  sg.addColorStop(1, 'rgba(7,10,16,0.76)');
  ctx.fillStyle = sg; ctx.fillRect(0,0,VW,VH);
  charSelectClickRegions = [];
  
  const isPvp = charSelectState.phase === 'pvp';
  const step = charSelectState.step;
  const title = isPvp ? (step===0 ? '玩家1 选择角色' : '玩家2 选择角色') : '选择角色';
  
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd166'; ctx.font = 'bold 34px "Microsoft YaHei"';
  ctx.fillText(title, VW/2, 52);
  /* ★ v160：标题下金色装饰分隔线，两侧渐隐 */
  const tg = ctx.createLinearGradient(VW/2-150, 0, VW/2+150, 0);
  tg.addColorStop(0, 'rgba(255,209,102,0)');
  tg.addColorStop(0.5, 'rgba(255,209,102,0.7)');
  tg.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = tg; ctx.fillRect(VW/2-150, 62, 300, 1);
  ctx.fillStyle = '#7f93a8'; ctx.font = '13px "Microsoft YaHei"';
  ctx.fillText(CHARACTERS.length + ' 位行者 · 滚轮或上下拖拽滑动查看更多', VW/2, 78);

  if(isPvp && step===1){
    ctx.fillStyle = '#aaa'; ctx.font = '14px "Microsoft YaHei"';
    ctx.fillText(`玩家1已选择：${CHARACTERS[charSelectState.selections[0]].name}`, VW/2, 92);
  }

  /* ★v88 每行4角色 + 上下滑动：可视区外裁剪，滚动查看 */
  /* ★移动端适配：窄屏竖屏改为 2 列并按视口宽自适应卡片尺寸，桌面端保持原 4 列原尺寸不动 */
  const _isMobile = (typeof window !== 'undefined' && (!!window.IS_MOBILE_BROWSER || window.innerWidth < 600));
  let COLS, cardW, cardH;
  const gapX = 16, gapY = 10;
  if(_isMobile){
    COLS = (VW < 560) ? 2 : 4;
    cardW = Math.max(120, Math.floor((VW - 24 - gapX*(COLS-1)) / COLS));
    cardW = Math.min(cardW, 236);
    cardH = cardW > 150 ? 178 : 168;
  } else {
    COLS = 4; cardW = 236; cardH = 178;
  }
  const totalW = cardW * COLS + gapX * (COLS - 1);
  const startX = VW/2 - totalW/2;
  const viewTop = (isPvp && step===1) ? 100 : 84, viewBottom = 636, viewH = viewBottom-viewTop;
  const rows = Math.ceil(CHARACTERS.length/COLS);
  const contentH = rows*(cardH+gapY) - gapY;
  charSelScrollMax = Math.max(0, contentH - viewH);
  charSelScroll = clamp(charSelScroll, 0, charSelScrollMax);
  charSelRegion = { x:startX, y:viewTop, w:totalW, h:viewH };

  /* ★★v110 确认按钮命中区【先于卡片注册】：即使将来按钮与卡片区域有交集，也优先命中确认，
     从根上杜绝「点确认却选了后面卡片」。几何与下方绘制完全一致（左下角 x24/y VH-66）。 */
  const _btnW = _isMobile ? 156 : 124, _btnH = _isMobile ? 44 : 42;
  const _btnX = _isMobile ? Math.round(VW/2 - _btnW/2) : 16;
  const _btnY = VH - _btnH - (_isMobile ? 30 : 24);
  charSelectClickRegions.push({id:'confirm', x:_btnX, y:_btnY, w:_btnW, h:_btnH});

  ctx.save();
  ctx.beginPath(); ctx.rect(startX-2, viewTop, totalW+4, viewH); ctx.clip();
  for(let i=0;i<CHARACTERS.length;i++){
    const char = CHARACTERS[i];
    const weapon = WEAPONS[char.weaponIdx];
    const col = i % COLS, row = Math.floor(i / COLS);
    const cx = startX + col * (cardW + gapX);
    const cy = viewTop + row * (cardH + gapY) - charSelScroll;
    if(cy > viewBottom || cy+cardH < viewTop) continue;   /* 可视区外不绘制、不可点 */
    const sel = charSelectState.selections[step] === i;
    
    /* ★ v160：卡片玻璃质感竖向渐变 + 顶部角色色细条 */
    const cardBg = ctx.createLinearGradient(cx, cy, cx, cy+cardH);
    if(sel){
      cardBg.addColorStop(0, hexA(char.color, 0.30));
      cardBg.addColorStop(1, 'rgba(16,22,34,0.80)');
    } else {
      cardBg.addColorStop(0, 'rgba(26,31,44,0.72)');
      cardBg.addColorStop(1, 'rgba(14,17,26,0.78)');
    }
    ctx.fillStyle = cardBg;
    ctx.beginPath(); ctx.roundRect(cx, cy, cardW, cardH, 10); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.roundRect(cx, cy, cardW, cardH, 10); ctx.clip();
    ctx.fillStyle = sel ? char.color : hexA(char.color, 0.5);
    ctx.fillRect(cx, cy, cardW, 4);
    ctx.restore();
    ctx.strokeStyle = sel ? char.color : 'rgba(120,140,160,0.35)';
    ctx.lineWidth = sel ? 2.4 : 1.3;
    ctx.beginPath(); ctx.roundRect(cx+0.5, cy+0.5, cardW-1, cardH-1, 10); ctx.stroke();
    if(sel){
      ctx.save();
      ctx.shadowColor = char.color; ctx.shadowBlur = 16;
      ctx.strokeStyle = hexA(char.color, 0.8); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(cx-2, cy-2, cardW+4, cardH+4, 11); ctx.stroke();
      ctx.restore();
    }
    
    /* 立绘区 */
    const previewX = cx + cardW/2;
    const feetY = cy + 90;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(cx+1, cy+1, cardW-2, 96, 9); ctx.clip();
    const glow = ctx.createRadialGradient(previewX, feetY-52, 5, previewX, feetY-52, 96);
    glow.addColorStop(0, hexA(char.color, sel ? 0.26 : 0.12));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(cx, cy, cardW, 100);
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath(); ctx.ellipse(previewX, feetY+3, 44, 8, 0, 0, TAU); ctx.fill();
    ctx.restore();
    
    const at = CHAR_ATLASES[weapon.id];
    const bodyPx = 92 * ((at ? at.bodyWorld : 110) / 110);
    let drawn = false;
    if(at && charAtlasDrawable(at)){
      const _selT = G ? G.t : performance.now()*0.001;
      drawn = drawCharCardSprite(char.weaponIdx, previewX, feetY, bodyPx, (_selT * 0.34 + i * 0.07));
    }
    if(!drawn){
      ctx.save();
      ctx.translate(previewX, cy + 46); ctx.scale(0.82, 0.82);
      drawCharPreview(char, weapon);
      ctx.restore();
    }
    
    /* 名称 */
    ctx.textAlign = 'center';
    ctx.fillStyle = char.color; ctx.font = 'bold 18px "Microsoft YaHei"';
    ctx.fillText(char.name, cx+cardW/2, cy+114);
    ctx.fillStyle = '#b8c6d4'; ctx.font = '10px "Microsoft YaHei"';
    ctx.fillText(char.title + ' · ' + weapon.name, cx+cardW/2, cy+130);
    ctx.fillStyle = '#8398aa'; ctx.font = '9px "Microsoft YaHei"';
    ctx.fillText(char.desc, cx+cardW/2, cy+144);
    
    /* 四维条 2×2：★v108 练习模式显示 PVP_BALANCE 实战数值，避免卡片还是旧血量 */
    const pv = (isPvp && PVP_BALANCE[weapon.id]) ? PVP_BALANCE[weapon.id] : null;
    const stats = pv ? [
      ['生命', (pv.hp + (typeof PVP_EXTRA_HP !== 'undefined' ? PVP_EXTRA_HP : 0))/10000, '#2ee6a8'],
      ['内力', pv.mp/300, '#c96bff'],
      ['攻击', pv.atk/50, '#ff6a4a'],
      ['速度', pv.spd/400, '#ffd96a']
    ] : [
      ['生命', char.hp/175, '#2ee6a8'],
      ['内力', char.mp/110, '#c96bff'],
      ['攻击', char.atk/16, '#ff6a4a'],
      ['速度', char.spd/300, '#ffd96a']
    ];
    const colW = (cardW - 20) / 2, barW = colW - 30;
    for(let si=0; si<4; si++){
      const [label, ratio, color] = stats[si];
      const gx = cx + 10 + (si % 2) * colW;
      const gy = cy + 154 + Math.floor(si / 2) * 12;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9fb3c4'; ctx.font = '9px "Microsoft YaHei"';
      ctx.fillText(label, gx, gy + 7);
      /* ★ v160：圆角槽 + 圆角填充条 */
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.roundRect(gx + 22, gy + 1, barW, 5, 2.5); ctx.fill();
      const grd = ctx.createLinearGradient(gx + 22, 0, gx + 22 + barW, 0);
      grd.addColorStop(0, color); grd.addColorStop(1, 'rgba(255,255,255,0.85)');
      const fw = barW * clamp(ratio, 0, 1);
      if(fw > 1){
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.roundRect(gx + 22, gy + 1, fw, 5, 2.5); ctx.fill();
      }
    }
    
    charSelectClickRegions.push({id:'char', index:i, x:cx, y:cy, w:cardW, h:cardH});
  }
  ctx.restore();
  /* 滚动条（右侧）+ 拖拽区 */
  charSelBarRegion = drawSelScrollBar(startX+totalW+10, viewTop, viewH, contentH, charSelScroll, charSelScrollMax);
  
  /* ★★v110 确认按钮移到【左下角空白栏】并缩小：卡片从 x≈146 起、y≤636，
     左下角 x<146 无卡片，点确认绝不会穿透误选后面卡片。
     命中区已在卡片循环前注册（见 _btnX/_btnY），这里只绘制，不再重复 push。 */
  const btnW = _btnW, btnH = _btnH, btnX = _btnX, btnY = _btnY;
  ctx.textAlign = 'center';
  const pulse = 0.8+Math.sin(performance.now()*0.004)*0.2;
  ctx.fillStyle = `rgba(60,180,120,${0.5*pulse})`;
  ctx.beginPath(); ctx.roundRect(btnX, btnY, btnW, btnH, 9); ctx.fill();
  ctx.strokeStyle = `rgba(100,255,150,${0.6*pulse})`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(btnX, btnY, btnW, btnH, 9); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 17px "Microsoft YaHei"';
  const btnText = isPvp ? (step===0 ? '确认·玩家2' : '开始对战！') : '开始闯关！';
  ctx.fillText(btnText, btnX+btnW/2, btnY+btnH/2+6);
  
  /* 返回按钮 */
  const backBtnX = _isMobile ? 16 : 24, backBtnY = 16;
  const backBtnW = _isMobile ? 64 : 92, backBtnH = _isMobile ? 30 : 34;
  ctx.fillStyle = 'rgba(100,100,120,0.5)';
  ctx.beginPath(); ctx.roundRect(backBtnX, backBtnY, backBtnW, backBtnH, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = (_isMobile ? 'bold 13px' : 'bold 16px') + ' "Microsoft YaHei"';
  ctx.fillText('返回', backBtnX+backBtnW/2, backBtnY+backBtnH/2+5);
  charSelectClickRegions.push({id:'back', x:backBtnX, y:backBtnY, w:backBtnW, h:backBtnH});
}

