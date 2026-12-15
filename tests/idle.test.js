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

/* ---------- the server check ---------- */
function playedHonestly(seconds = 300, cps = 4) {
  const s = player(); s.ore = 5000; s.life = 5000; s.all = 5000;
  C.buyGen(s, 0, 5); C.buyGen(s, 1, 3);
  const prev = C.clone(s);
  const sent = C.clone(s); let hit = 0;
  for (let t = 0; t < seconds; t++) {
    C.tick(sent, 1);
    for (let c = 0; c < cps; c++) { sent.clicks++; hit++; if (hit >= C.hitsFor(sent, C.nextBlock(sent))) { hit = 0; if (D.ORES[C.nextBlock(sent)].timed) C.skipBlock(sent); else C.breakBlock(sent); } }
  }
  sent.hitB = hit;
  return { prev, sent, now: T0 + seconds * 1000 };
}

test('bound accepts an honest save as it is', () => {
  const { prev, sent, now } = playedHonestly();
  const r = C.bound(prev, sent, { now });
  assert.strictEqual(r.strikes, 0, r.flags.join(','));
  assert.deepStrictEqual(r.clamps, []);
  assert.ok(Math.abs(r.state.ore - sent.ore) < 1e-6 * sent.ore + 1);
  assert.strictEqual(r.state.breaks, sent.breaks);
});

test('bound: a half-mined block carries over to the next save', () => {
  const s = player(); s.pk = 0; const prev = C.clone(s);
  // three swings into a block that needs more than three, then a save
  let k = 0; while (C.hitsBy(D.ORES[C.oreAt(s.seed, k, 0, 0)], 1) < 4) k++;
  const a = C.clone(prev); a.breaks = 0; a.clicks = 0;
  for (let b = 0; b < k; b++) { const need = C.hitsFor(a, C.nextBlock(a)); a.clicks += need; C.breakBlock(a); }
  a.clicks += 3; a.hitB = 3;
  const r1 = C.bound(prev, a, { now: T0 + 60000 });
  assert.strictEqual(r1.strikes, 0, r1.flags.join(',')); assert.strictEqual(r1.state.hitB, 3);
  // finish that block with one more swing: only one click in the new window
  const b2 = C.clone(r1.state); const need = C.hitsFor(b2, C.nextBlock(b2)); b2.clicks += need - 3; C.breakBlock(b2); b2.hitB = 0;
  const r2 = C.bound(r1.state, b2, { now: T0 + 61000 });
  assert.strictEqual(r2.strikes, 0, r2.flags.join(',')); assert.deepStrictEqual(r2.clamps, []);
  assert.strictEqual(r2.state.breaks, b2.breaks);
});

test('bound: frenzy from a crate is credited, and a frenzy running across a save too', () => {
  // a player who opens a frenzy crate and clicks hard during it
  let seed = 1; while (C.crateReward(seed, 0).type !== 'frenzy') seed++;
  const s = player(seed); s.ore = 1e6; s.life = 1e6; s.all = 1e6; C.buyGen(s, 1, 10); s.cb = 1; // a crate from Jerry, say
  const prev = C.clone(s), sent = C.clone(s);
  sent.jerry = 0; const rw = C.openCrate(sent); assert.strictEqual(rw.type, 'frenzy');
  let fzU = T0 + D.RULES.frenzySecs * 1000, hit = 0;
  for (let t = 0; t < 40; t++) { // 30 s frenzy then 10 s plain, 12 clicks a second
    const m = T0 + t * 1000 < fzU ? D.RULES.frenzyMul : 1; C.tick(sent, 1, m);
    for (let c = 0; c < 12; c++) { sent.clicks++; hit++; if (hit >= C.hitsFor(sent, C.nextBlock(sent))) { hit = 0; if (D.ORES[C.nextBlock(sent)].timed) C.skipBlock(sent); else C.breakBlock(sent, m); } }
  }
  sent.hitB = hit; sent.fzU = fzU;
  // save in the middle of the frenzy: 20 s in
  const mid = C.clone(sent);
  const r = C.bound(prev, sent, { now: T0 + 40000 });
  assert.strictEqual(r.strikes, 0, r.flags.join(',')); assert.deepStrictEqual(r.clamps, [], r.clamps.join(','));
  assert.ok(mid);
});

