// scripts/art/scenes.js: nameplate art (the scene behind your name on leaderboard rows and your profile card).
// Each scene is make(w, h) -> Img. Rows use 160x28, profile cards use 128x56.
// The site fades the left side out behind the player's name, so the subject sits on the right and the left stays calm.
// Pixel-art rules: banded skies with dithered steps (no smooth gradients), hard 1px details, light from the top left,
// and big shapes redrawn at each size (never a small picture blown up), so every pixel has the same size.
'use strict';
const { Img, dither, circ, ell, poly, seg, rect, or, and, minus, shaded, rng } = require('./raster');
const SPR = require('./sprites');

/* ---------------- helpers ---------------- */
function sky(img, bands, y1 = img.h) {
  for (let y = 0; y < y1; y++) for (let x = 0; x < img.w; x++) {
    const t = (y / Math.max(1, y1 - 1)) * (bands.length - 1), i = Math.min(bands.length - 2, Math.floor(t)), f = t - i;
    img.set(x, y, dither(x, y) < f ? bands[i + 1] : bands[i]);
  }
}
const isCard = (h) => h >= 48;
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
  blossom: fromRows(['.#.', '###', '.#.']),
  fish: fromRows(['#.##.', '#####', '#.##.']),
};
function scatter(img, r, n, pick, area = {}) {
  const { x0 = 0, x1 = img.w, y0 = 0, y1 = img.h } = area;
  for (let i = 0; i < n; i++) { const [pts, c] = pick(r); put(img, pts, Math.floor(x0 + r() * (x1 - x0)), Math.floor(y0 + r() * (y1 - y0)), c); }
}
/** Paint a shape: c is a colour or (x, y) => colour or null. */
function paint(img, mask, c) {
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (mask(x + 0.5, y + 0.5)) img.set(x, y, typeof c === 'function' ? c(x, y) : c);
}
/** A shape drawn for a 16x16 box, placed at (ox, oy) and k times as big (the shape grows, not its pixels). */
const at = (mask, ox, oy, k) => (x, y) => mask((x - ox) / k, (y - oy) / k);
const art = (img, layers, outline) => img.draw(shaded({ w: img.w, h: img.h, outline, layers }), 0, 0);
/** Light around something: rings of colour that dissolve outwards. */
function glow(img, cx, cy, R, cols) {
  cols.forEach((c, i) => {
    const r = R * (1 - i / cols.length);
    paint(img, circ(cx, cy, r), (x, y) => (dither(x, y) < 1.15 * (1 - Math.hypot(x - cx, y - cy) / r) ? c : null));
  });
}
/** Hills, treelines, waves: filled below y = base + the sum of a few sines. `hi` is the lit top edge. */
function ridge(img, base, waves, col, hi) {
  for (let x = 0; x < img.w; x++) {
    const top = Math.round(base + waves.reduce((s, [a, f, p]) => s + a * Math.sin(x * f + p), 0));
    for (let y = Math.max(0, top); y < img.h; y++) img.set(x, y, y === top && hi ? hi : col);
  }
}
const stars = (img, r, y1, dim, bright) => {
  scatter(img, r, (img.w * y1) / 60, (q) => [M.dot, q() < 0.75 ? dim : bright], { y1 });
  scatter(img, r, (img.w * y1) / 900, () => [M.twinkle, bright], { y1: Math.max(1, y1 - 3) });
};
/** One wing: feathers fanned out from the shoulder. dir is 1 (to the right) or -1. */
const wing = (cx, cy, len, dir, n = 6) => Array.from({ length: n }, (_, i) => {
  const a = -1.15 + (i * 1.5) / (n - 1), l = len * (1 - i * 0.09);
  return ell(cx + dir * Math.cos(a) * l * 0.5, cy + Math.sin(a) * l * 0.5, l * 0.5, len * 0.12, dir * a);
});
function wings(img, cx, cy, len, pal, outline) {
  const L = [];
  for (const d of [-1, 1]) { const f = wing(cx + d * len * 0.08, cy, len, d); f.reverse().forEach((m, i) => L.push({ mask: m, base: pal[i % 2], hi: pal[2], sh: pal[3] })); }
  art(img, L, outline);
}

/** A bank of cloud from many round puffs, lit along one side of the whole bank (side -1: from above, 1: from below). */
function bank(img, puffs, col, side) {
  const m = or(...puffs.map(([x, y, R]) => circ(x, y, R)));
  paint(img, m, (x, y) => col(x, y, !m(x + 0.5, y + 0.5 + side) ? 0 : !m(x + 0.5, y + 0.5 + side * 3) ? 1 : 2));
}

/* ---------------- scenes ---------------- */
const S = {};

S.embers = (w, h) => {
  const img = new Img(w, h), r = rng(11), c = isCard(h), k = c ? 2.2 : 1.25, cx = w - (c ? 34 : 24), gy = h - (c ? 9 : 4);
  sky(img, ['#120608', '#1c090a', '#2a0d0a', '#40140a', '#5c1f0a']);
  ridge(img, h * 0.66, [[h * 0.07, 0.09, 1], [h * 0.04, 0.23, 2]], '#1d0a0a');
  glow(img, cx, gy - 5 * k, h * 0.95, ['#4a160a', '#7a270b', '#b8430f']);
  ridge(img, gy, [[0.7, 0.2, 0]], '#160707', '#5c1f0a');
  const ox = cx - 7.5 * k, oy = gy - 14 * k;
  art(img, [
    { mask: at(or(circ(7.5, 10.4, 4.2), poly([[3.4, 9.6], [5.2, 5.6], [7.4, 3.6], [8.6, 0.8], [9.6, 4.6], [11.8, 8.2], [11.7, 10.6]]), poly([[3.4, 10.2], [2.8, 6.4], [5.6, 8.4]])), ox, oy, k), base: '#ff6b1a', hi: '#ff9440', sh: '#d9420c' },
    { mask: at(or(circ(7.7, 11.2, 2.8), poly([[5.2, 11], [7.8, 5], [10.2, 11]])), ox, oy, k), base: '#ffb52e', flat: true },
    { mask: at(or(circ(7.7, 12, 1.7), poly([[6.2, 12], [7.8, 8], [9.2, 12]])), ox, oy, k), base: '#fff0a0', flat: true },
    { mask: seg(cx - 6 * k, gy + 1, cx + 5 * k, gy - 1.5 * k, 1.6 * k), base: '#5a2c16', hi: '#8a4a22', sh: '#381808' },
    { mask: seg(cx + 6 * k, gy + 1, cx - 5 * k, gy - 1.5 * k, 1.6 * k), base: '#6b371b', hi: '#a05a2a', sh: '#40200e' },
  ], '#24090a');
  scatter(img, r, w / 5, (q) => [q() < 0.5 ? M.rise : M.dot, ['#ff9a3d', '#ffc24d', '#ff6b1a'][Math.floor(q() * 3)]], { x0: w * 0.35, y1: h * 0.75 });
  return img;
};

