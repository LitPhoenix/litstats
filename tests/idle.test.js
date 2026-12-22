'use strict';
require('./helpers');
const test = require('node:test');
const assert = require('node:assert');
const C = require('../assets/js/idle-core.js');
const D = require('../assets/js/idle-data.js');

const T0 = 1_700_000_000_000;
function player(seed = 12345) { const s = C.fresh(seed); s.t = T0; return s; }
const BED = D.ORES.findIndex((o) => o.timed);

test('rnd is deterministic and spread over [0,1)', () => {
  assert.strictEqual(C.rnd(7, 3, 1), C.rnd(7, 3, 1));
  assert.notStrictEqual(C.rnd(7, 3, 1), C.rnd(7, 4, 1));
  let lo = 1, hi = 0, sum = 0;
  for (let i = 0; i < 5000; i++) { const r = C.rnd(99, i, 1); lo = Math.min(lo, r); hi = Math.max(hi, r); sum += r; }
  assert.ok(lo >= 0 && hi < 1);
  assert.ok(Math.abs(sum / 5000 - 0.5) < 0.03);
});

test('ore drops follow the weights and gate by tier', () => {
  const counts = {};
  for (let i = 0; i < 20000; i++) { const id = D.ORES[C.oreAt(5, i, 0, 0)].id; counts[id] = (counts[id] || 0) + 1; }
  assert.ok(counts.stone > counts.coal && counts.coal > counts.iron);
  assert.ok(!counts.quartz && !counts.dragon);
  const t2 = {}; for (let i = 0; i < 200000; i++) { const id = D.ORES[C.oreAt(5, i, 2, 8)].id; t2[id] = 1; }
  assert.ok(t2.quartz && t2.chorus);
});

test('bedrock never shows up before Prestige 1', () => {
  for (let i = 0; i < 300000; i++) assert.notStrictEqual(C.oreAt(3, i, 0, 0), BED);
  let seen = 0; for (let i = 0; i < 300000; i++) if (C.oreAt(3, i, 0, 1) === BED) seen++;
  assert.ok(seen > 20, 'bedrock appears from P1: ' + seen);
});

test('bedrock needs breaking power 7, and a human click rate', () => {
  assert.ok(!C.bedrockPossible(5)); assert.ok(!C.bedrockPossible(6.99));
  assert.ok(C.bedrockPossible(7)); assert.ok(C.bedrockPossible(12));
  const bed = D.ORES[BED];
  assert.ok(Math.ceil(bed.hard / 7) <= D.RULES.clickLimit * bed.timed, 'power 7 can just make it');
  assert.ok(Math.ceil(bed.hard / 7) > (1000 / D.RULES.keyRepeatMs) * bed.timed, 'holding a key with power 7 cannot');
  assert.ok(D.RULES.clickLimit < D.RULES.clicksPerSec);
});

test('generator cost: bulk cost equals buying one at a time', () => {
  let one = 0; for (let i = 0; i < 12; i++) one += C.genCost(2, 4 + i);
  assert.ok(Math.abs(one - C.genRun(2, 4, 12)) < 1e-6 * one);
  const k = C.maxAfford(1, 3, 5000);
  assert.ok(C.genRun(1, 3, k) <= 5000 && C.genRun(1, 3, k + 1) > 5000);
});

test('buying works, and refuses what cannot be afforded', () => {
  const s = player();
  assert.strictEqual(C.buyGen(s, 0, 1), 0);
  s.ore = 100; assert.strictEqual(C.buyGen(s, 0, 1), 1);
  assert.strictEqual(s.gens[0], 1); assert.ok(C.rate(s) > 0);
  s.ore = 0; assert.strictEqual(C.buyUp(s, 'g0a'), false);
});

test('milestones double output and synergies light up', () => {
  const s = player(); s.gens[1] = 10; const a = C.genRate(s, 1);
  s.gens[1] = 9; const b = C.genRate(s, 1);
  assert.ok(a / 10 > 1.9 * (b / 9));
  s.gens[1] = 5; s.gens[2] = 5;
  assert.ok(C.synLit(s).length >= 1);
});

