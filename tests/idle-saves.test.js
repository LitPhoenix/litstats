// Lit Mines: player saves must survive every future update. These two fixtures are frozen: never edit them, add new
// ones (idle-save-v3.json...) when the save format changes, and only ever append to the id lists.
'use strict';
require('./helpers');
const test = require('node:test');
const assert = require('node:assert');
const C = require('../assets/js/idle-core.js');
const D = require('../assets/js/idle-data.js');
const SAVE = require('./fixtures/idle-save-v2.json');
const IDS = require('./fixtures/idle-ids.json');

const clone = (x) => JSON.parse(JSON.stringify(x));
const TABLES = { gens: 'GENS', forge: 'FORGE', ores: 'ORES', ach: 'ACH', eggs: 'EGGS', items: 'ITEMS', recipes: 'RECIPES', acts: 'ACTS',
  marks: 'MARKS', games: 'GAMES', quests: 'QUESTS', lore: 'LORE', ups: 'UPS', ench: 'ENCH', karma: 'KARMA', charms: 'CHARMS',
  skins: 'SKINS', trails: 'TRAILS', exps: 'EXPS' };
// tables a save stores by position: an entry can never move
const POSITIONAL = ['gens', 'forge', 'ores'];
// tables whose renamed ids are followed through ALIAS (the key is ALIAS's)
const ALIASED = { ach: 'ach', ups: 'ups', charms: 'charms', skins: 'skins', items: 'items', eggs: 'eggs', karma: 'karma' };

test('every id a save can point at still exists (append only)', () => {
  for (const [k, list] of Object.entries(IDS)) {
    if (k === 'note') continue;
    const table = D[TABLES[k]];
    assert.ok(Array.isArray(table), 'table ' + k + ' is still there');
    const now = table.map((x) => x.id), alias = (D.ALIAS || {})[ALIASED[k]] || {};
    list.forEach((id, i) => {
      if (POSITIONAL.includes(k)) { assert.strictEqual(now[i], id, k + '[' + i + '] must stay ' + id + ' (append new ones at the end)'); return; }
      const ok = now.includes(id) || (alias[id] && now.includes(alias[id])) || (k === 'ach' && D.RETIRED.some((r) => r.id === id));
      assert.ok(ok, k + ': "' + id + '" was removed. Rename it through ALIAS, or move an achievement to RETIRED');
    });
  }
});

test('the frozen v2 save loads with everything it earned', () => {
  const s = C.migrate(clone(SAVE.s)), o = SAVE.s;
  assert.ok(s.v >= o.v);
  assert.ok(C.points(s) >= SAVE.points, 'AP never goes down: ' + C.points(s) + ' < ' + SAVE.points);
  const kept = (list, now, what) => list.forEach((id) => {
    const a = ((D.ALIAS || {})[what] || {})[id];
    assert.ok(now.includes(id) || (a && now.includes(a)), what + ' "' + id + '" was lost');
  });
  kept(o.ach, s.ach, 'ach'); kept(o.eggs, s.eggs, 'eggs'); kept(o.charms, s.charms, 'charms'); kept(o.skins, s.skins, 'skins');
  kept(o.ups, s.ups, 'ups'); kept(o.lore, s.lore, 'lore');
  o.gens.forEach((n, i) => assert.strictEqual(s.gens[i], n, 'generator ' + i));
  for (const [id, n] of Object.entries(o.inv)) {
    const a = ((D.ALIAS || {}).items || {})[id] || id;
    assert.ok((s.inv[a] || 0) >= n, 'item ' + id + ': ' + (s.inv[a] || 0) + ' < ' + n);
  }
  for (const k of ['ore', 'life', 'all', 'clicks', 'breaks', 'jerry', 'bed', 'cr', 'opened', 'dust', 'pres', 'tok', 'xn']) assert.ok(s[k] >= o[k], k);
  assert.ok(C.rate(s) >= 0 && Number.isFinite(C.rate(s)));
});

test('the frozen v2 save comes back from the server with no strikes', () => {
  const prev = C.migrate(clone(SAVE.s)), t = SAVE.s.t + 60000;
  const sent = clone(prev); sent.t = t; sent.clicks += 120; sent.rev = prev.rev + 1;
  const r = C.bound(prev, sent, { now: t });
  assert.deepStrictEqual(r.flags, [], 'flags: ' + r.flags.join(', '));
  assert.strictEqual(r.gross, false);
  assert.ok(C.points(r.state) >= SAVE.points);
});

test('a renamed item survives a save from a tab still running the old page', () => {
  const it = D.ITEMS.find((x) => x.id === 'leaves'), id0 = it.id;
  const prev0 = C.migrate(clone(SAVE.s)), had = prev0.inv.leaves;
  assert.ok(had > 0, 'the frozen save holds leaves');
  it.id = 'oak_leaves'; D.ALIAS.items.leaves = 'oak_leaves';
  try {
    const prev = C.migrate(clone(SAVE.s));                 // the stored record, upgraded on load
    assert.strictEqual(prev.inv.oak_leaves, had);
    const t = SAVE.s.t + 60000, sent = clone(SAVE.s);     // the old page still says "leaves"
    sent.t = t; sent.rev = prev.rev + 1;
    const r = C.bound(prev, sent, { now: t });
    assert.strictEqual(r.state.inv.oak_leaves, had, 'kept under the new id');
    assert.deepStrictEqual(r.flags, []);
  } finally { it.id = id0; delete D.ALIAS.items.leaves; }
});