S.arcane = (w, h) => {
  const img = new Img(w, h), r = rng(23), c = isCard(h), k = c ? 2.2 : 1.25, cx = w - (c ? 34 : 24), cy = h * 0.43;
  sky(img, ['#0c0616', '#150a25', '#1f1038', '#2b174e', '#3a2068']);
  stars(img, r, h, '#5d3bb8', '#efe3ff');
  glow(img, cx, cy, h * 0.9, ['#321a5e', '#4a2890', '#6a3fd0']);
  const ry = h * 0.13, rx = h * 0.62, ringY = h * 0.84;
  paint(img, minus(ell(cx, ringY, rx, ry), ell(cx, ringY, rx - 1.6, ry - 1)), '#c9a7ff');
  paint(img, minus(ell(cx, ringY, rx * 0.68, ry * 0.62), ell(cx, ringY, rx * 0.68 - 1.4, ry * 0.62 - 0.9)), '#8f6bff');
  // three sides, and each side's own slanted face up to the point: lit from the top left
  const body = poly([[7.5, 0.6], [12.4, 5], [12.4, 10.4], [7.5, 15.2], [2.6, 10.4], [2.6, 5]]);
  const face = (pts, base) => ({ pts, base });
  const faces = [
    face([[2, 4.6], [5.6, 6.2], [5.6, 10.8], [7.5, 16], [2, 11]], '#a884ff'), face([[5.6, 6.2], [9.4, 6.2], [9.4, 10.8], [7.5, 16], [5.6, 10.8]], '#8558ee'), face([[9.4, 6.2], [13, 4.6], [13, 11], [7.5, 16], [9.4, 10.8]], '#5a32b8'),
    face([[7.5, 0], [2, 4.8], [5.6, 6.2]], '#f0e6ff'), face([[7.5, 0], [5.6, 6.2], [9.4, 6.2]], '#cdb2ff'), face([[7.5, 0], [9.4, 6.2], [13, 4.8]], '#8d63f2'),
  ];
  const crystal = (x, y, s) => { const ox = x - 7.5 * s, oy = y - 8 * s; art(img, [{ mask: at(body, ox, oy, s), base: '#5a32b8', flat: true }, ...faces.map((f) => ({ mask: at(and(body, poly(f.pts)), ox, oy, s), base: f.base, flat: true }))], '#160a30'); };
  crystal(cx - h * 0.62, h * 0.38, k * 0.42); crystal(cx + h * 0.58, h * 0.3, k * 0.38); crystal(cx - h * 1.05, h * 0.62, k * 0.3);
  crystal(cx, cy, k * 1.02);
  const rune = () => Array.from({ length: 6 }, () => [Math.floor(r() * 3), Math.floor(r() * 5)]);
  for (let i = 0; i < 7; i++) put(img, rune(), Math.floor(w * 0.28 + i * w * 0.055), Math.floor(h * (0.2 + 0.5 * r())), '#6a48c4');
  return img;
};

S.end = (w, h) => {
  const img = new Img(w, h), r = rng(31), c = isCard(h);
  sky(img, ['#05030a', '#0a0714', '#120c22', '#1b1232', '#2a1a48']);
  stars(img, r, h, '#6d5a99', '#e9ddff');
  const R = h * 0.3, cx = w - (c ? 62 : 58), cy = h * 0.38;
  glow(img, cx, cy, R * 1.7, ['#22153e', '#35205e']);
  paint(img, circ(cx, cy, R), (x, y) => { const d = (x - cx + (y - cy)) / R; return d < -0.55 ? '#a98be8' : d + dither(x, y) * 0.5 < 0.25 ? '#7a58c8' : d + dither(x, y) * 0.5 < 0.95 ? '#543a98' : '#35246a'; });
  [[-0.3, 0.25, 0.22], [0.35, -0.3, 0.16], [0.1, -0.62, 0.1]].forEach(([dx, dy, s]) => paint(img, circ(cx + R * dx, cy + R * dy, R * s), '#46307e'));
  // islands of end stone, with obsidian towers and their crystals
  const isle = (x, y, W, H) => {
    paint(img, (px, py) => py >= y && py < y + H && Math.abs(px - x) < W * Math.sqrt(1 - (py - y) / H) + Math.sin(py * 2.1) * 0.8, (px, py) => (py < y + 1 ? '#f0ecb8' : dither(px, py) < (py - y) / H ? '#8f8a5c' : '#cfca90'));
  };
  const tower = (x, y, W, H) => { paint(img, rect(x, y - H, x + W, y), (px) => (px < x + 1 ? '#4a3a72' : '#1a1230')); paint(img, rect(x + W / 2 - 1.5, y - H - 4, x + W / 2 + 1.5, y - H - 1), '#ff8fe0'); img.set(x + W / 2, y - H - 3, '#ffffff'); };
  const iy = Math.round(h * 0.72), ix = w - (c ? 26 : 22);
  tower(ix - (c ? 13 : 11), iy, c ? 5 : 3, Math.round(h * 0.3)); tower(ix + (c ? 6 : 6), iy, c ? 6 : 4, Math.round(h * 0.46));
  isle(ix, iy, c ? 25 : 19, h * 0.24); isle(w - (c ? 72 : 74), h * 0.84, c ? 10 : 8, h * 0.1);
  return img;
};

S.phoenix = (w, h) => {
  const img = new Img(w, h), r = rng(41), c = isCard(h), cx = w - (c ? 42 : 30), cy = h * (c ? 0.56 : 0.5), L = h * (c ? 0.5 : 0.52);
  sky(img, ['#2a0a08', '#5a1a08', '#94400a', '#cc7a12', '#f2b632']);
  // a gold sunburst, then the sun itself
  for (let i = 0; i < 18; i++) { const a = (i * Math.PI) / 9 + 0.17, R = w; paint(img, poly([[cx, cy], [cx + Math.cos(a - 0.07) * R, cy + Math.sin(a - 0.07) * R], [cx + Math.cos(a + 0.07) * R, cy + Math.sin(a + 0.07) * R]]), (x, y) => (dither(x, y) < 0.85 - Math.hypot(x - cx, y - cy) / (h * 2.1) ? '#ffc23a' : null)); }
  glow(img, cx, cy, h * 0.95, ['#e07a14', '#f7a81f']);
  paint(img, circ(cx, cy - L * 0.1, L * 0.7), (x, y) => (dither(x, y) < 0.5 - (y - cy) / (L * 2) ? '#ffe58a' : '#ffd25a'));
  paint(img, minus(circ(cx, cy - L * 0.1, L * 0.86), circ(cx, cy - L * 0.1, L * 0.86 - (c ? 1.5 : 1))), '#fff3b8');
  // burning clouds along the bottom
  const fire = (y, R, cols) => bank(img, Array.from({ length: Math.ceil(w / R) + 2 }, (_, i) => [i * R, y + (r() - 0.5) * R * 0.8, R * (0.7 + r() * 0.6)]), (px, py, e) => cols[e], -1);
  fire(h * 0.99, h * 0.11, ['#ffb02e', '#c8500e', '#8a2a0a']); fire(h * 1.07, h * 0.11, ['#e0731a', '#6a1a0a', '#3a0c08']);
  const OUT = '#4a1206';
  // long tail plumes
  art(img, [[-0.75, 0.42], [0.75, 0.42], [-0.36, 0.5], [0.36, 0.5], [0, 0.54]].map(([a, l], i) => ({ mask: ell(cx + a * L * 0.34, cy + L * 0.46, L * 0.085, L * l * 0.8, -a * 0.75), base: i === 4 ? '#fff0a0' : i > 1 ? '#ffc23a' : '#ff8a1f', hi: '#fff3b8', sh: '#e0531a' })), OUT);
  if (c) wings(img, cx, cy + L * 0.12, L * 1.18, ['#ff9a1f', '#ffc93a', '#fff0a0', '#e0531a'], OUT);
  else { // too small for shaded feathers: each one is a single stroke, gold and orange in turn
    const F = []; for (const d of [-1, 1]) [-1.2, -0.85, -0.5, -0.15, 0.2].forEach((a, i) => { const l = L * (1.12 - i * 0.1); F.push({ mask: seg(cx + d * 2, cy + 1.5, cx + d * (2 + Math.cos(a) * l), cy + 1.5 + Math.sin(a) * l, 2.5), base: i % 2 ? '#ff9a1f' : '#ffd84a', flat: true }); });
    art(img, F, OUT);
  }
  // body, and the head from the side: beak, one eye, three crest feathers swept back
  const hx = cx - L * 0.04, hy = cy - L * (c ? 0.4 : 0.42), q = L * (c ? 0.17 : 0.17);
  art(img, [
    { mask: or(seg(hx + q * 0.5, hy - q * 0.5, hx + q * 2.3, hy - q * 1.9, q * 0.5), seg(hx + q * 0.2, hy - q * 0.7, hx + q * 1.2, hy - q * 2.7, q * 0.5)), base: '#ff8a1f', hi: '#ffd25a' },
    { mask: poly([[hx - q * 0.7, hy - q * 0.45], [hx - q * 2.2, hy + q * 0.35], [hx - q * 0.6, hy + q * 0.6]]), base: '#e0531a', flat: true },
    { mask: or(ell(cx, cy + L * 0.13, L * 0.16, L * 0.27), seg(cx, cy - L * 0.05, hx, hy, q * 1.5), circ(hx, hy, q * 1.05)), base: '#ffd84a', hi: '#fff7cc', sh: '#ff9a1f' },
  ], OUT);
  if (c) { put(img, [[0, 0], [0, 1]], Math.round(hx - q * 0.45), Math.round(hy - q * 0.45), OUT); img.set(Math.round(hx - q * 0.45) + 1, Math.round(hy - q * 0.45), '#ffffff'); } else img.set(Math.floor(hx - 0.4), Math.floor(hy - 0.2), OUT);
  if (c) for (let i = 0; i < 4; i++) put(img, [[-1, 0], [0, 1], [1, 0]], Math.round(cx), Math.round(cy + i * 4 - 1), '#ff9a1f');
  scatter(img, r, w / 4, (t) => [t() < 0.45 ? M.rise : M.dot, ['#fff3b8', '#ffd84a', '#ffb02e'][Math.floor(t() * 3)]], { x0: w * 0.1, y1: h * 0.85 });
  return img;
};

