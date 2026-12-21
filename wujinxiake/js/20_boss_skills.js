/* ===== 敌人专属技能 ===== */
/* ★ Boss技能特效统一降量降亮（按教室大屏弱机基准）：
   粒子数量全局 ×0.4（FX_PSCALE.boss），单粒尺寸封顶 7，
   光环/剑气等特效的 r/size 封顶，防止「超级大超级亮」的观感与开销 */
function bspawn(x, y, n, o){
  o = o || {};
  if(o.sizeMax !== undefined && o.sizeMax > 7) o = Object.assign({}, o, { sizeMax: 7 });
  window.__fxSrc = 'boss';
  spawnParticles(x, y, n, o);
  window.__fxSrc = 'player';
}
function bfx(type, x, y, dur, extra){
  extra = extra || {};
  let e2 = extra;
  if((extra.r !== undefined && extra.r > 55) || (extra.size !== undefined && extra.size > 2.2)){
    e2 = Object.assign({}, extra);
    if(e2.r !== undefined && e2.r > 55) e2.r = 55;
    if(e2.size !== undefined && e2.size > 2.2) e2.size = 2.2;
  }
  window.__fxSrc = 'boss';
  addEffect(type, x, y, dur, e2);
  window.__fxSrc = 'player';
}

function enemySwordSlash(){
  /* 敌人剑技：快速三连斩 */
  const e = currentSkillCaster; if(!e) return;
  const p = G.player; if(!p || p.dead) return;
  const atkVal = e.atk;
  e.facing = p.x>e.x?1:-1;
  
  for(let i=0;i<3;i++){
    setTimeout(()=>{
      if(!G || gameState!=='playing' || !e.alive) return;
      playSound('swordSwing');
      const slashX = e.x+e.facing*(80+i*30);
      const slashY = e.y;
      bfx('slashArc', slashX, slashY, 0.25, {facing:e.facing, color:'#ff4444', size:1.5, typeStr:'stab'});
      
      /* 伤害判定 */
      if(Math.abs(p.x-slashX)<80 && Math.abs((p.y-slashY)*2.2)<50 && p.invuln<=0){
        damagePlayer(atkVal*0.8);
      }
      bspawn(slashX, slashY-30, 3, {color:'#ff4444', angle:e.facing>0?0:Math.PI, spread:0.5, spMin:100, spMax:250, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:5, grav:300});
    }, i*150);
  }
}

function enemyBladeCharge(){
  /* 敌人刀技：冲锋斩击 */
  const e = currentSkillCaster; if(!e) return;
  const p = G.player; if(!p || p.dead) return;
  const atkVal = e.atk;
  e.facing = p.x>e.x?1:-1;
  
  /* 冲锋 */
  const chargeDist = 200;
  const startX = e.x;
  const targetX = Math.min(Math.max(e.x+e.facing*chargeDist, WORLD_L+120), WORLD_R);
  
  bfx('slashArc', e.x+e.facing*60, e.y, 0.4, {facing:e.facing, color:'#ff6600', size:2.0, typeStr:'blade'});
  spawnText(e.x, e.y, 120, '冲锋!', '#ff6600', 20);
  
  /* 移动敌人 */
  const chargeSteps = 10;
  for(let i=0;i<chargeSteps;i++){
    setTimeout(()=>{
      if(!G || gameState!=='playing' || !e.alive) return;
      e.x = startX + (targetX-startX)*(i/chargeSteps);
      bspawn(e.x, e.y, 2, {color:'#ff6600', angle:-Math.PI/2, spread:0.8, spMin:50, spMax:150, lifeMin:0.2, lifeMax:0.4, sizeMin:3, sizeMax:6, grav:400});
    }, i*30);
  }
  
  /* 最终斩击 */
  setTimeout(()=>{
    if(!G || gameState!=='playing' || !e.alive) return;
    playSound('bladeSwing');
    bfx('slashArc', e.x+e.facing*80, e.y, 0.35, {facing:e.facing, color:'#ff6600', size:2.5, typeStr:'blade'});
    
    if(Math.abs(p.x-e.x)<120 && Math.abs((p.y-e.y)*2.2)<60 && p.invuln<=0){
      damagePlayer(atkVal*1.5);
      if((p.armorT||0) <= 0){ p.launchT = 0.3; p.vy = -300; p.h = Math.max(p.h, 1); }
    }
    
    bspawn(e.x+e.facing*80, e.y-30, 5, {color:'#ff6600', angle:e.facing>0?0:Math.PI, spread:0.8, spMin:150, spMax:350, lifeMin:0.3, lifeMax:0.6, sizeMin:3, sizeMax:7, grav:400});
    G.shake = Math.max(G.shake, 12);
  }, 350);
}

function enemySpearThrust(){
  /* 敌人枪技：远程枪刺 */
  const e = currentSkillCaster; if(!e) return;
  const p = G.player; if(!p || p.dead) return;
  const atkVal = e.atk;
  e.facing = p.x>e.x?1:-1;
  
  playSound('spearThrust');
  
  /* 发射枪气 */
  const projX = e.x+e.facing*50;
  const projY = e.y-30;
  G.projectiles.push({ kind:'realSpear', x:projX, y:projY, h:50, vx:e.facing*800, vy:0, life:1.0, w:90, hh:40, dmg:atkVal*1.2, pierce:1, hitSet:new Set(), color:'#ffaa00', facing:e.facing, rot:Math.atan2(0,e.facing*800), owner:e });
  
  bfx('spearLine', e.x, e.y, 0.2, {facing:e.facing, color:'#ffaa00'});
  bspawn(projX, projY, 4, {color:'#ffaa00', angle:e.facing>0?0:Math.PI, spread:0.4, spMin:150, spMax:350, lifeMin:0.2, lifeMax:0.4, sizeMin:3, sizeMax:6, grav:0});
}

function enemyFistWave(){
  /* 敌人拳技：气功波 */
  const e = currentSkillCaster; if(!e) return;
  const p = G.player; if(!p || p.dead) return;
  const atkVal = e.atk;
  e.facing = p.x>e.x?1:-1;
  
  playSound('skillCast');
  spawnText(e.x, e.y, 120, '气功波!', '#ff3300', 18);
  
  /* 蓄力 */
  for(let i=0;i<10;i++){
    setTimeout(()=>{
      if(!G || gameState!=='playing' || !e.alive) return;
      const a = (i/10)*TAU;
      const r = 30-i*2;
      bspawn(e.x+e.facing*40+Math.cos(a)*r, e.y-50+Math.sin(a)*r*0.5, 1, {color:'#ff3300', angle:Math.atan2(e.y-50-(e.y-50+Math.sin(a)*r*0.5), e.x+e.facing*40-(e.x+e.facing*40+Math.cos(a)*r)), spread:0.3, spMin:50, spMax:120, lifeMin:0.2, lifeMax:0.4, sizeMin:3, sizeMax:6, grav:-50});
    }, i*30);
  }
  
  /* 发射气功波 */
  setTimeout(()=>{
    if(!G || gameState!=='playing' || !e.alive) return;
    playSound('explosion');
    G.projectiles.push({ kind:'qiBomb', x:e.x+e.facing*50, y:e.y-50, h:50, vx:e.facing*600, vy:0, life:1.5, w:100, hh:80, dmg:atkVal*1.8, pierce:2, hitSet:new Set(), color:'#ff3300', facing:e.facing, owner:e });
    
    bspawn(e.x+e.facing*50, e.y-50, 7, {color:'#ff3300', angle:e.facing>0?0:Math.PI, spread:0.6, spMin:150, spMax:400, lifeMin:0.3, lifeMax:0.6, sizeMin:4, sizeMax:8, grav:0});
    bfx('hitRing', e.x+e.facing*50, e.y-50, 0.3, {color:'#ff3300', r:40});
  }, 350);
}

const ENEMY_SKILL_FUNCS = {
  sword:[enemySwordSlash, enemySwordSlash, enemySwordSlash],
  blade:[enemyBladeCharge, enemyBladeCharge, enemyBladeCharge],
  spear:[enemySpearThrust, enemySpearThrust, enemySpearThrust],
  fist:[enemyFistWave, enemyFistWave, enemyFistWave]
};

/* ============ BOSS专属技能系统 ============ */
/* 每个Boss有3个独特技能，带可见轨迹可躲避 */
/* ★ v47 秘境 Boss 技能伤害系数
   秘境的 Boss 攻击基数本来就是普通关的十余倍（bossAtkMul 21.5~24 × 难度 ×2），
   而技能倍率还是按普通关的 ×2.5~×4.5 设计的 —— 两个「高倍率」叠在一起就过载了。
   所以按 Boss 的攻击基数分档压缩：基数越高压得越狠（最低 0.5 折）。
     7 倍级秘境 → ×1.00（本来就不至于秒杀，不动）
     12 倍级　  → ×0.81
     17 倍级　  → ×0.65
     21.5 倍级　→ ×0.50
   普通关卡完全不受影响。 */
function _bossSkillDamp(){
  const lvl = (G && G.currentLvlCfg) || null;
  if(!lvl || !lvl.isAbyss) return 1;
  const m = lvl.bossAtkMul || 0;
  return Math.max(0.5, Math.min(1, 1.25 - m * 0.035));
}
function _bDmg(dmg){
  const p = G.player;
  if(p && !p.dead && p.invuln<=0) damagePlayer(dmg * _bossSkillDamp());
}
function _bDmgAoe(cx,cy,r,dmg,opt){
  const p = G.player;
  if(p && !p.dead && p.invuln<=0){
    if(Math.abs(p.x-cx)<r && Math.abs((p.y-cy)*2.2)<r*0.6){
      damagePlayer(dmg * _bossSkillDamp());
      if((p.armorT||0) <= 0){
        if(opt&&opt.kb) p.kx = (Math.sign(p.x-cx)||1)*opt.kb;
        if(opt&&opt.launch){ p.launchT=0.4; p.vy=-400; p.h=Math.max(p.h,1); }
      }
    }
  }
}

/* ---- 山贼头目(brute): 震地斩 / 旋风斩 / 冲锋斩 ---- */
function boss_brute_slam(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,180,'震 地 斩','#ff6600',30);
  bfx('enemyCastRing',e.x,e.y,0.6,{color:'#ff6600'});
  for(let i=0;i<15;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    bspawn(e.x+rand(-40,40),e.y-rand(10,60),4,{color:'#ff6600',angle:-Math.PI/2,spread:1,spMin:60,spMax:200,lifeMin:0.3,lifeMax:0.6,sizeMin:3,sizeMax:7,grav:400});
  },i*30);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    const tx=e.x+e.facing*120;
    bfx('hitRing',tx,e.y,0.5,{color:'#ff6600',r:75});
    bfx('groundCrack',tx,e.y,1.0,{angle:e.facing>0?0:Math.PI,color:'#ff6600'});
    for(let i=0;i<20;i++) bspawn(tx+rand(-60,60),e.y-rand(0,30),5,{color:i%2?'#ff6600':'#ffaa00',angle:-Math.PI/2,spread:1.5,spMin:100,spMax:400,lifeMin:0.4,lifeMax:0.8,sizeMin:3,sizeMax:8,grav:600});
    _bDmgAoe(tx,e.y,130,e.atk*2.5,{kb:200,launch:true});
    G.shake=Math.max(G.shake,18);
  },500);
}
function boss_brute_spin(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,180,'旋 风 斩','#ff4400',28);
  e.action={type:'enemySkill',t:0,dur:1.8,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.4,{color:'#ff4400'});
  const hits=8, interval=120;
  for(let i=0;i<hits;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const a=i*(TAU/hits);
      playSound('swordSwing');
      bfx('slashArc',e.x+Math.cos(a)*60,e.y+Math.sin(a)*20,0.25,{facing:Math.cos(a)>0?1:-1,color:'#ff4400',size:2.0,typeStr:'blade'});
      _bDmgAoe(e.x+Math.cos(a)*80,e.y+Math.sin(a)*30,70,e.atk*1.2,{kb:100});
      bspawn(e.x+Math.cos(a)*70,e.y-30+Math.sin(a)*20,2,{color:'#ff4400',angle:a,spread:0.8,spMin:80,spMax:250,lifeMin:0.2,lifeMax:0.5,sizeMin:3,sizeMax:6,grav:300});
    },400+i*interval);
  }
}
function boss_brute_charge(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,180,'冲 锋 斩','#ff2200',30);
  bfx('enemyCastRing',e.x,e.y,0.4,{color:'#ff2200'});
  const startX=e.x, targetX=clamp(e.x+e.facing*350,WORLD_L+100,WORLD_R-100);
  for(let i=0;i<12;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    e.x=lerp(startX,targetX,i/12);
    bspawn(e.x,e.y,2,{color:'#ff2200',angle:e.facing>0?Math.PI:0,spread:0.6,spMin:60,spMax:180,lifeMin:0.2,lifeMax:0.4,sizeMin:3,sizeMax:6,grav:200});
    _bDmgAoe(e.x,e.y,60,e.atk*0.8,{kb:80});
  },i*40);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('bladeSwing');
    bfx('slashArc',e.x+e.facing*60,e.y,0.4,{facing:e.facing,color:'#ff2200',size:3.0,typeStr:'blade'});
    _bDmgAoe(e.x+e.facing*60,e.y,100,e.atk*3.0,{kb:250,launch:true});
    G.shake=Math.max(G.shake,15);
  },500);
}

/* ---- 巨熊王(bear): 熊掌拍地 / 野蛮冲锋 / 怒吼 ---- */
function boss_bear_slam(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,200,'熊 掌 拍 地','#cc6600',32);
  bfx('enemyCastRing',e.x,e.y,0.8,{color:'#cc6600'});
  for(let i=0;i<20;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const a=i*0.6,r=50-i*2;
    bspawn(e.x+e.facing*40+Math.cos(a)*r,e.y-50+Math.sin(a)*r*0.4,2,{color:i%3===0?'#dbe4e8':i%3===1?'#cc6600':'#884400',spread:0.5,spMin:40,spMax:120,lifeMin:0.3,lifeMax:0.5,sizeMin:4,sizeMax:9,grav:-60});
  },i*25);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    const tx=e.x+e.facing*100;
    for(let r=0;r<4;r++) setTimeout(()=>{
      if(!G||gameState!=='playing')return;
      bfx('hitRing',tx,e.y,0.5,{color:r%2?'#cc6600':'#ffaa00',r:60+r*40});
    },r*80);
    bfx('groundCrack',tx,e.y,1.2,{angle:e.facing>0?0:Math.PI,color:'#cc6600'});
    _bDmgAoe(tx,e.y,150,e.atk*3.0,{kb:250,launch:true});
    for(let i=0;i<30;i++) bspawn(tx+rand(-80,80),e.y-rand(0,40),5,{color:'#cc6600',angle:-Math.PI/2,spread:1.5,spMin:100,spMax:500,lifeMin:0.4,lifeMax:1.0,sizeMin:4,sizeMax:10,grav:700});
    G.shake=Math.max(G.shake,25);
  },600);
}
function boss_bear_charge(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,200,'野 蛮 冲 锋','#ff4400',32);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#ff4400'});
  const startX=e.x, targetX=clamp(e.x+e.facing*450,WORLD_L+120,WORLD_R-120);
  for(let i=0;i<15;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    e.x=lerp(startX,targetX,i/15);
    bspawn(e.x,e.y,2,{color:i%2?'#ff4400':'#cc6600',angle:e.facing>0?Math.PI:0,spread:0.8,spMin:80,spMax:250,lifeMin:0.2,lifeMax:0.5,sizeMin:4,sizeMax:8,grav:300});
    _bDmgAoe(e.x,e.y,70,e.atk*1.0,{kb:120});
    G.shake=Math.max(G.shake,6);
  },i*35);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    _bDmgAoe(e.x+e.facing*50,e.y,120,e.atk*3.5,{kb:300,launch:true});
    bfx('slashArc',e.x+e.facing*50,e.y,0.4,{facing:e.facing,color:'#ff4400',size:3.5,typeStr:'blade'});
    G.shake=Math.max(G.shake,20);
  },550);
}
function boss_bear_roar(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,200,'怒 吼','#ffaa00',34);
  bfx('enemyCastRing',e.x,e.y,0.8,{color:'#ffaa00'});
  for(let i=0;i<30;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const a=i*0.4,r=30+i*3;
    bspawn(e.x+Math.cos(a)*r,e.y-50+Math.sin(a)*r*0.3,2,{color:i%3===0?'#dbe4e8':i%3===1?'#ffaa00':'#ff6600',angle:a,spread:0.5,spMin:60,spMax:200,lifeMin:0.4,lifeMax:0.8,sizeMin:4,sizeMax:10,grav:-100});
  },i*25);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    for(let r=0;r<5;r++) setTimeout(()=>{
      if(!G||gameState!=='playing')return;
      bfx('hitRing',e.x,e.y,0.6,{color:r%2?'#ffaa00':'#ff6600',r:60+r*50});
    },r*60);
    _bDmgAoe(e.x,e.y,250,e.atk*2.0,{kb:350,launch:true});
    G.shake=Math.max(G.shake,20);
  },700);
}

