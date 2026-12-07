'use strict';

/* ==========================================================================
   DeskBoard · 远程控制端桥接

   把 window.deskboard 换成"通过 MQTT 操作某间教室"的版本，
   编辑器（editor.js）完全不用改。

   主题：
     deskboard/v3/<code>/rpc   我 → 教室机
     deskboard/v3/<code>/rep   教室机 → 我
     deskboard/v3/<code>/cfg   教室机 → 我（当前配置，retain）
     deskboard/v3/<code>/state 教室机 → 我（在线状态，retain）

   界面：连上之前是一张居中的"连接教室"卡片，连上后缩成左下角一个小胶囊。
   ========================================================================== */

(function () {
  if (window.deskboard && window.deskboard.__remote) return;

  var BROKERS = [
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.emqx.io:8084/mqtt'
  ];
  var PREFIX = 'deskboard/v3';
  var LS_ROOMS = 'deskboard:rooms:v1';
  var LS_LAST = 'deskboard:last:v1';

  var DEFAULTS = window.__DB_DEFAULTS || {};

  var client = null;
  var code = '';
  var rooms = [];
  var state = 'offline';        // offline | connecting | online
  var detail = '';
  var cfg = null;
  var remoteInfo = {};
  var pending = {};
  var seq = 0;
  var handlers = { config: [], status: [], info: [], icons: [], mode: [], debug: [] };
  var reconnectTimer = null;    // 掉线后自动重连
  var connRetry = 0;
  var connSeq = 0;              // 每次 connect 自增，用来作废上一次的延时判断

  /* ---------------- 工具 ---------------- */

  function $(s, r) { return (r || document).querySelector(s); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function emit(name, payload) {
    (handlers[name] || []).slice().forEach(function (fn) {
      try { fn(payload); } catch (e) { console.error(e); }
    });
  }

  function setState(s, d) {
    state = s;
    detail = d || '';
    emit('status', { state: s, detail: d || '' });
    paint();
    // 连上之后把"连接教室"卡片收起来，露出编辑器
    if (s === 'online') {
      setTimeout(function () {
        var v = $('#rmveil');
        if (v) v.hidden = true;
      }, 500);
    }
  }

  function loadRooms() {
    try { rooms = JSON.parse(localStorage.getItem(LS_ROOMS) || '[]'); } catch (e) { rooms = []; }
    if (!Array.isArray(rooms)) rooms = [];
    return rooms;
  }

  function saveRooms() {
    try { localStorage.setItem(LS_ROOMS, JSON.stringify(rooms)); } catch (e) { /* ignore */ }
  }

  function normCode(v) {
    var s = String(v || '').replace(/[^0-9]/g, '');
    return s.length === 8 ? s : '';
  }

  function roomOf(c) {
    for (var i = 0; i < rooms.length; i++) if (rooms[i].code === c) return rooms[i];
    return null;
  }

  function upsertRoom(c, name) {
    var r = roomOf(c);
    if (!r) { r = { code: c, name: name || ('教室 ' + c) }; rooms.push(r); }
    if (name) r.name = name;
    r.last = Date.now();
    saveRooms();
  }

  /* ---------------- MQTT ---------------- */

  function base() { return PREFIX + '/' + code; }

  function connect(c) {
    if (!window.MQTTLite) { setState('offline', '缺少 MQTT 组件'); return; }
    code = c;
    try { localStorage.setItem(LS_LAST, c); } catch (e) { /* ignore */ }

    if (client) { try { client.stop(); } catch (e) { /* ignore */ } }
    cfg = null;
    remoteInfo = {};
    setState('connecting', '正在连接 ' + c + '…');

    var my = ++connSeq;

    client = new window.MQTTLite.Client(BROKERS, {
      clientId: 'ctl_' + c + '_' + Math.random().toString(16).slice(2, 8),
      keepalive: 40
    });

    client.on('connect', function () {
      if (my !== connSeq) return;             // 已经换成新的连接了，丢弃旧回调
      connRetry = 0;
      client.subscribe(base() + '/state');
      client.subscribe(base() + '/cfg');
      client.subscribe(base() + '/rep');
      setState('connecting', '已连上中转服务器，正在确认教室机…');
      setTimeout(function () {
        if (my !== connSeq) return;
        if (state !== 'online') setState('offline', '这台教室没有响应（检查是否开机 / 码是否正确）');
      }, 6000);
    });

    client.on('message', function (topic, payload) {
      var m = null;
      try { m = JSON.parse(payload); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;

      if (topic === base() + '/state') {
        remoteInfo = m;
        if (m.online) {
          setState('online', '已连接：' + (m.className || m.school || code));
          if (m.className) upsertRoom(code, m.className);
          emit('info', { version: m.version, className: m.className, code: code });
        } else {
          setState('offline', '教室机已退出');
        }
        return;
      }

      if (topic === base() + '/cfg') {
        cfg = m;
        emit('config', m);
        emit('info', { code: code });
        return;
      }

      if (topic === base() + '/rep') {
        var p = pending[m.id];
        if (!p) return;
        delete pending[m.id];
        clearTimeout(p.timer);
        if (m.ok) p.resolve(m.data);
        else p.reject(new Error(m.err || '操作失败'));
      }
    });

    client.on('close', function (why) {
      if (my !== connSeq) return;
      // mqtt-lite 自身不重连，断了就永久失联 —— 以前只能靠用户手动刷新页面。
      // 这里做指数退避自动重连（2s → 3.2s → … 最多 30s），公共 broker 抖动时能自己恢复。
      if (state === 'online') setState('connecting', '连接中断，正在重连…（' + (why || '') + '）');
      scheduleReconnect();
    });

    client.start();
  }

  function scheduleReconnect() {
    if (reconnectTimer || !code) return;
    var delay = Math.min(30000, Math.round(2000 * Math.pow(1.6, connRetry)));
    connRetry = Math.min(connRetry + 1, 8);
    reconnectTimer = setTimeout(function () {
      reconnectTimer = null;
      if (!code) return;
      connect(code);
    }, delay);
  }

  function rpc(op, payload, timeout) {
    return new Promise(function (resolve, reject) {
      if (!code) { reject(new Error('还没选择教室')); return; }
      // 正在重连时不要立刻报"没连上"，先等最多 6 秒 —— 公共 broker 抖一下就恢复，
      // 用户点保存时常常正好撞上重连窗口，等到就成功了。
      if (!client || !client.connected) {
        var waited = 0;
        var tick = setInterval(function () {
          waited += 200;
          if (client && client.connected) { clearInterval(tick); send(); }
          else if (waited >= 6000) {
            clearInterval(tick);
            reject(new Error('教室电脑没有连上（正在自动重连）'));
          }
        }, 200);
        return;
      }
      send();

      function send() {
        var id = 'c' + (++seq) + '_' + Math.random().toString(16).slice(2, 6);
        var timer = setTimeout(function () {
          delete pending[id];
          reject(new Error('教室没有响应（超时）'));
        }, timeout || 9000);
        pending[id] = { resolve: resolve, reject: reject, timer: timer };
        var msg = { id: id, op: op, from: 'control-page' };
        if (payload !== undefined) {
          if (op === 'set') msg.config = payload;
          else Object.assign(msg, payload);
        }
        client.publishJSON(base() + '/rpc', msg);
      }
    });
  }

  /* ---------------- 界面 ---------------- */

  var STYLE = ''
    + '#rmveil{position:fixed;inset:0;z-index:9999;background:rgba(20,24,30,.55);backdrop-filter:blur(6px);'
    + 'display:flex;align-items:center;justify-content:center;font:14px/1.6 system-ui,"Microsoft YaHei",sans-serif}'
    + '#rmveil[hidden]{display:none}'
    + '.rmcard{width:min(92vw,460px);background:#fff;border-radius:16px;padding:26px 26px 20px;box-shadow:0 24px 60px rgba(0,0,0,.28)}'
    + '.rmcard h2{margin:0 0 6px;font-size:19px;letter-spacing:.02em}'
    + '.rmcard p{margin:0 0 16px;color:#7a8189;font-size:13px}'
    + '.rminput{width:100%;box-sizing:border-box;padding:14px 16px;font-size:26px;letter-spacing:.28em;'
    + 'text-align:center;border:1.5px solid #d8dde3;border-radius:12px;outline:none;font-variant-numeric:tabular-nums;'
    + 'font-family:ui-monospace,Consolas,monospace;transition:.18s}'
    + '.rminput:focus{border-color:#2f6d8f;box-shadow:0 0 0 4px rgba(47,109,143,.12)}'
    + '.rmrow{display:flex;gap:10px;margin-top:14px}'
    + '.rmbtn{flex:1;padding:12px 16px;border:0;border-radius:11px;background:#2f6d8f;color:#fff;font-size:14px;'
    + 'font-weight:600;cursor:pointer;transition:.16s}'
    + '.rmbtn:hover{background:#275a77}'
    + '.rmbtn[disabled]{opacity:.55;cursor:default}'
    + '.rmbtn.ghost{background:#f0f2f5;color:#4a5460}'
    + '.rmbtn.ghost:hover{background:#e5e8ed}'
    + '.rmmsg{margin-top:12px;font-size:13px;min-height:20px;color:#7a8189}'
    + '.rmmsg.err{color:#c0503f}'
    + '.rmmsg.ok{color:#2f7d52}'
    + '.rmlist{margin-top:16px;border-top:1px solid #edf0f3;padding-top:12px;max-height:180px;overflow:auto}'
    + '.rmlist h3{margin:0 0 8px;font-size:12px;color:#9aa1a9;font-weight:500;letter-spacing:.06em}'
    + '.rmitem{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:9px;cursor:pointer}'
    + '.rmitem:hover{background:#f4f6f8}'
    + '.rmitem b{font-weight:600;font-size:13.5px}'
    + '.rmitem span{margin-left:auto;font-family:ui-monospace,Consolas,monospace;color:#8b939b;font-size:12.5px}'
    + '.rmitem i{font-style:normal;width:7px;height:7px;border-radius:50%;background:#cfd6dd}'
    + '.rmitem i.on{background:#3ba06a}'
    + '.rmitem .rmdel{margin-left:8px;flex:0 0 auto;width:20px;height:20px;display:grid;place-items:center;'
    + 'border:0;border-radius:6px;background:transparent;color:#a8b0b8;font-size:15px;line-height:1;'
    + 'cursor:pointer;padding:0;transition:.15s}'
    + '.rmitem .rmdel:hover{background:#fde8e8;color:#d2453f}'
    + '#rmpill{position:fixed;left:16px;bottom:16px;z-index:9998;display:flex;align-items:center;gap:9px;'
    + 'padding:9px 14px;border-radius:999px;background:#fff;box-shadow:0 6px 20px rgba(0,0,0,.14);cursor:pointer;'
    + 'font:13px/1 system-ui,"Microsoft YaHei",sans-serif;color:#333}'
    + '#rmpill[hidden]{display:none}'
    + '#rmpill i{width:8px;height:8px;border-radius:50%;background:#cfd6dd}'
    + '#rmpill[data-s="online"] i{background:#3ba06a}'
    + '#rmpill[data-s="connecting"] i{background:#e2a33c}'
    + '#rmpill b{font-weight:600}'
    + '#rmpill span{color:#8b939b;font-family:ui-monospace,Consolas,monospace}'
    + '#rmshout{position:fixed;left:16px;bottom:62px;z-index:9998;display:flex;align-items:center;gap:7px;'
    + 'padding:9px 15px;border-radius:999px;background:linear-gradient(135deg,#2f6d8f,#3e88ae);color:#fff;'
    + 'box-shadow:0 8px 22px rgba(47,109,143,.36);cursor:pointer;font:600 13px/1 system-ui,"Microsoft YaHei",sans-serif}'
    + '#rmshout[hidden]{display:none}'
    + '#rmshout:active{transform:scale(.97)}'
    + '#rmpanel{position:fixed;inset:0;z-index:10000;background:rgba(20,24,30,.5);backdrop-filter:blur(6px);'
    + 'display:flex;align-items:center;justify-content:center;font:14px/1.6 system-ui,"Microsoft YaHei",sans-serif}'
    + '#rmpanel[hidden]{display:none}'
    + '.rmp-card{width:min(94vw,520px);background:#fff;border-radius:16px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,.3)}'
    + '.rmp-card h2{margin:0 0 6px;font-size:18px}'
    + '.rmp-card p{margin:0 0 14px;color:#7a8189;font-size:12.5px}'
    + '#rmtext{width:100%;box-sizing:border-box;min-height:104px;padding:13px 14px;font-size:17px;line-height:1.5;'
    + 'border:1.5px solid #d8dde3;border-radius:12px;outline:none;resize:vertical;font-family:inherit;transition:.16s}'
    + '#rmtext:focus{border-color:#2f6d8f;box-shadow:0 0 0 4px rgba(47,109,143,.12)}'
    + '.rmp-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}'
    + '.chip{padding:7px 12px;border-radius:999px;background:#f0f2f5;color:#4a5460;font-size:12.5px;cursor:pointer;'
    + 'border:1.5px solid transparent;transition:.14s;user-select:none}'
    + '.chip:hover{background:#e7ebf0}'
    + '.chip.on{border-color:#2f6d8f;color:#2f6d8f;background:#eef4f8}';

  function injectUI() {
    var st = document.createElement('style');
    st.textContent = STYLE;
    document.head.appendChild(st);

    var veil = document.createElement('div');
    veil.id = 'rmveil';
    veil.innerHTML = ''
      + '<div class="rmcard">'
      + '  <h2>连接教室</h2>'
      + '  <p>输入那台教室电脑的 8 位连接码（托盘菜单里能看到，点击即可复制）</p>'
      + '  <input id="rmcode" class="rminput" inputmode="numeric" maxlength="12" placeholder="00000000" autocomplete="off">'
      + '  <div class="rmrow">'
      + '    <button class="rmbtn" id="rmgo">连接</button>'
      + '    <button class="rmbtn ghost" id="rmclose">先不连</button>'
      + '  </div>'
      + '  <div class="rmmsg" id="rmmsg"></div>'
      + '  <div class="rmlist" id="rmlist" hidden><h3>我的教室</h3><div id="rmrooms"></div></div>'
      + '</div>';
    document.body.appendChild(veil);

    var pill = document.createElement('div');
    pill.id = 'rmpill';
    pill.hidden = true;
    pill.innerHTML = '<i></i><b>未连接</b><span></span>';
    document.body.appendChild(pill);

    var shoutBtn = document.createElement('div');
    shoutBtn.id = 'rmshout';
    shoutBtn.hidden = true;
    shoutBtn.title = '向这间教室喊话';
    shoutBtn.innerHTML = '<span style="font-size:15px">📢</span><b>喊话</b>';
    document.body.appendChild(shoutBtn);

    var panel = document.createElement('div');
    panel.id = 'rmpanel';
    panel.hidden = true;
    panel.innerHTML = ''
      + '<div class="rmp-card">'
      + '  <h2>教室喊话</h2>'
      + '  <p>内容会以大字横幅出现在那间教室的屏幕正中，到时间自动消失。</p>'
      + '  <textarea id="rmtext" maxlength="80" placeholder="例如：请安静，开始自习"></textarea>'
      + '  <div class="rmp-row" id="rmpresets"></div>'
      + '  <div class="rmp-row" id="rmdurs"></div>'
      + '  <div class="rmp-row"><span class="chip on" id="rmvoice" data-on="1">🔊 同时语音播报</span></div>'
      + '  <div class="rmrow">'
      + '    <button class="rmbtn" id="rmsend">发送喊话</button>'
      + '    <button class="rmbtn ghost" id="rmpclose">关闭</button>'
      + '  </div>'
      + '  <div class="rmmsg" id="rmpmsg"></div>'
      + '</div>';
    document.body.appendChild(panel);

    var PRESETS = ['请安静，开始自习', '上课了，请回座位', '请把作业交上来', '值日生留下打扫', '午休时间，请勿喧哗', '认真听讲，注意纪律'];
    $('#rmpresets').innerHTML = PRESETS.map(function (t) {
      return '<span class="chip" data-t="' + esc(t) + '">' + esc(t) + '</span>';
    }).join('');
    $('#rmdurs').innerHTML = [
      ['10 秒', 10000], ['30 秒', 30000], ['1 分钟', 60000], ['5 分钟', 300000]
    ].map(function (d, i) {
      return '<span class="chip' + (i === 1 ? ' on' : '') + '" data-ms="' + d[1] + '">' + d[0] + '</span>';
    }).join('');

    shoutBtn.addEventListener('click', function () {
      panel.hidden = false;
      setTimeout(function () { $('#rmtext').focus(); }, 80);
    });
    $('#rmpclose').addEventListener('click', function () { panel.hidden = true; });
    $('#rmpresets').addEventListener('click', function (e) {
      var c = e.target.closest('.chip');
      if (!c) return;
      $('#rmtext').value = c.getAttribute('data-t');
      $('#rmtext').focus();
    });
    $('#rmdurs').addEventListener('click', function (e) {
      var c = e.target.closest('.chip');
      if (!c) return;
      Array.prototype.forEach.call($('#rmdurs').children, function (x) { x.classList.remove('on'); });
      c.classList.add('on');
    });
    $('#rmsend').addEventListener('click', sendShout);
    $('#rmvoice').addEventListener('click', function (e) {
      var c = e.currentTarget;
      var on = c.getAttribute('data-on') === '1' ? '0' : '1';
      c.setAttribute('data-on', on);
      c.classList.toggle('on', on === '1');
      c.textContent = on === '1' ? '🔊 同时语音播报' : '🔇 只显示文字';
    });
    $('#rmtext').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) sendShout();
    });

    var input = $('#rmcode');
    input.addEventListener('input', function () {
      var v = input.value.replace(/[^0-9]/g, '').slice(0, 8);
      input.value = v;
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') go();
    });
    $('#rmgo').addEventListener('click', go);
    $('#rmclose').addEventListener('click', function () { veil.hidden = true; });
    pill.addEventListener('click', function () { veil.hidden = false; paint(); input.focus(); input.select(); });

    renderRooms();
    paint();
    setTimeout(function () { try { input.focus(); } catch (e) { /* ignore */ } }, 120);
  }

  function go() {
    var c = normCode($('#rmcode').value);
    if (!c) { msg('连接码是 8 位数字', true); return; }
    msg('正在连接 ' + c + ' …', false);
    $('#rmgo').disabled = true;
    connect(c);
    var started = Date.now();
    var wait = setInterval(function () {
      if (state === 'online') {
        clearInterval(wait);
        $('#rmgo').disabled = false;
        msg('已连接：' + (remoteInfo.className || c), false, true);
        setTimeout(function () {
          $('#rmveil').hidden = true;
          var ed = window.__dbBoot;
          if (typeof ed === 'function') ed();
        }, 600);
      } else if (Date.now() - started > 9000) {
        clearInterval(wait);
        $('#rmgo').disabled = false;
        msg('这台教室没有响应：确认那台电脑开着 DeskBoard、连接码正确', true);
      }
    }, 300);
  }

  function msg(t, isErr, ok) {
    var el = $('#rmmsg');
    if (!el) return;
    el.textContent = t || '';
    el.className = 'rmmsg' + (isErr ? ' err' : ok ? ' ok' : '');
  }

  function msgPan(t, isErr, ok) {
    var el = $('#rmpmsg');
    if (!el) return;
    el.textContent = t || '';
    el.className = 'rmmsg' + (isErr ? ' err' : ok ? ' ok' : '');
  }

  function sendShout() {
    var el = $('#rmtext');
    var text = (el && el.value ? el.value : '').trim();
    var durEl = $('#rmdurs .chip.on');
    var ms = durEl ? parseInt(durEl.getAttribute('data-ms'), 10) : 30000;
    if (!text) { msgPan('先写点内容再发送', true); return; }
    if (state !== 'online') { msgPan('还没连上教室', true); return; }

    var btn = $('#rmsend');
    var voiceEl = $('#rmvoice');
    var voice = voiceEl ? voiceEl.getAttribute('data-on') === '1' : true;
    btn.disabled = true;
    msgPan('发送中…', false);
    rpc('shout', { text: text, ms: ms, voice: voice }, 8000).then(function () {
      msgPan('已发送到 ' + (remoteInfo.className || code) + '，显示 ' + Math.round(ms / 1000) + ' 秒' + (voice ? '，同时语音播报' : ''), false, true);
      btn.disabled = false;
      setTimeout(function () {
        var p = $('#rmpanel');
        if (p) p.hidden = true;
        if (el) el.value = '';
        msgPan('', false);
      }, 900);
    }).catch(function (e) {
      msgPan((e && e.message) || '发送失败', true);
      btn.disabled = false;
    });
  }

  function renderRooms() {
    var list = $('#rmlist');
    var box = $('#rmrooms');
    if (!list || !box) return;
    if (!rooms.length) { list.hidden = true; return; }
    list.hidden = false;
    box.innerHTML = rooms
      .slice()
      .sort(function (a, b) { return (b.last || 0) - (a.last || 0); })
      .map(function (r) {
        return '<div class="rmitem" data-code="' + esc(r.code) + '">'
          + '<i class="' + (r.code === code && state === 'online' ? 'on' : '') + '"></i>'
          + '<b>' + esc(r.name || ('教室 ' + r.code)) + '</b>'
          + '<span>' + esc(r.code) + '</span>'
          + '<button class="rmdel" type="button" data-del="' + esc(r.code) + '" title="删除这条记录">×</button>'
          + '</div>';
      })
      .join('');
    Array.prototype.forEach.call(box.querySelectorAll('.rmitem'), function (el) {
      el.addEventListener('click', function () {
        $('#rmcode').value = el.getAttribute('data-code');
        go();
      });
    });
    // 每条记录右侧的 × ：只删掉这条记录，不触发连接
    Array.prototype.forEach.call(box.querySelectorAll('.rmdel'), function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var c = btn.getAttribute('data-del');
        rooms = rooms.filter(function (x) { return x.code !== c; });
        saveRooms();
        if (!rooms.length) {
          var l = $('#rmlist');
          if (l) l.hidden = true;
          box.innerHTML = '';
        } else {
          renderRooms();
        }
      });
    });
  }

  function paint() {
    var pill = $('#rmpill');
    if (!pill) return;
    pill.hidden = state !== 'online';
    pill.setAttribute('data-s', state);
    var b = pill.querySelector('b');
    var s = pill.querySelector('span');
    if (b) b.textContent = state === 'online' ? (remoteInfo.className || '已连接') : '连接中…';
    if (s) s.textContent = state === 'online' ? code : '';
    var sb = $('#rmshout');
    if (sb) sb.hidden = state !== 'online';
    var v = $('#rmveil');
    if (v && state === 'online' && !v.hidden) renderRooms();
  }

  /* ---------------- 对外接口（编辑器复用） ---------------- */

  /* 当前教师身份：学勤管家主页面 postMessage({type:'xq-user', teacherName}) 传进来 */
  var XQ_TEACHER = '';
  window.addEventListener('message', function (e) {
    var d = e && e.data;
    if (d && d.type === 'xq-user' && d.teacherName) XQ_TEACHER = String(d.teacherName);
  });
  function currentOwner() { return XQ_TEACHER || ''; }

  /* 自定义壁纸远程上传：图片压缩后的 data URL 拆成 ~140KB 的片走 rpc，
     每片失败自动重试 2 次；收齐后教室机组装落盘并应用。
     图按教师账号归属（owner=教师名），教室机分教师存盘。
     window.__DB_WALL_PROGRESS(done, total) 由编辑器挂上，用来显示进度。 */
  function uploadWallpaperRemote(payload) {
    var data = String((payload || {}).data || '');
    var thumb = String((payload || {}).thumb || '');
    var owner = currentOwner();
    var m = /^data:image\/[a-z+]+;base64,/.exec(data);
    if (!m) return Promise.resolve({ ok: false, err: '图片格式不支持' });
    var body = data.slice(m[0].length);
    var SIZE = 140000;
    var total = Math.ceil(body.length / SIZE);
    if (total > 80) return Promise.resolve({ ok: false, err: '图片太大，请换一张小些的照片' });
    var sid = 'w' + Date.now() + '_' + Math.random().toString(16).slice(2, 6);
    var p = Promise.resolve();
    for (var i = 0; i < total; i++) {
      (function (i) {
        p = p.then(function () {
          if (typeof window.__DB_WALL_PROGRESS === 'function') window.__DB_WALL_PROGRESS(i + 1, total);
          var b = body.slice(i * SIZE, (i + 1) * SIZE);
          var tries = 0;
          function attempt() {
            return rpc('wallUp', { sid: sid, i: i, n: total, b: b }, 15000)
              .catch(function (e) { if (++tries < 3) return attempt(); throw e; });
          }
          return attempt();
        });
      })(i);
    }
    return p
      .then(function () {
        if (typeof window.__DB_WALL_PROGRESS === 'function') window.__DB_WALL_PROGRESS(total, total);
        return rpc('wallUpEnd', { sid: sid, n: total, thumb: thumb, owner: owner }, 25000);
      })
      .then(function (d) {
        if (d && d.ok) {
          // 本教师的缩略图留在本机浏览器，其他教师看不到这张图
          try { localStorage.setItem('dbWallThumb::' + owner, thumb || ''); } catch (e2) { /* ignore */ }
          return d;
        }
        return { ok: false, err: (d && d.err) || '教室机保存失败' };
      })
      .catch(function (e) {
        return { ok: false, err: (e && e.message) || '上传中断，请重试' };
      });
  }

  function on(list, cb) {
    if (!handlers[list]) handlers[list] = [];
    handlers[list].push(cb);
    return function () {
      var i = handlers[list].indexOf(cb);
      if (i >= 0) handlers[list].splice(i, 1);
    };
  }

  var bridge = {
    __remote: true,

    getConfig: function () {
      if (cfg) return Promise.resolve(clone(cfg));
      return rpc('get').then(function (d) {
        cfg = d && d.config;
        if (!cfg) throw new Error('教室没有返回配置');
        return clone(cfg);
      });
    },

    openUrl: function (url) {
      // 让教室电脑用默认浏览器打开这个网址（和考试计时器同一条连接码通道）
      return rpc('openUrl', { url: String(url || '') }, 8000).then(function (d) {
        return (d && typeof d === 'object') ? d : { ok: true };
      });
    },

    saveConfig: function (next) {
      return rpc('set', next, 12000).then(function (d) {
        cfg = (d && d.config) || next;
        emit('config', cfg);
        return { ok: true, config: clone(cfg) };
      });
    },

    resetConfig: function () {
      return rpc('reset', undefined, 12000).then(function (d) {
        cfg = (d && d.config) || cfg;
        emit('config', cfg);
        return { ok: true, config: clone(cfg) };
      });
    },

    info: function () {
      return Promise.resolve({
        version: remoteInfo.version || '',
        code: code,
        className: remoteInfo.className || '',
        configPath: '教室机本地',
        embedOk: true,
        embedMode: 'wallpaper',
        webUrl: '',
        remote: true
      });
    },

    scanIcons: function () { return rpc('scan', undefined, 15000); },
    refresh: function () { return rpc('scan', undefined, 15000); },
    arrangeIcons: function () { return rpc('arrange', undefined, 30000); },
    restoreIcons: function () { return rpc('restore', undefined, 30000); },
    setCode: function () { return Promise.resolve({ ok: false, err: '连接码只能在教室那台电脑上改' }); },
    // 自定义背景图：远程也能上传 —— 压缩后的图分片经实时通道传到教室机落盘
    wallpaper: function () { return Promise.resolve({ custom: '' }); },
    saveWallpaper: function (payload) { return uploadWallpaperRemote(payload); },
    clearWallpaper: function () { return rpc('wallClear', { owner: currentOwner() }, 15000); },
    setAutoStart: function () { return Promise.resolve({ ok: false, err: '请在教室那台电脑上操作' }); },
    openFolder: function () { return Promise.resolve(false); },
    quit: function () { return Promise.resolve(false); },
    openEditor: function () {},
    closeEditor: function () { try { window.close(); } catch (e) { /* ignore */ } },

    onUpdate: function (cb) { return on('config', cb); },
    onIcons: function (cb) { return on('icons', cb); },
    onMode: function (cb) { return on('mode', cb); },
    onDebug: function (cb) { return on('debug', cb); },
    onInfo: function (cb) { return on('info', cb); },
    onStatus: function (cb) {
      on('status', cb);
      setTimeout(function () { cb({ state: state, detail: detail }); }, 0);
      return function () {};
    },
    reconnect: function () { if (code) connect(code); },
    get code() { return code; },
    get state() { return state; }
  };

  window.deskboard = bridge;

  /* ---------------- 实时预览（单文件版没有 /preview 接口） ---------------- */

  function setupPreview() {
    var f = document.querySelector('#pv');
    if (!f || f.dataset.dbLocal) return;
    f.dataset.dbLocal = '1';
    f.removeAttribute('src');
    if (window.__DB_PREVIEW_HTML) {
      f.srcdoc = window.__DB_PREVIEW_HTML;
      return;
    }
    // 没有内嵌看板模板时也不能去请求 /preview：
    // 嵌在学勤管家网页里时，/preview 会解析到平台的 /preview（班级积分宠物页面）
    // 注意：这里不能出现字面量 </body>（转义成 <\/body>），
    // 否则 make-control.js 往 HTML 注入脚本时会把这段字符串拦腰截断，整个控制台就坏了
    f.srcdoc = '<!doctype html><meta charset="utf-8">'
      + '<body style="margin:0;display:grid;place-items:center;height:100vh;background:#f6f7f8;'
      + 'color:#6b7280;font:14px/1.7 system-ui,\'Microsoft YaHei\',sans-serif;text-align:center">'
      + '实时预览不可用<br>请通过「教室控制端.html」或本机网页控制台打开<\/body>';
  }

  function watchPreview() {
    setupPreview();
    if (typeof MutationObserver === 'undefined') return;
    var mo = new MutationObserver(function () { setupPreview(); });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  function boot() {
    loadRooms();
    injectUI();
    watchPreview();
    var last = '';
    try { last = localStorage.getItem(LS_LAST) || ''; } catch (e) { /* ignore */ }
    // 支持 教室控制端.html?code=43079865 直接连（可以做成快捷方式发给老师）
    try {
      var q = new URLSearchParams(location.search).get('code');
      if (normCode(q)) last = normCode(q);
    } catch (e) { /* ignore */ }
    if (normCode(last)) {
      var inp = $('#rmcode');
      if (inp) inp.value = last;
      connect(last);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
