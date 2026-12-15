'use strict';
require('./helpers');
const test = require('node:test');
const assert = require('node:assert');
const C = require('../assets/js/idle-core.js');
const D = require('../assets/js/idle-data.js');

const T0 = 1_700_000_000_000;
function player(seed = 12345) { const s = C.fresh(seed); s.t = T0; return s; }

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
  for (let i = 0; i < 20000; i++) { const id = D.ORES[C.oreAt(5, i, 0)].id; counts[id] = (counts[id] || 0) + 1; }
  assert.ok(counts.stone > counts.coal && counts.coal > counts.iron);
  assert.ok(!counts.quartz && !counts.dragon);
  const t2 = {}; for (let i = 0; i < 200000; i++) { const id = D.ORES[C.oreAt(5, i, 2)].id; t2[id] = 1; }
  assert.ok(t2.quartz && t2.chorus);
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
  s.life = 4e6; s.gens[0] = 9; s.charms.push('clover'); s.dust = 7;
  assert.strictEqual(C.tokenGain(s), Math.floor(Math.pow(4e6 / D.PRESTIGE.div, D.PRESTIGE.exp)));
  assert.ok(C.prestige(s));
  assert.strictEqual(s.pres, 1); assert.strictEqual(s.tok, Math.floor(Math.pow(4e6 / D.PRESTIGE.div, D.PRESTIGE.exp)));
  assert.strictEqual(s.gens[0], 0); assert.strictEqual(s.life, 0);
  assert.deepStrictEqual(s.charms, ['clover']); assert.strictEqual(s.dust, 7);
});

test('a guest linking at P1 keeps only an honest first prestige', () => {
  const g = player(); g.tok = 9999; g.ach = ['br0', 'pr5', 'o_dragon', 'li1'];
  const s = C.importGuest(g, 77);
  assert.strictEqual(s.tok, D.PRESTIGE.importCap); assert.strictEqual(s.pres, 1);
  assert.ok(s.ach.includes('br0') && s.ach.includes('li1'));
  assert.ok(!s.ach.includes('pr5') && !s.ach.includes('o_dragon'));
});

test('crates: same seed, same reward, and only unopened ones open', () => {
  const a = player(9), b = player(9);
  assert.strictEqual(C.openCrate(a), null);
  a.cr = 3; b.cr = 3;
  const ra = [C.openCrate(a), C.openCrate(a), C.openCrate(a)], rb = [C.openCrate(b), C.openCrate(b), C.openCrate(b)];
  assert.deepStrictEqual(ra, rb);
  assert.strictEqual(C.unopened(a), 0);
  assert.strictEqual(C.openCrate(a), null);
});

test('enchantments and karma charge their currency', () => {
  const s = player(); assert.strictEqual(C.buyEnch(s, 'eff'), false);
  s.dust = 100; assert.ok(C.buyEnch(s, 'eff')); assert.strictEqual(s.ench.eff, 1); assert.ok(s.dust < 100);
  assert.strictEqual(C.buyKarma(s, 'k_head'), false);
  s.pres = 1; assert.ok(C.buyKarma(s, 'k_head')); assert.strictEqual(C.buyKarma(s, 'k_click'), false);
});

/* --- the server check --- */
function playedHonestly(seconds = 300) {
  const s = player(); s.ore = 5000; s.life = 5000; s.all = 5000;
  C.buyGen(s, 0, 5); C.buyGen(s, 1, 3);
  const prev = C.clone(s);
  // walk forward: tick and click like a person (4 clicks a second)
  const sent = C.clone(s); let hit = 0;
  for (let t = 0; t < seconds; t++) {
    C.tick(sent, 1);
    for (let c = 0; c < 4; c++) { sent.clicks++; hit++; if (hit >= C.hitsFor(sent, C.nextBlock(sent))) { hit = 0; if (D.ORES[C.nextBlock(sent)].timed) C.skipBlock(sent); else C.breakBlock(sent); } }
  }
  return { prev, sent, now: T0 + seconds * 1000 };
}

test('bound accepts an honest save as it is', () => {
  const { prev, sent, now } = playedHonestly();
  const r = C.bound(prev, sent, { now });
  assert.strictEqual(r.strikes, 0, r.flags.join(','));
  assert.ok(Math.abs(r.state.ore - sent.ore) < 1e-6 * sent.ore + 1);
  assert.strictEqual(r.state.breaks, sent.breaks);
});

test('bound clamps an inflated ore balance and records a strike', () => {
  const { prev, sent, now } = playedHonestly();
  sent.ore *= 1000; sent.life *= 1000;
  const r = C.bound(prev, sent, { now });
  assert.ok(r.strikes >= 1 && r.flags.includes('ore'));
  assert.ok(r.state.ore < sent.ore / 100);
});

test('bound refuses buying what cannot be afforded', () => {
  const { prev, sent, now } = playedHonestly(60);
  sent.gens[7] = 50; sent.ups.push('g7a');
  const r = C.bound(prev, sent, { now });
  assert.ok(r.flags.includes('spend'));
  assert.strictEqual(r.state.gens[7], 0); assert.ok(!r.state.ups.includes('g7a'));
});

