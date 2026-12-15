'use strict';
const { call, uuid } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert');
const kv = require('../api/_kv');
const handler = require('../api/idle');
const Core = require('../assets/js/idle-core.js');
const D = require('../assets/js/idle-data.js');

async function login(name = 'Tester') {
  const id = 'd' + uuid().slice(0, 12), sid = 'sid' + uuid();
  await kv.redis(['SET', 'ls:sess:' + sid, id]);
  await kv.redis(['HSET', 'ls:user:' + id, 'name', name, 'uuids', '']);
  return { id, headers: { cookie: 'ls_sid=' + sid } };
}
let n = 0; const ip = () => ({ 'cf-connecting-ip': '198.51.100.' + (++n % 250) + '.' + Math.floor(n / 250) });
const act = (who, action, method, b) => call(handler, { method, query: { action }, headers: { ...(who ? who.headers : {}), ...ip() }, body: b });
/** Move the stored run's clock back so the next save has had `sec` seconds to earn things. */
async function age(me, sec) { const r = JSON.parse(await kv.redis(['GET', 'ls:idle:u:' + me.id])); r.s.t -= sec * 1000; await kv.redis(['SET', 'ls:idle:u:' + me.id, JSON.stringify(r)]); }
const pack = (s) => ({ ore: s.ore, life: s.life, gens: s.gens, ups: s.ups, ench: s.ench, karma: s.karma, clicks: s.clicks, breaks: s.breaks, jerry: s.jerry, eggs: s.eggs, skin: s.skin, trail: s.trail });

test('everything personal needs a sign-in', async () => {
  for (const a of ['load', 'save', 'open', 'prestige', 'claim']) {
    const r = await act(null, a, a === 'load' ? 'GET' : 'POST', {});
    assert.strictEqual(r.status, 401, a);
  }
});

test('load says none, claim starts a run, load then returns it', async () => {
  const me = await login();
  assert.deepStrictEqual((await act(me, 'load', 'GET')).body, { none: true });
  const c = await act(me, 'claim', 'POST', { guest: null });
  assert.strictEqual(c.status, 200); assert.strictEqual(c.body.state.pres, 0);
  const l = await act(me, 'load', 'GET');
  assert.strictEqual(l.body.state.seed, c.body.state.seed);
  // a second claim does not wipe anything
  const again = await act(me, 'claim', 'POST', { guest: { tok: 5 } });
  assert.strictEqual(again.body.state.seed, c.body.state.seed); assert.strictEqual(again.body.state.pres, 0);
});

test('a guest claim is clamped to an honest Prestige 1', async () => {
  const me = await login();
  const c = await act(me, 'claim', 'POST', { guest: { tok: 999999, ach: ['br0', 'pr5', 'o_dragon'], eggs: ['jeb', 'fake'] } });
  assert.strictEqual(c.body.state.pres, 1); assert.strictEqual(c.body.state.tok, 5);
  assert.ok(c.body.state.ach.includes('br0')); assert.ok(!c.body.state.ach.includes('pr5'));
  assert.deepStrictEqual(c.body.state.eggs, ['jeb']);
});

test('an honest save is kept; an inflated one is clamped and counted', async () => {
  const me = await login();
  const c = await act(me, 'claim', 'POST', { guest: null });
  const s = Core.clone(c.body.state);
  // an honest few seconds in the future of the stored state: play locally
  await age(me, 120); s.gens[0] = 0; s.clicks = 100; s.breaks = 20;
  const ok = await act(me, 'save', 'POST', { s: { ...pack(s), ore: 40, life: 40 } });
  assert.strictEqual(ok.status, 200); assert.deepStrictEqual(ok.body.flags, []);
  assert.ok(ok.body.state.breaks === 20);
  const bad = await act(me, 'save', 'POST', { s: { ...pack(s), ore: 1e15, life: 1e15 } });
  assert.ok(bad.body.flags.includes('ore'));
  assert.ok(bad.body.state.ore < 1e6);
});

