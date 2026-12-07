'use strict';

/* ==========================================================================
   DeskBoard · 极简 WebSocket 客户端（仅 wss，RFC6455 子集）

   为什么自己写：Electron 31 的主进程是 Node 20，没有全局 WebSocket；
   而教室机要连的是 https/443 上的 wss（学校网络只放行 443），
   不能再走 1883/8884 这些端口。只有文本帧 + ping/pong + close，
   够用、零依赖，和项目里 mqtt-lite 的做法一致。
   ========================================================================== */

const tls = require('tls');
const crypto = require('crypto');
const { URL } = require('url');
const { EventEmitter } = require('events');

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

class WSClient extends EventEmitter {
  constructor(url, opts) {
    super();
    this.url = url;
    this.opts = opts || {};
    this.socket = null;
    this.open = false;
    this.closed = false;
    this.buf = Buffer.alloc(0);
    this.handshaken = false;
    this.frag = null;          // 分片累积
    this.fragOp = 0;
    this.pingTimer = null;
  }

  connect() {
    let u;
    try { u = new URL(this.url); } catch (e) { this._fail('bad url'); return; }
    const host = u.hostname;
    const port = parseInt(u.port, 10) || 443;
    const path = (u.pathname || '/') + (u.search || '');
    const key = crypto.randomBytes(16).toString('base64');
    const self = this;

    this.socket = tls.connect({ host, port, servername: host, rejectUnauthorized: this.opts.rejectUnauthorized !== false }, () => {
      const req = [
        'GET ' + path + ' HTTP/1.1',
        'Host: ' + host + (port === 443 ? '' : ':' + port),
        'Upgrade: websocket',
        'Connection: Upgrade',
        'Sec-WebSocket-Key: ' + key,
        'Sec-WebSocket-Version: 13',
        'User-Agent: DeskBoard/1.2'
      ];
      const extra = self.opts.headers || {};
      Object.keys(extra).forEach((k) => req.push(k + ': ' + extra[k]));
      self.socket.write(req.join('\r\n') + '\r\n\r\n');
    });

    this.socket.setNoDelay(true);
    this.socket.setTimeout(0);

    this.socket.on('data', (chunk) => self._onData(chunk));
    this.socket.on('error', (e) => self._fail(e.message || 'socket error'));
    this.socket.on('close', () => { if (this.open) this._closed('socket closed'); });
    this.socket.on('timeout', () => { /* 不主动断，交给 ping */ });
  }

  _onData(chunk) {
    this.buf = Buffer.concat([this.buf, chunk]);
    if (!this.handshaken) {
      const idx = this.buf.indexOf('\r\n\r\n');
      if (idx < 0) return;
      const head = this.buf.slice(0, idx).toString('latin1');
      this.buf = this.buf.slice(idx + 4);
      if (!/^HTTP\/1\.1 101/i.test(head)) {
        this._fail('handshake failed: ' + head.split('\r\n')[0]);
        return;
      }
      this.handshaken = true;
      this.open = true;
      this.emit('open');
      this._startPing();
    }
    while (true) {
      const f = this._readFrame();
      if (!f) break;
      this._handleFrame(f);
      if (this.closed) break;
    }
  }

  _readFrame() {
    const b = this.buf;
    if (b.length < 2) return null;
    const fin = (b[0] & 0x80) !== 0;
    const opcode = b[0] & 0x0f;
    const masked = (b[1] & 0x80) !== 0;
    let len = b[1] & 0x7f;
    let off = 2;
    if (len === 126) {
      if (b.length < 4) return null;
      len = b.readUInt16BE(2); off = 4;
    } else if (len === 127) {
      if (b.length < 10) return null;
      const hi = b.readUInt32BE(2), lo = b.readUInt32BE(6);
      len = hi * 4294967296 + lo; off = 10;
    }
    let mask = null;
    if (masked) {
      if (b.length < off + 4) return null;
      mask = b.slice(off, off + 4); off += 4;
    }
    if (b.length < off + len) return null;
    const payload = Buffer.from(b.slice(off, off + len));
    if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
    this.buf = b.slice(off + len);
    return { fin, opcode, payload };
  }

  _handleFrame(f) {
    if (f.opcode === 0x8) { this.close(); return; }
    if (f.opcode === 0x9) { this._sendFrame(0xA, f.payload); return; }   // ping → pong
    if (f.opcode === 0xA) return;                                        // pong
    if (f.opcode === 0x1 || f.opcode === 0x2) {
      if (!f.fin) { this.frag = f.payload; this.fragOp = f.opcode; return; }
      this._emitMsg(f.payload);
      return;
    }
    if (f.opcode === 0x0 && this.frag) {
      this.frag = Buffer.concat([this.frag, f.payload]);
      if (f.fin) { this._emitMsg(this.frag); this.frag = null; }
    }
  }

  _emitMsg(buf) {
    let txt;
    try { txt = buf.toString('utf8'); } catch (e) { return; }
    this.emit('message', txt);
  }

  _startPing() {
    this.pingTimer = setInterval(() => {
      if (!this.open) return;
      try { this._sendFrame(0x9, Buffer.from('p')); } catch (e) { /* ignore */ }
    }, 25000);
    if (this.pingTimer.unref) this.pingTimer.unref();
  }

  _sendFrame(opcode, payload) {
    if (!this.socket || this.socket.destroyed) return;
    const data = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload), 'utf8');
    const len = data.length;
    let head;
    if (len < 126) {
      head = Buffer.from([0x80 | opcode, 0x80 | len]);
    } else if (len < 65536) {
      head = Buffer.alloc(4);
      head[0] = 0x80 | opcode; head[1] = 0x80 | 126; head.writeUInt16BE(len, 2);
    } else {
      head = Buffer.alloc(10);
      head[0] = 0x80 | opcode; head[1] = 0x80 | 127;
      head.writeUInt32BE(Math.floor(len / 4294967296), 2);
      head.writeUInt32BE(len % 4294967296, 6);
    }
    const mask = crypto.randomBytes(4);
    const masked = Buffer.alloc(len);
    for (let i = 0; i < len; i++) masked[i] = data[i] ^ mask[i & 3];
    this.socket.write(Buffer.concat([head, mask, masked]));
  }

  send(text) { if (this.open) this._sendFrame(0x1, text); }

  _fail(why) {
    if (this.closed) return;
    this.closed = true;
    this.open = false;
    clearInterval(this.pingTimer);
    try { this.socket && this.socket.destroy(); } catch (e) { /* ignore */ }
    this.emit('error', why);
    this.emit('close', why);
  }

  _closed(why) {
    this.closed = true;
    this.open = false;
    clearInterval(this.pingTimer);
    try { this.socket && this.socket.destroy(); } catch (e) { /* ignore */ }
    this.emit('close', why);
  }

  close() {
    if (this.closed) return;
    try { this._sendFrame(0x8, Buffer.from([0x03, 0xe8])); } catch (e) { /* ignore */ }
    this._closed('client close');
  }
}

function connect(url, opts) { const c = new WSClient(url, opts); c.connect(); return c; }

module.exports = { connect, WSClient };