test('prestige needs a run worth resetting and keeps what it should', () => {
  const s = player(); assert.strictEqual(C.prestige(s), false);
  const L = C.prestigeMin(s) * 4; s.life = L; s.gens[0] = 9; s.charms.push('clover'); s.dust = 7; s.inv.log = 3;
  assert.ok(C.prestige(s));
  assert.strictEqual(s.pres, 1); assert.strictEqual(s.tok, Math.floor(Math.pow(L / D.PRESTIGE.div, D.PRESTIGE.exp)));
  assert.strictEqual(s.gens[0], 0); assert.strictEqual(s.life, 0);
  assert.deepStrictEqual(s.charms, ['clover']); assert.strictEqual(s.dust, 7); assert.strictEqual(s.inv.log, 3);
});

test('a guest linking at P1 keeps only an honest first prestige', () => {
  const g = player(); g.tok = 9999; g.ach = ['br0', 'pr5', 'o_dragon', 'li0'];
  const s = C.importGuest(g, 77);
  assert.strictEqual(s.tok, D.PRESTIGE.importCap); assert.strictEqual(s.pres, 1);
  assert.ok(s.ach.includes('br0') && s.ach.includes('li0'));
  assert.ok(!s.ach.includes('pr5') && !s.ach.includes('o_dragon'));
});

/* ---------- crates ---------- */
test('crates: the reward is the same whatever you own, and only unopened ones open', () => {
  const a = player(9), b = player(9);
  assert.strictEqual(C.openCrate(a), null);
  for (let n = 0; n < 300; n++) assert.deepStrictEqual(C.crateReward(9, n), C.crateReward(9, n));
  b.charms = D.CHARMS.map((c) => c.id);
  a.cr = 3; b.cr = 3;
  const ra = [C.openCrate(a), C.openCrate(a), C.openCrate(a)].map((r) => r.type + (r.id || '')), rb = [C.openCrate(b), C.openCrate(b), C.openCrate(b)].map((r) => r.type + (r.id || ''));
  assert.deepStrictEqual(ra, rb);
  assert.strictEqual(C.unopened(a), 0); assert.strictEqual(C.openCrate(a), null);
});

test('crates: a charm you already have becomes dust', () => {
  let n = 0; while (C.crateReward(4, n).type !== 'charm') n++;
  const rw = C.crateReward(4, n), s = player(4); s.opened = n; s.cr = n + 1; s.charms = [rw.id];
  const got = C.openCrate(s);
  assert.strictEqual(got.dup, D.CHARMS.find((c) => c.id === rw.id).dd);
  assert.deepStrictEqual(s.charms, [rw.id]); assert.strictEqual(s.dust, got.dup);
});

test('crates: charms repeat and the last few are rare', () => {
  const seen = {}; let charm = 0, all = 0;
  for (let n = 0; n < 200000; n++) { const r = C.crateReward(77, n); all++; if (r.type === 'charm') { charm++; seen[r.id] = (seen[r.id] || 0) + 1; } }
  assert.ok(Math.abs(charm / all - D.CRATE.charm) < 0.005, 'charm share ' + charm / all);
  const rare = ['totem', 'trident', 'heart'].reduce((a, k) => a + (seen[k] || 0), 0);
  assert.ok(rare / charm < 0.1, 'last three ' + rare / charm);
  assert.ok(seen.clover > seen.heart * 10);
});

test('enchantments and karma charge their currency', () => {
  const s = player(); assert.strictEqual(C.buyEnch(s, 'eff'), false);
  s.dust = 100; assert.ok(C.buyEnch(s, 'eff')); assert.strictEqual(s.ench.eff, 1); assert.ok(s.dust < 100);
  assert.strictEqual(C.buyKarma(s, 'k_head'), false);
  s.pres = 1; assert.ok(C.buyKarma(s, 'k_head')); assert.strictEqual(C.buyKarma(s, 'k_click'), false);
});

test('achievements are recomputed and egg AP is bounded by what exists', () => {
  const s = player(); s.breaks = 600; s.all = 2e7; s.gens[0] = 30;
  C.checkAch(s);
  ['br0', 'br1', 'li0', 'li1', 'g0_0', 'g0_1'].forEach((id) => assert.ok(s.ach.includes(id), id));
  assert.ok(C.addEgg(s, 'moon')); assert.ok(!C.addEgg(s, 'moon')); assert.ok(!C.addEgg(s, 'nope'));
  const total = D.EGGS.reduce((a, e) => a + e.ap, 0);
  D.EGGS.forEach((e) => C.addEgg(s, e.id));
  const fromEggs = C.points(s) - D.ACH.filter((a) => s.ach.includes(a.id)).reduce((a, x) => a + x.ap, 0);
  assert.strictEqual(fromEggs, total);
});

