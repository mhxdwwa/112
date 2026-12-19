/* ===== 音效 ===== */
let audioCtx = null;
function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

/* ===== 全局轻提示 ===== */
let _uiToastTimer = null;
function showToast(msg, color){
  const el = document.getElementById('uiToast');
  if(!el) return;
  el.textContent = msg;
  el.style.borderColor = color || 'rgba(255,209,102,0.65)';
  el.style.color = color || '#ffe9a8';
  el.classList.add('show');
  clearTimeout(_uiToastTimer);
  _uiToastTimer = setTimeout(()=>el.classList.remove('show'), 1800);
}
/* ============================================================================
   ★★v210 全职业音色库：35 个职业各有专属音色人格
   ----------------------------------------------------------------------------
   旧版 skillCast 只按 8 种武器分类，其余职业全部回退到剑的声音；普攻也只有
   剑/刀/枪/拳 4 种。这里为全部职业建立「音色基因」，让每个角色的施法、普攻、
   受击都有可辨识的声音。字段含义：
     wave  主振荡波形（sine/triangle/square/sawtooth）
     base  主音基频（Hz），档位越高按 tier 逐级抬升
     glide 滑音终点倍率（>1 上扬，<1 下坠，1 平地）
     noise 起手噪声频率（0 表示无声）
     metal 是否叠金属泛音层（拨弦/钟鼎类音色）
     tail  尾音长度系数
   ============================================================================ */