/* ---- 骷髅将军(skeleton): 骨矛雨 / 死亡剑气 / 骨盾 ---- */
function boss_skeleton_spears(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,180,'骨 矛 雨','#aacc88',30);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#aacc88'});
  const px=G.player.x;
  for(let i=0;i<8;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      playSound('spearThrust');
      const tx=px+rand(-120,120), sy=-50;
      const ty=G.player.y;
      const flightTime=0.4;
      G.projectiles.push({kind:'realSpear',x:tx,y:sy,h:60,vx:0,vy:(ty-sy)/flightTime,life:flightTime+0.1,w:80,hh:40,dmg:e.atk*1.5,pierce:1,hitSet:new Set(),color:'#aacc88',facing:1,rot:Math.PI/2,owner:e});
      bspawn(tx,sy,2,{color:'#aacc88',angle:Math.PI/2,spread:0.3,spMin:50,spMax:150,lifeMin:0.2,lifeMax:0.4,sizeMin:2,sizeMax:5,grav:200});
    },300+i*120);
  }
}
function boss_skeleton_slash(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,180,'死 亡 剑 气','#88ff88',30);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#88ff88'});
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('bladeSwing');
    for(let i=0;i<3;i++){
      setTimeout(()=>{
        if(!G||gameState!=='playing'||!e.alive)return;
        const dist=100+i*80;
        G.projectiles.push({kind:'flameWave',x:e.x+e.facing*dist,y:e.y-20,h:50,vx:e.facing*600,vy:0,life:0.8,w:120,hh:100,dmg:e.atk*1.8,pierce:2,hitSet:new Set(),color:'#88ff88',facing:e.facing,owner:e,trail:true});
        bfx('slashArc',e.x+e.facing*dist,e.y-20,0.3,{facing:e.facing,color:'#88ff88',size:2.5,typeStr:'blade'});
      },i*150);
    }
  },400);
}
function boss_skeleton_shield(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,180,'骨 盾','#ccddaa',28);
  e.blocking=3.0;
  bfx('enemyCastRing',e.x,e.y,0.8,{color:'#ccddaa'});
  bfx('hitRing',e.x,e.y,1.5,{color:'#aacc88',r:60});
  for(let i=0;i<20;i++){
    const a=i*(TAU/20);
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      bspawn(e.x+Math.cos(a)*50,e.y-40+Math.sin(a)*20,1,{color:'#ccddaa',angle:a+Math.PI,spread:0.3,spMin:30,spMax:80,lifeMin:0.5,lifeMax:1.0,sizeMin:3,sizeMax:6,grav:-50});
    },i*30);
  }
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    for(let i=0;i<12;i++){
      const a=i*(TAU/12);
      G.projectiles.push({kind:'realSpear',x:e.x+Math.cos(a)*40,y:e.y-40+Math.sin(a)*15,h:40,vx:Math.cos(a)*500,vy:Math.sin(a)*200,life:0.8,w:60,hh:30,dmg:e.atk*1.2,pierce:1,hitSet:new Set(),color:'#aacc88',facing:Math.cos(a)>0?1:-1,rot:a,owner:e});
    }
    bfx('hitRing',e.x,e.y,0.5,{color:'#88ff88',r:90});
  },2500);
}

/* ---- 千年树妖(tree_demon): 藤蔓缠绕 / 毒雾 / 树根突刺 ---- */
function boss_tree_vines(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,180,'藤 蔓 缠 绕','#44aa22',30);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#44aa22'});
  const px=G.player.x, py=G.player.y;
  for(let i=0;i<6;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const sx=e.x+rand(-30,30), sy=e.y;
      const tx=px+rand(-80,80), ty=py;
      bfx('groundCrack',tx,ty,0.8,{angle:Math.atan2(ty-sy,tx-sx),color:'#44aa22'});
      for(let j=0;j<10;j++){
        const frac=j/10;
        setTimeout(()=>{
          if(!G||gameState!=='playing')return;
          const vx=lerp(sx,tx,frac), vy=lerp(sy,ty,frac);
          bspawn(vx,vy,1,{color:j%2?'#44aa22':'#66cc44',angle:-Math.PI/2,spread:0.5,spMin:20,spMax:60,lifeMin:0.3,lifeMax:0.6,sizeMin:3,sizeMax:6,grav:-80});
        },j*30);
      }
      setTimeout(()=>{
        if(!G||gameState!=='playing')return;
        _bDmgAoe(tx,ty,60,e.atk*1.5,{kb:60});
        bfx('hitRing',tx,ty,0.3,{color:'#44aa22',r:40});
      },350);
    },300+i*200);
  }
}
function boss_tree_poison(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,180,'毒 雾','#aa44ff',30);
  bfx('enemyCastRing',e.x,e.y,0.6,{color:'#aa44ff'});
  const cx=e.x, cy=e.y;
  bfx('groundFire',cx,cy,3.0,{size:180,color:'#aa44ff'});
  for(let t=0;t<6;t++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      _bDmgAoe(cx,cy,180,e.atk*0.8);
      for(let i=0;i<15;i++){
        const a=rand(0,TAU),r=rand(20,160);
        bspawn(cx+Math.cos(a)*r,cy-rand(10,80),3,{color:i%3===0?'#cc66ff':i%3===1?'#aa44ff':'#8822cc',angle:-Math.PI/2,spread:1,spMin:20,spMax:80,lifeMin:0.4,lifeMax:0.8,sizeMin:4,sizeMax:10,grav:-60});
      }
    },500+t*400);
  }
}
function boss_tree_roots(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,180,'树 根 突 刺','#664422',30);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#664422'});
  const px=G.player.x;
  for(let i=0;i<5;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const tx=px+rand(-150,150);
      bfx('groundCrack',tx,e.y,0.6,{angle:-Math.PI/2,color:'#664422'});
      for(let j=0;j<8;j++){
        setTimeout(()=>{
          if(!G||gameState!=='playing')return;
          bspawn(tx+rand(-15,15),e.y-j*15,4,{color:j%2?'#664422':'#886644',angle:-Math.PI/2,spread:0.4,spMin:40,spMax:120,lifeMin:0.3,lifeMax:0.6,sizeMin:3,sizeMax:7,grav:-100});
        },j*25);
      }
      setTimeout(()=>{
        if(!G||gameState!=='playing')return;
        _bDmgAoe(tx,e.y,70,e.atk*2.0,{kb:100,launch:true});
        playSound('impact');
      },200);
    },300+i*250);
  }
}

/* ---- 远古青龙(dragon): 龙息 / 龙卷 / 天降雷 ---- */
function boss_dragon_breath(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,200,'龙 息','#44ddff',34);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#44ddff'});
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    G.projectiles.push({kind:'flameWave',x:e.x+e.facing*60,y:e.y-20,h:60,vx:e.facing*700,vy:0,life:1.5,w:200,hh:150,dmg:e.atk*1.2,pierce:99,hitSet:new Set(),color:'#44ddff',facing:e.facing,owner:e,trail:true});
    for(let i=0;i<25;i++){
      setTimeout(()=>{
        if(!G||gameState!=='playing')return;
        bspawn(e.x+e.facing*(80+i*20),e.y-20+rand(-30,30),5,{color:i%3===0?'#dbe4e8':i%3===1?'#44ddff':'#2288cc',angle:e.facing>0?0:Math.PI,spread:0.6,spMin:60,spMax:200,lifeMin:0.3,lifeMax:0.6,sizeMin:4,sizeMax:10,grav:100});
      },i*30);
    }
  },400);
}
function boss_dragon_tornado(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,200,'龙 卷','#22ccaa',32);
  e.action={type:'enemySkill',t:0,dur:2.5,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.6,{color:'#22ccaa'});
  const cx=e.x, cy=e.y;
  for(let t=0;t<12;t++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const a=t*1.2, r=80+t*10;
      for(let i=0;i<8;i++){
        const pa=a+i*(TAU/8);
        bspawn(cx+Math.cos(pa)*r,cy-40+Math.sin(pa)*r*0.3,1,{color:i%2?'#22ccaa':'#44eecc',angle:pa+Math.PI/2,spread:0.4,spMin:40,spMax:120,lifeMin:0.3,lifeMax:0.6,sizeMin:3,sizeMax:7,grav:-80});
      }
      _bDmgAoe(cx+Math.cos(a)*r,cy,80,e.atk*0.6,{kb:150});
      bfx('hitRing',cx+Math.cos(a)*r,cy,0.2,{color:'#22ccaa',r:50});
    },400+t*150);
  }
}
function boss_dragon_thunder(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,200,'天 降 雷','#ffff44',34);
  bfx('enemyCastRing',e.x,e.y,0.6,{color:'#ffff44'});
  const px=G.player.x, py=G.player.y;
  for(let i=0;i<4;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const tx=px+rand(-100,100), ty=py;
      bfx('lightning',tx,-50,0.5,{endX:tx,endY:ty,color:'#ffff44',width:6});
      playSound('thunder');
      setTimeout(()=>{
        if(!G||gameState!=='playing')return;
        _bDmgAoe(tx,ty,100,e.atk*1.5,{kb:200,launch:true});
        bfx('explosion',tx,ty,0.5,{r:72,color:'#ffff44'});
        for(let j=0;j<15;j++) bspawn(tx+rand(-40,40),ty-rand(0,30),4,{color:j%2?'#ffff44':'#dbe4e8',angle:-Math.PI/2,spread:1.5,spMin:80,spMax:300,lifeMin:0.3,lifeMax:0.6,sizeMin:3,sizeMax:7,grav:500});
        G.shake=Math.max(G.shake,12);
      },200);
    },400+i*350);
  }
}

/* ---- 魔将(demon_mage): 魔焰弹 / 暗影斩 / 魔气爆发 ---- */
function boss_demon_flame(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,180,'魔 焰 弹','#cc44ff',30);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#cc44ff'});
  for(let i=0;i<15;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const a=i*0.5,r=50-i*2.5;
    bspawn(e.x+e.facing*40+Math.cos(a)*r,e.y-50+Math.sin(a)*r*0.4,2,{color:i%3===0?'#dbe4e8':i%3===1?'#cc44ff':'#8800cc',spread:0.4,spMin:40,spMax:120,lifeMin:0.2,lifeMax:0.5,sizeMin:3,sizeMax:8,grav:-200});
  },i*20);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    G.projectiles.push({kind:'qiBomb',x:e.x+e.facing*50,y:e.y-30,h:55,vx:e.facing*500,vy:0,life:2.5,w:120,hh:100,dmg:e.atk*1.5,pierce:3,hitSet:new Set(),color:'#cc44ff',facing:e.facing,owner:e});
    for(let i=0;i<20;i++) bspawn(e.x+e.facing*50,e.y-30,2,{color:['#cc44ff','#8800cc','#ff66ff'][i%3],angle:e.facing>0?0:Math.PI,spread:0.8,spMin:80,spMax:300,lifeMin:0.3,lifeMax:0.6,sizeMin:3,sizeMax:8,grav:100});
  },350);
}
function boss_demon_shadow(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,180,'暗 影 斩','#aa00ff',30);
  bfx('enemyCastRing',e.x,e.y,0.3,{color:'#aa00ff'});
  const tx=G.player.x, ty=G.player.y;
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    e.x=tx-e.facing*60;
    playSound('bladeSwing');
    bfx('slashArc',e.x+e.facing*50,e.y,0.4,{facing:e.facing,color:'#aa00ff',size:3.0,typeStr:'blade'});
    _bDmgAoe(e.x+e.facing*50,e.y,100,e.atk*1.8,{kb:200,launch:true});
    for(let i=0;i<20;i++) bspawn(e.x+e.facing*rand(20,80),e.y-rand(10,80),4,{color:i%2?'#aa00ff':'#6600aa',angle:e.facing>0?0:Math.PI,spread:0.8,spMin:80,spMax:250,lifeMin:0.2,lifeMax:0.5,sizeMin:3,sizeMax:7,grav:300});
    G.shake=Math.max(G.shake,12);
  },300);
}
function boss_demon_burst(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,200,'魔 气 爆 发','#ff00ff',34);
  bfx('enemyCastRing',e.x,e.y,0.8,{color:'#ff00ff'});
  for(let i=0;i<25;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const a=i*0.5,r=40+i*3;
    bspawn(e.x+Math.cos(a)*r,e.y-40+Math.sin(a)*r*0.3,2,{color:i%3===0?'#dbe4e8':i%3===1?'#ff00ff':'#cc00cc',angle:a,spread:0.6,spMin:40,spMax:150,lifeMin:0.4,lifeMax:0.8,sizeMin:4,sizeMax:10,grav:-80});
  },i*25);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    for(let r=0;r<4;r++) setTimeout(()=>{
      if(!G||gameState!=='playing')return;
      bfx('hitRing',e.x,e.y,0.5,{color:r%2?'#ff00ff':'#cc00cc',r:60+r*40});
    },r*60);
    _bDmgAoe(e.x,e.y,200,e.atk*1.5,{kb:300,launch:true});
    for(let i=0;i<16;i++){
      const a=i*(TAU/16);
      G.projectiles.push({kind:'qiBomb',x:e.x+Math.cos(a)*30,y:e.y-40+Math.sin(a)*10,h:40,vx:Math.cos(a)*400,vy:Math.sin(a)*150,life:1.0,w:60,hh:50,dmg:e.atk*0.6,pierce:1,hitSet:new Set(),color:'#cc44ff',facing:Math.cos(a)>0?1:-1,owner:e});
    }
    G.shake=Math.max(G.shake,20);
  },600);
}

