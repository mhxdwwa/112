'use strict';

/* ==========================================================================
   DeskBoard · 托盘图标角标

   有未读留言时，在托盘图标右上角画一个红色「!」圆点。
   Electron 没有绘图 API，这里自己解 PNG → 画 → 再编码回 PNG，
   （不引第三方依赖，也不改打包体积）
   ========================================================================== */

const fs = require('fs');
const zlib = require('zlib');
const { nativeImage } = require('electron');

/* ---------- PNG 解码（仅支持 8bit RGBA / RGB，非隔行） ---------- */
function decodePng(buf) {
  if (buf.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('not png');
  let off = 8;
  let w = 0, h = 0, depth = 0, ctype = 0, interlace = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.slice(off + 4, off + 8).toString('ascii');
    const data = buf.slice(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      depth = data[8]; ctype = data[9]; interlace = data[12];
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (depth !== 8 || interlace !== 0 || (ctype !== 6 && ctype !== 2)) {
    throw new Error('unsupported png: depth=' + depth + ' ctype=' + ctype);
  }

  const bpp = ctype === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(w * h * 4);
  let prev = Buffer.alloc(stride);

  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.slice(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
    const cur = Buffer.alloc(stride);

    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
      }
      cur[x] = v & 0xff;
    }

    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      out[o] = cur[x * bpp];
      out[o + 1] = cur[x * bpp + 1];
      out[o + 2] = cur[x * bpp + 2];
      out[o + 3] = bpp === 4 ? cur[x * bpp + 3] : 255;
    }
    prev = cur;
  }
  return { w, h, data: out };
}

/* ---------- PNG 编码（RGBA8，filter 0） ---------- */
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

/* ---------- 画角标 ---------- */
function blend(px, i, r, g, b, a) {
  const ia = 1 - a;
  px[i] = Math.round(r * a + px[i] * ia);
  px[i + 1] = Math.round(g * a + px[i + 1] * ia);
  px[i + 2] = Math.round(b * a + px[i + 2] * ia);
  px[i + 3] = Math.round(Math.min(255, (a + px[i + 3] / 255 * ia) * 255));
}

/* 在右上角画一个红底白框的「!」 */
function drawBadge(img) {
  const { w, h, data } = img;
  const R = Math.round(w * 0.235);             // 红点半径（缩一圈，别盖住图标主体）
  const cx = w - R - Math.round(w * 0.015);
  const cy = R + Math.round(w * 0.015);
  const ring = Math.max(2, Math.round(w * 0.026)); // 白边
  const SS = 4;                                 // 超采样，边缘更顺

  const inCircle = (x, y, cxx, cyy, rr) => {
    const dx = x - cxx, dy = y - cyy;
    return dx * dx + dy * dy <= rr * rr;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let covered = 0, ringCov = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS;
          const py = y + (sy + 0.5) / SS;
          if (inCircle(px, py, cx, cy, R + ring)) {
            ringCov++;
            if (inCircle(px, py, cx, cy, R)) covered++;
          }
        }
      }
      const total = SS * SS;
      if (!ringCov) continue;

      const i = (y * w + x) * 4;
      if (ringCov < total) {
        /* 外圈过渡：先按覆盖率混白边 */
        blend(data, i, 255, 255, 255, (ringCov / total) * 0.95);
      }
      if (covered) blend(data, i, 229, 72, 77, covered / total);
    }
  }

  /* 中间的白色「!」：竖条 + 圆点 */
  const barW = Math.max(2, Math.round(R * 0.34));
  const barH = Math.round(R * 1.02);
  const barTop = cy - Math.round(R * 0.52);
  const dotR = barW * 0.62;
  const dotCy = barTop + barH + dotR + Math.round(R * 0.16);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let cov = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS;
          const py = y + (sy + 0.5) / SS;
          const inBar = Math.abs(px - cx) <= barW / 2 && py >= barTop && py <= barTop + barH;
          const dx = px - cx, dy = py - dotCy;
          const inDot = dx * dx + dy * dy <= dotR * dotR;
          if (inBar || inDot) cov++;
        }
      }
      if (!cov) continue;
      const i = (y * w + x) * 4;
      blend(data, i, 255, 255, 255, cov / (SS * SS));
    }
  }
  return img;
}

let cache = {};

/**
 * 带角标的托盘图标（按资源路径 + 是否角标缓存）
 * @param {string} pngPath 原图（PNG，8bit RGBA）
 */
function badgedTrayImage(pngPath) {
  const key = pngPath;
  if (cache[key]) return cache[key];
  try {
    const src = decodePng(fs.readFileSync(pngPath));
    drawBadge(src);
    const buf = encodePng(src.w, src.h, src.data);
    const img = nativeImage.createFromBuffer(buf);
    if (img.isEmpty()) return null;
    cache[key] = img;
    return img;
  } catch (e) {
    return null;
  }
}

module.exports = { badgedTrayImage, decodePng, encodePng, drawBadge };
