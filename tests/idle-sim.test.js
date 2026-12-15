'use strict';
// Two hours of an honest player, played the way the page plays, saved the way the page saves.
// The watchdog must never flag or even quietly correct any of it.
require('./helpers');
const test = require('node:test');
const assert = require('node:assert');
const C = require('../assets/js/idle-core.js');
const D = require('../assets/js/idle-data.js');
const R = D.RULES;

function prng(seed) { let x = seed >>> 0; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }

function simulate(seed, opts) {
  const rand = prng(seed), T0 = 1_700_000_000_000;
  const o = Object.assign({ hours: 2, member: false, skew: 0 }, opts || {});
  let srv = C.fresh(seed * 7 + 1); srv.t = T0; srv.rev = 0;
  srv.ore = 2e5; srv.life = 2e5; srv.all = 2e5; srv.inv = { log: 8, stone: 16, iron: 16, coal: 4 }; srv.breaks = 990;
  let S = C.clone(srv), now = T0, buffUntil = 0, hit = 0, rev = 0, lastKey = 0;
  const results = [], pageNow = () => now + o.skew; // the page's clock is off by `skew`; it learns the server's from replies
  let offset = 0; const srvNow = () => pageNow() + offset;
  const mult = () => (srvNow() < buffUntil ? R.frenzyMul : 1);
  const frenzy = (n) => { buffUntil = Math.max(buffUntil, srvNow()) + R.frenzySecs * 1000 * n; };
  const save = (lost, softOk) => {
    const sent = C.clone(S); sent.hitB = hit; sent.fzU = buffUntil; sent.fzP = reelAt ? 1 : 0;
    const soft = rev !== srv.rev;
    if (soft && !softOk) throw new Error('rev drift');
    const r = C.bound(srv, sent, { now, member: o.member, soft });
    srv = r.state; srv.rev = (srv.rev || 0) + 1;
    if (!soft) results.push({ at: (now - T0) / 1000, flags: r.flags, clamps: r.clamps, bif: r.state.bif || 0 });
    if (lost) return;
    offset = now - pageNow();
    if (r.flags.length || r.clamps.length) { S = C.clone(srv); hit = srv.hitB; } else { S.rev = srv.rev; S.t = srv.t; }
    rev = srv.rev;
  };
  const end = T0 + o.hours * 3600 * 1000;
  let nextSave = T0 + 90000, nextJerry = T0 + 40000, nextHide = T0 + 600000, clickMode = 0, modeUntil = T0, reelAt = 0;
  while (now < end) {
    // the player: bursts of fast clicking, holding a key, or idling
    if (now >= modeUntil) { const r = rand(); clickMode = r < 0.35 ? 12 : r < 0.6 ? 1000 / R.keyRepeatMs : r < 0.75 ? 6 : 0; modeUntil = now + 5000 + rand() * 40000; }
    C.tick(S, 0.1, mult());
    const swings = clickMode ? (rand() < clickMode / 10 % 1 ? Math.ceil(clickMode / 10) : Math.floor(clickMode / 10)) : 0;
    for (let k = 0; k < swings; k++) {
      if (now - lastKey < 1000 / R.clickLimit) break; lastKey = now;
      const idx = C.nextBlock(S), ore = D.ORES[idx];
      S.clicks++; hit++;
      if (hit >= C.hitsFor(S, idx)) {
        hit = 0;
        if (ore.timed) C.skipBlock(S); else C.breakBlock(S, mult());
      }
    }
    if (now >= nextJerry) {
      nextJerry = now + 70000 + rand() * 90000;
      if (rand() < 0.75) { const rw = C.jerryClick(S, srvNow() < buffUntil); if (rw.type === 'frenzy') frenzy(1); }
    }
    // a crate's Frenzy starts when its reel lands, 5.6 s after the open (a save can go out in between)
    if (reelAt && now >= reelAt) { reelAt = 0; frenzy(1); }
    if (!reelAt && C.unopened(S) > 0 && rand() < 0.02) { const rw = C.openCrate(S, srvNow() < buffUntil); if (rw && rw.type === 'frenzy') reelAt = now + 5600; }
    if (rand() < 0.002) { for (let i = D.GENS.length - 1; i >= 0; i--) { const k = C.maxAfford(i, S.gens[i], S.ore * 0.5); if (k) { C.buyGen(S, i, Math.min(k, 3)); break; } } }
    if (rand() < 0.0005) D.UPS.forEach((u) => { if (C.upAvailable(S, u) && S.ore > u.cost * 2) C.buyUp(S, u.id); });
    if (rand() < 0.001) C.act(S, 'punch_tree', srvNow());
    if (rand() < 0.0005) { ['planks', 'crafting_table', 'furnace', 'smelt_iron', 'shears'].forEach((id) => C.craft(S, id, 1)); C.questAdvance(S); }
    if (S.inv.shears && rand() < 0.0005) C.act(S, 'shear_tree', srvNow());
    if (rand() < 0.0005 && C.forgeReady(S)) C.forgeUp(S);
    if (rand() < 0.0008 && C.gameStart(S, 'shaft', srvNow()) >= 0) { const b = C.gameBoard(S.seed, 'shaft', S.g.shaft.n - 1, C.tierOf(S)); C.gameBank(S, 'shaft', C.gameReward('shaft', b, rand() < 0.5 ? 'perfect' : 'half')); }
    if (rand() < 0.0008 && C.act(S, 'enc_lake', srvNow())) { /* the encounter */ }
    if (rand() < 0.0008 && C.gameStart(S, 'fish', srvNow()) >= 0) { const b = C.gameBoard(S.seed, 'fish', S.g.fish.n - 1, C.tierOf(S)); C.gameBank(S, 'fish', C.gameReward('fish', b, rand() < 0.5 ? 'perfect' : 'half')); }
    now += 100;
    if (now >= nextHide) {
      // tab out: a keepalive save whose reply may be lost, then time passes with nothing running
      const lost = rand() < 0.5; save(lost, true);
      const away = rand() < 0.5 ? 5000 + rand() * 25000 : 60000 + rand() * 1500000;
      now += Math.floor(away / 100) * 100;
      if (away < 30000) C.tick(S, away / 1000, 1); else C.offline(S, away, o.member);
      save(false, true);
      nextHide = now + 300000 + rand() * 900000; nextSave = now + 240000;
    } else if (now >= nextSave) { save(false, false); nextSave = now + 20000 + rand() * 220000; }
  }
  save(false, false);
  return results;
}

[[1, {}], [2, { member: true }], [3, { skew: 50000 }], [4, { skew: -50000 }], [5, {}]].forEach(([seed, o]) => {
  test('honest play for two hours never trips the watchdog (seed ' + seed + ' ' + JSON.stringify(o) + ')', () => {
    const res = simulate(seed, o);
    assert.ok(res.length > 20, 'saves: ' + res.length);
    const bad = res.filter((r) => r.flags.length || r.clamps.length);
    assert.deepStrictEqual(bad.slice(0, 3), []);
    bifSeen += res[res.length - 1].bif;
  });
});
let bifSeen = 0;
test('the simulation caught at least one Ore Burst during a frenzy, and the server kept it', () => { assert.ok(bifSeen > 0, 'bursts in a frenzy: ' + bifSeen); });
