/* ===== 玩家更新 ===== */
/* ★v173 防御：46_keybind.js 若因脚本顺序/网络尚未执行，避免 kbDown/kbPressed is not defined 把整个更新帧打崩 */
function _safeKbDown(action, pn){ return (typeof kbDown === 'function') ? kbDown(action, pn) : false; }
function _safeKbPressed(action, pn){ return (typeof kbPressed === 'function') ? kbPressed(action, pn) : false; }
function _safeKbProfile(pn){ return (typeof kbProfile === 'function') ? kbProfile(pn) : null; }
function updatePlayer(p, dt){
  const nowT = G.t || 0;
  /* ★★ v104 职业攻速闸门：狂点排队的普攻，到点后自动打出（不加快动作，只保留输入） */
  if(p.attackBuffer > 0 && !p.action && !(p.rootT>0) && !p.dead){
    if(!p.atkReadyAt || nowT >= p.atkReadyAt){
      p.attackBuffer = 0; p.atkReadyAt = 0;   /* 清零让攻击函数自己写入「本次起手+职业间隔」 */
      if(typeof tryPlayerAttack === 'function') tryPlayerAttack(p);
    }
  }
  /* ★★ v64/v82 连携状态递减：禁锢期间冷却只缓慢推进（与敌人 rootT 行为一致） */
  if((p.rootT || 0) > 0){
    p.rootT = Math.max(0, p.rootT - dt);
    for(let i = 0; i < 6; i++) p.cds[i] = Math.max(0, (p.cds[i]||0) - dt * 0.5);
    if(p.rootT === 0) p.statusMark = null;
  }
  /* ★ 霸体计时递减：霸体期间不被击飞/击退/控制打断，但照常受伤 */
  if((p.armorT || 0) > 0) p.armorT = Math.max(0, p.armorT - dt);
  /* ★★ v82：weaken/shock 类状态不设 rootT，按 until 到期清理，避免永久降攻/易伤 */
  if(p.statusMark && (p.rootT||0) <= 0 && (G.t||0) >= p.statusMark.until){
    p.statusMark = null;
  }
  /* ★★v104 普攻连击特色状态递减：dot持续伤害 / slow缓速 / blind致盲 / silence禁技 / chaos混乱 */
  if(p.cbState){
    const cs = p.cbState, nowT = G.t || 0;
    if((cs.kind === 'dot' || cs.kind === 'echo' || cs.kind === 'mark') && nowT >= (cs.nextTick||0)){
      cs.nextTick = nowT + 0.5;
      p.hp -= Math.max(1, Math.round((p.maxHp||p.hp||0) * cs.val));
    }
    if(nowT >= cs.until){
      p.cbState = null; p.cbBlindUntil = 0; p.cbSilenceUntil = 0; p.cbChaosUntil = 0;
    }
  }
  /* ★★v133 减速独立到期：移动速度/攻击速度削弱统一6秒，不受其他短状态提前清除。 */
  if((p.cbSlowUntil||0) > 0 && nowT >= p.cbSlowUntil){ p.cbSlow = 1; p.cbSlowUntil = 0; }
  if(p.cbSelf && (G.t||0) >= p.cbSelf.until) p.cbSelf = null;
  /* ★★v119 元素被动：旧元素减速状态牌继续兼容 */
  if(p.elemFx){
    const fx = p.elemFx, nowT = G.t || 0;
    if(fx.dot > 0 && nowT >= (fx.nextTick||0)){
      fx.nextTick = nowT + 0.5;
      p.hp -= Math.max(1, Math.round((p.maxHp||p.hp||0) * fx.dot));
    }
    if(nowT >= fx.until) p.elemFx = null;
  }
  /* ★★v128 统一推进职业异常状态：流血/灼烧/丹火/熊熊烈火在 PVP 玩家身上生效 */
  if(typeof tickRoleStatuses === 'function') tickRoleStatuses(p, dt);
  if(p.cbT > 0) p.cbT = Math.max(0, p.cbT - dt);
  if(p.kx && Math.abs(p.kx) > 1){
    p.x += p.kx*dt; p.kx *= Math.pow(0.001, dt);
    p.x = clamp(p.x, WORLD_L + 120, WORLD_R);
  }
  if((p.floatT||0) > 0){
    /* ★v171 风口浮空：悬停空中，期间 rootT 同步锁死操作（不能移动/技能/普攻/翻滚/跳跃） */
    p.floatT = Math.max(0, p.floatT - dt);
    p.vy = 0; p.launchT = 0; p.jumpT = 0; p.landingT = 0;
    p.h = 130 + Math.sin((G.t||0)*3)*10;
    if(p.floatT <= 0) p.h = 0;
  }
  else if(p.launchT > 0 && p.landingT <= 0){ p.launchT -= dt; p.vy += 2200*dt; p.h += p.vy*dt; if(p.h<=0){ p.h=0; p.vy=0; p.launchT=0; } }
  else if(p.jumpT > 0){
    p.jumpT -= dt;
    const prog = 1-(p.jumpT/0.55);
    p.h = Math.sin(clamp(prog,0,1)*Math.PI)*150;
    if(p.jumpT <= 0){ p.h=0; p.jumpT=0; p.state='idle'; }
  }
  else if(p.landingT > 0){ p.vy = 0; }
  else if(p.h > 0 || p.vy < 0){ p.vy += 2200*dt; p.h += p.vy*dt; if(p.h<=0){ p.h=0; p.vy=0; if(p.state==='jump') p.state='idle'; } }

  /* ★ 陀螺侠本体自转冲撞：推进自转角与冲刺位移，沿途触碰敌人造成接触伤害 */
  if(typeof spinUpdate === 'function') spinUpdate(p, dt);

  /* ★ 兜底：动作超过时长还没收招（例如异常被打断）就强制解除，避免角色被永久钉住 */
  if(p.action && p.action.type !== 'attack' && p.action.type !== 'storm'
     && p.action.t > (p.action.dur || 1) + 1.0){
    p.action = null;
  }
  let canMove = !p.action || p.action.type === 'storm';
  if(p.action && p.action.type === 'bladeDash' && p.action.phase === 'dash') canMove = true;
  if(p.action && p.action.type === 'attack') canMove = p.action.t > p.action.c.windup + p.action.c.strike;
  /* ★ 技能不再整段定身：前 0.3 秒起手定住，之后允许走动（连放两个技能也不会被钉死原地） */
  if(p.action && !canMove && p.action.type !== 'attack' && p.action.type !== 'storm'
     && p.action.type !== 'bladeDash' && p.action.t > 0.3){
    canMove = true;
  }

  /* ★★ v64/v128 连携状态：root/freeze 完全禁锢；bind 只禁移动，仍可放技能 */
  if((p.rootT || 0) > 0) canMove = false;
  const _bound = (p.bindUntil||0) > (G.t||0);
  if(_bound) canMove = false;
  /* ★★v104 水灵仙连击「水龙绞杀」缓速 + ★★v128 冰属性30%移动减速 */
  const _elemSlow = (p.elemFx && G && (G.t||0) < p.elemFx.until) ? (p.elemFx.slow||1) : 1;
  const moveSpeed = _bound ? 0 : (p.moveSpeed || 350) * (p.cbSlow || 1) * _elemSlow;
  /* ★★ v80 轨道制：所有玩家（含 PK AI）都必须有一个 0~4 身位轨道 */
  if(p.lane === undefined || p.lane === null) p.lane = nearestLane(p.y);
  if(canMove){
    let mx=0, my=0;
    if(p.isAI && G && G.player){
      /* 守门人PK：AI自动走向玩家（横向连续，纵向按轨道切换） */
      const dx = G.player.x - p.x;
      const dist = Math.hypot(dx, G.player.y - p.y);
      if(dist > 60){
        mx = dx / dist;
      } else {
        /* 近距离：随机攻击 */
        if(!p.action && Math.random() < 0.02){
          tryPlayerAttack(p);
        }
      }
    } else {
      /* ★ v41 键位：地下城/城镇PK 用自定义键位（默认 ↑↓←→）；
         ★★ v80：↑↓ 不再是连续 y 移动，而是切换身位轨道（用 kbPressed 单次触发） */
      const pn = p.playerNum || 1;
      /* ★★v104 琴师「乱心音」混乱：左右输入反转2秒 */
      const _chaos = (p.cbState && p.cbState.kind === 'chaos' && (G.t||0) < p.cbState.until) ? -1 : 1;
      if(_safeKbDown('left', pn))  mx += -1 * _chaos;
      if(_safeKbDown('right', pn)) mx +=  1 * _chaos;
    }
    const touch = getTouchInput(p.playerNum);
    if(touch.mx !== 0 || touch.my !== 0){ mx += touch.mx; my += touch.my; }

    /* ★★ v85 轨道切换：按住 ↑/↓ 连续切轨，lane 瞬时切换、视觉 y 由弹簧连续跟随。
       关键修复：按住期间“每帧”都算移动中（保持 run 姿态 + 连续推进 walkPhase），
       不再只有切轨那一帧是 run、其余帧 idle，否则动画会一顿一顿。 */
    let laneStep = 0;
    let verticalHeld = false;
    if(p.isAI){
      if(G && G.player){
        const want = (G.player.lane !== undefined) ? G.player.lane : nearestLane(G.player.y);
        if(want !== p.lane){ laneStep = Math.sign(want - p.lane); verticalHeld = true; }
      }
    } else {
      const pn = p.playerNum || 1;
      /* 键盘纵向：按住连续切轨（首次立即一格，之后每 0.12s 一格；用 while 兼容低帧率） */
      const upHeld = _safeKbDown('up', pn), downHeld = _safeKbDown('down', pn);
      const dir = (upHeld ? -1 : 0) + (downHeld ? 1 : 0);
      if(dir !== 0){
        const atEdge = dir < 0 ? p.lane <= 0 : p.lane >= LANE_COUNT-1;
        if(atEdge){ p._laneHoldDir = dir; p._laneHoldT = LANE_GLIDE_INTERVAL; }
        else {
          verticalHeld = true;
          if(p._laneHoldDir !== dir){
            laneStep = dir;
            p._laneHoldDir = dir;
            p._laneHoldT = LANE_GLIDE_INTERVAL;
          } else {
            p._laneHoldT = (p._laneHoldT || 0) - dt;
            while(p._laneHoldT <= 0){ laneStep = dir; p._laneHoldT += 0.12; }
          }
        }
      } else {
        p._laneHoldDir = 0; p._laneHoldT = 0;
      }
      /* 触屏纵向：独立计时器，避免和键盘方向互相清掉 */
      const tDir = touch.my < -0.35 ? -1 : touch.my > 0.35 ? 1 : 0;
      if(tDir !== 0){
        const atEdge = tDir < 0 ? p.lane <= 0 : p.lane >= LANE_COUNT-1;
        if(atEdge){ p._laneTouchDir = tDir; p._laneTouchT = LANE_GLIDE_INTERVAL; }
        else {
          verticalHeld = true;
          if(p._laneTouchDir !== tDir){
            laneStep = tDir;
            p._laneTouchDir = tDir;
            p._laneTouchT = LANE_GLIDE_INTERVAL;
          } else {
            p._laneTouchT = (p._laneTouchT || 0) - dt;
            while(p._laneTouchT <= 0){ laneStep = tDir; p._laneTouchT += 0.12; }
          }
        }
      } else {
        p._laneTouchDir = 0; p._laneTouchT = 0;
      }
    }
    if(laneStep !== 0){
      const nextLane = clamp(p.lane + laneStep, 0, LANE_COUNT-1);
      if(nextLane === p.lane && !p.isAI) verticalHeld = false; /* 顶到边界就不再播跑动 */
      else p.lane = nextLane;
    }

    const hMoving = !!(mx || my);
    const sp = (keys['ShiftLeft']||keys['ShiftRight'])?1.5:1;
    if(p.isAI){
      /* PK AI 寻路保持原直接速度，不受惯性影响，保证追人精度 */
      if(hMoving){
        const len = Math.hypot(mx,my)||1;
        p.x += (mx/len)*moveSpeed*sp*dt;
        if(mx !== 0) p.facing = mx>0?1:-1;
      }
    } else {
      /* ★ 横向惯性：加速度起步、摩擦减速，取消生硬启停（手感参照 Celeste）。
         纵向身位轨道仍由 glideLaneY 弹簧跟随，不进 vx。 */
      const targetVx = mx !== 0 ? Math.sign(mx)*moveSpeed*sp : 0;
      const curVx = p.vx || 0;
      const ACC = 2800, FRIC = 2200;
      if(targetVx !== 0){
        const dv = targetVx - curVx;
        const step = ACC*dt;
        p.vx = curVx + clamp(dv, -step, step);
      } else {
        const dec = FRIC*dt;
        p.vx = Math.abs(curVx) <= dec ? 0 : curVx - Math.sign(curVx)*dec;
      }
      p.x += p.vx*dt;
      if(mx !== 0) p.facing = mx>0?1:-1;
    }
    /* ★ 篮球终结者：脚本跑位到投篮线，到位后清除并由出手回调接管 */
    if(p.hoopsRunTo){
      const rt = p.hoopsRunTo;
      const dx = rt.x - p.x;
      const step = moveSpeed*1.15*dt;
      if(Math.abs(dx) <= Math.max(step, 4)){
        p.x = rt.x; rt.arrived = true; p.hoopsRunTo = null;
      } else {
        p.x += Math.sign(dx)*step;
        p.facing = rt.x >= p.x ? 1 : -1;
        p.state = 'run'; p.walkPhase += dt*14;
      }
    }
    /* 横向与纵向共用步频，但只累加一次；纵向按住时逐帧推进，动画不再跳帧 */
    if(hMoving) p.walkPhase += dt*(sp>1?16:11);
    else if(verticalHeld) p.walkPhase += dt*11;

    /* 松手后留一小段收尾，视觉 y 还在滑行时继续播跑动，到位后回 idle */
    if(verticalHeld || laneStep !== 0) p._laneSettleT = 0.18;
    else p._laneSettleT = Math.max(0, (p._laneSettleT || 0) - dt);
    if(hMoving || verticalHeld || p._laneSettleT > 0) p.state = 'run';
    else p.state = 'idle';
    /* ★★ v65 PK 自动转向：对手绕到身后、玩家没有主动按左右键、且不在攻击动作中时，
       自动转身面向对手，避免"呆呆背对敌人"。有主动输入时完全听玩家的，不抢操作。 */
    if(G.isPvp && mx === 0 && !p.action){
      const foe = (p === G.player) ? G.player2 : G.player;
      if(foe && !foe.dead && (foe.stealthT||0) <= 0){
        const want = (foe.x >= p.x) ? 1 : -1;
        if(want !== p.facing) p.facing = want;
      }
    }
  }

  const maxX = G.isPvp ? WORLD_R : (G.worldWidth || WORLD_R);
  p.x = clamp(p.x, WORLD_L + 120, maxX);
  /* ★★ v81：玩家纵向位置平滑追到当前身位轨道（判定走 lane 不受影响） */
  /* ★ v86：玩家用恒速滑行，速度曲线平直；PK AI 仍用弹簧（一次对齐多轨需要更快收敛） */
  if(p.isAI) approachLaneY(p, dt, 26); else glideLaneY(p, dt, LANE_GLIDE_SPEED);

  /* ★ 土狼时间：贴地时持续刷新宽限；离地后 0.1s 内仍可起跳 */
  if(p.h <= 0 && p.jumpT <= 0 && p.landingT <= 0) p.coyoteT = 0.1;
  else p.coyoteT = Math.max(0, (p.coyoteT || 0) - dt);
  /* ★ 跳跃输入缓冲：落地前 0.12s 内按跳也会被接住，避免贴地按跳没反应 */
  if((p.jumpBufT || 0) > 0) p.jumpBufT -= dt;
  const jumpPressed = p.playerNum === 2 ? pressed['Numpad0'] : (pressed['Space'] || pressed['KeyK']);
  if(jumpPressed) p.jumpBufT = 0.12;

  if(p.landingT > 0){
    p.landingT -= dt;
    const t = 1-(p.landingT/0.4);
    p.h = (p.landingStartH||100)*(1-easeOutQuad(clamp(t,0,1)));
    p.vy = 0;
    if(p.landingT <= 0){ p.h=0; p.landingT=0; p.state='idle'; spawnParticles(p.x, p.y, 10, {color:'#aaa', angle:-Math.PI/2, spread:1.0, spMin:40, spMax:120, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:5}); }
  } else if((p.jumpBufT||0) > 0 && (p.h <= 0 || (p.coyoteT||0) > 0) && !p.jumpT && !p.action){
    p.jumpBufT = 0;
    p.jumpT = 0.55; p.state = 'jump';
    spawnParticles(p.x, p.y, 12, {color:'#fff', angle:-Math.PI/2, spread:0.8, spMin:80, spMax:200, lifeMin:0.3, lifeMax:0.6, sizeMin:3, sizeMax:6});
    playSound('jump');
  }

  /* ★ 闪避翻滚机制 + 格挡窗口 */
  if(p.dodgeT > 0){
    p.dodgeT -= dt;
    /* ★ 格挡窗口：翻滚前0.15秒内可以格挡 */
    const inParryWindow = p.dodgeT > (0.4 - 0.15);
    p.parryActive = inParryWindow;
    p.invuln = Math.max(p.invuln, 0.1); /* 翻滚期间无敌 */
    const dodgeSpeed = 600;
    p.x += p.dodgeDir * dodgeSpeed * dt;
    p.x = clamp(p.x, WORLD_L + 120, G.isPvp ? WORLD_R : (G.worldWidth || WORLD_R));
    /* ★ v81：翻滚中同样平滑追轨道 */
    /* ★ v86：玩家用恒速滑行，速度曲线平直；PK AI 仍用弹簧（一次对齐多轨需要更快收敛） */
  if(p.isAI) approachLaneY(p, dt, 26); else glideLaneY(p, dt, LANE_GLIDE_SPEED);
    /* 翻滚动画：身体蜷缩旋转 */
    const dodgeProg = 1 - (p.dodgeT / 0.4);
    p.bodyLean = Math.sin(dodgeProg * Math.PI) * 0.8 * p.dodgeDir;
    p.kneeBend = 15;
    p.upperArmAng = 1.8;
    p.foreArmAng = -1.5;
    p.backUpperArmAng = 1.9;
    p.backForeArmAng = -1.4;
    /* 格挡窗口特效：金色光环 */
    if(inParryWindow && Math.random() < 0.5){
      spawnParticles(p.x, p.y - 50, 2, {color:'#ffd700', angle:rand(0,TAU), spread:1.0, spMin:30, spMax:80, lifeMin:0.15, lifeMax:0.3, sizeMin:2, sizeMax:4, grav:-50});
    }
    /* 翻滚拖尾粒子 */
    if(Math.random() < 0.3){
      spawnParticles(p.x, p.y - 30, 2, {color:'#aaa', angle:Math.PI + p.dodgeDir * 0.5, spread:0.5, spMin:50, spMax:150, lifeMin:0.2, lifeMax:0.4, sizeMin:2, sizeMax:4, grav:200});
    }
    if(p.dodgeT <= 0){
      p.state = 'idle';
      p.bodyLean = 0.05;
      p.kneeBend = 3;
      p.parryActive = false;
    }
  } else {
    /* 闪避冷却恢复 */
    if(p.dodgeCd > 0) p.dodgeCd -= dt;
    /* 体力恢复 */
    p.stamina = Math.min(p.maxStamina, p.stamina + 20 * dt);
    /* 闪避输入：★ v42 统一走键位表（默认 C = 滑翔/闪避） */
    let dodgeKey;
    if(typeof kbPressed === 'function'){
      dodgeKey = kbPressed('glide', p.playerNum);
    } else {
      dodgeKey = p.playerNum === 1 ? (pressed['ShiftLeft'] || pressed['KeyL']) : (pressed['ShiftRight'] || pressed['Numpad3']);
    }
    /* 老习惯兜底：Shift 仍然可以滑翔，不强制改手 */
    if(!dodgeKey){
      dodgeKey = p.playerNum === 1 ? (pressed['ShiftLeft'] || pressed['KeyL']) : (pressed['ShiftRight'] || pressed['Numpad3']);
    }
    if(dodgeKey && p.dodgeCd <= 0 && p.stamina >= 20 && !p.action && p.h <= 0 && !p.jumpT){
      p.dodgeT = 0.4;
      /* ★ Roguelike: 闪避冷却缩减 */
      p.dodgeCd = 0.6 * (p.dodgeCdMul || 1);
      p.stamina -= 20;
      p.state = 'dodge';
      /* 翻滚方向：根据输入方向或面朝方向 */
      let dodgeDir = p.facing;
      {
        const pn2 = p.playerNum || 1;
        if(_safeKbDown('left', pn2)) dodgeDir = -1;
        else if(_safeKbDown('right', pn2)) dodgeDir = 1;
      }
      p.dodgeDir = dodgeDir;
      p.facing = dodgeDir;
      playSound('jump');
      spawnParticles(p.x, p.y, 8, {color:'#fff', angle:-Math.PI/2, spread:1.0, spMin:100, spMax:250, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:5});
    }
  }

  if(p.action){
    p.action.t += dt;
    if(p.action.type === 'attack'){
      const c = p.action.c, t = p.action.t;
      const totalDur = c.windup+c.strike+c.recover;
      const wType = p.action.weaponType;
      if(t < c.windup){
        const k = t/c.windup;
        p.kneeBend = lerp(3,10,k);
        if(wType === 'fist'){
          /* 太极拳蓄力：双臂划弧后引，沉肘坐腕 */
          if(c.type === 'wardOff' || c.type === 'rollback'){
            p.upperArmAng = lerp(1.0, 1.9, k);
            p.foreArmAng = lerp(-1.1, -1.4, k);
            p.backUpperArmAng = lerp(1.5, 1.8, k);
            p.backForeArmAng = lerp(-1.5, -1.2, k);
            p.bodyLean = lerp(0.05, -0.08, k);
            p.legPose = lerp(0, 0.6, k);
          } else if(c.type === 'press' || c.type === 'push'){
            p.upperArmAng = lerp(1.0, 1.3, k);
            p.foreArmAng = lerp(-1.1, -1.6, k);
            p.backUpperArmAng = lerp(1.5, 1.2, k);
            p.backForeArmAng = lerp(-1.5, -1.5, k);
            p.bodyLean = lerp(0.05, -0.1, k);
            p.legPose = lerp(0, -0.3, k);
          } else {
            p.upperArmAng = lerp(1.0, 0.7 + Math.sin(k*Math.PI)*0.5, k);
            p.foreArmAng = lerp(-1.1, -1.3, k);
            p.backUpperArmAng = lerp(1.5, 2.0 - Math.sin(k*Math.PI)*0.5, k);
            p.backForeArmAng = lerp(-1.5, -1.0, k);
            p.bodyLean = lerp(0.05, Math.sin(k*Math.PI)*0.08, k);
            p.legPose = lerp(0, Math.sin(k*Math.PI*2)*0.4, k);
          }
        } else if(wType === 'sword' || wType === 'spear'){
          /* 剑/枪蓄力：手臂后引，肘部下沉，力从腰发 */
          p.upperArmAng = lerp(1.05, 2.0, k);
          p.foreArmAng = lerp(-1.1, -0.8, k);
          p.backUpperArmAng = lerp(1.5, 1.6, k);
          p.backForeArmAng = lerp(-1.5, -1.3, k);
          p.bodyLean = lerp(0.05, -0.12, k);
        } else if(wType === 'blade'){
          /* 刀蓄力：举刀过顶，腰身后仰 */
          p.upperArmAng = lerp(1.1, 0.4, k);
          p.foreArmAng = lerp(-1.15, -0.5, k);
          p.backUpperArmAng = lerp(1.45, 1.6, k);
          p.backForeArmAng = lerp(-1.4, -1.2, k);
          p.bodyLean = lerp(0.04, 0.1, k);
        }
      } else if(t < c.windup+c.strike){
        const k = (t-c.windup)/c.strike;
        p.kneeBend = 10;
        if(wType === 'fist'){
          /* 太极拳出击：力起于脚，发于腿，主宰于腰，形于手指 */
          if(c.type === 'wardOff'){
            p.upperArmAng = lerp(1.9, 0.4, easeOutQuad(k));
            p.foreArmAng = lerp(-1.4, -0.5, easeOutQuad(k));
            p.backUpperArmAng = lerp(1.8, 1.9, easeOutQuad(k));
            p.backForeArmAng = lerp(-1.2, -1.4, easeOutQuad(k));
            p.bodyLean = lerp(-0.08, 0.15, easeOutQuad(k));
            p.legPose = lerp(0.6, 1.0, easeOutQuad(k));
          } else if(c.type === 'rollback'){
            p.upperArmAng = lerp(1.9, 1.2, easeOutQuad(k));
            p.foreArmAng = lerp(-1.4, -1.0, easeOutQuad(k));
            p.backUpperArmAng = lerp(1.8, 1.5, easeOutQuad(k));
            p.backForeArmAng = lerp(-1.2, -1.3, easeOutQuad(k));
            p.bodyLean = lerp(-0.08, 0.1, easeOutQuad(k));
            p.legPose = lerp(0.6, 0.8, easeOutQuad(k));
          } else if(c.type === 'press'){
            p.upperArmAng = lerp(1.3, 0.3, easeOutQuad(k));
            p.foreArmAng = lerp(-1.6, -0.5, easeOutQuad(k));
            p.backUpperArmAng = lerp(1.2, 0.5, easeOutQuad(k));
            p.backForeArmAng = lerp(-1.5, -0.6, easeOutQuad(k));
            p.bodyLean = lerp(-0.1, 0.2, easeOutQuad(k));
            p.legPose = lerp(-0.3, 0.9, easeOutQuad(k));
          } else if(c.type === 'push'){
            p.upperArmAng = lerp(1.3, 0.5, easeOutQuad(k));
            p.foreArmAng = lerp(-1.6, -0.4, easeOutQuad(k));
            p.backUpperArmAng = lerp(1.2, 0.7, easeOutQuad(k));
            p.backForeArmAng = lerp(-1.5, -0.5, easeOutQuad(k));
            p.bodyLean = lerp(-0.1, 0.2, easeOutQuad(k));
            p.legPose = lerp(-0.3, 0.85, easeOutQuad(k));
          } else {
            p.upperArmAng = lerp(0.7, 0.1, easeOutQuad(k));
            p.foreArmAng = lerp(-1.3, -0.3, easeOutQuad(k));
            p.backUpperArmAng = lerp(2.0, 2.2, easeOutQuad(k));
            p.backForeArmAng = lerp(-1.0, -0.8, easeOutQuad(k));
            p.bodyLean = lerp(0.08, 0.25, easeOutQuad(k));
            p.legPose = lerp(0, 1.1, easeOutQuad(k));
          }
        } else if(wType === 'sword' || wType === 'spear'){
          /* 剑/枪刺出：手臂前伸，力达尖端 */
          p.upperArmAng = lerp(2.0, 0.3, easeOutQuad(k));
          p.foreArmAng = lerp(-0.8, -0.2, easeOutQuad(k));
          p.backUpperArmAng = lerp(1.6, 1.5, easeOutQuad(k));
          p.backForeArmAng = lerp(-1.3, -1.4, easeOutQuad(k));
          p.bodyLean = lerp(-0.12, 0.18, easeOutQuad(k));
        } else if(wType === 'blade'){
          /* 刀劈下：举高劈低，腰马合一 */
          p.upperArmAng = lerp(0.4, 1.5, easeOutQuad(k));
          p.foreArmAng = lerp(-0.5, -0.3, easeOutQuad(k));
          p.backUpperArmAng = lerp(1.6, 1.5, easeOutQuad(k));
          p.backForeArmAng = lerp(-1.2, -1.3, easeOutQuad(k));
          p.bodyLean = lerp(0.1, 0.22, easeOutQuad(k));
        }
      } else {
        const k = (t-c.windup-c.strike)/c.recover;
        /* 恢复阶段：回到格斗架势 */
        const recovUpper = wType==='sword'?1.05:wType==='blade'?1.1:wType==='spear'?0.95:1.0;
        const recovFore = wType==='sword'?-1.1:wType==='blade'?-1.15:wType==='spear'?-1.0:-1.1;
        const recovBackUpper = wType==='sword'?1.5:wType==='blade'?1.45:wType==='spear'?1.1:1.3;
        const recovBackFore = wType==='sword'?-1.5:wType==='blade'?-1.4:wType==='spear'?-1.15:-1.4;
        p.upperArmAng = lerp(p.upperArmAng,recovUpper,easeOutQuad(k));
        p.foreArmAng = lerp(p.foreArmAng,recovFore,easeOutQuad(k));
        p.backUpperArmAng = lerp(p.backUpperArmAng,recovBackUpper,easeOutQuad(k));
        p.backForeArmAng = lerp(p.backForeArmAng,recovBackFore,easeOutQuad(k));
        p.weaponAng = lerp(p.weaponAng,0,easeOutQuad(k));
        p.bodyLean = lerp(p.bodyLean,0.05,easeOutQuad(k));
        p.kneeBend = lerp(p.kneeBend,3,easeOutQuad(k));
        p.legPose = lerp(p.legPose,0,easeOutQuad(k));
      }
      if(p.landingT <= 0){
        if(p.action.weaponType === 'sword' || p.action.weaponType === 'spear'){
          if(c.type === 'thrust' && t > c.windup*0.5 && t < c.windup+c.strike+0.05) p.x += p.facing*650*dt;
        } else if(p.action.weaponType === 'blade' && c.type === 'chop'){
          if(t > c.windup && t < c.windup+c.strike) p.x += p.facing*350*dt;
        } else if(p.action.weaponType === 'fist'){
          if((c.type === 'push' || c.type === 'cloudHands') && t > c.windup && t < c.windup+c.strike) p.x += p.facing*(c.type==='cloudHands'?280:200)*dt;
        } else if(c.type === 'slam' && t > c.windup && t < c.windup+c.strike){
          p.x += p.facing*200*dt;
        }
      }
      if(!p.action.hitDone && t >= c.windup && t < c.windup+c.strike){
        p.action.hitDone = true;
        const w = WEAPONS[p.weaponIdx];
        /* ★★v113 炸弹专家刷图：普攻「一旦释放」就往房间雷场挂一颗普通雷管，
           不再要求投射物命中怪物；PK 完全不走上这一行，仍按命中判定挂单体。 */
        if(w.id === 'bomber' && !G.isPvp && typeof installBombField === 'function'){
          installBombField(p, 'normal', 1);
        }
        if(RANGED_BASIC_WEAPONS[w.id]){
          /* 远程普攻：发射投射物，取代近身矩形判定 */
          fireBasicProjectile(p, c);
        } else {
          let hitCx = p.x + p.facing*(c.reach*0.6), hitCy = p.y, hitW = c.reach*1.1, hitH = 80;
          if(c.type === 'thrust'){ hitW = c.reach*1.3; hitH = 50; }
          if(c.type === 'slam'){ hitW = c.reach*1.2; hitH = 100; }
          if(c.type === 'cloudHands'){ hitW = c.reach*1.4; hitH = 110; }
          if(c.type === 'push' || c.type === 'press'){ hitW = c.reach*1.2; hitH = 90; }
          hitW += 36;   /* ★ v79：前缘多给 36px 容错，敌人在身前就不会「擦肩而过」 */
          /* ★ v79：普攻竖向判定放宽到 5 身位，避免「人在面前却打不到」 */
          meleeHitRect(p, hitCx, hitCy, hitW, hitH, playerAtk()*c.dmg,
                       {kb:c.kb, launch:c.launch, basic:true});
        }
        /* ★v102 剑士「十连剑气」：普攻连续命中10次，角色化剑消失，全屏随机交叉剑气必中敌人一次 */
        if(w.id === 'sword' && typeof triggerSwordQiBarrage === 'function'){
          triggerSwordQiBarrage(p, playerAtk()*c.dmg);
        }
        /* ★v104 其余22职业：普攻连击特色终结（次数按职业、间隔按 BASIC_ATK_GAP，狂点无效） */
        if(w.id !== 'sword' && w.id !== 'bomber' && typeof triggerBasicCombo === 'function'){
          triggerBasicCombo(p, playerAtk()*c.dmg*(RANGED_BASIC_WEAPONS[w.id]?RANGED_BASIC_DMG_MUL:1));
        }
        /* ★ 普攻特效长度 = 实际命中前缘（命中矩形前缘 ≈ 0.6*reach + 0.5*判定宽），
           玩家一眼就能看出攻击够不够得着 */
        const extF = (c.type === 'thrust') ? 1.25 : (c.type === 'slam') ? 1.2
                   : (c.type === 'cloudHands') ? 1.3 : (c.type === 'push' || c.type === 'press') ? 1.2 : 1.15;
        const ext = extF * c.reach + 36;   /* ★ v79：特效长度同步加长，判定到哪就看到哪 */
        if(w.id === 'sword'){
          const size = Math.min(1.15, Math.max(0.6, (ext - 60) / 140));    /* ★v109 弧刃收敛：不再随攻击距离无限放大 */
          if(c.type === 'thrust') addEffect('slashArc', p.x, p.y, 0.15, {facing:p.facing, color:'#9fe6ff', size, typeStr:'stab'});
          else if(c.type === 'upcut') addEffect('slashArc', p.x, p.y, 0.2, {facing:p.facing, color:'#9fe6ff', size, typeStr:'up'});
          else addEffect('slashArc', p.x, p.y, 0.2, {facing:p.facing, color:'#9fe6ff', size});
        } else if(w.id === 'blade'){
          const size = Math.min(1.15, Math.max(0.7, (ext - 60) / 140));
          addEffect('slashArc', p.x, p.y, 0.3, {facing:p.facing, color:'#ff8a4a', size, typeStr:'blade'});
          if(c.type === 'slam') G.shake = Math.max(G.shake, 18);
        } else if(w.id === 'spear'){
          /* ★ 突刺光带直达命中前缘（原来没传 endX/endY，光带其实没画出来） */
          addEffect('spearLine', p.x, p.y - 55, 0.15, {facing:p.facing, color:'#ffd96a', endX:p.x + p.facing*ext, endY:p.y - 55, width:12});
        } else if(w.id === 'fist'){
          /* 太极拳气劲弧：半径随命中前缘走，弧形本身就是范围指示（粒子已精简） */
          const arcR = c.reach * ((c.type === 'cloudHands') ? 0.9 : ((c.type === 'push' || c.type === 'press') ? 0.8 : 0.75));
          const arcCx = p.x + p.facing*(c.reach*0.4);
          const arcCy = p.y - 50;
          addEffect('taiChiArc', arcCx, arcCy, 0.45, {facing:p.facing, color:'#ffcc33', radius:arcR, comboType:c.type});
          /* ★ 格斗家普攻粒子减量（配合全局 FX_PSCALE.player 再砍一半） */
          const particleCount = c.type === 'cloudHands' ? 8 : 5;
          for(let i=0;i<particleCount;i++){
            const angle = p.facing>0 ? (-Math.PI*0.4 + (i/particleCount)*Math.PI*0.8) : (Math.PI*0.6 + (i/particleCount)*Math.PI*0.8);
            const dist = arcR * (0.5 + Math.random()*0.5);
            const px = arcCx + Math.cos(angle)*dist;
            const py = arcCy + Math.sin(angle)*dist*0.6;
            setTimeout(()=>{
              if(!G || gameState!=='playing') return;
              spawnParticles(px, py, 2, {color: i%3===0?'#fff':i%3===1?'#ffcc33':'#ff9933', angle:angle+p.facing*0.5, spread:0.6, spMin:40, spMax:120, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:5, grav:200});
            }, i*8);
          }
          spawnParticles(arcCx, arcCy, 6, {color:'#ffcc33', angle:p.facing>0?0:Math.PI, spread:0.8, spMin:80, spMax:200, lifeMin:0.2, lifeMax:0.5, sizeMin:3, sizeMax:6, grav:100});
          if(c.type === 'cloudHands'){
            for(let i=0;i<6;i++){
              const a = i*(TAU/6);
              const r = arcR*0.7;
              spawnParticles(arcCx+Math.cos(a)*r, arcCy+Math.sin(a)*r*0.5, 3, {color:i%4===0?'#fff':i%4===1?'#ffcc33':i%4===2?'#ff9933':'#ffdd66', angle:a, spread:0.5, spMin:60, spMax:180, lifeMin:0.3, lifeMax:0.7, sizeMin:3, sizeMax:7, grav:0});
            }
            G.shake = Math.max(G.shake, 15);
          }
        } else if(w.id === 'herb'){
          /* ★ 炼药师：药囊挥出，绿色药屑与一小团毒雾 */
          const hx = p.x + p.facing * (c.reach * 0.55), hy = p.y - 52;
          addEffect('slashArc', hx, hy, 0.24, {facing:p.facing, color:'#7ed957', size:1.2});
          addEffect('poisonCloud', hx, hy + 12, 0.5, {color:'#7ed957', r:48});
          addEffect('hitRing', hx, hy, 0.28, {color:'#d8ff9a', r:44});
          for(let i = 0; i < 7; i++){
            const ang = p.facing > 0 ? (-0.6 + Math.random() * 1.2) : (Math.PI - 0.6 + Math.random() * 1.2);
            spawnParticles(hx, hy, 1, {color:i % 3 ? '#7ed957' : '#d8ff9a', angle:ang, spread:0.5,
              spMin:60, spMax:210, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:6, grav:220});
          }
        } else if(w.id === 'axe'){
          /* ★ 撼山者：斧气弧贴齐命中距离，碎石精简 ★v109 弧刃收敛上限 */
          const size = Math.min(1.15, Math.max(0.7, (ext - 60) / 140));
          addEffect('slashArc', p.x, p.y, 0.3, {facing:p.facing, color:'#ffb04a', size, typeStr:'blade'});
          const hx = p.x + p.facing * (c.reach * 0.55), hy = p.y - 54;
          addEffect('emberBurst', hx, hy, 0.36, {color:'#ffb04a', r:64, n:8, rot:rand(0, TAU)});
          addEffect('groundCrack', hx, p.y + 4, 0.5, {angle:p.facing > 0 ? 0 : Math.PI, color:'#ffb04a'});
          for(let i = 0; i < 5; i++){
            const ang = p.facing > 0 ? (-0.7 + Math.random() * 1.4) : (Math.PI - 0.7 + Math.random() * 1.4);
            spawnParticles(hx, hy, 1, {color:i % 4 === 0 ? '#c9a06a' : (i % 2 ? '#ffb04a' : '#ffd08a'), angle:ang, spread:0.6,
              spMin:100, spMax:300, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:7, grav:420});
          }
          G.shake = Math.max(G.shake, 12);
        } else if(w.id === 'talisman'){
          /* ★ 符咒师：符纸炸开，黄符碎片与电光 */
          const hx = p.x + p.facing * (c.reach * 0.55), hy = p.y - 54;
          addEffect('talisman', hx, hy, 0.42, {color:'#ffe066', n:2, r:22, rise:18});
          addEffect('hitRing', hx, hy, 0.3, {color:'#fff6b0', r:50});
          addEffect('lightning', hx, hy, 0.28, {color:'#fff6b0', scale:0.8, fromY:-90});
          for(let i = 0; i < 7; i++){
            const ang = p.facing > 0 ? (-0.6 + Math.random() * 1.2) : (Math.PI - 0.6 + Math.random() * 1.2);
            spawnParticles(hx, hy, 1, {color:i % 3 === 0 ? '#ffffff' : '#ffe066', angle:ang, spread:0.5,
              spMin:80, spMax:240, lifeMin:0.2, lifeMax:0.5, sizeMin:2, sizeMax:6, grav:160});
          }
        } else if(w.id === 'cauldron'){
          /* ★ 丹道师：鼎火喷发，火星与灰烬 */
          const hx = p.x + p.facing * (c.reach * 0.55), hy = p.y - 54;
          addEffect('groundFire', hx, p.y, 0.45, {color:'#ff7a4a'});
          addEffect('emberBurst', hx, hy, 0.4, {color:'#ff7a4a', r:70, n:9, rot:rand(0, TAU)});
          addEffect('hitRing', hx, hy, 0.3, {color:'#ffd08a', r:46});
          for(let i = 0; i < 8; i++){
            const ang = p.facing > 0 ? (-0.7 + Math.random() * 1.4) : (Math.PI - 0.7 + Math.random() * 1.4);
            spawnParticles(hx, hy, 1, {color:i % 3 === 0 ? '#fff6c8' : (i % 2 ? '#ff7a4a' : '#ffb04a'), angle:ang, spread:0.55,
              spMin:70, spMax:230, lifeMin:0.22, lifeMax:0.55, sizeMin:2, sizeMax:7, grav:-60});
          }
        } else if(w.id === 'poet'){
          /* ★ v64/v65 诗剑仙：专用「折扇挥风」——扇骨从身前展开、风刃尖端明确指向 p.facing。
             取代通用 slashArc 旋转弧（那个开口朝内像回拉，用户始终觉得方向反）。
             fanSlash 内部用 ctx.scale(facing,1)，所有几何都朝攻击方向展开，方向一目了然。
             v65 模型重做后图集原生朝右、无faceLeft，人物与特效同向。 */
          const hx = p.x + p.facing * (c.reach * 0.5), hy = p.y - 54;
          addEffect('fanSlash', hx, hy, 0.26, {facing:p.facing, color:'#7fffd4', size:1.0});
          addEffect('hitRing', hx, hy, 0.28, {color:'#b388ff', r:42});
          for(let i = 0; i < 3; i++){
            const ang = p.facing > 0 ? (-0.4 + Math.random() * 0.8) : (Math.PI - 0.4 + Math.random() * 0.8);
            spawnParticles(hx + p.facing*14, hy, 1, {color:i % 2 ? '#9fffe0' : '#ffffff', angle:ang, spread:0.35,
              spMin:90, spMax:180, lifeMin:0.18, lifeMax:0.34, sizeMin:2, sizeMax:4, grav:140});
          }
        } else {
          /* ★★v109 普攻弧刃修正：
             ① 远程职业（zither/frost/archer/strategist/painter/serpent/wind/ghost）已有
                fireBasicProjectile 投射物作为攻击视觉，再画一道大圆弧纯属多余，
                且攻击距离越远弧被放得越大（曾横跨整屏），因此远程职业不再画 themeArc；
             ② 近战职业弧刃固定为贴身小弧，不再随攻击距离线性放大。 */
          if(!RANGED_BASIC_WEAPONS[w.id]){
            const main = (w.color || '#ffffff');
            const size = Math.min(1.0, Math.max(0.7, (ext - 60) / 180));
            addEffect('themeArc', p.x, p.y, 0.26, {facing:p.facing, color:main, size, reach:ext});
          }
        }
        G.shake = Math.max(G.shake, c.dmg>1.5?10:5);
        G.hitstop = Math.max(G.hitstop, c.dmg>1.5?0.06:0.03);
      }
      /* ★v104 美学精简：删掉手部轨迹粒子与光屑拖尾。
         普攻视觉由各职业专属弧刃（themeArc/slashArc/fanSlash 等）承担，
         粒子拖尾既刺眼又占资源且没有识别意义，不再保留。 */
      const cancelTime = c.windup + c.strike;
      if(p.attackBuffer > 0 && t >= cancelTime && p.action.idx < 4){
        p.attackBuffer = 0; p.comboIdx = p.action.idx+1; p.action = null; tryPlayerAttack(p);
      } else if(t >= totalDur){
        p.action = null;
      }
    } else if(p.action.type === 'storm'){
      p.upperArmAng = 0; p.foreArmAng = 0; p.weaponAng = 0;
      if(p.action.t >= p.action.dur) p.action = null;
    } else if(p.action.type === 'cast'){
      /* ★ 新职业技能的通用施法姿态：到时间自动收招 */
      p.kneeBend = 6;
      if(p.action.t >= p.action.dur) p.action = null;
    } else if(p.action.type === 'bladeDash'){
      if(p.action.t >= p.action.dur) p.action = null;
    } else if(p.action.type === 'fistCharge'){
      const ck = clamp(p.action.t/p.action.dur, 0, 1);
      p.upperArmAng = lerp(1.0,2.0,ck);
      p.foreArmAng = lerp(-1.1,-1.5,ck);
      p.backUpperArmAng = lerp(1.5,1.7,ck);
      p.backForeArmAng = lerp(-1.5,-1.2,ck);
      p.weaponAng = 0;
      p.bodyLean = lerp(0.05,-0.12,ck);
      p.kneeBend = lerp(3,10,ck);
      if(p.action.t >= p.action.dur) p.action = null;
    } else if(p.action.type === 'fistMeditate'){
      const mk = clamp(p.action.t/p.action.dur, 0, 1);
      p.upperArmAng = lerp(1.0,1.6,mk);
      p.foreArmAng = lerp(-1.1,-1.2,mk);
      p.backUpperArmAng = lerp(1.5,1.6,mk);
      p.backForeArmAng = lerp(-1.5,-1.3,mk);
      p.weaponAng = 0;
      p.bodyLean = 0.03;
      p.kneeBend = lerp(3,12,mk);
      if(mk > 0.5) p.kneeBend = 12-(mk-0.5)*10;
      if(p.action.t >= p.action.dur) p.action = null;
    } else if(p.action.type === 'swordCharge'){
      /* 剑系蓄力：剑举于身前，蓄力待发 */
      const sk = clamp(p.action.t/p.action.dur, 0, 1);
      p.upperArmAng = lerp(1.05, 0.6, sk);
      p.foreArmAng = lerp(-1.1, -0.8, sk);
      p.backUpperArmAng = lerp(1.5, 1.6, sk);
      p.backForeArmAng = lerp(-1.5, -1.3, sk);
      p.weaponAng = 0;
      p.bodyLean = lerp(0.05, -0.08, sk);
      p.kneeBend = lerp(3, 8, sk);
      if(p.action.t >= p.action.dur) p.action = null;
    } else if(p.action.type === 'bladeCharge'){
      /* 刀系蓄力：刀举过顶 */
      const bk = clamp(p.action.t/p.action.dur, 0, 1);
      p.upperArmAng = lerp(1.1, 0.5, bk);
      p.foreArmAng = lerp(-1.15, -0.6, bk);
      p.backUpperArmAng = lerp(1.45, 1.6, bk);
      p.backForeArmAng = lerp(-1.4, -1.2, bk);
      p.weaponAng = 0;
      p.bodyLean = lerp(0.04, 0.1, bk);
      p.kneeBend = lerp(3, 10, bk);
      if(p.action.t >= p.action.dur) p.action = null;
    } else if(p.action.type === 'spearCharge' || p.action.type === 'spearThrust'){
      /* 枪系蓄力：枪身后拉，力从腰发 */
      const spk = clamp(p.action.t/p.action.dur, 0, 1);
      p.upperArmAng = lerp(0.95, 1.6, spk);
      p.foreArmAng = lerp(-1.0, -0.8, spk);
      p.backUpperArmAng = lerp(1.1, 1.3, spk);
      p.backForeArmAng = lerp(-1.15, -1.0, spk);
      p.weaponAng = 0;
      p.bodyLean = lerp(0.08, 0.15, spk);
      p.kneeBend = lerp(3, 6, spk);
      if(p.action.t >= p.action.dur) p.action = null;
    }
  } else {
    /* ★ 修复：待机姿态 - 真人格斗站姿，双手护于胸前，加入呼吸动画 */
    const idleBreathe = Math.sin(G.t * 2.2) * 0.03;
    const idleBreatheLean = Math.sin(G.t * 2.2) * 0.01;
    const wType = WEAPONS[p.weaponIdx].id;
    /* 格斗站姿：上臂前伸约45°，前臂弯曲约90°，双手抬至胸口高度 */
    let idleUpper = 1.15 + idleBreathe, idleFore = -1.25, idleWeapon = 0, idleLean = 0.05;
    let idleBackUpper = 1.35, idleBackFore = -1.35;
    if(wType === 'sword'){
      /* 剑客：侧身持剑，前手伸剑，后手护于胸前 */
      idleUpper = 1.05 + idleBreathe; idleFore = -1.1; idleLean = 0.06;
      idleBackUpper = 1.5; idleBackFore = -1.5;
    } else if(wType === 'blade'){
      /* 刀客：刀持于体侧，微微后仰 */
      idleUpper = 1.1 + idleBreathe; idleFore = -1.15; idleLean = 0.04;
      idleBackUpper = 1.45; idleBackFore = -1.4;
    } else if(wType === 'spear'){
      /* 枪手持枪前伸，双手握枪 */
      idleUpper = 0.95 + idleBreathe; idleFore = -1.0; idleLean = 0.08;
      idleBackUpper = 1.1; idleBackFore = -1.15;
    } else if(wType === 'fist'){
      /* 拳师：双拳抱于胸前，沉肩坠肘 */
      idleUpper = 1.0 + idleBreathe; idleFore = -1.4; idleLean = 0.03;
      idleBackUpper = 1.3; idleBackFore = -1.45;
    }
    p.upperArmAng = lerp(p.upperArmAng, idleUpper, Math.min(1, dt*10));
    p.foreArmAng = lerp(p.foreArmAng, idleFore, Math.min(1, dt*10));
    p.backUpperArmAng = lerp(p.backUpperArmAng, idleBackUpper, Math.min(1, dt*10));
    p.backForeArmAng = lerp(p.backForeArmAng, idleBackFore, Math.min(1, dt*10));
    p.weaponAng = lerp(p.weaponAng, idleWeapon, Math.min(1, dt*10));
    p.bodyLean = lerp(p.bodyLean, idleLean + idleBreatheLean, Math.min(1, dt*10));
    p.kneeBend = lerp(p.kneeBend, wType==='fist'?5:3, Math.min(1, dt*10));
    p.legPose = lerp(p.legPose, 0, Math.min(1, dt*10));
  }
}