const HERO_VOICE = {
  fighter:      { wave:'square',   base:150, glide:0.5, noise:700,  metal:0, tail:0.9 }, /* 格斗家：低频闷击 */
  swordsman:    { wave:'triangle', base:520, glide:2.2, noise:4200, metal:1, tail:1.0 }, /* 剑士：清亮金属铮鸣 */
  blademaster:  { wave:'sawtooth', base:300, glide:0.4, noise:1400, metal:0, tail:1.1 }, /* 剑客：厚重劈风 */
  spearman:     { wave:'triangle', base:900, glide:0.5, noise:5200, metal:1, tail:0.8 }, /* 枪手：锐利贯穿 */
  alchemist:    { wave:'sine',     base:420, glide:1.5, noise:1000, metal:0, tail:1.2 }, /* 炼药师：柔和气泡 */
  mountaineer:  { wave:'sawtooth', base:150, glide:0.3, noise:900,  metal:0, tail:1.3 }, /* 撼山者：低沉重压 */
  talismanist:  { wave:'square',   base:880, glide:1.6, noise:3200, metal:1, tail:1.1 }, /* 符咒师：纸符引雷 */
  danmaster:    { wave:'triangle', base:440, glide:1.5, noise:2200, metal:1, tail:1.4 }, /* 丹道师：钟鼎鸣响 */
  zither:       { wave:'sine',     base:659, glide:1.0, noise:0,    metal:1, tail:1.6 }, /* 琴师：拨弦宫商角徵羽 */
  shadow:       { wave:'sine',     base:320, glide:0.6, noise:1800, metal:0, tail:1.2 }, /* 影刃：低沉气声 */
  beast:        { wave:'sawtooth', base:220, glide:0.7, noise:1100, metal:0, tail:1.1 }, /* 驭兽师：兽吼低鸣 */
  frost:        { wave:'sine',     base:1200,glide:0.7, noise:6000, metal:1, tail:1.3 }, /* 玄冰使：冰晶叮咚 */
  archer:       { wave:'triangle', base:980, glide:0.4, noise:2800, metal:0, tail:0.7 }, /* 神弓手：弓弦破空 */
  monkey:       { wave:'square',   base:520, glide:1.2, noise:1400, metal:1, tail:1.0 }, /* 伏魔僧：钟钵禅音 */
  strategist:   { wave:'triangle', base:392, glide:1.3, noise:1600, metal:1, tail:1.4 }, /* 卧龙：阵法回响 */
  painter:      { wave:'sine',     base:700, glide:1.4, noise:900,  metal:0, tail:1.2 }, /* 丹青客：笔锋扫纸 */
  poet:         { wave:'triangle', base:587, glide:1.6, noise:2000, metal:1, tail:1.5 }, /* 诗剑仙：剑意长吟 */
  serpent:      { wave:'sine',     base:480, glide:0.8, noise:1300, metal:0, tail:1.3 }, /* 水灵仙：水波缭绕 */
  bomber:       { wave:'square',   base:110, glide:0.3, noise:600,  metal:0, tail:0.9 }, /* 炸弹专家：低频轰鸣 */
  wind:         { wave:'sine',     base:1050,glide:1.5, noise:3600, metal:0, tail:1.2 }, /* 御风客：风刃呼啸 */
  earth:        { wave:'sawtooth', base:120, glide:0.4, noise:700,  metal:0, tail:1.4 }, /* 息壤：大地沉压 */
  jiangshi:     { wave:'sawtooth', base:180, glide:0.5, noise:800,  metal:0, tail:1.3 }, /* 将臣：尸气低吼 */
  ghost:        { wave:'sine',     base:260, glide:0.6, noise:1500, metal:0, tail:1.6 }, /* 鬼王：幽冥飘忽 */
  demon:        { wave:'sawtooth', base:200, glide:1.4, noise:1200, metal:0, tail:1.3 }, /* 妖圣：妖气上涌 */
  judge:        { wave:'triangle', base:330, glide:0.7, noise:1000, metal:1, tail:1.4 }, /* 判官：惊堂木+簿页 */
  chess:        { wave:'triangle', base:660, glide:1.0, noise:500,  metal:1, tail:1.2 }, /* 棋圣：落子清脆 */
  mirror:       { wave:'sine',     base:1320,glide:1.2, noise:4200, metal:1, tail:1.5 }, /* 镜师：碎镜高频 */
  forge:        { wave:'square',   base:190, glide:0.5, noise:1100, metal:1, tail:1.1 }, /* 锻造师：铁锤锻打 */
  ball:         { wave:'sine',     base:520, glide:1.6, noise:600,  metal:0, tail:0.8 }, /* 皮球妖：弹跳啵啵 */
  wealth:       { wave:'triangle', base:1046,glide:1.3, noise:2600, metal:1, tail:1.1 }, /* 财神：铜钱叮当 */
  devour:       { wave:'sawtooth', base:140, glide:0.5, noise:700,  metal:0, tail:1.5 }, /* 吞吞兽：吞噬低鸣 */
  spin:         { wave:'sine',     base:780, glide:1.8, noise:2200, metal:0, tail:1.0 }, /* 陀螺侠：旋转嗡鸣 */
  mole:         { wave:'square',   base:130, glide:0.3, noise:800,  metal:0, tail:0.9 }, /* 捶地鼠：石锤砸地 */
  dice:         { wave:'triangle', base:880, glide:1.4, noise:1600, metal:1, tail:0.9 }, /* 骰灵童：骰子碰撞 */
  hoops:        { wave:'sine',     base:420, glide:1.5, noise:700,  metal:0, tail:0.9 }  /* 篮球终结者：拍球入筐 */
};
/* 从施法者/玩家身上解析职业 id，供音色表查询 */
function heroVoiceId(ent){
  if(ent && ent.charId && HERO_VOICE[ent.charId]) return ent.charId;
  if(ent && ent.weaponType && HERO_VOICE[ent.weaponType]) return ent.weaponType;
  try{
    if(ent && ent.weaponIdx !== undefined && typeof WEAPONS !== 'undefined'){
      const w = WEAPONS[ent.weaponIdx];
      if(w && HERO_VOICE[w.id]) return w.id;
      /* 8 种基础武器 id 映射到职业 id */
      const idxMap = { sword:'swordsman', blade:'blademaster', spear:'spearman', fist:'fighter',
                       herb:'alchemist', axe:'mountaineer', talisman:'talismanist', cauldron:'danmaster' };
      if(w && idxMap[w.id]) return idxMap[w.id];
    }
  }catch(e){}
  return 'swordsman';
}
function currentHeroId(){
  if(typeof currentSkillCaster !== 'undefined' && currentSkillCaster) return heroVoiceId(currentSkillCaster);
  if(typeof G !== 'undefined' && G && G.player) return heroVoiceId(G.player);
  return 'swordsman';
}

