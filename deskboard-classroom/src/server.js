'use strict';

/* ==========================================================================
   DeskBoard · 本地网页控制台服务

   浏览器打开 http://127.0.0.1:<port>/ 就能编辑看板内容，点「保存并应用」
   立刻同步到桌面看板；桌面上的任何变化（托盘切布局、重新识别图标）也会
   通过 SSE 推回网页。

   安全设计：
     1. 只监听 127.0.0.1，不对外网/局域网开放
     2. 不发送任何 Access-Control-Allow-* 响应头 → 别的网站读不到这里的响应
     3. 所有写操作要求自定义头 X-DeskBoard + application/json
        → 浏览器会先发预检，而预检必然失败，防止网页 CSRF
   ========================================================================== */

const http = require('http');
const fs = require('fs');
const path = require('path');

const STATIC = new Map([
  ['/', ['editor.html', 'text/html; charset=utf-8']],
  ['/editor.html', ['editor.html', 'text/html; charset=utf-8']],
  ['/editor.css', ['editor.css', 'text/css; charset=utf-8']],
  ['/editor.js', ['editor.js', 'application/javascript; charset=utf-8']],
  ['/duty-util.js', ['duty-util.js', 'application/javascript; charset=utf-8']],
  ['/assets/wallpapers/geometry.jpg', ['assets/wallpapers/geometry.jpg', 'image/jpeg']],
  ['/assets/wallpapers/sunrise.jpg', ['assets/wallpapers/sunrise.jpg', 'image/jpeg']],
  ['/assets/wallpapers/bluesky.jpg', ['assets/wallpapers/bluesky.jpg', 'image/jpeg']],
  ['/assets/wallpapers/window.jpg', ['assets/wallpapers/window.jpg', 'image/jpeg']],
  ['/assets/wallpapers/track.jpg', ['assets/wallpapers/track.jpg', 'image/jpeg']],
  ['/assets/wallpapers/snow.jpg', ['assets/wallpapers/snow.jpg', 'image/jpeg']],
  ['/assets/wallpapers/autumn.jpg', ['assets/wallpapers/autumn.jpg', 'image/jpeg']],
  ['/assets/wallpapers/trackrain.jpg', ['assets/wallpapers/trackrain.jpg', 'image/jpeg']],
  ['/assets/wallpapers/lake.jpg', ['assets/wallpapers/lake.jpg', 'image/jpeg']],
  ['/assets/wallpapers/starry.jpg', ['assets/wallpapers/starry.jpg', 'image/jpeg']],
  ['/web-shim.js', ['web-shim.js', 'application/javascript; charset=utf-8']],
  ['/widget.css', ['widget.css', 'text/css; charset=utf-8']],
  ['/widget.js', ['widget.js', 'application/javascript; charset=utf-8']],
  // 「考试模式」分栏里内嵌的考试计时器页面（与控制台同源，iframe 才能加载）
  ['/kaoshijishiqi.html', ['kaoshijishiqi.html', 'text/html; charset=utf-8']]
]);