test('three strikes hide a player from the board until an admin clears them', async () => {
  const me = await login('Cheater'), fair = await login('Fair');
  const a = (await act(me, 'claim', 'POST', { guest: { tok: 1, ach: ['br0', 'br1', 'li0'] } })).body.state;
  await act(fair, 'claim', 'POST', { guest: { tok: 1, ach: ['br0'] } });
  assert.ok((await act(null, 'board', 'GET')).body.rows.some((r) => r.n === 'Cheater'));
  for (let i = 0; i < 3; i++) await act(me, 'save', 'POST', { s: { ...pack(a), ore: 1e18, life: 1e18 } });
  const rows = (await act(null, 'board', 'GET')).body.rows;
  assert.ok(!rows.some((r) => r.n === 'Cheater'), 'hidden');
  assert.ok(rows.some((r) => r.n === 'Fair'));
});

test('crates open from the seed on the server: forged crates do nothing, real ones work', async () => {
  const me = await login();
  const s = (await act(me, 'claim', 'POST', { guest: null })).body.state;
  const none = await act(me, 'open', 'POST', { s: { ...pack(s), cr: 50 }, count: 3 });
  assert.deepStrictEqual(none.body.rewards, []);
  // earn a crate for real: find the first break that drops one
  // (bedrock never carries a crate; the slowest ore here takes 6 swings)
  let b = 0; while (!(Core.rnd(s.seed, b, 2) < Core.crateChance(s)) || Core.oreAt(s.seed, b, Core.tierOf(s)) === D.ORES.findIndex((o) => o.timed)) b++;
  assert.ok(b < 100000);
  await new Promise((r) => setTimeout(r, 1)); // keep dt > 0
  const sent = { ...pack(s), breaks: b + 1 };
  await age(me, (b + 1) * 6 / 10 + 5); // pretend enough time passed
  const r = await act(me, 'open', 'POST', { s: { ...sent, clicks: (b + 1) * 6 }, count: 5 });
  assert.strictEqual(r.body.rewards.length, 1, JSON.stringify(r.body.flags));
  assert.ok(r.body.rewards[0].rarity);
});

test('prestige needs a worthwhile run', async () => {
  const me = await login();
  await act(me, 'claim', 'POST', { guest: null });
  const r = await act(me, 'prestige', 'POST', { s: {} });
  assert.strictEqual(r.body.ok, false);
});

test('the board is public and cacheable', async () => {
  const r = await act(null, 'board', 'GET');
  assert.strictEqual(r.status, 200); assert.ok(Array.isArray(r.body.rows));
  assert.match(r.headers['cache-control'], /s-maxage/);
});

test('/api/quest?top=1 still serves the quest board', async () => {
  const quest = require('../api/quest');
  const r = await call(quest, { query: { top: '1' }, headers: ip() });
  assert.strictEqual(r.status, 200); assert.ok(Array.isArray(r.body.games));
});

test('raids: the server keeps the start time and will not pay early or twice', async () => {
  const me = await login();
  const s = (await act(me, 'claim', 'POST', { guest: null })).body.state;
  const st = await act(me, 'xstart', 'POST', { s: pack(s), id: 'dungeon' });
  assert.strictEqual(st.body.ok, true); assert.strictEqual(st.body.state.exp.id, 'dungeon');
  assert.strictEqual((await act(me, 'xstart', 'POST', { s: pack(s), id: 'rush' })).body.ok, false);
  const early = await act(me, 'xclaim', 'POST', { s: pack(s) });
  assert.ok(early.body.raid.wait > 0); assert.ok(early.body.state.exp);
  // the page cannot move the start time: only the server's clock counts
  const forged = await act(me, 'xclaim', 'POST', { s: { ...pack(s), exp: { id: 'dungeon', t0: 0 } } });
  assert.ok(forged.body.raid.wait > 0);
  const r = JSON.parse(await kv.redis(['GET', 'ls:idle:u:' + me.id])); r.s.exp.t0 -= 6 * 60000; await kv.redis(['SET', 'ls:idle:u:' + me.id, JSON.stringify(r)]);
  const done = await act(me, 'xclaim', 'POST', { s: pack(s) });
  assert.strictEqual(done.body.ok, true); assert.strictEqual(done.body.state.exp, null); assert.strictEqual(done.body.state.xn, 1);
  assert.strictEqual((await act(me, 'xclaim', 'POST', { s: pack(s) })).body.raid, null);
});