let lastSoundTime = 0;
function playSound(type) {
  if (!audioCtx || audioCtx.state === 'suspended') return;
  const now = performance.now();
  if (now - lastSoundTime < 30 && type !== 'skillCast') return;
  lastSoundTime = now;
  const t = audioCtx.currentTime;
  const playNoise = (dur, freq, q, vol) => {
    const len = audioCtx.sampleRate * dur;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = audioCtx.createBufferSource(); src.buffer = buf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.frequency.exponentialRampToValueAtTime(freq/2, t + dur);
    filter.Q.value = q;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + dur);
    src.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination);
    src.start(t);
  };
  const playTone = (dur, startFreq, endFreq, vol, delay) => {
    const t0 = t + (delay || 0);
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.01, t0 + dur);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t0); osc.stop(t0 + dur);
  };
  /* ★ 三角波音色（史诗掉落琶音用，更「剔透」） */
  const playChime = (dur, freq, vol, delay) => {
    const t0 = t + (delay || 0);
    const osc = audioCtx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.01, t0 + dur);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t0); osc.stop(t0 + dur);
  };
  /* ★v210 可指定波形的音调：wave=振荡波形，用于各职业音色人格 */
  const playWave = (dur, startFreq, endFreq, vol, wave, delay) => {
    const t0 = t + (delay || 0);
    const osc = audioCtx.createOscillator();
    osc.type = wave || 'sine';
    osc.frequency.setValueAtTime(startFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + dur);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.012, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.01, t0 + dur);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t0); osc.stop(t0 + dur);
  };
  /* ★v210 金属泛音层：方波经高通，短促清脆，给钟鼎/剑鸣类音色加「金属味」 */
  const playMetal = (dur, freq, vol, delay) => {
    const t0 = t + (delay || 0);
    const osc = audioCtx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq * 2.01, t0);
    const hp = audioCtx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = freq * 1.5;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.01, t0 + dur);
    osc.connect(hp); hp.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t0); osc.stop(t0 + dur);
  };
  /* ★★v210 普攻音按职业重合成：旧的 swordSwing/bladeSwing/spearThrust/fistPunch
     四类写死调用，统一重定向到当前职业的专属普攻音，零改动所有调用点。 */
  if (type === 'swordSwing' || type === 'bladeSwing' || type === 'spearThrust' || type === 'fistPunch'){
    const hv = HERO_VOICE[currentHeroId()] || HERO_VOICE.swordsman;
    const base = hv.base * 0.9;
    playWave(0.11, base, Math.max(40, base * hv.glide), 0.16, hv.wave, 0);
    if(hv.noise > 0) playNoise(0.09, hv.noise, 2.2, 0.11);
    if(hv.metal) playMetal(0.08, base, 0.07, 0);
  }
  else if (type === 'impact') {
    /* ★v210 命中音加厚：低频冲击 + 噪声爆点 + 一点职业音色，打击更"实" */
    playTone(0.16, 170, 38, 0.34);
    playNoise(0.13, 700, 1, 0.24);
    const hv = HERO_VOICE[currentHeroId()];
    if(hv) playWave(0.09, hv.base*0.5, hv.base*0.28, 0.10, hv.wave, 0);
  }
  else if (type === 'crit') {
    /* ★v210 暴击音：上扬金属高音 + 双倍冲击，显著区别于普通命中 */
    playNoise(0.10, 2600, 2, 0.22);
    playTone(0.20, 220, 60, 0.36);
    playChime(0.28, 1320, 0.20, 0.02);
    playMetal(0.16, 880, 0.12, 0.03);
  }
  else if (type === 'heroHurt') {
    /* ★v210 玩家受击音：低沉闷响 + 短噪声，配合红闪强化被打击感 */
    playTone(0.22, 130, 45, 0.38);
    playNoise(0.16, 480, 0.9, 0.28);
    playWave(0.14, 200, 70, 0.12, 'sawtooth', 0);
  }
  else if (type === 'statusHit') {
    /* ★v210 异常状态命中音：清脆"叮"提示控制生效 */
    playChime(0.22, 1568, 0.18, 0);
    playChime(0.30, 2093, 0.12, 0.06);
    playNoise(0.10, 3400, 4, 0.10);
  }
  else if (type === 'explosion') { playTone(0.4, 100, 20, 0.5); playNoise(0.4, 400, 0.5, 0.4); }
  else if (type === 'thunder') { playTone(0.6, 80, 15, 0.6); playNoise(0.5, 300, 0.8, 0.5); playTone(0.3, 200, 50, 0.4); }
  else if (type === 'skillCast') {
    /* ============================================================
       ★ v46 各职业 · 各档位技能专属施法音
       —— 以前全职业共用一个 "300→600Hz 上滑 + 1500Hz 噪声"，
          三十六招听起来一模一样，放技能完全没有「这招很重」的体感。
       现在按「武器职业 × 技能档位」现场合成：
         剑＝清亮金属铮鸣　刀＝厚重劈风　枪＝锐利贯穿　拳＝低频闷击
         药＝柔和气泡　　　斧＝低沉重压　符＝纸符翻飞　鼎＝钟鼎鸣响
       档位 1→6 逐级抬音高、加长、加厚；第 6 式（觉醒）再叠一层地鸣与长尾。
       ============================================================ */
    /* ★★v210 全职业专属施法音：按 charId 查 HERO_VOICE，35 个职业音色各不相同。
       档位 1→6 逐级抬音高、加长、加厚；第 6 式（觉醒）再叠地鸣与长尾。 */
    const heroId = currentHeroId();
    const voice = HERO_VOICE[heroId] || HERO_VOICE.swordsman;
    const tier = Math.max(0, Math.min(5, (typeof currentSkillIdx !== 'undefined' && currentSkillIdx >= 0) ? currentSkillIdx : 0));
    const pMul = 1 + tier * 0.10 * (voice.glide >= 1 ? 1 : 0.7);  /* 档位越高音高越抬 */
    const vMul = 0.80 + tier * 0.05;     /* 音量同步递增 */
    const dMul = 1 + tier * 0.12 + (voice.tail - 1) * 0.5;  /* 尾音随职业音色长度变化 */
    const base = voice.base * pMul;
    const endF = base * voice.glide;
    const dur = 0.26 * dMul;
    /* 主音色：按职业波形演奏滑音 */
    playWave(dur, base, endF, 0.20 * vMul, voice.wave, 0);
    /* 起手噪声：给攻击一个「出手」的质感 */
    if(voice.noise > 0) playNoise(0.12 * dMul, voice.noise * pMul, 2.5, 0.12 * vMul);
    /* 金属泛音层：钟鼎/剑鸣/符雷/棋落/铜钱等清脆音色 */
    if(voice.metal){
      playMetal(0.22 * dMul, base, 0.10 * vMul, 0.01);
      playChime(0.34 * dMul, base * 2, 0.10 * vMul, 0.05);
    }
    /* 上行职业（glide>1.3）：补一层尾随泛音，听感「能量上涌」 */
    if(voice.glide > 1.3) playChime(0.30 * dMul, base * 1.5, 0.07 * vMul, 0.10);
    /* 觉醒技：加一层地鸣 + 长尾 + 高八度剔透回响，把「终极」和其它档位彻底区分开 */
    if (tier >= 5) {
      playTone(0.85, 95, 38, 0.30);
      playNoise(0.65, 480, 0.7, 0.16);
      playChime(0.90, 1760, 0.07, 0.12);
    }
  }
  else if (type === 'enemySkill') { playTone(0.2, 200, 100, 0.4); }
  else if (type === 'jump') { playTone(0.15, 200, 400, 0.15); }
  else if (type === 'levelup') { playTone(0.16, 440, 880, 0.22); playTone(0.3, 660, 1320, 0.16); }
  else if (type === 'portal') { playTone(0.5, 180, 900, 0.2); playNoise(0.4, 2000, 3, 0.12); }
  else if (type === 'epicDrop') {
    /* ★ 史诗/传说掉落：上行琶音（C-E-G-C）+ 高八度剔透回响 + 微光噪声 */
    playChime(0.35, 523.25, 0.24, 0);      /* C5 */
    playChime(0.35, 659.25, 0.24, 0.10);   /* E5 */
    playChime(0.35, 783.99, 0.26, 0.20);   /* G5 */
    playChime(0.55, 1046.50, 0.30, 0.30);  /* C6 */
    playChime(0.70, 2093.00, 0.12, 0.42);  /* C7 闪烁尾音 */
    playTone(0.5, 261.63, 523.25, 0.10, 0.05);
  }
  else if (type === 'laugh') {
    /* ★ 天降横财：哈哈大笑，四段短促上行短音，音量大小起伏模拟笑声大小 */
    const laughs = [[0.09,330,440,0.20,0],[0.09,390,520,0.13,0.10],
                    [0.10,350,470,0.22,0.20],[0.13,430,600,0.15,0.31]];
    for(const q of laughs) playTone(q[0], q[1], q[2], q[3], q[4]);
  }
  else if (type === 'hoopsCheer') {
    /* ★ 投篮命中：人群欢呼 + 掌声。嘈杂中频噪声起伏模拟观众沸腾，人声多段上扫，掌声高频短促脉冲 */
    playNoise(0.9, 900, 0.8, 0.18);
    playNoise(0.7, 1200, 1.0, 0.12);
    const cheers = [[0.28,300,620,0.16,0],[0.26,360,700,0.12,0.10],
                    [0.30,320,660,0.15,0.20],[0.34,400,760,0.11,0.30]];
    for(const q of cheers) playTone(q[0], q[1], q[2], q[3], q[4]);
    for(let i=0;i<4;i++) playNoise(0.05, 2600, 3, 0.10);
  }
  else if (type === 'hoopsMiss') {
    /* ★ 投篮未中：嘘声 + 叹息。低频下扫噪声铺底，人声下滑音收尾，音量偏轻 */
    playNoise(0.7, 1100, 0.7, 0.13);
    playTone(0.7, 220, 110, 0.16, 0);
    playTone(0.5, 180, 90, 0.10, 0.12);
  }
}

