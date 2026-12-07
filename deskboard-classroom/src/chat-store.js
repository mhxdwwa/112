'use strict';

/* ==========================================================================
   DeskBoard · 留言（学生 ↔ 班主任）本地存储层

   为什么存在教室机而不是云上：
     · 后端 /api/xq/config 有服务端白名单（只允许座位表/课表/值日等），
       写不了新键；换成新建云表又得动服务端和权限，风险大。
     · 教室机本来就是这台教室的「数据源」：班主任打开班级桌面管理来取，
       跟课表/值日走的是同一条路，不依赖第三方存储。
   结果：教室机开着 → 留言就一直在；班主任没在线也不丢，下次连上照样能取到。

   文件：<userData>/chat-<8位连接码>.json
   ========================================================================== */

const fs = require('fs');
const path = require('path');

const MAX_MESSAGES = 80;                 // 最多留 80 条
const MAX_TOTAL_BYTES = 8 * 1024 * 1024; // 语音占空间，总量封顶 8MB
const MAX_AUDIO_CHARS = 400 * 1024;      // 单条语音 dataURL 上限 ≈ 300KB 音频

function sanitize(msg) {
  if (!msg || typeof msg !== 'object') return null;
  const out = {
    id: String(msg.id || '').slice(0, 48),
    from: msg.from === 'teacher' ? 'teacher' : 'student',
    kind: msg.kind === 'voice' ? 'voice' : 'text',
    ts: Number(msg.ts) || Date.now(),
    read: !!msg.read,
    sender: String(msg.sender || '').slice(0, 20),        // 学生姓名（学生端自己填）
    teacherName: String(msg.teacherName || '').slice(0, 20), // 回复的老师（老师端带过来）
  };
  if (!out.id) return null;
  if (out.kind === 'text') {
    out.text = String(msg.text || '').slice(0, 500);
    if (!out.text) return null;
  } else {
    out.audio = typeof msg.audio === 'string' ? msg.audio.slice(0, MAX_AUDIO_CHARS) : '';
    out.dur = Math.max(0, Math.min(120, Math.round(Number(msg.dur) || 0)));
    if (!out.audio) return null;
  }
  return out;
}

function createChatStore(opts) {
  const o = opts || {};
  const dir = o.dir;
  const code = String(o.code || '0');
  const log = o.log || function () {};
  const file = path.join(dir, 'chat-' + code + '.json');

  let messages = [];

  function bytes(m) {
    try { return JSON.stringify(m).length; } catch (e) { return 0; }
  }

  function trim() {
    while (messages.length > MAX_MESSAGES) messages.shift();
    let total = 0;
    for (let i = messages.length - 1; i >= 0; i--) {
      total += bytes(messages[i]);
      if (total > MAX_TOTAL_BYTES) { messages.splice(0, i + 1); break; }
    }
  }

  function load() {
    try {
      const raw = fs.readFileSync(file, 'utf8');
      const d = JSON.parse(raw);
      const list = Array.isArray(d && d.messages) ? d.messages : [];
      messages = list.map(sanitize).filter(Boolean);
      trim();
      log('chat loaded', messages.length);
    } catch (e) {
      messages = [];
    }
    return messages;
  }

  function save() {
    try {
      trim();
      const tmp = file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ code, messages, updatedAt: Date.now() }), 'utf8');
      fs.renameSync(tmp, file);
      return true;
    } catch (e) {
      log('chat save failed', e.message);
      return false;
    }
  }

  function list() {
    return messages.slice();
  }

  function append(msg) {
    const m = sanitize(msg);
    if (!m) return null;
    /* 同一个 id 重复投递（补发/重连回放）只留一条 */
    if (messages.some((x) => x.id === m.id)) return m;
    messages.push(m);
    save();
    return m;
  }

  /* 班主任打开面板时，把他没看过的（学生发的）标为已读 */
  function markRead(who) {
    const target = who === 'student' ? 'teacher' : 'student';
    let n = 0;
    messages.forEach((m) => {
      if (m.from === target && !m.read) { m.read = true; n++; }
    });
    if (n) save();
    return n;
  }

  function unread(who) {
    const target = who === 'student' ? 'teacher' : 'student';
    return messages.filter((m) => m.from === target && !m.read).length;
  }

  function clear() {
    messages = [];
    save();
    return true;
  }

  /* 换连接码时要用新文件 */
  function reset(newCode) {
    return createChatStore({ dir, code: newCode, log });
  }

  return { file, load, save, list, append, markRead, unread, clear, reset, get code() { return code; } };
}

module.exports = { createChatStore, MAX_MESSAGES, MAX_TOTAL_BYTES };