test('achievements: only Stone Age comes in the first minute, and every tier is a real step up', () => {
  const s = player(); s.ore = 0;
  for (let sec = 0; sec < 60; sec++) { C.tick(s, 1); for (let c = 0; c < 6; c++) { s.clicks++; if (s.clicks % C.hitsFor(s, C.nextBlock(s)) === 0) C.breakBlock(s); } if (s.ore >= C.genCost(0, s.gens[0])) C.buyGen(s, 0, 1); }
  const got = C.checkAch(s).map((a) => a.id).filter((id) => id !== 'g0_0');
  assert.deepStrictEqual(got, ['br0']);
  const by = {}; D.ACH.forEach((a) => { (by[a.s] = by[a.s] || []).push(a.n); });
  Object.keys(by).forEach((k) => { const l = by[k]; for (let i = 1; i < l.length; i++) assert.ok(l[i] >= l[i - 1] * (k === 'bed' ? 10 : 2) || /^(pk|pres|g:notes:best|known|syn|charms|ups|ench|enchmax|g:shaft:w|g:brew:w|g:lamps:w|xw:rush|quests|lore|mark:)/.test(k) || k === 'gmin', k + ' ' + l); });
  assert.ok(D.ACH.some((a) => a.id === 'xrush' && a.s === 'xw:rush' && a.f === 'c'), 'two hour raid achievement');
  assert.ok(D.ACH.filter((a) => a.f === 'c').length >= 25, 'plenty of hard ones');
  D.ACH.forEach((a) => { assert.ok(['t', 'g', 'c'].includes(a.f), a.id); assert.ok(a.i, a.id); assert.ok(!/[–—]/.test(a.name + a.desc), a.id); });
  assert.strictEqual(new Set(D.ACH.map((a) => a.id)).size, D.ACH.length, 'ids are unique');
});

test('P1 is reachable in a sensible time by an honest player', () => {
  const s = player(); s.ore = 0;
  let sec = 0;
  while (!C.canPrestige(s) && sec < 6 * 3600) {
    sec++; C.tick(s, 1);
    if (sec % 2 === 0) for (let k = 0; k < 2; k++) { s.clicks++; if (s.clicks % C.hitsFor(s, C.nextBlock(s)) === 0) { if (D.ORES[C.nextBlock(s)].timed) C.skipBlock(s); else C.breakBlock(s); } }
    if (C.forgeReady(s)) C.forgeUp(s);
    for (let i = D.GENS.length - 1; i >= 0; i--) { const k = C.maxAfford(i, s.gens[i], s.ore * 0.5); if (k) { C.buyGen(s, i, k); break; } }
    D.UPS.forEach((u) => { if (C.upAvailable(s, u) && s.ore > u.cost * 3) C.buyUp(s, u.id); });
  }
  assert.ok(sec > 600, 'too fast: ' + sec + 's');
  assert.ok(sec < 3 * 3600, 'too slow: ' + sec + 's');
});

test('raids: one at a time, not early, the result comes from the seed, and Rush wins are counted', () => {
  const a = player(31), b = player(31);
  a.gens[2] = 10; b.gens[2] = 10;
  assert.ok(C.expStart(a, 'dungeon', T0)); assert.ok(!C.expStart(a, 'rush', T0));
  assert.ok(C.expStart(b, 'dungeon', T0));
  assert.ok(C.expClaim(a, T0 + 60000).wait > 0);
  const ra = C.expClaim(a, T0 + 5 * 60000), rb = C.expClaim(b, T0 + 6 * 60000);
  assert.strictEqual(ra.win, rb.win); assert.ok(ra.ore > 0); assert.strictEqual(a.exp, null); assert.strictEqual(a.xn, 1);
  assert.strictEqual(C.expClaim(a, T0 + 9e9), null);
  assert.ok(!C.expStart(a, 'nope', T0));
  let wins = 0; for (let i = 0; i < 4000; i++) { const s = player(i + 1); s.gens[1] = 1; C.expStart(s, 'stronghold', T0); if (C.expClaim(s, T0 + 31 * 60000).win) wins++; }
  assert.ok(Math.abs(wins / 4000 - 0.6) < 0.04, 'win rate ' + wins / 4000);
  let seed = 1; for (;;) { const s = player(seed); C.expStart(s, 'rush', T0); const r = C.expClaim(s, T0 + 121 * 60000); if (r.win) { assert.strictEqual(s.xw.rush, 1); C.checkAch(s); assert.ok(s.ach.includes('xrush')); break; } seed++; }
});