/* ---- 雷神(thunder_god): 雷锤落 / 闪电链 / 雷暴领域 ---- */
function boss_thunder_hammer(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,200,'雷 锤 落','#ffff00',34);
  bfx('enemyCastRing',e.x,e.y,0.6,{color:'#ffff00'});
  const tx=e.x+e.facing*150;
  for(let i=0;i<10;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    bfx('lightning',tx+rand(-30,30),-50,0.3,{endX:tx+rand(-20,20),endY:e.y,color:'#ffff00',width:3});
    bspawn(tx+rand(-30,30),e.y-rand(0,60),3,{color:'#ffff00',angle:-Math.PI/2,spread:0.5,spMin:40,spMax:120,lifeMin:0.2,lifeMax:0.4,sizeMin:2,sizeMax:5,grav:300});
  },i*40);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('thunder'); playSound('explosion');
    bfx('lightning',tx,-50,0.6,{endX:tx,endY:e.y,color:'#dbe4e8',width:10});
    _bDmgAoe(tx,e.y,140,e.atk*2.0,{kb:300,launch:true});
    for(let r=0;r<4;r++) setTimeout(()=>{
      if(!G||gameState!=='playing')return;
      bfx('hitRing',tx,e.y,0.4,{color:r%2?'#ffff00':'#dbe4e8',r:50+r*35});
    },r*50);
    for(let i=0;i<25;i++) bspawn(tx+rand(-60,60),e.y-rand(0,40),5,{color:i%3===0?'#dbe4e8':i%3===1?'#ffff00':'#ffaa00',angle:-Math.PI/2,spread:1.5,spMin:100,spMax:400,lifeMin:0.3,lifeMax:0.8,sizeMin:3,sizeMax:8,grav:600});
    G.shake=Math.max(G.shake,25);
  },450);
}
function boss_thunder_chain(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,200,'闪 电 链','#88ddff',32);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#88ddff'});
  const px=G.player.x, py=G.player.y;
  const bounces=5;
  let prevX=e.x, prevY=e.y-50;
  for(let i=0;i<bounces;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const tx=i%2===0?px+rand(-80,80):prevX+rand(-150,150);
      const ty=i%2===0?py:prevY+rand(-40,40);
      bfx('lightning',prevX,prevY,0.4,{endX:tx,endY:ty,color:'#88ddff',width:4});
      playSound('thunder');
      _bDmgAoe(tx,ty,80,e.atk*0.7,{kb:100});
      bfx('hitRing',tx,ty,0.2,{color:'#88ddff',r:40});
      for(let j=0;j<8;j++) bspawn(tx+rand(-20,20),ty+rand(-20,20),3,{color:j%2?'#88ddff':'#dbe4e8',angle:-Math.PI/2,spread:1,spMin:60,spMax:200,lifeMin:0.2,lifeMax:0.4,sizeMin:2,sizeMax:5,grav:400});
      prevX=tx; prevY=ty;
    },300+i*250);
  }
}
function boss_thunder_domain(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,200,'雷 暴 领 域','#ffdd00',34);
  e.action={type:'enemySkill',t:0,dur:3.0,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.8,{color:'#ffdd00'});
  const cx=e.x, cy=e.y;
  for(let t=0;t<8;t++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const tx=cx+rand(-200,200), ty=cy+rand(-40,40);
      bfx('lightning',tx+rand(-20,20),-50,0.4,{endX:tx,endY:ty,color:t%2?'#ffdd00':'#ffff88',width:4});
      playSound('thunder');
      _bDmgAoe(tx,ty,90,e.atk*0.9,{kb:120});
      bfx('explosion',tx,ty,0.3,{r:60,color:'#ffdd00'});
      for(let i=0;i<10;i++) bspawn(tx+rand(-30,30),ty-rand(0,20),3,{color:i%2?'#ffdd00':'#dbe4e8',angle:-Math.PI/2,spread:1.2,spMin:60,spMax:200,lifeMin:0.2,lifeMax:0.5,sizeMin:2,sizeMax:6,grav:500});
    },400+t*300);
  }
}

/* ---- 魔尊(dark_lord): 暗黑波 / 魔尊降临 / 灭世斩 ---- */
function boss_dark_wave(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,200,'暗 黑 波','#ff0044',36);
  bfx('enemyCastRing',e.x,e.y,0.6,{color:'#ff0044'});
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    for(let i=0;i<3;i++){
      setTimeout(()=>{
        if(!G||gameState!=='playing'||!e.alive)return;
        G.projectiles.push({kind:'flameWave',x:e.x+e.facing*(60+i*40),y:e.y-20,h:60,vx:e.facing*(500+i*100),vy:0,life:2.0,w:180,hh:130,dmg:e.atk*0.9,pierce:99,hitSet:new Set(),color:i===0?'#ff0044':i===1?'#cc0033':'#880022',facing:e.facing,owner:e,trail:true});
        bfx('slashArc',e.x+e.facing*(60+i*40),e.y-20,0.3,{facing:e.facing,color:'#ff0044',size:2.5,typeStr:'blade'});
      },i*200);
    }
    for(let i=0;i<30;i++) bspawn(e.x+e.facing*rand(30,200),e.y-rand(10,80),5,{color:['#ff0044','#cc0033','#880022'][i%3],angle:e.facing>0?0:Math.PI,spread:0.8,spMin:60,spMax:250,lifeMin:0.3,lifeMax:0.7,sizeMin:3,sizeMax:9,grav:200});
  },400);
}
function boss_dark_summon(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,200,'魔 尊 降 临','#aa0022',36);
  bfx('enemyCastRing',e.x,e.y,1.0,{color:'#aa0022'});
  for(let i=0;i<30;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const a=i*0.4,r=30+i*3;
    bspawn(e.x+Math.cos(a)*r,e.y-40+Math.sin(a)*r*0.3,2,{color:i%3===0?'#ff0044':i%3===1?'#aa0022':'#660011',angle:a+Math.PI,spread:0.5,spMin:30,spMax:100,lifeMin:0.5,lifeMax:1.0,sizeMin:4,sizeMax:10,grav:-80});
  },i*25);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    for(let r=0;r<5;r++) setTimeout(()=>{
      if(!G||gameState!=='playing')return;
      bfx('hitRing',e.x,e.y,0.6,{color:r%2?'#ff0044':'#aa0022',r:60+r*45});
    },r*70);
    _bDmgAoe(e.x,e.y,250,e.atk*1.8,{kb:350,launch:true});
    for(let i=0;i<12;i++){
      const a=i*(TAU/12);
      G.projectiles.push({kind:'qiBomb',x:e.x+Math.cos(a)*40,y:e.y-40+Math.sin(a)*15,h:45,vx:Math.cos(a)*350,vy:Math.sin(a)*120,life:1.5,w:70,hh:55,dmg:e.atk*0.7,pierce:2,hitSet:new Set(),color:'#ff0044',facing:Math.cos(a)>0?1:-1,owner:e});
    }
    G.shake=Math.max(G.shake,25); G.flash=0.4; G.hitFlashColor='#ff0044';
  },700);
}
function boss_dark_slash(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,200,'灭 世 斩','#ff0000',40);
  bfx('enemyCastRing',e.x,e.y,0.8,{color:'#ff0000'});
  for(let i=0;i<20;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const a=i*0.6,r=60-i*2;
    bspawn(e.x+e.facing*50+Math.cos(a)*r,e.y-60+Math.sin(a)*r*0.4,2,{color:i%3===0?'#dbe4e8':i%3===1?'#ff0000':'#cc0000',spread:0.5,spMin:50,spMax:150,lifeMin:0.3,lifeMax:0.6,sizeMin:3,sizeMax:8,grav:-100});
  },i*30);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('bladeSwing'); playSound('explosion');
    const slashX=e.x+e.facing*200;
    bfx('slashArc',slashX,e.y,0.6,{facing:e.facing,color:'#ff0000',size:5.0,typeStr:'blade'});
    bfx('slashArc',slashX,e.y,0.5,{facing:e.facing,color:'#ff4444',size:4.0,typeStr:'blade'});
    G.projectiles.push({kind:'flameWave',x:e.x+e.facing*80,y:e.y-20,h:70,vx:e.facing*900,vy:0,life:1.5,w:300,hh:200,dmg:e.atk*2.4,pierce:99,hitSet:new Set(),color:'#ff0000',facing:e.facing,owner:e,trail:true});
    for(let i=0;i<15;i++){
      setTimeout(()=>{
        if(!G||gameState!=='playing')return;
        const fx=e.x+e.facing*(100+i*40);
        bfx('groundCrack',fx,e.y,1.0,{delay:i*0.03,angle:e.facing>0?0:Math.PI,color:'#ff0000'});
      },i*30);
    }
    for(let r=0;r<5;r++) setTimeout(()=>{
      if(!G||gameState!=='playing')return;
      bfx('hitRing',slashX,e.y,0.5,{color:r%2?'#ff0000':'#dbe4e8',r:60+r*35});
    },r*50);
    G.shake=Math.max(G.shake,35); G.flash=0.5; G.hitFlashColor='#ff0000'; G.hitstop=Math.max(G.hitstop,0.2);
  },600);
}

/* ★ Boss技能映射表 */
/* ---- 通用：BOSS 召唤小兵 ---- */
function _bossSummon(e, typeKey, n){
  const bd = ENEMY_TYPES[typeKey];
  if(!bd || !G) return;
  const lv = (G.levelIdx || 0) + 1;
  for(let i=0;i<n;i++){
    const hp = Math.round(bd.hp * (G.currentHpMul || 1) * 0.75);
    G.enemies.push({
      isEnemy:true, alive:true, typeKey, def:Object.assign({}, bd),
      x: e.x + rand(-140,140), y: clamp(e.y + rand(-40,40), GY_TOP+50, GY_BOTTOM-30),
      h:0, vy:0, kx:0, hp, maxHp:hp, mp:bd.maxMp, maxMp:bd.maxMp,
      atk: bd.atk * (G.currentAtkMul || 1), level:lv,
      defense: Math.round(50 * Math.pow(1.05, lv)),
      facing:-1, radius:26*bd.scale, scale:bd.scale, spdMul:G.currentSpdMul||1,
      state:'idle', walkPhase:rand(0,TAU), atkCd:rand(0.5,1.0), skillCd:rand(4,8),
      hurtT:0, hitFlash:0, launchT:0, deathT:0, action:null
    });
    bfx('enemyCastRing', e.x + rand(-140,140), e.y, 0.7, {color:'#cc44ff'});
  }
  spawnText(e.x, e.y, 210, '召唤！', '#cc44ff', 26);
}

/* ---- 寨主·刀疤(boss): 十字斩 / 号令群盗 / 疾风突进 ---- */
function boss_bandit_cross(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,190,'十 字 斩','#ffd166',30);
  e.action={type:'enemySkill',t:0,dur:1.6,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#ffd166'});
  /* 第一段：横斩 */
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('bladeSwing');
    bfx('slashArc',e.x+e.facing*90,e.y,0.4,{facing:e.facing,color:'#ffd166',size:3.2,typeStr:'blade'});
    _bDmgAoe(e.x+e.facing*110,e.y,120,e.atk*1.8,{kb:160});
    for(let i=0;i<12;i++) bspawn(e.x+e.facing*(60+i*14),e.y-40+rand(-20,20),3,{color:'#ffd166',angle:e.facing>0?0:Math.PI,spread:0.7,spMin:80,spMax:260,lifeMin:0.2,lifeMax:0.45,sizeMin:3,sizeMax:7,grav:300});
  },420);
  /* 第二段：竖劈 */
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('bladeSwing');
    bfx('groundCrack',e.x+e.facing*150,e.y,0.8,{angle:e.facing>0?0:Math.PI,color:'#ffd166'});
    _bDmgAoe(e.x+e.facing*150,e.y,110,e.atk*2.2,{kb:220,launch:true});
    G.shake=Math.max(G.shake,10);
  },880);
}
function boss_bandit_call(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,200,'号 令 群 盗','#ff8800',28);
  bfx('enemyCastRing',e.x,e.y,0.8,{color:'#ff8800'});
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    _bossSummon(e,'bandit',2);
    /* 号令后自身攻速提升 */
    e.atkBoost = 1.0; e.atkCd = 0;
  },500);
}
function boss_bandit_dash(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,190,'疾 风 突 进','#ffaa33',28);
  bfx('enemyCastRing',e.x,e.y,0.35,{color:'#ffaa33'});
  const startX=e.x, targetX=clamp(e.x+e.facing*360,WORLD_L+80,WORLD_R-80);
  for(let i=0;i<10;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    e.x=lerp(startX,targetX,(i+1)/10);
    bspawn(e.x,e.y,1,{color:'#ffaa33',angle:e.facing>0?Math.PI:0,spread:0.5,spMin:60,spMax:180,lifeMin:0.15,lifeMax:0.35,sizeMin:3,sizeMax:6,grav:200});
    _bDmgAoe(e.x,e.y,70,e.atk*0.7,{kb:60});
  },i*45);
}

/* ---- 九尾妖狐(fox): 狐火追魂 / 幻影瞬杀 / 狐火结界 ---- */
function boss_fox_fire(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,200,'狐 火 追 魂','#ff6a00',30);
  e.action={type:'enemySkill',t:0,dur:2.0,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.6,{color:'#ff6a00'});
  for(let i=0;i<3;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const p=G.player;
    const ang=Math.atan2((p.y-e.y)*2.0, p.x-e.x) + rand(-0.22,0.22);
    G.projectiles.push({kind:'foxfire',x:e.x,y:e.y-50,h:46,vx:Math.cos(ang)*430,vy:Math.sin(ang)*215,life:2.2,w:52,hh:52,dmg:e.atk*0.96,pierce:0,hitSet:new Set(),color:'#ff6a00',facing:e.facing,owner:e,enemy:true,trail:true,homing:true,homingStr:1.7});
    playSound('fireball');
    for(let j=0;j<8;j++) bspawn(e.x,e.y-50,1,{color:j%2?'#ff6a00':'#ffcc44',angle:ang,spread:0.5,spMin:80,spMax:220,lifeMin:0.2,lifeMax:0.5,sizeMin:3,sizeMax:7,grav:-60});
  },380+i*220);
}
function boss_fox_blink(){
  const e=currentSkillCaster; if(!e)return;
  const p=G.player;
  spawnText(e.x,e.y,200,'幻 影 瞬 杀','#cc66ff',30);
  /* 消失 */
  for(let i=0;i<14;i++) bspawn(e.x,e.y-50,2,{color:i%2?'#cc66ff':'#ff88ff',spread:1.4,spMin:60,spMax:200,lifeMin:0.3,lifeMax:0.6,sizeMin:3,sizeMax:8,grav:-40});
  bfx('hitRing',e.x,e.y,0.4,{color:'#cc66ff',r:52});
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    /* 瞬移到玩家侧后方 */
    e.x = clamp(p.x + (p.facing>0?-110:110), WORLD_L+80, WORLD_R-80);
    e.y = p.y; e.lane = entLane(p); e.facing = p.x>e.x?1:-1; /* ★ v80：瞬移同步轨道 */
    bfx('hitRing',e.x,e.y,0.35,{color:'#cc66ff',r:60});
    playSound('bladeSwing');
    bfx('slashArc',e.x+e.facing*60,e.y,0.4,{facing:e.facing,color:'#cc66ff',size:3.4,typeStr:'blade'});
    _bDmgAoe(e.x+e.facing*70,e.y,110,e.atk*1.44,{kb:180});
    G.shake=Math.max(G.shake,8);
  },420);
}
function boss_fox_barrier(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,200,'狐 火 结 界','#ff8844',30);
  e.action={type:'enemySkill',t:0,dur:2.2,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.7,{color:'#ff8844'});
  const cx=e.x, cy=e.y, N=8;
  for(let i=0;i<N;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const a=i*(TAU/N);
    G.projectiles.push({kind:'foxfire',x:cx,y:cy-50,h:40,vx:Math.cos(a)*330,vy:Math.sin(a)*165,life:1.6,w:44,hh:44,dmg:e.atk*0.72,pierce:1,hitSet:new Set(),color:'#ff8844',facing:1,owner:e,enemy:true,trail:true});
    bspawn(cx,cy-50,2,{color:'#ff8844',angle:a,spread:0.4,spMin:80,spMax:200,lifeMin:0.2,lifeMax:0.45,sizeMin:3,sizeMax:6,grav:-40});
  },360+i*60);
}