S.nether = (w, h) => {
  const img = new Img(w, h), r = rng(53), c = isCard(h), k = h / 28, lake = Math.round(h * 0.68);
  sky(img, ['#240608', '#3e0b0d', '#64140f', '#8f2812', '#c04a16'], lake);
  // netherrack: three reds in small clumps, never flat
  const rack = (x, y, dark) => { const n = Math.sin(x * 1.9 + y * 2.7) + Math.sin(x * 0.8 - y * 1.6) + Math.sin(x * 3.1 + y * 0.7); return dark ? (n > 1 ? '#5a1a1c' : n < -1.1 ? '#36090c' : '#481115') : n > 1.1 ? '#a03a38' : n < -1.1 ? '#5c181c' : '#7a2426'; };
  // hills in the haze, far then near
  ridge(img, h * 0.42, [[h * 0.1, 0.09, 1], [h * 0.05, 0.24, 0]], '#6e1c12', '#98301a');
  ridge(img, h * 0.56, [[h * 0.08, 0.075, 3.4], [h * 0.04, 0.19, 1]], '#4c1012', '#7a2020');
  // the lava lake behind the near ground
  for (let y = lake; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.sin(x * 0.31 + y * 1.7) + Math.sin(x * 0.12 - y * 1.3); img.set(x, y, y === lake ? '#ffd25a' : v > 1 ? '#ffc24a' : v < -1 ? '#d8480f' : '#f5761c'); }
  // the roof, with stalactites, two lava falls and glowstone
  const roof = (x) => h * 0.13 + h * 0.07 * Math.sin(x * 0.17 + 1) + h * 0.05 * Math.sin(x * 0.41) + Math.max(0, h * 0.2 * (Math.abs(Math.sin(x * 0.083 + 0.6)) - 0.8) * 5);
  const fall = (x, W) => { x = Math.round(x); paint(img, rect(x, 0, x + W, lake + 1), (px, py) => (px === x ? '#ffe27a' : (py + px * 2) % 7 < 2 ? '#ffc24a' : '#f5761c')); for (let i = -2; i < W + 2; i++) img.set(x + i, lake, '#fff0a0'); };
  fall(w * 0.44, c ? 4 : 3); fall(w - (c ? 9 : 7), c ? 4 : 2);
  for (let x = 0; x < w; x++) { const d = Math.max(1, Math.round(roof(x))); for (let y = 0; y < d; y++) img.set(x, y, y === d - 1 ? '#30080b' : rack(x, y, true)); }
  const stone = (x, n) => { x = Math.round(x); for (let i = -Math.floor(n / 2); i <= n / 2; i++) { const y0 = Math.round(roof(x + i)), end = Math.round(roof(x)) + Math.max(1, Math.round((n * 0.7) * (1 - Math.abs(i) / (n * 0.7)) + r() * 0.8)); for (let y = y0 - 1; y < end; y++) img.set(x + i, y, y === end - 1 ? '#c8883a' : r() < 0.4 ? '#fff3b8' : '#ffcf5a'); } };
  stone(w * 0.55, 5 * Math.min(k, 1.7)); stone(w - 16 * Math.min(k, 1.3), 4 * Math.min(k, 1.7));
  // netherrack ground: a bank on the right, a smaller one on the left, open lava between
  const top = (x) => { const a = (x - w * 0.62) / (w * 0.05), b = (w * 0.34 - x) / (w * 0.08), s = (t) => 1 / (1 + Math.exp(-t * 2)); return h * 1.04 - h * 0.29 * s(a) - h * 0.2 * s(b) + Math.sin(x * 0.33) * 0.7 * k + Math.sin(x * 0.11) * 0.5 * k; };
  for (let x = 0; x < w; x++) { const t = Math.round(top(x)); for (let y = t; y < h; y++) img.set(x, y, y === t ? '#c8564a' : rack(x, y, y > t + 5 * k)); }
  // fires burning on it
  const flame = (x, s) => { const y = Math.round(top(x)); art(img, [{ mask: or(ell(x, y - 1.7 * s, 1.6 * s, 1.9 * s), poly([[x - 1.5 * s, y - 2 * s], [x + 0.3 * s, y - 5.4 * s], [x + 1.5 * s, y - 2 * s]])), base: '#ff8a1f', flat: true }, { mask: ell(x, y - 1.2 * s, 0.8 * s, 1.3 * s), base: '#fff0a0', flat: true }]); };
  flame(w - 8 * k, Math.min(k, 1.6)); flame(w - 50 * Math.min(k, 1.05), Math.min(k, 1.5) * 0.85);
  // a ghast drifting over it all
  const G = c ? 20 : 11, gx = Math.round(w - (c ? 47 : 37)), gy = Math.round(h * (c ? 0.16 : 0.12)), legs = c ? [8, 5, 9, 6, 8] : [4, 3, 5, 4];
  paint(img, rect(gx - 1, gy - 1, gx + G + 1, gy + G * 0.8 + 1), '#3a2024');
  const gh = Math.round(G * 0.8), step = c ? 4 : 3;
  legs.forEach((n, i) => { const x = gx + (c ? 1 : 0) + i * step, W = c ? 2 : 2; paint(img, rect(x - 1, gy + gh, x + W + 1, gy + gh + n + 1), '#3a2024'); paint(img, rect(x, gy + gh, x + W, gy + gh + n), (px) => (px === x ? '#e6dedc' : '#b8a8a8')); });
  paint(img, rect(gx, gy, gx + G, gy + gh), (x, y) => (y === gy || x === gx ? '#ffffff' : x === gx + G - 1 || y === gy + gh - 1 ? '#c4b4b4' : '#f1ebe8'));
  const dark = '#5a464a', tear = '#a89498';
  if (c) { paint(img, rect(gx + 3, gy + 6, gx + 8, gy + 8), dark); paint(img, rect(gx + 12, gy + 6, gx + 17, gy + 8), dark); paint(img, rect(gx + 4, gy + 8, gx + 5, gy + 11), tear); paint(img, rect(gx + 15, gy + 8, gx + 16, gy + 11), tear); paint(img, rect(gx + 8, gy + 11, gx + 12, gy + 13), dark); }
  else { paint(img, rect(gx + 2, gy + 3, gx + 4, gy + 4), dark); paint(img, rect(gx + 7, gy + 3, gx + 9, gy + 4), dark); img.set(gx + 2, gy + 4, tear); img.set(gx + 8, gy + 4, tear); paint(img, rect(gx + 4, gy + 6, gx + 7, gy + 7), dark); }
  scatter(img, r, w / 8, (q) => [q() < 0.4 ? M.rise : M.dot, ['#ff7a2f', '#ffb03a'][Math.floor(q() * 2)]], { x1: w * 0.6, y0: h * 0.3, y1: h * 0.66 });
  return img;
};

