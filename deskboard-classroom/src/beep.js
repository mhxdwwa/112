'use strict';

/* 隐藏窗口里发声：两声音效（G5 → C6）
   为什么要单独一个隐藏窗口：主进程没有播放音频的 API，
   而这条提示音又必须"随时"能响（对话窗口没开、看板在壁纸模式下也要响）。 */

let ctx = null;

function play() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    if (!ctx) ctx = new Ctx();
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }

    const t0 = ctx.currentTime + 0.02;
    const tone = (freq, start, dur, gain) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0 + start);
      g.gain.exponentialRampToValueAtTime(gain, t0 + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t0 + start);
      o.stop(t0 + start + dur + 0.02);
    };

    tone(784, 0, 0.18, 0.18);      // G5
    tone(1047, 0.16, 0.26, 0.15);  // C6
    window.__lastChime = t0;
    return true;
  } catch (e) {
    return false;
  }
}

window.beep.onPlay(() => { play(); });

/* 提前把音频上下文建好，第一次响不用等 */
window.addEventListener('DOMContentLoaded', () => {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) ctx = new Ctx();
  } catch (e) { /* ignore */ }
});