/* ---- 神兽·麒麟(qilin): 雷角冲撞 / 祥瑞庇佑 / 镇压踏地 ---- */
function boss_qilin_horn(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,200,'雷 角 冲 撞','#ffe066',32);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#ffe066'});
  const startX=e.x, targetX=clamp(e.x+e.facing*420,WORLD_L+80,WORLD_R-80);
  for(let i=0;i<12;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    e.x=lerp(startX,targetX,(i+1)/12);
    bfx('lightning',e.x,GY_TOP,e.x,{endX:e.x,endY:e.y,color:'#ffe066',width:3});
    bspawn(e.x,e.y,2,{color:i%2?'#ffe066':'#dbe4e8',angle:e.facing>0?Math.PI:0,spread:0.7,spMin:80,spMax:240,lifeMin:0.15,lifeMax:0.4,sizeMin:3,sizeMax:7,grav:200});
    _bDmgAoe(e.x,e.y,80,e.atk*0.54,{kb:80});
  },i*50);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('thunder');
    _bDmgAoe(e.x,e.y,150,e.atk*1.56,{kb:260,launch:true});
    bfx('explosion',e.x,e.y,0.4,{r:65,color:'#ffe066'});
    G.shake=Math.max(G.shake,14);
  },640);
}
function boss_qilin_heal(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,210,'祥 瑞 庇 佑','#88ffcc',30);
  e.action={type:'enemySkill',t:0,dur:1.6,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,1.0,{color:'#88ffcc'});
  for(let i=0;i<18;i++) bspawn(e.x+rand(-60,60),e.y,3,{color:i%2?'#88ffcc':'#ccffe0',angle:-Math.PI/2,spread:1,spMin:60,spMax:180,lifeMin:0.5,lifeMax:1.0,sizeMin:3,sizeMax:8,grav:-120});
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const heal=Math.round(e.maxHp*0.07);
    e.hp=Math.min(e.maxHp,e.hp+heal);
    e.blocking=2.0;
    spawnText(e.x,e.y,230,'+'+heal,'#88ffcc',26);
    bfx('hitRing',e.x,e.y,0.5,{color:'#88ffcc',r:82});
  },600);
}
function boss_qilin_stomp(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,200,'镇 压 踏 地','#ffcc44',32);
  e.action={type:'enemySkill',t:0,dur:2.2,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.6,{color:'#ffcc44'});
  const cx=e.x, cy=e.y;
  for(let ring=0;ring<3;ring++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('impact');
    const r=70+ring*60;
    bfx('hitRing',cx,cy,0.4,{color:'#ffcc44',r:r});
    bfx('groundCrack',cx+e.facing*r*0.6,cy,0.7,{angle:e.facing>0?0:Math.PI,color:'#ffcc44'});
    for(let i=0;i<14;i++){
      const a=i*(TAU/14);
      bspawn(cx+Math.cos(a)*r*0.7,cy+Math.sin(a)*r*0.22,1,{color:i%2?'#ffcc44':'#fff5cc',angle:a,spread:0.4,spMin:80,spMax:240,lifeMin:0.25,lifeMax:0.55,sizeMin:3,sizeMax:8,grav:400});
    }
    _bDmgAoe(cx,cy,r,e.atk*0.9,{kb:200});
    G.shake=Math.max(G.shake,10+ring*3);
  },420+ring*260);
}

/* ---- 神兽·朱雀(phoenix): 烈焰俯冲 / 火羽散射 / 涅槃 ---- */
function boss_phoenix_dive(){
  const e=currentSkillCaster; if(!e)return;
  const p=G.player;
  spawnText(e.x,e.y,210,'烈 焰 俯 冲','#ff4422',32);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#ff4422'});
  /* 升空 */
  for(let i=0;i<10;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    e.h=Math.min(220,(e.h||0)+26);
    bspawn(e.x+rand(-30,30),e.y-e.h,4,{color:i%2?'#ff4422':'#ffaa00',angle:-Math.PI/2,spread:1,spMin:60,spMax:180,lifeMin:0.2,lifeMax:0.5,sizeMin:3,sizeMax:7,grav:120});
  },i*40);
  /* 锁定玩家位置后俯冲 */
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const tx=G.player.x, ty=G.player.y;
    e.x=tx; e.y=ty; e.lane=entLane(G.player); /* ★ v80：俯冲落点同步轨道 */
    e.h=220;
    for(let i=0;i<8;i++) setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      e.h=Math.max(0,220*(1-(i+1)/8));
      bspawn(e.x,e.y-e.h,2,{color:i%2?'#ff4422':'#ffcc00',angle:-Math.PI/2,spread:1.2,spMin:80,spMax:260,lifeMin:0.2,lifeMax:0.5,sizeMin:3,sizeMax:8,grav:300});
    },i*35);
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      playSound('explosion');
      bfx('explosion',tx,ty,0.5,{r:79,color:'#ff4422'});
      _bDmgAoe(tx,ty,140,e.atk*1.08,{kb:280,launch:true});
      for(let i=0;i<24;i++) bspawn(tx+rand(-70,70),ty-rand(0,40),4,{color:i%2?'#ff4422':'#ffdd44',angle:-Math.PI/2,spread:1.6,spMin:120,spMax:420,lifeMin:0.3,lifeMax:0.7,sizeMin:3,sizeMax:9,grav:600});
      G.shake=Math.max(G.shake,18);
    },8*35+40);
  },460);
}
function boss_phoenix_feather(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,200,'火 羽 散 射','#ffaa22',30);
  e.action={type:'enemySkill',t:0,dur:2.0,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.6,{color:'#ffaa22'});
  const N=10;
  for(let i=0;i<N;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const a=-Math.PI*0.85 + (i/(N-1))*Math.PI*0.7;
    G.projectiles.push({kind:'feather',x:e.x,y:e.y-70-Math.max(0,e.h||0),h:70+(e.h||0),vx:Math.cos(a)*380*e.facing,vy:Math.sin(a)*380,life:2.0,w:40,hh:40,dmg:e.atk*0.48,pierce:0,hitSet:new Set(),color:'#ffaa22',facing:e.facing,owner:e,enemy:true,trail:true,rot:a});
    playSound('arrow');
  },330+i*45);
}
function boss_phoenix_rebirth(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'涅 槃','#ffcc00',38);
  e.action={type:'enemySkill',t:0,dur:2.4,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,1.0,{color:'#ffcc00'});
  const cx=e.x, cy=e.y;
  for(let i=0;i<26;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const a=i*0.7,r=40+i*4;
    bspawn(cx+Math.cos(a)*r*0.6,cy-40+Math.sin(a)*r*0.25,1,{color:i%3===0?'#dbe4e8':i%3===1?'#ffcc00':'#ff6600',angle:-Math.PI/2,spread:0.6,spMin:60,spMax:200,lifeMin:0.4,lifeMax:0.8,sizeMin:3,sizeMax:8,grav:-140});
  },i*30);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const heal=Math.round(e.maxHp*0.10);
    e.hp=Math.min(e.maxHp,e.hp+heal);
    spawnText(e.x,e.y,240,'+'+heal,'#ffcc00',28);
    playSound('explosion');
    /* 全屏火环 */
    for(let ring=0;ring<3;ring++) setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const r=120+ring*90;
      bfx('hitRing',cx,cy,0.45,{color:'#ffcc00',r:r});
      _bDmgAoe(cx,cy,r*1.1,e.atk*0.48,{kb:200});
      G.shake=Math.max(G.shake,10+ring*4);
    },ring*200);
  },700);
}

/* ---- 天神·火神(fire_god): 陨石天降 / 火焰新星 / 熔岩地带 ---- */
function boss_fire_meteor(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'陨 石 天 降','#ff3311',34);
  e.action={type:'enemySkill',t:0,dur:2.6,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.8,{color:'#ff3311'});
  const px=G.player.x, py=G.player.y;
  for(let i=0;i<5;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    /* 前 3 颗预判玩家位置，后 2 颗随机 */
    const tx = i<3 ? px+rand(-70,70) : e.x+rand(-260,260);
    const ty = py+rand(-30,30);
    bfx('hitRing',tx,ty,0.6,{color:'#ff3311',r:52});
    setTimeout(()=>{
      if(!G||gameState!=='playing')return;
      playSound('explosion');
      bfx('explosion',tx,ty,0.45,{r:65,color:'#ff3311'});
      _bDmgAoe(tx,ty,100,e.atk*1.44,{kb:220,launch:true});
      for(let j=0;j<18;j++) bspawn(tx+rand(-50,50),ty-rand(0,30),4,{color:j%2?'#ff3311':'#ffaa00',angle:-Math.PI/2,spread:1.5,spMin:100,spMax:380,lifeMin:0.3,lifeMax:0.7,sizeMin:3,sizeMax:9,grav:600});
      G.shake=Math.max(G.shake,14);
    },520);
  },360+i*230);
}
function boss_fire_nova(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,210,'火 焰 新 星','#ff5500',32);
  e.action={type:'enemySkill',t:0,dur:2.2,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.7,{color:'#ff5500'});
  const cx=e.x, cy=e.y;
  for(let ring=0;ring<3;ring++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('fireball');
    const r=90+ring*80;
    bfx('hitRing',cx,cy,0.5,{color:'#ff5500',r:r});
    for(let i=0;i<18;i++){
      const a=i*(TAU/18);
      bspawn(cx+Math.cos(a)*r*0.5,cy+Math.sin(a)*r*0.16,1,{color:i%2?'#ff5500':'#ffbb00',angle:a,spread:0.3,spMin:100,spMax:300,lifeMin:0.3,lifeMax:0.6,sizeMin:4,sizeMax:9,grav:-60});
    }
    _bDmgAoe(cx,cy,r,e.atk*0.96,{kb:180});
    G.shake=Math.max(G.shake,8+ring*3);
  },420+ring*280);
}
function boss_fire_ground(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'熔 岩 地 带','#ff2200',34);
  e.action={type:'enemySkill',t:0,dur:3.0,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.9,{color:'#ff2200'});
  const cx=e.x, cy=e.y;
  /* 4 处熔岩，持续燃烧 3 秒 */
  for(let z=0;z<4;z++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const tx = cx + rand(-280,280), ty = cy + rand(-40,40);
    bfx('groundFire',tx,ty,2.6,{color:'#ff2200'});
    for(let t=0;t<7;t++) setTimeout(()=>{
      if(!G||gameState!=='playing')return;
      _bDmgAoe(tx,ty,80,e.atk*0.33,{kb:0});
      for(let j=0;j<5;j++) bspawn(tx+rand(-45,45),ty-rand(0,15),3,{color:j%2?'#ff2200':'#ffaa00',angle:-Math.PI/2,spread:0.9,spMin:50,spMax:170,lifeMin:0.2,lifeMax:0.5,sizeMin:3,sizeMax:7,grav:-40});
    },t*370);
  },400+z*220);
}

/* ============================================================
   ★ 秘境神话五 Boss —— 专属技能（特效全加强：多段、大范围、狂震屏）
   ============================================================ */

/* ---- 子帝·玄夜雷君(abthunder): 九霄神雷 / 雷狱风暴 / 玄夜雷狱 ---- */
function boss_ab_thunder_nine(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'九 霄 神 雷','#c8a0ff',40);
  bfx('enemyCastRing',e.x,e.y,1.0,{color:'#c8a0ff'});
  const px=G.player.x, py=G.player.y;
  for(let wv=0;wv<3;wv++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      for(let i=0;i<4;i++){
        const tx=(wv%2===0?px:e.x)+rand(-260,260), ty=(wv%2===0?py:e.y)+rand(-30,30);
        setTimeout(()=>{
          if(!G||gameState!=='playing'||!e.alive)return;
          bfx('lightning',tx+rand(-20,20),-50,0.35,{endX:tx,endY:ty,color:wv===2?'#dbe4e8':'#c8a0ff',width:7});
          playSound('thunder');
          _bDmgAoe(tx,ty,120,e.atk*0.96,{kb:200});
          bfx('hitRing',tx,ty,0.35,{color:'#c8a0ff',r:68});
          for(let j=0;j<12;j++) bspawn(tx+rand(-50,50),ty-rand(0,50),5,{color:j%2?'#c8a0ff':'#dbe4e8',angle:-Math.PI/2,spread:1.4,spMin:120,spMax:380,lifeMin:0.3,lifeMax:0.7,sizeMin:3,sizeMax:9,grav:600});
          G.shake=Math.max(G.shake,14);
        },i*110);
      }
    },300+wv*600);
  }
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    bfx('lightning',px,-50,0.7,{endX:px,endY:py,color:'#dbe4e8',width:16});
    _bDmgAoe(px,py,220,e.atk*1.92,{kb:400,launch:true});
    for(let r=0;r<5;r++) setTimeout(()=>{ if(G&&gameState==='playing') bfx('hitRing',px,py,0.5,{color:r%2?'#dbe4e8':'#c8a0ff',r:60+r*60}); },r*60);
    G.shake=Math.max(G.shake,32);
  },2200);
}
function boss_ab_thunder_storm(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'雷 狱 风 暴','#aa70ff',40);
  e.action={type:'enemySkill',t:0,dur:3.4,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.9,{color:'#aa70ff'});
  const cx=e.x, cy=e.y;
  for(let t=0;t<12;t++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const a=t*0.55, r=90+t*22;
      const tx=cx+Math.cos(a)*r, ty=cy+Math.sin(a)*r*0.4;
      bfx('lightning',tx,-50,0.3,{endX:tx,endY:ty,color:t%2?'#aa70ff':'#e8d0ff',width:5});
      playSound('thunder');
      _bDmgAoe(tx,ty,100,e.atk*0.72,{kb:150});
      for(let j=0;j<8;j++) bspawn(tx+rand(-30,30),ty-rand(0,30),4,{color:j%2?'#aa70ff':'#dbe4e8',angle:-Math.PI/2,spread:1,spMin:80,spMax:260,lifeMin:0.2,lifeMax:0.5,sizeMin:3,sizeMax:7,grav:500});
    },350+t*200);
  }
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    for(let i=0;i<14;i++){
      const a=i*(TAU/14);
      G.projectiles.push({kind:'qiBomb',x:e.x+Math.cos(a)*40,y:e.y-40+Math.sin(a)*14,h:40,vx:Math.cos(a)*430,vy:Math.sin(a)*160,life:1.2,w:64,hh:52,dmg:e.atk*0.66,pierce:1,hitSet:new Set(),color:'#b080ff',facing:Math.cos(a)>0?1:-1,owner:e});
    }
    G.shake=Math.max(G.shake,24);
  },2000);
}
function boss_ab_thunder_descend(){
  const e=currentSkillCaster; if(!e)return;
  const px=G.player.x, py=G.player.y;
  spawnText(e.x,e.y,220,'玄 夜 雷 狱','#e0c0ff',42);
  bfx('enemyCastRing',e.x,e.y,0.8,{color:'#e0c0ff'});
  e.action={type:'enemySkill',t:0,dur:1.6,hitAt:0.99,hitDone:false};
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    e.x=px+rand(-40,40); e.y=py; e.lane=entLane(G.player); /* ★ v80：落点同步轨道 */
    playSound('thunder'); playSound('explosion');
    bfx('explosion',e.x,e.y,0.9,{r:173,color:'#c8a0ff'});
    bfx('lightning',e.x,-50,0.8,{endX:e.x,endY:e.y,color:'#dbe4e8',width:22});
    _bDmgAoe(e.x,e.y,260,e.atk*2.28,{kb:450,launch:true});
    for(let i=0;i<40;i++){
      const a=rand(0,TAU), r=rand(30,240);
      bspawn(e.x+Math.cos(a)*r,e.y-Math.abs(Math.sin(a))*40,2,{color:i%3===0?'#dbe4e8':i%3===1?'#c8a0ff':'#8050ff',angle:-Math.PI/2,spread:1.6,spMin:150,spMax:520,lifeMin:0.4,lifeMax:0.9,sizeMin:4,sizeMax:12,grav:800});
    }
    G.shake=Math.max(G.shake,40);
  },800);
}

