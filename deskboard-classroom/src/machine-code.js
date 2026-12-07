'use strict';

/* ==========================================================================
   DeskBoard · 教室连接码

   同一台电脑上这个码永远相同：
     指纹 = 计算机名 + 系统盘卷序列号
     HMAC-SHA256(指纹, 盐) → 取 4 字节 → mod 1e8 → 8 位数字

   只跟硬件/系统有关，跟 IP、时间、随机数、配置文件都无关。
   1 亿种组合，30 间教室碰撞概率约 0.0004%。
   ========================================================================== */

const os = require('os');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const SALT = 'DeskBoard::classroom::v3::8f1d4c';
const LEN = 8;

function volumeSerial() {
  try {
    const drive = process.env.SystemDrive || 'C:';
    const r = spawnSync('cmd', ['/c', 'vol', drive], {
      windowsHide: true,
      encoding: 'buffer',
      timeout: 4000
    });
    const s = r && r.stdout ? r.stdout.toString('latin1') : '';
    const m = s.match(/[0-9A-F]{4}-[0-9A-F]{4}/i);
    if (m) return m[0].toUpperCase();
  } catch (e) { /* ignore */ }
  return '';
}

function fingerprint() {
  const host = String(os.hostname() || '').toUpperCase().trim();
  const vol = volumeSerial();
  return { host, vol, fp: host + '|' + vol };
}

function derive(fp) {
  const h = crypto.createHmac('sha256', SALT).update(fp, 'utf8').digest();
  const n = h.readUInt32BE(0) % 100000000;
  return String(n).padStart(LEN, '0');
}

// 允许 4821-7390 / 4821 7390 / 48217390 都能归一
function normalizeCode(input) {
  const s = String(input || '').replace(/[^0-9]/g, '');
  if (s.length !== LEN) return '';
  return s;
}

/**
 * 计算本机连接码。
 * @param {Object} opt
 * @param {string} opt.locked 配置里已锁定的码（存在就用它，硬件变了也不变）
 * @param {string} opt.custom 用户手写的自定义码（优先级最高）
 */
function machineCode(opt) {
  const o = opt || {};
  const custom = normalizeCode(o.custom);
  if (custom) return { code: custom, source: 'custom', parts: null };

  const locked = normalizeCode(o.locked);
  if (locked) return { code: locked, source: 'locked', parts: null };

  const f = fingerprint();
  let fp = f.fp;
  if (!f.vol) fp = f.fp + '|' + (process.env.COMPUTERNAME || '') + '|' + (process.env.USERNAME || '');
  return {
    code: derive(fp),
    source: 'hardware',
    parts: { host: f.host, vol: f.vol }
  };
}

module.exports = { machineCode, normalizeCode, fingerprint, derive, volumeSerial, LEN };