test('bound caps clicks and breaks at human speed', () => {
  const { prev, sent, now } = playedHonestly(30);
  sent.clicks = prev.clicks + 100000; sent.breaks = prev.breaks + 50000;
  const r = C.bound(prev, sent, { now });
  assert.ok(r.flags.includes('clicks'));
  assert.ok(r.state.clicks - prev.clicks <= 15 * 30 + 30);
});

test('bound rebuilds drops from the seed: forged crates, dust, charms and skins are ignored', () => {
  const { prev, sent, now } = playedHonestly(60);
  sent.cr = 999; sent.cb = 999; sent.dust = 99999; sent.charms = D.CHARMS.map((c) => c.id); sent.skins = D.SKINS.map((k) => k.id);
  const r = C.bound(prev, sent, { now });
  assert.ok(r.state.cr < 50 && r.state.cb === 0);
  assert.strictEqual(r.state.dust, 0);
  assert.deepStrictEqual(r.state.charms, []);
  assert.deepStrictEqual(r.state.skins, ['default']);
});

test('bound will not rewind or invent purchases and sends a long gap through the offline cap', () => {
  const s = player(); s.ore = 1e9; s.life = 1e9; s.gens[3] = 20;
  const prev = C.clone(s);
  const sent = C.clone(s); sent.gens[3] = 5; // rewinding is ignored
  let r = C.bound(prev, sent, { now: T0 + 1000 });
  assert.strictEqual(r.state.gens[3], 20);
  // 3 days away: earning is capped at 4 hours (12 for members)
  const away = C.clone(s); C.tick(away, 3 * 86400);
  r = C.bound(prev, away, { now: T0 + 3 * 86400 * 1000 });
  const cap = C.rate(prev) * 4 * 3600;
  assert.ok(r.state.life - prev.life <= cap * 1.1 + 100, 'free cap');
  const m = C.bound(prev, away, { now: T0 + 3 * 86400 * 1000, member: true });
  assert.ok(m.state.life > r.state.life);
});

test('bound only lets members use member cosmetics', () => {
  const { prev, sent, now } = playedHonestly(30);
  sent.skin = 'ember'; sent.trail = 'spark';
  assert.strictEqual(C.bound(prev, sent, { now }).state.skin, 'default');
  assert.strictEqual(C.bound(prev, sent, { now }).state.trail, 'none');
  const m = C.bound(prev, sent, { now, member: true }).state;
  assert.strictEqual(m.skin, 'ember'); assert.strictEqual(m.trail, 'spark');
});

test('achievements are recomputed and egg AP is bounded by what exists', () => {
  const s = player(); s.breaks = 120; s.all = 2e6; s.gens[0] = 30;
  C.checkAch(s);
  ['br0', 'br1', 'li1', 'g0_0', 'g0_1'].forEach((id) => assert.ok(s.ach.includes(id), id));
  assert.ok(C.addEgg(s, 'jeb')); assert.ok(!C.addEgg(s, 'jeb')); assert.ok(!C.addEgg(s, 'nope'));
  const total = D.EGGS.reduce((a, e) => a + e.ap, 0);
  D.EGGS.forEach((e) => C.addEgg(s, e.id));
  const fromEggs = C.points(s) - D.ACH.filter((a) => s.ach.includes(a.id)).reduce((a, x) => a + x.ap, 0);
  assert.strictEqual(fromEggs, total);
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
    if (!sec % 1) continue;
  }
  assert.ok(sec > 600, 'too fast: ' + sec + 's');
  assert.ok(sec < 3 * 3600, 'too slow: ' + sec + 's');
});

test('raids: one at a time, not early, and the result comes from the seed', () => {
  const a = player(31), b = player(31);
  a.gens[2] = 10; b.gens[2] = 10;
  assert.ok(C.expStart(a, 'dungeon', T0)); assert.ok(!C.expStart(a, 'rush', T0));
  assert.ok(C.expStart(b, 'dungeon', T0));
  assert.ok(C.expClaim(a, T0 + 60000).wait > 0);
  const ra = C.expClaim(a, T0 + 5 * 60000), rb = C.expClaim(b, T0 + 6 * 60000);
  assert.strictEqual(ra.win, rb.win); assert.ok(ra.ore > 0); assert.strictEqual(a.exp, null); assert.strictEqual(a.xn, 1);
  assert.strictEqual(C.expClaim(a, T0 + 9e9), null);
  assert.ok(!C.expStart(a, 'nope', T0));
  // the win rate matches the odds
  let wins = 0; for (let i = 0; i < 4000; i++) { const s = player(i + 1); s.gens[1] = 1; C.expStart(s, 'stronghold', T0); if (C.expClaim(s, T0 + 31 * 60000).win) wins++; }
  assert.ok(Math.abs(wins / 4000 - 0.6) < 0.04, 'win rate ' + wins / 4000);
});