test('each prestige asks for far more than the last', () => {
  const s = player();
  const a = C.prestigeMin(s); s.pres = 1; const b = C.prestigeMin(s); s.pres = 5; const c = C.prestigeMin(s);
  assert.ok(b >= a * 30 && c >= b * 30 * 30);
});

test('the forge spends mined ores, raises breaking power and is kept through prestige', () => {
  const s = player(); assert.strictEqual(C.forgeUp(s), false);
  assert.strictEqual(C.hitsFor(s, 0), 3);
  s.inv.stone = 40; assert.ok(C.forgeUp(s)); assert.strictEqual(s.pk, 1); assert.strictEqual(s.inv.stone, 8);
  assert.strictEqual(C.hitsFor(s, 0), 2);
  s.pk = 4; s.inv.debris = 9; s.inv.gold = 99; assert.strictEqual(C.forgeUp(s), false, 'netherite needs the Nether');
  s.pres = 4; assert.ok(C.forgeUp(s));
  s.life = C.prestigeMin(s) * 2; C.prestige(s); assert.strictEqual(s.pk, 5);
});

test('sockets: the right ore triples a generator, the clue is learned, and prestige empties them', () => {
  const s = player(); s.gens[3] = 10; const base = C.genRate(s, 3);
  assert.strictEqual(C.socket(s, 3, 'iron'), false, 'needs the ore');
  s.inv.coal = 99; s.inv.iron = 99;
  assert.strictEqual(C.socket(s, 3, 'coal').match, false); assert.ok(Math.abs(C.genRate(s, 3) / base - D.SOCK.any) < 1e-9);
  assert.strictEqual(C.socket(s, 3, 'iron').match, true); assert.ok(Math.abs(C.genRate(s, 3) / base - D.SOCK.match) < 1e-9);
  assert.deepStrictEqual(s.known, ['3:iron']); assert.ok(s.tried.includes('3:coal'));
  s.life = C.prestigeMin(s); C.prestige(s); assert.deepStrictEqual(s.sock, {}); assert.deepStrictEqual(s.known, ['3:iron']);
  assert.strictEqual(new Set(D.GENS.map((g) => g.fav)).size, D.GENS.length, 'every generator has its own ore');
});

/* ---------- time gates ---------- */
test('gate: one use per cooldown, with grace for a skewed clock', () => {
  const E = 600000, W = T0; // ten minutes, like a game cooldown (the clock grace is one minute)
  assert.deepStrictEqual(C.gate(0, W + 1000, 1, E, W, W + 5000), { n: 1, last: W + 1000 });
  assert.strictEqual(C.gate(W, W + 1000, 1, E, W, W + 5000).n, 0, 'still cooling down');
  assert.strictEqual(C.gate(W, W + E - 30000, 1, E, W, W + E).n, 1, 'inside the skew grace');
  assert.strictEqual(C.gate(W, W + 3 * E, 5, E, W, W + 3 * E).n, 3, 'three cooldowns, three uses');
  assert.strictEqual(C.gate(0, W - 3 * E, 1, E, W, W + 1000).n, 0, 'a start before this window is refused');
  assert.strictEqual(C.gate(0, W + 9e9, 1, E, W, W + 1000).last, W + 1000, 'never in the future');
});

