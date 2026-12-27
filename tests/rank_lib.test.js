// Ranking maths (api/_rank_lib.js): the same file runs in the browser, so these rules hold for both.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../api/_rank_lib');

const stats = L.enabled();
const zeros = () => Object.fromEntries(stats.map((s) => [s.id, 0]));
const atRef = (k = 1) => Object.fromEntries(stats.map((s) => [s.id, (s.ref || 1) * k]));

test('config has enabled stats with ids, points and a perfect score', () => {
  assert.ok(stats.length > 5);
  for (const s of stats) { assert.ok(s.id, 'id'); assert.ok(Number.isFinite(s.points), s.id + ' points'); }
  assert.ok(L.config.meta.perfectScore > 0);
});

test('fraction is 0 for nothing, capped at 1, and the balanced curve is gentler', () => {
  assert.equal(L.fraction(0, 100), 0);
  assert.equal(L.fraction(-5, 100), 0);
  assert.equal(L.fraction(50, 0), 0);
  assert.equal(L.fraction(50, 100), 0.5);
  assert.equal(L.fraction(500, 100), 1);
  assert.equal(L.fraction(25, 100, 'balanced'), 0.5);
});

test('a player with nothing scores 0', () => {
  assert.equal(L.round(L.scorePlayer(zeros(), L.seedRefs()).total), 0);
});

test('more of every stat never lowers the total, and it stays within the perfect score', () => {
  const refs = L.seedRefs();
  let last = -1;
  for (const k of [0.01, 0.1, 0.5, 1, 3]) {
    const total = L.scorePlayer(atRef(k), refs).total;
    assert.ok(total >= last - 1e-9, `k=${k}: ${total} < ${last}`);
    assert.ok(total <= L.config.meta.perfectScore + 1e-6, `k=${k}: ${total} > perfect`);
    last = total;
  }
  assert.ok(last > 0);
});

test('ratchet raises a reference only when a player beats it', () => {
  const seed = L.seedRefs(), id = stats[0].id;
  const { refs, raised } = L.ratchet(seed, {}, { [id]: (seed[id] || 1) * 2 });
  assert.equal(refs[id], (seed[id] || 1) * 2);
  assert.deepEqual(Object.keys(raised), [id]);
  assert.deepEqual(L.ratchet(seed, {}, zeros()).raised, {});
});

test('configHash is stable for the same config and changes when the stat list does', () => {
  assert.equal(L.configHash(), L.configHash());
  const cfg = { ...L.config, stats: L.config.stats.slice(1) };
  assert.notEqual(L.configHash(cfg), L.configHash());
});

test('readPath copes with missing data instead of throwing', () => {
  assert.doesNotThrow(() => L.extractValues({}));
  assert.doesNotThrow(() => L.extractValues({ stats: null }));
});

test('Hypixel Says wins count Santa Says wins too', () => {
  const lib = require('../api/_rank_lib.js'), wins = Arcade => lib.extractValues({ stats: { Arcade } }).hypixel_says;
  assert.strictEqual(wins({ wins_simon_says: 40, wins_santa_says: 7 }), 47);
  assert.strictEqual(wins({ wins_santa_says: 7 }), 7);
});