S.sakura = (w, h) => {
  const img = new Img(w, h), r = rng(67), c = isCard(h);
  sky(img, ['#2a1638', '#4a2150', '#7a3468', '#b45680', '#f090a0']);
  const sx = w - (c ? 66 : 62), sy = h * 0.42; glow(img, sx, sy, h * 0.42, ['#c86a8c', '#ffd0b8']); paint(img, circ(sx, sy, h * 0.2), '#fff0d8');
  // the mountain with its snow cap
  const mx = w - (c ? 58 : 52), my = h * 0.36, slope = c ? 0.62 : 0.42;
  paint(img, (x, y) => y > my + Math.max(0, Math.abs(x - mx) - 3) * slope, (x, y) => (y < my + h * 0.16 + Math.sin(x * 1.3) * h * 0.035 ? '#ffe9f2' : x < mx ? '#6a3c74' : '#523062'));
  ridge(img, h * 0.88, [[h * 0.03, 0.12, 0], [h * 0.02, 0.33, 1]], '#331a40', '#5a2e5e');
  // the branch
  const k = h / 28, B = [[w + 2, 3 * k], [w - 14 * k, 9 * k], [w - 24 * k, 8 * k], [w - 36 * k, 13 * k]];
  for (let i = 0; i < 3; i++) art(img, [{ mask: seg(...B[i], ...B[i + 1], (3 - i * 0.75) * Math.min(k, 1.6)), base: '#4a2430', hi: '#7a4248', sh: '#2c1420' }]);
  art(img, [{ mask: seg(w - 14 * k, 9 * k, w - 21 * k, 17 * k, 1.4 * Math.min(k, 1.5)), base: '#4a2430', hi: '#7a4248', sh: '#2c1420' }]);
  // blossom clouds, dark ones behind
  const puffs = [[2, 3, 6], [9, 6, 5], [16, 7, 4.4], [24, 7, 4], [31, 10, 3.2], [37, 13, 2.3], [20, 17, 3.2], [5, 10, 4]];
  puffs.forEach(([x, y, R]) => paint(img, circ(w - x * k, y * k + 1, R * k * 0.92), '#c85a8c'));
  puffs.forEach(([x, y, R]) => paint(img, circ(w - x * k - 0.6, y * k - 0.4, R * k * 0.78), (px, py) => { const d = (px - w + x * k + py - y * k) / (R * k); return d + dither(px, py) * 0.8 < -0.1 ? '#ffe1ec' : d + dither(px, py) * 0.7 < 0.7 ? '#ffb3cc' : '#ee86ac'; }));
  puffs.slice(0, 7).forEach(([x, y]) => { put(img, M.blossom, Math.round(w - x * k - 2), Math.round(y * k - 1), '#fff4f8'); img.set(Math.round(w - x * k - 1), Math.round(y * k), '#ffcf5a'); });
  scatter(img, r, w / 6, (q) => [q() < 0.5 ? M.petal : M.petal2, ['#ffc6d9', '#f59ab9', '#ffe1ec'][Math.floor(q() * 3)]], { x0: w * 0.15, x1: w * 0.9, y0: h * 0.25 });
  return img;
};

S.moonlight = (w, h) => {
  const img = new Img(w, h), r = rng(71), c = isCard(h), sea = Math.round(h * 0.76);
  sky(img, ['#050816', '#0a1026', '#111b3c', '#1b2c5a', '#2c4580'], sea);
  stars(img, r, sea - 4, '#5a6aa0', '#ffffff');
  const R = h * 0.3, cx = w - (c ? 36 : 26), cy = h * 0.4;
  glow(img, cx, cy, h * 0.72, ['#1c2c5c', '#34508c']);
  art(img, [{ mask: minus(circ(cx, cy, R), circ(cx + R * 0.5, cy - R * 0.3, R * 0.82)), base: '#f4e6a6', hi: '#fffbe0', sh: '#cbb468' }], '#1a2850');
  const cloud = (x, y, s, col, hi) => { const m = or(ell(x, y, 9 * s, 1.7 * s), circ(x - 3 * s, y - 1.2 * s, 2.4 * s), circ(x + 2 * s, y - 1.8 * s, 3 * s)); paint(img, m, (px, py) => (m(px + 0.5, py - 0.5) ? col : hi)); };
  const s = c ? 1.7 : 1; cloud(cx - R * 1.5, cy + R * 0.95, s, '#3a5490', '#8aa4dc'); cloud(cx + R * 1.5, cy + R * 0.3, s * 0.75, '#34497e', '#7a94cc'); cloud(cx - h * 1.7, h * 0.3, s * 0.7, '#22345f', '#4a639c');
  ridge(img, sea - h * 0.06, [[h * 0.06, 0.07, 2], [h * 0.03, 0.19, 0]], '#0a1024', '#1c2b52');
  // the sea and the moon's path on it
  for (let y = sea; y < h; y++) for (let x = 0; x < w; x++) { const near = Math.abs(x - cx) < 4 + (y - sea) * 1.4, v = Math.sin(x * 0.7 + y * 2.3) + Math.sin(x * 0.21 - y * 1.1); img.set(x, y, near && v > -0.2 ? (v > 0.8 ? '#fffbe0' : '#cfc58e') : v > 1.1 ? '#2c4580' : '#101a38'); }
  return img;
};

S.storm = (w, h) => {
  const img = new Img(w, h), r = rng(83), c = isCard(h), x0 = w - (c ? 40 : 28), sea = h * 0.82;
  sky(img, ['#0c0f18', '#141a28', '#1f2a40', '#30415f', '#4a6286']);
  glow(img, x0, h * 0.35, h * 0.9, ['#3a5078', '#6a8cc0']);
  // the bolt: a jagged main stroke with two branches
  const pts = [[0.1, 0.1], [-0.02, 0.34], [0.1, 0.37], [-0.08, 0.6], [0.03, 0.62], [-0.16, 0.9]].map(([x, y]) => [x0 + x * h, y * h]);
  const bolt = (P, W, col) => { for (let i = 0; i < P.length - 1; i++) paint(img, seg(...P[i], ...P[i + 1], W), col); };
  const twig = [pts[3], [pts[3][0] - h * 0.12, h * 0.66], [pts[3][0] - h * 0.16, h * 0.78]], far = [[-1.5, 0.15], [-1.58, 0.36], [-1.5, 0.4], [-1.62, 0.64]].map(([x, y]) => [x0 + x * h, y * h]);
  bolt(far, 1.1, '#6f9fe8'); bolt(twig, 1.1, '#cfe1ff');
  bolt(pts, c ? 4.6 : 3, '#6f9fe8'); bolt(pts, c ? 2.6 : 1.5, '#ffffff');
  // heavy cloud lid, lit from below near the bolt
  const lid = (y, R, cols, lit) => bank(img, Array.from({ length: Math.ceil(w / (R * 1.1)) + 1 }, (_, i) => [i * R * 1.1, y + (r() - 0.5) * R * 0.7, R * (0.8 + r() * 0.5)]), (px, py, e) => (Math.abs(px - x0) / h + dither(px, py) * 0.7 < 1.15 ? lit : cols)[e], 1);
  lid(h * 0.12, h * 0.15, ['#4a5c7e', '#33425e', '#28344c'], ['#a9c4ee', '#6482b0', '#3c5074']);
  lid(-h * 0.02, h * 0.15, ['#36445f', '#232e43', '#1a2233'], ['#7f9cc8', '#3f5376', '#232e43']);
  scatter(img, r, (w * h) / 60, () => [M.rain, '#5f7aa4'], { y0: h * 0.3, y1: sea });
  ridge(img, sea, [[h * 0.05, 0.22, 0], [h * 0.03, 0.49, 2]], '#16233a', '#7fa6dc');
  ridge(img, sea + h * 0.08, [[h * 0.04, 0.27, 2], [h * 0.02, 0.6, 0]], '#0d1626', '#3f5e8c');
  return img;
};

