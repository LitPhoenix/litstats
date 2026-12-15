'use strict';
require('./helpers');
const test = require('node:test');
const assert = require('node:assert');
const C = require('../assets/js/idle-core.js');
const D = require('../assets/js/idle-data.js');

const T0 = 1_700_000_000_000;
function player(seed = 4242) { const s = C.fresh(seed); s.t = T0; return s; }
const grid = (rows) => { const g = Array(9).fill(null); rows.forEach((r, y) => r.forEach((v, x) => { g[y * 3 + x] = v; })); return g; };
const I = 'iron_ingot', _ = null;

/* ---------- crafting ---------- */
test('crafting: a shape matches wherever it sits in the grid, mirrored where the recipe allows', () => {
  const a = C.gridCanon(grid([[_, I, _], [I, _, _], [_, _, _]]));
  const b = C.gridCanon(grid([[_, _, _], [_, _, I], [_, I, _]]));
  assert.strictEqual(a, b, 'position does not matter');
  const m = C.gridCanon(grid([[I, _], [_, I]]));
  assert.strictEqual(m, a, 'a mirrored pair of ingots is still shears');
  assert.strictEqual(C.matchRecipe(grid([[_, I], [I, _]])).id, 'shears');
  assert.strictEqual(C.matchRecipe(grid([[I, I]])), null);
  assert.strictEqual(C.matchRecipe(grid([['log']])).id, 'planks');
});

test('crafting: the 3 by 3 grid needs a table, smelting needs a furnace, and ingredients are spent', () => {
  const s = player(); s.inv.log = 2;
  assert.strictEqual(C.craft(s, 'planks', 2), 2); assert.strictEqual(s.inv.planks, 8); assert.ok(!s.inv.log);
  assert.strictEqual(C.craft(s, 'crafting_table', 1), 1); assert.strictEqual(s.inv.crafting_table, 1); assert.strictEqual(s.inv.planks, 4);
  s.inv.stone = 8; s.inv.crafting_table = 0;
  assert.strictEqual(C.craft(s, 'furnace', 1), 0, 'no table');
  s.inv.crafting_table = 1; assert.strictEqual(C.craft(s, 'furnace', 1), 1);
  s.inv.iron = 16; s.inv.coal = 2;
  assert.strictEqual(C.craft(s, 'smelt_iron', 2), 2); assert.strictEqual(s.inv.iron_ingot, 16); assert.ok(!s.inv.iron);
  assert.strictEqual(C.craft(s, 'shears', 1), 1); assert.strictEqual(s.inv.shears, 1); assert.strictEqual(s.inv.iron_ingot, 14);
  assert.strictEqual(s.made.shears, 1);
  assert.strictEqual(C.craft(s, 'golden_apple', 1), 0, 'missing gold');
});

/* ---------- world actions and tools ---------- */
test('acts: a cooldown, a tool that wears out, and loot from the seed', () => {
  const a = player(), b = player();
  assert.ok(C.act(a, 'punch_tree', T0)); assert.strictEqual(a.inv.log, 1);
  assert.strictEqual(C.act(a, 'punch_tree', T0 + 500), null, 'cooldown');
  assert.strictEqual(C.act(a, 'shear_tree', T0), null, 'needs shears');
  a.inv.shears = 1; b.inv.shears = 1;
  const la = C.act(a, 'shear_tree', T0), lb = C.act(b, 'shear_tree', T0 + 99);
  assert.deepStrictEqual(la, lb, 'loot comes from the seed');
  a.uses.shear_sheep = 62; a.last.shear_sheep = 0; // 63 uses so far, one of them on the tree
  assert.ok(C.act(a, 'shear_sheep', T0 + 99999)); assert.strictEqual(a.inv.shears || 0, 0, 'shears break after 64 uses (one went on the tree)');
  assert.ok(D.ITEMS.find((i) => i.id === 'shears').dur === 64);
});

test('acts: eating a golden apple is a frenzy, and it is used up', () => {
  const s = player(); s.inv.golden_apple = 1;
  const r = C.act(s, 'eat_golden', T0); assert.strictEqual(r.fz, 1); assert.ok(!s.inv.golden_apple);
  assert.strictEqual(C.act(s, 'eat_golden', T0 + 99999), null);
});

test('landmarks open as you dig, and each encounter happens once', () => {
  const s = player();
  assert.deepStrictEqual(C.marks(s), []);
  assert.strictEqual(C.act(s, 'enc_lake', T0), null);
  s.breaks = 1000; assert.deepStrictEqual(C.marks(s), ['lake']);
  const r = C.act(s, 'enc_lake', T0); assert.ok(r); assert.strictEqual(s.inv.fishing_rod, 1); assert.ok(s.lore.includes('l_lake'));
  assert.strictEqual(C.act(s, 'enc_lake', T0 + 9e9), null, 'once');
  assert.ok(D.MARKS.every((m, i) => i === 0 || m.at > D.MARKS[i - 1].at));
});

