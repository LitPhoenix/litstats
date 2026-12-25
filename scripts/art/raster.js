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

/** A left-right symmetric sprite: give the left half, the right half is its mirror. `rim` swaps a colour for its shade
 *  where the right half meets the outline, so the light still comes from the left. */
function mirror(rows, pal, rim = {}) {
  return grid(rows.map((r) => {
    const R = [...r].reverse();
    return r + R.map((ch, i) => (rim[ch] && (R[i + 1] === 'k' || R[i + 1] === undefined) ? rim[ch] : ch)).join('');
  }), pal);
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

/** Read a PNG back (8-bit RGB, RGBA or palette, not interlaced): for the badges that were drawn by hand. */
function readPng(buf) {
  let p = 8, w = 0, h = 0, ch = 4, pal = null, clear = []; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4); ch = { 2: 3, 3: 1, 6: 4 }[data[9]];
      if (data[8] !== 8 || !ch || data[12]) throw new Error('only plain 8-bit RGB, RGBA or palette PNGs can be read');
    } else if (type === 'PLTE') pal = data; else if (type === 'tRNS') clear = data; else if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), row = w * ch, px = Buffer.alloc(row * h), img = new Img(w, h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)];
    for (let i = 0; i < row; i++) {
      const a = i >= ch ? px[y * row + i - ch] : 0, b = y ? px[(y - 1) * row + i] : 0, c = y && i >= ch ? px[(y - 1) * row + i - ch] : 0;
      const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c);
      const add = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
      px[y * row + i] = raw[y * (row + 1) + 1 + i] + add;
    }
    for (let x = 0; x < w; x++) { const o = y * row + x * ch, n = px[o]; img.set(x, y, pal ? [pal[n * 3], pal[n * 3 + 1], pal[n * 3 + 2], n < clear.length ? clear[n] : 255] : [px[o], px[o + 1], px[o + 2], ch === 4 ? px[o + 3] : 255]); }
  }
  return img;
}

/** Seeded random numbers, so every build produces the same art. */
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

module.exports = { Img, hex, dither, circ, ell, poly, seg, rect, or, and, minus, star, shaded, grid, mirror, recolour, png, readPng, rng };
