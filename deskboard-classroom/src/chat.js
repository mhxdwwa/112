'use strict';

/* DeskBoard · 学生给班主任留言窗口（渲染进程） */

const $ = (id) => document.getElementById(id);
const listEl = $('list');
const emptyEl = $('empty');
const textEl = $('text');
const btnSend = $('btnSend');
const btnMic = $('btnMic');
const tipEl = $('tip');

let messages = [];
let info = { className: '本班', code: '', connected: false };
let audioEl = null;
let playingId = '';
let playingBtn = null;
let mediaRecorder = null;
let recChunks = [];
let recTimer = null;
let recStartAt = 0;
let recStream = null;
let recCancelled = false;
const MAX_REC_MS = 30000;

const pad2 = (n) => String(n).padStart(2, '0');

/* 学生名字：填一次记住，之后每条留言都带上，班主任才知道是谁 */
const NAME_KEY = 'xq_chat_name';
function myName() { try { return String(localStorage.getItem(NAME_KEY) || '').trim(); } catch (e) { return ''; } }
function setMyName(v) { try { localStorage.setItem(NAME_KEY, String(v || '').trim()); } catch (e) { /* ignore */ } }

function fmtTime(ts) {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}
function dayKey(ts) {
  const d = new Date(ts);
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function dayLabel(ts) {
  const d = new Date(ts);
  const now = new Date();
  const k = dayKey(ts);
  if (k === dayKey(now.getTime())) return '今天';
  const y = new Date(now.getTime() - 86400000);
  if (k === dayKey(y.getTime())) return '昨天';
  return (d.getMonth() + 1) + '月' + d.getDate() + '日';
}
function fmtDur(sec) {
  const s = Math.max(1, Math.round(Number(sec) || 0));
  return s + '″';
}

function setTip(t, isErr) {
  tipEl.textContent = t || '';
  tipEl.className = 'tip' + (isErr ? ' err' : '');
}

function makeBars(dur) {
  const n = Math.max(6, Math.min(18, Math.round(Number(dur) || 3) * 2));
  const frag = document.createDocumentFragment();
  for (let i = 0; i < n; i++) {
    const b = document.createElement('i');
    const h = 4 + Math.round(Math.abs(Math.sin(i * 1.7)) * 12);
    b.style.height = h + 'px';
    frag.appendChild(b);
  }
  return frag;
}

function render() {
  listEl.textContent = '';
  if (!messages.length) {
    emptyEl.style.display = 'grid';
    listEl.style.display = 'none';
    return;
  }
  emptyEl.style.display = 'none';
  listEl.style.display = 'flex';

  let lastDay = '';
  messages.forEach((m) => {
    const k = dayKey(m.ts);
    if (k !== lastDay) {
      lastDay = k;
      const day = document.createElement('div');
      day.className = 'day';
      day.textContent = dayLabel(m.ts);
      listEl.appendChild(day);
    }

    const row = document.createElement('div');
    row.className = 'row' + (m.from === 'student' ? ' me' : '');

    const ava = document.createElement('div');
    ava.className = 'ava';
    ava.textContent = m.from === 'student' ? '我' : '师';
    row.appendChild(ava);

    const bubble = document.createElement('div');
    bubble.className = 'bubble';

    if (m.kind === 'voice') {
      const wrap = document.createElement('div');
      wrap.className = 'voice';

      const play = document.createElement('button');
      play.className = 'play';
      play.textContent = playingId === m.id ? '❚❚' : '▶';
      play.addEventListener('click', () => togglePlay(m, play));

      const bars = document.createElement('span');
      bars.className = 'bars';
      bars.appendChild(makeBars(m.dur));

      const dur = document.createElement('span');
      dur.className = 'dur';
      dur.textContent = fmtDur(m.dur);

      wrap.appendChild(play);
      wrap.appendChild(bars);
      wrap.appendChild(dur);
      bubble.appendChild(wrap);
    } else {
      bubble.appendChild(document.createTextNode(m.text));
    }

    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = (m.from === 'teacher' && m.teacherName ? (m.teacherName + '老师 · ') : '') + fmtTime(m.ts);
    if (m.from === 'student' && m.read) {
      const ok = document.createElement('span');
      ok.className = 'ok';
      ok.textContent = '已读';
      meta.appendChild(ok);
    }
    bubble.appendChild(meta);
    row.appendChild(bubble);
    listEl.appendChild(row);
  });

  listEl.scrollTop = listEl.scrollHeight;
}

function stopAudio() {
  if (audioEl) {
    try { audioEl.pause(); } catch (e) { /* ignore */ }
    audioEl = null;
  }
  if (playingBtn) playingBtn.textContent = '▶';
  playingBtn = null;
  playingId = '';
}

function togglePlay(m, btn) {
  if (playingId === m.id) { stopAudio(); render(); return; }

  stopAudio();
  audioEl = new Audio(m.audio);
  playingId = m.id;
  playingBtn = btn;
  btn.textContent = '❚❚';
  audioEl.onended = () => { stopAudio(); render(); };
  audioEl.onerror = () => { stopAudio(); setTip('这段语音播放失败，可能文件已损坏', true); render(); };
  audioEl.play().catch(() => {
    stopAudio();
    setTip('无法播放语音，检查一下教室电脑的音响', true);
    render();
  });
}

/* ---------------- 发送 ---------------- */

async function send(msg) {
  try {
    msg.sender = myName();
    const r = await window.chat.send(msg);
    if (!r || !r.ok) throw new Error((r && r.err) || '发送失败');
    return r.msg;
  } catch (e) {
    setTip('留言没发出去：' + (e.message || e), true);
    return null;
  }
}

async function sendText() {
  const text = textEl.value.trim();
  if (!text) return;
  btnSend.disabled = true;
  const msg = await send({ kind: 'text', text });
  if (msg) {
    textEl.value = '';
    autosize();
    setTip(info.connected ? '' : '网络暂时不通，留言已存在本机，恢复后自动送达');
  }
  btnSend.disabled = !textEl.value.trim();
  await refresh();
  textEl.focus();
}

async function sendVoice(dataUrl, dur) {
  const msg = await send({ kind: 'voice', audio: dataUrl, dur });
  setTip(msg ? '' : '语音没发出去，再试一次');
  await refresh();
}

/* ---------------- 录音 ---------------- */

function pickMime() {
  const cands = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
  for (const t of cands) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) return t;
  }
  return '';
}

