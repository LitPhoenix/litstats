// scripts/art/scenes.js: nameplate art (the scene behind your name on leaderboard rows and your profile card).
// Each scene is make(w, h) -> Img. Rows use 160x28 (shown at 2x), profile cards use 128x56.
// Pixel-art rules: banded skies with dithered steps (no smooth gradients), hard 1px details, and a dithered
// dissolve on the left so the art fades in behind the player's name.
'use strict';
const { Img, dither, circ, minus, poly, shaded, rng } = require('./raster');
const SPR = require('./sprites');

/* ---------------- helpers ---------------- */
function sky(img, bands) {
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const t = (y / Math.max(1, img.h - 1)) * (bands.length - 1), i = Math.min(bands.length - 2, Math.floor(t)), f = t - i;
    img.set(x, y, dither(x, y) < f ? bands[i + 1] : bands[i]);
  }
}
/** Dissolve the left side: fully gone before x0, fully there after x1. Off for the light-theme ("solid") variants. */
let FADE = true;
function fadeLeft(img, x0, x1) {
  if (!FADE) return;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < Math.min(img.w, x1); x++) {
    const v = (x - x0) / (x1 - x0);
    if (v <= 0 || dither(x, y) >= v) img.clear(x, y);
  }
}
const put = (img, pts, x, y, c) => pts.forEach(([dx, dy]) => img.set(x + dx, y + dy, c));
const fromRows = (rows) => rows.flatMap((r, y) => [...r].map((ch, x) => (ch === '#' ? [x, y] : null)).filter(Boolean));
const M = {
  dot: [[0, 0]],
  rise: [[0, 0], [0, 1]],
  twinkle: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  petal: [[0, 0], [1, 0], [1, 1]],
  petal2: [[0, 0], [0, 1], [1, 1]],
  rain: [[0, 0], [-1, 1], [-2, 2]],
  feather: fromRows(['..##', '.###', '##..']),
  spade: fromRows(['..#..', '.###.', '#####', '..#..', '.###.']),
  heart: fromRows(['.#.#.', '#####', '#####', '.###.', '..#..']),
  diamond: fromRows(['..#..', '.###.', '#####', '.###.', '..#..']),
  blossom: fromRows(['.#.', '###', '.#.']),
};
function scatter(img, r, n, pick, area = {}) {
  const { x0 = 0, x1 = img.w, y0 = 0, y1 = img.h } = area;
  for (let i = 0; i < n; i++) { const [pts, c] = pick(r); put(img, pts, Math.floor(x0 + r() * (x1 - x0)), Math.floor(y0 + r() * (y1 - y0)), c); }
}
/** The focal sprite at the right: 1x on rows, 2x on cards. */
function focal(img, sprite, nudge = 0) {
  const s = img.h >= 48 ? 2 : 1, size = sprite.w * s;
  img.draw(sprite, img.w - size - (s === 2 ? 14 : 8) - nudge, Math.round((img.h - size) / 2), s);
}
const isCard = (h) => h >= 48;

/* ---------------- scenes ---------------- */
const S = {};

S.embers = (w, h) => {
  const img = new Img(w, h), r = rng(11);
  sky(img, ['#1c0904', '#260c05', '#341206', '#481a08', '#62240a']);
  scatter(img, r, (w * h) / 45, (r) => [r() < 0.5 ? M.rise : M.dot, ['#ff9a3d', '#ffc24d', '#ff6b1a', '#d9420c'][Math.floor(r() * 4)]]);
  focal(img, SPR['b-supporter']);
  fadeLeft(img, 0, w * 0.6);
  return img;
};

S.arcane = (w, h) => {
  const img = new Img(w, h), r = rng(23);
  sky(img, ['#0e0718', '#150a25', '#1e0f35', '#291548', '#341b5c']);
  const rune = () => Array.from({ length: 6 }, () => [Math.floor(r() * 3), Math.floor(r() * 5)]);
  scatter(img, r, (w * h) / 220, () => [rune(), '#5d3bb8']);
  scatter(img, r, (w * h) / 110, (r) => [r() < 0.35 ? M.twinkle : M.dot, ['#c9a7ff', '#efe3ff', '#8f6bff'][Math.floor(r() * 3)]]);
  focal(img, SPR['b-champion']);
  fadeLeft(img, 0, w * 0.6);
  return img;
};