/* ===== 程序化背景音乐 ===== */
let bgmPlaying = false, bgmNodes = [], bgmInterval = null;
function startBGM(){
  if(!audioCtx || bgmPlaying) return;
  bgmPlaying = true;
  
  /* 五声音阶: C D E G A (宫商角徵羽) */
  const pentatonic = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
  const bassNotes = [130.81, 146.83, 164.81, 196.00, 220.00];
  
  /* 环境音层 - 持续低音 */
  const droneOsc = audioCtx.createOscillator();
  droneOsc.type = 'sine';
  droneOsc.frequency.value = 65;
  const droneGain = audioCtx.createGain();
  droneGain.gain.value = 0.04;
  const droneFilter = audioCtx.createBiquadFilter();
  droneFilter.type = 'lowpass';
  droneFilter.frequency.value = 200;
  droneOsc.connect(droneFilter);
  droneFilter.connect(droneGain);
  droneGain.connect(audioCtx.destination);
  droneOsc.start();
  bgmNodes.push(droneOsc, droneGain, droneFilter);
  
  /* 旋律层 - 随机五声音符 */
  function playMelodyNote(){
    if(!bgmPlaying || !audioCtx) return;
    const t = audioCtx.currentTime;
    const freq = pentatonic[Math.floor(Math.random() * pentatonic.length)];
    const osc = audioCtx.createOscillator();
    osc.type = Math.random() > 0.5 ? 'sine' : 'triangle';
    osc.frequency.value = freq;
    const gain = audioCtx.createGain();
    const vol = 0.03 + Math.random() * 0.03;
    const dur = 0.8 + Math.random() * 1.5;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.1);
    gain.gain.linearRampToValueAtTime(vol * 0.6, t + dur * 0.5);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1500 + Math.random() * 1000;
    filter.Q.value = 2;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }
  
  /* 低音层 - 偶尔的低音 */
  function playBassNote(){
    if(!bgmPlaying || !audioCtx) return;
    const t = audioCtx.currentTime;
    const freq = bassNotes[Math.floor(Math.random() * bassNotes.length)];
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = audioCtx.createGain();
    const dur = 2 + Math.random() * 2;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.05, t + 0.3);
    gain.gain.linearRampToValueAtTime(0.03, t + dur * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }
  
  /* 泛音层 - 高频点缀 */
  function playHarmonic(){
    if(!bgmPlaying || !audioCtx) return;
    const t = audioCtx.currentTime;
    const freq = pentatonic[Math.floor(Math.random() * pentatonic.length)] * 2;
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = audioCtx.createGain();
    const dur = 0.3 + Math.random() * 0.5;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.015, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }
  
  /* 定时播放旋律 */
  bgmInterval = setInterval(()=>{
    if(!bgmPlaying) return;
    if(Math.random() < 0.6) playMelodyNote();
    if(Math.random() < 0.3) playBassNote();
    if(Math.random() < 0.2) playHarmonic();
  }, 800);
}

