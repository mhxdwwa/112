'use strict';

/* ==========================================================================
   DeskBoard · 实时通道（Supabase Realtime / Phoenix 协议）

   为什么用它：学校网络通常只放行 443，原来的 MQTT（1883 / 8884 / 8084）
   经常整段被拦，教室机就连不上。Supabase 的 Realtime 走 wss/443，
   而且这个项目本来就用它做扫码登录，域名已在 _headers 的 CSP 白名单里。

   房间名直接用教室的 8 位连接码（dbx-<code>），不换码、不用建表。
   浏览器直接用全局 WebSocket；Electron 主进程用自带的 ws-client。
   ========================================================================== */

const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhieWdvb2Fkc2tmcWxsbmh3bWV0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI5NjU0NDgsImV4cCI6MjA5ODU0MTQ0OH0.ryfpesmsFqBnaJurlMhjEJOWxZV4oFg3NBu7kQD8EKA';
const HOST = 'wss://xbygooadskfqllnhwmet.supabase.co/realtime/v1/websocket';

function makeSocket(url, headers) {
  if (typeof WebSocket !== 'undefined') {
    try { return new WebSocket(url); } catch (e) { return new WebSocket(url, []); }
  }
  const { connect } = require('./ws-client');
  return connect(url, { headers });
}

function createRealtime(opts) {
  const o = opts || {};
  const channel = o.channel;
  const url = HOST + '?apikey=' + encodeURIComponent(o.key || KEY) + '&vsn=1.0.0';

  let ws = null;
  let ref = 0;
  let joined = false;
  let stopped = false;
  let retry = 0;
  let reconnectTimer = null;
  let hbTimer = null;
  let joinTimer = null;
  let lastRxAt = Date.now();   // 最近一次收到任何帧的时间（判活用）

  const joinRef = '1';

  function frame(topic, event, payload) {
    return JSON.stringify({ topic, event, payload, ref: String(++ref), join_ref: joinRef });
  }

  function clearTimers() {
    clearInterval(hbTimer);
    clearTimeout(joinTimer);
    hbTimer = null; joinTimer = null;
  }

  function connect() {
    if (stopped) return;
    clearTimers();
    joined = false;
    lastRxAt = Date.now();
    try { ws && ws.close(); } catch (e) { /* ignore */ }
    ws = makeSocket(url, { apikey: o.key || KEY });

    const onOpen = () => {
      ws.send(frame('realtime:' + channel, 'phx_join', {
        config: { broadcast: { self: false, ack: false }, presence: { key: '' } }
      }));
      /* 8 秒内没 join 成功就当失败，重连 */
      /* 首连失败要快 retry：刚开机/刚装软件时网络常晚几秒才就绪，
         原来 8 秒才判超时 + 最长 5 秒退避，最坏要一分多钟才连上。 */
      joinTimer = setTimeout(() => { if (!joined) fail('join timeout'); }, 3500);
    };

    const onMessage = (data) => {
      let m;
      try { m = JSON.parse(typeof data === 'string' ? data : String(data)); } catch (e) { return; }
      lastRxAt = Date.now();

      if (m.event === 'phx_reply' && m.payload) {
        if (m.payload.status === 'ok' && !joined) {
          joined = true;
          retry = 0;
          clearTimeout(joinTimer);
          /* 每 20 秒发一次心跳；如果 45 秒内一帧都没收到（含心跳回包），
             说明链路已经半死（有连接、收不到东西），直接拆掉重连。 */
          hbTimer = setInterval(() => {
            if (Date.now() - lastRxAt > 45000) { fail('heartbeat timeout'); return; }
            try { ws && ws.send(frame('phoenix', 'heartbeat', {})); } catch (e) { /* ignore */ }
          }, 20000);
          o.onOpen && o.onOpen();
        } else if (m.payload.status === 'error') {
          o.onError && o.onError('join rejected: ' + JSON.stringify(m.payload.response || {}));
          fail('join rejected');
        }
        return;
      }

      if (m.event === 'broadcast' && m.payload) {
        o.onEvent && o.onEvent(m.payload.event, m.payload.payload);
        return;
      }

      if (m.event === 'phx_error' || m.event === 'phx_close') {
        fail('channel ' + m.event);
      }
    };

    const onClose = () => { if (!stopped) fail('socket closed'); };
    const onError = (e) => { if (!stopped) fail((e && (e.message || e)) || 'socket error'); };

    if (typeof ws.on === 'function') {         // 自写客户端（Node）
      ws.on('open', onOpen);
      ws.on('message', onMessage);
      ws.on('close', onClose);
      ws.on('error', onError);
    } else {                                   // 浏览器 WebSocket
      ws.onopen = onOpen;
      ws.onmessage = (ev) => onMessage(ev.data);
      ws.onclose = onClose;
      ws.onerror = onError;
    }
  }

  function fail(why) {
    if (stopped) return;
    const wasJoined = joined;
    joined = false;
    clearTimers();
    try { ws && ws.close(); } catch (e) { /* ignore */ }
    ws = null;
    if (wasJoined) o.onClose && o.onClose(why);
    if (o.onError) o.onError(why);
    if (reconnectTimer) return;
    const delay = Math.min(4000, 300 * Math.pow(1.7, retry));
    retry = Math.min(retry + 1, 6);
    reconnectTimer = setTimeout(() => { reconnectTimer = null; connect(); }, delay);
  }

  function send(event, payload) {
    if (!joined || !ws) return false;
    try {
      ws.send(frame('realtime:' + channel, 'broadcast', { type: 'broadcast', event: event, payload: payload }));
      return true;
    } catch (e) { return false; }
  }

  connect();

  return {
    send,
    isOpen: () => joined,
    close() {
      stopped = true;
      clearTimers();
      clearTimeout(reconnectTimer);
      try { ws && ws.close(); } catch (e) { /* ignore */ }
      ws = null;
      joined = false;
    }
  };
}

module.exports = { createRealtime, KEY, HOST };