/* ---------- saves across updates ---------- */
test('migrate: an older save is upgraded without losing anything', () => {
  const old = { v: 1, seed: 3, t: T0, gens: [1, 2, 3, 4, 5, 6, 7, 8], ups: ['g0a', 'zz_future'], ench: {}, karma: [], charms: ['clover', 'retired_charm'], skins: ['default'], ores: {}, ach: ['br0', 'gone_ach'], eggs: ['moon'],
    sh: 4, shB: 3, shT: T0 - 1000, shw: 2, inv: { stone: 5 } };
  const s = C.migrate(old);
  assert.strictEqual(s.v, C.VERSION);
  assert.deepStrictEqual(s.g.shaft, { n: 4, b: 3, t: T0 - 1000, w: 2, x: 0, best: 0, big: 0 });
  assert.ok(s.ach.includes('gone_ach') && s.charms.includes('retired_charm') && s.ups.includes('zz_future'), 'unknown ids are kept');
  assert.strictEqual(s.gens.length, D.GENS.length); assert.strictEqual(s.inv.stone, 5);
  const long = C.fresh(1); long.gens = D.GENS.map(() => 1).concat([7]); C.normalize(long);
  assert.strictEqual(long.gens.length, D.GENS.length + 1, 'never truncated');
  assert.ok(C.rate(s) > 0, 'unknown upgrades do not break the maths');
});

test('migrate: renamed ids follow ALIAS and retired achievements keep their AP', () => {
  D.ALIAS.ach.old_br0 = 'br0'; D.RETIRED.push({ id: 'gone', name: 'Gone', ap: 7 });
  try {
    const s = C.migrate({ v: 1, seed: 2, ach: ['old_br0', 'gone'], eggs: [] });
    assert.ok(s.ach.includes('br0') && !s.ach.includes('old_br0'));
    assert.strictEqual(C.points(s), D.ACH.find((a) => a.id === 'br0').ap + 7);
  } finally { delete D.ALIAS.ach.old_br0; D.RETIRED.pop(); }
});

test('raising a threshold never takes an earned achievement away', () => {
  const s = player(); s.breaks = 600; C.checkAch(s); assert.ok(s.ach.includes('br1'));
  const a = D.ACH.find((x) => x.id === 'br1'), n0 = a.n; a.n = 1e9;
  try { C.normalize(s); C.checkAch(s); assert.ok(s.ach.includes('br1')); assert.ok(C.points(s) >= a.ap); } finally { a.n = n0; }
});

test('DV: a fingerprint of the tables that changes when they do', () => {
  assert.strictEqual(typeof C.DV, 'string'); assert.strictEqual(C.DV, C.dataVersion());
  const g = D.GENS[0], c0 = g.cost; g.cost = c0 + 1;
  try { assert.notStrictEqual(C.dataVersion(), C.DV); } finally { g.cost = c0; }
  assert.strictEqual(C.dataVersion(), C.DV);
});

test('streams for new systems come from their id, not their position', () => {
  assert.strictEqual(C.streamOf('fish'), C.streamOf('fish'));
  assert.notStrictEqual(C.streamOf('fish'), C.streamOf('lamps'));
  assert.ok(C.streamOf('fish') > 100);
});

test('cheapest: on x10 the hint compares ten-packs, not single buys', () => {
  const s = player(); s.ore = 1e9; s.gens[0] = 60; s.ups = ['g0a'];
  const argmin = (k) => { let b = 0; for (let i = 1; i < D.GENS.length; i++) if (C.genRun(i, s.gens[i], k) < C.genRun(b, s.gens[b], k)) b = i; return b; };
  // with every upgrade bought, the hint is a generator pack of the chosen size, priced as that pack
  const all = C.clone(s); all.ups = D.UPS.map((u) => u.id);
  const one = C.cheapest(all, 1), ten = C.cheapest(all, 10), hund = C.cheapest(all, 100);
  assert.deepStrictEqual([one.kind, one.k, one.i], ['gen', 1, argmin(1)]);
  assert.deepStrictEqual([ten.kind, ten.k, ten.i], ['gen', 10, argmin(10)]);
  assert.ok(Math.abs(ten.cost - C.genRun(ten.i, all.gens[ten.i], 10)) < 1e-9 * ten.cost);
  assert.strictEqual(hund.k, 100);
  // a single generator beats the cheapest upgrade, but ten of them do not: on x10 the upgrade is the cheapest buy
  const up = D.UPS.filter((u) => C.upAvailable(s, u)).sort((a, b) => a.cost - b.cost)[0];
  assert.ok(C.genRun(argmin(1), s.gens[argmin(1)], 1) < up.cost && up.cost < C.genRun(argmin(10), s.gens[argmin(10)], 10), 'setup');
  assert.strictEqual(C.cheapest(s, 1).kind, 'gen');
  assert.deepStrictEqual(C.cheapest(s, 10), { kind: 'up', id: up.id, cost: up.cost });
  // Max compares single buys and takes as many as the ore allows
  const mx = C.cheapest(all, -1);
  assert.strictEqual(mx.i, one.i); assert.strictEqual(mx.k, Math.max(1, C.maxAfford(one.i, all.gens[one.i], all.ore)));
});