function handleInput(){
  /* ★ 剧情对话优先：对话进行中，确认键/空格只用于翻页，不触发战斗操作 */
  if(DIALOGUE){
    if(DIALOGUE.picking && typeof chooseDialogue === 'function'){
      if(pressed['Digit1']) chooseDialogue(0);
      else if(pressed['Digit2']) chooseDialogue(1);
      else if(pressed['Digit3']) chooseDialogue(2);
      for(const k in pressed) delete pressed[k];
      return;
    }
    if(pressed['Space'] || pressed['KeyJ'] || pressed['Enter'] || pressed['Escape'] || pressed['KeyK']){
      advanceDialogue();
      for(const k in pressed) delete pressed[k];
    }
    return;
  }
  if(gameState === 'menu'){
    if(pressed['KeyW'] || pressed['ArrowUp']) menuSelection = (menuSelection+2)%3;
    if(pressed['KeyS'] || pressed['ArrowDown']) menuSelection = (menuSelection+1)%3;
    if(pressed['Space'] || pressed['KeyJ'] || pressed['Enter']){
      if(menuSelection === 1){
        /* 双人PK：直接进入武器选择（1级平衡） */
        gameState = 'pvpSelect';
        pvpState = 'both'; pvpSelect = [0,1]; pvpReady = [false,false]; pvpWinner = -1;
        if(typeof pvpSelScroll !== 'undefined'){ pvpSelScroll = [0,0]; pvpSelDrag = null; }
        pvpFromMenu = true;
      } else {
        /* 单人冒险 / 开始：进入职业选择 */
        charSelectState.phase = 'single';
        charSelectState.step = 0;
        charSelectState.selections = [0, 0];
        if(typeof charSelScroll !== 'undefined') charSelScroll = 0;
        gameState = 'charSelect';
      }
    }
    for(const k in pressed) delete pressed[k]; return;
  }
  if(gameState === 'charSelect'){
    const step = charSelectState.step;
    const N = CHARACTERS.length, COLS = 4;
    let sel = charSelectState.selections[step];
    let moved = false;
    if(pressed['KeyA'] || pressed['ArrowLeft']){ sel = (sel + N - 1) % N; moved = true; }
    if(pressed['KeyD'] || pressed['ArrowRight']){ sel = (sel + 1) % N; moved = true; }
    if(pressed['KeyW'] || pressed['ArrowUp']){ sel = (sel - COLS + N) % N; moved = true; }
    if(pressed['KeyS'] || pressed['ArrowDown']){ sel = (sel + COLS) % N; moved = true; }
    charSelectState.selections[step] = sel;
    /* ★v88 键盘选择时自动把选中项滚入可视区（每行4角色） */
    if(moved && typeof charSelScrollMax !== 'undefined'){
      const CARD_H = 178, GAP_Y = 10, ROW_H = CARD_H + GAP_Y;
      const row = Math.floor(sel / COLS);
      const itemTop = row * ROW_H, itemBottom = itemTop + CARD_H;
      if(itemTop < charSelScroll) charSelScroll = itemTop;
      else if(itemBottom > charSelScroll + 552) charSelScroll = itemBottom - 552;
      charSelScroll = clamp(charSelScroll, 0, charSelScrollMax);
    }
    if(pressed['Space'] || pressed['KeyJ'] || pressed['Enter']){
      if(charSelectState.phase==='single'){
        startSingleWithChar(charSelectState.selections[0]);
      } else {
        /* PvP双人：玩家1选完，玩家2选 */
        if(charSelectState.step===0){
          charSelectState.step = 1;
          if(typeof charSelScroll !== 'undefined') charSelScroll = 0;
        } else {
          startPvpWithChar(charSelectState.selections[0], charSelectState.selections[1]);
        }
      }
    }
    if(pressed['Escape'] || pressed['Backspace']){
      if(charSelectState.phase==='pvp' && charSelectState.step===1){
        charSelectState.step = 0;
      } else {
        gameState = 'menu';
      }
    }
    for(const k in pressed) delete pressed[k]; return;
  }
  if(gameState === 'pvpSelect'){
    /* ★★v107 左右双屏各控各的：玩家1=WASD+空格，玩家2=方向键+回车 */
    const NW = WEAPONS.length, COLS = 2, ROW_H = 108, VIEW_H = 418;
    const widxToCard = (wid) => { let c = 0; CHARACTERS.forEach((ch,i)=>{ if(ch.weaponIdx===wid){ if(!c) c=i; } }); return c; };
    const autoScroll = (side, wid) => {
      if(typeof pvpSelScrollMax === 'undefined' || !pvpSelScrollMax.length) return;
      const row = Math.floor(widxToCard(wid)/COLS);
      const itemTop = row*ROW_H, itemBottom = itemTop+100;
      if(itemTop < pvpSelScroll[side]) pvpSelScroll[side] = itemTop;
      else if(itemBottom > pvpSelScroll[side]+VIEW_H) pvpSelScroll[side] = itemBottom-VIEW_H;
      pvpSelScroll[side] = clamp(pvpSelScroll[side], 0, pvpSelScrollMax[side]);
    };
    const move = (side, d) => {
      pvpSelect[side] = (pvpSelect[side]+d+NW)%NW;
      pvpReady[side] = false;                 /* 改选自动取消该侧确认 */
      autoScroll(side, pvpSelect[side]);
    };
    if(pressed['KeyA']) move(0,-1);
    if(pressed['KeyD']) move(0,1);
    if(pressed['KeyW']) move(0,-COLS);
    if(pressed['KeyS']) move(0,COLS);
    if(pressed['ArrowLeft']) move(1,-1);
    if(pressed['ArrowRight']) move(1,1);
    if(pressed['ArrowUp']) move(1,-COLS);
    if(pressed['ArrowDown']) move(1,COLS);
    if(pressed['Space'] || pressed['KeyJ']){
      pvpReady[0] = !pvpReady[0];
      if(pvpReady[0] && pvpReady[1]) startPvpFight();
    }
    if(pressed['Enter'] || pressed['NumpadEnter'] || pressed['Numpad1']){
      pvpReady[1] = !pvpReady[1];
      if(pvpReady[0] && pvpReady[1]) startPvpFight();
    }
    if(pressed['Escape']) gameState = 'menu';
    for(const k in pressed) delete pressed[k]; return;
  }
  if(gameState === 'pvpVictory'){
    for(const k in pressed) delete pressed[k]; return;
  }
  if(gameState === 'pvpEnd'){
    if(pressed['Space'] || pressed['Enter']){
      if(!pvpFromMenu){
        restoreSingleGIfNeeded();
        if(G && G.player) G.player.hp = G.player.maxHp;
        gameState = 'town';
        if(window.showTouchControls) window.showTouchControls(false);
      } else {
        gameState = 'menu';
        stopBGM();
        if(window.hideTouchControls) window.hideTouchControls();
      }
    }
    for(const k in pressed) delete pressed[k]; return;
  }
  if(!G || !G.player) return;
  const p = G.player;
  /* ★ 主线任务面板：Q / Tab 开关 */
  if(gameState === 'questMenu'){
    if(pressed['KeyT'] || pressed['Escape'] || pressed['Tab'] || pressed['Space']){
      gameState = questReturnState || 'town';
    }
    for(const k in pressed) delete pressed[k]; return;
  }
  /* ★ v41：Q 已让位给药水，任务面板改 T（Tab 仍可用） */
  if((pressed['KeyT'] || pressed['Tab']) && !G.isPvp && (gameState === 'town' || gameState === 'playing')){
    questReturnState = gameState;
    gameState = 'questMenu';
    for(const k in pressed) delete pressed[k]; return;
  }
  /* ★ v41 键位：药水 Q 血瓶 / W 内力瓶；普攻 X；技能 A S D F G H（可自定义） */
  {
    const _kp = _safeKbProfile(1);
    if(_safeKbPressed('potionHp') && typeof drinkPotion === 'function'){ drinkPotion('hp'); if(_kp && _kp.potionHp) delete pressed[_kp.potionHp]; }
    if(_safeKbPressed('potionMp') && typeof drinkPotion === 'function'){ drinkPotion('mp'); if(_kp && _kp.potionMp) delete pressed[_kp.potionMp]; }
  }
  if(_safeKbPressed('attack')) tryPlayerAttack(p);
  if(_safeKbPressed('skill1')) tryUseSkill(p, 0);
  if(_safeKbPressed('skill2')) tryUseSkill(p, 1);
  if(_safeKbPressed('skill3')) tryUseSkill(p, 2);
  if(_safeKbPressed('skill4')) tryUseSkill(p, 3);
  if(_safeKbPressed('skill5')) tryUseSkill(p, 4);
  if(_safeKbPressed('skill6')) tryUseSkill(p, 5);
  /* 御剑飞行已移除 */
  if(G.isPvp && G.player2 && !G.player2.dead){
    const p2 = G.player2;
    if(pressed['Numpad1'] || pressed['Period']) tryPlayerAttack(p2);
    if(pressed['Numpad4'] || pressed['Comma']) tryUseSkill(p2, 0);
    if(pressed['Numpad5'] || pressed['Slash']) tryUseSkill(p2, 1);   /* 练习模式 P2 键位保持不变 */
    if(pressed['Numpad6']) tryUseSkill(p2, 2);
    if(pressed['Numpad7']) tryUseSkill(p2, 3);
    if(pressed['Numpad8']) tryUseSkill(p2, 4);
    if(pressed['Numpad9']) tryUseSkill(p2, 5);
  }
  for(const k in pressed) delete pressed[k];
}

