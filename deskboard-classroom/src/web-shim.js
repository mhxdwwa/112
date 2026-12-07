'use strict';

/* ==========================================================================
   DeskBoard · 网页端桥接

   把原来 Electron 的 window.deskboard 换成 HTTP/SSE 版本，
   editor.js 和 widget.js 完全不用改就能跑在普通浏览器里。

   连接关系：
     网页 --fetch POST /api/config--> 本地 DeskBoard 主进程 --写入--> 桌面看板
     桌面看板有任何变化 --SSE /api/events--> 网页实时刷新
   ========================================================================== */

(function () {
  if (window.deskboard && window.deskboard.__web) return;

  const handlers = { config: [], icons: [], mode: [], debug: [], status: [], info: [] };

  let es = null;
  let state = 'connecting';     // connecting | online | offline
  let detail = '正在连接 DeskBoard…';
  let retryDelay = 800;
  let retryTimer = null;
  let destroyed = false;

  function emit(name, payload) {
    for (const fn of handlers[name].slice()) {
      try { fn(payload); } catch (e) { console.error('[deskboard]', e); }
    }
  }

  function setState(next, msg) {
    if (state === next && detail === msg) return;
    state = next;
    detail = msg;
    emit('status', { state, detail });
  }

  function parse(data) {
    try { return JSON.parse(data); } catch (e) { return null; }
  }

  async function api(pathname, opts) {
    const init = Object.assign(
      { method: 'GET', cache: 'no-store', headers: { 'X-DeskBoard': '1' } },
      opts || {}
    );
    if (init.body !== undefined && init.body !== null) {
      init.headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(pathname, init);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const ct = res.headers.get('content-type') || '';
    return ct.includes('json') ? res.json() : res.text();
  }

  function post(path, payload) {
    return api(path, { method: 'POST', body: JSON.stringify(payload === undefined ? {} : payload) });
  }

  /* ---------------- SSE ---------------- */

  function connect() {
    if (destroyed) return;
    if (es) { try { es.close(); } catch (e) { /* ignore */ } }
    setState('connecting', '正在连接 DeskBoard…');

    try {
      es = new EventSource('/api/events');
    } catch (e) {
      setState('offline', '无法连接 DeskBoard');
      scheduleRetry();
      return;
    }

    es.addEventListener('hello', () => {
      retryDelay = 800;
      setState('online', '已连接桌面看板');
    });
    es.addEventListener('config', (e) => {
      const cfg = parse(e.data);
      if (cfg) { setState('online', '已连接桌面看板'); emit('config', cfg); }
    });
    es.addEventListener('icons', (e) => {
      const info = parse(e.data);
      if (info) emit('icons', info);
    });
    es.addEventListener('mode', (e) => {
      const mode = parse(e.data);
      if (mode) emit('mode', mode);
    });
    es.addEventListener('debug', (e) => {
      emit('debug', parse(e.data));
    });
    es.addEventListener('info', (e) => {
      const info = parse(e.data);
      if (info) emit('info', info);
    });

    es.onerror = () => {
      if (destroyed) return;
      // EventSource 自己会重连，但连接被彻底关闭时（比如程序退出了）需要兜底
      if (es && es.readyState === EventSource.CLOSED) {
        setState('offline', 'DeskBoard 未运行或已退出');
        scheduleRetry();
      } else {
        setState('connecting', '连接中断，正在重试…');
      }
    };
  }

  function scheduleRetry() {
    if (retryTimer || destroyed) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      retryDelay = Math.min(6000, Math.round(retryDelay * 1.6));
      connect();
    }, retryDelay);
  }

  function on(list, cb) {
    handlers[list].push(cb);
    return () => {
      const i = handlers[list].indexOf(cb);
      if (i >= 0) handlers[list].splice(i, 1);
    };
  }

  const bridge = {
    __web: true,

    /* 兼容 Electron 版接口（editor.js / widget.js 直接复用） */
    getConfig: () => api('/api/config'),
    saveConfig: (cfg) => post('/api/config', { config: cfg }),
    openUrl: (url) => post('/api/open-url', { url: String(url || '') }),
    resetConfig: () => post('/api/reset'),
    openFolder: () => post('/api/open-folder'),
    quit: () => post('/api/quit'),
    info: () => api('/api/info'),
    scanIcons: () => post('/api/scan-icons').then((r) => (r && r.icons) || null),
    arrangeIcons: () => post('/api/icons/arrange'),
    restoreIcons: () => post('/api/icons/restore'),
    setCode: (v) => post('/api/set-code', { custom: v || '' }),
    refresh: () => post('/api/refresh').then((r) => (r && r.icons) || null),
    wallpaper: () => api('/api/wallpaper').catch(() => ({ custom: '' })),
    saveWallpaper: (payload) => post('/api/wallpaper/save', payload || {}),
    clearWallpaper: () => post('/api/wallpaper/clear'),
    setAutoStart: (on) => post('/api/autostart', { on: !!on }),
    openEditor: () => { /* 已经在网页里了 */ },
    closeEditor: () => { try { window.close(); } catch (e) { /* ignore */ } },

    onUpdate: (cb) => on('config', cb),
    onIcons: (cb) => on('icons', cb),
    onMode: (cb) => on('mode', cb),
    onDebug: (cb) => on('debug', cb),
    onInfo: (cb) => on('info', cb),

    /* 网页端专有 */
    onStatus: (cb) => {
      on('status', cb);
      // 立刻回调一次当前状态，页面不用等下一次变化
      setTimeout(() => cb({ state, detail }), 0);
      return () => {
        const i = handlers.status.indexOf(cb);
        if (i >= 0) handlers.status.splice(i, 1);
      };
    },
    reconnect: () => { retryDelay = 800; connect(); },
    get state() { return state; },
    get origin() { return location.origin; }
  };

  window.deskboard = bridge;
  connect();
})();
