/* ==========================================================================
   DeskBoard 网页版 · 本地适配层
   把桌面端的 window.deskboard 接口换成「localStorage + BroadcastChannel」，
   这样两个 HTML 双击就能用，不需要安装任何程序：
     * 控制端.html  -> 编辑内容并保存
     * 被控端.html  -> 全屏显示看板，保存后立即同步
   ========================================================================== */

(function () {
  'use strict';

  const KEY = 'deskboard:config:v1';
  const DEF = window.DESKBOARD_DEFAULTS || {};
  const CH = ('BroadcastChannel' in window) ? new BroadcastChannel('deskboard-web') : null;

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

  function merge(base, over) {
    const out = isObj(base) ? clone(base) : {};
    if (!isObj(over)) return out;
    for (const k of Object.keys(over)) {
      const v = over[k];
      if (isObj(v) && isObj(out[k])) out[k] = merge(out[k], v);
      else out[k] = v;
    }
    return out;
  }

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return clone(DEF);
      return merge(DEF, JSON.parse(raw));
    } catch (e) {
      return clone(DEF);
    }
  }

  function write(cfg) {
    localStorage.setItem(KEY, JSON.stringify(cfg));
    if (CH) CH.postMessage({ type: 'config', config: cfg });
    // 同一个页面里的其他订阅者（例如预览 iframe）也能收到
    window.dispatchEvent(new CustomEvent('deskboard:config', { detail: cfg }));
  }

  const subs = { update: [], icons: [], mode: [], debug: [], info: [], status: [] };
  function emit(kind, payload) {
    (subs[kind] || []).forEach((cb) => { try { cb(payload); } catch (e) { /* ignore */ } });
  }
  function on(kind, cb) {
    if (typeof cb !== 'function') return () => {};
    subs[kind].push(cb);
    return () => {
      const i = subs[kind].indexOf(cb);
      if (i >= 0) subs[kind].splice(i, 1);
    };
  }

  if (CH) {
    CH.onmessage = (e) => {
      const d = e.data || {};
      if (d.type === 'config') emit('update', d.config);
    };
  }
  window.addEventListener('deskboard:config', (e) => emit('update', e.detail));
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && e.newValue) {
      try { emit('update', merge(DEF, JSON.parse(e.newValue))); } catch (err) { /* ignore */ }
    }
  });

  // 网页版里没有图标识别、没有窗口层级，全部返回"整屏可用"
  const ICONS = { ok: true, count: 0, padL: 0, padT: 0, padR: 0, padB: 0, area: [0, 0, window.innerWidth, window.innerHeight], kind: 'all', exact: true, web: true };

  window.deskboard = {
    getConfig: async () => read(),
    saveConfig: async (incoming) => {
      const next = merge(DEF, incoming || {});
      write(next);
      return { ok: true, config: next, embedOk: true, embedMode: 'web' };
    },
    resetConfig: async () => {
      const next = clone(DEF);
      write(next);
      return { ok: true, config: next };
    },
    info: async () => ({
      version: '1.0.0-web',
      electron: 'browser',
      embedMode: 'web',
      embedOk: true,
      configPath: 'localStorage: ' + KEY,
      icons: ICONS,
      debug: false,
      web: true
    }),
    onUpdate: (cb) => on('update', cb),
    onIcons: (cb) => {
      const off = on('icons', cb);
      setTimeout(() => { try { cb(ICONS); } catch (e) { /* ignore */ } }, 30);
      return off;
    },
    onMode: (cb) => { const off = on('mode', cb); setTimeout(() => { try { cb('web'); } catch (e) {} }, 30); return off; },
    onDebug: (cb) => on('debug', cb),
    onInfo: (cb) => on('info', cb),
    onStatus: (cb) => {
      const off = on('status', cb);
      setTimeout(() => { try { cb({ online: true, web: true }); } catch (e) {} }, 30);
      return off;
    },
    scanIcons: async () => ICONS,
    refresh: async () => ({ ok: true }),
    wallpaper: async () => ({ custom: '' }),
    saveWallpaper: async () => ({ ok: false, err: '网页版不支持上传背景图' }),
    clearWallpaper: async () => ({ ok: false, err: '网页版不支持背景图' }),
    setAutoStart: async () => ({ ok: false, err: '网页版没有开机自启' }),
    openFolder: () => true,
    openEditor: () => true,
    closeEditor: () => true,
    quit: () => true
  };

  window.DESKBOARD_WEB = true;
})();
