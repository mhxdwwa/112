'use strict';

/* ==========================================================================
   MQTTLite · 零依赖 MQTT 3.1.1 客户端

   · 电脑端（Electron 主进程）：mqtt:// 或 mqtts:// → 直接 TCP/TLS
   · 浏览器（控制页）：ws:// 或 wss:// → 原生 WebSocket
   只实现用得到的部分：CONNECT / SUBSCRIBE / PUBLISH(QoS0) / PING / 断线重连
   ========================================================================== */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MQTTLite = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var isNode = typeof process !== 'undefined' && !!(process.versions && process.versions.node) && typeof window === 'undefined';

  function utf8(s) { return new TextEncoder().encode(s); }
  function fromUtf8(b) { return new TextDecoder('utf-8').decode(b); }

  function concat(list) {
    var n = 0;
    for (var i = 0; i < list.length; i++) n += list[i].length;
    var out = new Uint8Array(n);
    var o = 0;
    for (var j = 0; j < list.length; j++) { out.set(list[j], o); o += list[j].length; }
    return out;
  }

  function u16(n) { return new Uint8Array([(n >> 8) & 255, n & 255]); }
  function mstr(b) { return concat([u16(b.length), b]); }
  function varint(n) {
    var out = [];
    do { var d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; out.push(d); } while (n > 0);
    return new Uint8Array(out);
  }
  function packet(type, flags, body) {
    return concat([new Uint8Array([(type << 4) | flags]), varint(body.length), body]);
  }

  function connPacket(clientId, ka) {
    return packet(1, 0, concat([
      mstr(utf8('MQTT')),
      new Uint8Array([4, 0x02]),        // level 4, clean session
      u16(ka),
      mstr(utf8(clientId))
    ]));
  }
  function subPacket(id, topic) {
    return packet(8, 2, concat([u16(id), mstr(utf8(topic)), new Uint8Array([0])]));
  }
  function unsubPacket(id, topic) {
    return packet(10, 2, concat([u16(id), mstr(utf8(topic))]));
  }
  function pubPacket(topic, payload, retain) {
    return packet(3, retain ? 1 : 0, concat([mstr(utf8(topic)), payload]));
  }

  function parsePackets(buf) {
    var out = [];
    var off = 0;
    while (off < buf.length) {
      var start = off;
      var h = buf[off++];
      var mult = 1;
      var len = 0;
      var b = 0;
      var ok = false;
      do {
        if (off >= buf.length) break;
        b = buf[off++];
        len += (b & 127) * mult;
        mult *= 128;
        ok = true;
      } while (b & 128);
      if (!ok || off + len > buf.length) { off = start; break; }
      out.push({ type: h >> 4, flags: h & 15, body: buf.subarray(off, off + len) });
      off += len;
    }
    return { packets: out, rest: buf.subarray(off) };
  }

  function readStr(body, off) {
    var len = (body[off] << 8) | body[off + 1];
    var s = fromUtf8(body.subarray(off + 2, off + 2 + len));
    return { value: s, next: off + 2 + len };
  }

  function topicMatch(filter, topic) {
    var f = filter.split('/');
    var t = topic.split('/');
    for (var i = 0; i < f.length; i++) {
      if (f[i] === '#') return true;
      if (i >= t.length) return false;
      if (f[i] !== '+' && f[i] !== t[i]) return false;
    }
    return f.length === t.length;
  }

  function parseUrl(url) {
    var m = String(url).match(/^(\w+):\/\/([^/:]+)(?::(\d+))?(\/.*)?$/);
    if (!m) return null;
    return {
      scheme: m[1].toLowerCase(),
      host: m[2],
      port: parseInt(m[3], 10) || (m[1] === 'mqtts' ? 8883 : m[1] === 'wss' ? 443 : 1883),
      path: m[4] || '/mqtt'
    };
  }

  /* ------------------------------------------------------------------ */

  function Client(urls, opts) {
    this.urls = Array.isArray(urls) ? urls.slice() : [urls];
    this.opt = opts || {};
    this.clientId = this.opt.clientId || ('db' + Math.random().toString(16).slice(2, 10));
    this.ka = this.opt.keepalive || 40;
    this.buf = new Uint8Array(0);
    this.subs = [];
    this.sock = null;
    this.connected = false;
    this.stopped = false;
    this.idx = 0;
    this.pid = 1;
    this.retry = 1200;
    this.timers = {};
    this.handlers = { connect: [], message: [], close: [], error: [], log: [] };
  }

  Client.prototype.on = function (evt, fn) {
    if (!this.handlers[evt]) this.handlers[evt] = [];
    this.handlers[evt].push(fn);
    return this;
  };

  Client.prototype._emit = function (evt) {
    var args = Array.prototype.slice.call(arguments, 1);
    var list = this.handlers[evt] || [];
    for (var i = 0; i < list.length; i++) {
      try { list[i].apply(null, args); } catch (e) { /* ignore */ }
    }
  };

  Client.prototype._log = function () {
    this._emit.apply(this, ['log'].concat(Array.prototype.slice.call(arguments)));
  };

  Client.prototype.start = function () {
    this.stopped = false;
    this._open();
    return this;
  };

  Client.prototype._open = function () {
    if (this.stopped) return;
    var self = this;
    var url = this.urls[this.idx % this.urls.length];
    var u = parseUrl(url);
    if (!u) { this._fail('bad url ' + url); return; }

    this._teardown();
    this.buf = new Uint8Array(0);

    var timeout = setTimeout(function () { self._fail('连接超时 ' + url); }, 9000);
    this.timers.conn = timeout;

    var opened = function () {
      clearTimeout(timeout);
      self.retry = 1200;
      self._send(connPacket(self.clientId, self.ka));
    };

    if (u.scheme === 'ws' || u.scheme === 'wss') {
      var ws;
      try {
        ws = new WebSocket(url, ['mqtt']);
      } catch (e) { this._fail(e.message); return; }
      ws.binaryType = 'arraybuffer';
      ws.onopen = opened;
      ws.onmessage = function (ev) { self._feed(new Uint8Array(ev.data)); };
      ws.onclose = function () { self._lost('websocket closed'); };
      ws.onerror = function () { self._lost('websocket error'); };
      this.sock = ws;
      this.kind = 'ws';
      return;
    }

    if (!isNode) { this._fail('浏览器只支持 ws/wss'); return; }

    var net = require('net');
    var sock;
    try {
      if (u.scheme === 'mqtts') {
        var tls = require('tls');
        sock = tls.connect({ host: u.host, port: u.port, servername: u.host });
        sock.once('secureConnect', opened);
      } else {
        sock = net.connect({ host: u.host, port: u.port });
        sock.once('connect', opened);
      }
    } catch (e) { this._fail(e.message); return; }

    sock.setNoDelay(true);
    sock.on('data', function (d) { self._feed(new Uint8Array(d)); });
    sock.on('error', function (e) { self._lost(e.code || e.message); });
    sock.on('close', function () { self._lost('tcp closed'); });
    this.sock = sock;
    this.kind = 'tcp';
  };

  Client.prototype._send = function (bytes) {
    if (!this.sock) return false;
    try {
      if (this.kind === 'ws') {
        if (this.sock.readyState !== 1) return false;
        this.sock.send(bytes);
      } else {
        if (this.sock.destroyed) return false;
        this.sock.write(Buffer.from(bytes));
      }
      return true;
    } catch (e) { return false; }
  };

  Client.prototype._feed = function (bytes) {
    this.buf = concat([this.buf, bytes]);
    var r = parsePackets(this.buf);
    this.buf = r.rest;
    for (var i = 0; i < r.packets.length; i++) this._handle(r.packets[i]);
  };

  Client.prototype._handle = function (p) {
    var self = this;
    if (p.type === 2) {                       // CONNACK
      if (p.body[1] === 0) {
        this.connected = true;
        clearTimeout(this.timers.conn);
        this._log('connected to', this.urls[this.idx % this.urls.length]);
        this.subs.forEach(function (s) { self._doSub(s.topic); });
        this._startPing();
        this._emit('connect');
      } else {
        this._fail('broker refused rc=' + p.body[1]);
      }
      return;
    }
    if (p.type === 3) {                       // PUBLISH
      var qos = (p.flags >> 1) & 3;
      var t = readStr(p.body, 0);
      var off = t.next;
      if (qos > 0) off += 2;
      var payload = p.body.subarray(off);
      this._emit('message', t.value, fromUtf8(payload), payload);
      return;
    }
    if (p.type === 6) {                       // PUBREL (不该出现，但别卡住)
      return;
    }
    if (p.type === 13) return;                // PINGRESP
    if (p.type === 9) {                       // SUBACK
      return;
    }
  };

  Client.prototype._startPing = function () {
    var self = this;
    clearInterval(this.timers.ping);
    this.timers.ping = setInterval(function () {
      if (self.connected) self._send(new Uint8Array([0xc0, 0]));
    }, this.ka * 600);
  };

  Client.prototype._doSub = function (topic) {
    if (!this.connected) return;
    this._send(subPacket(this.pid++, topic));
  };

  Client.prototype.subscribe = function (topic) {
    var hit = null;
    for (var i = 0; i < this.subs.length; i++) if (this.subs[i].topic === topic) hit = this.subs[i];
    if (!hit) { hit = { topic: topic, cb: null }; this.subs.push(hit); }
    this._doSub(topic);
    return this;
  };

  Client.prototype.unsubscribe = function (topic) {
    this.subs = this.subs.filter(function (s) { return s.topic !== topic; });
    if (this.connected) this._send(unsubPacket(this.pid++, topic));
    return this;
  };

  Client.prototype.publish = function (topic, payload, retain) {
    var bytes = typeof payload === 'string' ? utf8(payload) : payload;
    return this._send(pubPacket(topic, bytes, !!retain));
  };

  Client.prototype.publishJSON = function (topic, obj, retain) {
    return this.publish(topic, JSON.stringify(obj), retain);
  };

  Client.prototype._teardown = function () {
    clearInterval(this.timers.ping);
    clearTimeout(this.timers.conn);
    var s = this.sock;
    this.sock = null;
    this.connected = false;
    if (!s) return;
    try {
      if (this.kind === 'ws') { s.onclose = null; s.onerror = null; s.close(); }
      else { s.removeAllListeners && s.removeAllListeners(); s.destroy(); }
    } catch (e) { /* ignore */ }
  };

  Client.prototype._lost = function (why) {
    if (!this.connected && !this.sock) return;
    var was = this.connected;
    this._teardown();
    if (was) { this._log('disconnected', why); this._emit('close', why); }
    this._retryLater();
  };

  Client.prototype._fail = function (why) {
    this._teardown();
    this.idx++;
    this._log('connect failed', why);
    this._emit('error', why);
    this._retryLater();
  };

  Client.prototype._retryLater = function () {
    if (this.stopped) return;
    var self = this;
    clearTimeout(this.timers.retry);
    var d = this.retry;
    this.retry = Math.min(15000, Math.round(this.retry * 1.7));
    this.timers.retry = setTimeout(function () { self._open(); }, d);
  };

  Client.prototype.stop = function () {
    this.stopped = true;
    clearTimeout(this.timers.retry);
    this._teardown();
  };

  return {
    Client: Client,
    topicMatch: topicMatch,
    encode: { packet: packet, connPacket: connPacket, subPacket: subPacket, pubPacket: pubPacket },
    decode: parsePackets
  };
});