/* ---------- the game menu ---------- */
test('games: locked until their landmark (and tool), one per cooldown, banked once', () => {
  const s = player();
  assert.strictEqual(C.gameStart(s, 'fish', T0), -1, 'no lake yet');
  s.breaks = 1000; assert.strictEqual(C.gameStart(s, 'fish', T0), -1, 'no rod');
  s.inv.fishing_rod = 1;
  assert.strictEqual(C.gameStart(s, 'fish', T0), 0);
  assert.strictEqual(C.gameStart(s, 'fish', T0 + 1000), -1, 'still open');
  const max = C.gameMax(s.seed, 'fish', 0, 0);
  const greedy = { loot: {}, dust: 999, win: true };
  Object.keys(max.loot).forEach((k) => { greedy.loot[k] = max.loot[k] * 10; });
  assert.ok(C.gameBank(s, 'fish', greedy));
  Object.keys(max.loot).forEach((k) => { if (k !== 'fishing_rod') assert.ok((s.inv[k] || 0) <= max.loot[k], k); });
  assert.ok(s.dust <= max.dust);
  assert.strictEqual(C.gameBank(s, 'fish', greedy), false, 'banked once');
  assert.strictEqual(C.gameStart(s, 'fish', T0 + 60000), -1, 'cooldown');
  assert.strictEqual(C.gameStart(s, 'fish', T0 + D.GAMES.find((g) => g.id === 'fish').every * 1000), 1);
  assert.strictEqual(C.gameStart(player(), 'shaft', T0), 0, 'the shaft is open from the start');
});

test('games: boards come from the seed; lamp boards can always be solved in par', () => {
  for (let n = 0; n < 60; n++) {
    assert.deepStrictEqual(C.gameBoard(9, 'lamps', n, 0), C.gameBoard(9, 'lamps', n, 0));
    const b = C.gameBoard(9, 'lamps', n, 0), N = 5, lit = b.lit.slice();
    b.solution.forEach((k) => { [k, k - N, k + N, k % N ? k - 1 : -1, k % N < N - 1 ? k + 1 : -1].forEach((q) => { if (q >= 0 && q < N * N) lit[q] = !lit[q]; }); });
    assert.ok(lit.every((x) => !x), 'pressing the solution turns every lamp off');
    assert.ok(b.par >= b.solution.length && b.par >= 4);
  }
  const brew = C.gameBoard(3, 'brew', 0, 0); assert.strictEqual(brew.code.length, 4); assert.ok(brew.code.every((c) => c >= 0 && c < 6));
  assert.deepStrictEqual(C.brewScore(brew.code, brew.code), { right: 4, close: 0 });
  assert.deepStrictEqual(C.brewScore([0, 1, 2, 3], [1, 0, 2, 5]), { right: 1, close: 2 });
  const notes = C.gameBoard(3, 'notes', 0, 0); assert.strictEqual(notes.seq.length, 16);
  const fish = C.gameBoard(3, 'fish', 0, 0); assert.strictEqual(fish.casts.length, 5); fish.casts.forEach((c) => assert.ok(c.bite >= 2000 && c.bite <= 8000));
});

test('games: no reward is ever above what a perfect round pays', () => {
  for (let n = 0; n < 200; n++) D.GAMES.forEach((g) => {
    const max = C.gameMax(5, g.id, n, 0), b = C.gameBoard(5, g.id, n, 0);
    const best = C.gameReward(g.id, b, 'perfect');
    Object.keys(best.loot).forEach((k) => assert.ok(best.loot[k] <= (max.loot[k] || 0), g.id + ' ' + k));
    assert.ok(best.dust <= max.dust, g.id + ' dust');
  });
});

/* ---------- missions and lore ---------- */
test('missions advance by themselves, hand-ins cost the items, and the reward is paid once', () => {
  const s = player(); s.inv.log = 4;
  C.questAdvance(s); assert.strictEqual(s.q.q_tools || 0, 0);
  C.craft(s, 'planks', 1); C.craft(s, 'crafting_table', 1); C.questAdvance(s); assert.strictEqual(s.q.q_tools, 1);
  s.inv.crafting_table = 1; s.inv.stone = 8; C.craft(s, 'furnace', 1); s.inv.iron = 8; s.inv.coal = 1; C.craft(s, 'smelt_iron', 1); C.craft(s, 'shears', 1);
  C.questAdvance(s); assert.strictEqual(s.q.q_tools, 4);
  const d0 = s.dust; assert.ok(C.questClaim(s, 'q_tools')); assert.strictEqual(s.dust, d0 + 10); assert.ok(s.lore.includes('l_hermit'));
  assert.strictEqual(C.questClaim(s, 'q_tools'), false, 'once');
  // a hand-in step
  s.uses.shear_sheep = 1; s.inv.wool = 20; C.questAdvance(s); assert.strictEqual(s.q.q_wool, 1, 'stops at the hand-in');
  assert.ok(C.questGive(s, 'q_wool')); assert.strictEqual(s.inv.wool, 4); assert.strictEqual(s.q.q_wool, 2);
});

test('lore pages come from the places their src names', () => {
  D.LORE.forEach((l) => assert.ok(/^(act:enc_|quest:q_|fish:\d+$)/.test(l.src), l.id));
  D.LORE.forEach((l) => assert.ok(!/[–—]/.test(l.text + l.title), l.id));
  const s = player(); s.got.page = 2; assert.deepStrictEqual(C.loreAllowed(s).filter((x) => /^l_page/.test(x)), ['l_page1', 'l_page2']);
});

/* ---------- the server check covers all of it ---------- */
function world() {
  const s = player(); s.breaks = 1000; s.inv.fishing_rod = 1; s.inv.log = 6; s.inv.stone = 8; s.inv.iron = 8; s.inv.coal = 1;
  return s;
}