S.end = (w, h) => {
  const img = new Img(w, h), r = rng(31);
  sky(img, ['#06040b', '#0a0714', '#100b1f', '#17102b', '#1f1638']);
  scatter(img, r, (w * h) / 40, (r) => [M.dot, r() < 0.7 ? '#6d5a99' : '#e9ddff']);
  scatter(img, r, (w * h) / 500, () => [M.twinkle, '#d9c6ff']);
  const R = h * 0.34, cx = w - R - (isCard(h) ? 16 : 10), cy = h * 0.52;
  img.draw(shaded({ w, h, outline: '#0b0614', layers: [{ mask: circ(cx, cy, R), base: '#5a3f9e', hi: '#8a6ad6', sh: '#3a2870' }, { mask: circ(cx - R * 0.3, cy + R * 0.2, R * 0.28), base: '#4a3386', flat: true }, { mask: circ(cx + R * 0.35, cy - R * 0.35, R * 0.18), base: '#4a3386', flat: true }] }), 0, 0);
  fadeLeft(img, 0, w * 0.6);
  return img;
};

S.phoenix = (w, h) => {
  const img = new Img(w, h), r = rng(41);
  sky(img, ['#200a03', '#2e0f04', '#421605', '#5a1f06', '#772b08']);
  scatter(img, r, (w * h) / 260, (r) => [M.feather, r() < 0.5 ? '#ff9a2e' : '#e0731a']);
  scatter(img, r, (w * h) / 70, (r) => [r() < 0.5 ? M.rise : M.dot, ['#ffd04a', '#ffb02e', '#ffe58a'][Math.floor(r() * 3)]]);
  focal(img, SPR['b-legend']);
  fadeLeft(img, 0, w * 0.6);
  return img;
};

S.nether = (w, h) => {
  const img = new Img(w, h), r = rng(53);
  sky(img, ['#160304', '#200406', '#2c0609', '#3a090c', '#4a0d10']);
  for (let y = Math.floor(h * 0.62); y < h; y++) for (let x = 0; x < w; x++) { const v = r(); if (v < 0.22) img.set(x, y, '#5c1416'); else if (v < 0.34) img.set(x, y, '#2a0507'); }
  scatter(img, r, (w * h) / 90, (r) => [r() < 0.5 ? M.rise : M.dot, ['#ff7a2f', '#ffb03a', '#c2361a'][Math.floor(r() * 3)]], { y1: h * 0.7 });
  fadeLeft(img, 0, w * 0.6);
  return img;
};

S.sakura = (w, h) => {
  const img = new Img(w, h), r = rng(67);
  sky(img, ['#1f0f1d', '#29132a', '#351936', '#432044', '#532853']);
  // a branch reaching in from the top right, with blossoms along it
  const card = isCard(h), pts = card ? [[w + 2, 4], [w - 30, 14], [w - 52, 12], [w - 70, 22]] : [[w + 2, 2], [w - 26, 9], [w - 44, 7], [w - 60, 13]];
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, ay] = pts[k], [bx, by] = pts[k + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay));
    for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n; img.set(x, y, '#2a1418'); img.set(x, y + 1, '#3b1d22'); if (card && k === 0) img.set(x, y + 2, '#2a1418'); }
  }
  pts.slice(1).forEach(([x, y], i) => { put(img, M.blossom, x - 1, y - 3, '#ffb3cc'); img.set(x, y - 2, '#ffdf6b'); if (i % 2 === 0) { put(img, M.blossom, x + 5, y + 1, '#f59ab9'); img.set(x + 6, y + 2, '#ffdf6b'); } });
  scatter(img, r, (w * h) / 95, (r) => [r() < 0.5 ? M.petal : M.petal2, ['#ffc6d9', '#f59ab9', '#ffe1ec'][Math.floor(r() * 3)]]);
  focal(img, SPR['ic-sakura'], card ? 6 : 2);
  fadeLeft(img, 0, w * 0.62);
  return img;
};

S.moonlight = (w, h) => {
  const img = new Img(w, h), r = rng(71);
  sky(img, ['#050816', '#080d20', '#0c142d', '#111c3d', '#17254f']);
  scatter(img, r, (w * h) / 38, (r) => [M.dot, r() < 0.75 ? '#5a6aa0' : '#ffffff']);
  scatter(img, r, (w * h) / 420, () => [M.twinkle, '#dbe4ff']);
  const R = h * 0.36, cx = w - R - (isCard(h) ? 18 : 12), cy = h * 0.48;
  img.draw(shaded({ w, h, outline: '#0a0e22', layers: [{ mask: minus(circ(cx, cy, R), circ(cx + R * 0.5, cy - R * 0.32, R * 0.82)), base: '#f4e6a6', hi: '#fffbe0', sh: '#cbb468' }] }), 0, 0);
  fadeLeft(img, 0, w * 0.6);
  return img;
};

