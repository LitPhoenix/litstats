'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const D = require('../assets/js/idle-data.js');

const ROOT = path.join(__dirname, '..');
const ART = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'js', 'idle-art.js'), 'utf8').replace(/^[\s\S]*?window\.IdleArt = /, '').replace(/;\s*$/, ''));

/** A small PNG reader (8-bit RGBA, no interlace), enough for the atlas. */
function readPng(file) {
  const b = fs.readFileSync(file); let p = 8, w = 0, h = 0; const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('ascii', p + 4, p + 8), data = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); assert.strictEqual(data[8], 8); assert.strictEqual(data[9], 6, 'RGBA'); }
    if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), px = Buffer.alloc(w * h * 4), bpp = 4, stride = w * 4;
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[y * stride + x - bpp] : 0, up = y ? px[(y - 1) * stride + x] : 0, c = x >= bpp && y ? px[(y - 1) * stride + x - bpp] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const q = a + up - c, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      px[y * stride + x] = v & 255;
    }
  }
  return { w, h, px };
}
const atlas = readPng(path.join(ROOT, ART.atlas));

test('the atlas has hard edges only: no half-see-through pixels', () => {
  let semi = 0; for (let i = 3; i < atlas.px.length; i += 4) if (atlas.px[i] !== 0 && atlas.px[i] !== 255) semi++;
  assert.strictEqual(semi, 0);
  assert.strictEqual(atlas.w, ART.aw); assert.strictEqual(atlas.h, ART.ah);
});

test('every sprite keeps to 16 colours and sits inside the atlas', () => {
  Object.entries(ART.map).forEach(([name, [x, y, w, h]]) => {
    assert.ok(x + w <= atlas.w && y + h <= atlas.h, name);
    const cols = new Set();
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const o = (j * atlas.w + i) * 4; if (atlas.px[o + 3]) cols.add(atlas.px.readUInt32BE(o)); }
    assert.ok(cols.size <= 16 || name === 'cloud', name + ' uses ' + cols.size + ' colours');
    assert.ok(cols.size > 0, name + ' is empty');
  });
});

test('every picture the game data names is in the atlas', () => {
  const need = new Set();
  D.ACH.forEach((a) => need.add(a.i));
  D.GAMES.forEach((g) => need.add(g.icon));
  D.ITEMS.forEach((it) => need.add('it_' + it.id));
  D.MARKS.forEach((m) => need.add('mk_' + m.id));
  D.ORES.forEach((o) => need.add('ore_' + o.id));
  ['fr_task_on', 'fr_task_off', 'fr_goal_on', 'fr_goal_off', 'fr_challenge_on', 'fr_challenge_off', 'lamp_on', 'lamp_off', 'bobber', 'it_rtorch',
    'ing0', 'ing1', 'ing2', 'ing3', 'ing4', 'ing5'].forEach((k) => need.add(k));
  const missing = [...need].filter((k) => !ART.map[k]);
  assert.deepStrictEqual(missing, []);
});

test('the leaderboard banner is red, green and blue', () => {
  const [x, y] = ART.map.i_banner, at = (i, j) => { const o = ((y + j) * atlas.w + x + i) * 4; return [atlas.px[o], atlas.px[o + 1], atlas.px[o + 2]]; };
  const top = at(7, 4), mid = at(7, 7), low = at(7, 10);
  assert.ok(top[0] > top[1] && top[0] > top[2], 'red on top'); assert.ok(mid[1] > mid[0] && mid[1] > mid[2], 'green'); assert.ok(low[2] > low[0] && low[2] > low[1], 'blue');
});

test('every sprite name the page files spell out is in the atlas', () => {
  const PREFIX = /^(i_|it_|mk_|fr_|ore_|fk_|pick_|bg_|lamp_|moon\d|ing\d|crack\d|miner\d)/;
  const SOLO = new Set(['pick', 'jerry', 'chest', 'creeper', 'sheep', 'bed', 'bedx', 'cave', 'sel', 'missing', 'cloud', 'bobber', 'tnt']);
  const missing = [];
  ['idle.js', 'idle-panels.js', 'idle-games.js', 'idle-adventure.js'].forEach((f) => {
    const src = fs.readFileSync(path.join(ROOT, 'assets', 'js', f), 'utf8');
    for (const m of src.matchAll(/'([a-z][a-z0-9_]*)'/g)) {
      const k = m[1];
      if (k.endsWith('_') || !(PREFIX.test(k) || SOLO.has(k))) continue; // 'it_' + id is built at run time
      if (/^fr_(task|goal|challenge)$/.test(k)) continue;
      if (!ART.map[k]) missing.push(f + ': ' + k);
    }
  });
  assert.deepStrictEqual(missing, []);
});

test('the art build leaves nothing behind that a ship would publish', () => {
  const { execFileSync } = require('child_process');
  let fresh;
  try { fresh = execFileSync('git', ['ls-files', '-z', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean); } catch (e) { return; } // no git: nothing to ship
  const junk = fresh.filter((f) => /(^|\/)__pycache__\/|\.pyc$/.test(f));
  assert.deepStrictEqual(junk, [], 'add these to .gitignore');
});