test('bound never trusts a raid the page claims', () => {
  const { prev, sent, now } = playedHonestly(30);
  sent.exp = { id: 'rush', t0: 0 }; sent.xn = 99;
  const r = C.bound(prev, sent, { now });
  assert.strictEqual(r.state.exp, null); assert.strictEqual(r.state.xn, 0);
});

test('each prestige asks for far more than the last, and old saves are upgraded', () => {
  const s = player();
  const a = C.prestigeMin(s); s.pres = 1; const b = C.prestigeMin(s); s.pres = 5; const c = C.prestigeMin(s);
  assert.ok(b >= a * 30 && c >= b * 30 * 30);
  const old = { v: 1, seed: 3, gens: [1, 2, 3, 4, 5, 6, 7, 8], ups: [], ench: {}, karma: [], charms: [], skins: ['default'], ores: {}, ach: [], eggs: [] };
  C.normalize(old);
  assert.strictEqual(old.gens.length, D.GENS.length); assert.strictEqual(old.bed, 0); assert.strictEqual(old.xn, 0);
});

test('bed achievement is tiered at 1, 10 and 100 and cannot be sped up past the cap', () => {
  const ids = D.ACH.filter((a) => a.s === 'bed').map((a) => [a.n, a.ap]);
  assert.deepStrictEqual(ids, [[1, 5], [10, 10], [100, 15]]);
  const { prev, sent, now } = playedHonestly(30);
  sent.bed = 500;
  const r = C.bound(prev, sent, { now });
  assert.ok(r.flags.includes('bed')); assert.ok(r.state.bed <= 30 / 1.2 + 6);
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

test('bedrock pays out only for a pickaxe that can break it in time', () => {
  const D0 = D.ORES.find((o) => o.timed);
  assert.ok(!C.bedrockPossible(1)); assert.ok(C.bedrockPossible(12));
  assert.ok(C.oreValue(D0, 0) >= 400 * D.BEDROCK_MUL);
  // find a seed whose first block is bedrock
  let seed = 1; while (D.ORES[C.oreAt(seed, 0, 0)].id !== 'bedrock') seed++;
  const s = player(seed), prev = C.clone(s), sent = C.clone(s);
  sent.clicks = 200; C.breakBlock(sent);
  let r = C.bound(prev, sent, { now: T0 + 30000 });
  assert.ok(r.flags.includes('bedrock')); assert.ok(!r.state.ores.bedrock); assert.ok(r.state.ore < sent.ore / 100);
  prev.pk = 7; prev.ench = { eff: 20 }; const sent2 = C.clone(prev); sent2.clicks = 30; C.breakBlock(sent2);
  r = C.bound(prev, sent2, { now: T0 + 30000 });
  assert.strictEqual(r.state.ores.bedrock, 1, r.flags.join(','));
  const s3 = player(seed); assert.ok(C.skipBlock(s3)); assert.strictEqual(s3.breaks, 1); assert.strictEqual(s3.ore, 0);
});

test('bound: the forge and sockets must be paid in ore the seed says you mined', () => {
  const { prev, sent, now } = playedHonestly(120);
  const fake = C.clone(sent); fake.pk = 4; fake.inv = { diamond: 500 }; fake.sock = { 0: 'diamond' };
  const r = C.bound(prev, fake, { now });
  assert.ok(r.flags.includes('inv')); assert.strictEqual(r.state.pk, 0); assert.ok((r.state.inv.diamond || 0) <= (sent.inv.diamond || 0)); assert.deepStrictEqual(r.state.sock, {});
  const ok = C.bound(prev, sent, { now });
  assert.strictEqual(ok.strikes, 0, ok.flags.join(',')); assert.deepStrictEqual(ok.state.inv, sent.inv);
});

test('mineshaft: one per cooldown, banked once, and never more than the board holds', () => {
  const s = player(); const t = T0;
  assert.strictEqual(C.shaftStart(s, t), 0); assert.strictEqual(C.shaftStart(s, t + 1000), -1, 'still open');
  const max = C.shaftMax(s.seed, 0, 0);
  const greedy = {}; Object.keys(max).forEach((k) => { greedy[k] = max[k] * 10; });
  assert.ok(C.shaftBank(s, greedy, true)); Object.keys(max).forEach((k) => assert.strictEqual(s.inv[k], max[k]));
  assert.strictEqual(C.shaftStart(s, t + 60000), -1, 'cooldown');
  assert.strictEqual(C.shaftStart(s, t + D.SHAFT.every * 1000), 1);
  const creep = C.shaftCreepers(s.seed, 1, 24); assert.strictEqual(creep.length, D.SHAFT.creepers);
  [24, 23, 25, 17, 31].forEach((k) => assert.ok(!creep.includes(k), 'first dig and neighbours are safe'));
  // the server: two shafts in one minute is refused
  const prev = player(); const sent = C.clone(prev); sent.sh = 2; sent.shB = 2; sent.inv = { diamond: 50 };
  const r = C.bound(prev, sent, { now: T0 + 60000 });
  assert.ok(r.flags.includes('shaft')); assert.strictEqual(r.state.sh, 1); assert.ok((r.state.inv.diamond || 0) <= (C.shaftMax(prev.seed, 0, 0).diamond || 0));
});