S.storm = (w, h) => {
  const img = new Img(w, h), r = rng(83);
  sky(img, ['#0a0c11', '#0e1118', '#141822', '#1a202d', '#222a3a']);
  for (let i = 0; i < w / 6; i++) { const cx = r() * w, cy = r() * h * 0.28, rr = 2 + r() * (h * 0.18); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x - cx) ** 2 + ((y - cy) * 1.6) ** 2 <= rr * rr) img.set(x, y, r() < 0.5 ? '#262d3c' : '#2c3445'); }
  scatter(img, r, (w * h) / 55, () => [M.rain, '#3c4964'], { y0: h * 0.25 });
  // a forked bolt
  let x = w - (isCard(h) ? 36 : 26), y = 0;
  const glow = (px, py) => [[1, 0], [-1, 0]].forEach(([dx, dy]) => { if (!img.get(px + dx, py + dy) || img.get(px + dx, py + dy)[0] < 120) img.set(px + dx, py + dy, '#6f9fe8'); });
  while (y < h) { img.set(x, y, '#eef5ff'); glow(x, y); y++; if (r() < 0.45) x += r() < 0.6 ? -1 : 1; if (y === Math.floor(h * 0.45)) { let bx = x, by = y; while (by < h * 0.8) { img.set(bx, by, '#cfe1ff'); bx += 1; by += r() < 0.6 ? 1 : 0; } } }
  fadeLeft(img, 0, w * 0.6);
  return img;
};

S.highroller = (w, h) => {
  const img = new Img(w, h), r = rng(97);
  sky(img, ['#03120a', '#04170d', '#061e11', '#082616', '#0b301c']);
  scatter(img, r, (w * h) / 30, () => [M.dot, '#0d3a22']);
  scatter(img, r, (w * h) / 240, (r) => { const k = Math.floor(r() * 3); return [[M.spade, M.heart, M.diamond][k], k === 0 ? '#c9c2b4' : '#c43a48']; });
  const chip = (cx, cy, R) => img.draw(shaded({ w, h, outline: '#1a0508', layers: [{ mask: circ(cx, cy, R), base: '#d23a4a', hi: '#ee5f6e', sh: '#9a2230' }, { mask: circ(cx, cy, R * 0.5), base: '#f1ebdf', flat: true }] }), 0, 0);
  chip(w - (isCard(h) ? 62 : 40), h * 0.7, isCard(h) ? 5 : 3.2);
  focal(img, SPR['ic-spade']);
  fadeLeft(img, 0, w * 0.6);
  return img;
};

S.checkmate = (w, h) => {
  const img = new Img(w, h), s = isCard(h) ? 7 : 4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) img.set(x, y, (Math.floor(x / s) + Math.floor(y / s)) % 2 ? '#2b2932' : '#18171d');
  focal(img, SPR['ic-knight']);
  if (isCard(h)) img.draw(SPR['ic-king'], w - 80, Math.round((h - 32) / 2), 2);
  fadeLeft(img, 0, w * 0.62);
  return img;
};

S.seraph = (w, h) => {
  const img = new Img(w, h), r = rng(109);
  sky(img, ['#17131c', '#1d1824', '#251f2e', '#2f283a', '#3a3147']);
  scatter(img, r, (w * h) / 230, (r) => [M.feather, r() < 0.6 ? '#e6eaf3' : '#aab3c7']);
  scatter(img, r, (w * h) / 140, (r) => [r() < 0.3 ? M.twinkle : M.dot, r() < 0.5 ? '#ffd25a' : '#fff0b0']);
  focal(img, SPR['ic-angel']);
  fadeLeft(img, 0, w * 0.6);
  return img;
};

/** Render without the dissolve (light themes fade with a CSS mask, or show only the end of the scene). */
Object.defineProperty(S, 'solid', { enumerable: false, value: (make, w, h) => { FADE = false; try { return make(w, h); } finally { FADE = true; } } });
Object.defineProperty(S, 'fadeLeft', { enumerable: false, value: fadeLeft });

module.exports = S;