S.highroller = (w, h) => {
  const img = new Img(w, h), r = rng(97), c = isCard(h), k = h / 28, cx = w - (c ? 40 : 28);
  sky(img, ['#04160c', '#072012', '#0a2c19', '#0e3a22', '#134a2c']);
  for (let y = 0; y < h; y += 7) for (let x = (y / 7) % 2 ? 4 : 0; x < w; x += 8) put(img, [[1, 0], [0, 1], [2, 1], [1, 2]], x, y, '#155032');
  glow(img, cx, h * 0.45, h * 0.85, ['#14532f', '#1f7042']);
  // suits, drawn around their own middle (about 5 wide)
  const SUIT = {
    h: or(circ(-1.25, -0.9, 1.45), circ(1.25, -0.9, 1.45), poly([[-2.6, -0.4], [2.6, -0.4], [0, 2.8]])),
    d: poly([[0, -3], [2.2, 0], [0, 3], [-2.2, 0]]),
    s: or(circ(-1.3, 0.5, 1.4), circ(1.3, 0.5, 1.4), poly([[0, -3], [2.6, 0.2], [-2.6, 0.2]]), poly([[0, 0.6], [1.3, 2.9], [-1.3, 2.9]])),
  };
  // the tilted suits are placed pixel by pixel: turned shapes this small go lumpy
  const PIPS = {
    h: fromRows(['.....##...', '.....####.', '.##.#####.', '##########', '##########', '#########.', '.########.', '..#######.', '....#####.', '......###.', '......#...']),
    d: fromRows(['......#..', '.....##..', '...#####.', '.#######.', '#########', '.########', '.#######.', '..####...', '..##.....', '..#......']),
    hs: fromRows(['...##', '##.##', '#####', '.####', '..##.', '..#..']), ds: fromRows(['...#.', '.###.', '#####', '.###.', '.#...']),
    ss: fromRows(['...#...', '..###..', '.#####.', '#######', '#######', '##.#.##', '...#...', '..###..']),
  };
  // three cards in a fan; everything printed on a card turns with it
  const W = 6.4 * k, H = 9 * k, L = h * 0.76, py = h * 1.25;
  const card = (a, suit, col, size) => {
    const co = Math.cos(a), si = Math.sin(a), local = (m) => (x, y) => { const dx = x - cx, dy = y - py; return m(dx * co + dy * si, -dx * si + dy * co + L); };
    art(img, [{ mask: local((u, v) => Math.abs(u) < W && Math.abs(v) < H && Math.abs(u) + Math.abs(v) < W + H - 1.6), base: '#f6f2ea', hi: '#ffffff', sh: '#c9bfae' }], '#10241a');
    const shape = (u0, v0, s) => paint(img, local((u, v) => SUIT[suit]((u - u0) / s, (v - v0) / s)), col);
    if (c && !a) shape(0, 0, size);
    else { const pts = PIPS[suit + (c ? '' : 's')], m = (i) => Math.max(...pts.map((p) => p[i])), u = a ? Math.sign(a) * 1.5 * k : 0; put(img, pts, Math.round(cx + u * co - (0 - L) * si - m(0) / 2 - 0.5), Math.round(py + u * si + (0 - L) * co - m(1) / 2 - 0.5), col); }
    // the corner marks: an A with its suit on the big card, one small mark each on the row
    const dot = (u, v) => { const x = cx + u * co - (v - L) * si, y = py + u * si + (v - L) * co; img.set(x, y, col); };
    const A = [[1, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2], [0, 3], [2, 3]], small = suit === 'h' ? [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]] : [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]];
    const side = a > 0 ? 1 : -1, put2 = (pts, u, v) => pts.forEach(([x, y]) => dot(u + x, v + y));
    if (c && a) { const u = side * (W - 3.4), v = -H + 3.6, X = Math.round(cx + u * co - (v - L) * si), Y = Math.round(py + u * si + (v - L) * co); put(img, suit === 'h' ? fromRows(['#.#', '###', '.#.']) : M.blossom, X - 1, Y - 1, col); }
    else if (c) { put2(A, -W + 2, -H + 2.2); put2(small, -W + 2, -H + 7.4); put2(small, W - 5, H - 4.6); }
    else { dot(side * (W - 1.7), -H + 2); dot(side * (W - 1.7), -H + 3); if (!a) { dot(W - 1.7, H - 2.4); dot(W - 1.7, H - 3.4); } }
  };
  card(-0.42, 'h', '#d23a4a', k * 0.95); card(0.42, 'd', '#d23a4a', k * 0.95); card(0, 's', '#1a1522', k * 1.4);
  // chip stacks
  const stack = (x, n, col, hi, sh) => { for (let i = 0; i < n; i++) { const y = h - 3 * k - i * 2.2 * k; art(img, [{ mask: or(ell(x, y, 5 * k, 1.7 * k), rect(x - 5 * k, y, x + 5 * k, y + 1.2 * k)), base: (px) => ((px - Math.floor(x) + 60) % Math.round(4 * k) < k ? '#f6f2ea' : col), hi, sh }], '#0c1a12'); } };
  stack(cx - 20 * k, 4, '#d23a4a', '#ff7a86', '#8f2030'); stack(cx - 31 * k, 2, '#3a6ae0', '#7aa0ff', '#24449a'); if (!c) stack(cx + 21 * k, 3, '#f2b632', '#ffe08a', '#b87a10');
  [[0.62, 0.16], [0.46, 0.42], [0.3, 0.2]].forEach(([x, y]) => put(img, M.twinkle, Math.round(w * (c ? x * 0.8 : x)), Math.round(h * y), '#ffe08a'));
  return img;
};

S.checkmate = (w, h) => {
  const img = new Img(w, h), c = isCard(h), hz = h * 0.5, cx = w - (c ? 40 : 30);
  sky(img, ['#0e0c14', '#17141f', '#221d2e', '#2f283f']);
  glow(img, cx, h * 0.3, h * 0.85, ['#33294a', '#584470']);
  // a board running to the horizon
  for (let y = Math.floor(hz); y < h; y++) for (let x = 0; x < w; x++) { const z = (h * 0.62) / (y + 0.5 - hz + h * 0.09), u = Math.floor(((x - cx) * z) / (h * 0.27) + 100), v = Math.floor(z * 2.6); img.set(x, y, (u + v) % 2 ? (dither(x, y) < 0.8 ? '#cdbf9f' : '#b8a888') : '#3c2c34'); }
  for (let x = 0; x < w; x++) img.set(x, Math.floor(hz), '#7a6480');
  // the pieces, with their shadows
  const piece = (id, x, foot, s) => { paint(img, ell(x + 3 * s, foot - 0.5 * s, 8 * s, 1.7 * s), (px, py) => ((px + py) % 2 ? '#1a141c' : null)); img.draw(SPR[id], Math.round(x - 8 * s), Math.round(foot - 16 * s), s); };
  const s = c ? 2 : 1;
  piece('ic-queen', cx - (c ? 32 : 25), h - (c ? 14 : 7), s); piece('ic-knight', cx + (c ? 22 : 17), h - (c ? 12 : 6), s); piece('ic-king', cx - (c ? 4 : 3), h - (c ? 5 : 2), s);
  return img;
};