test('bound: a Jerry frenzy that started before the save keeps paying after it', () => {
  let seed = 1; while (C.jerryReward(seed, 0).type !== 'frenzy') seed++;
  const s = player(seed); s.ore = 1e6; s.life = 1e6; s.all = 1e6; C.buyGen(s, 1, 10);
  const prev = C.clone(s), a = C.clone(s);
  C.jerryClick(a); a.fzU = T0 + 25000 + 30000; // caught at 25 s, saved at 30 s
  for (let t = 0; t < 30; t++) C.tick(a, 1, t >= 25 ? 7 : 1);
  const r1 = C.bound(prev, a, { now: T0 + 30000 });
  assert.strictEqual(r1.strikes, 0, r1.flags.join(','));
  assert.ok(r1.state.fzU >= T0 + 54000, 'the frenzy end is kept');
  const b = C.clone(r1.state);
  for (let t = 30; t < 60; t++) C.tick(b, 1, t < 55 ? 7 : 1);
  const r2 = C.bound(r1.state, b, { now: T0 + 60000 });
  assert.strictEqual(r2.strikes, 0, r2.flags.join(',')); assert.deepStrictEqual(r2.clamps, []);
});

test('bound: a crate frenzy that lands after a mid-reel save still pays in the next save', () => {
  // the page opens the crate at 28 s; the reel shows the Frenzy 5.6 s later, and a save goes out at 30 s in between
  let seed = 1, rw;
  for (;; seed++) { const t = player(seed); t.cr = 1; rw = C.openCrate(C.clone(t), false); if (rw && rw.type === 'frenzy') break; }
  const s = player(seed); s.cr = 1; s.ore = 1e6; s.life = 1e6; s.all = 1e6; C.buyGen(s, 1, 10);
  const LAND = 33.6, END = LAND + 30;
  // the page ticks every 0.1 s, at 7x while its frenzy runs
  const run = (st, from, to) => { for (let t = from; t < to - 1e-9; t += 0.1) C.tick(st, 0.1, t >= LAND - 1e-9 && t < END - 1e-9 ? 7 : 1); };
  const prev = C.clone(s), a = C.clone(s);
  run(a, 0, 28); C.openCrate(a, false); run(a, 28, 30);
  const r1 = C.bound(prev, a, { now: T0 + 30000 });   // a.fzU is still the old one: the reel has not landed
  assert.strictEqual(r1.strikes, 0, r1.flags.join(','));
  const b = C.clone(r1.state); b.fzU = T0 + END * 1000;
  run(b, 30, 60);
  const r2 = C.bound(r1.state, b, { now: T0 + 60000 });
  assert.strictEqual(r2.strikes, 0, 'flags: ' + r2.flags.join(','));
  assert.deepStrictEqual(r2.clamps, [], 'clamps: ' + r2.clamps.join(','));
  const c = C.clone(r2.state);
  run(c, 60, 90);
  const r3 = C.bound(r2.state, c, { now: T0 + 90000 });
  assert.strictEqual(r3.strikes, 0, 'flags: ' + r3.flags.join(','));
  assert.deepStrictEqual(r3.clamps, [], 'clamps: ' + r3.clamps.join(','));
});

