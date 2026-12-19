/* ===== 技能函数 ===== */
/* ★ 技能目标：wantRef=true 时返回目标「对象引用」而不是坐标快照，
   这样技能在延迟回调里能读到目标的实时位置（智能追踪的基础） */
function getSkillTarget(p, wantRef){
  if(!p.isPlayer){
    const t = G.player;
    if(t && !t.dead) return wantRef ? t : {x:t.x, y:t.y};
    return null;
  }
  if(G.isPvp){
    const o = p===G.player?G.player2:G.player;
    /* ★ v55：隐身中的影刃不可被锁定为技能目标 */
    if(o && !o.dead && !(o.stealthT > 0)) return wantRef ? o : {x:o.x, y:o.y};
    return null;
  }
  /* 单人模式：锁定最近存活敌人（不限制方向） */
  let tgt=null, best=1e9;
  for(const e of G.enemies){
    if(!e.alive) continue;
    const dx = e.x-p.x, dy = e.y-p.y;
    const d = dx*dx + dy*dy*4; /* Y轴距离加权 */
    if(d<best){ best=d; tgt=e; }
  }
  if(!tgt) return null;
  return wantRef ? tgt : {x:tgt.x, y:tgt.y};
}
/* 目标是否还活着（敌人用 alive，玩家用 dead） */
function skAlive(r){
  if(!r) return false;
  if(r.alive !== undefined && r.alive === false) return false;
  if(r.dead) return false;
  if(typeof r.hp === 'number' && r.hp <= 0) return false;
  return true;
}
/* ★v68 PK回血统一折扣：PK里回血按此系数缩放，避免治疗职业互吸血打不死。
   单人/组队不受影响。要调PK治疗强度只改这一个常量。 */
const PVP_HEAL_SCALE = 0.5;
/* ★v77 回血硬上限：PK 中任意单个回血技能，实际回血不超过最大生命的 10%。
   与 PVP_HEAL_SCALE 双重约束，取两者较小值，杜绝治疗职业一口奶满。 */
const PVP_HEAL_CAP_PCT = 0.10;
function pvpHeal(p, amount){
  let a = (G && G.isPvp) ? Math.round((amount||0) * PVP_HEAL_SCALE) : (amount||0);
  /* ★★v128 炼药师特色代价：练习模式中所有治疗再乘以0.5，即只有旧回血能力的一半。 */
  if(G && G.isPvp && p){
    const w = WEAPONS[p.weaponIdx];
    const prof = w && ROLE_STATUS_PROFILE[w.id];
    if(prof && prof.pvpHealMul) a = Math.round(a * prof.pvpHealMul);
  }
  if(G && G.isPvp && p && p.maxHp) a = Math.min(a, Math.floor(p.maxHp * PVP_HEAL_CAP_PCT));
  /* ★ v138 铜臭蚀本：半禁疗，目标受治疗量降低 */
  if(p && p.healCutUntil && (G.t||0) < p.healCutUntil) a = Math.round(a * (1 - (p.healCut||0.6)));
  if(a <= 0) return 0;
  p.hp = Math.min(p.maxHp, p.hp + a);
  return a;
}

function castSwordQi(){
  /* 剑开天门：锁定目标位置，天空裂开，飞剑攻击目标 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const atkVal = skillAtkVal(p);
  
  /* ★ 智能锁定目标：活坐标，施法全程跟随敌人移动 */
  const tgt = skAim(p, 200);
  /* 裂痕位置：目标上方（实时跟随，敌人跑到哪就劈到哪） */
  const crackX = () => tgt.x;
  const crackY = () => tgt.y - 200;
  
  spawnText(p.x, p.y, 200, '剑 开 天 门', '#9fe6ff', 38);
  p.action = {type:'swordCharge', dur:0.5, t:0};
  
  /* 第一阶段：天空震颤，裂痕预兆（只留少量尘屑，不再满天光点） */
  for(let i=0;i<6;i++){
    setTimeout(()=>{
      if(!G || gameState!=='playing') return;
      const cx = crackX() + rand(-40, 40);
      const cy = crackY() + rand(-20, 20);
      spawnParticles(cx, cy, 2, {color:'#7f9aa8', angle:rand(0, TAU), spread:0.5, spMin:40, spMax:120, lifeMin:0.2, lifeMax:0.4, sizeMin:2, sizeMax:4, grav:-60});
      if(i === 3) addEffect('hitRing', cx, cy, 0.3, {color:'#8fc6dd', r:16});
    }, i*55);
  }
  
  /* 第二阶段：天空裂开 */
  setTimeout(()=>{
    if(!G || gameState!=='playing') return;
    playSound('thunder');
    
    /* 天空裂痕 */
    addEffect('skyCrack', crackX(), crackY(), 1.5, {width:180, color:'#9fe6ff'});
    addEffect('skyCrack', crackX()-30, crackY()+20, 1.2, {width:120, color:'#d0f0ff'});
    addEffect('skyCrack', crackX()+30, crackY()-20, 1.2, {width:120, color:'#d0f0ff'});
    
    /* 裂痕粒子（原来 80 颗发光点，现在只留少量碎石尘屑） */
    for(let i=0;i<8;i++){
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        const cx = crackX() + rand(-60, 60);
        const cy = crackY() + rand(-30, 30);
        spawnParticles(cx, cy, 2, {color:i%2===0?'#8fb8c8':'#c8d6dc', angle:Math.PI/2, spread:0.8, spMin:60, spMax:150, lifeMin:0.3, lifeMax:0.55, sizeMin:2, sizeMax:5, grav:320});
      }, i*45);
    }
    
    /* 第三阶段：剑从手中飞出 */
    setTimeout(()=>{
      if(!G || gameState!=='playing') return;
      playSound('swordSwing');
      if(p.action && p.action.type==='swordCharge') p.action = null;
      
      /* ★v76 引子剑改由 fxSprite 光球承担：删掉原 flyingSword 斜向引子剑。
         旧版从手飞向"天空裂痕"的斜剑(剑尖朝右上)与 v76 敌处显化的横向飞剑(剑尖朝右)
         同时出现、方向打架，是画面违和的主因。光球引路 → 天门裂痕 → 敌身横向剑显化，
         一条动线，意象统一。 */
      
      /* 第四阶段：剑到达裂痕后炸裂攻击 */
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        playSound('explosion');
        
        /* 剑在裂痕处炸裂 */
        addEffect('explosion', crackX(), crackY(), 0.8, {r:200, color:'#9fe6ff'});
        addEffect('explosion', crackX(), crackY(), 0.6, {r:150, color:'#fff'});
        
        /* 剑气从天空劈落攻击目标 */
        meleeAoe(p, tgt.x, tgt.y, 250, atkVal*25.0, {kb:350, launch:true});
        
        /* 多道剑气从天而降：16 把实体飞剑（原来 8 道，单把伤害减半，总量不变） */
        for(let i=0;i<16;i++){
          setTimeout(()=>{
            if(!G || gameState!=='playing') return;
            const angle = (i/16)*TAU;
            const dist = rand(80, 200);
            const sx = tgt.x + Math.cos(angle)*dist;
            const sy = tgt.y - 320;
            const ex = tgt.x + Math.cos(angle)*dist*0.3;
            const ey = tgt.y;
            
            /* 剑气投射物：真实剑模型飞行 */
            const dx = ex-sx, dy = ey-sy;
            const speed = 1250;
            const flightTime = Math.hypot(dx, dy)/speed;
            G.projectiles.push({ kind:'realSword', x:sx, y:sy, h:60, vx:(dx/Math.hypot(dx,dy))*speed, vy:(dy/Math.hypot(dx,dy))*speed, life:flightTime+0.1, w:80, hh:50, dmg:atkVal*2.5, pierce:1, hitSet:new Set(), color:'#9fe6ff', facing:Math.sign(dx)||1, rot:Math.atan2(dy, dx), owner:p });
            
            /* 剑身后只留一丝气流，不再拖一长串光点 */
            spawnParticles(sx, sy, 2, {color:'#8fb8c8', angle:Math.atan2(dy, dx), spread:0.3, spMin:60, spMax:160, lifeMin:0.15, lifeMax:0.3, sizeMin:2, sizeMax:4, grav:0});
          }, i*32);
        }
        
        /* 落地冲击：只留 5 处土石翻起（原来 12 处光爆 + 200 颗碎片） */
        for(let i=0;i<5;i++){
          setTimeout(()=>{
            if(!G || gameState!=='playing') return;
            const a = i*(TAU/5);
            const dist = rand(50, 150);
            const ex = tgt.x + Math.cos(a)*dist;
            const ey = tgt.y + Math.sin(a)*dist*0.3;
            addEffect('explosion', ex, ey, 0.45, {r:48, color:'#8fb8c8'});
            addEffect('groundCrack', tgt.x, tgt.y, 1.0, {delay:i*0.04, angle:a, color:'#9fe6ff'});
            spawnParticles(ex, ey, 2, {color:i%2===0?'#a8c4d0':'#8fa8b4', angle:-Math.PI/2, spread:1.0, spMin:80, spMax:220, lifeMin:0.3, lifeMax:0.6, sizeMin:2, sizeMax:5, grav:520});
          }, i*55);
        }
        
        /* 碎石飞溅：8 处，每处 2 颗（原来 50 处 × 4 颗） */
        for(let i=0;i<8;i++){
          const a = rand(0, TAU);
          const spd = rand(150, 420);
          setTimeout(()=>{
            if(!G || gameState!=='playing') return;
            spawnParticles(tgt.x+rand(-30,30), tgt.y-20+rand(-30,30), 2, {color:i%2===0?'#b6c8d0':'#8fa8b4', angle:a, spread:1.2, spMin:spd*0.4, spMax:spd, lifeMin:0.4, lifeMax:0.85, sizeMin:2, sizeMax:6, grav:620});
          }, i*22);
        }
        
        /* 冲击波：只留两圈 */
        for(let r=0;r<2;r++){
          setTimeout(()=>{
            if(!G || gameState!=='playing') return;
            addEffect('hitRing', tgt.x, tgt.y-20, 0.45, {color:'#8fc6dd', r:60+r*50});
          }, r*70);
        }
        
        G.shake = Math.max(G.shake, 30); G.flash = 0.22; G.hitFlashColor = '#bcd8e4'; fxHitstop(0.18);
      }, 600);
    }, 400);
  }, 400);
}
function castSwordSky(){
  /* 剑二十三：二十三柄幽灵剑影从虚空中凝聚，环绕飞舞后齐射目标 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const atkVal = skillAtkVal(p);
  const tgt = skAim(p, 240);            /* 活坐标：全程跟随 */
  const lx = () => tgt.x, ly = () => tgt.y;
  spawnText(p.x, p.y, 200, '剑 二 十 三', '#9fe6ff', 42);
  p.action = {type:'swordCharge', dur:1.0, t:0};
  
  /* 虚空凝聚 - 15柄剑影依次出现 */
  const ghostSwords = [];
  for(let i=0;i<15;i++){
    setTimeout(()=>{
      if(!G || gameState!=='playing') return;
      const a = (i/15)*TAU, r = 100+rand(-20,20);
      const sx = p.x+Math.cos(a)*r;
      const sy = p.y-70+Math.sin(a)*r*0.4;
      ghostSwords.push({x:sx, y:sy, angle:a, rot:rand(-0.5,0.5)});
      addEffect('ghostSword', sx, sy, 2.0, {rot:rand(-Math.PI,Math.PI), color:'#9fe6ff', delay:i*0.03});
      spawnParticles(sx, sy, 2, {color:i%2===0?'#8fb8c8':'#b6c8d0', angle:-Math.PI/2, spread:0.8, spMin:40, spMax:110, lifeMin:0.25, lifeMax:0.5, sizeMin:2, sizeMax:5, grav:-90});
      if(i%5===0) playSound('swordSwing');
    }, i*40);
  }
  
  /* 剑影环绕 - 少量气流，不再每圈撒光点 */
  setTimeout(()=>{
    if(!G || gameState!=='playing') return;
    for(let i=0;i<8;i++){
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        const a = (i/23)*TAU + G.t*3;
        const r = 80+Math.sin(G.t*5+i)*20;
        const sx = p.x+Math.cos(a)*r;
        const sy = p.y-70+Math.sin(a)*r*0.4;
        spawnParticles(sx, sy, 1, {color:'#93b6c4', angle:a+Math.PI, spread:0.25, spMin:25, spMax:65, lifeMin:0.18, lifeMax:0.3, sizeMin:2, sizeMax:4, grav:-40});
      }, i*28);
    }
  }, 920);
  
  /* 万剑齐发 - 23柄剑影射向目标 */
  setTimeout(()=>{
    if(!G || gameState!=='playing') return;
    if(p.action && p.action.type==='swordCharge') p.action = null;
    playSound('explosion');
    
    /* 剑二十三：23 把实体剑影齐射（原来 15 把；单把 5.0→3.25，总伤害不变） */
    for(let i=0;i<23;i++){
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        const startA = (i/23)*TAU;
        const startR = 80;
        const sx = p.x+Math.cos(startA)*startR;
        const sy = p.y-70+Math.sin(startA)*startR*0.4;
        const dx = lx()-sx, dy = ly()-sy;
        const dist = Math.hypot(dx, dy);
        const speed = 1250;
        const flightTime = dist/speed;
        
        /* 剑气投射物 */
        G.projectiles.push({ kind:'realSword', x:sx, y:sy, h:65, vx:(dx/dist)*speed, vy:(dy/dist)*speed*0.3, life:flightTime+0.1, w:70, hh:50, dmg:atkVal*3.25, pierce:1, hitSet:new Set(), color:'#9fe6ff', facing:Math.sign(dx)||1, rot:Math.atan2(dy*0.3, dx), owner:p, ghost:true });
        
        /* 尾迹：每把只留 2 颗碎屑 */
        spawnParticles(sx, sy, 2, {color:'#8fb8c8', angle:Math.atan2(dy, dx), spread:0.3, spMin:70, spMax:180, lifeMin:0.15, lifeMax:0.3, sizeMin:2, sizeMax:4, grav:0});
        
        if(i%6===0) playSound('swordSwing');
      }, i*24);
    }
    
    /* 最终爆炸 */
    setTimeout(()=>{
      if(!G || gameState!=='playing') return;
      meleeAoe(p, lx(), ly(), 220, atkVal*25.0, {kb:400, launch:true});
      addEffect('explosion', lx(), ly(), 0.7, {r:180, color:'#8fb8c8'});
      
      /* 剑痕地面：只留 5 道 */
      for(let i=0;i<5;i++){
        setTimeout(()=>{
          if(!G || gameState!=='playing') return;
          const a = (i/5)*TAU;
          const dist = rand(30, 150);
          const ex = lx()+Math.cos(a)*dist;
          const ey = ly()+Math.sin(a)*dist*0.3;
          addEffect('groundCrack', lx(), ly(), 1.2, {delay:i*0.03, angle:a, color:'#9fe6ff'});
        }, i*30);
      }
      
      /* 碎石飞溅：8 处 × 2 颗（原来 80 处 × 5 颗） */
      for(let i=0;i<8;i++){
        const a = rand(0, TAU);
        const spd = rand(150, 500);
        setTimeout(()=>{
          if(!G || gameState!=='playing') return;
          spawnParticles(lx()+rand(-40,40), ly()-20+rand(-40,40), 2, {color:i%2===0?'#b6c8d0':'#8fa8b4', angle:a, spread:1.4, spMin:spd*0.4, spMax:spd, lifeMin:0.4, lifeMax:0.9, sizeMin:2, sizeMax:6, grav:700});
        }, i*22);
      }
      
      /* 冲击波：只留两圈 */
      for(let r=0;r<2;r++){
        setTimeout(()=>{
          if(!G || gameState!=='playing') return;
          addEffect('hitRing', lx(), ly()-20, 0.45, {color:'#8fc6dd', r:60+r*50});
        }, r*70);
      }
      
      G.shake = Math.max(G.shake, 32); G.flash = 0.22; G.hitFlashColor = '#bcd8e4'; fxHitstop(0.2);
      spawnText(lx(), ly(), 150, '二 十 三', '#d0f0ff', 36);
    }, 700);
  }, 1300);
}
function castSwordRain(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const atkVal = skillAtkVal(p);
  if(G.isPvp){ const o = p===G.player?G.player2:G.player; if(o && !o.dead) p.facing = o.x>p.x?1:-1; }
  else if(!p.isPlayer){ const o = G.player; if(o && !o.dead) p.facing = o.x>p.x?1:-1; }
  const tgtR = skAim(p, 250);           /* 活坐标 */
  const cx = () => tgtR.x; const cy = 95;
  const swords = [], count = 24;
  for(let i=0;i<count;i++){
    const layer = i%3, rad = 150+layer*80+rand(-15,15);
    swords.push({ angle:i*(TAU/(count/3)), rad, yOffset:layer*40, state:'orbit', x:cx(), y:cy, rot:0, delay:0.8+i*0.025, target:null, hitSet:new Set(), prevX:cx(), prevY:cy });
  }
  addEffect('swordArray', cx(), cy, 4.0, {swords, cx: cx(), cy, timer:0, owner:p, ownerAtk:atkVal});
  spawnText(p.x, p.y, 200, '万 剑 归 宗', '#9fe6ff', 40);
  addEffect('skyGlow', cx(), cy, 1.5, {color:'#9fe6ff'});
  for(let i=0;i<12;i++){
    setTimeout(()=>{
      if(!G || gameState!=='playing') return;
      const frac = i/12, ex = lerp(p.x,cx(),frac), ey = lerp(p.y-60,cy,frac)-Math.sin(frac*Math.PI)*70;
      spawnParticles(ex, ey, 1, {color:i%2===0?'#a8c4d0':'#8fa8b4', angle:-Math.PI/2, spread:0.4, spMin:25, spMax:80, lifeMin:0.18, lifeMax:0.4, sizeMin:2, sizeMax:4, grav:-90});
    }, i*40);
  }
  G.shake = Math.max(G.shake, 16); G.flash = 0.18; G.hitFlashColor = '#cfe0e8';
}

function castBladeFire(){
  /* 修罗斩：锁定目标，蓄力后挥出巨大血红刀芒 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const atkVal = skillAtkVal(p);
  
  /* ★ 智能锁定目标位置 */
  const tgt = skAim(p, 150);            /* 活坐标 */
  /* 起手甩出实体武器（纯视觉，伤害仍由本技能结算） */
  setTimeout(()=>{ if(G && gameState==='playing') fxWeaponVolley(p, p.x, p.y-60, tgt.x, tgt.y, 'realBlade', 8, {color:'#c96a3a', speed:1200, dmg:atkVal*4}); }, 110);
  const slashX = () => tgt.x, slashY = () => tgt.y;
  spawnText(p.x, p.y, 200, '修 罗 斩', '#ff2244', 40);
  p.action = {type:'bladeCharge', dur:0.5, t:0};
  
  /* 蓄力阶段：修罗之气汇聚 */
  for(let i=0;i<25;i++){
    setTimeout(()=>{
      if(!G || gameState!=='playing') return;
      const a = (i/25)*TAU, r = 70-i*1.5;
      const sx = p.x+p.facing*40+Math.cos(a)*r;
      const sy = p.y-60+Math.sin(a)*r*0.5;
      spawnParticles(sx, sy, 2, {color:i%4===0?'#dbe4e8':i%4===1?'#ff2244':i%4===2?'#cc0033':'#880022', angle:Math.atan2(p.y-60-sy, p.x+p.facing*40-sx), spread:0.4, spMin:60, spMax:180, lifeMin:0.3, lifeMax:0.6, sizeMin:4, sizeMax:9, grav:-80});
      if(i%5===0) addEffect('hitRing', sx, sy, 0.3, {color:'#ff2244', r:15+i});
    }, i*18);
  }
  
  /* 修罗幻影 - 背后浮现修罗虚影（★ 用刀客本体光影，替代几何体） */
  addEffect('asuraAvatar', p.x - p.facing*42, p.y, 0.8, {facing:p.facing, color:'#ff2244', spriteKey:'blade', anim:'skill', ghostH:126});
  
  /* 挥斩阶段：巨大血红刀芒 */
  setTimeout(()=>{
    if(!G || gameState!=='playing') return;
    if(p.action && p.action.type==='bladeCharge') p.action = null;
    playSound('bladeSwing');
    
    /* 主刀芒 - 一道与刀气命中范围等大的弧形斩击（原来叠了三层无意义弧光） */
    addEffect('slashArc', slashX(), slashY(), 0.5, {facing:p.facing, color:'#ff2244', size:1.9, typeStr:'blade'});
    
    /* 投射物 - 血红刀气（★ 改用格斗家刀模型 glowWeapon，避免纯光粒子，浏览器更轻松） */
    G.projectiles.push({ kind:'glowWeapon', weaponType:'blade', x:p.x+p.facing*80, y:p.y, h:50, vx:p.facing*1000, vy:0, life:0.7, w:160, hh:120, dmg:atkVal*10.0, pierce:3, hitSet:new Set(), color:'#ff2244', facing:p.facing, owner:p, trail:true, scale:1.7 });

    /* ★ 血雾改成「血红光爆 + 少量细血丝」，不再是成片大光球 */
    addEffect('lightBloom', p.x + p.facing * 90, p.y - 66, 0.42, {r:150, rays:16, color:'#ff2244'});
    addEffect('lightBloom', p.x + p.facing * 170, p.y - 60, 0.5, {r:110, rays:12, color:'#cc0033'});
    for(let i=0;i<6;i++){
      const angle = p.facing>0?rand(-0.8,0.8):rand(Math.PI-0.8,Math.PI+0.8);
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        spawnParticles(p.x+p.facing*rand(60,190), p.y-rand(20,110), 1, {color:i%2?'#ff2244':'#880022', angle, spread:0.6, spMin:120, spMax:320, lifeMin:0.25, lifeMax:0.5, sizeMin:2, sizeMax:4, grav:300});
      }, i*12);
    }
    
    /* 地面裂痕 - 刀气入地 */
    for(let i=0;i<10;i++){
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        const fx = p.x+p.facing*(100+i*25);
        addEffect('groundCrack', fx, p.y, 1.0, {delay:i*0.03, angle:p.facing>0?0:Math.PI, color:'#ff2244'});
        spawnParticles(fx, p.y-5, 2, {color:'#ff2244', angle:-Math.PI/2, spread:1.2, spMin:50, spMax:150, lifeMin:0.3, lifeMax:0.6, sizeMin:3, sizeMax:7, grav:400});
      }, i*30);
    }
    
    /* 冲击波 */
    for(let r=0;r<4;r++){
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        addEffect('hitRing', slashX(), slashY(), 0.4, {color:r%2===0?'#ff2244':'#ff4466', r:60+r*30});
      }, r*50);
    }
    
    G.shake = Math.max(G.shake, 22); G.flash = 0.22; G.hitFlashColor = '#ff2244'; fxHitstop(0.1);
  }, 500);
}
function castBladeArray(){
  /* 五龙御天刀（重做）：五柄本命刀腾空后依次俯冲劈下
     ★ 有实体刀模型飞出去，就只留刀，不再叠成片光粒子 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const atkVal = skillAtkVal(p);
  const tgt = skAim(p, 220);                 /* 活坐标 */
  const tx = () => clamp(tgt.x, WORLD_L + 50, WORLD_R - 50);
  const ty = () => clamp(tgt.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 200, '五 龙 御 天 刀', '#ff8a4a', 38);
  p.action = {type:'bladeCharge', dur:0.8, t:0};
  /* 起手：刀身一亮（一个光爆，替代原来 30 帧汇聚粒子） */
  addEffect('lightBloom', p.x + p.facing * 52, p.y - 66, 0.35, {r:70, rays:10, color:'#ff8a4a'});

  const N = 5;
  for(let d = 0; d < N; d++){
    skAt(240 + d * 170, ()=>{
      if(!G || gameState !== 'playing') return;
      if(d === 0 && p.action && p.action.type === 'bladeCharge') p.action = null;
      playSound('bladeSwing');
      const isLast = (d === N - 1);
      /* 刀刃从头顶斜上方俯冲劈下（本命刀模型） */
      const sx = p.x + p.facing * (40 + d * 18);
      const sy = p.y - 210 - d * 26;
      const ang = Math.atan2((ty() - 26) - sy, tx() - sx);
      const spd = 1180 + d * 60;
      const dist = Math.max(80, Math.hypot(tx() - sx, (ty() - 26) - sy));
      G.projectiles.push({
        kind:'realBlade', x:sx, y:sy, h:1,
        vx:Math.cos(ang) * spd, vy:Math.sin(ang) * spd,
        life: Math.min(0.75, dist / spd + 0.08),
        w: isLast ? 150 : 105, hh: isLast ? 120 : 78,
        dmg: atkVal * (isLast ? 40 : 14), pierce: isLast ? 3 : 1,
        hitSet:new Set(), rot:ang, scale: isLast ? 2.3 : 1.5,
        color:'#ff8a4a', owner:p
      });
      /* 刀落一线刀痕（只留一道弧，不撒粒子） */
      addEffect('slashArc', tx(), ty(), 0.26, {facing:p.facing, color:'#ff8a4a', size: isLast ? 1.8 : 1.1, typeStr:'blade'});
      if(isLast){
        addEffect('lightBloom', tx(), ty() - 30, 0.55, {r:170, rays:16, color:'#ff8a4a'});
        addEffect('hitRing', tx(), ty(), 0.5, {color:'#ffd08a', r:160});
        meleeAoe(p, tx(), ty(), 160, atkVal * 20, {kb:420, launch:true});
        skShake(18, 0.26, '#ff8a4a');
        fxHitstop(0.07);
      } else {
        skShake(7, 0.03, '#ff8a4a');
      }
    });
  }
}
function castBladeStorm(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const atkVal = skillAtkVal(p);
  const isEnemyCaster = !p.isPlayer;
  p.action = {type:'storm', dur:2.0, t:0};
  addEffect('stormAura', p.x, p.y, 2.0, {follow:p});
  spawnText(p.x, p.y, 200, '血 刃 风 暴', '#ff8a4a', 34);
  const blades = []; for(let i=0;i<8;i++) blades.push({angle:i*(TAU/8), rad:80});
  addEffect('bladeOrbit', p.x, p.y, 1.0, {blades, follow:p});
  for(let i=0;i<20;i++){
    setTimeout(()=>{
      if(!G || gameState!=='playing') return;
      const a = (i/20)*TAU*2, r = 60+i*3;
      spawnParticles(p.x+Math.cos(a)*r, p.y-50+Math.sin(a)*r*0.3, 1, {color:i%3===0?'#ff2200':i%3===1?'#ff6600':'#ffaa00', angle:a+Math.PI/2, spread:0.4, spMin:50, spMax:150, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:6, grav:-100});
    }, i*35);
  }
  setTimeout(()=>{
    if(!G || gameState!=='playing') return;
    playSound('explosion');
    const count = 28;
    for(let i=0;i<count;i++){
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        let tx, ty;
        if(G.isPvp){
          const o = p===G.player?G.player2:G.player;
          if(o && !o.dead){ tx=o.x+rand(-40,40); ty=o.y+rand(-15,15); }
          else { const a=rand(0,TAU); tx=p.x+Math.cos(a)*300; ty=p.y+Math.sin(a)*100; }
        } else if(isEnemyCaster){
          const t = G.player;
          if(t && !t.dead){ tx=t.x+rand(-40,40); ty=t.y+rand(-15,15); }
          else { const a=rand(0,TAU); tx=p.x+Math.cos(a)*300; ty=p.y+Math.sin(a)*100; }
        } else {
          const alive = G.enemies.filter(e=>e.alive);
          if(alive.length>0){ const t = alive[i%alive.length]; tx=t.x+rand(-30,30); ty=t.y+rand(-10,10); }
          else { const a=rand(0,TAU); tx=p.x+Math.cos(a)*300; ty=p.y+Math.sin(a)*100; }
        }
        const startAng = rand(0,TAU), startR = 100+rand(0,60);
        let sx = p.x+Math.cos(startAng)*startR;
        let sy = p.y-50+Math.sin(startAng)*startR*0.5;
        let dx = tx-sx, dy = ty-sy, dist = Math.hypot(dx,dy);
        if(dist < 140){ const ang = dist>1?Math.atan2(dy,dx):rand(0,TAU); sx = tx-Math.cos(ang)*140; sy = ty-Math.sin(ang)*140; dx = tx-sx; dy = ty-sy; dist = 140; }
        const flightTime = 0.28;
        G.projectiles.push({ kind:'realBlade', x:sx, y:sy, h:60, vx:dx/flightTime, vy:dy/flightTime, life:flightTime, w:80, hh:40, dmg:atkVal*3.0, pierce:1, hitSet:new Set(), color:'#ff8a4a', rot:Math.atan2(dy,dx), owner:p });
        addEffect('slashArc', sx, sy, 0.2, {facing:Math.sign(dx)||1, color:'#ff8a4a', size:1.2, typeStr:'blade'});
        spawnParticles(sx, sy, 2, {color:i%2===0?'#ff6600':'#ffaa00', angle:Math.atan2(dy,dx), spread:0.5, spMin:80, spMax:200, lifeMin:0.2, lifeMax:0.5, sizeMin:3, sizeMax:7, grav:100});
      }, i*35);
    }
    for(let i=0;i<16;i++){
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        const a = (i/16)*TAU;
        spawnParticles(p.x+Math.cos(a)*30, p.y-40, 1, {color:['#ff2200','#ff5500','#ff8800','#ffcc00'][i%4], angle:a, spread:0.3, spMin:100, spMax:350, lifeMin:0.2, lifeMax:0.6, sizeMin:3, sizeMax:7, grav:200});
      }, i*25);
    }
  }, 800);
}

function castSpearThrust(){
  /* 混元十三枪：锁定目标方向，连续刺出十三道枪影 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const atkVal = skillAtkVal(p);
  
  /* ★ 智能锁定目标方向 */
  const tgt = skAim(p, 300);            /* 活坐标：全程跟随 */
  /* 起手甩出实体武器（纯视觉，伤害仍由本技能结算） */
  setTimeout(()=>{ if(G && gameState==='playing') fxWeaponVolley(p, p.x, p.y-60, tgt.x, tgt.y, 'realSpear', 7, {color:'#9fc4d8', speed:1250, dmg:atkVal*4}); }, 110);
  p.facing = tgt.x > p.x ? 1 : -1;
  spawnText(p.x, p.y, 200, '混 元 十 三 枪', '#ffd96a', 36);
  p.action = {type:'spearThrust', dur:1.3, t:0};
  
  /* 蓄力：混元之气汇聚枪尖 */
  for(let i=0;i<20;i++){
    setTimeout(()=>{
      if(!G || gameState!=='playing') return;
      const a = (i/20)*TAU, r = 50-i*1.5;
      const sx = p.x+p.facing*60+Math.cos(a)*r;
      const sy = p.y-60+Math.sin(a)*r*0.4;
      spawnParticles(sx, sy, 2, {color:i%3===0?'#dbe4e8':i%3===1?'#ffd96a':'#ffaa30', angle:Math.atan2(p.y-60-sy, p.x+p.facing*60-sx), spread:0.4, spMin:60, spMax:160, lifeMin:0.2, lifeMax:0.5, sizeMin:3, sizeMax:8, grav:-60});
    }, i*20);
  }
  
  /* 十三连刺 */
  for(let k=0;k<13;k++){
    setTimeout(()=>{
      if(!G || gameState!=='playing') return;
      playSound('spearThrust');
      
      /* 每枪略有角度偏移，形成扇形 */
      const angleOffset = (k-6)*0.08;
      const sy = p.y-10+Math.sin(k*0.5)*20;
      const vx = p.facing*1500*Math.cos(angleOffset);
      const vy = 1500*Math.sin(angleOffset)*0.3;
      
      /* 枪影投射物 */
      G.projectiles.push({ kind:'realSpear', x:p.x+p.facing*50, y:sy, h:60, vx:vx, vy:vy, life:0.7, w:90, hh:35, dmg:atkVal*1.15, pierce:1, hitSet:new Set(), color:k%3===0?'#dbe4e8':'#ffd96a', facing:p.facing, rot:Math.atan2(vy, vx), owner:p, hunyuan:true });
      
      /* 刺击特效 */
      addEffect('spearLine', p.x, p.y, 0.15, {facing:p.facing, color:'#ffd96a'});
      
      /* 枪尖粒子 */
      spawnParticles(p.x+p.facing*50, sy, 4, {color:k%4===0?'#dbe4e8':k%4===1?'#ffd96a':k%4===2?'#ffaa30':'#cc8820', angle:p.facing>0?0:Math.PI, spread:0.3, spMin:200, spMax:600, lifeMin:0.15, lifeMax:0.4, sizeMin:3, sizeMax:7, grav:0});
      
      /* 混元之气拖尾 */
      spawnParticles(p.x+p.facing*40, p.y-10, 2, {color:'#ffd96a', angle:-Math.PI/2, spread:0.8, spMin:40, spMax:120, lifeMin:0.2, lifeMax:0.5, sizeMin:3, sizeMax:6, grav:300});
      
      if(k%3===0) G.shake = Math.max(G.shake, 5);
    }, k*80+400);
  }
  
  /* 最终爆发 */
  setTimeout(()=>{
    if(!G || gameState!=='playing') return;
    if(p.action && p.action.type==='spearThrust') p.action = null;
    playSound('explosion');
    
    /* 混元爆发 */
    const burstX = skFall(p, tgt, 300, 900).x;
    const burstY = p.y;
    addEffect('explosion', burstX, burstY, 0.6, {r:144, color:'#ffd96a'});
    
    /* ★ 混元炸开：光核 + 放射枪痕 + 环形光爆（不再是一圈大光球） */
    skBloom(burstX, burstY - 24, 250, '#ffd96a', 24, 0.6);
    skBloom(burstX, burstY - 18, 150, '#fff2c0', 16, 0.45);
    skBloomRing(burstX, burstY, 130, 8, '#ffaa30', 70);
    for(let i=0;i<8;i++){
      const a = i / 8 * TAU;
      addEffect('slashArc', burstX + Math.cos(a) * 92, burstY + Math.sin(a) * 40, 0.22,
        {facing:Math.cos(a) >= 0 ? 1 : -1, color:'#ffd96a', size:0.85, typeStr:'stab'});
    }
    
    G.shake = Math.max(G.shake, 18); G.flash = 0.22; G.hitFlashColor = '#ffd96a'; fxHitstop(0.1);
  }, 1500);
}
function castSpearDragon(){
  /* 灭世枪法（长枪 1）：枪尖凝光蓄势，一枪贯穿到底，沿途撕裂空间。
     ★ 只有「枪」这一个模型 + 一道贯穿光，不再成片喷粒子 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const atkVal = skillAtkVal(p);
  const tgt = skAim(p, 300);                  /* 活坐标 */
  p.facing = tgt.x > p.x ? 1 : -1;
  spawnText(p.x, p.y, 200, '灭 世 枪 法', '#ff4400', 44);
  p.action = { type:'spearCharge', dur:1.0, t:0 };

  /* 蓄势：枪尖聚起一团毁灭之光（三次脉冲，替代 35 帧汇聚粒子） */
  for(let i = 0; i < 3; i++){
    skAt(120 + i * 190, ()=>{
      if(!G || gameState!=='playing') return;
      const hx = p.x + p.facing * 62, hy = p.y - 70;
      addEffect('lightBloom', hx, hy, 0.34, {r:50 + i * 34, rays:10 + i * 3, color:'#ff4400'});
      addEffect('hitRing', hx, hy, 0.3, {color:'#ff6600', r:34 + i * 20});
    });
  }

  /* 灭世一刺 */
  skAt(780, ()=>{
    if(!G || gameState!=='playing') return;
    if(p.action && p.action.type === 'spearCharge') p.action = null;
    playSound('explosion');
    const dir = tgt.x >= p.x ? 1 : -1;
    p.facing = dir;
    const sx = p.x + dir * 60, sy = p.y - 40;
    /* 巨型枪气：本命枪模型，贯穿到底 */
    G.projectiles.push({ kind:'realSpear', x:sx, y:sy, h:34, vx:dir*1200, vy:0,
      life:1.2, w:220, hh:180, dmg:atkVal*6.0, pierce:99, hitSet:new Set(),
      color:'#ff4400', facing:dir, rot:Math.atan2(0, dir*1200), scale:2.5, owner:p, mieShi:true });
    /* 一道贯穿光束（视觉与枪道同轴） */
    addEffect('spearLine', sx, sy, 0.42, {endX:sx + dir*900, endY:sy, color:'#ff6a3a', width:18});
    addEffect('lightBloom', sx + dir*40, sy, 0.4, {r:110, rays:14, color:'#ff4400'});

    /* 沿途空间裂痕（只 5 道，不再 20 道 + 每道 3 颗粒子） */
    for(let i = 0; i < 5; i++){
      skAt(90 + i * 90, ()=>{
        if(!G || gameState!=='playing') return;
        const cx = clamp(sx + dir * (140 + i * 150), WORLD_L + 30, WORLD_R - 30);
        addEffect('spaceCrack', cx, sy + rand(-16, 16), 0.5, {width:rand(70,130), height:rand(34,64), color:'#ff4400'});
      });
    }
    /* 终点冲击：枪到之处一道光爆 */
    skAt(320, ()=>{
      if(!G || gameState!=='playing') return;
      const ex = clamp(sx + dir * 620, WORLD_L + 60, WORLD_R - 60);
      addEffect('lightBloom', ex, sy, 0.55, {r:190, rays:18, color:'#ff4400'});
      addEffect('hitRing', ex, sy, 0.5, {color:'#ffd08a', r:180});
      meleeAoe(p, ex, sy, 150, atkVal*20, {kb:420, launch:true});
      skShake(22, 0.3, '#ff4400');
      fxHitstop(0.1);
    });
  });
}
function castSpearRain(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const atkVal = skillAtkVal(p);
  const tgt = skAim(p, 250);            /* 活坐标 */
  const cx = () => tgt.x, cy = () => tgt.y;
  spawnText(p.x, p.y, 200, '万 枪 归 宗', '#ffd96a', 36);
  const directions = 10, spearsPerDir = 5;
  for(let d=0;d<directions;d++){
    for(let s=0;s<spearsPerDir;s++){
      const i = d*spearsPerDir+s;
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        playSound('spearThrust');
        const dirAngle = d*(TAU/directions), elevation = 0.3+s*0.2, dist = 600+s*100;
        const sx = cx()+Math.cos(dirAngle)*dist, sy = cy()-dist*elevation+Math.sin(dirAngle)*dist*0.3;
        const tx = cx()+rand(-25,25), ty = cy()-40+rand(-25,25);
        const flightTime = 0.25;
        const vx = (tx-sx)/flightTime, vy = (ty-sy)/flightTime;
        const rot = Math.atan2(ty-sy, tx-sx);
        G.projectiles.push({ kind:'realSpear', x:sx, y:sy, h:60, vx, vy, life:flightTime+0.05, w:120, hh:50, dmg:atkVal*1.2, pierce:1, hitSet:new Set(), color:'#ffd96a', facing:Math.cos(rot)>0?1:-1, rot, owner:p });
        setTimeout(()=>{
          if(!G || gameState!=='playing') return;
          meleeAoe(p, tx, ty, 80, atkVal*0.8, {kb:200});
          addEffect('hitRing', tx, ty, 0.2, {color:'#ffd96a', r:40});
          spawnParticles(tx, ty-20, 4, {color:'#ffd96a', angle:rot+Math.PI, spread:0.8, spMin:100, spMax:350, lifeMin:0.15, lifeMax:0.4, sizeMin:2, sizeMax:5, grav:600});
        }, flightTime*1000);
      }, i*40+d*25);
    }
  }
  G.shake = Math.max(G.shake, 20);
}

function castFistQi(){
  /* 真气弹：锁定目标方向，发射巨型能量弹 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const atkVal = skillAtkVal(p);
  
  /* ★ 智能锁定目标方向 */
  const tgt = skAim(p, 250);            /* 活坐标：全程跟随 */
  /* 起手甩出实体武器（纯视觉，伤害仍由本技能结算） */
  setTimeout(()=>{ if(G && gameState==='playing') fxWeaponVolley(p, p.x, p.y-60, tgt.x, tgt.y, 'realFist', 9, {color:'#d8c48a', speed:1150, dmg:atkVal*3}); }, 110);
  p.facing = tgt.x > p.x ? 1 : -1;
  spawnText(p.x, p.y, 180, '真 气 弹', '#ffcc33', 34);
  p.action = {type:'fistCharge', dur:0.5, t:0};
  
  /* 蓄力阶段：能量漩涡聚集 */
  for(let i=0;i<40;i++){
    setTimeout(()=>{
      if(!G || gameState!=='playing') return;
      const a = i*0.5, r = 80-i*1.2;
      const cx = p.x+Math.cos(a)*r, cy = p.y-60+Math.sin(a)*r*0.6;
      spawnParticles(cx, cy, 2, {color:i%3===0?'#ff6600':i%3===1?'#ffcc33':'#ffe066', spMin:50, spMax:150, lifeMin:0.2, lifeMax:0.5, sizeMin:4, sizeMax:10, grav:-300});
      if(i%4===0) addEffect('hitRing', cx, cy, 0.3, {color:'#ffcc33', r:20+i});
    }, i*12);
  }
  
  /* 能量球形成 */
  addEffect('qiCharge', p.x, p.y, 0.5, {follow:p, color:'#ffcc33'});
  for(let i=0;i<15;i++){
    setTimeout(()=>{
      if(!G || gameState!=='playing') return;
      const a = i*(TAU/15), r = 40;
      spawnParticles(p.x+Math.cos(a)*r, p.y-60+Math.sin(a)*r*0.5, 1, {color:'#dbe4e8', angle:a+Math.PI, spread:0.3, spMin:100, spMax:250, lifeMin:0.15, lifeMax:0.35, sizeMin:3, sizeMax:7, grav:-200});
    }, i*25);
  }
  
  /* 发射阶段：爆炸性释放 */
  setTimeout(()=>{
    if(!G || gameState!=='playing') return;
    if(p.action && p.action.type==='fistCharge') p.action = null;
    playSound('explosion');
    
    /* 巨型能量弹 */
    G.projectiles.push({ kind:'qiBomb', x:p.x+p.facing*50, y:p.y, h:65, vx:p.facing*900, vy:0, life:1.8, w:150, hh:120, dmg:atkVal*7.5, pierce:8, hitSet:new Set(), color:'#ffcc33', facing:p.facing, owner:p });
    
    /* 爆炸冲击波 */
    /* ★ 拳劲炸开：光核 + 放射气劲（不再是满屏大光球） */
    skBloom(p.x + p.facing * 52, p.y - 62, 260, '#ffcc33', 24, 0.58);
    skBloom(p.x + p.facing * 52, p.y - 58, 150, '#ffe066', 16, 0.44);
    for(let i=0;i<10;i++){
      const a = i / 10 * TAU;
      addEffect('hitRing', p.x + p.facing*50 + Math.cos(a)*70, p.y - 60 + Math.sin(a)*30, 0.3,
        {color:'#ffcc33', r:46});
    }
    
    /* 环形冲击 */
    for(let i=0;i<24;i++){
      const a = i*(TAU/24);
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        addEffect('hitRing', p.x+p.facing*50+Math.cos(a)*30, p.y-60+Math.sin(a)*20, 0.4, {color:i%2===0?'#ffcc33':'#ff6600', r:40+i*2});   /* 只要环，不要光球 */
      }, i*15);
    }
    
    /* 地面爆裂 */
    for(let i=0;i<8;i++){
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        const fx = skFall(p, tgt, 60+i*40, 900).x;
        addEffect('groundFire', fx, p.y, 1.2, {size:50+i*8});
        skBloom(fx, p.y - 14, 70, '#ffaa30', 8, 0.36);
      }, i*40);
    }
    
    G.shake = Math.max(G.shake, 25); G.flash = 0.22; G.hitFlashColor = '#ffe066'; fxHitstop(0.12);
  }, 500);
}
function castFistRush(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const atkVal = skillAtkVal(p);
  /* 锁定目标方向 */
  let tgt = null, best = 1e9;
  if(!p.isPlayer){
    const o = G.player; if(o && !o.dead){ tgt = {x:o.x, y:o.y}; p.facing = o.x>p.x?1:-1; }
  } else if(G.isPvp){
    const o = p===G.player?G.player2:G.player;
    if(o && !o.dead){ const dx = o.x-p.x; if(Math.sign(dx)===p.facing || Math.abs(dx)<30){ tgt = {x:o.x, y:o.y}; } }
    if(tgt) p.facing = tgt.x>p.x?1:-1;
  } else {
    for(const e of G.enemies){ if(!e.alive) continue; const dx = e.x-p.x; if(Math.sign(dx)!==p.facing && Math.abs(dx)>30) continue; const d=dx*dx; if(d<best){best=d;tgt=e;} }
  }
  /* ★ 前方没敌人时全向兜底锁定，避免冲拳打空 */
  const aim = skAim(p, 250);            /* ★ 活坐标：火莲飞行与绽放都追敌人实时位置 */
  spawnText(p.x, p.y, 200, '佛 怒 火 莲', '#ff6600', 38);

  /* ===== 佛怒火莲（重做）：掌心凝莲 → 火莲飞出 → 命中炸开成花 =====
     核心是「莲花本体模型」，不再用成片粒子堆出花瓣。 */
  const p2 = p;
  const lx = () => p2.x + p2.facing * 62;
  const ly = () => p2.y - 96;
  p2.action = { type:'fistMeditate', dur:0.95, t:0 };

  /* ① 凝莲：掌心一朵火莲生成并绽放（少量火星点缀） */
  addEffect('fireLotus', lx(), ly(), 0.9, {scale:0.95, spin:0.9, bloomDur:0.35});
  addEffect('lightBloom', lx(), ly(), 0.42, {r:70, rays:10, color:'#ff8a2a'});
  spawnParticles(lx(), ly() + 30, 4, {color:'#ffb04a', angle:-Math.PI/2, spread:0.8, spMin:60, spMax:170, lifeMin:0.3, lifeMax:0.7, sizeMin:2, sizeMax:5, grav:-40});

  /* ② 射出：火莲本体朝目标飞出去（同款莲花模型） */
  skAt(720, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p2.action && p2.action.type === 'fistMeditate') p2.action = null;
    playSound('skillCast');
    const tx = aim.x, ty = aim.y - 46;
    const ang = Math.atan2(ty - ly(), tx - lx());
    const dist0 = Math.max(120, Math.hypot(tx - lx(), ty - ly()));
    const spd = 780;
    G.projectiles.push({
      kind:'fireLotusProj', x:lx(), y:ly(), h:1,
      vx:Math.cos(ang) * spd, vy:Math.sin(ang) * spd,
      life: Math.min(1.5, dist0 / spd + 0.25),
      w:110, hh:96, dmg:atkVal*28, pierce:1, hitSet:new Set(),
      rot:0, scale:1.15, color:'#ff7a2a', owner:p2
    });
    addEffect('lightBloom', lx(), ly(), 0.3, {r:80, rays:12, color:'#ffb04a'});
    skShake(6, 0.02, '#ff8a2a');

    /* ③ 命中：在目标处绽放成巨大火莲，火海爆发 */
    const travel = Math.min(900, Math.max(240, dist0 / spd * 1000));
    skAt(travel, ()=>{
      if(!G || gameState !== 'playing') return;
      const bx = clamp(aim.x, WORLD_L + 60, WORLD_R - 60), by = clamp(aim.y, GY_TOP + 20, GY_BOTTOM);
      playSound('explosion');
      addEffect('fireLotus', bx, by - 34, 1.15, {scale:2.3, spin:1.4, bloomDur:0.28});
      addEffect('lightBloom', bx, by - 30, 0.6, {r:210, rays:20, color:'#ff7a2a'});
      addEffect('hitRing', bx, by, 0.55, {color:'#ffd08a', r:200});
      meleeAoe(p2, bx, by, 210, atkVal*60, {kb:420, launch:true});
      /* 余火：地面持续燃烧（贴判定区，接触会持续掉血） */
      for(let i = 0; i < 3; i++){
        addEffect('groundFire', bx + (i-1)*96, by, 1.5 + i*0.15, {color:'#ff7a4a'});
      }
      skShake(20, 0.3, '#ff8a2a');
      fxHitstop(0.08);
    });
  });
}
function castFistPalm(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const atkVal = skillAtkVal(p);
  const tgt = skAim(p, 250);            /* 活坐标 */
  const targetX = () => tgt.x, targetY = () => tgt.y;
  spawnText(p.x, p.y, 200, '九 霄 御 雷 诀', '#88ccff', 48);
  p.action = {type:'fistMeditate', dur:1.2, t:0};
  
  /* 天空雷云凝聚：改用光核+环，不再几十帧喷乌云粒子 */
  addEffect('skyGlow', targetX(), 130, 1.2, {color:'#5a7aa0'});
  addEffect('lightBloom', targetX(), targetY()-190, 0.9, {r:150, rays:12, color:'#88ccff'});
  
  /* 电弧预兆 - 从天空到目标 */
  for(let i=0;i<15;i++){
    setTimeout(()=>{
      if(!G || gameState!=='playing') return;
      const startX = targetX()+rand(-100,100), startY = -50;
      const endX = targetX()+rand(-30,30), endY = targetY();
      addEffect('lightning', startX, startY, 0.3, {endX, endY, color:'#aaddff'});   /* 雷电线本身够看，不再撒粒子 */
    }, i*80);
  }
  
  /* 能量聚集：三次雷光脉冲（替代 30 帧粒子漩涡） */
  for(let i=0;i<3;i++){
    skAt(120 + i*180, ()=>{
      if(!G || gameState!=='playing') return;
      addEffect('lightBloom', targetX(), targetY()-100, 0.4, {r:80 + i*40, rays:12+i*4, color:'#88ccff'});
    });
  }
  
  /* 主雷击：多重天雷落下，雷核炸开（★ 不用光球粒子，改用光核+雷线+冲击环） */
  setTimeout(()=>{
    if(!G || gameState!=='playing') return;
    if(p.action && p.action.type==='fistMeditate') p.action = null;
    playSound('thunder');

    /* ① 三道主雷自天劈落 */
    addEffect('lightning', targetX(), -50, 0.5, {endX:targetX(), endY:targetY(), color:'#dbe4e8', width:9});
    addEffect('lightning', targetX()-54, -50, 0.42, {endX:targetX()-28, endY:targetY(), color:'#aaddff', width:5});
    addEffect('lightning', targetX()+54, -50, 0.42, {endX:targetX()+28, endY:targetY(), color:'#aaddff', width:5});

    /* ② 雷核炸开：光核 + 放射光线（就是参考图那种爆炸） */
    skBloom(targetX(), targetY()-26, 300, '#88ccff', 26, 0.62);
    skBloom(targetX(), targetY()-18, 180, '#eaf6ff', 18, 0.48);

    /* ③ 雷蛇向四面炸开（纯线条，不撒粒子） */
    for(let i=0;i<12;i++){
      const a = i*(TAU/12) + rand(-0.12, 0.12);
      const dist = rand(150, 300);
      const ex = targetX()+Math.cos(a)*dist, ey = targetY()+Math.sin(a)*dist*0.42;
      addEffect('lightning', targetX(), targetY()-30, 0.32, {endX:ex, endY:ey, color:i%2?'#88ccff':'#dbe4e8', width:4});
      addEffect('hitRing', ex, ey, 0.3, {color:'#aaddff', r:44});
    }

    /* ④ 地面冲击：四圈扩散环 */
    for(let r=0;r<4;r++){
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        addEffect('hitRing', targetX(), targetY()-16, 0.5, {color:['#eaf6ff','#88ccff','#aaddff','#6699cc'][r], r:60+r*46});
      }, r*70);
    }

    /* ⑤ 范围伤害 */
    meleeAoe(p, targetX(), targetY(), 350, atkVal*12.5, {kb:500, launch:true});

    /* ⑥ 地面残留电弧（短时线条，无粒子） */
    for(let i=0;i<8;i++){
      setTimeout(()=>{
        if(!G || gameState!=='playing') return;
        const a = i*(TAU/8)+rand(-0.2, 0.2), dist = rand(80, 200);
        const fx = targetX()+Math.cos(a)*dist, fy = targetY()+Math.sin(a)*dist*0.42;
        addEffect('lightning', fx-16, fy-90, 0.34, {endX:fx, endY:fy, color:'#88ccff', width:2});
      }, i*60);
    }

    /* 屏幕震动和闪光 */
    G.shake = Math.max(G.shake, 34); G.flash = 0.18; G.hitFlashColor = '#88ccff'; fxHitstop(0.26);
    spawnText(targetX(), targetY(), 250, '雷 霆 万 钧', '#88ccff', 52);
  }, 1200);
}

/* ============================================================
   ★★★ DNF 式觉醒技（4 / 5 / 6 号技能槽）★★★
   取材：热门小说与影视作品中的成名绝技
   设计原则：123 为基础技，456 为觉醒技 —— 伤害与特效逐级递增
   ============================================================ */
function skAt(ms, fn){ setTimeout(function(){ if(!G || gameState !== 'playing') return; fn(); }, ms); }
function skShake(v, f, color){
  if(!G) return;
  G.shake = Math.max(G.shake, v);
  if(f){ G.flash = Math.max(G.flash, f); G.hitFlashColor = color || '#dbe4e8'; }
}
function skBurst(x, y, color, n, extra){
  spawnParticles(x, y, n || 24, Object.assign({ color:color, spMin:120, spMax:520, lifeMin:0.25, lifeMax:0.75, sizeMin:3, sizeMax:8, grav:420 }, extra || {}));
}
function skRingBurst(cx, cy, r, color, n){
  const cnt = n || 10;
  for(let i=0;i<cnt;i++){
    const a = i/cnt*TAU;
    skBurst(cx+Math.cos(a)*r, cy+Math.sin(a)*r*0.5, color, 5, {angle:a, spread:0.7, spMin:90, spMax:300});
  }
}

/* ★ 爆开效果：统一用「光核 + 放射光线 + 冲击环」的 lightBloom
   —— 替代以前的成片圆形光球粒子（那样像一堆泡泡，也不好看、还费性能） */
function skBloom(x, y, r, color, rays, dur){
  addEffect('lightBloom', x, y, dur || 0.55,
    { r: r || 160, rays: rays || 16, color: color || '#ffd166', rot: rand(0, TAU) });
}
/* 环形爆点：沿圆周放 n 个小光爆（替代 skRingBurst 的一圈光球） */
function skBloomRing(cx, cy, ringR, n, color, r){
  const cnt = n || 8;
  for(let i = 0; i < cnt; i++){
    const a = i / cnt * TAU + rand(-0.12, 0.12);
    skBloom(cx + Math.cos(a) * ringR, cy + Math.sin(a) * ringR * 0.5, r || 90, color, 10, 0.45);
  }
}

/* ---------- 宝剑剑士 4：独孤九剑（《笑傲江湖》· 独孤求败） ----------
   ★ v45 大改：分身从「光团」改成「和本体一模一样的角色」，剑也改成实体剑模型脱手飞出去。
   · 九个分身是本体的实心精灵（charClone），各自起势举剑，不是九团光
   · 出剑：每个分身把「手里那把剑」射出去 —— 实体剑模型飞行（kind:'realSword'）
   · 只有一个敌人 → 九剑全部奔它；有多个敌人 → 九剑各自随机取角度砸向最强的那只（斩首）
   · 伤害：单剑 8.5 倍攻击，九剑全中约 76 倍 —— 与符咒师 4 式（75 倍）、药师 4 式（45 倍）同一档
   · 全程不位移：纯释放技，和位移型的白虹贯日彻底分开
*/
function castSwordDugu(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const face = p.facing || 1;
  const N = 9;
  const CHARGE = 820;                        /* 蓄力时长（ms） */
  const HAND_H = 62;                         /* 剑离地高度：齐胸，脱手后从这儿飞出去 */

  spawnText(p.x, p.y - 140, 260, '独 孤 九 剑', '#e6f4ff', 40);
  p.action = { type:'swordCharge', dur: CHARGE/1000 + 0.18, t:0 };
  /* 蓄力期间给一点无敌：九剑要站桩 0.82 秒，不保护会被小怪白打 */
  p.invuln = Math.max(p.invuln || 0, G.isPvp ? 0.25 : 0.8);

  /* ① 九个分身站位：以角色身前为圆心拉开一道宽弧
     ★ v45：v43 的站位全部挤在 79px 宽的一条竖列里，九个人叠成一坨，也是「看着像光团」的原因之一。
     现在按椭圆弧铺开（最远 280px、纵深 ±92px），九个人各自独立站得开，一眼数得出是九个。 */
  const spots = [];
  const ARC_RX = 240, ARC_RY = 92, ARC_PUSH = 42;
  for(let i = 0; i < N; i++){
    const a = -1.36 + (i / (N - 1)) * 2.72;          /* -78° … +78° */
    spots.push({
      x: clamp(p.x + face * (Math.cos(a) * ARC_RX + ARC_PUSH), WORLD_L + 40, WORLD_R - 40),
      y: clamp(p.y + Math.sin(a) * ARC_RY, GY_TOP + 16, GY_BOTTOM)
    });
  }

  /* ② 分身逐个现身：实体角色本体，各自起势举剑 */
  for(let i = 0; i < N; i++){
    const s = spots[i];
    skAt(i * 40, ()=>{
      if(!G || gameState !== 'playing') return;
      addEffect('charClone', s.x, s.y, CHARGE/1000 + 0.62, {
        facing: face, weaponIdx: p.weaponIdx, spriteKey:'sword', anim:'skill',
        alpha:0.95, color:'#bcd9ff'
      });
      /* 现身只留脚下一点点气流/涟漪，不再在胸口叠光斑（那才是「光团」的来源） */
      addEffect('hitRing', s.x, s.y, 0.28, { color:'#a8d8ff', r:24 });
      spawnParticles(s.x, s.y - 10, 3, {
        color:'#bfe4ff', angle:-Math.PI/2, spread:0.8,
        spMin:50, spMax:150, lifeMin:0.2, lifeMax:0.45, sizeMin:2, sizeMax:4, grav:-90
      });
    });
  }

  /* ③ 蓄力顶点：九剑齐鸣 */
  skAt(CHARGE - 140, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p.action && p.action.type === 'swordCharge') p.action = null;
    skShake(5, 0.10, '#dff3ff');
  });

  /* ④ 齐射：九个分身把剑扔出去 */
  skAt(CHARGE, ()=>{
    if(!G || gameState !== 'playing') return;
    playSound('swordSwing');

    for(let i = 0; i < N; i++){
      const s = spots[i];
      skAt(i * 28, ()=>{
        if(!G || gameState !== 'playing') return;

        /* ★ 每次出剑都重新挑一次「最强敌人」：
           第一个分身可能已经把它砍死了，后面的剑要自动改打剩下最硬的，不然就空放 */
        let boss = null;
        for(const e of (G.enemies || [])){
          if(!e || !e.alive) continue;
          if(typeof skAlive === 'function' && !skAlive(e)) continue;
          if(!boss || (e.maxHp || e.hp || 0) > (boss.maxHp || boss.hp || 0)) boss = e;
        }

        /* 剑从分身手里（齐胸高）出手；判定用的是地面坐标，h 只负责「看起来在高处」 */
        const sx = s.x, sy = s.y;
        let tx, ty, aimRef = null;
        if(boss){
          aimRef = boss;
          tx = boss.x + rand(-20, 20);
          ty = boss.y;
        } else {
          /* 场上没敌人：朝身前空放，保证手感不空挥 */
          tx = p.x + face * rand(300, 480);
          ty = p.y + rand(-16, 16);
        }
        const dx = tx - sx, dy = ty - sy;
        const d = Math.max(1, Math.hypot(dx, dy));
        const speed = 1500 + rand(-140, 180);
        G.projectiles.push({
          kind:'realSword', x:sx, y:sy, h:HAND_H,
          vx:(dx/d)*speed, vy:(dy/d)*speed,
          life: d/speed + 0.16,
          w:88, hh:54,
          scale:1.55,
          dmg: A * 8.5,
          pierce: 0, hitSet: new Set(),
          color:'#dff3ff', facing:(dx >= 0 ? 1 : -1),
          rot: Math.atan2(dy, dx), owner:p,
          aimTip:true, aimRef: aimRef
        });
        /* 脱手一瞬：手部气流 + 极短的一道白线 */
        addEffect('slashArc', sx, sy - HAND_H*0.6, 0.12, { facing: face, color:'#ffffff', size:0.5, typeStr:'thrust' });
        spawnParticles(sx, sy - HAND_H*0.6, 4, {
          color:'#cfe9ff', angle:Math.atan2(dy, dx), spread:0.5,
          spMin:130, spMax:340, lifeMin:0.1, lifeMax:0.24, sizeMin:2, sizeMax:4, grav:0
        });
      });
    }

    /* 齐射收束：角色身上炸开一圈白光 */
    addEffect('hitRing', p.x, p.y - 60, 0.35, { color:'#ffffff', r:70 });
    G.flash = Math.max(G.flash || 0, 0.10);
    G.hitFlashColor = '#dff3ff';
    skShake(8, 0.08, '#dff3ff');
  });
}

/* ---------- 宝剑剑士 5：诛仙剑阵（萧鼎《诛仙》） ---------- */
function castSwordTruthArray(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 240);                  /* 活坐标：剑阵中心全程跟着目标 */
  skCastPose(p, 2.4, '诛 仙 剑 阵', '#c4b0ff', 46);
  skCastAura(p, 2.4, '#c4b0ff', 3);
  /* ★ 剑阵大小按敌人「体型」来定：半径取自目标（以及附近最大那只）的碰撞半径，
     小怪阵小、精英/巨兽阵大 —— 敌人在阵里不会显得挤，也不会空一大圈。 */
  const _tRef = tg.ref || null;
  const _baseR = Math.max(18, Number((_tRef && _tRef.radius) || 26));
  let _maxR = _baseR;
  for(const e of (G.enemies || [])){
    if(!e.alive) continue;
    if(Math.hypot(e.x - tg.x, e.y - tg.y) < _baseR * 2.4 + 140){
      _maxR = Math.max(_maxR, Number(e.radius) || 0);
    }
  }
  const RING_RX = clamp(Math.round(150 + _maxR * 2.6), 180, 520);
  const RING_RY = Math.round(RING_RX * 0.44);
  const SWORD_S = clamp(1.65 * Math.pow(RING_RX / 218, 0.35), 1.5, 2.4);   /* 大阵配大剑 */

  /* ★ 落点精准：阵心就是敌人脚下（只做最小的世界边界收拢，不会把阵挪歪） */
  const cxF = () => clamp(tg.x, WORLD_L + 40, WORLD_R - 40);
  const cyF = () => clamp(tg.y, GY_TOP + 24, GY_BOTTOM);

  /* 四剑「圆环」围住敌人：上(远)/右/下(近)/左，按纵深排序绘制 */
  const ring = [-Math.PI/2, 0, Math.PI/2, Math.PI]
    .map(a => ({ ox: Math.cos(a) * RING_RX, oy: Math.sin(a) * RING_RY }))
    .sort((a, b) => a.oy - b.oy);

  /* ★ 剑阵锁敌：把敌人牢牢按在「阵心」——
     越靠边拽得越狠（0.10~0.36/次），所以放完阵敌人会自己滑到中间被钉住；
     阵外一圈的也会被剑气吸进来，不会站在阵外干看着。 */
  const lockIn = (hold, rootBoss)=>{
    const cx = cxF(), cy = cyF();
    for(const e of G.enemies){
      if(!e.alive) continue;
      const nx = (e.x - cx) / RING_RX, ny = (e.y - cy) / RING_RY;
      const d2 = nx * nx + ny * ny;
      const isBoss = !!(e.def && e.def.boss);
      if(d2 <= 1.7 * 1.7){
        /* 阵内：定身 + 往阵心拽（越靠边拽得越狠） */
        /* BOSS 体量大：只吃「间歇性」剑压（隔一波锁一次），小怪则全程钉死 */
        const rk = isBoss ? (rootBoss ? Math.min(hold, 0.22) : 0) : hold;
        if(rk > 0) e.rootT = Math.max(e.rootT || 0, abnDur(rk));
        e.rootColor = '#c4b0ff';
        const edge = Math.min(1, Math.sqrt(d2) / 1.7);
        const k = (isBoss ? 0.45 : 1) * (0.16 + 0.30 * edge);
        let ddx = (cx - e.x) * k, ddy = (cy - e.y) * k * 0.8;
        /* 每波最多拖这么远：看得见是「被剑气拽过去」，而不是瞬移 */
        const stepMax = isBoss ? 34 : 58;
        const len = Math.hypot(ddx, ddy);
        if(len > stepMax){ ddx = ddx / len * stepMax; ddy = ddy / len * stepMax; }
        /* 越靠近阵心，比例拉力会越来越小；这里补一个「最小步长」，
           保证敌人真的被拖到阵中间，而不是停在半路上 */
        const distPx = Math.hypot(cx - e.x, cy - e.y);
        const minStep = isBoss ? 12 : 20;
        if(distPx > 26){
          if(len < minStep){ const kk = minStep / Math.max(1e-6, len); ddx *= kk; ddy *= kk; }
          e.x += ddx; e.y += ddy;
        }
      } else if(d2 <= 3.4 * 3.4){
        /* 阵外一圈：剑气吸力，把没进阵的也拖进来 */
        const k = isBoss ? 0.06 : 0.16;
        e.x += (cx - e.x) * k;
        e.y += (cy - e.y) * k * 0.8;
      }
    }
  };

  /* ① 四柄本命剑自天而降，剑尖插入地面（手中剑模型） */
  ring.forEach((sp, i)=>{
    skAt(120 + i * 95, ()=>{
      if(!G || gameState !== 'playing') return;
      playSound('swordSwing');
      addEffect('swordStake', cxF() + sp.ox, cyF() + sp.oy, 2.5,
        {color:'#c4b0ff', scale:SWORD_S, fallDur:0.3, fromH:660 + (SWORD_S - 1.65) * 200});
      meleeAoe(p, cxF() + sp.ox, cyF() + sp.oy, 88, A*6, {kb:80});
      addEffect('hitRing', cxF() + sp.ox, cyF() + sp.oy, 0.4, {color:'#e8e0ff', r:70});
      skShake(6, 0.04, '#c4b0ff');
    });
  });

  /* ② 剑阵激活：地面剑气在圆环内横向贯穿扫射 */
  skAt(720, ()=>{
    if(!G || gameState !== 'playing') return;
    /* ★ 阵成的一瞬间：先把主目标按到阵心（保证「精准落在敌人脚下」），再全员上锁 */
    if(_tRef && skAlive(_tRef)){
      const _cx0 = cxF(), _cy0 = cyF();
      _tRef.x += (_cx0 - _tRef.x) * 0.85;
      _tRef.y += (_cy0 - _tRef.y) * 0.85;
    }
    addEffect('dharmaWheel', cxF(), cyF(), 1.6, {color:'#c4b0ff', r:RING_RX * 1.12});
    addEffect('hitRing', cxF(), cyF(), 0.5, {color:'#e8e0ff', r:RING_RX});
    lockIn(0.45, true);
    let wave = 0;
    const timer = setInterval(()=>{
      if(!G || gameState !== 'playing'){ clearInterval(timer); return; }
      wave++;
      lockIn(0.34, wave % 2 === 0);       /* 每波都续一次锁；BOSS 隔一波才吃一次定身 */
      const zL = cxF() - RING_RX * 1.08, zR = cxF() + RING_RX * 1.08;
      const zx = (zL + zR) / 2, zw = zR - zL;
      /* ★ 剑气横扫：整条阵线一次判定 —— 视觉（左右剑之间的光带）与命中范围一致 */
      meleeHitRect(p, zx, cyF(), zw, Math.max(240, Math.round(RING_RY * 2.6)), A*12, {kb:120});
      addEffect('spearLine', zL, cyF() - 46, 0.26, {endX:zR, endY:cyF() - 46, color:'#e8e0ff', width:14});
      addEffect('spearLine', zR, cyF() - 26, 0.26, {endX:zL, endY:cyF() - 26, color:'#c4b0ff', width:10});
      addEffect('hitRing', zx, cyF(), 0.32, {color:'#d0c8ff', r:RING_RX * 0.9});
      skShake(7, 0.03, '#c4b0ff');
      if(wave >= 6){
        clearInterval(timer);
        /* ③ 收阵：四剑齐鸣，阵心爆发 */
        skAt(150, ()=>{
          if(!G || gameState !== 'playing') return;
          /* ★ 收阵：把阵内敌人一把吸到阵心，再一起炸开（保证是「在阵中间被收」） */
          for(const e2 of G.enemies){
            if(!e2.alive) continue;
            const n2x = (e2.x - cxF()) / RING_RX, n2y = (e2.y - cyF()) / RING_RY;
            if(n2x * n2x + n2y * n2y <= 1.7 * 1.7){
              const sk2 = (e2.def && e2.def.boss) ? 0.45 : 0.9;   /* BOSS 不被一把拽飞 */
              e2.x += (cxF() - e2.x) * sk2;
              e2.y += (cyF() - e2.y) * sk2;
            }
          }
          const _finR = Math.max(280, RING_RX * 1.4);       /* 收阵范围跟着阵走 */
          meleeAoe(p, zx, cyF(), _finR, A*60, {kb:520, launch:true});
          addEffect('explosion', zx, cyF() - 20, 0.9, {color:'#c4b0ff', r:_finR * 0.85});
          addEffect('hitRing', zx, cyF(), 0.8, {color:'#ffffff', r:_finR});
          ring.forEach(sp=> addEffect('skyPillar', cxF() + sp.ox, cyF() + sp.oy, 0.7, {height:520, color:'#e8e0ff'}));
          skShake(26, 0.4, '#c4b0ff');
          fxHitstop(0.08);
        });
      }
    }, 200);
    skShake(10, 0.12, '#c4b0ff');
  });
}

/* ---------- 宝剑剑士 6：剑来（烽火戏诸侯《剑来》） ---------- */
function castSwordCome(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  spawnText(p.x, p.y, 215, '剑 来', '#ffffff', 54);
  p.action = { type:'swordCharge', dur:0.9, t:0 };
  /* 天一黑：整片天空裂开 */
  for(let i=0;i<6;i++){
    skAt(i*85, ()=>{
      const cxx = clamp(p.x + (i-2.5)*190, WORLD_L, WORLD_R);
      addEffect('skyCrack', cxx, 120 + (i%2)*44, 1.5, {width:280, color:i%2?'#ffffff':'#cfeaff'});
      addEffect('skyGlow', cxx, 150, 1.25, {color:'#cfeaff'});
    });
  }
  skAt(300, ()=> skShake(15, 0.32, '#eaf6ff'));
  /* 万剑垂落 */
  let n = 0;
  const rain = setInterval(()=>{
    if(!G || gameState !== 'playing'){ clearInterval(rain); return; }
    n++;
    /* ★ 集火模式：敌人少时所有剑集中攻击目标 */
    const alive = G.enemies.filter(e=>e.alive);
    let focusX = null, focusY = null;
    if(alive.length > 0 && alive.length <= 3){
      /* 找最近的敌人作为集火中心 */
      let bestE = alive[0], bestD = Infinity;
      for(const e of alive){
        const d = (e.x-p.x)*(e.x-p.x)+(e.y-p.y)*(e.y-p.y);
        if(d < bestD){ bestD = d; bestE = e; }
      }
      focusX = bestE.x;
      focusY = bestE.y;
    }
    for(let k=0;k<2;k++){
      /* ★ 每一柄剑都从「敌人的正上方」生成、剑尖对准敌人刺下去
         （以前是满天随机洒，剑身还只按飞行方向歪斜，看起来根本不在刺人） */
      let ex, ey, aimRef = null;
      if(alive.length){
        const e2 = alive[(Math.random() * alive.length) | 0];
        aimRef = e2;
        ex = clamp(e2.x + rand(-55, 55), WORLD_L, WORLD_R);
        ey = clamp(e2.y + rand(-14, 14), GY_TOP + 20, GY_BOTTOM);
      } else {
        ex = clamp(p.x + p.facing * rand(120, 380), WORLD_L, WORLD_R);
        ey = rand(GY_TOP + 60, GY_BOTTOM);
      }
      const sx2 = ex + rand(-36, 36), sy2 = ey - 430;
      const aimA = Math.atan2(ey - sy2, ex - sx2);       /* 剑尖 → 敌人 */
      const spd2 = 1560;
      G.projectiles.push({ kind:'glowWeapon', weaponType:'sword', x:sx2, y:sy2, h:1,
        vx:Math.cos(aimA)*spd2, vy:Math.sin(aimA)*spd2, life:0.36, w:104, hh:150,
        dmg:A*12, pierce:2, hitSet:new Set(), color:'#cfeaff', rot:aimA, scale:1.7, owner:p, aimTip:true, aimRef:aimRef });
      /* ★ 判定加宽：剑速 1560px/s（每帧约 25px），原来 hh=76 的垂直窗口只有 ~26px，
         高速下会整帧跳过敌人（穿模）导致“剑扎下来了却没打中”；现放宽到 132 */
      spawnParticles(ex, ey, 2, {color:'#eaf6ff', angle:-Math.PI/2, spread:1.1, spMin:70, spMax:220, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:5, grav:320});
      if(k === 0 && n % 3 === 0) addEffect('hitRing', ex, ey, 0.32, {color:'#eaf6ff', r:52});
    }
    if(n >= 34){
      clearInterval(rain);
      skAt(230, ()=>{
        if(!G || gameState !== 'playing') return;
        const tg2 = skAim(p, 220);            /* 活坐标 */
        const tx = clamp(tg2 ? tg2.x : p.x + p.facing*220, WORLD_L, WORLD_R);
        /* 天地一剑 */
        addEffect('skyPillar', tx, GY_BOTTOM, 1.7, {height:920, color:'#ffffff'});
        addEffect('giganticSword', tx, GY_BOTTOM, 1.25, {color:'#eaf6ff'});
        addEffect('skyCrack', tx, 90, 1.3, {width:420, color:'#ffffff'});
        meleeAoe(p, tx, GY_BOTTOM - 40, 300, A*260, {kb:640, launch:true});
        meleeAoe(p, tx, GY_BOTTOM - 40, 520, A*60, {kb:220});
        addEffect('explosion', tx, GY_BOTTOM - 40, 0.9, {color:'#bcd8e4', r:230});
        addEffect('hitRing', tx, GY_BOTTOM - 40, 0.8, {color:'#cfe0e8', r:280});
        skShake(34, 0.55, '#ffffff');
        fxHitstop(0.16);
        /* ★ 爆开：光核 + 放射线 + 环形光爆（不再是一圈光球） */
        skBloom(tx, GY_BOTTOM - 40, 210, '#cfe0e8', 20);
        skBloomRing(tx, GY_BOTTOM - 40, 180, 8, '#eaf6ff', 70);
      });
    }
  }, 55);
}

/* ---------- 大刀剑客 4：阿鼻道三刀（《天下第一》· 归海一刀） ---------- */
function castBladeAbyss(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  spawnText(p.x, p.y, 205, '阿 鼻 道 三 刀', '#ff2a4a', 40);
  p.action = { type:'bladeCharge', dur:0.42, t:0 };
  const MUL = [30, 36, 80];
  for(let i=0;i<3;i++){
    skAt(170 + i*235, ()=>{
      const tg = skAim(p, 200);             /* 活坐标 */
      if(tg){
        p.facing = tg.x > p.x ? 1 : -1;
        /* 交错瞬身：一刀一换位，形成十字斩 */
        const side = (i % 2 === 0) ? -1 : 1;
        p.x = clamp(tg.x + side * 130, WORLD_L + 30, WORLD_R - 30);
      }
      if(i === 0 && p.action && p.action.type === 'bladeCharge') p.action = null;
      playSound('bladeSwing');
      addEffect('afterImage', p.x, p.y, 0.44, {facing:p.facing, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.62, color:'#ff2a4a'});
      const sx = p.x + p.facing*92;
      /* ★ 单道弧光，大小贴齐 350 宽命中矩形（原来两层 3.2/2.3 大弧纯属装饰） */
      addEffect('slashArc', sx, p.y, 0.4, {facing:p.facing, color:'#ff2a4a', size:1.4, typeStr:'blade'});
      addEffect('spaceCrack', p.x + p.facing*150, p.y - 50, 0.5, {width:270, height:96, color:'#ff2a4a'});
      addEffect('groundCrack', p.x + p.facing*100, p.y, 0.95, {angle:p.facing>0?0:Math.PI, color:'#ff2a4a'});
      meleeHitRect(p, skFall(p, tg, 150, 900).x, p.y, 350, 200, A*MUL[i], {kb:i===2?540:190, launch:i===2});
      skBloom(sx, p.y - 60, 120, '#ff2a4a', 14, 0.45);
      addEffect('hitRing', sx, p.y, 0.42, {color:'#ff2a4a', r:69+i*34});
      skShake(9 + i*6, 0.1 + i*0.1, '#ff2a4a');
      if(i === 2){
        skShake(24, 0.36, '#ff4a5a');
        fxHitstop(0.1);
        for(let k=0;k<3;k++){
          skAt(k*70, ()=> addEffect('explosion', p.x + p.facing*150, p.y - 40, 0.55, {color:'#ff2a4a', r:97 + k*55}));
        }
      }
    });
  }
}

/* ---------- 大刀剑客 5：傲寒六诀（《风云》· 聂风） ---------- */
function castBladeFrostSix(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg0 = skAim(p, 290);            /* 活坐标 */
  if(tg0) p.facing = tg0.x > p.x ? 1 : -1;
  const dir = p.facing;
  spawnText(p.x, p.y, 205, '傲 寒 六 诀', '#bfe8ff', 40);
  p.action = { type:'bladeCharge', dur:0.55, t:0 };
  /* 结霜蓄势 */
  for(let i=0;i<18;i++){
    skAt(i*28, ()=>{
      const a = (i/18)*TAU, r = 82 - i*3;
      spawnParticles(p.x + Math.cos(a)*r, p.y - 55 + Math.sin(a)*r*0.5, 1,
        {color:i%2?'#dff4ff':'#8fd4ff', angle:a+Math.PI, spread:0.5, spMin:60, spMax:190, lifeMin:0.3, lifeMax:0.62, sizeMin:2, sizeMax:6, grav:-40});
    });
  }
  addEffect('hitRing', p.x, p.y, 0.6, {color:'#bfe8ff', r:84});
  skAt(520, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p.action && p.action.type === 'bladeCharge') p.action = null;
    /* 六诀连斩：六道冰蓝刀气依次推进 */
    for(let i=0;i<6;i++){
      skAt(i*108, ()=>{
        playSound('bladeSwing');
        const ox = p.x + dir*(70 + i*68);
        G.projectiles.push({ kind:'glowWeapon', weaponType:'blade', x:ox, y:p.y, h:52, vx:dir*1180, vy:0, life:0.6, w:150, hh:96,
          dmg:A*22, pierce:99, hitSet:new Set(), color:i===5?'#dbe4e8':'#8fd4ff', rot:dir>0?0:Math.PI, scale:2.2, owner:p });
        addEffect('slashArc', ox, p.y, 0.3, {facing:dir, color:'#bfe8ff', size:1.8, typeStr:'blade'});
        addEffect('hitRing', ox, p.y, 0.42, {color:'#bfe8ff', r:56});
        addEffect('groundCrack', p.x + dir*(90 + i*80), p.y, 1.1, {angle:dir>0?0:Math.PI, color:'#8fd4ff'});
        skBloom(ox, p.y - 50, 95, '#bfe8ff', 12, 0.4);
        skShake(6, 0.05, '#bfe8ff');
      });
    }
    /* 第六诀 · 冰爆 */
    skAt(700, ()=>{
      if(!G || gameState !== 'playing') return;
      /* ★ 落点用目标的活坐标（含 Y）：以前固定用 p.y 判定，怪在别的纵深就砸空了 */
      const _fall = skFall(p, tg0, 290, 900);
      const tx = clamp(_fall.x, WORLD_L, WORLD_R);
      const ty = clamp(_fall.y, GY_TOP + 20, GY_BOTTOM);
      addEffect('explosion', tx, ty-40, 0.8, {color:'#bfe8ff', r:191});
      addEffect('hitRing', tx, ty, 0.78, {color:'#dbe4e8', r:214});
      addEffect('spearLine', p.x + dir*40, p.y-60, 0.5, {endX:tx + dir*170, endY:ty-60, color:'#bfe8ff', width:28});
      meleeAoe(p, tx, ty, 295, A*70, {kb:470, launch:true});
      skBloom(tx, ty - 40, 190, '#dff4ff', 18);
      addEffect('skyCrack', tx, ty-260, 0.9, {width:240, color:'#bfe8ff'});
      skShake(22, 0.3, '#dff4ff');
      fxHitstop(0.08);
    });
  });
}

/* ---------- 大刀剑客 6：焰分噬浪尺（天蚕土豆《斗破苍穹》· 药老） ---------- */
function castBladeRulerFlame(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 260);             /* 活坐标 */
  const tx = () => clamp(tg.x, WORLD_L + 70, WORLD_R - 70);
  const gy = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 215, '焰 分 噬 浪 尺', '#ffa030', 42);
  p.action = { type:'bladeCharge', dur:1.0, t:0 };
  /* 天幕被灼开 */
  addEffect('skyCrack', tx(), 80, 1.4, {width:380, color:'#ffb040'});
  addEffect('skyGlow', tx(), 130, 1.4, {color:'#ff8a20'});
  for(let i=0;i<22;i++){
    skAt(i*32, ()=>{
      spawnParticles(tx() + rand(-150,150), rand(-40, 220), 3,
        {color:i%3===0?'#fff2c0':'#ff8a20', angle:Math.PI/2, spread:0.6, spMin:80, spMax:270, lifeMin:0.4, lifeMax:0.9, sizeMin:3, sizeMax:8, grav:200});
    });
  }
  skAt(900, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p.action && p.action.type === 'bladeCharge') p.action = null;
    playSound('bladeSwing');
    /* 巨尺落下（★ f=施法者朝向：刀柄在自己头顶一侧，刀尖劈向敌人） */
    addEffect('giganticWeapon', tx(), gy(), 1.15, {weaponType:'blade', color:'#ff8a20', scale:5.2, rot:0.62, f:p.facing});
    addEffect('skyPillar', tx(), gy(), 1.25, {height:780, color:'#ff8a20'});
    meleeAoe(p, tx(), gy(), 265, A*180, {kb:640, launch:true});
    addEffect('explosion', tx(), gy(), 0.9, {color:'#ff8a20', r:345});
    addEffect('hitRing', tx(), gy(), 0.9, {color:'#fff2c0', r:365});
    skShake(30, 0.48, '#ffb040');
    fxHitstop(0.14);
    /* ★ 巨尺落点炸开：光核 + 环形光爆 */
    skBloom(tx(), gy(), 250, '#ff8a20', 24);
    skBloomRing(tx(), gy(), 150, 8, '#ffcc60', 80);
    /* 火焰裂谷持续灼烧 */
    let t = 0;
    const rift = setInterval(()=>{
      if(!G || gameState !== 'playing'){ clearInterval(rift); return; }
      t++;
      meleeAoe(p, tx(), gy(), 215, A*12, {kb:80});
      for(let i=0;i<4;i++){
        addEffect('groundFire', tx() + (i-1.5)*130 + rand(-20,20), gy() - rand(0,10), 0.55, {size:rand(38,72)});
      }
      addEffect('hitRing', tx(), gy(), 0.42, {color:'#ff8a20', r:205});
      skBurst(tx() + rand(-170,170), gy(), t%2 ? '#ffcc60' : '#ff5a10', 6, {angle:-Math.PI/2, spread:1.0, spMin:90, spMax:330, grav:-60});
      skShake(5, 0.04, '#ff8a20');
      if(t >= 12){
        clearInterval(rift);
        addEffect('explosion', tx(), gy(), 0.8, {color:'#ffcc60', r:285});
        meleeAoe(p, tx(), gy(), 305, A*40, {kb:320});
      }
    }, 260);
  });
}

/* ---------- 长枪枪手 4：百鸟朝凤枪（三国 · 童渊传赵云） ---------- */
function castSpearPhoenix(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 160);             /* 活坐标 */
  if(tg) p.facing = tg.x > p.x ? 1 : -1;
  spawnText(p.x, p.y, 205, '百 鸟 朝 凤 枪', '#ffd96a', 40);
  p.action = { type:'spearCharge', dur:0.5, t:0 };
  /* 百鸟绕身盘旋 */
  for(let i=0;i<28;i++){
    skAt(i*20, ()=>{
      const a = (i/28)*TAU*2, r = 72 + Math.sin(i*0.7)*30;
      spawnParticles(p.x + Math.cos(a)*r, p.y - 60 + Math.sin(a)*r*0.6, 1,
        {color:i%3===0?'#fff7c0':(i%3===1?'#ffd96a':'#ff9a3a'), angle:a+Math.PI/2, spread:0.4, spMin:70, spMax:230, lifeMin:0.25, lifeMax:0.56, sizeMin:2, sizeMax:6, grav:-90});
    });
  }
  addEffect('hitRing', p.x, p.y, 0.5, {color:'#ffd96a', r:78});
  skAt(500, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p.action && p.action.type === 'spearCharge') p.action = null;
    playSound('spearThrust');
    const N = 12;
    for(let i=0;i<N;i++){
      skAt(i*46, ()=>{
        if(!G || gameState !== 'playing') return;
        const alive = G.enemies.filter(e=>e.alive);
        let ang;
        if(alive.length){
          const e2 = alive[(Math.random()*alive.length)|0];
          ang = Math.atan2((e2.y - p.y)*0.5, e2.x - p.x) + rand(-0.12, 0.12);
        } else {
          ang = -Math.PI*0.5 + (i/N - 0.5) * 2.2;
        }
        const sp = 1020;
        G.projectiles.push({ kind:'glowWeapon', weaponType:'spear', x:p.x + p.facing*40, y:p.y - 50, h:1,
          vx:Math.cos(ang)*sp, vy:Math.sin(ang)*sp*0.55, life:0.72, w:120, hh:58, dmg:A*9, pierce:1,
          hitSet:new Set(), color:i%3===0?'#fff7c0':'#ffd96a', rot:ang, scale:1.5, owner:p, phoenix:true });
        addEffect('slashArc', p.x + p.facing*70, p.y - 50, 0.24, {facing:p.facing, color:'#ffd96a', size:1.3, typeStr:'stab'});
        skBurst(p.x + p.facing*60, p.y - 55, '#ffd96a', 4, {angle:ang, spread:0.5, spMin:180, spMax:520, grav:60});
        skShake(4, 0, '#ffd96a');
      });
    }
    /* 凤鸣：最后一声 */
    skAt(N*46 + 40, ()=>{
      if(!G || gameState !== 'playing') return;
      addEffect('explosion', p.x + p.facing*120, p.y - 60, 0.7, {color:'#ffd96a', r:144});
      addEffect('hitRing', p.x, p.y, 0.6, {color:'#fff7c0', r:142});
      meleeAoe(p, skFall(p, tg, 130, 900).x, p.y, 250, A*26, {kb:320, launch:true});
      skShake(16, 0.24, '#ffd96a');
    });
  });
}

/* ---------- 长枪枪手 5：暴雨梨花枪（杨家枪法 · 《说唐》） ---------- */
function castSpearRainStorm(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 220);             /* 活坐标 */
  const dir = p.facing;
  const cx = () => clamp(tg.x, WORLD_L, WORLD_R);
  const gy = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 205, '暴 雨 梨 花 枪', '#bfe0ff', 40);
  p.action = { type:'spearCharge', dur:0.8, t:0 };
  addEffect('skyGlow', cx(), 150, 1.2, {color:'#bfe0ff'});
  addEffect('hitRing', cx(), p.y, 0.7, {color:'#bfe0ff', r:180});
  skAt(320, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p.action && p.action.type === 'spearCharge') p.action = null;
    let n = 0;
    const rain = setInterval(()=>{
      if(!G || gameState !== 'playing'){ clearInterval(rain); return; }
      n++;
      for(let k=0;k<2;k++){
        const ex = clamp(cx() + rand(-150, 150), WORLD_L, WORLD_R);
        const ey = rand(GY_TOP + 20, GY_BOTTOM);
        /* 落点收窄 + 判定窗口加宽：枪速 1420px/s 每帧约 23px，原来 hh=64 会穿模漏判 */
        G.projectiles.push({ kind:'glowWeapon', weaponType:'spear', x:ex + rand(-30,30), y:ey - 380, h:1,
          vx:0, vy:1420, life:0.30, w:96, hh:124, dmg:A*8, pierce:2, hitSet:new Set(),
          color:n%4===0?'#dbe4e8':'#bfe0ff', rot:Math.PI/2, scale:1.75, owner:p });
        spawnParticles(ex, ey, 2, {color:'#bfe0ff', angle:-Math.PI/2, spread:0.9, spMin:60, spMax:200, lifeMin:0.2, lifeMax:0.45, sizeMin:2, sizeMax:5, grav:340});
      }
      if(n % 3 === 0){
        addEffect('hitRing', cx() + rand(-220,220), gy(), 0.32, {color:'#bfe0ff', r:56});
        playSound('spearThrust');
      }
      skShake(3, 0.02, '#bfe0ff');
      if(n >= 18){
        clearInterval(rain);
        skAt(120, ()=>{
          if(!G || gameState !== 'playing') return;
          /* 梨花绽放 */
          for(let i=0;i<5;i++) addEffect('explosion', cx() + (i-2)*90, gy(), 0.6, {color:'#bfe0ff', r:150});
          addEffect('hitRing', cx(), gy(), 0.85, {color:'#dbe4e8', r:330});
          meleeAoe(p, cx(), gy(), 350, A*75, {kb:480, launch:true});
          skBloom(cx(), gy(), 210, '#dff0ff', 20);
          skShake(24, 0.34, '#dff0ff');
          fxHitstop(0.09);
        });
      }
    }, 60);
  });
}

/* ---------- 长枪枪手 6：蓝银霸王枪（唐家三少《斗罗大陆》） ---------- */
function castSpearBlueSilver(){
  /* 蓝银霸王枪（唐家三少《斗罗大陆》· 唐三）：蓝银草缠身 → 霸王枪贯顶 → 蓝银之力光爆
     特色：先用蓝银藤把敌人**钉在原地**，再让巨枪从天上贯穿，最后蓝银皇之力炸开。 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 230);                   /* 活坐标 */
  const tx = () => clamp(tg.x, WORLD_L + 70, WORLD_R - 70);
  const gy = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  /* ★v82：本招是多段技能，PK 里每次命中都会给目标 0.3s 无敌，
     会把 760ms 的霸王枪主伤害和后续三环全部吃掉（实测只剩藤蔓小伤害）。
     这里只在同一招的每一段结算前清除 PK 目标无敌；总伤害仍由 pvpBudget 封顶。 */
  const openPvpHit = () => {
    if(!G || !G.isPvp) return;
    const t0 = (p === G.player) ? G.player2 : G.player;
    if(t0) t0.invuln = 0;
  };
  spawnText(p.x, p.y, 215, '蓝 银 霸 王 枪', '#8fe8ff', 42);
  p.action = { type:'spearCharge', dur:1.0, t:0 };
  skCastAura(p, 1.0, '#4fd0c0', 3);

  /* ① 天开一线 + 蓝银草自地而生，缠住目标 */
  addEffect('skyCrack', tx(), 70, 1.2, {width:300, color:'#8fe8ff'});
  for(let i = 0; i < 5; i++){
    skAt(i * 90, ()=>{
      if(!G || gameState !== 'playing') return;
      const gx = tx() + (i - 2) * 62;
      addEffect('vine', gx, gy() + 6, 1.4, {color:i % 2 ? '#4fd0c0' : '#8fe8ff', h:150 + (i % 3) * 40, n:2});
      /* 蓝银缠身：定住目标一小段（藤蔓就是“缠人”的视觉） */
      for(const e of G.enemies){
        if(e.alive && Math.abs(e.x - tx()) < 120 && Math.abs(e.y - gy()) < 70){
          e.rootT = Math.max(e.rootT || 0, abnDur(0.9));
        }
      }
      openPvpHit();
      meleeAoe(p, gx, gy(), 84, A * 8, {kb: 0});
      skShake(5, 0.02, '#4fd0c0');
    });
  }

  /* ② 霸王枪自天而降，剑尖/枪尖朝下贯穿目标 */
  skAt(760, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p.action && p.action.type === 'spearCharge') p.action = null;
    playSound('spearThrust');
    /* 巨枪：giganticWeapon 旋转 90° 让枪尖朝下，从天砸落 */
    addEffect('giganticWeapon', tx(), gy(), 1.0, {weaponType:'spear', color:'#8fe8ff', scale:4.6, rot:Math.PI/2, f:1});
    addEffect('skyPillar', tx(), gy(), 1.2, {height:820, color:'#8fe8ff'});
    addEffect('lightBloom', tx(), gy() - 30, 0.65, {r:190, rays:18, color:'#4fd0c0'});
    addEffect('hitRing', tx(), gy(), 0.9, {color:'#dbe4e8', r:300});
    openPvpHit();
    meleeAoe(p, tx(), gy(), 220, A*150, {kb:520, launch:true});
    skShake(28, 0.45, '#8fe8ff');
    fxHitstop(0.12);

    /* ③ 蓝银皇之力爆发：三环扩散，每环都带蓝银光爆 */
    for(let s2 = 0; s2 < 3; s2++){
      skAt(150 + s2 * 160, ()=>{
        if(!G || gameState !== 'playing') return;
        addEffect('lightBloom', tx(), gy() - 26, 0.42, {r:150 + s2 * 70, rays:14 + s2 * 4, color: s2 % 2 ? '#8fe8ff' : '#4fd0c0'});
        addEffect('hitRing', tx(), gy(), 0.5, {color:'#dbe4e8', r:260 + s2 * 90});
        openPvpHit();
        meleeAoe(p, tx(), gy(), 300 + s2 * 80, A*35, {kb:220 + s2*100, launch: s2 === 2});
        skShake(12, 0.16, '#8fe8ff');
      });
    }
    /* 蓝银余韵：地面残留藤蔓（接触持续掉血） */
    for(let i = 0; i < 3; i++){
      addEffect('vine', tx() + (i-1)*90, gy() + 6, 1.6, {color:'#4fd0c0', h:120, n:2});
    }
  });
}

/* ---------- 格斗家 4：八极崩（天蚕土豆《斗破苍穹》· 萧炎） ---------- */
function castFistEightExtremes(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  spawnText(p.x, p.y, 205, '八 极 崩', '#ffcc33', 42);
  p.action = { type:'fistCharge', dur:0.4, t:0 };
  /* 暗劲蓄势 */
  for(let i=0;i<16;i++){
    skAt(i*24, ()=>{
      const a = (i/16)*TAU, r = 64 - i*2.4;
      spawnParticles(p.x + Math.cos(a)*r, p.y - 58 + Math.sin(a)*r*0.5, 1,
        {color:i%2?'#ffe680':'#ffaa22', angle:a+Math.PI, spread:0.4, spMin:70, spMax:210, lifeMin:0.2, lifeMax:0.45, sizeMin:2, sizeMax:5, grav:-70});
    });
  }
  const N = 8;
  for(let i=0;i<N;i++){
    skAt(400 + i*108, ()=>{
      if(!G || gameState !== 'playing') return;
      if(i === 0 && p.action && p.action.type === 'fistCharge') p.action = null;
      const tg = skAim(p, 150);             /* 活坐标 */
      if(tg){
        p.facing = tg.x > p.x ? 1 : -1;
        p.x = clamp(lerp(p.x, tg.x - p.facing*70, 0.55), WORLD_L + 30, WORLD_R - 30);
      }
      const bx = p.x + p.facing*78, by = p.y - 58;
      const last = (i === N-1);
      playSound('fistPunch');
      /* 拳影 */
      addEffect('fistArc', bx, p.y, 0.26, {facing:p.facing, color:last?'#dbe4e8':'#ffcc33', scale:last?2.2:1.15, ring:last});
      addEffect('punchWave', bx, by, 0.3, {facing:p.facing, color:'#ffcc33', len:last?260:150});
      addEffect('hitRing', bx, p.y, 0.3, {color:'#ffcc33', r:last?150:70});
      meleeHitRect(p, bx + p.facing*30, p.y, 200, 200, A*(last?120:25), {kb:last?520:90, launch:last});
      skBloom(bx, by, last ? 200 : 100, '#ffcc33', last ? 22 : 12, last ? 0.55 : 0.42);
      skShake(last?22:5, last?0.34:0.03, '#ffcc33');
      if(last){
        addEffect('explosion', bx + p.facing*60, by, 0.6, {color:'#ffcc33', r:166});
        addEffect('groundCrack', p.x + p.facing*120, p.y, 0.95, {angle:p.facing>0?0:Math.PI, color:'#ffcc33'});
        addEffect('groundCrack', p.x + p.facing*200, p.y, 0.95, {angle:p.facing>0?0:Math.PI, color:'#ffe680'});
        fxHitstop(0.08);
      }
    });
  }
}

/* ---------- 格斗家 5：大天造化掌（《斗破苍穹》· 天阶斗技） ---------- */
function castFistGreatPalm(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 200);             /* 活坐标 */
  const tx = () => clamp(tg.x, WORLD_L + 60, WORLD_R - 60);
  const gy = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 215, '大 天 造 化 掌', '#ffd700', 44);
  p.action = { type:'fistMeditate', dur:0.9, t:0 };
  addEffect('skyCrack', tx(), 90, 1.3, {width:320, color:'#ffd700'});
  addEffect('skyGlow', tx(), 140, 1.3, {color:'#ffd700'});
  /* 佛光汇聚 */
  for(let i=0;i<20;i++){
    skAt(i*30, ()=>{
      const a = (i/20)*TAU;
      spawnParticles(tx() + Math.cos(a)*rand(60, 220), 200 + Math.sin(a)*80, 3,
        {color:i%3===0?'#fff6c0':'#ffd700', angle:Math.PI/2, spread:0.5, spMin:70, spMax:240, lifeMin:0.4, lifeMax:0.8, sizeMin:3, sizeMax:7, grav:180});
    });
  }
  skAt(880, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p.action && p.action.type === 'fistMeditate') p.action = null;
    playSound('impact');
    /* 巨掌拍落 */
    addEffect('palmPrint', tx(), gy(), 1.5, {color:'#ffd700', scale:1.0});
    addEffect('skyPillar', tx(), gy(), 1.0, {height:640, color:'#ffd700'});
    meleeAoe(p, tx(), gy(), 320, A*280, {kb:560, launch:true});
    addEffect('explosion', tx(), gy(), 0.9, {color:'#ffd700', r:330});
    addEffect('hitRing', tx(), gy(), 0.95, {color:'#fff6c0', r:350});
    addEffect('lightBloom', tx(), gy() - 30, 0.6, {r:210, rays:18, color:'#ffd700'});   /* 光爆取代成片粒子 */
    skShake(28, 0.46, '#ffd700');
    fxHitstop(0.13);
    /* 掌印残留 · 持续碾压 */
    let t = 0;
    const crush = setInterval(()=>{
      if(!G || gameState !== 'playing'){ clearInterval(crush); return; }
      t++;
      meleeAoe(p, tx(), gy(), 260, A*32, {kb:60});
      addEffect('hitRing', tx(), gy(), 0.45, {color:'#ffd700', r:240});
      addEffect('goldenPillar', tx() + rand(-120,120), gy(), 0.35, {color:'#ffd700'});
      skShake(6, 0.04, '#ffd700');
      if(t >= 6){
        clearInterval(crush);
        addEffect('explosion', tx(), gy(), 0.75, {color:'#fff6c0', r:300});
        meleeAoe(p, tx(), gy(), 300, A*100, {kb:340});
      }
    }, 220);
  });
}

/* ---------- 格斗家 6：六道轮回拳（辰东《遮天》· 老疯子/叶凡） ---------- */
function castSixPathsFist(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  spawnText(p.x, p.y, 200, '六 道 轮 回 拳', '#ff5a3c', 48);
  p.action = { type:'fistMeditate', dur:0.55, t:0 };

  /* 六道：天道(天神金光)/人道(帝王)/阿修罗道(修罗战神)/地狱道(炼狱)/饿鬼道(鬼气)/畜生道(妖气) */
  const PATHS = [
    { name:'天道',     col:'#ffd86b', anim:'skill', ft:0.0 },
    { name:'人道',     col:'#ff8a3c', anim:'atk1',  ft:0.5 },
    { name:'阿修罗道', col:'#ff2a4a', anim:'atk2',  ft:0.5 },
    { name:'地狱道',   col:'#9b5cff', anim:'atk3',  ft:0.5 },
    { name:'饿鬼道',   col:'#6bffb0', anim:'skill', ft:0.5 },
    { name:'畜生道',   col:'#4ab8ff', anim:'atk1',  ft:0.0 }
  ];

  /* 六道法相：身后六尊「角色本体光影」分身，环形排布、绕施法者缓缓轮转（各持不同出拳姿态） */
  for(let i=0;i<6;i++){
    const ang = i/6*TAU - Math.PI/2;
    addEffect('asuraAvatar', p.x + Math.cos(ang)*96, p.y - 78 + Math.sin(ang)*40, 2.4,
      { follow:p, orbit:ang, ringR:96, rotSpeed:0.7, spriteKey:'fist', anim:PATHS[i].anim, frameT:PATHS[i].ft, ghostH:88, color:PATHS[i].col, label:PATHS[i].name, facing:1 });
  }
  /* 起手 · 六色汇聚光 */
  addEffect('dharmaWheel', p.x, p.y, 1.6, { color:'#ff7a4a', r:150 });
  skShake(8, 0.18, '#ff7a4a');
  for(let i=0;i<30;i++){
    skAt(i*22, ()=>{
      const a = (i/30)*TAU*3, r = 110 + Math.sin(i*0.6)*38;
      spawnParticles(p.x + Math.cos(a)*r, p.y - 60 + Math.sin(a)*r*0.5, 1,
        { color:PATHS[i%6].col, angle:a+Math.PI/2, spread:0.4, spMin:80, spMax:240, lifeMin:0.3, lifeMax:0.7, sizeMin:2, sizeMax:6, grav:-120 });
    });
  }

  /* ★ 智能追踪：锁定最近敌人活坐标，全程跟随其移动 */
  const tg = skAim(p, 240);

  /* 0.55s：显化「轮回漩涡」笼罩战场，持续吞噬（每 0.25s 一记，六色轮转） */
  skAt(560, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p.action && p.action.type === 'fistMeditate') p.action = null;
    if(tg && tg.has) addEffect('samsaraVortex', tg.x, tg.y, 1.7, { ref:tg.ref, color:'#ff5a3c' });
    for(let i=0;i<6;i++){
      skAt(i*250, ()=>{
        if(!G || gameState !== 'playing') return;
        const cx = tg ? tg.x : p.x + p.facing*220;
        const cy = tg ? tg.y : p.y;
        meleeAoe(p, cx, cy, 150, A*15, {kb:60});
        addEffect('hitRing', cx, cy, 0.45, { color:PATHS[i%6].col, r:96 });
        skBloom(cx, cy - 30, 100, PATHS[i%6].col, 12, 0.45);
        skShake(6, 0.06, PATHS[i%6].col);
      });
    }
  });

  /* 0.9s 起 · 六拳合一：六记本尊重拳依次轰在追踪点上 */
  for(let i=0;i<6;i++){
    skAt(900 + i*160, ()=>{
      if(!G || gameState !== 'playing') return;
      const cx = tg ? tg.x : p.x + p.facing*200;
      const cy = tg ? tg.y : p.y;
      p.facing = cx >= p.x ? 1 : -1;
      playSound('fistPunch');
      addEffect('fistArc', cx, cy, 0.3, { facing:p.facing, color:PATHS[i%6].col, scale:2.0 + i*0.18, ring:true });
      addEffect('punchWave', p.x + p.facing*70, p.y, 0.3, { facing:p.facing, color:PATHS[i%6].col, len:150 });
      addEffect('hitRing', cx, cy, 0.4, { color:PATHS[i%6].col, r:80 + i*8 });
      meleeAoe(p, cx, cy, 165, A*24, { kb:160 + i*20 });
      skBloom(cx, cy - 40, 125, PATHS[i%6].col, 14, 0.5);
      skShake(9 + i, 0.08, PATHS[i%6].col);
      if(i === 5){ skShake(20, 0.3, '#ff7a4a'); fxHitstop(0.08); }
    });
  }

  /* 1.95s · 六道归一·天帝拳：巨型金掌拍落 + 轮回黑洞爆发，万法破除（无视防御） */
  skAt(1950, ()=>{
    if(!G || gameState !== 'playing') return;
    const cx = tg ? tg.x : p.x + p.facing*220;
    const cy = tg ? tg.y : p.y;
    playSound('explosion');
    addEffect('palmPrint', cx, cy - 40, 0.9, { color:'#ffd86b', scale:1.4 });
    addEffect('samsaraVortex', cx, cy, 0.9, { color:'#ff5a3c', big:true });
    addEffect('explosion', cx, cy, 1.0, { color:'#ffce6b', r:300 });
    addEffect('hitRing', cx, cy, 0.8, { color:'#ffd86b', r:300 });
    addEffect('skyCrack', cx, cy - 220, 1.1, { width:420, color:'#ffd86b' });
    /* 万法破除：无视敌人防御（opt.ignoreDef） */
    /* ★ v57：终极技伤害封顶——由 A*200 提升到 A*260 */
    meleeAoe(p, cx, cy, 320, A*260, { kb:640, launch:true, ignoreDef:true });
    meleeAoe(p, cx, cy, 540, A*46, { kb:240 });
    addEffect('lightBloom', cx, cy - 50, 0.7, {r:250, rays:22, color:'#ffd86b'});      /* 六道终结：光爆 */
    skBloomRing(cx, cy, 230, 12, '#ffce6b', 80);
    skShake(36, 0.5, '#ffd86b');
    fxHitstop(0.14);
  });
}

/* ============================================================
   ★★★ 新增四职业技能（炼药师 / 撼山者 / 符咒师 / 丹道师）★★★
   取材：金庸、西游记、封神演义、山海经、聊斋、诛仙、宝莲灯
   ============================================================ */
/* ★ 活坐标：读 .x/.y 时实时取目标当前位置，技能延迟回调里也能跟住移动中的敌人 */
function skLive(p, ref, fallback){
  const fb = fallback || 220;
  const o = { has:true, ref:ref };
  Object.defineProperty(o, 'x', { get:function(){
    return skAlive(ref) ? ref.x : p.x + (p.facing || 1) * fb;
  }});
  Object.defineProperty(o, 'y', { get:function(){
    return skAlive(ref) ? ref.y : p.y;
  }});
  return o;
}
/* ★ 施法瞬间锁定（不是全程跟随）：
   锁定最近敌人「此刻」的位置作为落点，锁定后不再跟随目标移动 ——
   敌人可以靠走位躲开技能，保留操作空间。
   敌人在远距离时落点直接延伸到敌人身上（自动转为远距离攻击）。 */
function skAim(p, fallback){
  const ref = getSkillTarget(p, true);
  if(ref){
    p.facing = ref.x > p.x ? 1 : -1;
    /* ★ 智能追踪：返回“活坐标”——技能延迟执行时读到的是目标【当前】位置，
       不再用释放瞬间的快照（老版本可被走位躲开）。
       目标死亡/消失则回落到最后一帧坐标，避免落点乱飞。 */
    let snapX = ref.x, snapY = ref.y, live = true;
    const o = { has:true, ref:ref };
    Object.defineProperty(o, 'x', { configurable:true,
      get(){ return (live && skAlive(ref)) ? ref.x : snapX; },
      set(v){ live = false; snapX = v; } });
    Object.defineProperty(o, 'y', { configurable:true,
      get(){ return (live && skAlive(ref)) ? ref.y : snapY; },
      set(v){ live = false; snapY = v; } });
    return o;
  }
  const o2 = { x: p.x + p.facing * (fallback || 220), y: p.y, has:false };
  return o2;
}
/* ★ 近战落点智能化：目标在近战半径内 → 打身前（保留近战手感）；
   目标更远 → 技能直接落到目标身上（自动转为远距离攻击），
   超出 maxRange 则延伸到射程极限。同时把施法者转向目标。 */
function skSpot(p, tg, meleeR, maxRange){
  const R = meleeR || 100;
  if(tg && tg.has){
    const tx = tg.x;
    p.facing = tx >= p.x ? 1 : -1;
    const dx = Math.abs(tx - p.x);
    /* ★ 近战落点也「跟人」：以前这里返回 p.x + facing*R 的固定快照，
       敌人一走动技能就砸在原来那块地板上（这就是「打身前地板」的根源）。
       现在近身也绑定目标活坐标：落点=目标当前位置（最多不超过近战半径，至少身前 46px）。 */
    if(dx <= R){
      const ref = tg.ref;
      if(ref){
        const near = { far:false, ref:ref };
        Object.defineProperty(near, 'x', { configurable:true, get(){
          if(!skAlive(ref)) return p.x + p.facing * R;
          const d = ref.x - p.x;
          const dir = d >= 0 ? 1 : -1;
          return p.x + dir * Math.min(R, Math.max(46, Math.abs(d)));
        }, set(v){} });
        Object.defineProperty(near, 'y', { configurable:true, get(){
          return skAlive(ref) ? ref.y : tg.y;
        }, set(v){} });
        return near;
      }
      return { x: p.x + p.facing * R, y: tg.y, far:false };
    }
    if(maxRange && dx > maxRange) return { x: p.x + p.facing * maxRange, y: tg.y, far:true, clipped:true };
    /* ★ 远程落点也用“活坐标”：技能延迟落地时会读到目标当前位置。
       目标没了则回落到最后一帧坐标。 */
    const ref = tg.ref;
    if(ref){
      let sx = tx, sy = tg.y, live = true;
      const o = { far:true, ref:ref };
      Object.defineProperty(o, 'x', { configurable:true,
        get(){ return (live && skAlive(ref)) ? ref.x : sx; }, set(v){ live = false; sx = v; } });
      Object.defineProperty(o, 'y', { configurable:true,
        get(){ return (live && skAlive(ref)) ? ref.y : sy; }, set(v){ live = false; sy = v; } });
      return o;
    }
    return { x: tx, y: tg.y, far:true };
  }
  return { x: p.x + p.facing * R, y: p.y, far:false };
}
/* ★ 远距离打击的"飞过去"表现：从施法者拉一条粒子轨迹到落点 */
function skTravel(p, x, y, color, n){
  const dx = x - p.x, dy = (y - 46) - (p.y - 56);
  const steps = Math.min(8, Math.max(3, Math.round(Math.abs(dx) / 90)));
  const per = n || 5;
  for(let i = 1; i <= steps; i++){
    skAt((i - 1) * 20, ()=>{
      const t = i / steps;
      spawnParticles(p.x + dx * t, p.y - 56 + dy * t, per,
        {color:color, spMin:20, spMax:120, lifeMin:0.14, lifeMax:0.34, sizeMin:3, sizeMax:8, grav:0});
    });
  }
}
/* ★ 施法蓄力粒子流：四周光点向角色汇聚，让起手也有存在感 */
function skCastAura(p, dur, color, n){
  const steps = Math.max(4, Math.round((dur || 0.6) * 1000 / 55));
  const per = n || 4;
  for(let i = 0; i < steps; i++){
    skAt(i * 55, ()=>{
      for(let k = 0; k < per; k++){
        const a = rand(0, TAU);
        const rx = p.x + Math.cos(a) * 52, ry = p.y - 58 + Math.sin(a) * 44;
        spawnParticles(rx, ry, 1, {color:color, angle:Math.atan2((p.y - 58) - ry, p.x - rx),
          spread:0.35, spMin:70, spMax:190, lifeMin:0.28, lifeMax:0.62, sizeMin:2, sizeMax:6, grav:-90});
      }
    });
  }
}
/* ★ 吸取表现：绿色光流自对手流向施法者 */
function skDrain(p, foe, color){
  const dx = p.x - foe.x, dy = (p.y - 70) - (foe.y - 70);
  for(let i = 1; i <= 8; i++){
    skAt((i - 1) * 26, ()=>{
      const t = i / 8;
      spawnParticles(foe.x + dx * t, foe.y - 70 + dy * t, 1,
        {color:color, spMin:10, spMax:70, lifeMin:0.2, lifeMax:0.45, sizeMin:3, sizeMax:7, grav:-50});
    });
  }
}
/* ★ 远距离落点：先飞过去，再在落点炸开 —— 统一入口，让近战技能也能打到远处敌人 */
function skStrike(p, tg, meleeR, maxRange, color){
  const s = skSpot(p, tg, meleeR, maxRange);
  if(s.far) skTravel(p, s.x, s.y, color || '#ffd166', 5);
  return s;
}
/* ★ 落点助手：近了打身前，远了直接落到敌人身上（老职业的「身前固定距离」全部走这个） */
function skFall(p, tg, meleeR, maxRange){
  return skSpot(p, tg, meleeR || 150, maxRange || 720);
}
function skCastPose(p, dur, text, color, size){
  p.action = { type:'cast', dur: dur, t:0 };
  if(text) spawnText(p.x, p.y, 210, text, color || '#dbe4e8', size || 38);
}

/* ---------------- 炼药师 ---------------- */
/* 1 青囊一掷 */
function castHerbPouch(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 240);
  const dx = tg.x - p.x, dy = tg.y - (p.y - 60);
  skCastPose(p, 0.46, '青 囊 掷 露', '#7ed957', 34);
  skCastAura(p, 0.46, '#7ed957', 4);
  /* 药囊本体：飞行中一路滴落毒露 */
  /* ★ v54 性能：滴落段 14→8，每段只喷一次粒子（原来两次共 4 颗） */
  for(let i = 0; i < 8; i++){
    skAt(i * 34, ()=>{
      const t = i / 7;
      const px = p.x + dx * t, py = p.y - 60 + dy * t - Math.sin(t * Math.PI) * 70;
      addEffect('hitRing', px, py, 0.22, {color:'#d8ff9a', r:16});
      spawnParticles(px, py, 3, {color:i % 2 ? '#7ed957' : '#d8ff9a', spMin:20, spMax:110, lifeMin:0.25, lifeMax:0.5, sizeMin:2, sizeMax:6, grav:180});
    });
  }
  skAt(270, ()=>{
    const tx = clamp(tg.x, WORLD_L + 60, WORLD_R - 60);
    herbDeposit(p, 'poison', tx, tg.y, 100, 7, 0);   /* ★v177 留下毒浆场 */
    /* 药囊炸开：毒浆四溅 + 一圈绿色冲击 */
    addEffect('explosion', tx, tg.y, 0.5, {color:'#7ed957', r:79});
    addEffect('emberBurst', tx, tg.y - 22, 0.55, {color:'#7ed957', r:170, n:18, rot:rand(0, TAU)});
    addEffect('shockWave', tx, tg.y + 2, 0.5, {facing:p.facing, r:190, color:'#b6ff8a'});
    /* ★ v54 性能：三层毒雾合并为一团主雾 + 一团淡雾（层次靠颜色，不靠数量） */
    addEffect('poisonCloud', tx, tg.y, 1.6, {color:'#7ed957', r:104});
    addEffect('poisonCloud', tx + rand(-70, 70), tg.y, 1.0, {color:'#b6ff8a', r:64});
    meleeAoe(p, tx, tg.y, 105, A * 30, {kb:80});
    skBloom(tx, tg.y - 30, 150, '#7ed957', 16);
    skBloomRing(tx, tg.y, 130, 8, '#b6ff8a', 60);
    skShake(7, 0.05, '#7ed957');
    /* 毒伤：3 段 */
    for(let t = 0; t < 3; t++) skAt(360 + t * 340, ()=>{
      meleeAoe(p, tg.x, tg.y, 96, A * 9, {kb:0});
      addEffect('poisonCloud', tg.x + rand(-40, 40), tg.y, 0.5, {color:'#b6ff8a', r:52});
      spawnParticles(tg.x + rand(-40, 40), tg.y - rand(10, 60), 6, {color:'#b6ff8a', angle:-Math.PI/2, spread:1.2, spMin:20, spMax:80, lifeMin:0.3, lifeMax:0.6, sizeMin:3, sizeMax:6, grav:-60});
    });
  });
}

/* 2 百草缠身 */
function castHerbVines(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  /* ★ 藤蔓一路长到目标脚下，不再只长在身前 */
  const tg = skAim(p, 180);
  skCastPose(p, 0.62, '藤 缠 百 草', '#7ed957', 38);
  skCastAura(p, 0.62, '#7ed957', 4);
  for(let i = 0; i < 6; i++){
    skAt(80 + i * 62, ()=>{
      const s = skSpot(p, tg, 90 + i * 56, 640);
      const vx = clamp(s.x, WORLD_L + 40, WORLD_R - 40);
      if(i === 1 || i === 3 || i === 5) herbDeposit(p, 'vine', vx, s.y, i === 5 ? 95 : 68, i === 5 ? 7.5 : 6, 1);   /* ★v177 沿途留下藤蔓场 */
      if(s.far) skTravel(p, vx, s.y, '#7ed957', 3);
      addEffect('vine', vx, s.y + 4, 0.75, {color:'#7ed957', color2:'#d8ff9a', h:110 + i * 8, n:3});
      addEffect('hitRing', vx, s.y, 0.3, {color:'#d8ff9a', r:38});
      meleeHitRect(p, vx, s.y, 82, 150, A * 20, {kb:40});
      skBurst(vx, s.y - 40 - ((s.ref && s.ref.h) || 0), '#7ed957', 6, {grav:120, spMin:60, spMax:200});
      /* 藤蔓破土带起的泥土与草屑 */
      spawnParticles(vx, s.y, 4, {color:i % 2 ? '#d8ff9a' : '#7ed957', angle:-Math.PI / 2, spread:1.1,
        spMin:80, spMax:260, lifeMin:0.25, lifeMax:0.55, sizeMin:2, sizeMax:6, grav:300});
      skShake(4, 0, '#7ed957');
    });
  }
  skAt(470, ()=>{
    /* ★ 缠绕判定以目标实时位置为准 */
    const cx = tg.x, cy = tg.y;
    herbDeposit(p, 'vine', cx, cy, 108, 8, 1);   /* ★v177 落点大藤蔓场 */
    for(let e of G.enemies){
      if(!e.alive) continue;
      if(Math.abs(e.x - cx) < 300 && Math.abs(e.y - cy) < 70){
        e.rootT = Math.max(e.rootT || 0, abnDur(1.4));
        spawnText(e.x, e.y, 130, '缠绕', '#7ed957', 18);
      }
    }
  });
}

/* 3 生死符 */
function castHerbLifeDeath(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 300);
  skCastPose(p, 0.8, '七 毒 噬 骨', '#b388ff', 40);
  skCastAura(p, 0.8, '#b388ff', 4);
  addEffect('hitRing', p.x, p.y, 0.7, {color:'#b388ff', r:68});
  /* ★ 七枚毒丹绕着目标盘旋（跟着目标走） */
  addEffect('pillOrbit', tg.x, tg.y, 1.2, {color:'#b388ff', color2:'#7ed957', n:7, r:112, h:74, size:12, speed:2.8});
  addEffect('pillOrbit', tg.x, tg.y, 1.2, {color:'#7ed957', color2:'#b388ff', n:7, r:74, h:40, size:9, speed:-3.6});
  /* ★ 七枚毒丹绕着目标盘旋，逐一炸开蚀骨（跟着目标移动） */
  for(let i = 0; i < 7; i++){
    skAt(180 + i * 120, ()=>{
      const ox = clamp(tg.x, WORLD_L + 60, WORLD_R - 60), oy = tg.y;
      const a = i / 7 * TAU + G.t * 1.4;
      const sx = ox + Math.cos(a) * 96, sy = oy - 46 + Math.sin(a) * 42;
      /* 毒丹本体：紫绿双色核心 */
      addEffect('hitRing', sx, sy, 0.34, {color:'#b388ff', r:30});
      addEffect('emberBurst', sx, sy, 0.42, {color:'#b388ff', r:104, n:8, rot:rand(0, TAU)});
      /* 毒丹从施法者飞向目标 */
      skTravel(p, sx, sy, '#b388ff', 3);
      meleeAoe(p, sx, sy, 74, A * 26, {kb:30});
      spawnParticles(sx, sy, 4, {color:i % 2 ? '#b388ff' : '#7ed957', angle:rand(0, TAU), spread:0.7,
        spMin:70, spMax:230, lifeMin:0.22, lifeMax:0.5, sizeMin:2, sizeMax:6, grav:180});
      skShake(5, 0.02, '#b388ff');
    });
  }
  skAt(1000, ()=>{
    /* 七毒齐爆：毒雾化作骨蚀之环 */
    const cx = clamp(tg.x, WORLD_L + 60, WORLD_R - 60), cy = tg.y;
    herbDeposit(p, 'fire', cx, cy, 120, 6, 2);   /* ★v177 毒火落地：引爆毒浆/藤蔓并留灼地 */
    meleeAoe(p, cx, cy, 130, A * 34, {kb:60});
    addEffect('emberBurst', cx, cy - 26, 0.9, {color:'#b388ff', r:270, n:24, rot:rand(0, TAU)});
    addEffect('shockWave', cx, cy + 2, 0.8, {facing:p.facing, r:340, color:'#8a5ad9'});
    addEffect('poisonCloud', cx, cy, 1.0, {color:'#8a5ad9', r:130});
    for(const e of G.enemies){
      if(e.alive && Math.abs(e.x - cx) < 160 && Math.abs(e.y - cy) < 70){
        e.rootT = Math.max(e.rootT || 0, abnDur(2.0));
        spawnText(e.x, e.y, 150, '蚀骨', '#b388ff', 20);
      }
    }
    skBloom(cx, cy - 40, 130, '#b388ff', 14);
    skShake(13, 0.12, '#b388ff');
  });
}

/* 4 九花玉露 */
function castHerbDew(){
  const p = currentSkillCaster || G.player; playSound('skillCast'); playSound('heal');
  const A = skillAtkVal(p);
  skCastPose(p, 0.9, '九 花 玉 露 丸', '#ffe9a8', 40);
  skCastAura(p, 0.9, '#ffe9a8', 4);
  addEffect('lotusBurst', p.x, p.y, 1.2, {colors:['#ffe9a8','#7ed957','#d8ff9a','#fff6c8','#b6ff8a','#ffd166','#eaffd0'], r:170, rotateSpeed:2.2});
  addEffect('dharmaWheel', p.x, p.y, 1.3, {color:'#ffe9a8', r:160});
  /* ★ 九花玉露丸 = 九枚丹丸绕身旋转后化作甘霖 */
  addEffect('pillOrbit', p.x, p.y, 1.2, {color:'#ffe9a8', color2:'#7ed957', n:9, r:120, h:80, size:13, speed:2.4});
  addEffect('pillOrbit', p.x, p.y, 1.2, {color:'#7ed957', color2:'#fff6c8', n:9, r:82, h:48, size:10, speed:-3.2});
  for(let i = 0; i < 18; i++){
    skAt(i * 45, ()=>{
      const a = i / 18 * TAU;
      spawnParticles(p.x + Math.cos(a) * 60, p.y - 50 + Math.sin(a) * 26, 2, {color:i % 2 ? '#ffe9a8' : '#7ed957', angle:-Math.PI/2 - a * 0.2, spread:0.5, spMin:40, spMax:140, lifeMin:0.4, lifeMax:0.9, sizeMin:3, sizeMax:7, grav:-140});
    });
  }
  skAt(300, ()=>{
    herbDeposit(p, 'dew', p.x, p.y, 95, 8, 3);   /* ★v177 药露留地：遇藤开回血花 */
    if(G.isPvp){
      /* ★ PK：九花玉露转为「吸取」——自愈少量气血，同时抽走对手的气血 */
      const foe = (p === G.player) ? G.player2 : G.player;
      let healed = 0, drained = 0;
      if(foe && !foe.dead){
        drained = p.maxHp * 0.06 + A * 14;
        damagePvpPlayer(foe, drained, p, {kb:110});
        healed = Math.min((p.maxHp - p.hp)/PVP_HEAL_SCALE, p.maxHp * 0.08 + A * 6);
        healed = pvpHeal(p, Math.max(4, healed));
        skDrain(p, foe, '#7ed957');
        spawnText(foe.x, foe.y, 170, '吸取', '#b6ff8a', 22);
      } else {
        healed = Math.min((p.maxHp - p.hp)/PVP_HEAL_SCALE, p.maxHp * 0.22);
        healed = pvpHeal(p, healed);
      }
      p.mp = Math.min(p.maxMp, p.mp + 30);
      if(healed >= 1) spawnText(p.x, p.y, 190, '+' + Math.round(healed), '#7ed957', 28);
      addEffect('explosion', p.x, p.y, 0.6, {color:'#ffe9a8', r:144});
      addEffect('emberBurst', p.x, p.y - 26, 0.7, {color:'#ffe9a8', r:240, n:20, rot:rand(0, TAU)});
      skBloom(p.x, p.y - 52, 140, '#ffe9a8', 14, 0.5);   /* 治疗用光爆，不用光球 */
      skShake(8, 0.08, '#ffe9a8');
      return;
    }
    meleeAoe(p, p.x, p.y, 220, A * 45, {kb:260, launch:true});
    pvpHeal(p, p.maxHp * 0.22);
    p.mp = Math.min(p.maxMp, p.mp + 30);
    /* ★ 组队：同一治疗光环也覆盖附近队友 */
    try{ if(window.ONLINE && ONLINE.healAllies) ONLINE.healAllies(0.22, 300); }catch(e){}
    spawnText(p.x, p.y, 190, '+' + Math.round(p.maxHp * 0.22), '#7ed957', 30);
    addEffect('explosion', p.x, p.y, 0.6, {color:'#ffe9a8', r:144});
    addEffect('emberBurst', p.x, p.y - 26, 0.7, {color:'#ffe9a8', r:240, n:20, rot:rand(0, TAU)});
    addEffect('shockWave', p.x, p.y + 2, 0.6, {facing:p.facing, r:280, color:'#b6ff8a'});
    skBloom(p.x, p.y - 52, 160, '#ffe9a8', 16, 0.55);
    skShake(9, 0.1, '#ffe9a8');
  });
}

/* 5 千蛛万毒手 */
function castHerbSpider(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 260);
  skCastPose(p, 1.0, '千 蛛 万 毒', '#b388ff', 40);
  skCastAura(p, 1.0, '#b388ff', 4);
  const _cx = () => clamp(tg.x, WORLD_L + 80, WORLD_R - 80);
  herbDeposit(p, 'poison', _cx(), tg.y, 105, 7, 4);   /* ★v177 蛛毒落地点留下毒浆 */
  addEffect('hitRing', _cx(), tg.y, 1.0, {color:'#b388ff', r:128});
  /* ★ 毒蛛自地底成群爬出，扑向目标 */
  addEffect('spiderSwarm', p.x, p.y, 1.0, {facing:p.facing, n:7, reach:300, size:17, color:'#b388ff', color2:'#7ed957'});
  addEffect('spiderSwarm', p.x + p.facing * 120, p.y, 0.9, {facing:p.facing, n:6, reach:240, size:14, color:'#7ed957', color2:'#b388ff'});
  /* ★ v54 性能：毒点 8→6，每点粒子 6→3 */
  for(let i = 0; i < 6; i++){
    skAt(120 + i * 125, ()=>{
      const a = i / 6 * TAU;
      /* ★ 毒点跟随目标，每处落毒都炸开一团紫雾 */
      const bx = clamp(skSpot(p, tg, 0, 620).x, WORLD_L + 80, WORLD_R - 80);
      const sx = bx + Math.cos(a) * 130, sy = tg.y + Math.sin(a) * 56;
      addEffect('poisonCloud', sx, sy, 0.7, {color:'#b388ff', r:54});
      addEffect('emberBurst', sx, sy - 18, 0.42, {color:'#b388ff', r:96, n:10, rot:rand(0, TAU)});
      for(let j = 0; j < 3; j++){
        const aa = j / 3 * TAU + rand(0, 1);
        spawnParticles(sx, sy, 1, {color:'#b388ff', angle:aa, spread:0.35, spMin:60, spMax:190, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:5, grav:200});
      }
      spawnText(sx, sy, 110, '毒', '#b388ff', 16);
      meleeAoe(p, sx, sy, 58, A * 14, {kb:0});
      skShake(5, 0, '#b388ff');
    });
  }
  /* ★ v54 性能：毒发段 6→4（总时长不变，间隔拉长） */
  for(let t = 0; t < 4; t++) skAt(1000 + t * 560, ()=>{
    const bx = clamp(skSpot(p, tg, 0, 620).x, WORLD_L + 80, WORLD_R - 80);
    meleeAoe(p, bx, tg.y, 175, A * 10, {kb:0});
    addEffect('poisonCloud', bx + rand(-70, 70), tg.y, 0.6, {color:'#b388ff', r:60});
    if(t === 0) addEffect('emberBurst', bx, tg.y - 24, 0.9, {color:'#b388ff', r:260, n:22, rot:rand(0, TAU)});
  });
}

/* 6 神农百草 */
function castHerbShennong(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  skCastPose(p, 1.5, '万 物 归 毒', '#b6ff8a', 46);
  skCastAura(p, 1.5, '#b6ff8a', 4);
  addEffect('skyPillar', p.x, p.y, 1.8, {height:820, color:'#7ed957'});
  addEffect('dharmaWheel', p.x, p.y, 2.0, {color:'#d8ff9a', r:260});
  addEffect('lotusBurst', p.x, p.y, 2.0, {colors:['#7ed957','#d8ff9a','#fff6c8','#b6ff8a','#ffe9a8','#4aa03a','#eaffd0'], r:260, rotateSpeed:1.6});
  /* ★ 万物归毒：十二枚药丹绕身，一念生一念枯 */
  addEffect('pillOrbit', p.x, p.y, 1.8, {color:'#7ed957', color2:'#b388ff', n:9, r:190, h:120, size:15, speed:2.0});
  addEffect('pillOrbit', p.x, p.y, 1.8, {color:'#b388ff', color2:'#d8ff9a', n:6, r:130, h:70, size:11, speed:-2.8});
  /* 百草自地面疯长 */
  /* ★ v54 性能：百草 14→10 株（间距拉开，覆盖范围不变） */
  for(let i = 0; i < 10; i++){
    skAt(i * 96, ()=>{
      const bx = p.x + (i - 4.5) * 64;
      addEffect('vine', clamp(bx, WORLD_L + 30, WORLD_R - 30), p.y + 6, 1.0, {color:i % 3 ? '#7ed957' : '#d8ff9a', h:130 + (i % 4) * 30, n:2});
      meleeAoe(p, bx, p.y, 58, A * 16, {kb:20});
      skBurst(bx, p.y - 60, '#7ed957', 3, {grav:-80});
    });
  }
  skAt(900, ()=>{
    herbDeposit(p, 'fire', p.x, p.y, 230, 8, 5);   /* ★v177 归毒之火：范围内毒浆/藤蔓全部反应 */
    herbDeposit(p, 'poison', p.x, p.y, 180, 8, 5);
    meleeAoe(p, p.x, p.y, 520, A * 200, {kb:420, launch:true});
    if(G.isPvp){
      /* ★ PK：神农百草同样走「吸取」——少量自愈 + 抽血 */
      const foe = (p === G.player) ? G.player2 : G.player;
      let healed = 0;
      if(foe && !foe.dead){
        damagePvpPlayer(foe, p.maxHp * 0.10 + A * 30, p, {kb:200});
        healed = Math.min((p.maxHp - p.hp)/PVP_HEAL_SCALE, p.maxHp * 0.12 + A * 10);
        healed = pvpHeal(p, Math.max(8, healed));
        skDrain(p, foe, '#b6ff8a');
        spawnText(foe.x, foe.y, 180, '百草噬命', '#b6ff8a', 24);
      } else {
        healed = Math.min((p.maxHp - p.hp)/PVP_HEAL_SCALE, p.maxHp * 0.35);
        healed = pvpHeal(p, healed);
      }
      p.mp = Math.min(p.maxMp, p.mp + 50);
      if(healed >= 1) spawnText(p.x, p.y, 210, '+' + Math.round(healed), '#7ed957', 30);
    } else {
      pvpHeal(p, p.maxHp * 0.35);
      p.mp = Math.min(p.maxMp, p.mp + 50);
      try{ if(window.ONLINE && ONLINE.healAllies) ONLINE.healAllies(0.35, 360); }catch(e){}
      spawnText(p.x, p.y, 220, '+' + Math.round(p.maxHp * 0.35), '#7ed957', 34);
    }
    addEffect('explosion', p.x, p.y, 1.1, {color:'#b6ff8a', r:302});
    addEffect('emberBurst', p.x, p.y - 30, 1.2, {color:'#b6ff8a', r:460, n:30, rot:rand(0, TAU)});
    addEffect('shockWave', p.x, p.y + 2, 1.0, {facing:p.facing, r:560, color:'#d8ff9a'});
    skBloomRing(p.x, p.y, 190, 10, '#d8ff9a', 80);
    skShake(30, 0.4, '#b6ff8a');
    fxHitstop(0.12);
  });
}

/* ---------------- 撼山者 ---------------- */
/* 1 劈山式（重做）：抡斧砸地 → 裂地波沿地面推进，远处自动劈过去 */
/* ============================================================
   ★ 撼山者（斧）专用：瞬影贴身 + 手中这把斧挥击
   斧系是纯近战职业：以前的技能虽然把伤害算在敌人身上，
   但人还站在原地远远地“隔空砸”，看着就是打不到。
   现在放技能先「瞬影」闪到敌人身侧，再用手里的斧头抡过去，
   伤害同时绑敌人活坐标，斧落人倒。 */
function axeBlinkTo(p, tg, dist){
  if(!tg || !tg.has || !tg.ref) return false;
  const ref = tg.ref;
  if(!skAlive(ref)) return false;
  const D = dist || 92;
  const side = (p.x <= ref.x) ? -1 : 1;            /* 从哪边来就站哪边，不穿身 */
  const bx = clamp(ref.x + side * D, WORLD_L + 56, WORLD_R - 56);
  const by = clamp(ref.y, GY_TOP + 20, GY_BOTTOM);
  if(Math.abs(bx - p.x) < 34 && Math.abs(by - p.y) < 10) return false;   /* 已经贴脸 */
  /* 瞬身残影（撼山者本体） */
  for(let i = 1; i <= 3; i++){
    addEffect('afterImage', p.x + (bx - p.x) * i / 4, p.y + (by - p.y) * i / 4, 0.26,
      {facing:p.facing, weaponIdx:p.weaponIdx, spriteKey:'axe', anim:'run',
       alpha:0.5 - i * 0.09, color:'#ffb04a'});
  }
  addEffect('lightBloom', p.x, p.y - 70, 0.3, {r:80, rays:10, color:'#ffb04a'});
  p.x = bx; p.y = laneY(entLane(ref)); p.lane = entLane(ref); p.h = 0; p.vy = 0; p.kx = 0; p.launchT = 0; /* ★ v80：瞬身落点吸附目标轨道 */
  p.facing = (ref.x >= p.x) ? 1 : -1;
  addEffect('lightBloom', p.x, p.y - 66, 0.38, {r:110, rays:12, color:'#ffd08a'});
  addEffect('hitRing', p.x, p.y, 0.28, {color:'#ffd08a', r:70});
  return true;
}
/* 在施法者身前抡出「手中这把斧」：a0/a1 是起止角度 */
function axeSwingFx(p, scale, dur, a0, a1, color){
  const fc = p.facing || 1;
  addEffect('axeSwing', p.x + fc * 16, p.y, dur || 0.4,
    {facing:fc, scale:scale || 1.7, color:color || '#ffb04a',
     a0:(a0 === undefined ? -2.1 : a0), a1:(a1 === undefined ? 0.62 : a1)});
}

/* 1 劈山式 */
function castAxeSplit(){
  /* 劈山式：瞬影贴脸 → 举斧过顶 → 一斧竖劈，斧刃砸在敌人身上 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 180);
  const tx = () => clamp(tg.x, WORLD_L + 50, WORLD_R - 50);
  const ty = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 205, '劈 山 式', '#ffb04a', 42);
  p.action = { type:'storm', dur:0.6, t:0 };

  /* ① 瞬影贴身 */
  skAt(70, ()=>{ if(!G || gameState !== 'playing') return; axeBlinkTo(p, tg, 88); });
  /* ② 举斧过顶（手中斧） */
  skAt(250, ()=>{
    if(!G || gameState !== 'playing') return;
    p.facing = tx() >= p.x ? 1 : -1;
    axeSwingFx(p, 1.3, 0.2, -2.65, -2.1);
  });
  /* ③ 落斧：判定就在敌人脚下 */
  skAt(540, ()=>{
    if(!G || gameState !== 'playing') return;
    playSound('bladeSwing');
    p.facing = tx() >= p.x ? 1 : -1;
    axeSwingFx(p, 2.0, 0.34, -2.15, 0.75);
    addEffect('groundCrack', tx(), ty(), 1.0, {angle:p.facing > 0 ? 0 : Math.PI, color:'#ffb04a'});
    addEffect('hitRing', tx(), ty(), 0.5, {color:'#ffd08a', r:150});
    meleeAoe(p, tx(), ty(), 170, A*70, {kb:520, launch:true});
    skShake(20, 0.28, '#ffb04a');
    fxHitstop(0.08);
  });
}

/* 2 三板斧 */
function castAxeThree(){
  /* 三板斧（《隋唐演义》程咬金）：劈脑门 → 鬼剔牙 → 掏耳朵。
     ★ 三斧全是「手中这把斧」连着抡，一斧比一斧狠，第四斧没有了 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 200);
  const tx = () => clamp(tg.x, WORLD_L + 50, WORLD_R - 50);
  const ty = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 205, '三 板 斧', '#ffb04a', 40);
  p.action = { type:'storm', dur:0.95, t:0 };
  skAt(60, ()=>{ if(!G || gameState !== 'playing') return; axeBlinkTo(p, tg, 86); });

  const NAME = ['劈 脑 门', '鬼 剔 牙', '掏 耳 朵'];
  const DMG  = [24, 28, 46];
  const A0   = [-2.6, -1.45, -0.55];
  const A1   = [-0.35, 0.15, 0.6];
  for(let i = 0; i < 3; i++){
    skAt(300 + i * 230, ()=>{
      if(!G || gameState !== 'playing') return;
      if(i === 0 && p.action && p.action.type === 'storm') p.action = null;
      playSound('bladeSwing');
      p.facing = tx() >= p.x ? 1 : -1;
      spawnText(p.x, p.y - 130, 120, NAME[i], '#ffd08a', 26);
      /* 三斧：自上而下 / 横撩 / 斜下勾，都是手里那把斧 */
      axeSwingFx(p, 1.8 + i * 0.18, 0.28, A0[i], A1[i]);
      addEffect('slashArc', tx(), ty(), 0.22, {facing:p.facing, color:'#ffb04a', size:1.0 + i * 0.25, typeStr:'blade'});
      if(i === 2){
        addEffect('lightBloom', tx(), ty() - 26, 0.55, {r:190, rays:18, color:'#ffb04a'});
        meleeAoe(p, tx(), ty(), 180, A*DMG[i], {kb:480, launch:true});
        skShake(18, 0.24, '#ffb04a');
        fxHitstop(0.07);
      } else {
        meleeAoe(p, tx(), ty(), 150, A*DMG[i], {kb:160});
        skShake(8, 0.03, '#ffb04a');
      }
    });
  }
}

/* 3 旋风斧 */
function castAxeWhirl(){
  /* 旋风斧（《水浒》李逵）：瞬影冲进怪堆，原地旋身，手中斧绕着身子连抡成环 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 220);
  spawnText(p.x, p.y, 205, '旋 风 斧', '#ffb04a', 40);
  p.action = { type:'storm', dur:1.35, t:0 };
  /* ① 瞬影进场（贴着敌人再转，才转得到人） */
  skAt(60, ()=>{
    if(!G || gameState !== 'playing') return;
    axeBlinkTo(p, tg, 96);
    /* 斧影环绕（真斧模型，内外两圈反向） */
    addEffect('axeOrbit', p.x, p.y, 1.3, {r:118, n:4, spin:8.5, color:'#ffb04a', follow:p});
    addEffect('axeOrbit', p.x, p.y, 1.1, {r:74, n:3, spin:-11, color:'#ffd08a', follow:p});
  });
  let tick = 0;
  const tm = setInterval(()=>{
    if(!G || gameState !== 'playing'){ clearInterval(tm); return; }
    tick++;
    if(tick % 2 === 0){
      /* 旋斩：斧在脚下抡一圈，判定=斧影半径（始终朝着敌人，不左右乱翻） */
      p.facing = (tg.x >= p.x) ? 1 : -1;
      axeSwingFx(p, 1.6, 0.22, -2.5, 0.7);
      meleeAoe(p, p.x, p.y, 150, A*16, {kb:160});
      skShake(5, 0.02, '#ffb04a');
    }
    if(tick >= 10){
      clearInterval(tm);
      addEffect('lightBloom', p.x, p.y - 40, 0.5, {r:200, rays:16, color:'#ffb04a'});
      axeSwingFx(p, 2.2, 0.3, -2.1, 1.0);
      meleeAoe(p, p.x, p.y, 200, A*40, {kb:420, launch:true});
      skShake(14, 0.2, '#ffb04a');
    }
  }, 130);
}

/* 4 巨灵劈山 */
function castAxeMountain(){
  /* 巨灵劈山（《西游记》巨灵神）：瞬影贴脸，双手抡斧横扫，一斧扫平一整排 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 220);
  const tx = () => clamp(tg.x, WORLD_L + 90, WORLD_R - 90);
  const ty = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 205, '巨 灵 劈 山', '#ffb04a', 42);
  p.action = { type:'storm', dur:0.75, t:0 };
  skAt(60, ()=>{ if(!G || gameState !== 'playing') return; axeBlinkTo(p, tg, 104); });
  skAt(660, ()=>{
    if(!G || gameState !== 'playing') return;
    playSound('bladeSwing');
    p.facing = tx() >= p.x ? 1 : -1;
    /* 巨斧横抡：手中斧放大抡过一整条线 */
    axeSwingFx(p, 2.9, 0.34, -1.6, 0.45);
    addEffect('shockWave', tx(), ty() + 2, 0.55, {facing:p.facing, r:300, color:'#ffd08a'});
    addEffect('lightBloom', tx(), ty() - 30, 0.5, {r:200, rays:14, color:'#ffb04a'});
    /* 横扫判定：与斧影同宽 */
    meleeHitRect(p, tx(), ty(), 420, 200, A*90, {kb:520, launch:true});
    meleeHitRect(p, tx(), ty(), 560, 240, A*30, {kb:260});
    skShake(22, 0.3, '#ffb04a');
    fxHitstop(0.08);
  });
}

/* 5 刑天舞干戚 */
function castAxeXingtian(){
  /* 刑天舞干戚（《山海经》）：无头亦舞干戚 —— 战神法相缠身，手中斧连斩不止 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 200);
  const tx = () => clamp(tg.x, WORLD_L + 70, WORLD_R - 70);
  const ty = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 210, '刑 天 舞 干 戚', '#ff8a4a', 44);
  p.action = { type:'storm', dur:1.5, t:0 };
  /* ① 瞬影贴身 + 刑天法相（本体光影，跟着人走） */
  skAt(70, ()=>{
    if(!G || gameState !== 'playing') return;
    axeBlinkTo(p, tg, 92);
    addEffect('asuraAvatar', p.x, p.y, 1.5, {facing:p.facing, color:'#ff8a4a', spriteKey:'axe', anim:'skill', ghostH:140, follow:p, ringR:0, rotSpeed:0});
  });
  /* ② 八段斧斩：手中斧左右交替连挥 */
  for(let i = 0; i < 8; i++){
    skAt(320 + i * 150, ()=>{
      if(!G || gameState !== 'playing') return;
      if(i === 0 && p.action && p.action.type === 'storm') p.action = null;
      p.facing = tx() >= p.x ? 1 : -1;
      playSound('bladeSwing');
      const up = i % 2 === 0;
      axeSwingFx(p, 1.75, 0.24, up ? -2.4 : -0.9, up ? 0.5 : 1.1, '#ff8a4a');
      meleeAoe(p, tx(), ty(), 150, A*14, {kb:120});
      skShake(6, 0.03, '#ff8a4a');
      if(i === 7){
        addEffect('lightBloom', tx(), ty() - 30, 0.6, {r:220, rays:20, color:'#ff8a4a'});
        axeSwingFx(p, 2.4, 0.32, -2.2, 0.95, '#ff8a4a');
        meleeAoe(p, tx(), ty(), 210, A*60, {kb:520, launch:true});
        skShake(20, 0.28, '#ff8a4a');
        fxHitstop(0.08);
      }
    });
  }
}

/* 6 盘古开天 */
function castAxePangu(){
  /* 盘古开天·混沌初判（《三五历纪》）：瞬影立于敌前，一斧劈开天地，清浊自此判 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 240);
  const tx = () => clamp(tg.x, WORLD_L + 120, WORLD_R - 120);
  const ty = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 220, '盘 古 开 天', '#ffe9a8', 52);
  p.action = { type:'storm', dur:1.4, t:0 };
  /* ① 瞬影逼近 + 举斧蓄势 */
  skAt(60, ()=>{ if(!G || gameState !== 'playing') return; axeBlinkTo(p, tg, 112); });
  addEffect('skyCrack', tx(), 70, 1.2, {width:420, color:'#ffe9a8'});
  addEffect('lightBloom', tx(), 120, 0.8, {r:170, rays:16, color:'#ffe9a8'});
  skShake(14, 0.3, '#ffe9a8');
  skAt(700, ()=>{
    if(!G || gameState !== 'playing') return;
    p.facing = tx() >= p.x ? 1 : -1;
    axeSwingFx(p, 1.5, 0.24, -2.85, -2.35, '#ffe9a8');
  });

  skAt(1000, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p.action && p.action.type === 'storm') p.action = null;
    playSound('explosion');
    p.facing = tx() >= p.x ? 1 : -1;
    /* 开天巨斧：手中斧放大成开天斧，竖劈入地 */
    axeSwingFx(p, 3.4, 0.42, -2.35, 0.95, '#ffe9a8');
    addEffect('giganticWeapon', tx(), ty(), 0.9, {weaponType:'axe', color:'#ffe9a8', scale:5.0, rot:Math.PI/2, f:p.facing});
    addEffect('skyPillar', tx(), ty(), 1.3, {height:900, color:'#ffe9a8'});
    addEffect('groundCrack', tx(), ty(), 1.2, {angle:p.facing > 0 ? 0 : Math.PI, color:'#ffe9a8'});
    addEffect('lightBloom', tx(), ty() - 30, 0.8, {r:280, rays:24, color:'#ffe9a8'});
    addEffect('hitRing', tx(), ty(), 0.9, {color:'#fff6c8', r:320});
    meleeAoe(p, tx(), ty(), 260, A*200, {kb:640, launch:true});
    meleeAoe(p, tx(), ty(), 460, A*60, {kb:260});
    skShake(34, 0.5, '#ffe9a8');
    fxHitstop(0.14);
    /* 天地余震 */
    for(let i = 0; i < 2; i++){
      skAt(180 + i * 200, ()=>{
        if(!G || gameState !== 'playing') return;
        addEffect('lightBloom', tx(), ty() - 20, 0.45, {r:220 + i*90, rays:16, color:'#fff6c8'});
        addEffect('shockWave', tx(), ty() + 2, 0.5, {facing:p.facing, r:340 + i*120, color:'#ffe9a8'});
      });
    }
  });
}

/* ---------------- 符咒师 ---------------- */
/* 1 定身符 */
function castTalismanBind(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 300);
  /* 起手甩出本命符纸（★ 不再是宝剑——符咒师用符不用剑） */
  /* ★ v55 修复：原写成未定义的 atkVal，导致这一招整段中断、追踪保底也没跑 */
  setTimeout(()=>{ if(G && gameState==='playing') fxWeaponVolley(p, p.x, p.y-60, tg.x, tg.y, 'realTalisman', 7, {color:'#ffe066', speed:1200, dmg:A*3}); }, 110);
  skCastPose(p, 0.6, '定 身 符', '#ffe066', 34);
  skCastAura(p, 0.6, '#ffe066', 4);
  /* 符纸出手：一路旋转飞向目标，身后洒下金粉 */
  for(let i = 0; i < 12; i++){
    skAt(i * 16, ()=>{
      const t = i / 11;
      const px = p.x + (tg.x - p.x) * t, py = p.y - 70 + (tg.y - (p.y)) * t;
      addEffect('talisman', px, py, 0.3, {color:i % 3 ? '#ffe066' : '#ff9a3a', n:1, r:0, rot:G.t * 3 + i});
      spawnParticles(px, py, 2, {color:i % 2 ? '#ffe066' : '#fff6b0', spMin:20, spMax:110, lifeMin:0.2, lifeMax:0.45, sizeMin:2, sizeMax:5, grav:120});
    });
  }
  skAt(200, ()=>{
    const tx = clamp(tg.x, WORLD_L + 60, WORLD_R - 60);
    /* ★ 定身符阵自地面展开，把敌人钉在原地 */
    addEffect('runeCircle', tx, tg.y, 1.6, {color:'#ffe066', color2:'#fff6b0', r:150, n:8, speed:2.4});
    addEffect('talisman', tx, tg.y - 70, 0.6, {color:'#ffe066', n:3, r:26, rise:20});
    addEffect('hitRing', tx, tg.y, 0.45, {color:'#fff6b0', r:60});
    addEffect('emberBurst', tx, tg.y - 24, 0.45, {color:'#ffe066', r:130, n:14, rot:rand(0, TAU)});
    spawnParticles(tx, tg.y - 40, 12, {color:'#ffe066', angle:-Math.PI / 2, spread:1.3, spMin:80, spMax:300, lifeMin:0.3, lifeMax:0.7, sizeMin:2, sizeMax:7, grav:260});
    /* 符阵持续洒落的定身金粉 */
    for(let d = 0; d < 5; d++) skAt(260 + d * 90, ()=>{
      spawnParticles(tx + rand(-70, 70), tg.y - rand(10, 90), 8, {color:d % 2 ? '#ffe066' : '#fff6b0',
        angle:-Math.PI / 2, spread:1.4, spMin:30, spMax:150, lifeMin:0.35, lifeMax:0.8, sizeMin:2, sizeMax:6, grav:200});
    });
    meleeAoe(p, tx, tg.y, 90, A * 25, {kb:0});
    for(const e of G.enemies){
      if(e.alive && Math.abs(e.x - tx) < 110 && Math.abs(e.y - tg.y) < 60){
        e.rootT = Math.max(e.rootT || 0, abnDur(1.6));
        spawnText(e.x, e.y, 150, '定', '#ffe066', 26);
      }
    }
    skShake(6, 0, '#ffe066');
  });
}

/* 2 五雷符 */
function castTalismanThunder(){
  const p = currentSkillCaster || G.player; playSound('skillCast'); playSound('thunder');
  const A = skillAtkVal(p);
  /* ★ 五道雷符沿地面推进，一路追到目标脚下 */
  const tg = skAim(p, 220);
  skCastPose(p, 0.9, '五 雷 符', '#ffe066', 38);
  skCastAura(p, 0.9, '#ffe066', 4);
  /* ★ 五雷符阵：脚下先起一圈雷纹 */
  addEffect('runeCircle', p.x, p.y, 0.9, {color:'#ffe066', color2:'#fff6b0', r:130, n:5, speed:3.0});
  for(let i = 0; i < 5; i++){
    skAt(150 + i * 110, ()=>{
      const s = skStrike(p, tg, 110 + i * 70, 620, '#ffe066');
      const cx = clamp(s.x, WORLD_L + 40, WORLD_R - 40), cy = s.y;
      addEffect('lightning', cx, cy - 20, 0.55, {color:'#ffe066', scale:1.2, fromY:-160});
      addEffect('hitRing', cx, cy, 0.4, {color:'#fff6b0', r:60});
      addEffect('emberBurst', cx, cy - 24, 0.4, {color:'#fff6b0', r:110, n:12, rot:rand(0, TAU)});
      spawnParticles(cx, cy - 30, 5, {color:i % 2 ? '#ffe066' : '#dbe4e8', angle:-Math.PI / 2, spread:1.1,
        spMin:120, spMax:380, lifeMin:0.22, lifeMax:0.5, sizeMin:2, sizeMax:6, grav:340});
      meleeAoe(p, cx, cy, 88, A * 30, {kb:100});
      skBurst(cx, cy - 40, '#ffe066', 6, {grav:260});
      skShake(8, 0.05, '#ffe066');
    });
  }
  skAt(900, ()=>{
    const s = skSpot(p, tg, 260, 680);
    const cx = clamp(s.x, WORLD_L + 40, WORLD_R - 40), cy = s.y;
    meleeAoe(p, cx, cy, 240, A * 45, {kb:200});
    /* ★★ v64 全屏落雷：角色站立引雷，多道分叉闪电从天劈向目标区域（稳定不闪的分形闪电） */
    const seed = Math.floor((G.t||0)*1000) % 9999;
    addEffect('chainLightning', cx, cy, 0.75, {color:'#ffe066', core:'#ffffff', branches:3, seed:seed, drop:640});
    addEffect('chainLightning', cx - 120, cy, 0.62, {color:'#bfe0ff', core:'#ffffff', branches:2, seed:seed+77, drop:520});
    addEffect('chainLightning', cx + 130, cy, 0.62, {color:'#bfe0ff', core:'#ffffff', branches:2, seed:seed+233, drop:560});
    addEffect('explosion', cx, cy, 0.6, {color:'#fff6b0', r:144});
    skShake(16, 0.18, '#ffe066');
    G.flash = Math.max(G.flash||0, 0.22); G.hitFlashColor='#fff6b0';
  });
}

/* 3 万符朝宗 */
function castTalismanRain(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 220);
  skCastPose(p, 1.4, '万 符 朝 宗', '#ffe066', 42);
  skCastAura(p, 1.4, '#ffe066', 4);
  addEffect('skyGlow', tg.x, tg.y, 1.4, {color:'#ffe066', r:280});
  for(let i = 0; i < 18; i++){
    skAt(i * 66, ()=>{
      const cx = clamp(tg.x + rand(-250, 250), WORLD_L + 30, WORLD_R - 30);
      const cy = tg.y + rand(-40, 40);
      addEffect('talisman', cx, 80, 0.5, {color:i % 4 ? '#ffe066' : '#ff9a3a', n:1, r:0, rise:-320, rot:rand(0, TAU)});
      meleeAoe(p, cx, cy, 70, A * 12, {kb:30});
      /* ★ 每片符落地都有一小簇炸开的金光，不再只是几个小点 */
      addEffect('emberBurst', cx, cy - 20, 0.38, {color:i % 3 ? '#ffe066' : '#ff9a3a', r:76, n:9, rot:rand(0, TAU)});
      addEffect('hitRing', cx, cy, 0.3, {color:'#fff6b0', r:34});
      spawnParticles(cx, cy - 40, 3, {color:'#ffe066', angle:-Math.PI/2, spread:1.1, spMin:60, spMax:230, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:6, grav:240});
    });
  }
  skAt(1300, ()=>{
    meleeAoe(p, tg.x, tg.y, 290, A * 60, {kb:240, launch:true});
    addEffect('explosion', tg.x, tg.y, 0.8, {color:'#ffe066', r:202});
    addEffect('emberBurst', tg.x, tg.y - 26, 1.0, {color:'#ffe066', r:340, n:26, rot:rand(0, TAU)});
    addEffect('shockWave', tg.x, tg.y + 2, 0.8, {facing:p.facing, r:420, color:'#fff6b0'});
    skBloomRing(tg.x, tg.y, 190, 10, '#ffe066', 80);
    skShake(18, 0.2, '#ffe066');
  });
}

/* 4 神剑御雷真诀 */
function castTalismanSword(){
  const p = currentSkillCaster || G.player; playSound('skillCast'); playSound('thunder');
  const A = skillAtkVal(p);
  const tg = skAim(p, 280);
  skCastPose(p, 1.1, '神 剑 御 雷 真 诀', '#b6cbd6', 40);
  skCastAura(p, 1.1, '#b6cbd6', 4);
  /* ★ 雷云在目标头顶汇聚（跟着目标走） */
  skAt(40, ()=>{
    addEffect('skyCrack', clamp(tg.x, WORLD_L + 60, WORLD_R - 60), 80, 1.0, {width:280, color:'#b6cbd6'});
  });
  for(let i = 0; i < 12; i++){
    skAt(i * 50, ()=>{
      const cx = clamp(tg.x, WORLD_L + 60, WORLD_R - 60);
      const a = i / 12 * TAU;
      spawnParticles(cx + Math.cos(a) * 90, tg.y - 210 + Math.sin(a) * 52, 1,
        {color:i % 2 ? '#b6cbd6' : '#dbe4e8', angle:a + Math.PI, spread:0.3, spMin:90, spMax:230, lifeMin:0.2, lifeMax:0.45, sizeMin:2, sizeMax:6, grav:0});
      if(i % 3 === 0) addEffect('hitRing', cx + Math.cos(a) * 60, tg.y - 210 + Math.sin(a) * 34, 0.3, {color:'#b6cbd6', r:22});
    });
  }
  skAt(620, ()=>{
    /* ★ 气剑落到目标身上，剑尖朝下 */
    const cx = clamp(tg.x, WORLD_L + 60, WORLD_R - 60), cy = tg.y;
    addEffect('giganticSword', cx, cy - 40, 0.9, {color:'#b6cbd6', scale:2.6, tipDown:true});
    addEffect('lightning', cx, cy - 40, 0.7, {color:'#cddde4', scale:1.8, fromY:-220});
    addEffect('spearLine', p.x, p.y - 60, 0.5, {endX:cx, endY:cy - 60, color:'#cddde4', width:14});
    addEffect('emberBurst', cx, cy - 40, 0.6, {color:'#b6cbd6', r:210, n:20, rot:rand(0, TAU)});
    addEffect('explosion', cx, cy, 0.7, {color:'#cddde4', r:122});
    meleeHitRect(p, cx, cy, 420, 260, A * 75, {kb:380, launch:true});
    skBloom(cx, cy - 60, 190, '#b6cbd6', 18);
    skBloomRing(cx, cy, 160, 10, '#cddde4', 70);
    skShake(24, 0.34, '#b6cbd6');
    fxHitstop(0.1);
    playSound('explosion');
  });
}

/* 5 急急如律令 */
function castTalismanCommand(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  /* ★ 神将冲锋以目标为终点 */
  const tg = skAim(p, 260);
  skCastPose(p, 1.5, '急 急 如 律 令', '#ffe066', 44);
  skCastAura(p, 1.5, '#ffe066', 4);
  addEffect('dharmaWheel', p.x, p.y, 1.6, {color:'#ffe066', r:220});
  addEffect('gateSlash', p.x, p.y - 60, 0.8, {color:'#ffd166', scale:2.0});
  /* ★ 天兵借法：符阵在目标脚下铺开 */
  addEffect('runeCircle', clamp(tg.x, WORLD_L + 80, WORLD_R - 80), tg.y, 1.5, {color:'#ffd166', color2:'#fff6b0', r:220, n:12, speed:1.6});
  /* 两位神将虚影冲锋 */
  for(let s = 0; s < 2; s++){
    skAt(300 + s * 260, ()=>{
      const dir = s === 0 ? 1 : -1;
      const startX = clamp(skSpot(p, tg, 0, 560).x - dir * 60, WORLD_L + 60, WORLD_R - 60);
      for(let i = 0; i < 12; i++){
        skAt(i * 26, ()=>{
          const cx = startX + dir * (i * 46);
          addEffect('afterImage', cx, tg.y, 0.3, {facing:dir, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.45 - i * 0.02, color:'#ffe066'});
          meleeAoe(p, cx, tg.y, 90, A * 12, {kb:80});
          addEffect('emberBurst', cx, tg.y - 24, 0.32, {color:'#ffe066', r:90, n:8, rot:rand(0, TAU)});
          spawnParticles(cx, tg.y - 50, 2, {color:'#ffe066', angle:dir > 0 ? 0 : Math.PI, spread:0.6, spMin:100, spMax:300, lifeMin:0.2, lifeMax:0.5, sizeMin:3, sizeMax:6, grav:120});
        });
      }
    });
  }
  skAt(1300, ()=>{
    const cx = clamp(skSpot(p, tg, 0, 560).x, WORLD_L + 60, WORLD_R - 60), cy = tg.y;
    meleeAoe(p, cx, cy, 340, A * 80, {kb:320, launch:true});
    addEffect('explosion', cx, cy, 0.9, {color:'#ffe066', r:230});
    addEffect('emberBurst', cx, cy - 26, 1.0, {color:'#ffe066', r:380, n:26, rot:rand(0, TAU)});
    addEffect('shockWave', cx, cy + 2, 0.9, {facing:p.facing, r:460, color:'#fff6b0'});
    skBloomRing(cx, cy, 210, 12, '#ffe066', 80);
    skShake(24, 0.35, '#ffe066');
  });
}

/* 6 万鬼符阵 */
function castTalismanGhosts(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 200);
  skCastPose(p, 1.9, '九 幽 黄 泉', '#b388ff', 46);
  skCastAura(p, 1.9, '#b388ff', 4);
  const _cx = () => clamp(tg.x, WORLD_L + 200, WORLD_R - 200);
  addEffect('dharmaWheel', _cx(), tg.y, 2.0, {color:'#b388ff', r:300});
  addEffect('skyGlow', _cx(), tg.y, 1.8, {color:'#6a3a9a', r:340});
  /* ★ 九幽符阵铺开：双层逆向旋转 */
  addEffect('runeCircle', _cx(), tg.y, 1.9, {color:'#b388ff', color2:'#d0a8ff', r:320, n:12, speed:1.5});
  addEffect('runeCircle', _cx(), tg.y, 1.9, {color:'#6a3a9a', color2:'#cdd8e8', r:210, n:8, speed:-2.6, rot:1.2});
  /* 符阵：外圈符纸旋转 */
  for(let i = 0; i < 12; i++){
    skAt(i * 90, ()=>{
      const a = i / 12 * TAU;
      addEffect('talisman', _cx() + Math.cos(a) * 240, tg.y + Math.sin(a) * 90, 0.8, {color:'#d0a8ff', n:1, r:0, rise:20, rot:a});
      skBurst(_cx() + Math.cos(a) * 200, tg.y + Math.sin(a) * 80, '#b388ff', 3, {grav:-60});
    });
  }
  /* 鬼手分三批破土 */
  for(let wave = 0; wave < 3; wave++){
    skAt(500 + wave * 380, ()=>{
      addEffect('ghostHand', _cx(), tg.y + 18, 0.9, {color:'#cdd8e8', n:5, gap:56});
      addEffect('emberBurst', _cx(), tg.y - 26, 0.7, {color:'#b388ff', r:220, n:18, rot:rand(0, TAU)});
      /* 鬼气翻涌 */
      spawnParticles(_cx(), tg.y - 20, 8, {color:wave % 2 ? '#b388ff' : '#cdd8e8', angle:-Math.PI / 2, spread:1.2,
        spMin:70, spMax:280, lifeMin:0.35, lifeMax:0.85, sizeMin:3, sizeMax:8, grav:-90});
      meleeAoe(p, _cx(), tg.y, 210, A * 42, {kb:120});
      for(const e of G.enemies){
        if(e.alive && Math.abs(e.x - _cx()) < 240 && Math.abs(e.y - tg.y) < 80){
          e.rootT = Math.max(e.rootT || 0, abnDur(1.2));
        }
      }
      skShake(10, 0.06, '#b388ff');
      playSound('impact');
    });
  }
  skAt(1750, ()=>{
    meleeAoe(p, _cx(), tg.y, 330, A * 190, {kb:460, launch:true});
    addEffect('explosion', _cx(), tg.y, 1.1, {color:'#b388ff', r:259});
    addEffect('skyCrack', _cx(), 80, 1.2, {width:420, color:'#b388ff'});
    skBloom(_cx(), tg.y - 60, 210, '#b388ff', 20);
    skShake(30, 0.45, '#b388ff');
    fxHitstop(0.12);
  });
}

/* ---------------- 丹道师 ---------------- */
/* 1 丹火 */
function castCauldronFire(){
  /* 掷鼎（丹道师根本功）：本命鼎脱手旋转飞出，砸中即炸开炉火。
     ★ 只有鼎这一个模型在飞，命中处一道光爆，不再撒火星 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 200);
  const tx = () => clamp(tg.x, WORLD_L + 60, WORLD_R - 60);
  const ty = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 200, '掷 鼎', '#ff7a4a', 38);
  p.action = { type:'cast', dur:0.35, t:0 };
  skAt(180, ()=>{
    if(!G || gameState !== 'playing') return;
    playSound('skillCast');
    G.projectiles.push({ kind:'realCauldron', x:p.x + p.facing*46, y:p.y - 14, h:34, vx:p.facing*860, vy:0,
      life:1.0, w:130, hh:100, dmg:A*34, pierce:99, hitSet:new Set(), rot:0, scale:1.25,
      color:'#ff7a4a', owner:p });
    addEffect('lightBloom', p.x + p.facing*46, p.y - 48, 0.3, {r:70, rays:10, color:'#ffb04a'});
    skShake(5, 0.02, '#ff7a4a');
  });
  /* 落点余火：鼎砸到的地方留三堆火（接触会持续掉血） */
  for(let i = 0; i < 3; i++){
    skAt(520 + i*150, ()=>{
      if(!G || gameState !== 'playing') return;
      const cx = clamp(tg.x + (i-1)*80, WORLD_L + 40, WORLD_R - 40);
      addEffect('groundFire', cx, ty(), 0.6, {color:'#ff7a4a'});
      meleeAoe(p, cx, ty(), 90, A*8, {kb:40});
    });
  }
}

/* 2 鼎镇压 */
function castCauldronSlam(){
  /* 鼎镇山河：本命鼎腾空放大，当头压落，鼎口喷出一圈炉火。
     ★ 巨鼎下落 + 落地火环，判定与鼎口同宽 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 220);
  const tx = () => clamp(tg.x, WORLD_L + 90, WORLD_R - 90);
  const ty = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 205, '鼎 镇 山 河', '#ffb04a', 42);
  p.action = { type:'cast', dur:0.6, t:0 };
  /* 鼎腾空 */
  addEffect('lightBloom', p.x, p.y - 90, 0.5, {r:90, rays:10, color:'#ffb04a'});

  skAt(560, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p.action && p.action.type === 'cast') p.action = null;
    playSound('impact');
    /* 巨鼎砸落（鼎本体，三足朝下） */
    addEffect('cauldron', tx(), ty(), 0.85, {color:'#ff7a4a', scale:3.2});
    addEffect('hitRing', tx(), ty(), 0.7, {color:'#ffd08a', r:220});
    addEffect('lightBloom', tx(), ty() - 24, 0.5, {r:190, rays:16, color:'#ff7a4a'});
    addEffect('shockWave', tx(), ty() + 2, 0.6, {facing:p.facing, r:280, color:'#ffb04a'});
    meleeAoe(p, tx(), ty(), 210, A*80, {kb:480, launch:true});
    /* 鼎口喷火：四堆火围成一圈（接触持续掉血） */
    for(let d = 0; d < 4; d++){
      const off = (d - 1.5) * 96;
      addEffect('groundFire', tx() + off, ty(), 1.4, {color:'#ff7a4a'});
    }
    skShake(24, 0.34, '#ff7a4a');
    fxHitstop(0.08);
  });
}

/* 3 三昧金丹（真火凝丹） */
function castCauldronSamadhi(){
  /* 三昧金丹：三枚金丹依次飞出，命中处炸开成一朵火莲。
     ★ 金丹 → 火莲，全是模型，不用粒子堆火 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 210);
  const tx = () => clamp(tg.x, WORLD_L + 70, WORLD_R - 70);
  const ty = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 205, '三 昧 金 丹', '#ff5a2a', 42);
  p.action = { type:'cast', dur:1.0, t:0 };
  skCastAura(p, 0.8, '#ff5a2a', 2);

  for(let i = 0; i < 3; i++){
    skAt(260 + i * 300, ()=>{
      if(!G || gameState !== 'playing') return;
      if(i === 0 && p.action && p.action.type === 'cast') p.action = null;
      playSound('skillCast');
      /* 金丹出手 */
      const sx = p.x + p.facing*38, sy = p.y - 70;
      const ang = Math.atan2((ty() - 30) - sy, tx() - sx);
      const spd = 900;
      G.projectiles.push({ kind:'realPill', x:sx, y:sy, h:1,
        vx:Math.cos(ang)*spd, vy:Math.sin(ang)*spd, life:1.0, w:90, hh:76,
        dmg:A*26, pierce:1, hitSet:new Set(), rot:ang, scale:1.6,
        color:'#ff5a2a', owner:p });
      /* 到点炸开火莲 */
      skAt(420, ()=>{
        if(!G || gameState !== 'playing') return;
        const bx = tx(), by = ty();
        addEffect('fireLotus', bx, by - 26, 0.8, {scale:1.5, spin:1.3, bloomDur:0.26});
        addEffect('lightBloom', bx, by - 24, 0.42, {r:120, rays:12, color:'#ff5a2a'});
        meleeAoe(p, bx, by, 120, A*12, {kb:140});
        addEffect('groundFire', bx, by, 0.9, {color:'#ff7a4a'});
        skShake(8, 0.05, '#ff5a2a');
      });
    });
  }
}

/* 4 九转金丹 */
function castCauldronPill(){
  /* 九转金丹：九枚金丹绕身轮转后入体 —— 疗伤、回蓝、短暂无敌，并炸开护体丹光。
     ★ 金丹绕身用 pillOrbit 模型，不用粒子描边 */
  const p = currentSkillCaster || G.player; playSound('skillCast'); playSound('heal');
  const A = skillAtkVal(p);
  spawnText(p.x, p.y, 210, '九 转 金 丹', '#ffd166', 44);
  p.action = { type:'cast', dur:1.0, t:0 };
  skCastAura(p, 0.8, '#ffd166', 2);
  /* 丹炉虚影 + 九丹绕身（内外两圈反向转） */
  addEffect('cauldron', p.x, p.y, 1.0, {color:'#ffb04a', scale:1.15});
  addEffect('pillOrbit', p.x, p.y, 1.0, {color:'#ffd166', color2:'#fff6c8', n:9, r:118, h:78, size:13, speed:2.6});
  addEffect('pillOrbit', p.x, p.y, 1.0, {color:'#ff7a4a', color2:'#ffd166', n:9, r:76, h:44, size:10, speed:-3.4});

  skAt(620, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p.action && p.action.type === 'cast') p.action = null;
    /* 九丹入体 */
    pvpHeal(p, p.maxHp * 0.25);
    p.mp = Math.min(p.maxMp, p.mp + 40);
    try{ if(window.ONLINE && ONLINE.healAllies) ONLINE.healAllies(0.25, 280); }catch(e){}
    p.invuln = Math.max(p.invuln || 0, 0.9);
    spawnText(p.x, p.y - 40, 180, '+' + Math.round(p.maxHp * 0.25), '#ffd166', 30);
    /* 丹成：护体丹光炸开，近身敌人被震开 */
    addEffect('lightBloom', p.x, p.y - 40, 0.6, {r:230, rays:20, color:'#ffd166'});
    addEffect('hitRing', p.x, p.y, 0.55, {color:'#fff6c8', r:190});
    meleeAoe(p, p.x, p.y, 200, A*50, {kb:320, launch:true});
    skShake(12, 0.14, '#ffd166');
  });
}

/* 5 九丹神火罩（原九龙神火罩：丹道师以丹御火，不再借用飞剑/火龙） */
function castCauldronDragons(){
  /* 九丹神火罩：九枚金丹环罩敌阵，本命鼎倒扣成罩，罩内丹火焚烧。
     ★ 罩子=鼎模型，九丹=pillOrbit，全程无粒子雨 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 240);
  const tx = () => clamp(tg.x, WORLD_L + 170, WORLD_R - 170);
  const ty = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 215, '九 丹 神 火 罩', '#ff5a2a', 44);
  p.action = { type:'cast', dur:1.6, t:0 };
  skCastAura(p, 1.0, '#ff5a2a', 2);
  /* 九丹环阵 */
  addEffect('pillOrbit', tx(), ty(), 1.5, {color:'#ff5a2a', color2:'#ffd166', n:9, r:230, h:120, size:14, speed:2.8});
  addEffect('hitRing', tx(), ty(), 0.5, {color:'#ffd08a', r:230});

  /* 罩成：巨鼎倒扣 + 罩内三段焚炼 */
  skAt(900, ()=>{
    if(!G || gameState !== 'playing') return;
    if(p.action && p.action.type === 'cast') p.action = null;
    playSound('explosion');
    addEffect('cauldron', tx(), ty(), 1.2, {color:'#ff5a2a', scale:3.4});
    addEffect('lightBloom', tx(), ty() - 26, 0.6, {r:230, rays:20, color:'#ff5a2a'});
    meleeAoe(p, tx(), ty(), 260, A*70, {kb:320, launch:true});
    skShake(22, 0.34, '#ff5a2a');
    fxHitstop(0.08);
  });
  /* 罩内焚烧：三波丹火（判定=罩内范围） */
  for(let i = 0; i < 3; i++){
    skAt(1150 + i * 260, ()=>{
      if(!G || gameState !== 'playing') return;
      addEffect('lightBloom', tx(), ty() - 24, 0.4, {r:150 + i*30, rays:12 + i*4, color: i % 2 ? '#ffd166' : '#ff5a2a'});
      meleeAoe(p, tx(), ty(), 240, A*26, {kb:80});
      addEffect('groundFire', tx() + (i-1)*90, ty(), 0.9, {color:'#ff7a4a'});
      skShake(9, 0.06, '#ff5a2a');
    });
  }
}

/* 6 八卦炉·炼天 */
function castCauldronBagua(){
  /* 八卦炉·炼天煮海：以天地为炉 —— 八卦阵纹铺开，本命鼎倒扣，炉火冲天，金丹如雨落下。
     ★ 鼎+金丹+阵纹，粒子只留少量 */
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 240);
  const tx = () => clamp(tg.x, WORLD_L + 140, WORLD_R - 140);
  const ty = () => clamp(tg.y, GY_TOP + 20, GY_BOTTOM);
  spawnText(p.x, p.y, 220, '炼 天 煮 海', '#ffd166', 48);
  p.action = { type:'cast', dur:2.2, t:0 };
  skCastAura(p, 1.4, '#ffd166', 3);
  /* 八卦阵纹铺地 */
  addEffect('dharmaWheel', tx(), ty(), 2.0, {color:'#ff7a4a', r:330});
  addEffect('pillOrbit', tx(), ty(), 1.8, {color:'#ffd166', color2:'#ff5a2a', n:8, r:240, h:150, size:15, speed:1.8});

  /* 炉盖落下：本命鼎倒扣 */
  skAt(800, ()=>{
    if(!G || gameState !== 'playing') return;
    addEffect('cauldron', tx(), ty(), 1.4, {color:'#ffd166', scale:3.6});
    addEffect('lightBloom', tx(), ty() - 26, 0.7, {r:260, rays:22, color:'#ff7a4a'});
    addEffect('shockWave', tx(), ty() + 2, 0.8, {facing:p.facing, r:420, color:'#ffd166'});
    meleeAoe(p, tx(), ty(), 300, A*110, {kb:420, launch:true});
    skShake(28, 0.44, '#ffd166');
    fxHitstop(0.12);
  });
  /* 炉火冲天 + 金丹雨 */
  for(let i = 0; i < 3; i++){
    skAt(1150 + i * 380, ()=>{
      if(!G || gameState !== 'playing') return;
      if(i === 2 && p.action && p.action.type === 'cast') p.action = null;
      /* 一道炉火柱 */
      addEffect('skyPillar', tx() + (i-1)*120, ty(), 0.6, {height:760, color:'#ff5a2a'});
      /* 金丹自炉中喷出，砸向周围 */
      for(let k = 0; k < 3; k++){
        const ox = (k - 1) * 130 + rand(-20, 20);
        G.projectiles.push({ kind:'realPill', x:tx() + ox, y:ty() - 320, h:1,
          vx:0, vy:1250, life:0.4, w:90, hh:120, dmg:A*18, pierce:1,
          hitSet:new Set(), rot:Math.PI/2, scale:1.5, color:'#ffd166', owner:p });
      }
      meleeAoe(p, tx(), ty(), 300, A*26, {kb:120});
      addEffect('groundFire', tx() + (i-1)*140, ty(), 1.0, {color:'#ff7a4a'});
      skShake(12, 0.1, '#ff7a4a');
    });
  }
}

/* ---------------- 琴师 ---------------- */
/* 音刃投射物：紫色音符光刃 */
function zitherShot(p, x, y, tx, ty, dmg, opt){
  opt = opt || {};
  const dx = tx - x, dy = ty - y, dd = Math.hypot(dx, dy) || 1;
  const sp = opt.speed || 880;
  /* ★ 全角度发射：不再压平 vy，初速严格指向目标（可斜上/斜下） */
  const vx = dx / dd * sp, vy0 = dy / dd * sp;
  G.projectiles.push({
    kind:'spellShot', subKind:'zither',
    x, y, h:44, vx, vy: vy0,
    life: opt.life || 1.1, w: 26, hh: 26, dmg, pierce: opt.pierce !== undefined ? opt.pierce : 1,
    hitSet:new Set(), color:'#b388ff', glow:'#d9c2ff', core:'#f0e6ff',
    rot: Math.atan2(vy0, vx), owner:p, trail:true, scale: opt.scale || 1.2,
    homingStr: 9   /* ★ 强智能追踪：飞行全程追着最近敌人 / PK对手拐弯 */
  });
}
/* ================= 琴师（音波涟漪 · 波纹特效） ================= */
/* 影刃残影 */
function shadowAfter(p, x, y, n){
  for(let i = 0; i < (n || 3); i++){
    addEffect('afterImage', x + rand(-30, 30) * i, y, 0.35, {color:'#ff5fa2', facing:p.facing, scale:0.9});
  }
}
/* 暗影拖尾：瞬身路径上散落的暗色残影粒子 */
function shadowTrail(p, x, y){
  for(let i = 0; i < 6; i++){
    spawnParticles(x + rand(-16,16), y - rand(10,100), 1,
      {color:'#2a2438', spMin:20, spMax:80, lifeMin:0.25, lifeMax:0.5, sizeMin:3, sizeMax:7, grav:-60});
  }
}
/* 冰锥投射物 */
function frostShot(p, x, y, tx, ty, dmg, opt){
  opt = opt || {};
  const dx = tx - x, dy = ty - y, dd = Math.hypot(dx, dy) || 1;
  const sp = opt.speed || 860;
  /* ★ 全角度发射：初速严格指向目标（可斜上/斜下），不再压平 */
  const vx = dx / dd * sp, vy0 = dy / dd * sp;
  G.projectiles.push({
    kind:'spellShot', subKind:'frost',
    x, y, h:44, vx, vy: vy0,
    life: opt.life || 1.1, w: 22, hh: 28, dmg, pierce: opt.pierce !== undefined ? opt.pierce : 1,
    hitSet:new Set(), color:'#7fb2ff', glow:'#bfe0ff', core:'#eaf6ff',
    rot: Math.atan2(vy0, vx), owner:p, trail:true, scale: opt.scale || 1.2,
    homingStr: 9   /* ★ 强智能追踪 */
  });
}
/* 定身助手：对敌人与 PK 对手同时生效 */
function stunFoes(p, cx, cy, R, dur, label, color){
  dur = abnDur(dur);   /* ★v210 主动眩晕时长减半 */
  for(const e of G.enemies){
    if(!e.alive) continue;
    const dx = e.x - cx, dy = (e.y - cy) * 2.2;
    if(dx*dx + dy*dy < (R + e.radius) * (R + e.radius)){
      e.hurtT = Math.max(e.hurtT || 0, dur);
      if(label) spawnText(e.x, e.y, 120, label, color || '#fff', 18);
    }
  }
  if(G.isPvp){
    const t = (p === G.player) ? G.player2 : G.player;
    if(t && !t.dead){
      const dx = t.x - cx, dy = (t.y - cy) * 2.2;
      if(dx*dx + dy*dy < (R + 30) * (R + 30)){
        t.hurtT = Math.max(t.hurtT || 0, dur);
        if(label) spawnText(t.x, t.y, 120, label, color || '#fff', 18);
      }
    }
  }
}
/* 音波涟漪：琴师核心视觉 */
function ripple(x, y, dur, o){ addEffect('soundRipple', x, y, dur, o || {}); }
/* 1 高山流水：《列子·汤问》伯牙子期——两道音波先后而至 */
/* ==================== ★★★ v182 焦尾琴：按谱演奏（五音曲谱 + 一步一亮 + 节拍评分） ====================
   1~5 技能不再直接伤害：分别对应宫商角徵羽五个音（无伤害/无蓝耗/无冷却）；
   每局/每次提交后随机抽取传统曲目片段作为曲谱，系统按顺序逐个点亮应弹的音符技能，
   玩家跟着亮起的技能按钮点击；按 6 技能提交，按完成度+节拍度+连击计算伤害倍率。 */
const ZITHER_NOTE_NAMES = ['宫', '商', '角', '徵', '羽'];
const ZITHER_NOTE_FREQS = [261.63, 293.66, 329.63, 392.00, 440.00];
/* 曲库：五声音阶简谱映射 1→宫(0) 2→商(1) 3→角(2) 5→徵(3) 6→羽(4)，片段长度 8~12 音 */
const ZITHER_MELODIES = [
  { name:'沧海一声笑', notes:[2,1,0,1,2,3,4,3, 2,1,0,1,2,3,2,1, 0,1,2,3,4,4,3,2, 1,2,3,2,1,0] },
  { name:'茉莉花',     notes:[2,2,3,4,0,0,4,3, 2,1,2,0, 3,4,4,3,2,1,2] },
  { name:'康定情歌',   notes:[4,3,2,0,1,2,3,2, 1,0,1,2,0, 3,2,1,2,3,4,3,2] },
  { name:'阳关三叠',   notes:[0,1,2,1,0, 1,2,3,2,1, 0,1,2,3,4,3,2,1,0, 2,1,0] },
  { name:'梅花三弄',   notes:[2,3,4,3,2, 1,0,1,2, 3,4,3,2,1,0,1,2,3,2, 1,0] },
  { name:'平沙落雁',   notes:[4,3,2,3,4,2,1,0, 1,2,1,0, 2,3,4,3,2,1,0,1,2,1,0] },
  { name:'高山流水',   notes:[0,1,2,3,4,3,2,1, 0,1,2,3,4,4,3,2, 1,2,3,2,1,0,0,1,2] },
  { name:'紫竹调',     notes:[2,2,3,4,3,2,1,2, 3,2,1,0,1,2, 3,4,3,2,1,2,3,2,1,0] }
];
function playZitherNote(idx){
  try{
    if(typeof audioCtx === 'undefined' || !audioCtx || audioCtx.state === 'suspended') return;
    const f = ZITHER_NOTE_FREQS[idx] || 261.63;
    const t0 = audioCtx.currentTime;
    const master = audioCtx.createGain();
    master.gain.setValueAtTime(0.0001, t0);
    master.gain.exponentialRampToValueAtTime(0.30, t0 + 0.012);
    master.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.15);
    master.connect(audioCtx.destination);
    /* 拨弦质感：三角波基音 + 低八度暖音 + 二倍/三倍泛音 */
    [[1, 0.55, 'triangle'], [2, 0.20, 'sine'], [3, 0.07, 'sine'], [0.5, 0.20, 'sine']].forEach(([mul, vol, type], k)=>{
      const osc = audioCtx.createOscillator(); osc.type = type; osc.frequency.value = f * mul;
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (k === 0 ? 1.1 : 0.55));
      osc.connect(g); g.connect(master);
      osc.start(t0); osc.stop(t0 + 1.18);
    });
  }catch(e){}
}
const ZITHER_LEN_MIN = 3;
const ZITHER_LEN_MAX = 7;
const ZITHER_SPEEDS = [1.0, 1.15, 1.3, 1.45];        /* 数字消失速度档：慢 / 中 / 快 / 极速（差距温和保证能记住） */
const ZITHER_SPEED_NAMES = ['慢', '中', '快', '极速'];
const ZITHER_BASE_PER_NOTE = 0.82;                    /* 每音基础展示时长(秒)，展示总时长 = max(1.8, 音符数 × 0.82 ÷ 速度档) */
const ZITHER_SHOW_MIN = 1.8;
const ZITHER_GIVEUP_CD = 10;                          /* ★v186 放弃本轮后，下一轮需等待 10 秒 */
function zitherEnsureState(p){
  if(!p.zither) p.zither = { seq:[], idx:0, hits:0, misses:0, combo:0, maxCombo:0,
    done:false, phase:'idle', title:'', showUntil:0, showDur:0, speed:1, speedIdx:0, len:0, demoIdx:0,
    inputStartT:0, inputElapsed:null, lastElapsed:0, cooldownUntil:0, glowOn:false };
  return p.zither;
}
function zitherNewMelody(p){
  const st = zitherEnsureState(p);
  const now = G ? (G.t || 0) : 0;
  const m = ZITHER_MELODIES[Math.floor(Math.random() * ZITHER_MELODIES.length)];
  const len = ZITHER_LEN_MIN + Math.floor(Math.random() * (ZITHER_LEN_MAX - ZITHER_LEN_MIN + 1));
  const off = Math.floor(Math.random() * (m.notes.length - len + 1));
  st.seq = m.notes.slice(off, off + len);
  /* 随机加花：35% 概率把一个中间音换成随机五声音符，保持好听又增加变化 */
  if(len >= 4 && Math.random() < 0.35){
    const pos = 1 + Math.floor(Math.random() * (len - 2));
    st.seq[pos] = Math.floor(Math.random() * 5);
  }
  /* 随机消失速度档位；长曲+极速过苛时略作保护 */
  let si = Math.floor(Math.random() * ZITHER_SPEEDS.length);
  if(len >= 6 && si === 3 && Math.random() < 0.5) si = 2;
  st.speedIdx = si; st.speed = ZITHER_SPEEDS[si];
  st.len = len;
  st.showDur = Math.max(ZITHER_SHOW_MIN, len * ZITHER_BASE_PER_NOTE / st.speed);
  st.showUntil = now + st.showDur;
  st.phase = 'show'; st.demoIdx = 0;
  st.inputStartT = 0; st.inputElapsed = null; st.lastElapsed = 0; st.cooldownUntil = 0;
  st.idx = 0; st.hits = 0; st.misses = 0; st.combo = 0; st.maxCombo = 0; st.done = false;
  st.title = m.name;
  zitherRefreshGlow(p);
  spawnText(p.x, p.y - 185, 150, '新曲《' + m.name + '》 记住头顶数字！', '#e6d9ff', 20);
  return st;
}
function zitherRefreshGlow(p){
  if(typeof document === 'undefined' || !G) return;
  const st = p.zither;
  if(!st) return;
  const num = (p === G.player) ? 1 : 2;
  /* 记忆玩法：1~5 按钮不再提示正确答案（技能图标已改成数字 1~5 供对照） */
  for(let i = 0; i < 5; i++){
    const btn = document.getElementById('p' + num + 'skill' + (i + 1));
    if(btn) btn.classList.remove('zither-glow');
  }
  const b6 = document.getElementById('p' + num + 'skill6');
  if(b6){
    if(st.done) b6.classList.add('zither-submit-ready');
    else b6.classList.remove('zither-submit-ready');
  }
}
function zitherPressNote(p, idx){
  if(!G || !p) return;
  const now = G.t || 0;
  let st = zitherEnsureState(p);
  if(!st.seq || !st.seq.length || st.phase === 'idle') st = zitherNewMelody(p);
  if(st.phase === 'cooldown'){
    const left = Math.max(0, (st.cooldownUntil || 0) - now);
    spawnText(p.x, p.y, 170, '重整曲谱中 · 还需 ' + left.toFixed(1) + ' 秒', '#ff9a8a', 18);
    return;
  }
  if(st.phase === 'show'){
    spawnText(p.x, p.y, 170, '先记住头顶数字！', '#cbb6ff', 18);
    return;
  }
  if(st.phase === 'settling'){
    spawnText(p.x, p.y, 170, '结算中…', '#e6d9ff', 18);
    return;
  }
  playZitherNote(idx);
  if(st.done || st.phase === 'done'){
    return;
  }
  /* 输入阶段：按记忆中的顺序点击 1~5；全部按完立即自动结算（不需要按6） */
  const need = st.seq[st.idx];
  if(idx === need){
    st.hits++; st.combo++; st.maxCombo = Math.max(st.maxCombo, st.combo); st.idx++;
    spawnText(p.x, p.y, 190, (ZITHER_NOTE_NAMES[idx] || '宫') + ' ✓', '#ffe9a8', 20);
    addEffect('hitRing', p.x, p.y - 40, 0.25, {color:'#e6d9ff', r:44});
    spawnParticles(p.x, p.y - 74, 5, {color: idx % 2 ? '#e6d9ff' : '#b388ff', angle:-Math.PI/2, spread:0.9, spMin:40, spMax:150, lifeMin:0.25, lifeMax:0.55, sizeMin:2, sizeMax:4, grav:-40});
    if(st.idx >= (st.len || st.seq.length)){
      zitherSettleRound(p);   /* 自动出伤，越快伤害越高 */
    } else {
      zitherRefreshGlow(p);
    }
  } else {
    st.misses++; st.combo = 0;
    spawnText(p.x, p.y, 180, '走音', '#ff8a7a', 18);
    addEffect('hitRing', p.x, p.y - 40, 0.2, {color:'#ff6a6a', r:30});
    zitherRefreshGlow(p);
  }
}
function zitherScore(p){
  const st = p && p.zither;
  if(!st || !st.seq || !st.seq.length){
    return { score:0, accuracy:0, completion:0, mult:0.30, pvpFrac:0.06, tier:'走音', color:'#9fb4c7',
      title:'', hits:0, total:0, misses:0, maxCombo:0, len:0, speedName:'慢', elapsed:0, avg:0, speedScore:0.25 };
  }
  const now = G ? (G.t || 0) : 0;
  const len = st.len || st.seq.length;
  /* 输入用时：从数字消失开始到按完最后一个音 */
  let elapsed;
  if(st.inputElapsed !== null && st.inputElapsed !== undefined) elapsed = st.inputElapsed;
  else if(st.phase === 'input') elapsed = Math.max(0, now - (st.inputStartT || now));
  else elapsed = st.lastElapsed || 0;
  const avg = len > 0 ? elapsed / len : 0;
  /* 节拍/手速评分：平均每音 ≤0.35s 满速 1.0，≥1.4s 降到 0.25 */
  const speedScore = Math.max(0.25, Math.min(1.0, 1.0 - (avg - 0.35) * (0.75 / 1.05)));
  const completion = Math.min(1, (st.hits || 0) / len);
  const missFactor = Math.max(0.5, 1 - 0.08 * (st.misses || 0));
  /* 1) 数字个数越多基础越高：3音0.50 → 7音1.14 */
  const lenFactor = 0.50 + 0.16 * (len - 3);
  /* 2) 输入越快倍率越高：神速1.35 → 拖沓0.64 */
  const speedMul = 0.40 + 0.95 * speedScore * missFactor;
  const mult = lenFactor * speedMul * (st.hits >= len ? 1 : Math.max(0.35, completion));
  const accuracy = Math.max(0, Math.min(1, completion * missFactor));
  /* 练习模式预算：随最终倍率浮动，上限70%最大生命（仍至少两轮才能击杀） */
  const pvpFrac = Math.min(0.70, 0.06 + 0.42 * mult);
  const quality = speedScore * missFactor;
  let tier = '走音', color = '#9fb4c7';
  if(st.hits >= len && quality >= 0.92){ tier = '天籁'; color = '#ffe9a8'; }
  else if(st.hits >= len && quality >= 0.75){ tier = '绕梁'; color = '#d9c2ff'; }
  else if(st.hits >= len && quality >= 0.55){ tier = '悦耳'; color = '#b388ff'; }
  else if(st.hits >= len && quality >= 0.35){ tier = '入耳'; color = '#8fb8d8'; }
  return { score:accuracy, accuracy, completion, mult, pvpFrac, tier, color, title:st.title,
    hits:st.hits || 0, total:len, misses:st.misses || 0, maxCombo:st.maxCombo || 0, len,
    speedName:ZITHER_SPEED_NAMES[st.speedIdx] || '慢', elapsed, avg, speedScore };
}
function updateZitherMelody(dt){
  if(!G) return;
  const ents = [G.player];
  if(G.isPvp && G.player2) ents.push(G.player2);
  for(const p of ents){
    if(!p) continue;
    const w = WEAPONS[p.weaponIdx];
    if(!w || w.id !== 'zither') continue;
    const st = zitherEnsureState(p);
    if(p.dead || (G.isPvp && G.skillSeal)){
      if(st.glowOn !== false){ st.glowOn = false; zitherRefreshGlow(p); }
      continue;
    }
    if(!st.seq || !st.seq.length || st.phase === 'idle'){ zitherNewMelody(p); continue; }
    const now = G.t || 0;
    if(st.phase === 'cooldown'){
      if(now >= (st.cooldownUntil || 0)) zitherNewMelody(p);
      continue;
    }
    if(st.phase === 'show'){
      /* 展示阶段：按节拍依次奏出每个音，帮助记忆也保证“听到的是音符声音” */
      const el = now - (st.showUntil - st.showDur);
      const step = st.showDur / Math.max(1, st.len || st.seq.length);
      while((st.demoIdx || 0) < (st.len || st.seq.length) && el >= (st.demoIdx || 0) * step){
        playZitherNote(st.seq[st.demoIdx || 0]);
        st.demoIdx = (st.demoIdx || 0) + 1;
      }
      if(now >= st.showUntil){
        st.phase = 'input';
        st.inputStartT = now;
        st.inputElapsed = null;
        spawnText(p.x, p.y - 160, 150, '数字消失！凭记忆按顺序点击（越快伤害越高）', '#ffd166', 20);
        addEffect('hitRing', p.x, p.y - 40, 0.3, {color:'#b388ff', r:50});
      }
    }
  }
}

/* ★v185 一轮输入完成：自动结算伤害（不再需要按6），输入越快伤害越高 */
function zitherSettleRound(p){
  if(!G || !p) return;
  const now = G.t || 0;
  const st = zitherEnsureState(p);
  if(st.phase !== 'input' && st.phase !== 'done') return;
  st.inputElapsed = Math.max(0, now - (st.inputStartT || now));
  st.lastElapsed = st.inputElapsed;
  st.done = true; st.phase = 'settling';
  const res = zitherScore(p);
  const A = (typeof skillAtkValFor === 'function') ? skillAtkValFor(p, 5) : skillAtkVal(p);
  const tg = skAim(p, 260);
  /* 练习模式：写入本轮专属预算（随音符数×手速浮动，最高70%最大生命） */
  if(G.isPvp){
    const tgt = (p === G.player) ? G.player2 : G.player;
    const budHp = (tgt && tgt.maxHp) ? tgt.maxHp : 3000;
    const bud = budHp * res.pvpFrac;
    p.pvpBudget = { left: bud, until: now + 8, max: bud, burstUntil: now + 3 };
  }
  const s = skSpot(p, tg, 170, 800);
  /* 演出：曲终绝响 */
  addEffect('skillSigil', p.x, p.y, 0.9, {kind:'note', r:160, h:48, color:'#b388ff', color2:'#8fd0ff', color3:'#f0e6ff', spin:1.25});
  ripple(p.x, p.y, 0.9, {r:240, rings:3, gap:0.10, color:'#b388ff', h:66});
  ripple(s.x, s.y, 1.1, {r:400, rings:4, gap:0.08, color:'#e6d9ff', h:16, flat:0.34});
  addEffect('lightBloom', s.x, s.y - 50, 0.3, {r:150, rays:14, color:res.color || '#e6d9ff'});
  addEffect('explosion', s.x, s.y, 0.7, {color:res.color || '#e6d9ff', r:260});
  addEffect('shockWave', s.x, s.y + 2, 0.6, {facing:p.facing || 1, r:320, color:'#b388ff'});
  addEffect('skyCrack', s.x, s.y - 200, 0.9, {width:210, color:'#d9c2ff'});
  addEffect('groundCrack', s.x, s.y, 0.9, {color:'#b388ff'});
  spawnText(s.x, s.y - 170, 150, '曲 终 · 绝 响', res.color || '#e6d9ff', 30);
  spawnText(p.x, p.y - 200, 155, res.tier + ' · 《' + res.title + '》', res.color || '#e6d9ff', 30);
  spawnText(p.x, p.y - 150, 105,
    res.total + '音  用时 ' + res.elapsed.toFixed(2) + 's  手速 ' + Math.round(res.speedScore * 100) + '%  失误 ' + res.misses,
    '#e6d9ff', 18);
  const _zBase = (G && G.isPvp) ? 200 : 420;
  const dmg = A * _zBase * res.mult;
  meleeAoe(p, s.x, s.y, 280, dmg, {kb:360, launch:true});
  stunFoes(p, s.x, s.y, 300, 1.1, '曲终', res.color || '#e6d9ff');
  skShake(16, 0.1, res.color || '#e6d9ff');
  G.flash = Math.max(G.flash || 0, 0.20); G.hitFlashColor = res.color || '#e6d9ff';
  playSound('explosion');
  if(typeof fxHitstop === 'function') fxHitstop(0.05);
  zitherRefreshGlow(p);
  /* 短暂间隔后自动进入下一轮曲谱 */
  skAt(820, ()=>{
    if(!G || gameState !== 'playing' || !p || p.dead) return;
    const w = WEAPONS[p.weaponIdx];
    if(w && w.id === 'zither' && p.zither && p.zither.phase === 'settling') zitherNewMelody(p);
  });
}
/* 6 技能改为「重抽曲谱」：放弃当前这一轮，立即换一组头顶数字（不造成伤害） */
function zitherReroll(p){
  if(!G || !p) return;
  spawnText(p.x, p.y, 170, '重抽曲谱', '#cbb6ff', 18);
  playZitherNote(Math.floor(Math.random() * 5));
  zitherNewMelody(p);
}

/* ★v186 放弃本轮：点击头顶行末的『弃』按钮或按 6 触发；本轮直接作废，下一轮需等 10 秒 */
function zitherGiveUp(p){
  if(!G || !p) return;
  const st = zitherEnsureState(p);
  if(st.phase === 'cooldown'){
    spawnText(p.x, p.y, 170, '已在重整曲谱中', '#ffb0a0', 18);
    return;
  }
  if(st.phase === 'settling' || st.phase === 'idle' || st.done) return;
  if(!st.seq || !st.seq.length) return;
  const now = G.t || 0;
  st.phase = 'cooldown';
  st.done = false;
  st.cooldownUntil = now + ZITHER_GIVEUP_CD;
  st.glowOn = false;
  zitherRefreshGlow(p);
  spawnText(p.x, p.y - 160, 160, '放弃本轮 · 下一轮 ' + ZITHER_GIVEUP_CD + ' 秒后开始', '#ff9a8a', 20);
  addEffect('hitRing', p.x, p.y - 40, 0.35, { color:'#ff6a6a', r:56 });
  playSound('impact');
}
/* 画布点击『弃』按钮：世界坐标 = 画布坐标 + 摄像机偏移 */
(function initZitherAbandonClick(){
  try{
    if(typeof document === 'undefined') return;
    const _c = (typeof cvs !== 'undefined' && cvs) || document.getElementById('c');
    if(!_c || _c._zitherAbandonBound) return;
    _c._zitherAbandonBound = true;
    _c.addEventListener('pointerdown', function(e){
      try{
        if(typeof gameState === 'undefined' || gameState !== 'playing' || !G) return;
        const list = G._zitherAbandons;
        if(!list || !list.length) return;
        let pos;
        if(typeof screenToCanvas === 'function') pos = screenToCanvas(e.clientX, e.clientY);
        else {
          const r = _c.getBoundingClientRect();
          pos = { x:(e.clientX - r.left) * VW / r.width, y:(e.clientY - r.top) * VH / r.height };
        }
        const camX = (G.camera ? G.camera.x : 0);
        const wx = pos.x + camX, wy = pos.y;
        for(const ab of list){
          if(!ab || !ab.p || ab.p.dead) continue;
          if((ab.p.zither && (ab.p.zither.phase === 'cooldown' || ab.p.zither.phase === 'settling'))) continue;
          const dx = wx - ab.x, dy = wy - ab.y;
          const rr = ab.r || 26;
          if(dx*dx + dy*dy <= rr*rr){
            if(e.preventDefault) e.preventDefault();
            if(e.stopPropagation) e.stopPropagation();
            zitherGiveUp(ab.p);
            break;
          }
        }
      }catch(err){}
    }, { passive:false });
  }catch(err){}
})();

function castZitherMountWater(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 240);
  skCastPose(p, 0.7, '高 山 流 水', '#b388ff', 40);
  /* ★ v56 职业签名阵：zither · note */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'note', r:170, h:52,
    color:'#b388ff', color2:'#8fd0ff', color3:'#f0e6ff', spin:1.25});
  skCastAura(p, 0.7, '#b388ff', 5);
  ripple(p.x, p.y, 0.6, {r:120, rings:2, gap:0.14, color:'#b388ff', h:60});
  /* 高山：一道沉厚音波压顶 */
  skAt(180, ()=>{
    const s = skStrike(p, tg, 150, 720, '#b388ff');
    ripple(s.x, s.y, 0.7, {r:190, rings:2, gap:0.16, color:'#b388ff', h:14, flat:0.32});
    addEffect('groundCrack', s.x, s.y, 0.8, {color:'#b388ff'});
    addEffect('soundRipple', s.x, s.y, 0.85, {color:'#b388ff', r:190, rings:3, flat:0.3});
    meleeAoe(p, s.x, s.y, 150, A * 28.8, {kb:170});
    skBurst(s.x, s.y - 46, '#b388ff', 6, {grav:220});
    skShake(9, 0.05, '#b388ff');
  });
  /* 流水：三叠涟漪荡开 */
  skAt(620, ()=>{
    const s = skSpot(p, tg, 150, 720);
    ripple(s.x, s.y, 0.95, {r:250, rings:3, gap:0.10, color:'#d9c2ff', h:10});
    for(let i = 0; i < 3; i++){
      skAt(i * 55, ()=>{
        zitherShot(p, p.x + p.facing * 26, p.y - 58 + rand(-26, 26), s.x, s.y - 40 - ((s.ref && s.ref.h) || 0), A * 0.24, {pierce:2, speed:900});
      });
    }
    addEffect('shockWave', s.x, s.y + 2, 0.5, {facing:p.facing, r:260, color:'#d9c2ff'});
    meleeAoe(p, s.x, s.y, 170, A * 31.2, {kb:320});
    skShake(10, 0.06, '#b388ff');
    G.flash = Math.max(G.flash || 0, 0.10); G.hitFlashColor = '#d9c2ff';
  });
}
/* 2 余音绕梁：《列子·汤问》韩娥——余音如波，三叠回荡追敌 */
function castZitherEcho(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 240);
  skCastPose(p, 0.7, '余 音 绕 梁', '#b388ff', 38);
  skCastAura(p, 0.7, '#b388ff', 4);
  for(let w = 0; w < 3; w++){
    skAt(220 + w * 460, ()=>{
      /* 每一叠音波都追着目标当前位置荡开 */
      const s = skSpot(p, tg, 150, 640);
      ripple(p.x, p.y, 0.85, {r:170 + w * 26, rings:2, gap:0.12, color:'#b388ff', h:64});
      ripple(s.x, s.y, 0.75, {r:190, rings:2, gap:0.12, color:'#d9c2ff', h:10});
      addEffect('shockWave', s.x, s.y + 2, 0.4, {facing:p.facing, r:220 + w * 34, color:'#d9c2ff'});
      meleeAoe(p, s.x, s.y, 158, A * 22, {kb:140});
      for(let k = 0; k < 6; k++){
        const a = rand(0, TAU);
        spawnParticles(s.x + Math.cos(a) * 66, s.y - 64 + Math.sin(a) * 46, 1,
          {color:k % 2 ? '#b388ff' : '#e6d9ff', spMin:130, spMax:300, lifeMin:0.3, lifeMax:0.6, sizeMin:2, sizeMax:5, grav:110});
      }
      skShake(6, 0.04, '#b388ff');
    });
  }
  skAt(1620, ()=>{
    const s = skSpot(p, tg, 170, 640);
    ripple(s.x, s.y, 1.0, {r:300, rings:3, gap:0.09, color:'#e6d9ff', h:70});
    addEffect('explosion', s.x, s.y - 20, 0.6, {color:'#b388ff', r:180});
    addEffect('lightBloom', s.x, s.y - 66, 0.4, {r:170, rays:16, color:'#e6d9ff'});
    meleeAoe(p, s.x, s.y, 190, A * 58, {kb:280, launch:true});
    skShake(11, 0.07, '#b388ff');
  });
}
/* 3 十面埋伏：琵琶古曲《十面埋伏》· 垓下之围——音波自八方合围 */
function castZitherAmbush(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 260);
  skCastPose(p, 1.2, '十 面 埋 伏', '#b388ff', 40);
  /* ★ v56 职业签名阵：zither · note */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'note', r:170, h:52,
    color:'#b388ff', color2:'#8fd0ff', color3:'#f0e6ff', spin:1.25});
  skCastAura(p, 1.2, '#b388ff', 5);
  skAt(260, ()=>{
    const s = skSpot(p, tg, 160, 780);
    /* 八方音波合围 */
    for(let i = 0; i < 8; i++){
      const a = i * (TAU / 8), rr = 160;
      addEffect('afterImage', s.x + Math.cos(a) * rr, s.y, 0.5, {color:'#b388ff', facing:Math.cos(a) >= 0 ? -1 : 1, scale:0.75});
      skAt(i * 55, ()=>{ ripple(s.x + Math.cos(a) * 120, s.y + Math.sin(a) * 60, 0.55, {r:120, rings:1, color:'#d9c2ff', h:8, flat:0.4}); });
    }
    addEffect('skillSigil', s.x, s.y, 0.8, {kind:'note', r:150, h:40, color:'#b388ff', color2:'#8fd0ff', color3:'#f0e6ff', spin:1.3});
  });
  for(let w = 0; w < 3; w++){
    const last = (w === 2);
    skAt(480 + w * 460, ()=>{
      const s = skSpot(p, tg, 160, 780);
      ripple(s.x, s.y, 0.7, {r:200, rings:2, gap:0.12, color:'#b388ff', h:12});
      for(let i = 0; i < 3; i++){
        skAt(i * 40, ()=>{
          const a = rand(0, TAU), rr = rand(120, 220);
          zitherShot(p, s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr * 0.4 - 40, s.x, s.y - 40 - ((s.ref && s.ref.h) || 0), A * 1.2, {pierce:1, speed:920, scale:1.1});
        });
      }
      meleeAoe(p, s.x, s.y, 155, A * 52.8, {kb:160});
      skShake(8, 0.04, '#b388ff');
      if(last){
        ripple(s.x, s.y, 1.0, {r:320, rings:3, gap:0.10, color:'#e6d9ff', h:14});
        addEffect('explosion', s.x, s.y, 0.6, {color:'#b388ff', r:210});
        addEffect('groundCrack', s.x, s.y, 0.9, {color:'#b388ff'});
        meleeAoe(p, s.x, s.y, 190, A * 50.4, {kb:300, launch:true});
        skShake(14, 0.09, '#b388ff');
      }
    });
  }
}
/* 4 阳春白雪：古曲《阳春白雪》· 师旷——白雪阳春，涤尘愈伤 */
function castZitherSpringSnow(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  skCastPose(p, 1.0, '阳 春 白 雪', '#e6f4ff', 40);
  skCastAura(p, 1.0, '#e6f4ff', 5);
  addEffect('skillSigil', p.x, p.y, 1.2, {kind:'note', r:150, h:40, color:'#e6f4ff', color2:'#8fd0ff', color3:'#f0e6ff', spin:1.3});
  for(let i = 0; i < 10; i++){
    skAt(i * 60, ()=>{
      spawnParticles(p.x + rand(-90, 90), p.y - rand(120, 190), 2,
        {color:i % 2 ? '#e6f4ff' : '#d9c2ff', angle:Math.PI/2, spread:0.5, spMin:20, spMax:70, lifeMin:0.6, lifeMax:1.0, sizeMin:2, sizeMax:4, grav:60});
    });
  }
  skAt(480, ()=>{
    ripple(p.x, p.y, 1.1, {r:320, rings:3, gap:0.10, color:'#e6f4ff', h:66});
    addEffect('lightBloom', p.x, p.y - 60, 0.5, {r:180, rays:16, color:'#e6f4ff'});
    meleeAoe(p, p.x, p.y, 240, A * 72, {kb:340});
    skShake(9, 0.06, '#e6f4ff');
    /* 治愈：回复 25% 最大生命 */
    pvpHeal(p, p.maxHp * 0.25);
    spawnText(p.x, p.y - 150, 90, '+' + Math.round(p.maxHp * 0.25), '#7af0c8', 22);
    for(let k = 0; k < 8; k++){
      skAt(k * 45, ()=>{
        spawnParticles(p.x + rand(-34, 34), p.y - rand(10, 120), 2,
          {color:'#bfe0ff', angle:-Math.PI/2, spread:0.6, spMin:60, spMax:160, lifeMin:0.4, lifeMax:0.7, sizeMin:2, sizeMax:5, grav:-120});
      });
    }
  });
}
/* 5 胡笳十八拍：《胡笳十八拍》· 蔡文姬——十八拍声声泣血，音浪六重叠涌 */
function castZitherHujia(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 250);
  skCastPose(p, 1.5, '胡 笳 十 八 拍', '#b388ff', 40);
  skCastAura(p, 1.5, '#b388ff', 5);
  /* 十八拍：音刃连闪 + 小涟漪（视觉） */
  for(let i = 0; i < 18; i++){
    skAt(120 + i * 110, ()=>{
      const s = skSpot(p, tg, 120 + (i % 3) * 26, 760);
      addEffect('slashArc', s.x, s.y - 30 + (i % 2) * 46, 0.14, {facing:p.facing, color:i % 2 ? '#b388ff' : '#d9c2ff', size:0.62});
      if(i % 3 === 0) ripple(s.x, s.y, 0.4, {r:110, rings:1, color:'#d9c2ff', h:8});
    });
  }
  /* 六重音浪（实伤波次，间隔 0.45s） */
  for(let w = 0; w < 6; w++){
    const last = (w === 5);
    skAt(380 + w * 450, ()=>{
      const s = skSpot(p, tg, 130, 760);
      ripple(s.x, s.y, 0.6, {r:180 + w * 16, rings:2, gap:0.11, color:'#b388ff', h:12});
      meleeAoe(p, s.x, s.y, 124 + w * 8, A * 44.2, {kb:100});
      zitherShot(p, p.x + p.facing * 26, p.y - 58, s.x, s.y - 44 - ((s.ref && s.ref.h) || 0), A * 3.4, {pierce:2, speed:960, scale:1.3});
      skShake(6, 0.03, '#b388ff');
      if(last){
        ripple(s.x, s.y, 1.0, {r:330, rings:3, gap:0.09, color:'#e6d9ff', h:14});
        addEffect('explosion', s.x, s.y, 0.55, {color:'#b388ff', r:200});
        meleeAoe(p, s.x, s.y, 190, A * 122.4, {kb:320, launch:true});
        skShake(13, 0.08, '#b388ff');
      }
    });
  }
}
/* 6 广陵散：伤害改由 zitherSettleRound 在一轮数字按完时自动触发；这里保留为保险入口 */
function castZitherGuangling(){
  const p = currentSkillCaster || G.player;
  zitherGiveUp(p);
}

/* ================= 影刃（刺客 · 真隐身机制） ================= */
/* 1 图穷匕见：《战国策》· 荆轲刺秦——化影掠过，双匕交叉一击 */
function castShadowDaggerReveal(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 200);
  skCastPose(p, 0.45, '图 穷 匕 见', '#ff5fa2', 36);
  /* ★ 职业签名阵：shadow · dagger */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'dagger', r:170, h:52,
    color:'#ff5fa2', color2:'#7a2c5a', color3:'#ffd1e6', spin:1.25});
  const sx = p.x, sy = p.y;
  shadowAfter(p, sx, sy, 4);   /* 原地留残影 */
  shadowTrail(p, sx, sy);
  skAt(110, ()=>{
    const s = skSpot(p, tg, 130, 540);
    p.facing = s.x >= p.x ? 1 : -1;
    /* 瞬身闪到目标身后 */
    p.x = clamp(s.x - p.facing * 62, WORLD_L + 30, WORLD_R - 30);
    shadowAfter(p, p.x, p.y, 3);
    shadowTrail(p, s.x, s.y);
    addEffect('slashArc', s.x, s.y, 0.2, {facing:p.facing, color:'#ff5fa2', size:1.4});
    addEffect('slashArc', s.x, s.y - 26, 0.2, {facing:-p.facing, color:'#ff88b8', size:1.0, typeStr:'stab'});
    addEffect('ghostHand', s.x, s.y, 0.55, {color:'#ff5fa2', n:4, gap:44});
    meleeAoe(p, s.x, s.y, 135, A * 60, {kb:240});
    skBurst(s.x, s.y - 50, '#ff5fa2', 7, {grav:240});
    skShake(9, 0.05, '#ff5fa2');
    /* 二段闪回：残影留在目标处，本体掠回起点侧 */
    skAt(260, ()=>{
      shadowAfter(p, p.x, p.y, 3);
      p.x = clamp(sx + p.facing * 24, WORLD_L + 30, WORLD_R - 30);
      p.facing = s.x >= p.x ? 1 : -1;
      shadowAfter(p, p.x, p.y, 2);
      shadowTrail(p, p.x, p.y);
    });
  });
}
/* 2 藏形匿影（隐身）：《鬼谷子》· 藏形匿影——隐入暗影，敌人无法伤你分毫；
   隐身中释放其它技能立即破隐，破隐后的一击必定暴击 */
function castShadowStealth(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  skCastPose(p, 0.4, '藏 形 匿 影', '#ff5fa2', 38);
  /* 真隐身：固定 4 秒内不会被任何攻击命中（伤害层统一拦截）；主动出手立刻破隐 */
  p.stealthT = 4;
  p.invuln = Math.max(p.invuln || 0, 0.2);
  /* 匿影烟尘 */
  for(let i = 0; i < 8; i++){
    skAt(i * 40, ()=>{
      spawnParticles(p.x + rand(-30, 30), p.y - rand(10, 110), 3,
        {color:'#2a2438', spMin:20, spMax:90, lifeMin:0.3, lifeMax:0.6, sizeMin:3, sizeMax:7, grav:-60});
    });
  }
  addEffect('afterImage', p.x, p.y, 0.45, {color:'#ff5fa2', facing:p.facing});
  ripple ? 0 : 0;
  spawnText(p.x, p.y - 150, 110, '隐 身', '#ff5fa2', 22);
  addEffect('hitRing', p.x, p.y - 50, 0.4, {color:'#ff5fa2', r:70});
}
/* 3 见血封喉：《刺客列传》· 毒匕一脉——封喉定身，血毒攻心 */
function castShadowSealThroat(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 240);
  skCastPose(p, 0.8, '见 血 封 喉', '#ff5fa2', 36);
  /* ★ v56 职业签名阵：shadow · dagger */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'dagger', r:170, h:52,
    color:'#ff5fa2', color2:'#7a2c5a', color3:'#ffd1e6', spin:1.25});
  skCastAura(p, 0.8, '#ff5fa2', 4);
  skAt(250, ()=>{
    const s = skSpot(p, tg, 135, 660);
    p.facing = s.x >= p.x ? 1 : -1;
    /* 瞬身背刺到目标身后 */
    p.x = clamp(s.x - p.facing * 60, WORLD_L + 30, WORLD_R - 30);
    shadowAfter(p, p.x, p.y, 3);
    shadowTrail(p, s.x, s.y);
    addEffect('poisonCloud', s.x, s.y, 1.8, {color:'#ff5fa2', r:120});
    addEffect('runeCircle', s.x, s.y, 1.3, {color:'#ff5fa2', color2:'#ffc2da', r:125, n:5, speed:-3.2});
    meleeAoe(p, s.x, s.y, 118, A * 62.4, {kb:0});
    stunFoes(p, s.x, s.y, 130, 1.0, '封喉', '#ff88b8');
    skBurst(s.x, s.y - 46, '#ff5fa2', 6, {grav:150});
    skShake(8, 0.04, '#ff5fa2');
    /* 血毒三袭 */
    for(let t = 0; t < 3; t++){
      skAt(520 + t * 500, ()=>{
        addEffect('hitRing', s.x, s.y - 40 - ((s.ref && s.ref.h) || 0), 0.3, {color:'#ff2a6a', r:70});
        meleeAoe(p, s.x, s.y, 115, A * 24, {kb:0});
        spawnParticles(s.x + rand(-56, 56), s.y - rand(10, 90), 4,
          {color:'#ff2a6a', spMin:40, spMax:130, lifeMin:0.3, lifeMax:0.55, sizeMin:2, sizeMax:5, grav:-70, isBlood:true});
      });
    }
  });
}
/* 4 以血还血：《刺客列传》· 血影一脉——穿敌而过，伤敌愈己 */
function castShadowBloodReturn(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 210);
  skCastPose(p, 0.5, '以 血 还 血', '#ff2a6a', 38);
  const sx = p.x;
  skAt(110, ()=>{
    const s = skSpot(p, tg, 135, 580);
    const ex = clamp(s.x + p.facing * 95, WORLD_L + 30, WORLD_R - 30);
    shadowAfter(p, (sx + ex) / 2, p.y, 5);
    shadowTrail(p, s.x, s.y);
    p.x = ex;
    addEffect('slashArc', s.x, s.y, 0.24, {facing:p.facing, color:'#ff2a6a', size:1.6, typeStr:'stab'});
    addEffect('lightBloom', s.x, s.y - 50, 0.35, {r:110, rays:12, color:'#ff5fa2'});
    meleeAoe(p, (sx + ex) / 2, s.y, 145, A * 52, {kb:220});
    /* 吸血：回复伤害 15% */
    const heal = A * 52 * 0.15;
    if(tg.ref) skDrain(p, tg.ref, '#ff5fa2');
    pvpHeal(p, heal);
    spawnText(p.x, p.y - 150, 90, '+' + Math.round(heal), '#ff88b8', 20);
    for(let i = 0; i < 5; i++){
      spawnParticles(s.x + rand(-40, 40), s.y - rand(20, 90), 3,
        {color:'#ff2a6a', spMin:60, spMax:190, lifeMin:0.3, lifeMax:0.55, sizeMin:2, sizeMax:5, grav:500, isBlood:true});
    }
    skShake(10, 0.05, '#ff2a6a');
    /* 血煞余波两段 */
    for(let t = 0; t < 2; t++){
      skAt(560 + t * 480, ()=>{
        addEffect('hitRing', s.x, s.y - 40 - ((s.ref && s.ref.h) || 0), 0.3, {color:'#ff5fa2', r:82});
        meleeAoe(p, s.x, s.y, 115, A * 12, {kb:0});
        skBurst(s.x, s.y - 46, '#ff2a6a', 5, {grav:220});
      });
    }
  });
}
/* 5 鱼肠匕现：《刺客列传》· 专诸刺王僚——鱼肠藏刃自天而降，匕雨三落 */
function castShadowYuchang(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 250);
  skCastPose(p, 1.2, '鱼 肠 匕 现', '#ff5fa2', 40);
  skCastAura(p, 1.2, '#ff5fa2', 5);
  /* 匕雨虚影自天而降 */
  for(let i = 0; i < 12; i++){
    skAt(160 + i * 85, ()=>{
      const s = skSpot(p, tg, 150, 760);
      addEffect('afterImage', s.x + rand(-110, 110), s.y - rand(150, 250), 0.22, {color:'#ff88b8', facing:Math.random() < 0.5 ? 1 : -1, scale:0.5});
      spawnParticles(s.x + rand(-90, 90), s.y - rand(120, 220), 1,
        {color:'#ff5fa2', angle:Math.PI/2, spread:0.25, spMin:220, spMax:420, lifeMin:0.2, lifeMax:0.4, sizeMin:2, sizeMax:4, grav:500});
    });
  }
  /* 匕雨三落 */
  for(let w = 0; w < 3; w++){
    skAt(520 + w * 460, ()=>{
      const s = skSpot(p, tg, 140, 760);
      addEffect('slashArc', s.x, s.y, 0.22, {facing:p.facing, color:'#ff5fa2', size:1.3, typeStr:'stab'});
      addEffect('hitRing', s.x, s.y, 0.28, {color:'#ff88b8', r:66});
      meleeAoe(p, s.x, s.y, 138, A * 66, {kb:140});
      skBurst(s.x, s.y - 48, '#ff5fa2', 6, {grav:260});
      skShake(8, 0.04, '#ff5fa2');
    });
  }
  /* 穿甲一匕 */
  skAt(1940, ()=>{
    const s = skSpot(p, tg, 150, 760);
    addEffect('explosion', s.x, s.y, 0.5, {color:'#ff5fa2', r:200});
    addEffect('slashArc', s.x, s.y, 0.3, {facing:p.facing, color:'#ff88b8', size:1.9, typeStr:'stab'});
    meleeAoe(p, s.x, s.y, 195, A * 105.6, {kb:300, launch:true});
    addEffect('groundCrack', s.x, s.y, 0.8, {color:'#ff5fa2'});
    skShake(14, 0.08, '#ff5fa2');
  });
}
/* 6 白虹贯日（终极）：《战国策》· 聂政刺韩傀——白虹贯日，一击贯天地 */
function castShadowWhiteRainbow(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 250);
  skCastPose(p, 1.0, '白 虹 贯 日', '#ffe2ef', 44);
  /* ★ v56 职业签名阵：shadow · dagger */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'dagger', r:170, h:52,
    color:'#ff5fa2', color2:'#7a2c5a', color3:'#ffd1e6', spin:1.25});
  /* 遁影：短暂无敌 + 暗影收束 */
  p.invuln = Math.max(p.invuln || 0, 0.6);
  for(let i = 0; i < 8; i++){
    skAt(i * 60, ()=>{
      spawnParticles(p.x + rand(-30, 30), p.y - rand(10, 110), 3,
        {color:'#2a2438', spMin:20, spMax:90, lifeMin:0.3, lifeMax:0.6, sizeMin:3, sizeMax:7, grav:-60});
    });
  }
  skAt(860, ()=>{
    const s = skSpot(p, tg, 150, 740);
    addEffect('skyCrack', s.x, s.y - 210, 1.0, {width:260, color:'#ffe2ef'});
    addEffect('skillSigil', s.x, s.y, 1.0, {kind:'dagger', r:150, h:40, color:'#ff5fa2', color2:'#7a2c5a', color3:'#ffd1e6', spin:1.3});
    G.flash = Math.max(G.flash || 0, 0.3); G.hitFlashColor = '#fff';
  });
  skAt(980, ()=>{
    const s = skSpot(p, tg, 160, 740);
    p.facing = s.x >= p.x ? 1 : -1;
    /* 终极背刺：瞬身贯到目标身后 */
    p.x = clamp(s.x - p.facing * 70, WORLD_L + 30, WORLD_R - 30);
    shadowAfter(p, p.x, p.y, 6);
    shadowTrail(p, s.x, s.y);
    /* ★ v59 十字双斩：收细弧刃、去掉一层叠光，避免突兀的粉色大圆弧 */
    addEffect('slashArc', s.x, s.y, 0.26, {facing:p.facing, color:'#ff5fa2', size:1.15, typeStr:'stab'});
    addEffect('slashArc', s.x, s.y - 20, 0.26, {facing:-p.facing, color:'#ffe2ef', size:1.05, typeStr:'stab'});
    addEffect('lightBloom', s.x, s.y - 44, 0.35, {r:120, rays:12, color:'#ffe2ef'});
    meleeAoe(p, s.x, s.y, 215, A * 210, {kb:340, launch:true});
    stunFoes(p, s.x, s.y, 220, 0.6, '贯日', '#ffe2ef');
    spawnText(s.x, s.y - 175, 150, '白 虹 贯 日', '#ff5fa2', 34);
    skBurst(s.x, s.y - 56, '#ff5fa2', 10, {grav:300});
    skShake(20, 0.12, '#ff5fa2');
    fxHitstop(0.12);
    /* 余斩 */
    skAt(470, ()=>{
      const s2 = skSpot(p, tg, 170, 740);
      addEffect('slashArc', s2.x, s2.y - 20, 0.26, {facing:p.facing, color:'#ff88b8', size:1.8});
      meleeAoe(p, s2.x, s2.y, 180, A * 90, {kb:150});
      skBurst(s2.x, s2.y - 50, '#ff5fa2', 7, {grav:260});
      skShake(11, 0.06, '#ff5fa2');
    });
  });
}

/* ================= 驭兽师（每招召唤不同灵兽作战 · 粒子灵兽） ================= */
/* 召灵兽：粒子模型绘制的灵兽从施法者身边飞向目标（不用图片精灵）
   p=施法者  s=追踪落点(活坐标)  dur=飞行+驻留时长  o={mkey,color,scale,fromX,fromY,arc} */
function summonBeast(p, s, dur, o){
  o = o || {};
  const fx = o.fromX !== undefined ? o.fromX : p.x - p.facing * 36;
  const fy = o.fromY !== undefined ? o.fromY : p.y - 84;
  addEffect('beastSpirit', fx, fy, dur, {
    sx: fx, sy: fy, tx: s.x, ty: s.y - 42,
    mkey: o.mkey || 'wolf', color: o.color || '#7fe8d4', scale: o.scale || 1.0,
    facing: (s.x >= fx) ? 1 : -1, arc: o.arc !== undefined ? o.arc : 80, h0: o.h0 || 0
  });
}
/* 1 哮天犬：《西游记》· 二郎神——摇铃唤出哮天犬扑咬 */
function castBeastXiaotian(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 220);
  skCastPose(p, 0.5, '哮 天 犬', '#35d0ba', 36);
  /* ★ v56 职业签名阵：beast · paw */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'paw', r:170, h:52,
    color:'#35d0ba', color2:'#ffd166', color3:'#d8fff4', spin:1.25});
  skCastAura(p, 0.5, '#35d0ba', 4);
  /* 常驻灵兽：哮天犬跟随主人，自动扑咬最近敌人 */
  if(typeof summonPet === 'function') summonPet(p, {mkey:'wolf', color:'#7fe8d4', scale:0.95, atkMul:14, effect:'bite', cd:1.1, life:18});
  addEffect('hitRing', p.x, p.y - 60, 0.3, {color:'#ffd166', r:44});
  skAt(160, ()=>{
    const s = skSpot(p, tg, 135, 640);
    /* 哮天犬自施法者身侧扑向目标 */
    summonBeast(p, s, 0.9, {mkey:'wolf', color:'#7fe8d4', scale:0.95});
    addEffect('spiritAvatar', s.x, s.y, 0.75, {color:'#35d0ba', scale:1.15, kind:'dragon'});
    skAt(420, ()=>{
      /* 到位后落咬：第二只自上而下俯咬 */
      const s2 = skSpot(p, tg, 135, 640);
      summonBeast(p, s2, 0.55, {mkey:'wolf', color:'#a8f0e0', scale:0.9, fromY:s2.y - 230, arc:0});
      addEffect('slashArc', s2.x, s2.y, 0.2, {facing:p.facing, color:'#7fe8d4', size:1.2});
      addEffect('emberBurst', s2.x, s2.y - 26, 0.4, {color:'#35d0ba', r:120, n:12, rot:rand(0, TAU)});
      meleeAoe(p, s2.x, s2.y, 138, A * 56, {kb:260});
      skBurst(s2.x, s2.y - 46, '#35d0ba', 6, {grav:240});
      skShake(9, 0.05, '#35d0ba');
    });
  });
}
/* 2 九尾魅火：《山海经》· 青丘九尾——召唤九尾灵狐，魅火三荡 */
function castBeastNineTail(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 240);
  skCastPose(p, 0.8, '九 尾 魅 火', '#ffb04a', 38);
  skCastAura(p, 0.8, '#ffb04a', 4);
  /* 常驻灵兽：九尾灵狐跟随主人，魅火扑击 */
  if(typeof summonPet === 'function') summonPet(p, {mkey:'fox', color:'#ffb04a', scale:0.95, atkMul:12, effect:'bite', cd:1.4, life:18});
  skAt(220, ()=>{
    const s = skSpot(p, tg, 150, 760);
    /* 九尾灵狐飞向目标 */
    summonBeast(p, s, 1.4, {mkey:'fox', color:'#ffb04a', scale:0.95});
    /* 九尾虚火绽开 */
    for(let i = 0; i < 9; i++){
      skAt(i * 45, ()=>{
        const a = i * (TAU / 9);
        addEffect('hitRing', s.x + Math.cos(a) * 66, s.y - 50 + Math.sin(a) * 40, 0.3, {color:i % 2 ? '#ffd166' : '#ff7a4a', r:26});
      });
    }
  });
  for(let w = 0; w < 3; w++){
    skAt(480 + w * 460, ()=>{
      const s = skSpot(p, tg, 150, 760);
      addEffect('fireLotus', s.x, s.y - 26, 0.75, {scale:1.0 + w * 0.18, spin:1.2, bloomDur:0.3});
      addEffect('explosion', s.x, s.y, 0.4, {color:'#ff7a4a', r:120});
      meleeAoe(p, s.x, s.y, 145, A * 20, {kb:140});
      for(let k = 0; k < 4; k++){
        spawnParticles(s.x + rand(-60, 60), s.y - rand(20, 110), 2,
          {color:k % 2 ? '#ffb04a' : '#ffd166', spMin:70, spMax:190, lifeMin:0.3, lifeMax:0.55, sizeMin:3, sizeMax:6, grav:140});
      }
      skShake(6, 0.03, '#ffb04a');
    });
  }
  skAt(1800, ()=>{
    const s = skSpot(p, tg, 160, 760);
    addEffect('explosion', s.x, s.y, 0.55, {color:'#ffb04a', r:180});
    addEffect('fireLotus', s.x, s.y - 30, 0.9, {scale:2.1, spin:1.4, bloomDur:0.28});
    meleeAoe(p, s.x, s.y, 175, A * 38, {kb:260, launch:true});
    skShake(11, 0.06, '#ffb04a');
  });
}
/* 3 白虎啸风：《山海经》· 白虎——召唤白虎虚影扑向敌阵，风从虎啸 */
function castBeastTigerRoar(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 260);
  skCastPose(p, 0.85, '白 虎 啸 风', '#e8f4ff', 40);
  /* ★ v56 职业签名阵：beast · paw */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'paw', r:170, h:52,
    color:'#35d0ba', color2:'#ffd166', color3:'#d8fff4', spin:1.25});
  skCastAura(p, 0.85, '#e8f4ff', 5);
  /* 常驻灵兽：白虎跟随主人，扑击击退并慑服敌人 */
  if(typeof summonPet === 'function') summonPet(p, {mkey:'tiger', color:'#e8f4ff', scale:1.1, atkMul:18, effect:'knock', cd:1.6, life:18});
  skAt(200, ()=>{
    const s = skSpot(p, tg, 150, 700);
    /* 白虎扑向目标 */
    summonBeast(p, s, 1.2, {mkey:'tiger', color:'#e8f4ff', scale:1.2});
  });
  skAt(480, ()=>{
    const s = skSpot(p, tg, 160, 700);
    addEffect('shockWave', s.x, s.y + 2, 0.6, {facing:p.facing, r:380, color:'#e8f4ff'});
    addEffect('skillSigil', s.x, s.y, 0.7, {kind:'paw', r:150, h:40, color:'#e8f4ff', color2:'#ffd166', color3:'#d8fff4', spin:1.3});
    addEffect('lightBloom', s.x, s.y - 60, 0.45, {r:210, rays:18, color:'#e8f4ff'});
    /* 风刃横扫 */
    for(let i = 0; i < 6; i++){
      skAt(i * 35, ()=>{
        spawnParticles(s.x + (i - 3) * 46, s.y - rand(16, 120), 3,
          {color:'#e8f4ff', angle:0, spread:0.4, spMin:160, spMax:320, lifeMin:0.2, lifeMax:0.45, sizeMin:2, sizeMax:5, grav:0});
      });
    }
    meleeAoe(p, s.x, s.y, 310, A * 92, {kb:360});
    stunFoes(p, s.x, s.y, 330, 0.9, '慑服', '#e8f4ff');
    skShake(15, 0.1, '#e8f4ff');
    fxHitstop(0.05);
  });
}
/* 4 玄武镇岳：《山海经》· 玄武——召唤玄武兽魂压向敌阵，愈己慑敌 */
function castBeastTurtleGuard(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 260);
  skCastPose(p, 1.0, '玄 武 镇 岳', '#7fe8d4', 40);
  skCastAura(p, 1.0, '#7fe8d4', 5);
  /* 常驻灵兽：玄武龟兽跟随主人，定期护主回血 */
  if(typeof summonPet === 'function') summonPet(p, {mkey:'bear', color:'#7fe8d4', scale:1.1, atkMul:12, effect:'heal', cd:1.8, life:18});
  addEffect('runeCircle', p.x, p.y, 1.1, {color:'#35d0ba', color2:'#bff2e8', r:150, n:5, speed:2.2});
  skAt(180, ()=>{
    const s = skSpot(p, tg, 150, 700);
    /* 玄武自头顶缓缓压向目标 */
    summonBeast(p, s, 1.5, {mkey:'bear', color:'#7fe8d4', scale:1.15, fromY:s.y - 300, arc:0});
  });
  skAt(560, ()=>{
    const s = skSpot(p, tg, 160, 700);
    addEffect('shockWave', s.x, s.y + 2, 0.7, {facing:p.facing, r:300, color:'#7fe8d4'});
    addEffect('groundCrack', s.x, s.y, 1.0, {color:'#35d0ba'});
    addEffect('lightBloom', s.x, s.y - 56, 0.5, {r:190, rays:16, color:'#7fe8d4'});
    meleeAoe(p, s.x, s.y, 260, A * 92, {kb:230});
    stunFoes(p, s.x, s.y, 265, 1.0, '镇压', '#7fe8d4');
    pvpHeal(p, p.maxHp * 0.22);
    spawnText(p.x, p.y - 150, 90, '+' + Math.round(p.maxHp * 0.22), '#7af0c8', 22);
    for(let k = 0; k < 8; k++){
      skAt(k * 45, ()=>{
        spawnParticles(p.x + rand(-34, 34), p.y - rand(10, 120), 2,
          {color:'#bff2e8', angle:-Math.PI/2, spread:0.6, spMin:60, spMax:160, lifeMin:0.4, lifeMax:0.7, sizeMin:2, sizeMax:5, grav:-120});
      });
    }
    skShake(13, 0.09, '#35d0ba');
  });
}
/* 5 朱雀焚天：《山海经》· 朱雀——召唤朱雀俯冲，燎原焚天 */
function castBeastSuzaku(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 260);
  skCastPose(p, 1.2, '朱 雀 焚 天', '#ffb04a', 42);
  skCastAura(p, 1.2, '#ffb04a', 5);
  /* 常驻灵兽：朱雀火鸟跟随主人，凌空俯冲突袭 */
  if(typeof summonPet === 'function') summonPet(p, {mkey:'phoenix', color:'#ff7a4a', scale:1.1, atkMul:15, effect:'bite', cd:1.3, life:18});
  /* 火径铺路 + 朱雀自天俯冲 */
  for(let i = 0; i < 5; i++){
    skAt(180 + i * 90, ()=>{
      const s = skSpot(p, tg, 130 + i * 56, 800);
      addEffect('groundFire', s.x, s.y, 0.8, {color:'#ff7a4a'});
      addEffect('emberBurst', s.x, s.y - 24, 0.4, {color:'#ff7a4a', r:110, n:10, rot:rand(0, TAU)});
    });
  }
  skAt(420, ()=>{
    const s = skSpot(p, tg, 150, 800);
    /* 朱雀自九天俯冲而下 */
    summonBeast(p, s, 1.0, {mkey:'phoenix', color:'#ff7a4a', scale:1.2, fromX:s.x - p.facing * 60, fromY:s.y - 320, arc:0});
    skAt(320, ()=>{
      /* 第二只朱雀贴地掠杀 */
      const s2 = skSpot(p, tg, 150, 800);
      summonBeast(p, s2, 0.8, {mkey:'phoenix', color:'#ffb04a', scale:1.15});
    });
  });
  /* 第一波：火莲炸裂 */
  skAt(660, ()=>{
    const s = skSpot(p, tg, 140, 800);
    addEffect('explosion', s.x, s.y, 0.5, {color:'#ffb04a', r:160});
    addEffect('fireLotus', s.x, s.y - 28, 0.8, {scale:1.9, spin:1.2, bloomDur:0.3});
    meleeAoe(p, s.x, s.y, 160, A * 76.8, {kb:170});
    skShake(9, 0.05, '#ffb04a');
  });
  /* 第二波：焚天 */
  skAt(1120, ()=>{
    const s = skSpot(p, tg, 150, 800);
    addEffect('explosion', s.x, s.y, 0.65, {color:'#ff7a4a', r:220});
    addEffect('fireLotus', s.x, s.y - 30, 0.95, {scale:2.6, spin:1.5, bloomDur:0.26});
    addEffect('skillSigil', s.x, s.y, 0.8, {kind:'paw', r:150, h:40, color:'#ff7a4a', color2:'#ffd166', color3:'#d8fff4', spin:1.3});
    meleeAoe(p, s.x, s.y, 205, A * 105.6, {kb:300, launch:true});
    for(let k = 0; k < 6; k++){
      spawnParticles(s.x + rand(-90, 90), s.y - rand(20, 130), 3,
        {color:k % 2 ? '#ffb04a' : '#ff7a4a', angle:-Math.PI/2, spread:1.0, spMin:90, spMax:240, lifeMin:0.35, lifeMax:0.65, sizeMin:3, sizeMax:6, grav:220});
    }
    skShake(14, 0.08, '#ff7a4a');
  });
}
/* 6 四象归宗（终极）：《礼记》· 四象——青龙白虎朱雀玄武依次降临 */
function castBeastFourSymbols(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 260);
  skCastPose(p, 1.5, '四 象 归 宗', '#35d0ba', 44);
  /* ★ v56 职业签名阵：beast · paw */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'paw', r:170, h:52,
    color:'#35d0ba', color2:'#ffd166', color3:'#d8fff4', spin:1.25});
  skCastAura(p, 1.5, '#35d0ba', 6);
  /* 常驻灵兽：四象青龙统领，盘旋护主并强力扑击 */
  if(typeof summonPet === 'function') summonPet(p, {mkey:'dragon', color:'#3ad07a', scale:1.2, atkMul:22, effect:'knock', cd:1.5, life:18});
  addEffect('runeCircle', p.x, p.y, 1.6, {color:'#35d0ba', color2:'#bff2e8', r:180, n:7, speed:3.8});
  addEffect('skillSigil', p.x, p.y, 1.4, {kind:'paw', r:150, h:40, color:'#35d0ba', color2:'#ffd166', color3:'#d8fff4', spin:1.3});
  const seq = [
    { name:'青龙', mkey:'dragon',  color:'#3ad07a', kb:160, stun:0,
      fx:(p, s)=>{ summonBeast(p, s, 1.0, {mkey:'dragon', color:'#3ad07a', scale:1.15});
                addEffect('slashArc', s.x, s.y, 0.3, {facing:p.facing, color:'#3ad07a', size:1.7}); } },
    { name:'白虎', mkey:'tiger', color:'#e8f4ff', kb:180, stun:0.5,
      fx:(p, s)=>{ summonBeast(p, s, 1.0, {mkey:'tiger', color:'#e8f4ff', scale:1.2});
                addEffect('shockWave', s.x, s.y + 2, 0.5, {facing:p.facing, r:260, color:'#e8f4ff'});
                addEffect('lightBloom', s.x, s.y - 50, 0.4, {r:170, rays:14, color:'#e8f4ff'}); } },
    { name:'朱雀', mkey:'phoenix', color:'#ff7a4a', kb:160, stun:0,
      fx:(p, s)=>{ summonBeast(p, s, 1.0, {mkey:'phoenix', color:'#ff7a4a', scale:1.2, fromY:s.y - 280, arc:0});
                addEffect('groundFire', s.x, s.y, 0.85, {color:'#ff7a4a'});
                addEffect('fireLotus', s.x, s.y - 28, 0.85, {scale:2.0, spin:1.3, bloomDur:0.28});
                addEffect('explosion', s.x, s.y, 0.45, {color:'#ffb04a', r:150}); } },
    { name:'玄武', mkey:'snake', color:'#7fe8d4', kb:200, stun:0.7,
      fx:(p, s)=>{ summonBeast(p, s, 1.0, {mkey:'snake', color:'#7fe8d4', scale:1.15});
                addEffect('groundCrack', s.x, s.y, 0.9, {color:'#35d0ba'});
                addEffect('shockWave', s.x, s.y + 2, 0.55, {facing:p.facing, r:240, color:'#7fe8d4'}); } }
  ];
  for(let i = 0; i < 4; i++){
    skAt(520 + i * 500, ()=>{
      const s = skSpot(p, tg, 155, 780);
      const it = seq[i];
      it.fx(p, s);
      meleeAoe(p, s.x, s.y, 155, A * 66, {kb:it.kb});
      if(it.stun) stunFoes(p, s.x, s.y, 160, it.stun, it.name, it.color);
      skBurst(s.x, s.y - 48, it.color, 5, {grav:230});
      skShake(8, 0.04, it.color);
    });
  }
  /* 四象归一 */
  skAt(2680, ()=>{
    const s = skSpot(p, tg, 170, 780);
    spawnText(s.x, s.y - 170, 150, '四 象 归 一', '#bff2e8', 32);
    summonBeast(p, s, 0.9, {mkey:'qilin', color:'#bff2e8', scale:1.3});
    addEffect('explosion', s.x, s.y, 0.75, {color:'#35d0ba', r:280});
    addEffect('explosion', s.x, s.y, 0.55, {color:'#ffb04a', r:200});
    addEffect('shockWave', s.x, s.y + 2, 0.7, {facing:p.facing, r:360, color:'#bff2e8'});
    addEffect('skyCrack', s.x, s.y - 210, 0.9, {width:220, color:'#bff2e8'});
    meleeAoe(p, s.x, s.y, 280, A * 220, {kb:380, launch:true});
    skBloom(s.x, s.y - 40 - ((s.ref && s.ref.h) || 0), 250, '#7fe8d4', 20);
    skShake(18, 0.11, '#35d0ba');
    fxHitstop(0.1);
  });
}

/* ================= 玄冰使（凝聚各种形态的冰块作战） ================= */
/* 凝冰 */
function iceShape(x, y, dur, o){
  addEffect('iceShape', x, y, dur, Object.assign({color:'#9fd0ff'}, o || {}));
}
/* 1 北冥玄冰：《庄子·逍遥游》· 北冥——寒气凝锥，冰晶破空 */
function castFrostBeiming(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 240);
  skCastPose(p, 0.55, '北 冥 玄 冰', '#7fb2ff', 36);
  /* ★ v56 职业签名阵：frost · ice */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'ice', r:170, h:52,
    color:'#7fb2ff', color2:'#eaf6ff', color3:'#bfe0ff', spin:1.25});
  skCastAura(p, 0.55, '#7fb2ff', 4);
  for(let w = 0; w < 3; w++){
    const last = (w === 2);
    skAt(160 + w * 430, ()=>{
      const s = skStrike(p, tg, 130, 720, '#7fb2ff');
      /* ★v69 美术素材层：frostBeiming */
      addEffect('fxSprite', s.x, s.y-20, 1.2, {img:'frostBeiming', r:160, sizeMul:3.4, facing:p.facing, anchorY:0.34, grow:true, fromX:p.x, fromY:p.y-50, tint:'190,236,255', flashR:120});
      for(let i = 0; i < 2; i++){
        skAt(i * 45, ()=>{
          frostShot(p, p.x + p.facing * 26, p.y - 58 + rand(-22, 22), s.x, s.y - 40 - ((s.ref && s.ref.h) || 0), A * 7.2, {pierce:1, scale:1.35});
        });
      }
      /* 冰锥自地面刺出 */
      iceShape(s.x, s.y, 0.7, {shape:'spike', n:5, scale:1.0 + w * 0.15});
      addEffect('skyPillar', s.x, s.y, 0.6, {height:520, color:'#bfe0ff'});
      meleeAoe(p, s.x, s.y, 128, A * 45.6, {kb:last ? 260 : 140});
      for(let k = 0; k < 4; k++){
        spawnParticles(s.x + rand(-46, 46), s.y - rand(20, 100), 2,
          {color:'#bfe0ff', angle:-Math.PI/2, spread:0.8, spMin:80, spMax:200, lifeMin:0.3, lifeMax:0.6, sizeMin:2, sizeMax:5, grav:300});
      }
      skShake(last ? 9 : 6, 0.04, '#7fb2ff');
    });
  }
}
/* 2 冰魄银针：《神雕侠侣》· 李莫愁——银针如雨，寒毒入骨 */
function castFrostNeedles(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 250);
  skCastPose(p, 0.8, '冰 魄 银 针', '#bfe0ff', 36);
  skCastAura(p, 0.8, '#bfe0ff', 4);
  for(let v = 0; v < 3; v++){
    skAt(220 + v * 460, ()=>{
      const s = skSpot(p, tg, 140, 760);
      /* ★v69 美术素材层：frostNeedles */
      addEffect('fxSprite', s.x, s.y-20, 1.2, {img:'frostNeedles', r:150, sizeMul:3.2, facing:p.facing, anchorY:0.5, grow:false, fromX:p.x, fromY:p.y-50, tint:'190,236,255', flashR:110});
      /* 凝出五枚冰晶针 */
      for(let i = 0; i < 5; i++){
        skAt(i * 30, ()=>{
          frostShot(p, p.x + p.facing * 26, p.y - 58 + rand(-30, 30), s.x + rand(-66, 66), s.y - rand(16, 70) - ((s.ref && s.ref.h) || 0), A * 6.4, {pierce:1, speed:1000, scale:0.9, life:0.9});
          iceShape(s.x + rand(-60, 60), s.y, 0.5, {shape:'shard', rot:Math.PI / 2, dx:p.facing * 60, scale:0.7, fromH:0});
        });
      }
      meleeAoe(p, s.x, s.y, 118, A * 44.8, {kb:100});
      for(let k = 0; k < 3; k++){
        spawnParticles(s.x + rand(-50, 50), s.y - rand(16, 90), 2,
          {color:'#eaf6ff', spMin:50, spMax:150, lifeMin:0.25, lifeMax:0.5, sizeMin:2, sizeMax:4, grav:240});
      }
      skShake(5, 0.03, '#7fb2ff');
    });
  }
}
/* 3 雪拥蓝关：《左迁至蓝关示侄孙湘》· 韩愈——冰墙耸立于敌前，雪拥蓝关马不前 */
function castFrostBlueGate(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 260);
  skCastPose(p, 0.9, '雪 拥 蓝 关', '#bfe0ff', 40);
  /* ★ v56 职业签名阵：frost · ice */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'ice', r:170, h:52,
    color:'#7fb2ff', color2:'#eaf6ff', color3:'#bfe0ff', spin:1.25});
  skCastAura(p, 0.9, '#7fb2ff', 5);
  skAt(430, ()=>{
    const s = skSpot(p, tg, 160, 700);
      /* ★v69 美术素材层：frostBlueGate */
      addEffect('fxSprite', s.x, s.y-20, 1.2, {img:'frostBlueGate', r:150, sizeMul:3.2, facing:p.facing, imgFlip:true, anchorY:0.5, grow:true, fromX:p.x, fromY:p.y-50, tint:'190,236,255', flashR:130});
    /* 冰墙追着敌人立：挡在施法者与目标之间 */
    iceShape(s.x - p.facing * 80, s.y, 1.4, {shape:'wall', w:190, h0:130, scale:1.2});
    iceShape(s.x - p.facing * 150, s.y, 1.2, {shape:'wall', w:140, h0:100, scale:1.0});
    /* ★ v59：冰墙为主体，收细弧刃避免大圆弧 */
    addEffect('slashArc', s.x - p.facing * 70, s.y - 40 - ((s.ref && s.ref.h) || 0), 0.26, {facing:p.facing, color:'#bfe0ff', size:1.0, typeStr:'stab'});
    addEffect('shockWave', s.x - p.facing * 70, s.y + 2, 0.6, {facing:p.facing, r:340, color:'#eaf6ff'});
    addEffect('explosion', s.x - p.facing * 60, s.y - 20, 0.55, {color:'#7fb2ff', r:210});
    addEffect('lightBloom', s.x - p.facing * 65, s.y - 60, 0.45, {r:190, rays:16, color:'#bfe0ff'});
    /* 冰浪吞敌 */
    meleeAoe(p, s.x, s.y, 290, A * 88, {kb:320});
    stunFoes(p, s.x, s.y, 300, 1.2, '马不前', '#eaf6ff');
    /* 漫天卷雪 */
    for(let i = 0; i < 7; i++){
      skAt(i * 40, ()=>{
        spawnParticles(s.x + (i - 3) * 46, s.y - rand(16, 130), 4,
          {color:i % 2 ? '#eaf6ff' : '#bfe0ff', angle:p.facing > 0 ? rand(-0.5, 0.5) : rand(Math.PI - 0.5, Math.PI + 0.5), spread:0.5, spMin:180, spMax:380, lifeMin:0.25, lifeMax:0.5, sizeMin:2, sizeMax:5, grav:120});
      });
    }
    skShake(14, 0.09, '#7fb2ff');
    G.flash = Math.max(G.flash || 0, 0.12); G.hitFlashColor = '#eaf6ff';
  });
}
/* 4 千里冰封：《沁园春·雪》——冰锥冻土追敌，三环封敌 */
function castFrostSealThousandLi(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 260);
  skCastPose(p, 1.1, '千 里 冰 封', '#bfe0ff', 42);
  skCastAura(p, 1.1, '#7fb2ff', 5);
  addEffect('skillSigil', p.x, p.y, 1.2, {kind:'ice', r:150, h:40, color:'#bfe0ff', color2:'#eaf6ff', color3:'#bfe0ff', spin:1.3});
  for(let w = 0; w < 3; w++){
    skAt(320 + w * 470, ()=>{
      /* 每环都追着目标当前位置炸开 */
      const s = skSpot(p, tg, 170, 660);
      /* ★v69 美术素材层：frostThousandLi */
      addEffect('fxSprite', s.x, s.y-20, 1.2, {img:'frostThousandLi', r:160, sizeMul:3.2, facing:p.facing, anchorY:0.5, grow:true, fromX:p.x, fromY:p.y-50, tint:'190,236,255', flashR:140});
      /* 冰锥从目标四周地面刺出 */
      for(let i = 0; i < 3; i++){
        iceShape(s.x + rand(-150, 150), s.y + rand(-26, 26), 0.9, {shape:'spike', n:5, scale:0.8 + w * 0.2});
      }
      addEffect('runeCircle', s.x, s.y, 0.85, {color:'#7fb2ff', color2:'#eaf6ff', r:145 + w * 46, n:6, speed:2.8});
      addEffect('shockWave', s.x, s.y + 2, 0.55, {facing:p.facing, r:230 + w * 72, color:'#eaf6ff'});
      meleeAoe(p, s.x, s.y, 190 + w * 36, A * 66, {kb:150});
      stunFoes(p, s.x, s.y, 200 + w * 36, 0.9, '冰封', '#eaf6ff');
      for(let k = 0; k < 4; k++){
        spawnParticles(s.x + rand(-130, 130), s.y - rand(10, 110), 3,
          {color:'#bfe0ff', angle:-Math.PI/2, spread:0.9, spMin:60, spMax:180, lifeMin:0.35, lifeMax:0.65, sizeMin:2, sizeMax:5, grav:130});
      }
      skShake(9, 0.05, '#7fb2ff');
    });
  }
}
/* 5 万里雪飘：《沁园春·雪》——坠冰自九天而落，风雪吞敌 */
function castFrostSnowDragon(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 250);
  skCastPose(p, 1.3, '万 里 雪 飘', '#eaf6ff', 40);
  skCastAura(p, 1.3, '#bfe0ff', 5);
  /* 三枚坠冰自天而落 */
  for(let w = 0; w < 3; w++){
    skAt(300 + w * 520, ()=>{
      const s = skSpot(p, tg, 150, 780);
      /* ★v69 美术素材层：frostSnowDragon */
      addEffect('fxSprite', s.x, s.y-20, 1.2, {img:'frostSnowDragon', r:170, sizeMul:3.6, facing:p.facing, anchorY:0.5, grow:true, fromX:p.x, fromY:p.y-50, tint:'190,236,255', flashR:140});
      iceShape(s.x + rand(-60, 60), s.y, 0.75, {shape:'comet', fromH:430, scale:1.15, rot:rand(-0.2, 0.2)});
      iceShape(s.x + rand(-120, 120), s.y, 0.75, {shape:'comet', fromH:460, scale:0.8, rot:rand(-0.3, 0.3)});
      skAt(420, ()=>{
        addEffect('explosion', s.x, s.y, 0.5, {color:'#bfe0ff', r:150});
        iceShape(s.x, s.y, 0.7, {shape:'spike', n:5, scale:0.9});
        meleeAoe(p, s.x, s.y, 148, A * 72, {kb:140});
        for(let k = 0; k < 4; k++){
          spawnParticles(s.x + rand(-60, 60), s.y - rand(20, 110), 3,
            {color:'#eaf6ff', angle:-Math.PI/2, spread:1.0, spMin:70, spMax:200, lifeMin:0.3, lifeMax:0.6, sizeMin:2, sizeMax:5, grav:200});
        }
        skShake(8, 0.04, '#7fb2ff');
      });
    });
  }
  /* 终章：风雪炸裂 */
  skAt(1900, ()=>{
    const s = skSpot(p, tg, 160, 780);
    addEffect('explosion', s.x, s.y, 0.55, {color:'#bfe0ff', r:230});
    addEffect('runeCircle', s.x, s.y, 0.7, {color:'#7fb2ff', color2:'#eaf6ff', r:160, n:6, speed:3.2});
    meleeAoe(p, s.x, s.y, 215, A * 96, {kb:300, launch:true});
    skShake(13, 0.08, '#7fb2ff');
  });
}
/* 6 广寒降世（终极）：《淮南子》· 嫦娥奔月——冰莲盛放，寒狱三震 */
function castFrostGuanghan(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p);
  const tg = skAim(p, 260);
  skCastPose(p, 1.2, '广 寒 降 世', '#eaf6ff', 44);
  /* ★ v56 职业签名阵：frost · ice */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'ice', r:170, h:52,
    color:'#7fb2ff', color2:'#eaf6ff', color3:'#bfe0ff', spin:1.25});
  skCastAura(p, 1.2, '#eaf6ff', 6);
  addEffect('skillSigil', p.x, p.y, 1.6, {kind:'ice', r:150, h:40, color:'#bfe0ff', color2:'#eaf6ff', color3:'#bfe0ff', spin:1.3});
  addEffect('runeCircle', p.x, p.y, 1.5, {color:'#7fb2ff', color2:'#eaf6ff', r:210, n:8, speed:3.2});
  /* 广寒宫自天而降 */
  skAt(760, ()=>{
    const s = skSpot(p, tg, 170, 800);
      /* ★v69 美术素材层：frostGuanghan */
      addEffect('fxSprite', s.x, s.y-20, 1.2, {img:'frostGuanghan', r:240, sizeMul:4.4, facing:p.facing, anchorY:0.26, grow:true, fromX:p.x, fromY:p.y-50, tint:'190,236,255', flashR:190});
    addEffect('skyPillar', s.x, s.y, 1.1, {height:760, color:'#dfeeff'});
    addEffect('skyCrack', s.x, s.y - 220, 1.0, {width:200, color:'#eaf6ff'});
  });
  /* 第一震：冰莲盛放 */
  skAt(980, ()=>{
    const s = skSpot(p, tg, 175, 800);
    /* ★★ v64 冰晶爆发：中心冰柱冲天 + 放射冰棱簇 + 漂浮碎晶（参考图3） */
    addEffect('iceNova', s.x, s.y, 1.15, {color:'#8fd6ff', r:200, seed:Math.floor((G.t||0)*1000)%9999});
    iceShape(s.x, s.y, 1.3, {shape:'lotus', r:210, scale:1.25});
    addEffect('explosion', s.x, s.y, 0.85, {color:'#bfe0ff', r:300});
    addEffect('explosion', s.x, s.y, 0.6, {color:'#fff', r:220});
    addEffect('shockWave', s.x, s.y + 2, 0.75, {facing:p.facing, r:390, color:'#eaf6ff'});
    meleeAoe(p, s.x, s.y, 290, A * 100, {kb:300});
    stunFoes(p, s.x, s.y, 300, 1.3, '广寒', '#eaf6ff');
    for(let k = 0; k < 6; k++){
      spawnParticles(s.x + rand(-140, 140), s.y - rand(20, 140), 4,
        {color:'#eaf6ff', angle:-Math.PI/2, spread:1.1, spMin:90, spMax:230, lifeMin:0.4, lifeMax:0.75, sizeMin:2, sizeMax:6, grav:180});
    }
    skShake(16, 0.1, '#7fb2ff');
    fxHitstop(0.08);
  });
  /* 第二震：冰锥拔地 */
  skAt(1700, ()=>{
    const s = skSpot(p, tg, 170, 800);
    for(let i = 0; i < 3; i++){
      iceShape(s.x + (i - 1) * 80, s.y, 0.9, {shape:'spike', n:5, scale:1.3});
    }
    addEffect('shockWave', s.x, s.y + 2, 0.6, {facing:p.facing, r:280, color:'#eaf6ff'});
    meleeAoe(p, s.x, s.y, 245, A * 110, {kb:190});
    stunFoes(p, s.x, s.y, 250, 1.0, '寒潮', '#eaf6ff');
    skShake(12, 0.07, '#7fb2ff');
  });
  /* 第三震：冰牢封狱 */
  skAt(2440, ()=>{
    const s = skSpot(p, tg, 175, 800);
    iceShape(s.x, s.y, 1.5, {shape:'prison', r:190, scale:1.2});
    addEffect('explosion', s.x, s.y, 0.7, {color:'#bfe0ff', r:270});
    addEffect('runeCircle', s.x, s.y, 0.8, {color:'#7fb2ff', color2:'#eaf6ff', r:190, n:7, speed:-3.4});
    addEffect('shockWave', s.x, s.y + 2, 0.65, {facing:p.facing, r:340, color:'#eaf6ff'});
    meleeAoe(p, s.x, s.y, 265, A * 100, {kb:340, launch:true});
    stunFoes(p, s.x, s.y, 275, 1.2, '冰狱', '#eaf6ff');
    skBloom(s.x, s.y - 40 - ((s.ref && s.ref.h) || 0), 250, '#eaf6ff', 22);
    skShake(17, 0.11, '#7fb2ff');
    G.flash = Math.max(G.flash || 0, 0.22); G.hitFlashColor = '#eaf6ff';
    fxHitstop(0.1);
  });
}

/* ============================================================================
   ★★★ 新增六职业 · 36技能（v53）★★★
   神弓手 / 斗战僧 / 卧龙 / 丹青客 / 诗剑仙 / 水灵仙
   设计原则（沿用前四职业第三代规范）：
     · 每招 1~3 个"实伤波次"且间隔 ≥0.45s，PK 预算全额落地
     · 投射物全角度发射（按目标跳跃高度动态瞄准）+ homingStr:9 强智能追踪
     · AOE 落点用 skAim/skSpot 活坐标，飞行体全程追人
     · 视觉层华丽但粒子克制，复用现有特效类型 + 容量表，不拖慢游戏
   ============================================================================ */

/* ---- 六职业通用投射物：全角度 + 强追踪 ---- */
function heroShot(p, x, y, tx, ty, dmg, subKind, colors, opt){
  opt = opt || {};
  /* ★ v57：消灭「敌人头顶掉光球」套路——凡是起点远高于目标且就在目标头顶，
     一律改为从施法者身侧发射，形成全角度斜射，轨迹更有方向感。 */
  if(!opt.keepOrigin && ty - y > 170 && Math.abs(x - tx) < 300){
    x = p.x + p.facing*40; y = p.y - 56;
  }
  const dx = tx - x, dy = ty - y, dd = Math.hypot(dx, dy) || 1;
  const sp = opt.speed || 900;
  const vx = dx / dd * sp, vy0 = dy / dd * sp;
  const flight = opt.flight || null;   /* ★ v64 弧线/形状飞行：{type:'arc'|'wobble'|'spiral', amp, freq} */
  /* ★v92 炸弹专家：所有技能光球换成实物炸弹图片，命中判定交给技能落点统一装弹，
     投射物本身只做视觉飞行（noHit），避免同一个炸弹重复安装。 */
  const isBomb = !!(p && WEAPONS[p.weaponIdx] && WEAPONS[p.weaponIdx].id === 'bomber');
  G.projectiles.push({
    kind:'spellShot', subKind: isBomb ? 'bomber' : subKind,
    x, y, baseX:x, baseY:y, travel:0, flight:flight,
    h: opt.h || 44, vx, vy: vy0,
    life: opt.life || 1.25, w: opt.w || 24, hh: opt.hh || 26, dmg,
    pierce: opt.pierce !== undefined ? opt.pierce : 1,
    hitSet:new Set(), color:colors[0], glow:colors[1], core:colors[2],
    rot: Math.atan2(vy0, vx), owner:p, trail:true, scale:opt.scale || 1.25,
    homingStr: flight ? 0 : 9,   /* ★ 弧线飞行关闭强追踪，走自己的轨迹 */
    noHoming: flight ? true : false,
    noHit: isBomb,
    bombColor: isBomb ? ((BOMB_TYPES[(typeof G._bombType !== 'undefined' && G._bombType) || 'normal'] || {}).color || '#ffb04a') : null
  });
}
/* ---- 从施法者射向活目标的一串追踪弹（斜射） ---- */
function heroVolley(p, n, dmgEach, subKind, colors, opt){
  opt = opt || {};
  const tg = skAim(p, 260);
  for(let i = 0; i < n; i++){
    skAt(i * (opt.gap || 45), ()=>{
      const tx = tg.x + (opt.spread ? rand(-opt.spread, opt.spread) : 0);
      const ty = tg.y - (opt.rise ? rand(0, opt.rise) : 0);
      heroShot(p, p.x + p.facing * 34, p.y - 58, tx, ty, dmgEach, subKind, colors, opt);
      addEffect('lightBloom', p.x + p.facing * 34, p.y - 58, 0.22,
        {r:34, rays:8, color:colors[1], rot:rand(0,TAU)});
    });
  }
}
/* ---- 通用落点爆发（华丽但克制）---- */
function heroBurst(x, y, color, color2, R){
  /* ★ v57：命中表现按职业分化——不再18个职业共用「爆炸+光晕+冲击波+粒子」四件套。
     只保留少量点缀粒子，主体改用职业标志性几何/物象。 */
  const R0 = R || 120;
  const src = (typeof currentSkillCaster !== 'undefined' && currentSkillCaster)
    || (G && G.lastSkillCaster) || (G && G.player);
  const wid = (src && WEAPONS && WEAPONS[src.weaponIdx]) ? WEAPONS[src.weaponIdx].id : 'sword';
  switch(wid){
    case 'zither':
      addEffect('soundRipple', x, y, 0.7, {color:color2, r:R0*1.45, rings:3, flat:0.3});
      addEffect('runeCircle', x, y, 0.6, {color:color, color2:color2, r:R0, n:5, speed:2.4});
      break;
    case 'shadow':
      addEffect('ghostHand', x, y, 0.55, {color:color, n:4, gap:42});
      addEffect('bloodStain', x, y, 0.7, {size:R0*0.7});
      break;
    case 'beast':
      addEffect('spiritAvatar', x, y, 0.7, {color:color, scale:1.15, kind:'dragon'});
      addEffect('shockWave', x, y+2, 0.5, {facing:1, r:R0*1.6, color:color2});
      break;
    case 'frost':
      addEffect('iceShape', x, y, 0.7, {shape:'spike', n:5, scale:1.15});
      addEffect('hitRing', x, y, 0.45, {color:color2, r:R0});
      break;
    case 'archer':
      addEffect('meteorFall', x, y, 0.55, {color:color2, n:3, gap:70, size:24, from:420});
      addEffect('hitRing', x, y, 0.4, {color:color, r:R0*0.8});
      break;
    case 'monkey':
      addEffect('dharmaWheel', x, y, 0.6, {color:color, color2:color2, r:R0, n:8, speed:2.6});
      addEffect('shockWave', x, y+2, 0.5, {facing:1, r:R0*1.5, color:color2});
      break;
    case 'strategist':
      addEffect('flameDragon', x, y, 0.75, {color:color, r:R0*0.55, n:18, h:400});
      addEffect('runeCircle', x, y, 0.6, {color:color2, color2:color, r:R0, n:8, speed:2.2});
      break;
    case 'painter':
      addEffect('inkStroke', x, y, 0.6, {color:'#20242e', color2:color, w:R0*2, h:60, angle:rand(-0.6,0.6)});
      addEffect('palmPrint', x, y, 0.6, {color:color2, scale:1.1});
      break;
    case 'poet':
      addEffect('skillSigil', x, y, 0.65, {kind:'fan', r:R0, h:30, color:color, color2:color2, color3:'#ffffff'});
      addEffect('soundRipple', x, y, 0.5, {color:color2, r:R0*1.2, rings:2, flat:0.3});
      break;
    case 'serpent':
      addEffect('lotusBurst', x, y, 0.7, {color:color, color2:color2, r:R0});
      addEffect('shockWave', x, y+2, 0.55, {facing:1, r:R0*1.6, color:color2});
      break;
    default:
      addEffect('explosion', x, y, 0.55, {color:color, r:R0});
      addEffect('lightBloom', x, y, 0.5, {r:R0*1.5, rays:14, color:color2, rot:rand(0,TAU)});
      addEffect('shockWave', x, y+2, 0.5, {facing:1, r:R0*1.7, color:color2});
  }
  /* 点缀粒子：从10颗降到4~6颗，避免一团糊光 */
  skBurst(x, y, color, (wid==='fist'||wid==='axe') ? 7 : 4,
    {grav:260, spMin:90, spMax:280});
}

/* ★ v59：撤销 v58 的全局统一三连杀（castTriad/TRIAD_COLORS）。
   10 职业套同一套环骨架，看起来处处雷同，与「各有特色」的目标相反。
   各职业回归 heroBurst 专属命中 + skillSigil 签名阵，这两套本就形态各异。

   ★ v60：逐职业「独立设计」收尾演出——不共用任何统一骨架。
   只借鉴视频「三段递进打击」的节奏思想，具体形态每职业完全不同：
   琴=音波同心环 / 影=三段瞬闪 / 兽=四灵兽扑击 / 冰=冰晶逐层绽放 /
   弓=金箭天降 / 僧=三重金钟 / 卧龙=八阵展开 / 画=水墨三笔 /
   诗=折扇三开 / 水灵=油纸伞水刃。纯视觉，不改伤害与 PK 预算。 */
function castFinisher(p, wid){
  if(!p || wid === undefined) return;
  const tg = skAim(p, 240);
  const TX = () => tg.x, TY = () => tg.y;
  const sk = (ms, fn)=> skAt(ms, ()=>{ if(G && gameState === 'playing') fn(); });
  switch(wid){
    /* 琴师：三层音波同心环由内向外扩散，环上五线谱，最后宫音炸开 */
    case 'zither':
      addEffect('skillSigil', p.x, p.y, 1.1, {kind:'note', r:160, h:52,
        color:'#7fe3ff', color2:'#b388ff', color3:'#ffe9a8', spin:1.1});
      for(let i=0;i<3;i++) sk(i*180, ()=>{
        addEffect('soundRipple', TX(), TY()-40, 0.85, {color:i===2?'#ffe9a8':'#b388ff', r:190+i*40, rings:2, flat:0.32});
      });
      sk(560, ()=> addEffect('runeCircle', TX(), TY(), 0.9, {color:'#7fe3ff', color2:'#ffe9a8', r:150, n:5, speed:3}));
      break;
    /* 影刃：不画任何环——三次瞬闪各留残影+一道细十字斩，收尾鬼手 */
    case 'shadow':
      for(let i=0;i<3;i++) sk(i*170, ()=>{
        const fx = TX() + (i-1)*54;
        addEffect('afterImage', fx, p.y, 0.3, {color:'#ff5fa2', facing:p.facing});
        addEffect('slashArc', fx, TY(), 0.22, {facing:i%2?1:-1, color:'#ff5fa2', size:1.05, typeStr:'stab'});
      });
      sk(520, ()=>{ addEffect('ghostHand', TX(), TY(), 0.5, {color:'#ff5fa2', n:4, gap:40}); });
      break;
    /* 驭兽师：四道灵兽影从四方位扑向目标（不用环） */
    case 'beast': {
      const beasts = [
        {mkey:'wolf', color:'#7fe8d4', ox:-150, oy:-30},
        {mkey:'tiger',color:'#ffc25a', ox:150, oy:-10},
        {mkey:'fox',  color:'#ff8a6a', ox:-90, oy:60},
        {mkey:'eagle',color:'#bfe0ff', ox:110, oy:70}
      ];
      beasts.forEach((b,i)=> sk(i*140, ()=>{
        addEffect('beastSpirit', TX()+b.ox, TY()+b.oy, 0.55,
          {sx:TX()+b.ox, sy:TY()+b.oy, tx:TX(), ty:TY()-42, mkey:b.mkey, color:b.color, scale:1.0, arc:60});
      }));
      sk(620, ()=> addEffect('shockWave', TX(), TY()+2, 0.5, {facing:1, r:200, color:'#ffc25a'}));
      break;
    }
    /* 玄冰使：六角冰晶由外到内逐层绽放，纯几何不画环 */
    case 'frost':
      for(let i=0;i<3;i++) sk(i*200, ()=>{
        iceShape(TX(), TY(), 0.9, {shape:i===0?'lotus':'spike', r:190-i*40, scale:1.25-i*0.15, color:'#eaf6ff'});
      });
      sk(640, ()=> addEffect('iceShape', TX(), TY(), 0.7, {shape:'prison', r:150, scale:1.1, color:'#7fb2ff'}));
      break;
    /* 神弓手：一支金箭从天垂直钉落，落点日轮（不是环扩散） */
    case 'archer':
      sk(120, ()=>{
        heroShot(p, TX()+rand(-40,40), TY()-420, TX(), TY(), 0, 'arrow',
          ['#ffcf3f','#ff7a1f','#fff2c0'], {keepOrigin:true, speed:1600, w:30, hh:34, scale:2.2, life:0.55});
      });
      sk(340, ()=>{
        addEffect('skillSigil', TX(), TY(), 0.8, {kind:'sun', r:150, h:40, color:'#ffcf3f', color2:'#ff7a1f', color3:'#fff2c0', spin:1.2});
        addEffect('hitRing', TX(), TY(), 0.4, {color:'#fff2c0', r:130});
      });
      break;
    /* 伏魔僧：三重金钟自上而下收束扣住目标，钟体轮廓非环 */
    case 'monkey':
      for(let i=0;i<3;i++) sk(i*190, ()=>{
        addEffect('skillSigil', TX(), TY()-i*8, 0.8, {kind:'bell', r:165-i*28, h:40,
          color:'#ffd166', color2:'#ff7a3d', color3:'#fff1c2', spin:i%2?1.1:-1.1});
      });
      sk(600, ()=> addEffect('dharmaWheel', TX(), TY(), 0.7, {color:'#ffd166', r:150, n:8, speed:2.4}));
      break;
    /* 卧龙：八阵图在地面展开，四面军旗依次立起 */
    case 'strategist':
      addEffect('skillSigil', TX(), TY(), 1.2, {kind:'array', r:180, h:40,
        color:'#5fd0ff', color2:'#ff3b5c', color3:'#9d7bff', spin:0.9});
      for(let i=0;i<4;i++) sk(220+i*130, ()=>{
        const a = i*Math.PI/2 + Math.PI/4;
        addEffect('runeCircle', TX()+Math.cos(a)*120, TY()+Math.sin(a)*60, 0.6,
          {color:'#ff3b5c', color2:'#5fd0ff', r:70, n:4, speed:2.6});
      });
      break;
    /* 丹青客：三道水墨笔锋自左至右扫过，收尾一枚朱印 */
    case 'painter':
      for(let i=0;i<3;i++) sk(i*180, ()=>{
        addEffect('inkStroke', TX(), TY()-30+i*26, 0.65,
          {color:'#20242e', color2:i===2?'#ff5a5a':'#8a93a8', w:230, h:52, angle:-0.35+i*0.32});
      });
      sk(600, ()=> addEffect('palmPrint', TX(), TY(), 0.6, {color:'#ff5a5a', scale:1.15}));
      break;
    /* 诗剑仙：三柄折扇自下而上依次展开，扇面荡出墨气 */
    case 'poet':
      for(let i=0;i<3;i++) sk(i*190, ()=>{
        addEffect('skillSigil', TX()+(i-1)*46, TY()-i*22, 0.75, {kind:'fan', r:120+i*14, h:34,
          color:'#7fffd4', color2:'#b388ff', color3:'#ffffff', spin:i%2?1:-1});
      });
      sk(600, ()=> addEffect('soundRipple', TX(), TY()-40, 0.6, {color:'#b388ff', r:170, rings:2, flat:0.3}));
      break;
    /* 水灵仙：油纸伞在主目标头顶旋开，伞缘甩出三道水刃+水莲 */
    case 'serpent':
      addEffect('skillSigil', TX(), TY()-70, 1.1, {kind:'umbrella', r:160, h:34,
        color:'#b388ff', color2:'#7fd4ff', color3:'#e0f7ff', spin:1.3});
      for(let i=0;i<3;i++) sk(220+i*150, ()=>{
        addEffect('slashArc', TX()+(i-1)*50, TY(), 0.24,
          {facing:i%2?1:-1, color:'#7fd4ff', size:1.0, typeStr:'stab'});
      });
      sk(680, ()=> addEffect('lotusBurst', TX(), TY(), 0.7,
        {colors:['#b388ff','#7fd4ff','#e0f7ff','#ffffff'], r:140, rotateSpeed:2}));
      break;
    default:
      break;                                   /* 前 8 职业保留各自原有表现，不套用 */
  }
}

/* ===== v168 四职业积累机制 · 公共辅助 ===== */
/* =====================================================================
   ★★★ v169 三职业「空间机制」重做：彤弓贯穿钉射 / 风鸣羽扇风向推拉 / 森罗鬼杖骷髅鬼卒
   ★★★ v171 取消全部斩杀：1~6 招统一按常规技能伤害结算（meleeAoe → 练习模式预算池/上限），
        保留原有空间机制（钉退/推拉/鬼卒合围），并追加各自新特色：
        · 森罗鬼杖：每次施技随机召出 0~2 颗永久骷髅头追咬敌人直到其死亡（被动小额伤害）
        · 风鸣羽扇：大招将敌人吸入正中心风口 → 浮空3秒无法行动 + 自身10秒技能伤害×2 + 回一半内力
        · 彤弓：6技能特效触发后自动连射10次暴击追踪普攻（隐身/遁地/无敌目标打不到）
   场地：VW=1280，WORLD_L=70，WORLD_R=1210；5 轨 LANE_Y=[495,535,575,615,655]，中心轨 lane=2。
   ===================================================================== */

/* ---------- 公共工具 ---------- */
function accSt(p, key){
  if(!p) return {n:0};
  if(!p._accSt) p._accSt = {};
  if(!p._accSt[key]) p._accSt[key] = {n:0, t:0};
  return p._accSt[key];
}
function accTargets(p){
  const out = [];
  if(!G) return out;
  if(G.isPvp){ const t = (p===G.player)?G.player2:G.player; if(t && !t.dead) out.push(t); }
  else { for(const e of G.enemies) if(e.alive) out.push(e); }
  return out;
}
function accBegin(idx, label, color, melee){
  const c = v137Begin(idx, label, color, melee);
  if(c && c.p){
    /* ★v171 风鸣羽扇特色：大招吸入正中间风口后，10秒内技能伤害翻倍 */
    if((c.p.skillDmgX2Until || 0) > (G.t || 0)) c.A *= 2;
    /* ★v171 森罗鬼杖特色：每次施放技能随机召出 0~2 颗不会消失的骷髅头 */
    const w = WEAPONS[c.p.weaponIdx];
    if(w && w.id === 'ghost') ghostSpawnSkullsForSkill(c.p);
  }
  return c;
}
function accSpot(c){ return v137Spot(c); }
function accAlive(c){ return G && gameState === 'playing' && c && c.p && !c.p.dead; }
function accBlast(c, x, y, R, mult, opt){
  opt = opt || {};
  const dmg = c.A * c.dmg * (mult === undefined ? 1 : mult);
  const hit = { kb: 100 + c.idx * 32, launch: !!opt.launch };
  if(opt.kb !== undefined) hit.kb = opt.kb;
  if(opt.stun) hit.stun = opt.stun;
  meleeAoe(c.p, x, y, R, dmg, hit);
}
function poetryAdd(c, x, y, n){
  const st = accSt(c.p, 'poet');
  let hit = false;
  for(const e of accTargets(c.p)){ const dx=e.x-x, dy=(e.y-y)*2.2; if(dx*dx+dy*dy<170*170) hit=true; }
  if(hit){ st.n = Math.min(12, st.n + (n||1)); st.t = (G.t||0) + 8; }
  return st.n;
}
function poetBlast(c, x, y, R, mult, opt){
  accBlast(c, x, y, R, mult, opt || {});   /* 不传 acc => 保留练习模式上限 */
}

/* ==================== ★★★ v171 三职业新特色（取消一切斩杀，全部按常规技能伤害结算） ==================== */

/* ---------- 森罗鬼杖：施放技能随机召出 0~2 颗永久骷髅头，追咬敌人直到其死亡 ---------- */
const GHOST_SKULL_MAX = 30;          /* 同屏上限：防止长时间叠加过多影响性能 */
/* ★v172 每次技能召出 2~5 只（均值 3.5），总撕咬伤害与旧版（0~2 只、均值 1）保持一致 → 单只伤害 = 旧值 / 3.5 */
const GHOST_BITE_SCALE = 1 / 3.5;
/* ★v175 仅练习模式(PVP)单只骷髅撕咬伤害再降低20%；刷图(PVE)不降 */
const GHOST_BITE_MUL = 0.8;
function ghostSkullFoes(owner){
  const out = [];
  if(!G || !owner) return out;
  if(G.isPvp){
    const t = (owner === G.player) ? G.player2 : G.player;
    if(t && !t.dead) out.push(t);
  } else {
    for(const e of G.enemies) if(e.alive) out.push(e);
  }
  return out;
}
function ghostSpawnSkullsForSkill(p){
  if(!G || !p) return;
  if(G.isPvp && G.skillSeal) return;
  if(!G.ghostSkulls) G.ghostSkulls = [];
  const n = 2 + Math.floor(Math.random() * 4); /* ★v172 每次技能：2 / 3 / 4 / 5 颗 */
  if(!n) return;
  let added = 0;
  for(let i=0;i<n && G.ghostSkulls.length < GHOST_SKULL_MAX;i++){
    const a = rand(0, TAU), r = rand(40, 100);
    G.ghostSkulls.push({
      owner: p, x: p.x + Math.cos(a)*r, y: p.y - 60 + Math.sin(a)*18,
      h: 60 + rand(0, 40), t: rand(0, 3), phase: rand(0, TAU),
      biteCd: 0.6 + rand(0, 0.6), side: Math.random() < 0.5 ? -1 : 1
    });
    added++;
  }
  if(added > 0){
    spawnText(p.x, p.y - 150, 150, '骷髅鬼卒 +' + added, '#8affe0', 18);
    addEffect('skullRing', p.x, p.y, 0.5, {color:'#dff5e8', color2:'#39d9a0', n: added + 2, r: 60, spin: 1.4, turns: 1});
  }
}
function updateGhostSkulls(dt){
  if(!G) return;
  if(G.isPvp && G.skillSeal){ if(G.ghostSkulls) G.ghostSkulls.length = 0; return; }
  const list = G.ghostSkulls;
  if(!list || !list.length) return;
  for(let i=list.length-1;i>=0;i--){
    const s = list[i], owner = s.owner;
    if(!owner || owner.dead){ list.splice(i,1); continue; }
    const foes = ghostSkullFoes(owner);
    if(!foes.length){ list.splice(i,1); continue; }   /* 敌人死亡 → 鬼卒散去 */
    let tg = foes[0], bd = Infinity;
    for(const f of foes){
      const d = Math.abs(f.x - s.x) + Math.abs(f.y - s.y) * 0.4;
      if(d < bd){ bd = d; tg = f; }
    }
    s.t += dt;
    /* 追到目标身边绕飞 */
    const orbit = Math.sin(s.t*2.2 + s.phase) * 34;
    const tx = tg.x + orbit + s.side * 26;
    const ty = tg.y - 24;
    const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy) || 1;
    if(d > 3){ const mv = Math.min(d, 300 * dt); s.x += dx/d*mv; s.y += dy/d*mv; }
    /* 靠近后周期性撕咬（被动类小额伤害） */
    s.biteCd -= dt;
    if(s.biteCd <= 0 && Math.abs(tg.x - s.x) < 120 && Math.abs(tg.y - s.y) < 90){
      s.biteCd = 1.15 + rand(0, 0.25);
      const A = (owner.atk || 20) * (WEAPONS[owner.weaponIdx] ? WEAPONS[owner.weaponIdx].atkMul : 1);
      if(G.isPvp){
        if((tg.stealthT || 0) <= 0 && !tg.dead){
          /* 走 basic 通道：不吃技能预算池，但受 3.2 倍 PK 基础倍率/暴击/闪避/无敌约束；
             ★v172 单只伤害按 1/3.5 缩放（总伤害不变），noInvuln 防止多只同时咬被 0.3s 无敌帧吞掉 */
          damagePvpPlayer(tg, 3, owner, { kb: 0, basic: true, noInvuln: true, noBoost: true });   /* ★v176 练习模式单只骷髅固定3点伤害 */
        }
      } else if(tg.alive){
        const dmg = Math.max(3, Math.round(Math.max(A * 1.1, (tg.maxHp || 0) * 0.006) * GHOST_BITE_SCALE));   /* ★v175 刷图不降 */
        damageEnemy(tg, dmg, owner, { kb: 0 });
      }
      addEffect('slashArc', tg.x, tg.y - 30, 0.18, {facing: s.side, color:'#8affe0', r: 44});
      spawnParticles(tg.x, tg.y - 50, 3, {color:'#8affe0', spMin:40, spMax:140, lifeMin:0.15, lifeMax:0.35, sizeMin:2, sizeMax:4, grav:300});
    }
  }
}

/* ---------- 风鸣羽扇：大招把敌人吸入最中间风口 → 浮空3秒无法行动 + 10秒技能伤害×2 + 回复一半最大内力 ---------- */
const WIND_CORE_R = 62;              /* 正中心风口判定半径（与普通风眼150px区分） */
const WIND_FLOAT_DUR = 3;
const WIND_DMG_X2_DUR = 10;
function windCoreHitCheck(c){
  if(!G || !c || !c.p) return;
  const cx = (WORLD_L + WORLD_R) / 2;
  let hitAny = false;
  for(const e of accTargets(c.p)){
    if(entLane(e) !== 2) continue;
    if(Math.abs(e.x - cx) > WIND_CORE_R) continue;
    hitAny = true;
    /* 浮空3秒：定身(rootT) + 悬空(floatT)，期间无法移动/技能/普攻/翻滚/跳跃 */
    e.rootT = Math.max(e.rootT || 0, abnDur(WIND_FLOAT_DUR));
    e.floatT = WIND_FLOAT_DUR;
    e.rootColor = '#a8f0ff';
    e.action = null; e.attackBuffer = 0; e.kx = 0; e.dodgeT = 0; e.jumpT = 0;
    e.coyoteT = 0; e.jumpBufT = 0; e.landingT = 0;
    e.h = Math.max(e.h || 0, 100);
    e.vy = 0;
    spawnText(e.x, e.y - 140, 170, '风口浮空·3秒', '#a8f0ff', 20);
    addEffect('stormAura', e.x, e.y - 30, 1.0, {color:'#a8f0ff', r: 140});
    addEffect('runeCircle', e.x, e.y, 0.8, {color:'#a8f0ff', color2:'#ffffff', r: 100, n: 8, speed: 2.6});
  }
  if(hitAny){
    const p = c.p;
    p.skillDmgX2Until = (G.t || 0) + WIND_DMG_X2_DUR;
    const gain = Math.round((p.maxMp || 0) * 0.5);
    if(gain > 0){
      p.mp = Math.min(p.maxMp, (p.mp || 0) + gain);
      spawnText(p.x, p.y - 150, 160, '+' + gain + ' 内力', '#7fd4ff', 18);
    }
    spawnText(p.x, p.y - 190, 170, '风势·技能伤害×2 (10秒)', '#a8f0ff', 20);
    addEffect('runeCircle', p.x, p.y, 0.9, {color:'#a8f0ff', color2:'#ffffff', r: 130, n: 10, speed: 3.0});
    G.flash = Math.max(G.flash || 0, 0.12); G.hitFlashColor = '#a8f0ff';
  }
}

/* ---------- 彤弓：6技能特效触发后，自动连射 10 次暴击追踪普攻（隐身/遁地/无敌目标打不到） ---------- */
function archerAutoCritVolley(p, n){
  if(!G || !p) return;
  const w = WEAPONS[p.weaponIdx]; if(!w) return;
  const cnt = n || 10;
  const c0 = (w.combo && w.combo[0]) ? w.combo[0] : {dmg: 1.0};
  const base = (p.atk || 20) * (w.atkMul || 1) * (c0.dmg || 1.0)
             * (typeof RANGED_BASIC_DMG_MUL !== 'undefined' ? RANGED_BASIC_DMG_MUL : 0.68);
  spawnText(p.x, p.y - 170, 170, '落日·追魂十箭', '#ffcf5a', 20);
  for(let i=0;i<cnt;i++){
    skAt(60 + i * 85, function(){
      if(!G || gameState !== 'playing' || p.dead) return;
      const tg = getSkillTarget(p, false);
      const sx = p.x + (p.facing || 1) * 38, sy = p.y - 58;
      const tx = tg ? tg.x : p.x + (p.facing || 1) * 260;
      const ty = tg ? tg.y : p.y;
      heroShot(p, sx, sy, tx, ty, base, 'arrow', ['#ffcf5a','#ffe9a8','#fff6d0'], {pierce: 0, life: 2.2, speed: 1180});
      const pr = G.projectiles[G.projectiles.length - 1];
      if(pr){
        pr.basic = true; pr.forceCrit = true; pr.homingStr = 14; pr.noHoming = false; pr.life = 2.2;
      }
      addEffect('lightBloom', sx, sy, 0.2, {r: 30, rays: 8, color: '#fff0a8'});
    });
  }
}

/* ==================== 彤弓：贯穿钉射（墙角压制） ====================
   命中箭把目标沿飞行方向钉退；目标被钉退到靠近场地边缘时进入【贯穿就绪】。
   前 5 招只钉退、受上限；6 招在目标处于就绪状态时贯穿致死。 */
function archerReady(e){
  if(!e) return false;
  if((e.archerEdgeUntil || 0) <= (G.t || 0)) return false;
  const lo = WORLD_L + 190, hi = WORLD_R - 90;   /* 离开墙角即解除就绪，对手可以自行走开脱身 */
  return e.x >= hi || e.x <= lo;
}
function archerNail(c, x, y, extra){
  if(!G) return;
  const now = G.t || 0;
  const lo = WORLD_L + 190, hi = WORLD_R - 90;
  for(const e of accTargets(c.p)){
    const dx = e.x - x, dy = (e.y - y) * 2.2;
    if(dx*dx + dy*dy > (250 + (extra||0)) * (250 + (extra||0))) continue;
    if(now < (e.archerNailLock || 0)) continue;              /* 钉退冷却：同一目标1.1秒内只被钉退一次，杜绝无限压制 */
    const dir = Math.sign(e.x - c.p.x) || c.p.facing || 1;
    const raw = e.x + dir * (100 + c.idx * 5);
    e.x = clamp(raw, WORLD_L + 120, WORLD_R);                /* 硬边界：绝不被推出场外 */
    const pinnedWall = raw > WORLD_R || raw < WORLD_L + 120; /* 已顶到墙 */
    e.kx = clamp(pinnedWall ? (-dir * 150) : (dir * 260), -320, 320); /* 顶墙时反向轻弹，避免被卡在墙角出不来 */
    e.archerNailLock = now + 1.1;
    if(e.x >= hi || e.x <= lo){
      e.archerEdgeUntil = now + 3;
      spawnText(e.x, e.y - 96, 150, '钉墙压制', '#ffcf5a', 17);
    }
    addEffect('hitRing', e.x, e.y, 0.3, {color:'#ffcf5a', r:60});
    spawnParticles(e.x, e.y - 50, 8, {color:'#ffcf5a', spMin:80, spMax:260, lifeMin:0.2, lifeMax:0.45, sizeMin:2, sizeMax:4, grav:900});
  }
}
/* 1 百步穿杨 */
function castArcherAim(){
  const c = accBegin(0, '百步穿杨', '#ffcf5a', false); if(!c) return;
  skAt(160, function(){
    if(!accAlive(c)) return;
    const tg = c.tg;
    heroShot(c.p, c.p.x + c.p.facing*40, c.p.y - 58, tg.x, tg.y, c.A*c.dmg*1.15, 'arrow', ['#ffcf5a','#fff0a8','#ff6a2a'], {pierce:2});
    addEffect('skillSigil', c.p.x, c.p.y, 0.7, {kind:'sun', r:120, h:40, color:'#ffcf5a', color2:'#ff6a2a', color3:'#fff3c0', spin:1.2});
    skAt(190, function(){
      if(!accAlive(c)) return;
      const s = accSpot(c);
      accBlast(c, s.x, s.y, 130, 1.1, {kb:120});
      archerNail(c, s.x, s.y);
    });
  });
}
/* 2 一箭双雕 */
function castArcherTwin(){
  const c = accBegin(1, '一箭双雕', '#ffcf5a', false); if(!c) return;
  skAt(190, function(){
    if(!accAlive(c)) return;
    const tg = c.tg;
    for(let i=0;i<2;i++) heroShot(c.p, c.p.x + c.p.facing*40, c.p.y - 58, tg.x + (i?70:-70), tg.y, c.A*c.dmg*0.72, 'arrow', ['#ffcf5a','#fff0a8','#ff6a2a'], {pierce:2, flight:{type:'arc', amp:26, freq:2}});
    skAt(230, function(){
      if(!accAlive(c)) return;
      const s = accSpot(c);
      accBlast(c, s.x, s.y, 170, 0.95, {kb:130});
      archerNail(c, s.x, s.y, 40);
      addEffect('lightBloom', s.x, s.y, 0.3, {r:56, rays:8, color:'#fff0a8'});
    });
  });
}
/* 3 后羿射日 */
function castArcherSun(){
  const c = accBegin(2, '后羿射日', '#ffcf5a', false); if(!c) return;
  addEffect('skillSigil', c.p.x, c.p.y, 0.9, {kind:'sun', r:150, h:46, color:'#ffcf5a', color2:'#ff6a2a', color3:'#fff3c0', spin:1.3});
  for(let w=0; w<3; w++) skAt(320 + w*300, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    addEffect('skyCrack', s.x, 130, 0.6, {width:150, color:'#ffcf5a'});
    addEffect('meteorFall', s.x, s.y, 0.55, {color:'#ffcf5a', n:2, gap:56, size:22, from:520});
    skAt(280, function(){
      if(!accAlive(c)) return;
      accBlast(c, s.x, s.y, 150, 0.9, {kb:140});
      archerNail(c, s.x, s.y);
    });
  });
}
/* 4 辕门射戟 */
function castArcherHalberd(){
  const c = accBegin(3, '辕门射戟', '#ffcf5a', false); if(!c) return;
  skAt(260, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    heroShot(c.p, c.p.x + c.p.facing*40, c.p.y - 58, s.x, s.y, c.A*c.dmg*1.4, 'arrow', ['#ffcf5a','#fff0a8','#ff6a2a'], {pierce:4, scale:1.6});
    addEffect('skyCrack', s.x, 130, 0.8, {width:180, color:'#fff0a8'});
    skAt(300, function(){
      if(!accAlive(c)) return;
      accBlast(c, s.x, s.y, 175, 1.15, {kb:280});
      archerNail(c, s.x, s.y, 60);
      spawnText(s.x, s.y - 70, 150, '辕门·贯穿', '#ffcf5a', 18);
    });
  });
}
/* 5 万箭归宗 */
function castArcherRain(){
  const c = accBegin(4, '万箭归宗', '#ffcf5a', false); if(!c) return;
  skAt(200, function(){ if(accAlive(c)) addEffect('skillSigil', c.p.x, c.p.y, 0.9, {kind:'sun', r:150, h:42, color:'#ffcf5a', color2:'#ff6a2a', color3:'#fff3c0', spin:1.4}); });
  for(let w=0; w<3; w++) skAt(420 + w*330, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    for(let k=0;k<3;k++) heroShot(c.p, s.x + rand(-220,220), s.y - 340, s.x + rand(-40,40), s.y, c.A*c.dmg*0.4, 'arrow', ['#ffcf5a','#fff0a8','#ff6a2a']);
    skAt(300, function(){
      if(!accAlive(c)) return;
      accBlast(c, s.x, s.y, 190, 1.0, {kb:200});
      archerNail(c, s.x, s.y, 40);
    });
  });
}
/* 6 落日神弓 */
function castArcherSunset(){
  const c = accBegin(5, '落日神弓', '#ffcf5a', false); if(!c) return;
  addEffect('skillSigil', c.p.x, c.p.y, 1.0, {kind:'sun', r:175, h:54, color:'#ffcf5a', color2:'#ff6a2a', color3:'#fff3c0', spin:1.5});
  addEffect('skyGlow', c.p.x, c.p.y - 60, 0.9, {color:'#ffcf5a', r:150});
  skAt(560, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    addEffect('skyCrack', s.x, 120, 1.1, {width:300, color:'#ff8a3a'});
    heroShot(c.p, c.p.x + c.p.facing*44, c.p.y - 60, s.x, s.y, c.A*c.dmg*2.2, 'arrow', ['#ffcf5a','#fff0a8','#ff6a2a'], {pierce:6, scale:2.0});
    skAt(340, function(){
      if(!accAlive(c)) return;
      accBlast(c, s.x, s.y, 260, 1.6, {kb:260});
      /* ★v171 特色：6技能特效触发后 → 自动连射10次暴击追踪普攻（隐身/遁地/无敌目标自动跳过） */
      archerAutoCritVolley(c.p, 10);
      spawnText(s.x, s.y - 90, 170, '落日神弓', '#ff6a2a', 20);
      addEffect('lightBloom', s.x, s.y, 0.5, {r:130, rays:16, color:'#ffcf5a'});
    });
  });
}

/* ===================== 伏魔僧（禅杖 · 少林棍法） ===================== */
/* 1 横扫千军 —— v54 重做：三段扫击全部绑定活坐标，并追加强追踪禅杖气弹，
   敌人走位/跳跃也甩不掉（原来只在原地扫，目标一动就落空） */
function castMonkeySweep(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 320);
  skCastPose(p, 0.44, '横 扫 千 军', '#ffb43a', 34);
  /* ★ v56 职业签名阵：monkey · bell */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'bell', r:170, h:52,
    color:'#ffcf6a', color2:'#ff8a2a', color3:'#fff5d0', spin:1.25});
  for(let i=0;i<3;i++) skAt(i*70, ()=>{
    const s = skSpot(p, tg, 130, 560);
    const fx = tg.x >= p.x ? 1 : -1;
    p.facing = fx;
    addEffect('axeSwing', s.x, s.y-40, 0.35, {color:'#ffb43a', facing:fx, r:130});
  });
  /* ★ 智能追踪：三道禅杖气弹取目标实时坐标，飞行中持续修正方向 */
  for(let i=0;i<3;i++) skAt(110+i*95, ()=>{
    const s = skSpot(p, tg, 130, 560);
    heroShot(p, p.x + p.facing*38, p.y-54, s.x, s.y-10, A*10, 'staff',
      ['#ffb43a','#ffe08a','#fff5d0'], {speed:1050, w:26, hh:28, scale:1.4, life:0.95});
  });
  skAt(200, ()=>{
    const s = skSpot(p, tg, 140, 580);
    meleeAoe(p, s.x, s.y, 175, A*32, {kb:220});
    heroBurst(s.x, s.y, '#ffb43a', '#ffe08a', 140);
    skShake(8, 0.05, '#ffb43a');
  });
}
/* 2 金钟罩（原七十二变）—— v54：分身改为伏魔僧自己的实心精灵，不再是剑士 */
function castMonkeyClone(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 200);
  skCastPose(p, 0.6, '金 钟 罩', '#ffcf6a', 40);
  /* ★ 金钟罩：金色钟形护罩 + 炁轮，突出少林武僧专属感 */
  addEffect('dharmaWheel', p.x, p.y, 1.0, {color:'#ffcf6a', color2:'#fff0a8', r:155, n:8, speed:2.6});
  addEffect('goldenPillar', p.x, p.y, 0.7, {color:'#ffcf6a'});
  /* 六个少林武僧分身从四面扑向目标 */
  for(let i=0;i<6;i++) skAt(i*90, ()=>{
    const s = skSpot(p, tg, 90, 620);
    const side = i%2 ? 1 : -1;
    addEffect('charClone', s.x + side*(180-i*22), s.y, 0.5, {
      spriteKey:'monkey', weaponIdx:13, anim:'skill',
      color:'#ffb43a', facing:-side, scale:1, alpha:0.95
    });
    heroShot(p, s.x + side*180, s.y-46, s.x, s.y, A*14, 'staff',
      ['#ffb43a','#ffe08a','#fff5d0'], {speed:1000, w:22, hh:24, scale:1.4});
  });
  skAt(700, ()=>{
    const s = skSpot(p, tg, 100, 640);
    heroBurst(s.x, s.y, '#ff8a2a', '#ffb43a', 180);
    meleeAoe(p, s.x, s.y, 220, A*40, {kb:200});
    skShake(11, 0.06, '#ffb43a');
  });
}
/* 3 火眼金睛 */
function castMonkeyEyes(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 340);
  skCastPose(p, 0.62, '狮 子 吼', '#ffcf6a', 42);
  /* ★ v56 职业签名阵：monkey · bell */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'bell', r:170, h:52,
    color:'#ffcf6a', color2:'#ff8a2a', color3:'#fff5d0', spin:1.25});
  addEffect('skillSigil', p.x, p.y, 0.6, {kind:'bell', r:150, h:40, color:'#ff7a2a', color2:'#ff8a2a', color3:'#fff5d0', spin:1.3});
  /* 金光三射，追踪 */
  for(let i=0;i<3;i++) skAt(300+i*470, ()=>{
    const s = skSpot(p, tg, 100, 700);
    heroShot(p, p.x+p.facing*40, p.y-72, s.x, s.y, A*38, 'beam',
      ['#ff7a2a','#ffcf5a','#fff3c0'], {speed:1250, w:30, hh:22, scale:1.8, pierce:2});
    heroBurst(s.x, s.y, '#ff7a2a', '#ffcf5a', 150);
    meleeAoe(p, s.x, s.y, 175, A*34, {kb:150});
    skShake(10, 0.05, '#ff7a2a');
  });
}
/* 4 如意金箍 */
function castMonkeyStaff(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 400);
  skCastPose(p, 0.7, '伏 魔 禅 杖', '#ffcf6a', 46);
  for(let i=0;i<4;i++) skAt(i*90, ()=>{
    const s = skSpot(p, tg, 100, 760);
    addEffect('skyPillar', s.x + rand(-120,120), s.y-200, 0.4, {color:'#ffb43a', r:40});
  });
  const shocks = [560, 1080];
  for(let w=0; w<shocks.length; w++) skAt(shocks[w], ()=>{
    const s = skSpot(p, tg, 110, 780);
    addEffect('giganticWeapon', s.x, s.y-60, 0.5, {weaponType:'axe', color:'#ffcf5a', scale:1.8});
    heroBurst(s.x, s.y, '#ffb43a', '#fff0a8', 210);
    meleeAoe(p, s.x, s.y, 240, A*56, {kb:360, launch:true});
    skShake(16, 0.09, '#ffb43a');
  });
}
/* 5 大闹天宫 */
function castMonkeyHavoc(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 420);
  skCastPose(p, 0.85, '少 林 棍 法', '#ffcf6a', 50);
  for(let i=0;i<7;i++) skAt(i*70, ()=>{
    const s = skSpot(p, tg, 100, 800);
    addEffect('skyCrack', s.x + rand(-160,160), 110, 0.7, {width:220, color:'#ffcf5a'});
    addEffect('afterImage', s.x + rand(-140,140), s.y, 0.4, {color:'#ffb43a', facing:p.facing, scale:1});
  });
  for(let w=0; w<3; w++) skAt(700+w*490, ()=>{
    const s = skSpot(p, tg, 110, 820);
    for(let k=0;k<5;k++){
      heroShot(p, s.x+rand(-160,160), s.y-320, s.x, s.y, A*20, 'staff',
        ['#ffb43a','#ffe08a','#fff5d0'], {speed:1180, w:22, hh:24, scale:1.4, life:0.9});
    }
    heroBurst(s.x, s.y, '#ff6a2a', '#ffb43a', 210);
    meleeAoe(p, s.x, s.y, 230, A*46, {kb:260});
    skShake(14, 0.07, '#ff8a2a');
  });
}
/* 6 斗战胜佛 */
function castMonkeyBuddha(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 440);
  skCastPose(p, 1.0, '金 刚 伏 魔', '#ffd166', 56);
  /* ★ v56 职业签名阵：monkey · bell */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'bell', r:170, h:52,
    color:'#ffcf6a', color2:'#ff8a2a', color3:'#fff5d0', spin:1.25});
  for(let i=0;i<6;i++) skAt(i*90, ()=>{
    const s = skSpot(p, tg, 120, 860);
    addEffect('skillSigil', s.x, s.y, 0.8, {kind:'bell', r:150, h:40, color:'#ffd166', color2:'#ff8a2a', color3:'#fff5d0', spin:1.3});
    addEffect('runeCircle', s.x, s.y, 0.7, {color:'#ffb43a', color2:'#fff0a8', r:180, n:8, speed:2.6});
  });
  const shocks = [860, 1560, 2300];
  for(let w=0; w<shocks.length; w++) skAt(shocks[w], ()=>{
    const s = skSpot(p, tg, 120, 880);
    addEffect('asuraAvatar', s.x, s.y-40, 0.6, {color:'#ffd166', scale:1.7});
    heroBurst(s.x, s.y, '#ff8a2a', '#ffd166', 280);
    meleeAoe(p, s.x, s.y, 300, A*62, {kb:400, launch:w===2});
    stunFoes(p, s.x, s.y, 270, 0.9, '佛威', '#ffd166');
    skShake(19, 0.13, '#ffd166');
    G.flash = Math.max(G.flash||0, 0.22); G.hitFlashColor = '#ffd166';
    fxHitstop(0.09);
  });
}

/* ===================== 卧龙（羽扇 · 阵法） ===================== */
/* 1 锦囊妙计 */
function castStratPouch(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 300);
  skCastPose(p, 0.42, '锦 囊 妙 计', '#8fd0ff', 34);
  /* ★ v56 职业签名阵：strategist · array */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'array', r:170, h:52,
    color:'#8fd0ff', color2:'#ff7a3a', color3:'#eaf6ff', spin:1.25});
  skAt(180, ()=>{
    heroShot(p, p.x+p.facing*36, p.y-56, tg.x, tg.y, A*29, 'talisman',
      ['#8fd0ff','#cfe8ff','#eaf6ff'], {speed:950, w:22, hh:26, scale:1.3});
    addEffect('runeCircle', tg.x, tg.y, 0.4, {color:'#8fd0ff', color2:'#cfe8ff', r:70, n:6, speed:3});
  });
}
/* 2 借东风 */
function castStratWind(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 320);
  skCastPose(p, 0.56, '借 东 风', '#8fd0ff', 40);
  skCastAura(p, 0.55, '#8fd0ff', 4);
  for(let i=0;i<3;i++) skAt(280+i*470, ()=>{
    const s = skSpot(p, tg, 100, 700);
    heroShot(p, p.x+p.facing*36, p.y-58, s.x, s.y, A*26, 'wind',
      ['#8fd0ff','#cfe8ff','#ffffff'], {speed:1020, w:28, hh:24, scale:1.6, pierce:2});
    addEffect('shockWave', s.x, s.y+2, 0.45, {facing:p.facing, r:200, color:'#cfe8ff'});
    meleeAoe(p, s.x, s.y, 180, A*30, {kb:140});
    skShake(8, 0.04, '#8fd0ff');
  });
}
/* 3 火烧赤壁 */
function castStratFire(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 360);
  skCastPose(p, 0.7, '火 烧 赤 壁', '#ff7a3a', 44);
  /* ★ v56 职业签名阵：strategist · array */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'array', r:170, h:52,
    color:'#8fd0ff', color2:'#ff7a3a', color3:'#eaf6ff', spin:1.25});
  for(let i=0;i<6;i++) skAt(i*85, ()=>{
    const s = skSpot(p, tg, 100, 740);
    addEffect('groundFire', s.x + rand(-140,140), s.y, 0.6, {color:'#ff7a3a'});
    addEffect('flameDragon', s.x, s.y, 0.8, {color:'#ff7a3a', r:80, n:18, h:420});
  });
  for(let w=0; w<2; w++) skAt(560+w*490, ()=>{
    const s = skSpot(p, tg, 110, 760);
    /* ★★ v64 火焰地裂：放射熔岩裂纹 + 中心火柱升腾（分层透明度，非粒子乱堆） */
    addEffect('magmaErupt', s.x, s.y, 0.95, {color:'#ff7a3a', r:190, seed:Math.floor((G.t||0)*1000)%9999});
    heroBurst(s.x, s.y, '#ff6a2a', '#ffcf5a', 200);
    meleeAoe(p, s.x, s.y, 235, A*52, {kb:220});
    skShake(14, 0.07, '#ff7a3a');
  });
}
/* 4 八阵图 */
function castStratArray(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 380);
  skCastPose(p, 0.66, '八 阵 图', '#8fd0ff', 44);
  skAt(220, ()=>{
    const s = skSpot(p, tg, 110, 780);
    for(let k=0;k<8;k++){
      const a = k/8*TAU;
      addEffect('runeCircle', s.x + Math.cos(a)*140, s.y + Math.sin(a)*70, 1.1,
        {color:'#8fd0ff', color2:'#cfe8ff', r:90, n:8, speed:k%2?2.6:-2.6});
    }
    addEffect('runeCircle', s.x, s.y, 1.2, {color:'#cfe8ff', color2:'#ffffff', r:220, n:8, speed:-1.8});
    meleeAoe(p, s.x, s.y, 230, A*34, {kb:100});
    stunFoes(p, s.x, s.y, 230, 1.2, '八阵', '#8fd0ff');
  });
  skAt(760, ()=>{
    const s = skSpot(p, tg, 110, 780);
    heroBurst(s.x, s.y, '#8fd0ff', '#ffffff', 200);
    meleeAoe(p, s.x, s.y, 220, A*44, {kb:280, launch:true});
    skShake(13, 0.07, '#8fd0ff');
  });
}
/* 5 空城计 */
function castStratEmpty(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 380);
  skCastPose(p, 0.76, '空 城 计', '#8fd0ff', 46);
  /* 抚琴：琴音波纹四散 */
  for(let i=0;i<7;i++) skAt(i*90, ()=>{
    addEffect('soundRipple', p.x+p.facing*40, p.y-58, 0.5,
      {rings:3, color:'#8fd0ff', color2:'#cfe8ff', maxR:200});
  });
  for(let w=0; w<2; w++) skAt(600+w*480, ()=>{
    const s = skSpot(p, tg, 110, 780);
    heroBurst(s.x, s.y, '#8fd0ff', '#ffffff', 210);
    addEffect('soundRipple', s.x, s.y, 0.6, {rings:4, color:'#cfe8ff', color2:'#ffffff', maxR:280});
    meleeAoe(p, s.x, s.y, 240, A*48, {kb:240});
    stunFoes(p, s.x, s.y, 240, 1.0, '琴音', '#8fd0ff');
    /* 以静制动：回复自身 */
    p.mp = Math.min(p.maxMp, p.mp + 24);
    skShake(12, 0.06, '#8fd0ff');
  });
}
/* 6 星落五丈原 */
function castStratStarfall(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 420);
  skCastPose(p, 1.0, '星 落 五 丈 原', '#6ea8ff', 54);
  /* ★ v56 职业签名阵：strategist · array */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'array', r:170, h:52,
    color:'#8fd0ff', color2:'#ff7a3a', color3:'#eaf6ff', spin:1.25});
  for(let i=0;i<7;i++) skAt(i*80, ()=>{
    const s = skSpot(p, tg, 120, 840);
    addEffect('skyCrack', s.x + rand(-140,140), 110, 0.9, {width:200, color:'#8fd0ff'});
    addEffect('skillSigil', s.x, s.y, 0.7, {kind:'array', r:150, h:40, color:'#cfe8ff', color2:'#ff7a3a', color3:'#eaf6ff', spin:1.3});
  });
  const shocks = [820, 1520, 2260];
  for(let w=0; w<shocks.length; w++) skAt(shocks[w], ()=>{
    const s = skSpot(p, tg, 120, 860);
    for(let k=0;k<5;k++){
      heroShot(p, s.x+rand(-180,180), s.y-360, s.x, s.y, A*36, 'beam',
        ['#6ea8ff','#cfe8ff','#ffffff'], {speed:1300, w:26, hh:24, scale:1.6, life:0.9});
    }
    addEffect('runeCircle', s.x, s.y, 0.8, {color:'#8fd0ff', color2:'#ffffff', r:240, n:8, speed:-3.2});
    heroBurst(s.x, s.y, '#6ea8ff', '#cfe8ff', 270);
    meleeAoe(p, s.x, s.y, 290, A*62, {kb:380, launch:w===2});
    stunFoes(p, s.x, s.y, 270, 0.9, '殒星', '#8fd0ff');
    skShake(19, 0.12, '#8fd0ff');
    G.flash = Math.max(G.flash||0, 0.2); G.hitFlashColor = '#cfe8ff';
    fxHitstop(0.08);
  });
}

/* ===================== 丹青客（毛笔 · 水墨） ===================== */
/* 1 妙笔生花 */
function castPainterBloom(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 300);
  skCastPose(p, 0.44, '妙 笔 生 花', '#ff7a8a', 34);
  /* ★ 职业签名阵：painter · scroll */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'scroll', r:170, h:52,
    color:'#ff7a8a', color2:'#20242e', color3:'#ffe8ea', spin:1.25});
  skCastAura(p, 0.44, '#ff7a8a', 3);
  const sx = p.x;
  skAt(150, ()=>{
    const s = skSpot(p, tg, 120, 300);
    /* 挥笔前冲半步，本体随招式上前 */
    p.facing = s.x >= p.x ? 1 : -1;
    p.x = clamp(s.x - p.facing * 30, WORLD_L + 30, WORLD_R - 30);
    addEffect('afterImage', sx, p.y, 0.3, {color:'#ff7a8a', facing:p.facing});
    /* 三只墨鸟自画卷飞出，追踪敌人 */
    for(let i=0;i<3;i++) skAt(i*70, ()=>{
      heroShot(p, p.x+p.facing*36, p.y-56, s.x, s.y, A*30, 'ink',
        ['#20242e','#ff7a8a','#ffc0c8'], {speed:940, w:24, hh:24, scale:1.4});
      addEffect('lotusBurst', s.x, s.y, 0.5, {color:'#ff7a8a', color2:'#ffc0c8'});
    });
  });
}
/* 2 画龙点睛 */
function castPainterDragon(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 340);
  skCastPose(p, 0.6, '画 龙 点 睛', '#ff5a6e', 42);
  const sx = p.x;
  skAt(120, ()=>{
    const s0 = skSpot(p, tg, 120, 340);
    p.facing = s0.x >= p.x ? 1 : -1;
    p.x = clamp(s0.x - p.facing * 34, WORLD_L + 30, WORLD_R - 30);
    addEffect('afterImage', sx, p.y, 0.32, {color:'#ff5a6e', facing:p.facing});
  });
  for(let i=0;i<4;i++) skAt(i*80, ()=>{
    const s = skSpot(p, tg, 100, 700);
    addEffect('spiritAvatar', s.x + rand(-100,100), s.y-60, 0.5, {color:'#ff5a6e', kind:'dragon', scale:1.2});
  });
  for(let w=0; w<2; w++) skAt(480+w*480, ()=>{
    const s = skSpot(p, tg, 110, 720);
    heroShot(p, p.x+p.facing*40, p.y-58, s.x, s.y, A*36, 'ink',
      ['#20242e','#ff5a6e','#ffc0c8'], {speed:1100, w:26, hh:26, scale:1.6});
    heroBurst(s.x, s.y, '#ff5a6e', '#ffc0c8', 190);
    meleeAoe(p, s.x, s.y, 210, A*40, {kb:200});
    skShake(11, 0.05, '#ff5a6e');
  });
}
/* 3 墨分五色 */
function castPainterInk(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 360);
  skCastPose(p, 0.68, '墨 分 五 色', '#ff7a8a', 44);
  const inks = ['#20242e','#4a4a5a','#7a7a8a','#b0b0c0','#ff7a8a'];
  for(let w=0; w<3; w++) skAt(540+w*470, ()=>{
    const s = skSpot(p, tg, 110, 740);
    for(let k=0;k<5;k++){
      heroShot(p, s.x+rand(-160,160), s.y-300, s.x, s.y, A*22, 'ink',
        [inks[k], '#ff7a8a', '#ffc0c8'], {speed:1080, w:22, hh:22, scale:1.3, life:0.9});
    }
    heroBurst(s.x, s.y, inks[w], '#ff7a8a', 190);
    meleeAoe(p, s.x, s.y, 215, A*40, {kb:180});
    skShake(10, 0.05, '#ff7a8a');
  });
}
/* 4 画地为牢 */
function castPainterPrison(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 380);
  skCastPose(p, 0.64, '画 地 为 牢', '#ff7a8a', 44);
  /* ★ v56 职业签名阵：painter · scroll */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'scroll', r:170, h:52,
    color:'#ff7a8a', color2:'#20242e', color3:'#ffe8ea', spin:1.25});
  skAt(240, ()=>{
    const s = skSpot(p, tg, 110, 780);
    /* 地面墨池翻涌：墨渍沿牢笼边缘漫开 */
    for(let k=0;k<7;k++){
      addEffect('groundFire', s.x + rand(-160,160), s.y + rand(-18,18), 0.8, {color:'#20242e', size:28});
    }
    for(let k=0;k<10;k++){
      const a = k/10*TAU;
      addEffect('inkStroke', s.x + Math.cos(a)*170, s.y + Math.sin(a)*85, 0.8,
        {color:'#20242e', color2:'#ff7a8a', angle:a});
    }
    addEffect('runeCircle', s.x, s.y, 1.0, {color:'#ff7a8a', color2:'#ffc0c8', r:210, n:10, speed:2.4});
    addEffect('palmPrint', s.x, s.y, 0.85, {color:'#ff7a8a', scale:1.5});
    meleeAoe(p, s.x, s.y, 230, A*36, {kb:80});
    stunFoes(p, s.x, s.y, 230, 1.3, '画牢', '#ff7a8a');
  });
  skAt(780, ()=>{
    const s = skSpot(p, tg, 110, 780);
    heroBurst(s.x, s.y, '#ff5a6e', '#ffc0c8', 220);
    meleeAoe(p, s.x, s.y, 240, A*44, {kb:300, launch:true});
    skShake(13, 0.07, '#ff5a6e');
  });
}
/* 5 山河社稷图 */
function castPainterScroll(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 400);
  skCastPose(p, 0.82, '山 河 社 稷 图', '#ff5a6e', 48);
  for(let i=0;i<5;i++) skAt(i*95, ()=>{
    const s = skSpot(p, tg, 120, 800);
    addEffect('skillSigil', s.x, s.y, 0.8, {kind:'scroll', r:150, h:40, color:'#ff7a8a', color2:'#20242e', color3:'#ffe8ea', spin:1.3});
    addEffect('spiritAvatar', s.x + rand(-140,140), s.y-40, 0.5, {color:'#ff7a8a', kind:'tiger', scale:1.3});
  });
  for(let w=0; w<2; w++) skAt(720+w*510, ()=>{
    const s = skSpot(p, tg, 120, 820);
    for(let k=0;k<4;k++){
      addEffect('skyPillar', s.x + rand(-160,160), s.y-120, 0.6, {color:'#20242e', r:60});
    }
    heroBurst(s.x, s.y, '#ff5a6e', '#ffc0c8', 250);
    meleeAoe(p, s.x, s.y, 275, A*56, {kb:320, launch:true});
    skShake(16, 0.09, '#ff5a6e');
  });
}
/* 6 吴带当风 */
function castPainterWu(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 420);
  skCastPose(p, 1.0, '吴 带 当 风', '#ff5a6e', 56);
  /* ★ v56 职业签名阵：painter · scroll */
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'scroll', r:170, h:52,
    color:'#ff7a8a', color2:'#20242e', color3:'#ffe8ea', spin:1.25});
  for(let i=0;i<7;i++) skAt(i*85, ()=>{
    const s = skSpot(p, tg, 120, 840);
    addEffect('spiritAvatar', s.x + rand(-160,160), s.y-50, 0.55, {color:'#ffc0c8', kind:'phoenix', scale:1.2});
    addEffect('skyCrack', s.x + rand(-120,120), 110, 0.7, {width:180, color:'#ff7a8a'});
  });
  const shocks = [840, 1540, 2280];
  for(let w=0; w<shocks.length; w++) skAt(shocks[w], ()=>{
    const s = skSpot(p, tg, 120, 860);
    for(let k=0;k<4;k++){
      heroShot(p, s.x+rand(-180,180), s.y-340, s.x, s.y, A*36, 'ink',
        ['#20242e','#ff5a6e','#ffc0c8'], {speed:1240, w:26, hh:26, scale:1.7, life:0.9});
    }
    addEffect('lotusBurst', s.x, s.y, 0.7, {color:'#ff5a6e', color2:'#ffc0c8'});
    heroBurst(s.x, s.y, '#ff5a6e', '#ffc0c8', 280);
    meleeAoe(p, s.x, s.y, 295, A*62, {kb:400, launch:w===2});
    stunFoes(p, s.x, s.y, 270, 0.9, '画境', '#ffc0c8');
    skShake(19, 0.12, '#ff5a6e');
    G.flash = Math.max(G.flash||0, 0.2); G.hitFlashColor = '#ffc0c8';
    fxHitstop(0.08);
  });
}

/* ===================== 诗剑仙（青锋剑 · 诗酒剑气） ===================== */
/* 1 将进酒 */
function castPoetWine(){
  const c = accBegin(0, '将进酒', '#8ff0c8', true); if(!c) return;
  const st = accSt(c.p, 'poet');
  addEffect('skillSigil', c.p.x, c.p.y, 0.8, {kind:'fan', r:150, h:44, color:'#8ff0c8', color2:'#6fe0b0', color3:'#ffffff', spin:1.2});
  skAt(150, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    st.n = Math.min(12, st.n + 1);
    addEffect('afterImage', s.x, c.p.y, 0.32, {color:'#8ff0c8', facing:c.p.facing});
    for(let i=0;i<3;i++) skAt(i*70, function(){ if(accAlive(c)) addEffect('slashArc', s.x, s.y - 40, 0.32, {color:'#8ff0c8', facing:c.p.facing, r:110}); });
    skAt(230, function(){ if(!accAlive(c)) return; poetryAdd(c, s.x, s.y, 1); poetBlast(c, s.x, s.y, 160, 1.0, {}); });
  });
}
/* 2 举杯邀月 */
function castPoetMoon(){
  const c = accBegin(1, '举杯邀月', '#8ff0c8', false); if(!c) return;
  const st = accSt(c.p, 'poet');
  const extra = st.n >= 4 ? 1 : 0;
  if(extra) st.n -= 4;
  for(let i=0;i<3+extra;i++) skAt(260 + i*420, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    addEffect('skyGlow', s.x, s.y - 130, 0.5, {color:'#d0ffe8', r:120});
    addEffect('skyPillar', s.x, s.y, 0.55, {color:'#d0ffe8', height:420});
    heroShot(c.p, c.p.x + c.p.facing*40, c.p.y - 60, s.x, s.y, c.A*c.dmg*0.72, 'fanWind', ['#8ff0c8','#d0ffe8','#6fe0b0'], {flight:{type:'arc', amp:20, freq:2}});
    skAt(240, function(){ if(!accAlive(c)) return; poetryAdd(c, s.x, s.y, 1); poetBlast(c, s.x, s.y, 185, 0.95, {}); });
  });
}
/* 3 青莲扇舞（原青莲剑歌） */
function castPoetLotus(){
  const c = accBegin(2, '青莲扇舞', '#8ff0c8', false); if(!c) return;
  const st = accSt(c.p, 'poet');
  for(let i=0;i<6;i++) skAt(i*70, function(){ if(accAlive(c)) addEffect('afterImage', c.p.x + Math.cos(i)*26, c.p.y, 0.3, {color:'#8ff0c8', facing:c.p.facing, scale:0.9}); });
  const petals = 4 + Math.min(st.n, 6);
  for(let i=0;i<petals;i++) skAt(180 + i*70, function(){ if(accAlive(c)){ const s=accSpot(c); addEffect('lotusBurst', s.x + rand(-120,120), s.y, 0.5, {color:'#8ff0c8', color2:'#d0ffe8'}); } });
  for(let w=0; w<2; w++) skAt(560 + w*480, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    heroShot(c.p, c.p.x + c.p.facing*40, c.p.y - 58, s.x, s.y, c.A*c.dmg*0.85, 'fanWind', ['#8ff0c8','#d0ffe8','#6fe0b0']);
    skAt(240, function(){ if(!accAlive(c)) return; poetryAdd(c, s.x, s.y, 1); poetBlast(c, s.x, s.y, 220, 1.05, {}); });
  });
}
/* 4 十步杀一人 */
function castPoetTenSteps(){
  const c = accBegin(3, '十步杀一人', '#8ff0c8', true); if(!c) return;
  const st = accSt(c.p, 'poet');
  for(let i=0;i<5;i++) skAt(i*110, function(){ if(accAlive(c)) addEffect('afterImage', c.p.x, c.p.y, 0.34, {color:'#8ff0c8', facing:c.p.facing, scale:0.95}); });
  skAt(650, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    addEffect('afterImage', s.x, c.p.y, 0.3, {color:'#d0ffe8', facing:c.p.facing});
    heroShot(c.p, s.x - c.p.facing*120, s.y - 50, s.x, s.y, c.A*c.dmg*1.15, 'fanWind', ['#8ff0c8','#d0ffe8','#6fe0b0'], {flight:{type:'wobble', amp:24, freq:3}});
    skAt(240, function(){ if(!accAlive(c)) return; poetryAdd(c, s.x, s.y, 2); poetBlast(c, s.x, s.y, 230, 1.15, {launch:true}); });
  });
}
/* 5 墨气纵横（原剑气纵横） */
function castPoetSwordQi(){
  const c = accBegin(4, '墨气纵横', '#8ff0c8', false); if(!c) return;
  const st = accSt(c.p, 'poet');
  for(let w=0; w<3; w++) skAt(560 + w*480, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    for(let i=0;i<4;i++) addEffect('inkStroke', s.x + rand(-190,190), s.y - rand(0,30), 0.5, {color:'#8ff0c8', color2:'#ffffff', angle:c.p.facing>0?0:Math.PI});
    addEffect('gateSlash', s.x, s.y, 0.5, {color:'#8ff0c8', facing:c.p.facing, r:250});
    heroShot(c.p, s.x + rand(-200,200), s.y - 330, s.x, s.y, c.A*c.dmg*0.5, 'fanWind', ['#8ff0c8','#d0ffe8','#6fe0b0']);
    skAt(280, function(){ if(!accAlive(c)) return; poetryAdd(c, s.x, s.y, 1); poetBlast(c, s.x, s.y, 245, 1.05, {}); });
  });
}
/* 6 谪仙下凡 */
function castPoetImmortal(){
  const c = accBegin(5, '谪仙下凡', '#8ff0c8', false); if(!c) return;
  const st = accSt(c.p, 'poet');
  const poetry = st.n;
  for(let i=0;i<6;i++) skAt(i*70, function(){ if(accAlive(c)) addEffect('afterImage', c.p.x + rand(-20,20), c.p.y - i*22, 0.32, {color:'#d0ffe8', facing:c.p.facing, scale:0.95}); });
  for(let i=0;i<6;i++) skAt(180 + i*85, function(){ if(accAlive(c)){ const s=accSpot(c); addEffect('skyCrack', s.x + rand(-140,140), 110, 0.9, {width:220, color:'#8ff0c8'}); } });
  skAt(760, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    addEffect('skillSigil', s.x, s.y, 0.8, {kind:'fan', r:170, h:46, color:'#d0ffe8', color2:'#6fe0b0', color3:'#ffffff', spin:1.5});
    const mult = 1.4 * (1 + Math.min(poetry, 10) * 0.13);   /* 保留上限：走正常预算池 */
    poetBlast(c, s.x, s.y, 260, mult, {launch:true});
    spawnText(s.x, s.y - 90, 170, '谪仙·诗意 ×' + poetry, '#d0ffe8', 20);
    st.n = 0;
  });
}

/* ===================== 水灵仙（油纸伞 · 水系控疗） ===================== */
/* 1 水漫金山 */
function castSerpentFlood(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 320);
  skCastPose(p, 0.46, '水 漫 金 山', '#8fe8ff', 36);
  const seed = Math.floor((G.t||0)*1000)%9999;
  /* ★v66 水漫金山：3道滔天浪头朝目标推进，浪尖卷曲带泡沫（纯水系，无通用光爆） */
  for(let i=0;i<3;i++) skAt(i*110, ()=>{
    const s = skSpot(p, tg, 110, 720);
    addEffect('waterFx', s.x, s.y, 0.62, {kind:'wave', r:150, facing:p.facing, seed:seed+i});
  });
  skAt(340, ()=>{
    const s = skSpot(p, tg, 110, 720);
    addEffect('waterFx', s.x, s.y, 0.8, {kind:'wave', r:190, facing:p.facing, seed:seed+9});
    heroShot(p, p.x+p.facing*40, p.y-56, s.x, s.y, A*20, 'water',
      ['#4ac8ff','#8fe8ff','#ffffff'], {speed:1080, w:24, hh:24, scale:1.5, life:0.9,
        flight:{type:'arc', amp:60, freq:5}});
    meleeAoe(p, s.x, s.y, 175, A*22, {kb:150});
    skShake(8, 0.04, '#8fe8ff');
  });
}
/* 2 断桥残雪 */
function castSerpentSnow(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 340);
  skCastPose(p, 0.6, '断 桥 残 雪', '#c8f4ff', 42);
  const seed = Math.floor((G.t||0)*1000)%9999;
  for(let w=0; w<2; w++) skAt(320+w*470, ()=>{
    const s = skSpot(p, tg, 100, 720);
    /* ★v66 断桥残雪：冰棱从天而降 + 横跨雪桥，冰系水系而非毒雾 */
    addEffect('waterFx', s.x, s.y, 0.85, {kind:'icefall', r:150, seed:seed+w});
    for(let k=0;k<3;k++){
      heroShot(p, s.x+rand(-130,130), s.y-260, s.x, s.y, A*18, 'ice',
        ['#8fe8ff','#c8f4ff','#ffffff'], {speed:1040, w:18, hh:22, scale:1.2, life:0.9});
    }
    meleeAoe(p, s.x, s.y, 195, A*26, {kb:180});
    stunFoes(p, s.x, s.y, 185, 0.6, '残雪', '#c8f4ff');
    skShake(10, 0.05, '#c8f4ff');
  });
}
/* 3 白蛇吐信 */
function castSerpentFang(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 360);
  skCastPose(p, 0.62, '白 蛇 吐 信', '#8fe8ff', 44);
  const seed = Math.floor((G.t||0)*1000)%9999;
  for(let i=0;i<3;i++) skAt(i*95, ()=>{
    const s = skSpot(p, tg, 110, 740);
    /* ★v66 白蛇吐信：水化白蛇蜿蜒突刺 + 分叉蛇信 */
    addEffect('waterFx', s.x, s.y, 0.55, {kind:'serpent', r:135, facing:p.facing, seed:seed+i});
  });
  for(let w=0; w<2; w++) skAt(560+w*480, ()=>{
    const s = skSpot(p, tg, 110, 760);
    addEffect('waterFx', s.x, s.y, 0.7, {kind:'serpent', r:160, facing:p.facing, seed:seed+w*7});
    heroShot(p, p.x+p.facing*40, p.y-56, s.x, s.y, A*28, 'water',
      ['#4ac8ff','#8fe8ff','#ffffff'], {speed:1140, w:26, hh:26, scale:1.6, pierce:2,
        flight:{type:'wobble', amp:24, freq:9}});
    meleeAoe(p, s.x, s.y, 205, A*32, {kb:200});
    skShake(11, 0.06, '#8fe8ff');
  });
}
/* 4 西湖烟雨 */
function castSerpentRain(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 380);
  skCastPose(p, 0.7, '西 湖 烟 雨', '#8fe8ff', 46);
  const seed = Math.floor((G.t||0)*1000)%9999;
  /* ★v66 西湖烟雨：斜落雨丝 + 地面涟漪，疗愈水雾 */
  for(let i=0;i<4;i++) skAt(i*110, ()=>{
    const s = skSpot(p, tg, 110, 780);
    addEffect('waterFx', s.x+rand(-60,60), s.y, 0.85, {kind:'rain', r:140, seed:seed+i});
  });
  for(let w=0; w<2; w++) skAt(600+w*480, ()=>{
    const s = skSpot(p, tg, 110, 780);
    addEffect('waterFx', s.x, s.y, 1.0, {kind:'rain', r:170, seed:seed+w*5});
    meleeAoe(p, s.x, s.y, 225, A*30, {kb:160});
    stunFoes(p, s.x, s.y, 220, 1.0, '烟雨', '#c8f4ff');
    /* 烟雨润物：回复气血与内力（水系疗愈定位保留） */
    pvpHeal(p, p.maxHp*0.08);
    p.mp = Math.min(p.maxMp, p.mp + 30);
    skShake(10, 0.05, '#c8f4ff');
  });
}
/* 5 青蛇缠身 */
function castSerpentCoil(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 380);
  skCastPose(p, 0.72, '青 蛇 缠 身', '#4ac8ff', 46);
  const seed = Math.floor((G.t||0)*1000)%9999;
  for(let w=0; w<3; w++) skAt(520+w*480, ()=>{
    const s = skSpot(p, tg, 110, 800);
    /* ★v66 青蛇缠身：水龙螺旋上升缠绕目标 */
    addEffect('waterFx', s.x, s.y, 0.95, {kind:'coil', r:130, seed:seed+w});
    for(let k=0;k<3;k++){
      heroShot(p, s.x+rand(-130,130), s.y-280, s.x, s.y, A*16, 'water',
        ['#4ac8ff','#8fe8ff','#ffffff'], {speed:1120, w:20, hh:20, scale:1.3, life:0.9,
          flight:{type:'spiral', amp:28, freq:10}});
    }
    meleeAoe(p, s.x, s.y, 225, A*32, {kb:220});
    stunFoes(p, s.x, s.y, 215, 0.7, '蛇缠', '#4ac8ff');
    skShake(12, 0.06, '#4ac8ff');
  });
}
/* 6 情深断桥 */
function castSerpentBridge(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 420);
  skCastPose(p, 1.0, '情 深 断 桥', '#4ac8ff', 56);
  const seed = Math.floor((G.t||0)*1000)%9999;
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'umbrella', r:170, h:52,
    color:'#8fe8ff', color2:'#4ac8ff', color3:'#eafaff', spin:1.25});
  /* ★v66 情深断桥：巨型水龙卷——多层旋转水环向上收束（终极技） */
  const shocks = [820, 1520, 2260];
  for(let w=0; w<shocks.length; w++) skAt(shocks[w], ()=>{
    const s = skSpot(p, tg, 120, 860);
    addEffect('waterFx', s.x, s.y, 1.25, {kind:'vortex', r:185, seed:seed+w});
    heroShot(p, p.x+p.facing*40, p.y-60, s.x, s.y, A*34, 'water',
      ['#4ac8ff','#8fe8ff','#ffffff'], {speed:1200, w:28, hh:28, scale:1.7, life:1.0,
        flight:{type:'arc', amp:90, freq:5}});
    meleeAoe(p, s.x, s.y, 290, A*42, {kb:380, launch:w===2});
    stunFoes(p, s.x, s.y, 260, 0.9, '断桥', '#c8f4ff');
    skShake(17, 0.1, '#8fe8ff');
    G.flash = Math.max(G.flash||0, 0.16); G.hitFlashColor = '#c8f4ff';
  });
}
/* ================= ★★ v92 炸弹专家：安装 → 引爆玩法 ================= */
/* 五种炸弹：燃烧弹/霰弹/穿甲弹/集束弹/核弹；普攻挂普通雷管。
   装弹技能本身 0 伤害，全部伤害由 1 技能「引爆」按挂载种类与数量一次性结算。
   每颗炸弹最多存在 20 秒；头顶标记按剩余寿命绿→黄→红，最后 5 秒显示倒计时。 */
const BOMB_LIFE = 20;
/* pct/mul 是单颗基础威力（PK 按目标最大血量百分比，闯关按攻击力倍数）。
   ★★ v96 规则：每次释放技能只安装 1 颗对应炸弹（不再一次装 2~3 颗），重复释放才继续叠层。
   五种技能弹定位与威力刻意拉开：燃烧持续 / 霰弹覆盖 / 穿甲单体最狠 / 集束多目标 / 核弹终极大威力。
   伤害标定（PK 5900 血）：
   - 普攻雷管仅 0.05%/颗（无 CD 所以必须压到极低）：只做标记铺垫，几乎不贡献伤害。
   - 2-6 技能各放一次（5 颗）= 60% 基础 ×1.14 ≈ 68.5%，仍留一线。
   - 再补任意 2 颗技能弹（7 颗）= 88% ×1.21 ≈ 106%，才稳定过线 → 秒杀门槛。
   - 普攻可无限打但有 8 颗上限，不会挤掉技能弹；技能弹每种上限 4 颗。 */
const BOMB_TYPES = {
  /* ★v98 普攻无 CD，雷管威力必须压到极低(0.05%)，否则无限普攻就能叠满秒杀 */
  normal:  { name:'普通雷管', short:'普', pct:0.05, mul:0.2, color:'#ffd166' },
  fire:    { name:'燃烧弹',   short:'燃', pct:10, mul:12,  color:'#ff6a2a' },
  scatter: { name:'霰弹',     short:'霰', pct:11, mul:13,  color:'#ffb04a' },
  pierce:  { name:'穿甲弹',   short:'穿', pct:12, mul:14,  color:'#d0d8e8' },
  cluster: { name:'集束弹',   short:'集', pct:13, mul:15,  color:'#b48cff' },
  nuke:    { name:'核弹',     short:'核', pct:14, mul:18,  color:'#ff4a1a' }
};
/* ★★ v97 叠层收益率：基础伤害 = 各弹种自身威力之和；
   倍率 = 1 + 0.015k + 0.002k²（k=n-1）+ 弹种协同(4种+5%、6种+8%)。
   二次项让「每多叠一颗的边际收益」持续变高——这正是吸引玩家一直叠的理由；
   系数刻意压得很小，5 颗时仅 1.14、10 颗 1.43，不会像旧曲线那样几颗就爆表。
   弹种威力按技能序号严格递增：燃烧10 < 霰弹11 < 穿甲12 < 集束13 < 核弹14。 */
function bombStackMul(n, kinds){
  const k = Math.max(0, n-1);
  return 1 + 0.015*k + 0.002*k*k + (kinds>=4 ? 0.05 : 0) + (kinds>=6 ? 0.08 : 0);
}
const BOMB_ORDER = ['normal','fire','scatter','pierce','cluster','nuke'];
function bombHostiles(src){
  const out = [];
  if(G && G.isPvp){ const t = (src === G.player2) ? G.player : G.player2; if(t && !t.dead) out.push(t); }
  if(G && G.enemies) for(const e of G.enemies) if(e.alive) out.push(e);
  return out;
}
function hasAnyBomb(src){
  const now = G.t || 0;
  /* ★★v112 刷图：炸弹铺在全局雷场 G.bombField，引爆可用性必须看雷场，
     否则怪物头顶无标记时 1 技能会一直灰着、明明铺满弹却按不了。PK 仍看对手头顶挂弹。 */
  if(G && !G.isPvp && G.bombField) return G.bombField.some(b => b.until > now);
  return bombHostiles(src).some(t => (t.bombs||[]).some(b => b.until > now));
}
/* ★v100 普攻雷管可无限叠加（受20秒寿命自然淘汰）；技能弹每种最多4颗。
   总上限 60，溢出时优先淘汰最早安装的普通雷管，绝不挤掉技能弹。 */
const BOMB_CAP = { normal:Infinity, fire:4, scatter:4, pierce:4, cluster:4, nuke:4 };
function installBombOn(t, type, owner, n){
  if(!t || t.dead || t.alive === false) return 0;
  const cfg = BOMB_TYPES[type] || BOMB_TYPES.normal;
  if(!t.bombs) t.bombs = [];
  const now = G.t || 0;
  let added = 0;
  for(let i=0;i<n;i++){
    const same = t.bombs.filter(b => b.type === type);
    const cap = BOMB_CAP[type] || 4;
    if(same.length >= cap){
      const oldIdx = t.bombs.indexOf(same[0]);
      if(oldIdx >= 0) t.bombs.splice(oldIdx, 1);
    }
    if(t.bombs.length >= 60){
      const oldNormal = t.bombs.findIndex(b => b.type === 'normal');
      t.bombs.splice(oldNormal >= 0 ? oldNormal : 0, 1);
    }
    t.bombs.push({
      type, until: now + BOMB_LIFE, at: now,
      /* ★★v111 PVE伤害：优先用释放技能同步阶段存下的攻击快照(含技能成长倍率)，
         避免延迟回调里 currentSkillIdx=-1 导致伤害凭空少43%；PK 仍走血量百分比不变。 */
      dmg: (G.isPvp && t.isPlayer) ? Math.max(1, Math.round((t.maxHp||5000)*cfg.pct/100))
                                   : Math.max(1, Math.round(((owner && owner._bombAtkSnapshot) || (owner ? skillAtkVal(owner) : 100))*cfg.mul)),
      color: cfg.color, short: cfg.short
    });
    added++;
  }
  if(added) spawnText(t.x, t.y - 95, 140, '安装·' + cfg.name + ' ' + cfg.pct + '%' + (n>1 ? '×'+n : ''), cfg.color, 17);
  return added;
}
/* ★★v112 全局雷场（仅刷图）：炸弹不再挂在单个怪身上，而是铺进「整张地图」的雷场 G.bombField。
   技能与普攻都往这里叠加；引爆时汇总全部雷弹按 PK 同款叠层公式算一次总伤害，全屏统一承受。
   ★v113：取消20秒寿命——炸弹一直留在雷场，直到引爆后 G.bombField 清零。
   ★v115：普攻雷管也吃装备加成 gearSkillMul（与技能弹一致），补齐装备→炸弹伤害的计算。
   ★v116：所有炸弹彻底无上限——普攻雷管、5种技能弹，任何一种都不设上限(包括总数)，
           想叠10颗/100颗/1000颗都行，只受"引爆清空/换房清空"约束。 */
function installBombField(src, type, n){
  if(!G || G.isPvp) return 0;                    /* PK 绝不使用雷场 */
  if(!G.bombField) G.bombField = [];
  const cfg = BOMB_TYPES[type] || BOMB_TYPES.normal;
  const now = G.t || 0;
  /* ★v115 装备加成层：技能弹用释放时的攻击快照(已含gearSkillMul)；
     普攻雷管走 skillAtkVal(idx=-1)不含该乘数，这里单独补上，保证两者一致。 */
  const gearMul = (typeof gearSkillMul === 'function' && src) ? gearSkillMul(src) : 1;
  let added = 0;
  for(let i=0;i<n;i++){
    /* ★v116 无任何上限：不淘汰、不覆盖，所有弹种与总数都只增不减，直到引爆/换房清空 */
    const rawBase = (src && src._bombAtkSnapshot) || (src ? skillAtkVal(src) : 100);
    /* 普攻雷管(无快照)补乘装备层；有快照的技能弹不再重复乘(快照已含) */
    const dmgBase = (src && src._bombAtkSnapshot) ? rawBase : rawBase * gearMul;
    G.bombField.push({
      /* ★v113 刷图：炸弹不再20秒过期，until 设为永久；只有引爆(或换房间)才清空雷场。 */
      type, until: Infinity, at: now,
      dmg: Math.max(1, Math.round(dmgBase*cfg.mul)),
      color: cfg.color, short: cfg.short
    });
    added++;
  }
  return added;
}
function installBombAt(src, cx, cy, R, type, n){
  let total = 0;
  /* ★★v112 全图雷场（仅刷图）：炸弹不再丢向怪物头顶/落点，5 个装弹技能一放，
     直接把对应炸弹铺进全局雷场 G.bombField——「把炸弹铺满整张地图」。
     ★ PK 严格不走此分支：练习模式仍按落点判定（原逻辑在下方）。 */
  if(G && !G.isPvp){
    total = installBombField(src, type, n);
    if(total>0) spawnText(src.x, src.y-128, 180, '全域布雷·'+(BOMB_TYPES[type]||{}).name, (BOMB_TYPES[type]||{}).color||'#ff8a3d', 18);
    return total;
  }
  for(const e of (G.enemies||[])){
    if(!e.alive) continue;
    const dx = e.x-cx, dy = (e.y-cy)*2.2;
    if(dx*dx+dy*dy < (R+e.radius)*(R+e.radius)) total += installBombOn(e,type,src,n);
  }
  if(G && G.isPvp){
    const t = src===G.player ? G.player2 : G.player;
    if(t && !t.dead && t.invuln<=0){
      const dx=t.x-cx, dy=(t.y-cy)*2.2;
      if(dx*dx+dy*dy < (R+55)*(R+55)) total += installBombOn(t,type,src,n);
    }
  }
  return total;
}
function updateBombMarks(){
  if(!G) return;
  const now = G.t || 0;
  /* ★v112 全局雷场：刷图时雷场炸弹 20 秒到期自动淘汰 */
  if(G.bombField && G.bombField.length) G.bombField = G.bombField.filter(b => b.until > now);
  const hosts = [];
  if(G.player) hosts.push(G.player);
  if(G.player2) hosts.push(G.player2);
  if(G.enemies) for(const e of G.enemies) hosts.push(e);
  for(const t of hosts) if(t.bombs && t.bombs.length) t.bombs = t.bombs.filter(b => b.until > now);
}
function detonateBombs(src){
  const now = G.t || 0;
  const isPvp = !!(G && G.isPvp);

  /* ★★v112 刷图（PVE）：炸弹铺满全图雷场 → 引爆后【全屏所有活怪受到同一份伤害】。
     汇总雷场全部炸弹，按 PK 同款叠层公式 bombStackMul(总数,种类数) 算一次总威力：
     炸弹总数越多、种类越齐，倍率越高——「叠得越多越爆炸」，与 PK 计算方式一致。
     ★ PK 严格不走此分支，下方原逻辑一字不改，练习平衡完全不受影响。 */
  if(!isPvp && G.enemies){
    const allBombs = (G.bombField||[]).filter(b => b.until > now);
    G.bombField = [];                              /* 引爆后雷场清空 */
    const totalCount = allBombs.length;
    if(!totalCount){
      spawnText(src.x, src.y-110, 150, '无炸弹可引爆', '#9aa4ad', 18);
      return 0;
    }
    const kinds = new Set(allBombs.map(b=>b.type)).size;
    const mul = bombStackMul(totalCount, kinds);
    const boom = Math.max(1, Math.round(allBombs.reduce((s,b)=>s+b.dmg,0) * mul));
    let anyLethal = false;
    for(const e of G.enemies){
      if(!e.alive) continue;
      if(boom >= (e.hp||0)) anyLethal = true;
      addEffect('lightBloom', e.x, e.y-40, 0.32, {r:70+kinds*10, rays:8, color:'#ffd08a', rot:0});
      addEffect('hitRing', e.x, e.y, 0.36, {color:'#ff8a3d', r:96});
      damageEnemy(e, boom, src, {ignoreDef:true, noCrit:true, kb:220, launch:true});
      spawnText(e.x, e.y-96, 150, ''+boom, '#ffd08a', 18);
    }
    spawnText(src.x, src.y-138, 200, '★ 全域引爆 ×'+totalCount+' ×'+mul.toFixed(1)+' ★', '#fff3a8', 24);
    if(anyLethal){ spawnText(src.x, src.y-176, 220, '终 结 引 爆', '#fff3a8', 32); fxHitstop(0.15); }
    G.flash = Math.max(G.flash||0, 0.18); G.hitFlashColor = '#ffd08a';
    G.shake = Math.max(G.shake||0, 20);
    playSound('explosion');
    return totalCount;
  }

  /* ===== 以下为 PK 原逻辑，一字不改 ===== */
  let any = false, totalCount = 0;
  let maxRawDmg = 0;
  const bombed = new Set();
  for(const t of bombHostiles(src)){
    if(!t.bombs || !t.bombs.length) continue;
    const live = t.bombs.filter(b => b.until > now);
    t.bombs.length = 0;
    if(!live.length) continue;
    any = true; totalCount += live.length;
    bombed.add(t);
    const kinds = new Set(live.map(b=>b.type)).size;
    const mul = bombStackMul(live.length, kinds);
    const rawDmg = Math.round(live.reduce((s,b)=>s+b.dmg,0) * mul);
    if(rawDmg > maxRawDmg) maxRawDmg = rawDmg;
    const dmg = (t.isPlayer && rawDmg > (t.hp||0)*1.25) ? Math.round((t.hp||0)*1.25) : rawDmg;
    const lethal = rawDmg >= (t.hp || 0);
    addEffect('lightBloom', t.x, t.y-40, lethal ? 0.7 : 0.42,
      {r:120+kinds*16+(lethal?80:0), rays:14+kinds*2, color:lethal?'#fff3a8':'#ffd08a', rot:0});
    addEffect('hitRing', t.x, t.y, 0.45, {color:'#ff8a3d', r:150+kinds*20});
    if(t.isPlayer){
      t.invuln = 0;
      damagePvpPlayer(t, dmg, src, {bombBlast:true, kb:360, launch:true});
    } else {
      damageEnemy(t, dmg, src, {ignoreDef:true, kb:360, launch:true});
    }
    spawnText(t.x, t.y-120, 170, '引爆 ×'+live.length+'  ×'+mul.toFixed(1)+'  '+dmg, '#ffd08a', 26);
    if(lethal){
      spawnText(t.x, t.y-168, 220, '★ 终 结 引 爆 ★', '#fff3a8', 34);
      fxHitstop(0.17);
      G.flash = 0.34; G.hitFlashColor = '#fff6c8';
      G.shake = Math.max(G.shake, 26);
    }
  }
  if(!any) spawnText(src.x, src.y-110, 150, '无炸弹可引爆', '#9aa4ad', 18);
  G.shake = Math.max(G.shake, any ? 18 : 6);
  G.flash = Math.max(G.flash||0, any ? 0.16 : 0); G.hitFlashColor = '#ffb04a';
  playSound('explosion');
  return totalCount;
}
/* 1 引爆：无炸弹时技能置灰不可用；引爆一次性结算目标身上所有炸弹 */
function castBomberDetonate(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  skCastPose(p, 0.7, '引 爆', '#ff6a2a', 46);
  skCastAura(p, 0.7, '#ff8a3d', 4);
  for(let w=0; w<2; w++) skAt(w*130, ()=>{
    addEffect('lightBloom', p.x+p.facing*42, p.y-62, 0.28, {r:34+w*20, rays:8, color:'#ffd08a', rot:0});
  });
  skAt(200, ()=>detonateBombs(p));
}
/* 2 燃烧弹：抛物线抛出燃烧雷管，命中处安装 2 颗燃烧弹（本招无直接伤害） */
function castBomberFire(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const tg = skAim(p, 340);
  G._bombType = 'fire';
  skCastPose(p, 0.46, '燃 烧 弹', '#ff6a2a', 36);
  skCastAura(p, 0.46, '#ff6a2a', 3);
  skAt(180, ()=>{
    const s = skSpot(p, tg, 110, 700);
    heroShot(p, p.x+p.facing*36, p.y-58, s.x, s.y, 0, 'bomber',
      ['#ff6a2a','#ffb04a','#fff0d8'], {speed:900, w:26, hh:26, scale:1.5,
        flight:{type:'arc', amp:110, freq:5}});
  });
  skAt(580, ()=>{
    const s = skSpot(p, tg, 110, 720);
    installBombAt(p, s.x, s.y, 190, 'fire', 1);
    addEffect('lightBloom', s.x, s.y, 0.32, {r:82, rays:9, color:'#ff6a2a', rot:0});
    skShake(6, 0.04, '#ff6a2a');
  });
}
/* 3 霰弹：扇形散射 3 枚霰弹雷管，覆盖前方一片区域（本招无直接伤害） */
function castBomberScatter(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const tg = skAim(p, 300);
  G._bombType = 'scatter';
  skCastPose(p, 0.5, '霰 弹', '#ffb04a', 36);
  skCastAura(p, 0.5, '#ffb04a', 3);
  for(let i=-2;i<=2;i++) skAt(160+(i+2)*45, ()=>{
    const s = skSpot(p, tg, 110, 620);
    heroShot(p, p.x+p.facing*38, p.y-56, s.x+i*70, s.y-10+Math.abs(i)*8, 0, 'bomber',
      ['#ffb04a','#ffd08a','#fff0c0'], {speed:1100, w:20, hh:20, scale:1.15, life:0.8,
        flight:{type:'arc', amp:70, freq:5}});
  });
  skAt(560, ()=>{
    const s = skSpot(p, tg, 110, 640);
    installBombAt(p, s.x, s.y, 220, 'scatter', 1);
    addEffect('lightBloom', s.x, s.y, 0.3, {r:96, rays:10, color:'#ffb04a', rot:0});
    skShake(7, 0.04, '#ffb04a');
  });
}
/* 4 穿甲弹：高速直线贯穿，落点安装 2 颗穿甲弹（本招无直接伤害） */
function castBomberPierce(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const tg = skAim(p, 430);
  G._bombType = 'pierce';
  skCastPose(p, 0.58, '穿 甲 弹', '#d0d8e8', 40);
  skCastAura(p, 0.58, '#d0d8e8', 3);
  skAt(190, ()=>{
    const s = skSpot(p, tg, 130, 780);
    for(let k=0;k<3;k++) heroShot(p, p.x+p.facing*40, p.y-58+k*4, s.x+k*24, s.y, 0, 'bomber',
      ['#d0d8e8','#f2f7ff','#ffffff'], {speed:1400, w:20, hh:20, scale:1.25, life:0.9});
  });
  skAt(620, ()=>{
    const s = skSpot(p, tg, 130, 800);
    installBombAt(p, s.x, s.y, 175, 'pierce', 1);
    addEffect('hitRing', s.x, s.y-20, 0.34, {color:'#d0d8e8', r:110});
    skShake(7, 0.04, '#d0d8e8');
  });
}
/* 5 集束弹：母弹裂开撒出子母雷，分三波各安装 1 颗集束弹（本招无直接伤害） */
function castBomberCluster(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const tg = skAim(p, 380);
  G._bombType = 'cluster';
  skCastPose(p, 0.68, '集 束 弹', '#b48cff', 42);
  skCastAura(p, 0.68, '#b48cff', 4);
  skAt(210, ()=>{
    const s = skSpot(p, tg, 120, 740);
    heroShot(p, p.x+p.facing*36, p.y-58, s.x, s.y-80, 0, 'bomber',
      ['#b48cff','#d8c4ff','#f4ecff'], {speed:980, w:28, hh:28, scale:1.45,
        flight:{type:'arc', amp:130, freq:5}});
  });
  for(let w=0; w<3; w++) skAt(620+w*300, ()=>{
    const s = skSpot(p, tg, 120, 760);
    for(let k=0;k<6;k++){
      const ang = k/6*TAU + w*0.5;
      heroShot(p, s.x, s.y-70, s.x+Math.cos(ang)*140, s.y+Math.sin(ang)*34, 0, 'bomber',
        ['#b48cff','#d8c4ff','#f4ecff'], {speed:840, w:16, hh:16, scale:1.0, life:0.75});
    }
    /* ★v96 每次释放只装1颗集束弹：三波子母弹只是视觉，装弹只在最后一波结算 */
    if(w === 2) installBombAt(p, s.x, s.y, 210, 'cluster', 1);
    addEffect('lightBloom', s.x, s.y, 0.28, {r:88, rays:8, color:'#b48cff', rot:0});
    skShake(8, 0.04, '#b48cff');
  });
}
/* 6 核弹：重型核弹缓慢抛出，落点安装 3 颗核弹（本招无直接伤害，2+6 后引爆可秒杀） */
function castBomberNuke(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const tg = skAim(p, 420);
  G._bombType = 'nuke';
  skCastPose(p, 0.95, '核 弹', '#ff4a1a', 54);
  skCastAura(p, 0.95, '#ff4a1a', 5);
  addEffect('skillSigil', p.x, p.y, 0.9, {kind:'sun', r:180, h:52,
    color:'#ff8a3d', color2:'#ff4a1a', color3:'#fff0c0', spin:1.4});
  skAt(260, ()=>{
    const s = skSpot(p, tg, 130, 840);
    heroShot(p, p.x+p.facing*40, p.y-60, s.x, s.y, 0, 'bomber',
      ['#ff4a1a','#ff8a3d','#fff0c0'], {speed:760, w:34, hh:34, scale:1.8,
        flight:{type:'arc', amp:150, freq:5}});
  });
  skAt(900, ()=>{
    const s = skSpot(p, tg, 130, 860);
    installBombAt(p, s.x, s.y, 270, 'nuke', 1);
    addEffect('lightBloom', s.x, s.y, 0.5, {r:170, rays:14, color:'#ff4a1a', rot:0});
    skShake(12, 0.07, '#ff4a1a');
    G.flash = Math.max(G.flash||0, 0.1); G.hitFlashColor = '#ffb04a';
  });
}

/* ==================== 风鸣羽扇：风向推拉（风眼压制） ====================
   每招把目标往场地中线的【风眼】拉近并逐轨推到中心轨 lane=2；
   目标站在风眼（中心轨且靠近中线）时进入【风眼锁定】。前 5 招受上限，6 招在锁定时吞噬致死。 */
function windEyeReady(e){
  if(!e) return false;
  if((e.windEyeUntil || 0) <= (G.t || 0)) return false;
  const cx = (WORLD_L + WORLD_R) / 2;             /* 离开风眼即解除就绪，对手可自行走出脱身 */
  return entLane(e) === 2 && Math.abs(e.x - cx) < 150;
}
function windToEye(c, x, y, strength, mode){
  if(!G) return;
  const now = G.t || 0, cx = (WORLD_L + WORLD_R) / 2;
  const R = 270 + c.idx * 8, R2 = R * R;
  for(const e of accTargets(c.p)){
    const dx = e.x - x, dy = (e.y - y) * 2.2;
    if(dx*dx + dy*dy > R2) continue;
    if(now < (e.windShoveLock || 0)) continue;          /* 推拉冷却：同一目标0.7秒内只被推一次，杜绝无限拉扯 */
    /* 横推(push)/回拉(pull)：横向拉近中线；上卷(lift)：只换轨 */
    const step = clamp((cx - e.x) * (strength || 0.3), -150, 150); /* 单次位移封顶 */
    if(mode !== 'lift') e.x = clamp(e.x + step, WORLD_L + 120, WORLD_R); /* 硬边界：绝不被推出场外 */
    const ln = entLane(e);
    if(ln !== 2){ const nl = ln > 2 ? ln - 1 : ln + 1; e.lane = nl; e.y = laneY(nl); } /* 每次最多换一轨 */
    e.kx = 0;                                          /* 清掉旧击退，防止叠加把人顶出场外 */
    e.windShoveLock = now + 0.7;
    if(entLane(e) === 2 && Math.abs(e.x - cx) < 135){
      e.windEyeUntil = now + 3;
      spawnText(e.x, e.y - 96, 150, '风眼锁定', '#a8f0ff', 17);
    }
    addEffect('slashArc', e.x, e.y - 30, 0.3, {color:'#a8f0ff', facing:c.p.facing, r:90});
  }
}
/* 1 风刃 */
function castWindBlade(){
  const c = accBegin(0, '风刃', '#a8f0ff', false); if(!c) return;
  skAt(150, function(){
    if(!accAlive(c)) return;
    for(let i=0;i<2;i++) skAt(i*80, function(){
      const tg = c.tg;
      heroShot(c.p, c.p.x + c.p.facing*36, c.p.y - 58, tg.x + i*40*Math.sign(c.p.facing||1), tg.y, c.A*c.dmg*0.85, 'wind', ['#a8f0ff','#dcfaff','#6fe0ff'], {flight:{type:'wobble', amp:18, freq:3}});
    });
    skAt(320, function(){
      if(!accAlive(c)) return;
      const s = accSpot(c);
      accBlast(c, s.x, s.y, 140, 1.0, {kb:120});
      windToEye(c, s.x, s.y, 0.32, 'push');
    });
  });
}
/* 2 御风诀 */
function castWindArt(){
  const c = accBegin(1, '御风诀', '#a8f0ff', false); if(!c) return;
  addEffect('stormAura', c.p.x, c.p.y, 0.9, {color:'#a8f0ff', r:120});
  for(let w=0; w<2; w++) skAt(240 + w*400, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    for(let i=0;i<3;i++) heroShot(c.p, s.x + rand(-90,90), s.y - 40, s.x, s.y, c.A*c.dmg*0.4, 'wind', ['#a8f0ff','#dcfaff','#6fe0ff'], {flight:{type:'spiral', amp:30, freq:4}});
    skAt(240, function(){
      if(!accAlive(c)) return;
      accBlast(c, s.x, s.y, 175, 0.95, {kb:110});
      windToEye(c, s.x, s.y, 0.34, 'pull');
      addEffect('runeCircle', s.x, s.y, 0.6, {color:'#a8f0ff', color2:'#ffffff', r:120, n:6, speed:2.4});
    });
  });
}
/* 3 风卷残云 */
function castWindTornado(){
  const c = accBegin(2, '风卷残云', '#a8f0ff', false); if(!c) return;
  for(let w=0; w<3; w++) skAt(340 + w*460, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    addEffect('stormAura', s.x, s.y, 0.7, {color:'#a8f0ff', r:100});
    for(let i=0;i<2;i++) heroShot(c.p, s.x + rand(-120,120), s.y - 300, s.x, s.y, c.A*c.dmg*0.5, 'wind', ['#a8f0ff','#dcfaff','#6fe0ff'], {flight:{type:'spiral', amp:40, freq:5}});
    skAt(300, function(){
      if(!accAlive(c)) return;
      accBlast(c, s.x, s.y, 205, 1.05, {kb:150});
      windToEye(c, s.x, s.y, 0.3, 'lift');
    });
  });
}
/* 4 天罡风阵 */
function castWindArray(){
  const c = accBegin(3, '天罡风阵', '#a8f0ff', false); if(!c) return;
  for(let w=0; w<3; w++) skAt(420 + w*440, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    addEffect('runeCircle', s.x, s.y, 0.8, {color:'#a8f0ff', color2:'#dcfaff', r:150, n:8, speed:2.6});
    skAt(280, function(){
      if(!accAlive(c)) return;
      accBlast(c, s.x, s.y, 225, 1.1, {kb:160});
      windToEye(c, s.x, s.y, 0.36, 'pull');
    });
  });
}
/* 5 鹏翼九霄 */
function castWindPeng(){
  const c = accBegin(4, '鹏翼九霄', '#a8f0ff', false); if(!c) return;
  addEffect('skyGlow', c.p.x, c.p.y - 40, 0.8, {color:'#a8f0ff', r:140});
  for(let w=0; w<3; w++) skAt(480 + w*460, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    for(let k=0;k<3;k++) heroShot(c.p, s.x + (k-1)*70, s.y - 300, s.x + (k-1)*22, s.y, c.A*c.dmg*0.45, 'wind', ['#a8f0ff','#dcfaff','#6fe0ff'], {flight:{type:'arc', amp:22, freq:2}});
    skAt(280, function(){
      if(!accAlive(c)) return;
      accBlast(c, s.x, s.y, 235, 1.12, {kb:180});
      windToEye(c, s.x, s.y, 0.38, 'push');
      addEffect('skyCrack', s.x, 120, 0.7, {width:160, color:'#dcfaff'});
    });
  });
}
/* 6 扶摇·风灭苍穹 */
function castWindApocalypse(){
  const c = accBegin(5, '扶摇·风灭苍穹', '#a8f0ff', false); if(!c) return;
  const cx = (WORLD_L + WORLD_R) / 2;
  addEffect('runeCircle', cx, laneY(2), 1.0, {color:'#a8f0ff', color2:'#ffffff', r:180, n:8, speed:2.8});
  skAt(620, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    addEffect('stormAura', s.x, s.y, 1.2, {color:'#a8f0ff', r:200});
    for(let i=0;i<4;i++) heroShot(c.p, s.x + rand(-200,200), s.y - 320, s.x, s.y, c.A*c.dmg*0.5, 'wind', ['#a8f0ff','#dcfaff','#6fe0ff'], {flight:{type:'spiral', amp:50, freq:6}});
    skAt(360, function(){
      if(!accAlive(c)) return;
      windToEye(c, s.x, s.y, 0.4, 'pull');
      accBlast(c, s.x, s.y, 290, 1.5, {kb:220});
      /* ★v171 特色：若把敌人吸入最正中间风口 → 浮空3秒无法行动 + 自身10秒技能伤害x2 + 一半最大内力 */
      windCoreHitCheck(c);
      spawnText(cx, laneY(2) - 90, 170, '风灭苍穹', '#a8f0ff', 20);
      addEffect('skyCrack', cx, 110, 1.1, {width:280, color:'#dcfaff'});
    });
  });
}

/* ================= ★★ v87 息壤（近战法术·大地坦克，赭黄石系） ================= */
/* ★ v140 岩层机制：石笋命中积攒岩层(最多3)，岩甲消耗岩层化为减伤+增伤，后续技能按层数追加效果。
   所有粒子只用线上已在用的 shape：rock / spike / shard / bill，特效只用已有 kind。 */
function earthLayers(p){ if(!p) return 0; return Math.max(0, Math.min(3, p.earthLayers||0)); }
function earthAddLayer(p, n){
  if(!p) return 0;
  const before = earthLayers(p);
  p.earthLayers = Math.min(3, before + (n||1));
  if(p.earthLayers > before){
    spawnText(p.x, p.y - 150, 150, '岩层 +' + (p.earthLayers - before) + ' (' + p.earthLayers + '/3)', '#e8cf6e', 18);
    /* 叠层反馈：岩块绕身环列，不依赖其它文件的粒子函数 */
    for(let i=0;i<6;i++){
      const a = i/6*TAU;
      spawnParticles(p.x + Math.cos(a)*44, p.y - 46 + Math.sin(a)*22, 2, {
        shape:'rock', color:'#c9a227', spMin:40, spMax:120, grav:-20,
        lifeMin:0.4, lifeMax:0.7, sizeMin:6, sizeMax:11, angle:a, spread:0.5
      });
    }
  }
  return p.earthLayers;
}
/* 蓄层爆发：消耗当前岩层，返回加成倍率；不传 p 则按 0 层 */
function earthSpendLayers(p){
  const n = earthLayers(p);
  if(p) p.earthLayers = 0;
  return n;
}
/* 增伤下一招：状态只在息壤函数内部读写，不触碰公共伤害结算 */
function earthEmpowerSet(p, mul, dur){
  if(p) p.earthEmpower = { until:(G.t||0) + dur, mul:mul };
}
function earthEmpowerTake(p){
  if(!p || !p.earthEmpower) return 1;
  const e = p.earthEmpower;
  if((G.t||0) > e.until){ p.earthEmpower = null; return 1; }
  p.earthEmpower = null;
  return e.mul;
}
/* 岩屑爆裂粒子：土块 + 石片，向上喷溅后受重力回落 */
function earthDebris(x, y, n, opt){
  opt = opt || {};
  spawnParticles(x, y, n || 6, Object.assign({
    shape:'rock', color:'#c9a227', spMin:110, spMax:280, grav:520,
    lifeMin:0.35, lifeMax:0.75, sizeMin:4, sizeMax:9,
    angle:-Math.PI/2, spread:1.1
  }, opt));
  spawnParticles(x, y, Math.max(2, Math.round((n||6)*0.5)), Object.assign({
    shape:'shard', color:'#e8cf6e', spMin:140, spMax:320, grav:460,
    lifeMin:0.3, lifeMax:0.6, sizeMin:3, sizeMax:6,
    angle:-Math.PI/2, spread:1.4
  }, opt));
}

/* 1 石笋破土：三根石笋依次破土，每命中一根积攒一层岩层 */
function castEarthSpike(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 300);
  skCastPose(p, 0.46, '石 笋 破 土', '#c9a227', 36);
  skCastAura(p, 0.46, '#c9a227', 3);
  addEffect('skillSigil', p.x, p.y, 0.9, {kind:'rock', r:150, h:46,
    color:'#c9a227', color2:'#e8cf6e', color3:'#7a5a2a', spin:0.9});
  /* 三根石笋依次刺出：逐根命中、逐根叠层，让起手成为岩层的稳定来源 */
  for(let i=0;i<3;i++) skAt(220+i*150, ()=>{
    if(!G || gameState!=='playing') return;
    const s = skSpot(p, tg, 110, 620);
    const px = s.x + (i-1)*52;
    addEffect('groundCrack', px, s.y, 0.45, {r:46, color:'#c9a227'});
    addEffect('skyPillar', px, s.y, 0.5, {height:250, color:'#d8b84a'});
    earthDebris(px, s.y, 6);
    meleeAoe(p, px, s.y, 150, Math.round(A*32/3), {kb:200});
    earthAddLayer(p, 1);
    skShake(8, 0.045, '#c9a227');
  });
}

/* 2 厚土岩甲：消耗全部岩层，层数越高减伤越久、增伤越强（兑现描述里的增伤下一招） */
function castEarthArmor(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 260);
  const layers = earthSpendLayers(p);
  const shieldDur = 3.0 + layers * 0.7;          /* 每层岩层 +0.7 秒护盾 */
  const empower = layers > 0 ? 1 + layers * 0.12 : 1;  /* 每层岩层 +12% 增伤 */
  skCastPose(p, 0.56, '厚 土 岩 甲', '#c9a227', 40);
  skCastAura(p, 0.56, '#d8b84a', 4 + layers);
  addEffect('skillSigil', p.x, p.y, 1.2 + layers*0.1, {kind:'rock', r:170 + layers*12, h:52,
    color:'#c9a227', color2:'#e8cf6e', color3:'#7a5a2a', spin:0.9});
  /* shieldT 在线上伤害层未接入，故护甲收益用真实生效的 invuln 无敌帧 + 回血兑现 */
  p.invuln = Math.max(p.invuln||0, 0.25 + layers*0.12);
  pvpHeal(p, p.maxHp * (0.05 + layers*0.01));
  if(empower > 1){ earthEmpowerSet(p, empower, 6); }
  /* 环形岩甲：石片绕身成甲，层数越高岩甲越厚 */
  const ringN = 6 + layers*3;
  for(let i=0;i<ringN;i++){
    const a = i/ringN*TAU;
    spawnParticles(p.x + Math.cos(a)*58, p.y - 50 + Math.sin(a)*24, 2, {
      shape:'rock', color:'#c9a227', spMin:20, spMax:60, grav:-30,
      lifeMin:0.7, lifeMax:1.1, sizeMin:6, sizeMax:11,
      angle:a, spread:0.4
    });
  }
  spawnText(p.x, p.y - 170, 150,
    layers > 0 ? ('岩甲 ' + shieldDur.toFixed(1) + '秒 · 增伤 +' + Math.round((empower-1)*100) + '%')
               : '岩甲 ' + shieldDur.toFixed(1) + '秒',
    '#e8cf6e', 19);
  skAt(260, ()=>{
    if(!G || gameState!=='playing') return;
    const s = skSpot(p, tg, 110, 600);
    for(let i=0;i<3;i++){
      addEffect('groundCrack', s.x+(i-1)*60, s.y, 0.5, {r:52, color:'#c9a227'});
      earthDebris(s.x+(i-1)*60, s.y, 5);
    }
    meleeAoe(p, s.x, s.y, 200, Math.round(A*22), {kb:240});
    stunFoes(p, s.x, s.y, 185, 0.6, '岩压', '#d8b84a');
    skShake(10, 0.05, '#c9a227');
  });
}

/* 3 崩山裂地：地浪三波；岩层追加额外波次，让攒层有直观回报 */
function castEarthQuake(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 340);
  const layers = earthSpendLayers(p);
  const bonus = earthEmpowerTake(p);   /* 岩甲增伤：下一招一次性读取，不累积 */
  const waves = 3 + layers;   /* 每层岩层多一波地浪 */
  skCastPose(p, 0.66, '崩 山 裂 地', '#b8941f', 42);
  skCastAura(p, 0.66, '#c9a227', 4 + layers);
  for(let w=0; w<waves; w++) skAt(380+w*420, ()=>{
    if(!G || gameState!=='playing') return;
    const s = skSpot(p, tg, 120, 700);
    for(let i=0;i<3;i++){
      addEffect('groundCrack', s.x+(i-1)*70, s.y, 0.5, {r:56, color:'#c9a227'});
      addEffect('skyPillar', s.x+(i-1)*70, s.y, 0.45, {height:180, color:'#d8b84a'});
      earthDebris(s.x+(i-1)*70, s.y, 5);
    }
    meleeAoe(p, s.x, s.y, 215, Math.round(A*38/waves*1.25*bonus), {kb:260});
    skShake(12, 0.06, '#c9a227');
  });
}

/* 4 土遁移形：钻入地下短暂无敌，从目标脚下破土，岩屑环形炸开 */
function castEarthBurrow(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 380);
  skCastPose(p, 0.6, '土 遁 移 形', '#c9a227', 42);
  addEffect('afterImage', p.x, p.y, 0.4, {color:'#c9a227', facing:p.facing});
  /* 入地：原地石片下沉 + 短暂无敌，区别于原版的纯瞬移 */
  spawnParticles(p.x, p.y, 8, {
    shape:'rock', color:'#7a5a2a', spMin:60, spMax:160, grav:-40,
    lifeMin:0.3, lifeMax:0.6, sizeMin:5, sizeMax:10,
    angle:Math.PI/2, spread:0.9
  });
  p.invuln = Math.max(p.invuln||0, 0.35);
  skAt(320, ()=>{
    if(!G || gameState!=='playing') return;
    const s = skSpot(p, tg, 120, 760);
    p.x = s.x - p.facing*60;
    addEffect('groundCrack', s.x, s.y, 0.6, {r:88, color:'#d8b84a'});
    addEffect('skyPillar', s.x, s.y, 0.55, {height:240, color:'#c9a227'});
    earthDebris(s.x, s.y, 10);
    /* 破土环形石片：从中心向四周飞散 */
    for(let i=0;i<8;i++){
      const a = i/8*TAU;
      spawnParticles(s.x + Math.cos(a)*24, s.y, 2, {
        shape:'shard', color:'#e8cf6e', spMin:180, spMax:320, grav:420,
        lifeMin:0.3, lifeMax:0.6, sizeMin:3, sizeMax:6,
        angle:a, spread:0.35
      });
    }
    meleeAoe(p, s.x, s.y, 210, Math.round(A*42), {kb:240, launch:true});
    skShake(12, 0.06, '#c9a227');
  });
}

/* 5 万岩囚笼：环形岩壁围困；岩层延长定身并把拉扯范围扩大 */
function castEarthCage(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 380);
  const layers = earthSpendLayers(p);
  const bonus = earthEmpowerTake(p);
  const rootDur = 0.8 + layers*0.25;
  skCastPose(p, 0.72, '万 岩 囚 笼', '#b8941f', 44);
  skCastAura(p, 0.72, '#c9a227', 4 + layers);
  const s0 = skSpot(p, tg, 120, 780);
  addEffect('skillSigil', s0.x, s0.y, 1.2, {kind:'rock', r:190, h:50,
    color:'#c9a227', color2:'#e8cf6e', color3:'#7a5a2a', spin:1.0});
  for(let w=0; w<3; w++) skAt(500+w*480, ()=>{
    if(!G || gameState!=='playing') return;
    const s = skSpot(p, tg, 120, 800);
    /* 环形岩壁：石柱 + 环状石片合围，层数越高环越厚 */
    const pillarN = 7 + layers*2;
    for(let i=0;i<pillarN;i++){
      const ang = i/pillarN*TAU;
      addEffect('skyPillar', s.x+Math.cos(ang)*(110+layers*8), s.y+Math.sin(ang)*36, 0.5,
        {height:200, color:'#c9a227'});
      spawnParticles(s.x+Math.cos(ang)*100, s.y, 2, {
        shape:'rock', color:'#c9a227', spMin:60, spMax:140, grav:200,
        lifeMin:0.4, lifeMax:0.7, sizeMin:5, sizeMax:9,
        angle:ang+Math.PI, spread:0.5
      });
    }
    meleeAoe(p, s.x, s.y, 230, Math.round(A*46*bonus), {kb:180});
    stunFoes(p, s.x, s.y, 220, rootDur, '岩囚', '#d8b84a');
    skShake(12, 0.06, '#c9a227');
  });
}

/* 6 后土·镇岳封天：地脉巨掌破土擎天；岩层把每次震荡的巨掌放大并追加击飞 */
function castEarthSeal(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 420);
  const layers = earthSpendLayers(p);
  const bonus = earthEmpowerTake(p);
  skCastPose(p, 1.0, '镇 岳 封 天', '#b8941f', 56);
  skCastAura(p, 1.0, '#c9a227', 5 + layers);
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'rock', r:190, h:52,
    color:'#c9a227', color2:'#e8cf6e', color3:'#7a5a2a', spin:1.1});
  const shocks = [820, 1520, 2260];
  for(let w=0; w<shocks.length; w++) skAt(shocks[w], ()=>{
    if(!G || gameState!=='playing') return;
    const s = skSpot(p, tg, 130, 860);
    /* 巨掌五指：五根擎天石柱并起，层数越高掌越大 */
    const handH = 280 + layers*45;
    for(let i=0;i<5;i++){
      const px = s.x+(i-2)*64;
      addEffect('groundCrack', px, s.y, 0.7, {r:70, color:'#c9a227'});
      addEffect('skyPillar', px, s.y, 0.65, {height:handH, color:'#d8b84a'});
      earthDebris(px, s.y, 7, {spMin:140, spMax:340, sizeMin:5, sizeMax:11});
    }
    /* 掌心生辉：大范围金色岩光收拢 */
    addEffect('hitRing', s.x, s.y - 40, 0.5, {color:'#ffe0a0', r:140 + layers*24});
    meleeAoe(p, s.x, s.y, 295, Math.round(A*60*bonus), {kb:400, launch:(w===2 || layers>=2)});
    stunFoes(p, s.x, s.y, 275, 0.7, '镇岳', '#d8b84a');
    skShake(18, 0.1, '#c9a227');
    G.flash = Math.max(G.flash||0, 0.16); G.hitFlashColor = '#d8b84a';
  });
  /* 封天收束：最后一道自上而下的岩掌压落 */
  skAt(3000, ()=>{
    if(!G || gameState!=='playing') return;
    const s = skSpot(p, tg, 130, 860);
    addEffect('skyCrack', s.x, s.y - 220, 0.7, {color:'#ffe0a0', r:200});
    earthDebris(s.x, s.y, 12, {spMin:180, spMax:420, sizeMin:6, sizeMax:13});
    meleeAoe(p, s.x, s.y, 320, Math.round(A*28*bonus), {kb:460, launch:true});
    skShake(20, 0.12, '#d8b84a');
  });
}

/* ================= ★★ v87 将臣（近战物理·吸血坦克，暗红血系） ================= */
/* ★v202 练习模式：将臣技能不再走旧的固定回血；刷图沿用原 pvpHeal 回血。
   练习模式起身后的统一 30% 伤害吸血由 damagePvpPlayer 内的 jiangshiPvpLifesteal 处理。 */
function jiangshiSkillHeal(p, amount){
  if(G && G.isPvp) return 0;
  return pvpHeal(p, amount);
}
/* 1 血爪：暗红血爪撕裂并吸血续航 */
function castJiangshiClaw(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 200);
  skCastPose(p, 0.44, '血 爪', '#c8324a', 36);
  skCastAura(p, 0.44, '#c8324a', 3);
  skAt(240, ()=>{
    const s = skSpot(p, tg, 100, 560);
    for(let i=-1;i<=1;i++) addEffect('slashArc', s.x, s.y-30, 0.32, {color:'#c8324a', facing:p.facing, rot:i*0.4, r:70});
    const dealt = meleeAoe(p, s.x, s.y, 135, A*32, {kb:140});
    jiangshiSkillHeal(p, p.maxHp*0.025);
    skShake(7, 0.04, '#c8324a');
  });
}
/* 2 尸气缠身：尸气侵蚀削弱敌人（连招触发技，自身吸血） */
function castJiangshiAura(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 260);
  skCastPose(p, 0.54, '尸 气 缠 身', '#c8324a', 40);
  skCastAura(p, 0.54, '#8b1a2b', 4);
  const s0 = skSpot(p, tg, 110, 600);
  addEffect('poisonCloud', s0.x, s0.y, 1.4, {color:'#8b1a2b', r:110});
  for(let w=0; w<2; w++) skAt(280+w*440, ()=>{
    const s = skSpot(p, tg, 110, 620);
    meleeAoe(p, s.x, s.y, 180, A*24, {kb:120});
    stunFoes(p, s.x, s.y, 170, 0.5, '尸气', '#c8324a');
    jiangshiSkillHeal(p, p.maxHp*0.03);
    skShake(8, 0.04, '#8b1a2b');
  });
}
/* 3 僵身冲撞：僵身直扑猛撞，击飞前方 */
function castJiangshiRush(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 320);
  skCastPose(p, 0.6, '僵 身 冲 撞', '#c8324a', 42);
  addEffect('afterImage', p.x, p.y, 0.4, {color:'#c8324a', facing:p.facing});
  skAt(300, ()=>{
    const s = skSpot(p, tg, 120, 700);
    p.x = s.x - p.facing*70;
    addEffect('shockWave', s.x, s.y, 0.5, {facing:p.facing, r:150, color:'#c8324a'});
    for(let i=0;i<5;i++) spawnParticles(s.x+(i-2)*30, s.y, 3,
      {color:'#c8324a', angle:-Math.PI/2, spread:0.8, spMin:90, spMax:200, lifeMin:0.3, lifeMax:0.6, sizeMin:2, sizeMax:5, grav:300});
    meleeAoe(p, s.x, s.y, 190, A*40, {kb:320, launch:true});
    jiangshiSkillHeal(p, p.maxHp*0.03);
    skShake(12, 0.06, '#c8324a');
  });
}
/* 4 百尸夜行：唤来尸群四散扑咬 */
function castJiangshiHorde(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 360);
  skCastPose(p, 0.7, '百 尸 夜 行', '#a8192f', 44);
  skCastAura(p, 0.7, '#c8324a', 4);
  for(let w=0; w<3; w++) skAt(420+w*460, ()=>{
    const s = skSpot(p, tg, 120, 720);
    for(let k=0;k<5;k++){
      heroShot(p, s.x + rand(-160,160), s.y-40, s.x + rand(-40,40), s.y, A*11, 'blood',
        ['#c8324a','#e0455a','#ff8090'], {speed:960, w:20, hh:20, scale:1.1, life:0.8,
          flight:{type:'wobble', amp:24, freq:8}});
    }
    meleeAoe(p, s.x, s.y, 210, A*42, {kb:180});
    jiangshiSkillHeal(p, p.maxHp*0.025);
    skShake(10, 0.05, '#a8192f');
  });
}
/* 5 血月尸海：血月当空，尸海翻涌吞没 */
function castJiangshiBloodMoon(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 380);
  skCastPose(p, 0.78, '血 月 尸 海', '#c8324a', 46);
  skCastAura(p, 0.78, '#a8192f', 5);
  const s0 = skSpot(p, tg, 130, 760);
  addEffect('skillSigil', s0.x, s0.y, 1.2, {kind:'blood', r:190, h:50, color:'#c8324a', color2:'#ff8090', color3:'#4a0e18', spin:1.1});
  for(let w=0; w<3; w++) skAt(500+w*500, ()=>{
    const s = skSpot(p, tg, 130, 780);
    addEffect('poisonCloud', s.x, s.y, 1.2, {color:'#8b1a2b', r:130});
    for(let k=0;k<4;k++){
      heroShot(p, s.x+rand(-140,140), s.y-260, s.x, s.y, A*13, 'blood',
        ['#a8192f','#c8324a','#ff8090'], {speed:1080, w:22, hh:24, scale:1.2, life:0.9});
    }
    meleeAoe(p, s.x, s.y, 235, A*48, {kb:220});
    stunFoes(p, s.x, s.y, 220, 0.6, '血月', '#c8324a');
    jiangshiSkillHeal(p, p.maxHp*0.035);
    skShake(13, 0.07, '#c8324a');
  });
}
/* 6 将臣·不死身：尸王真身显现，不死之躯碾压（2+6大招，带强力吸血） */
function castJiangshiUndead(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 420);
  skCastPose(p, 1.0, '不 死 身', '#a8192f', 56);
  skCastAura(p, 1.0, '#c8324a', 5);
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'blood', r:195, h:52, color:'#c8324a', color2:'#ff8090', color3:'#4a0e18', spin:1.2});
  const shocks = [820, 1520, 2260];
  for(let w=0; w<shocks.length; w++) skAt(shocks[w], ()=>{
    const s = skSpot(p, tg, 130, 860);
    addEffect('poisonCloud', s.x, s.y, 1.5, {color:'#8b1a2b', r:150});
    for(let k=0;k<5;k++){
      heroShot(p, s.x+rand(-180,180), s.y-280, s.x, s.y, A*22, 'blood',
        ['#a8192f','#c8324a','#ff8090'], {speed:1160, w:24, hh:26, scale:1.4, life:0.95});
    }
    meleeAoe(p, s.x, s.y, 295, A*60, {kb:400, launch:w===2});
    stunFoes(p, s.x, s.y, 275, 0.7, '不死身', '#c8324a');
    jiangshiSkillHeal(p, p.maxHp*0.045);
    skShake(18, 0.1, '#c8324a');
    G.flash = Math.max(G.flash||0, 0.16); G.hitFlashColor = '#ff8090';
  });
}

/* ==================== 森罗鬼杖：骷髅鬼卒合围 ====================
   每招召出环绕目标的骷髅鬼卒粒子并占据一个方位（左=1 右=2 上=4 下=8）；
   四个方位集齐即【鬼门合围】。前 5 招受上限，6 招在合围时吞噬致死。 */
function ghostReady(e){
  if(!e) return false;
  return (e.ghostSiegeUntil || 0) > (G.t || 0);
}
function ghostSummon(c, x, y, bit){
  if(!G) return;
  const now = G.t || 0;
  const R = 240 + c.idx * 8, R2 = R * R;
  for(const e of accTargets(c.p)){
    const dx = e.x - x, dy = (e.y - y) * 2.2;
    if(dx*dx + dy*dy > R2) continue;
    /* 每 6 秒为一个合围周期，周期内集齐四个方位才算成功 */
    if(now > (e.ghostDirReset || 0)){ e.ghostDirs = 0; e.ghostDirReset = now + 6; }
    e.ghostDirs = (e.ghostDirs || 0) | bit;
    const got = ((e.ghostDirs & 15) === 15);
    if(got && !e.ghostSiegeUntil){ e.ghostSiegeUntil = now + 5; spawnText(e.x, e.y - 100, 160, '鬼门合围', '#8affe0', 18); }
    addEffect('skullRing', e.x, e.y, got ? 5 : 2.4,
      {color:'#dff5e8', color2:'#39d9a0', n:got ? 6 : 4, r:got ? 82 : 66, spin:1.2, turns:2});
    spawnParticles(e.x, e.y - 40, 9, {color:'#39d9a0', spMin:60, spMax:220, lifeMin:0.25, lifeMax:0.6, sizeMin:2, sizeMax:5, grav:400, vh:rand(40,160)});
  }
}
/* 1 鬼火引路（左） */
function castGhostFire(){
  const c = accBegin(0, '鬼火引路', '#39d9a0', false); if(!c) return;
  skAt(150, function(){
    if(!accAlive(c)) return;
    for(let i=0;i<3;i++) skAt(i*90, function(){
      heroShot(c.p, c.p.x + c.p.facing*36, c.p.y - 58, c.tg.x + rand(-40,40), c.tg.y, c.A*c.dmg*0.5, 'ghost', ['#39d9a0','#8affe0','#1a6e52']);
    });
    skAt(330, function(){
      if(!accAlive(c)) return;
      const s = accSpot(c);
      accBlast(c, s.x, s.y, 145, 1.0, {kb:110});
      ghostSummon(c, s.x, s.y, 1);
      addEffect('ghostHand', s.x, s.y, 0.5, {color:'#39d9a0', n:3, gap:40});
    });
  });
}
/* 2 勾魂索（右） */
function castGhostHook(){
  const c = accBegin(1, '勾魂索', '#39d9a0', false); if(!c) return;
  for(let w=0; w<2; w++) skAt(240 + w*420, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    heroShot(c.p, c.p.x + c.p.facing*36, c.p.y - 56, s.x, s.y, c.A*c.dmg*0.75, 'ghost', ['#39d9a0','#8affe0','#1a6e52'], {flight:{type:'wobble', amp:22, freq:3}});
    skAt(260, function(){
      if(!accAlive(c)) return;
      accBlast(c, s.x, s.y, 185, 0.95, {kb:130});
      ghostSummon(c, s.x, s.y, 2);
      addEffect('ghostHand', s.x, s.y, 0.55, {color:'#39d9a0', n:4, gap:46});
    });
  });
}
/* 3 万鬼噬（上） */
function castGhostDevour(){
  const c = accBegin(2, '万鬼噬', '#39d9a0', false); if(!c) return;
  for(let w=0; w<3; w++) skAt(340 + w*460, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    for(let i=0;i<4;i++) addEffect('afterImage', s.x + rand(-110,110), s.y, 0.42, {color:'#39d9a0', facing:c.p.facing});
    addEffect('spiderSwarm', s.x, s.y, 0.9, {color:'#39d9a0', n:5});
    accBlast(c, s.x, s.y, 205, 1.05, {kb:140});
    ghostSummon(c, s.x, s.y, 4);
  });
}
/* 4 鬼将协战（下） */
function castGhostGeneral(){
  const c = accBegin(3, '鬼将协战', '#39d9a0', false); if(!c) return;
  addEffect('skillSigil', c.p.x, c.p.y, 1.0, {kind:'array', r:170, h:48, color:'#39d9a0', color2:'#8affe0', color3:'#e0fff4', spin:1.3});
  for(let w=0; w<3; w++) skAt(440 + w*440, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    addEffect('ghostSword', s.x, s.y - 40, 0.6, {color:'#8affe0', facing:c.p.facing, scale:1.1});
    heroShot(c.p, s.x + rand(-150,150), s.y - 260, s.x, s.y, c.A*c.dmg*0.5, 'ghost', ['#39d9a0','#8affe0','#1a6e52'], {flight:{type:'arc', amp:24, freq:2}});
    skAt(260, function(){
      if(!accAlive(c)) return;
      accBlast(c, s.x, s.y, 220, 1.1, {kb:150});
      ghostSummon(c, s.x, s.y, 8);
    });
  });
}
/* 5 阴兵借道（补位：补齐仍缺的方位） */
function castGhostArmy(){
  const c = accBegin(4, '阴兵借道', '#39d9a0', false); if(!c) return;
  for(let w=0; w<4; w++) skAt(380 + w*400, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    for(let i=0;i<3;i++) heroShot(c.p, c.p.x + c.p.facing*40, c.p.y - 56 + rand(-30,30), s.x + rand(-50,50), s.y, c.A*c.dmg*0.38, 'ghost', ['#39d9a0','#8affe0','#1a6e52']);
    skAt(250, function(){
      if(!accAlive(c)) return;
      accBlast(c, s.x, s.y, 225, 1.1, {kb:160});
      let bit = 0;
      for(const e of accTargets(c.p)){
        const d = e.ghostDirs || 0;
        if(!(d & 1)) bit = 1; else if(!(d & 2)) bit = 2; else if(!(d & 4)) bit = 4; else if(!(d & 8)) bit = 8;
      }
      ghostSummon(c, s.x, s.y, bit || 1);
      addEffect('poisonCloud', s.x, s.y, 0.9, {color:'#2ac080', r:100});
    });
  });
}
/* 6 森罗殿·鬼王临世 */
function castGhostKing(){
  const c = accBegin(5, '森罗殿·鬼王临世', '#39d9a0', false); if(!c) return;
  addEffect('skillSigil', c.p.x, c.p.y, 1.0, {kind:'array', r:190, h:52, color:'#39d9a0', color2:'#8affe0', color3:'#e0fff4', spin:1.5});
  skAt(640, function(){
    if(!accAlive(c)) return;
    const s = accSpot(c);
    /* ★v172 6技能新增特效：超级大骷髅头罩住敌方角色，大嘴不断开合像要一口吞掉敌人（跟随目标） */
    const tgRef = (typeof getSkillTarget === 'function') ? getSkillTarget(c.p, true) : null;
    addEffect('giantSkull', tgRef ? tgRef.x : s.x, tgRef ? tgRef.y : s.y, 1.2, {follow: tgRef || undefined, color:'#dff5e8', color2:'#39d9a0'});
    addEffect('spiritAvatar', s.x, s.y, 1.1, {color:'#39d9a0', kind:'demon', scale:1.35});
    for(let i=0;i<4;i++) heroShot(c.p, s.x + rand(-190,190), s.y - 290, s.x, s.y, c.A*c.dmg*0.55, 'ghost', ['#39d9a0','#8affe0','#1a6e52']);
    skAt(380, function(){
      if(!accAlive(c)) return;
      accBlast(c, s.x, s.y, 295, 1.5, {kb:200});
      for(const e of accTargets(c.p)){ e.ghostDirs = 0; e.ghostSiegeUntil = 0; }
      spawnText(s.x, s.y - 90, 170, '鬼王临世', '#8affe0', 20);
      addEffect('poisonCloud', s.x, s.y, 1.4, {color:'#2ac080', r:150});
    });
  });
}
/* ================= ★★ v87 妖圣（近战物理·变形爆发，妖紫兽系） ================= */
/* 妖气叠层：每次技能命中叠加一层妖气（最多5层），大招消耗全部层数爆发 */
function addDemonStack(p){
  p.demonStack = Math.min(5, (p.demonStack||0)+1);
  spawnText(p.x, p.y-140, 120, '妖气×'+p.demonStack, '#c04aff', 18);
}
/* 1 妖气爪：妖紫气爪撕裂，叠加妖气 */
function castDemonClaw(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 200);
  skCastPose(p, 0.44, '妖 气 爪', '#c04aff', 36);
  skCastAura(p, 0.44, '#c04aff', 3);
  skAt(240, ()=>{
    const s = skSpot(p, tg, 100, 560);
    for(let i=-1;i<=1;i++) addEffect('slashArc', s.x, s.y-30, 0.32, {color:'#c04aff', facing:p.facing, rot:i*0.45, r:72});
    meleeAoe(p, s.x, s.y, 140, A*34, {kb:150});
    addDemonStack(p);
    skShake(8, 0.04, '#c04aff');
  });
}
/* 2 妖相毕露：兽瞳威压震慑，妖相增伤（连招触发技） */
function castDemonForm(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 260);
  skCastPose(p, 0.55, '妖 相 毕 露', '#c04aff', 40);
  skCastAura(p, 0.55, '#d488ff', 4);
  const s0 = skSpot(p, tg, 110, 600);
  addEffect('skillSigil', s0.x, s0.y, 1.0, {kind:'demon', r:175, h:50, color:'#c04aff', color2:'#ff5fa2', color3:'#32081f', spin:1.4});
  skAt(280, ()=>{
    const s = skSpot(p, tg, 110, 620);
    meleeAoe(p, s.x, s.y, 185, A*24, {kb:130});
    stunFoes(p, s.x, s.y, 175, 0.6, '妖威', '#c04aff');
    addDemonStack(p);
    skShake(9, 0.05, '#c04aff');
  });
}
/* 3 牛魔撞山：牛魔虚影俯身撞山蛮力冲撞 */
function castDemonBull(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 320);
  skCastPose(p, 0.62, '牛 魔 撞 山', '#b83aff', 44);
  addEffect('afterImage', p.x, p.y, 0.4, {color:'#c04aff', facing:p.facing});
  skAt(320, ()=>{
    const s = skSpot(p, tg, 120, 700);
    p.x = s.x - p.facing*70;
    addEffect('shockWave', s.x, s.y, 0.55, {facing:p.facing, r:170, color:'#c04aff'});
    for(let i=0;i<5;i++) spawnParticles(s.x+(i-2)*30, s.y, 3,
      {color:'#c04aff', angle:-Math.PI/2, spread:0.9, spMin:110, spMax:240, lifeMin:0.3, lifeMax:0.6, sizeMin:3, sizeMax:6, grav:340});
    meleeAoe(p, s.x, s.y, 200, A*44, {kb:360, launch:true});
    addDemonStack(p);
    skShake(13, 0.07, '#b83aff');
  });
}
/* 4 九尾妖火：九条狐火尾横扫妖焰焚身 */
function castDemonNineTail(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 340);
  skCastPose(p, 0.7, '九 尾 妖 火', '#d488ff', 44);
  skCastAura(p, 0.7, '#c04aff', 4);
  for(let w=0; w<3; w++) skAt(400+w*470, ()=>{
    const s = skSpot(p, tg, 120, 720);
    for(let k=0;k<9;k++){
      const ang = -0.6 + k*0.15;
      heroShot(p, s.x, s.y-40, s.x + Math.cos(ang)*170*Math.sign(p.facing||1), s.y+Math.sin(ang)*70, A*11, 'demon',
        ['#c04aff','#d488ff','#ff5fa2'], {speed:1020, w:18, hh:20, scale:1.1, life:0.8,
          flight:{type:'wobble', amp:20, freq:8}});
    }
    meleeAoe(p, s.x, s.y, 215, A*44, {kb:200});
    addDemonStack(p);
    skShake(11, 0.06, '#d488ff');
  });
}
/* 5 大鹏镇世：大鹏振翅金翅妖刃倾泻 */
function castDemonPeng(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 360);
  skCastPose(p, 0.8, '大 鹏 镇 世', '#c04aff', 46);
  skCastAura(p, 0.8, '#d488ff', 5);
  const s0 = skSpot(p, tg, 120, 760);
  addEffect('skillSigil', s0.x, s0.y, 1.2, {kind:'demon', r:190, h:50, color:'#c04aff', color2:'#ff5fa2', color3:'#32081f', spin:1.5});
  for(let w=0; w<3; w++) skAt(520+w*490, ()=>{
    const s = skSpot(p, tg, 130, 780);
    for(let k=0;k<10;k++){
      heroShot(p, s.x+(k-5)*36, s.y-300, s.x+(k-5)*22, s.y, A*13, 'demon',
        ['#c04aff','#d488ff','#ff5fa2'], {speed:1120, w:18, hh:22, scale:1.1, life:0.9,
          flight:{type:'wobble', amp:16, freq:9}});
    }
    meleeAoe(p, s.x, s.y, 240, A*48, {kb:240});
    addDemonStack(p);
    skShake(12, 0.06, '#c04aff');
  });
}
/* 6 齐天·妖圣临世：七大圣虚影齐现，消耗妖气叠层爆发（2+6大招） */
function castDemonSaint(){
  const p = currentSkillCaster || G.player; playSound('skillCast');
  const A = skillAtkVal(p), tg = skAim(p, 420);
  const stacks = p.demonStack||0;
  const burstMul = 1 + stacks*0.12;   /* 每层妖气+12%大招伤害 */
  p.demonStack = 0;
  skCastPose(p, 1.0, '妖 圣 临 世', '#b83aff', 56);
  skCastAura(p, 1.0, '#c04aff', 5);
  spawnText(p.x, p.y-180, 140, '妖气解放×'+stacks+'  威力+'+Math.round(stacks*12)+'%', '#ff5fa2', 22);
  addEffect('skillSigil', p.x, p.y, 1.0, {kind:'demon', r:195, h:52, color:'#c04aff', color2:'#ff5fa2', color3:'#32081f', spin:1.6});
  const shocks = [820, 1520, 2260];
  for(let w=0; w<shocks.length; w++) skAt(shocks[w], ()=>{
    const s = skSpot(p, tg, 130, 860);
    for(let k=0;k<6;k++){
      heroShot(p, s.x+rand(-190,190), s.y-280, s.x, s.y, A*24*burstMul, 'demon',
        ['#b83aff','#d488ff','#ff5fa2'], {speed:1200, w:24, hh:26, scale:1.5, life:0.95});
    }
    meleeAoe(p, s.x, s.y, 295, A*58*burstMul, {kb:400, launch:w===2});
    stunFoes(p, s.x, s.y, 275, 0.7, '妖圣', '#c04aff');
    skShake(18, 0.1, '#c04aff');
    G.flash = Math.max(G.flash||0, 0.16); G.hitFlashColor = '#d488ff';
  });
}

/* ===== ★v102 剑士「十连剑气」：普攻连续命中10次 → 化剑消失 → 全屏随机交叉剑气必中 ===== */
const SWORD_QI_NEED = 10;        /* 连续普攻次数 */
const SWORD_QI_DUR  = 0.85;      /* 化剑持续（角色消失+无敌），秒 */
const SWORD_QI_MUL  = 5;         /* 伤害=单次普攻的5倍 */
function triggerSwordQiBarrage(p, basicDmg){
  if(!p || p.dead || p.isPlayer === false) return;
  if(p.swordQiT > 0) return;               /* 化剑期间不重复累计、不重复触发 */
  if(!p.swordQiHits) p.swordQiHits = 0;
  p.swordQiHits++;
  if(p.swordQiHits < SWORD_QI_NEED){
    /* ★v102 普攻图标计数实时刷新（1→10） */
    if(window.refreshSwordQiCounter) window.refreshSwordQiCounter();
    return;
  }
  p.swordQiHits = SWORD_QI_NEED;           /* 化剑期间保持满格，结束后从1重新计 */
  if(window.refreshSwordQiCounter) window.refreshSwordQiCounter();

  const target = getSkillTarget(p, true);
  if(!target || !skAlive(target)) return;  /* 没有可攻击目标则不放空剑气 */

  const ox = p.x, oy = p.y, ol = p.lane;
  p.swordQiT = SWORD_QI_DUR;
  p.swordQiX = ox; p.swordQiY = oy; p.swordQiLane = ol;
  /* 化剑状态已生效，角标切换为「剑气」 */
  if(window.refreshSwordQiCounter) window.refreshSwordQiCounter();
  /* 无敌：覆盖整个化剑期（敌人技能/接触伤害均走 invuln 判定） */
  p.invuln = Math.max(p.invuln||0, SWORD_QI_DUR + 0.05);

  /* ★v102 世界坐标：drawEffects 外层已 translate(-camX)，且屏外剔除按世界坐标判定，
     光线必须存世界坐标，否则在地图右侧会被误剔除或画到屏幕外。 */
  const camX = (G && G.camera) ? G.camera.x : 0;
  const tx = target.x, ty = (target.y||oy) - 110;

  /* ★v103 参考抖音「剑气特效素材」重做：黑底青白月牙弧刃从中心迸射扩散，
     10 条交错剑气，其中 1 条曲线精确穿过目标身体（贝塞尔 t=0.5 落在目标上）。 */
  const lines = [];
  const N = 10;
  const bx = ox + (tx - ox) * 0.35;
  const by = oy + (ty - oy) * 0.35;
  for(let i=0;i<N;i++){
    const core = i === 0;
    const ang = core ? rand(0, Math.PI*2) : (i/N)*Math.PI*2 + rand(-0.35, 0.35);
    const dirx = Math.cos(ang), diry = Math.sin(ang);
    const px = -diry, py = dirx;                 /* 弧的垂直方向 */
    const L = core ? rand(880, 1120) : rand(520, 900);
    const off = core ? rand(70, 125) : rand(-180, 180);
    const baseX = core ? tx : bx, baseY = core ? ty : by;
    const x0 = baseX - dirx*L*0.5 + px*off;
    const y0 = baseY - diry*L*0.5 + py*off;
    const x1 = baseX + dirx*L*0.5 + px*off;
    const y1 = baseY + diry*L*0.5 + py*off;
    /* 控制点反偏 off：二次贝塞尔 t=0.5 恰为 (P0+2C+P1)/4 = base（必中） */
    const cx = baseX - px*off, cy = baseY - py*off;
    lines.push({ x0, y0, x1, y1, cx, cy,
                 w: core ? 56 : rand(30, 54),
                 white: (i % 3 === 1),
                 delay: (i % 5) * 0.035,
                 core });
  }
  addEffect('swordQiBarrage', bx, by, SWORD_QI_DUR,
    { lines, tx, ty, camX, mul:SWORD_QI_MUL, burstX:bx, burstY:by });

  /* 伤害结算：化剑中段（0.3秒）落地，只结算一次，固定必中，普攻通道不吃技能预算池 */
  skAt(300, ()=>{
    if(!G || gameState !== 'playing') return;
    if(!skAlive(target)) return;
    const dmg = Math.round(basicDmg * SWORD_QI_MUL);
    spawnText(target.x, target.y - 60, '十连剑气', '#9fe6ff', 22);
    if(target.isPlayer && G.isPvp){
      damagePvpPlayer(target, dmg, p, {basic:true, kb:120, forceCrit:false});
    } else {
      damageEnemy(target, dmg, p, {basic:true, kb:120});
    }
    G.shake = Math.max(G.shake||0, 16);
    G.flash = Math.max(G.flash||0, 0.22); G.hitFlashColor = '#9fe6ff';
    addEffect('hitRing', target.x, target.y-20, 0.45, {color:'#9fe6ff', r:130});
  });
  /* 结束：角色回到消失位置（位置本就没动，这里显式归位并清计时） */
  skAt(Math.round(SWORD_QI_DUR*1000)+40, ()=>{
    if(!p || p.dead) return;
    p.x = p.swordQiX != null ? p.swordQiX : p.x;
    p.y = p.swordQiY != null ? p.swordQiY : p.y;
    if(p.swordQiLane != null) p.lane = p.swordQiLane;
    p.swordQiT = 0;
    p.swordQiHits = 1;                     /* ★v102 化剑结束后从 1 重新计算 */
    if(window.refreshSwordQiCounter) window.refreshSwordQiCounter();
  });
  spawnText(p.x, p.y - 130, 90, '十连剑气·化剑', '#9fe6ff', 24);
  skShake(10, 0.08, '#9fe6ff');
}

/* ===================== ★★v104 22职业「普攻连击·特色终结」 =====================
   设计原则：连击只统计角色真实打出的那一击（tryPlayerAttack 已按 BASIC_ATK_GAP 限速，
   狂点只会排队不会加快），所以「谁按得快谁厉害」不成立——快职业按职业节奏也快，
   但倍率低；慢职业攒得久，倍率高。剑士十连剑气 / 炸弹专家引爆保持专属不在此表。
   st = 特色状态：root定身 / hurt硬直 / weaken降攻 / vuln易伤 / dot持续伤害 /
        slow缓速 / blind致盲 / silence禁技 / chaos混乱 / lane吹换轨 / self自身增益
   ★★v119 元素放大：新增 slow 字段=该职业连击附带的常驻减速系数(越小越慢)，
        elem=元素标签(ice/fire/thunder/poison/wind/earth/shadow)，让各职业属性特色有存在感。 */
/* ==================== ★★★ v177 三职业特色：百草药囊·药性相生 / 尸王血爪·不死尸变 / 青锋剑·剑气被动 ==================== */

/* ---------- 一、百草药囊：场地化学反应 ----------
   技能在地面留下药材场：毒浆 poison / 药雾 mist / 藤蔓 vine / 药露 dew / 灼地 scorch；
   不同药材落在一起触发反应：
     毒浆 + 火  → 爆燃毒云（大范围伤害 + 残留余烬毒云）
     藤蔓 + 火  → 烧成灰烬 + 大片灼地
     藤蔓 + 毒  → 毒藤蔓延（向两侧长出毒藤，缠住并伤害）
     药露 + 藤  → 回血花（绽放并治疗施法者）
   火来自 3 技能「七毒噬骨」的毒火与 6 技能「神农百草」的归毒之火。 */
const HERB_FIELD_MAX = 12;
function herbAtk(owner){
  const w = WEAPONS[owner && owner.weaponIdx];
  return (owner && owner.atk ? owner.atk : 20) * (w ? w.atkMul : 1);
}
function herbFieldList(){ if(!G.herbFields) G.herbFields = []; return G.herbFields; }
function herbFoes(owner){
  const out = [];
  if(!G || !owner) return out;
  if(G.isPvp){ const t = (owner === G.player) ? G.player2 : G.player; if(t && !t.dead) out.push(t); }
  else { for(const e of G.enemies) if(e.alive) out.push(e); }
  return out;
}
function herbHit(owner, x, y, R, dmg, opt){
  opt = opt || {};
  if(!G || !owner) return;
  for(const t of herbFoes(owner)){
    const dx = t.x - x, dy = (t.y - y) * 2.2;
    if(dx*dx + dy*dy > (R + 30) * (R + 30)) continue;
    if(G.isPvp){
      damagePvpPlayer(t, dmg, owner, Object.assign({ kb: 0, noInvuln: true }, opt));
    } else if(t.alive){
      damageEnemy(t, Math.round(dmg), owner, Object.assign({ kb: 0 }, opt));
    }
  }
}
function herbRemoveField(f){
  const list = herbFieldList();
  const i = list.indexOf(f);
  if(i >= 0) list.splice(i, 1);
}
function herbAddField(owner, kind, x, y, r, dur){
  const list = herbFieldList();
  const now = G.t || 0;
  const f = { kind, x: clamp(x, WORLD_L + 30, WORLD_R - 30), y, r, until: now + dur, owner, tick: 0.25, phase: rand(0, TAU), born: now };
  list.push(f);
  while(list.length > HERB_FIELD_MAX) list.shift();
  return f;
}
/* 毒浆遇火：爆燃毒云 */
function herbBlastCloud(owner, f){
  herbRemoveField(f);
  const A = herbAtk(owner);
  addEffect('explosion', f.x, f.y, 0.7, {color:'#ff8a3a', r:190});
  addEffect('emberBurst', f.x, f.y - 24, 0.75, {color:'#ffb04a', r:260, n:22, rot:rand(0, TAU)});
  addEffect('poisonCloud', f.x, f.y, 1.3, {color:'#9be86a', r:150});
  addEffect('shockWave', f.x, f.y + 2, 0.6, {facing:(owner && owner.facing) || 1, r:250, color:'#ffb86a'});
  spawnText(f.x, f.y - 110, 180, '爆燃毒云', '#ffb04a', 24);
  herbHit(owner, f.x, f.y, 200, A * 42, {kb:200});
  addEffect('hitRing', f.x, f.y, 0.5, {color:'#ffb86a', r:120});
  herbAddField(owner, 'ember', f.x, f.y, 150, 4.5);
  spawnParticles(f.x, f.y - 30, 18, {color:'#ffb04a', spMin:120, spMax:420, lifeMin:0.3, lifeMax:0.7, sizeMin:3, sizeMax:7, grav:240});
  if(G){ G.shake = Math.max(G.shake || 0, 15); G.flash = Math.max(G.flash || 0, 0.16); G.hitFlashColor = '#ffb04a'; }
}
/* 藤蔓遇火：烧成灰烬并留下大片灼地 */
function herbBurnVine(owner, f){
  herbRemoveField(f);
  const A = herbAtk(owner);
  addEffect('emberBurst', f.x, f.y - 20, 0.8, {color:'#ff8a3a', r:240, n:20, rot:rand(0, TAU)});
  addEffect('poisonCloud', f.x, f.y, 1.2, {color:'#ff9a3e', r:140});
  addEffect('groundCrack', f.x, f.y, 1.2, {angle:rand(0, TAU), color:'#ffcf8a'});
  spawnText(f.x, f.y - 110, 180, '灰烬灼地', '#ff8a3a', 24);
  herbHit(owner, f.x, f.y, f.r + 50, A * 26, {kb:120});
  herbAddField(owner, 'scorch', f.x, f.y, f.r + 60, 7.5);
  spawnParticles(f.x, f.y - 30, 16, {color:'#ff7a2a', spMin:80, spMax:300, lifeMin:0.4, lifeMax:0.9, sizeMin:3, sizeMax:6, grav:-80});
  if(G) G.shake = Math.max(G.shake || 0, 10);
}
/* 藤蔓遇毒：毒藤蔓延，向两侧长出新的毒藤并缠住敌人 */
function herbSpreadVine(owner, f){
  const A = herbAtk(owner);
  const now = G.t || 0;
  const list = herbFieldList();
  spawnText(f.x, f.y - 108, 170, '毒藤蔓延', '#b6ff5a', 22);
  addEffect('hitRing', f.x, f.y, 0.4, {color:'#b6ff5a', r:90});
  list.push({ kind:'vine', x: clamp(f.x, WORLD_L + 30, WORLD_R - 30), y: f.y, r: Math.min(140, f.r + 18), until: now + 6, owner, tick: 0.3, phase: rand(0, TAU), born: now });
  for(let s = -1; s <= 1; s += 2){
    const nx = clamp(f.x + s * rand(110, 160), WORLD_L + 40, WORLD_R - 40);
    if(list.some(o => o.kind === 'vine' && Math.abs(o.x - nx) < 70)) continue;
    list.push({ kind:'vine', x: nx, y: f.y, r: 78, until: now + 5.5, owner, tick: 0.35, phase: rand(0, TAU), born: now });
    addEffect('vine', nx, f.y + 4, 0.8, {color:'#7ed957', color2:'#b388ff', h:100, n:3});
    spawnParticles(nx, f.y - 10, 6, {color:'#b388ff', angle:-Math.PI/2, spread:1.1, spMin:60, spMax:200, lifeMin:0.3, lifeMax:0.6, sizeMin:2, sizeMax:5, grav:200});
  }
  while(list.length > HERB_FIELD_MAX) list.shift();
  herbHit(owner, f.x, f.y, f.r + 55, A * 18, {kb:60});
  for(const t of herbFoes(owner)){
    const dx = t.x - f.x, dy = (t.y - f.y) * 2.2;
    if(dx*dx + dy*dy < (f.r + 60) * (f.r + 60)) t.rootT = Math.max(t.rootT || 0, abnDur(0.9));
  }
  spawnParticles(f.x, f.y - 20, 14, {color:'#b6ff5a', spMin:80, spMax:260, lifeMin:0.3, lifeMax:0.7, sizeMin:2, sizeMax:6, grav:160});
}
/* 药露遇藤：开出回血花，治疗施法者 */
function herbHealBloom(owner, f){
  herbRemoveField(f);
  const A = herbAtk(owner);
  const amount = (owner.maxHp || 1000) * 0.05 + A * 6;
  const healed = pvpHeal(owner, amount);
  addEffect('lotusBurst', f.x, f.y - 10, 1.2, {colors:['#ffd6e8','#7ed957','#fff6c8','#ff9ec4','#d8ff9a'], r:170, rotateSpeed:2.0});
  addEffect('hitRing', f.x, f.y, 0.5, {color:'#ffb8d8', r:90});
  addEffect('dharmaWheel', f.x, f.y, 1.1, {color:'#ffd6e8', r:130});
  spawnText(f.x, f.y - 112, 175, '回血花', '#ff9ec4', 22);
  if(healed > 0) spawnText(owner.x, owner.y, 190, '+' + Math.round(healed), '#7ed957', 28);
  spawnParticles(f.x, f.y - 40, 12, {color:'#ffb8d8', angle:-Math.PI/2, spread:1.2, spMin:40, spMax:160, lifeMin:0.4, lifeMax:0.9, sizeMin:2, sizeMax:5, grav:-90});
}
/* 技能落地投药：先与范围内既有药材反应，再留下自己的药材。
   kind: poison(毒浆) / mist(药雾) / vine(藤蔓) / dew(药露) / fire(毒火·只触发反应并留灼地) */
function herbDeposit(owner, kind, x, y, r, dur, idx){
  if(!G || !owner) return;
  if(G.isPvp && G.skillSeal) return;
  x = clamp(x, WORLD_L + 30, WORLD_R - 30);
  const list = herbFieldList();
  const near = (f) => Math.abs(f.x - x) <= (r * 0.9 + f.r * 0.6) && Math.abs(f.y - y) <= 78;
  if(kind === 'fire'){
    let reacted = false;
    for(let i = list.length - 1; i >= 0; i--){
      const f = list[i];
      if(!near(f)) continue;
      if(f.kind === 'poison' || f.kind === 'ember'){ herbBlastCloud(owner, f); reacted = true; }
      else if(f.kind === 'vine'){ herbBurnVine(owner, f); reacted = true; }
    }
    if(!reacted) herbAddField(owner, 'scorch', x, y, Math.max(80, r * 0.8), Math.max(4, dur * 0.75));
    return;
  }
  if(kind === 'poison' || kind === 'mist'){
    for(let i = list.length - 1; i >= 0; i--){
      const f = list[i];
      if(f.kind !== 'vine' || !near(f)) continue;
      herbSpreadVine(owner, f);
    }
  } else if(kind === 'vine'){
    for(let i = list.length - 1; i >= 0; i--){
      const f = list[i];
      if(f.kind !== 'dew' || !near(f)) continue;
      herbHealBloom(owner, f);
    }
  }
  herbAddField(owner, kind, x, y, r, dur);
}
function updateHerbFields(dt){
  if(!G) return;
  if(G.isPvp && G.skillSeal){ if(G.herbFields) G.herbFields.length = 0; return; }
  const list = G.herbFields;
  if(!list || !list.length) return;
  const now = G.t || 0;
  for(let i = list.length - 1; i >= 0; i--){
    const f = list[i];
    if(!f.owner || f.owner.dead || now >= f.until){ list.splice(i, 1); continue; }
    if(f.kind === 'dew') continue;   /* 药露只参与反应，不做周期伤害 */
    f.tick = (f.tick === undefined ? 0.25 : f.tick) - dt;
    if(f.tick > 0) continue;
    f.tick = (f.kind === 'vine') ? 0.95 : 0.72;
    const A = herbAtk(f.owner);
    for(const t of herbFoes(f.owner)){
      if((t.stealthT || 0) > 0) continue;
      const dx = t.x - f.x, dy = (t.y - f.y) * 2.2;
      if(dx*dx + dy*dy > (f.r + 20) * (f.r + 20)) continue;
      if(G.isPvp){
        const mul = (f.kind === 'scorch' || f.kind === 'ember') ? 0.5 : 0.35;
        damagePvpPlayer(t, Math.max(2, Math.round(A * mul)), f.owner, {kb:0, basic:true, noInvuln:true});
      } else if(t.alive){
        const mul = (f.kind === 'scorch' || f.kind === 'ember') ? 1.6 : 1.0;
        damageEnemy(t, Math.max(4, Math.round(A * mul)), f.owner, {kb:0});
      }
      if(f.kind === 'vine') t.rootT = Math.max(t.rootT || 0, abnDur(0.45));
    }
    /* 少量飘散粒子，强化场地存在感 */
    if(f.kind === 'scorch' && Math.random() < 0.6){
      spawnParticles(f.x + rand(-f.r*0.7, f.r*0.7), f.y - rand(0, 12), 1, {color:'#ff8a3a', angle:-Math.PI/2, spread:0.6, spMin:20, spMax:70, lifeMin:0.3, lifeMax:0.7, sizeMin:2, sizeMax:4, grav:-60});
    } else if((f.kind === 'poison' || f.kind === 'ember') && Math.random() < 0.5){
      spawnParticles(f.x + rand(-f.r*0.6, f.r*0.6), f.y - rand(0, 10), 1, {color: f.kind === 'ember' ? '#ffb04a' : '#b6ff8a', angle:-Math.PI/2, spread:0.6, spMin:15, spMax:55, lifeMin:0.3, lifeMax:0.7, sizeMin:2, sizeMax:4, grav:-50});
    }
  }
}

/* ---------- 二、尸王血爪：不死尸变（每条命仅触发一次的濒死二段） ----------
   第一次血量归零时原地复活：恢复最大生命 20%，瞬间吸取对方最大生命 5%，攻击力永久 +20%。 */
/* ★v179 不死尸变改为三段演出：先倒地 → 愤怒怒吼 → 站起来，起身时才结算复活与增益 */
const JIANGSHI_DOWN_DUR = 1.0;    /* 倒地动画时长 */
const JIANGSHI_ROAR_DUR = 1.1;    /* 怒吼时长 */
const JIANGSHI_RISE_DUR = 0.45;   /* 起身时长 */
function jiangshiReviveTotal(){ return JIANGSHI_DOWN_DUR + JIANGSHI_ROAR_DUR + JIANGSHI_RISE_DUR; }
function jiangshiTryRevive(p){
  if(!G || !p) return false;
  const w = WEAPONS[p.weaponIdx];
  if(!w || w.id !== 'jiangshi') return false;
  if((p.jiangshiReviveStage || 0) > 0) return true;   /* 演出进行中：拦截后续死亡判定 */
  if(p.jiangshiRevived) return false;
  if(G.isPvp && G.skillSeal) return false;
  p.jiangshiRevived = true;
  p.jiangshiReviveStage = 1;             /* 1=倒地 2=怒吼 3=起身 */
  p.jiangshiReviveT = JIANGSHI_DOWN_DUR;
  p.hp = 0;
  p.dead = false;
  const total = jiangshiReviveTotal();
  p.invuln = Math.max(p.invuln || 0, total + 0.6);
  p.rootT = Math.max(p.rootT || 0, total);
  p.rootColor = '#ff3b4e';
  p.action = null; p.attackBuffer = 0; p.kx = 0; p.dodgeT = 0; p.jumpT = 0; p.h = 0; p.vy = 0; p.launchT = 0;
  /* 倒地撞击：地面血渍 + 尘土 + 震地 */
  addEffect('hitRing', p.x, p.y, 0.5, {color:'#8b1a2b', r:80});
  addEffect('bloodStain', p.x, p.y, 2.6, {size:22});
  spawnParticles(p.x, p.y, 16, {color:'#7a655c', angle:-Math.PI/2, spread:1.5, spMin:40, spMax:190, lifeMin:0.3, lifeMax:0.7, sizeMin:2, sizeMax:5, grav:420});
  spawnText(p.x, p.y, 170, '倒 地', '#ff6a6a', 24);
  if(G) G.shake = Math.max(G.shake || 0, 8);
  return true;
}
/* 愤怒的吼声：雷声低吼 + 红色声浪 + 冲击波 + 怒吼文字 */
function jiangshiRoarFx(p){
  playSound('thunder');
  spawnText(p.x, p.y, 270, '吼 —— ！！', '#ff3b4e', 46);
  addEffect('explosion', p.x, p.y, 0.6, {color:'#c8324a', r:150});
  addEffect('shockWave', p.x, p.y + 2, 0.7, {facing:p.facing || 1, r:260, color:'#ff3b4e'});
  addEffect('shockWave', p.x, p.y + 2, 0.9, {facing:-(p.facing || 1), r:330, color:'#8b1a2b'});
  addEffect('emberBurst', p.x, p.y - 30, 0.8, {color:'#ff4a5a', r:240, n:24, rot:rand(0, TAU)});
  addEffect('hitRing', p.x, p.y, 0.6, {color:'#ff6a6a', r:110});
  for(let k = 0; k < 18; k++){
    const a = k / 18 * TAU;
    spawnParticles(p.x, p.y - 50, 1, {color: k % 2 ? '#ff4a5a' : '#8b1a2b', angle:a, spread:0.35, spMin:120, spMax:340, lifeMin:0.35, lifeMax:0.75, sizeMin:2, sizeMax:6, grav:60});
  }
  if(G){ G.shake = Math.max(G.shake || 0, 20); G.flash = Math.max(G.flash || 0, 0.22); G.hitFlashColor = '#ff3b4e'; }
}
/* 站起来的瞬间结算：回 20% 最大生命、吸对方 5% 最大生命、攻击 +20%、移速 +30% */
function jiangshiApplyReviveBonus(p){
  p.jiangshiRage = true;
  p.dead = false;
  p.hp = Math.max(1, Math.round((p.maxHp || 1000) * 0.20));
  /* ★v202 就在「站起来并恢复 20% 生命」这一刻解锁练习模式 30% 吸血 */
  p.jiangshiLifestealUnlocked = true;
  p.hitFlash = 0.12;
  p.atk = Math.round((p.atk || 10) * 1.2);
  p.moveSpeed = Math.round((p.moveSpeed || 300) * 1.3);
  p.invuln = Math.max(p.invuln || 0, 1.2);
  /* 选择吸取对象：练习模式为对方玩家；刷图为最近的存活敌人 */
  let foe = null;
  if(G.isPvp){
    foe = (p === G.player) ? G.player2 : G.player;
  } else {
    let bd = Infinity;
    for(const e of G.enemies){
      if(!e.alive) continue;
      const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y) * 0.6;
      if(d < bd){ bd = d; foe = e; }
    }
  }
  if(foe && !foe.dead && (G.isPvp || foe.alive)){
    const drain = Math.max(1, Math.round((foe.maxHp || 0) * 0.05));
    if(G.isPvp){
      damagePvpPlayer(foe, drain, p, {kb:0, basic:true, noBoost:true, noInvuln:true, noLifesteal:true});
    } else {
      damageEnemy(foe, drain, p, {kb:0});
    }
    spawnText(foe.x, foe.y, 185, '汲取生命 -' + drain, '#ff4a5a', 22);
    addEffect('hitRing', foe.x, foe.y, 0.4, {color:'#ff4a5a', r:90});
    spawnParticles(foe.x, foe.y - 50, 12, {color:'#c8324a', spMin:60, spMax:220, lifeMin:0.3, lifeMax:0.7, sizeMin:2, sizeMax:5, grav:-40});
  }
  spawnText(p.x, p.y, 225, '不 死 尸 变', '#ff3b4e', 36);
  spawnText(p.x, p.y, 180, '攻 +20% · 移速 +30%', '#ffd166', 24);
  addEffect('explosion', p.x, p.y, 0.7, {color:'#c8324a', r:170});
  addEffect('shockWave', p.x, p.y + 2, 0.7, {facing:p.facing || 1, r:260, color:'#8b1a2b'});
  addEffect('emberBurst', p.x, p.y - 30, 0.8, {color:'#ff4a5a', r:230, n:22, rot:rand(0, TAU)});
  addEffect('poisonCloud', p.x, p.y, 1.2, {color:'#8b1a2b', r:140});
  spawnParticles(p.x, p.y - 50, 22, {color:'#c8324a', spMin:100, spMax:360, lifeMin:0.35, lifeMax:0.8, sizeMin:2, sizeMax:6, grav:200, isBlood:true});
  if(G){ G.shake = Math.max(G.shake || 0, 16); G.flash = Math.max(G.flash || 0, 0.2); G.hitFlashColor = '#ff3b4e'; }
}
function updateJiangshiRevive(dt){
  if(!G) return;
  if(G.isPvp && G.skillSeal) return;
  const ents = [G.player];
  if(G.isPvp && G.player2) ents.push(G.player2);
  for(const p of ents){
    if(!p) continue;
    const stage = p.jiangshiReviveStage || 0;
    if(!stage) continue;
    /* 演出期间全程锁操作、免打断 */
    const leftAll = (p.jiangshiReviveT || 0) +
      ((stage === 1) ? (JIANGSHI_ROAR_DUR + JIANGSHI_RISE_DUR) : ((stage === 2) ? JIANGSHI_RISE_DUR : 0));
    p.rootT = Math.max(p.rootT || 0, leftAll + 0.05);
    p.invuln = Math.max(p.invuln || 0, leftAll + 0.1);
    p.action = null; p.attackBuffer = 0; p.kx = 0;
    p.jiangshiReviveT -= dt;
    if(p.jiangshiReviveT > 0) continue;
    if(stage === 1){
      /* 倒地结束 → 发出愤怒的吼声 */
      p.jiangshiReviveStage = 2;
      p.jiangshiReviveT = JIANGSHI_ROAR_DUR;
      jiangshiRoarFx(p);
    } else if(stage === 2){
      /* 怒吼结束 → 站起来并结算复活增益 */
      p.jiangshiReviveStage = 3;
      p.jiangshiReviveT = JIANGSHI_RISE_DUR;
      jiangshiApplyReviveBonus(p);
    } else {
      p.jiangshiReviveStage = 0;
      p.jiangshiReviveT = 0;
      p.rootT = 0;
      p.invuln = Math.max(p.invuln || 0, 0.6);
    }
  }
}

/* ---------- 三、青锋剑：剑气被动 ----------
   每隔数秒，从剑士身侧主动飞出一柄手中剑模型的虚影，划出一道优雅大弧斩向敌人，造成少量伤害。 */
const SWORD_QI_INTERVAL = 3.4;
const SWORD_QI_LIFE = 0.95;
function swordQiFoes(owner){
  const out = [];
  if(!G || !owner) return out;
  if(G.isPvp){ const t = (owner === G.player) ? G.player2 : G.player; if(t && !t.dead) out.push(t); }
  else { for(const e of G.enemies) if(e.alive) out.push(e); }
  return out;
}
function swordQiPos(q, t){
  const tx = q.tg ? (q.tg.x + (q.ox || 0)) : q.fx;
  const ty = q.tg ? (q.tg.y - 56 + (q.oy || 0)) : q.fy;
  const u = 1 - t;
  /* ★v180 三次贝塞尔 S 形大弧：先向外侧甩开上扬，再回旋俯冲扎向目标 */
  const b0 = u*u*u, b1 = 3*u*u*t, b2 = 3*u*t*t, b3 = t*t*t;
  const x = b0*q.x0 + b1*q.x1 + b2*q.x2 + b3*tx;
  const y = b0*q.y0 + b1*q.y1 + b2*q.y2 + b3*ty;
  const dx = 3*u*u*(q.x1 - q.x0) + 6*u*t*(q.x2 - q.x1) + 3*t*t*(tx - q.x2);
  const dy = 3*u*u*(q.y1 - q.y0) + 6*u*t*(q.y2 - q.y1) + 3*t*t*(ty - q.y2);
  /* 飞行中带一丝优雅的剑身摆动（越接近目标越收直，便于最后凌厉地扎入） */
  const wob = Math.sin(t * Math.PI * 2 + (q.phase || 0)) * 0.12 * (1 - t * 0.6);
  return { x, y, rot: Math.atan2(dy, dx) + wob };
}
/* ★v178 一次齐射 12 把剑气，12 把合计伤害 = 原单把伤害的 2 倍（每把约为原单把的 1/6） */
const SWORD_QI_COUNT = 12;
const SWORD_QI_TOTAL_MUL = 2;
function swordQiLaunch(owner){
  if(!G || !owner || owner.dead) return;
  if(G.isPvp && G.skillSeal) return;
  const foes = swordQiFoes(owner);
  if(!foes.length) return;
  let tg = foes[0], bd = Infinity;
  for(const f of foes){ const d = Math.abs(f.x - owner.x) + Math.abs(f.y - owner.y) * 0.6; if(d < bd){ bd = d; tg = f; } }
  if(!G.swordQi) G.swordQi = [];
  while(G.swordQi.length >= 40) G.swordQi.shift();
  const face = (tg.x >= owner.x) ? 1 : -1;
  const A = herbAtk(owner);
  /* 旧版单把伤害，总伤害取其 2 倍后按整数分摊到 12 把（余数分给前几把，确保合计精确=2倍） */
  let total;
  let pvpNoBoost = false;
  if(G.isPvp){
    const oldRaw = Math.max(4, Math.round(A * 0.6));
    total = Math.round(oldRaw * PVP_DAMAGE_BOOST * SWORD_QI_TOTAL_MUL);
    pvpNoBoost = true;
  } else {
    const oldRaw = Math.max(8, Math.round(A * 1.4));
    total = oldRaw * SWORD_QI_TOTAL_MUL;
  }
  const baseDmg = Math.floor(total / SWORD_QI_COUNT);
  const rem = total - baseDmg * SWORD_QI_COUNT;
  /* 起手整体旋转角：让 12 把剑像剑轮一样依次绽放，而不是同一平面摊开 */
  const spinBase = (face > 0 ? -0.35 : Math.PI + 0.35) + rand(-0.12, 0.12);
  for(let i = 0; i < SWORD_QI_COUNT; i++){
    const ang = (i / SWORD_QI_COUNT) * TAU;
    /* 从剑士周身一圈飞出 */
    const sx = owner.x + Math.cos(ang) * 38;
    const sy = owner.y - 66 + Math.sin(ang) * 32;
    /* 每把剑从目标四周不同方位汇入：形成向心花瓣式合围 */
    const phi = spinBase + ang;
    const rIn = rand(16, 60);
    const txOff = Math.cos(phi) * rIn;
    const tyOff = Math.sin(phi) * rIn * 0.55;
    const tx = tg.x + txOff, ty = tg.y - 56 + tyOff;
    /* ★v180 圆弧形大弧：把起止弦向量分别朝同侧旋转 θ 作为两端控制手柄 →
       每把剑都划出一道饱满的弯月弧线，末段顺势斜着扎入目标（θ 交替 ± 形成剑轮花瓣） */
    const ddx = tx - sx, ddy = ty - sy;
    /* 全部向上鼓出（屏幕 y 向下，按目标方向取反号）：偶数把走低平弯月、奇数把走高扬大弧，
       剑群从上方不同陡度斜刺入体，不会出现往地下钻的弧线 */
    const mag = (i % 2 === 0) ? rand(0.50, 0.64) : rand(0.92, 1.15);
    const bend = -Math.sign(ddx || 1) * mag;
    const cs = Math.cos(bend), sn = Math.sin(bend);
    /* 两端手柄朝相反方向旋转：整条曲线向同一侧鼓出成饱满弯月弧 */
    const rx1 = (ddx * cs - ddy * sn) / 3, ry1 = (ddx * sn + ddy * cs) / 3;
    const rx2 = (ddx * cs + ddy * sn) / 3, ry2 = (-ddx * sn + ddy * cs) / 3;
    const x1 = sx + rx1, y1 = sy + ry1 - rand(25, 70);
    const x2 = tx - rx2, y2 = ty - ry2 - rand(15, 45);
    G.swordQi.push({ owner, tg, ox:txOff, oy:tyOff,
      x0:sx, y0:sy, x1, y1, x2, y2, fx:tx, fy:ty,
      t:0, delay:i * 0.03, life:SWORD_QI_LIFE + rand(-0.08, 0.12),
      x:sx, y:sy, rot:(face > 0 ? -0.7 : Math.PI + 0.7), trail:[],
      phase:rand(0, TAU), col:(i % 3 === 0 ? '#d6f6ff' : (i % 3 === 1 ? '#9fe6ff' : '#7fd8ff')),
      dmg: baseDmg + (i < rem ? 1 : 0), pvpNoBoost, idx:i, phi });
  }
  playSound('swordSwing');
  addEffect('hitRing', owner.x, owner.y - 30, 0.3, {color:'#9fe6ff', r:56});
  addEffect('hitRing', owner.x, owner.y - 30, 0.45, {color:'#d6f6ff', r:26});
  spawnParticles(owner.x, owner.y - 60, 10, {color:'#bff0ff', angle:rand(0, TAU), spread:2.4, spMin:40, spMax:160, lifeMin:0.2, lifeMax:0.45, sizeMin:1.5, sizeMax:3.5, grav:0});
}
function updateSwordQiPassive(dt){
  if(!G) return;
  if(G.isPvp && G.skillSeal){ if(G.swordQi) G.swordQi.length = 0; if(G.swordQiHits) G.swordQiHits.length = 0; return; }
  const playing = (typeof gameState === 'undefined') || gameState === 'playing';
  const owners = [];
  if(G.player && !G.player.dead) owners.push(G.player);
  if(G.isPvp && G.player2 && !G.player2.dead) owners.push(G.player2);
  for(const p of owners){
    const w = WEAPONS[p.weaponIdx];
    if(!w || w.id !== 'sword') continue;
    if(p.swordQiCd === undefined) p.swordQiCd = 1.6;
    p.swordQiCd -= dt;
    if(p.swordQiCd <= 0){
      p.swordQiCd = SWORD_QI_INTERVAL;
      if(playing) swordQiLaunch(p);
    }
  }
  /* ★v180 命中瞬间的斜刺爆闪（沿攻角方向拉出凌厉剑芒） */
  if(G.swordQiHits && G.swordQiHits.length){
    for(let i = G.swordQiHits.length - 1; i >= 0; i--){
      const hb = G.swordQiHits[i];
      hb.t += dt;
      if(hb.t >= hb.life) G.swordQiHits.splice(i, 1);
    }
  }
  const list = G.swordQi;
  if(!list || !list.length) return;
  for(let i = list.length - 1; i >= 0; i--){
    const q = list[i];
    if(!q.owner || q.owner.dead){ list.splice(i, 1); continue; }
    if(q.delay > 0){ q.delay -= dt; continue; }
    if(q.tg && q.tg.dead){ q.fx = q.tg.x + (q.ox || 0); q.fy = q.tg.y - 56 + (q.oy || 0); q.tg = null; }
    q.t += dt / (q.life || 1);
    const t = Math.min(1, q.t);
    const pos = swordQiPos(q, t);
    q.x = pos.x; q.y = pos.y; q.rot = pos.rot;
    q.trail.push({x:pos.x, y:pos.y, rot:pos.rot});
    if(q.trail.length > 9) q.trail.shift();
    if(q.t >= 1){
      const tg = q.tg;
      if(tg && !tg.dead && (tg.stealthT || 0) <= 0){
        if(G.isPvp){
          damagePvpPlayer(tg, q.dmg, q.owner, {kb:40, basic:true, noBoost:!!q.pvpNoBoost, noInvuln:true});
        } else if(tg.alive){
          damageEnemy(tg, q.dmg, q.owner, {kb:40});
        }
        /* 记录命中爆闪：沿剑的攻角方向刺入 */
        if(!G.swordQiHits) G.swordQiHits = [];
        if(G.swordQiHits.length > 24) G.swordQiHits.shift();
        G.swordQiHits.push({x:pos.x, y:pos.y, rot:q.rot, t:0, life:0.34, col:q.col || '#9fe6ff', big:(q.idx || 0) % 4 === 0});
        if((q.idx || 0) % 3 === 0){
          addEffect('slashArc', pos.x, pos.y, 0.22, {color:q.col || '#9fe6ff', facing:(tg.x >= q.owner.x ? 1 : -1), r:46});
        }
        spawnParticles(pos.x, pos.y, 5, {color:q.col || '#bff0ff', angle:q.rot, spread:0.5, spMin:80, spMax:240, lifeMin:0.18, lifeMax:0.42, sizeMin:1.5, sizeMax:3.5, grav:200});
      }
      list.splice(i, 1);
      continue;
    }
    if(Math.random() < 0.5){
      spawnParticles(q.x, q.y, 1, {color:q.col || '#a8e4ff', spMin:10, spMax:50, lifeMin:0.15, lifeMax:0.35, sizeMin:1.2, sizeMax:2.6, grav:-20});
    }
  }
}

const BASIC_COMBO_CFG = {
  /* —— 近战：高倍率 + 强状态 —— */
  blade:      {need:10, mul:3.5, name:'血怒连斩', st:'dot',    stName:'流血',     stDur:5,   stVal:0.018, elem:'blood', color:'#ff3355', shape:'blade'},
  spear:      {need:11, mul:4.0, name:'百枪钉地', st:'root',   stName:'钉地',     stDur:3,   color:'#ffd96a', shape:'spear'},
  fist:       {need:12, mul:3.2, name:'八极震脉', st:'hurt',   stName:'经脉震伤', stDur:1.2, color:'#ffcc33', shape:'fist'},
  axe:        {need:9,  mul:5.0, name:'裂地重劈', st:'hurt',   stName:'重劈硬直', stDur:1.2, color:'#ffb04a', shape:'axe'},
  shadow:     {need:10, mul:4.0, name:'影袭背刺', st:'blind',  stName:'致盲',     stDur:5,   color:'#ff5fa2', shape:'shadow'},
  beast:      {need:10, mul:3.0, name:'兽魂合击', st:'hurt',   stName:'兽魂震慑', stDur:1.2, color:'#ffb04a', shape:'paw'},
  monkey:     {need:11, mul:3.0, name:'金钟反震', st:'self',   stName:'金钟震伤', stDur:5,   stVal:0.30, color:'#ffcf5a', shape:'bell'},
  poet:       {need:12, mul:3.5, name:'醉剑十步', st:'self',   stName:'剑痕流血', stDur:5,   stVal:0.20, color:'#7fffd4', shape:'fan'},
  earth:      {need:11, mul:3.0, name:'地脉囚笼', st:'root',   stName:'岩缚',     stDur:3,   color:'#c9a227', shape:'rock'},
  jiangshi:   {need:10, mul:3.5, name:'尸毒噬血', st:'weaken', stName:'尸毒蚀体', stDur:5,   stVal:0.75, heal:0.10, color:'#c8324a', shape:'blood'},
  demon:      {need:9,  mul:4.0, name:'妖相撕裂', st:'dot',    stName:'妖气侵蚀', stDur:5,   stVal:0.020, stack:true, elem:'blood', color:'#c04aff', shape:'demon'},
  /* —— 远程：低倍率 + 软控制 —— */
  herb:       {need:14, mul:2.0, name:'百草缠藤', st:'bind',   stName:'草木束缚', stDur:3,   stVal:0.014, slow:0.85, slowDur:6, elem:'poison', color:'#7ed957', shape:'vine'},
  talisman:   {need:13, mul:2.2, name:'镇魂符',   st:'silence',stName:'镇魂禁技', stDur:2,   color:'#ffe066', shape:'talisman'},
  cauldron:   {need:14, mul:2.3, name:'丹火焚身', st:'dot',    stName:'丹火灼烧', stDur:5,   stVal:0.016, elem:'fire', color:'#ff7a4a', shape:'cauldron'},
  zither:     {need:14, mul:1.8, name:'乱心音',   st:'chaos',  stName:'乱心',     stDur:8,   color:'#b388ff', shape:'strings'},
  frost:      {need:13, mul:2.0, name:'冰封三尺', st:'freeze', stName:'冰封',     stDur:3,   slow:0.70, slowDur:6, rootDur:3, elem:'ice', color:'#8fd6ff', shape:'ice'},
  strategist: {need:15, mul:2.0, name:'八阵封脉', st:'vuln',   stName:'八阵破绽', stDur:5,   stVal:0.35, color:'#c9a6ff', shape:'array'},
  painter:    {need:13, mul:1.8, name:'画龙点睛', st:'blind',  stName:'墨盲',     stDur:5,   color:'#7fe0b0', shape:'ink'},
  serpent:    {need:14, mul:2.0, name:'水龙绞杀', st:'slow',   stName:'水龙缚',   stDur:6,   stVal:0.60, slowDur:6, rootDur:3, elem:'ice', color:'#5fe0a8', shape:'coil'},
  archer:     {need:12, mul:2.5, name:'穿云箭',   st:'hurt',   stName:'穿云钉地', stDur:1.2, pierce:true, color:'#ffd166', shape:'arrow'},
  wind:       {need:13, mul:2.0, name:'风缚换轨', st:'lane',   stName:'风缚换轨', stDur:2.0, slow:0.65, slowDur:6, elem:'wind', color:'#a8f0ff', shape:'vortex'},
  ghost:      {need:15, mul:2.2, name:'勾魂夺魄', st:'weaken', stName:'勾魂夺魄', stDur:5,   stVal:0.70, mana:0.12, color:'#39d9a0', shape:'soul'},
  /* ★★ v135 新增9职业普攻连击；v138 被动异常全面差异化（不再套用硬直/定身/破绽换名） */
  judge:      {need:11, mul:2.2, name:'拘魂牵引', st:'pull',     stName:'拘魂牵引', stDur:1.6, color:'#9b6dff', shape:'talisman'},
  chess:      {need:12, mul:2.0, name:'落子回响', st:'echo',     stName:'落子回响', stDur:3.0, stVal:0.012, color:'#d8c8a0', shape:'array'},
  mirror:     {need:13, mul:2.0, name:'折影替身', st:'decoy',    stName:'折影替身', stDur:2.5, color:'#7fe8ff', shape:'ice'},
  forge:      {need:10, mul:3.4, name:'淬火碎甲', st:'armorBreak', stName:'淬火碎甲', stDur:5, stVal:0.20, color:'#ff7a3d', shape:'axe'},
  ball:       {need:11, mul:3.2, name:'弹簧失衡', st:'bounce',   stName:'弹簧失衡', stDur:1.2, color:'#ff6fae', shape:'ball'},
  wealth:     {need:13, mul:2.2, name:'铜臭蚀本', st:'healCut',  stName:'铜臭蚀本', stDur:5, stVal:0.60, slow:0.82, slowDur:5, color:'#ffd23f', shape:'coin'},
  devour:     {need:10, mul:3.5, name:'噬印',     st:'mark',     stName:'噬印',     stDur:5, stVal:0.016, stack:true, elem:'blood', color:'#a34aff', shape:'maw'},
  spin:       {need:11, mul:3.0, name:'缠旋拖拽', st:'drag',     stName:'缠旋拖拽', stDur:3.0, color:'#3fe0c0', shape:'vortex'},
  mole:       {need:9,  mul:5.0, name:'震耳踉跄', st:'stagger',  stName:'震耳踉跄', stDur:2, color:'#c89a5a', shape:'axe'}
};

/* 统一施加连击特色状态：复用现有 rootT/statusMark，新增轻量的 cb* 字段 */
function applyBasicComboStatus(target, cfg, src){
  if(!target || target.dead || !cfg.st) return;
  if(typeof isAbnormalImmune === 'function' && isAbnormalImmune(target)) return;  /* ★v133 炸弹专家异常免疫 */
  /* ★v210 异常状态时长统一减半（禁锢/束缚/禁魔/眩晕/减速等），仍受装备词条加成 */
  const now = G.t || 0, dur = abnDur((cfg.stDur || 2) * statusDurMul(src));
  let st = cfg.st;
  /* ★★v106 颜色统一取职业主色 WEAPONS[].color，不再用配置里手写的近似色 */
  const _w = (src && WEAPONS[src.weaponIdx]) || null;
  const mainColor = (_w && _w.color) || cfg.color;
  cfg = Object.assign({}, cfg, {color:mainColor});
  const stName = cfg.stName || cfg.name;

  /* ★★v106：self 类（伏魔僧/诗剑仙）除自身增益外，也必须给目标挂负面状态 */
  let selfSide = null;
  if(st === 'self'){
    src.cbSelf = {kind:cfg.shape, until:now+dur, val:cfg.stVal||0.2};
    selfSide = (cfg.shape === 'bell')
      ? {kind:'hurt', val:1}
      : {kind:'dot',  val:0.010};
    st = selfSide.kind;
  }

  if(st === 'root' || st === 'freeze'){ target.rootT = Math.max(target.rootT||0, dur); target.rootColor = cfg.color; }
  else if(st === 'bind'){ target.bindUntil = Math.max(target.bindUntil||0, now + dur); target.rootColor = cfg.color; }
  else if(st === 'hurt'){ target.hurtT = Math.max(target.hurtT||0, dur); }
  else if(st === 'weaken'){
    target.statusMark = Object.assign({}, target.statusMark||{}, {kind:'weaken', atkMul:cfg.stVal||0.75,
      until:now+dur, armAt:now, bonus:0, name:stName, color:cfg.color});
  } else if(st === 'vuln'){
    target.statusMark = Object.assign({}, target.statusMark||{}, {kind:'shock', bonus:cfg.stVal||0.2,
      until:now+dur, armAt:now, name:stName, color:cfg.color});
  }
  else if(st === 'armorBreak'){
    /* 淬火碎甲：击碎护甲，穿甲增伤（区别于通用连携破绽） */
    target.statusMark = Object.assign({}, target.statusMark||{}, {kind:'shock', bonus:cfg.stVal||0.20,
      until:now+dur, armAt:now, name:stName, color:cfg.color});
  }
  /* ★ v138 差异化异常：拘魂牵引 / 缠旋拖拽 / 弹簧失衡 / 铜臭蚀本 / 折影替身 / 震耳踉跄 */
  if(st === 'pull'){ target.pullFrom = {x:src.x, until:now+dur}; }
  else if(st === 'drag'){ target.dragFrom = {x:src.x, until:now+dur}; }
  else if(st === 'bounce'){ target.launchT = 0.55; target.vy = -360; target.bounceUntil = now+dur; }
  else if(st === 'healCut'){ target.healCutUntil = now+dur; target.healCut = cfg.stVal||0.6; }
  else if(st === 'decoy'){ target.decoyUntil = now+dur; }
  else if(st === 'stagger'){ target.staggerUntil = now+dur; target.action = null; }
  /* ★★v119 slow 字段统一生效：st==='slow' 用 stVal，其余职业（冰/风/毒）用 slow 字段。
     减速写入 target.cbSlow，持续到 cbState.until（已含 dur=5秒），到期统一清理。 */
  if(st === 'slow') target.cbSlow = cfg.stVal || 0.7;
  else if(cfg.slow) target.cbSlow = cfg.slow;
  /* ★★v133 减速独立计时：移动/攻速削弱统一持续6秒，不被禁技/换轨等短状态提前清掉。★v210 减半 */
  if(st === 'slow' || cfg.slow) target.cbSlowUntil = now + abnDur((cfg.slowDur || 6) * statusDurMul(src));
  /* ★★v119 rootDur 独立于 stDur：冰封5秒定身、水缚2秒、风缚瞬时换轨不额外定身。★v210 减半 */
  if(cfg.rootDur) target.rootT = Math.max(target.rootT||0, abnDur(cfg.rootDur * statusDurMul(src)));
  if(st === 'lane'){
    /* 御风客特色：把目标吹到相邻身位（利用现有5轨系统） */
    const ln = entLane(target), nt = clamp(ln + (Math.random()<0.5?-1:1), 0, LANE_COUNT-1);
    target.lane = nt;
    if(stunFoes) stunFoes(src, target.x, target.y, 60, dur, '风缚·换轨', cfg.color);
  }

  /* ★★v106：22 职业统一写入 cbState，供头顶状态牌与受击飘字读取（含 hurt/root/weaken/vuln） */
  target.cbState = Object.assign({}, target.cbState||{}, {
    kind:st, until:now+dur, val:(selfSide ? selfSide.val : (cfg.stVal||1)),
    color:cfg.color, name:stName, by:src,
    nextTick:(st === 'dot' || st === 'echo' || st === 'mark') ? now+0.5 : 0
  });

  /* ★★v106：受击瞬间明确文字提醒「状态名 + 持续秒数」，颜色用职业主色 */
  spawnText(target.x, target.y-112, 150, stName+' '+dur.toFixed(0)+'秒', cfg.color, 19);
  /* ★v210 控制类异常命中时播专属提示音（只对硬控，避免每次流血/易伤都响） */
  if(st === 'root' || st === 'freeze' || st === 'bind' || st === 'silence' || st === 'hurt' || st === 'chaos' || st === 'blind' || st === 'stagger'){
    if(typeof playSound === 'function') playSound('statusHit');
  }

  if(cfg.stack){ src.demonStack = Math.min(5, (src.demonStack||0)+1); spawnText(src.x, src.y-140, 120, '妖气×'+src.demonStack, '#c04aff', 18); }
  if(cfg.heal && pvpHeal) pvpHeal(src, Math.round((src.maxHp||src.hp||0)*cfg.heal));
  if(cfg.mana) src.mp = Math.min(src.maxMp||src.mp||0, (src.mp||0) + Math.round((src.maxMp||0)*cfg.mana));
  /* 统一视觉：每个职业一个专属形态的连击终结特效 */
  addEffect('basicComboFinisher', target.x, target.y, 0.9,
    {shape:cfg.shape, color:cfg.color, name:cfg.name, r:150, srcX:src.x, srcY:src.y, facing:src.facing||1});
  spawnText(target.x, target.y-70, 150, cfg.name, cfg.color, 20);
  /* ★★v128 丹道师专属：普攻连击后，常驻丹火升级为5秒熊熊烈火，总额外10%最大生命。 */
  if(typeof applyRoleComboBlaze === 'function') applyRoleComboBlaze(target, src);
}

/* 通用触发：每次真实普攻调用一次（由 tryPlayerAttack 通过闸门后触发） */
function triggerBasicCombo(p, basicDmg){
  if(!p || p.dead || p.isPlayer === false) return;
  const w = WEAPONS[p.weaponIdx]; if(!w) return;
  /* ★ 吞吞兽：普攻不打伤害、不触发连击终结与噬印状态，只对黑暗精灵感兴趣 */
  if(w.id === 'devour') return;
  const cfg = BASIC_COMBO_CFG[w.id]; if(!cfg) return;       /* 剑士/炸弹专家走专属 */
  if(p.cbT > 0) return;
  p.cbHits = (p.cbHits||0) + 1;
  if(p.cbHits < cfg.need){ if(window.refreshSwordQiCounter) window.refreshSwordQiCounter(); return; }
  p.cbHits = cfg.need; p.cbT = 0.6;
  if(window.refreshSwordQiCounter) window.refreshSwordQiCounter();
  const target = getSkillTarget(p, true);
  if(!target || !skAlive(target)){ p.cbHits = 1; p.cbT = 0; return; }
  const dmg = Math.round(basicDmg * cfg.mul);
  skAt(180, ()=>{
    if(!G || gameState !== 'playing' || !skAlive(target)) return;
    const _wc = (WEAPONS[p.weaponIdx] && WEAPONS[p.weaponIdx].color) || cfg.color;
    spawnText(target.x, target.y - 60, '普攻连击·'+cfg.name, _wc, 22);
    if(target.isPlayer && G.isPvp) damagePvpPlayer(target, dmg, p, {basic:true, kb:150, forceCrit:false});
    else damageEnemy(target, dmg, p, {basic:true, kb:150});
    applyBasicComboStatus(target, cfg, p);
    G.shake = Math.max(G.shake||0, 12);
    G.flash = Math.max(G.flash||0, 0.16); G.hitFlashColor = _wc;
  });
  skAt(640, ()=>{ if(!p) return; p.cbT = 0; p.cbHits = 1; if(window.refreshSwordQiCounter) window.refreshSwordQiCounter(); });
}

const SKILL_FUNCS = {
  sword:[castSwordQi, castSwordSky, castSwordRain, castSwordDugu, castSwordTruthArray, castSwordCome],
  blade:[castBladeFire, castBladeArray, castBladeStorm, castBladeAbyss, castBladeFrostSix, castBladeRulerFlame],
  spear:[castSpearDragon, castSpearThrust, castSpearRain, castSpearPhoenix, castSpearRainStorm, castSpearBlueSilver],
  fist:[castFistQi, castFistPalm, castFistRush, castFistEightExtremes, castFistGreatPalm, castSixPathsFist],
  herb:[castHerbPouch, castHerbVines, castHerbLifeDeath, castHerbDew, castHerbSpider, castHerbShennong],
  axe:[castAxeSplit, castAxeThree, castAxeWhirl, castAxeMountain, castAxeXingtian, castAxePangu],
  talisman:[castTalismanBind, castTalismanThunder, castTalismanRain, castTalismanSword, castTalismanCommand, castTalismanGhosts],
  cauldron:[castCauldronFire, castCauldronSlam, castCauldronSamadhi, castCauldronPill, castCauldronDragons, castCauldronBagua],
  zither:[castZitherMountWater, castZitherEcho, castZitherAmbush, castZitherSpringSnow, castZitherHujia, castZitherGuangling],
  shadow:[castShadowDaggerReveal, castShadowStealth, castShadowSealThroat, castShadowBloodReturn, castShadowYuchang, castShadowWhiteRainbow],
  beast:[castBeastXiaotian, castBeastNineTail, castBeastTigerRoar, castBeastTurtleGuard, castBeastSuzaku, castBeastFourSymbols],

  frost:[castFrostBeiming, castFrostNeedles, castFrostBlueGate, castFrostSealThousandLi, castFrostSnowDragon, castFrostGuanghan],
  archer:[castArcherAim, castArcherTwin, castArcherSun, castArcherHalberd, castArcherRain, castArcherSunset],
  monkey:[castMonkeySweep, castMonkeyClone, castMonkeyEyes, castMonkeyStaff, castMonkeyHavoc, castMonkeyBuddha],
  strategist:[castStratPouch, castStratWind, castStratFire, castStratArray, castStratEmpty, castStratStarfall],
  painter:[castPainterBloom, castPainterDragon, castPainterInk, castPainterPrison, castPainterScroll, castPainterWu],
  poet:[castPoetWine, castPoetMoon, castPoetLotus, castPoetTenSteps, castPoetSwordQi, castPoetImmortal],
  serpent:[castSerpentFlood, castSerpentSnow, castSerpentBridge, castSerpentRain, castSerpentCoil, castSerpentFang],
  /* ★★ v87 新增6职业 */
  bomber:[castBomberDetonate, castBomberFire, castBomberScatter, castBomberPierce, castBomberCluster, castBomberNuke],
  wind:[castWindBlade, castWindArt, castWindTornado, castWindArray, castWindPeng, castWindApocalypse],
  earth:[castEarthSpike, castEarthArmor, castEarthQuake, castEarthBurrow, castEarthCage, castEarthSeal],
  jiangshi:[castJiangshiClaw, castJiangshiAura, castJiangshiRush, castJiangshiHorde, castJiangshiBloodMoon, castJiangshiUndead],
  ghost:[castGhostFire, castGhostHook, castGhostDevour, castGhostGeneral, castGhostArmy, castGhostKing],
  demon:[castDemonClaw, castDemonForm, castDemonBull, castDemonNineTail, castDemonPeng, castDemonSaint],
  /* ★★ v135 新增9职业（函数在 19b_new_skills.js，于本文件之后加载；调用时已定义） */
  judge:[castJudgeBrush, castJudgeContract, castJudgeHook, castJudgeImpartial, castJudgeGhostTrial, castJudgeFinal],
  chess:[castChessPlace, castChessOpen, castChessRook, castChessKnight, castChessCannon, castChessDecide],
  mirror:[castMirrorBlade, castMirrorReverse, castMirrorShards, castMirrorClone, castMirrorThousand, castMirrorMoon],
  forge:[castForgeHammer, castForgeQuench, castForgeSparks, castForgeAnvil, castForgeThousand, castForgeDivine],
  ball:[castBallShoot, castBallCharge, castBallCombo, castBallSlam, castBallRain, castBallLimit],
  wealth:[castWealthCoin, castWealthLucky, castWealthIngot, castWealthString, castWealthScatter, castWealthRich],
  devour:[castDevourBite, castDevourHunger, castDevourRend, castDevourSuck, castDevourHorde, castDevourSky],
  spin:[castSpinTop, castSpinAccel, castSpinSlash, castSpinRush, castSpinEye, castSpinHeaven],
  mole:[castMoleHammer, castMoleDig, castMoleSpike, castMoleRush, castMoleQuake, castMoleShake],
  dice:[castDiceRoll, castDiceRoll, castDiceRoll, castDiceRoll, castDiceRoll, castDiceRoll],
  hoops:[castHoopsBall, castHoopsDrink, castHoopsPass, castHoopsRest, castHoopsTwo, castHoopsThree]
};

/* =====================================================================
   ★★★ v187 折扇（诗客）· 诗词问答（集句成诗）
   · 1~4 技能 = 出题键（四键不分大小，各 20 秒冷却）：按下后头顶浮出一句
     诗词/词句的【上句】，5、6 两个技能变为【下句】选项（左 5 右 6）。
   · 按 5 或 6 作答：答对 → 高伤害 + 立刻解锁其余题键；
     答错 → 微量伤害 + 5 秒内所有题键变灰不可出题。
   · 题库为小学~高中常见名篇名句（563 组，分易/中/难三档），同局内不重复出现任何一句诗词，
     且每 4 题按 2 易 + 1 中 + 1 难 搭配出题（顺序随机），保证有易有难。
   ===================================================================== */
const POET_CD = 20;                     /* 每个题键独立冷却（秒） */
const POET_WRONG_LOCK = 5;              /* 答错后全部题键停手时间（秒） */
/* ★v189 连对递增伤害（刷图/练习统一口径，按目标最大生命百分比，不看攻击力与防御）
   连对第 1 道：20%  第 2 道：22%（累计42%）  第 3 道：25%（累计67%）  第 4 道及以后：30%（累计97%）
   答错：无论连对几道都只扣 5%，且连对清零 —— 下次答对重新从 20% 起算 */
const POET_COMBO_FRACS = [0.20, 0.22, 0.25, 0.30];
const POET_WRONG_FRAC = 0.05;
/* 题库：563 组名句（小学~高中名篇 + 经典诗词），d=难度 1易/2中/3难 */
const POET_POEMS = [
  {f:"床前明月光",s:"疑是地上霜",t:"静夜思",a:"李白",d:1},
  {f:"举头望明月",s:"低头思故乡",t:"静夜思",a:"李白",d:1},
  {f:"春眠不觉晓",s:"处处闻啼鸟",t:"春晓",a:"孟浩然",d:1},
  {f:"夜来风雨声",s:"花落知多少",t:"春晓",a:"孟浩然",d:1},
  {f:"白毛浮绿水",s:"红掌拨清波",t:"咏鹅",a:"骆宾王",d:1},
  {f:"锄禾日当午",s:"汗滴禾下土",t:"悯农",a:"李绅",d:1},
  {f:"谁知盘中餐",s:"粒粒皆辛苦",t:"悯农",a:"李绅",d:1},
  {f:"春种一粒粟",s:"秋收万颗子",t:"悯农（其一）",a:"李绅",d:1},
  {f:"四海无闲田",s:"农夫犹饿死",t:"悯农（其一）",a:"李绅",d:1},
  {f:"白日依山尽",s:"黄河入海流",t:"登鹳雀楼",a:"王之涣",d:1},
  {f:"欲穷千里目",s:"更上一层楼",t:"登鹳雀楼",a:"王之涣",d:1},
  {f:"日照香炉生紫烟",s:"遥看瀑布挂前川",t:"望庐山瀑布",a:"李白",d:1},
  {f:"飞流直下三千尺",s:"疑是银河落九天",t:"望庐山瀑布",a:"李白",d:1},
  {f:"李白乘舟将欲行",s:"忽闻岸上踏歌声",t:"赠汪伦",a:"李白",d:1},
  {f:"桃花潭水深千尺",s:"不及汪伦送我情",t:"赠汪伦",a:"李白",d:1},
  {f:"朝辞白帝彩云间",s:"千里江陵一日还",t:"早发白帝城",a:"李白",d:1},
  {f:"两岸猿声啼不住",s:"轻舟已过万重山",t:"早发白帝城",a:"李白",d:1},
  {f:"两个黄鹂鸣翠柳",s:"一行白鹭上青天",t:"绝句",a:"杜甫",d:1},
  {f:"窗含西岭千秋雪",s:"门泊东吴万里船",t:"绝句",a:"杜甫",d:1},
  {f:"迟日江山丽",s:"春风花草香",t:"绝句二首（其一）",a:"杜甫",d:1},
  {f:"泥融飞燕子",s:"沙暖睡鸳鸯",t:"绝句二首（其一）",a:"杜甫",d:1},
  {f:"千山鸟飞绝",s:"万径人踪灭",t:"江雪",a:"柳宗元",d:1},
  {f:"孤舟蓑笠翁",s:"独钓寒江雪",t:"江雪",a:"柳宗元",d:1},
  {f:"松下问童子",s:"言师采药去",t:"寻隐者不遇",a:"贾岛",d:1},
  {f:"只在此山中",s:"云深不知处",t:"寻隐者不遇",a:"贾岛",d:1},
  {f:"泉眼无声惜细流",s:"树阴照水爱晴柔",t:"小池",a:"杨万里",d:1},
  {f:"小荷才露尖尖角",s:"早有蜻蜓立上头",t:"小池",a:"杨万里",d:1},
  {f:"草长莺飞二月天",s:"拂堤杨柳醉春烟",t:"村居",a:"高鼎",d:1},
  {f:"儿童散学归来早",s:"忙趁东风放纸鸢",t:"村居",a:"高鼎",d:1},
  {f:"碧玉妆成一树高",s:"万条垂下绿丝绦",t:"咏柳",a:"贺知章",d:1},
  {f:"不知细叶谁裁出",s:"二月春风似剪刀",t:"咏柳",a:"贺知章",d:1},
  {f:"少小离家老大回",s:"乡音无改鬓毛衰",t:"回乡偶书",a:"贺知章",d:1},
  {f:"儿童相见不相识",s:"笑问客从何处来",t:"回乡偶书",a:"贺知章",d:1},
  {f:"黄河远上白云间",s:"一片孤城万仞山",t:"凉州词",a:"王之涣",d:1},
  {f:"羌笛何须怨杨柳",s:"春风不度玉门关",t:"凉州词",a:"王之涣",d:1},
  {f:"秦时明月汉时关",s:"万里长征人未还",t:"出塞",a:"王昌龄",d:1},
  {f:"但使龙城飞将在",s:"不教胡马度阴山",t:"出塞",a:"王昌龄",d:1},
  {f:"寒雨连江夜入吴",s:"平明送客楚山孤",t:"芙蓉楼送辛渐",a:"王昌龄",d:1},
  {f:"洛阳亲友如相问",s:"一片冰心在玉壶",t:"芙蓉楼送辛渐",a:"王昌龄",d:1},
  {f:"空山不见人",s:"但闻人语响",t:"鹿柴",a:"王维",d:1},
  {f:"返景入深林",s:"复照青苔上",t:"鹿柴",a:"王维",d:1},
  {f:"渭城朝雨浥轻尘",s:"客舍青青柳色新",t:"送元二使安西",a:"王维",d:1},
  {f:"劝君更尽一杯酒",s:"西出阳关无故人",t:"送元二使安西",a:"王维",d:1},
  {f:"独在异乡为异客",s:"每逢佳节倍思亲",t:"九月九日忆山东兄弟",a:"王维",d:1},
  {f:"遥知兄弟登高处",s:"遍插茱萸少一人",t:"九月九日忆山东兄弟",a:"王维",d:1},
  {f:"故人西辞黄鹤楼",s:"烟花三月下扬州",t:"黄鹤楼送孟浩然之广陵",a:"李白",d:1},
  {f:"孤帆远影碧空尽",s:"唯见长江天际流",t:"黄鹤楼送孟浩然之广陵",a:"李白",d:1},
  {f:"天门中断楚江开",s:"碧水东流至此回",t:"望天门山",a:"李白",d:1},
  {f:"两岸青山相对出",s:"孤帆一片日边来",t:"望天门山",a:"李白",d:1},
  {f:"好雨知时节",s:"当春乃发生",t:"春夜喜雨",a:"杜甫",d:1},
  {f:"随风潜入夜",s:"润物细无声",t:"春夜喜雨",a:"杜甫",d:1},
  {f:"月落乌啼霜满天",s:"江枫渔火对愁眠",t:"枫桥夜泊",a:"张继",d:1},
  {f:"姑苏城外寒山寺",s:"夜半钟声到客船",t:"枫桥夜泊",a:"张继",d:1},
  {f:"朱雀桥边野草花",s:"乌衣巷口夕阳斜",t:"乌衣巷",a:"刘禹锡",d:2},
  {f:"旧时王谢堂前燕",s:"飞入寻常百姓家",t:"乌衣巷",a:"刘禹锡",d:2},
  {f:"湖光秋月两相和",s:"潭面无风镜未磨",t:"望洞庭",a:"刘禹锡",d:1},
  {f:"遥望洞庭山水翠",s:"白银盘里一青螺",t:"望洞庭",a:"刘禹锡",d:1},
  {f:"九曲黄河万里沙",s:"浪淘风簸自天涯",t:"浪淘沙（其一）",a:"刘禹锡",d:1},
  {f:"如今直上银河去",s:"同到牵牛织女家",t:"浪淘沙（其一）",a:"刘禹锡",d:1},
  {f:"离离原上草",s:"一岁一枯荣",t:"赋得古原草送别",a:"白居易",d:1},
  {f:"野火烧不尽",s:"春风吹又生",t:"赋得古原草送别",a:"白居易",d:1},
  {f:"远芳侵古道",s:"晴翠接荒城",t:"赋得古原草送别",a:"白居易",d:1},
  {f:"又送王孙去",s:"萋萋满别情",t:"赋得古原草送别",a:"白居易",d:1},
  {f:"小娃撑小艇",s:"偷采白莲回",t:"池上",a:"白居易",d:1},
  {f:"不解藏踪迹",s:"浮萍一道开",t:"池上",a:"白居易",d:1},
  {f:"日出江花红胜火",s:"春来江水绿如蓝",t:"忆江南",a:"白居易",d:1},
  {f:"蓬头稚子学垂纶",s:"侧坐莓苔草映身",t:"小儿垂钓",a:"胡令能",d:1},
  {f:"路人借问遥招手",s:"怕得鱼惊不应人",t:"小儿垂钓",a:"胡令能",d:1},
  {f:"牧童骑黄牛",s:"歌声振林樾",t:"所见",a:"袁枚",d:1},
  {f:"意欲捕鸣蝉",s:"忽然闭口立",t:"所见",a:"袁枚",d:1},
  {f:"远上寒山石径斜",s:"白云生处有人家",t:"山行",a:"杜牧",d:1},
  {f:"停车坐爱枫林晚",s:"霜叶红于二月花",t:"山行",a:"杜牧",d:1},
  {f:"清明时节雨纷纷",s:"路上行人欲断魂",t:"清明",a:"杜牧",d:1},
  {f:"借问酒家何处有",s:"牧童遥指杏花村",t:"清明",a:"杜牧",d:1},
  {f:"千里莺啼绿映红",s:"水村山郭酒旗风",t:"江南春",a:"杜牧",d:1},
  {f:"南朝四百八十寺",s:"多少楼台烟雨中",t:"江南春",a:"杜牧",d:1},
  {f:"江上往来人",s:"但爱鲈鱼美",t:"江上渔者",a:"范仲淹",d:1},
  {f:"君看一叶舟",s:"出没风波里",t:"江上渔者",a:"范仲淹",d:1},
  {f:"京口瓜洲一水间",s:"钟山只隔数重山",t:"泊船瓜洲",a:"王安石",d:1},
  {f:"春风又绿江南岸",s:"明月何时照我还",t:"泊船瓜洲",a:"王安石",d:1},
  {f:"茅檐长扫净无苔",s:"花木成畦手自栽",t:"书湖阴先生壁",a:"王安石",d:2},
  {f:"一水护田将绿绕",s:"两山排闼送青来",t:"书湖阴先生壁",a:"王安石",d:2},
  {f:"黑云翻墨未遮山",s:"白雨跳珠乱入船",t:"六月二十七日望湖楼醉书",a:"苏轼",d:1},
  {f:"卷地风来忽吹散",s:"望湖楼下水如天",t:"六月二十七日望湖楼醉书",a:"苏轼",d:1},
  {f:"水光潋滟晴方好",s:"山色空蒙雨亦奇",t:"饮湖上初晴后雨",a:"苏轼",d:1},
  {f:"欲把西湖比西子",s:"淡妆浓抹总相宜",t:"饮湖上初晴后雨",a:"苏轼",d:1},
  {f:"竹外桃花三两枝",s:"春江水暖鸭先知",t:"惠崇春江晚景",a:"苏轼",d:1},
  {f:"蒌蒿满地芦芽短",s:"正是河豚欲上时",t:"惠崇春江晚景",a:"苏轼",d:1},
  {f:"横看成岭侧成峰",s:"远近高低各不同",t:"题西林壁",a:"苏轼",d:1},
  {f:"不识庐山真面目",s:"只缘身在此山中",t:"题西林壁",a:"苏轼",d:1},
  {f:"生当作人杰",s:"死亦为鬼雄",t:"夏日绝句",a:"李清照",d:1},
  {f:"至今思项羽",s:"不肯过江东",t:"夏日绝句",a:"李清照",d:1},
  {f:"死去元知万事空",s:"但悲不见九州同",t:"示儿",a:"陆游",d:1},
  {f:"王师北定中原日",s:"家祭无忘告乃翁",t:"示儿",a:"陆游",d:1},
  {f:"三万里河东入海",s:"五千仞岳上摩天",t:"秋夜将晓出篱门迎凉有感",a:"陆游",d:1},
  {f:"遗民泪尽胡尘里",s:"南望王师又一年",t:"秋夜将晓出篱门迎凉有感",a:"陆游",d:1},
  {f:"昼出耘田夜绩麻",s:"村庄儿女各当家",t:"四时田园杂兴（其三十一）",a:"范成大",d:1},
  {f:"童孙未解供耕织",s:"也傍桑阴学种瓜",t:"四时田园杂兴（其三十一）",a:"范成大",d:1},
  {f:"梅子金黄杏子肥",s:"麦花雪白菜花稀",t:"四时田园杂兴（其二十五）",a:"范成大",d:1},
  {f:"日长篱落无人过",s:"惟有蜻蜓蛱蝶飞",t:"四时田园杂兴（其二十五）",a:"范成大",d:1},
  {f:"毕竟西湖六月中",s:"风光不与四时同",t:"晓出净慈寺送林子方",a:"杨万里",d:1},
  {f:"接天莲叶无穷碧",s:"映日荷花别样红",t:"晓出净慈寺送林子方",a:"杨万里",d:1},
  {f:"胜日寻芳泗水滨",s:"无边光景一时新",t:"春日",a:"朱熹",d:1},
  {f:"等闲识得东风面",s:"万紫千红总是春",t:"春日",a:"朱熹",d:1},
  {f:"半亩方塘一鉴开",s:"天光云影共徘徊",t:"观书有感",a:"朱熹",d:1},
  {f:"问渠那得清如许",s:"为有源头活水来",t:"观书有感",a:"朱熹",d:1},
  {f:"山外青山楼外楼",s:"西湖歌舞几时休",t:"题临安邸",a:"林升",d:1},
  {f:"暖风熏得游人醉",s:"直把杭州作汴州",t:"题临安邸",a:"林升",d:1},
  {f:"应怜屐齿印苍苔",s:"小扣柴扉久不开",t:"游园不值",a:"叶绍翁",d:1},
  {f:"春色满园关不住",s:"一枝红杏出墙来",t:"游园不值",a:"叶绍翁",d:1},
  {f:"绿遍山原白满川",s:"子规声里雨如烟",t:"乡村四月",a:"翁卷",d:1},
  {f:"乡村四月闲人少",s:"才了蚕桑又插田",t:"乡村四月",a:"翁卷",d:1},
  {f:"我家洗砚池头树",s:"朵朵花开淡墨痕",t:"墨梅",a:"王冕",d:1},
  {f:"不要人夸好颜色",s:"只留清气满乾坤",t:"墨梅",a:"王冕",d:1},
  {f:"千锤万凿出深山",s:"烈火焚烧若等闲",t:"石灰吟",a:"于谦",d:1},
  {f:"粉骨碎身浑不怕",s:"要留清白在人间",t:"石灰吟",a:"于谦",d:1},
  {f:"咬定青山不放松",s:"立根原在破岩中",t:"竹石",a:"郑燮",d:1},
  {f:"千磨万击还坚劲",s:"任尔东西南北风",t:"竹石",a:"郑燮",d:1},
  {f:"九州生气恃风雷",s:"万马齐喑究可哀",t:"己亥杂诗（其二百二十）",a:"龚自珍",d:1},
  {f:"我劝天公重抖擞",s:"不拘一格降人才",t:"己亥杂诗（其二百二十）",a:"龚自珍",d:1},
  {f:"浩荡离愁白日斜",s:"吟鞭东指即天涯",t:"己亥杂诗（其五）",a:"龚自珍",d:1},
  {f:"落红不是无情物",s:"化作春泥更护花",t:"己亥杂诗（其五）",a:"龚自珍",d:1},
  {f:"青青园中葵",s:"朝露待日晞",t:"长歌行",a:"汉乐府",d:1},
  {f:"阳春布德泽",s:"万物生光辉",t:"长歌行",a:"汉乐府",d:1},
  {f:"少壮不努力",s:"老大徒伤悲",t:"长歌行",a:"汉乐府",d:1},
  {f:"煮豆燃豆萁",s:"豆在釜中泣",t:"七步诗",a:"曹植",d:1},
  {f:"本是同根生",s:"相煎何太急",t:"七步诗",a:"曹植",d:1},
  {f:"城阙辅三秦",s:"风烟望五津",t:"送杜少府之任蜀州",a:"王勃",d:2},
  {f:"海内存知己",s:"天涯若比邻",t:"送杜少府之任蜀州",a:"王勃",d:2},
  {f:"前不见古人",s:"后不见来者",t:"登幽州台歌",a:"陈子昂",d:2},
  {f:"念天地之悠悠",s:"独怆然而涕下",t:"登幽州台歌",a:"陈子昂",d:2},
  {f:"客路青山外",s:"行舟绿水前",t:"次北固山下",a:"王湾",d:2},
  {f:"潮平两岸阔",s:"风正一帆悬",t:"次北固山下",a:"王湾",d:2},
  {f:"海日生残夜",s:"江春入旧年",t:"次北固山下",a:"王湾",d:2},
  {f:"单车欲问边",s:"属国过居延",t:"使至塞上",a:"王维",d:2},
  {f:"大漠孤烟直",s:"长河落日圆",t:"使至塞上",a:"王维",d:2},
  {f:"杨花落尽子规啼",s:"闻道龙标过五溪",t:"闻王昌龄左迁龙标遥有此寄",a:"李白",d:2},
  {f:"我寄愁心与明月",s:"随君直到夜郎西",t:"闻王昌龄左迁龙标遥有此寄",a:"李白",d:2},
  {f:"金樽清酒斗十千",s:"玉盘珍羞直万钱",t:"行路难（其一）",a:"李白",d:2},
  {f:"长风破浪会有时",s:"直挂云帆济沧海",t:"行路难（其一）",a:"李白",d:2},
  {f:"岱宗夫如何",s:"齐鲁青未了",t:"望岳",a:"杜甫",d:2},
  {f:"会当凌绝顶",s:"一览众山小",t:"望岳",a:"杜甫",d:2},
  {f:"国破山河在",s:"城春草木深",t:"春望",a:"杜甫",d:2},
  {f:"感时花溅泪",s:"恨别鸟惊心",t:"春望",a:"杜甫",d:2},
  {f:"烽火连三月",s:"家书抵万金",t:"春望",a:"杜甫",d:2},
  {f:"孤山寺北贾亭西",s:"水面初平云脚低",t:"钱塘湖春行",a:"白居易",d:2},
  {f:"几处早莺争暖树",s:"谁家新燕啄春泥",t:"钱塘湖春行",a:"白居易",d:2},
  {f:"乱花渐欲迷人眼",s:"浅草才能没马蹄",t:"钱塘湖春行",a:"白居易",d:2},
  {f:"黑云压城城欲摧",s:"甲光向日金鳞开",t:"雁门太守行",a:"李贺",d:2},
  {f:"折戟沉沙铁未销",s:"自将磨洗认前朝",t:"赤壁",a:"杜牧",d:2},
  {f:"东风不与周郎便",s:"铜雀春深锁二乔",t:"赤壁",a:"杜牧",d:2},
  {f:"烟笼寒水月笼沙",s:"夜泊秦淮近酒家",t:"泊秦淮",a:"杜牧",d:2},
  {f:"商女不知亡国恨",s:"隔江犹唱后庭花",t:"泊秦淮",a:"杜牧",d:2},
  {f:"君问归期未有期",s:"巴山夜雨涨秋池",t:"夜雨寄北",a:"李商隐",d:2},
  {f:"何当共剪西窗烛",s:"却话巴山夜雨时",t:"夜雨寄北",a:"李商隐",d:2},
  {f:"相见时难别亦难",s:"东风无力百花残",t:"无题",a:"李商隐",d:2},
  {f:"春蚕到死丝方尽",s:"蜡炬成灰泪始干",t:"无题",a:"李商隐",d:2},
  {f:"身无彩凤双飞翼",s:"心有灵犀一点通",t:"无题·昨夜星辰昨夜风",a:"李商隐",d:2},
  {f:"无可奈何花落去",s:"似曾相识燕归来",t:"浣溪沙",a:"晏殊",d:2},
  {f:"塞下秋来风景异",s:"衡阳雁去无留意",t:"渔家傲·秋思",a:"范仲淹",d:2},
  {f:"浊酒一杯家万里",s:"燕然未勒归无计",t:"渔家傲·秋思",a:"范仲淹",d:2},
  {f:"明月几时有",s:"把酒问青天",t:"水调歌头",a:"苏轼",d:2},
  {f:"不知天上宫阙",s:"今夕是何年",t:"水调歌头",a:"苏轼",d:2},
  {f:"我欲乘风归去",s:"又恐琼楼玉宇",t:"水调歌头",a:"苏轼",d:2},
  {f:"起舞弄清影",s:"何似在人间",t:"水调歌头",a:"苏轼",d:2},
  {f:"人有悲欢离合",s:"月有阴晴圆缺",t:"水调歌头",a:"苏轼",d:2},
  {f:"但愿人长久",s:"千里共婵娟",t:"水调歌头",a:"苏轼",d:2},
  {f:"醉里挑灯看剑",s:"梦回吹角连营",t:"破阵子·为陈同甫赋壮词以寄之",a:"辛弃疾",d:2},
  {f:"了却君王天下事",s:"赢得生前身后名",t:"破阵子·为陈同甫赋壮词以寄之",a:"辛弃疾",d:2},
  {f:"辛苦遭逢起一经",s:"干戈寥落四周星",t:"过零丁洋",a:"文天祥",d:2},
  {f:"人生自古谁无死",s:"留取丹心照汗青",t:"过零丁洋",a:"文天祥",d:2},
  {f:"枯藤老树昏鸦",s:"小桥流水人家",t:"天净沙·秋思",a:"马致远",d:2},
  {f:"沉舟侧畔千帆过",s:"病树前头万木春",t:"酬乐天扬州初逢席上见赠",a:"刘禹锡",d:2},
  {f:"巴山楚水凄凉地",s:"二十三年弃置身",t:"酬乐天扬州初逢席上见赠",a:"刘禹锡",d:2},
  {f:"北风卷地白草折",s:"胡天八月即飞雪",t:"白雪歌送武判官归京",a:"岑参",d:2},
  {f:"忽如一夜春风来",s:"千树万树梨花开",t:"白雪歌送武判官归京",a:"岑参",d:2},
  {f:"山回路转不见君",s:"雪上空留马行处",t:"白雪歌送武判官归京",a:"岑参",d:2},
  {f:"君不见黄河之水天上来",s:"奔流到海不复回",t:"将进酒",a:"李白",d:2},
  {f:"天生我材必有用",s:"千金散尽还复来",t:"将进酒",a:"李白",d:2},
  {f:"人生得意须尽欢",s:"莫使金樽空对月",t:"将进酒",a:"李白",d:2},
  {f:"烹羊宰牛且为乐",s:"会须一饮三百杯",t:"将进酒",a:"李白",d:2},
  {f:"同是天涯沦落人",s:"相逢何必曾相识",t:"琵琶行",a:"白居易",d:3},
  {f:"千呼万唤始出来",s:"犹抱琵琶半遮面",t:"琵琶行",a:"白居易",d:3},
  {f:"大弦嘈嘈如急雨",s:"小弦切切如私语",t:"琵琶行",a:"白居易",d:3},
  {f:"别有幽愁暗恨生",s:"此时无声胜有声",t:"琵琶行",a:"白居易",d:3},
  {f:"风急天高猿啸哀",s:"渚清沙白鸟飞回",t:"登高",a:"杜甫",d:2},
  {f:"无边落木萧萧下",s:"不尽长江滚滚来",t:"登高",a:"杜甫",d:2},
  {f:"万里悲秋常作客",s:"百年多病独登台",t:"登高",a:"杜甫",d:2},
  {f:"锦瑟无端五十弦",s:"一弦一柱思华年",t:"锦瑟",a:"李商隐",d:2},
  {f:"沧海月明珠有泪",s:"蓝田日暖玉生烟",t:"锦瑟",a:"李商隐",d:2},
  {f:"此情可待成追忆",s:"只是当时已惘然",t:"锦瑟",a:"李商隐",d:2},
  {f:"春花秋月何时了",s:"往事知多少",t:"虞美人·春花秋月何时了",a:"李煜",d:2},
  {f:"问君能有几多愁",s:"恰似一江春水向东流",t:"虞美人·春花秋月何时了",a:"李煜",d:2},
  {f:"两情若是久长时",s:"又岂在朝朝暮暮",t:"鹊桥仙·纤云弄巧",a:"秦观",d:2},
  {f:"金风玉露一相逢",s:"便胜却人间无数",t:"鹊桥仙·纤云弄巧",a:"秦观",d:2},
  {f:"常记溪亭日暮",s:"沉醉不知归路",t:"如梦令·常记溪亭日暮",a:"李清照",d:2},
  {f:"山重水复疑无路",s:"柳暗花明又一村",t:"游山西村",a:"陆游",d:2},
  {f:"僵卧孤村不自哀",s:"尚思为国戍轮台",t:"十一月四日风雨大作（其二）",a:"陆游",d:2},
  {f:"夜阑卧听风吹雨",s:"铁马冰河入梦来",t:"十一月四日风雨大作（其二）",a:"陆游",d:2},
  {f:"关关雎鸠",s:"在河之洲",t:"关雎",a:"诗经",d:2},
  {f:"窈窕淑女",s:"君子好逑",t:"关雎",a:"诗经",d:2},
  {f:"蒹葭苍苍",s:"白露为霜",t:"蒹葭",a:"诗经",d:2},
  {f:"所谓伊人",s:"在水一方",t:"蒹葭",a:"诗经",d:2},
  {f:"青青子衿",s:"悠悠我心",t:"短歌行",a:"曹操",d:2},
  {f:"对酒当歌",s:"人生几何",t:"短歌行",a:"曹操",d:2},
  {f:"月明星稀",s:"乌鹊南飞",t:"短歌行",a:"曹操",d:2},
  {f:"少无适俗韵",s:"性本爱丘山",t:"归园田居（其一）",a:"陶渊明",d:2},
  {f:"采菊东篱下",s:"悠然见南山",t:"饮酒（其五）",a:"陶渊明",d:2},
  {f:"晨兴理荒秽",s:"带月荷锄归",t:"归园田居（其三）",a:"陶渊明",d:2},
  {f:"涉江采芙蓉",s:"兰泽多芳草",t:"涉江采芙蓉",a:"古诗十九首",d:3},
  {f:"同心而离居",s:"忧伤以终老",t:"涉江采芙蓉",a:"古诗十九首",d:3},
  {f:"迢迢牵牛星",s:"皎皎河汉女",t:"迢迢牵牛星",a:"古诗十九首",d:2},
  {f:"盈盈一水间",s:"脉脉不得语",t:"迢迢牵牛星",a:"古诗十九首",d:2},
  {f:"春江潮水连海平",s:"海上明月共潮生",t:"春江花月夜",a:"张若虚",d:3},
  {f:"江天一色无纤尘",s:"皎皎空中孤月轮",t:"春江花月夜",a:"张若虚",d:3},
  {f:"凤凰台上凤凰游",s:"凤去台空江自流",t:"登金陵凤凰台",a:"李白",d:3},
  {f:"三山半落青天外",s:"二水中分白鹭洲",t:"登金陵凤凰台",a:"李白",d:3},
  {f:"总为浮云能蔽日",s:"长安不见使人愁",t:"登金陵凤凰台",a:"李白",d:3},
  {f:"抽刀断水水更流",s:"举杯销愁愁更愁",t:"宣州谢朓楼饯别校书叔云",a:"李白",d:3},
  {f:"八月秋高风怒号",s:"卷我屋上三重茅",t:"茅屋为秋风所破歌",a:"杜甫",d:2},
  {f:"安得广厦千万间",s:"大庇天下寒士俱欢颜",t:"茅屋为秋风所破歌",a:"杜甫",d:2},
  {f:"安能摧眉折腰事权贵",s:"使我不得开心颜",t:"梦游天姥吟留别",a:"李白",d:2},
  {f:"世间行乐亦如此",s:"古来万事东流水",t:"梦游天姥吟留别",a:"李白",d:2},
  {f:"三顾频烦天下计",s:"两朝开济老臣心",t:"蜀相",a:"杜甫",d:3},
  {f:"出师未捷身先死",s:"长使英雄泪满襟",t:"蜀相",a:"杜甫",d:3},
  {f:"丞相祠堂何处寻",s:"锦官城外柏森森",t:"蜀相",a:"杜甫",d:3},
  {f:"细草微风岸",s:"危樯独夜舟",t:"旅夜书怀",a:"杜甫",d:3},
  {f:"星垂平野阔",s:"月涌大江流",t:"旅夜书怀",a:"杜甫",d:3},
  {f:"昔闻洞庭水",s:"今上岳阳楼",t:"登岳阳楼",a:"杜甫",d:3},
  {f:"吴楚东南坼",s:"乾坤日夜浮",t:"登岳阳楼",a:"杜甫",d:3},
  {f:"昆山玉碎凤凰叫",s:"芙蓉泣露香兰笑",t:"李凭箜篌引",a:"李贺",d:3},
  {f:"女娲炼石补天处",s:"石破天惊逗秋雨",t:"李凭箜篌引",a:"李贺",d:3},
  {f:"小楼一夜听春雨",s:"深巷明朝卖杏花",t:"临安春雨初霁",a:"陆游",d:3},
  {f:"楼船夜雪瓜洲渡",s:"铁马秋风大散关",t:"书愤",a:"陆游",d:3},
  {f:"出师一表真名世",s:"千载谁堪伯仲间",t:"书愤",a:"陆游",d:3},
  {f:"早岁那知世事艰",s:"中原北望气如山",t:"书愤",a:"陆游",d:3},
  {f:"衣带渐宽终不悔",s:"为伊消得人憔悴",t:"蝶恋花·伫倚危楼风细细",a:"柳永",d:2},
  {f:"明月别枝惊鹊",s:"清风半夜鸣蝉",t:"西江月·夜行黄沙道中",a:"辛弃疾",d:2},
  {f:"稻花香里说丰年",s:"听取蛙声一片",t:"西江月·夜行黄沙道中",a:"辛弃疾",d:2},
  {f:"七八个星天外",s:"两三点雨山前",t:"西江月·夜行黄沙道中",a:"辛弃疾",d:2},
  {f:"青山遮不住",s:"毕竟东流去",t:"菩萨蛮·书江西造口壁",a:"辛弃疾",d:3},
  {f:"郁孤台下清江水",s:"中间多少行人泪",t:"菩萨蛮·书江西造口壁",a:"辛弃疾",d:3},
  {f:"明月松间照",s:"清泉石上流",t:"山居秋暝",a:"王维",d:2},
  {f:"空山新雨后",s:"天气晚来秋",t:"山居秋暝",a:"王维",d:2},
  {f:"竹喧归浣女",s:"莲动下渔舟",t:"山居秋暝",a:"王维",d:2},
  {f:"独坐幽篁里",s:"弹琴复长啸",t:"竹里馆",a:"王维",d:1},
  {f:"深林人不知",s:"明月来相照",t:"竹里馆",a:"王维",d:1},
  {f:"红豆生南国",s:"春来发几枝",t:"相思",a:"王维",d:1},
  {f:"愿君多采撷",s:"此物最相思",t:"相思",a:"王维",d:1},
  {f:"独怜幽草涧边生",s:"上有黄鹂深树鸣",t:"滁州西涧",a:"韦应物",d:1},
  {f:"春潮带雨晚来急",s:"野渡无人舟自横",t:"滁州西涧",a:"韦应物",d:1},
  {f:"故人具鸡黍",s:"邀我至田家",t:"过故人庄",a:"孟浩然",d:2},
  {f:"绿树村边合",s:"青山郭外斜",t:"过故人庄",a:"孟浩然",d:2},
  {f:"开轩面场圃",s:"把酒话桑麻",t:"过故人庄",a:"孟浩然",d:2},
  {f:"移舟泊烟渚",s:"日暮客愁新",t:"宿建德江",a:"孟浩然",d:2},
  {f:"野旷天低树",s:"江清月近人",t:"宿建德江",a:"孟浩然",d:2},
  {f:"一道残阳铺水中",s:"半江瑟瑟半江红",t:"暮江吟",a:"白居易",d:1},
  {f:"可怜九月初三夜",s:"露似真珠月似弓",t:"暮江吟",a:"白居易",d:1},
  {f:"人间四月芳菲尽",s:"山寺桃花始盛开",t:"大林寺桃花",a:"白居易",d:1},
  {f:"长恨春归无觅处",s:"不知转入此中来",t:"大林寺桃花",a:"白居易",d:1},
  {f:"水是眼波横",s:"山是眉峰聚",t:"卜算子·送鲍浩然之浙东",a:"王观",d:2},
  {f:"才始送春归",s:"又送君归去",t:"卜算子·送鲍浩然之浙东",a:"王观",d:2},
  {f:"若到江南赶上春",s:"千万和春住",t:"卜算子·送鲍浩然之浙东",a:"王观",d:2},
  {f:"三更灯火五更鸡",s:"正是男儿读书时",t:"劝学",a:"颜真卿",d:2},
  {f:"黑发不知勤学早",s:"白首方悔读书迟",t:"劝学",a:"颜真卿",d:2},
  {f:"读书破万卷",s:"下笔如有神",t:"奉赠韦左丞丈二十二韵",a:"杜甫",d:2},
  {f:"纸上得来终觉浅",s:"绝知此事要躬行",t:"冬夜读书示子聿",a:"陆游",d:2},
  {f:"古人学问无遗力",s:"少壮工夫老始成",t:"冬夜读书示子聿",a:"陆游",d:2},
  {f:"不畏浮云遮望眼",s:"自缘身在最高层",t:"登飞来峰",a:"王安石",d:2},
  {f:"飞来山上千寻塔",s:"闻说鸡鸣见日升",t:"登飞来峰",a:"王安石",d:2},
  {f:"爆竹声中一岁除",s:"春风送暖入屠苏",t:"元日",a:"王安石",d:1},
  {f:"千门万户曈曈日",s:"总把新桃换旧符",t:"元日",a:"王安石",d:1},
  {f:"篱落疏疏一径深",s:"树头新绿未成阴",t:"宿新市徐公店",a:"杨万里",d:1},
  {f:"儿童急走追黄蝶",s:"飞入菜花无处寻",t:"宿新市徐公店",a:"杨万里",d:1},
  {f:"草满池塘水满陂",s:"山衔落日浸寒漪",t:"村晚",a:"雷震",d:1},
  {f:"牧童归去横牛背",s:"短笛无腔信口吹",t:"村晚",a:"雷震",d:1},
  {f:"草铺横野六七里",s:"笛弄晚风三四声",t:"牧童",a:"吕岩",d:1},
  {f:"归来饱饭黄昏后",s:"不脱蓑衣卧月明",t:"牧童",a:"吕岩",d:1},
  {f:"西塞山前白鹭飞",s:"桃花流水鳜鱼肥",t:"渔歌子",a:"张志和",d:1},
  {f:"千里黄云白日曛",s:"北风吹雁雪纷纷",t:"别董大",a:"高适",d:1},
  {f:"莫愁前路无知己",s:"天下谁人不识君",t:"别董大",a:"高适",d:1},
  {f:"故园东望路漫漫",s:"双袖龙钟泪不干",t:"逢入京使",a:"岑参",d:2},
  {f:"马上相逢无纸笔",s:"凭君传语报平安",t:"逢入京使",a:"岑参",d:2},
  {f:"岐王宅里寻常见",s:"崔九堂前几度闻",t:"江南逢李龟年",a:"杜甫",d:2},
  {f:"正是江南好风景",s:"落花时节又逢君",t:"江南逢李龟年",a:"杜甫",d:2},
  {f:"江碧鸟逾白",s:"山青花欲燃",t:"绝句二首（其二）",a:"杜甫",d:2},
  {f:"今春看又过",s:"何日是归年",t:"绝句二首（其二）",a:"杜甫",d:2},
  {f:"梅雪争春未肯降",s:"骚人阁笔费评章",t:"雪梅",a:"卢梅坡",d:2},
  {f:"梅须逊雪三分白",s:"雪却输梅一段香",t:"雪梅",a:"卢梅坡",d:2},
  {f:"人闲桂花落",s:"夜静春山空",t:"鸟鸣涧",a:"王维",d:1},
  {f:"月出惊山鸟",s:"时鸣春涧中",t:"鸟鸣涧",a:"王维",d:1},
  {f:"海上生明月",s:"天涯共此时",t:"望月怀远",a:"张九龄",d:2},
  {f:"露从今夜白",s:"月是故乡明",t:"月夜忆舍弟",a:"杜甫",d:2},
  {f:"戍鼓断人行",s:"边秋一雁声",t:"月夜忆舍弟",a:"杜甫",d:2},
  {f:"一骑红尘妃子笑",s:"无人知是荔枝来",t:"过华清宫绝句",a:"杜牧",d:2},
  {f:"长安回望绣成堆",s:"山顶千门次第开",t:"过华清宫绝句",a:"杜牧",d:2},
  {f:"驿外断桥边",s:"寂寞开无主",t:"卜算子·咏梅",a:"陆游",d:2},
  {f:"无意苦争春",s:"一任群芳妒",t:"卜算子·咏梅",a:"陆游",d:2},
  {f:"零落成泥碾作尘",s:"只有香如故",t:"卜算子·咏梅",a:"陆游",d:2},
  {f:"人生若只如初见",s:"何事秋风悲画扇",t:"木兰花·拟古决绝词柬友",a:"纳兰性德",d:2},
  {f:"等闲变却故人心",s:"却道故人心易变",t:"木兰花·拟古决绝词柬友",a:"纳兰性德",d:2},
  {f:"谁念西风独自凉",s:"萧萧黄叶闭疏窗",t:"浣溪沙·谁念西风独自凉",a:"纳兰性德",d:3},
  {f:"被酒莫惊春睡重",s:"赌书消得泼茶香",t:"浣溪沙·谁念西风独自凉",a:"纳兰性德",d:3},
  {f:"天街小雨润如酥",s:"草色遥看近却无",t:"早春呈水部张十八员外",a:"韩愈",d:1},
  {f:"最是一年春好处",s:"绝胜烟柳满皇都",t:"早春呈水部张十八员外",a:"韩愈",d:1},
  {f:"草树知春不久归",s:"百般红紫斗芳菲",t:"晚春",a:"韩愈",d:2},
  {f:"杨花榆荚无才思",s:"惟解漫天作雪飞",t:"晚春",a:"韩愈",d:2},
  {f:"岂曰无衣",s:"与子同袍",t:"无衣",a:"诗经",d:2},
  {f:"执子之手",s:"与子偕老",t:"击鼓",a:"诗经",d:2},
  {f:"如切如磋",s:"如琢如磨",t:"淇奥",a:"诗经",d:3},
  {f:"昔我往矣",s:"杨柳依依",t:"采薇",a:"诗经",d:2},
  {f:"今我来思",s:"雨雪霏霏",t:"采薇",a:"诗经",d:2},
  {f:"桃之夭夭",s:"灼灼其华",t:"桃夭",a:"诗经",d:2},
  {f:"它山之石",s:"可以攻玉",t:"鹤鸣",a:"诗经",d:3},
  {f:"花间一壶酒",s:"独酌无相亲",t:"月下独酌",a:"李白",d:3},
  {f:"举杯邀明月",s:"对影成三人",t:"月下独酌",a:"李白",d:3},
  {f:"峨眉山月半轮秋",s:"影入平羌江水流",t:"峨眉山月歌",a:"李白",d:3},
  {f:"谁家玉笛暗飞声",s:"散入春风满洛城",t:"春夜洛城闻笛",a:"李白",d:3},
  {f:"此夜曲中闻折柳",s:"何人不起故园情",t:"春夜洛城闻笛",a:"李白",d:3},
  {f:"渡远荆门外",s:"来从楚国游",t:"渡荆门送别",a:"李白",d:3},
  {f:"山随平野尽",s:"江入大荒流",t:"渡荆门送别",a:"李白",d:3},
  {f:"月下飞天镜",s:"云生结海楼",t:"渡荆门送别",a:"李白",d:3},
  {f:"青山横北郭",s:"白水绕东城",t:"送友人",a:"李白",d:3},
  {f:"浮云游子意",s:"落日故人情",t:"送友人",a:"李白",d:3},
  {f:"挥手自兹去",s:"萧萧班马鸣",t:"送友人",a:"李白",d:3},
  {f:"云想衣裳花想容",s:"春风拂槛露华浓",t:"清平调（其一）",a:"李白",d:2},
  {f:"一枝红艳露凝香",s:"云雨巫山枉断肠",t:"清平调（其二）",a:"李白",d:3},
  {f:"名花倾国两相欢",s:"常得君王带笑看",t:"清平调（其三）",a:"李白",d:3},
  {f:"今人不见古时月",s:"今月曾经照古人",t:"把酒问月",a:"李白",d:3},
  {f:"白发三千丈",s:"缘愁似个长",t:"秋浦歌（其十五）",a:"李白",d:3},
  {f:"众鸟高飞尽",s:"孤云独去闲",t:"独坐敬亭山",a:"李白",d:1},
  {f:"相看两不厌",s:"只有敬亭山",t:"独坐敬亭山",a:"李白",d:1},
  {f:"黄四娘家花满蹊",s:"千朵万朵压枝低",t:"江畔独步寻花（其六）",a:"杜甫",d:1},
  {f:"留连戏蝶时时舞",s:"自在娇莺恰恰啼",t:"江畔独步寻花（其六）",a:"杜甫",d:1},
  {f:"剑外忽传收蓟北",s:"初闻涕泪满衣裳",t:"闻官军收河南河北",a:"杜甫",d:2},
  {f:"却看妻子愁何在",s:"漫卷诗书喜欲狂",t:"闻官军收河南河北",a:"杜甫",d:2},
  {f:"白日放歌须纵酒",s:"青春作伴好还乡",t:"闻官军收河南河北",a:"杜甫",d:2},
  {f:"即从巴峡穿巫峡",s:"便下襄阳向洛阳",t:"闻官军收河南河北",a:"杜甫",d:2},
  {f:"锦城丝管日纷纷",s:"半入江风半入云",t:"赠花卿",a:"杜甫",d:2},
  {f:"此曲只应天上有",s:"人间能得几回闻",t:"赠花卿",a:"杜甫",d:2},
  {f:"尔曹身与名俱灭",s:"不废江河万古流",t:"戏为六绝句（其二）",a:"杜甫",d:3},
  {f:"挽弓当挽强",s:"用箭当用长",t:"前出塞（其六）",a:"杜甫",d:2},
  {f:"射人先射马",s:"擒贼先擒王",t:"前出塞（其六）",a:"杜甫",d:2},
  {f:"功盖三分国",s:"名成八阵图",t:"八阵图",a:"杜甫",d:2},
  {f:"江流石不转",s:"遗恨失吞吴",t:"八阵图",a:"杜甫",d:2},
  {f:"锦江春色来天地",s:"玉垒浮云变古今",t:"登楼",a:"杜甫",d:3},
  {f:"五更鼓角声悲壮",s:"三峡星河影动摇",t:"阁夜",a:"杜甫",d:3},
  {f:"群山万壑赴荆门",s:"生长明妃尚有村",t:"咏怀古迹（其三）",a:"杜甫",d:3},
  {f:"一去紫台连朔漠",s:"独留青冢向黄昏",t:"咏怀古迹（其三）",a:"杜甫",d:3},
  {f:"舍南舍北皆春水",s:"但见群鸥日日来",t:"客至",a:"杜甫",d:3},
  {f:"花径不曾缘客扫",s:"蓬门今始为君开",t:"客至",a:"杜甫",d:3},
  {f:"玉露凋伤枫树林",s:"巫山巫峡气萧森",t:"秋兴八首（其一）",a:"杜甫",d:3},
  {f:"江间波浪兼天涌",s:"塞上风云接地阴",t:"秋兴八首（其一）",a:"杜甫",d:3},
  {f:"丛菊两开他日泪",s:"孤舟一系故园心",t:"秋兴八首（其一）",a:"杜甫",d:3},
  {f:"行到水穷处",s:"坐看云起时",t:"终南别业",a:"王维",d:3},
  {f:"江流天地外",s:"山色有无中",t:"汉江临泛",a:"王维",d:3},
  {f:"八月湖水平",s:"涵虚混太清",t:"望洞庭湖赠张丞相",a:"孟浩然",d:3},
  {f:"气蒸云梦泽",s:"波撼岳阳城",t:"望洞庭湖赠张丞相",a:"孟浩然",d:3},
  {f:"葡萄美酒夜光杯",s:"欲饮琵琶马上催",t:"凉州词",a:"王翰",d:1},
  {f:"醉卧沙场君莫笑",s:"古来征战几人回",t:"凉州词",a:"王翰",d:1},
  {f:"青海长云暗雪山",s:"孤城遥望玉门关",t:"从军行（其四）",a:"王昌龄",d:2},
  {f:"黄沙百战穿金甲",s:"不破楼兰终不还",t:"从军行（其四）",a:"王昌龄",d:2},
  {f:"强欲登高去",s:"无人送酒来",t:"行军九日思长安故园",a:"岑参",d:2},
  {f:"遥怜故园菊",s:"应傍战场开",t:"行军九日思长安故园",a:"岑参",d:2},
  {f:"墙角数枝梅",s:"凌寒独自开",t:"梅花",a:"王安石",d:1},
  {f:"遥知不是雪",s:"为有暗香来",t:"梅花",a:"王安石",d:1},
  {f:"荷尽已无擎雨盖",s:"菊残犹有傲霜枝",t:"赠刘景文",a:"苏轼",d:1},
  {f:"一年好景君须记",s:"最是橙黄橘绿时",t:"赠刘景文",a:"苏轼",d:1},
  {f:"莫听穿林打叶声",s:"何妨吟啸且徐行",t:"定风波",a:"苏轼",d:2},
  {f:"谁道人生无再少",s:"门前流水尚能西",t:"浣溪沙",a:"苏轼",d:2},
  {f:"山下兰芽短浸溪",s:"松间沙路净无泥",t:"浣溪沙",a:"苏轼",d:2},
  {f:"缺月挂疏桐",s:"漏断人初静",t:"卜算子·黄州定慧院寓居作",a:"苏轼",d:3},
  {f:"谁见幽人独往来",s:"缥缈孤鸿影",t:"卜算子·黄州定慧院寓居作",a:"苏轼",d:3},
  {f:"拣尽寒枝不肯栖",s:"寂寞沙洲冷",t:"卜算子·黄州定慧院寓居作",a:"苏轼",d:3},
  {f:"江山如画",s:"一时多少豪杰",t:"念奴娇·赤壁怀古",a:"苏轼",d:2},
  {f:"人生如梦",s:"一尊还酹江月",t:"念奴娇·赤壁怀古",a:"苏轼",d:2},
  {f:"燕子来时新社",s:"梨花落后清明",t:"破阵子·春景",a:"晏殊",d:2},
  {f:"池上碧苔三四点",s:"叶底黄鹂一两声",t:"破阵子·春景",a:"晏殊",d:2},
  {f:"去年元夜时",s:"花市灯如昼",t:"生查子·元夕",a:"欧阳修",d:2},
  {f:"月上柳梢头",s:"人约黄昏后",t:"生查子·元夕",a:"欧阳修",d:2},
  {f:"今年元夜时",s:"月与灯依旧",t:"生查子·元夕",a:"欧阳修",d:2},
  {f:"不见去年人",s:"泪湿春衫袖",t:"生查子·元夕",a:"欧阳修",d:2},
  {f:"泪眼问花花不语",s:"乱红飞过秋千去",t:"蝶恋花·庭院深深深几许",a:"欧阳修",d:2},
  {f:"百啭千声随意移",s:"山花红紫树高低",t:"画眉鸟",a:"欧阳修",d:3},
  {f:"始知锁向金笼听",s:"不及林间自在啼",t:"画眉鸟",a:"欧阳修",d:3},
  {f:"桃李春风一杯酒",s:"江湖夜雨十年灯",t:"寄黄几复",a:"黄庭坚",d:3},
  {f:"我居北海君南海",s:"寄雁传书谢不能",t:"寄黄几复",a:"黄庭坚",d:3},
  {f:"昨夜雨疏风骤",s:"浓睡不消残酒",t:"如梦令·昨夜雨疏风骤",a:"李清照",d:2},
  {f:"试问卷帘人",s:"却道海棠依旧",t:"如梦令·昨夜雨疏风骤",a:"李清照",d:2},
  {f:"天接云涛连晓雾",s:"星河欲转千帆舞",t:"渔家傲·天接云涛连晓雾",a:"李清照",d:3},
  {f:"薄雾浓云愁永昼",s:"瑞脑销金兽",t:"醉花阴",a:"李清照",d:3},
  {f:"雾失楼台",s:"月迷津渡",t:"踏莎行·郴州旅舍",a:"秦观",d:3},
  {f:"可堪孤馆闭春寒",s:"杜鹃声里斜阳暮",t:"踏莎行·郴州旅舍",a:"秦观",d:3},
  {f:"何处望神州",s:"满眼风光北固楼",t:"南乡子·登京口北固亭有怀",a:"辛弃疾",d:2},
  {f:"年少万兜鍪",s:"坐断东南战未休",t:"南乡子·登京口北固亭有怀",a:"辛弃疾",d:2},
  {f:"茅檐低小",s:"溪上青青草",t:"清平乐·村居",a:"辛弃疾",d:2},
  {f:"醉里吴音相媚好",s:"白发谁家翁媪",t:"清平乐·村居",a:"辛弃疾",d:2},
  {f:"蛾儿雪柳黄金缕",s:"笑语盈盈暗香去",t:"青玉案·元夕",a:"辛弃疾",d:3},
  {f:"三十功名尘与土",s:"八千里路云和月",t:"满江红·怒发冲冠",a:"岳飞",d:3},
  {f:"壮志饥餐胡虏肉",s:"笑谈渴饮匈奴血",t:"满江红·怒发冲冠",a:"岳飞",d:3},
  {f:"孤村落日残霞",s:"轻烟老树寒鸦",t:"天净沙·秋",a:"白朴",d:2},
  {f:"滚滚长江东逝水",s:"浪花淘尽英雄",t:"临江仙·滚滚长江东逝水",a:"杨慎",d:3},
  {f:"莫言下岭便无难",s:"赚得行人错喜欢",t:"过松源晨炊漆公店",a:"杨万里",d:2},
  {f:"正入万山圈子里",s:"一山放出一山拦",t:"过松源晨炊漆公店",a:"杨万里",d:2},
  {f:"一叶渔船两小童",s:"收篙停棹坐船中",t:"舟过安仁",a:"杨万里",d:1},
  {f:"怪生无雨都张伞",s:"不是遮头是使风",t:"舟过安仁",a:"杨万里",d:1},
  {f:"梅子黄时日日晴",s:"小溪泛尽却山行",t:"三衢道中",a:"曾几",d:1},
  {f:"绿阴不减来时路",s:"添得黄鹂四五声",t:"三衢道中",a:"曾几",d:1},
  {f:"黄梅时节家家雨",s:"青草池塘处处蛙",t:"约客",a:"赵师秀",d:2},
  {f:"有约不来过夜半",s:"闲敲棋子落灯花",t:"约客",a:"赵师秀",d:2},
  {f:"日暮苍山远",s:"天寒白屋贫",t:"逢雪宿芙蓉山主人",a:"刘长卿",d:2},
  {f:"柴门闻犬吠",s:"风雪夜归人",t:"逢雪宿芙蓉山主人",a:"刘长卿",d:2},
  {f:"月黑雁飞高",s:"单于夜遁逃",t:"塞下曲",a:"卢纶",d:1},
  {f:"欲将轻骑逐",s:"大雪满弓刀",t:"塞下曲",a:"卢纶",d:1},
  {f:"回乐烽前沙似雪",s:"受降城外月如霜",t:"夜上受降城闻笛",a:"李益",d:2},
  {f:"不知何处吹芦管",s:"一夜征人尽望乡",t:"夜上受降城闻笛",a:"李益",d:2},
  {f:"慈母手中线",s:"游子身上衣",t:"游子吟",a:"孟郊",d:1},
  {f:"临行密密缝",s:"意恐迟迟归",t:"游子吟",a:"孟郊",d:1},
  {f:"谁言寸草心",s:"报得三春晖",t:"游子吟",a:"孟郊",d:1},
  {f:"昔日龌龊不足夸",s:"今朝放荡思无涯",t:"登科后",a:"孟郊",d:2},
  {f:"春风得意马蹄疾",s:"一日看尽长安花",t:"登科后",a:"孟郊",d:2},
  {f:"鸟宿池边树",s:"僧敲月下门",t:"题李凝幽居",a:"贾岛",d:2},
  {f:"十年磨一剑",s:"霜刃未曾试",t:"剑客",a:"贾岛",d:2},
  {f:"今日把示君",s:"谁有不平事",t:"剑客",a:"贾岛",d:2},
  {f:"一封朝奏九重天",s:"夕贬潮州路八千",t:"左迁至蓝关示侄孙湘",a:"韩愈",d:3},
  {f:"云横秦岭家何在",s:"雪拥蓝关马不前",t:"左迁至蓝关示侄孙湘",a:"韩愈",d:3},
  {f:"不论平地与山尖",s:"无限风光尽被占",t:"蜂",a:"罗隐",d:1},
  {f:"采得百花成蜜后",s:"为谁辛苦为谁甜",t:"蜂",a:"罗隐",d:1},
  {f:"得即高歌失即休",s:"多愁多恨亦悠悠",t:"自遣",a:"罗隐",d:3},
  {f:"今朝有酒今朝醉",s:"明日愁来明日愁",t:"自遣",a:"罗隐",d:3},
  {f:"昔人已乘黄鹤去",s:"此地空余黄鹤楼",t:"黄鹤楼",a:"崔颢",d:2},
  {f:"黄鹤一去不复返",s:"白云千载空悠悠",t:"黄鹤楼",a:"崔颢",d:2},
  {f:"晴川历历汉阳树",s:"芳草萋萋鹦鹉洲",t:"黄鹤楼",a:"崔颢",d:2},
  {f:"日暮乡关何处是",s:"烟波江上使人愁",t:"黄鹤楼",a:"崔颢",d:2},
  {f:"去年今日此门中",s:"人面桃花相映红",t:"题都城南庄",a:"崔护",d:1},
  {f:"人面不知何处去",s:"桃花依旧笑春风",t:"题都城南庄",a:"崔护",d:1},
  {f:"岭外音书断",s:"经冬复历春",t:"渡汉江",a:"宋之问",d:2},
  {f:"近乡情更怯",s:"不敢问来人",t:"渡汉江",a:"宋之问",d:2},
  {f:"解落三秋叶",s:"能开二月花",t:"风",a:"李峤",d:1},
  {f:"过江千尺浪",s:"入竹万竿斜",t:"风",a:"李峤",d:1},
  {f:"垂緌饮清露",s:"流响出疏桐",t:"蝉",a:"虞世南",d:2},
  {f:"居高声自远",s:"非是藉秋风",t:"蝉",a:"虞世南",d:2},
  {f:"向晚意不适",s:"驱车登古原",t:"乐游原",a:"李商隐",d:1},
  {f:"夕阳无限好",s:"只是近黄昏",t:"乐游原",a:"李商隐",d:1},
  {f:"宣室求贤访逐臣",s:"贾生才调更无伦",t:"贾生",a:"李商隐",d:2},
  {f:"可怜夜半虚前席",s:"不问苍生问鬼神",t:"贾生",a:"李商隐",d:2},
  {f:"云母屏风烛影深",s:"长河渐落晓星沉",t:"嫦娥",a:"李商隐",d:2},
  {f:"嫦娥应悔偷灵药",s:"碧海青天夜夜心",t:"嫦娥",a:"李商隐",d:2},
  {f:"海外徒闻更九州",s:"他生未卜此生休",t:"马嵬",a:"李商隐",d:3},
  {f:"晨起动征铎",s:"客行悲故乡",t:"商山早行",a:"温庭筠",d:3},
  {f:"鸡声茅店月",s:"人迹板桥霜",t:"商山早行",a:"温庭筠",d:3},
  {f:"槲叶落山路",s:"枳花明驿墙",t:"商山早行",a:"温庭筠",d:3},
  {f:"人人尽说江南好",s:"游人只合江南老",t:"菩萨蛮·人人尽说江南好",a:"韦庄",d:3},
  {f:"春水碧于天",s:"画船听雨眠",t:"菩萨蛮·人人尽说江南好",a:"韦庄",d:3},
  {f:"银烛秋光冷画屏",s:"轻罗小扇扑流萤",t:"秋夕",a:"杜牧",d:2},
  {f:"天阶夜色凉如水",s:"卧看牵牛织女星",t:"秋夕",a:"杜牧",d:2},
  {f:"多情却似总无情",s:"唯觉樽前笑不成",t:"赠别（其二）",a:"杜牧",d:3},
  {f:"蜡烛有心还惜别",s:"替人垂泪到天明",t:"赠别（其二）",a:"杜牧",d:3},
  {f:"胜败兵家事不期",s:"包羞忍耻是男儿",t:"题乌江亭",a:"杜牧",d:3},
  {f:"江东子弟多才俊",s:"卷土重来未可知",t:"题乌江亭",a:"杜牧",d:3},
  {f:"青山隐隐水迢迢",s:"秋尽江南草未凋",t:"寄扬州韩绰判官",a:"杜牧",d:3},
  {f:"二十四桥明月夜",s:"玉人何处教吹箫",t:"寄扬州韩绰判官",a:"杜牧",d:3},
  {f:"男儿何不带吴钩",s:"收取关山五十州",t:"南园（其五）",a:"李贺",d:3},
  {f:"请君暂上凌烟阁",s:"若个书生万户侯",t:"南园（其五）",a:"李贺",d:3},
  {f:"大漠沙如雪",s:"燕山月似钩",t:"马诗（其五）",a:"李贺",d:2},
  {f:"何当金络脑",s:"快走踏清秋",t:"马诗（其五）",a:"李贺",d:2},
  {f:"角声满天秋色里",s:"塞上燕脂凝夜紫",t:"雁门太守行",a:"李贺",d:2},
  {f:"半卷红旗临易水",s:"霜重鼓寒声不起",t:"雁门太守行",a:"李贺",d:2},
  {f:"报君黄金台上意",s:"提携玉龙为君死",t:"雁门太守行",a:"李贺",d:2},
  {f:"自古逢秋悲寂寥",s:"我言秋日胜春朝",t:"秋词（其一）",a:"刘禹锡",d:2},
  {f:"晴空一鹤排云上",s:"便引诗情到碧霄",t:"秋词（其一）",a:"刘禹锡",d:2},
  {f:"杨柳青青江水平",s:"闻郎江上唱歌声",t:"竹枝词（其一）",a:"刘禹锡",d:2},
  {f:"东边日出西边雨",s:"道是无晴却有晴",t:"竹枝词（其一）",a:"刘禹锡",d:2},
  {f:"浔阳江头夜送客",s:"枫叶荻花秋瑟瑟",t:"琵琶行",a:"白居易",d:3},
  {f:"醉不成欢惨将别",s:"别时茫茫江浸月",t:"琵琶行",a:"白居易",d:3},
  {f:"转轴拨弦三两声",s:"未成曲调先有情",t:"琵琶行",a:"白居易",d:3},
  {f:"低眉信手续续弹",s:"说尽心中无限事",t:"琵琶行",a:"白居易",d:3},
  {f:"轻拢慢捻抹复挑",s:"初为霓裳后六幺",t:"琵琶行",a:"白居易",d:3},
  {f:"间关莺语花底滑",s:"幽咽泉流冰下难",t:"琵琶行",a:"白居易",d:3},
  {f:"银瓶乍破水浆迸",s:"铁骑突出刀枪鸣",t:"琵琶行",a:"白居易",d:3},
  {f:"曲终收拨当心画",s:"四弦一声如裂帛",t:"琵琶行",a:"白居易",d:3},
  {f:"东船西舫悄无言",s:"唯见江心秋月白",t:"琵琶行",a:"白居易",d:3},
  {f:"我闻琵琶已叹息",s:"又闻此语重唧唧",t:"琵琶行",a:"白居易",d:3},
  {f:"座中泣下谁最多",s:"江州司马青衫湿",t:"琵琶行",a:"白居易",d:3},
  {f:"汉皇重色思倾国",s:"御宇多年求不得",t:"长恨歌",a:"白居易",d:3},
  {f:"回眸一笑百媚生",s:"六宫粉黛无颜色",t:"长恨歌",a:"白居易",d:3},
  {f:"春宵苦短日高起",s:"从此君王不早朝",t:"长恨歌",a:"白居易",d:3},
  {f:"在天愿作比翼鸟",s:"在地愿为连理枝",t:"长恨歌",a:"白居易",d:3},
  {f:"天长地久有时尽",s:"此恨绵绵无绝期",t:"长恨歌",a:"白居易",d:3},
  {f:"卖炭得钱何所营",s:"身上衣裳口中食",t:"卖炭翁",a:"白居易",d:3},
  {f:"可怜身上衣正单",s:"心忧炭贱愿天寒",t:"卖炭翁",a:"白居易",d:3},
  {f:"夜来城外一尺雪",s:"晓驾炭车辗冰辙",t:"卖炭翁",a:"白居易",d:3},
  {f:"牛困人饥日已高",s:"市南门外泥中歇",t:"卖炭翁",a:"白居易",d:3},
  {f:"田家少闲月",s:"五月人倍忙",t:"观刈麦",a:"白居易",d:3},
  {f:"夜来南风起",s:"小麦覆陇黄",t:"观刈麦",a:"白居易",d:3},
  {f:"足蒸暑土气",s:"背灼炎天光",t:"观刈麦",a:"白居易",d:3},
  {f:"闲云潭影日悠悠",s:"物换星移几度秋",t:"滕王阁诗",a:"王勃",d:3},
  {f:"东临碣石",s:"以观沧海",t:"观沧海",a:"曹操",d:3},
  {f:"树木丛生",s:"百草丰茂",t:"观沧海",a:"曹操",d:3},
  {f:"日月之行",s:"若出其中",t:"观沧海",a:"曹操",d:3},
  {f:"星汉灿烂",s:"若出其里",t:"观沧海",a:"曹操",d:3},
  {f:"老骥伏枥",s:"志在千里",t:"龟虽寿",a:"曹操",d:3},
  {f:"烈士暮年",s:"壮心不已",t:"龟虽寿",a:"曹操",d:3},
  {f:"明明如月",s:"何时可掇",t:"短歌行",a:"曹操",d:2},
  {f:"山不厌高",s:"海不厌深",t:"短歌行",a:"曹操",d:2},
  {f:"周公吐哺",s:"天下归心",t:"短歌行",a:"曹操",d:2},
  {f:"捐躯赴国难",s:"视死忽如归",t:"白马篇",a:"曹植",d:3},
  {f:"盛年不重来",s:"一日难再晨",t:"杂诗（其一）",a:"陶渊明",d:2},
  {f:"及时当勉励",s:"岁月不待人",t:"杂诗（其一）",a:"陶渊明",d:2},
  {f:"结庐在人境",s:"而无车马喧",t:"饮酒（其五）",a:"陶渊明",d:2},
  {f:"问君何能尔",s:"心远地自偏",t:"饮酒（其五）",a:"陶渊明",d:2},
  {f:"山气日夕佳",s:"飞鸟相与还",t:"饮酒（其五）",a:"陶渊明",d:2},
  {f:"此中有真意",s:"欲辨已忘言",t:"饮酒（其五）",a:"陶渊明",d:2},
  {f:"精卫衔微木",s:"将以填沧海",t:"读山海经（其十）",a:"陶渊明",d:3},
  {f:"刑天舞干戚",s:"猛志固常在",t:"读山海经（其十）",a:"陶渊明",d:3},
  {f:"奇文共欣赏",s:"疑义相与析",t:"移居（其一）",a:"陶渊明",d:3},
  {f:"唧唧复唧唧",s:"木兰当户织",t:"木兰诗",a:"北朝民歌",d:3},
  {f:"万里赴戎机",s:"关山度若飞",t:"木兰诗",a:"北朝民歌",d:3},
  {f:"朔气传金柝",s:"寒光照铁衣",t:"木兰诗",a:"北朝民歌",d:3},
  {f:"将军百战死",s:"壮士十年归",t:"木兰诗",a:"北朝民歌",d:3},
  {f:"雄兔脚扑朔",s:"雌兔眼迷离",t:"木兰诗",a:"北朝民歌",d:3},
  {f:"江南可采莲",s:"莲叶何田田",t:"江南",a:"汉乐府",d:1},
  {f:"十五从军征",s:"八十始得归",t:"十五从军征",a:"汉乐府",d:3},
  {f:"道逢乡里人",s:"家中有阿谁",t:"十五从军征",a:"汉乐府",d:3},
  {f:"兔从狗窦入",s:"雉从梁上飞",t:"十五从军征",a:"汉乐府",d:3},
  {f:"愿得一心人",s:"白头不相离",t:"白头吟",a:"汉乐府",d:3},
  {f:"行行重行行",s:"与君生别离",t:"行行重行行",a:"古诗十九首",d:3},
  {f:"相去万余里",s:"各在天一涯",t:"行行重行行",a:"古诗十九首",d:3},
  {f:"胡马依北风",s:"越鸟巢南枝",t:"行行重行行",a:"古诗十九首",d:3},
  {f:"浮云蔽白日",s:"游子不顾返",t:"行行重行行",a:"古诗十九首",d:3},
  {f:"思君令人老",s:"岁月忽已晚",t:"行行重行行",a:"古诗十九首",d:3},
  {f:"弃捐勿复道",s:"努力加餐饭",t:"行行重行行",a:"古诗十九首",d:3},
  {f:"青青河畔草",s:"郁郁园中柳",t:"青青河畔草",a:"古诗十九首",d:3},
  {f:"人生天地间",s:"忽如远行客",t:"青青陵上柏",a:"古诗十九首",d:3},
  {f:"庭中有奇树",s:"绿叶发华滋",t:"庭中有奇树",a:"古诗十九首",d:3},
  {f:"攀条折其荣",s:"将以遗所思",t:"庭中有奇树",a:"古诗十九首",d:3},
  {f:"馨香盈怀袖",s:"路远莫致之",t:"庭中有奇树",a:"古诗十九首",d:3},
  {f:"此物何足贵",s:"但感别经时",t:"庭中有奇树",a:"古诗十九首",d:3},
  {f:"生年不满百",s:"常怀千岁忧",t:"生年不满百",a:"古诗十九首",d:3},
  {f:"昼短苦夜长",s:"何不秉烛游",t:"生年不满百",a:"古诗十九首",d:3},
  {f:"池塘生春草",s:"园柳变鸣禽",t:"登池上楼",a:"谢灵运",d:3},
  {f:"余霞散成绮",s:"澄江静如练",t:"晚登三山还望京邑",a:"谢朓",d:3},
  {f:"蝉噪林逾静",s:"鸟鸣山更幽",t:"入若耶溪",a:"王籍",d:3},
  {f:"参差荇菜",s:"左右流之",t:"关雎",a:"诗经",d:2},
  {f:"求之不得",s:"寤寐思服",t:"关雎",a:"诗经",d:2},
  {f:"溯洄从之",s:"道阻且长",t:"蒹葭",a:"诗经",d:2},
  {f:"风雨如晦",s:"鸡鸣不已",t:"风雨",a:"诗经",d:2},
  {f:"既见君子",s:"云胡不喜",t:"风雨",a:"诗经",d:2},
  {f:"投我以木桃",s:"报之以琼瑶",t:"木瓜",a:"诗经",d:2},
  {f:"死生契阔",s:"与子成说",t:"击鼓",a:"诗经",d:2},
  {f:"呦呦鹿鸣",s:"食野之苹",t:"鹿鸣",a:"诗经",d:2},
  {f:"七月流火",s:"九月授衣",t:"七月",a:"诗经",d:3},
  {f:"靡不有初",s:"鲜克有终",t:"荡",a:"诗经",d:3},
  {f:"路漫漫其修远兮",s:"吾将上下而求索",t:"离骚",a:"屈原",d:3},
  {f:"亦余心之所善兮",s:"虽九死其犹未悔",t:"离骚",a:"屈原",d:3},
  {f:"长太息以掩涕兮",s:"哀民生之多艰",t:"离骚",a:"屈原",d:3},
  {f:"举世皆浊我独清",s:"众人皆醉我独醒",t:"渔父",a:"屈原",d:3},
  {f:"苟利国家生死以",s:"岂因祸福避趋之",t:"赴戍登程口占示家人",a:"林则徐",d:3},
  {f:"我自横刀向天笑",s:"去留肝胆两昆仑",t:"狱中题壁",a:"谭嗣同",d:3},
  {f:"满纸荒唐言",s:"一把辛酸泪",t:"红楼梦·题绝句",a:"曹雪芹",d:3},
  {f:"花谢花飞花满天",s:"红消香断有谁怜",t:"葬花吟",a:"曹雪芹",d:3},
  {f:"别人笑我太疯癫",s:"我笑他人看不穿",t:"桃花庵歌",a:"唐寅",d:3},
  {f:"桃花坞里桃花庵",s:"桃花庵下桃花仙",t:"桃花庵歌",a:"唐寅",d:3}
];
for(let _pi = 0; _pi < POET_POEMS.length; _pi++) POET_POEMS[_pi].id = _pi;
let _poetRecent = [];                   /* 最近出现过的题目 id，换关后也不马上重复 */

function poetState(p){
  if(!p) return null;
  if(!p.cds) p.cds = [0, 0, 0, 0, 0, 0];
  if(!p.poetQuiz){
    p.poetQuiz = { phase:'idle', q:null, opt5:null, opt6:null, correctKey:5, askedSkill:-1, askedAt:0,
      lockUntil:0, reveal:null, revealUntil:0, combo:0, maxCombo:0, stats:{ right:0, wrong:0 },
      diffQueue:[], diffUsed:{ 1:0, 2:0, 3:0 } };
  }
  return p.poetQuiz;
}
function poetFloatText(p, text, color, size){
  if(!p || typeof spawnText !== 'function') return;
  spawnText(p.x, p.y - 175, 160, text, color || '#d9fff0', size || 20);
}
/* 干扰项候选：必须是真实下句、未在本局出现过、与本句不同；
   优先同字数且近期没出现过的；同字数组用尽时退到其它字数（仍不重复已出现的诗句） */
/* 难度槽：每 4 题固定搭配 2 易 + 1 中 + 1 难（顺序随机打乱），做到每次出题都有易有难 */
function poetNextDifficulty(p){
  const st = p && p.poetQuiz;
  if(!st) return 0;
  if(!Array.isArray(st.diffQueue) || !st.diffQueue.length){
    const base = [1, 1, 2, 3];
    for(let i = base.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      const t = base[i]; base[i] = base[j]; base[j] = t;
    }
    st.diffQueue = base;
  }
  return st.diffQueue.shift();
}
/* 干扰项候选：必须是真实下句、未在本局出现过、与本句不同；
   逐级优先：同难度+同字数+近期没出现 → 同难度同字数 → 同字数 → 其它字数（绝不重复已出现的诗句） */
function poetDistractorPool(qid, used, recent){
  const all = POET_POEMS, q = all[qid];
  const collect = (sameLen, skipRecent, sameDiff) => {
    const out = [];
    for(let i = 0; i < all.length; i++){
      if(i === qid || used[i]) continue;
      const x = all[i];
      if(x.s === q.s) continue;
      if(sameLen && x.s.length !== q.s.length) continue;
      if(sameDiff && x.d !== q.d) continue;
      if(skipRecent && recent.indexOf(i) >= 0) continue;
      out.push(i);
    }
    return out;
  };
  const levels = [
    [true, true, true], [true, false, true],
    [true, true, false], [true, false, false],
    [false, true, true], [false, false, true],
    [false, true, false], [false, false, false]
  ];
  for(const lv of levels){
    const out = collect(lv[0], lv[1], lv[2]);
    if(out.length) return out;
  }
  return [];
}
/* 是否还存在「同字数且未用且近期未出现」的干扰项（选题时优先选这样的题目） */
function poetHasSameLenDistractor(qid, used, recent, sameDiff){
  const all = POET_POEMS, q = all[qid];
  for(let i = 0; i < all.length; i++){
    if(i === qid || used[i]) continue;
    const x = all[i];
    if(x.s.length !== q.s.length || x.s === q.s) continue;
    if(sameDiff && x.d !== q.d) continue;
    if(recent.indexOf(i) >= 0) continue;
    return true;
  }
  return false;
}
/* 抽一道题：返回 { q, opt5, opt6, correctKey, wrongId }；同局内不重复任何诗词句；
   传入玩家 p 时按难度槽抽题（第1/2题易、第3题中、第4题难，每4题一个循环） */
function poetPickQuestion(p){
  const all = POET_POEMS;
  const wantD = p ? poetNextDifficulty(p) : 0;
  if(!G._poetUsed) G._poetUsed = {};
  let used = G._poetUsed;
  let pool = [];
  for(let i = 0; i < all.length; i++){ if(!used[i]) pool.push(i); }
  if(pool.length < 2){          /* 题库耗尽才会重置（563 组足够 280 题左右） */
    G._poetUsed = {}; used = G._poetUsed; pool = [];
    for(let i = 0; i < all.length; i++) pool.push(i);
  }
  let fresh = [];
  for(const i of pool){ if(_poetRecent.indexOf(i) < 0) fresh.push(i); }
  if(!fresh.length) fresh = pool;
  /* 按难度槽筛选：先「未用且近期没出现」，再放宽到未用，最后才放宽到任意难度 */
  let dsel = fresh;
  if(wantD){
    const dFresh = fresh.filter(i => all[i].d === wantD);
    const dPool = pool.filter(i => all[i].d === wantD);
    if(dFresh.length) dsel = dFresh;
    else if(dPool.length) dsel = dPool;
  }
  let qid = -1;
  for(let k = 0; k < 40; k++){
    const cand = dsel[Math.floor(Math.random() * dsel.length)];
    if(poetHasSameLenDistractor(cand, used, _poetRecent, false)){ qid = cand; break; }
  }
  if(qid < 0 && dsel.length) qid = dsel[Math.floor(Math.random() * dsel.length)];
  let dpool = (qid >= 0) ? poetDistractorPool(qid, used, _poetRecent) : [];
  if(qid < 0 || !dpool.length){
    /* 极端：本局题句几乎用尽 → 重置已用表（仍避开最近出现过的题目） */
    G._poetUsed = {}; used = G._poetUsed;
    qid = -1;
    for(let i = 0; i < all.length; i++){ if(_poetRecent.indexOf(i) < 0){ qid = i; break; } }
    if(qid < 0) qid = 0;
    dpool = poetDistractorPool(qid, used, _poetRecent);
    if(!dpool.length){
      for(let i = 0; i < all.length; i++){ if(i !== qid && all[i].s !== all[qid].s){ dpool = [i]; break; } }
    }
  }
  const q = all[qid];
  const did = dpool.length ? dpool[Math.floor(Math.random() * dpool.length)] : -1;
  used[qid] = 1;
  if(did >= 0) used[did] = 1;
  _poetRecent.push(qid); if(did >= 0) _poetRecent.push(did);
  while(_poetRecent.length > 30) _poetRecent.shift();
  if(p && p.poetQuiz && p.poetQuiz.diffUsed){ p.poetQuiz.diffUsed[q.d] = (p.poetQuiz.diffUsed[q.d] || 0) + 1; }
  let wrongText = '';
  if(did >= 0) wrongText = all[did].s;
  else { for(let i = 0; i < all.length; i++){ if(all[i].s !== q.s){ wrongText = all[i].s; break; } } }
  const correctKey = Math.random() < 0.5 ? 5 : 6;
  return {
    q: q,
    opt5: correctKey === 5 ? q.s : wrongText,
    opt6: correctKey === 6 ? q.s : wrongText,
    correctKey: correctKey,
    wrongId: did
  };
}
/* 作答后的伤害结算与演出
   · 练习模式：连对递增 20/22/25/30%，答错 5%（由 PVP 预算精确截断）
   · 刷图小怪（含精英/副将）：答对直接秒杀（100%），答错扣 50%
   · 刷图 Boss：走连对表 20/22/25/30%，答错 5%
   答错一律中断连对（下次答对从 20% 重新起算） */
function poetStrike(p, correct, rev){
  if(!G || !p) return;
  const now = G.t || 0;
  const frac = correct
    ? ((rev && typeof rev.frac === 'number') ? rev.frac : POET_COMBO_FRACS[0])
    : POET_WRONG_FRAC;
  const pct = Math.round(frac * 100);
  /* 练习模式：直接锁定对手活坐标（隐身也照打，保证真实伤害不会因为免锁定而打空）；刷图：自动瞄准最近敌人 */
  const pvpTgt = G.isPvp ? ((p === G.player) ? G.player2 : G.player) : null;
  const tg = (pvpTgt && !pvpTgt.dead) ? { x:pvpTgt.x, y:pvpTgt.y, has:true } : skAim(p, 300);
  const s = skSpot(p, tg, 180, 900);
  const tx = s.x, ty = s.y;
  const comboNow = (rev && rev.combo) ? rev.combo : 1;
  const badBase = (rev && rev.comboBefore > 0) ? ('连对×' + rev.comboBefore + ' 中断') : '连对中断';
  let desc = '';
  if(G.isPvp){
    /* 练习模式：写入本轮专属预算 = 对方最大生命 × 百分比；传入足够大的基数让预算精确截断成该百分比 */
    const tgt = (p === G.player) ? G.player2 : G.player;
    const budHp = (tgt && tgt.maxHp) ? tgt.maxHp : 3000;
    const bud = budHp * frac;
    p.pvpBudget = { left: bud, until: now + 3, max: bud, burstUntil: now + 3 };
    /* ★v191 真实伤害：noInvuln 穿过受击无敌帧(快速连答不再被吞)；trueHit 穿透闪避/替身/致盲/隐身 */
    meleeAoe(p, tx, ty, correct ? 280 : 140, Math.max(1, bud * 5), { kb: correct ? 300 : 30, launch: correct, noInvuln:true, trueHit:true });
    desc = correct ? ('连对×' + comboNow + ' · 扣除 ' + pct + '% 最大生命') : (badBase + ' · 仅扣 ' + pct + '% 最大生命');
  } else {
    /* 刷图：范围内逐只结算（无视防御/等级/随机暴击/格挡，保证规则确定） */
    const R = correct ? 280 : 140;
    let hitMob = 0, hitBoss = 0;
    for(const e of G.enemies){
      if(!e || !e.alive) continue;
      const dx = e.x - tx, dy = (e.y - ty) * 2.2;
      const rr = R + (e.radius || 26);
      if(dx * dx + dy * dy >= rr * rr) continue;
      const isBoss = !!(e.def && e.def.boss);
      let f;
      if(isBoss) f = correct ? frac : POET_WRONG_FRAC;   /* Boss：连对表 / 答错5% */
      else f = correct ? 1.0 : 0.5;                     /* 小怪：答对秒杀 / 答错半血 */
      const hpMax = Math.max(1, e.maxHp || e.hp || 1);
      const dmg = Math.max(1, Math.round(hpMax * f));
      damageEnemy(e, dmg, p, { ignoreDef: true, noCrit: true, ignoreBlock: true, trueHit: true, kb: correct ? 240 : 30, launch: correct });
      if(isBoss) hitBoss++; else hitMob++;
    }
    if(correct){
      if(hitMob && hitBoss) desc = '秒杀小怪 · Boss 扣 ' + pct + '% 最大生命';
      else if(hitMob) desc = '秒杀小怪！';
      else if(hitBoss) desc = '连对×' + comboNow + ' · Boss 扣除 ' + pct + '% 最大生命';
      else desc = '连对×' + comboNow + ' · 扣除 ' + pct + '% 最大生命';
    } else {
      const parts = [];
      if(hitMob) parts.push('小怪 -50%');
      if(hitBoss) parts.push('Boss -' + pct + '%');
      desc = badBase + (parts.length ? (' · ' + parts.join(' · ')) : '');
    }
  }
  if(rev) rev.desc = desc;
  if(correct){
    addEffect('skillSigil', tx, ty, 0.9, { kind:'fan', r:180, h:48, color:'#8ff0c8', color2:'#d0ffe8', color3:'#ffffff', spin:1.4 });
    addEffect('inkStroke', tx, ty - 20, 0.65, { color:'#12342c', color2:'#8ff0c8', w:300, h:70, angle:rand(-0.35, 0.35) });
    addEffect('explosion', tx, ty, 0.7, { color:'#d0ffe8', r:260 });
    addEffect('shockWave', tx, ty + 2, 0.6, { facing:p.facing || 1, r:320, color:'#8ff0c8' });
    addEffect('lightBloom', tx, ty - 50, 0.35, { r:150, rays:14, color:'#d0ffe8' });
    addEffect('soundRipple', tx, ty - 60, 0.6, { color:'#d0ffe8', r:190, rings:3, flat:0.3 });
    if(typeof ripple === 'function') ripple(tx, ty, 0.9, { r:260, rings:3, gap:0.1, color:'#8ff0c8', h:66 });
    spawnText(tx, ty - 170, 160, '答对！', '#ffe9a8', 32);
    spawnText(tx, ty - 132, 140, rev.f + '，' + rev.s, '#d9fff0', 24);
    spawnText(tx, ty - 100, 130, desc, '#ffe9a8', 20);
    if(typeof skShake === 'function') skShake(16, 0.1, '#8ff0c8');
    G.flash = Math.max(G.flash || 0, 0.20); G.hitFlashColor = '#d0ffe8';
    if(typeof playSound === 'function') playSound('explosion');
    if(typeof fxHitstop === 'function') fxHitstop(0.05);
  } else {
    addEffect('hitRing', tx, ty, 0.3, { color:'#9aa4ad', r:46 });
    addEffect('inkStroke', tx, ty, 0.45, { color:'#2a2a2a', color2:'#8a93a8', w:150, h:36, angle:rand(-0.5, 0.5) });
    spawnText(tx, ty - 170, 160, '答错！' + badBase, '#ff9a8a', 28);
    spawnText(tx, ty - 132, 130, '正确答案：' + rev.correctKey + '. ' + rev.s, '#ffd0c4', 22);
    spawnText(tx, ty - 100, 130, desc, '#ffb0a0', 20);
    if(typeof skShake === 'function') skShake(6, 0.06, '#ff9a8a');
    G.flash = Math.max(G.flash || 0, 0.08); G.hitFlashColor = '#ff9a8a';
    if(typeof playSound === 'function') playSound('impact');
  }
}
/* 折扇六键统一入口：idx 0~3 = 出题键 1~4；idx 4~5 = 择答键 5/6 */
function poetPress(p, idx){
  if(!G || !p || p.dead) return;
  const st = poetState(p);
  if(!st) return;
  const now = G.t || 0;
  if(st.phase === 'locked' && now >= (st.lockUntil || 0)){ st.phase = 'idle'; st.reveal = null; }
  if(st.phase === 'locked'){
    const left = Math.max(0, (st.lockUntil || 0) - now);
    poetFloatText(p, '答错冷却中 · ' + left.toFixed(1) + 's 后可再出题', '#ffb0a0', 20);
    return;
  }
  if(idx < 4){
    if(st.phase === 'asking' && st.q){
      poetFloatText(p, '请先按 5 或 6 作答！', '#ffe9a8', 20);
      return;
    }
    if((p.cds[idx] || 0) > 0){
      poetFloatText(p, '此题冷却中 · ' + (p.cds[idx] || 0).toFixed(1) + 's', '#9fb4c7', 18);
      return;
    }
    const qp = poetPickQuestion(p);
    st.phase = 'asking';
    st.q = qp.q; st.correctKey = qp.correctKey;
    st.opt5 = qp.opt5; st.opt6 = qp.opt6;
    st.askedSkill = idx; st.askedAt = now;
    st.reveal = null; st.revealUntil = 0;
    p.cds[idx] = POET_CD;
    addEffect('skillSigil', p.x, p.y, 0.6, { kind:'fan', r:130, h:32, color:'#8ff0c8', color2:'#d0ffe8', color3:'#ffffff', spin:1 });
    addEffect('hitRing', p.x, p.y - 40, 0.3, { color:'#8ff0c8', r:52 });
    playSound('skillCast');
    poetFloatText(p, '出题！' + (idx + 1) + '号题：' + qp.q.f, '#d9fff0', 20);
    return;
  }
  if(st.phase !== 'asking' || !st.q){
    poetFloatText(p, '尚未出题 · 请先按 1~4 出题', '#9fb4c7', 18);
    return;
  }
  const key = idx + 1;                 /* 5 或 6 */
  const ok = (key === st.correctKey);
  if(!st.stats) st.stats = { right:0, wrong:0 };
  const comboBefore = Math.max(0, st.combo || 0);
  const rv = { f: st.q.f, s: st.q.s, t: st.q.t, a: st.q.a, ok: ok, correctKey: st.correctKey,
    comboBefore: comboBefore, combo: 0, frac: 0 };
  st.q = null; st.opt5 = null; st.opt6 = null; st.reveal = rv;
  if(ok){
    /* 连对递增：第1道20% → 第2道22% → 第3道25% → 第4道及以后30% */
    const ci = Math.min(comboBefore, POET_COMBO_FRACS.length - 1);
    st.combo = comboBefore + 1;
    st.maxCombo = Math.max(st.maxCombo || 0, st.combo);
    rv.combo = st.combo;
    rv.frac = POET_COMBO_FRACS[ci];
    st.stats.right++;
    st.phase = 'idle';
    st.revealUntil = now + 2.4;
    poetStrike(p, true, rv);
  } else {
    /* 答错：连对清零（下次答对重新从20%起算），固定扣5% */
    st.combo = 0;
    rv.combo = 0;
    rv.frac = POET_WRONG_FRAC;
    st.stats.wrong++;
    st.phase = 'locked';
    st.lockUntil = now + POET_WRONG_LOCK;
    st.revealUntil = now + POET_WRONG_LOCK;
    poetStrike(p, false, rv);
  }
}
/* 触屏技能按钮同步：出题时 1~4 变灰，5/6 显示下句选项；其余时候恢复原图标 */
function poetSyncButtons(p, num){
  if(!p || typeof document === 'undefined') return;
  const prefix = num === 1 ? 'p1' : 'p2';
  const w = (typeof WEAPONS !== 'undefined' && WEAPONS[p.weaponIdx]) || null;
  const isPoet = !!(w && w.id === 'poet');
  const st = p.poetQuiz;
  const now = (typeof G !== 'undefined' && G) ? (G.t || 0) : 0;
  if(st && st.phase === 'locked' && now >= (st.lockUntil || 0)) st.phase = 'idle';
  const asking = !!(isPoet && st && st.phase === 'asking' && st.q);
  const locked = !!(isPoet && st && st.phase === 'locked');
  const qTag = asking ? ('poet_choice_' + ((st.askedAt || 0).toFixed(3)) + '_' + st.askedSkill + '_') : '';
  const sig = isPoet ? ((asking ? ('A' + qTag + st.opt5 + '|' + st.opt6) : 'N') + (locked ? 'L' : '')) : 'X';
  let stale = false;
  if(asking){
    for(const i of [4, 5]){
      const el = document.getElementById(prefix + 'skill' + (i + 1));
      const txt = (i === 4 ? st.opt5 : st.opt6) || '';
      if(el && (el.dataset.iconFor !== (qTag + i) || !el.querySelector('.poet-choice-num') || el.textContent.indexOf(txt) < 0)) stale = true;
    }
  }
  if(p._poetDomSig === sig && !stale) return;
  p._poetDomSig = sig;
  let needRestore = false;
  for(let i = 0; i < 4; i++){
    const el = document.getElementById(prefix + 'skill' + (i + 1));
    if(!el) continue;
    el.classList.toggle('poet-locked', !!(isPoet && (asking || locked)));
  }
  for(const i of [4, 5]){
    const el = document.getElementById(prefix + 'skill' + (i + 1));
    if(!el) continue;
    if(isPoet && asking){
      const txt = (i === 4 ? st.opt5 : st.opt6) || '';
      el.classList.add('poet-choice');
      el.classList.remove('poet-locked');
      el.dataset.iconFor = qTag + i;
      el.innerHTML = '<span class="poet-choice-num">' + (i + 1) + '</span><span class="poet-choice-text">' + txt + '</span>';
    } else if(el.classList.contains('poet-choice') || (el.dataset.iconFor && el.dataset.iconFor.indexOf('poet_choice_') === 0)){
      el.classList.remove('poet-choice');
      el.innerHTML = '';
      el.dataset.iconFor = '';
      needRestore = true;
    }
  }
  if(needRestore && typeof window !== 'undefined' && typeof window.syncTouchSkillIcons === 'function'){
    try{ window.syncTouchSkillIcons(); }catch(e){}
  }
}
/* 非战斗/无题状态下的兜底清理：去掉残留的变灰与选项文本 */
function poetRestoreDOM(){
  try{
    if(typeof document === 'undefined') return;
    const playing = (typeof gameState !== 'undefined' && gameState === 'playing') && (typeof G !== 'undefined' && G);
    let active = false;
    if(playing){
      for(const p of [G.player, G.player2]){
        if(!p) continue;
        const w = WEAPONS[p.weaponIdx];
        if(w && w.id === 'poet' && p.poetQuiz && (p.poetQuiz.phase === 'asking' || p.poetQuiz.phase === 'locked')){ active = true; break; }
      }
    }
    if(active) return;
    let changed = false;
    for(const prefix of ['p1', 'p2']){
      for(let i = 0; i < 6; i++){
        const el = document.getElementById(prefix + 'skill' + (i + 1));
        if(!el) continue;
        if(el.classList.contains('poet-locked')){ el.classList.remove('poet-locked'); changed = true; }
        if(el.classList.contains('poet-choice')){
          el.classList.remove('poet-choice'); el.innerHTML = ''; el.dataset.iconFor = ''; changed = true;
        }
      }
    }
    if(changed && typeof window !== 'undefined' && typeof window.syncTouchSkillIcons === 'function' && typeof G !== 'undefined' && G){
      window.syncTouchSkillIcons();
    }
  }catch(e){}
}
if(typeof setInterval === 'function') setInterval(poetRestoreDOM, 400);

/* =====================================================================
   ★★★ v193 捶地鼠（mole）· 打地鼠反应玩法
   · 1~6 技能全部是敲击键（无蓝耗、无冷却）：头顶六个黑洞标 1~6，
     随机黑洞冒出老鼠头，按对应数字键敲中即可。
   · 每敲中一次：按目标最大生命扣 %（刷图：第1击4%，每连击+1%，封顶12%；
     ★v209 练习模式：第1击6%，之后按指数增长（每击 ×1.09），第10击13%，前10击累计约91%）；
     冒头窗口与出现间隔都会随连击变短（越打越快）；
     ★v207 练习模式连击达到 11 次，本击直接消灭目标（十一连必杀）。
   · 失败（敲错洞 / 没鼠时空锤 / 地鼠超时溜走）：连击清零、重新计数，
     之前已经扣掉的血量不返还（按已打中的次数结算）。
   ===================================================================== */
const MOLE_HOLES = 6;
const MOLE_BASE_FRAC = 0.04;        /* 第 1 击：目标最大生命 4% */
const MOLE_STEP_FRAC = 0.01;        /* 每多 1 连击 +1% */
const MOLE_CAP_FRAC = 0.12;         /* 单次封顶 12% */
const MOLE_KILL_COMBO = 11;         /* ★v207 练习模式：第 11 击本击必杀 */
const MOLE_PVP_BASE_FRAC = 0.06;    /* ★v209 练习第 1 击：6% 最大生命（提高起手） */
const MOLE_PVP_GROWTH_RATIO = 1.09; /* ★v209 指数增长：每多 1 连击 ×1.09（6%,6.5%,7.1%,…,第10击13%） */
const MOLE_PVP_CAP_FRAC = 1.0;      /* ★v209 公式封顶 100%（第 11 击由 killExec 直接秒杀） */
const MOLE_MOB_KILL_COMBO = 3;      /* ★v195 刷图：3 连击起小怪直接秒杀（Boss 仍按百分比扣血） */
const MOLE_WINDOW_BASE = 1.35;      /* 初始冒头停留时间(秒) */
const MOLE_WINDOW_STEP = 0.05;      /* 每连击缩短 0.05s */
const MOLE_WINDOW_MIN = 0.45;       /* 最短停留 0.45s */
const MOLE_GAP_BASE = 0.55;         /* 初始下一只出现间隔(秒) */
const MOLE_GAP_STEP = 0.03;         /* 每连击缩短 0.03s */
const MOLE_GAP_MIN = 0.18;          /* 最短间隔 0.18s */

function moleGameState(p){
  if(!p) return null;
  if(!p.moleGame || p.moleGame._G !== G){
    p.moleGame = { _G:G, nextAt:(G.t || 0) + 1.0, mouseUp:false, hole:-1, lastHole:-1, upAt:0, upUntil:0,
      combo:0, maxCombo:0, hits:0, misses:0, whiffUntil:0, feedback:'', fbUntil:0, fbColor:'#ffe9a8',
      swingAt:0, swingHit:false, swingKill:false, swingFacing:1, hammerHole:-1, hammerAt:0 };
  }
  return p.moleGame;
}
function moleWindow(combo){ return Math.max(MOLE_WINDOW_MIN, MOLE_WINDOW_BASE - MOLE_WINDOW_STEP * Math.max(0, combo | 0)); }
function moleGap(combo){ return Math.max(MOLE_GAP_MIN, MOLE_GAP_BASE - MOLE_GAP_STEP * Math.max(0, combo | 0)); }
/* ★v209 练习模式指数曲线：第1击6%，每多一连击 ×1.09，第10击13%，前10击累计约91%；
   第11击由 killExec 直接秒杀。刷图仍沿用 4% 起步、每连击 +1% 的原曲线。 */
function moleFracFor(n, isPvp){
  const k = Math.max(0, n - 1);
  if(isPvp) return Math.min(MOLE_PVP_CAP_FRAC, MOLE_PVP_BASE_FRAC * Math.pow(MOLE_PVP_GROWTH_RATIO, k));
  return Math.min(MOLE_CAP_FRAC, MOLE_BASE_FRAC + MOLE_STEP_FRAC * k);
}
/* 百分比文本：整数不带小数；练习模式 6.5%/7.1% 这类保留一位小数，让指数增长看得见 */
function molePctText(frac){
  if(typeof frac !== 'number' || !isFinite(frac)) return '0';
  const v = Math.round(frac * 1000) / 10;
  return (Math.abs(v - Math.round(v)) < 1e-9) ? String(Math.round(v)) : v.toFixed(1);
}
function molePlayerList(){
  const out = [];
  if(!G) return out;
  if(G.player && !G.player.dead) out.push(G.player);
  if(G.isPvp && G.player2 && !G.player2.dead) out.push(G.player2);
  return out;
}
/* 每帧推进：超时判负、到点冒新鼠（由 21_combat 每帧调用） */
function updateMoleGame(dt){
  if(!G) return;
  const now = G.t || 0;
  for(const p of molePlayerList()){
    const w = WEAPONS[p.weaponIdx];
    if(!w || w.id !== 'mole') continue;
    const st = moleGameState(p);
    if(!st) continue;
    if(st.mouseUp && now >= (st.upUntil || 0)){
      /* 地鼠溜走：连击中断（已造成的伤害保留） */
      const prev = st.combo || 0;
      st.mouseUp = false; st.hole = -1;
      st.misses = (st.misses || 0) + 1;
      st.combo = 0;
      st.feedback = prev > 0 ? ('地鼠溜走！连击×' + prev + ' 中断') : '地鼠溜走！';
      st.fbUntil = now + 1.0; st.fbColor = '#ff9a8a';
      st.nextAt = now + moleGap(0);
      if(typeof playSound === 'function') playSound('impact');
    }
    if(!st.mouseUp && now >= (st.nextAt || 0)){
      let h = Math.floor(Math.random() * MOLE_HOLES);
      if(MOLE_HOLES > 1 && h === st.lastHole) h = (h + 1 + Math.floor(Math.random() * (MOLE_HOLES - 1))) % MOLE_HOLES;
      st.hole = h; st.lastHole = h; st.mouseUp = true; st.upAt = now;
      st.upUntil = now + moleWindow(st.combo || 0);
    }
  }
}
/* ★v194 敲击演出：黑洞位置 / 目标落点 / 转身挥锤姿态（解决“按了数字没任何动作、敌人自己掉血”） */
function moleHolePos(p, idx){
  const sc = (typeof depthScale === 'function' ? depthScale(p.y) : 1) * (p.scale || 1);
  const gap = 30;
  const bx = p.x - gap * (MOLE_HOLES - 1) / 2;
  return { x: bx + idx * gap, y: (p.y || 0) - (p.h || 0) - 150 * sc };
}
function moleTargetOf(p){
  if(!G) return { x:(p.x || 0) + (p.facing || 1) * 180, y:p.y || 0, has:false };
  if(G.isPvp){
    const t = (p === G.player) ? G.player2 : G.player;
    if(t && !t.dead) return { x:t.x, y:t.y, has:true };
    return { x:p.x + (p.facing || 1) * 180, y:p.y, has:false };
  }
  let best = null, bd = 1e9;
  for(const e of G.enemies){
    if(!e || !e.alive) continue;
    const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y) * 0.5;
    if(d < bd){ bd = d; best = e; }
  }
  if(best) return { x:best.x, y:best.y, has:true };
  return { x:p.x + (p.facing || 1) * 180, y:p.y, has:false };
}
/* 抬臂→落锤的施法姿态（短促，不长时间锁移动） */
function moleSwingPose(p, dur){
  if(!p) return;
  p.action = { type:'cast', dur: dur || 0.19, t:0 };
  p.upperArmAng = 2.45; p.foreArmAng = -0.55; p.weaponAng = -0.25;
  skAt(85, ()=>{
    if(!G || !p || p.dead) return;
    p.upperArmAng = 0.42; p.foreArmAng = -0.28; p.weaponAng = 0.55;
  });
}
/* 敲中结算：按目标最大生命百分比真实伤害（刷图/PVP 同规则）；练习模式十一连直接消灭 */
function moleStrike(p, frac, killExec, tx, ty){
  if(!G || !p) return;
  const now = G.t || 0;
  if(tx === undefined || ty === undefined){
    const tg = skAim(p, 300);
    const s = skSpot(p, tg, 180, 900);
    tx = s.x; ty = s.y;
  }
  const f = killExec ? 1.0 : frac;
  if(G.isPvp){
    const tgt = (p === G.player) ? G.player2 : G.player;
    const budHp = (tgt && tgt.maxHp) ? tgt.maxHp : 3000;
    const bud = budHp * f;
    p.pvpBudget = { left: bud, until: now + 3, max: bud, burstUntil: now + 3 };
    meleeAoe(p, tx, ty, 280, Math.max(1, bud * 5), { kb: killExec ? 260 : 40, launch: killExec, noInvuln:true, trueHit:true });
  } else {
    for(const e of G.enemies){
      if(!e || !e.alive) continue;
      const dx = e.x - tx, dy = (e.y - ty) * 2.2;
      const rr = 280 + (e.radius || 26);
      if(dx * dx + dy * dy >= rr * rr) continue;
      const hpMax = Math.max(1, e.maxHp || e.hp || 1);
      const dmg = Math.max(1, Math.round(hpMax * f));
      damageEnemy(e, dmg, p, { ignoreDef: true, noCrit: true, ignoreBlock: true, trueHit: true, kb: killExec ? 260 : 80, launch: killExec });
    }
  }
}
/* ★v195 分身跃击：正确敲中时捶地鼠分身跳到每个敌人头顶，锤它头上的老鼠虚影；
   原先砸在敌人身上的大爆炸改成「分身落头顶 + 头顶虚影受击 + 该键招式的小型化表现」 */
function moleEnemyHead(e){
  const sc = (typeof depthScale === 'function' ? depthScale(e.y) : 1) * (e.scale || 1);
  let headH = 160;
  try{
    if(typeof monsterAtlasOf === 'function'){
      const m = monsterAtlasOf(e.typeKey);
      if(m && m.ready) headH = m.bodyWorld + 20;
    }
  }catch(err){}
  return { x:e.x, y:(e.y || 0) - (e.h || 0) - headH * sc, sc:sc };
}
function molePlayerHead(t){
  const sc = (typeof depthScale === 'function' ? depthScale(t.y) : 1) * (t.scale || 1);
  return { x:t.x, y:(t.y || 0) - (t.h || 0) - 176 * sc, sc:sc };
}
/* 分身锤中头顶地鼠虚影：通用金锤星芒 + 按下的键位的小型招式表现（落在头顶） */
function moleHeadSmashFx(keyIdx, it, big, now){
  if(!it || !it.ent || !it.head) return;
  const hd = it.head, ent = it.ent;
  const bigR = big ? 1.25 : 1.0;
  ent._moleHitAt = now;
  ent._moleHitBig = !!big;
  addEffect('hitRing', hd.x, hd.y, 0.28, { color:'#ffe9a8', r: 46 * bigR });
  addEffect('lightBloom', hd.x, hd.y - 6, 0.26, { r: 64 * bigR, rays:10, color:'#ffe9a8' });
  spawnParticles(hd.x, hd.y, big ? 12 : 7, { color:'#ffd166', spMin:80, spMax: big ? 300 : 210, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:5, grav:620, angle:-Math.PI / 2, spread:1.25 });
  if(keyIdx === 0){
    /* 1 锤击·一洞：头顶直接一记重锤（小爆） */
    addEffect('explosion', hd.x, hd.y, 0.34, { color:'#ffd166', r: 84 * bigR });
  } else if(keyIdx === 1){
    /* 2 钻地·二洞：砸中后沿敌人身侧崩出碎土 */
    addEffect('explosion', hd.x, hd.y, 0.30, { color:'#ffb04a', r: 70 * bigR });
    if(ent.y !== undefined) addEffect('groundCrack', ent.x, ent.y, 0.42, { color:'#c89a5a', angle: (hd.x >= 0 ? 0.2 : Math.PI - 0.2) });
  } else if(keyIdx === 2){
    /* 3 土刺·三洞：头顶锤出小土刺 + 碎石 */
    addEffect('explosion', hd.x, hd.y, 0.32, { color:'#c89a5a', r: 76 * bigR });
    addEffect('skyPillar', hd.x, hd.y + 10, 0.30, { color:'#c89a5a', r: 20, height: 96 });
    spawnParticles(hd.x, hd.y + 4, 6, { color:'#c89a5a', shape:'rock', spMin:100, spMax:260, lifeMin:0.3, lifeMax:0.55, sizeMin:2.5, sizeMax:5, grav:900, angle:-Math.PI / 2, spread:0.9 });
  } else if(keyIdx === 3){
    /* 4 穿山·四洞：头顶一道贯穿斩 */
    addEffect('slashArc', hd.x, hd.y - 10, 0.24, { color:'#ffd166', facing: (hd.x >= (it.refX || 0) ? 1 : -1), r: 70, size: big ? 1.25 : 1.0 });
    addEffect('explosion', hd.x, hd.y, 0.28, { color:'#ffe9a8', r: 64 * bigR });
  } else if(keyIdx === 4){
    /* 5 震荡·五洞：头顶一圈震荡波 */
    if(typeof ripple === 'function') ripple(hd.x, hd.y, 0.42, { r: 86 * bigR, rings: 2, gap: 0.16, color:'#ffd166', h: 0, flat: 0.55 });
    addEffect('explosion', hd.x, hd.y, 0.30, { color:'#ffb04a', r: 70 * bigR });
  } else {
    /* 6 地动·六洞：头顶小裂空 + 地震 */
    addEffect('explosion', hd.x, hd.y, 0.38, { color:'#ffd166', r: 96 * bigR });
    addEffect('skyCrack', hd.x, hd.y - 70, 0.42, { width: big ? 120 : 84, color:'#ffe9a8' });
  }
}
function moleLeapClones(p, targets, big, now, keyIdx){
  if(!G || !p || !targets || !targets.length) return 0;
  const wid = (WEAPONS[p.weaponIdx] && WEAPONS[p.weaponIdx].id) || 'mole';
  let cnt = 0;
  for(const it of targets){
    if(!it || !it.ent || !it.head) continue;
    if(cnt >= 10) break;
    const hd = it.head;
    const fdir = (hd.x >= p.x) ? 1 : -1;
    it.refX = p.x;
    /* 起跳半程残影（弧线） + 落在敌人头顶的分身（踩在虚影上方挥锤） */
    const midX = p.x + (hd.x - p.x) * 0.55, midY = p.y + (hd.y - p.y) * 0.55 - 52;
    addEffect('afterImage', midX, midY, 0.26, { color:'#ffe9a8', facing:fdir, spriteKey:wid, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.5 });
    addEffect('afterImage', hd.x, hd.y + 14, 0.38, { color:'#ffd166', facing:fdir, spriteKey:wid, weaponIdx:p.weaponIdx, anim:'skill', alpha:0.82 });
    moleHeadSmashFx(keyIdx || 0, it, big, now);
    cnt++;
  }
  return cnt;
}

/* ★v195 按键命中：角色侧/黑洞侧演出（招式名 + 脚下冲击 + 少量键位专属动作）；
   对敌特效改为「分身跃到敌人头顶锤老鼠虚影」由 moleLeapClones / moleHeadSmashFx 负责 */
const MOLE_KEY_NAMES = ['锤击·一洞', '钻地·二洞', '土刺·三洞', '穿山·四洞', '震荡·五洞', '地动·六洞'];
function moleKeyFx(p, keyIdx, killExec, hp0){
  if(!G || !p) return;
  const f = p.facing || 1;
  /* 招式名（释放的是哪一招） */
  spawnText(p.x, p.y - 150, 140, MOLE_KEY_NAMES[keyIdx] || '锤击', '#ffd9a8', 20);
  /* 角色脚下尘土 */
  addEffect('shockWave', p.x, p.y + 2, 0.26, { facing:f, r: keyIdx === 4 ? 104 : 92, color:'#ffd166' });
  /* 黑洞落锤环 + 碎金 */
  addEffect('hitRing', hp0.x, hp0.y - 24, 0.26, { color:'#ffe9a8', r: killExec ? 62 : 50 });
  spawnParticles(hp0.x, hp0.y - 28, killExec ? 14 : 8, { color:'#ffd166', spMin:80, spMax: killExec ? 340 : 240, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:5, grav:560 });
  /* 键位专属的“起手”小动作（只作用在角色自己/脚下，不再在敌人身上乱炸） */
  if(keyIdx === 1){
    addEffect('afterImage', p.x, p.y, 0.26, { color:'#ffb04a', facing:f });   /* 钻地：起手瞬影 */
  } else if(keyIdx === 3){
    addEffect('slashArc', p.x + f * 34, p.y - 54, 0.22, { color:'#ffd166', facing:f, r: 70, size: 1.0 }); /* 穿山：起手斩 */
  } else if(keyIdx === 4){
    if(typeof ripple === 'function') ripple(p.x, p.y, 0.40, { r: 120, rings: 2, gap: 0.16, color:'#ffd166', h: 0, flat: 0.5 }); /* 震荡：脚下震荡波 */
  } else if(keyIdx === 5){
    if(typeof skShake === 'function'){ skShake(killExec ? 16 : 8, 0.1, '#ffd166'); }  /* 地动：轻微震屏 */
  }
  if(typeof playSound === 'function') playSound(keyIdx >= 4 || killExec ? 'explosion' : 'impact');
}

/* 1~6 号键统一入口 */
function molePress(p, idx){
  if(!G || !p || p.dead) return;
  const st = moleGameState(p);
  if(!st) return;
  const now = G.t || 0;
  if(now < (st.whiffUntil || 0)) return;           /* 空锤硬直 */
  if(st.mouseUp && idx === st.hole){
    /* 敲中 */
    const holeIdx = st.hole;
    const n = (st.combo || 0) + 1;
    const killExec = (n >= MOLE_KILL_COMBO);   /* ★v207 达到 11 连击起本击必杀 */
    const frac = moleFracFor(n, G.isPvp);
    const pct = Math.round(frac * 100);
    st.combo = n; st.maxCombo = Math.max(st.maxCombo || 0, n); st.hits = (st.hits || 0) + 1;
    st.mouseUp = false; st.hole = -1;
    st.nextAt = now + moleGap(n);
    /* ① 角色动作：转向目标、抬臂落锤 + 残影 + 脚下冲击（让“人”真的在打） */
    const tg = moleTargetOf(p);
    const tx = tg.x, ty = tg.y;
    p.facing = (tx >= p.x) ? 1 : -1;
    st.swingAt = now; st.swingHit = true; st.swingKill = killExec; st.swingFacing = p.facing;
    st.hammerHole = holeIdx; st.hammerAt = now;
    moleSwingPose(p, 0.19);
    addEffect('afterImage', p.x, p.y, 0.22, { color:'#ffd166', facing:p.facing });
    addEffect('shockWave', p.x, p.y + 2, 0.26, { facing:p.facing, r: killExec ? 135 : 95, color:'#ffd166' });
    if(typeof playSound === 'function') playSound('swordSwing');
    /* ② 黑洞落锤 + ③ 按下的键位释放对应招式特效（1锤击/2钻地/3土刺/4穿山/5震荡/6地动） */
    const hp0 = moleHolePos(p, holeIdx);
    addEffect('explosion', hp0.x, hp0.y - 22, 0.30, { color:'#ffd166', r: killExec ? 100 : 72 });
    moleKeyFx(p, idx, killExec, hp0);
    /* ④ 结算与分身跃击：
       练习模式 → 单体：6% 起步按指数增长（第 10 击 13%，前 10 击累计 91%），11 连本击直接消灭（100%）
       刷图 → 全图：分身跃到每个敌人头顶锤它的老鼠虚影；小怪 3 连起直接秒杀，Boss 始终按百分比扣血 */
    if(G.isPvp){
      const tgt = (p === G.player) ? G.player2 : G.player;
      if(tgt && !tgt.dead) moleLeapClones(p, [{ ent:tgt, head:molePlayerHead(tgt) }], killExec, now, idx);
      moleStrike(p, frac, killExec, tx, ty);
      st.feedback = killExec ? ('十一连击 · 直接消灭！') : ('连击×' + n + ' · 扣除 ' + molePctText(frac) + '% 最大生命');
      st.fbColor = killExec ? '#ffd166' : '#ffe9a8';
    } else {
      const alive = [];
      let anyMob = false, anyBoss = false;
      for(const e of G.enemies){
        if(!e || !e.alive) continue;
        const isBoss = !!(e.def && e.def.boss);
        if(isBoss) anyBoss = true; else anyMob = true;
        alive.push({ e:e, isBoss:isBoss, hd:moleEnemyHead(e), f:(!isBoss && n >= MOLE_MOB_KILL_COMBO) ? 1.0 : frac });
      }
      moleLeapClones(p, alive.map(o => ({ ent:o.e, head:o.hd })), n >= MOLE_MOB_KILL_COMBO, now, idx);
      for(const o of alive){
        const hpMax = Math.max(1, o.e.maxHp || o.e.hp || 1);
        const lethal = o.f >= 1;
        const dmg = Math.max(1, Math.round(hpMax * o.f));
        damageEnemy(o.e, dmg, p, { ignoreDef: true, noCrit: true, ignoreBlock: true, trueHit: true, kb: lethal ? 240 : 80, launch: lethal });
      }
      if(anyMob && n >= MOLE_MOB_KILL_COMBO){
        st.feedback = '连击×' + n + ' · 秒杀小怪！' + (anyBoss ? (' Boss -' + pct + '%') : '');
        st.fbColor = '#ffd166';
      } else if(anyBoss && !anyMob){
        st.feedback = '连击×' + n + ' · Boss 扣除 ' + pct + '% 最大生命';
        st.fbColor = '#ffe9a8';
      } else {
        st.feedback = '连击×' + n + ' · 扣除 ' + pct + '% 最大生命';
        st.fbColor = '#ffe9a8';
      }
    }
    st.fbUntil = now + 0.85;
    const bigFirstMobKill = (!G.isPvp && n === MOLE_MOB_KILL_COMBO && (st.feedback || '').indexOf('秒杀小怪') >= 0);
    const bigHit = killExec || bigFirstMobKill;
    if(typeof skShake === 'function') skShake(bigHit ? 12 : 5, bigHit ? 0.1 : 0.05, '#ffd166');
    G.flash = Math.max(G.flash || 0, bigHit ? 0.16 : 0.05); G.hitFlashColor = '#ffe9a8';
    spawnText(p.x, p.y - 172, 160, bigHit ? ('敲中×' + n + ' · ' + (killExec ? '必杀！' : '秒杀小怪！')) : ('敲中！连击×' + n), bigHit ? '#ffd166' : '#ffe9a8', 22);
    if(typeof fxHitstop === 'function' && bigHit) fxHitstop(0.06);
  } else {
    /* 失败：敲错洞 / 空锤 → 连击清零，重新计数（已扣血量保留） */
    const wasUp = !!(st.mouseUp && idx !== st.hole);
    const prev = st.combo || 0;
    st.combo = 0; st.misses = (st.misses || 0) + 1;
    st.mouseUp = false; st.hole = -1;
    st.whiffUntil = now + 0.3;
    st.feedback = wasUp ? '敲错洞了！连击中断' : (prev > 0 ? ('打空了！连击×' + prev + ' 中断') : '打空了！');
    st.fbUntil = now + 0.9; st.fbColor = '#ff9a8a';
    st.nextAt = now + moleGap(0);
    st.swingAt = now; st.swingHit = false; st.swingKill = false; st.swingFacing = p.facing || 1;
    st.hammerAt = 0;
    moleSwingPose(p, 0.14);
    if(typeof playSound === 'function') playSound('swordSwing');
    const hx2 = p.x + (p.facing || 1) * 42, hy2 = p.y - 70;
    addEffect('hitRing', hx2, hy2, 0.22, { color:'#9aa4ad', r:30 });
    spawnParticles(hx2, hy2 + 20, 4, { color:'#9aa4ad', spMin:30, spMax:110, lifeMin:0.18, lifeMax:0.4, sizeMin:2, sizeMax:4, grav:420 });
    spawnText(p.x, p.y - 172, 150, st.feedback, '#ff9a8a', 20);
    if(typeof playSound === 'function') playSound('impact');
  }
}

/* =====================================================================
   ★★★ v194 狼毫笔（painter）· 丹青临摹（书法手写临摹玩法）
   · 1~5 技能 = 楷书 / 隶书 / 行书 / 魏碑 / 圆体 五种字体的随机汉字临摹；
     6 技能 = 狂草临摹（最难，伤害 ×1.35，冷却 20 秒；★v201 狂草字形：重斜 + 飞动扭曲）
   · 按下任意键：弹出宣纸米字格手写区（仅此职业出现），格中淡红字帖为范字，
     鼠标左键或手指在格内摹写，写好后点「完成」评分（★v204 取消书写时间限制，不再自动交卷）
   · 评分 = 覆盖度 × 准确度 调和平均 × 墨量约束（乱涂超墨会打折），按像的程度分四档
     ★v203 伤害上调：神似 34% / 形似 22% / 尚可 10% / 走形 2.5%（狂草 ×1.35，封顶 40%）；练习模式再 ×0.42
   · ★v203 评分防刷分：准确度权重 0.55 高于覆盖度 0.45，墨量超过范字 1.5 倍或占格超过 50% 重罚；神似 92/形似 80/尚可 60
   · 刷图与练习模式同一规则，百分比真实伤害（穿透无敌帧/闪避/替身/格挡）
   · 书写期间「凝神」：自身受到的伤害 -60%（damagePlayer / damagePvpPlayer 接 painterFocusUntil）
   ===================================================================== */
const PAINTER_BOX = 300;                 /* 手写区逻辑尺寸 */
const PAINTER_GRID = 64;                 /* 评分栅格边长 */
const PAINTER_INK_TOL = 2.2;             /* ★v201 覆盖/准确判定容差收紧（原 2.6）：只有贴合字帖才算覆盖/准确 */
const PAINTER_INK_RATIO_LIMIT = 1.5;     /* ★v203 玩家墨量相对范字超过 1.5 倍开始扣分，堵住涂满格子刷分 */
const PAINTER_FILL_LIMIT = 0.50;         /* ★v203 玩家墨迹占整格超过 50% 直接重罚 */
const PAINTER_BRUSH = 11;                /* 笔画粗细（逻辑尺寸） */
const PAINTER_FRAC_CAP = 0.40;           /* 单次扣血上限（草书神似） */
const PAINTER_PVP_FRAC_MULT = 0.42;      /* ★v203 练习模式（PvP）伤害 ×0.42：神似约14%/形似9%/尚可4%/走形1%，狂草封顶约17%；六字全神似合计约91%，仍留约9%血 */
const PAINTER_STYLES = [
  { id:'kai',  name:'楷书', cd:12, mult:1.00, time:6.5, bold:false, tf:{ sx:1.00, sy:1.00, skew:0,     rot:0 },
    font:'"KaiTi","STKaiti","Kaiti SC","楷体","BiauKai","SimSun",serif' },
  { id:'li',   name:'隶书', cd:12, mult:1.05, time:6.5, bold:false, tf:{ sx:1.16, sy:0.80, skew:-0.02, rot:0 },
    font:'"LiSu","STLiti","Libian SC","Baoli SC","隶书","STKaiti","KaiTi",serif' },
  { id:'xing', name:'行书', cd:12, mult:1.10, time:6.5, bold:false, tf:{ sx:1.04, sy:0.96, skew:-0.15, rot:0 },
    font:'"STXingkai","Xingkai SC","华文行楷","KaiTi","STKaiti",serif' },
  { id:'wei',  name:'魏碑', cd:12, mult:1.05, time:6.5, bold:true,  tf:{ sx:1.02, sy:1.00, skew:0.02,  rot:0 },
    font:'"STXinwei","Weibei SC","华文新魏","SimHei","Microsoft YaHei",sans-serif' },
  { id:'yuan', name:'圆体', cd:12, mult:1.00, time:6.5, bold:false, tf:{ sx:0.98, sy:0.98, skew:0,     rot:0 },
    font:'"YouYuan","Yuanti SC","幼圆","PingFang SC","Microsoft YaHei",sans-serif' },
  { id:'cao',  name:'狂草', cd:20, mult:1.35, time:7.5, bold:false, kuangcao:true, tf:{ sx:1.22, sy:0.80, skew:-0.46, rot:-0.10 },
    font:'"STXingkai","Xingkai SC","华文行楷","FZShuTi","方正舒体","Hannotate SC","HanziPen SC","KaiTi",serif' }
];
const PAINTER_GRADES = [
  /* ★v201 评分收紧：神似需 92 分（几乎和字帖完全重合）、形似 80 分、尚可 60 分，普通临摹多为尚可/形似 */
  { min:0.92, name:'神似', frac:0.34, color:'#ffd166' },
  { min:0.80, name:'形似', frac:0.22, color:'#ffb0c8' },
  { min:0.60, name:'尚可', frac:0.10, color:'#8fd0ff' },
  { min:0.00, name:'走形', frac:0.025, color:'#9fb4c7' }
];
/* 题库：常用、笔画适中的汉字（同一局内尽量不重复） */
const PAINTER_CHARS = [
  '一','二','三','十','人','大','小','山','木','火','水','日','月','田','土','王',
  '玉','石','门','刀','力','心','禾','竹','米','雨','云','风','花','草','天','地',
  '春','秋','冬','雪','书','画','龙','虎','鸟','鱼','诗','酒','中','上','下','牛',
  '羊','马','车','金','江','河','海','光','明','白','目','手','口','生','正','永'
];
let _painterRecent = [];
const _painterTplCache = {};
const _painterTolCache = {};

function painterPlayerList(){
  const out = [];
  if(!G) return out;
  if(G.player && !G.player.dead) out.push(G.player);
  if(G.isPvp && G.player2 && !G.player2.dead) out.push(G.player2);
  return out;
}
function painterState(p){
  if(!p) return null;
  if(!p.cds) p.cds = [0, 0, 0, 0, 0, 0];
  if(!p.painterQuiz || p.painterQuiz._G !== G){
    p.painterQuiz = { _G:G, phase:'idle', styleIdx:-1, char:'', startedAt:0, deadline:0,
      strokes:[], cur:null, lastMoveAt:0, score:0, cov:0, prec:0, amount:0,
      grade:'', gradeColor:'#9fb4c7', frac:0, styleName:'', result:null, resultUntil:0 };
  }
  return p.painterQuiz;
}
function painterPickChar(){
  const all = PAINTER_CHARS;
  if(!G) return all[Math.floor(Math.random() * all.length)];
  if(!G._painterUsed) G._painterUsed = {};
  let pool = [];
  for(let i = 0; i < all.length; i++){ if(!G._painterUsed[i]) pool.push(i); }
  if(!pool.length){
    G._painterUsed = {}; pool = [];
    for(let i = 0; i < all.length; i++) pool.push(i);
  }
  let fresh = [];
  for(const i of pool){ if(_painterRecent.indexOf(i) < 0) fresh.push(i); }
  if(!fresh.length) fresh = pool;
  const id = fresh[Math.floor(Math.random() * fresh.length)];
  G._painterUsed[id] = 1;
  _painterRecent.push(id);
  while(_painterRecent.length > 20) _painterRecent.shift();
  return all[id];
}
/* 生成范字（同字+同字体缓存）：big 用于字帖显示，mask/ink 用于评分 */
/* ★v201 狂草字形：把已绘好的范字按水平条带做"波浪错位 + 左低右高斜向拉伸"，
   让字形笔势奔放连绵、大小错落，区别于行书/楷书（字帖与评分掩码共用同一结果） */
function painterKuangcaoWarp(cv, N){
  try{
    const tmp = document.createElement('canvas'); tmp.width = N; tmp.height = N;
    const tc = tmp.getContext('2d');
    tc.drawImage(cv, 0, 0);
    const c2 = cv.getContext('2d');
    c2.clearRect(0, 0, N, N);
    const band = Math.max(2, Math.round(N / 48));
    for(let y = 0; y < N; y += band){
      const h = Math.min(band, N - y);
      const u = y / N;
      const dx = Math.sin(u * Math.PI * 2.4 + 0.5) * (N * 0.040)
               + Math.sin(u * Math.PI * 6.1) * (N * 0.015)
               - (u - 0.5) * (N * 0.085);
      c2.drawImage(tmp, 0, y, N, h, dx, y, N, h);
    }
  }catch(err){}
}
function painterBuildTemplate(char, styleIdx){
  const style = PAINTER_STYLES[styleIdx] || PAINTER_STYLES[0];
  const N = PAINTER_BOX;
  const big = document.createElement('canvas');
  big.width = N; big.height = N;
  const c = big.getContext('2d');
  c.clearRect(0, 0, N, N);
  c.save();
  c.translate(N / 2, N / 2);
  const tf = style.tf || {};
  if(tf.rot) c.rotate(tf.rot);
  if(tf.skew) c.transform(1, 0, tf.skew, 1, 0, 0);
  c.scale(tf.sx || 1, tf.sy || 1);
  const fs = Math.round(N * 0.70);
  c.font = (style.bold ? 'bold ' : '') + fs + 'px ' + style.font;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#000';
  c.fillText(char, 0, fs * 0.02);
  if(style.bold){
    c.lineWidth = Math.max(2, fs * 0.022); c.strokeStyle = '#000'; c.lineJoin = 'round';
    c.strokeText(char, 0, fs * 0.02);
  }
  c.restore();
  if(style.kuangcao) painterKuangcaoWarp(big, N);
  /* 降采样到 64 栅格提取墨迹掩码 */
  const W = PAINTER_GRID;
  const sm = document.createElement('canvas'); sm.width = W; sm.height = W;
  const sc = sm.getContext('2d');
  sc.drawImage(big, 0, 0, W, W);
  const data = sc.getImageData(0, 0, W, W).data;
  const mask = new Uint8Array(W * W);
  let ink = 0;
  for(let i = 0; i < W * W; i++){
    if(data[i * 4 + 3] > 40){ mask[i] = 1; ink++; }
  }
  return { big:big, mask:mask, ink:ink, w:W };
}
function painterTemplate(char, styleIdx){
  const key = styleIdx + '|' + char;
  if(!_painterTplCache[key]){
    try{ _painterTplCache[key] = painterBuildTemplate(char, styleIdx); }
    catch(err){ return { big:null, mask:new Uint8Array(PAINTER_GRID * PAINTER_GRID), ink:1, w:PAINTER_GRID }; }
  }
  return _painterTplCache[key];
}
/* 把玩家笔迹栅格化成 64×64 掩码（与范字同一尺度） */
function painterStrokesToMask(strokes){
  const W = PAINTER_GRID, N = PAINTER_BOX;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = W;
  const c = cv.getContext('2d');
  c.clearRect(0, 0, W, W);
  const k = W / N;
  c.strokeStyle = '#000'; c.fillStyle = '#000';
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = Math.max(1.2, PAINTER_BRUSH * k);
  for(const s of (strokes || [])){
    if(!s || !s.length) continue;
    if(s.length === 1){
      c.beginPath(); c.arc(s[0].x * k, s[0].y * k, PAINTER_BRUSH * k * 0.5, 0, Math.PI * 2); c.fill();
      continue;
    }
    c.beginPath(); c.moveTo(s[0].x * k, s[0].y * k);
    for(let i = 1; i < s.length; i++) c.lineTo(s[i].x * k, s[i].y * k);
    c.stroke();
  }
  const data = c.getImageData(0, 0, W, W).data;
  const mask = new Uint8Array(W * W);
  let ink = 0;
  for(let i = 0; i < W * W; i++){
    if(data[i * 4 + 3] > 40){ mask[i] = 1; ink++; }
  }
  return { mask:mask, ink:ink, w:W };
}
function painterTolOffsets(r){
  const key = r.toFixed(2);
  if(_painterTolCache[key]) return _painterTolCache[key];
  const out = []; const R = Math.ceil(r);
  for(let dy = -R; dy <= R; dy++){
    for(let dx = -R; dx <= R; dx++){
      if(dx * dx + dy * dy <= r * r) out.push([dx, dy]);
    }
  }
  _painterTolCache[key] = out;
  return out;
}
/* 双掩码比对：覆盖度(范字墨迹被玩家笔迹盖住多少) + 准确度(玩家墨迹落在范字附近多少) */
function painterCompareMasks(T, P, w){
  w = w || PAINTER_GRID;
  const N = w * w;
  let tInk = 0, pInk = 0;
  for(let i = 0; i < N; i++){ if(T[i]) tInk++; if(P[i]) pInk++; }
  if(!tInk || !pInk) return { score:0, cov:0, prec:0, amount:0, tInk:tInk, pInk:pInk };
  const offs = painterTolOffsets(PAINTER_INK_TOL);
  let covHit = 0, precHit = 0;
  for(let y = 0; y < w; y++){
    for(let x = 0; x < w; x++){
      const i = y * w + x;
      if(T[i]){
        for(const o of offs){
          const nx = x + o[0], ny = y + o[1];
          if(nx < 0 || ny < 0 || nx >= w || ny >= w) continue;
          if(P[ny * w + nx]){ covHit++; break; }
        }
      }
      if(P[i]){
        for(const o of offs){
          const nx = x + o[0], ny = y + o[1];
          if(nx < 0 || ny < 0 || nx >= w || ny >= w) continue;
          if(T[ny * w + nx]){ precHit++; break; }
        }
      }
    }
  }
  const cov = covHit / tInk;
  const prec = precHit / pInk;
  /* ★v203 反“涂满格子”：准确度权重高于覆盖度，覆盖字帖但乱涂其他地方不再拿高分 */
  const base = (cov > 0 && prec > 0) ? (Math.pow(cov, 0.45) * Math.pow(prec, 0.55)) : 0;
  /* 墨量约束：真实临摹墨量不应超过范字 1.5 倍，超出按比例扣分 */
  const ratio = pInk / tInk;
  const amount = ratio <= PAINTER_INK_RATIO_LIMIT ? 1 : Math.max(0.15, PAINTER_INK_RATIO_LIMIT / ratio);
  /* ★v203 满格惩罚：墨迹占整格超过 50% 时继续压低，随手擦满整格必为走形 */
  const fill = pInk / N;
  const fillPenalty = fill <= PAINTER_FILL_LIMIT ? 1 : Math.max(0.15, PAINTER_FILL_LIMIT / fill);
  const score = Math.max(0, Math.min(1, Math.pow(base * amount * fillPenalty, 1.35)));
  return { score:score, cov:cov, prec:prec, amount:amount, fill:fill, fillPenalty:fillPenalty, tInk:tInk, pInk:pInk };
}
function painterGradeFor(score, styleIdx){
  let g = PAINTER_GRADES[PAINTER_GRADES.length - 1];
  for(const x of PAINTER_GRADES){ if(score >= x.min){ g = x; break; } }
  const style = PAINTER_STYLES[styleIdx] || PAINTER_STYLES[0];
  /* ★v199 练习模式（PvP）每字伤害下调；★v201 再降为 ×0.5（6 字全神似合计约 92%，不会 6 字直接打死满血对手） */
  const modeMul = (typeof G !== 'undefined' && G && G.isPvp) ? PAINTER_PVP_FRAC_MULT : 1;
  const frac = Math.min(PAINTER_FRAC_CAP * modeMul, g.frac * (style.mult || 1) * modeMul);
  return { name:g.name, frac:frac, color:g.color, score:score };
}
function painterScore(p, st){
  const tpl = painterTemplate(st.char, st.styleIdx);
  const pm = painterStrokesToMask(st.strokes || []);
  return painterCompareMasks(tpl.mask, pm.mask, PAINTER_GRID);
}
/* 评分后的伤害结算与演出（刷图/练习统一按目标最大生命百分比，真实伤害） */
function painterStrike(p, frac, res){
  if(!G || !p) return;
  const now = G.t || 0;
  const tg = skAim(p, 300);
  const s = skSpot(p, tg, 180, 900);
  const tx = s.x, ty = s.y;
  const st = painterState(p);
  const strong = res.name === '神似';
  const weak = res.name === '走形';
  if(G.isPvp){
    const tgt = (p === G.player) ? G.player2 : G.player;
    const budHp = (tgt && tgt.maxHp) ? tgt.maxHp : 3000;
    const bud = budHp * frac;
    p.pvpBudget = { left: bud, until: now + 3, max: bud, burstUntil: now + 3 };
    meleeAoe(p, tx, ty, strong ? 280 : (weak ? 140 : 220), Math.max(1, bud * 5), { kb: strong ? 300 : 40, launch: strong, noInvuln:true, trueHit:true });
  } else {
    const R = strong ? 280 : (weak ? 140 : 220);
    for(const e of G.enemies){
      if(!e || !e.alive) continue;
      const dx = e.x - tx, dy = (e.y - ty) * 2.2;
      const rr = R + (e.radius || 26);
      if(dx * dx + dy * dy >= rr * rr) continue;
      const hpMax = Math.max(1, e.maxHp || e.hp || 1);
      const dmg = Math.max(1, Math.round(hpMax * frac));
      damageEnemy(e, dmg, p, { ignoreDef: true, noCrit: true, ignoreBlock: true, trueHit: true, kb: strong ? 240 : 40, launch: strong });
    }
  }
  const col = res.color || '#ffb0c8';
  if(!weak){
    addEffect('skillSigil', tx, ty, 0.8, { kind:'scroll', r:155, h:40, color:col, color2:'#20242e', color3:'#ffe8ea', spin:1.3 });
    addEffect('inkStroke', tx, ty - 24, 0.6, { color:'#20242e', color2:col, w:280, h:64, angle:rand(-0.3, 0.3) });
    addEffect('explosion', tx, ty, strong ? 0.62 : 0.46, { color:col, r: strong ? 240 : 160 });
    addEffect('shockWave', tx, ty + 2, 0.5, { facing:p.facing || 1, r: strong ? 300 : 190, color:col });
    if(strong){
      addEffect('lightBloom', tx, ty - 50, 0.32, { r:150, rays:14, color:'#ffe9a8' });
      addEffect('groundCrack', tx, ty, 0.55, { color:col, angle:rand(-0.3, 0.3) });
      if(typeof ripple === 'function') ripple(tx, ty, 0.8, { r:230, rings:3, gap:0.1, color:col, h:60 });
      if(typeof fxHitstop === 'function') fxHitstop(0.05);
    }
    spawnParticles(tx, ty - 60, strong ? 20 : 11, { color:col, spMin:90, spMax: strong ? 420 : 260, lifeMin:0.25, lifeMax:0.6, sizeMin:2, sizeMax:6, grav:520, angle:-Math.PI / 2, spread:1.2 });
    if(typeof skShake === 'function') skShake(strong ? 14 : 8, strong ? 0.1 : 0.07, col);
    G.flash = Math.max(G.flash || 0, strong ? 0.18 : 0.08); G.hitFlashColor = col;
    if(typeof playSound === 'function') playSound(strong ? 'explosion' : 'skillCast');
  } else {
    addEffect('inkStroke', tx, ty, 0.45, { color:'#2a2a2a', color2:'#8a93a8', w:140, h:34, angle:rand(-0.5, 0.5) });
    addEffect('hitRing', tx, ty, 0.28, { color:'#9fb4c7', r:44 });
    if(typeof skShake === 'function') skShake(4, 0.05, '#9fb4c7');
    if(typeof playSound === 'function') playSound('impact');
  }
  spawnText(tx, ty - 176, 160, res.name + ' ' + Math.round(res.score * 100) + '分', col, strong ? 32 : 26);
  spawnText(tx, ty - 138, 136, '临摹 · ' + res.styleName + '「' + res.char + '」', '#ffe8ea', 22);
  spawnText(tx, ty - 106, 130, '扣除 ' + Math.round(frac * 100) + '% 最大生命', col, 20);
  if(st){ st.result = res; st.resultUntil = now + 2.6; }
}
/* 1~6 号键统一入口：按下即出题弹字帖（无蓝耗，各字体独立冷却） */
function painterPress(p, idx){
  if(!G || !p || p.dead) return;
  const st = painterState(p);
  if(!st) return;
  const now = G.t || 0;
  const style = PAINTER_STYLES[idx] || PAINTER_STYLES[0];
  if(st.phase === 'drawing'){
    spawnText(p.x, p.y - 170, 140, '正在临摹「' + st.char + '」，先完成手头这一字', '#ffb0c8', 18);
    return;
  }
  if((p.cds[idx] || 0) > 0){
    spawnText(p.x, p.y - 170, 140, style.name + '临摹冷却中 · ' + (p.cds[idx]).toFixed(1) + 's', '#9fb4c7', 18);
    return;
  }
  const ch = painterPickChar();
  st.phase = 'drawing';
  st.styleIdx = idx; st.styleName = style.name; st.char = ch;
  st.startedAt = now; st.deadline = 0; st.lastMoveAt = 0;   /* ★v204 不设截止时间，书写多久由玩家决定 */
  st.strokes = []; st.cur = null;
  st.score = 0; st.cov = 0; st.prec = 0; st.amount = 0; st.grade = ''; st.frac = 0;
  st.result = null; st.resultUntil = 0;
  p.cds[idx] = style.cd;                          /* 独立冷却，不走通用冷却/蓝耗 */
  p.painterFocusUntil = Infinity;   /* ★v204 凝神减伤贯穿整个不限时书写过程，点「完成」才结束 */
  spawnText(p.x, p.y - 170, 140, '丹青临摹 · ' + style.name + '「' + ch + '」', '#ffb0c8', 20);
  addEffect('skillSigil', p.x, p.y, 0.7, { kind:'scroll', r:130, h:34, color:'#ff7a8a', color2:'#20242e', color3:'#ffe8ea', spin:1.1 });
  if(typeof playSound === 'function') playSound('skillCast');
  if(typeof PainterPad !== 'undefined' && PainterPad) PainterPad.open(p);
}
/* 提交（点「完成」）：评分 → 按像的程度结算；★v204 不再有倒计时自动提交 */
function painterFinish(p){
  if(!G || !p) return;
  const st = painterState(p);
  if(!st || st.phase !== 'drawing') return;
  st.cur = null;
  if(typeof PainterPad !== 'undefined' && PainterPad && PainterPad.isOpen() && PainterPad.player() === p) PainterPad.close();
  const hasStroke = (st.strokes || []).some(s => s && s.length);
  if(!hasStroke){
    st.phase = 'idle';
    st.strokes = [];
    p.painterFocusUntil = 0;   /* ★v204 作废也立即收掉凝神减伤 */
    spawnText(p.x, p.y - 160, 150, '未落笔 · 本轮临摹作废', '#9fb4c7', 20);
    return;
  }
  let cmp;
  try{ cmp = painterScore(p, st); }
  catch(err){ cmp = { score:0, cov:0, prec:0, amount:0 }; }
  const grade = painterGradeFor(cmp.score, st.styleIdx);
  st.score = cmp.score; st.cov = cmp.cov; st.prec = cmp.prec; st.amount = cmp.amount;
  st.grade = grade.name; st.gradeColor = grade.color; st.frac = grade.frac;
  st.phase = 'idle';
  p.painterFocusUntil = 0;   /* ★v204 交卷后凝神减伤结束 */
  const res = { name:grade.name, frac:grade.frac, color:grade.color, score:cmp.score, cov:cmp.cov, prec:cmp.prec,
    amount:cmp.amount, char:st.char, styleName:st.styleName, styleIdx:st.styleIdx };
  st.strokes = [];
  painterStrike(p, grade.frac, res);
}
/* 每帧推进：面板与状态同步（由 21_combat 调用）；★v204 不按时间自动交卷 */
function updatePainterGame(dt){
  if(!G) return;
  const now = G.t || 0;
  for(const p of painterPlayerList()){
    const st = p.painterQuiz;
    if(!st || st._G !== G) continue;
    /* ★v204 书写不限时：仅在死亡或离开书写态时收尾，避免凝神减伤残留 */
    if(p.dead && st.phase === 'drawing'){ st.phase = 'idle'; st.strokes = []; }
    if(st.phase !== 'drawing' && p.painterFocusUntil === Infinity) p.painterFocusUntil = 0;
  }
  if(typeof PainterPad !== 'undefined' && PainterPad && PainterPad.isOpen()){
    const pp = PainterPad.player();
    const st = pp && pp.painterQuiz;
    if(!pp || pp.dead || !st || st._G !== G || st.phase !== 'drawing') PainterPad.close();
    else PainterPad.updateTimer(now);
  }
}

/* =====================================================================
   手写临摹面板（DOM 覆盖层，仅狼毫笔按下技能时出现；支持手指/触屏手写 与 鼠标左键书写）
   - 独立 canvas：宣纸底 + 米字格 + 淡红字帖 + 玩家墨迹
   - pointerdown 仅接受鼠标左键、单指；事件全部拦截，不穿透到游戏画布与技能栏
   - 按钮：撤销一笔 / 清空 / 完成（★v204 点完成才提交，不限时）
   ===================================================================== */
const PainterPad = (function(){
  let root = null, cv = null, cx = null, titleEl = null, timeEl = null, tipEl = null;
  let curP = null, drawingId = null, lastPt = null, lastTimerTxt = '';
  function inDoc(){ return (typeof document !== 'undefined' && document && document.body); }
  function stNow(){
    if(!curP) return null;
    const st = painterState(curP);
    return (st && st.phase === 'drawing') ? st : null;
  }
  function ensure(){
    if(root || !inDoc()) return !!root;
    root = document.createElement('div');
    root.id = 'painterPad';
    root.innerHTML =
      '<div class="pp-card">' +
        '<div class="pp-head"><span class="pp-title">丹青临摹 · <b id="ppStyle">楷书</b></span><span class="pp-timer" id="ppTimer">不限时</span></div>' +
        '<div class="pp-stage"><canvas id="ppCanvas" width="300" height="300"></canvas></div>' +
        '<div class="pp-tip" id="ppTip">左键/手指摹写 · 写完点「完成」</div>' +
        '<div class="pp-btns">' +
          '<button type="button" id="ppUndo">撤销一笔</button>' +
          '<button type="button" id="ppClear">清空</button>' +
          '<button type="button" id="ppDone">完成</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);
    cv = root.querySelector('#ppCanvas');
    cx = cv.getContext('2d');
    titleEl = root.querySelector('#ppStyle');
    timeEl = root.querySelector('#ppTimer');
    tipEl = root.querySelector('#ppTip');
    /* 事件拦截：面板内所有指针/触摸/鼠标事件不冒泡到游戏层 */
    ['pointerdown','pointermove','pointerup','pointercancel','mousedown','mousemove','mouseup','touchstart','touchmove','touchend','click'].forEach(function(ev){
      root.addEventListener(ev, function(e){ e.stopPropagation(); }, { passive:false });
    });
    root.addEventListener('contextmenu', function(e){ e.preventDefault(); });
    const undo = root.querySelector('#ppUndo'), clr = root.querySelector('#ppClear'), done = root.querySelector('#ppDone');
    undo.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation();
      const st = stNow(); if(st && st.strokes.length){ st.strokes.pop(); st.cur = null; redraw(); }
    });
    clr.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation();
      const st = stNow(); if(st){ st.strokes = []; st.cur = null; redraw(); }
    });
    done.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation();
      if(curP && curP.painterQuiz && curP.painterQuiz.phase === 'drawing') painterFinish(curP);
    });
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('lostpointercapture', function(e){ if(drawingId === e.pointerId) endStroke(e); });
    if(typeof window !== 'undefined' && window.addEventListener){
      window.addEventListener('resize', function(){
        if(root && root.classList.contains('on') && curP){ try{ placeCard(curP); }catch(err){} }
      });
    }
    return true;
  }
  /* ★v198 把面板卡片定位到「技能1键」旁边（P1 放 1 键右侧、P2 镜像放左侧，底边与 1 键底部齐平；
     旁边空间不够就退到 1 键正上方；找不到按钮时退回自己一侧的屏幕底部）。全屏 / 手机 / 双人同屏都贴手。 */
  function placeCard(p){
    if(!root) return;
    const card = root.querySelector('.pp-card');
    if(!card) return;
    const who = (typeof G !== 'undefined' && G && G.player2 && p === G.player2) ? 2 : 1;
    const vw = (typeof window !== 'undefined' && window.innerWidth) || 1280;
    const vh = (typeof window !== 'undefined' && window.innerHeight) || 720;
    let r = null;
    try{
      const btn = document.getElementById(who === 2 ? 'p2skill1' : 'p1skill1');
      if(btn){
        const b = btn.getBoundingClientRect();
        if(b.width > 0 && b.height > 0) r = b;
      }
    }catch(err){}
    const cw = card.offsetWidth || 150, ch = card.offsetHeight || 210;
    let left, top;
    if(!r){
      left = (who === 2) ? (vw - cw - 14) : 14;
      top = vh - ch - 96;
    } else if(who === 2){
      left = r.left - cw - 8;
      if(left < 8){ left = r.left + r.width / 2 - cw / 2; top = r.top - ch - 6; }
      else top = r.bottom - ch;
    } else {
      left = r.right + 8;
      if(left + cw > vw - 8){ left = r.left + r.width / 2 - cw / 2; top = r.top - ch - 6; }
      else top = r.bottom - ch;
    }
    top = Math.max(8, Math.min(vh - ch - 8, top));
    left = Math.max(8, Math.min(vw - cw - 8, left));
    card.style.position = 'fixed';
    card.style.bottom = 'auto';
    card.style.left = Math.round(left) + 'px';
    card.style.top = Math.round(top) + 'px';
  }
  function evPt(e){
    const r = cv.getBoundingClientRect();
    const w = r.width || 1, h = r.height || 1;
    return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / w)) * PAINTER_BOX,
             y: Math.max(0, Math.min(1, (e.clientY - r.top) / h)) * PAINTER_BOX };
  }
  function onDown(e){
    const st = stNow();
    if(!st) return;
    if(e.pointerType === 'mouse' && e.button !== 0) return;       /* 鼠标只认左键 */
    if(drawingId !== null) return;                                /* 已有笔在写，忽略第二指 */
    e.preventDefault(); e.stopPropagation();
    try{ cv.setPointerCapture(e.pointerId); }catch(err){}
    drawingId = e.pointerId;
    const pt = evPt(e);
    st.cur = [pt];
    st.strokes.push(st.cur);
    st.lastMoveAt = G ? (G.t || 0) : 0;
    lastPt = pt;
    redraw();
  }
  function onMove(e){
    if(drawingId === null || drawingId !== e.pointerId) return;
    const st = stNow();
    if(!st || !st.cur) return;
    e.preventDefault(); e.stopPropagation();
    const pt = evPt(e);
    if(lastPt && Math.abs(pt.x - lastPt.x) + Math.abs(pt.y - lastPt.y) < 1.6) return;
    st.cur.push(pt);
    st.lastMoveAt = G ? (G.t || 0) : 0;
    lastPt = pt;
    redraw();
  }
  function endStroke(e){
    if(drawingId === null || (e && drawingId !== e.pointerId)) return;
    drawingId = null; lastPt = null;
    const st = stNow();
    if(st) st.cur = null;
    redraw();
  }
  function onUp(e){
    if(drawingId === null || drawingId !== e.pointerId) return;
    if(e.cancelable) e.preventDefault();
    e.stopPropagation();
    try{ cv.releasePointerCapture(e.pointerId); }catch(err){}
    endStroke(e);
  }
  function sizeCanvas(){
    if(!cv) return;
    const r = cv.getBoundingClientRect();
    const css = Math.max(140, Math.round(r.width || 300));
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const px = Math.round(css * dpr);
    if(cv.width !== px || cv.height !== px){ cv.width = px; cv.height = px; }
  }
  function redraw(){
    if(!cv || !cx) return;
    const st = stNow();
    if(!st) return;
    try{ sizeCanvas(); }catch(err){}
    const S = PAINTER_BOX;
    const k = cv.width / S;
    cx.setTransform(k, 0, 0, k, 0, 0);
    cx.clearRect(0, 0, S, S);
    /* 宣纸底 */
    cx.fillStyle = '#f7efe0';
    cx.fillRect(0, 0, S, S);
    /* 米字格 */
    cx.strokeStyle = 'rgba(190,90,100,0.55)'; cx.lineWidth = 1.6;
    cx.strokeRect(6, 6, S - 12, S - 12);
    cx.save();
    cx.strokeStyle = 'rgba(190,90,100,0.36)'; cx.lineWidth = 1;
    cx.setLineDash([7, 6]);
    cx.beginPath();
    cx.moveTo(S / 2, 6); cx.lineTo(S / 2, S - 6);
    cx.moveTo(6, S / 2); cx.lineTo(S - 6, S / 2);
    cx.moveTo(6, 6); cx.lineTo(S - 6, S - 6);
    cx.moveTo(S - 6, 6); cx.lineTo(6, S - 6);
    cx.stroke();
    cx.restore();
    /* 淡红范字（字帖） */
    try{
      const tpl = painterTemplate(st.char, st.styleIdx);
      if(tpl && tpl.big){
        cx.save();
        cx.globalAlpha = 0.50;
        cx.drawImage(tpl.big, 0, 0, S, S);
        cx.restore();
      }
    }catch(err){}
    /* 玩家墨迹 */
    cx.strokeStyle = '#16161e'; cx.fillStyle = '#16161e';
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    cx.lineWidth = PAINTER_BRUSH;
    cx.globalAlpha = 0.94;
    for(const s of (st.strokes || [])){
      if(!s || !s.length) continue;
      if(s.length === 1){
        cx.beginPath(); cx.arc(s[0].x, s[0].y, PAINTER_BRUSH * 0.5, 0, Math.PI * 2); cx.fill();
        continue;
      }
      cx.beginPath(); cx.moveTo(s[0].x, s[0].y);
      for(let i = 1; i < s.length; i++) cx.lineTo(s[i].x, s[i].y);
      cx.stroke();
    }
    cx.globalAlpha = 1;
    cx.setTransform(1, 0, 0, 1, 0, 0);
  }
  function open(p){
    if(!ensure()) return;
    curP = p; drawingId = null; lastPt = null; lastTimerTxt = '';
    root.classList.add('on');
    try{ placeCard(p); }catch(err){}
    const st = painterState(p);
    if(titleEl) titleEl.textContent = (st && st.styleName) || '';
    if(tipEl) tipEl.textContent = (st && st.styleIdx === 5)
      ? '狂草最奔放难摹（伤害×1.35）· 写完点「完成」'
      : '左键/手指摹写 · 写完点「完成」';
    if(timeEl){ timeEl.textContent = '不限时'; timeEl.style.color = '#ffe8ea'; }
    redraw();
    if(typeof requestAnimationFrame === 'function'){
      try{ requestAnimationFrame(function(){ if(root && root.classList.contains('on')) redraw(); }); }catch(err){}
    }
  }
  function close(){
    if(root) root.classList.remove('on');
    curP = null; drawingId = null; lastPt = null;
  }
  /* ★v204 已取消倒计时：保留函数签名供主循环调用，但不再显示或推进剩余秒数 */
  function updateTimer(now){}
  return { open:open, close:close, redraw:redraw, updateTimer:updateTimer,
    isOpen:function(){ return !!(root && root.classList.contains('on')); },
    player:function(){ return curP; } };
})();