S.seraph = (w, h) => {
  const img = new Img(w, h), r = rng(109), c = isCard(h), cx = w - (c ? 38 : 28), cy = h * 0.56, L = h * 0.6;
  sky(img, ['#1a2348', '#2f3a6c', '#5a5f94', '#9a8cb0', '#e6bca8']);
  // rays from above
  for (let i = -3; i <= 3; i++) paint(img, poly([[cx + i * 2, -2], [cx + i * h * 0.5 - 4, h], [cx + i * h * 0.5 + 5, h]]), (x, y) => (dither(x, y) < 0.34 - (y / h) * 0.2 ? '#ffe9b8' : null));
  glow(img, cx, cy, h * 0.7, ['#b8a4bc', '#ffe9c8']);
  wings(img, cx, cy + L * 0.14, L, ['#e6eaf5', '#f7f8ff', '#ffffff', '#a3aece'], '#3c4470');
  const hy = h * 0.2; paint(img, minus(ell(cx, hy, 5.4 * h / 28, 2 * h / 28), ell(cx, hy, 5.4 * h / 28 - 1.6, 2 * h / 28 - 1)), '#ffd25a'); paint(img, and(minus(ell(cx, hy, 5.4 * h / 28, 2 * h / 28), ell(cx, hy, 5.4 * h / 28 - 1.6, 2 * h / 28 - 1)), rect(0, 0, w, hy)), '#fff3c0');
  // a floor of cloud
  const floor = (y, R, cols) => bank(img, Array.from({ length: Math.ceil(w / R) + 2 }, (_, i) => [i * R, y + (r() - 0.5) * R * 0.6, R * (0.7 + r() * 0.6)]), (px, py, e) => cols[e], -1);
  floor(h * 0.96, h * 0.12, ['#f6d8d4', '#d8b4c8', '#b89abc']); floor(h * 1.06, h * 0.13, ['#ffffff', '#fbeaec', '#ecd2dc']);
  scatter(img, r, w / 16, (q) => [M.feather, q() < 0.5 ? '#ffffff' : '#c9cfe6'], { x0: w * 0.1, y0: h * 0.1, y1: h * 0.75 });
  scatter(img, r, w / 20, () => [M.twinkle, '#fff0b0'], { y1: h * 0.6 });
  return img;
};

S.cyberpunk = (w, h) => {
  const img = new Img(w, h), r = rng(131), c = isCard(h), k = h / 28, st = Math.round(h * 0.7);
  sky(img, ['#0d0628', '#210a48', '#4a1068', '#8c1a7c', '#e0408c'], st);
  // a big striped sun, half down behind the city: the skyline stays low in front of it
  const sx = w - (c ? 47 : 46), sy = h * 0.4, R = h * 0.36;
  glow(img, sx, sy, R * 1.6, ['#7a1a80', '#b82a84']);
  paint(img, circ(sx, sy, R), (x, y) => { const t = (y - sy + R) / (2 * R), n = Math.floor((y - sy) / k); return t > 0.55 && n % 3 === 0 ? null : t < 0.35 ? '#fff07a' : t < 0.6 ? '#ffb84a' : t < 0.8 ? '#ff8250' : '#ff5a78'; });
  const inSun = (x, W) => x + W > sx - R - 1 && x < sx + R + 1;
  const towers = (n, lo, hi, low, col, lit, wins) => { let x = -2; while (x < w) { const W = Math.round((4 + r() * n) * Math.min(k, 1.5)), sun = inSun(x, W), H = Math.round(h * (sun ? low * (0.5 + r() * 0.5) : lo + r() * (hi - lo))), y = st - H; paint(img, rect(x, y, x + W, st), col); if (!sun && r() < 0.35) paint(img, rect(x + W / 2, y - 3 * k, x + W / 2 + 1, y), col); if (lit) for (let j = y; j < st; j++) img.set(x, j, lit); for (let j = y + 2; j < st - 1; j += 2) for (let i = x + 2; i < x + W - 1; i += 2) if (r() < wins) img.set(i, j, ['#5ff0ff', '#ffe27a', '#ff7ad0'][Math.floor(r() * 3)]); x += W + (r() < 0.3 ? 2 : 0); } };
  towers(5, 0.16, 0.44, 0.1, '#5a1670', null, 0.08); towers(7, 0.1, 0.34, 0.12, '#260b46', '#4a1a78', 0.34);
  // two big towers beside it, with neon signs
  const big = (x, W, H, neon, glyph) => { const y = st - H; paint(img, rect(x, y, x + W, st), '#120726'); for (let j = y; j < st; j++) { img.set(x, j, neon); } for (let i = x; i < x + W; i++) img.set(i, y, neon); for (let j = y + 3; j < st - 1; j += 3) for (let i = x + 7; i < x + W - 1; i += 2) if (r() < 0.55) img.set(i, j, '#ffe27a'); paint(img, rect(x + 2, y + 3, x + 6, y + 3 + glyph.length * 4), neon); glyph.forEach((g, q) => put(img, g, x + 3, y + 4 + q * 4, '#120726')); };
  const G = [[[0, 0], [1, 0], [0, 2]], [[0, 0], [1, 1], [0, 2]], [[1, 0], [0, 1], [1, 2]], [[0, 0], [1, 0], [1, 2]]];
  big(w - (c ? 18 : 19), 15, Math.round(h * 0.6), '#5ff0ff', c ? [...G, G[1]] : G.slice(0, 3)); big(w - (c ? 90 : 82), c ? 13 : 12, Math.round(h * 0.46), '#ff4fa8', c ? G : G.slice(0, 2));
  // flying cars
  [[0.16, 0.3, '#5ff0ff'], [0.4, 0.12, '#ffe27a'], [0.1, 0.14, '#ff7ad0']].forEach(([x, y, col]) => { const X = Math.round(w * x), Y = Math.round(h * y); for (let i = 0; i < 9 * k; i++) if (i < 4 || i % 2) img.set(X - i, Y, col); put(img, [[0, 0], [1, 0], [2, 0], [1, -1]], X, Y, '#ffffff'); });
  // the ground: a neon grid running to the horizon, with a road down the middle towards the sun
  const D = h - st;
  for (let y = st; y < h; y++) {
    const t = (y - st + 0.6) / D, half = 1.5 * k + t * 13 * k;
    for (let x = 0; x < w; x++) {
      const road = Math.abs(x + 0.5 - sx) < half, X = Math.abs(x + 0.5 - sx), step = (q) => 5 * k + 15 * k * q, n = Math.ceil(X / step(t + 0.5 / D) - 0.5);
      // a line covers every pixel it passes over in this row, so shallow ones stay unbroken
      const line = X < step(t + 1 / D) * n && X >= step(t) * n - 1 && n > 0 && (c || n < 4);
      img.set(x, y, road ? (Math.abs(Math.abs(x + 0.5 - sx) - half) < 1 ? '#5ff0ff' : '#160a2c') : line ? '#8a2a9c' : t < 0.25 ? '#34104e' : '#1e0a3a');
    }
  }
  const rows = c ? [0, 2, 5, 10] : [0, 2, 5];
  rows.forEach((d, i) => { for (let x = 0; x < w; x++) { const t = (d + 0.6) / D; if (Math.abs(x + 0.5 - sx) > 1.5 * k + t * 13 * k) img.set(x, st + d, i ? '#8a2a9c' : '#5a1a78'); } });
  (c ? [[2, 1, 1], [5, 2, 1], [9, 3, 2], [14, 3, 2]] : [[1, 1, 1], [4, 2, 1], [7, 1, 2]]).forEach(([y, H, W]) => paint(img, rect(Math.round(sx - W / 2), st + y, Math.round(sx - W / 2) + W, st + y + H), '#ffe27a'));
  return img;
};