test('deep down, a held key is a bonus on top of the generators, not 100 times them', () => {
  const s = C.fresh(4242); s.pres = 13; s.pk = 7; s.tok = 1e6; s.gens = D.GENS.map(() => 60);
  const r = C.rate(s), w = C.clone(s); let sum = 0; const n = 20000;
  for (let i = 0; i < n; i++) { if (D.ORES[C.nextBlock(w)].timed) { C.skipBlock(w); continue; } const b = C.breakBlock(w, 1); sum += b.gain; }
  const perBreak = sum / n / r; // seconds of generator income one average block pays
  assert.ok(perBreak > C.clickFrac(s) * 0.5, 'a block still pays a share of income (' + perBreak + ')');
  assert.ok(perBreak < C.clickFrac(s) * 3, 'a block pays about its share of a second, not ' + perBreak.toFixed(1) + ' seconds');
});

test('bedrock pays minutes of income, not years', () => {
  const s = C.fresh(4242); s.pres = 13; s.pk = 7; s.tok = 1e6; s.gens = D.GENS.map(() => 60);
  const r = C.rate(s), bed = D.ORES.findIndex((o) => o.timed);
  const secs = C.breakGain(s, D.ORES[bed], C.tierOf(s)) / r;
  assert.ok(secs > 120 && secs < 3600, 'one bedrock is worth ' + Math.round(secs) + ' s of income');
});

test('an overnight raid exists for the hours you sleep', () => {
  const x = D.EXPS.find((e) => e.mins >= 480);
  assert.ok(x && x.crates >= 3 && x.dust >= 100);
});

test('enchanting to level 20 costs a few thousand dust, not eighty thousand', () => {
  const e = D.ENCH.find((x) => x.id === 'eff'); let sum = 0; for (let l = 0; l < 20; l++) sum += C.enchCost(e, l);
  assert.ok(sum < 5000, 'Efficiency 1 to 20 costs ' + sum);
});

test('upgrades keep coming through a run, priced from the generator they need', () => {
  D.GENS.forEach((g, i) => {
    const ups = D.UPS.filter((u) => u.gen === i).sort((a, b) => a.need - b.need);
    assert.deepStrictEqual(ups.map((u) => u.need), [5, 25, 50, 100, 150, 200, 250], g.name);
    ups.forEach((u) => { const unit = C.genCost(i, u.need); assert.ok(u.cost >= unit && u.cost <= unit * 5, u.id + ' costs ' + u.cost / unit + ' units'); });
  });
});

test('the karma shop lasts to about Prestige 40, and every node does something', () => {
  const total = D.KARMA.reduce((a, k) => a + k.cost, 0), at40 = C.karmaEarned({ pres: 40 });
  assert.ok(total >= at40 * 0.85 && total <= at40 * 1.15, 'shop ' + total + ' vs karma at P40 ' + at40);
  const base = player(3); base.gens[2] = 30; base.gens[5] = 10; base.ore = 0;
  const with_ = (id) => { const s = C.clone(base); s.karma = [id]; return s; };
  assert.ok(C.keyRepeatMs(with_('k_haste3')) < C.keyRepeatMs(with_('k_haste1')) && C.keyRepeatMs(with_('k_haste1')) < C.keyRepeatMs(base), 'Haste speeds up a held key');
  assert.ok(C.keyRepeatMs(with_('k_haste3')) >= 1000 / D.RULES.clickLimit, 'never past the click limit');
  assert.ok(C.rate(with_('k_all5')) > C.rate(base) * 2);
  assert.ok(C.dustGain(with_('k_dust'), 10) === 15 && C.dustGain(base, 10) === 10);
  const big = C.clone(base); big.life = 1e20; const bigT = C.clone(big); bigT.karma = ['k_tok'];
  assert.ok(C.tokenGain(bigT) > C.tokenGain(big));
});