/* ---- 丑罡·铁壁牛魔(abbull): 崩城蛮冲 / 铁壁震荡 / 玄锤坠世 ---- */
function boss_ab_bull_charge(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,220,'崩 城 蛮 冲','#d8a020',40);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#d8a020'});
  const x0=e.x, x1=clamp(G.player.x+e.facing*120, WORLD_L+80, WORLD_R-80);
  e.action={type:'enemySkill',t:0,dur:1.5,hitAt:0.99,hitDone:false};
  const steps=10;
  for(let i=1;i<=steps;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      e.x=x0+(x1-x0)*i/steps;
      playSound('explosion');
      _bDmgAoe(e.x,e.y,120,e.atk*0.78,{kb:420,launch:true});
      bfx('hitRing',e.x,e.y,0.3,{color:'#d8a020',r:52});
      for(let j=0;j<8;j++) bspawn(e.x+rand(-40,40),e.y-rand(0,30),5,{color:j%2?'#d8a020':'#8a6a10',angle:-Math.PI/2,spread:1.2,spMin:100,spMax:300,lifeMin:0.3,lifeMax:0.6,sizeMin:4,sizeMax:9,grav:700});
      G.shake=Math.max(G.shake,16);
    },250+i*110);
  }
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    bfx('explosion',x1,e.y,0.8,{r:144,color:'#d8a020'});
    _bDmgAoe(x1,e.y,220,e.atk*1.44,{kb:500,launch:true});
    G.shake=Math.max(G.shake,34);
  },250+steps*110+150);
}
function boss_ab_bull_wall(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'铁 壁 震 荡','#c89010',40);
  e.action={type:'enemySkill',t:0,dur:1.8,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.7,{color:'#c89010'});
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    for(let r=0;r<4;r++) setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      bfx('hitRing',e.x,e.y,0.6,{color:r%2?'#c89010':'#ffe080',r:68+r*90});
      _bDmgAoe(e.x,e.y,120+r*90,e.atk*(0.72-r*0.09),{kb:300});
      G.shake=Math.max(G.shake,22+r*4);
    },r*220);
    for(let i=0;i<45;i++){
      const a=rand(0,TAU);
      bspawn(e.x+Math.cos(a)*rand(40,160),e.y-rand(0,30),6,{color:i%3===0?'#ffe080':i%3===1?'#c89010':'#6a5010',angle:-Math.PI/2,spread:1.5,spMin:140,spMax:460,lifeMin:0.4,lifeMax:0.9,sizeMin:4,sizeMax:11,grav:800});
    }
  },600);
}
function boss_ab_bull_smash(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,220,'玄 锤 坠 世','#ffb020',42);
  bfx('enemyCastRing',e.x,e.y,0.8,{color:'#ffb020'});
  const tx=G.player.x, ty=G.player.y;
  for(let i=0;i<8;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    bspawn(tx+rand(-60,60),-rand(0,80),4,{color:i%2?'#ffb020':'#8a5a08',angle:Math.PI/2,spread:0.3,spMin:60,spMax:160,lifeMin:0.3,lifeMax:0.6,sizeMin:4,sizeMax:9,grav:400});
  },i*90);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    bfx('explosion',tx,ty,1.0,{r:180,color:'#ffb020'});
    bfx('hitRing',tx,ty,0.6,{color:'#ffe0a0',r:150});
    _bDmgAoe(tx,ty,240,e.atk*2.16,{kb:480,launch:true});
    for(let i=0;i<35;i++) bspawn(tx+rand(-110,110),ty-rand(0,60),6,{color:i%3===0?'#dbe4e8':i%3===1?'#ffb020':'#8a5a08',angle:-Math.PI/2,spread:1.6,spMin:160,spMax:520,lifeMin:0.4,lifeMax:1.0,sizeMin:4,sizeMax:12,grav:850});
    G.shake=Math.max(G.shake,38);
  },900);
}

/* ---- 寅啸·风虎麒麟(abtiger): 风刃百斩 / 裂空虎啸 / 踏风连突 ---- */
function boss_ab_tiger_gale(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,220,'风 刃 百 斩','#70e8d8',40);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#70e8d8'});
  for(let i=0;i<8;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const f=G.player.x>e.x?1:-1; e.facing=f;
      bfx('slashArc',e.x+f*(70+i*8),e.y-30,0.25,{facing:f,color:'#70e8d8',size:2.6,typeStr:'blade'});
      G.projectiles.push({kind:'qiBomb',x:e.x+f*60,y:e.y-30,h:30,vx:f*640,vy:0,life:1.1,w:70,hh:46,dmg:e.atk*0.54,pierce:1,hitSet:new Set(),color:'#70e8d8',facing:f,owner:e});
      playSound('bladeSwing');
    },i*140);
  }
}
function boss_ab_tiger_roar(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,240,'裂 空 虎 啸','#50d8c0',42);
  e.action={type:'enemySkill',t:0,dur:1.6,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.7,{color:'#50d8c0'});
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    const f=e.facing;
    for(let r=0;r<3;r++) setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      bfx('hitRing',e.x+f*(100+r*70),e.y-20,0.4,{color:'#50d8c0',r:110+r*30});
      _bDmgAoe(e.x+f*(100+r*70),e.y,140,e.atk*0.9,{kb:380});
      G.shake=Math.max(G.shake,20+r*5);
    },r*160);
    for(let i=0;i<30;i++) bspawn(e.x+f*rand(40,320),e.y-rand(0,90),5,{color:i%2?'#50d8c0':'#c0fff4',angle:0,spread:0.9,spMin:180,spMax:480,lifeMin:0.3,lifeMax:0.7,sizeMin:3,sizeMax:9,grav:120});
  },550);
}
function boss_ab_tiger_dash(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'踏 风 连 突','#a0f0e0',40);
  bfx('enemyCastRing',e.x,e.y,0.4,{color:'#a0f0e0'});
  for(let i=0;i<3;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const px=G.player.x, py=G.player.y;
      e.x=px+(G.player.x>e.x?-1:1)*70+rand(-30,30); e.y=py; e.lane=entLane(G.player); /* ★ v80：落点同步轨道 */
      e.facing=G.player.x>e.x?1:-1;
      playSound('bladeSwing');
      bfx('slashArc',e.x+e.facing*50,e.y-20,0.35,{facing:e.facing,color:'#a0f0e0',size:3.2,typeStr:'blade'});
      _bDmgAoe(e.x+e.facing*50,e.y,110,e.atk*1.02,{kb:280});
      for(let j=0;j<14;j++) bspawn(e.x+rand(-50,50),e.y-rand(0,70),4,{color:j%2?'#a0f0e0':'#dbe4e8',angle:-Math.PI/2,spread:1.3,spMin:100,spMax:320,lifeMin:0.2,lifeMax:0.5,sizeMin:3,sizeMax:8,grav:300});
      G.shake=Math.max(G.shake,18);
    },400+i*420);
  }
}

/* ---- 辰帝·渊火龙皇(abdragon): 龙炎燎世 / 龙皇灭世啸 / 业火流星 ---- */
function boss_ab_dragon_flame(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,220,'龙 炎 燎 世','#ff8820',42);
  bfx('enemyCastRing',e.x,e.y,0.7,{color:'#ff8820'});
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    for(let i=0;i<5;i++){
      setTimeout(()=>{
        if(!G||gameState!=='playing'||!e.alive)return;
        G.projectiles.push({kind:'flameWave',x:e.x+e.facing*(60+i*44),y:e.y-20,h:60,vx:e.facing*(520+i*90),vy:0,life:2.2,w:200,hh:140,dmg:e.atk*0.9,pierce:99,hitSet:new Set(),color:i%2?'#ff8820':'#ffcc33',facing:e.facing,owner:e,trail:true});
      },i*180);
    }
    for(let i=0;i<40;i++) bspawn(e.x+e.facing*rand(30,320),e.y-rand(10,90),6,{color:['#ff8820','#ffcc33','#ff4400'][i%3],angle:e.facing>0?0:Math.PI,spread:0.9,spMin:100,spMax:380,lifeMin:0.3,lifeMax:0.8,sizeMin:4,sizeMax:11,grav:150});
    G.shake=Math.max(G.shake,26);
  },500);
}
function boss_ab_dragon_roar(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,240,'龙 皇 灭 世 啸','#ffb020',44);
  e.action={type:'enemySkill',t:0,dur:2.4,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,1.0,{color:'#ffb020'});
  for(let i=0;i<30;i++) setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    const a=i*0.5,r=30+i*4;
    bspawn(e.x+Math.cos(a)*r,e.y-50+Math.sin(a)*r*0.3,2,{color:i%3===0?'#dbe4e8':i%3===1?'#ffb020':'#ff5500',angle:a,spread:0.6,spMin:50,spMax:180,lifeMin:0.4,lifeMax:0.9,sizeMin:4,sizeMax:10,grav:-100});
  },i*30);
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    for(let r=0;r<5;r++) setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      bfx('hitRing',e.x,e.y,0.7,{color:r%2?'#ffb020':'#ff5500',r:82+r*80});
      _bDmgAoe(e.x,e.y,140+r*80,e.atk*(1.2-r*0.12),{kb:380,launch:true});
      G.shake=Math.max(G.shake,28+r*3);
    },r*200);
  },900);
}
function boss_ab_dragon_meteor(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'业 火 流 星','#ff6610',42);
  bfx('enemyCastRing',e.x,e.y,0.9,{color:'#ff6610'});
  const px=G.player.x, py=G.player.y;
  for(let i=0;i<7;i++){
    const tx=px+rand(-240,240), ty=py+rand(-40,40), t=500+i*260;
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      bspawn(tx,-rand(0,60),6,{color:i%2?'#ff6610':'#ffcc33',angle:Math.PI/2,spread:0.25,spMin:120,spMax:260,lifeMin:0.4,lifeMax:0.8,sizeMin:6,sizeMax:13,grav:500});
    },t-260);
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      playSound('explosion');
      bfx('explosion',tx,ty,0.7,{r:108,color:'#ff6610'});
      bfx('hitRing',tx,ty,0.4,{color:'#ffcc33',r:98});
      _bDmgAoe(tx,ty,140,e.atk*1.08,{kb:260,launch:true});
      for(let j=0;j<16;j++) bspawn(tx+rand(-60,60),ty-rand(0,40),5,{color:j%3===0?'#dbe4e8':j%3===1?'#ff6610':'#882000',angle:-Math.PI/2,spread:1.5,spMin:120,spMax:420,lifeMin:0.3,lifeMax:0.8,sizeMin:4,sizeMax:10,grav:700});
      G.shake=Math.max(G.shake,20);
    },t);
  }
}

/* ---- 巳祖·万毒蛇渊(abserpent): 万毒蛇潮 / 九幽毒瘴 / 缠狱九头 ---- */
function boss_ab_serpent_spit(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'万 毒 蛇 潮','#90ff40',40);
  bfx('enemyCastRing',e.x,e.y,0.6,{color:'#90ff40'});
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    for(let wv=0;wv<2;wv++){
      setTimeout(()=>{
        if(!G||gameState!=='playing'||!e.alive)return;
        const baseA=Math.atan2((G.player.y-e.y)*0.4,(G.player.x-e.x));
        for(let i=0;i<7;i++){
          const a=baseA+(i-3)*0.24+wv*0.12;
          G.projectiles.push({kind:'foxfire',x:e.x+Math.cos(a)*40,y:e.y-30+Math.sin(a)*14,h:34,vx:Math.cos(a)*430,vy:Math.sin(a)*180,life:2.0,w:46,hh:40,dmg:e.atk*0.66,pierce:1,hitSet:new Set(),color:wv?'#b0ff60':'#60ff40',facing:Math.cos(a)>0?1:-1,owner:e});
        }
      },wv*380);
    }
    G.shake=Math.max(G.shake,14);
  },450);
}
function boss_ab_serpent_venom(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,240,'九 幽 毒 瘴','#60ff80',42);
  e.action={type:'enemySkill',t:0,dur:2.0,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.9,{color:'#60ff80'});
  const px=G.player.x, py=G.player.y;
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    /* 五处毒瘴落点，持续 6 判 */
    for(let z=0;z<5;z++){
      const zx=px+rand(-220,220), zy=py+rand(-40,40);
      bfx('explosion',zx,zy,1.2,{r:94,color:'#60ff80'});
      for(let t=0;t<6;t++) setTimeout(()=>{
        if(!G||gameState!=='playing'||!e.alive)return;
        _bDmgAoe(zx,zy,110,e.atk*0.33,{kb:0});
        for(let j=0;j<6;j++) bspawn(zx+rand(-80,80),zy-rand(0,30),3,{color:j%2?'#60ff80':'#3a8a30',angle:-Math.PI/2,spread:1,spMin:40,spMax:140,lifeMin:0.4,lifeMax:0.9,sizeMin:4,sizeMax:9,grav:-60});
      },t*450);
    }
    for(let r=0;r<3;r++) setTimeout(()=>{ if(G&&gameState==='playing') bfx('hitRing',px,py,0.5,{color:'#60ff80',r:90+r*70}); },r*160);
    G.shake=Math.max(G.shake,26);
  },700);
}
function boss_ab_serpent_bind(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'缠 狱 九 头','#50ff90',44);
  e.action={type:'enemySkill',t:0,dur:2.6,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.8,{color:'#50ff90'});
  for(let i=0;i<9;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const tx=G.player.x+rand(-140,140), ty=G.player.y+rand(-24,24);
      bfx('lightning',tx,-50,0.3,{endX:tx,endY:ty,color:i%2?'#50ff90':'#c0ffb0',width:8});
      playSound('thunder');
      _bDmgAoe(tx,ty,110,e.atk*0.75,{kb:160,launch:i===4});
      bfx('hitRing',tx,ty,0.3,{color:'#50ff90',r:60});
      for(let j=0;j<10;j++) bspawn(tx+rand(-40,40),ty-rand(0,40),4,{color:j%2?'#50ff90':'#d0ffd0',angle:-Math.PI/2,spread:1.2,spMin:90,spMax:300,lifeMin:0.2,lifeMax:0.6,sizeMin:3,sizeMax:8,grav:550});
      G.shake=Math.max(G.shake,16);
    },350+i*240);
  }
}

/* ============================================================
   ★ 秘境神话新三 Boss（60 级终极秘境）
   ============================================================ */

