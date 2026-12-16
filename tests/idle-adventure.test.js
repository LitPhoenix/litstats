'use strict';
// Adventures, their puzzles, relics, prestige trials and the brewing colours.
require('./helpers');
const test = require('node:test');
const assert = require('node:assert');
const C = require('../assets/js/idle-core.js');
const D = require('../assets/js/idle-data.js');

/** Finds a way to turn the rail pieces so the cart reaches the chest (a plain search), or null. */
function solveRail(pz) {
  const n = pz.n, rot = pz.o.slice(), used = new Set();
  const STEP = { 1: [-1, 0, 4], 2: [0, 1, 8], 4: [1, 0, 1], 8: [0, -1, 2] };
  const go = (y, x, from) => {
    if (y < 0 || x < 0 || y >= n || x >= n || used.has(y * n + x)) return false;
    const i = y * n + x; used.add(i);
    for (let r = 0; r < 4; r++) {
      const m = C.RAIL[pz.t[i]][r]; if (!(m & from)) continue;
      const out = m & ~from; rot[i] = r;
      if (x === n - 1 && out === 2) { if (y === pz.r1) return true; continue; }
      const st = STEP[out]; if (st && go(y + st[0], x + st[1], st[2])) return true;
    }
    used.delete(i); return false;
  };
  return go(pz.r0, 0, 8) ? rot : null;
}
const stock = (s, bag) => Object.keys(bag).forEach((k) => { s.inv[k] = (s.inv[k] || 0) + bag[k]; });

test('brewing colours work like Wordle: green right slot, yellow wrong slot, grey not in it', () => {
  assert.deepStrictEqual(C.brewMarks([0, 1, 2, 3], [0, 2, 1, 5]), ['g', 'y', 'y', 'x']);
  assert.deepStrictEqual(C.brewMarks([1, 1, 2, 3], [1, 2, 1, 1]), ['g', 'y', 'y', 'x']);
  assert.deepStrictEqual(C.brewMarks([4, 4, 4, 4], [4, 0, 4, 1]), ['g', 'x', 'g', 'x']);
  assert.deepStrictEqual(C.brewMarks([0, 1, 2, 3], [0, 1, 2, 3]), ['g', 'g', 'g', 'g']);
});

test('every rail puzzle starts unsolved and can be solved', () => {
  for (let n = 4; n <= 7; n++) for (let seed = 1; seed <= 60; seed++) {
    const pz = C.railMake(n, seed * 7919 + n);
    assert.strictEqual(C.railCheck(pz, pz.o), false, 'already solved: n ' + n + ' seed ' + seed);
    const sol = solveRail(pz);
    assert.ok(sol, 'no way through: n ' + n + ' seed ' + seed);
    assert.ok(C.railCheck(pz, sol));
  }
});

test('the rail check refuses bad answers', () => {
  const pz = C.railMake(5, 42), sol = solveRail(pz);
  assert.strictEqual(C.railCheck(pz, sol.slice(0, 10)), false);
  assert.strictEqual(C.railCheck(pz, 'nope'), false);
  assert.strictEqual(C.railCheck(pz, null), false);
});

test('a picture puzzle keeps only the numbers, and any picture that fits them counts', () => {
  const n = 6, g = []; for (let i = 0; i < n * n; i++) g.push((i * 7 + 3) % 5 < 3 ? 1 : 0);
  const pz = C.pixClues(g, n);
  assert.ok(C.pixCheck(pz, g));
  const bad = g.slice(); bad[7] = 1 - bad[7];
  assert.strictEqual(C.pixCheck(pz, bad), false);
  const made = C.pixMake(8, 1234);
  assert.deepStrictEqual(Object.keys(made).sort(), ['cols', 'k', 'n', 'rows']);
  assert.strictEqual(C.pixCheck(made, []), false);
});

test('an adventure pays its supplies, takes real time and waits for its puzzle', () => {
  const s = C.fresh(77); s.pres = 1; stock(s, { torch: 4, cod: 2 });
  const T0 = 1_800_000_000_000;
  assert.strictEqual(C.advStart(s, 'a_ravine', T0, 5), false, 'the ravine needs the well first');
  assert.ok(C.advStart(s, 'a_well', T0, 99));
  assert.strictEqual(s.inv.torch || 0, 0); assert.strictEqual(s.inv.cod || 0, 0);
  assert.strictEqual(C.advStart(s, 'a_well', T0, 99), false, 'one at a time');
  const early = C.advClaim(s, [], T0 + 60000);
  assert.ok(early.wait > 0);
  const later = T0 + 20 * 60000;
  assert.deepStrictEqual(C.advClaim(s, s.av.pz.o, later), { wrong: true });
  const got = C.advClaim(s, solveRail(s.av.pz), later);
  assert.ok(got.ok); assert.strictEqual(s.inv.map_scrap, 1); assert.strictEqual(s.adv.a_well, 1);
  assert.strictEqual(s.av, null); assert.strictEqual(C.stat(s, 'advs'), 1);
});