function stopBGM(){
  bgmPlaying = false;
  if(bgmInterval){ clearInterval(bgmInterval); bgmInterval = null; }
  for(const node of bgmNodes){
    try{ if(node.stop) node.stop(); } catch(e){}
    try{ node.disconnect(); } catch(e){}
  }
  bgmNodes = [];
}

const keys = {};
const pressed = {};
addEventListener('keydown', e=>{
  initAudio();
  
  /* ★ 命名界面键盘输入 */
  if(gameState === 'nameInput' && nameInputActive){
    if(e.code === 'Enter'){
      if(!playerName) playerName = '无名侠客';
      G.playerName = playerName;
      initTown();
      gameState = 'town';
      startBGM();
      nameInputBox.blur();
      maybeShowPrologue();
      e.preventDefault();
      return;
    }
    if(e.code === 'Backspace'){
      playerName = playerName.slice(0, -1);
      nameInputBox.value = playerName;
      e.preventDefault();
      return;
    }
    /* 字符输入由隐藏input框处理（支持中文输入法） */
    return;
  }
  
  if(!keys[e.code]) pressed[e.code] = true;
  keys[e.code] = true;
  /* ★ B键打开/关闭装备强化菜单（★ v42：只有城镇能开，刷图途中拒绝） */
  if(e.code === 'KeyB' && !e.repeat){
    if(gameState === 'town'){
      autoSelectEquipSlots();
      if(typeof blacksmithTab !== 'undefined' && !blacksmithTab) blacksmithTab = 'enhance';
      gameState = 'enhanceMenu';
    } else if(gameState === 'enhanceMenu'){
      gameState = 'town';     /* v42：铁匠铺只从城镇开，关掉必然回城镇 */
    } else if(gameState === 'playing' || gameState === 'paused'){
      if(typeof blacksmithRefuse === 'function') blacksmithRefuse();
    } else if(gameState === 'inventory'){
      gameState = 'town';
    }
  }
  /* ★ I键打开/关闭背包 */
  if(e.code === 'KeyI' && !e.repeat){
    if(gameState === 'town'){
      G.inventoryReturnState = 'town';
      gameState = 'inventory';
    } else if(gameState === 'inventory'){
      /* ★ v42：从战斗里开的背包，按 I 关掉要回战斗，不能直接飘回城镇 */
      const back = (G && G.inventoryReturnState) ? G.inventoryReturnState : 'town';
      gameState = back;
      if(G) G.inventoryReturnState = null;
      if(typeof decomposeMode !== 'undefined'){
        decomposeMode = false;
        if(typeof decomposeResetSelection === 'function') decomposeResetSelection();
      }
    }
  }
  /* ★ U键打开/关闭技能界面 */
  if(e.code === 'KeyU' && !e.repeat){
    if(gameState === 'town'){
      gameState = 'skillMenu';
    } else if(gameState === 'skillMenu'){
      gameState = 'town';
    }
  }
  /* ★ 改进3: C键打开/关闭角色界面 */
  if(e.code === 'KeyC' && !e.repeat){
    if(gameState === 'town'){
      gameState = 'characterInfo';
    } else if(gameState === 'characterInfo'){
      gameState = 'town';
    }
  }
  /* ★ ESC：游戏中暂停；城镇中打开/关闭系统菜单；图鉴返回系统菜单 */
  if(e.code === 'Escape' && !e.repeat){
    if(gameState === 'playing'){
      gameState = 'paused';
    } else if(gameState === 'paused'){
      gameState = 'playing';
    } else if(gameState === 'equipWiki'){
      gameState = 'gameMenu';
    } else if(gameState === 'keyBindMenu'){
      gameState = 'gameMenu';
    } else if(gameState === 'gameMenu'){
      gameState = 'town';
    } else if(gameState === 'town'){
      gameState = 'gameMenu';
    }
  }
  if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyJ','KeyW','KeyA','KeyS','KeyD','Period','Comma','Slash','Numpad0','Numpad1','Numpad4','Numpad5','Numpad6','Numpad7','Numpad8','Numpad9','ShiftLeft','ShiftRight'].includes(e.code)
     || (typeof kbAllCodes === 'function' && kbAllCodes().indexOf(e.code) >= 0)) e.preventDefault();
});
addEventListener('keyup', e=>{ keys[e.code] = false; });
addEventListener('blur', ()=>{ for(const k in keys) keys[k]=false; });
addEventListener('pointerdown', initAudio);