/* ---- 烛帝·烛九阴(abzhulong): 烛阴焚世 / 昼夜颠倒 / 九幽龙息 ---- */
function boss_ab_zhulong_fire(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'烛 阴 焚 世','#ff6a2a',40);
  bfx('enemyCastRing',e.x,e.y,0.7,{color:'#ff6a2a'});
  for(let z=0;z<5;z++){
    const tx=G.player.x+rand(-240,240), ty=G.player.y+rand(-40,40);
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      bfx('groundFire',tx,ty,2.8,{color:'#ff2200'});
      for(let t=0;t<6;t++) setTimeout(()=>{
        if(!G||gameState!=='playing'||!e.alive)return;
        _bDmgAoe(tx,ty,95,e.atk*0.36,{kb:0});
        for(let j=0;j<5;j++) bspawn(tx+rand(-40,40),ty-rand(0,15),3,{color:j%2?'#ff2200':'#ffb040',angle:-Math.PI/2,spread:0.9,spMin:60,spMax:190,lifeMin:0.2,lifeMax:0.5,sizeMin:3,sizeMax:7,grav:-60});
      },t*360);
    },400+z*230);
  }
  G.shake=Math.max(G.shake,18);
}
function boss_ab_zhulong_night(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,240,'昼 夜 颠 倒','#ffd166',42);
  e.action={type:'enemySkill',t:0,dur:3.2,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,1.0,{color:'#ffd166'});
  const px=G.player.x, py=G.player.y;
  /* 天光熄灭，随后六道目视之光轮替落在战场 */
  for(let i=0;i<6;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const tx=(i%2===0)?G.player.x:e.x+rand(-200,200), ty=(i%2===0)?G.player.y:e.y+rand(-30,30);
      bfx('lightning',tx,-50,0.45,{endX:tx,endY:ty,color:i%2?'#ffd166':'#ffe8a0',width:10});
      playSound('thunder');
      _bDmgAoe(tx,ty,130,e.atk*0.88,{kb:220});
      bfx('hitRing',tx,ty,0.4,{color:'#ffd166',r:74});
      for(let j=0;j<10;j++) bspawn(tx+rand(-45,45),ty-rand(0,45),5,{color:j%2?'#ffd166':'#fff2c8',angle:-Math.PI/2,spread:1.3,spMin:110,spMax:340,lifeMin:0.3,lifeMax:0.7,sizeMin:3,sizeMax:8,grav:550});
      G.shake=Math.max(G.shake,15);
    },600+i*420);
  }
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    bfx('lightning',px,-50,0.8,{endX:px,endY:py,color:'#ffe8a0',width:18});
    _bDmgAoe(px,py,230,e.atk*1.98,{kb:430,launch:true});
    G.shake=Math.max(G.shake,36);
  },3100);
}
function boss_ab_zhulong_breath(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,220,'九 幽 龙 息','#ff8a3a',42);
  e.action={type:'enemySkill',t:0,dur:2.4,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.6,{color:'#ff8a3a'});
  /* 龙息沿身前一线持续喷吐 */
  for(let i=0;i<14;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const f=e.facing, fx=e.x+f*(90+i*46);
      bfx('explosion',fx,e.y-14,0.5,{r:72,color:i%2?'#ff8a3a':'#ffc86a'});
      _bDmgAoe(fx,e.y,105,e.atk*0.5,{kb:110});
      for(let j=0;j<6;j++) bspawn(fx+rand(-30,30),e.y-rand(0,30),3,{color:j%2?'#ff8a3a':'#ffe0a0',angle:0,spread:0.8,spMin:90,spMax:260,lifeMin:0.2,lifeMax:0.5,sizeMin:3,sizeMax:7,grav:-40});
      G.shake=Math.max(G.shake,10);
    },500+i*140);
  }
}

/* ---- 凶兽·饕餮(abtaotie): 吞天食地 / 饕餮巨口 / 饥荒领域 ---- */
function boss_ab_taotie_devour(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'吞 天 食 地','#9acd50',40);
  e.action={type:'enemySkill',t:0,dur:2.2,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.8,{color:'#9acd50'});
  /* 三吸三咬：漩涡把猎物往嘴边拖 */
  for(let i=0;i<3;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      playSound('impact');
      bfx('hitRing',e.x,e.y,0.7,{color:'#9acd50',r:190+i*50});
      _bDmgAoe(e.x,e.y,300+i*40,e.atk*0.5,{kb:-340});
      for(let j=0;j<14;j++){
        const a=rand(0,TAU), r=rand(140,300);
        bspawn(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r*0.3,2,{color:j%2?'#9acd50':'#c8e890',angle:Math.atan2(e.y-(e.y+Math.sin(a)*r*0.3),e.x-(e.x+Math.cos(a)*r)),spread:0.25,spMin:260,spMax:420,lifeMin:0.3,lifeMax:0.6,sizeMin:3,sizeMax:7,grav:0});
      }
      G.shake=Math.max(G.shake,14);
    },500+i*520);
  }
}
function boss_ab_taotie_bite(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'饕 餮 巨 口','#c8e850',42);
  e.action={type:'enemySkill',t:0,dur:1.8,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.6,{color:'#c8e850'});
  for(let i=0;i<3;i++){
    const tx=G.player.x+rand(-60,60), ty=G.player.y+rand(-24,24);
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      bfx('explosion',tx,ty,0.9,{r:130,color:'#c8e850'});
      bfx('hitRing',tx,ty,0.4,{color:'#f0ffb0',r:120});
      playSound('explosion');
      _bDmgAoe(tx,ty,150,e.atk*1.28,{kb:260,launch:i===1});
      for(let j=0;j<16;j++) bspawn(tx+rand(-70,70),ty-rand(0,50),5,{color:j%2?'#c8e850':'#6a8a2a',angle:-Math.PI/2,spread:1.4,spMin:120,spMax:380,lifeMin:0.3,lifeMax:0.7,sizeMin:4,sizeMax:9,grav:650});
      G.shake=Math.max(G.shake,26);
    },450+i*430);
  }
}
function boss_ab_taotie_famine(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,240,'饥 荒 领 域','#8ab840',44);
  e.action={type:'enemySkill',t:0,dur:2.6,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,1.0,{color:'#8ab840'});
  /* 凶纹领域：四圈扩散啃噬波 */
  for(let r=0;r<4;r++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      playSound('explosion');
      bfx('hitRing',e.x,e.y,0.8,{color:r%2?'#8ab840':'#c8e850',r:100+r*95});
      _bDmgAoe(e.x,e.y,140+r*80,e.atk*(0.8-r*0.1),{kb:280});
      for(let i=0;i<24;i++){
        const a=rand(0,TAU);
        bspawn(e.x+Math.cos(a)*rand(60,220),e.y-rand(0,30),4,{color:i%3===0?'#c8e850':i%3===1?'#8ab840':'#4a6a2a',angle:-Math.PI/2,spread:1.4,spMin:120,spMax:380,lifeMin:0.3,lifeMax:0.8,sizeMin:4,sizeMax:10,grav:600});
      }
      G.shake=Math.max(G.shake,22+r*4);
    },600+r*380);
  }
}

/* ---- 北冥·鲲鹏(abkunpeng): 鹏程万里 / 北冥罡风 / 垂天之云 ---- */
function boss_ab_kunpeng_dash(){
  const e=currentSkillCaster; if(!e)return;
  e.facing=G.player.x>e.x?1:-1;
  spawnText(e.x,e.y,220,'鹏 程 万 里','#6ab8ff',40);
  bfx('enemyCastRing',e.x,e.y,0.5,{color:'#6ab8ff'});
  const x0=e.x, x1=clamp(G.player.x+e.facing*140, WORLD_L+80, WORLD_R-80);
  e.action={type:'enemySkill',t:0,dur:1.4,hitAt:0.99,hitDone:false};
  const steps=8;
  for(let i=1;i<=steps;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      e.x=x0+(x1-x0)*i/steps;
      const f=(G.player.x>e.x)?1:-1;
      bfx('slashArc',e.x+f*60,e.y-40,0.25,{facing:f,color:'#6ab8ff',size:2.8,typeStr:'blade'});
      _bDmgAoe(e.x,e.y,120,e.atk*0.72,{kb:360,launch:i===steps});
      for(let j=0;j<6;j++) bspawn(e.x-f*rand(0,60),e.y-rand(0,50),3,{color:j%2?'#6ab8ff':'#c0e8ff',angle:Math.PI+(f<0?Math.PI:0),spread:0.7,spMin:120,spMax:320,lifeMin:0.2,lifeMax:0.5,sizeMin:3,sizeMax:8,grav:100});
      playSound('bladeSwing');
      G.shake=Math.max(G.shake,14);
    },220+i*110);
  }
}
function boss_ab_kunpeng_gale(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,220,'北 冥 罡 风','#50d8ff',40);
  e.action={type:'enemySkill',t:0,dur:2.0,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,0.7,{color:'#50d8ff'});
  for(let wv=0;wv<2;wv++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const baseA=Math.atan2((G.player.y-e.y)*0.4,(G.player.x-e.x));
      for(let i=0;i<9;i++){
        const a=baseA+(i-4)*0.17+wv*0.09;
        G.projectiles.push({kind:'qiBomb',x:e.x+Math.cos(a)*50,y:e.y-40+Math.sin(a)*14,h:36,vx:Math.cos(a)*560,vy:Math.sin(a)*170,life:1.5,w:66,hh:44,dmg:e.atk*0.6,pierce:1,hitSet:new Set(),color:wv?'#50d8ff':'#a8e8ff',facing:Math.cos(a)>0?1:-1,owner:e});
      }
      playSound('bladeSwing');
      G.shake=Math.max(G.shake,12);
    },450+wv*480);
  }
}
function boss_ab_kunpeng_cloud(){
  const e=currentSkillCaster; if(!e)return;
  spawnText(e.x,e.y,240,'垂 天 之 云','#8fd8ff',44);
  e.action={type:'enemySkill',t:0,dur:3.0,hitAt:0.99,hitDone:false};
  bfx('enemyCastRing',e.x,e.y,1.0,{color:'#8fd8ff'});
  /* 羽落如云压：全屏 12 处羽击 */
  for(let i=0;i<12;i++){
    setTimeout(()=>{
      if(!G||gameState!=='playing'||!e.alive)return;
      const tx=(i%2===0)?G.player.x+rand(-120,120):G.player.x+rand(-320,320);
      const ty=G.player.y+rand(-40,40);
      bfx('lightning',tx,-50,0.32,{endX:tx,endY:ty,color:i%2?'#8fd8ff':'#d8f4ff',width:7});
      playSound('thunder');
      _bDmgAoe(tx,ty,115,e.atk*0.7,{kb:180});
      bfx('hitRing',tx,ty,0.35,{color:'#8fd8ff',r:66});
      for(let j=0;j<8;j++) bspawn(tx+rand(-40,40),ty-rand(0,40),4,{color:j%2?'#8fd8ff':'#e0f6ff',angle:-Math.PI/2,spread:1.2,spMin:100,spMax:300,lifeMin:0.3,lifeMax:0.6,sizeMin:3,sizeMax:8,grav:520});
      G.shake=Math.max(G.shake,14);
    },550+i*190);
  }
  setTimeout(()=>{
    if(!G||gameState!=='playing'||!e.alive)return;
    playSound('explosion');
    bfx('explosion',G.player.x,G.player.y,1.1,{r:190,color:'#8fd8ff'});
    _bDmgAoe(G.player.x,G.player.y,240,e.atk*1.7,{kb:420,launch:true});
    G.shake=Math.max(G.shake,34);
  },3050);
}

const BOSS_SKILLS = {
  boss:    [boss_bandit_cross, boss_bandit_call, boss_bandit_dash],
  brute:   [boss_brute_slam, boss_brute_spin, boss_brute_charge],
  bear:    [boss_bear_slam, boss_bear_charge, boss_bear_roar],
  skeleton:[boss_skeleton_spears, boss_skeleton_slash, boss_skeleton_shield],
  fox:     [boss_fox_fire, boss_fox_blink, boss_fox_barrier],
  tree_demon:[boss_tree_vines, boss_tree_poison, boss_tree_roots],
  qilin:   [boss_qilin_horn, boss_qilin_heal, boss_qilin_stomp],
  phoenix: [boss_phoenix_dive, boss_phoenix_feather, boss_phoenix_rebirth],
  dragon:  [boss_dragon_breath, boss_dragon_tornado, boss_dragon_thunder],
  demon_mage:[boss_demon_flame, boss_demon_shadow, boss_demon_burst],
  fire_god:[boss_fire_meteor, boss_fire_nova, boss_fire_ground],
  thunder_god:[boss_thunder_hammer, boss_thunder_chain, boss_thunder_domain],
  dark_lord:[boss_dark_wave, boss_dark_summon, boss_dark_slash],
  /* 秘境神话五 Boss */
  abthunder:[boss_ab_thunder_nine, boss_ab_thunder_storm, boss_ab_thunder_descend],
  abbull:   [boss_ab_bull_charge, boss_ab_bull_wall, boss_ab_bull_smash],
  abtiger:  [boss_ab_tiger_gale, boss_ab_tiger_roar, boss_ab_tiger_dash],  abdragon: [boss_ab_dragon_flame, boss_ab_dragon_roar, boss_ab_dragon_meteor],
  abserpent:[boss_ab_serpent_spit, boss_ab_serpent_venom, boss_ab_serpent_bind],
  /* 秘境神话新三 Boss */
  abzhulong:[boss_ab_zhulong_fire, boss_ab_zhulong_night, boss_ab_zhulong_breath],
  abtaotie: [boss_ab_taotie_devour, boss_ab_taotie_bite, boss_ab_taotie_famine],
  abkunpeng:[boss_ab_kunpeng_dash, boss_ab_kunpeng_gale, boss_ab_kunpeng_cloud]
};

/* ★ v55 全技能智能追踪保底：
   旧技能里有一批只有近战 AOE / 原地弧光，敌人一走位就落空。
   这里在施放后检查函数体：若本身已经生成追踪投射物就不重复；
   否则补 4 发「职业主题气劲」——全角度斜射 + homingStr:9，全程跟着目标。 */
const SKILL_HOMING_THEME = {
  sword:     { sub:'sword',      c:['#bcd9ff','#dce9ff','#ffffff'] },
  blade:     { sub:'blade',      c:['#ff8a4a','#ffcf6a','#fff0c0'] },
  spear:     { sub:'spear',      c:['#8fd0ff','#cfe8ff','#f0f8ff'] },
  fist:      { sub:'fist',       c:['#ffcf6a','#ffe9a8','#fff6d0'] },
  herb:      { sub:'herb',       c:['#7ed957','#b6ff8a','#eaffd0'] },
  axe:       { sub:'axe',        c:['#ff8a3a','#ffcf5a','#fff0a8'] },
  talisman:  { sub:'talisman',   c:['#ffe066','#fff2a8','#fffbdc'] },
  cauldron:  { sub:'cauldron',   c:['#ffd76a','#fff0c0','#fffbe8'] },
  zither:    { sub:'zither',     c:['#b388ff','#d9c2ff','#f0e6ff'] },
  shadow:    { sub:'shadow',     c:['#ff5fa2','#ffc2da','#ffe4f0'] },
  beast:     { sub:'beast',      c:['#35d0ba','#8ff0dc','#dcfff8'] },
  frost:     { sub:'frost',      c:['#7fb2ff','#bfe0ff','#eaf6ff'] },
  archer:    { sub:'archer',     c:['#ffcf5a','#ffe9a8','#fff6d0'] },
  monkey:    { sub:'staff',      c:['#ffb43a','#ffe08a','#fff5d0'] },
  strategist:{ sub:'strategist', c:['#8fd0ff','#cfe8ff','#eaf6ff'] },
  painter:   { sub:'painter',    c:['#ff7a8a','#ffc0c8','#ffe8ea'] },
  poet:      { sub:'fanWind',    c:['#8ff0c8','#d0ffe8','#ffffff'] },
  serpent:   { sub:'serpent',    c:['#8fe8ff','#c8f4ff','#eafaff'] },
  /* ★★ v135 新增9职业追踪主题 */
  judge:     { sub:'sword',      c:['#9b6dff','#d0b0ff','#f0dcff'] },
  chess:     { sub:'strategist', c:['#d8c8a0','#f0e0b0','#fff8dc'] },
  mirror:    { sub:'frost',      c:['#7fe8ff','#d0f8ff','#ffffff'] },
  forge:     { sub:'axe',        c:['#ff7a3d','#ffc26a','#fff0c0'] },
  ball:      { sub:'fist',       c:['#ff6fae','#ffc0dc','#ffe4f0'] },
  wealth:    { sub:'archer',     c:['#ffd23f','#fff2a0','#fffbd0'] },
  devour:    { sub:'beast',      c:['#a34aff','#d89aff','#f0dcff'] },
  spin:      { sub:'fanWind',    c:['#3fe0c0','#a0fff0','#ffffff'] },
  mole:      { sub:'rock',       c:['#c89a5a','#f0d0a0','#fff0d0'] },
  dice:      { sub:'dice',       c:['#c9a8ff','#e6d6ff','#f8f2ff'] }
};
function ensureSkillHoming(p, idx, w, fn){
  if(!G || gameState !== 'playing' || !p || !p.isPlayer) return;
  if(w.id === 'shadow' && idx === 1) return;   /* 隐身是自身状态，不追人 */
  /* ★ 吞吞兽仅6技能有伤害：1~5辅助招不补发任何追踪伤害气劲，避免额外掉血 */
  if(w.id === 'devour') return;
  /* ★ 不再按函数体跳过：老技能里的实体剑/虚影武器未必带 homingStr，
     统一补一组「职业主题追踪气劲」，保证 36 招每一招都有看得见的追踪。 */
  const th = SKILL_HOMING_THEME[w.id] || SKILL_HOMING_THEME.sword;
  const A = skillAtkVal(p), tg = skAim(p, 300);
  for(let i=0;i<4;i++) skAt(i*80, ()=>{
    if(!G || gameState !== 'playing') return;
    const s = skSpot(p, tg, 120, 720);
    heroShot(p, p.x + p.facing*38, p.y-56, s.x, s.y-8, A*3,
      th.sub, th.c, {speed:1000, w:20, hh:22, scale:1.15, life:0.9});
  });
}