S.aurora = (w, h) => {
  const img = new Img(w, h), r = rng(149), c = isCard(h), k = h / 28;
  sky(img, ['#04091a', '#071428', '#0b2238', '#123850']);
  stars(img, r, h * 0.6, '#5a7aa0', '#ffffff');
  // curtains of light: a wavy lower edge, bright there and thinning out upwards
  const curtain = (base, amp, f, p, H, cols) => { for (let x = 0; x < w; x++) { const e = base + amp * Math.sin(x * f + p) + amp * 0.5 * Math.sin(x * f * 2.3 + p), len = H * (0.75 + 0.25 * Math.sin(x * 0.9 + p) * Math.sin(x * 0.37)); for (let y = Math.max(0, Math.floor(e - len)); y <= e; y++) { const t = (e - y) / len; if (dither(x, y) < 1.05 - t) img.set(x, y, cols[Math.min(cols.length - 1, Math.floor((t * 1.1 + dither(x + 1, y) * 0.25) * cols.length))]); } } };
  curtain(h * 0.46, h * 0.09, 0.06, 2.2, h * 0.44, ['#3a7ad0', '#5a4ac0', '#6a3aa8', '#4a2a80']);
  curtain(h * 0.64, h * 0.1, 0.05, 0.4, h * 0.56, ['#c8ffd8', '#5af0a0', '#2ec890', '#1f8f90', '#2a5a9a']);
  // dark mountains with a little snow on the tops, and a lake that carries the light
  const lake = Math.round(h * 0.86), peak = (x) => h * 0.74 + h * 0.08 * Math.sin(x * 0.08) + h * 0.045 * Math.sin(x * 0.21 + 1);
  for (let x = 0; x < w; x++) { const t = Math.round(peak(x)); for (let y = t; y < lake; y++) img.set(x, y, y === t ? (t < h * 0.72 ? '#dff2fa' : '#3f7a90') : '#143044'); }
  for (let y = lake; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.sin(x * 0.5 + y * 2.1) + Math.sin(x * 0.17 - y * 1.2); img.set(x, y, y === lake ? '#2c6a78' : v > 1 ? '#5af0a0' : v > 0.35 ? '#1f8f90' : '#0c2a3c'); }
  // three pines on the shore
  const pine = (x, foot, H) => { for (let t = 0; t < 3; t++) { const y0 = foot - H + t * H * 0.26, hh = H * 0.42, ww = H * (0.17 + t * 0.075), m = poly([[x, y0], [x + ww, y0 + hh], [x - ww, y0 + hh]]); paint(img, m, (px, py) => (px < x && !m(px + 0.5, py - 0.5) ? '#8fd8d0' : px < x ? '#1a4a48' : '#0f3034')); } paint(img, rect(x - 0.8, foot - H * 0.08, x + 0.8, foot + 1), '#1a1218'); };
  const shore = (x) => h * 1.02 - h * 0.12 / (1 + Math.exp(-(x - (w - 30 * Math.min(k, 1.4))) / (4 * k)));
  for (let x = 0; x < w; x++) for (let y = Math.round(shore(x)); y < h; y++) img.set(x, y, y === Math.round(shore(x)) ? '#dff2fa' : '#7fb0c4');
  [[-7, 0.62], [-18, 0.42], [-26, 0.3]].forEach(([x, H]) => { const X = w + x * Math.min(k, 1.5); pine(X, shore(X) + 1, h * H); });
  return img;
};

S.hotspring = (w, h) => {
  const img = new Img(w, h), r = rng(163), c = isCard(h), k = h / 28, wy = Math.round(h * 0.6), cx = w - (c ? 44 : 34);
  sky(img, ['#1c1838', '#3a2654', '#6e3a64', '#b85e64', '#f0985e'], wy);
  ridge(img, h * 0.46, [[h * 0.09, 0.07, 1], [h * 0.04, 0.17, 0]], '#4a2c58', '#8a4c6a');
  ridge(img, h * 0.54, [[h * 0.03, 0.14, 3]], '#2e1e40');
  // steaming water
  for (let y = wy; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.sin(x * 0.42 + y * 1.9) + Math.sin(x * 0.17 - y * 0.9); img.set(x, y, y === wy ? '#d8fff4' : v > 1.15 ? '#a8f0e4' : dither(x, y) < (y - wy) / (h - wy) ? '#2a8a98' : '#48b4b4'); }
  // a paper lantern on a post
  const lx = w - (c ? 11 : 9), ly = h * 0.3; glow(img, lx, ly, h * 0.34, ['#e07a4a', '#ffc86a']); paint(img, rect(lx - 0.6, h * 0.12, lx + 0.8, wy + 2), '#2a1620');
  art(img, [{ mask: ell(lx, ly, 3.2 * k, 3.6 * k), base: '#ff9a4a', hi: '#ffe08a', sh: '#d8542a' }], '#4a1c1c'); paint(img, rect(lx - 2.4 * k, ly - 0.6, lx + 2.4 * k, ly + 0.6), '#d8542a');
  // the capybara, up to its shoulders, orange on its head
  const s = k * 1.12, ox = cx - 9 * s, oy = wy - 10.4 * s;
  art(img, [
    { mask: at(or(ell(12.5, 11, 6.6, 4.6), rect(8, 8, 15, 13)), ox, oy, s), base: '#a8713f', hi: '#c98f57', sh: '#7c4e2a' },
    { mask: at(circ(10, 3.6, 1.5), ox, oy, s), base: '#7c4e2a', hi: '#a8713f' },
    { mask: at(or(rect(2, 4.6, 9, 10.6), ell(7.6, 7.4, 4.2, 4.2), ell(2.6, 7.6, 1.8, 3)), ox, oy, s), base: '#b98049', hi: '#d9a36a', sh: '#8f5c32' },
    { mask: at(rect(0.8, 6, 2, 8.2), ox, oy, s), base: '#4a2c1c', flat: true },
    { mask: at(rect(5, 6, 7.2, 7), ox, oy, s), base: '#2e1a10', flat: true },
    { mask: at(circ(6.8, 1.7, 2), ox, oy, s), base: '#ff9a2e', hi: '#ffc86a', sh: '#e06a14' },
    { mask: at(rect(6.6, -1, 8.4, 0.2), ox, oy, s), base: '#4cae4f', flat: true },
  ], '#2e1a10');
  for (let y = wy + 1; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.sin(x * 0.42 + y * 1.9) + Math.sin(x * 0.17 - y * 0.9), under = at(ell(10, 12, 8.6, 3.2), ox, oy, s)(x, y); img.set(x, y, under && (x + y) % 2 ? '#7a8a78' : v > 1.15 ? '#a8f0e4' : dither(x, y) < (y - wy) / (h - wy) ? '#2a8a98' : '#48b4b4'); }
  paint(img, rect(ox - s, wy + 1, ox + 20 * s, wy + 2), (x) => (x % 5 ? '#d8fff4' : null));
  // rocks at the edge
  [[cx - 24 * k, 5], [cx - 31 * k, 3.4], [w - 2, 6], [cx + 17 * k, 3]].forEach(([x, R]) => art(img, [{ mask: ell(x, h + 0.5, R * 1.5 * k, R * 0.95 * k), base: '#5a4c68', hi: '#9a86a0', sh: '#3a2e4a' }], '#1c1428'));
  // steam
  for (let i = 0; i < 7; i++) { const x = w * 0.28 + r() * w * 0.62, H = h * (0.2 + r() * 0.3); for (let j = 0; j < H; j++) if (j % 5 < 4) img.set(x + Math.round(Math.sin(j / (2.2 * k)) * 1.3), wy - 2 - j, j < H * 0.6 ? '#f6d8d0' : '#c08a94'); }
  return img;
};

