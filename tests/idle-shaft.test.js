'use strict';
// The mineshaft never asks for a coin flip: from the first dig, a careful player can always find a safe cell.
// The checker here is exact and separate from the game's own: it lists every creeper layout that fits what is
// showing and only digs a cell that is safe in all of them.
require('./helpers');
const test = require('node:test');
const assert = require('node:assert');
const C = require('../assets/js/idle-core.js');
const D = require('../assets/js/idle-data.js');

const N = D.SHAFT.size, M = D.SHAFT.creepers;
const neigh = (k) => { const x = k % N, y = Math.floor(k / N), o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N) o.push(ny * N + nx); } return o; };

/** true when the board clears from `first` without ever guessing */
function noGuess(creepers, first) {
  const mine = new Set(creepers), open = new Set();
  const dig = (k) => { const st = [k]; while (st.length) { const q = st.pop(); if (open.has(q)) continue; open.add(q); if (!neigh(q).some((z) => mine.has(z))) neigh(q).forEach((z) => { if (!open.has(z)) st.push(z); }); } };
  if (mine.has(first)) return false;
  dig(first);
  const total = N * N;
  while (open.size < total - M) {
    // constraints from every open number that touches a closed cell
    const front = new Set(), cons = [];
    open.forEach((k) => {
      const cl = neigh(k).filter((z) => !open.has(z));
      if (!cl.length) return;
      cons.push({ cells: cl, n: neigh(k).filter((z) => mine.has(z)).length });
      cl.forEach((z) => front.add(z));
    });
    const F = [...front], idx = new Map(F.map((c, i) => [c, i]));
    const interior = total - open.size - F.length;
    const asn = new Array(F.length).fill(-1), mineIn = new Array(F.length).fill(0);
    let any = 0, interiorMineAlways0 = true, interiorAlwaysFull = true;
    const check = () => cons.every((c) => { let m = 0, u = 0; c.cells.forEach((z) => { const v = asn[idx.get(z)]; if (v === 1) m++; else if (v === -1) u++; }); return m <= c.n && m + u >= c.n; });
    const rec = (i, used) => {
      if (used > M) return;
      if (i === F.length) {
        const rest = M - used; if (rest < 0 || rest > interior) return;
        any++; F.forEach((_, j) => { mineIn[j] += asn[j]; });
        if (rest > 0) interiorMineAlways0 = false; if (rest < interior) interiorAlwaysFull = false;
        return;
      }
      for (const v of [0, 1]) { asn[i] = v; if (check()) rec(i + 1, used + v); }
      asn[i] = -1;
    };
    rec(0, 0);
    if (!any) return false;
    const safe = F.filter((_, j) => mineIn[j] === 0);
    if (safe.length) { safe.forEach((k) => { if (mine.has(k)) throw new Error('checker bug'); dig(k); }); continue; }
    if (interior && interiorMineAlways0) { for (let k = 0; k < total; k++) if (!open.has(k) && !front.has(k)) dig(k); continue; }
    return false;
  }
  return true;
}

test('the checker tells boards that need a guess from boards that do not', () => {
  // plain random layouts (the first dig and its neighbours kept clear): some need a guess, most do not
  let x = 99; const r = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
  let guess = 0, fine = 0;
  for (let t = 0; t < 300; t++) {
    const first = Math.floor(r() * N * N), near = new Set([first, ...neigh(first)]), cand = [];
    for (let k = 0; k < N * N; k++) if (!near.has(k)) cand.push([r(), k]);
    cand.sort((a, b) => a[0] - b[0]);
    if (noGuess(cand.slice(0, M).map((c) => c[1]), first)) fine++; else guess++;
  }
  assert.ok(guess > 10, 'random layouts include coin flips (' + guess + ')');
  assert.ok(fine > 100, 'and plenty that clear (' + fine + ')');
});

test('every mineshaft board clears from the first dig without a guess', () => {
  let boards = 0;
  for (let seed = 1; seed <= 25; seed++) for (let n = 0; n < 4; n++) for (const first of [0, 24, 3, 45, 17]) {
    const cr = C.shaftCreepers(seed * 7919, n, first);
    assert.equal(cr.length, M);
    assert.ok(!cr.includes(first), 'the first dig is safe');
    assert.ok(noGuess(cr, first), 'seed ' + seed * 7919 + ' shaft ' + n + ' first ' + first + ' needs a guess');
    boards++;
  }
  assert.equal(boards, 500);
});

test('the same shaft and first dig always give the same board', () => {
  assert.deepEqual(C.shaftCreepers(123, 5, 24), C.shaftCreepers(123, 5, 24));
});