/* ★★ v82/v83 状态表现核心：2技能命中后给对手挂职业属性状态（多形态 + 后续易伤）。
   ★ v83 起：大招爆发与否由施法者 skill2Link 决定，不再看这里的 statusMark；
     这里只负责定身/降攻/感电/隐身等“看得见的职业特色”。
   kind: root=定身/weaken=降攻/shock=感电易伤/self=自身隐身(影刃现有逻辑,此处跳过)。
   statusMark 结构：{until, armAt, bonus, name, color, shape, by, kind, atkMul}。 */
function applyStatusCombo(p, wid, idx){
  if(typeof STATUS_COMBO === 'undefined') return;
  if(wid === 'devour') return;   /* 吞吞兽2技能纯吞精灵，不给敌人挂易伤/控制 */
  const cfg = STATUS_COMBO[wid];
  if(!cfg || idx !== cfg.idx) return;                  /* 只有专属状态技才施加 */
  if(cfg.kind === 'self') return;                      /* 影刃隐身由技能自身实现 */
  const now = G.t || 0;
  const mark = { until: now + cfg.dur, armAt: now + 0.12, bonus: cfg.bonus, name: cfg.name,
                 color: cfg.color, shape: cfg.shape, by: wid, kind: cfg.kind || 'root', atkMul: cfg.atkMul || 1 };
  let applied = false;
  const pushMark = (t) => {
    if(!t || t.dead || (t.alive === false)) return;
    if(typeof isAbnormalImmune === 'function' && isAbnormalImmune(t)) return;  /* ★v133 炸弹专家异常免疫 */
    if(t.stealthT > 0) return;                         /* 隐身目标不受控 */
    /* root 类才定身；weaken/shock 保留行动能力，靠降攻/增伤体现差异 */
    if(mark.kind === 'root'){
      t.rootT = Math.max(t.rootT || 0, abnDur(cfg.dur));
      t.rootColor = cfg.color;
    }
    t.statusMark = Object.assign({}, mark);
    applied = true;
    /* 专属视觉：每种 shape 在渲染层画得不一样 */
    addEffect('statusLock', t.x, t.y, cfg.dur, {shape:cfg.shape, color:cfg.color, r:cfg.radius*0.5});
  };
  if(G && G.isPvp){
    const o = (p === G.player) ? G.player2 : G.player;
    pushMark(o);
  } else {
    /* 单人：以技能目标为圆心，范围内敌人全部施加 */
    const tg = (typeof getSkillTarget === 'function') ? getSkillTarget(p, false) : null;
    const cx = (tg && skAlive(tg)) ? tg.x : p.x + (p.facing||1) * 140;
    const cy = (tg && skAlive(tg)) ? tg.y : p.y;
    for(const e of G.enemies){
      if(e.alive && Math.abs(e.x - cx) <= cfg.radius && Math.abs(e.y - cy) <= 110) pushMark(e);
    }
  }
  if(applied){
    spawnText(p.x, p.y - 190, 140, '连携状态 · ' + cfg.name, cfg.color, 22);
    G.flash = Math.max(G.flash || 0, 0.06); G.hitFlashColor = cfg.color;
  }
}

function tryUseSkill(p, idx){
  if(p.dead) return;
  /* ★★ v123b 技能演出锁：特效未播完不允许接下一招，避免粒子叠加满天飞。
     自动化伤害验证脚本可设 window.__testNoSkillLock=true 绕过（不影响真实游玩）。 */
  if(!(typeof window !== 'undefined' && window.__testNoSkillLock)
     && (p.skillLockUntil || 0) > (G.t || 0)){
    spawnText(p.x, p.y - 100, 130, '技能演出中', '#9fb4c7', 16);
    return;
  }
  /* ★★ v82 练习模式连招修复：旧版只要 p.action 存在就拒绝放招，
     而 storm/cast 类技能动作持续很久 → 连招时后续5招全部放不出来，
     实测 axe/shadow/frost/serpent 一套只掉8%。PK 下允许后招打断前招动作。
     单人模式保留原动作锁，避免刷图时误打断自己。 */
  if(p.action){
    if(!(G && G.isPvp)){ return; }
    p.action = null;
  }
  /* ★★ v64 连携状态：被禁锢（冰封/困阵等）期间无法释放技能 */
  if((p.rootT || 0) > 0){ spawnText(p.x, p.y - 90, 120, '禁锢中', p.rootColor || '#8fd6ff', 16); return; }
  /* ★★v106 连击「硬直」：受击后1秒左右不能出手，负面状态真正生效 */
  if(p.cbState && p.cbState.kind === 'hurt' && (G.t||0) < p.cbState.until){
    spawnText(p.x, p.y - 90, 120, (p.cbState.name||'硬直')+'·无法出手', p.cbState.color||'#ffcc33', 16); return;
  }
  /* ★★v133 符师「镇魂符」：禁技统一3秒，期间不能放技能（普攻仍可） */
  if(p.cbState && p.cbState.kind === 'silence' && (G.t||0) < p.cbState.until){
    spawnText(p.x, p.y - 90, 120, '镇魂·禁技', p.cbState.color || '#ffe066', 16); return;
  }
  const w = WEAPONS[p.weaponIdx], sk = w.skills[idx];
  if(!sk || !SKILL_FUNCS[w.id] || !SKILL_FUNCS[w.id][idx]) return;
  /* ★v182/v186 焦尾琴：1~5 弹奏五音（无伤/无蓝耗/无冷却），按完数字自动结算；
     按 6 或点头顶『弃』= 放弃本轮，代价是下一轮要等 10 秒 */
  if(w.id === 'zither'){
    if(idx < 5){ zitherPressNote(p, idx); return; }
    if(typeof zitherGiveUp === 'function') zitherGiveUp(p);
    return;
  }
  /* ★v187 折扇（诗客）· 诗词问答：1~4 出题（各自20秒冷却），5/6 择下句作答；
     答对高伤并立刻解锁其余题键，答错微伤且5秒内不能再出题（全在 poetPress 内处理，不走通用冷却/蓝耗） */
  if(w.id === 'poet'){
    if(typeof poetPress === 'function') poetPress(p, idx);
    return;
  }
  /* ★v193 捶地鼠（打地鼠）：1~6 全是敲击键（无蓝耗/无冷却），按头顶黑洞数字敲冒头老鼠；
     连击递增真实伤害、越打越快，12 连击直接消灭；敲错/空锤/溜走断连重计（全在 molePress 处理） */
  if(w.id === 'mole'){
    if(typeof molePress === 'function') molePress(p, idx);
    return;
  }
  /* ★v194 狼毫笔（丹青客）· 丹青临摹：1~5 楷/隶/行/魏碑/圆体临摹，6 草书临摹；
     按下即弹出宣纸米字格手写区，临摹评分后按像的程度扣目标最大生命百分比
     （独立冷却/无蓝耗，不走通用冷却与蓝耗，全在 painterPress 处理） */
  if(w.id === 'painter'){
    if(typeof painterPress === 'function') painterPress(p, idx);
    return;
  }
  /* ★ PK 模式：六招全开，不受等级与任务限制 */
  if(!p.pvpAllSkills){
    if(p.skillsUnlocked && !p.skillsUnlocked[idx]){
      spawnText(p.x, p.y, 140, '尚未领悟此招', '#ff8a7a', 18);
      return;
    }
    if((p.level || 1) < (sk.unlock || 1)){
      spawnText(p.x, p.y, 140, '需 Lv.' + sk.unlock + ' 方可施展', '#ff8a7a', 18);
      return;
    }
  }
  /* ★★ v92 炸弹专家：1 技能「引爆」必须先有炸弹印记才可用（界面同步置灰） */
  if(w.id === 'bomber' && idx === 0 && !hasAnyBomb(p)){
    spawnText(p.x, p.y - 92, 150, '无炸弹可引爆', '#9aa4ad', 18); return;
  }
  /* ★ 篮球终结者：2/3/5/6 需1技能成功解锁；且需敌人处于变球窗口内 */
  if(w.id === 'hoops'){
    if([1,2,4,5].includes(idx) && !(p.skillsUnlocked && p.skillsUnlocked[idx])){
      spawnText(p.x, p.y - 92, 150, '需「变篮球」成功后解锁', '#ff8a7a', 18); return;
    }
    if([1,2,4,5].includes(idx) && typeof hoopsHasBallTarget === 'function' && !hoopsHasBallTarget()){
      spawnText(p.x, p.y - 92, 150, '尚无变球敌人', '#9aa4ad', 18); return;
    }
  }
  if(p.cds[idx] > 0) return;
  /* ★ 吞吞兽大招「万噬齐发」：无需内力，只要吞噬过黑暗精灵即可释放；CD 固定 30 秒 */
  const isDevourUlt = (w.id === 'devour' && idx === 5);
  if(isDevourUlt){
    if(!(p.devourCount || 0)){ spawnText(p.x, p.y - 92, 150, '无黑暗精灵可释放', '#b55cff', 18); return; }
  } else {
    if(p.mp < sk.cost){ spawnText(p.x, p.y, 140, '内力不足', '#7fd4ff', 20); return; }
    p.mp -= sk.cost;
  }
  /* ★ 冷却缩减：Roguelike 倍率 × 装备词条百分比（上限 50%）；吞吞兽大招 CD 同样可被装备缩减 */
  const cdr = Math.min(0.5, (p.cdReducePct || 0) / 100);
  const cdMul = (p.cdReduction || 1) * (1 - cdr);
  /* 吞吞兽大招：练习模式基础 20 秒，刷图走注册 CD；再乘 cdMul 受装备冷却增益降低。
     骰灵童：练习模式六招固定 30 秒 CD，刷图走注册 CD（恢复较快）。 */
  const baseCd = isDevourUlt ? ((G && G.isPvp) ? 20 : sk.cd) : ((w.id === 'dice' && G && G.isPvp) ? 30 : sk.cd);
  p.cds[idx] = baseCd * cdMul;
  /* ★★ v83：练习模式大招固定1分钟CD；单人冒险仍按 WEAPONS 原始CD。（吞吞兽/骰灵童/篮球终结者除外，走自身注册CD：篮球终结者5、6招均15秒） */
  if(G && G.isPvp && idx === 5 && w.id !== 'devour' && w.id !== 'dice' && w.id !== 'hoops' && w.id !== 'zither' && typeof PVP_ULTI_CD !== 'undefined') p.cds[idx] = PVP_ULTI_CD * cdMul;
  /* ★ v82：先记录「释放前是否隐身」，否则下面破隐会把 p.stealthT 清零，
     导致影刃大招永远检测不到「隐身接大招」的爆发条件。 */
  const wasStealth = (p.stealthT || 0) > 0;
  /* ★ 影刃「藏形匿影」：隐身中释放其它技能立即破隐，且这一招必定暴击 */
  if(wasStealth && !(w.id === 'shadow' && idx === 1)){
    p.stealthT = 0;
    p.forceCrit = true;
    /* ★ v57：破隐后 1.8 秒内所有命中都是强化暴击（PvE ×3.0 / PvP ×2.4） */
    p.shadowCritUntil = (G.t || 0) + 1.8;
    p.shadowCritMul = 3.0;
    spawnText(p.x, p.y - 150, 110, '破隐一击', '#ff5fa2', 24);
    addEffect('afterImage', p.x, p.y, 0.3, {color:'#ff5fa2', facing:p.facing || 1});
  }
  /* ★ v57 技能连携：1→2 / 3→4 / 5→6 在 3 秒内接续释放触发职业专属连招 */
  const nowT = G.t || 0;
  if(!p.comboUntil || nowT > p.comboUntil) p.comboChain = 0;
  p.comboChain = Math.min(5, (p.comboChain || 0) + 1);
  p.comboUntil = nowT + 3.0;
  p.comboMul = 1;
  const lastT = (p.lastSkillT === undefined || p.lastSkillT === null) ? -99 : p.lastSkillT;
  if(idx >= 1 && idx % 2 === 1 && p.lastSkillIdx === idx - 1 && nowT - lastT <= 3.0){
    const names = (typeof SKILL_COMBO_NAMES !== 'undefined' && SKILL_COMBO_NAMES[w.id]) || ['连携','连携','连携'];
    const nm = names[Math.floor((idx - 1) / 2)] || '连携';
    p.comboMul = 1.45;
    spawnText(p.x, p.y - 170, 125, '连携·' + nm, '#ffd166', 26);
    addEffect('hitRing', p.x, p.y, 0.45, {color:'#ffd166', r:110});
    G.flash = Math.max(G.flash || 0, 0.08); G.hitFlashColor = '#ffd166';
  } else if(p.comboChain >= 2){
    p.comboMul = 1 + 0.12 * (p.comboChain - 1);
  }
  p.lastSkillIdx = idx; p.lastSkillT = nowT;
  /* ★★ v127 全职业统一：只有【2技能】触发连携，炸弹专家走引爆玩法，不参与这条链路。
     2技能后给施法者自己挂 skill2Link：下一招按该招基础额度追加 50% 伤害；
     若下一招就是6技能，追加量就是6技能基础额度的50%，这是可控的理论最大伤害。
     文字必须显示“获得了什么属性”，避免玩家看不见增益。 */
  const comboCfg = (typeof STATUS_COMBO !== 'undefined') ? STATUS_COMBO[w.id] : null;
  if(G && G.isPvp && w.id !== 'bomber' && w.id !== 'dice' && idx === 1){
    p.skill2Link = { by:w.id, until:nowT + 8, name:comboCfg ? comboCfg.name : '2技能连携' };
    spawnText(p.x, p.y - 200, 150, '2技能·' + (comboCfg ? comboCfg.name : '连携') + '：下一技能伤害+50%',
      comboCfg ? comboCfg.color : '#ffd166', 22);
    addEffect('hitRing', p.x, p.y, 0.45, {color:comboCfg ? comboCfg.color : '#ffd166', r:100});
  }
  let linkedNext = false;
  if(G && G.isPvp && w.id !== 'bomber' && w.id !== 'dice' && idx !== 1 && p.skill2Link && p.skill2Link.by === w.id && nowT <= p.skill2Link.until){
    linkedNext = true;
    /* ★★v123b 连携视觉持续到本招演出结束：伤害加成在释放瞬间已计入预算池，
       这里把增伤状态牌保留到本招特效结束，避免"给一下就没了"的突兀感。
       仍只增益下一招（skill2Link 清空），不会让2技能一次触发全轮爆发。 */
    const _linkDur = (typeof skillCastLockMs === 'function') ? skillCastLockMs(w.id, idx)/1000 : 1.0;
    p.linkActiveVisual = { name:p.skill2Link.name, color:comboCfg ? comboCfg.color : '#ffd166',
                           until:nowT + _linkDur };
    p.skill2Link = null;   /* 只增益下一招，避免2技能一次触发全轮爆发 */
  }
  /* ★★ v127 PK 伤害预算：累加池继续保留，但连携改成“下一招基础额度 × 50%”。
     基础六招 54.5%，2技能后最高增幅的一招是6技能：54.5% + 21%×50% = 65%，
     所以完整一轮技能后目标最少剩35%，普通连携剩血更高。 */
  if(G && G.isPvp){
    const tgt = (p === G.player) ? G.player2 : G.player;
    const rawFrac = PVP_SKILL_FRAC[idx] || 0.08;
    /* ★v182/v183 焦尾琴只靠6技能出伤：练习模式预算随【音符数量×消失速度×准确度】浮动，最高40%最大生命 */
    let frac = rawFrac;
    if(w.id === 'zither' && idx === 5){
      const _zr = (typeof zitherScore === 'function') ? zitherScore(p) : null;
      frac = _zr ? _zr.pvpFrac : 0.04;
    }
    /* ★v122 持续伤害补偿按六招均摊，避免第一招吃不完时补偿失效，也避免每招全额扣导致伤害过低 */
    const compFrac = (((typeof PVP_DOT_BUDGET_COMP !== 'undefined' && PVP_DOT_BUDGET_COMP[w.id]) || 0) / 6);
    if(compFrac > 0) frac = Math.max(0, frac - compFrac);
    let burst = false;
    if(linkedNext){
      const boost = (typeof PVP_NEXT_SKILL_BOOST !== 'undefined') ? PVP_NEXT_SKILL_BOOST : 0.5;
      const boostPct = Math.round(boost * 100);
      frac += rawFrac * boost;
      if(idx === 5 && w.id !== 'dice'){
        burst = true;
        if(tgt && tgt.statusMark && tgt.statusMark.by === w.id) tgt.statusMark = null;
        spawnText(p.x, p.y - 210, 170, '★ 2+6 爆发 ★ 大招伤害+' + boostPct + '%', '#ff4444', 30);
        G.flash = Math.max(G.flash||0, 0.25); G.hitFlashColor = '#ff5533';
        G.shake = Math.max(G.shake||0, 20); playSound('explosion');
      } else {
        spawnText(p.x, p.y - 190, 140, '连携·下一技能伤害+' + boostPct + '%', comboCfg ? comboCfg.color : '#ffd166', 20);
        addEffect('hitRing', p.x, p.y, 0.32, {color:comboCfg ? comboCfg.color : '#ffd166', r:80});
      }
    }
    /* ★v182 琴师6技能按单个大招结算：解除单次命中26%上限（27%→0.26*maxHp），让评分倍率完整兑现，仍受40%专属预算封顶 */
    if(w.id === 'zither' && idx === 5) burst = true;
    const budHp = (tgt && tgt.maxHp ? tgt.maxHp : 3000);
    const add = budHp * frac;
    const now = G.t || 0;
    /* ★v213 篮球终结者：六招全是「按最大生命百分比」结算（1失败10%、5/6投篮走 hoopsBurst），
       2/3/4 是纯增益/回血、根本不造成伤害 —— 所以完全不入 PK 伤害预算池，
       否则这些功能招会偷偷攒下 5%~10% 的额度，被后面的命中花掉，看起来像「按 2/3/4 也在掉血」。 */
    if(w.id === 'hoops'){
      /* 不入池 */
    } else if(!p.pvpBudget || now >= (p.pvpBudget.until || 0)){
      /* 窗口过期：重建池，从这一招开始重新累计 */
      p.pvpBudget = { left:add, until:now + 8, max:add };
      if(burst) p.pvpBudget.burstUntil = now + 3;
    } else {
      /* 窗口内：累加本招额度并延长窗口（延迟命中最长约 2s，给足结算时间） */
      p.pvpBudget.left += add;
      p.pvpBudget.max  += add;
      p.pvpBudget.until = now + 8;
      if(burst) p.pvpBudget.burstUntil = now + 3;
    }
  }
  currentSkillCaster = p;
  currentSkillIdx = idx;
  /* ★★v111 炸弹专家：装弹在延迟回调里执行，那时 currentSkillIdx 已被重置为 -1，
     导致 skillAtkVal 丢失技能成长倍率(×1.75)。这里在同步阶段带 idx 算好攻击快照，
     供 installBombOn 使用，补回 PVE 炸弹伤害；PK 走血量百分比不读此值，完全不受影响。 */
  if(w.id === 'bomber' && typeof skillAtkValFor === 'function'){
    try{ p._bombAtkSnapshot = skillAtkValFor(p, idx); }catch(e){}
  }
  /* ★v76 引子批次号：技能释放窗口内 addEffect 给引子型特效打此标记，
     fxSprite 显化时清掉同批次引子。窗口在 skillFn 同步+其 setTimeout 内保持，
     用超时在 1.4s 后自动失效，避免误伤下一招/对手。 */
  window.CURRENT_CAST_SEQ = (window.CURRENT_CAST_SEQ || 0) + 1;
  const _myCastSeq = window.CURRENT_CAST_SEQ;
  setTimeout(()=>{ if(window.CURRENT_CAST_SEQ === _myCastSeq) window.CURRENT_CAST_SEQ = 0; }, 1400);
  G.lastSkillCaster = p;   /* ★ v56：延迟回调里的分身/残影仍要知道本体职业 */
  const skillFn = SKILL_FUNCS[w.id][idx];
  skillFn();
  /* ★ 吞吞兽玩法：非吞吞兽一方释放技能后，在其身侧掉落 2 颗黑洞精灵（场上有吞吞兽才掉） */
  if(typeof devourFighterId === 'function' && devourFighterId(p) !== 'devour' && typeof spawnDevourOrbBurst === 'function'){
    spawnDevourOrbBurst(p.x, p.y, entLane(p), 2, 40);
  }
  /* ★★ v123b 演出结束后才解锁下一招；时长由职业/招式特效表决定 */
  if(typeof skillCastLockMs === 'function'){
    p.skillLockUntil = (G.t || 0) + skillCastLockMs(w.id, idx)/1000;
  }
  /* ★★ v74 其余15职业技能美术素材：按技能落点从手部飞出攻击(85招) */
  try{
    if(typeof FX_SKILL_MAP !== 'undefined'){
      /* ★ 篮球终结者：暂停所有技能大图（fxSprite 引子），只保留变球本体与程序粒子/几何特效 */
      const _fc = (w.id === 'hoops') ? null : (FX_SKILL_MAP[w.id] && FX_SKILL_MAP[w.id][idx]);
      if(_fc){
        const _aim = skAim(p, 260);
        /* ★v75 大招(idx5)程序特效本身已很华丽(白柱/爆炸/圣兽)，图片降权：
           缩小尺寸、缩短存活、减弱闪白，只做"从手打出的引子"，避免同帧叠加糊成一团。
           普通技能图片保持醒目，仍是主视觉。 */
        const _ult = (idx === 5 && w.id !== 'dice');
        addEffect('fxSprite', _aim.x, _aim.y-20, _ult ? 0.85 : 1.2, {
          img:_fc.img, r:_fc.r,
          sizeMul:_ult ? (_fc.sizeMul*0.68) : _fc.sizeMul,
          anchorY:_fc.anchorY,
          flashR:_ult ? (_fc.flashR*0.6) : _fc.flashR,
          revealY:_fc.revealY||0,
          tint:_fc.tint, facing:(p.facing||1),
          fromX:p.x + (p.facing||1)*40, fromY:p.y-50,
          /* ★v76 本招批次+施法者：显化那一刻清掉同批次重复引子(天空裂痕/光柱/引子剑) */
          _leadSeq:_myCastSeq, _leadOwner:p
        });
      }
    }
  }catch(e){}
  /* ★★ v64 状态连招：状态技命中后给敌人挂「连携状态」（禁锢+易伤）。
     集中在此处施加，9职业只靠 STATUS_COMBO 配置差异，避免改9个技能函数易漏。 */
  try{ applyStatusCombo(p, w.id, idx); }catch(e){}
  currentSkillCaster = null;
  currentSkillIdx = -1;
  /* ★ v60：后 10 职业第 6 技能各自展开【独立设计】的收尾演出（纯视觉）。
     castFinisher 内部按武器分支，10 套形态完全不同，不套统一骨架、不改伤害。 */
  if(idx === 5 && w.id !== 'dice' && typeof castFinisher === 'function'){
    try{ castFinisher(p, w.id); }catch(e){}
  }
  /* ★ v55：保证每一招都有可见的智能追踪分量 */
  try{ ensureSkillHoming(p, idx, w, skillFn); }catch(e){}
}
function tryPlayerAttack(p){
  if(p.dead) return;
  /* ★★ v64 连携状态：被禁锢期间无法普攻 */
  if((p.rootT || 0) > 0) return;
  /* ★★v106 连击硬直：与技能入口一致，期间普攻被拦截 */
  if(p.cbState && p.cbState.kind === 'hurt' && (G.t||0) < p.cbState.until){
    if((G.t||0) >= (p.cbHurtTipAt||0)){
      p.cbHurtTipAt = (G.t||0) + 0.6;
      spawnText(p.x, p.y - 90, 120, (p.cbState.name||'硬直')+'·无法出手', p.cbState.color||'#ffcc33', 16);
    }
    return;
  }
  if(p.action){ p.attackBuffer = 0.25; return; }
  /* ★★ v104 职业普攻最小间隔：不是谁按得快谁就厉害。
     狂点只会把这一击排队到 atkReadyAt，不会加快角色动作；
     连击计数挂在真实打出的命中上，因此自然按职业节奏累计。 */
  const nowT = G.t || 0, gap = (typeof basicAtkGap === 'function') ? basicAtkGap(p) : 0.36;
  if(p.atkReadyAt && nowT < p.atkReadyAt){
    p.attackBuffer = Math.max(p.attackBuffer || 0, p.atkReadyAt - nowT + 0.02);
    return;
  }
  p.atkReadyAt = nowT + gap;
  /* ★ v55：影刃隐身中一旦主动出手，立刻暴露（下一次命中为破隐暴击） */
  if(p.stealthT > 0){
    p.stealthT = 0; p.forceCrit = true;
    p.shadowCritUntil = (G.t || 0) + 1.8; p.shadowCritMul = 3.0;
    spawnText(p.x, p.y - 150, 120, '破 隐', '#ff5fa2', 24);
    addEffect('afterImage', p.x, p.y, 0.35, {color:'#ff5fa2', facing:p.facing});
  }
  const w = WEAPONS[p.weaponIdx];
  let idx = p.comboWindow > 0 ? (p.comboIdx+1)%5 : 0;
  p.comboIdx = idx; p.comboWindow = 1.2;
  const c = w.combo[idx];
  p.action = {type:'attack', idx, t:0, c, hitDone:false, startX:p.x, weaponType:w.id};
  playSound(c.sound);
}