test('bound: a little over the line is fixed quietly, a lot over is a strike', () => {
  const { prev, sent, now } = playedHonestly();
  const small = C.clone(sent); small.ore *= 1.1; small.life *= 1.1;
  const a = C.bound(prev, small, { now });
  assert.strictEqual(a.strikes, 0); assert.ok(a.clamps.length > 0);
  const big = C.clone(sent); big.ore *= 1000; big.life *= 1000;
  const b = C.bound(prev, big, { now });
  assert.ok(b.strikes >= 1 && b.flags.includes('ore'));
  assert.ok(b.state.ore < big.ore / 100);
  const soft = C.bound(prev, big, { now, soft: true });
  assert.strictEqual(soft.strikes, 0); assert.ok(soft.state.ore < big.ore / 100);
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
  assert.ok(r.flags.includes('clicks')); assert.ok(r.gross);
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

test('bound replays crates the page opened: same charm, same dust', () => {
  let seed = 1; while (C.crateReward(seed, 0).type !== 'charm' || C.crateReward(seed, 1).type !== 'dust') seed++;
  const s = player(seed); s.cb = 2; const prev = C.clone(s), sent = C.clone(s);
  C.openCrate(sent); C.openCrate(sent);
  const r = C.bound(prev, sent, { now: T0 + 5000 });
  assert.strictEqual(r.strikes, 0, r.flags.join(',')); assert.deepStrictEqual(r.clamps, []);
  assert.deepStrictEqual(r.state.charms, sent.charms); assert.strictEqual(r.state.dust, sent.dust); assert.strictEqual(r.state.opened, 2);
});

test('bound will not rewind or invent purchases and sends a long gap through the offline cap', () => {
  const s = player(); s.ore = 1e9; s.life = 1e9; s.gens[3] = 20;
  const prev = C.clone(s);
  const sent = C.clone(s); sent.gens[3] = 5;
  let r = C.bound(prev, sent, { now: T0 + 1000 });
  assert.strictEqual(r.state.gens[3], 20);
  const away = C.clone(s); C.tick(away, 3 * 86400);
  r = C.bound(prev, away, { now: T0 + 3 * 86400 * 1000 });
  const cap = C.rate(prev) * 4 * 3600;
  assert.ok(r.state.life - prev.life <= cap * 1.1 + 100, 'free cap');
  assert.strictEqual(r.strikes, 0, 'a long gap is not cheating');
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

test('bound never trusts a raid the page claims', () => {
  const { prev, sent, now } = playedHonestly(30);
  sent.exp = { id: 'rush', t0: 0 }; sent.xn = 99; sent.xw = { rush: 50 };
  const r = C.bound(prev, sent, { now });
  assert.strictEqual(r.state.exp, null); assert.strictEqual(r.state.xn, 0); assert.ok(!r.state.xw.rush);
});

test('each prestige asks for far more than the last', () => {
  const s = player();
  const a = C.prestigeMin(s); s.pres = 1; const b = C.prestigeMin(s); s.pres = 5; const c = C.prestigeMin(s);
  assert.ok(b >= a * 30 && c >= b * 30 * 30);
});

test('bed: tiered at 1, 10 and 100, and it grows back slowly', () => {
  const ids = D.ACH.filter((a) => a.s === 'bed').map((a) => a.n);
  assert.deepStrictEqual(ids, [1, 10, 100]);
  const { prev, sent, now } = playedHonestly(60);
  sent.bed = 500;
  const r = C.bound(prev, sent, { now });
  assert.ok(r.flags.includes('bed')); assert.ok(r.state.bed <= 60 / (D.RULES.bedEvery - 1) + 4);
  const ok = C.clone(sent); ok.bed = 4;
  assert.strictEqual(C.bound(prev, ok, { now }).state.bed, 4);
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
  const D0 = D.ORES[BED];
  assert.ok(C.oreValue(D0, 0) >= 400 * D.BEDROCK_MUL);
  let seed = 1; while (C.oreAt(seed, 0, 0, 1) !== BED) seed++;
  const s = player(seed); s.pres = 1; const prev = C.clone(s), sent = C.clone(s);
  sent.clicks = 200; C.breakBlock(sent);
  let r = C.bound(prev, sent, { now: T0 + 30000 });
  assert.ok(r.flags.includes('bedrock')); assert.ok(!r.state.ores.bedrock); assert.ok(r.state.ore < sent.ore / 100);
  prev.pk = 5; const sent2 = C.clone(prev); sent2.clicks = 80; C.breakBlock(sent2);
  r = C.bound(prev, sent2, { now: T0 + 30000 });
  assert.strictEqual(r.state.ores.bedrock, 1, r.flags.join(','));
  const s3 = player(seed); s3.pres = 1; assert.ok(C.skipBlock(s3)); assert.strictEqual(s3.breaks, 1); assert.strictEqual(s3.ore, 0);
});

test('bound: the forge and sockets must be paid in ore the seed says you mined', () => {
  const { prev, sent, now } = playedHonestly(120);
  const fake = C.clone(sent); fake.pk = 4; fake.inv = { diamond: 500 }; fake.sock = { 0: 'diamond' };
  const r = C.bound(prev, fake, { now });
  assert.ok(r.flags.includes('inv')); assert.strictEqual(r.state.pk, 0); assert.ok((r.state.inv.diamond || 0) <= (sent.inv.diamond || 0)); assert.deepStrictEqual(r.state.sock, {});
  const ok = C.bound(prev, sent, { now });
  assert.strictEqual(ok.strikes, 0, ok.flags.join(',')); assert.deepStrictEqual(ok.state.inv, sent.inv);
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
  assert.deepStrictEqual(s.g.shaft, { n: 4, b: 3, t: T0 - 1000, w: 2, x: 0, best: 0 });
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

test('an Ore Burst caught during a frenzy counts, and the server only keeps real ones', () => {
  const def = D.ACH.find((x) => x.s === 'bif'); assert.ok(def, 'an achievement for a burst during a frenzy');
  let seed = 1; while (C.jerryReward(seed, 0).type !== 'burst') seed++;
  const s = player(seed); s.ore = 1e4; s.life = 1e4; s.all = 1e4; C.buyGen(s, 0, 3);
  const prev = C.clone(s);
  const out = C.clone(s); C.jerryClick(out, false); assert.strictEqual(out.bif || 0, 0, 'no frenzy, no count');
  const inF = C.clone(s); C.jerryClick(inF, true); assert.strictEqual(inF.bif, 1);
  // the window had a frenzy (a crate one) and a burst: kept
  let cs = seed; // a seed whose first crate is a frenzy and whose first Jerry is a burst
  while (C.crateReward(cs, 0).type !== 'frenzy' || C.jerryReward(cs, 0).type !== 'burst') cs++;
  const p2 = player(cs); p2.ore = 1e4; p2.life = 1e4; p2.all = 1e4; C.buyGen(p2, 0, 3); p2.cb = 1;
  const pv = C.clone(p2), sn = C.clone(p2);
  C.openCrate(sn); C.tick(sn, 20); C.jerryClick(sn, true); C.tick(sn, 10); sn.fzU = T0 + D.RULES.frenzySecs * 1000; // crate frenzy at 0 s, Jerry burst at 20 s
  const r = C.bound(pv, sn, { now: T0 + 31000 });
  assert.strictEqual(r.strikes, 0, r.flags.join(',')); assert.strictEqual(r.state.bif, 1); assert.ok(r.state.ach.includes(def.id));
  // no frenzy in the window: a claimed one is dropped quietly
  const forged = C.clone(prev); forged.bif = 5; C.tick(forged, 30);
  const f = C.bound(prev, forged, { now: T0 + 30000 });
  assert.strictEqual(f.strikes, 0); assert.ok(!f.state.bif); assert.ok(!f.state.ach.includes(def.id));
});

test('deep down, a held key is a bonus on top of the generators, not 100 times them', () => {
  const s = C.fresh(4242); s.pres = 13; s.pk = 7; s.tok = 1e6; s.gens = D.GENS.map(() => 60);
  const r = C.rate(s), w = C.clone(s); let sum = 0; const n = 20000;
  for (let i = 0; i < n; i++) { if (D.ORES[C.nextBlock(w)].timed) { C.skipBlock(w); continue; } const b = C.breakBlock(w, 1); sum += b.gain; }
  const perBreak = sum / n / r; // seconds of generator income one average block pays
  assert.ok(perBreak > C.clickFrac(s) * 0.5, 'a block still pays a share of income (' + perBreak + ')');
  assert.ok(perBreak < C.clickFrac(s) * 3, 'a block pays about its share of a second, not ' + perBreak.toFixed(1) + ' seconds');
});

test('the save check prices a deep block the way the page does', () => {
  const T0 = 1_700_000_000_000;
  const prev = C.fresh(777); prev.pres = 13; prev.pk = 7; prev.tok = 1e6; prev.gens = D.GENS.map(() => 60); prev.t = T0; prev.ore = 0;
  const page = C.clone(prev);
  for (let i = 0; i < 300; i++) { page.clicks++; const idx = C.nextBlock(page); if (!D.ORES[idx].timed) C.breakBlock(page, 1); else C.skipBlock(page); }
  const r = C.bound(prev, page, { now: T0 + 60000 });
  assert.deepEqual(r.flags, []); assert.deepEqual(r.clamps, []);
});

test('bedrock pays minutes of income, not years', () => {
  const s = C.fresh(4242); s.pres = 13; s.pk = 7; s.tok = 1e6; s.gens = D.GENS.map(() => 60);
  const r = C.rate(s), bed = D.ORES.findIndex((o) => o.timed);
  const secs = C.breakGain(s, D.ORES[bed], C.tierOf(s)) / r;
  assert.ok(secs > 120 && secs < 3600, 'one bedrock is worth ' + Math.round(secs) + ' s of income');
});

test('bound: a crate frenzy still on its reel is carried even when an earlier frenzy moved the end time', () => {
  let seed = 1;
  for (;; seed++) { const t = player(seed); t.cr = 2; const a = C.openCrate(t, false), b = C.openCrate(t, false); if (a && b && a.type === 'frenzy' && b.type === 'frenzy') break; }
  const s = player(seed); s.cr = 2; s.ore = 1e6; s.life = 1e6; s.all = 1e6; C.buyGen(s, 1, 10);
  // crate A opens at 34.4 s and lands at 40 s (frenzy to 70 s); crate B opens at 58 s, a save at 60 s, B lands at 63.6 s (to 100 s)
  const fz = (t) => (t >= 40 - 1e-9 && t < 100 - 1e-9 ? 7 : 1);
  const run = (st, from, to) => { for (let t = from; t < to - 1e-9; t += 0.1) C.tick(st, 0.1, fz(t)); };
  const prev = C.clone(s), a = C.clone(s);
  run(a, 0, 34.4); C.openCrate(a, false); run(a, 34.4, 58); C.openCrate(a, false); run(a, 58, 60);
  a.fzU = T0 + 70000; a.fzP = 1;
  const r1 = C.bound(prev, a, { now: T0 + 60000 });
  assert.deepStrictEqual([r1.flags, r1.clamps], [[], []]);
  const b = C.clone(r1.state); b.fzU = T0 + 100000; b.fzP = 0;
  run(b, 60, 100);
  const r2 = C.bound(r1.state, b, { now: T0 + 100000 });
  assert.deepStrictEqual([r2.flags, r2.clamps], [[], []]);
});

test('raids are the idle loop: a won Bed Wars Rush brings ore, dust, crates and ores of your realm', () => {
  let seed = 1, s;
  for (;; seed++) { s = player(seed); s.gens[3] = 20; C.expStart(s, 'rush', T0); const t = C.clone(s); const r = C.expClaim(t, T0 + 120 * 60000); if (r.win) break; }
  const before = C.clone(s), r = C.expClaim(s, T0 + 120 * 60000);
  assert.ok(r.win);
  assert.ok(r.ore >= C.rate(before) * 120 * 60, 'a won rush pays at least its two hours of income');
  assert.ok(r.dust >= 40, 'dust ' + r.dust);
  assert.ok(C.unopened(s) - C.unopened(before) >= 2, 'crates');
  const got = Object.keys(r.loot || {}).reduce((a, k) => a + r.loot[k], 0);
  assert.ok(got >= 15, 'ores ' + got);
  Object.keys(r.loot).forEach((k) => { const o = D.ORES.find((x) => x.id === k); assert.ok(o && !o.timed && o.tier <= C.tierOf(s), k); assert.strictEqual(s.inv[k], (before.inv[k] || 0) + r.loot[k]); });
  // the next save keeps all of it
  s.t = T0 + 120 * 60000; const page = C.clone(s);
  const b = C.bound(s, page, { now: s.t + 30000 });
  assert.deepStrictEqual([b.flags, b.clamps], [[], []]);
  Object.keys(r.loot).forEach((k) => assert.strictEqual(b.state.inv[k], s.inv[k]));
});

test('an overnight raid exists for the hours you sleep', () => {
  const x = D.EXPS.find((e) => e.mins >= 480);
  assert.ok(x && x.crates >= 3 && x.dust >= 100);
});

test('enchanting to level 20 costs a few thousand dust, not eighty thousand', () => {
  const e = D.ENCH.find((x) => x.id === 'eff'); let sum = 0; for (let l = 0; l < 20; l++) sum += C.enchCost(e, l);
  assert.ok(sum < 5000, 'Efficiency 1 to 20 costs ' + sum);
});

test('trade down: 34 Echo Shards make the Dragon Scale the drill needs, at a loss', () => {
  const s = player(5); s.pres = 13; s.inv.echo = 34;
  const rec = D.RECIPES.find((r) => r.station === 'down' && r.in.echo && r.out.dragon);
  assert.ok(rec, 'an echo to dragon trade exists');
  const n = C.craft(s, rec.id, 1);
  assert.strictEqual(n, 1); assert.strictEqual(s.inv.dragon, 1); assert.ok(s.inv.echo <= 32);
  // never a way up, never bedrock, and always a loss in rarity
  D.RECIPES.filter((r) => r.station === 'down').forEach((r) => {
    const a = D.ORES.find((o) => o.id === Object.keys(r.in)[0]), b = D.ORES.find((o) => o.id === Object.keys(r.out)[0]);
    assert.ok(a.v > b.v && !a.timed && !b.timed, r.id);
    assert.ok(r.in[a.id] / a.w >= 2.9 / b.w || r.in[a.id] >= 2, r.id);
  });
  // the save check accepts it and the crafting book achievement ignores trades
  const T = player(5); T.pres = 13; T.inv.echo = 34; T.t = T0; const page = C.clone(T); C.craft(page, rec.id, 2);
  const b = C.bound(T, page, { now: T0 + 10000 });
  assert.deepStrictEqual([b.flags, b.clamps], [[], []]); assert.strictEqual(b.state.inv.dragon, 2);
  const all = player(6); D.RECIPES.forEach((r) => { if (r.station !== 'down') all.made[r.id] = 1; });
  assert.strictEqual(C.stat(all, 'madeall'), 1);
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

// a lazy player: one hit a second, buys with half its ore, never opens a crate or a raid, never leaves the tab
function lazyRunHours(pres, tok, maxH) {
  const s = player(); s.pres = pres; s.tok = tok; s.ore = 0;
  let sec = 0;
  while (!C.canPrestige(s) && sec < maxH * 3600) {
    sec++; C.tick(s, 1);
    if (sec % 2 === 0) for (let k = 0; k < 2; k++) { s.clicks++; if (s.clicks % C.hitsFor(s, C.nextBlock(s)) === 0) { if (D.ORES[C.nextBlock(s)].timed) C.skipBlock(s); else C.breakBlock(s); } }
    if (C.forgeReady(s)) C.forgeUp(s);
    if (sec % 5 === 0) { for (let i = D.GENS.length - 1; i >= 0; i--) { const k = C.maxAfford(i, s.gens[i], s.ore * 0.5); if (k) { C.buyGen(s, i, k); break; } } D.UPS.forEach((u) => { if (C.upAvailable(s, u) && s.ore > u.cost * 3) C.buyUp(s, u.id); }); }
  }
  return sec / 3600;
}

test('every prestige is reachable by a lazy player, even one who prestiged under the old, lower rules', () => {
  // P2 with 19 tokens is a real stranded save from the old rules
  [[0, 0], [1, 0], [2, 19], [3, 0], [4, 0], [5, 0], [6, 0], [12, 0]].forEach(([p, tok]) => {
    const h = lazyRunHours(p, tok, 3 * (1 + 0.6 * p));
    assert.ok(h < 2 * (1 + 0.6 * p), 'P' + p + ' to P' + (p + 1) + ' took ' + h.toFixed(1) + ' h');
  });
});

test('the sheep keeps its name through a save and a reload, cleaned of markup', () => {
  assert.strictEqual(C.fresh(1).sheep, '');
  const { prev, sent, now } = playedHonestly(30);
  sent.sheep = 'jeb_';
  const r = C.bound(prev, sent, { now });
  assert.strictEqual(r.strikes, 0, r.flags.join(','));
  assert.strictEqual(r.state.sheep, 'jeb_', 'the server keeps the name');
  const back = C.normalize(JSON.parse(JSON.stringify(r.state)));
  assert.strictEqual(back.sheep, 'jeb_', 'a reload keeps the name');
  const odd = C.normalize({ seed: 1, sheep: '<b>Dinnerbone</b>\u0007 and a very long tail' });
  assert.ok(!/[<>\u0000-\u001f]/.test(odd.sheep) && odd.sheep.length <= 20, odd.sheep);
  assert.strictEqual(C.normalize({ seed: 1, sheep: 42 }).sheep, '');
});

test('a save the server wrote is never flagged: karma over budget from an admin edit is left alone', () => {
  const { prev, sent, now } = playedHonestly(30);
  prev.pres = 6; sent.pres = 6;                       // an admin moved them down from P7 with 28 karma spent
  prev.karma = ['k_all', 'k_haste1', 'k_raid2', 'k_dust']; sent.karma = prev.karma.slice();
  assert.ok(C.karmaSpent(prev) > C.karmaEarned(prev), 'setup: over budget');
  const r = C.bound(prev, sent, { now });
  assert.strictEqual(r.strikes, 0, r.flags.join(','));
  const more = C.clone(sent); more.karma.push('k_tok');  // but buying more past the budget is still caught
  assert.ok(C.bound(prev, more, { now }).flags.includes('karma'));
});

test('moving a save to another prestige leaves one the game could reach', () => {
  const s = player(); s.pres = 7; s.tok = C.tokenFloor(7) + 50; s.pk = D.FORGE.length - 1; s.ore = 1e30; s.life = 1e30; s.gens[3] = 40;
  let left = C.karmaEarned(s); D.KARMA.forEach((k) => { if (k.cost <= left) { s.karma.push(k.id); left -= k.cost; } });
  s.ach.push('pr2'); C.checkAch(s);
  const down = C.clone(s); C.movePrestige(down, 2);
  assert.strictEqual(down.pres, 2); assert.strictEqual(down.ore, 0); assert.strictEqual(down.gens[3], 0, 'a fresh run');
  assert.ok(down.tok <= C.tokenFloor(2), 'tokens of a P2 player');
  assert.ok(C.karmaSpent(down) <= C.karmaEarned(down), 'prestige shop within budget');
  assert.ok(D.FORGE[down.pk].realm <= C.tierOf(down), 'a pickaxe a P2 player can have');
  assert.ok(!down.ach.includes('pr2'), 'no Nether advancement at P2');
  const { prev, sent, now } = playedHonestly(30); Object.assign(prev, C.clone(down)); prev.t = T0;
  const after = C.clone(prev); C.tick(after, 30); after.t = now;
  assert.strictEqual(C.bound(prev, after, { now }).strikes, 0, 'the next save is clean');
  const up = C.clone(down); C.movePrestige(up, 9);
  assert.strictEqual(up.pres, 9); assert.ok(up.tok >= C.tokenFloor(9)); assert.ok(up.ach.includes('pr3'), 'earns the advancements on the way up');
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