test('prestige asks for a smooth climb: no wall anywhere', () => {
  const need = (p) => Math.log10(C.prestigeMin({ pres: p }));
  for (let p = 1; p <= 60; p++) assert.ok(need(p) > need(p - 1), 'P' + p + ' asks for more than P' + (p - 1));
  // a wall is a step much bigger than the one before it
  for (let p = 2; p <= 60; p++) { const st = need(p) - need(p - 1), prev = need(p - 1) - need(p - 2); assert.ok(st <= prev * 1.5 + 0.05, 'step to P' + (p + 1) + ': ' + st.toFixed(2) + ' after ' + prev.toFixed(2)); }
});

// an active player: 8 hits a second, buys everything, opens every crate, catches Jerry, holds the karma and charms a
// player has by then and the best pickaxe their realm allows; never leaves the tab (the table is tuned on this player)
function activeRunHours(pres, tok, maxH) {
  const s = player(); s.pres = pres; s.tok = tok; s.ore = 0;
  s.charms = D.CHARMS.map((c) => c.id); s.pk = D.FORGE.length - 1;
  for (let more = true; more;) { more = false; const left = C.karmaEarned(s) - C.karmaSpent(s), k = D.KARMA.filter((x) => !s.karma.includes(x.id) && x.cost <= left).sort((x, y) => x.cost - y.cost)[0]; if (k && C.buyKarma(s, k.id)) more = true; }
  C.tidy(s);
  let sec = 0, fz = 0, hit = 0;
  const mult = () => (sec < fz ? D.RULES.frenzyMul : 1);
  while (s.life < C.prestigeMin(s) && sec < maxH * 3600) {
    sec++; C.tick(s, 1, mult());
    for (let j = 0; j < 8; j++) { const idx = C.nextBlock(s); s.clicks++; hit++; if (hit >= C.hitsFor(s, idx)) { hit = 0; if (D.ORES[idx].timed) C.skipBlock(s); else C.breakBlock(s, mult()); } }
    while (C.unopened(s) > 0) { const rw = C.openCrate(s, sec < fz); if (rw && rw.type === 'frenzy') fz = Math.max(fz, sec) + D.RULES.frenzySecs; }
    if (sec % 120 === 0) { const rw = C.jerryClick(s, sec < fz); if (rw && rw.type === 'frenzy') fz = Math.max(fz, sec) + D.RULES.frenzySecs; }
    if (sec % 3 === 0) { for (let i = D.GENS.length - 1; i >= 0; i--) { const k = C.maxAfford(i, s.gens[i], s.ore); if (k) { C.buyGen(s, i, k); break; } } D.UPS.forEach((u) => { if (C.upAvailable(s, u) && s.ore >= u.cost) C.buyUp(s, u.id); }); }
  }
  return sec / 3600;
}

test('prestiges take real play: run k is about 1 + 0.5k hours for an active player, never a wall', () => {
  // P2 with 19 tokens is a real save from the old, lower rules: it must not be stranded
  [[1, 0], [2, 19], [5, 0], [10, 0], [20, 0]].forEach(([p, tok]) => {
    const plan = 1 + 0.5 * p, h = activeRunHours(p, tok, 3 * plan);
    assert.ok(h >= 0.3 * plan, 'P' + p + ' to P' + (p + 1) + ' is too quick: ' + h.toFixed(2) + ' h (plan ' + plan + ')');
    assert.ok(h <= 2.2 * plan, 'P' + p + ' to P' + (p + 1) + ' is too slow: ' + h.toFixed(2) + ' h (plan ' + plan + ')');
  });
});

