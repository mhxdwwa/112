'use strict';

/* ==========================================================================
   DeskBoard · 教室同步服务（被控端）

   ★ v1.3 传输层换成「实时通道」（Supabase Realtime / wss 443）。
     原来走公共 MQTT 的 1883/8884/8084 端口，学校网络经常整段封掉，
     表现就是连接码永远连不上。现在只走 443，和网页同一个网络条件。

   房间名就是本机连接码：dbx-<code>（不换码，8 位数字照旧）
   消息（broadcast 事件名）：
     rpc     控制端 → 教室机   {id, op, config}
     rep     教室机 → 控制端   {id, ok, data}
     cfg     教室机 → 控制端   当前完整配置
     state   教室机 → 控制端   在线状态
     hello   控制端 → 教室机   "我刚连上，把你的状态/配置发我"
   ========================================================================== */

const { createRealtime } = require('./rt-lite');

const PREFIX = 'dbx-';   // 房间名前缀（后面拼 8 位连接码）

/* 兼容旧代码里对 BROKERS 的引用（状态栏展示用） */
const BROKERS = ['wss://xbygooadskfqllnhwmet.supabase.co（实时通道 443）'];

function createSync(h) {
  let client = null;
  let code = h.getCode() || '';
  let started = false;
  let hb = null;
  let connected = false;
  let lastError = '';

  function base() { return PREFIX + code; }   // 房间名 = dbx-<8位码>

  function publishState(online) {
    if (!client || !client.isOpen()) return;
    const cfg = h.getConfig() || {};
    client.send('state', {
      code,
      online: online !== false,
      school: cfg.school || '',
      className: cfg.className || '',
      version: h.version(),
      ts: Date.now()
    });
  }

  function publishConfig() {
    if (!client || !client.isOpen()) return;
    client.send('cfg', h.getConfig() || {});
  }

  function reply(id, ok, data, err) {
    if (!client || !client.isOpen()) return;
    client.send('rep', { id, ok, data: data === undefined ? null : data, err: err || '' });
  }

  async function onRpc(payload) {
    let msg;
    try { msg = JSON.parse(payload); } catch (e) { return; }
    if (!msg || typeof msg !== 'object') return;
    const id = msg.id;

    try {
      switch (msg.op) {
        case 'ping':
          reply(id, true, { pong: Date.now(), className: (h.getConfig() || {}).className || '' });
          return;
        case 'get':
          reply(id, true, { config: h.getConfig() });
          return;
        case 'set': {
          await h.applyRemote(msg.config);
          reply(id, true, { config: h.getConfig() });
          publishConfig();
          publishState(true);
          h.log('remote set ok', String(msg.from || ''));
          return;
        }
        case 'reset': {
          await h.resetRemote();
          reply(id, true, { config: h.getConfig() });
          publishConfig();
          publishState(true);
          return;
        }
        case 'shout': {
          if (!h.shout) throw new Error('本机不支持喊话');
          const shown = h.shout(msg.text, msg.ms, { voice: msg.voice, rate: msg.rate });
          reply(id, true, { shown: !!shown, voice: msg.voice !== false });
          h.log('shout <-', String(msg.text || '').slice(0, 40), String(msg.ms || ''), 'voice=' + (msg.voice !== false));
          return;
        }
        case 'shoutVoice': {
          if (typeof h.shoutVoice !== 'function') throw new Error('本机版本不支持语音喊话，请升级桌面程序');
          const okVoice = h.shoutVoice(msg.audio, msg.dur);
          reply(id, true, { shown: !!okVoice });
          h.log('shoutVoice <-', Math.round(Number(msg.dur) || 0) + 's');
          return;
        }
        case 'shoutHide': {
          if (h.shoutHide) h.shoutHide();
          reply(id, true, {});
          return;
        }
        /* ---- 远程上传自定义壁纸：分片接收（控制台把压缩后的图拆成 ~140KB 的片） ---- */
        case 'wallUp': {
          if (typeof h.wallUp !== 'function') throw new Error('本机版本不支持远程上传壁纸，请升级桌面程序');
          const r = h.wallUp(msg.sid, msg.i, msg.n, msg.b);
          reply(id, r && r.ok, r);
          return;
        }
        case 'wallUpEnd': {
          if (typeof h.wallUpEnd !== 'function') throw new Error('本机版本不支持远程上传壁纸，请升级桌面程序');
          const r = await h.wallUpEnd(msg.sid, msg.n, msg.thumb, msg.owner);
          reply(id, r && r.ok, r);
          if (r && r.ok) { publishConfig(); publishState(true); }
          h.log('wallUpEnd <-', (r && r.ok) ? 'ok' : String((r && r.err) || ''));
          return;
        }
        case 'wallClear': {
          if (typeof h.wallClear !== 'function') throw new Error('本机版本不支持远程删除壁纸，请升级桌面程序');
          const r = await h.wallClear(msg && msg.owner);
          reply(id, true, r);
          publishConfig();
          publishState(true);
          return;
        }
        case 'info':
          reply(id, true, h.getInfo());
          return;
        /* ---- 留言（学生 ↔ 班主任）。存在教室机本地，班主任来取 ---- */
        case 'chatGet':
          reply(id, true, h.chatGet ? h.chatGet() : { messages: [], unread: 0 });
          return;
        case 'chatSend': {
          if (typeof h.chatAppend !== 'function') throw new Error('本机版本不支持留言，请升级桌面程序');
          const saved = h.chatAppend(Object.assign({}, msg.msg, { from: 'teacher' }));
          reply(id, true, { msg: saved });
          if (saved) broadcastChat(saved);
          h.log('chat <- 班主任', saved && saved.kind, saved && saved.text ? String(saved.text).slice(0, 30) : '');
          return;
        }
        case 'chatRead': {
          if (typeof h.chatMarkRead === 'function') h.chatMarkRead('teacher');
          reply(id, true, {});
          return;
        }
        case 'chatClear': {
          if (typeof h.chatClear !== 'function') throw new Error('本机版本不支持删除留言');
          h.chatClear();
          reply(id, true, {});
          broadcastClear();
          h.log('chat cleared by 班主任');
          return;
        }
        case 'openUrl':
          if (typeof h.openUrl !== 'function') throw new Error('本机版本不支持打开网址，请升级桌面程序');
          reply(id, true, await h.openUrl(msg.url, msg.title));
          publishPopupList();
          return;
        /* ★传输网页状态：列表 / 单个关闭 / 全部关闭 */
        case 'popupList':
          reply(id, true, { list: h.popupList ? h.popupList() : [] });
          return;
        case 'popupClose': {
          // popupId 与 rpc 请求 id 分开传，避免覆盖回执匹配用的 msg.id
          const target = msg.popupId || msg.id;
          const ok = h.popupClose ? h.popupClose(target) : false;
          reply(id, true, { ok: ok });
          publishPopupList();
          return;
        }
        case 'popupCloseAll': {
          const closed = h.popupCloseAll ? h.popupCloseAll() : 0;
          reply(id, true, { ok: true, closed: closed });
          publishPopupList();
          return;
        }
        /* ---- 控制电脑：一键开软件 / 关机重启（延迟可取消） ---- */
        case 'appList':
          reply(id, true, { list: h.appList ? h.appList() : [] });
          return;
        case 'appOpen': {
          if (typeof h.appOpen !== 'function') throw new Error('本机版本不支持一键开软件，请升级桌面程序');
          const r = await h.appOpen(msg.key);
          reply(id, r && r.ok !== false, r || {});
          return;
        }
        case 'appClose': {
          if (typeof h.appClose !== 'function') throw new Error('本机版本不支持关闭软件');
          const r = await h.appClose(msg.pid);
          reply(id, true, r || {});
          return;
        }
        case 'power': {
          if (typeof h.power !== 'function') throw new Error('本机版本不支持远程关机，请升级桌面程序');
          const r = await h.power(msg.action, msg.delay);
          reply(id, r && r.ok !== false, r || {});
          return;
        }
        case 'powerCancel': {
          if (typeof h.powerCancel !== 'function') throw new Error('本机版本不支持取消关机');
          const r = await h.powerCancel();
          reply(id, r && r.ok !== false, r || {});
          return;
        }
        case 'scan':
          reply(id, true, await h.scanIcons());
          return;
        case 'arrange':
          if (typeof h.arrangeIcons !== 'function') throw new Error('本机版本不支持整理图标');
          reply(id, true, await h.arrangeIcons());
          return;
        case 'restore':
          if (typeof h.restoreIcons !== 'function') throw new Error('本机版本不支持还原图标');
          reply(id, true, await h.restoreIcons());
          return;
        default:
          reply(id, false, null, 'unknown op ' + msg.op);
      }
    } catch (e) {
      reply(id, false, null, e.message || String(e));
      h.log('rpc failed', msg.op, e.message);
    }
  }

  function connect() {
    if (client) { try { client.close(); } catch (e) { /* ignore */ } }
    lastError = '';
    connected = false;

    client = createRealtime({
      channel: base(),
      onOpen: () => {
        connected = true;
        lastError = '';
        /* 刚连上：先广播一次在线状态和配置（控制端如果已经在等，立刻就能看到）
           同时马上应一声 hello，控制端刷新时也不会空等。 */
        publishState(true);
        publishConfig();
        /* 教室端已经进房间、控制端可能晚几秒才进来：再补播两次，
           否则控制端只能等下一次 hello（25 秒）才看到在线。 */
        setTimeout(() => { if (connected) { publishState(true); publishConfig(); } }, 1200);
        setTimeout(() => { if (connected) publishState(true); }, 4000);
        h.log('sync online', code);
        h.onChange && h.onChange(status());
      },
      onEvent: (evt, payload) => {
        if (evt === 'rpc') { onRpc(JSON.stringify(payload)); return; }
        if (evt === 'hello') {
          publishState(true);
          publishConfig();
          return;
        }
        /* 班主任端发来的留言 / 删除通知 */
        if (evt === 'chatNew') { h.onChatNew && h.onChatNew(payload && payload.msg); return; }
        if (evt === 'chatClear') { h.onChatClear && h.onChatClear(); return; }
      },
      onClose: (why) => {
        connected = false;
        lastError = why || '';
        h.log('sync offline', why || '');
        h.onChange && h.onChange(status());
      },
      onError: (why) => {
        lastError = why || '';
      }
    });

    clearInterval(hb);
    hb = setInterval(() => { if (connected) publishState(true); }, 50000);
  }

  function broadcastChat(msg) {
    if (!client || !client.isOpen()) return false;
    return client.send('chatNew', { msg });
  }
  function broadcastClear() {
    if (!client || !client.isOpen()) return false;
    return client.send('chatClear', {});
  }
  /* 受控弹窗打开 / 关闭后，主动把最新列表推给控制端 */
  function publishPopupList() {
    if (!client || !client.isOpen()) return false;
    return client.send('popupList', { list: h.popupList ? h.popupList() : [] });
  }

  function status() {
    return {
      code,
      connected,
      transport: 'realtime',
      broker: (client && client.isOpen()) ? BROKERS[0] : '',
      error: lastError
    };
  }

  return {
    start() {
      if (started) return;
      started = true;
      if (!code) { h.log('sync skipped: no code'); return; }
      connect();
    },
    stop() {
      started = false;
      clearInterval(hb);
      if (client && client.isOpen()) publishState(false);
      if (client) { try { client.close(); } catch (e) { /* ignore */ } }
      client = null;
      connected = false;
    },
    // 连接码变了（用户自定义/重新生成）→ 换主题重连
    restart(nextCode) {
      code = nextCode || h.getCode() || '';
      started = false;
      this.stop();
      this.start();
    },
    publish() { publishConfig(); publishState(true); },
    /* 学生发新留言 / 班主任删了记录 → 通知对端 */
    chat(msg) { return broadcastChat(msg); },
    chatCleared() { return broadcastClear(); },
    popupList() { return publishPopupList(); },
    status
  };
}

module.exports = { createSync, BROKERS, PREFIX };