async function startRec() {
  if (mediaRecorder) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setTip('这台电脑没有可用的麦克风', true);
    return;
  }
  try {
    recStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (e) {
    setTip('用不了麦克风：请允许麦克风权限，或检查是否插了耳麦', true);
    return;
  }

  const mime = pickMime();
  try {
    mediaRecorder = new MediaRecorder(recStream, mime ? { mimeType: mime, audioBitsPerSecond: 20000 } : undefined);
  } catch (e) {
    setTip('这台电脑不支持录音', true);
    stopStream();
    return;
  }

  recChunks = [];
  recCancelled = false;
  mediaRecorder.ondataavailable = (ev) => { if (ev.data && ev.data.size) recChunks.push(ev.data); };
  mediaRecorder.onstop = onRecStop;
  mediaRecorder.start();
  recStartAt = Date.now();
  btnMic.classList.add('on');
  $('rec').classList.add('show');
  $('recTime').textContent = '00:00';
  setTip('正在录音…');

  recTimer = setInterval(() => {
    const sec = Math.floor((Date.now() - recStartAt) / 1000);
    $('recTime').textContent = '00:' + pad2(Math.min(99, sec));
    if (Date.now() - recStartAt >= MAX_REC_MS) stopRec(false);
  }, 200);
}

function stopStream() {
  if (recStream) {
    recStream.getTracks().forEach((t) => { try { t.stop(); } catch (e) { /* ignore */ } });
    recStream = null;
  }
}

function stopRec(cancel) {
  if (!mediaRecorder) return;
  recCancelled = !!cancel;
  clearInterval(recTimer);
  recTimer = null;
  $('rec').classList.remove('show');
  btnMic.classList.remove('on');
  try { mediaRecorder.stop(); } catch (e) { /* ignore */ }
}

function onRecStop() {
  const dur = Math.max(1, Math.round((Date.now() - recStartAt) / 1000));
  const chunks = recChunks.slice();
  recChunks = [];
  mediaRecorder = null;
  stopStream();

  if (recCancelled || !chunks.length) { setTip(''); return; }

  const blob = new Blob(chunks, { type: chunks[0].type || 'audio/webm' });
  if (blob.size > 320 * 1024) { setTip('这段太长/太大，说不完可以分两条发', true); return; }

  const reader = new FileReader();
  reader.onload = () => sendVoice(String(reader.result), dur);
  reader.onerror = () => setTip('语音转换失败，再录一次试试', true);
  reader.readAsDataURL(blob);
}

/* ---------------- 输入框 ---------------- */

function autosize() {
  textEl.style.height = 'auto';
  textEl.style.height = Math.min(110, textEl.scrollHeight) + 'px';
  textEl.style.overflowY = textEl.scrollHeight > 111 ? 'auto' : 'hidden';
  btnSend.disabled = !textEl.value.trim();
}

textEl.addEventListener('input', autosize);
textEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendText();
  }
});
btnSend.addEventListener('click', sendText);

btnMic.addEventListener('click', () => {
  if (mediaRecorder) stopRec(false);
  else startRec();
});
$('recDone').addEventListener('click', () => stopRec(false));
$('recCancel').addEventListener('click', () => stopRec(true));

$('btnClose').addEventListener('click', () => window.chat.close());

$('btnDel').addEventListener('click', async () => {
  if (!messages.length) { setTip('现在还没有聊天记录'); return; }
  if (!confirm('删除后，你和班主任两边的聊天记录都会被清空，且无法恢复。确定删除吗？')) return;
  const r = await window.chat.clear();
  if (r && r.ok) {
    messages = [];
    stopAudio();
    render();
    setTip('聊天记录已清空（老师那边也一起清空了）');
  } else {
    setTip('删除失败：' + ((r && r.err) || '未知原因'), true);
  }
});

async function refresh() {
  try {
    const data = await window.chat.list();
    if (data) {
      messages = data.messages || [];
      if (data.info) {
        info = data.info;
        $('who').textContent = info.className || '本班';
        if (info.className) $('who').title = info.className + '（连接码 ' + info.code + '）';
      }
    }
  } catch (e) { /* ignore */ }
  render();
}

/* 主进程推来的更新（班主任回话 / 删除） */
window.chat.onUpdate((data) => {
  if (!data) return;
  if (data.messages) messages = data.messages;
  render();
  if (data.reason === 'clear') setTip('班主任清空了聊天记录');
  else if (data.reason === 'teacher') { setTip('班主任回复了你'); window.chat.read(); }
});

(async function init() {
  await refresh();
  /* 打开窗口就算看过了，清掉托盘上的「N 条新回复」 */
  if (messages.some((m) => m.from === 'teacher' && !m.read)) {
    try { await window.chat.read(); } catch (e) { /* ignore */ }
  }
  if (!info.connected) setTip('当前网络没连上，留言仍会保存，联网后自动送达');
  const nameEl = document.getElementById('myName');
  if (nameEl) {
    nameEl.value = myName();
    nameEl.addEventListener('input', () => setMyName(nameEl.value));
  }
  textEl.focus();
  autosize();
})();