// The cat is drawn pixel by pixel at each size: a face this small can't be left to shapes.
const CAT = {
  row: ['..k....k....', '..kk..kk....', '..kkkkkk....', '..kykkyk....', '..kkkkkk....', '...kkkk.....', '...kkkk.....', '..kkkkkk....', '..kkkkkk..kk', '..kkkkkkk..k', '..kkkkkkk..k', '..kkkkkkk.kk', '..kkkkkkkkk.'],
  card: [
    '...r.......k........', '...rk.....kk........', '...rkk...kkk........', '...rkkkkkkkk........', '..rkkkkkkkkkk.......', '..rkkkkkkkkkk.......', '..rkyykkkyykk.......', '..rkyvkkkvykk.......', '..rkkkkpkkkkk.......', '...rkkkkkkkk........', '....rkkkkkk.........', '....rkkkkkk.........',
    '...rkkkkkkkk........', '...rkkkkkkkkk.......', '...rkkkkkkkkk....kk.', '...rkkkkkkkkkk...rkk', '...rkkkkkkkkkk....kk', '...rkkkkkkkkkkk...kk', '...rkkkkkkkkkkk...kk', '...rkkkkkkkkkkk..kkk', '...rkkrkkkkkkkkkkkk.', '..rkkkrkkkkkkkkkkk..', '..rkkkkkkkkkkkkkk...'],
};
S.rooftops = (w, h) => {
  const img = new Img(w, h), r = rng(179), c = isCard(h), k = h / 28, cx = w - (c ? 38 : 30), cy = h * 0.42, R = h * 0.4;
  sky(img, ['#0a0a22', '#14143a', '#232058', '#3c2f78', '#5a4290']);
  stars(img, r, h * 0.6, '#6a66a8', '#ffffff');
  glow(img, cx, cy, R * 1.7, ['#322a6a', '#5a4a98']);
  paint(img, circ(cx, cy, R), (x, y) => ((x - cx + y - cy) / R + dither(x, y) * 0.5 > 1 ? '#e0c888' : '#fff0bc'));
  [[-0.6, -0.15, 0.15], [0.5, -0.45, 0.12], [0.62, 0.1, 0.16], [-0.45, 0.4, 0.1]].forEach(([dx, dy, q]) => paint(img, circ(cx + dx * R, cy + dy * R, R * q), '#ecd9a2'));
  // far town
  let x = 0; while (x < w) { const W = (8 + r() * 8) * k, top = h * (0.62 + r() * 0.1); paint(img, or(rect(x, top, x + W, h), poly([[x - 1, top], [x + W / 2, top - 4 * k], [x + W + 1, top]])), '#1d1846'); for (let i = 0; i < 2; i++) if (r() < 0.7) paint(img, rect(Math.floor(x + W * (0.25 + i * 0.4)), Math.floor(top + 2 * k), Math.floor(x + W * (0.25 + i * 0.4)) + 2, Math.floor(top + 2 * k) + 2), '#ffc85a'); x += W; }
  // the near roof, tiled
  const top = Math.round(h * 0.77); paint(img, (px, py) => py > top + Math.max(0, cx - 26 * k - px) * 0.5, (px, py) => { const row = Math.floor((py - top) / 3); return Math.floor(py - top) % 3 === 0 ? '#5a4a86' : (px + row * 3) % 6 === 0 ? '#120e2a' : '#2c2454'; });
  const chx = cx + 19 * k; paint(img, rect(chx, top - 6 * k, chx + 5 * k, top + 1), (px, py) => (Math.floor(py) % 3 === 0 ? '#1c1638' : '#4a3468')); paint(img, rect(chx - 1, top - 7 * k, chx + 5 * k + 1, top - 6 * k), '#6a4e88');
  // the cat, sitting against the moon
  const cat = c ? CAT.card : CAT.row, pal = { k: '#120e22', r: '#4a3c78', y: '#ffd84a', v: '#120e22', p: '#8a5a7a' };
  cat.forEach((row, y) => [...row].forEach((ch, i) => pal[ch] && img.set(Math.round(cx) - (c ? 9 : 6) + i, top - cat.length + 1 + y, pal[ch])));
  return img;
};

S.reef = (w, h) => {
  const img = new Img(w, h), r = rng(193), c = isCard(h), k = h / 28, cx = w - (c ? 44 : 34), cy = h * 0.42;
  sky(img, ['#3ad0d8', '#1fa0c4', '#1570a4', '#104c80', '#0c2f5c']);
  for (let i = 0; i < 6; i++) { const x = w * (0.2 + i * 0.16); paint(img, poly([[x, -1], [x + 5 * k, -1], [x - 9 * k, h], [x - 19 * k, h]]), (px, py) => (dither(px, py) < 0.42 - (py / h) * 0.42 ? '#8af0e8' : null)); }
  ridge(img, h * 0.8, [[h * 0.06, 0.1, 1], [h * 0.03, 0.27, 0]], '#0e2c56', '#1c4a7c');
  // coral: fans, tubes and weed on the sand
  ridge(img, h * 0.92, [[h * 0.02, 0.15, 0]], '#c8a878', '#f0d8a4');
  const branch = (x, y, len, a, col, hi) => { const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; paint(img, seg(x, y, x2, y2, Math.max(1.3, len * 0.28)), col); img.set(x2, y2 - 0.5, hi); if (len > 2.4 * k) { branch(x2, y2, len * 0.68, a - 0.55, col, hi); branch(x2, y2, len * 0.68, a + 0.5, col, hi); } };
  branch(w - 7 * k, h * 0.96, 4.6 * k, -1.6, '#ff5f8a', '#ffc0d0'); branch(w - 58 * Math.min(k, 1.3), h * 0.97, 3.8 * k, -1.5, '#ff8a3a', '#ffd08a'); branch(w - 21 * k, h * 0.98, 3 * k, -1.7, '#b070f0', '#e4c8ff');
  [[-14, 6], [-16, 4.4], [-47, 5], [-49, 6.4]].forEach(([x, H]) => art(img, [{ mask: rect(w + x * Math.min(k, 1.4) - k * 0.8, h * 0.96 - H * k * 0.8, w + x * Math.min(k, 1.4) + k * 0.8, h * 0.98), base: '#ffd04a', hi: '#fff0a0', sh: '#d8942a' }], '#6a3c14'));
  // the turtle, swimming left
  const s = k * 1.15, ox = cx - 8 * s, oy = cy - 7 * s, shell = and(ell(9, 7.6, 5.8, 4.4), rect(0, 0, 16, 8.6));
  art(img, [
    { mask: at(ell(13.8, 10, 2.2, 0.9, 0.6), ox, oy, s), base: '#5fb544', hi: '#8fd45a', sh: '#3f8a34' },
    { mask: at(ell(2, 6.6, 2.3, 1.7), ox, oy, s), base: '#8fd45a', hi: '#c4f08a', sh: '#5fb544' },
    { mask: at(ell(9, 8.7, 5.6, 1.1), ox, oy, s), base: '#e8d48a', hi: '#fff0b8', sh: '#b89a54' },
    { mask: at(shell, ox, oy, s), base: '#3f8a55', hi: '#7cc67a', sh: '#235c3a' },
    { mask: at(or(ell(6.4, 6.6, 1.3, 1.1), ell(9.4, 5.6, 1.5, 1.2), ell(12.2, 6.8, 1.1, 1)), ox, oy, s), base: '#6cbc6c', flat: true },
    { mask: at(ell(6, 11.4, 1.3, 3.4, 0.6), ox, oy, s), base: '#7ac84e', hi: '#b4ec7c', sh: '#4a9a3c' },
  ], '#0e3026');
  paint(img, at(rect(1, 5.8, 1.9, 6.8), ox, oy, s), '#0e3026');
  // little fish and bubbles
  [[-60, 0.3, '#ffb04a'], [-66, 0.42, '#ffb04a'], [-54, 0.5, '#ffb04a'], [-9, 0.2, '#ff7ab0'], [-13, 0.34, '#ff7ab0']].forEach(([x, y, col]) => put(img, M.fish, Math.round(w + x * Math.min(k, 1.35)), Math.round(h * y), col));
  scatter(img, r, w / 12, (q) => [q() < 0.4 ? [[1, 0], [0, 1], [2, 1], [1, 2]] : M.dot, '#c8fff8'], { x0: w * 0.2, y1: h * 0.75 });
  return img;
};

/** Kept for the build: scenes are saved without a built-in fade (the site fades them with a CSS mask). */
Object.defineProperty(S, 'solid', { enumerable: false, value: (make, w, h) => make(w, h) });

module.exports = S;