const MAX_BODY = 4 * 1024 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('payload too large'));
        try { req.destroy(); } catch (e) { /* ignore */ }
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function json(res, code, data) {
  const body = Buffer.from(JSON.stringify(data), 'utf8');
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function text(res, code, msg) {
  const body = Buffer.from(String(msg), 'utf8');
  res.writeHead(code, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

/**
 * 创建服务（不监听）
 * @param {object} h 回调集合
 *   dir           静态文件目录（src）
 *   getConfig()   取当前配置
 *   applyConfig(c) 保存并应用，返回 {ok, config}
 *   resetConfig() 恢复示例数据
 *   getInfo()     运行信息（版本、嵌入模式、图标、网址…）
 *   scanIcons()   重新识别图标
 *   openFolder()  打开数据目录
 *   quit()        退出程序
 *   log(...)
 */
function createWebServer(h) {
  const clients = new Set();
  let server = null;
  let port = 0;
  let heartbeat = null;

  function push(event, payload) {
    if (!clients.size) return;
    let line = '';
    try {
      line = `event: ${event}\ndata: ${JSON.stringify(payload === undefined ? null : payload)}\n\n`;
    } catch (e) { return; }
    for (const res of clients) {
      try { res.write(line); } catch (e) { clients.delete(res); }
    }
  }

  function serveFile(res, name, type) {
    const file = path.join(h.dir, name);
    fs.readFile(file, (err, buf) => {
      if (err) return text(res, 404, 'not found');
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': buf.length,
        'Cache-Control': 'no-store'
      });
      res.end(buf);
    });
  }

  // 预览页：把看板原样嵌进 iframe，注入 shim 让它从接口取数据
  function servePreview(res) {
    const file = path.join(h.dir, 'widget.html');
    fs.readFile(file, 'utf8', (err, html) => {
      if (err) return text(res, 404, 'not found');
      const out = html
        .replace('<link rel="stylesheet" href="widget.css">',
          '<link rel="stylesheet" href="widget.css">\n  <style>html,body{overflow:hidden}</style>')
        .replace('<script src="widget.js"></script>',
          '<script src="web-shim.js"></script>\n  <script src="widget.js"></script>')
        .replace('<body>', '<body data-preview="1">');
      const buf = Buffer.from(out, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': buf.length,
        'Cache-Control': 'no-store'
      });
      res.end(buf);
    });
  }

  function handleEvents(req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.write('retry: 1500\n\n');
    try { res.write(`event: hello\ndata: ${JSON.stringify({ ok: true, port })}\n\n`); } catch (e) { /* ignore */ }
    clients.add(res);
    // 首帧就把当前状态发过去，页面不用再多发几次请求
    try {
      res.write(`event: config\ndata: ${JSON.stringify(h.getConfig())}\n\n`);
      const info = h.getInfo();
      res.write(`event: info\ndata: ${JSON.stringify(info)}\n\n`);
      if (info && info.icons) res.write(`event: icons\ndata: ${JSON.stringify(info.icons)}\n\n`);
      if (info && info.embedMode) res.write(`event: mode\ndata: ${JSON.stringify(info.embedMode)}\n\n`);
    } catch (e) { /* ignore */ }

    const drop = () => { clients.delete(res); };
    req.on('close', drop);
    req.on('error', drop);
  }

  const WRITE_ROUTES = {
    '/api/config': async (body) => {
      const incoming = body && body.config ? body.config : body;
      const r = await h.applyConfig(incoming);
      return { ok: true, config: r.config, info: h.getInfo() };
    },
    '/api/open-url': async (body) => h.openUrl((body && body.url) || ''),
    '/api/reset': async () => {
      const r = await h.resetConfig();
      return { ok: true, config: r.config, info: h.getInfo() };
    },
    '/api/scan-icons': async () => {
      const icons = await h.scanIcons();
      return { ok: true, icons, info: h.getInfo() };
    },
    '/api/icons/arrange': async () => {
      const r = await h.arrangeIcons();
      return Object.assign({ ok: true }, r);
    },
    '/api/icons/restore': async () => {
      const r = await h.restoreIcons();
      return Object.assign({ ok: true }, r);
    },
    '/api/refresh': async () => {
      const icons = await h.refresh();
      return { ok: true, icons, info: h.getInfo() };
    },
    '/api/wallpaper/save': async (body) => {
      if (typeof h.saveWallpaper !== 'function') return { ok: false, err: '当前版本不支持自定义背景图' };
      const r = await h.saveWallpaper(body || {});
      return Object.assign({}, r, { info: h.getInfo() });
    },
    '/api/wallpaper/clear': async () => {
      if (typeof h.clearWallpaper !== 'function') return { ok: false, err: '当前版本不支持自定义背景图' };
      const r = await h.clearWallpaper();
      return Object.assign({}, r, { info: h.getInfo() });
    },
    '/api/autostart': async (body) => {
      if (typeof h.setAutoStart !== 'function') return { ok: false, err: '当前版本不支持' };
      const r = await h.setAutoStart(!!(body && body.on));
      return Object.assign({}, r, { info: h.getInfo() });
    },
    '/api/open-folder': async () => { h.openFolder(); return { ok: true }; },
    '/api/shout': async (body) => {
      if (typeof h.shout !== 'function') return { ok: false, err: '当前版本不支持喊话' };
      const shown = h.shout((body && body.text) || '', body && body.ms);
      return { ok: !!shown };
    },
    '/api/shout-hide': async () => {
      if (typeof h.shoutHide === 'function') h.shoutHide();
      return { ok: true };
    },
    '/api/set-code': async (body) => {
      const r = await h.setCode((body && body.custom) || '');
      if (!r || !r.ok) return { ok: false, err: (r && r.err) || '设置失败' };
      return { ok: true, code: r.code, info: h.getInfo() };
    },
    '/api/quit': async () => {
      setTimeout(() => h.quit(), 120);
      return { ok: true };
    }
  };

  async function handle(req, res) {
    const url = new URL(req.url, 'http://127.0.0.1');
    const pathname = url.pathname;
    const method = req.method || 'GET';

    if (pathname === '/api/events') return handleEvents(req, res);
    if (pathname === '/api/health') return json(res, 200, { ok: true, port });
    if (pathname === '/api/config' && method === 'GET') return json(res, 200, h.getConfig());
    if (pathname === '/api/info' && method === 'GET') return json(res, 200, h.getInfo());
    // 自定义背景图（data URL）只给本机控制台和同域的预览页读取
    if (pathname === '/api/wallpaper' && method === 'GET') {
      return json(res, 200, (typeof h.getWallpaper === 'function') ? h.getWallpaper() : { custom: '' });
    }
    if (pathname === '/preview') return servePreview(res);

    const stat = STATIC.get(pathname);
    if (stat && method === 'GET') return serveFile(res, stat[0], stat[1]);

    const route = WRITE_ROUTES[pathname];
    if (route) {
      if (method !== 'POST') return text(res, 405, 'method not allowed');
      // 防跨站：必须是自定义头 + JSON，浏览器会先预检，而这里从不放行
      if (req.headers['x-deskboard'] !== '1') return text(res, 403, 'forbidden');
      const ct = String(req.headers['content-type'] || '');
      if (!ct.includes('application/json')) return text(res, 415, 'need json');
      let body = null;
      if (Number(req.headers['content-length'] || 0) > 0) {
        try {
          const raw = await readBody(req);
          body = raw ? JSON.parse(raw) : null;
        } catch (e) {
          return text(res, 400, 'bad json');
        }
      }
      try {
        const out = await route(body);
        return json(res, 200, out);
      } catch (e) {
        h.log('web api failed', pathname, e && e.message);
        return json(res, 500, { ok: false, error: String((e && e.message) || e) });
      }
    }

    return text(res, 404, 'not found');
  }

  function listen(p) {
    return new Promise((resolve, reject) => {
      const srv = http
        .createServer((req, res) => {
          handle(req, res).catch((e) => {
            h.log('web handler error', e && e.message);
            try { text(res, 500, 'error'); } catch (e2) { /* ignore */ }
          });
        })
        .on('error', (e) => reject(e));
      srv.listen(p, '127.0.0.1', () => resolve(srv));
    });
  }

  /**
   * 启动，端口被占用时自动往后找
   * @param {number} preferred 首选端口
   */
  async function start(preferred) {
    const base = Math.max(1024, Math.min(65535, parseInt(preferred, 10) || 7788));
    let lastErr = null;
    for (let i = 0; i < 10; i++) {
      try {
        server = await listen(base + i);
        port = server.address().port;
        break;
      } catch (e) {
        lastErr = e;
        if (e && e.code !== 'EADDRINUSE') break;
      }
    }
    if (!server) {
      try {
        server = await listen(0);   // 还不行就让系统分配
        port = server.address().port;
      } catch (e) {
        h.log('web server start failed', (e && e.message) || String(e), lastErr ? lastErr.code : '');
        return null;
      }
    }

    server.keepAliveTimeout = 5000;
    heartbeat = setInterval(() => {
      for (const res of clients) {
        try { res.write(': ping\n\n'); } catch (e) { clients.delete(res); }
      }
    }, 25000);

    h.log('web console listening', `http://127.0.0.1:${port}/`);
    return { port, url: `http://127.0.0.1:${port}/` };
  }

  function stop() {
    if (heartbeat) { clearInterval(heartbeat); heartbeat = null; }
    for (const res of clients) {
      try { res.end(); } catch (e) { /* ignore */ }
    }
    clients.clear();
    if (server) {
      try { server.close(); } catch (e) { /* ignore */ }
      server = null;
    }
  }

  return {
    start,
    stop,
    push,
    get port() { return port; },
    get url() { return port ? `http://127.0.0.1:${port}/` : ''; },
    get clients() { return clients.size; }
  };
}

module.exports = { createWebServer };