/* ===== 波次 ===== */
function startWave(){
  if(!G || G.isPvp) return;
  const lvlIdx = G.levelIdx || 0;
  const lvl = getLevelConfig(lvlIdx);
  const waveIdx = G.waveIdx || 0;
  /* ★ 波数由关卡配置决定：0..bossWaveIdx-1 是小怪房，bossWaveIdx 是 BOSS 房 */
  const bossWaveIdx = (lvl.bossWaveIdx != null) ? lvl.bossWaveIdx : Math.max(3, (lvl.waveCount || 4) - 1);
  const hpMul = lvl.enemyHpMul || (1.0 + lvlIdx * 0.18);
  const atkMul = lvl.enemyAtkMul || (1.0 + lvlIdx * 0.12);
  const spdMul = lvl.enemySpdMul || 1.0;
  G.currentHpMul = hpMul; G.currentAtkMul = atkMul; G.currentSpdMul = spdMul;
  G.currentLvlCfg = lvl;                 /* ★ 供 spawnWaveEnemies 读取每波增量 */
  G.roomTotal = bossWaveIdx + 1;
  /* ★ v78 房间元数据：类型 / 限时 / 精英与隐藏标记 */
  const room = (lvl.rooms && lvl.rooms[waveIdx]) || null;
  G.currentRoom = room;
  G.roomElapsed = 0;
  G.roomDeadline = (room && room.timeLimit) ? (G.t || 0) + room.timeLimit : 0;
  G.roomBonusClaimed = false;
  preloadLevelMonsters(lvl);   /* ★ 本关所有怪兽贴图预载 */
  G.waveState = 'intro'; G.waveTimer = 1.8;
  G.roomIdx = waveIdx;
  G.portal = null;
  /* ★v117 先清零上波Boss目标血，避免普通波/秘境波误用残留值 */
  G.currentBossTargetHp = 0;
  /* ★★v114 炸弹专家：全局雷场只在本房间有效——进入每个新房间必须从0层重新叠起，
     上个房间未引爆的炸弹不带入下一房间。startWave 开头已 return 掉 PK，故仅影响刷图。 */
  if(G.bombField) G.bombField.length = 0;
  /* 进入新房间：回到房间左侧入口 */
  if(waveIdx > 0 && G.player){
    G.player.x = WORLD_L + 140;
    G.player.h = 0; G.player.vy = 0; G.player.kx = 0;
    G.player.y = laneY(entLane(G.player)); /* ★ v80：换房保留当前身位轨道 */
    if(G.camera) G.camera.x = 0;
  }
  /* ★★v126 房间垂直转场：进入新房间时按出口方向播放攀爬/坠落演出。
     演出只影响视觉(camera.y + 层数文字)，战斗身位与判定完全不变。 */
  const _dir = G.roomExitDir || 'right';
  if(_dir === 'up' || _dir === 'down'){
    const names = ROOM_FLOOR_NAMES[_dir] || [];
    const fromN = names[Math.min(G.roomExitFloor || 0, names.length-1)] || '';
    const toN = names[Math.min(waveIdx, names.length-1)] || '';
    G.roomTransition = { dir:_dir, t:0, dur:1.6, from:fromN, to:toN,
                         floor:waveIdx, fromFloor:G.roomExitFloor || 0 };
    if(G.camera) G.camera.y = (_dir === 'up' ? 1 : -1) * 620;   /* 从上一层/下一层的镜头位置切入 */
  } else {
    G.roomTransition = null;
    if(G.camera) G.camera.y = 0;
  }
  G.roomExitDir = null;
  if(waveIdx < bossWaveIdx){
    /* ★ v78：按房间计划取怪，而不是整关模板循环 */
    const src = (room && room.enemies && room.enemies.length) ? room.enemies : (lvl.waves[waveIdx % lvl.waves.length] || lvl.waves[0]);
    G.currentWave = src && src.length ? src : ['bandit'];
    G.currentIsBoss = false;
    const rk = (room && room.kind) || 'normal';
    if(rk === 'midboss') G.currentBossName = lvl.bossName;
    const rkDef = (typeof ROOM_KINDS !== 'undefined' && ROOM_KINDS[rk]) || { icon:'·', name:'巡守' };
    const _exitDir = (room && room.dir) || 'right';
    const _dirHint = _exitDir === 'up' ? '上方天梯' : (_exitDir === 'down' ? '下方暗道' : '右侧传送门');
    G.bannerText = `第 ${waveIdx+1}/${bossWaveIdx} 房间 · ${rkDef.icon} ${rkDef.name}间` +
      (rk === 'timed' ? ` · ${room.timeLimit}秒内清场有奖` : '') + ' · 清空后前往' + _dirHint;
    G.bannerTimer = 2.6;
    /* ★ 探索类任务：密室 / 宝库首次进入计数（同一关同一房间只记一次） */
    if(rk === 'hidden' || rk === 'treasure'){
      const pl = G.player;
      if(pl){
        pl.questStats = pl.questStats || {};
        pl.questStats.roomsEntered = pl.questStats.roomsEntered || {};
        pl.questStats.seenRooms = pl.questStats.seenRooms || [];
        const token = lvlIdx + ':' + waveIdx;
        if(pl.questStats.seenRooms.indexOf(token) < 0){
          pl.questStats.seenRooms.push(token);
          pl.questStats.roomsEntered[rk] = (pl.questStats.roomsEntered[rk] || 0) + 1;
        }
      }
    }
  } else {
    /* Boss波 */
    G.currentWave = [lvl.boss];
    G.currentIsBoss = true;
    G.currentBossName = lvl.bossName;
    G.currentBossHpMul = lvl.bossHpMul;
    G.currentBossTargetHp = lvl.bossTargetHp || 0;   /* ★v117 主线Boss目标血量；秘境为0走原倍率公式 */
    G.currentBossAtkMul = lvl.bossAtkMul;
    G.currentBossScaleMul = lvl.bossScaleMul;
    G.bannerText = `${lvl.name} — BOSS: ${lvl.bossName}`;
    G.bannerTimer = 2.5;
  }
}