/* ★ v60 远程普攻伤害折扣：远程角色能在安全距离输出、几乎不吃反击，
   若与近战用同一套 combo dmg 系数会明显过强。现统一乘 0.68，
   使「远程普攻力 < 近战普攻力」符合常识（核算后远程有效系数 1.60~2.33，
   近战 2.28~5.11，整体远程偏弱、个别高伤法系接近近战下限）。
   仅作用于普攻投射物，不影响任何技能与 PK 技能预算。 */
const RANGED_BASIC_DMG_MUL = 0.68;
/* ★ 远程普攻：发射法术投射物（炼药师小草 / 符咒师符纸 / 丹道师仙丹 / 琴师音刃 / 玄冰使冰锥）
   v51 改为纯直射：只朝面朝方向水平直飞，不再智能追踪敌人（PK 平衡，可用走位/跳跃躲避） */
function fireBasicProjectile(p, c){
  const w = WEAPONS[p.weaponIdx];
  const cfg = BASIC_SHOT[w.id] || BASIC_SHOT.herb;
  /* ★ 吞吞兽：普攻只对黑暗精灵感兴趣，不对敌人造成伤害（投射物伤害归零，仍保留命中掉精灵） */
  /* ★ 骰子：普攻只掷骰子，0 直接伤害，命中仅眩晕 1 秒 */
  const isDevour = w.id === 'devour';
  const isDice = w.id === 'dice';
  const atkVal = (isDevour || isDice) ? 0 : playerAtk() * (c.dmg || 1.0) * RANGED_BASIC_DMG_MUL;
  const dir = p.facing || 1;
  /* ★ v81：枪口高度用轨道 y 而非视觉 y——平滑过渡中投射物也不会飘出轨道 */
  const shotLane = entLane(p);
  const sx = p.x + dir * 22, sy = laneY(shotLane) - 12;
  /* ★ v51 纯直射：不做任何目标锁定，水平直飞 */
  const vx = dir * cfg.speed, vy = 0;
  const pr = {
    kind:'spellShot', subKind:w.id,
    x:sx, y:sy, h:40, vx, vy,   /* ★ h 只抬视觉高度：法术弹从手臂高度平飞，不贴地 */
    life:1.15, w:cfg.w, hh:cfg.hh,
    dmg:atkVal, pierce:cfg.pierce, hitSet:new Set(),
    color:cfg.color, glow:cfg.glow, core:cfg.core, rot:0, owner:p, trail:true,
    /* ★ v54：远程普攻必须纯水平直射——关掉 21_combat.js 的两处自动追踪块，
       敌人走位/跳跃都能躲开普攻；技能弹不受影响（技能弹没有 noHoming）。 */
    noHoming:true,
    /* ★★ v80：远程普攻只沿发射者当前轨道水平飞行，锁定同一轨道目标 */
    basic:true, lane:shotLane,
    /* ★★ v92 炸弹专家：普攻命中改为安装普通雷管，不造成直接伤害 */
    bombType: w.id === 'bomber' ? 'normal' : null
  };
  G.projectiles.push(pr);
  /* ★ 贴脸补伤：只允许命中同一身位轨道的近身敌人；纵向只看 lane，不看视觉 y */
  for(const e of G.enemies){
    if(!e.alive || entLane(e) !== shotLane) continue;
    const dx = e.x - p.x;
    if(Math.abs(dx) < pr.w*0.5 + e.radius + 16){
      /* ★★v113 刷图普攻雷管改为「释放即挂弹」（已在 22_player.js 普攻动作里挂），
         这里命中不再重复叠；PK 仍按命中挂单体，行为不变。 */
      if(pr.bombType){
        if(!G.isPvp){ /* 刷图：命中不叠弹，避免一次普攻叠两颗 */ }
        else installBombOn(e, pr.bombType, p, 1);
      }
      else if(isDice){
        const _nowT = G.t || 0;
        if((e.diceStunT || 0) <= _nowT){
          e.diceStunT = _nowT + 15;
          e.rootT = Math.max(e.rootT || 0, abnDur(3.0));
          e.rootColor = '#c9a8ff';
          e.hurtT = Math.max(e.hurtT || 0, abnDur(2.0));
          spawnText(e.x, e.y - 60, 120, '眩晕·定身1.5秒', '#ffd700', 18);
        }
      }
      else if(!isDevour) damageEnemy(e, atkVal, p, {kb:200});
      markBasicHit(e);
      pr.hitSet.add(e);
      if(pr.pierce !== undefined){ pr.pierce--; if(pr.pierce < 0) break; }
    }
  }
  /* ★ 财神被动：普攻后把一批气运纸币随机撒满地图，供自己或敌人拾取 */
  if(w.id === 'wealth' && typeof scatterWealthBills === 'function'){
    scatterWealthBills(p, 3);
  }
  playSound('dart');
}