test('turning back loses the supplies and finds nothing', () => {
  const s = C.fresh(78); s.pres = 1; stock(s, { torch: 4, cod: 2 });
  assert.ok(C.advStart(s, 'a_well', 1, 3));
  assert.ok(C.advQuit(s)); assert.strictEqual(s.av, null); assert.strictEqual(C.advTotal(s), 0); assert.strictEqual(s.inv.torch || 0, 0);
});

test('every adventure can be reached, and every supply and relic part exists somewhere', () => {
  const ids = new Set([...D.ITEMS.map((i) => i.id), ...D.ORES.map((o) => o.id)]);
  D.ADVS.forEach((a) => {
    assert.ok(!a.after || D.ADVS.find((b) => b.id === a.after && b.pres <= a.pres), a.id);
    Object.keys(a.supplies).concat(Object.keys(a.reward)).forEach((k) => assert.ok(ids.has(k), a.id + ' ' + k));
  });
  D.RELICS.forEach((r) => Object.keys(r.cost).forEach((k) => assert.ok(ids.has(k), r.id + ' ' + k)));
});

test('a relic is paid for once, kept through prestige and works', () => {
  const s = C.fresh(79); s.pres = 2; s.gens[0] = 5;
  const before = C.allMult(s);
  assert.strictEqual(C.buyRelic(s, 'r_lantern'), false, 'not enough to make it');
  stock(s, { torch: 32, iron_ingot: 8, map_scrap: 1 });
  assert.ok(C.buyRelic(s, 'r_lantern'));
  assert.strictEqual(C.buyRelic(s, 'r_lantern'), false, 'only once');
  assert.ok(Math.abs(C.allMult(s) / before - 1.1) < 1e-9);
  const low = C.fresh(80); low.pres = 1; stock(low, { torch: 32, iron_ingot: 8, map_scrap: 1 });
  assert.strictEqual(C.buyRelic(low, 'r_lantern'), false, 'needs Prestige 2');
  s.life = 1e300; s.pres = 1; // past the ore, the trials still stand in the way
  assert.strictEqual(C.canPrestige(s), false);
});

test('prestige asks for its trials as well as ore, and takes the hand-ins', () => {
  const s = C.fresh(81); s.pres = 2; s.life = 1e300;
  const left = C.trialsLeft(s).map((x) => x.key).sort();
  assert.deepStrictEqual(left, ['adv:a_ravine', 'advs', 'g:fish:w', 'give:cod', 'made:furnace', 'pk'].sort());
  assert.strictEqual(C.prestige(s), false);
  s.pk = 2; s.made.furnace = 1; s.adv = { a_well: 1, a_ravine: 1 }; s.g.fish.w = 2; stock(s, { cod: 7 });
  assert.deepStrictEqual(C.trialsLeft(s), []);
  assert.ok(C.prestige(s));
  assert.strictEqual(s.pres, 3); assert.strictEqual(s.inv.cod, 2, 'five cod handed in');
});

test('a player far ahead still owes every earlier trial, but only this prestige\'s hand-ins', () => {
  const s = C.fresh(82); s.pres = 30; s.life = 1e300;
  const keys = C.trialsFor(s).map((x) => x.key);
  ['pk', 'made:furnace', 'mark:temple', 'rl', 'g:brew:w', 'adv:a_deep', 'advs', 'wins'].forEach((k) => assert.ok(keys.includes(k), k));
  assert.ok(!keys.includes('give:cod'), 'old hand-ins are not asked again');
  assert.ok(keys.includes('give:ancient_coin') && keys.includes('give:void_pearl'));
  const advs = C.trialsFor(s).find((x) => x.key === 'advs');
  assert.ok(advs.need > 36, 'more adventures past Prestige 20: ' + advs.need);
});

test('the first prestige asks only for ore (guests stop there)', () => {
  const s = C.fresh(83); s.life = C.prestigeMin(s);
  assert.deepStrictEqual(C.trialsLeft(s), []);
  assert.ok(C.canPrestige(s));
  assert.ok(Math.abs(Math.log10(C.prestigeMin(s)) - D.PRESTIGE.need[0]) < 1e-9);
});

test('new adventure and relic achievements count real progress', () => {
  const s = C.fresh(84); s.adv = { a_well: 1 }; s.rl = D.RELICS.map((r) => r.id);
  C.checkAch(s);
  ['av1', 'rl1', 'rl5', 'rlall'].forEach((id) => assert.ok(s.ach.includes(id), id));
  assert.ok(!s.ach.includes('av10'));
});
