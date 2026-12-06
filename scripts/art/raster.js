// scripts/art/raster.js: a tiny pixel canvas, shape helpers and a PNG writer (no dependencies).
'use strict';
const zlib = require('zlib');

const hex = (h) => { h = String(h).replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length > 6 ? parseInt(h.slice(6, 8), 16) : 255]; };

class Img {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (!c || !this.inside(x, y)) return; this.d.set(typeof c === 'string' ? hex(c) : c, (y * this.w + x) * 4); }
  clear(x, y) { if (this.inside(x, y)) this.d.fill(0, (y * this.w + x) * 4, (y * this.w + x) * 4 + 4); }
  get(x, y) { if (!this.inside(x, y)) return null; const i = (y * this.w + x) * 4; return this.d[i + 3] ? [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]] : null; }
  /** Draw another image on top (opaque pixels only), optionally scaled up by an integer. */
  draw(src, ox, oy, scale = 1) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const c = src.get(x, y); if (!c) continue;
      for (let j = 0; j < scale; j++) for (let i = 0; i < scale; i++) this.set(ox + x * scale + i, oy + y * scale + j, c);
    }
  }
}

// 4x4 ordered dither: pixel-art friendly fades (a dissolve instead of a smooth gradient)
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const dither = (x, y) => (BAYER[((y % 4) + 4) % 4][((x % 4) + 4) % 4] + 0.5) / 16;

// shapes: (x, y) => boolean, sampled at pixel centres
const circ = (cx, cy, r) => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const ell = (cx, cy, rx, ry, rot = 0) => (x, y) => {
  const c = Math.cos(rot), s = Math.sin(rot), dx = x - cx, dy = y - cy, u = dx * c + dy * s, v = -dx * s + dy * c;
  return (u * u) / (rx * rx) + (v * v) / (ry * ry) <= 1;
};
const poly = (pts) => (x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const seg = (x1, y1, x2, y2, w) => (x, y) => {
  const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
  const px = x1 + t * dx - x, py = y1 + t * dy - y; return px * px + py * py <= (w / 2) ** 2;
};
const rect = (x1, y1, x2, y2) => (x, y) => x >= x1 && x < x2 && y >= y1 && y < y2;
const or = (...f) => (x, y) => f.some((g) => g(x, y));
const and = (...f) => (x, y) => f.every((g) => g(x, y));
const minus = (a, ...b) => (x, y) => a(x, y) && !b.some((g) => g(x, y));
const star = (cx, cy, R, r, n = 5, rot = -Math.PI / 2) => poly(Array.from({ length: n * 2 }, (_, i) => {
  const a = rot + (i * Math.PI) / n, rr = i % 2 ? r : R; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
}));

/**
 * A 16x16 sprite from shape layers. Each layer: { mask, base, hi, sh, flat }.
 * Lighting comes from the top-left: a pixel on a top/left edge of its layer gets `hi`, bottom/right gets `sh`.
 * Then a 1px outline is drawn around the whole silhouette, and `after(img)` can add details on top.
 */
function shaded({ w = 16, h = 16, layers, outline, after }) {
  const img = new Img(w, h), sil = new Uint8Array(w * h);
  for (const L of layers) {
    const m = (x, y) => x >= 0 && y >= 0 && x < w && y < h && L.mask(x + 0.5, y + 0.5);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!m(x, y)) continue;
      let c = typeof L.base === 'function' ? L.base(x, y) : L.base;
      if (!L.flat) {
        const lit = !m(x, y - 1) || !m(x - 1, y), dark = !m(x, y + 1) || !m(x + 1, y);
        if (lit && !dark && L.hi) c = L.hi; else if (dark && !lit && L.sh) c = L.sh;
      }
      img.set(x, y, c);
      if (!L.noOutline) sil[y * w + x] = 1;
    }
  }
  if (outline) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (sil[y * w + x]) continue;
      const n = (i, j) => i >= 0 && j >= 0 && i < w && j < h && sil[j * w + i];
      if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1)) img.set(x, y, outline);
    }
  }
  if (after) after(img);
  return img;
}

/** A sprite from a character grid: rows of 16 chars, '.' = transparent, other chars index `pal`. */
function grid(rows, pal) {
  const img = new Img(rows[0].length, rows.length);
  rows.forEach((row, y) => {
    if (row.length !== img.w) throw new Error(`row ${y} is ${row.length} wide, expected ${img.w}: "${row}"`);
    [...row].forEach((ch, x) => { if (ch !== '.') { if (!pal[ch]) throw new Error(`no colour for "${ch}"`); img.set(x, y, pal[ch]); } });
  });
  return img;
}

/** Recolour an image: map of old hex -> new hex. */
function recolour(src, map) {
  const out = new Img(src.w, src.h), m = Object.fromEntries(Object.entries(map).map(([a, b]) => [hex(a).slice(0, 3).join(), b]));
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const c = src.get(x, y); if (c) out.set(x, y, m[c.slice(0, 3).join()] || c); }
  return out;
}

// ---- PNG ----
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = (buf) => { let c = -1; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(img) {
  const { w, h, d } = img, raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(d.buffer, d.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** Seeded random numbers, so every build produces the same art. */
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

module.exports = { Img, hex, dither, circ, ell, poly, seg, rect, or, and, minus, star, shaded, grid, recolour, png, rng };