test('collections: the first few come quickly, the last few are a long hunt', () => {
  // crates needed, on average, to see one particular entry (about 1,300 crates by P7 and 13,000 by P30 for a steady player)
  const crates = (list, share, pick) => list.reduce((a, x) => a + x.w, 0) / (pick(list.map((x) => x.w)) * share);
  const skins = D.SKINS.filter((x) => x.w);
  assert.ok(crates(skins, D.CRATE.skin, (w) => Math.min(...w)) >= 8000, 'the last skin is a P25+ find');
  assert.ok(crates(D.CHARMS, D.CRATE.charm, (w) => Math.min(...w)) >= 5000, 'the last charm is a P15+ find');
  assert.ok(crates(skins, D.CRATE.skin, (w) => Math.max(...w)) <= 200 && crates(D.CHARMS, D.CRATE.charm, (w) => Math.max(...w)) <= 100, 'the first ones come early');
  assert.ok(Math.abs(Object.values(D.CRATE).reduce((a, b) => a + b, 0) - 1) < 1e-9, 'crate shares add up');
  const fish = D.LOOT.fish, all = fish.reduce((a, r) => a + r[0], 0), rarest = Math.min(...fish.filter((r) => D.FISH.includes(r[1])).map((r) => r[0]));
  assert.ok(all / rarest >= 50, 'the last fish takes ten fishing trips or more');
});

test('bedrock takes real swinging even with the best gear, and is still possible with Netherite', () => {
  const bed = D.ORES[BED], best = D.FORGE[D.FORGE.length - 1].bp + D.EFF_BP * 20;
  assert.ok(Math.ceil(bed.hard / best) > (1000 / D.RULES.keyRepeatMs) * bed.timed, 'the best pickaxe still beats a plain held key: ' + Math.ceil(bed.hard / best) + ' swings');
  assert.ok(C.bedrockPossible(7), 'Netherite can still do it with fast clicks');
});

test('Mega Points: none to start with, and each one adds 2% income', () => {
  assert.strictEqual(C.fresh(1).mega, 0);
  const s = player(); s.gens[0] = 10; const base = C.rate(s);
  s.mega = 10; assert.ok(Math.abs(C.rate(s) - base * 1.2) < 1e-9 * base);
});

test('every charm does what its description says', () => {
  const C = require('../assets/js/idle-core.js'), D = require('../assets/js/idle-data.js');
  const base = C.fresh(4242); base.gens[0] = 10; base.gens[1] = 5;
  const what = { all: (s) => C.allMult(s), click: (s) => C.clickFlat(s), crate: (s) => C.crateChance(s), off: (s) => C.offlineMul(s, false) };
  D.CHARMS.forEach((c) => {
    const kinds = Object.keys(what).filter((k) => typeof c[k] === 'number');
    assert.ok(kinds.length > 0, c.id + ' has no effect at all');
    const pct = Number((c.desc.match(/\+(\d+)%/) || [])[1]);
    kinds.forEach((k) => {
      const with_ = C.clone(base); with_.charms = [c.id];
      const ratio = what[k](with_) / what[k](base);
      assert.ok(Math.abs(ratio - c[k]) < 1e-9, c.id + ' ' + k + ': x' + ratio + ', expected x' + c[k]);
      if (pct) assert.ok(Math.abs(ratio - (1 + pct / 100)) < 1e-9, c.id + ' says +' + pct + '% but gives x' + ratio);
    });
  });
});

test('the prestige shop offline hours count in full for supporters and half for everyone else', () => {
  const s = C.fresh(3); s.karma = ['k_off', 'k_off2', 'k_off3'];
  const shop = 2 * 3600 + 4 * 3600 + 4 * 3600;
  assert.strictEqual(C.offlineCap(s, true), D.RULES.offlineCapMember + shop);
  assert.strictEqual(C.offlineCap(s, false), D.RULES.offlineCap + shop * D.RULES.offlineShopFree);
});

test('the daily track: seven days that grow, the last one the biggest, then round again', () => {
  assert.strictEqual(D.DAILY.length, 7);
  for (let i = 1; i < 7; i++) assert.ok(D.DAILY[i].crates >= D.DAILY[i - 1].crates && D.DAILY[i].dust >= D.DAILY[i - 1].dust);
  const s = C.fresh(4), day = 86400000, t0 = Date.UTC(2026, 11, 1, 12);
  const got = []; for (let d = 0; d < 9; d++) got.push(C.dailyClaim(s, t0 + d * day, false).day);
  assert.deepStrictEqual(got, [1, 2, 3, 4, 5, 6, 7, 1, 2]);
  assert.strictEqual(C.dailyClaim(s, t0 + 8 * day + 3600000, false), null, 'one a day');
});
