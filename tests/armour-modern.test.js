// Armor Checker, 26.1 rules (assets/js/armour-modern.js), against numbers worked out by hand from the game's formula.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../assets/js/armour-modern');
const full = (mat, prot = 0) => Object.fromEntries(M.SLOTS.map((s) => [s, { mat, prot }]));
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m || ''} ${a} should be ${b}`);

test('armor points and toughness of full sets', () => {
  const pts = { leather: 7, copper: 10, golden: 11, chainmail: 12, iron: 15, diamond: 20, netherite: 20 };
  for (const [m, p] of Object.entries(pts)) assert.equal(M.totals(full(m)).points, p, m);
  assert.equal(M.totals(full('diamond')).toughness, 8);
  assert.equal(M.totals(full('netherite')).toughness, 12);
});
test('big hits wear armor down, toughness holds it up', () => {
  near(M.through(1, { points: 20, toughness: 0, epf: 0 }), .22);
  near(M.through(1, { points: 1, toughness: 0, epf: 0 }), .98);
  near(M.fight(full('diamond'), { kind: 'sword', mat: 'diamond' }, 20).per, 7 * (1 - (20 - 7 / 4) / 25));
  near(M.fight(full('netherite'), { kind: 'axe', mat: 'netherite' }, 20).per, 10 * (1 - (20 - 10 / 5) / 25));
  near(M.through(1000, { points: 20, toughness: 8, epf: 0 }), 1000 * .84, 'never below a fifth of the points');
});
test('Protection is 4% a level and stops at 20', () => {
  assert.equal(M.totals(full('netherite', 4)).epf, 16);
  near(M.through(10, { points: 0, toughness: 0, epf: 16 }), 3.6);
  near(M.through(10, { points: 0, toughness: 0, epf: 40 }), 2);
  assert.equal(M.totals(full('netherite', 9)).epf, 16, 'V does not exist here');
});
test('swings: Sharpness is not part of the critical, Strength is', () => {
  const s = M.swing({ kind: 'sword', mat: 'netherite', sharp: 5, strength: 2 });
  near(s.normal, 17); near(s.crit, 24);
  assert.equal(s.ticks, 12);
  assert.equal(M.swing({ kind: 'spear', mat: 'iron' }).crit, null, 'a jab never crits');
  near(M.swing({ kind: 'trident', mat: 'trident', sharp: 5 }).normal, 9, 'no Sharpness on a trident');
});
test('mace: 4, then 2, then 1 a block, Density on top, always a critical', () => {
  assert.equal(M.smash(1.5, 5), 0);
  near(M.smash(3), 12); near(M.smash(8), 22); near(M.smash(10), 24); near(M.smash(10, 5), 49);
  near(M.swing({ kind: 'mace', mat: 'mace', fall: 10, density: 5 }).normal, 82.5);
  near(M.swing({ kind: 'mace', mat: 'mace', fall: 0, density: 5 }).normal, 6);
});
test('Breach takes 15 points a level off the armor, not off Protection', () => {
  near(M.through(1, { points: 10, toughness: 0, epf: 0 }, 1), 1 - (9.5 / 25 - .15));
  near(M.through(10, { points: 20, toughness: 12, epf: 16 }, 4), 10 * (1 - (18 / 25 - .6)) * .36);
  near(M.through(10, { points: 5, toughness: 0, epf: 0 }, 4), 10, 'never below nothing');
});
test('hits and time to kill', () => {
  const r = M.fight(full('leather'), { kind: 'sword', mat: 'wooden' }, 20);
  near(r.per, 4 * (1 - 5 / 25)); assert.equal(r.hits, 7); near(r.seconds, 3.6);
  near(M.fight(full('diamond'), null, 20).percent, 80);
});
